#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
BUN="${BUN:-$(command -v bun || echo "$HOME/.bun/bin/bun")}"

if [ ! -x "$BUN" ]; then
  echo "Bun was not found. Set BUN or install Bun." >&2
  exit 1
fi

rm -rf dist
mkdir -p dist

"$BUN" build src/backend/index.ts \
  --outfile dist/backend.js \
  --target bun \
  --format esm \
  --loader .css=text

"$BUN" build src/frontend/index.ts \
  --outfile dist/frontend.js \
  --target browser \
  --format esm \
  --loader .css=text

echo "Built dist/backend.js and dist/frontend.js"
