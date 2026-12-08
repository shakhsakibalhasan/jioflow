-- Dashboard comparisons: customers newly assigned / unassigned in a period and in the comparison period.
create or replace function public.jf_assignment_changes201(target_shop uuid, target_agent uuid default null,
  cur_start timestamptz default null, cur_end timestamptz default null, prev_start timestamptz default null, prev_end timestamptz default null)
 returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare staff boolean; mid uuid;
begin
 staff:=coalesce(jioflow_private.reads_staff_operations(target_shop),false); mid:=jioflow_private.agent_member(target_shop);
 if not coalesce(jioflow_private.session_allowed(),false) or (not staff and mid is null) then raise exception 'Workspace access required.' using errcode='42501'; end if;
 if not staff then target_agent:=mid; end if;
 return jsonb_build_object(
  'current',(select jsonb_build_object('assigned',count(distinct customer_id) filter(where membership_id is not null),'unassigned',count(distinct customer_id) filter(where membership_id is null))
    from jioflow_private.jf_assignment_history168 where shop_id=target_shop and cur_start is not null and created_at>=cur_start and created_at<coalesce(cur_end,'infinity') and (target_agent is null or membership_id=target_agent)),
  'previous',(select jsonb_build_object('assigned',count(distinct customer_id) filter(where membership_id is not null),'unassigned',count(distinct customer_id) filter(where membership_id is null))
    from jioflow_private.jf_assignment_history168 where shop_id=target_shop and prev_start is not null and created_at>=prev_start and created_at<coalesce(prev_end,'infinity') and (target_agent is null or membership_id=target_agent)));
end $$;
revoke all on function public.jf_assignment_changes201(uuid,uuid,timestamptz,timestamptz,timestamptz,timestamptz) from public, anon;
grant execute on function public.jf_assignment_changes201(uuid,uuid,timestamptz,timestamptz,timestamptz,timestamptz) to authenticated, service_role;
