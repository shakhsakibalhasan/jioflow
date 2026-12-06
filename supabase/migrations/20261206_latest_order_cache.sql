-- Latest order per customer, kept up to date by statement-level triggers, so Follow-up filters do not
-- rebuild it for every customer on every request (jf_latest_orders166 took ~1.5s per call on 290k customers).
create table if not exists jioflow_private.jf_latest_order201(
 shop_id uuid not null, customer_id uuid not null, order_date date, data jsonb,
 primary key(shop_id, customer_id));
alter table jioflow_private.jf_latest_order201 enable row level security;
revoke all on jioflow_private.jf_latest_order201 from public, anon, authenticated;

-- Same choice as jf_latest_orders166/167 (staff view), without per-user visibility; archived customers are filtered on read.
create or replace function jioflow_private.jf_latest_order_compute201(target_shop uuid, ids uuid[])
 returns table(customer_id uuid, order_date date, data jsonb) language sql stable security definer set search_path to '' as $$
 with chosen as materialized (
  select distinct on(m.cid) m.* from (
   select h.customer_id cid,h.order_date d,h.updated_at t,h.history_id id,true imported
   from jioflow_private.jf_latest_history117 h where h.shop_id=target_shop and h.customer_id=any(ids)
   union all select z.customer_id,(z.created_at at time zone 'Asia/Dhaka')::date,z.created_at,z.id,false
   from public.jf_orders z where z.shop_id=target_shop and z.archived_at is null and z.customer_id=any(ids)
  ) m order by m.cid,m.d desc nulls last,m.t desc,m.id desc)
 select k.cid,k.d,case when k.imported then h.payload else jsonb_build_object('total',z.total,'advance',(select coalesce(sum(p.amount),0) from public.jf_payments p where p.shop_id=z.shop_id and p.order_id=z.id and p.status in('pending','verified')),'status',z.status,'source',z.source,'sku',(select string_agg(p.sku,' ') from public.jf_order_items i join public.jf_products p on p.shop_id=i.shop_id and p.id=i.product_id where i.shop_id=z.shop_id and i.order_id=z.id),'imported',false) end
 from chosen k left join jioflow_private.jf_history_summary117 h on k.imported and h.shop_id=target_shop and h.history_id=k.id left join public.jf_orders z on not k.imported and z.shop_id=target_shop and z.id=k.id
$$;

create or replace function jioflow_private.jf_latest_order_refresh201(target_shop uuid, ids uuid[])
 returns void language plpgsql security definer set search_path to '' as $$
begin
 if target_shop is null or ids is null or cardinality(ids)=0 then return; end if;
 delete from jioflow_private.jf_latest_order201 where shop_id=target_shop and customer_id=any(ids);
 insert into jioflow_private.jf_latest_order201(shop_id,customer_id,order_date,data)
 select target_shop,x.customer_id,x.order_date,x.data from jioflow_private.jf_latest_order_compute201(target_shop,ids) x
 on conflict (shop_id,customer_id) do update set order_date=excluded.order_date,data=excluded.data;
end $$;

-- Statement-level trigger helpers (one refresh per statement, so imports stay fast).
create or replace function jioflow_private.jf_latest_order_trg_customer201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select shop_id, array_agg(distinct customer_id) ids from (
   select shop_id,customer_id from new_rows201 union all select shop_id,customer_id from old_rows201) x
   where customer_id is not null group by shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;
create or replace function jioflow_private.jf_latest_order_trg_ins201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select shop_id, array_agg(distinct customer_id) ids from new_rows201 where customer_id is not null group by shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;
create or replace function jioflow_private.jf_latest_order_trg_del201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select shop_id, array_agg(distinct customer_id) ids from old_rows201 where customer_id is not null group by shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;
-- payments / order items point at orders
create or replace function jioflow_private.jf_latest_order_trg_order_child201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select o.shop_id, array_agg(distinct o.customer_id) ids from public.jf_orders o
   join (select shop_id,order_id from new_rows201 union select shop_id,order_id from old_rows201) x on x.shop_id=o.shop_id and x.order_id=o.id
   where o.customer_id is not null group by o.shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;
create or replace function jioflow_private.jf_latest_order_trg_child_ins201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select o.shop_id, array_agg(distinct o.customer_id) ids from public.jf_orders o
   join (select distinct shop_id,order_id from new_rows201) x on x.shop_id=o.shop_id and x.order_id=o.id
   where o.customer_id is not null group by o.shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;
create or replace function jioflow_private.jf_latest_order_trg_child_del201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select o.shop_id, array_agg(distinct o.customer_id) ids from public.jf_orders o
   join (select distinct shop_id,order_id from old_rows201) x on x.shop_id=o.shop_id and x.order_id=o.id
   where o.customer_id is not null group by o.shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;
create or replace function jioflow_private.jf_latest_order_trg_product201() returns trigger
 language plpgsql security definer set search_path to '' as $$
