#!/usr/bin/env bash
# Offline migration for this project's original, single-database Compose stack.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

fail() { echo "$*" >&2; exit 1; }

command -v jq >/dev/null || fail "Install jq to read the Compose configuration."
config=$(docker compose config --format json | jq -e '{
  source: .volumes.pgdata.name, target: .volumes.pgdata19.name, image: .services.db.image
}')
source_volume=$(jq -er .source <<< "$config")
target_volume=$(jq -er .target <<< "$config")
image=$(jq -er .image <<< "$config")
[[ "$source_volume" != "$target_volume" && "$image" == postgres:19-* ]] ||
  fail "Expected separate PostgreSQL 17 and 19 volumes."
docker volume inspect "$source_volume" >/dev/null || fail "No PostgreSQL 17 volume found."
running=$(docker ps -q --filter "volume=$source_volume" --filter "volume=$target_volume")
[[ -z "$running" ]] || fail "Stop the Compose stack and other database containers first."

# Compose creates the new named volume, with its normal project labels.
# Never reuse a populated target, including an incomplete or unknown cluster.
docker compose run --rm --no-deps -T --entrypoint sh db -ec '
  test "$(cat /var/lib/postgresql/17/docker/PG_VERSION)" = 17 ||
    { echo "Expected a PostgreSQL 17 source." >&2; exit 1; }
  if [ -e "$PGDATA" ] && [ -n "$(ls -A "$PGDATA")" ]; then
    echo "PostgreSQL 19 data already exists. Refusing to overwrite it." >&2
    exit 1
  fi
'

backup_root=${SLOP_BACKUP_DIR:-"$HOME/.local/state/slop-chart/backups"}
mkdir -p "$backup_root"
backup=$(mktemp -d "$backup_root/pg17-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
echo "Private backup directory: $backup"
source_id=
target_id=
cleanup() {
  if [[ -n "$target_id" ]]; then docker stop -t 60 "$target_id" >/dev/null || true; fi
  if [[ -n "$source_id" ]]; then docker stop -t 60 "$source_id" >/dev/null || true; fi
}
trap cleanup EXIT
wait_for_postgres() {
  for ((attempt=0; attempt<120; attempt++)); do
    # Ignore the temporary server that the image starts during initdb.
    if docker exec "$1" sh -ec 'test "$(cat /proc/1/comm)" = postgres && pg_isready -q -U slop -d postgres'; then
      return
    fi
    docker inspect "$1" >/dev/null || fail "Temporary database stopped unexpectedly."
    sleep 1
  done
  fail "Timed out waiting for the temporary database."
}

# PostgreSQL needs write access even to take a logical dump. Start it on an
# anonymous copy, with no network or published ports. The source stays read-only.
source_id=$(docker run --rm -d --network none --name "$source_volume-upgrade" \
  --mount "type=volume,source=$source_volume,target=/original,readonly" \
  postgres:17-alpine sh -ec '
    cp -a /original/. "$PGDATA/"
    exec docker-entrypoint.sh postgres
  ')
wait_for_postgres "$source_id"
extra=$(docker exec "$source_id" psql -XAt -U slop -d postgres -v ON_ERROR_STOP=1 -c "
  SELECT EXISTS (SELECT FROM pg_database WHERE NOT datistemplate AND datname NOT IN ('postgres','slop_chart'))
      OR EXISTS (SELECT FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' AND rolname <> 'slop')
      OR EXISTS (SELECT FROM pg_tablespace WHERE spcname NOT IN ('pg_default','pg_global'))
      OR EXISTS (SELECT FROM pg_stat_user_tables)")
[[ "$extra" == f ]] || fail "Custom cluster detected. Use a full cluster migration instead."
docker exec "$source_id" pg_dump -U slop -Fc --quote-all-identifiers slop_chart > "$backup/partial.dump"
mv "$backup/partial.dump" "$backup/slop_chart.dump"

# Compare the contents of every application table and sequence in a stable
# order. Only the aggregate digest leaves the container.
fingerprint() {
  docker exec -i "$1" bash -o pipefail -c \
    'psql -XAtq -U slop -d slop_chart -v ON_ERROR_STOP=1 | sha256sum' <<'SQL'
SET TIME ZONE 'UTC';
SELECT format('SELECT %L; SELECT to_jsonb(t)::text COLLATE "C" FROM ONLY %I.%I t ORDER BY 1;',
              format('%I.%I', nspname, relname), nspname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE relkind IN ('r','S','m') AND nspname NOT IN ('pg_catalog','information_schema')
  AND nspname NOT LIKE 'pg_toast%'
ORDER BY nspname COLLATE "C", relname COLLATE "C"
\gexec
SQL
}
original=$(fingerprint "$source_id")
echo "$original" > "$backup/rows.sha256"

# Restore to an unpublished directory. An interrupted or failed import can
# never be mistaken for a ready database by docker compose up.
stage="/var/lib/postgresql/19/import-$(basename "$backup")"
target_id=$(docker run --rm -d --network none \
  --mount "type=volume,source=$target_volume,target=/var/lib/postgresql" \
  -e "PGDATA=$stage" -e POSTGRES_USER=slop -e POSTGRES_PASSWORD=slop -e POSTGRES_DB=postgres "$image")
wait_for_postgres "$target_id"
docker exec -i "$target_id" pg_restore -U slop --exit-on-error --create -d postgres < "$backup/slop_chart.dump"
restored=$(fingerprint "$target_id")
[[ -n "$original" && "$original" == "$restored" ]] || fail "Restored data did not match the source."
docker stop -t 60 "$target_id" >/dev/null
target_id=

# The official entrypoint may already have created an empty destination.
# rmdir refuses a nonempty directory. The final rename stays on one volume.
docker run --rm --network none --entrypoint sh \
  --mount "type=volume,source=$target_volume,target=/var/lib/postgresql" \
  "$image" -ec '
    test "$(cat "$1/PG_VERSION")" = 19
    LC_ALL=C pg_controldata "$1" | grep -Eq "^Database cluster state: +shut down$"
    if [ -e "$PGDATA" ]; then rmdir "$PGDATA"; fi
    mv -T "$1" "$PGDATA"
  ' sh "$stage"
echo "Verified PostgreSQL 19 data in $target_volume. Original volume retained: $source_volume"
echo "Start with docker compose up --build -d --wait"
