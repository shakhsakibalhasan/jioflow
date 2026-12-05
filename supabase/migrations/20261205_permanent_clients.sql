-- Applied to Jio-Flow on 2026-12-05 (migrations: permanent_clients_unassign_and_new_status,
-- assigned_tab_excludes_permanent_clients, agent_report_regular_vs_permanent).
-- Previous function bodies are kept in jioflow_private.function_backups.
--
-- 1. jf_bulk_unassign153: unassigning also sets permanent=false, so a permanent client can move to
--    Unassigned under the chosen tag (jf_customers_check requires permanent clients to have an agent).
-- 2. Trigger jf_permanent_starts_new: a customer who becomes permanent starts in the "New" status.
--    Existing permanent clients without a status were set to "New".
-- 3. jf_workspace_page_staff73 / jf_agent_page78 / jf_workspace_page_rls73: the Assigned and Completed
--    tabs and their counts exclude permanent clients (they have their own Permanent Clients tab).
-- 4. jf_agent_report: regular report counts regular customers only (jf_kpi_regular_customers is the
--    dashboard KPI limited to non-permanent customers); 'permanent' is the agent's permanent client count.
-- 5. jf_permanent_report: separate Permanent Clients report (below).

create or replace function jioflow_private.jf_permanent_starts_new()
 returns trigger language plpgsql security definer set search_path to '' as $$
begin
 if tg_op='INSERT' or not old.permanent then new.workflow_label:='New'; end if;
 return new;
end $$;
drop trigger if exists jf_permanent_starts_new on public.jf_customers;
create trigger jf_permanent_starts_new before insert or update of permanent on public.jf_customers
 for each row when (new.permanent) execute function jioflow_private.jf_permanent_starts_new();

CREATE OR REPLACE FUNCTION public.jf_permanent_report(target_shop uuid, target_agent uuid DEFAULT NULL::uuid, report_start timestamp with time zone DEFAULT NULL::timestamp with time zone, report_end timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
declare statuses jsonb; labels text[]; result jsonb; ranged boolean:=report_start is not null or report_end is not null;
begin
 if not jioflow_private.manages_shop(target_shop) then raise exception 'Agent reporting access denied.' using errcode='42501'; end if;
 if report_start is not null and report_end is not null and report_start>=report_end then raise exception 'Invalid reporting period.'; end if;
 labels:=jioflow_private.confirmed_labels149(target_shop);
 -- Status order follows Settings, with New always first.
 select coalesce(jsonb_agg(name order by (lower(name)<>'new'), ord),'[]'::jsonb) into statuses
 from (select distinct on (lower(x->>'name')) x->>'name' name, o ord from jsonb_array_elements(jioflow_private.permanent_status_definitions(target_shop)) with ordinality d(x,o)
       where coalesce((x->>'active')::boolean,true) order by lower(x->>'name'), o) s;
 if not statuses @> '["New"]'::jsonb then statuses:='["New"]'::jsonb||statuses; end if;
 with pc as materialized(
   select c.id, c.assigned_membership_id mid, coalesce(nullif(trim(c.workflow_label),''),'New') status
   from public.jf_customers c
   where c.shop_id=target_shop and c.archived_at is null and c.permanent and (target_agent is null or c.assigned_membership_id=target_agent)),
 contacted as materialized(select customer_id from jioflow_private.jf_contact_customers168(target_shop,report_start,report_end) where ranged),
 ord as materialized(select o.customer_id, count(*) n from public.jf_orders o where o.shop_id=target_shop and o.archived_at is null and o.status not in('draft','cancelled')
   and (report_start is null or o.created_at>=report_start) and (report_end is null or o.created_at<report_end) group by o.customer_id),
 per as(select pc.mid, count(*) total, count(*) filter(where lower(pc.status)='new') new_count,
   count(*) filter(where lower(pc.status)<>'new') worked, count(*) filter(where pc.status=any(labels)) confirmed,
   count(*) filter(where ranged and pc.id in (select customer_id from contacted)) contacted,
   coalesce(sum(ord.n),0) orders
   from pc left join ord on ord.customer_id=pc.id group by pc.mid),
 by_status as(select mid, jsonb_object_agg(status,n) counts from (select mid,status,count(*) n from pc group by mid,status) x group by mid)
 select jsonb_build_object('statuses',statuses,'ranged',ranged,'agents',coalesce(jsonb_agg(jsonb_build_object(
   'id',m.id,'name',p.full_name,'code',p.user_code,'active',p.active and m.status='active',
   'total',coalesce(per.total,0),'new',coalesce(per.new_count,0),'worked',coalesce(per.worked,0),'confirmed',coalesce(per.confirmed,0),
   'contacted',case when ranged then coalesce(per.contacted,0) end,'orders',coalesce(per.orders,0),'statuses',coalesce(bs.counts,'{}'::jsonb))
   order by coalesce(per.total,0) desc, p.full_name),'[]'::jsonb))
 into result
 from public.jf_memberships m join public.jf_profiles p on p.id=m.user_id
 left join per on per.mid=m.id left join by_status bs on bs.mid=m.id
 where m.shop_id=target_shop and m.role='agent' and m.status<>'removed' and p.deleted_at is null and (target_agent is null or m.id=target_agent)
   and (coalesce(per.total,0)>0 or m.status='active');
 return result;
end $function$;
revoke all on function public.jf_permanent_report(uuid,uuid,timestamptz,timestamptz) from public, anon;
grant execute on function public.jf_permanent_report(uuid,uuid,timestamptz,timestamptz) to authenticated, service_role;
