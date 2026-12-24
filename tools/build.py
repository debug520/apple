"""Build and verify the static site from a checkout of the repository."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
SCRIPTS = ROOT / "tools/scripts"
TESTS = ROOT / "tools/tests"


def run(*args):
    subprocess.run(args, check=True, cwd=ROOT)


def prepare(name):
    run(sys.executable, SCRIPTS / f"{name}.py")


def check(name):
    run("node", TESTS / f"check_{name}.cjs")


def unpack_assets():
    OUT.mkdir(exist_ok=True)
    # Preserve the original filename order across folders. Some images overlap.
    archives = sorted((ROOT / "assets").glob("*/assets-*.zip"), key=lambda p: p.name)
    if not archives:
        raise FileNotFoundError("No assets found in assets/*/")
    for archive in archives:
        with ZipFile(archive) as bundle:
            bundle.extractall(OUT)


def copy_web_files():
    # The public URLs stay flat even though the source is grouped by feature.
    files = {
        "guides": (
            "expansion-ui.js catalog-ui.js compact-ui.js compact.css practical-ui.js "
            "practical.css discovery-ui.js discovery.css city-journal.css city-icons.js "
            "national-model.js national-ui.js national-integration.js national.css "
            "destinations.html hot-ui.js chengji.svg"
        ),
        "map": "atlas-ui.js atlas.css explorer-model.js explorer-ui.js explorer-map.js explorer.css",
        "photos": "photo-ui.js photo-ui.css",
    }
    for folder, names in files.items():
        for name in names.split():
            shutil.copyfile(ROOT / "src" / folder / name, OUT / name)


def main():
    os.environ["PYTHONUTF8"] = "1"
    unpack_assets()
    copy_web_files()

    # Validate the original 20 guides before appending the next eight.
    for step in ("enrich", "enrich_leisure", "enrich_catalog"):
        prepare(step)
    run(sys.executable, TESTS / "check_catalog.py")
    for step in ("enrich_hot", "prepare_national", "prepare_atlas",
                 "prepare_verified_photos", "prepare_home"):
        prepare(step)

    for name in ("national-ui", "national-integration", "atlas-ui", "explorer-ui",
                 "city-icons", "photo-ui", "verified-photos"):
        run("node", "--check", OUT / f"{name}.js")
    for name in ("national", "hot", "atlas", "explorer", "micro_route", "photos", "search"):
        check(name)

    run("node", SCRIPTS / "export_seo.cjs")
    try:
        from PIL import Image
    except ImportError:
        run(sys.executable, "-m", "pip", "install", "--quiet", "-r",
            SCRIPTS / "requirements-web-images.txt")
    for step in ("prepare_web_images", "prepare_seo", "prepare_ai_access",
                 "prepare_startup", "prepare_offline"):
        prepare(step)
    check("startup")
    run(sys.executable, TESTS / "check_delivery.py")
    check("resilience")


if __name__ == "__main__":
    main()
