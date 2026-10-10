#!/usr/bin/env python3
"""
Wealth Manager v2.0 - Persistent Update Engine Worker
Monitors remote Git branch, performs fast-forward pulls on version
or commit mismatch, and maintains continuous background operation.
"""

import datetime
import os
import signal
import subprocess
import sys
import time
from pathlib import Path


class UpdateWorker:
    def __init__(self, root_dir: Path, poll_interval: int = 60):
        self.root_dir = root_dir.resolve()
        self.poll_interval = poll_interval
        self.running = True

        signal.signal(signal.SIGTERM, self._shutdown_handler)
        signal.signal(signal.SIGINT, self._shutdown_handler)

    def _shutdown_handler(self, signum, frame):
        self.log("Graceful termination signal received. Exiting worker.")
        self.running = False

    def log(self, message: str):
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        print(f"[{timestamp}] {message}", flush=True)

    def read_local_version(self) -> str:
        version_path = self.root_dir / "VERSION"
        if version_path.is_file():
            try:
                return version_path.read_text(encoding="utf-8").strip()
            except OSError:
                return ""
        return ""

    def run_cmd(self, cmd: list) -> tuple:
        """Executes a system shell command safely returning (returncode, stdout, stderr)."""
        try:
            res = subprocess.run(
                cmd,
                cwd=str(self.root_dir),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                check=False
            )
            return res.returncode, res.stdout.strip(), res.stderr.strip()
        except Exception as err:
            return 1, "", str(err)

    def check_and_apply_updates(self):
        # 1. Ensure valid git repository
        code, out, _ = self.run_cmd(
            ["git", "rev-parse", "--is-inside-work-tree"])
        if code != 0 or out != "true":
            self.log("[ERROR] Not a valid Git directory. Skipping poll.")
            return

        # 2. Get active branch
        code, branch, _ = self.run_cmd(
            ["git", "rev-parse", "--abbrev-ref", "HEAD"])
        if code != 0 or not branch or branch == "HEAD":
            self.log("[WARN] Detached HEAD or unidentified branch.")
            return

        # 3. Fetch origin silently
        code, _, err = self.run_cmd(
            ["git", "fetch", "origin", branch, "--quiet"])
        if code != 0:
            self.log(f"[NETWORK] Fetch failed or offline: {err}")
            return

        # 4. Check for commit hash differences
        _, local_hash, _ = self.run_cmd(["git", "rev-parse", "HEAD"])
        _, remote_hash, _ = self.run_cmd(["git", f"origin/{branch}"])

        if local_hash == remote_hash:
            return

        # 5. Check if remote has updates (local is merge-base)
        _, base_hash, _ = self.run_cmd(
            ["git", "merge-base", "HEAD", f"origin/{branch}"])

        if local_hash == base_hash:
            # Inspect remote VERSION file before pull
            code, remote_ver, _ = self.run_cmd(
                ["git", "show", f"origin/{branch}:VERSION"])
            local_ver = self.read_local_version()

            self.log(
                f"[TRIGGER] Remote update detected ({local_hash[:7]} -> {remote_hash[:7]}).")
            if code == 0 and remote_ver != local_ver:
                self.log(f"[VERSION CHANGE] v{local_ver} -> v{remote_ver}")

            # Execute fast-forward pull
            pull_code, pull_out, pull_err = self.run_cmd(
                ["git", "pull", "--ff-only", "origin", branch])
            if pull_code == 0:
                self.log(
                    f"[SUCCESS] Updated on-the-fly. Current version: {self.read_local_version()}")
                self.self_heal_permissions()
            else:
                self.log(f"[ERROR] Fast-forward pull failed: {pull_err}")
        elif remote_hash == base_hash:
            # Local is ahead of remote
            pass
        else:
            self.log(
                "[WARN] Diverged branches detected. Rebase or merge required.")

    def self_heal_permissions(self):
        """Recursively checks and applies executable permissions to scripts in project."""
        for path in self.root_dir.glob("**/*"):
            if path.suffix in [".sh", ".py"]:
                try:
                    mode = path.stat().st_mode
                    path.chmod(mode | 0o755)
                except OSError:
                    pass

    def loop(self):
        self.log(
            f"Worker initiated. Polling branch updates every {self.poll_interval}s.")
        self.self_heal_permissions()

        while self.running:
            try:
                self.check_and_apply_updates()
            except Exception as exc:
                self.log(f"[EXCEPTION] Unhandled worker failure: {exc}")

            # Sleep in 1-second chunks to allow rapid response to stop signals
            for _ in range(self.poll_interval):
                if not self.running:
                    break
                time.sleep(1)


def main():
    root_dir = Path(__file__).resolve().parent.parent
    worker = UpdateWorker(root_dir=root_dir, poll_interval=60)
    worker.loop()


if __name__ == "__main__":
    main()
