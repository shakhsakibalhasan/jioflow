-- fastpage202: owner/admin Follow-up list rows (fast call) without scanning every customer.
-- Uses the latest-order cache (jf_latest_order201.order_date = the list's sort date) with an index walk.
-- Only for the common lists (All / Unassigned / Never Assigned / Assigned / Permanent, no extra filters);
-- anything else, or a page past the dated customers, falls back to the original function.
create index if not exists jf_latest_order201_date_asc202 on jioflow_private.jf_latest_order201 (shop_id, order_date, customer_id);
create index if not exists jf_latest_order201_date_desc202 on jioflow_private.jf_latest_order201 (shop_id, order_date desc, customer_id);

create or replace function jioflow_private.jf_fast_page202(target_shop uuid, filters jsonb, page_number integer) returns jsonb
language plpgsql stable security definer set search_path to '' set plan_cache_mode to 'force_custom_plan' as $f$
declare st text:=coalesce(filters->>'status','all'); b text:=coalesce(filters->>'_bucket171','all');
 lim int; off bigint; descending boolean:=coalesce(filters->>'_date_desc132','false')='true'; nonperm boolean:=coalesce(filters->>'_exclude_permanent134','false')='true';
 ids uuid[]; total bigint; result jsonb;
begin
 if coalesce(filters->>'_fast','')<>'true' or st not in('all','never_assigned171') or b not in('all','unassigned','assigned','permanent')
  or trim(coalesce(filters->>'search',''))<>''
  or exists(select 1 from jsonb_each_text(filters) x where x.key not in('status','search','_fast','_date_desc132','_page_size','_bucket171','_exclude_permanent134') and coalesce(x.value,'')<>'')
  or page_number is null or page_number<0 then return null; end if;
 lim:=public.jf_page_size75(filters); off:=page_number::bigint*lim;
 if descending then
  select array_agg(q.customer_id order by q.order_date desc, q.customer_id) into ids from (
   select l.customer_id, l.order_date from jioflow_private.jf_latest_order201 l join public.jf_customers c on c.shop_id=l.shop_id and c.id=l.customer_id
   where l.shop_id=target_shop and l.order_date is not null and c.archived_at is null
    and (b='all' or b='unassigned' and c.assigned_membership_id is null or b='assigned' and c.assigned_membership_id is not null and not c.permanent or b='permanent' and c.permanent)
    and (not nonperm or not c.permanent)
    and (st<>'never_assigned171' or c.assignment_known171 and not c.ever_assigned171 and c.assigned_membership_id is null and nullif(trim(c.unassignment_tag),'') is null)
   order by l.order_date desc, l.customer_id limit lim offset off) q;
 else
  select array_agg(q.customer_id order by q.order_date, q.customer_id) into ids from (
   select l.customer_id, l.order_date from jioflow_private.jf_latest_order201 l join public.jf_customers c on c.shop_id=l.shop_id and c.id=l.customer_id
   where l.shop_id=target_shop and l.order_date is not null and c.archived_at is null
    and (b='all' or b='unassigned' and c.assigned_membership_id is null or b='assigned' and c.assigned_membership_id is not null and not c.permanent or b='permanent' and c.permanent)
    and (not nonperm or not c.permanent)
    and (st<>'never_assigned171' or c.assignment_known171 and not c.ever_assigned171 and c.assigned_membership_id is null and nullif(trim(c.unassignment_tag),'') is null)
   order by l.order_date, l.customer_id limit lim offset off) q;
 end if;
 -- A short page means we reached customers without an order date: let the original function handle it.
 if coalesce(array_length(ids,1),0)<lim then return null; end if;
 select count(*) into total from public.jf_customers c where c.shop_id=target_shop and c.archived_at is null
  and (b='all' or b='unassigned' and c.assigned_membership_id is null or b='assigned' and c.assigned_membership_id is not null and not c.permanent or b='permanent' and c.permanent)
  and (not nonperm or not c.permanent)
  and (st<>'never_assigned171' or c.assignment_known171 and not c.ever_assigned171 and c.assigned_membership_id is null and nullif(trim(c.unassignment_tag),'') is null);
 with k as (select c.id, f.status followup_status, f.call_outcome, f.callback_at, false has_confirmed, l.order_date _od102,
    (exists(select 1 from jioflow_private.jf_latest_history117 h where h.shop_id=target_shop and h.customer_id=c.id)
     or exists(select 1 from public.jf_orders z where z.shop_id=target_shop and z.customer_id=c.id and z.archived_at is null)) _odh102
   from unnest(ids) u(id) join public.jf_customers c on c.shop_id=target_shop and c.id=u.id
   left join public.jf_followups f on f.shop_id=c.shop_id and f.customer_id=c.id
   left join jioflow_private.jf_latest_order201 l on l.shop_id=target_shop and l.customer_id=c.id),
 pg102 as materialized(select fc.*,k.followup_status,k.call_outcome,k.callback_at,k.has_confirmed,k._od102,k._odh102 from k join public.jf_customers fc on fc.shop_id=target_shop and fc.id=k.id),
 pl102 as materialized(select * from jioflow_private.jf_latest_orders167(target_shop,null,ids))
 select jsonb_build_object('counts',null,'primary_counts181',null,'total',total,'rows',coalesce((select jsonb_agg((to_jsonb(p)-'_order102'-'_od102'-'_odh102')
   ||jsonb_build_object('imported_history144',(select jsonb_build_object('status',h.payload->>'status') from jioflow_private.jf_latest_history117 h where h.shop_id=target_shop and h.customer_id=p.id),
     'agent_outcome144',(select jsonb_build_object('customer',f.customer_status130,'call',f.call_status130) from public.jf_followups f where f.shop_id=target_shop and f.customer_id=p.id))
   ||jsonb_build_object('order_date',p._order102->>'order_date','order_amount',p._order102->'amount')
   order by case when descending then p._od102 end desc nulls last, case when not descending then p._od102 end asc nulls last, p.id)
  from (select pg.*,pl.data->>'status' as latest_order_status,pl.data->>'sku' as latest_sku,
         jsonb_build_object('order_date',pg._od102,'amount',case when pg._odh102 then public.jf_order_amount_value(pl.data->>'total') end) as _order102
        from pg102 pg left join pl102 pl on pl.customer_id=pg.id) p),'[]'::jsonb)) into result;
 return result;
end $f$;
revoke all on function jioflow_private.jf_fast_page202(uuid,jsonb,integer) from public, anon, authenticated;

-- The staff "fast" wrapper tries fastpage202 first, then falls back to the original function.
create or replace function jioflow_private.jf_workspace_page_fast_staff73(target_shop uuid, entity text, filters jsonb DEFAULT '{}'::jsonb, page_number integer DEFAULT 0)
 returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare r jsonb; f jsonb:=coalesce(filters,'{}')||jsonb_build_object('_fast',true);
begin
 if not coalesce(jioflow_private.reads_staff_operations(target_shop),false) then raise exception 'Staff workspace access required.' using errcode='42501';end if;
 if entity='customers' then r:=jioflow_private.jf_fast_page202(target_shop,f,page_number); if r is not null then return r; end if; end if; -- fastpage202
 return jioflow_private.jf_workspace_page_staff73(target_shop,entity,f,page_number);
end $function$;
