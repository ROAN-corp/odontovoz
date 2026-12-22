-- SalaVoz · cuántos equipos puede armar cada cuenta. El servicio trae 1 tótem y 1 televisor; cada equipo de más se suma aparte (lo carga el administrador).

alter table public.ov_accounts add column if not exists sala_tot int not null default 1;
alter table public.ov_accounts add column if not exists sala_tv int not null default 1;

-- las cuentas que ya tenían más equipos armados no pierden ninguno
update public.ov_accounts a set
  sala_tot = greatest(1, (select count(*) from public.ov_sala_dev d where d.owner = a.owner and d.kind = 'totem')),
  sala_tv = greatest(1, (select count(*) from public.ov_sala_dev d where d.owner = a.owner and d.kind = 'tv'))
where a.sala = true;

-- la app pregunta cuántos le corresponden
/* ov_sala_limits solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_limits') then execute $fn$
create or replace function public.ov_sala_limits() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('tot', a.sala_tot, 'tv', a.sala_tv) from public.ov_accounts a where a.owner = auth.uid()), jsonb_build_object('tot', 1, 'tv', 1))
$$;
$fn$; end if; end $guard$;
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
/* ov_sala_dev_new solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_dev_new') then execute $fn$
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
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_dev_new(text, text) from public, anon;
grant execute on function public.ov_sala_dev_new(text, text) to authenticated;
