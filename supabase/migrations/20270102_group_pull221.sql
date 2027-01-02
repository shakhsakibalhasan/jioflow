-- group pull 221 (2 Jan 2027, approved by owner: "tomar poramorsho dia koro").
-- 1) Group Pull settings: jioflow_private.jf_group_pull_settings221, one row per group (same fields as an Agent's
--    Take More Orders settings). An Agent who is in a group that has Pull settings always follows the group's
--    settings; the Agent's own settings are kept unchanged and apply again when the Agent leaves the group.
--    (An Agent can only be in one group: trigger one_group_member195.)
-- 2) jioflow_private.pull_settings221(shop, membership) returns the settings that apply (group or own), in the
--    same row shape as jf_agent_pull_settings. jf_agent_pull_take / jf_agent_pull_take_both220 / jf_agent_pull_auto /
--    jf_agent_pull_option_counts / jf_agent_pull_config read it instead of the Agent's own row. The per-Agent
--    row lock (FOR UPDATE) is replaced by a per-Agent transaction advisory lock, so two pulls by the same Agent
--    still run one after the other. "One customer never goes to two Agents" is unchanged (assigned_membership_id
--    is null + SKIP LOCKED in every take).
-- 3) jf_agent_pull_config returns group_id/group_name and refuses to save an Agent's own settings while the
--    Agent follows a group.
-- 4) New RPCs: jf_agent_pull_overview221(shop) = Pull state of every Agent for the Users page cards;
--    jf_group_pull_config221(shop, group, config) = read / save / remove a group's Pull settings.
-- Upload impact: none (no trigger, no index on import tables).

insert into jioflow_private.function_backups(fn,def,saved_at,note)
select p.oid::regprocedure, pg_get_functiondef(p.oid), now(), 'before group pull 221'
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where (n.nspname='public' and p.proname in ('jf_agent_pull_option_counts','jf_agent_pull_auto','jf_agent_pull_take','jf_agent_pull_config'))
   or (n.nspname='jioflow_private' and p.proname='jf_agent_pull_take_both220');

create table if not exists jioflow_private.jf_group_pull_settings221(
 shop_id uuid not null,
 group_id uuid not null,
 enabled boolean not null default false,
 batch_size integer not null default 20 check (batch_size between 1 and 500),
 daily_limit integer not null default 50 check (daily_limit between 1 and 1000),
 require_empty boolean not null default true,
 imported_statuses text[] not null default array[]::text[],
 customer_tags text[] not null default array[]::text[],
 updated_at timestamptz not null default now(),
 primary key (shop_id,group_id),
 foreign key (shop_id,group_id) references public.jf_groups(shop_id,id) on delete cascade
);
alter table jioflow_private.jf_group_pull_settings221 enable row level security;
revoke all on jioflow_private.jf_group_pull_settings221 from public, anon, authenticated;

create or replace function jioflow_private.pull_group221(target_shop uuid, member uuid)
 returns uuid
 language sql
 stable security definer
 set search_path to ''
as $function$
 select g.id from public.jf_group_members x
 join public.jf_groups g on g.id=x.group_id and g.shop_id=x.shop_id and g.active
 join jioflow_private.jf_group_pull_settings221 s on s.shop_id=g.shop_id and s.group_id=g.id
 where x.shop_id=target_shop and x.membership_id=member
 order by s.updated_at desc, g.id limit 1
$function$;

create or replace function jioflow_private.pull_settings221(target_shop uuid, member uuid)
 returns setof jioflow_private.jf_agent_pull_settings
 language sql
 stable security definer
 set search_path to ''
