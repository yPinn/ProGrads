#!/usr/bin/env bash
# Release one commit of the API on the production host. Usage: release-api.sh [commit, 12 hex chars]
# Defaults to the latest main. An image that is already built is reused, so this also rolls back.
# See deploy/README.md.
set -euo pipefail

# In a function so that bash reads the whole script before running it through a pipe.
main() {
  # SSH sessions on macOS do not include Docker's directory.
  export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
  local repo=https://github.com/yPinn/ProGrads.git base="$HOME/ProGrads"
  local env_file="$base/.env.production" commit="${1:-}"
  [[ -n $commit ]] || commit=$(git ls-remote "$repo" refs/heads/main | cut -c1-12)
  [[ $commit =~ ^[0-9a-f]{12}$ ]] || { echo "Expected 12 hex characters, got '$commit'." >&2; exit 1; }
  grep -q '^PROGRADS_API_IMAGE=' "$env_file"

  local dir="$base/releases/$commit" previous
  previous=$(sed -n 's/^PROGRADS_API_IMAGE=.*git-//p' "$env_file")
  # A shell variable wins over the env file, which keeps the old image until this release is healthy.
  export PROGRADS_API_IMAGE="prograds-api:git-$commit"
  local compose=(docker compose --env-file "$env_file" -f "$dir/deploy/compose.prod.yaml")

  # Needed even when the image exists: the compose file is read from here.
  [[ -d $dir/.git ]] || git clone -q "$repo" "$dir"
  git -C "$dir" checkout -q "$commit"
  if ! docker image inspect "$PROGRADS_API_IMAGE" >/dev/null 2>&1; then
    docker build -f "$dir/deploy/prograds-api.Dockerfile" -t "$PROGRADS_API_IMAGE" "$dir"
  fi

  local status
  status=$("${compose[@]}" run --rm --no-deps -T api pnpm --filter @prograds/db exec prisma migrate status 2>&1 </dev/null) || true
  if grep -q "not yet been applied" <<<"$status"; then
    echo "$status" >&2
    # release.sh --migrate passes the dump it has just made.
    if [[ ! -s ${MIGRATE_AFTER_BACKUP:-} ]]; then
      echo "Stopped before switching: run release.sh --migrate to back up and migrate, see deploy/README.md." >&2
      exit 1
    fi
    "${compose[@]}" run --rm --no-deps -T api pnpm --filter @prograds/db db:deploy </dev/null
  fi
  # Exits non-zero for other reasons too, such as a rollback, so only an unreachable database is fatal.
  grep -q "migrations\{0,1\} found" <<<"$status" || { echo "$status" >&2; exit 1; }

  echo "Switching from $previous to $commit. To go back, run this script with: $previous"
  if ! "${compose[@]}" up -d --no-deps --no-build --wait api; then
    "${compose[@]}" logs --tail 50 api >&2 || true
    echo "$commit is unhealthy. Going back to $previous." >&2
    PROGRADS_API_IMAGE="prograds-api:git-$previous" "${compose[@]}" up -d --no-deps --no-build --wait api
    exit 3
  fi
  sed -i.bak "s|^PROGRADS_API_IMAGE=.*|PROGRADS_API_IMAGE=$PROGRADS_API_IMAGE|" "$env_file"
  echo "Released $commit."
}

main "$@"
