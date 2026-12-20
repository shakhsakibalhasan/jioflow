-- pools220 (20 Dec 2026, approved by owner: "hea thik ase").
-- Allowed order pools now work together:
-- 1) jf_agent_pull_option_counts also returns "matrix": [{s, t, n}] = available customers whose latest import has
--    Imported Status s AND Customer Tag 1 t. It is counted in the same single pass as before (no extra scan), so
--    the Edit account dialog can show, for the chosen months, how many of each status there are (and the reverse).
-- 2) When an Agent has BOTH Imported Statuses and Customer Tags approved, Take More Orders assigns only customers
--    that match both (status is one of the chosen statuses AND tag is one of the chosen tags), and the Agent's
--    pool counts show that same overlap. With only one group chosen nothing changes.
-- Upload impact: none (no trigger, no index, nothing on import tables).
-- Old definitions are kept in jioflow_private.function_backups (note 'before pools220').

insert into jioflow_private.function_backups(fn,def,saved_at,note)
select p.oid::regprocedure, pg_get_functiondef(p.oid), now(), 'before pools220'
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('jf_agent_pull_option_counts','jf_agent_pull_auto');

alter table jioflow_private.jf_agent_pull_history drop constraint if exists jf_agent_pull_history_selection_type_check;
alter table jioflow_private.jf_agent_pull_history add constraint jf_agent_pull_history_selection_type_check
  check (selection_type = any (array['imported_status'::text,'customer_tag1'::text,'both'::text]));

