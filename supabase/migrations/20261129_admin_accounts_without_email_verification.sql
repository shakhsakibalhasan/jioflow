-- Applied to Jio-Flow on 2026-11-29.
-- Admins are created by an Owner/Creator with a password; no verification mail is needed.
create or replace function public.jf_finish_admin(request_id uuid, admin_user uuid)
returns uuid language plpgsql security definer set search_path to '' as $$
declare r public.jf_account_requests%rowtype;
begin
 select * into r from public.jf_account_requests where id=request_id and actor_id=auth.uid() for update;
 if not found or r.account_role<>'admin' or r.completed_at is not null or r.created_at<now()-interval '15 minutes'
    or not jioflow_private.can_provision(r.shop_id,'admin') then
   raise exception 'Admin request is invalid.' using errcode='42501'; end if;
 if not exists(select 1 from auth.users where id=admin_user and lower(email)=r.email and email_confirmed_at is not null) then
   raise exception 'Admin identity mismatch.' using errcode='42501'; end if;
 if exists(select 1 from public.jf_profiles where id=admin_user or lower(email)=r.email) then
   raise exception 'This identity already has an account.' using errcode='23505'; end if;
 insert into public.jf_profiles(id,full_name,email,phone,email_verified_at)
 select admin_user,r.full_name,r.email,r.phone,u.email_confirmed_at from auth.users u where u.id=admin_user;
 insert into public.jf_memberships(shop_id,user_id,role,status,permissions)
 values(r.shop_id,admin_user,'admin','active','{"users":true,"assign":true,"booking":true,"import":true,"settings":true}'::jsonb);
 update public.jf_account_requests set user_id=admin_user,completed_at=now() where id=r.id;
 return admin_user;
end $$;
revoke all on function public.jf_finish_admin(uuid,uuid) from public, anon;
grant execute on function public.jf_finish_admin(uuid,uuid) to authenticated, service_role;
