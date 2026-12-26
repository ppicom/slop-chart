# Upgrade the local database from PostgreSQL 17 to 19

Use this once for a Slop Chart Compose installation that already has PostgreSQL 17 data. Fresh installations can use the [normal startup command](../README.md#run-locally). This procedure only affects local Docker volumes. For a managed database such as Railway, follow the provider’s major upgrade process.

## Before starting

- Use the same Compose project name and Docker context as the original installation. Check the current database mount with `docker inspect "$(docker compose ps -aq db)" --format '{{json .Mounts}}'`. The original volume is usually `slop-chart_pgdata`.
- Use Bash, Docker Compose and `jq`. Allow enough free space for a working copy of the old cluster, a logical dump and the restored database.
- Stop any separate development servers and other writers. Keep them stopped until verification finishes. Never use `docker compose down -v` or prune volumes during the upgrade.
- The [upgrade script](../scripts/upgrade-postgres.sh) expects the original Compose configuration, with the `slop` role and `slop_chart` database. Use a [full cluster migration](https://www.postgresql.org/docs/19/upgrading.html) for custom roles, tablespaces, additional databases or a customized server.

## Migrate and verify

From the project directory, with the new files checked out, run these commands in order. Stop if any command fails.

```sh
docker compose stop
bash scripts/upgrade-postgres.sh
docker compose up --build -d --wait
docker compose exec db psql -U slop -d slop_chart -c 'SHOW server_version'
curl -fsS http://localhost:3000/api/health
```

Use your configured app port if different. Check the health response for `{"ok":true}`, sign in, and verify your teams, scores and past rounds.

The script mounts the old `pgdata` volume read-only and starts PostgreSQL 17 on an isolated copy. It saves a private `slop_chart.dump` and a data checksum under `~/.local/state/slop-chart/backups/`. Set `SLOP_BACKUP_DIR` to use another directory outside the repository. The dump contains private account and session data. Keep it protected and copy it to your usual secure backup destination.

PostgreSQL 19 restores the dump into a staging directory on `pgdata19`. The script compares the table and sequence data, stops the staging server, and moves the verified cluster into place. It refuses to overwrite an existing target. The [official image](https://hub.docker.com/_/postgres) now uses `/var/lib/postgresql/19/docker` under the parent volume. The old cluster remains visible read-only at `/var/lib/postgresql/17/docker` so the image can detect an unmigrated installation.

## Recovery

If migration fails, preserve both volumes and the backup. The original 17 volume remains available. A failed restore stays outside the active 19 data directory. Fix the reported problem before retrying.

To roll back **before accepting writes on 19**, stop the stack and use the original 17 Compose definition with the same project name. For example, from a clone with the original history, run

```sh
docker compose stop
git show b6f336e:compose.yaml | docker compose -f - up --build -d --wait
```

If anyone wrote to 19 after the switch, preserve those changes separately and reconcile them before rolling back. The frozen 17 volume contains only the data from the time of the upgrade.
