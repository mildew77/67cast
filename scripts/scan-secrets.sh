#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(git rev-parse --show-toplevel)"
cd "$ROOT_DIR"
SCANNER="${GITLEAKS_BIN:-gitleaks}"
if ! command -v "$SCANNER" >/dev/null 2>&1; then
  if [ -x "$ROOT_DIR/.local/bin/gitleaks" ]; then
    SCANNER="$ROOT_DIR/.local/bin/gitleaks"
  else
    echo "Install Gitleaks before committing or pushing." >&2
    exit 1
  fi
fi
if [ "${1:-history}" = "staged" ]; then
  exec "$SCANNER" git --pre-commit --staged --redact --no-banner .
fi
exec "$SCANNER" git --redact --no-banner .
