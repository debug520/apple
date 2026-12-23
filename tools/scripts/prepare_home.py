"""Assemble the entry pages in the order expected by the startup bundler."""
import hashlib
import json
from pathlib import Path

OUT = Path("dist")
MAP = Path("src/data/map-source")

# Classic scripts share global state. The order below is significant.
BEFORE_APP = (
    "enriched-photos.js?v=20261027", "leisure-photos.js?v=20261029c",
    "catalog-photos.js?v=20261029c", "hot-photos.js?v=20261030h8",
    "city-icons.js", "verified-photos.js", "photo-ui.js", "app.js?v=20261105p1",
)
AFTER_BASE = (
    "expansion-ui.js", "catalog-ui.js?v=20261027", "compact-ui.js?v=20261027c",
    "practical-ui.js?v=20261029c", "discovery-ui.js?v=20261105p2",
    "national-data.js?v=20261030h8", "national-model.js?v=20261030h8",
    "national-ui.js?v=20261030h8", "national-integration.js?v=20261030h8",
    "hot-ui.js?v=20261030h8", "atlas-data.js?v=20261030m2", "atlas-ui.js?v=20261030m2",
    "vendor-map/ol.js", "vendor-map/olms.js", "explorer-map.js",
    "explorer-centres.js", "explorer-model.js", "explorer-ui.js",
)
STYLES = (
    "compact.css?v=20261027c", "practical.css?v=20261029c", "discovery.css?v=20261029c",
    "national.css?v=20261030h8", "atlas.css?v=20261030m2", "vendor-map/ol.css",
    "explorer.css", "photo-ui.css", "city-journal.css",
)
HASHED = {
    "verified-photos.js", "photo-ui.js", "photo-ui.css", "explorer-model.js",
    "explorer-ui.js", "explorer.css", "explorer-map.js", "explorer-centres.js",
    "city-journal.css", "city-icons.js",
}


def asset(name):
    if name not in HASHED:
        return name
    content = (OUT / name).read_bytes()
    digest = hashlib.sha256(content).hexdigest()[:12]
    relative = f"release-assets/{digest}/{name}"
    target = OUT / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return relative


def scripts(names):
    return "".join(f'<script src="{asset(name)}"></script>' for name in names)


def write_centres():
    centres = json.loads((MAP / "centres.json").read_text())
    for feature in json.loads((MAP / "china.json").read_text())["features"]:
        props = feature["properties"]
        code = str(props.get("adcode"))
        if code in {"110000", "120000", "310000", "500000"}:
            centres.setdefault(code, props["center"])
    payload = json.dumps(centres, ensure_ascii=False, separators=(",", ":"))
    (OUT / "explorer-centres.js").write_text("window.EXPLORER_CENTRES=" + payload + ";")


write_centres()
basic = OUT / "basic.js"
lines = basic.read_text().splitlines()
basic.write_text("\n".join(s for s in lines if not s.startswith("const basicMine=minePage;")) + "\n")

boot = (
    '<script>if(!new URL(location.href).searchParams.get("destination")){'
    'document.documentElement.classList.add("atlasBoot");'
    'document.addEventListener("DOMContentLoaded",()=>document.documentElement.classList.remove("atlasBoot"),'
    '{once:true})}</script>'
)
styles = "".join(f'<link rel="stylesheet" href="{asset(name)}">' for name in STYLES)
html = (OUT / "travel.html").read_text().replace("浏览十座城市", "浏览二十座城市")
html = html.replace("<head>", "<head>" + boot).replace("</head>", styles + "</head>")
html = html.replace('src="city-data.js"', 'src="city-data.js?v=20261030h8"')
html = html.replace('<script src="app.js"></script>', scripts(BEFORE_APP))
html = html.replace("</body>", scripts(AFTER_BASE) + "</body>")
(OUT / "travel.html").write_text(html)
(OUT / "index.html").write_text(html)
(OUT / "travel").mkdir(exist_ok=True)
(OUT / "travel/index.html").write_text(html.replace("<head>", '<head><base href="/">'))
