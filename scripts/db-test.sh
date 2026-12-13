#!/usr/bin/env bash
# Apply the migrations (app settings, mosque places, photos switch, fajr switch, HAC directory, IslamQA index, masjid facilities, LIVE) to a scratch Postgres with Supabase-like roles and run their tests.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres scripts/db-test.sh
set -euo pipefail
cd "$(dirname "$0")/.."
psql -q -c "drop database if exists ml_test" -c "create database ml_test"
psql -q -c "do \$\$begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; end\$\$"
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/tests/supabase_auth_mock.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261206020848_app_settings_admin_controls.sql
psql -q -c "do \$\$begin if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if; end\$\$"
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261206043754_mosque_place_matches.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261206060504_app_settings_photos_switch.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261206125023_app_settings_fajr_switch.sql
places=$(psql -d ml_test -At -f supabase/tests/mosque_places.test.sql 2>/dev/null | tail -1)
echo "mosque places: $places"; [ "$places" = "t|t|t|t" ]
out=$(psql -d ml_test -At -F'|' -f supabase/tests/app_settings.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$out"
total=$(echo "$out" | grep -c '|' || true); fails=$(echo "$out" | grep -c '|FAIL$' || true)
echo "TOTAL $((total-fails))/$total"
[ "$total" -ge 20 ] && [ "$fails" -eq 0 ]
# v29: HAC directory mirror
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261206071551_hac_directory.sql 2>/dev/null
hac=$(psql -d ml_test -At -f supabase/tests/hac_directory.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$hac"
htotal=$(echo "$hac" | grep -c '|' || true); hfails=$(echo "$hac" | grep -c '|FAIL$' || true)
echo "HAC TOTAL $((htotal-hfails))/$htotal"
[ "$htotal" -ge 39 ] && [ "$hfails" -eq 0 ]
# v37: Ask a Scholar (IslamQA index)
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261207020910_qa_index.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261207045145_qa_ingest_where_fix.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261207065708_qa_per_topic.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261210170202_qa_tamil.sql
qa=$(psql -d ml_test -At -f supabase/tests/qa_index.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$qa"
qtotal=$(echo "$qa" | grep -c '|' || true); qfails=$(echo "$qa" | grep -c '|FAIL$' || true)
echo "QA TOTAL $((qtotal-qfails))/$qtotal"
[ "$qtotal" -ge 59 ] && [ "$qfails" -eq 0 ]
# v40: masjid facilities and community suggestions
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261207153102_masjid_facilities.sql
fac=$(psql -d ml_test -At -F'|' -f supabase/tests/masjid_facilities.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$fac"
ftotal=$(echo "$fac" | grep -c '|' || true); ffails=$(echo "$fac" | grep -c '|FAIL$' || true)
echo "FACILITIES TOTAL $((ftotal-ffails))/$ftotal"
[ "$ftotal" -ge 28 ] && [ "$ffails" -eq 0 ]
# Owner review from the staff portal
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261210184310_masjid_facility_review.sql
rev=$(psql -d ml_test -At -F'|' -f supabase/tests/masjid_facility_review.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$rev"
rtotal=$(echo "$rev" | grep -c '|' || true); rfails=$(echo "$rev" | grep -c '|FAIL$' || true)
echo "REVIEW TOTAL $((rtotal-rfails))/$rtotal"
[ "$rtotal" -ge 27 ] && [ "$rfails" -eq 0 ]
# Muslim Lanka LIVE (phase 1)
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261210214419_live.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212170000_v59_hardening.sql 2>/dev/null
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211060353_live_dmc_flood_filter.sql
# (20261211060430_live_sync_schedule.sql needs pg_cron and pg_net, which the scratch server does not have.)
live=$(psql -d ml_test -At -F'|' -f supabase/tests/live.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$live"
ltotal=$(echo "$live" | grep -c '|' || true); lfails=$(echo "$live" | grep -c '|FAIL$' || true)
echo "LIVE TOTAL $((ltotal-lfails))/$ltotal"
[ "$ltotal" -ge 70 ] && [ "$lfails" -eq 0 ]
# v46: LIVE official sources and localization (after the applied auto-publish migration)
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211064440_live_auto_publish.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211085205_live_official.sql
off=$(psql -d ml_test -At -F'|' -f supabase/tests/live_official.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$off"
ototal=$(echo "$off" | grep -c '|' || true); ofails=$(echo "$off" | grep -c '|FAIL$' || true)
echo "LIVE OFFICIAL TOTAL $((ototal-ofails))/$ototal"
[ "$ototal" -ge 25 ] && [ "$ofails" -eq 0 ]
# LIVE pages update: official pages without a feed
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211093350_live_pages.sql
pg=$(psql -d ml_test -At -F'|' -f supabase/tests/live_pages.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$pg"
ptotal=$(echo "$pg" | grep -c '|' || true); pfails=$(echo "$pg" | grep -c '|FAIL$' || true)
echo "LIVE PAGES TOTAL $((ptotal-pfails))/$ptotal"
[ "$ptotal" -ge 8 ] && [ "$pfails" -eq 0 ]
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211101509_live_pages_dates.sql
fix=$(psql -d ml_test -At -c "select (select config->>'date' from public.live_sources where id='ird')||'|'||(select config->>'date' from public.live_sources where id='cmc')||'|'||(select count(*) from public.live_items where source_id in ('ird','cmc'))")
echo "LIVE PAGES DATES: $fix"; [ "$fix" = "before|title|0" ]
# LIVE: more sources and News
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211114523_live_all_automatic.sql
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211124335_live_more.sql
mo=$(psql -d ml_test -At -F'|' -f supabase/tests/live_more.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$mo"
mtotal=$(echo "$mo" | grep -c '|' || true); mfails=$(echo "$mo" | grep -c '|FAIL$' || true)
echo "LIVE MORE TOTAL $((mtotal-mfails))/$mtotal"
[ "$mtotal" -ge 10 ] && [ "$mfails" -eq 0 ]
# LIVE feed polish (the skip patterns are JavaScript regexes, tested in test-v47.mjs; Postgres reads \b differently)
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211141903_live_feed_polish.sql
pol=$(psql -d ml_test -At -c "select (select url from public.live_sources where id='n-dailynews')||'|'||(select config->>'categories' from public.live_sources where id='n-island')||'|'||(select count(*) from public.live_sources where category='news' and strpos(config->>'skip','(ukrain')>0)||'|'||(select count(*) from public.live_sources where strpos(config->>'skip','|mou|')>0)||'|'||(select bool_and(x ? 'si') from jsonb_array_elements(public.live_feed_public()->'items') x)")
echo "LIVE FEED POLISH: $pol"; [ "$pol" = "https://dailynews.lk/feed/|[1]|4|8|true" ]
# v53: push notifications
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261211234333_push.sql 2>/dev/null
push=$(psql -d ml_test -At -F'|' -f supabase/tests/push.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$push"
ptotal=$(echo "$push" | grep -c '|' || true); pfails=$(echo "$push" | grep -c '|FAIL$' || true)
echo "PUSH TOTAL $((ptotal-pfails))/$ptotal"
[ "$ptotal" -ge 34 ] && [ "$pfails" -eq 0 ]
# v58: planner task reminders
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212160000_push_task_kind.sql 2>/dev/null
pt=$(psql -d ml_test -At -F'|' -f supabase/tests/push_task.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$pt"
pttotal=$(echo "$pt" | grep -c '|' || true); ptfails=$(echo "$pt" | grep -c '|FAIL$' || true)
echo "PUSH TASK TOTAL $((pttotal-ptfails))/$pttotal"
[ "$pttotal" -ge 3 ] && [ "$ptfails" -eq 0 ]
# v56: boycott scanner data (sources, listings, ownership chains, Sri Lanka operators)
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212063626_boycott.sql 2>/dev/null
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212063805_boycott_seed.sql 2>/dev/null
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212071233_boycott_reports_linkcheck.sql 2>/dev/null
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212071416_boycott_seed_2.sql 2>/dev/null
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261212170000_v59_hardening.sql 2>/dev/null
bc=$(psql -d ml_test -At -F'|' -f supabase/tests/boycott.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$bc"
btotal=$(echo "$bc" | grep -c '|' || true); bfails=$(echo "$bc" | grep -c '|FAIL$' || true)
echo "BOYCOTT TOTAL $((btotal-bfails))/$btotal"
[ "$btotal" -ge 26 ] && [ "$bfails" -eq 0 ]
# v62: barcodes identified for everyone
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261213174817_barcode_identify.sql 2>/dev/null
bi=$(psql -d ml_test -At -F'|' -f supabase/tests/barcode_identify.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$bi"
bitotal=$(echo "$bi" | grep -c '|' || true); bifails=$(echo "$bi" | grep -c '|FAIL$' || true)
echo "BARCODE TOTAL $((bitotal-bifails))/$bitotal"
[ "$bitotal" -ge 14 ] && [ "$bifails" -eq 0 ]
# v62b: barcodes named by readers
psql -q -d ml_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261213191901_barcode_votes.sql 2>/dev/null
bv=$(psql -d ml_test -At -F'|' -f supabase/tests/barcode_votes.test.sql 2>/dev/null | grep -E '\|(PASS|FAIL)$' || true)
echo "$bv"
bvtotal=$(echo "$bv" | grep -c '|' || true); bvfails=$(echo "$bv" | grep -c '|FAIL$' || true)
echo "VOTES TOTAL $((bvtotal-bvfails))/$bvtotal"
[ "$bvtotal" -ge 10 ] && [ "$bvfails" -eq 0 ]
