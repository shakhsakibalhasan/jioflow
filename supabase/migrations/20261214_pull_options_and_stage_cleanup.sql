-- Fix 2 (14 Dec 2026, approved by owner): Order Pull / filter options — pullopts202.
-- Options come only from public.jf_order_history. The old 10-minute cache expired between agent opens, so most
-- opens recomputed (~0.75-0.86 s). Now the cached options stay until jf_order_history changes (its insert/delete/update
-- counter in pg_stat_all_tables), at most 24 hours. Same output (checked against a full, unlimited recompute).
-- jf_agent_pull_config: 0.86 s -> ~0.01 s when cached. Upload impact: none (no trigger or index added).
create or replace function jioflow_private.jf_pull_options201(target_shop uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
-- pullopts202: options come only from jf_order_history, so keep them until that table changes
-- (insert/delete counter from pg_stat), at most 24 hours. Before: 10-minute cache, so most opens recomputed (~0.8 s).
declare k text:=md5('pull_opts202|'||target_shop::text); v jsonb; c jsonb; fp text;
begin
 select coalesce(n_tup_ins,0)||'/'||coalesce(n_tup_del,0)||'/'||coalesce(n_tup_upd,0) into fp from pg_catalog.pg_stat_all_tables where relid='public.jf_order_history'::regclass;
 select result into c from jioflow_private.jf_page_cache201 where key=k and created_at>now()-interval '24 hours';
 if c is not null and c->>'fp' is not distinct from fp then return c->'v'; end if;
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
 insert into jioflow_private.jf_page_cache201(key,shop_id,result,created_at) values(k,target_shop,jsonb_build_object('fp',fp,'v',v),now())
 on conflict(key) do update set result=excluded.result,created_at=excluded.created_at;
 return v;
end $function$;

-- Fix 3 (14 Dec 2026, approved by owner): jf_history_stage was 229 MB but held only 79 MB of live rows (the rest was
-- free space left by finished imports). Rewritten without deleting any row (no import was running):
--   set local lock_timeout='5s'; cluster public.jf_history_stage using jf_history_stage_pkey; analyze public.jf_history_stage;
-- Result: 229 MB -> 98 MB, database 2.35 GB -> 2.21 GB. The remaining 98 MB is the row-by-row result list of the
-- 26-28 Nov imports (shown on the import results screen); not deleted — owner to decide.
