"""Compile/run original upstream CAD model/solver paths without graphics.

Linker section elimination removes unused renderer functions. No application/UI
behavior or native renderer dependency is stubbed or claimed by this check.
"""
from pathlib import Path
import hashlib
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / "vendor/panelmaster"
manifest = json.loads((VENDOR / "UPSTREAM.json").read_text())
for row in manifest["files"]:
    data = (VENDOR / row["path"]).read_bytes()
    if hashlib.sha256(data).hexdigest() != row["sha256"]:
        raise SystemExit("Native source changed: " + row["path"])
out = ROOT / ".work/native-model-check"
out.parent.mkdir(exist_ok=True)
include_dirs = ["include", "origami/include", "libs/raylib_web", "libs/cjson", "libs/pdfgen", "libs/ttf2mesh", "libs/dxfout", "libs/svg"]
command = ["gcc", "-std=gnu11", "-O1", "-g", "-ffunction-sections", "-fdata-sections"]
command += ["-I" + str(VENDOR / path) for path in include_dirs]
command += [str(ROOT / "tests/native/model_check.c")]
command += [str(VENDOR / "src" / name) for name in ("solver.c", "surfaces.c", "utils.c")]
command += ["-Wl,--gc-sections", "-lm", "-o", str(out)]
subprocess.run(command, cwd=ROOT, check=True)
subprocess.run([str(out)], cwd=ROOT, check=True)
print("Original native source integrity and model checks passed; GUI/file exports remain untested")
