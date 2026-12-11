-- Muslim Lanka push notifications (v53). Run after 20261212000000_push.sql (uses the LIVE test helpers live_ok/live_results).
\set ON_ERROR_STOP 0
truncate public.live_results;
create temp table k (n text primary key, v text);
insert into k values ('ep1', 'https://fcm.googleapis.com/fcm/send/abc123:def'), ('ep2', 'https://updates.push.services.mozilla.com/wpush/v2/xyz'),
  ('key', 'B' || repeat('A', 86)), ('auth', repeat('Q', 22)), ('auth2', repeat('R', 22));
grant select on k to anon, service_role;

-- Nobody but the server.
set role anon;
do $$begin perform public.push_subscribe('{}'); perform public.live_ok('anon cannot subscribe', false);
exception when insufficient_privilege then perform public.live_ok('anon cannot subscribe', true); end$$;
do $$begin perform public.push_claim(10); perform public.live_ok('anon cannot claim', false);
exception when insufficient_privilege then perform public.live_ok('anon cannot claim', true); end$$;
reset role;
select public.live_ok('tables are private', not has_table_privilege('anon', 'private.push_subscriptions', 'select') and not has_table_privilege('authenticated', 'private.push_queue', 'select'));

reset role;
select public.live_ok('push_quiet: 23:00 waits until 05:30 next day', private.push_quiet('2026-12-12 23:00+05:30') = '2026-12-13 05:30+05:30');
select public.live_ok('push_quiet: 03:00 waits until 05:30', private.push_quiet('2026-12-12 03:00+05:30') = '2026-12-12 05:30+05:30');
select public.live_ok('push_quiet: midday is sent now', private.push_quiet('2026-12-12 12:00+05:30') = '2026-12-12 12:00+05:30');

set role service_role;
-- Subscribe with a schedule: 2 good entries, 1 in the past, 1 bad kind, 1 bad url, 1 too far ahead.
select public.live_ok('subscribe keeps only good schedule entries',
  (public.push_subscribe(jsonb_build_object('endpoint', (select v from k where n='ep1'), 'p256dh', (select v from k where n='key'), 'auth', (select v from k where n='auth'),
    'lang', 'ta', 'districts', '["colombo","kandy","Bad District"]'::jsonb, 'topics', '["jobs","news","nope"]'::jsonb, 'live', true,
    'schedule', jsonb_build_array(
      jsonb_build_object('at', now(), 'kind', 'prayer', 'tag', 'p:1', 'title', 'Asr', 'body', 'It is time'),
      jsonb_build_object('at', now() + interval '2 hours', 'kind', 'prayer', 'tag', 'p:2', 'title', 'Maghrib'),
      jsonb_build_object('at', now() - interval '1 hour', 'kind', 'prayer', 'tag', 'p:3', 'title', 'Late'),
      jsonb_build_object('at', now(), 'kind', 'live', 'tag', 'p:4', 'title', 'Fake live'),
      jsonb_build_object('at', now(), 'kind', 'deadline', 'tag', 'p:5', 'title', 'X', 'url', 'https://evil.example/'),
      jsonb_build_object('at', now() + interval '20 days', 'kind', 'prayer', 'tag', 'p:6', 'title', 'Far')))))->>'queued' = '2');
reset role;
select public.live_ok('districts and topics cleaned (bad district, news and unknown topics dropped)',
  (select districts = '{colombo,kandy}' and topics = '{jobs}' and lang = 'ta' and live_on from private.push_subscriptions where endpoint = (select v from k where n='ep1')));
set role service_role;

do $$begin perform public.push_subscribe(jsonb_build_object('endpoint', 'https://evil.example/push', 'p256dh', (select v from k where n='key'), 'auth', (select v from k where n='auth')));
  perform public.live_ok('unknown push service refused', false); exception when others then perform public.live_ok('unknown push service refused', true); end$$;
do $$begin perform public.push_subscribe(jsonb_build_object('endpoint', (select v from k where n='ep1'), 'p256dh', (select v from k where n='key'), 'auth', (select v from k where n='auth2')));
  perform public.live_ok('another key cannot take over a browser', false); exception when others then perform public.live_ok('another key cannot take over a browser', true); end$$;
