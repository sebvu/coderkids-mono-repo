#!/usr/bin/env bash
# Deploy the static site (root index.html + kid folders) to the Cloudflare Worker "coderkids".
# Usage: scripts/deploy-cloudflare.sh [--dry-run]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v npx >/dev/null 2>&1; then
  echo "npx is required (install Node.js)" >&2
  exit 1
fi

# Wrangler is pinned to the version used for the original deployment.
# It uses the logged-in Wrangler OAuth session on this machine, or
# CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID in CI.
export WRANGLER_HIDE_BANNER="${WRANGLER_HIDE_BANNER:-true}"

npx --yes wrangler@4.176.0 deploy "$@"
