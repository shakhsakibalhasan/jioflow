-- Agent row-security looked up "my assigned customers" with a full scan of jf_customers (~290k rows),
-- because the existing indexes only cover non-archived customers. Split the lookup so both halves use an index.
create index if not exists jf_customers_assigned_archived201 on public.jf_customers (shop_id, assigned_membership_id) where archived_at is not null;
create or replace function jioflow_private.rls_agent_customers() returns table(shop_id uuid, customer_id uuid) language sql stable security definer set search_path to '' as $function$
  select c.shop_id, c.id from jioflow_private.rls_agent_memberships() a
  cross join lateral (
    select c.shop_id, c.id from public.jf_customers c where c.shop_id = a.shop_id and c.assigned_membership_id = a.membership_id and c.archived_at is null
    union all
    select c.shop_id, c.id from public.jf_customers c where c.shop_id = a.shop_id and c.assigned_membership_id = a.membership_id and c.archived_at is not null
  ) c
$function$;
