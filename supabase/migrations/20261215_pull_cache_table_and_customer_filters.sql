-- 15 Dec 2026, approved by owner ("last 3 ta slow hoye ase dekho thik koro").
-- Upload impact: none (no trigger, no new index on import tables). Upload 500 rows: 1.21-1.52 s before, 1.25-1.60 s after.

-- 1) Order Pull options (pullopts202, part 2): jf_page_cache201 is cleaned every 10 minutes by jf_followup_page171,
--    which kept removing the cached options. They now live in their own small table.
--    jf_agent_pull_config: 0.85 s (cache miss) -> ~0.003 s; result identical (md5 checked).
create table if not exists jioflow_private.jf_pull_options_cache202(shop_id uuid primary key, fp text not null, result jsonb not null, created_at timestamptz not null default now());
alter table jioflow_private.jf_pull_options_cache202 enable row level security;
revoke all on jioflow_private.jf_pull_options_cache202 from public, anon, authenticated;

create or replace function jioflow_private.jf_pull_options201(target_shop uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
-- pullopts202: options come only from jf_order_history, so keep them until that table changes
-- (insert/delete/update counter from pg_stat), at most 24 hours. Kept in its own table (jf_pull_options_cache202)
-- because jf_page_cache201 is cleaned every 10 minutes by jf_followup_page171.
declare v jsonb; c record; fp text;
begin
 select coalesce(n_tup_ins,0)||'/'||coalesce(n_tup_del,0)||'/'||coalesce(n_tup_upd,0) into fp from pg_catalog.pg_stat_all_tables where relid='public.jf_order_history'::regclass;
 select x.fp, x.result into c from jioflow_private.jf_pull_options_cache202 x where x.shop_id=target_shop and x.created_at>now()-interval '24 hours';
 if c.result is not null and c.fp is not distinct from fp then return c.result; end if;
 v:=jsonb_build_object(
   'available_statuses',(SELECT coalesce(jsonb_agg(status ORDER BY status),'[]'::jsonb) FROM
      (SELECT DISTINCT trim(h.details->>'status') status FROM public.jf_order_history h
       WHERE h.shop_id=target_shop AND nullif(trim(h.details->>'status'),'') IS NOT NULL LIMIT 100) src),
   'available_tags',(SELECT coalesce(jsonb_agg(tag ORDER BY tag),'[]'::jsonb) FROM
      (SELECT DISTINCT trim(coalesce(nullif(h.details->>'reference_tag',''),nullif(h.details->>'customer_tag_1',''),
        nullif(h.details->>'custom_tag',''),nullif(h.details->>'tag1',''))) tag
       FROM public.jf_order_history h WHERE h.shop_id=target_shop
       AND nullif(trim(coalesce(nullif(h.details->>'reference_tag',''),nullif(h.details->>'customer_tag_1',''),
          nullif(h.details->>'custom_tag',''),nullif(h.details->>'tag1',''))),'') IS NOT NULL LIMIT 100) tags));
 insert into jioflow_private.jf_pull_options_cache202(shop_id,fp,result,created_at) values(target_shop,coalesce(fp,''),v,now())
 on conflict(shop_id) do update set fp=excluded.fp,result=excluded.result,created_at=excluded.created_at;
 return v;
end $function$;

-- 2) Customers page with advanced filters (filter203), patched in place in jioflow_private.jf_workspace_page_staff73
--    (old definition in jioflow_private.function_backups, note 'before filter203 ...'):
--    a) latest116 read jioflow_private.jf_latest_orders201(target_shop,agent_id) — a SECURITY DEFINER SQL function,
--       so it is never inlined and always returned all ~290k customers. It now reads the same rows directly from
--       jioflow_private.jf_latest_order201 join public.jf_customers (same conditions), and the af_order_date /
--       af_order_from / af_order_to conditions (repeated unchanged in matched102) are applied there, so the
--       (shop_id, order_date) indexes are used.
--    b) jf_payment_filter_match(...) is only called when af_payment_ranges is set (it returns true otherwise).
--    Proven identical: 24 fast-list cases (12 filter sets x pages 0 and 3) + 8 count cases (2 admins) md5-equal.
--    Order-date filtered lists: ~1.2 s -> ~0.4 s; date + payment: 1.0 s -> 0.1 s; one day: 1.0 s -> 0.04 s.
--    Still ~0.9-2.3 s: search, and imported-status filter without a date (needs a bigger rewrite).
--    The applied patch (same text as the tested copy jioflow_private.jf_workspace_page_staff73_t203, which is unused):
do $$
declare d text;
begin
 d:=pg_get_functiondef('jioflow_private.jf_workspace_page_staff73(uuid,text,jsonb,integer)'::regprocedure);
 if d like '%filter203%' then return; end if;
 d:=replace(d,'with latest116 as materialized(select * from jioflow_private.jf_latest_orders201(target_shop,agent_id) where',
  'with latest116 as materialized(/*filter203: same rows as jf_latest_orders201, order-date filters applied early (they are repeated in matched102)*/ select k203.customer_id,k203.order_date,k203.data from jioflow_private.jf_latest_order201 k203 join public.jf_customers c203 on c203.shop_id=k203.shop_id and c203.id=k203.customer_id where k203.shop_id=target_shop and c203.archived_at is null and (agent_id is null or c203.assigned_membership_id=agent_id)'
  ||' and (nullif(filters->>''af_order_date'','''') is null or k203.order_date=(filters->>''af_order_date'')::date) and (nullif(filters->>''af_order_from'','''') is null or k203.order_date>=(filters->>''af_order_from'')::date) and (nullif(filters->>''af_order_to'','''') is null or k203.order_date<=(filters->>''af_order_to'')::date) and');
 d:=replace(d,'and public.jf_payment_filter_match(l.data->>case when filters->>''af_payment_basis''=''advance'' then ''advance'' else ''total'' end,filters->>''af_payment_ranges''))','and (nullif(filters->>''af_payment_ranges'','''') is null or public.jf_payment_filter_match(l.data->>case when filters->>''af_payment_basis''=''advance'' then ''advance'' else ''total'' end,filters->>''af_payment_ranges'')))');
 if d not like '%filter203%' then raise exception 'patch did not apply'; end if;
 execute d;
end $$;

-- 3) Agent Reports: no further change today. Since the 14 Dec fix: p50 0.41 s, p90 0.49 s (was ~0.69 s).
