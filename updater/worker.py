#!/usr/bin/env python3
"""
Wealth Manager v2.0 - Synchronized Clock-Aligned Updater Worker
Fires at :00 second marks, checks ONLY the remote VERSION file,
and pulls updates exclusively when a version or channel change is detected.
"""

import datetime
import os
import signal
import subprocess
import sys
import time
from pathlib import Path


class SynchronizedUpdateWorker:
    def __init__(self, root_dir: Path):
        self.root_dir = root_dir.resolve()
        self.running = True

        signal.signal(signal.SIGTERM, self._shutdown_handler)
        signal.signal(signal.SIGINT, self._shutdown_handler)

    def _shutdown_handler(self, signum, frame):
        self.log("Worker termination signal received. Halting.")
        self.running = False

    def log(self, message: str):
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        print(f"[{timestamp}] {message}", flush=True)

    def parse_version_manifest(self, raw_text: str) -> dict:
        data = {"version": "Unknown", "channel": "development", "codename": "N/A"}
        for line in raw_text.splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                key, val = line.split("=", 1)
                data[key.strip().lower()] = val.strip()
        return data

    def read_local_manifest(self) -> dict:
        v_path = self.root_dir / "VERSION"
        if v_path.is_file():
            try:
                return self.parse_version_manifest(v_path.read_text(encoding="utf-8"))
            except OSError:
                pass
        return {"version": "0.0.0", "channel": "development", "codename": "Local"}

    def run_cmd(self, cmd: list) -> tuple:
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

    def sleep_until_next_minute(self):
        now = datetime.datetime.now()
        seconds_to_wait = 60 - now.second - (now.microsecond / 1_000_000.0)
        if seconds_to_wait <= 0.05:
            seconds_to_wait = 60.0

        target_time = now + datetime.timedelta(seconds=seconds_to_wait)
        while self.running and datetime.datetime.now() < target_time:
            time.sleep(min(0.5, (target_time - datetime.datetime.now()).total_seconds()))

    def check_for_version_change(self):
        code, out, _ = self.run_cmd(["git", "rev-parse", "--is-inside-work-tree"])
        if code != 0 or out != "true":
            self.log("[ERROR] Not inside a valid Git tree. Poll skipped.")
            return

        code, branch, _ = self.run_cmd(["git", "rev-parse", "--abbrev-ref", "HEAD"])
        if code != 0 or not branch or branch == "HEAD":
            return

        code, _, err = self.run_cmd(["git", "fetch", "origin", branch, "--quiet"])
        if code != 0:
            self.log(f"[NETWORK] Remote unreachable: {err}")
            return

        code, remote_ver_text, _ = self.run_cmd(["git", "show", f"origin/{branch}:VERSION"])
        if code != 0:
            self.log("[WARN] Remote repository does not contain a VERSION file.")
            return

        local_info = self.read_local_manifest()
        remote_info = self.parse_version_manifest(remote_ver_text)

        status_tag = f"[{remote_info.get('channel', 'unknown').upper()}]"
        self.log(f"Probe complete: Local v{local_info['version']} ({local_info['channel']}) "
                 f"<-> Remote v{remote_info['version']} {status_tag}")

        if local_info != remote_info:
            self.log(f"[UPDATE TRIGGER] Version divergence detected: "
                     f"v{local_info['version']} -> v{remote_info['version']} ({remote_info['channel']})")

            pull_code, _, pull_err = self.run_cmd(["git", "pull", "--ff-only", "origin", branch])
            if pull_code == 0:
                self.log(f"[SUCCESS] Updated to v{remote_info['version']} on the fly.")
                self.self_heal_permissions()
            else:
                self.log(f"[ERROR] Fast-forward pull failed: {pull_err}")
        else:
            self.log(f"[IDLE] No version changes detected. Local is up-to-date.")

    def self_heal_permissions(self):
        for path in self.root_dir.glob("**/*"):
            if path.suffix in [".sh", ".py"]:
                try:
                    mode = path.stat().st_mode
                    path.chmod(mode | 0o755)
                except OSError:
                    pass

    def run_loop(self):
        local = self.read_local_manifest()
        self.log(f"Updater daemon initialized on clock sync (:00). Active Version: v{local['version']} [{local['channel']}]")
        self.self_heal_permissions()

        while self.running:
            self.sleep_until_next_minute()
            if not self.running:
                break
            self.check_for_version_change()


def main():
    root = Path(__file__).resolve().parent.parent
    worker = SynchronizedUpdateWorker(root)
    worker.run_loop()


if __name__ == "__main__":
    main()