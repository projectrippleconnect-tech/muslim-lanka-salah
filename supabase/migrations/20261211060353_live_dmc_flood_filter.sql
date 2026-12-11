-- Muslim Lanka LIVE: the DMC river and flood table posts a routine "Water level" / "Water level & Rainfall" bulletin
-- every 3 hours. Keep only real warnings (flood warnings, minor/major/critical levels, alerts, Red/Amber), so the
-- review queue is not filled with routine bulletins. Data only: changes the config of one source row.
update public.live_sources
   set config = jsonb_build_object(
         'home', 'https://www.dmc.gov.lk/',
         'only', '\b(warning|alert|flood\w*|minor|major|critical|danger|evacuat\w*|spill\w*|red|amber)\b',
         'skip', '^water levels?( (&|and) rainfall)?$')
 where id = 'dmc-flood';
