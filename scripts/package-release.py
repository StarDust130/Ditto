"""Verify the WXT ZIP against the build and write the release assets."""
import hashlib
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

version = json.loads(Path("package.json").read_text())["version"]
tag = sys.argv[1] if len(sys.argv) > 1 else f"v{version}"
if tag != f"v{version}" or not re.fullmatch(r"v\d+\.\d+\.\d+", tag):
    sys.exit("Release tag must match package.json (vX.Y.Z).")

output = Path(".output")
source = output / f"ditto-{version}-chrome.zip"
build = output / "chrome-mv3"
destination = output / "release"
destination.mkdir(exist_ok=True)

with ZipFile(source) as archive:
    manifest = json.loads(archive.read("manifest.json"))
    if manifest["version"] != version or manifest.get("name") != "Ditto":
        sys.exit("Unexpected release manifest.")
    expected = {str(path.relative_to(build)) for path in build.rglob("*") if path.is_file()}
    actual = [file for file in archive.namelist() if not file.endswith("/")]
    if sorted(actual) != sorted(expected):
        sys.exit("Release ZIP does not match the production build.")
    for file in actual:
        path = Path(file)
        if (any(part.startswith(".") or part in {"tests", "node_modules", "fixtures"} for part in path.parts)
                or path.suffix in {".map", ".ts", ".tsx", ".env"}):
            sys.exit(f"Unexpected release entry: {file}")
        data = archive.read(file)
        if data != (build / path).read_bytes() or re.search(rb"gsk_[A-Za-z0-9_-]{24,}", data):
            sys.exit(f"Unexpected release content: {file}")

asset = destination / f"ditto-{tag}-chromium.zip"
archive_bytes = source.read_bytes()
asset.write_bytes(archive_bytes)
asset.with_suffix(".zip.sha256").write_text(f"{hashlib.sha256(archive_bytes).hexdigest()}  {asset.name}\n")
print(asset)
