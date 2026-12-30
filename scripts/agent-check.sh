#!/usr/bin/env bash
# Run the same checks as .github/workflows/quality.yml, in parallel. Needs no credentials.
# --full also builds the processor and serves both apps on localhost.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

full=false
case "${1:-}" in
  "") ;;
  --full) full=true ;;
  *) echo "usage: $0 [--full]" >&2; exit 2 ;;
esac

logs="$(mktemp -d)"
pids=()
trap 'kill "${pids[@]}" 2>/dev/null || true; rm -rf "$logs"' EXIT

# Run independent commands at the same time, then print each log and fail if any failed.
# Arguments: name, app, npm script (repeated).
run_together() {
  local names=() jobs=() failed=0 i
  while (($#)); do
    npm --prefix "apps/$2" run "$3" >"$logs/$1" 2>&1 &
    names+=("$1"); jobs+=("$!"); shift 3
  done
  for i in "${!jobs[@]}"; do
    if wait "${jobs[$i]}"; then echo "PASS ${names[$i]}"; else echo "FAIL ${names[$i]}"; failed=1; fi
    cat "$logs/${names[$i]}"
  done
  return "$failed"
}

run_together \
  processor-test learning-library test  processor-lint learning-library lint  processor-typecheck learning-library typecheck \
  mobile-test mobile test  mobile-lint mobile lint  mobile-typecheck mobile typecheck

# Builds write generated types, so they start only after the typechecks finish.
if ! "$full"; then
  run_together mobile-export mobile export:web:beta
else
  if compgen -G "apps/learning-library/.env*.local" >/dev/null || [[ -e apps/learning-library/.env ]]; then
    echo "--full starts the processor, which would load your local .env files. Run it in a clean checkout." >&2
    exit 1
  fi
  export NEXT_TELEMETRY_DISABLED=1
  run_together mobile-export mobile export:web:beta  processor-build learning-library build

  api_port="${AGENT_API_PORT:-3931}"
  web_port="${AGENT_WEB_PORT:-8982}"
  (cd apps/learning-library && exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$api_port") &
  pids+=("$!")
  (cd apps/mobile && PORT="$web_port" CURIO_PROXY_ORIGIN="http://127.0.0.1:$api_port" exec node scripts/serve-static.mjs) &
  pids+=("$!")

  get() { curl --silent --show-error --noproxy 127.0.0.1 --max-time 10 --retry 20 --retry-delay 1 --retry-connrefused "$@"; }
  get --fail --output /dev/null "http://127.0.0.1:$api_port/"
  get --fail --output /dev/null "http://127.0.0.1:$web_port/"
  get --fail --output /dev/null "http://127.0.0.1:$web_port/manifest.webmanifest"
  # Without credentials the health route may report "not ready"; print it as information.
  echo "health through the web proxy: $(get --retry 0 --write-out ' [HTTP %{http_code}]' "http://127.0.0.1:$web_port/api/health")"
fi

echo "agent-check passed"
