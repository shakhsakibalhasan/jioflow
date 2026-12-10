-- 1) Agents may read (not change) their workspace's filter names (jf_filter_labels): patch marked labels_agent201.
-- 2) Order Pull option lists cached per shop until data changes: jioflow_private.jf_pull_options201(),
--    used by jf_agent_pull_config (backup in jioflow_private.function_backups).
-- 3) Dashboard caches (jf_cache_get201) keep unchanged results for 180 seconds instead of 60.
create or replace function jioflow_private.jf_cache_get201(k text) returns jsonb language sql stable security definer set search_path to '' as $function$
 select result from jioflow_private.jf_page_cache201 where key=k and created_at>now()-interval '180 seconds'
$function$;
