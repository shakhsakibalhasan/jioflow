-- speed224 (2 Jan 2027): cheaper callback reminders and notification feed.
-- Measured on the VPS (15:38–16:19, track=all): jf_callback_reminders ran 6,295 times in 40 minutes
-- (every open tab checks every 15 s), 69 ms each = the most total DB time of any RPC; jf_notifications_feed
-- 816 calls at 308 ms. Both checked every notification row with per-row security functions
-- (callback_notice_visible / notification_visible → 4.1 M + 5.9 M inner calls in 40 minutes).
-- Same results, cheaper order: rows addressed to someone else are skipped first with plain column tests,
-- and the session / role checks run once per call instead of once per row.
-- Guard: stops (changes nothing) if either live function differs from the version this was written from.
-- Upload impact: none.

do $guard224$
begin
 if (select md5(p.prosrc) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='jf_callback_reminders')<>'bbc3d6aa3f76daae661e6e578f5a5977'
 or (select md5(p.prosrc) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='jf_notifications_feed')<>'537e39c1c74f081fdf7de19456f46c33'
 then raise exception 'speed224: live notification functions changed since this file was written; nothing applied.'; end if;
end $guard224$;

insert into jioflow_private.function_backups(fn,def,saved_at,note)
select p.oid::regprocedure, pg_get_functiondef(p.oid), now(), 'before speed224'
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('jf_callback_reminders','jf_notifications_feed');

create index if not exists jf_notifications_recipient224 on public.jf_notifications(recipient_id, kind, shop_id);

create or replace function public.jf_callback_reminders(target_shop uuid default null::uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare upcoming timestamptz;due jsonb;me uuid:=auth.uid();
begin
 if not coalesce(jioflow_private.session_allowed(),false) then raise exception 'Sign in required.' using errcode='42501';end if;
 select min(f.callback_at) into upcoming from public.jf_followups f join public.jf_memberships m on m.user_id=f.callback_agent_id and m.shop_id=f.shop_id join public.jf_profiles p on p.id=m.user_id join public.jf_customers c on c.id=f.customer_id and c.shop_id=f.shop_id where f.callback_agent_id=me and m.role='agent' and m.status='active' and p.active and coalesce(p.platform_role,'')<>'creator' and f.status='callback' and f.callback_at>now() and f.callback_key is not null and (target_shop is null or f.shop_id=target_shop) and jioflow_private.can_read_customer(c.shop_id,c.id);
 -- speed224: callback_notice_visible already requires recipient = me; testing it first skips everyone else's rows.
 select coalesce(jsonb_agg(to_jsonb(t) order by callback_at),'[]'::jsonb) into due from(select n.id,n.shop_id,n.reference_id customer_id,n.callback_at,n.popup_seen_at,c.full_name,c.phone from public.jf_notifications n join public.jf_customers c on c.shop_id=n.shop_id and c.id=n.reference_id where n.recipient_id=me and n.kind='callback_due' and (target_shop is null or n.shop_id=target_shop) and jioflow_private.callback_notice_visible(n.id) and not exists(select 1 from public.jf_notification_dismissals d where d.notification_id=n.id and d.user_id=me) order by (n.popup_seen_at is not null),n.callback_at,n.id limit 100)t;
 return jsonb_build_object('server_time',now(),'next_at',upcoming,'due',due);
end$function$;

create or replace function public.jf_notifications_feed(target_shop uuid default null::uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
 -- speed224: same rule as notification_visible(shop, recipient), with the session and creator checks done once.
 with me as materialized(select auth.uid() uid,coalesce(jioflow_private.session_allowed(),false) ok,coalesce(jioflow_private.is_creator(),false) creator),
 visible as materialized(select n.*,exists(select 1 from public.jf_notification_reads r where r.notification_id=n.id and r.user_id=me.uid) is_read
  from public.jf_notifications n, me
  where me.ok and /*negative182*/ n.kind<>'negative_followup' and (target_shop is null or n.shop_id=target_shop or n.shop_id is null)
   and (n.recipient_id=me.uid or (n.recipient_id is null and (me.creator or coalesce(jioflow_private.manages_shop(n.shop_id),false))))
   and (n.kind<>'callback_due' or (n.recipient_id=me.uid and jioflow_private.callback_notice_visible(n.id)))
   and not exists(select 1 from public.jf_notification_dismissals d where d.notification_id=n.id and d.user_id=me.uid))
 select jsonb_build_object('shop_scope',target_shop,'items',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from(select * from visible order by created_at desc,id desc limit 50)x),'[]'::jsonb),'unread_count',(select count(*) from visible where not is_read));
$function$;