do $$begin perform public.push_subscribe(jsonb_build_object('endpoint', (select v from k where n='ep2'), 'p256dh', (select v from k where n='key'), 'auth', (select v from k where n='auth2'),
  'schedule', (select jsonb_agg(jsonb_build_object('at', now(), 'kind', 'prayer', 'tag', 't' || g, 'title', 'x')) from generate_series(1, 151) g)));
  perform public.live_ok('schedule over 150 refused', false); exception when others then perform public.live_ok('schedule over 150 refused', true); end$$;

-- Claim: due ones once, future ones not yet.
create temp table c1 as select public.push_claim(50) j;
select public.live_ok('claim hands out the due reminder with keys', (select jsonb_array_length(j) = 1 and j->0->>'tag' = 'p:1' and j->0->>'auth' = repeat('Q', 22) and j->0->>'lang' = 'ta' from c1));
select public.live_ok('claim never hands out the same one twice', jsonb_array_length(public.push_claim(50)) = 0);
reset role;
select public.live_ok('first claim starts the LIVE marker at now (no backlog)', exists(select 1 from private.push_state where k = 'live' and v > now() - interval '1 minute'));
insert into private.push_queue (sub_id, send_at, kind, tag, title) select id, now() - interval '20 minutes', 'prayer', 'stale', 'Old' from private.push_subscriptions where endpoint = (select v from k where n='ep1');
set role service_role;
select public.push_claim(50);
reset role;
select public.live_ok('a prayer reminder 20 minutes late is dropped, not sent', not exists(select 1 from private.push_queue where tag = 'stale'));

-- Re-subscribing replaces the unsent schedule.
set role service_role;
select public.push_subscribe(jsonb_build_object('endpoint', (select v from k where n='ep1'), 'p256dh', (select v from k where n='key'), 'auth', (select v from k where n='auth'), 'lang', 'ta',
  'districts', '["colombo"]'::jsonb, 'topics', '["jobs"]'::jsonb, 'live', true, 'schedule', jsonb_build_array(jsonb_build_object('at', now() + interval '3 hours', 'kind', 'prayer', 'tag', 'p:9', 'title', 'Isha'))));
reset role;
select public.live_ok('re-subscribe replaces unsent reminders', (select array_agg(tag order by tag) = '{p:1,p:9}' from private.push_queue q join private.push_subscriptions s on s.id = q.sub_id where s.endpoint = (select v from k where n='ep1')));

-- A second browser in Jaffna, LIVE on, no topics.
set role service_role;
select public.push_subscribe(jsonb_build_object('endpoint', (select v from k where n='ep2'), 'p256dh', (select v from k where n='key'), 'auth', (select v from k where n='auth2'), 'lang', 'en', 'districts', '["jaffna"]'::jsonb, 'live', true));
reset role;

-- New published LIVE items after the marker.
insert into public.live_items (source_id, source_key, lang, title_en, title_ta, summary_en, category, districts, status, priority, first_published_at, published_at) values
  ('acju', 'push-t1', 'en', 'Flood warning', 'வெள்ள எச்சரிக்கை', 'Move to safety', 'alerts', '{colombo}', 'published', 2, now(), now()),
  ('acju', 'push-t2', 'en', 'Job one', null, null, 'jobs', '{}', 'published', 0, now(), now()),
  ('acju', 'push-t3', 'en', 'Job two', null, null, 'jobs', '{}', 'published', 0, now(), now()),
  ('acju', 'push-t4', 'en', 'Job three', null, null, 'jobs', '{}', 'published', 0, now(), now()),
  ('acju', 'push-t5', 'en', 'Job four', null, null, 'jobs', '{}', 'published', 0, now(), now()),
  ('acju', 'push-t6', 'en', 'Event in Jaffna', null, null, 'events', '{jaffna}', 'published', 0, now(), now()),
  ('acju', 'push-t7', 'en', 'Moon sighting', null, null, 'official', '{}', 'published', 1, now(), now()),
  ('acju', 'push-t8', 'en', 'Under review', null, null, 'alerts', '{}', 'review', 2, null, null);
