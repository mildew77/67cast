#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_DIR="$ROOT_DIR/Seminar.Web"
PUBLISH_DIR="$ROOT_DIR/.publish/67cast-api"

SSH_KEY_PATH="${SSH_KEY_PATH:?Set SSH_KEY_PATH to your local SSH private key}"
SSH_HOST="${SSH_HOST:?Set SSH_HOST to the deployment user@host}"
REMOTE_FRONTEND_DIR="${REMOTE_FRONTEND_DIR:-/var/www/multi-sites/67cast/current}"
REMOTE_BACKEND_DIR="${REMOTE_BACKEND_DIR:-/var/www/multi-sites/67cast/backend/current}"
REMOTE_SERVICE_NAME="${REMOTE_SERVICE_NAME:-67cast}"

require_command() {
  local cmd="$1"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Required command '$cmd' was not found in PATH."
    exit 1
  fi
}

require_command npm
require_command dotnet
require_command ssh
require_command scp

if [ ! -f "$SSH_KEY_PATH" ]; then
  echo "SSH key not found: $SSH_KEY_PATH"
  exit 1
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "Frontend dependencies are missing."
  echo "Run 'cd \"$FRONTEND_DIR\" && npm install' first."
  exit 1
fi

run_ssh() {
  ssh -i "$SSH_KEY_PATH" "$SSH_HOST" "$@"
}

echo "Building frontend..."
(
  cd "$FRONTEND_DIR"
  npm run build
)

echo "Publishing .NET backend..."
rm -rf "$PUBLISH_DIR"
mkdir -p "$PUBLISH_DIR"
DOTNET_CLI_HOME=/tmp dotnet publish "$BACKEND_DIR/Seminar.Web.csproj" \
  -c Release \
  --no-restore \
  -o "$PUBLISH_DIR" \
  -v quiet

echo "Preparing remote directories..."
run_ssh "sudo mkdir -p '$REMOTE_FRONTEND_DIR' '$REMOTE_BACKEND_DIR' && sudo chown -R ec2-user:ec2-user '/var/www/multi-sites/67cast'"

echo "Uploading frontend..."
scp -i "$SSH_KEY_PATH" -r "$FRONTEND_DIR/dist/." "$SSH_HOST:$REMOTE_FRONTEND_DIR/"

echo "Uploading backend..."
scp -i "$SSH_KEY_PATH" -r "$PUBLISH_DIR/." "$SSH_HOST:$REMOTE_BACKEND_DIR/"

echo "Restarting remote service..."
run_ssh "sudo systemctl restart '$REMOTE_SERVICE_NAME' && sudo systemctl status '$REMOTE_SERVICE_NAME' --no-pager -l | sed -n '1,25p'"

echo "Verifying remote API and site..."
run_ssh "curl -k -s -o /tmp/67cast_login.json -w '%{http_code}' -H 'Host: www.67cast.com' https://127.0.0.1/api/content/login && printf '\n---\n' && cat /tmp/67cast_login.json && printf '\n---\n' && curl -k -I -H 'Host: www.67cast.com' https://127.0.0.1/"

echo
echo "Production deploy completed."
echo "Site: https://www.67cast.com"
