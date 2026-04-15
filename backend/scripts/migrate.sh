#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Gentle Guardian — migration runner
#
# Usage:
#   bash scripts/migrate.sh              # deploy all services (production-safe)
#   bash scripts/migrate.sh dev          # prisma migrate dev (creates new migrations)
#   bash scripts/migrate.sh status       # show pending migrations per service
#   bash scripts/migrate.sh reset        # DANGER: drop + recreate (dev only)
#   bash scripts/migrate.sh <service>    # single service: auth|analytics|subscription
#
# Each service reads DATABASE_URL from its own .env file.
# For CI/CD the variable is injected by the workflow.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SCRIPT_DIR/.."

# Services that own a database (report-service is read-only — no migrations)
SERVICES=(auth-service analytics-service subscription-service)

# ── Helpers ───────────────────────────────────────────────────────────────────
log()  { echo "▶ $*"; }
ok()   { echo "✓ $*"; }
err()  { echo "✗ $*" >&2; exit 1; }

load_env() {
  local svc="$1"
  local env_file="$ROOT/services/$svc/.env"
  if [[ -f "$env_file" ]]; then
    # shellcheck disable=SC1090
    set -a; source "$env_file"; set +a
  fi
  if [[ -z "${DATABASE_URL:-}" ]]; then
    err "DATABASE_URL not set for $svc. Create services/$svc/.env or export it."
  fi
}

run_for() {
  local svc="$1"
  local cmd="$2"
  log "[$svc] $cmd"
  (
    cd "$ROOT/services/$svc"
    load_env "$svc"
    eval "npx prisma $cmd"
  )
  ok "[$svc] done"
}

# ── Commands ──────────────────────────────────────────────────────────────────
CMD="${1:-deploy}"
TARGET="${2:-all}"

case "$CMD" in

  deploy)
    # prisma migrate deploy — applies all pending migrations in order.
    # Safe for production: never prompts, never resets, never generates.
    if [[ "$TARGET" == "all" ]]; then
      for svc in "${SERVICES[@]}"; do
        run_for "$svc" "migrate deploy"
      done
    else
      run_for "$TARGET" "migrate deploy"
    fi
    ;;

  dev)
    # prisma migrate dev — creates a new migration from schema drift.
    # Dev-only: requires --name argument.
    NAME="${3:-}"
    if [[ -z "$NAME" ]]; then
      err "Usage: migrate.sh dev <service> <migration_name>"
    fi
    run_for "$TARGET" "migrate dev --name $NAME"
    ;;

  status)
    # Show which migrations are applied / pending per service.
    if [[ "$TARGET" == "all" ]]; then
      for svc in "${SERVICES[@]}"; do
        run_for "$svc" "migrate status"
      done
    else
      run_for "$TARGET" "migrate status"
    fi
    ;;

  reset)
    # Drop + recreate schema — destroys all data. Dev only.
    if [[ "${NODE_ENV:-development}" == "production" ]]; then
      err "migrate reset is blocked in production (NODE_ENV=production)"
    fi
    if [[ "$TARGET" == "all" ]]; then
      read -rp "This will DROP all data in all services. Type YES to confirm: " CONFIRM
      [[ "$CONFIRM" == "YES" ]] || err "Aborted"
      for svc in "${SERVICES[@]}"; do
        run_for "$svc" "migrate reset --force"
      done
    else
      run_for "$TARGET" "migrate reset --force"
    fi
    ;;

  generate)
    # Regenerate Prisma clients after schema changes (no DB needed).
    if [[ "$TARGET" == "all" ]]; then
      for svc in "${SERVICES[@]}"; do
        log "[$svc] generate"
        (cd "$ROOT/services/$svc" && npx prisma generate)
        ok "[$svc] client generated"
      done
    else
      (cd "$ROOT/services/$TARGET" && npx prisma generate)
    fi
    ;;

  *)
    echo "Unknown command: $CMD"
    echo "Usage: migrate.sh [deploy|dev|status|reset|generate] [service|all] [name]"
    exit 1
    ;;
esac