update public.live_items set pinned = true where source_key = 'push-t7';
set role service_role;
create temp table c2 as select public.push_claim(50) j;
reset role;
create temp table lq as select s.endpoint, q.* from private.push_queue q join private.push_subscriptions s on s.id = q.sub_id where q.kind = 'live';
grant select on lq to service_role;
select public.live_ok('urgent flood warning: Colombo browser gets it in Tamil, sent at once', exists(select 1 from lq where endpoint = (select v from k where n='ep1') and title = 'வெள்ள எச்சரிக்கை' and urgent and sent_at is not null and url like '/?live=%&lang=ta'));
select public.live_ok('urgent warning for Colombo does not go to the Jaffna browser', not exists(select 1 from lq where endpoint = (select v from k where n='ep2') and title in ('Flood warning','வெள்ள எச்சரிக்கை')));
select public.live_ok('jobs (a chosen topic) capped at 3 ordinary alerts a day', (select count(*) = 3 from lq where endpoint = (select v from k where n='ep1') and not urgent));
select public.live_ok('Jaffna browser without topics gets only the pinned notice (no ordinary events)', (select array_agg(title order by title) = '{"Moon sighting"}' from lq where endpoint = (select v from k where n='ep2')));
select public.live_ok('Jaffna event is not a topic of the Colombo browser', not exists(select 1 from lq where endpoint = (select v from k where n='ep1') and title = 'Event in Jaffna'));
select public.live_ok('items under review are never sent', not exists(select 1 from lq where title = 'Under review'));
select public.live_ok('ordinary alerts wait for the quiet hours to end', (select bool_and(send_at = private.push_quiet(send_at)) from lq where not urgent));
select public.live_ok('marker moved: the same items are not queued again', (select count(*) from private.push_queue where kind = 'live') = (select count(*) from lq));
set role service_role;
select public.push_claim(50);
reset role;
select public.live_ok('second claim queues nothing new', (select count(*) from private.push_queue where kind = 'live') = (select count(*) from lq));

-- Results from the push service.
set role service_role;
select public.push_result((select id from lq where urgent limit 1), 500);
reset role;
select public.live_ok('500: tried again in a minute', exists(select 1 from private.push_queue where id = (select id from lq where urgent limit 1) and sent_at is null and send_at > now()));
set role service_role;
select public.push_result((select id from lq where endpoint = (select v from k where n='ep2') limit 1), 410);
reset role;
select public.live_ok('410: the browser is removed with its queue', not exists(select 1 from private.push_subscriptions where endpoint = (select v from k where n='ep2'))
  and (select count(*) from private.push_queue q where not exists(select 1 from private.push_subscriptions s where s.id = q.sub_id)) = 0);
set role service_role;
select public.live_ok('unsubscribe needs the right key', not public.push_unsubscribe((select v from k where n='ep1'), repeat('Z', 22)) and public.push_unsubscribe((select v from k where n='ep1'), (select v from k where n='auth')));
select public.live_ok('stats', (public.push_stats()->>'browsers')::int = 0);
reset role;
-- The key pair: stored once, the first one wins, never readable by visitors.
set role anon;
do $$begin perform public.push_keys(); perform public.live_ok('anon cannot read the push keys', false);
exception when insufficient_privilege then perform public.live_ok('anon cannot read the push keys', true); end$$;
set role service_role;
select public.live_ok('no key pair at first', public.push_keys() is null);
select public.live_ok('first key pair is stored', public.push_keys('B' || repeat('a', 86), repeat('d', 43))->>'d' = repeat('d', 43));
select public.live_ok('a second pair does not replace it', public.push_keys('B' || repeat('z', 86), repeat('e', 43))->>'public' = 'B' || repeat('a', 86));
do $$begin perform public.push_keys('bad', 'bad'); perform public.live_ok('malformed keys refused', false); exception when others then perform public.live_ok('malformed keys refused', true); end$$;
reset role;
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
