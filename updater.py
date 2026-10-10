#!/usr/bin/env python3
"""
Wealth Manager v2.0 - Background Updater Daemon CLI
Usage:
    python3 updater.py start
    python3 updater.py status
    python3 updater.py stop
    python3 updater.py run     (Runs foreground in current terminal)
"""

import os
import signal
import subprocess
import sys
from pathlib import Path


class DaemonController:
    def __init__(self, root_dir: Path):
        self.root_dir = root_dir.resolve()
        self.updater_dir = self.root_dir / "updater"
        self.worker_script = self.updater_dir / "worker.py"
        self.pid_file = self.updater_dir / ".updater.pid"
        self.log_file = self.updater_dir / "updater.log"

        self._ensure_environment()

    def _ensure_environment(self):
        """Creates directory and auto-repairs file permissions without user intervention."""
        self.updater_dir.mkdir(parents=True, exist_ok=True)
        if self.worker_script.is_file():
            try:
                current_mode = self.worker_script.stat().st_mode
                # Grant executable permissions (0755 equivalent)
                self.worker_script.chmod(current_mode | 0o755)
            except OSError as err:
                print(f"[WARN] Unable to chmod worker script: {err}", file=sys.stderr)

    def _read_pid(self):
        if self.pid_file.is_file():
            try:
                pid = int(self.pid_file.read_text(encoding="utf-8").strip())
                return pid
            except (ValueError, OSError):
                return None
        return None

    def _is_running(self, pid: int) -> bool:
        if pid is None or pid <= 0:
            return False
        try:
            # Signal 0 tests if process exists and accepts signals without killing it
            os.kill(pid, 0)
            return True
        except (OSError, ProcessLookupError):
            return False

    def start(self):
        existing_pid = self._read_pid()
        if self._is_running(existing_pid):
            print(f"[STATUS] Updater daemon is already running (PID: {existing_pid}).")
            return

        if not self.worker_script.is_file():
            print(f"[ERROR] Worker script missing at: {self.worker_script}", file=sys.stderr)
            sys.exit(1)

        print("[START] Launching updater daemon in background...")
        log_handle = open(self.log_file, "a", encoding="utf-8")

        # Spawn detached background process
        process = subprocess.Popen(
            [sys.executable, str(self.worker_script)],
            cwd=str(self.root_dir),
            stdout=log_handle,
            stderr=log_handle,
            stdin=subprocess.DEVNULL,
            start_new_session=True,
        )

        self.pid_file.write_text(str(process.pid), encoding="utf-8")
        print(f"[SUCCESS] Updater daemon active (PID: {process.pid}).")
        print(f"[INFO] Live log stream writing to: {self.log_file}")

    def stop(self):
        pid = self._read_pid()
        if not self._is_running(pid):
            print("[STATUS] Updater daemon is not running.")
            if self.pid_file.is_file():
                self.pid_file.unlink()
            return

        print(f"[STOP] Stopping updater daemon (PID: {pid})...")
        try:
            os.kill(pid, signal.SIGTERM)
            print("[SUCCESS] Stop signal dispatched successfully.")
        except ProcessLookupError:
            print("[INFO] Process had already exited.")
        finally:
            if self.pid_file.is_file():
                self.pid_file.unlink()

    def status(self):
        pid = self._read_pid()
        version = self._get_version()
        print(f"=== Wealth Manager Daemon Diagnostics ===")
        print(f"Project Version : {version}")
        print(f"Root Directory  : {self.root_dir}")
        print(f"Log File        : {self.log_file}")

        if self._is_running(pid):
            print(f"Daemon Status   : RUNNING (PID: {pid})")
        else:
            print("Daemon Status   : STOPPED")

        if self.log_file.is_file():
            print("\n--- Recent Logs (Last 5 lines) ---")
            try:
                lines = self.log_file.read_text(encoding="utf-8").strip().splitlines()
                for line in lines[-5:]:
                    print(line)
            except Exception as e:
                print(f"[Error reading log tail: {e}]")

    def run_foreground(self):
        """Runs synchronously in terminal for live testing and inspection."""
        print("[RUN] Running updater worker directly in foreground. Press Ctrl+C to halt.")
        try:
            subprocess.run([sys.executable, str(self.worker_script)], cwd=str(self.root_dir))
        except KeyboardInterrupt:
            print("\n[STOP] Foreground runner halted.")

    def _get_version(self) -> str:
        version_file = self.root_dir / "VERSION"
        if version_file.is_file():
            try:
                return version_file.read_text(encoding="utf-8").strip()
            except OSError:
                return "Unknown"
        return "Not Set"


def main():
    if len(sys.argv) < 2:
        print("Usage: python3 updater.py {start|stop|status|run}")
        sys.exit(1)

    command = sys.argv[1].lower()
    project_root = Path(__file__).resolve().parent
    controller = DaemonController(project_root)

    if command == "start":
        controller.start()
    elif command == "stop":
        controller.stop()
    elif command == "status":
        controller.status()
    elif command == "run":
        controller.run_foreground()
    else:
        print(f"Unknown command: '{command}'")
        print("Valid commands: start, stop, status, run")
        sys.exit(1)


if __name__ == "__main__":
    main()