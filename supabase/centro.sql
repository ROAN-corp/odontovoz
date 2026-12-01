-- =====================================================================
-- OdontoVoz 1.69 · Centro odontológico: cuentas de odontólogos independientes vinculadas a la cuenta de un centro
-- Correr una vez en Supabase › SQL Editor (después de los demás). Se puede volver a correr sin problema.
--
-- Cómo funciona (nada de lo anterior cambia; solo se activa en las cuentas que ROAN habilita como «centro»):
--  · Un administrador de ROAN marca una cuenta como centro (ov_accounts.centro). Esa cuenta recibe un CÓDIGO (ej.: C7K2M9QX).
--  · Cada odontólogo, con su cuenta propia, pone ese código y su número de consultorio → queda «pendiente».
--  · El dueño del centro lo aprueba (o lo quita). Cada cuenta sigue siendo del odontólogo: agenda, caja, stock e historias son suyos.
--  · Lo que cruza entre cuentas se agrega en archivos siguientes (directorio de pacientes, SalaVoz del centro, turnero del centro).
-- =====================================================================

alter table public.ov_accounts add column if not exists centro boolean not null default false;

create table if not exists public.ov_center (
  owner uuid primary key,
  code text not null unique,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists public.ov_center_link (
  center uuid not null,
  member uuid not null,
  name text,
  room text,
  status text not null default 'pendiente' check (status in ('pendiente', 'activo', 'baja')),
  created_at timestamptz not null default now(),
  upd timestamptz not null default now(),
  primary key (center, member)
);
create index if not exists ov_center_link_member on public.ov_center_link (member);

alter table public.ov_center enable row level security;
alter table public.ov_center_link enable row level security;
revoke all on public.ov_center, public.ov_center_link from anon, authenticated;

-- un administrador de ROAN habilita (o quita) el modo centro; al habilitar se crea el código
create or replace function public.ov_admin_centro(p_owner uuid, p_on boolean, p_name text default null) returns text
language plpgsql security definer set search_path = public as $$
declare was boolean; c text; i int := 0;
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  select centro into was from public.ov_accounts where owner = p_owner;
  if not found then raise exception 'No existe esa cuenta'; end if;
  update public.ov_accounts set centro = coalesce(p_on, false) where owner = p_owner;
  if coalesce(p_on, false) then
    select code into c from public.ov_center where owner = p_owner;
    if c is null then
      loop
        c := upper(translate(substr(md5(random()::text || clock_timestamp()::text || p_owner::text), 1, 8), '0o1ilu', 'XYZWKM'));
        exit when not exists (select 1 from public.ov_center where code = c); i := i + 1; exit when i > 20;
      end loop;
      insert into public.ov_center (owner, code, name) values (p_owner, c, left(nullif(trim(coalesce(p_name, '')), ''), 60));
    elsif p_name is not null and trim(p_name) <> '' then
      update public.ov_center set name = left(trim(p_name), 60) where owner = p_owner;
    end if;
  end if;
  if was is distinct from coalesce(p_on, false) then
    insert into public.ov_audit (owner, by_email, change) values (p_owner, coalesce((select email from auth.users where id = auth.uid()), 'sistema'), jsonb_build_object('centro', jsonb_build_array(was, coalesce(p_on, false))));
  end if;
  return c;
end $$;
revoke all on function public.ov_admin_centro(uuid, boolean, text) from public, anon;
grant execute on function public.ov_admin_centro(uuid, boolean, text) to authenticated;

-- ¿habilitado como centro?
create or replace function public.ov_center_on(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select a.centro and a.status <> 'suspendida' from public.ov_accounts a where a.owner = o), false)
$$;
revoke all on function public.ov_center_on(uuid) from public, anon, authenticated;

-- «mi centro»: si soy un centro, mi código y mis odontólogos; si soy un odontólogo vinculado, mi vínculo
create or replace function public.ov_center_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.ov_center; ce jsonb := null; lk jsonb := null;
begin
  if me is null then return jsonb_build_object('center', null, 'link', null); end if;
  if public.ov_center_on(me) then
    select * into c from public.ov_center where owner = me;
    if found then
      ce := jsonb_build_object('code', c.code, 'name', c.name, 'links', coalesce((
        select jsonb_agg(jsonb_build_object('member', l.member, 'name', l.name, 'room', l.room, 'status', l.status, 'email', (select u.email from auth.users u where u.id = l.member)) order by l.created_at)
          from public.ov_center_link l where l.center = me and l.status <> 'baja'), '[]'::jsonb));
    end if;
  end if;
  select jsonb_build_object('center', l.center, 'name', (select x.name from public.ov_center x where x.owner = l.center), 'room', l.room, 'status', l.status) into lk
    from public.ov_center_link l where l.member = me and l.status <> 'baja' limit 1;
  return jsonb_build_object('center', ce, 'link', lk);
end $$;
revoke all on function public.ov_center_me() from public, anon;
grant execute on function public.ov_center_me() to authenticated;

-- el odontólogo pide unirse con el código del centro (queda pendiente hasta que el centro lo apruebe)
create or replace function public.ov_center_join(p_code text, p_name text, p_room text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.ov_center; n int;
begin
  if me is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Ese código no existe o el centro no está habilitado.'); end if;
  if c.owner = me then return jsonb_build_object('ok', false, 'msg', 'Es el código de tu propio centro.'); end if;
  if exists (select 1 from public.ov_center_link l where l.member = me and l.status in ('pendiente', 'activo') and l.center <> c.owner) then
    return jsonb_build_object('ok', false, 'msg', 'Ya estás vinculado a otro centro. Salí de ese primero.');
  end if;
  select count(*) into n from public.ov_center_link where center = c.owner and status <> 'baja';
  if n >= 80 then return jsonb_build_object('ok', false, 'msg', 'El centro llegó al máximo de odontólogos.'); end if;
  insert into public.ov_center_link (center, member, name, room, status) values (c.owner, me, left(nullif(trim(coalesce(p_name, '')), ''), 60), left(nullif(trim(coalesce(p_room, '')), ''), 30), 'pendiente')
    on conflict (center, member) do update set name = excluded.name, room = excluded.room, status = case when public.ov_center_link.status = 'activo' then 'activo' else 'pendiente' end, upd = now();
  return jsonb_build_object('ok', true, 'center', c.name);
end $$;
revoke all on function public.ov_center_join(text, text, text) from public, anon;
grant execute on function public.ov_center_join(text, text, text) to authenticated;

-- el dueño del centro aprueba, cambia el consultorio o quita a un odontólogo
create or replace function public.ov_center_set(p_member uuid, p_status text, p_room text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null or not public.ov_center_on(me) then return false; end if;
  if p_status not in ('activo', 'baja') then return false; end if;
  update public.ov_center_link set status = p_status, room = coalesce(left(nullif(trim(coalesce(p_room, '')), ''), 30), room), upd = now() where center = me and member = p_member;
  get diagnostics n = row_count; return n > 0;
end $$;
revoke all on function public.ov_center_set(uuid, text, text) from public, anon;
grant execute on function public.ov_center_set(uuid, text, text) to authenticated;

-- el odontólogo se va del centro
create or replace function public.ov_center_leave() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.ov_center_link set status = 'baja', upd = now() where member = auth.uid() and status <> 'baja';
end $$;
revoke all on function public.ov_center_leave() from public, anon;
grant execute on function public.ov_center_leave() to authenticated;
