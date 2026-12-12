-- v58: planner task reminders in the push queue. Run after 20261212160000_push_task_kind.sql.
\set ON_ERROR_STOP 0
truncate public.live_results;
create temp table pt (n text primary key, v int);
grant all on pt to service_role;
set role service_role;
insert into pt select 'first', (public.push_subscribe(jsonb_build_object('endpoint', 'https://fcm.googleapis.com/fcm/send/task1:x', 'p256dh', 'B' || repeat('A', 86), 'auth', repeat('T', 22),
    'schedule', jsonb_build_array(
      jsonb_build_object('at', now() + interval '1 hour', 'kind', 'task', 'tag', 't:abc123def456:2026-12-12', 'title', 'Morning adhkar', 'body', '15 minutes after Fajr', 'url', '/?plan=2026-12-12'),
      jsonb_build_object('at', now() + interval '1 hour', 'kind', 'alarm', 'tag', 'x:1', 'title', 'Bad kind'))))->>'queued')::int;
reset role;
select public.live_ok('a task reminder is queued, an unknown kind is skipped', (select v from pt where n = 'first') = 1);
select public.live_ok('the task row keeps its title and link',
  exists (select 1 from private.push_queue where kind = 'task' and title = 'Morning adhkar' and url = '/?plan=2026-12-12'));
set role service_role;
insert into pt select 'second', (public.push_subscribe(jsonb_build_object('endpoint', 'https://fcm.googleapis.com/fcm/send/task1:x', 'p256dh', 'B' || repeat('A', 86), 'auth', repeat('T', 22),
    'schedule', '[]'::jsonb))->>'queued')::int;
reset role;
select public.live_ok('a new schedule replaces old task reminders',
  (select v from pt where n = 'second') = 0 and not exists (select 1 from private.push_queue where kind = 'task' and sent_at is null));
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
