#!/usr/bin/env bash
# Every headless-Chrome suite. Needs Python 3 + Playwright and Chrome (CHROMIUM_PATH, default: google-chrome).
# This list is the single source of truth: CI (.github/workflows/ci.yml) and `npm run test:browser` both call this script.
# Add a new release's suites here, not in the workflow.
set -uo pipefail
cd "$(dirname "$0")/.."
export CHROMIUM_PATH="${CHROMIUM_PATH:-$(command -v google-chrome || true)}"
failed=0; passed=0
run() { echo "::group::$*"; if bash -c "$*"; then passed=$((passed+1)); else failed=$((failed+1)); echo "FAILED: $*"; fi; echo "::endgroup::"; }
run 'python tests/browser/test-browser-v23.py'
run 'python tests/browser/test-browser-v25.py'
run 'python tests/browser/test-browser-v26.py'
run 'APP_HTML=app/snapshots/live-v27.html python tests/browser/test-browser-v26.py'
run 'python tests/browser/test-browser-v27.py'
run 'APP_HTML=app/snapshots/live-v28.html python tests/browser/test-browser-v27.py'
run 'python tests/browser/test-browser-v28.py'
run 'cd mobile && node scripts/build-www.mjs && python scripts/test-www-browser.py'
run 'python tests/browser/test-browser-v29.py'
run 'APP_HTML=app/snapshots/live-v29.html python tests/browser/test-browser-v27.py'
run 'python tests/browser/test-browser-v30.py'
run 'APP_HTML=app/snapshots/live-v30.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v31.py'
run 'APP_HTML=app/snapshots/live-v31.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v32.py'
run 'python tests/browser/test-browser-zone-picker.py'
run 'python tests/browser/test-browser-v33.py'
run 'APP_HTML=app/snapshots/live-v33.html python tests/browser/test-browser-v32.py'
run 'APP_HTML=app/snapshots/live-v33.html python tests/browser/test-browser-zone-picker.py'
run 'APP_HTML=app/snapshots/live-v32.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v34.py'
run 'APP_HTML=app/snapshots/live-v34.html python tests/browser/test-browser-v29.py'
run 'APP_HTML=app/snapshots/live-v34.html python tests/browser/test-browser-zone-picker.py'
run 'python tests/browser/test-browser-v35.py'
run 'APP_HTML=app/snapshots/live-v35.html python tests/browser/test-browser-v34.py'
run 'APP_HTML=app/snapshots/live-v35.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v36.py'
run 'APP_HTML=app/snapshots/live-v36.html python tests/browser/test-browser-v34.py'
run 'APP_HTML=app/snapshots/live-v36.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-qa.py'
run 'APP_HTML=app/snapshots/live-v37.html python tests/browser/test-browser-v36.py'
run 'APP_HTML=app/snapshots/live-v37.html python tests/browser/test-browser-v34.py'
run 'APP_HTML=app/snapshots/live-v37.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v38.py'
run 'APP_HTML=app/snapshots/live-v38.html python tests/browser/test-browser-v36.py'
run 'APP_HTML=app/snapshots/live-v38.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v39.py'
run 'APP_HTML=app/snapshots/live-v39.html python tests/browser/test-browser-v38.py'
run 'APP_HTML=app/snapshots/live-v39.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v40.py'
run 'APP_HTML=app/snapshots/live-v40.html python tests/browser/test-browser-v39.py'
run 'APP_HTML=app/snapshots/live-v40.html python tests/browser/test-browser-v29.py'
run 'python tests/browser/test-browser-v41.py'
run 'APP_HTML=app/snapshots/live-v41.html python tests/browser/test-browser-v40.py'
run 'APP_HTML=app/snapshots/live-v41.html python tests/browser/test-browser-v29.py'
echo "Suites passed: $passed, failed: $failed"
test "$failed" -eq 0
