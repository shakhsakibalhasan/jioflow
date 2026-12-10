
-- memo201: tag = caller + session + change generation; reset automatically at transaction end.
create or replace function jioflow_private.memo_tag201() returns text language sql stable set search_path to '' as $f$
 select coalesce(current_setting('request.jwt.claims',true),'')||'#'||coalesce(current_setting('role',true),'')||'#'||coalesce(nullif(current_setting('jioflow.gen201',true),''),'0')||'='
$f$;
create or replace function jioflow_private.bump_gen201() returns trigger language plpgsql set search_path to '' as $f$
begin perform set_config('jioflow.gen201',(coalesce(nullif(current_setting('jioflow.gen201',true),''),'0')::bigint+1)::text,true); return null; end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='session_allowed_raw201') then
  d:=pg_get_functiondef('jioflow_private.session_allowed()'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.session_allowed()',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.session_allowed(','FUNCTION jioflow_private.session_allowed_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.session_allowed() returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_sa_'||''; t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.session_allowed_raw201();
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='is_creator_raw201') then
  d:=pg_get_functiondef('jioflow_private.is_creator()'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.is_creator()',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.is_creator(','FUNCTION jioflow_private.is_creator_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.is_creator() returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_ic_'||''; t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.is_creator_raw201();
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='owns_shop_raw201') then
  d:=pg_get_functiondef('jioflow_private.owns_shop(uuid)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.owns_shop(uuid)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.owns_shop(','FUNCTION jioflow_private.owns_shop_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.owns_shop(target_shop uuid) returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_os_'||replace(target_shop::text,'-',''); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.owns_shop_raw201(target_shop);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='agent_member_raw201') then
  d:=pg_get_functiondef('jioflow_private.agent_member(uuid)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.agent_member(uuid)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.agent_member(','FUNCTION jioflow_private.agent_member_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.agent_member(sid uuid) returns uuid language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_am_'||replace(sid::text,'-',''); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r uuid;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::uuid; end if;
 r:=jioflow_private.agent_member_raw201(sid);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='reads_staff_operations_raw201') then
  d:=pg_get_functiondef('jioflow_private.reads_staff_operations(uuid)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.reads_staff_operations(uuid)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.reads_staff_operations(','FUNCTION jioflow_private.reads_staff_operations_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.reads_staff_operations(target_shop uuid) returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_rso_'||replace(target_shop::text,'-',''); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.reads_staff_operations_raw201(target_shop);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='reads_operations_raw201') then
  d:=pg_get_functiondef('jioflow_private.reads_operations(uuid)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.reads_operations(uuid)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.reads_operations(','FUNCTION jioflow_private.reads_operations_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.reads_operations(target_shop uuid) returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_ro_'||replace(target_shop::text,'-',''); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.reads_operations_raw201(target_shop);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='manages_shop_raw201') then
  d:=pg_get_functiondef('jioflow_private.manages_shop(uuid)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.manages_shop(uuid)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.manages_shop(','FUNCTION jioflow_private.manages_shop_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.manages_shop(target_shop uuid) returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_ms_'||replace(target_shop::text,'-',''); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.manages_shop_raw201(target_shop);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='staff_has_permission_raw201') then
  d:=pg_get_functiondef('jioflow_private.staff_has_permission(uuid,text)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.staff_has_permission(uuid,text)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.staff_has_permission(','FUNCTION jioflow_private.staff_has_permission_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.staff_has_permission(sid uuid, permission_name text) returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_shp_'||replace(sid::text,'-','')||'_'||md5(coalesce(permission_name,'')); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.staff_has_permission_raw201(sid, permission_name);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $mk$ declare d text; begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jioflow_private' and p.proname='has_permission_raw201') then
  d:=pg_get_functiondef('jioflow_private.has_permission(uuid,text)'::regprocedure);
  insert into jioflow_private.function_backups(fn,def,saved_at,note) values('jioflow_private.has_permission(uuid,text)',d,now(),'before memo201');
  d:=replace(d,'FUNCTION jioflow_private.has_permission(','FUNCTION jioflow_private.has_permission_raw201(');
  execute d;
 end if;
end $mk$;
create or replace function jioflow_private.has_permission(sid uuid, permission_name text) returns boolean language plpgsql stable security definer set search_path to '' as $f$
declare k text:='jioflow.m201_hp_'||replace(sid::text,'-','')||'_'||md5(coalesce(permission_name,'')); t text:=jioflow_private.memo_tag201(); c text:=current_setting(k,true); r boolean;
begin
 if c is not null and length(c)>length(t) and left(c,length(t))=t then return nullif(substr(c,length(t)+1),'~')::boolean; end if;
 r:=jioflow_private.has_permission_raw201(sid, permission_name);
 perform set_config(k,t||coalesce(r::text,'~'),true);
 return r;
end $f$;


do $tg$ declare t text; begin
 foreach t in array array['public.jf_memberships','public.jf_agent_sessions','public.jf_profiles','public.jf_shops','jioflow_private.revoked_sessions'] loop
  if not exists(select 1 from pg_trigger where tgrelid=t::regclass and tgname='memo_gen201') then
   execute format('create trigger memo_gen201 after insert or update or delete or truncate on %s for each statement execute function jioflow_private.bump_gen201()',t);
  end if;
 end loop;
end $tg$;
do $rv$ declare f text; begin
 foreach f in array array['session_allowed_raw201()','is_creator_raw201()','owns_shop_raw201(uuid)','agent_member_raw201(uuid)','reads_staff_operations_raw201(uuid)','reads_operations_raw201(uuid)','manages_shop_raw201(uuid)','staff_has_permission_raw201(uuid,text)','has_permission_raw201(uuid,text)'] loop
  execute 'revoke all on function jioflow_private.'||f||' from public, anon, authenticated';
 end loop;
end $rv$;
