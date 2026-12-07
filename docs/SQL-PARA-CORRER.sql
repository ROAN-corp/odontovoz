-- ===== sala-equipos.sql =====
-- SalaVoz · cuántos equipos puede armar cada cuenta. El servicio trae 1 tótem y 1 televisor; cada equipo de más se suma aparte (lo carga el administrador).

alter table public.ov_accounts add column if not exists sala_tot int not null default 1;
alter table public.ov_accounts add column if not exists sala_tv int not null default 1;

-- las cuentas que ya tenían más equipos armados no pierden ninguno
update public.ov_accounts a set
  sala_tot = greatest(1, (select count(*) from public.ov_sala_dev d where d.owner = a.owner and d.kind = 'totem')),
  sala_tv = greatest(1, (select count(*) from public.ov_sala_dev d where d.owner = a.owner and d.kind = 'tv'))
where a.sala = true;

-- la app pregunta cuántos le corresponden
create or replace function public.ov_sala_limits() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('tot', a.sala_tot, 'tv', a.sala_tv) from public.ov_accounts a where a.owner = auth.uid()), jsonb_build_object('tot', 1, 'tv', 1))
$$;
revoke all on function public.ov_sala_limits() from public, anon;
grant execute on function public.ov_sala_limits() to authenticated;

-- administradores: cuántos tótems y televisores tiene contratados una cuenta
create or replace function public.ov_admin_sala_equipos(p_owner uuid, p_tot int, p_tv int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w jsonb; t int := least(10, greatest(1, coalesce(p_tot, 1))); v int := least(10, greatest(1, coalesce(p_tv, 1)));
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  select jsonb_build_object('tot', sala_tot, 'tv', sala_tv) into w from public.ov_accounts where owner = p_owner;
  if w is null then raise exception 'No existe esa cuenta'; end if;
  update public.ov_accounts set sala_tot = t, sala_tv = v where owner = p_owner;
  insert into public.ov_audit (owner, by_email, change) values (p_owner, coalesce((select email from auth.users where id = auth.uid()), 'sistema'), jsonb_build_object('sala_equipos', jsonb_build_array(w, jsonb_build_object('tot', t, 'tv', v))));
  return jsonb_build_object('tot', t, 'tv', v);
end $$;
revoke all on function public.ov_admin_sala_equipos(uuid, int, int) from public, anon;
grant execute on function public.ov_admin_sala_equipos(uuid, int, int) to authenticated;

-- crear un equipo: respeta lo contratado
create or replace function public.ov_sala_dev_new(p_kind text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare o uuid := auth.uid(); t text; lim int; n int;
begin
  if o is null or not public.ov_sala_on(o) then raise exception 'SalaVoz no está habilitado en esta cuenta'; end if;
  if p_kind not in ('totem', 'tv') then raise exception 'Tipo de equipo no válido'; end if;
  select case when p_kind = 'tv' then a.sala_tv else a.sala_tot end into lim from public.ov_accounts a where a.owner = o;
  select count(*) into n from public.ov_sala_dev where owner = o and kind = p_kind;
  if n >= coalesce(lim, 1) then
    raise exception 'Tu servicio incluye % %. Para sumar otro, escribinos y lo agregamos.', coalesce(lim, 1), case when p_kind = 'tv' then 'televisor(es)' else 'tótem(s)' end;
  end if;
  if (select count(*) from public.ov_sala_dev where owner = o) >= 24 then raise exception 'Ya hay demasiados equipos'; end if;
  t := replace(gen_random_uuid()::text, '-', '') || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
  insert into public.ov_sala_dev (token, owner, kind, name) values (t, o, p_kind, left(coalesce(nullif(trim(p_name), ''), case when p_kind = 'tv' then 'Televisor' else 'Tótem' end), 40));
  return t;
end $$;
revoke all on function public.ov_sala_dev_new(text, text) from public, anon;
grant execute on function public.ov_sala_dev_new(text, text) to authenticated;

-- ===== sala-llamado.sql =====
-- SalaVoz · llamados en orden: el llamado queda en el televisor hasta que el profesional marca «Ya pasó»
-- (antes se borraba solo a los 10 minutos). Se puede repetir sin problema.

-- el profesional marca que el paciente ya entró: sale de la lista de llamados del televisor
create or replace function public.ov_sala_done(p_k text, p_dest text default 'auto') returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); so uuid; n int; kk text := p_k;
begin
  if o is null then return false; end if;
  so := public.ov_sala_target(o, coalesce(p_dest, 'auto'));
  if so is null or not public.ov_sala_on(so) then return false; end if;
  if so <> o then kk := left(o::text, 8) || '~' || p_k; end if;
  update public.ov_sala_item set called = null, upd = now() where owner = so and k = kk;
  get diagnostics n = row_count; return n > 0;
end $$;
revoke all on function public.ov_sala_done(text, text) from public, anon;
grant execute on function public.ov_sala_done(text, text) to authenticated;

-- el televisor: los llamados se mantienen hasta que «ya pasó» (tope de 6 horas por si se olvidan)
create or replace function public.ov_sala_tv(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; W jsonb; C jsonb; seq bigint;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'tv';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este televisor no está habilitado.'); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  select coalesce(jsonb_agg(jsonb_build_object('first', i.first, 'ini', i.ini, 'pro', i.pro, 'room', i.room, 'start', i.start, 'arr', i.arr) order by i.arr_at nulls last, i.start), '[]'::jsonb) into W
    from public.ov_sala_item i where i.owner = d.owner and i.st = 'llego';
  select coalesce(jsonb_agg(jsonb_build_object('first', i.first, 'ini', i.ini, 'room', i.room, 'pro', i.pro, 'at', (extract(epoch from i.called) * 1000)::bigint) order by i.called desc), '[]'::jsonb),
         coalesce(max((extract(epoch from i.called) * 1000)::bigint), 0) into C, seq
    from public.ov_sala_item i where i.owner = d.owner and i.st = 'en-atencion' and i.called is not null and i.called > now() - interval '6 hours';
  return jsonb_build_object('ok', true, 'wait', W, 'calls', C, 'seq', seq, 'cfg', coalesce((select cfg from public.ov_sala_cfg where owner = d.owner), '{}'::jsonb));
end $$;
revoke all on function public.ov_sala_tv(text) from public;
grant execute on function public.ov_sala_tv(text) to anon, authenticated;

-- ===== turnero-totem.sql =====
-- Turnero del tótem de SalaVoz: el paciente que saca el turno en persona no deja teléfono (pasa 'kiosk' = '1').
-- El resto es igual que antes. Se puede repetir sin problema.
create or replace function public.ov_booking_request(p_slug text, p_req jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  kio boolean := coalesce(p_req->>'kiosk', '') = '1';
  b public.ov_booking; k text; d text; t int; pro text; ok boolean; code text; ph text; dni text; n int;
  al constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into b from public.ov_booking where slug = lower(p_slug) and enabled for update;
  if not found or not public.ov_is_active(b.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  k := p_req->>'type'; d := p_req->>'date'; t := (p_req->>'start')::int; pro := p_req->>'pro';
  ph := regexp_replace(coalesce(p_req->>'phone', ''), '\D', '', 'g'); dni := regexp_replace(coalesce(p_req->>'dni', ''), '\D', '', 'g');
  if length(coalesce(p_req->>'first', '')) < 2 or length(coalesce(p_req->>'last', '')) < 2 or length(dni) < 6 or (length(ph) < 8 and not kio) then
    return jsonb_build_object('ok', false, 'msg', 'Revisá nombre, apellido, DNI y teléfono.');
  end if;
  if d < to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') then return jsonb_build_object('ok', false, 'msg', 'Esa fecha ya pasó.'); end if;
  -- el horario tiene que estar publicado como libre
  select exists (select 1 from jsonb_array_elements(coalesce(b.data->'slots'->k->d, '[]'::jsonb)) s where s->>0 = pro and (s->>1)::int = t) into ok;
  if not ok then return jsonb_build_object('ok', false, 'msg', 'Ese horario ya no está libre. Elegí otro.', 'taken', true); end if;
  -- límites: 3 pedidos por día por teléfono o DNI, 30 por hora por consultorio
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 day'
    and ((ph <> '' and regexp_replace(r.data->>'phone', '\D', '', 'g') = ph) or regexp_replace(r.data->>'dni', '\D', '', 'g') = dni);
  if n >= 3 then return jsonb_build_object('ok', false, 'msg', 'Ya pediste varios turnos hoy. Si necesitás otro, comunicate con el consultorio.'); end if;
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 hour';
  if n >= 30 then return jsonb_build_object('ok', false, 'msg', 'Hay muchos pedidos en este momento. Probá en unos minutos.'); end if;
  code := 'OV-' || (select string_agg(substr(al, 1 + floor(random() * length(al))::int, 1), '') from generate_series(1, 4));
  insert into public.ov_booking_req (owner, code, data) values (b.owner, code, jsonb_build_object(
    'type', k, 'date', d, 'start', t, 'pro', pro, 'dur', coalesce((p_req->>'dur')::int, 30),
    'first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60), 'dni', left(dni, 12), 'phone', left(ph, 20),
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'note', left(coalesce(p_req->>'note', ''), 300)));
  -- se saca ese horario (y los que se pisan) de todos los motivos
  update public.ov_booking set data = jsonb_set(data, '{slots}', (
    select coalesce(jsonb_object_agg(kk, (
      select coalesce(jsonb_object_agg(dd, (
        select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
        where not (dd = d and s->>0 = pro and (s->>1)::int < t + coalesce((p_req->>'dur')::int, 30) and t < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
      from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
    from jsonb_each(coalesce(data->'slots', '{}'::jsonb)) as x1(kk, v1)))
  where owner = b.owner;
  return jsonb_build_object('ok', true, 'code', code);
end $$;
revoke all on function public.ov_booking_request(text, jsonb) from public;
grant execute on function public.ov_booking_request(text, jsonb) to anon, authenticated;

-- ===== centro-socios.sql =====
-- Centro odontológico · quién lo administra. Dos formas, las dos andan:
--  A) un odontólogo del centro con el rol «Administra el centro» (lo da quien ya administra, o la invitación «como socio»);
--  B) la cuenta del centro con usuarios «Dueño/a (socio/a)» (equipo): los socios manejan el centro igual que el titular.
-- Se puede repetir sin problema.

alter table public.ov_center_link add column if not exists admin boolean not null default false;
alter table public.ov_center_inv add column if not exists admin boolean not null default false;

-- ¿quién llama administra un centro? Devuelve la cuenta del centro (o null)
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

