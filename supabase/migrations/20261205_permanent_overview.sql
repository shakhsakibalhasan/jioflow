-- Overview cards for the Permanent Clients page. Staff see the whole shop (or one agent);
-- an agent always sees only their own permanent clients. Status counts are current;
-- orders, revenue and contacts follow the selected period.
create or replace function public.jf_permanent_overview(target_shop uuid, target_agent uuid default null, report_start timestamptz default null, report_end timestamptz default null)
 returns jsonb language plpgsql stable security definer set search_path to '' set plan_cache_mode to 'force_custom_plan' as $$
declare staff boolean; mid uuid; labels text[]; ranged boolean:=report_start is not null or report_end is not null; answer jsonb;
 day_start timestamptz:=date_trunc('day',now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka';
begin
 staff:=coalesce(jioflow_private.reads_staff_operations(target_shop),false); mid:=jioflow_private.agent_member(target_shop);
 if not coalesce(jioflow_private.session_allowed(),false) or (not staff and mid is null) or not exists(select 1 from public.jf_shops where id=target_shop and active and archived_at is null) then raise exception 'Workspace access required.' using errcode='42501'; end if;
 if not staff then if target_agent is not null and target_agent<>mid then raise exception 'Agent scope denied.' using errcode='42501'; end if; target_agent:=mid; end if;
 if report_start is not null and report_end is not null and report_start>=report_end then raise exception 'Invalid reporting period.'; end if;
 labels:=jioflow_private.confirmed_labels149(target_shop);
 with pc as materialized(
   select c.id, coalesce(nullif(trim(c.workflow_label),''),'New') status from public.jf_customers c
   where c.shop_id=target_shop and c.archived_at is null and c.permanent and (target_agent is null or c.assigned_membership_id=target_agent)),
 ord as materialized(
   select o.customer_id, o.total from public.jf_orders o join pc on pc.id=o.customer_id
   where o.shop_id=target_shop and o.archived_at is null and o.status not in('draft','cancelled')
     and (report_start is null or o.created_at>=report_start) and (report_end is null or o.created_at<report_end)),
 cb as materialized(
   select f.customer_id from public.jf_followups f join pc on pc.id=f.customer_id
   where f.shop_id=target_shop and f.callback_at>=day_start and f.callback_at<day_start+interval '1 day')
 select jsonb_build_object(
   'ranged',ranged,
   'total',(select count(*) from pc),
   'new',(select count(*) from pc where lower(status)='new'),
   'worked',(select count(*) from pc where lower(status)<>'new'),
   'confirmed',(select count(*) from pc where status=any(labels)),
   'orders',(select count(*) from ord),
   'buyers',(select count(distinct customer_id) from ord),
   'revenue',(select coalesce(sum(total),0) from ord),
   'callbacks_today',(select count(distinct customer_id) from cb),
   'contacted',case when ranged then (select count(*) from pc where pc.id in (select customer_id from jioflow_private.jf_contact_customers168(target_shop,report_start,report_end))) end)
 into answer;
 return answer;
end $$;
revoke all on function public.jf_permanent_overview(uuid,uuid,timestamptz,timestamptz) from public, anon;
grant execute on function public.jf_permanent_overview(uuid,uuid,timestamptz,timestamptz) to authenticated, service_role;
