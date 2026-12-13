"""Isolated Xvfb startup/menu capture of the real upstream baseline, not UI acceptance."""
from pathlib import Path
import hashlib
import json
import re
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
        # Upstream starts at 500x500, centered. Move before enlarging so the
        # capture fits the virtual screen instead of being clipped at its edge.
        subprocess.run(["xdotool", "windowmove", "--sync", window, "0", "0"], check=True)
        subprocess.run(["xdotool", "windowsize", "--sync", window, "1280", "800"], check=True)
        subprocess.run(["xdotool", "windowfocus", "--sync", window], check=True)
        time.sleep(0.5)
        for name, click in [("native-baseline.png", False), ("native-menu.png", True)]:
            if click:
                # Immediate-mode UI must observe both edges in separate frames.
                subprocess.run(["xdotool", "mousemove", "--sync", "--window", window, "25", "10"], check=True)
                time.sleep(0.2)
                subprocess.run(["xdotool", "mousedown", "1"], check=True)
                time.sleep(0.2)
                subprocess.run(["xdotool", "mouseup", "1"], check=True)
                time.sleep(0.5)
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
        # A live window alone cannot establish that the menu actually opened.
        # Enlarge only the actual menu region for readable OCR at native font size.
        menu_ocr = out / "native-menu-ocr.png"
        subprocess.run(["convert", str(out / "native-menu.png"), "-crop", "280x100+10+0", "+repage", "-resize", "400%", "-bordercolor", "#484848", "-border", "20", str(menu_ocr)], check=True)
        text = subprocess.run(
            ["tesseract", str(menu_ocr), "stdout", "--psm", "6"],
            capture_output=True, text=True, check=True,
        ).stdout
        (out / "native-menu-ocr.txt").write_text(text)
        print("Observed native menu OCR:", repr(text), flush=True)
        normalized = " ".join(text.lower().split())
        # The upstream spaced pixel font loses N and confuses O/D in OCR.
        # Require both distinct commands, tolerating only those leading glyphs.
        if not re.search(r"\b(?:n)?ew panel\b", normalized) or not re.search(r"\b[od]?pen panel\b", normalized):
            raise RuntimeError("File menu entries were not observed in the actual capture")
        report["file_menu_entries_observed"] = ["New Panel", "Open Panel"]
        report["menu_ocr_raw"] = text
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
