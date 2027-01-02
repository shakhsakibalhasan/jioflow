-- others222 (2 Jan 2027, requested by owner): Customer Status gets a fifth choice "Others" (value 'others')
-- next to Positive / Intermediate / Negative / Irregular, in the follow-up status panel and on Order save.
-- 1) jf_followups.customer_status130 check allows 'others' (added NOT VALID, then validated: no long table lock).
-- 2) jf_followup_outcomes130 and jf_save_order accept 'others'. Their live definitions are edited in place
--    (only the allowed-value list changes); the old definitions are kept in jioflow_private.function_backups.
-- Upload impact: none.

insert into jioflow_private.function_backups(fn,def,saved_at,note)
select p.oid::regprocedure, pg_get_functiondef(p.oid), now(), 'before others222'
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('jf_followup_outcomes130','jf_save_order');

alter table public.jf_followups drop constraint if exists jf_followups_customer_status130_check;
alter table public.jf_followups add constraint jf_followups_customer_status130_check
  check (customer_status130 = any (array['positive'::text,'intermediate'::text,'negative'::text,'irregular'::text,'others'::text])) not valid;
alter table public.jf_followups validate constraint jf_followups_customer_status130_check;

do $others222$
declare d text; n int;
begin
 d := pg_get_functiondef('public.jf_followup_outcomes130(uuid,uuid,text,timestamp with time zone,text,text,text)'::regprocedure);
 n := (select count(*) from regexp_matches(d,'''negative'',''irregular''\)','g'));
 if n<>1 then raise exception 'others222: jf_followup_outcomes130 value list not found (% matches)',n; end if;
 execute replace(d,'''negative'',''irregular'')','''negative'',''irregular'',''others'')');

 d := pg_get_functiondef('public.jf_save_order(uuid,uuid,jsonb)'::regprocedure);
 n := (select count(*) from regexp_matches(d,'''intermediate'',''irregular''\)','g'));
 if n<>1 then raise exception 'others222: jf_save_order value list not found (% matches)',n; end if;
 execute replace(d,'''intermediate'',''irregular'')','''intermediate'',''irregular'',''others'')');
end $others222$;
