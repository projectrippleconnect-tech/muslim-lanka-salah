#!/usr/bin/env bash
# Every Node unit, data, bridge and mobile suite. Needs Node 20+, no npm packages.
# This list is the single source of truth: CI (.github/workflows/ci.yml) and `npm run test` both call this script.
# Add a new release's suites here, not in the workflow.
set -uo pipefail
cd "$(dirname "$0")/.."
failed=0; passed=0
run() { echo "::group::$*"; if bash -c "$*"; then passed=$((passed+1)); else failed=$((failed+1)); echo "FAILED: $*"; fi; echo "::endgroup::"; }
run 'python3 tools/build/build.py --check'
run 'node tests/unit/test-build.mjs'
run 'node tests/unit/test-supabase-v21.mjs'
run 'node tests/unit/test-v23.mjs'
run 'node tests/unit/test-v24.mjs'
run 'node tests/unit/test-v25.mjs'
run 'node tests/unit/test-v26.mjs'
run 'node tests/unit/test-v27.mjs'
run 'node tests/unit/test-v29.mjs'
run 'node tests/unit/test-v30.mjs'
run 'node tests/unit/test-v31.mjs'
run 'node tests/unit/test-v32.mjs'
run 'node tests/unit/test-zone-picker.mjs'
run 'node tests/unit/test-v33.mjs'
run 'node tests/unit/test-v34.mjs'
run 'node tests/unit/test-v35.mjs'
run 'node tests/unit/test-v36.mjs'
run 'node tests/unit/test-hac-sync.mjs'
run 'node tests/unit/test-hac-edge.mjs'
run 'node tests/unit/test-qa-sync.mjs'
run 'node tests/unit/test-qa-api.mjs'
run 'node tests/unit/test-v38.mjs'
run 'node tests/unit/test-v39.mjs'
run 'node tests/unit/test-v40.mjs'
run 'node tests/unit/test-v41.mjs'
run 'node tests/unit/test-v42.mjs'
run 'scripts/regression.sh'
run 'cd mobile && node scripts/build-www.mjs && node scripts/test-www.mjs'
run 'node tests/unit/test-live-v21.cjs'
run 'node tests/unit/test-acju-v21.cjs'
run 'node tests/unit/test-nearby-v21.cjs'
run 'node tests/unit/test-sw-v21.mjs'
run 'node bridge-v20/test.mjs'
run 'node tests/unit/test-native-bridge-v21.cjs'
run 'node tests/unit/test-live-v22.cjs'
run 'node tests/unit/test-acju-v22.cjs'
run 'node tests/unit/test-nearby-v22.cjs'
run 'node tests/unit/test-sw-v22.mjs'
run 'node tests/unit/test-native-bridge-v22.cjs'
run 'node tests/unit/test-gps-v22.cjs'
run 'node tests/unit/test-v44.mjs'
run 'node tests/unit/test-v45.mjs'
run 'node scripts/live-sync/build-edge.mjs --check'
run 'node tests/unit/test-live-sync.mjs'
echo "Suites passed: $passed, failed: $failed"
test "$failed" -eq 0
