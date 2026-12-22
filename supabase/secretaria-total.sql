-- 1.148: la secretaría maneja todo Centro en red y todo SalaVoz (el dueño se lo puede sacar a cada persona con el tilde).
-- Correr DESPUÉS de centro-registro.sql. Se puede volver a correr sin problema.

-- 1) Centro en red: Administración y Secretaría lo traen de entrada
create or replace function public.ov_center_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ov_members m where m.member = auth.uid() and m.owner = public.ov_owner() and m.active
    and coalesce((m.perms->>'ctr')::boolean, m.role in ('admin', 'recepcion')));
$$;
revoke all on function public.ov_center_staff() from public, anon;
grant execute on function public.ov_center_staff() to authenticated;

-- 2) el tilde nuevo de SalaVoz («sala») se puede guardar
/* ov_member_perms solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_member_perms') then execute $fn$
create or replace function public.ov_member_perms(p_member uuid, p_perms jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid := public.ov_owner(); clean jsonb := '{}'::jsonb; k text;
begin
  if uid is null or not ((public.ov_role() = 'dueno' and o = uid) or public.ov_is_socio()) then return jsonb_build_object('ok', false, 'msg', 'Solo el dueño de la cuenta o un socio.'); end if;
  if not exists (select 1 from public.ov_members where member = p_member and owner = o) then return jsonb_build_object('ok', false, 'msg', 'Esa persona no es de tu equipo.'); end if;
  if p_perms is null or jsonb_typeof(p_perms) <> 'object' then return jsonb_build_object('ok', false, 'msg', 'Permisos inválidos.'); end if;
  foreach k in array array['agedit', 'agall', 'patedit', 'cajaall', 'cajamine', 'ctr', 'sala'] loop
    if p_perms ? k and jsonb_typeof(p_perms->k) = 'boolean' then clean := clean || jsonb_build_object(k, p_perms->k); end if;
  end loop;
  update public.ov_members set perms = clean where member = p_member and owner = o;
  return jsonb_build_object('ok', true, 'perms', clean);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_member_perms(uuid, jsonb) from public, anon;
grant execute on function public.ov_member_perms(uuid, jsonb) to authenticated;

-- 3) SalaVoz: ¿sobre qué cuenta puede trabajar quien llama? La propia, o la del equipo donde trabaja si tiene el permiso.
create or replace function public.ov_sala_boss() returns uuid
language sql stable security definer set search_path = public as $$
  select case when m.owner is null then auth.uid()
              when coalesce((m.perms->>'sala')::boolean, m.role in ('admin', 'recepcion')) then m.owner end
    from (select 1) x left join public.ov_members m on m.member = auth.uid() and m.active
   limit 1
$$;
revoke all on function public.ov_sala_boss() from public, anon;
grant execute on function public.ov_sala_boss() to authenticated;

-- 4) los equipos (tótem y televisores)
create or replace function public.ov_sala_dev_new(p_kind text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss(); t text; lim int; n int;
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

create or replace function public.ov_sala_dev_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss();
begin
  if o is null or not public.ov_sala_on(o) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'kind', d.kind, 'name', d.name, 'seen', d.seen_at) order by d.created_at) from public.ov_sala_dev d where d.owner = o), '[]'::jsonb);
end $$;
revoke all on function public.ov_sala_dev_list() from public, anon;
grant execute on function public.ov_sala_dev_list() to authenticated;

create or replace function public.ov_sala_dev_codes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss();
begin
  if o is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'short', d.short)) from public.ov_sala_dev d where d.owner = o), '[]'::jsonb);
end $$;
revoke all on function public.ov_sala_dev_codes() from public, anon;
grant execute on function public.ov_sala_dev_codes() to authenticated;

create or replace function public.ov_sala_dev_del(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.ov_sala_dev where token = p_token and owner = public.ov_sala_boss();
end $$;
revoke all on function public.ov_sala_dev_del(text) from public, anon;
grant execute on function public.ov_sala_dev_del(text) to authenticated;

create or replace function public.ov_sala_limits() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('tot', a.sala_tot, 'tv', a.sala_tv) from public.ov_accounts a where a.owner = public.ov_sala_boss()), jsonb_build_object('tot', 1, 'tv', 1))
$$;
revoke all on function public.ov_sala_limits() from public, anon;
grant execute on function public.ov_sala_limits() to authenticated;

-- 5) los ajustes de SalaVoz viven en la configuración de la cuenta, que el equipo no puede guardar entera: acá se cambia solo esa parte
create or replace function public.ov_sala_cfg_save(p_sala jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss();
begin
  if o is null or o = auth.uid() or not public.ov_sala_on(o) then return false; end if;   -- el dueño guarda por la sincronización de siempre
  if p_sala is null or jsonb_typeof(p_sala) <> 'object' or length(p_sala::text) > 6000 then return false; end if;
  update public.ov_records set v = jsonb_set(coalesce(v, '{}'::jsonb), '{sala}', p_sala) where owner = o and k = 'cfg';
  return found;
end $$;
revoke all on function public.ov_sala_cfg_save(jsonb) from public, anon;
grant execute on function public.ov_sala_cfg_save(jsonb) to authenticated;
