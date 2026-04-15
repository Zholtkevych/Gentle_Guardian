#!/usr/bin/env bash
# First-time local setup for Gentle Guardian backend
set -euo pipefail

SECRETS_DIR="infra/docker/secrets"

echo "→ Generating JWT RS256 key pair..."
openssl genrsa -out "$SECRETS_DIR/jwt_private_key.pem" 4096
openssl rsa -in "$SECRETS_DIR/jwt_private_key.pem" -pubout -out "$SECRETS_DIR/jwt_public_key.pem"
echo "  ✓ JWT keys generated"

echo "→ Creating placeholder Apple/Google credential files..."
touch "$SECRETS_DIR/apple_iap_key.pem"
echo '{}' > "$SECRETS_DIR/google_service_account.json"
echo "  ✓ Placeholder files created (replace with real credentials for IAP testing)"

echo "→ Installing dependencies..."
npm install
echo "  ✓ Dependencies installed"

echo ""
echo "Setup complete. To start the full stack:"
echo "  docker compose -f infra/docker/docker-compose.yml up"
echo ""
echo "To run DB migrations (after containers are up):"
echo "  docker exec gg-auth-service npx prisma migrate dev"
echo "  docker exec gg-subscription-service npx prisma migrate dev"
echo "  docker exec gg-analytics-service npx prisma migrate dev"
