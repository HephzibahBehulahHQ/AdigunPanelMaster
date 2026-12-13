"""Isolated Xvfb startup/menu capture of the real upstream baseline, not UI acceptance."""
from pathlib import Path
import hashlib
import json
import os
import struct
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / "vendor/panelmaster"
out = ROOT / ".work"
out.mkdir(exist_ok=True)
report = {"kind": "upstream-native-startup-smoke", "workflow_acceptance": False}
with (out / "native-startup.log").open("w") as log:
    process = subprocess.Popen([str(VENDOR / "build/panelmaster")], cwd=VENDOR, stdout=log, stderr=subprocess.STDOUT)
    try:
        window = None
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError("Native app exited during startup")
            result = subprocess.run(["xdotool", "search", "--onlyvisible", "--name", "panelmaster vBETA1.3.1"], capture_output=True, text=True)
            if result.returncode == 0 and result.stdout.strip():
                window = result.stdout.splitlines()[0]
                break
            time.sleep(0.1)
        if window is None:
            raise RuntimeError("Native app window did not appear")
        time.sleep(1)
        subprocess.run(["xdotool", "windowsize", window, "1280", "800"], check=True)
        time.sleep(0.5)
        for name, click in [("native-baseline.png", False), ("native-menu.png", True)]:
            if click:
                subprocess.run(["xdotool", "mousemove", "--window", window, "25", "10", "click", "1"], check=True)
                time.sleep(0.3)
            path = out / name
            subprocess.run(["import", "-window", window, str(path)], check=True)
            raw = path.read_bytes()
            if raw[:8] != b"\x89PNG\r\n\x1a\n":
                raise RuntimeError("Native capture is not PNG")
            width, height = struct.unpack(">II", raw[16:24])
            if width < 640 or height < 480:
                raise RuntimeError("Native window capture is unexpectedly small")
            report[name] = {"width": width, "height": height, "sha256": hashlib.sha256(raw).hexdigest()}
        if process.poll() is not None:
            raise RuntimeError("Native process exited during capture")
        report["visible_window"] = True
        report["process_alive_after_capture"] = True
        print(json.dumps(report, indent=2))
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        (out / "native-smoke.json").write_text(json.dumps(report, indent=2) + "\n")
