#!/usr/bin/env bash
# Re-run earlier versions' unit suites against the newest app build.
# v30 notes: beta 70 is a valid upright reading (old tilt check uses beta -80); headings are corrected to TRUE north
# (old checks fed 296 deg magnetic, which is about 294 deg true in Sri Lanka).
set -euo pipefail
cd "$(dirname "$0")/.."
APP="${APP_MJS:-live-v30.mjs}"
for t in test-live-v22.cjs test-gps-v22.cjs test-acju-v22.cjs test-nearby-v22.cjs test-v23.mjs test-v24.mjs test-v25.mjs test-v26.mjs test-v27.mjs; do
  ext="${t##*.}"; tmp=".regression-${t%.*}.$ext"
  sed -e "s/live-v22\.mjs/$APP/g" -e "s/live-v23\.mjs/$APP/g" -e "s/live-v24\.mjs/$APP/g" -e "s/live-v25\.mjs/$APP/g" -e "s/live-v26\.mjs/$APP/g" -e "s/live-v27\.mjs/$APP/g" -e "s/beta:70}).tilted/beta:-80}).tilted/" -e "s/}).heading,296)/}).heading.toFixed(0)*1,294)/g" "$t" > "$tmp"
  echo "== $t against $APP"; node "$tmp"; rm -f "$tmp"
done
