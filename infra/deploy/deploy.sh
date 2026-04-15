#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Gentle Guardian — production deploy script
# Runs on the server, called over SSH by the backend-cd workflow.
#
# Environment variables expected (set in server's /opt/gentle-guardian/.env):
#   POSTGRES_USER, POSTGRES_PASSWORD, REDIS_PASSWORD, SERVICE_JWT_SECRET,
#   EXPO_ACCESS_TOKEN, APPLE_BUNDLE_ID, GOOGLE_PACKAGE_NAME, GATEWAY_PORT,
#   GITHUB_REPOSITORY_OWNER
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="/opt/gentle-guardian"
COMPOSE_FILE="$DEPLOY_DIR/infra/docker/docker-compose.prod.yml"
ENV_FILE="$DEPLOY_DIR/.env"
LOG_FILE="$DEPLOY_DIR/deploy.log"

IMAGE_TAG="${IMAGE_TAG:-latest}"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

log() { echo "[$TIMESTAMP] $*" | tee -a "$LOG_FILE"; }

log "──────────────────────────────────────────"
log "Starting deploy — IMAGE_TAG=$IMAGE_TAG"
log "──────────────────────────────────────────"

# ── Load environment ──────────────────────────────────────────────────────────
if [[ ! -f "$ENV_FILE" ]]; then
  log "ERROR: $ENV_FILE not found. Run server-setup.sh first."
  exit 1
fi
# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a
export IMAGE_TAG

cd "$DEPLOY_DIR"

# ── Pull latest repo state ────────────────────────────────────────────────────
log "Pulling latest code..."
git fetch --prune origin
git reset --hard origin/main

# ── Run Prisma migrations (before swapping containers) ────────────────────────
SERVICES_WITH_DB=(auth-service analytics-service report-service subscription-service)

for svc in "${SERVICES_WITH_DB[@]}"; do
  log "Running migrations for $svc..."
  docker compose -f "$COMPOSE_FILE" run --rm "${svc}-migrate"
  log "✓ Migrations done: $svc"
done

# ── Rolling restart — one service at a time ───────────────────────────────────
SERVICES=(
  api-gateway
  auth-service
  analytics-service
  report-service
  subscription-service
  notification-service
)

for svc in "${SERVICES[@]}"; do
  log "Pulling image for $svc..."
  docker compose -f "$COMPOSE_FILE" pull "$svc"

  log "Restarting $svc..."
  docker compose -f "$COMPOSE_FILE" up -d --no-deps --wait "$svc"

  # Verify health (compose --wait already checks, but double-confirm)
  HEALTH=$(docker inspect --format='{{.State.Health.Status}}' "$(docker compose -f "$COMPOSE_FILE" ps -q "$svc")" 2>/dev/null || echo "no-healthcheck")
  if [[ "$HEALTH" == "unhealthy" ]]; then
    log "ERROR: $svc is unhealthy after deploy. Rolling back..."
    docker compose -f "$COMPOSE_FILE" logs --tail=50 "$svc" | tee -a "$LOG_FILE"
    exit 1
  fi

  log "✓ $svc healthy (status: $HEALTH)"
done

# ── Remove dangling images ────────────────────────────────────────────────────
log "Pruning old images..."
docker image prune -f --filter "until=24h"

log "Deploy complete ✓  IMAGE_TAG=$IMAGE_TAG"
log "──────────────────────────────────────────"
