#!/usr/bin/env bash
# ==============================================================================
# Wealth Manager v2.0 - Universal Daemon & Server Manager
# Usage:
#   ./start.sh          (default: start)
#   ./start.sh start
#   ./start.sh stop
#   ./start.sh restart
#   ./start.sh status
# ==============================================================================

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${PROJECT_ROOT}"

ACTION="${1:-start}"

# ------------------------------------------------------------------------------
# System & Dependency Self-Healing Health Checks
# ------------------------------------------------------------------------------
check_environment() {
  echo "--------------------------------------------------------"
  echo " [SYSTEM CHECK] Running Environment & Dependency Audit "
  echo "--------------------------------------------------------"

  # 1. Check Python 3
  if ! command -v python3 >/dev/null 2>&1; then
    echo "[FAIL] Python3 is not installed or not in PATH."
    exit 1
  else
    PY_VER=$(python3 --version 2>&1)
    echo "[OK] Python: ${PY_VER}"
  fi

  # 2. Check Node.js
  if ! command -v node >/dev/null 2>&1; then
    echo "[FAIL] Node.js is not installed or not in PATH."
    exit 1
  else
    NODE_VER=$(node --version 2>&1)
    echo "[OK] Node.js: ${NODE_VER}"
  fi

  # 3. Check NPM
  if ! command -v npm >/dev/null 2>&1; then
    echo "[FAIL] npm is not installed or not in PATH."
    exit 1
  fi

  # 4. Check & auto-heal Node Modules (express)
  if [ ! -d "node_modules" ] || [ ! -d "node_modules/express" ]; then
    echo "[AUTO-FIX] node_modules or 'express' missing. Installing automatically..."
    npm install --silent
    if [ ! -d "node_modules/express" ]; then
      npm install express --silent
    fi
    echo "[SUCCESS] Node dependencies installed."
  else
    echo "[OK] Dependencies: express is active and resolved."
  fi

  # 5. Check Git
  if ! command -v git >/dev/null 2>&1; then
    echo "[WARN] Git is not installed. Updater daemon will not be able to pull."
  else
    echo "[OK] Git: Installed and ready."
  fi
  echo "--------------------------------------------------------"
}

# ------------------------------------------------------------------------------
# Process Management
# ------------------------------------------------------------------------------
do_start() {
  check_environment

  # Prevent Termux process sleeping on Android
  if command -v termux-wake-lock >/dev/null 2>&1; then
    termux-wake-lock
    echo "[SYSTEM] Termux wake-lock active (CPU will remain awake)."
  fi

  # 1. Start Updater Daemon
  if [ -f "updater.py" ]; then
    python3 updater.py start
  fi

  # 2. Start Web Server
  if [ -f ".server.pid" ]; then
    SERVER_PID=$(cat .server.pid 2>/dev/null || echo "")
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "[STATUS] Web server is already running (PID: ${SERVER_PID})."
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
  echo " (Continuous background operations active)"
  echo ""
}

do_stop() {
  echo "[STOP] Terminating all Wealth Manager background services..."

  # Stop Updater
  if [ -f "updater.py" ]; then
    python3 updater.py stop
  fi

  # Stop Node Server
  if [ -f ".server.pid" ]; then
    SERVER_PID=$(cat .server.pid 2>/dev/null || echo "")
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
      kill "$SERVER_PID" 2>/dev/null || true
      echo "[STOP] Web server terminated (PID: ${SERVER_PID})."
    fi
    rm -f .server.pid
  fi

  # Release Android wake-lock
  if command -v termux-wake-unlock >/dev/null 2>&1; then
    termux-wake-unlock
    echo "[SYSTEM] Termux wake-lock released."
  fi

  echo "[DONE] All background services stopped."
}

do_status() {
  echo "=== Wealth Manager Runtime Status ==="
  
  # Server check
  if [ -f ".server.pid" ]; then
    SERVER_PID=$(cat .server.pid 2>/dev/null || echo "")
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "Web Server   : RUNNING (PID: ${SERVER_PID}) -> http://localhost:3000"
    else
      echo "Web Server   : DEAD / STALE PID"
    fi
  else
    echo "Web Server   : STOPPED"
  fi

  # Updater check
  if [ -f "updater.py" ]; then
    python3 updater.py status
  fi
}

case "${ACTION}" in
  start)
    do_start
    ;;
  stop)
    do_stop
    ;;
  restart)
    do_stop
    sleep 1
    do_start
    ;;
  status)
    do_status
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|status}"
    exit 1
    ;;
esac