#!/usr/bin/env python3
"""
Wealth Manager v2.0 - Universal Process Manager
Usage:
    python server.py start     (or: python server.py android start / windows start)
    python server.py stop
    python server.py status
    python server.py restart
"""

import os
import platform
import signal
import subprocess
import sys
import time
from pathlib import Path


class UniversalServerManager:
    def __init__(self, target_platform=None):
        self.root_dir = Path(__file__).resolve().parent
        self.system = target_platform or self._detect_platform()
        self.server_pid_file = self.root_dir / ".server.pid"
        self.updater_pid_file = self.root_dir / "updater" / ".updater.pid"
        self.server_log = self.root_dir / "server.log"
        self.updater_log = self.root_dir / "updater" / "updater.log"

    def _detect_platform(self):
        system = platform.system().lower()
        if "windows" in system:
            return "windows"
        if "linux" in system or "android" in system or "darwin" in system:
            return "android"
        return "android"

    def _read_pid(self, pid_file: Path):
        if pid_file.is_file():
            try:
                return int(pid_file.read_text(encoding="utf-8").strip())
            except (ValueError, OSError):
                return None
        return None

    def _is_running(self, pid: int) -> bool:
        if not pid or pid <= 0:
            return False
        try:
            if self.system == "windows":
                # Windows tasklist inspection
                output = subprocess.check_output(
                    f'tasklist /FI "PID eq {pid}" /NH', shell=True, text=True
                )
                return str(pid) in output
            else:
                os.kill(pid, 0)
                return True
        except (OSError, subprocess.SubprocessError):
            return False

    def _ensure_dependencies(self):
        node_modules = self.root_dir / "node_modules" / "express"
        if not node_modules.exists():
            print("[AUTO-FIX] Installing missing Express module...")
            npm_cmd = "npm.cmd" if self.system == "windows" else "npm"
            subprocess.run([npm_cmd, "install", "express",
                           "--silent"], cwd=str(self.root_dir), check=False)

    def _acquire_wake_lock(self):
        if self.system == "android":
            try:
                subprocess.run(["termux-wake-lock"], check=False,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except Exception:
                pass

    def _release_wake_lock(self):
        if self.system == "android":
            try:
                subprocess.run(["termux-wake-unlock"], check=False,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except Exception:
                pass

    def start(self):
        self._ensure_dependencies()
        self._acquire_wake_lock()

        # 1. Start Node Server (Detached)
        s_pid = self._read_pid(self.server_pid_file)
        if self._is_running(s_pid):
            print(f"[STATUS] Web Server already running (PID: {s_pid}).")
        else:
            print(
                f"[START] Launching Web Server on {self.system.capitalize()}...")
            s_log = open(self.server_log, "a", encoding="utf-8")

            if self.system == "windows":
                # Detached background creation flag for Windows
                DETACHED_PROCESS = 0x00000008
                node_proc = subprocess.Popen(
                    ["node", "server.mjs"],
                    cwd=str(self.root_dir),
                    stdout=s_log,
                    stderr=s_log,
                    stdin=subprocess.DEVNULL,
                    creationflags=DETACHED_PROCESS,
                )
            else:
                node_proc = subprocess.Popen(
                    ["node", "server.mjs"],
                    cwd=str(self.root_dir),
                    stdout=s_log,
                    stderr=s_log,
                    stdin=subprocess.DEVNULL,
                    start_new_session=True,
                )

            self.server_pid_file.write_text(
                str(node_proc.pid), encoding="utf-8")
            print(f"[SUCCESS] Web Server started (PID: {node_proc.pid}).")

        # 2. Automatically Start Updater Daemon
        u_pid = self._read_pid(self.updater_pid_file)
        if self._is_running(u_pid):
            print(f"[STATUS] Updater Daemon already running (PID: {u_pid}).")
        else:
            print("[START] Launching 15s Updater Daemon in background...")
            worker_script = self.root_dir / "updater" / "worker.py"
            u_log = open(self.updater_log, "a", encoding="utf-8")

            if self.system == "windows":
                DETACHED_PROCESS = 0x00000008
                py_proc = subprocess.Popen(
                    [sys.executable, str(worker_script)],
                    cwd=str(self.root_dir),
                    stdout=u_log,
                    stderr=u_log,
                    stdin=subprocess.DEVNULL,
                    creationflags=DETACHED_PROCESS,
                )
            else:
                py_proc = subprocess.Popen(
                    [sys.executable, str(worker_script)],
                    cwd=str(self.root_dir),
                    stdout=u_log,
                    stderr=u_log,
                    stdin=subprocess.DEVNULL,
                    start_new_session=True,
                )

            self.updater_pid_file.write_text(
                str(py_proc.pid), encoding="utf-8")
            print(f"[SUCCESS] Updater Daemon active (PID: {py_proc.pid}).")

        print("\n---------------------------------------------------------")
        print(f" Wealth Manager is live: http://localhost:3000")
        print(" (Terminal freed. All services running detached)")
        print("---------------------------------------------------------\n")

    def stop(self):
        print(f"[STOP] Halting services on {self.system.capitalize()}...")

        # Stop Updater Daemon
        u_pid = self._read_pid(self.updater_pid_file)
        if self._is_running(u_pid):
            try:
                if self.system == "windows":
                    subprocess.run(f"taskkill /F /PID {u_pid}", shell=True, check=False,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    os.kill(u_pid, signal.SIGTERM)
                print(f"[STOP] Updater Daemon halted (PID: {u_pid}).")
            except Exception:
                pass
        if self.updater_pid_file.is_file():
            self.updater_pid_file.unlink()

        # Stop Web Server
        s_pid = self._read_pid(self.server_pid_file)
        if self._is_running(s_pid):
            try:
                if self.system == "windows":
                    subprocess.run(f"taskkill /F /PID {s_pid}", shell=True, check=False,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    os.kill(s_pid, signal.SIGTERM)
                print(f"[STOP] Web Server halted (PID: {s_pid}).")
            except Exception:
                pass
        if self.server_pid_file.is_file():
            self.server_pid_file.unlink()

        self._release_wake_lock()
        print("[CLEAN] All processes stopped.")

    def status(self):
        s_pid = self._read_pid(self.server_pid_file)
        u_pid = self._read_pid(self.updater_pid_file)

        print(
            f"=== Wealth Manager Stack Status [{self.system.capitalize()}] ===")
        print(
            f"Web Server   : {'RUNNING (PID: ' + str(s_pid) + ') -> http://localhost:3000' if self._is_running(s_pid) else 'STOPPED'}")
        print(
            f"Updater 15s  : {'RUNNING (PID: ' + str(u_pid) + ')' if self._is_running(u_pid) else 'STOPPED'}")


def main():
    args = sys.argv[1:]
    target_platform = None

    if len(args) >= 2 and args[0].lower() in ["android", "windows"]:
        target_platform = args[0].lower()
        action = args[1].lower()
    elif len(args) >= 1:
        action = args[0].lower()
    else:
        print(
            "Usage: python server.py [android|windows] {start|stop|restart|status}")
        sys.exit(1)

    manager = UniversalServerManager(target_platform=target_platform)

    if action == "start":
        manager.start()
    elif action == "stop":
        manager.stop()
    elif action == "restart":
        manager.stop()
        time.sleep(1)
        manager.start()
    elif action == "status":
        manager.status()
    else:
        print(f"Unknown action: {action}")
        sys.exit(1)


if __name__ == "__main__":
    main()
