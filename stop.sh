#!/usr/bin/env bash
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${PROJECT_ROOT}"

echo "[STOP] Shutting down Wealth Manager..."

# Stop updater daemon
if [ -f "updater.py" ]; then
  python3 updater.py stop
fi

# Stop Node server
if [ -f ".server.pid" ]; then
  SERVER_PID=$(cat .server.pid)
  if kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID"
    echo "[STOP] Web server terminated (PID: ${SERVER_PID})."
  fi
  rm -f .server.pid
fi

# Release Android wake lock if Termux API exists
if command -v termux-wake-unlock >/dev/null 2>&1; then
  termux-wake-unlock
  echo "[WAKE-LOCK] Android CPU wake lock released."
fi

echo "[CLEAN] All services stopped."