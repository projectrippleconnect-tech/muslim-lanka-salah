
do $policy_fix$
declare p record;
declare statement text;
begin
  for p in
    select schemaname,tablename,policyname,cmd,qual,with_check
      from pg_policies
     where schemaname='public'
       and (coalesce(qual,'') || coalesce(with_check,'')) like '%auth.jwt()%'
  loop
    statement := format('alter policy %I on %I.%I',p.policyname,p.schemaname,p.tablename);
    if p.qual is not null then
      statement := statement || ' using (' || replace(p.qual,'auth.jwt()','(select auth.jwt())') || ')';
    end if;
    if p.with_check is not null then
      statement := statement || ' with check (' || replace(p.with_check,'auth.jwt()','(select auth.jwt())') || ')';
    end if;
    execute statement;
  end loop;
end
$policy_fix$;
