#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# One-time server bootstrap script.
# Run this manually on a fresh Ubuntu 22.04 VPS before the first deploy.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="/opt/gentle-guardian"
SECRETS_DIR="$DEPLOY_DIR/secrets"
REPO_URL="${REPO_URL:-https://github.com/YOUR_ORG/gentle-guardian.git}"

echo "── Installing system dependencies ──"
apt-get update -qq
apt-get install -y curl git openssl wget unattended-upgrades

echo "── Installing Docker ──"
curl -fsSL https://get.docker.com | sh
usermod -aG docker "${SUDO_USER:-$USER}"

echo "── Installing Docker Compose plugin ──"
DOCKER_COMPOSE_VERSION="v2.27.1"
mkdir -p /usr/local/lib/docker/cli-plugins
curl -SL "https://github.com/docker/compose/releases/download/${DOCKER_COMPOSE_VERSION}/docker-compose-linux-x86_64" \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

echo "── Creating deploy directory ──"
mkdir -p "$DEPLOY_DIR" "$SECRETS_DIR"
git clone "$REPO_URL" "$DEPLOY_DIR" || (cd "$DEPLOY_DIR" && git pull)

echo "── Generating RS256 JWT key pair ──"
if [[ ! -f "$SECRETS_DIR/jwt_private.pem" ]]; then
  openssl genrsa -out "$SECRETS_DIR/jwt_private.pem" 2048
  openssl rsa -in "$SECRETS_DIR/jwt_private.pem" -pubout -out "$SECRETS_DIR/jwt_public.pem"
  chmod 600 "$SECRETS_DIR/jwt_private.pem"
  chmod 644 "$SECRETS_DIR/jwt_public.pem"
  echo "✓ JWT keys generated"
else
  echo "✓ JWT keys already exist — skipping"
fi

echo "── Creating .env file ──"
ENV_FILE="$DEPLOY_DIR/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  cat > "$ENV_FILE" <<'EOF'
# ── Fill in all values before first deploy ──────────────────────────────────

# Postgres (shared user across all DBs)
POSTGRES_USER=gg
POSTGRES_PASSWORD=CHANGE_ME_STRONG_PASSWORD

# Redis
REDIS_PASSWORD=CHANGE_ME_REDIS_PASSWORD

# Service-to-service JWT signing secret
SERVICE_JWT_SECRET=CHANGE_ME_64_CHAR_RANDOM_STRING

# API gateway public port
GATEWAY_PORT=3000

# Expo push notifications token
EXPO_ACCESS_TOKEN=

# IAP
APPLE_BUNDLE_ID=com.yourcompany.gentleguardian
GOOGLE_PACKAGE_NAME=com.yourcompany.gentleguardian

# Docker image owner (GitHub org or username, lowercase)
GITHUB_REPOSITORY_OWNER=your-github-username
EOF
  echo "✓ .env created — EDIT $ENV_FILE before deploying!"
else
  echo "✓ .env already exists — skipping"
fi

echo "── Setting permissions ──"
chmod +x "$DEPLOY_DIR/infra/deploy/deploy.sh"
chown -R "${SUDO_USER:-$USER}:${SUDO_USER:-$USER}" "$DEPLOY_DIR"
chmod 700 "$SECRETS_DIR"

echo ""
echo "═══════════════════════════════════════════════════"
echo " Server setup complete."
echo " Next steps:"
echo "   1. Edit $ENV_FILE with real values"
echo "   2. Copy apple_iap.p8 to $SECRETS_DIR/apple_iap.p8"
echo "   3. Copy google_service_account.json to $SECRETS_DIR/"
echo "   4. Add the following GitHub Actions secrets:"
echo "      DEPLOY_HOST    = $(hostname -I | awk '{print $1}')"
echo "      DEPLOY_USER    = ${SUDO_USER:-$USER}"
echo "      DEPLOY_SSH_KEY = (contents of ~/.ssh/id_ed25519)"
echo "      DEPLOY_PORT    = 22"
echo "      API_BASE_URL   = https://api.yourdomain.com"
echo "═══════════════════════════════════════════════════"
