-- Centro odontológico · quién lo administra. Dos formas, las dos andan:
--  A) un odontólogo del centro con el rol «Administra el centro» (lo da quien ya administra, o la invitación «como socio»);
--  B) la cuenta del centro con usuarios «Dueño/a (socio/a)» (equipo): los socios manejan el centro igual que el titular.
-- Se puede repetir sin problema.

alter table public.ov_center_link add column if not exists admin boolean not null default false;
alter table public.ov_center_inv add column if not exists admin boolean not null default false;

-- ¿quién llama administra un centro? Devuelve la cuenta del centro (o null)
/* ov_center_boss solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_center_boss') then execute $fn$
create or replace function public.ov_center_boss() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); o uuid; c uuid;
begin
  if me is null then return null; end if;
  o := public.ov_owner();
  if (o = me or public.ov_is_socio()) and public.ov_center_on(o) then return o; end if;
  select l.center into c from public.ov_center_link l where l.member = me and l.status = 'activo' and l.admin and public.ov_center_on(l.center) limit 1;
  return c;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_center_boss() from public, anon;
grant execute on function public.ov_center_boss() to authenticated;

create or replace function public.ov_center_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); cb uuid := public.ov_center_boss(); c public.ov_center; ce jsonb := null; lk jsonb := null;
begin
  if me is null then return jsonb_build_object('center', null, 'link', null); end if;
  if cb is not null then
    select * into c from public.ov_center where owner = cb;
    if found then
      ce := jsonb_build_object('code', c.code, 'name', c.name, 'sala', public.ov_sala_on(cb), 'links', coalesce((
        select jsonb_agg(jsonb_build_object('member', l.member, 'name', l.name, 'room', l.room, 'status', l.status, 'admin', l.admin, 'email', (select u.email from auth.users u where u.id = l.member)) order by l.created_at)
          from public.ov_center_link l where l.center = cb and l.status <> 'baja'), '[]'::jsonb));
    end if;
  end if;
  select jsonb_build_object('center', l.center, 'name', (select x.name from public.ov_center x where x.owner = l.center), 'room', l.room, 'status', l.status, 'sala', public.ov_sala_on(l.center), 'code', (select x.code from public.ov_center x where x.owner = l.center), 'h', public.ov_cbook_handle(l.member, (select x.code from public.ov_center x where x.owner = l.center))) into lk
    from public.ov_center_link l where l.member = me and l.status <> 'baja' limit 1;
  return jsonb_build_object('center', ce, 'link', lk);
end $$;

create or replace function public.ov_center_invite(p_list jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); x jsonb; t text; out jsonb := '[]'::jsonb; n int := 0;
begin
  if cb is null or not public.ov_center_on(cb) then raise exception 'Solo para quienes administran un centro habilitado'; end if;
  if p_list is null or jsonb_typeof(p_list) <> 'array' then return out; end if;
  for x in select v from jsonb_array_elements(p_list) v limit 80 loop
    continue when length(trim(coalesce(x->>'name', ''))) < 2;
    t := upper(substr(md5(random()::text || clock_timestamp()::text || n::text), 1, 10));
    insert into public.ov_center_inv (token, center, name, room, admin) values (t, cb, left(trim(x->>'name'), 60), left(nullif(trim(coalesce(x->>'room', '')), ''), 30), coalesce(x->>'admin', '') = 'true');
    out := out || jsonb_build_object('name', left(trim(x->>'name'), 60), 'room', left(coalesce(x->>'room', ''), 30), 'token', t, 'admin', coalesce(x->>'admin', '') = 'true'); n := n + 1;
  end loop;
  return out;
end $$;

create or replace function public.ov_center_set(p_member uuid, p_status text, p_room text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); n int;
begin
  if cb is null or not public.ov_center_on(cb) then return false; end if;
  if p_status not in ('activo', 'baja') then return false; end if;
  update public.ov_center_link set status = p_status, room = coalesce(left(nullif(trim(coalesce(p_room, '')), ''), 30), room), upd = now() where center = cb and member = p_member;
  get diagnostics n = row_count;
  if n > 0 and p_status = 'activo' then perform public.ov_center_bump(cb, p_member); end if;
  return n > 0;
end $$;

create or replace function public.ov_center_join(p_code text, p_name text, p_room text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.ov_center; n int; iv public.ov_center_inv; st text := 'pendiente'; adm boolean := false; nm text := p_name; rm text := p_room;
begin
  if me is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Ese código no existe o el centro no está habilitado.'); end if;
  if c.owner = me then return jsonb_build_object('ok', false, 'msg', 'Es el código de tu propio centro.'); end if;
  if exists (select 1 from public.ov_center_link l where l.member = me and l.status in ('pendiente', 'activo') and l.center <> c.owner) then
    return jsonb_build_object('ok', false, 'msg', 'Ya estás vinculado a otro centro. Salí de ese primero.');
  end if;
  if coalesce(p_token, '') <> '' then
    select * into iv from public.ov_center_inv where token = trim(p_token) and center = c.owner and used_by is null;
    if found then adm := coalesce(iv.admin, false); st := 'activo'; nm := coalesce(nullif(trim(coalesce(p_name, '')), ''), iv.name); rm := coalesce(nullif(trim(coalesce(p_room, '')), ''), iv.room); update public.ov_center_inv set used_by = me where token = iv.token; end if;
  end if;
  select count(*) into n from public.ov_center_link where center = c.owner and status <> 'baja';
  if n >= 80 then return jsonb_build_object('ok', false, 'msg', 'El centro llegó al máximo de odontólogos.'); end if;
  insert into public.ov_center_link (center, member, name, room, status, admin) values (c.owner, me, left(nullif(trim(coalesce(nm, '')), ''), 60), left(nullif(trim(coalesce(rm, '')), ''), 30), st, adm)
    on conflict (center, member) do update set name = excluded.name, room = excluded.room, status = case when public.ov_center_link.status = 'activo' or excluded.status = 'activo' then 'activo' else 'pendiente' end, admin = public.ov_center_link.admin or excluded.admin, upd = now();
  if st = 'activo' then perform public.ov_center_bump(c.owner, me); end if;
  return jsonb_build_object('ok', true, 'center', c.name, 'status', st);
end $$;

create or replace function public.ov_chc_access_log(p_dni text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.ov_center_boss(); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
begin
  if me is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'who', coalesce((select l.name from public.ov_center_link l where l.center = me and l.member = a.member), (select u.email from auth.users u where u.id = a.member)))
          order by a.at desc) from (select * from public.ov_center_hc_access x where x.center = me and x.dni = d order by x.at desc limit 100) a), '[]'::jsonb);
end $$;

revoke all on function public.ov_center_me() from public, anon;
grant execute on function public.ov_center_me() to authenticated;
revoke all on function public.ov_center_invite(jsonb) from public, anon;
grant execute on function public.ov_center_invite(jsonb) to authenticated;
revoke all on function public.ov_center_set(uuid, text, text) from public, anon;
grant execute on function public.ov_center_set(uuid, text, text) to authenticated;
revoke all on function public.ov_center_join(text, text, text, text) from public, anon;
grant execute on function public.ov_center_join(text, text, text, text) to authenticated;
revoke all on function public.ov_chc_access_log(text) from public, anon;
grant execute on function public.ov_chc_access_log(text) to authenticated;

-- dar o sacar el rol «Administra el centro» a un odontólogo aprobado
create or replace function public.ov_center_admin_set(p_member uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); n int;
begin
  if cb is null or not public.ov_center_on(cb) then return false; end if;
  update public.ov_center_link set admin = coalesce(p_on, false), upd = now() where center = cb and member = p_member and status = 'activo';
  get diagnostics n = row_count;
  insert into public.ov_audit (owner, by_email, change) select cb, coalesce((select email from auth.users where id = auth.uid()), 'sistema'), jsonb_build_object('centro_admin', jsonb_build_object('member', p_member, 'on', coalesce(p_on, false))) where n > 0;
  return n > 0;
end $$;
revoke all on function public.ov_center_admin_set(uuid, boolean) from public, anon;
grant execute on function public.ov_center_admin_set(uuid, boolean) to authenticated;
