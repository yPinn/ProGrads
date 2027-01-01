#!/usr/bin/env bash
# Bring production up to date: release the API if it changed, then sync the content if that changed.
# Runs on the production host, from the Release workflow of the content repo or by hand.
# Usage: release.sh [--migrate] [--allow-deletes]. See deploy/README.md.
set -euo pipefail

# In a function so that bash reads the whole script before running it through a pipe.
main() {
  # SSH sessions and runner services on macOS do not include Docker's directory.
  export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
  umask 077 # dumps contain everything in the database
  base="$HOME/ProGrads" env_file="$HOME/ProGrads/.env.production" postgres=prograds-prod-postgres-1
  local repo=yPinn/ProGrads source="$base/source" migrate="" allow_deletes="" arg
  for arg in "$@"; do
    case $arg in
      --migrate) migrate=1 ;;
      --allow-deletes) allow_deletes=1 ;;
      *) echo "Usage: release.sh [--migrate] [--allow-deletes]" >&2; exit 2 ;;
    esac
  done

  # --- API: the newest main commit that passed CI ---
  [[ -d $source/.git ]] || git clone -q "https://github.com/$repo.git" "$source"
  git -C "$source" fetch -q origin main
  local runs target
  runs=$(curl -fsSL "https://api.github.com/repos/$repo/actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=1")
  [[ $runs =~ \"head_sha\":\ *\"([0-9a-f]{40})\" ]] || { echo "No main commit has passed CI." >&2; exit 1; }
  target=${BASH_REMATCH[1]}
  git -C "$source" merge-base --is-ancestor "$target" origin/main

  # Compared with the last release made here, not with what is live: a rollback stays until the API changes again.
  local last_file="$base/.last-api-release" last
  [[ -s $last_file ]] || live_commit >"$last_file"
  last=$(<"$last_file")
  # Everything the image is built from, see prograds-api.Dockerfile. On a new host $last is no commit, which counts as changed.
  if git -C "$source" merge-base --is-ancestor "$target" "$last" 2>/dev/null || git -C "$source" diff --quiet "$last" "$target" -- apps/api packages tools/content-sync \
    package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json \
    deploy/compose.prod.yaml deploy/prograds-api.Dockerfile deploy/prograds-api.Dockerfile.dockerignore 2>/dev/null; then
    echo "API: unchanged since ${last:0:12}"
  else
    local code=0
    dump=""
    [[ -z $migrate ]] || backup
    git -C "$source" show "$target:deploy/release-api.sh" >"$base/.release-api.sh"
    MIGRATE_AFTER_BACKUP="$dump" bash "$base/.release-api.sh" "${target:0:12}" </dev/null || code=$?
    # 3 means unhealthy and rolled back: record it too, so that scheduled runs do not try it again and again.
    [[ $code != 0 && $code != 3 ]] || echo "$target" >"$last_file"
    [[ $code == 0 ]] || exit "$code"
  fi

  # --- Content ---
  content=${CONTENT_DIR:-}
  if [[ -z $content ]]; then
    content="$HOME/ProGrads-content"
    GIT_LFS_SKIP_SMUDGE=1 git -C "$content" pull -q --ff-only
  fi
  local state
  state="$(git -C "$content" rev-parse HEAD) $(live_commit)" # the image carries the seed and the sync
  if [[ -f $base/.last-sync && $(<"$base/.last-sync") == "$state" ]]; then
    echo "Content: unchanged"
    return
  fi

  # Rehearse on a copy restored from the backup: proves the backup works, and shows what the sync would remove.
  backup
  trap 'docker exec "$postgres" dropdb -U prograds --if-exists prograds_rehearsal </dev/null' EXIT
  docker exec "$postgres" dropdb -U prograds --if-exists prograds_rehearsal </dev/null
  docker exec "$postgres" createdb -U prograds prograds_rehearsal </dev/null
  docker exec -i "$postgres" pg_restore -U prograds -d prograds_rehearsal --exit-on-error <"$dump"
  local before after lost
  before=$(row_counts prograds_rehearsal)
  sync_into prograds_rehearsal || { echo "The rehearsal failed. Production content is unchanged." >&2; exit 1; }
  after=$(row_counts prograds_rehearsal)
  [[ -n $before && -n $after ]] || { echo "Could not count rows. Production content is unchanged." >&2; exit 1; }
  lost=$(awk 'NR == FNR { now[$1] = $2; next } $2 - now[$1] > $2 * 0.05 { print "  " $1 ": " $2 " -> " now[$1] + 0 }' \
    <(echo "$after") <(echo "$before"))
  if [[ -n $lost ]]; then
    echo "The sync removes more than 5% of these tables:" >&2
    echo "$lost" >&2
    [[ -n $allow_deletes ]] || { echo "Production content is unchanged. If this is intended, run again with --allow-deletes." >&2; exit 1; }
  fi

  sync_into prograds || { echo "The sync failed part-way. Fix and run again, or restore $dump, see deploy/README.md." >&2; exit 1; }
  echo "$state" >"$base/.last-sync"
  # Keeps the newest 14 dumps; names sort by time.
  local old
  for old in $(ls -1 "$base/backups" | sort -r | tail -n +15); do rm -f "$base/backups/$old"; done
  echo "Content: synced, backup at $dump"
}

live_commit() { sed -n 's/^PROGRADS_API_IMAGE=.*git-//p' "$env_file"; }

# Sets $dump. The name appears only once the dump is complete.
backup() {
  mkdir -p "$base/backups"
  dump="$base/backups/$(date +%Y%m%d-%H%M%S).dump"
  docker exec "$postgres" pg_dump -U prograds -Fc prograds </dev/null >"$dump.part"
  mv "$dump.part" "$dump"
}

row_counts() {
  docker exec "$postgres" psql -U prograds -d "$1" -AtF' ' -c "
    select table_name, (xpath('//c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]
    from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1" </dev/null
}

sync_into() {
  docker compose --env-file "$env_file" -f "$base/releases/$(live_commit)/deploy/compose.prod.yaml" \
    run --rm --no-deps -T -v "$content:/content:ro" -e CONTENT_DIR=/content -e SYNC_DB="$1" api \
    sh -c 'export DATABASE_URL="${DATABASE_URL%/*}/$SYNC_DB"
      pnpm --filter @prograds/db db:seed && pnpm --filter @prograds/content-sync sync' </dev/null
}

main "$@"