create or replace function public.jf_agent_pull_option_counts(target_shop uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
-- pools220: adds "matrix" (status x tag counts). For an Agent with both groups approved, counts are the overlap.
declare
 result jsonb;
 is_staff boolean := coalesce(jioflow_private.reads_staff_operations(target_shop),false)
                       and coalesce(jioflow_private.has_permission(target_shop,'users'),false);
 agent_mid uuid := jioflow_private.agent_member(target_shop);
 allowed_statuses text[];
 allowed_tags text[];
 both_groups boolean := false;
begin
 if not is_staff then
   if agent_mid is null then
     raise exception 'Order pull option access denied.' using errcode='42501';
   end if;
   select s.imported_statuses,s.customer_tags into allowed_statuses,allowed_tags
   from jioflow_private.jf_agent_pull_settings s
   where s.shop_id=target_shop and s.membership_id=agent_mid and s.enabled;
   if not found then
      raise exception 'Order Pull is disabled for this Agent.' using errcode='42501';
   end if;
   both_groups := coalesce(cardinality(allowed_statuses),0)>0 and coalesce(cardinality(allowed_tags),0)>0;
 end if;
 with eligible as materialized (
   select distinct on (c.id)
     c.id,
     nullif(trim(coalesce(h.payload->>'status','')),'') as imported_status,
     nullif(trim(coalesce(h.payload->>'tag','')),'') as customer_tag1
   from public.jf_customers c
   join jioflow_private.jf_history_summary117 h on h.shop_id=c.shop_id and h.customer_id=c.id
   where c.shop_id=target_shop and c.assigned_membership_id is null
    and c.archived_at is null and not c.permanent
   order by c.id,h.order_date desc nulls last,h.updated_at desc,h.history_id desc
 ), status_counts as (
   select imported_status as value,count(*)::int as amount
   from eligible
   where imported_status is not null
     and (is_staff or (imported_status=any(allowed_statuses)
          and (not both_groups or customer_tag1=any(allowed_tags))))
   group by imported_status
 ), tag_counts as (
   select customer_tag1 as value,count(*)::int as amount
   from eligible
   where customer_tag1 is not null
     and (is_staff or (customer_tag1=any(allowed_tags)
          and (not both_groups or imported_status=any(allowed_statuses))))
   group by customer_tag1
 ), matrix as (
   select imported_status as s,customer_tag1 as t,count(*)::int as n
   from eligible
   where imported_status is not null and customer_tag1 is not null
     and (is_staff or (imported_status=any(allowed_statuses) and customer_tag1=any(allowed_tags)))
   group by imported_status,customer_tag1
 )
 select jsonb_build_object(
    'imported_statuses',(select coalesce(jsonb_agg(jsonb_build_object('value',value,'count',amount)
       order by lower(value),value),'[]'::jsonb) from status_counts),
    'customer_tags',(select coalesce(jsonb_agg(jsonb_build_object('value',value,'count',amount)
       order by lower(value),value),'[]'::jsonb) from tag_counts),
    'matrix',(select coalesce(jsonb_agg(jsonb_build_object('s',s,'t',t,'n',n) order by s,t),'[]'::jsonb) from matrix),
    'both_groups',both_groups
 ) into result;
 return result;
end $function$;

-- Takes up to one batch of customers matching BOTH approved groups. Same checks as jf_agent_pull_take.
create or replace function jioflow_private.jf_agent_pull_take_both220(target_shop uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare mid uuid := jioflow_private.agent_member(target_shop);
  cfg jioflow_private.jf_agent_pull_settings%rowtype;
  count_today bigint; amount int; assigned_count int;
  st text[]; tg text[];
begin
 if mid is null or not coalesce(jioflow_private.session_allowed(),false)
 then raise exception 'Order Pull is not allowed for this approved Agent session.' using errcode='42501'; end if;
 select * into cfg from jioflow_private.jf_agent_pull_settings
 where shop_id=target_shop and membership_id=mid for update;
 if not found or not cfg.enabled then raise exception 'Admin has not enabled Take More Orders.' using errcode='42501'; end if;
 if coalesce(cardinality(cfg.imported_statuses),0)=0 or coalesce(cardinality(cfg.customer_tags),0)=0 then
   raise exception 'Both Imported Status and Customer Tag 1 must be approved.' using errcode='42501'; end if;
 st := array(select lower(trim(v)) from unnest(cfg.imported_statuses) v where nullif(trim(v),'') is not null);
 tg := array(select lower(trim(v)) from unnest(cfg.customer_tags) v where nullif(trim(v),'') is not null);
 if cfg.require_empty and exists(
   select 1 from public.jf_customers c
   where c.shop_id=target_shop and c.assigned_membership_id=mid and c.archived_at is null
     and not c.permanent and jioflow_private.jf_unworked176(target_shop,c.id)
     and not exists(select 1 from public.jf_followups f where f.shop_id=target_shop
       and f.customer_id=c.id and f.status='callback' and f.callback_at>now())
 ) then raise exception 'Complete your current Processing queue first.'; end if;
 select coalesce(sum(h.quantity),0) into count_today from jioflow_private.jf_agent_pull_history h
 where h.shop_id=target_shop and h.membership_id=mid
 and h.pulled_at >= (date_trunc('day',now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka')
 and h.pulled_at < ((date_trunc('day',now() at time zone 'Asia/Dhaka')+interval '1 day') at time zone 'Asia/Dhaka');
 amount:=least(cfg.batch_size,cfg.daily_limit-count_today);
 if amount<=0 then raise exception 'Daily Pull limit reached.'; end if;
 with chosen as (
  select c.id from public.jf_customers c
  where c.shop_id=target_shop and c.assigned_membership_id is null
   and c.archived_at is null and not c.permanent
   and exists(
     select 1
     from (
       select hs.payload from jioflow_private.jf_history_summary117 hs
       where hs.shop_id=c.shop_id and hs.customer_id=c.id
       order by hs.order_date desc nulls last,hs.updated_at desc,hs.history_id desc limit 1
     ) latest
     where lower(trim(coalesce(latest.payload->>'status','')))=any(st)
       and lower(trim(coalesce(latest.payload->>'tag','')))=any(tg)
   )
   order by c.updated_at,c.id limit amount for update of c skip locked
 ),assigned as (
   update public.jf_customers c set assigned_membership_id=mid,workflow_label='Processing',
     unassignment_tag='',updated_at=now()
   from chosen where c.id=chosen.id and c.shop_id=target_shop and c.assigned_membership_id is null
   returning c.id
 ) select count(*) into assigned_count from assigned;
 if assigned_count>0 then
 insert into jioflow_private.jf_agent_pull_history
 (shop_id,membership_id,agent_id,selection_type,selection_value,quantity)
 values(target_shop,mid,auth.uid(),'both',
   left(array_to_string(cfg.imported_statuses,', ')||' + '||array_to_string(cfg.customer_tags,', '),500),assigned_count);
 end if;
 return jsonb_build_object('assigned',assigned_count,'daily_limit',cfg.daily_limit,
   'remaining',cfg.daily_limit-count_today-assigned_count,'selection_type','both');
end $function$;
revoke all on function jioflow_private.jf_agent_pull_take_both220(uuid) from public, anon, authenticated;

create or replace function public.jf_agent_pull_auto(target_shop uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
-- pools220: with both groups approved, take only customers matching both.
declare
 mid uuid := jioflow_private.agent_member(target_shop);
 cfg jioflow_private.jf_agent_pull_settings%rowtype;
 candidate record;
 ans jsonb;
 searched integer := 0;
begin
 if mid is null or not coalesce(jioflow_private.session_allowed(),false) then raise exception 'Approved Agent session required.' using errcode='42501'; end if;
 select * into cfg from jioflow_private.jf_agent_pull_settings
 where shop_id=target_shop and membership_id=mid and enabled=true;
 if not found then raise exception 'Admin has not enabled Take More Orders.' using errcode='42501'; end if;
 if coalesce(cardinality(cfg.imported_statuses),0)+coalesce(cardinality(cfg.customer_tags),0)=0 then
  raise exception 'Admin has not approved an order pool.' using errcode='42501'; end if;
 if coalesce(cardinality(cfg.imported_statuses),0)>0 and coalesce(cardinality(cfg.customer_tags),0)>0 then
   ans:=jioflow_private.jf_agent_pull_take_both220(target_shop);
   if coalesce((ans->>'assigned')::int,0)>0 then return ans||jsonb_build_object('automatic',true); end if;
   return jsonb_build_object('assigned',0,'automatic',true,'message','No eligible orders match both approved pools.');
 end if;
 for candidate in
   with latest as (
     select distinct on(c.id)
       lower(trim(coalesce(h.payload->>'status',''))) as imported_status,
       lower(trim(coalesce(h.payload->>'tag',''))) as tag1
     from public.jf_customers c
     join jioflow_private.jf_history_summary117 h
       on h.shop_id=c.shop_id and h.customer_id=c.id
     where c.shop_id=target_shop and c.assigned_membership_id is null
       and c.archived_at is null and not c.permanent
     order by c.id,h.order_date desc nulls last,h.updated_at desc,h.history_id desc
   ), allowed as (
     select 'imported_status'::text as kind, v as val,
       (select count(*)::int from latest l where l.imported_status=lower(trim(v))) as n, ord
     from unnest(cfg.imported_statuses) with ordinality as u(v,ord)
     where nullif(trim(v),'') is not null
     union all
     select 'customer_tag1'::text, v,
       (select count(*)::int from latest l where l.tag1=lower(trim(v))) as n, ord+1000
     from unnest(cfg.customer_tags) with ordinality as u(v,ord)
     where nullif(trim(v),'') is not null
   ) select kind,val,n from allowed where n>0 order by ord
 loop
   searched:=searched+1;
   ans:=public.jf_agent_pull_take(target_shop,candidate.kind,candidate.val);
   if coalesce((ans->>'assigned')::int,0)>0 then return ans||jsonb_build_object('automatic',true); end if;
 end loop;
 return jsonb_build_object('assigned',0,'automatic',true,
    'message',case when searched=0 then 'No available orders in Admin-approved pools.' else 'No eligible orders remained in approved pools.' end);
end $function$;
