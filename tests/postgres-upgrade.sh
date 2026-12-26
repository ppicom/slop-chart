#!/usr/bin/env bash
# Always isolate the fixture, including its volumes, auth secret and port bindings.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
COMPOSE_PROJECT_NAME="slop-upgrade-test-$(date +%s)-$$"
export COMPOSE_PROJECT_NAME
export PORT=0 DB_PORT=0 APP_URL=http://localhost:3000 SLOP_BACKUP_DIR="$work/backups"
cat > "$work/isolated.yml" <<'YAML'
services:
  app:
    env_file: !reset []
YAML
cat > "$work/legacy.yml" <<'YAML'
services:
  db:
    image: postgres:17-alpine
    volumes: !override
      - pgdata:/var/lib/postgresql/data
YAML
stack() { docker compose -f compose.yaml -f "$work/isolated.yml" "$@"; }
old_stack() { stack -f "$work/legacy.yml" "$@"; }
source_checksum() {
  docker run --rm --network none --entrypoint bash \
    --mount "type=volume,source=${COMPOSE_PROJECT_NAME}_pgdata,target=/original,readonly" \
    postgres:17-alpine -euo pipefail -c '
      cd /original
      test "$(cat PG_VERSION)" = 17
      find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum
    '
}
cleanup() {
  stack down --volumes --rmi local
  rm -rf "$work"
}
trap cleanup EXIT

api() {
  local cookies="$work/$1.cookies" path=$2
  shift 2
  curl -fsS -b "$cookies" -c "$cookies" -H "origin: $APP_URL" -H "x-slop-chart: 1" \
    "$url/api/$path" "$@"
}
old_stack up --build -d --wait --wait-timeout 120
url=http://$(old_stack port app 3000)
owner=$(api owner auth/sign-up/email --json '{"name":"Robin","email":"owner@example.test","password":"fixture-password"}' | jq -er .user.id)
api member auth/sign-up/email --json '{"name":"Sky","email":"player@example.test","password":"fixture-password"}' >/dev/null
team=$(api owner teams --json '{"name":"Keep us","timeZone":"UTC","cadence":"custom","days":30,"topCount":1,"penance":"Host lunch"}' | jq -er .id)
invite=$(api owner "teams/$team/invites" --json '{}' | jq -er .code)
api member "invites/$invite/join" --json '{}' >/dev/null
api member "teams/$team/flags" --json \
  "{\"id\":\"50138bc9-5475-4423-8ccf-30e2ae27e0fa\",\"round\":1,\"targetId\":\"$owner\",\"category\":\"AI code\",\"note\":\"Preserve this 🐘\"}" >/dev/null
before=$(api owner "teams/$team" | jq -Sc .)
jq -e '.standings[0].points == 1 and (.standings | length) == 2' <<< "$before" >/dev/null
old_stack stop
untouched=$(source_checksum)

# A normal "up" must not start a blank cluster over a previous installation.
if stack up -d --wait --wait-timeout 30 db; then
  echo "Expected PostgreSQL 19 to require an explicit migration" >&2
  exit 1
fi
stack logs --no-color db > "$work/legacy.log"
grep '17/docker' "$work/legacy.log" || { cat "$work/legacy.log"; exit 1; }
bash scripts/upgrade-postgres.sh
test -s "$work"/backups/pg17-*/slop_chart.dump
if bash scripts/upgrade-postgres.sh > "$work/repeat.log" 2>&1; then
  echo "A repeated migration overwrote the new cluster" >&2
  exit 1
fi
grep 'Refusing to overwrite' "$work/repeat.log"

stack up -d --wait --wait-timeout 120
url=http://$(stack port app 3000)
version=$(stack exec -T db psql -XAt -U slop -d slop_chart -c 'SHOW server_version')
[[ "$version" == 19.* ]]
[[ "$(api owner "teams/$team" | jq -Sc .)" == "$before" ]]
[[ "$(api member "teams/$team" | jq -Sc .)" == "$before" ]]
api owner "invites/$invite" | jq -e --arg team "$team" '.id == $team' >/dev/null
[[ "$(source_checksum)" == "$untouched" ]]
echo "PostgreSQL 17 → 19 preserved both sessions, the team, invite, flag and standings."
