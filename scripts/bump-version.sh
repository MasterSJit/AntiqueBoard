#!/usr/bin/env bash
# usage: scripts/bump-version.sh major|minor|patch
# Updates VERSION, package.json, src-tauri/tauri.conf.json and src-tauri/Cargo.toml together.
set -euo pipefail
cd "$(dirname "$0")/.."
IFS=. read -r MA MI PA < VERSION
case "${1:-}" in
  major) MA=$((MA+1)); MI=0; PA=0 ;;
  minor) MI=$((MI+1)); PA=0 ;;
  patch) PA=$((PA+1)) ;;
  *) echo "usage: $0 major|minor|patch" >&2; exit 1 ;;
esac
NEW="$MA.$MI.$PA"
echo "$NEW" > VERSION
NEW="$NEW" python3 - <<'PY'
import json, os, re
v = os.environ["NEW"]
for p in ("package.json", "src-tauri/tauri.conf.json"):
    d = json.load(open(p))
    d["version"] = v
    open(p, "w").write(json.dumps(d, indent=2) + "\n")
p = "src-tauri/Cargo.toml"
s = open(p).read()
open(p, "w").write(re.sub(r'(?m)^version = ".*"', f'version = "{v}"', s, count=1))
PY
echo "Bumped to $NEW — now add a CHANGELOG.md entry and docs/changes/$NEW.md"
