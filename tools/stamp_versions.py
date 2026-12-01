#!/usr/bin/env python3
"""Stamp cache-busting versions into index.html.

Every local <script src="..."> and <link href="..."> in index.html gets ?v=<hash>,
where <hash> is the first 10 hex characters of the SHA-256 of that file, so a URL
changes exactly when its file changes. A site version (a hash over index.html and
every stamped file) goes into <meta name="site-version"> and version.json; the page
compares the two to notice that the iPad is showing an old copy of index.html.

    python3 tools/stamp_versions.py          # rewrite index.html and version.json
    python3 tools/stamp_versions.py --check  # exit 1 if anything is out of date

The GitHub Actions workflow .github/workflows/stamp-versions.yml runs this on every
pull request and every push to main, so nobody has to bump a version by hand.
"""
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
VERSION_JSON = ROOT / "version.json"

# src="js/x.js" or src="js/x.js?v=anything"; local paths only (no scheme, no //).
ASSET = re.compile(r'(<(?:script|link)\b[^>]*?\b(?:src|href)=")(?![a-z]+:|//|#)([^"?#]+\.(?:js|css))(?:\?v=[^"]*)?(")')
META = re.compile(r'<meta name="site-version" content="[^"]*">')


def short_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:10]


def stamp(html: str):
    hashes = {}

    def repl(m):
        path = m.group(2)
        f = ROOT / path
        if not f.is_file():
            raise SystemExit(f"stamp_versions: {path} is linked from index.html but does not exist")
        h = hashes[path] = short_hash(f.read_bytes())
        return f"{m.group(1)}{path}?v={h}{m.group(3)}"

    html = ASSET.sub(repl, html)
    # The site version covers the page itself (minus the meta line) and every asset.
    basis = re.sub(META.pattern + r"\n?", "", html) + "".join(f"{p}={h}\n" for p, h in sorted(hashes.items()))
    version = short_hash(basis.encode("utf-8"))
    tag = f'<meta name="site-version" content="{version}">'
    if META.search(html):
        html = META.sub(tag, html)
    else:
        html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + tag, 1)
    return html, version


def main():
    check = "--check" in sys.argv[1:]
    old_html = INDEX.read_text(encoding="utf-8")
    new_html, version = stamp(old_html)
    new_json = json.dumps({"version": version}) + "\n"
    old_json = VERSION_JSON.read_text(encoding="utf-8") if VERSION_JSON.exists() else ""
    stale = new_html != old_html or new_json != old_json
    if check:
        if stale:
            print("Asset versions are out of date: run python3 tools/stamp_versions.py")
            sys.exit(1)
        print(f"Asset versions up to date (site version {version})")
        return
    if new_html != old_html:
        INDEX.write_text(new_html, encoding="utf-8")
    if new_json != old_json:
        VERSION_JSON.write_text(new_json, encoding="utf-8")
    print(f"{'Stamped' if stale else 'Already up to date'}: site version {version}")


if __name__ == "__main__":
    main()
