#!/usr/bin/env bash
# Install both apps from their committed lockfiles. Needs no credentials.
# npm ci replaces any existing node_modules in each app.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

echo "node $(node --version), npm $(npm --version) (CI uses Node 22)"
npm ci --prefix apps/learning-library & processor=$!
npm ci --prefix apps/mobile & mobile=$!
status=0
wait "$processor" || status=1
wait "$mobile" || status=1
exit "$status"
