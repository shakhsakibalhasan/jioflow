-- 16 Dec 2026: filter203 (15 Dec) reverted.
-- During the daily check, a Customers page filter with a wide order-date range (e.g. 2025-01-01..2026-12-31,
-- unassigned, 200 per page) took > 40 s with filter203, against 4.2 s with the old definition, and one
-- jf_workspace_page_fast call hit the 8 s statement timeout on 15 Dec 15:04 (Dhaka).
-- jioflow_private.jf_workspace_page_staff73 was restored from jioflow_private.function_backups (note 'before filter203 ...').
-- Unused test copies left in place (EXECUTE revoked): jf_workspace_page_staff73_t203, jf_workspace_page_staff73_old203.
do $$
declare d text;
begin
 select def into d from jioflow_private.function_backups where note like 'before filter203%' order by saved_at desc limit 1;
 if d is null or d like '%filter203%' then raise exception 'backup not usable'; end if;
 execute d;
end $$;
