-- Fix 1 (14 Dec 2026, approved by owner): Agent Reports faster — agentkpi202.
-- Before: jf_agent_report_compute201 called jf_kpi_regular_customers once per agent (36 agents = 36 full scans,
-- plus jf_unworked176 per customer). Now every agent's KPI block is computed in one pass.
-- Proven identical: 24 staff cases (owner/admins x lifetime/today/7d/30d x all agents/one agent) md5-equal;
-- per-agent KPI equal for 36 agents x 6 periods. Old definitions saved in jioflow_private.function_backups.
-- Server time (cache miss): lifetime 0.69 s -> 0.42 s, today 0.31 s -> 0.21 s, 30 days 9.1 s -> 1.06 s.
-- Upload impact: none (read-only functions).

create or replace function jioflow_private.jf_kpi_by_agent202b(target_shop uuid, report_start timestamptz default null, report_end timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path to '' set plan_cache_mode to 'force_custom_plan'
as $function$
declare labels text[]; answer jsonb;
begin
 labels:=jioflow_private.confirmed_labels149(target_shop);
 with customers as materialized(select c.id,c.assigned_membership_id,c.workflow_label,f.status saved_status,f.call_outcome
   from public.jf_customers c left join public.jf_followups f on f.shop_id=c.shop_id and f.customer_id=c.id
   where c.shop_id=target_shop and c.archived_at is null and not c.permanent and c.assigned_membership_id is not null
   and ((report_start is null and report_end is null) or c.id in(select customer_id from jioflow_private.jf_activity_customers168(target_shop,report_start,report_end)))),
 lastassign as materialized(select h.customer_id, max(h.created_at) at from jioflow_private.jf_assignment_history168 h
   where h.shop_id=target_shop and h.membership_id is not null and h.customer_id in(select id from customers) group by h.customer_id),
 doneafter as materialized(select distinct f.customer_id from public.jf_followups f join customers c on c.id=f.customer_id left join lastassign la on la.customer_id=f.customer_id
   where f.shop_id=target_shop and public.jf_followup_done139(f.status,f.call_outcome) and f.last_contact_at>=coalesce(la.at,'-infinity'::timestamptz)),
 orders as materialized(select o.id,o.customer_id,o.status,o.assigned_membership_id from public.jf_orders o
   where o.shop_id=target_shop and o.archived_at is null and o.assigned_membership_id is not null
   and (report_start is null or o.created_at>=report_start) and (report_end is null or o.created_at<report_end)),
 contact as materialized(select customer_id from jioflow_private.jf_contact_customers168(target_shop,report_start,report_end) where not (report_start is null and report_end is null)),
 k as(select c.*, (lower(trim(coalesce(c.workflow_label,'')))='processing' or not exists(select 1 from doneafter d where d.customer_id=c.id)) unworked from customers c),
 k2 as(select k.*, (public.jf_followup_done139(k.saved_status,k.call_outcome) and not k.unworked) and ((report_start is null and report_end is null) or k.id in(select customer_id from contact)) done_k from k),
 m as(select assigned_membership_id mid,
   count(*) filter(where workflow_label=any(labels) and exists(select 1 from orders o where o.customer_id=k2.id and o.assigned_membership_id=k2.assigned_membership_id and o.status not in('draft','cancelled'))) confirmed_customers,
   count(*) filter(where done_k) completed,
   count(*) filter(where not done_k) pending,
   count(*) filter(where unworked) processing188,
   count(*) filter(where done_k and exists(select 1 from orders o where o.customer_id=k2.id and o.assigned_membership_id=k2.assigned_membership_id and o.status not in('draft','cancelled','imported'))) buyers
  from k2 group by assigned_membership_id),
 oc as(select o.assigned_membership_id mid,count(*) orders_created,
   count(*) filter(where exists(select 1 from public.jf_shipments s where s.shop_id=target_shop and s.order_id=o.id and s.booked_at is not null)) booked155
  from orders o group by o.assigned_membership_id),
 ids as(select mid from m union select mid from oc)
 select coalesce(jsonb_object_agg(ids.mid::text, jsonb_build_object('confirmed_customers',coalesce(m.confirmed_customers,0),'completed',coalesce(m.completed,0),'pending',coalesce(m.pending,0),
   'processing188',coalesce(m.processing188,0),'buyers',coalesce(m.buyers,0),'orders_created',coalesce(oc.orders_created,0),'booked155',coalesce(oc.booked155,0),
   'purchase_rate',case when coalesce(m.completed,0)>0 then 100.0*m.buyers::numeric/m.completed::numeric else 0 end)),'{}'::jsonb)
 into answer from ids left join m on m.mid=ids.mid left join oc on oc.mid=ids.mid;
 return answer;
end $function$;
revoke execute on function jioflow_private.jf_kpi_by_agent202b(uuid,timestamptz,timestamptz) from public, anon, authenticated;
-- (jioflow_private.jf_kpi_by_agent202 — first, slower draft of the same function — exists but is unused.)

create or replace function public.jf_agent_report_compute202(target_shop uuid, target_agent uuid default null, report_start timestamptz default null, report_end timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare base jsonb; mp jsonb; zero jsonb:='{"confirmed_customers":0,"completed":0,"pending":0,"processing188":0,"buyers":0,"orders_created":0,"booked155":0,"purchase_rate":0}';
begin
 base:=jioflow_private.jf_agent_report_base155(target_shop,target_agent,report_start,report_end);
 -- agentkpi202: staff path computes every agent's KPI in one pass (same numbers as jf_kpi_regular_customers per agent)
 if jsonb_array_length(coalesce(base->'agents','[]'::jsonb))=0 or not coalesce(jioflow_private.reads_staff_operations(target_shop),false)
    or not coalesce(jioflow_private.session_allowed(),false) or not exists(select 1 from public.jf_shops where id=target_shop and active and archived_at is null) then
   return public.jf_agent_report_compute201(target_shop,target_agent,report_start,report_end);
 end if;
 mp:=jioflow_private.jf_kpi_by_agent202b(target_shop,report_start,report_end);
 return jsonb_set(base,'{agents}',coalesce((select jsonb_agg(a.value||coalesce(mp->(a.value->>'id'),zero) order by a.ordinality) from jsonb_array_elements(base->'agents') with ordinality a(value,ordinality)),'[]'::jsonb));
end $function$;
revoke execute on function public.jf_agent_report_compute202(uuid,uuid,timestamptz,timestamptz) from public, anon, authenticated;

create or replace function public.jf_agent_report(target_shop uuid, target_agent uuid default null, report_start timestamptz default null, report_end timestamptz default null)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare k text:=jioflow_private.jf_cache_key201('agent_report',target_shop,jsonb_build_array(target_agent,report_start,report_end)); v jsonb;
begin
 v:=jioflow_private.jf_cache_get201(k); if v is not null then return v; end if;
 -- agentkpi202: one-pass agent KPIs
 return jioflow_private.jf_cache_put201(k,target_shop,public.jf_agent_report_compute202(target_shop,target_agent,report_start,report_end));
end $function$;