declare r record;
begin
 for r in select o.shop_id, array_agg(distinct o.customer_id) ids from new_rows201 n
   join old_rows201 od on od.id=n.id and od.sku is distinct from n.sku
   join public.jf_order_items i on i.shop_id=n.shop_id and i.product_id=n.id
   join public.jf_orders o on o.shop_id=i.shop_id and o.id=i.order_id
   where o.customer_id is not null group by o.shop_id loop
  perform jioflow_private.jf_latest_order_refresh201(r.shop_id,r.ids);
 end loop;
 return null;
end $$;

create or replace trigger jf_latest_order_ins201 after insert on jioflow_private.jf_latest_history117 referencing new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_ins201();
create or replace trigger jf_latest_order_upd201 after update on jioflow_private.jf_latest_history117 referencing old table as old_rows201 new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_customer201();
create or replace trigger jf_latest_order_del201 after delete on jioflow_private.jf_latest_history117 referencing old table as old_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_del201();
create or replace trigger jf_latest_order_ins201 after insert on jioflow_private.jf_history_summary117 referencing new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_ins201();
create or replace trigger jf_latest_order_upd201 after update on jioflow_private.jf_history_summary117 referencing old table as old_rows201 new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_customer201();
create or replace trigger jf_latest_order_del201 after delete on jioflow_private.jf_history_summary117 referencing old table as old_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_del201();
create or replace trigger jf_latest_order_ins201 after insert on public.jf_orders referencing new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_ins201();
create or replace trigger jf_latest_order_upd201 after update on public.jf_orders referencing old table as old_rows201 new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_customer201();
create or replace trigger jf_latest_order_del201 after delete on public.jf_orders referencing old table as old_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_del201();
create or replace trigger jf_latest_order_ins201 after insert on public.jf_payments referencing new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_child_ins201();
create or replace trigger jf_latest_order_upd201 after update on public.jf_payments referencing old table as old_rows201 new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_order_child201();
create or replace trigger jf_latest_order_del201 after delete on public.jf_payments referencing old table as old_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_child_del201();
create or replace trigger jf_latest_order_ins201 after insert on public.jf_order_items referencing new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_child_ins201();
create or replace trigger jf_latest_order_upd201 after update on public.jf_order_items referencing old table as old_rows201 new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_order_child201();
create or replace trigger jf_latest_order_del201 after delete on public.jf_order_items referencing old table as old_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_child_del201();
create or replace trigger jf_latest_order_sku201 after update on public.jf_products referencing old table as old_rows201 new table as new_rows201 for each statement execute function jioflow_private.jf_latest_order_trg_product201();

-- Initial fill for every shop (full scan version of jf_latest_order_compute201).
insert into jioflow_private.jf_latest_order201(shop_id,customer_id,order_date,data)
with chosen as materialized (
 select distinct on(m.sid,m.cid) m.* from (
  select h.shop_id sid,h.customer_id cid,h.order_date d,h.updated_at t,h.history_id id,true imported from jioflow_private.jf_latest_history117 h
  union all select z.shop_id,z.customer_id,(z.created_at at time zone 'Asia/Dhaka')::date,z.created_at,z.id,false from public.jf_orders z where z.archived_at is null and z.customer_id is not null
 ) m order by m.sid,m.cid,m.d desc nulls last,m.t desc,m.id desc)
select k.sid,k.cid,k.d,case when k.imported then h.payload else jsonb_build_object('total',z.total,'advance',(select coalesce(sum(p.amount),0) from public.jf_payments p where p.shop_id=z.shop_id and p.order_id=z.id and p.status in('pending','verified')),'status',z.status,'source',z.source,'sku',(select string_agg(p.sku,' ') from public.jf_order_items i join public.jf_products p on p.shop_id=i.shop_id and p.id=i.product_id where i.shop_id=z.shop_id and i.order_id=z.id),'imported',false) end
from chosen k left join jioflow_private.jf_history_summary117 h on k.imported and h.shop_id=k.sid and h.history_id=k.id left join public.jf_orders z on not k.imported and z.shop_id=k.sid and z.id=k.id
on conflict (shop_id,customer_id) do update set order_date=excluded.order_date,data=excluded.data;

-- Reader used by the staff follow-up page (same columns as jf_latest_orders166).
create or replace function jioflow_private.jf_latest_orders201(target_shop uuid, target_agent uuid default null)
 returns table(customer_id uuid, order_date date, data jsonb) language sql stable security definer set search_path to '' as $$
 select k.customer_id,k.order_date,k.data from jioflow_private.jf_latest_order201 k
 join public.jf_customers c on c.shop_id=k.shop_id and c.id=k.customer_id
 where k.shop_id=target_shop and c.archived_at is null and (target_agent is null or c.assigned_membership_id=target_agent)
$$;
revoke all on function jioflow_private.jf_latest_orders201(uuid,uuid) from public, anon, authenticated;
revoke all on function jioflow_private.jf_latest_order_compute201(uuid,uuid[]) from public, anon, authenticated;
revoke all on function jioflow_private.jf_latest_order_refresh201(uuid,uuid[]) from public, anon, authenticated;
