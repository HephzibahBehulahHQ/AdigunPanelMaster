"""Build the actual upstream Linux app with a pinned raylib SDK.

Use --fetch-sdk to acquire source explicitly. This never changes system packages
or fetches another HB repository. Linux X11/OpenGL development packages must be
provisioned separately. Output is an upstream baseline, not a released Studio.
"""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import json
import subprocess
import sys
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / "vendor/panelmaster"
SDK = ROOT / ".work/raylib-sdk"
lock = json.loads((ROOT / "docs/NATIVE_SDK_LOCK.json").read_text())["raylib"]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--fetch-sdk", action="store_true")
parser.add_argument("--platform", choices=("native", "web"), default="native")
args = parser.parse_args()
if not (SDK / "src/raylib.h").exists():
    if not args.fetch_sdk:
        raise SystemExit("Native SDK missing. Provision Linux X11/OpenGL development packages, then use --fetch-sdk.")
    SDK.parent.mkdir(exist_ok=True)
    archive = ROOT / ".work/raylib-sdk.tar.gz"
    digest = hashlib.sha256()
    try:
        with urllib.request.urlopen(lock["archive"], timeout=60) as response, archive.open("wb") as out:
            while chunk := response.read(1024 * 1024):
                digest.update(chunk)
                out.write(chunk)
        if digest.hexdigest() != lock["sha256"]:
            raise SystemExit("Native SDK archive integrity check failed")
        SDK.mkdir(exist_ok=True)
        with tarfile.open(archive, "r:gz") as tar:
            for member in tar:
                parts = PurePosixPath(member.name).parts[1:]
                if not parts or (parts[0] != "src" and parts[0] not in ("LICENSE", "README.md")):
                    continue
                if ".." in parts or not member.isfile():
                    if member.issym() or member.islnk():
                        raise SystemExit("Native SDK contains an unexpected link")
                    continue
                target = SDK.joinpath(*parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(tar.extractfile(member).read())
    finally:
        archive.unlink(missing_ok=True)
manifest = json.loads((VENDOR / "UPSTREAM.json").read_text())
for row in manifest["files"]:
    if hashlib.sha256((VENDOR / row["path"]).read_bytes()).hexdigest() != row["sha256"]:
        raise SystemExit("Upstream native source changed: " + row["path"])
if args.platform == "web":
    subprocess.run(["make", "-C", str(SDK / "src"), "PLATFORM=PLATFORM_WEB", "RAYLIB_BUILD_MODE=RELEASE", "-j2"], check=True)
    subprocess.run([sys.executable, str(ROOT / "scripts/build_web.py"), str(SDK)], check=True)
    raise SystemExit(0)
subprocess.run(["make", "-C", str(SDK / "src"), "PLATFORM=PLATFORM_DESKTOP", "RAYLIB_BUILD_MODE=RELEASE", "-j2"], check=True)
# Run the original statics/native build functions with only local SDK search paths added.
code = """
import importlib.util,sys
from pathlib import Path
root=Path.cwd();sys.path.insert(0,str(root))
spec=importlib.util.spec_from_file_location('upstream_build',root/'build.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
sdk=Path(sys.argv[1]);m.CFLAGS.append('-I'+str(sdk/'src'));m.LIB_PATHS.append(str(sdk/'src'))
original_link=m.link
def ordered_link(cc,sources,lib_paths,links,ldflags,out_dir,out_name,extra_args=None):
    # Static raylib introduces X11/math dependencies; GNU --as-needed requires
    # those libraries AFTER raylib, unlike the upstream shared-library order.
    extra=[x for x in links if x not in ('-lraylib','-lX11','-lm','-lGL')]
    return original_link(cc,sources,lib_paths,['-lraylib','-lGL','-lX11','-lm','-lpthread','-ldl','-lrt']+extra,ldflags,out_dir,out_name,extra_args)
m.link=ordered_link
m.statics();m.linux({'ROOT':'\"..\"'})
"""
subprocess.run([sys.executable, "-c", code, str(SDK)], cwd=VENDOR, check=True)
print("Built original upstream baseline:", VENDOR / "build/panelmaster")
print("No branded UI, browser port, GUI workflow or export acceptance is implied by compilation.")