as $function$
 with grp as (select jioflow_private.pull_group221(target_shop,member) id)
 select target_shop,member,s.enabled,s.batch_size,s.daily_limit,s.require_empty,s.imported_statuses,s.customer_tags,s.updated_at
 from grp join jioflow_private.jf_group_pull_settings221 s on s.shop_id=target_shop and s.group_id=grp.id
 union all
 select a.shop_id,a.membership_id,a.enabled,a.batch_size,a.daily_limit,a.require_empty,a.imported_statuses,a.customer_tags,a.updated_at
 from jioflow_private.jf_agent_pull_settings a, grp
 where a.shop_id=target_shop and a.membership_id=member and grp.id is null
$function$;
revoke execute on function jioflow_private.pull_group221(uuid,uuid), jioflow_private.pull_settings221(uuid,uuid) from public, anon, authenticated;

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
 perform pg_advisory_xact_lock(hashtextextended('jf_pull221:'||mid::text,0));
 select * into cfg from jioflow_private.pull_settings221(target_shop,mid);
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

create or replace function public.jf_agent_pull_take(target_shop uuid, selection_type text, selection_value text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE mid uuid := jioflow_private.agent_member(target_shop);
  cfg jioflow_private.jf_agent_pull_settings%rowtype;
  count_today bigint; amount int; assigned_count int;
BEGIN
 IF mid IS NULL OR NOT coalesce(jioflow_private.session_allowed(),false)
 THEN RAISE EXCEPTION 'Order Pull is not allowed for this approved Agent session.' USING errcode='42501'; END IF;
 IF selection_type NOT IN ('imported_status','customer_tag1') OR selection_value IS NULL
  OR length(trim(selection_value)) NOT BETWEEN 1 AND 120 THEN
   RAISE EXCEPTION 'Choose a valid Pull option'; END IF;
 perform pg_advisory_xact_lock(hashtextextended('jf_pull221:'||mid::text,0));
 SELECT * INTO cfg FROM jioflow_private.pull_settings221(target_shop,mid);
 IF NOT FOUND OR NOT cfg.enabled THEN RAISE EXCEPTION 'Admin has not enabled Take More Orders.' USING errcode='42501'; END IF;
 IF (selection_type='imported_status' AND NOT selection_value=ANY(cfg.imported_statuses))
 OR (selection_type='customer_tag1' AND NOT selection_value=ANY(cfg.customer_tags)) THEN
   RAISE EXCEPTION 'Selection was not approved by Admin.' USING errcode='42501'; END IF;
 IF cfg.require_empty AND EXISTS(
   SELECT 1 FROM public.jf_customers c
   WHERE c.shop_id=target_shop AND c.assigned_membership_id=mid AND c.archived_at IS NULL
     AND NOT c.permanent AND jioflow_private.jf_unworked176(target_shop,c.id)
     AND NOT EXISTS(SELECT 1 FROM public.jf_followups f WHERE f.shop_id=target_shop
       AND f.customer_id=c.id AND f.status='callback' AND f.callback_at>now())
 ) THEN RAISE EXCEPTION 'Complete your current Processing queue first.'; END IF;
 SELECT coalesce(sum(h.quantity),0) INTO count_today FROM jioflow_private.jf_agent_pull_history h
 WHERE h.shop_id=target_shop AND h.membership_id=mid
 AND h.pulled_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka')
 AND h.pulled_at < ((date_trunc('day',now() AT TIME ZONE 'Asia/Dhaka')+interval '1 day') AT TIME ZONE 'Asia/Dhaka');
 amount:=least(cfg.batch_size,cfg.daily_limit-count_today);
 IF amount<=0 THEN RAISE EXCEPTION 'Daily Pull limit reached.'; END IF;
 WITH chosen AS (
  SELECT c.id FROM public.jf_customers c
  WHERE c.shop_id=target_shop AND c.assigned_membership_id IS NULL
   AND c.archived_at IS NULL AND NOT c.permanent
   
   AND EXISTS(
     SELECT 1
     FROM (
       SELECT hs.payload FROM jioflow_private.jf_history_summary117 hs
       WHERE hs.shop_id=c.shop_id AND hs.customer_id=c.id
       ORDER BY hs.order_date DESC NULLS LAST,hs.updated_at DESC,hs.history_id DESC LIMIT 1
     ) latest
     WHERE (selection_type='imported_status' AND lower(trim(coalesce(latest.payload->>'status','')))=lower(trim(selection_value)))
        OR (selection_type='customer_tag1' AND lower(trim(coalesce(latest.payload->>'tag','')))=lower(trim(selection_value)))
   )
   ORDER BY c.updated_at,c.id LIMIT amount FOR UPDATE OF c SKIP LOCKED
 ),assigned AS (
   UPDATE public.jf_customers c SET assigned_membership_id=mid,workflow_label='Processing',
     unassignment_tag='',updated_at=now()
   FROM chosen WHERE c.id=chosen.id AND c.shop_id=target_shop AND c.assigned_membership_id IS NULL
   RETURNING c.id
 ) SELECT count(*) INTO assigned_count FROM assigned;
 IF assigned_count>0 THEN
 INSERT INTO jioflow_private.jf_agent_pull_history
 (shop_id,membership_id,agent_id,selection_type,selection_value,quantity)
 VALUES(target_shop,mid,auth.uid(),selection_type,selection_value,assigned_count);
 END IF;
 RETURN jsonb_build_object('assigned',assigned_count,'daily_limit',cfg.daily_limit,
   'remaining',cfg.daily_limit-count_today-assigned_count,'selection_type',selection_type,
   'selection_value',selection_value);
END $function$;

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
 select * into cfg from jioflow_private.pull_settings221(target_shop,mid) s where s.enabled;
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
   from jioflow_private.pull_settings221(target_shop,agent_mid) s
   where s.enabled;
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

create or replace function public.jf_agent_pull_config(target_shop uuid, target_membership uuid DEFAULT NULL::uuid, config jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE staff boolean := coalesce(jioflow_private.reads_staff_operations(target_shop),false);
  self_member uuid := jioflow_private.agent_member(target_shop);
  member_id uuid; s jioflow_private.jf_agent_pull_settings%rowtype;
  used_count bigint := 0; grp uuid; grp_name text;
BEGIN
 IF NOT coalesce(jioflow_private.session_allowed(),false) THEN RAISE EXCEPTION 'Sign in required' USING errcode='42501'; END IF;
 member_id := coalesce(target_membership,self_member);
 IF member_id IS NULL OR (NOT staff AND member_id IS DISTINCT FROM self_member) THEN
   RAISE EXCEPTION 'Order Pull permission denied' USING errcode='42501';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.jf_memberships m JOIN public.jf_profiles p ON p.id=m.user_id
    WHERE m.id=member_id AND m.shop_id=target_shop AND m.role='agent'
      AND m.status='active' AND p.active AND p.deleted_at IS NULL) THEN
   RAISE EXCEPTION 'Active Agent not found.' USING errcode='42501';
 END IF;
 grp := jioflow_private.pull_group221(target_shop,member_id);
 SELECT g.name INTO grp_name FROM public.jf_groups g WHERE g.id=grp;
 IF config IS NOT NULL AND grp IS NOT NULL THEN
   RAISE EXCEPTION 'This Agent follows the Pull settings of group %. Change them from that group''s Pull settings.',grp_name USING errcode='42501';
 END IF;
 IF config IS NOT NULL THEN
   IF NOT staff OR NOT coalesce(jioflow_private.has_permission(target_shop,'users'),false) THEN
     RAISE EXCEPTION 'Admin permission required.' USING errcode='42501'; END IF;
   IF jsonb_typeof(config)<>'object' OR EXISTS(
     SELECT 1 FROM jsonb_object_keys(config) k
     WHERE k NOT IN ('enabled','batch_size','daily_limit','require_empty','imported_statuses','customer_tags')
   ) THEN RAISE EXCEPTION 'Unexpected Order Pull setting'; END IF;
   IF jsonb_typeof(config->'imported_statuses')<>'array' OR jsonb_typeof(config->'customer_tags')<>'array' THEN
     RAISE EXCEPTION 'Choose an array of imported statuses and customer tags.'; END IF;
   IF jsonb_array_length(config->'imported_statuses')>50 OR jsonb_array_length(config->'customer_tags')>50 THEN
     RAISE EXCEPTION 'Too many Pull options'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(config->'imported_statuses'||config->'customer_tags') v
      WHERE jsonb_typeof(v)<>'string' OR length(trim(v#>>'{}')) NOT BETWEEN 1 AND 120) THEN
     RAISE EXCEPTION 'Invalid option'; END IF;
   INSERT INTO jioflow_private.jf_agent_pull_settings AS a
     (shop_id,membership_id,enabled,batch_size,daily_limit,require_empty,imported_statuses,customer_tags)
   VALUES(target_shop,member_id,coalesce((config->>'enabled')::boolean,false),
     (config->>'batch_size')::int,(config->>'daily_limit')::int,
     coalesce((config->>'require_empty')::boolean,true),
     ARRAY(SELECT v#>>'{}' FROM jsonb_array_elements(config->'imported_statuses') v),
     ARRAY(SELECT v#>>'{}' FROM jsonb_array_elements(config->'customer_tags') v))
   ON CONFLICT(shop_id,membership_id) DO UPDATE SET
     enabled=EXCLUDED.enabled,batch_size=EXCLUDED.batch_size,daily_limit=EXCLUDED.daily_limit,
     require_empty=EXCLUDED.require_empty,imported_statuses=EXCLUDED.imported_statuses,
     customer_tags=EXCLUDED.customer_tags,updated_at=now();
 END IF;
 SELECT * INTO s FROM jioflow_private.pull_settings221(target_shop,member_id);
 SELECT coalesce(sum(quantity),0) INTO used_count FROM jioflow_private.jf_agent_pull_history h
 WHERE h.shop_id=target_shop AND h.membership_id=member_id
 AND h.pulled_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka')
 AND h.pulled_at < ((date_trunc('day',now() AT TIME ZONE 'Asia/Dhaka')+interval '1 day') AT TIME ZONE 'Asia/Dhaka');
 RETURN jsonb_build_object('enabled',coalesce(s.enabled,false),'batch_size',coalesce(s.batch_size,20),
   'daily_limit',coalesce(s.daily_limit,50),'require_empty',coalesce(s.require_empty,true),
   'imported_statuses',coalesce(to_jsonb(s.imported_statuses),'[]'::jsonb),
   'customer_tags',coalesce(to_jsonb(s.customer_tags),'[]'::jsonb),
   'used_today',used_count,'group_id',grp,'group_name',grp_name,'remaining',greatest(0,coalesce(s.daily_limit,50)-used_count))||jioflow_private.jf_pull_options201(target_shop);
END $function$;

create or replace function public.jf_agent_pull_overview221(target_shop uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare answer jsonb;
begin
 if not coalesce(jioflow_private.session_allowed(),false)
 or not coalesce(jioflow_private.reads_staff_operations(target_shop),false)
 or jioflow_private.agent_member(target_shop) is not null
 then raise exception 'Staff access required.' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'membership_id',m.id,
   'enabled',coalesce(s.enabled,false),
   'batch_size',coalesce(s.batch_size,20),
   'daily_limit',coalesce(s.daily_limit,50),
   'group_id',g.id,
   'group_name',g.name)),'[]'::jsonb) into answer
 from public.jf_memberships m
 left join lateral (select * from jioflow_private.pull_settings221(target_shop,m.id) limit 1) s on true
 left join public.jf_groups g on g.id=jioflow_private.pull_group221(target_shop,m.id)
 where m.shop_id=target_shop and m.role='agent' and m.status<>'removed';
 return answer;
end $function$;

create or replace function public.jf_group_pull_config221(target_shop uuid, target_group uuid, config jsonb default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare s jioflow_private.jf_group_pull_settings221%rowtype; gname text;
begin
 if not coalesce(jioflow_private.session_allowed(),false)
 or not coalesce(jioflow_private.reads_staff_operations(target_shop),false)
 or jioflow_private.agent_member(target_shop) is not null
 then raise exception 'Staff access required.' using errcode='42501'; end if;
 select g.name into gname from public.jf_groups g where g.id=target_group and g.shop_id=target_shop and g.active;
 if gname is null then raise exception 'Group not found.' using errcode='42501'; end if;
 if config is not null then
   if not coalesce(jioflow_private.has_permission(target_shop,'users'),false) then
     raise exception 'Admin permission required.' using errcode='42501'; end if;
   if jsonb_typeof(config)<>'object' then raise exception 'Unexpected Order Pull setting'; end if;
   if config ? 'remove' then
     delete from jioflow_private.jf_group_pull_settings221 where shop_id=target_shop and group_id=target_group;
   else
     if exists(select 1 from jsonb_object_keys(config) k
       where k not in ('enabled','batch_size','daily_limit','require_empty','imported_statuses','customer_tags'))
     then raise exception 'Unexpected Order Pull setting'; end if;
     if jsonb_typeof(config->'imported_statuses')<>'array' or jsonb_typeof(config->'customer_tags')<>'array' then
       raise exception 'Choose an array of imported statuses and customer tags.'; end if;
     if jsonb_array_length(config->'imported_statuses')>50 or jsonb_array_length(config->'customer_tags')>50 then
       raise exception 'Too many Pull options'; end if;
     if exists(select 1 from jsonb_array_elements(config->'imported_statuses'||config->'customer_tags') v
        where jsonb_typeof(v)<>'string' or length(trim(v#>>'{}')) not between 1 and 120) then
       raise exception 'Invalid option'; end if;
     insert into jioflow_private.jf_group_pull_settings221 as a
       (shop_id,group_id,enabled,batch_size,daily_limit,require_empty,imported_statuses,customer_tags)
     values(target_shop,target_group,coalesce((config->>'enabled')::boolean,false),
       coalesce((config->>'batch_size')::int,20),coalesce((config->>'daily_limit')::int,50),
       coalesce((config->>'require_empty')::boolean,true),
       array(select v#>>'{}' from jsonb_array_elements(config->'imported_statuses') v),
       array(select v#>>'{}' from jsonb_array_elements(config->'customer_tags') v))
     on conflict(shop_id,group_id) do update set
       enabled=excluded.enabled,batch_size=excluded.batch_size,daily_limit=excluded.daily_limit,
       require_empty=excluded.require_empty,imported_statuses=excluded.imported_statuses,
       customer_tags=excluded.customer_tags,updated_at=now();
   end if;
 end if;
 select * into s from jioflow_private.jf_group_pull_settings221 where shop_id=target_shop and group_id=target_group;
 return jsonb_build_object('group_id',target_group,'group_name',gname,'configured',s.group_id is not null,
   'enabled',coalesce(s.enabled,false),'batch_size',coalesce(s.batch_size,20),'daily_limit',coalesce(s.daily_limit,50),
   'require_empty',coalesce(s.require_empty,true),
   'imported_statuses',coalesce(to_jsonb(s.imported_statuses),'[]'::jsonb),
   'customer_tags',coalesce(to_jsonb(s.customer_tags),'[]'::jsonb));
end $function$;

revoke execute on function public.jf_agent_pull_overview221(uuid), public.jf_group_pull_config221(uuid,uuid,jsonb) from public, anon;
grant execute on function public.jf_agent_pull_overview221(uuid), public.jf_group_pull_config221(uuid,uuid,jsonb) to authenticated, service_role;
