-- =====================================================================
-- OdontoVoz 1.68 · SalaVoz: recepción automática (tótem de llegada + pantalla de sala de espera + «pasar paciente»)
-- Correr una vez en Supabase › SQL Editor (después de los demás). Se puede volver a correr sin problema.
--
-- Es un servicio aparte: lo habilitan los administradores de ROAN por cuenta (ov_accounts.sala). Sin habilitar, nada de esto anda.
--  · El consultorio crea «equipos» (un tótem de llegada y uno o más televisores): cada uno tiene un código largo en su dirección.
--  · La app manda de vez en cuando los turnos de HOY (DNI, nombre de pila + inicial, hora, profesional, estado) y recibe las llegadas.
--  · El tótem busca por DNI (solo sus turnos de hoy) y marca «llegué». El televisor ve la cola y los llamados. Nadie ve datos clínicos.
--  · Frenos: el tótem y el televisor necesitan su código; las búsquedas equivocadas se limitan.
-- =====================================================================

alter table public.ov_accounts add column if not exists sala boolean not null default false;
-- en un centro, cada turno sabe de qué odontólogo (cuenta) es: solo esa cuenta recibe su llegada
-- (la columna se agrega más abajo, después de crear la tabla)

create table if not exists public.ov_sala_dev (
  token text primary key,
  owner uuid not null,
  kind text not null check (kind in ('totem', 'tv')),
  name text,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists ov_sala_dev_owner on public.ov_sala_dev (owner);

create table if not exists public.ov_sala_item (
  owner uuid not null,
  k text not null,
  dni text not null default '',
  first text,
  ini text,
  start int,
  pro text,
  st text not null default 'pendiente',
  arr text,
  arr_at timestamptz,
  called timestamptz,
  room text,
  applied boolean not null default true,
  upd timestamptz not null default now(),
  primary key (owner, k)
);

alter table public.ov_sala_item add column if not exists member uuid;

create table if not exists public.ov_sala_cfg (owner uuid primary key, cfg jsonb not null default '{}'::jsonb, upd timestamptz not null default now());
-- el paciente acepta los términos en el tótem (pantalla en sala de espera, datos y, si corresponde, historia compartida)
create table if not exists public.ov_sala_ok (
  owner uuid not null,
  dni text not null,
  version text not null,
  at timestamptz not null default now(),
  reported boolean not null default false,
  primary key (owner, dni)
);
alter table public.ov_sala_ok enable row level security;
revoke all on public.ov_sala_ok from anon, authenticated;

create table if not exists public.ov_sala_fail (token text not null, at timestamptz not null default now());
create index if not exists ov_sala_fail_t on public.ov_sala_fail (token, at);

alter table public.ov_sala_dev enable row level security;
alter table public.ov_sala_item enable row level security;
alter table public.ov_sala_cfg enable row level security;
alter table public.ov_sala_fail enable row level security;
revoke all on public.ov_sala_dev, public.ov_sala_item, public.ov_sala_cfg, public.ov_sala_fail from anon, authenticated;

-- ¿tiene el servicio habilitado y la cuenta activa?
create or replace function public.ov_sala_on(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select a.sala and a.status <> 'suspendida' from public.ov_accounts a where a.owner = o), false)
$$;
revoke all on function public.ov_sala_on(uuid) from public, anon, authenticated;

-- a qué sala va lo que manda una cuenta: la de su centro (si está vinculada, aprobada y el centro tiene SalaVoz) o la suya
drop function if exists public.ov_sala_target(uuid);
create or replace function public.ov_sala_target(o uuid, dest text default 'auto') returns uuid
language plpgsql stable security definer set search_path = public as $$
declare c uuid;
begin
  if dest = 'propio' then return o; end if;
  if to_regclass('public.ov_center_link') is not null then
    select l.center into c from public.ov_center_link l where l.member = o and l.status = 'activo' and public.ov_sala_on(l.center) limit 1;
  end if;
  if dest = 'centro' then return c; end if;           -- null si no está vinculado a un centro con SalaVoz
  return coalesce(c, o);
end $$;
revoke all on function public.ov_sala_target(uuid, text) from public, anon, authenticated;

