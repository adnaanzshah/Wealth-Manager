#!/usr/bin/env bash
set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${PROJECT_ROOT}"

ACTION="${1:-start}"

check_environment() {
  echo "--------------------------------------------------------"
  echo " [SYSTEM CHECK] Running Environment & Dependency Audit "
  echo "--------------------------------------------------------"

  if ! command -v python3 >/dev/null 2>&1; then
    echo "[FAIL] Python3 is not installed or not in PATH."
    exit 1
  else
    echo "[OK] Python: $(python3 --version 2>&1)"
  fi

  if ! command -v node >/dev/null 2>&1; then
    echo "[FAIL] Node.js is not installed or not in PATH."
    exit 1
  else
    echo "[OK] Node.js: $(node --version 2>&1)"
  fi

  if ! command -v npm >/dev/null 2>&1; then
    echo "[FAIL] npm is not installed or not in PATH."
    exit 1
  fi

  if [ ! -d "node_modules" ] || [ ! -d "node_modules/express" ]; then
    echo "[AUTO-FIX] Installing Express module..."
    npm install express --silent
    echo "[SUCCESS] Dependencies installed."
  else
    echo "[OK] Dependencies: express verified."
  fi
  echo "--------------------------------------------------------"
}

do_start() {
  check_environment

  if command -v termux-wake-lock >/dev/null 2>&1; then
    termux-wake-lock
    echo "[SYSTEM] Termux wake-lock active."
  fi

  if [ -f "updater.py" ]; then
    python3 updater.py start
  fi

  if [ -f ".server.pid" ]; then
    SERVER_PID=$(cat .server.pid 2>/dev/null || echo "")
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "[STATUS] Web server already running (PID: ${SERVER_PID})."
    else
      rm -f .server.pid
      SERVER_PID=""
    fi
  fi

  if [ -z "${SERVER_PID:-}" ]; then
    nohup node server.mjs > server.log 2>&1 &
    NEW_PID=$!
    echo "${NEW_PID}" > .server.pid
    echo "[SUCCESS] Web server started in background (PID: ${NEW_PID})."
  fi

  echo ""
  echo " Wealth Manager is live:"
  echo " -> http://localhost:3000"
  echo ""
}

do_stop() {
  echo "[STOP] Terminating all background services..."

  if [ -f "updater.py" ]; then
    python3 updater.py stop
  fi

  if [ -f ".server.pid" ]; then
    SERVER_PID=$(cat .server.pid 2>/dev/null || echo "")
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
      kill "$SERVER_PID" 2>/dev/null || true
      echo "[STOP] Web server terminated (PID: ${SERVER_PID})."
    fi
    rm -f .server.pid
  fi

  if command -v termux-wake-unlock >/dev/null 2>&1; then
    termux-wake-unlock
    echo "[SYSTEM] Termux wake-lock released."
  fi

  echo "[DONE] All background services stopped."
}

do_status() {
  echo "=== Wealth Manager Runtime Status ==="
  if [ -f ".server.pid" ]; then
    SERVER_PID=$(cat .server.pid 2>/dev/null || echo "")
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "Web Server   : RUNNING (PID: ${SERVER_PID}) -> http://localhost:3000"
    else
      echo "Web Server   : STOPPED"
    fi
  else
    echo "Web Server   : STOPPED"
  fi

  if [ -f "updater.py" ]; then
    python3 updater.py status
  fi
}

case "${ACTION}" in
  start) do_start ;;
  stop) do_stop ;;
  restart) do_stop; sleep 1; do_start ;;
  status) do_status ;;
  *) echo "Usage: $0 {start|stop|restart|status}"; exit 1 ;;
esac