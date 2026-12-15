# JioFlow speed rules

These rules keep JioFlow fast. Check them whenever you change the database or the build.

## Database (Supabase)

1. **Permission helpers are remembered per request (memo201).**
   `session_allowed`, `is_creator`, `owns_shop`, `agent_member`, `reads_staff_operations`,
   `reads_operations`, `manages_shop`, `staff_has_permission` and `has_permission` in `jioflow_private`
   are thin cached wrappers. The real logic lives in `*_raw201`.
   - To change the logic, change the `*_raw201` function, never the wrapper.
   - A new helper that row security calls for every row must use the same wrapper pattern
     (see `supabase/migrations/20261210_memoize_permission_checks.sql`).
   - The cache resets when `jf_memberships`, `jf_agent_sessions`, `jf_profiles`, `jf_shops`
     or `revoked_sessions` change (`memo_gen201` triggers). A helper that reads another table
     needs a `memo_gen201` trigger on that table too.
2. **Row security must use an index.** Agent lookups such as `rls_agent_customers()` must match an
   index exactly, including partial-index conditions (`archived_at is null`).
3. **No full-table scans on page load.** Lists built from all order history (statuses, tags, options)
   must be cached (`jf_page_cache201`, see `jf_pull_options201`).
4. **Owner/admin Follow-up list (fastpage202).** The first (fast) list call uses
   `jioflow_private.jf_fast_page202`, which sorts by `jf_latest_order201.order_date` with an index walk.
   It relies on `jf_latest_order201.order_date` being equal to the list's sort date
   (latest history date vs native order date). If you change how either is computed, keep them equal
   or remove the fastpage202 call from `jf_workspace_page_fast_staff73`.
5. **Imports stay fast.** Do not add per-row triggers to `jf_customers`, `jf_order_history` or
   `jf_followups`. Measure a 500-row `jf_history_import` append145 (rolled back) before and after
   any change near imports. Budget: under 3 s per 500 rows.
6. **Agent Reports (agentkpi202).** Per-agent KPIs come from one pass
   (`jioflow_private.jf_kpi_by_agent202b`) via `jf_agent_report_compute202`. If you change
   `jf_kpi_regular_customers`, change `jf_kpi_by_agent202b` the same way and prove they match per agent.
7. **Order Pull options (pullopts202).** `jf_pull_options201` keeps its result until `jf_order_history`
   changes (pg_stat insert/delete counter), max 24 h. If options ever read another table, add that
   table's counter to the fingerprint. The cache lives in `jioflow_private.jf_pull_options_cache202`
   (not `jf_page_cache201`, which `jf_followup_page171` cleans every 10 minutes).
8. **Customers page filters (filter203).** Do not call SECURITY DEFINER SQL functions such as
   `jf_latest_orders201` inside big list queries: they are never inlined, so filters cannot use indexes.
   Read the table directly with the same conditions.

## Build and browser

6. **Asset versioning.** `build.mjs` adds `?v=<build hash>` to every JS/CSS URL, and `vercel.json`
   caches those URLs for a year. Import local modules only with static `'./file.mjs'` paths so the
   build can version them; never import a local file by a computed name.

## Speed budget (server time, p95)

| Request | Budget |
|---|---|
| `jf_profiles`, `jf_memberships` lists | 200 ms |
| `jf_notifications_feed`, `jf_panel_heartbeat`, `jf_callback_reminders` | 200 ms |
| `jf_followup_page171` | 500 ms |
| Customer panel reads (`jf_order_history`, `jf_followups`) | 200 ms |
| Dashboard (`jf_dashboard_kpi155`, `jf_workspace_summary`) | 2.5 s cold, 100 ms cached |