-- ---------- administradores: habilitar o quitar el servicio a una cuenta ----------
create or replace function public.ov_admin_sala(p_owner uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare was boolean;
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  select sala into was from public.ov_accounts where owner = p_owner;
  if not found then raise exception 'No existe esa cuenta'; end if;
  update public.ov_accounts set sala = coalesce(p_on, false) where owner = p_owner;
  if was is distinct from coalesce(p_on, false) then
    insert into public.ov_audit (owner, by_email, change) values (p_owner, coalesce((select email from auth.users where id = auth.uid()), 'sistema'), jsonb_build_object('sala', jsonb_build_array(was, coalesce(p_on, false))));
  end if;
  return coalesce(p_on, false);
end $$;
revoke all on function public.ov_admin_sala(uuid, boolean) from public, anon;
grant execute on function public.ov_admin_sala(uuid, boolean) to authenticated;

-- ---------- el dueño arma sus equipos (tótem y televisores) ----------
/* ov_sala_dev_list solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_dev_list') then execute $fn$
create or replace function public.ov_sala_dev_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o uuid := auth.uid();
begin
  if o is null or not public.ov_sala_on(o) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'kind', d.kind, 'name', d.name, 'seen', d.seen_at) order by d.created_at) from public.ov_sala_dev d where d.owner = o), '[]'::jsonb);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_dev_list() from public, anon;
grant execute on function public.ov_sala_dev_list() to authenticated;

/* ov_sala_dev_new solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_dev_new') then execute $fn$
create or replace function public.ov_sala_dev_new(p_kind text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare o uuid := auth.uid(); t text;
begin
  if o is null or not public.ov_sala_on(o) then raise exception 'SalaVoz no está habilitado en esta cuenta'; end if;
  if p_kind not in ('totem', 'tv') then raise exception 'Tipo de equipo no válido'; end if;
  if (select count(*) from public.ov_sala_dev where owner = o) >= 12 then raise exception 'Ya hay demasiados equipos'; end if;
  t := replace(gen_random_uuid()::text, '-', '') || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
  insert into public.ov_sala_dev (token, owner, kind, name) values (t, o, p_kind, left(coalesce(nullif(trim(p_name), ''), case when p_kind = 'tv' then 'Televisor' else 'Tótem' end), 40));
  return t;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_dev_new(text, text) from public, anon;
grant execute on function public.ov_sala_dev_new(text, text) to authenticated;

/* ov_sala_dev_del solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_dev_del') then execute $fn$
create or replace function public.ov_sala_dev_del(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.ov_sala_dev where token = p_token and owner = auth.uid();
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_dev_del(text) from public, anon;
grant execute on function public.ov_sala_dev_del(text) to authenticated;

-- ---------- la app: manda los turnos de hoy y recibe las llegadas del tótem ----------
drop function if exists public.ov_sala_sync(jsonb, jsonb);
-- p_dest: 'auto' (como siempre), 'centro' (solo la sala del centro) o 'propio' (solo la sala de mi cuenta)
/* ov_sala_sync solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_sync') then execute $fn$
create or replace function public.ov_sala_sync(p_list jsonb, p_cfg jsonb default null, p_dest text default 'auto') returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); so uuid; m uuid; pre text := ''; x jsonb; e public.ov_sala_item; kk text; stn text; keep text[] := '{}'; arrived jsonb; accs jsonb;
begin
  if o is null then return jsonb_build_object('ok', false, 'off', true); end if;
  so := public.ov_sala_target(o, coalesce(p_dest, 'auto'));
  if so is null or not public.ov_sala_on(so) then return jsonb_build_object('ok', false, 'off', true); end if;
  if so <> o then m := o; pre := left(o::text, 8) || '~'; end if;            -- modo centro: mis turnos van a la sala del centro
  if so = o and p_cfg is not null and jsonb_typeof(p_cfg) = 'object' and length(p_cfg::text) < 6000 then
    insert into public.ov_sala_cfg (owner, cfg) values (o, p_cfg) on conflict (owner) do update set cfg = excluded.cfg, upd = now();
  end if;
  if p_list is not null and jsonb_typeof(p_list) = 'array' then
    for x in select v from jsonb_array_elements(p_list) v limit 400 loop
      kk := left(coalesce(x->>'k', ''), 50); continue when kk = ''; kk := pre || kk;
      stn := case when x->>'st' in ('pendiente', 'confirmado', 'llego', 'en-atencion', 'atendido', 'ausente') then x->>'st' else 'pendiente' end;
      keep := array_append(keep, kk);
      select * into e from public.ov_sala_item where owner = so and k = kk;
      if not found then
        insert into public.ov_sala_item (owner, k, dni, first, ini, start, pro, st, arr, arr_at, room, applied, member)
        values (so, kk, regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'), left(x->>'first', 30), left(x->>'ini', 30), nullif(x->>'start', '')::int, left(x->>'pro', 40), stn, left(x->>'arr', 5),
                case when stn in ('llego', 'en-atencion') then now() end, left(x->>'room', 30), true, m);
      else
        if e.applied = false and e.st = 'llego' and stn in ('pendiente', 'confirmado') then
          stn := 'llego';                                   -- llegada del tótem que la app todavía no aplicó
        elsif e.called is not null and e.called > now() - interval '60 seconds' and stn = 'llego' then
          stn := 'en-atencion';                             -- se acaba de llamar y la app todavía no lo sabe
        end if;
        update public.ov_sala_item set
          dni = regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'), first = left(x->>'first', 30), ini = left(x->>'ini', 30), start = nullif(x->>'start', '')::int, pro = left(x->>'pro', 40),
          st = stn,
          arr = case when stn in ('pendiente', 'confirmado') then null else coalesce(nullif(left(x->>'arr', 5), ''), arr) end,
          arr_at = case when stn in ('pendiente', 'confirmado') then null when arr_at is null then now() else arr_at end,
          called = case when stn = 'en-atencion' then called else null end,
          room = coalesce(nullif(left(x->>'room', 30), ''), room),
          member = m,
          upd = now()
         where owner = so and k = kk;
      end if;
    end loop;
    delete from public.ov_sala_item where owner = so and member is not distinct from m and not (k = any (keep));
  end if;
  delete from public.ov_sala_fail where at < now() - interval '1 day';
  with t as (update public.ov_sala_item set applied = true where owner = so and member is not distinct from m and applied = false and st = 'llego' returning k, arr)
    select coalesce(jsonb_agg(jsonb_build_object('k', case when m is null then t.k else substr(t.k, length(pre) + 1) end, 'arr', t.arr)), '[]'::jsonb) into arrived from t;
  if m is null then
    with a as (update public.ov_sala_ok set reported = true where owner = so and not reported returning dni, version, at)
      select coalesce(jsonb_agg(jsonb_build_object('dni', a.dni, 'v', a.version, 'at', a.at)), '[]'::jsonb) into accs from a;
  else      -- en un centro cada odontólogo recibe las aceptaciones de SUS pacientes (sin marcarlas: las pueden necesitar varios)
    select coalesce(jsonb_agg(jsonb_build_object('dni', k.dni, 'v', k.version, 'at', k.at)), '[]'::jsonb) into accs
      from public.ov_sala_ok k where k.owner = so and k.at > now() - interval '3 days' and exists (select 1 from public.ov_sala_item i where i.owner = so and i.member = m and i.dni = k.dni);
  end if;
  return jsonb_build_object('ok', true, 'arrived', arrived, 'acc', accs);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_sync(jsonb, jsonb, text) from public, anon;
grant execute on function public.ov_sala_sync(jsonb, jsonb, text) to authenticated;

-- el profesional aprieta «Pasar paciente»: el televisor lo llama al consultorio
drop function if exists public.ov_sala_call(text, text);
create or replace function public.ov_sala_call(p_k text, p_room text, p_dest text default 'auto') returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); so uuid; n int; kk text := p_k;
begin
  if o is null then return false; end if;
  so := public.ov_sala_target(o, coalesce(p_dest, 'auto'));
  if so is null or not public.ov_sala_on(so) then return false; end if;
  if so <> o then kk := left(o::text, 8) || '~' || p_k; end if;
  update public.ov_sala_item set st = 'en-atencion', called = now(), room = left(coalesce(nullif(trim(p_room), ''), room), 30), applied = true, upd = now() where owner = so and k = kk;
  get diagnostics n = row_count; return n > 0;
end $$;
revoke all on function public.ov_sala_call(text, text, text) from public, anon;
grant execute on function public.ov_sala_call(text, text, text) to authenticated;

-- ---------- equipos públicos: el tótem y el televisor (necesitan su código) ----------
/* ov_sala_dev_info solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_dev_info') then execute $fn$
create or replace function public.ov_sala_dev_info(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; c jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '');
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado. Pedile al consultorio que lo vuelva a configurar.'); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  select cfg into c from public.ov_sala_cfg where owner = d.owner;
  return jsonb_build_object('ok', true, 'kind', d.kind, 'name', d.name, 'cfg', coalesce(c, '{}'::jsonb));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_dev_info(text) from public;
grant execute on function public.ov_sala_dev_info(text) to anon, authenticated;

/* ov_sala_find solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_find') then execute $fn$
create or replace function public.ov_sala_find(p_token text, p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int; L jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if length(v) < 6 or length(v) > 9 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu número de documento completo.'); end if;
  select count(*) into n from public.ov_sala_fail where token = d.token and at > now() - interval '10 minutes';
  if n >= 25 then return jsonb_build_object('ok', false, 'msg', 'Demasiados intentos. Avisá en recepción.'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('k', i.k, 'first', i.first, 'ini', i.ini, 'start', i.start, 'pro', i.pro, 'st', i.st, 'arr', i.arr) order by i.start), '[]'::jsonb) into L
    from public.ov_sala_item i where i.owner = d.owner and i.dni = v and i.st in ('pendiente', 'confirmado', 'llego', 'en-atencion');
  if jsonb_array_length(L) = 0 then insert into public.ov_sala_fail (token) values (d.token); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  return jsonb_build_object('ok', true, 'items', L, 'acc', (select o.version from public.ov_sala_ok o where o.owner = d.owner and o.dni = v));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_find(text, text) from public;
grant execute on function public.ov_sala_find(text, text) to anon, authenticated;

-- el paciente acepta los términos (queda la fecha y la versión del texto que aceptó)
create or replace function public.ov_sala_accept(p_token text, p_dni text, p_ver text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if length(v) < 6 or length(coalesce(p_ver, '')) not between 1 and 12 then return jsonb_build_object('ok', false); end if;
  if not exists (select 1 from public.ov_sala_item i where i.owner = d.owner and i.dni = v) then
    insert into public.ov_sala_fail (token) values (d.token);
    return jsonb_build_object('ok', false, 'msg', 'No encontramos ese turno. Avisá en el centro.');
  end if;
  insert into public.ov_sala_ok (owner, dni, version, at, reported) values (d.owner, v, p_ver, now(), false)
    on conflict (owner, dni) do update set version = excluded.version, at = now(), reported = false;
  if coalesce((select (c.cfg->>'hc')::boolean from public.ov_sala_cfg c where c.owner = d.owner), false) and to_regclass('public.ov_center_pat') is not null then
    execute 'insert into public.ov_center_pat (center, dni, data, cons_at, cons_v) values ($1, $2, ''{}''::jsonb, now(), $3) on conflict (center, dni) do update set cons_at = now(), cons_v = $3' using d.owner, v, p_ver;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_sala_accept(text, text, text) from public;
grant execute on function public.ov_sala_accept(text, text, text) to anon, authenticated;

/* ov_sala_arrive solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_arrive') then execute $fn$
create or replace function public.ov_sala_arrive(p_token text, p_dni text, p_k text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); i public.ov_sala_item; hh text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI');
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  select * into i from public.ov_sala_item where owner = d.owner and k = coalesce(p_k, '') and dni = v and length(v) >= 6;
  if not found then
    insert into public.ov_sala_fail (token) values (d.token);
    return jsonb_build_object('ok', false, 'msg', 'No encontramos ese turno. Avisá en recepción.');
  end if;
  if i.st in ('pendiente', 'confirmado') then
    update public.ov_sala_item set st = 'llego', arr = hh, arr_at = now(), applied = false, upd = now() where owner = i.owner and k = i.k;
    return jsonb_build_object('ok', true, 'arr', hh);
  end if;
  return jsonb_build_object('ok', true, 'already', true, 'st', i.st, 'arr', i.arr);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_arrive(text, text, text) from public;
grant execute on function public.ov_sala_arrive(text, text, text) to anon, authenticated;

/* ov_sala_tv solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_tv') then execute $fn$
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
    from public.ov_sala_item i where i.owner = d.owner and i.st = 'en-atencion' and i.called is not null and i.called > now() - interval '10 minutes';
  return jsonb_build_object('ok', true, 'wait', W, 'calls', C, 'seq', seq, 'cfg', coalesce((select cfg from public.ov_sala_cfg where owner = d.owner), '{}'::jsonb));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_tv(text) from public;
grant execute on function public.ov_sala_tv(text) to anon, authenticated;
