#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/Seminar.Web"
FRONTEND_DIR="$ROOT_DIR/frontend"
PORTS_TO_CLEAR=(7194 5098 5173 5174 5175)

if ! command -v dotnet >/dev/null 2>&1; then
  echo "dotnet is required but was not found in PATH."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm is required but was not found in PATH."
  exit 1
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "Frontend dependencies are missing."
  echo "Run 'cd \"$FRONTEND_DIR\" && npm install' first, then re-run this script."
  exit 1
fi

cleanup() {
  if [ -n "${BACKEND_PID:-}" ] && kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi

  if [ -n "${FRONTEND_PID:-}" ] && kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
    kill "$FRONTEND_PID" >/dev/null 2>&1 || true
  fi
}

clear_port() {
  local port="$1"
  local pids

  pids="$(lsof -ti tcp:"$port" || true)"
  if [ -n "$pids" ]; then
    echo "Clearing port $port"
    # shellcheck disable=SC2086
    kill -9 $pids >/dev/null 2>&1 || true
  fi
}

trap cleanup EXIT INT TERM

for port in "${PORTS_TO_CLEAR[@]}"; do
  clear_port "$port"
done

echo "Starting .NET backend on https://localhost:7194 and http://localhost:5098"
(
  cd "$ROOT_DIR"
  DOTNET_CLI_HOME=/tmp dotnet run --project "$BACKEND_DIR" --launch-profile https
) &
BACKEND_PID=$!

echo "Starting React frontend on http://localhost:5173"
(
  cd "$FRONTEND_DIR"
  npm run dev
) &
FRONTEND_PID=$!

echo
echo "Application startup in progress."
echo "Frontend: http://localhost:5173"
echo "Backend:  https://localhost:7194"
echo "Press Ctrl+C to stop both servers."
echo

wait "$BACKEND_PID" "$FRONTEND_PID"
