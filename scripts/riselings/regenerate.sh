#!/bin/sh
# Regenerates every Riseling animation strip and the manifests the site and
# the Companion read. Needs Python 3 with Pillow and NumPy:
#
#   python3 -m venv /tmp/riselings-venv && /tmp/riselings-venv/bin/pip install pillow numpy
#   PYTHON=/tmp/riselings-venv/bin/python sh scripts/riselings/regenerate.sh
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PYTHON="${PYTHON:-python3}"
OUT="$ROOT/apps/web/public/riselings"
mkdir -p "$OUT"
cd "$ROOT/scripts/riselings/gen"
"$PYTHON" gen.py "$OUT"
"$PYTHON" walk.py "$OUT"
cd "$ROOT"
node scripts/riselings/sync-strips.mjs
# The generator writes plain JSON; keep it in the repository format so lint passes.
npx biome format --write "$OUT/manifest.json" "$OUT/fallbacks.json" apps/web/src/lib/riselings/strips.generated.ts apps/companion/src/lib/riselings.generated.ts
