-- =====================================================================
-- OdontoVoz 1.66 · Celular de contacto de cada cuenta + anuncios de los administradores a los usuarios
-- Correr una vez en Supabase › SQL Editor (después de los demás). Se puede volver a correr sin problema.
--
-- 1) ov_accounts.contact_phone: el celular de contacto que la persona deja al crear su cuenta (o cuando la app se lo pide).
--    Lo usan los administradores para avisarle de vencimientos. ov_set_contact lo guarda (solo la dueña o el dueño de la cuenta).
-- 2) ov_announce: anuncios cortos que los administradores mandan a quienes tienen la app abierta («a las 13 hs vamos a actualizar…»).
--    La app los consulta con ov_announce_get (no tiene datos de nadie); solo los administradores los crean y los retiran.
-- =====================================================================

alter table public.ov_accounts add column if not exists contact_phone text;

create or replace function public.ov_set_contact(p_phone text) returns void
language plpgsql security definer set search_path = public as $$
declare d text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if length(d) < 8 or length(d) > 15 then raise exception 'Escribí un celular válido, con código de área.'; end if;
  update public.ov_accounts set contact_phone = d where owner = auth.uid();
end $$;
revoke all on function public.ov_set_contact(text) from public, anon;
grant execute on function public.ov_set_contact(text) to authenticated;

-- panel: teléfono de cada cuenta (el de contacto; si no lo dejó, el del consultorio cargado en Datos del centro)
create or replace function public.ov_admin_phones() returns table (owner uuid, phone text)
language sql stable security definer set search_path = public as $$
  select a.owner, coalesce(nullif(a.contact_phone, ''), (select nullif(trim(r.v->>'phone'), '') from public.ov_records r where r.owner = a.owner and r.k = 'cfg' limit 1))
    from public.ov_accounts a where public.ov_is_admin();
$$;
revoke all on function public.ov_admin_phones() from public, anon;
grant execute on function public.ov_admin_phones() to authenticated;

-- ---------- anuncios ----------
create table if not exists public.ov_announce (
  id         uuid primary key default gen_random_uuid(),
  text       text not null check (length(text) between 3 and 400),
  level      text not null default 'info' check (level in ('info', 'importante')),
  created_at timestamptz not null default now(),
  until      timestamptz not null,
  by_email   text,
  active     boolean not null default true
);
alter table public.ov_announce enable row level security;
revoke all on public.ov_announce from anon, authenticated;

create or replace function public.ov_announce_get() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'text', t.text, 'level', t.level, 'at', t.created_at, 'until', t.until) order by t.created_at desc), '[]'::jsonb)
    from (select * from public.ov_announce where active and until > now() order by created_at desc limit 3) t;
$$;
revoke all on function public.ov_announce_get() from public;
grant execute on function public.ov_announce_get() to anon, authenticated;

create or replace function public.ov_admin_announce(p_text text, p_hours int, p_level text default 'info') returns uuid
language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  if length(trim(coalesce(p_text, ''))) < 3 then raise exception 'Escribí el anuncio'; end if;
  insert into public.ov_announce (text, level, until, by_email)
  values (left(trim(p_text), 400), case when p_level = 'importante' then 'importante' else 'info' end, now() + make_interval(hours => greatest(1, least(coalesce(p_hours, 3), 168))), (select email from auth.users where id = auth.uid()))
  returning id into i;
  return i;
end $$;
revoke all on function public.ov_admin_announce(text, int, text) from public, anon;
grant execute on function public.ov_admin_announce(text, int, text) to authenticated;

create or replace function public.ov_admin_announce_list() returns table (id uuid, text text, level text, created_at timestamptz, until timestamptz, by_email text, active boolean)
language sql stable security definer set search_path = public as $$
  select a.id, a.text, a.level, a.created_at, a.until, a.by_email, (a.active and a.until > now()) from public.ov_announce a where public.ov_is_admin() order by a.created_at desc limit 20;
$$;
revoke all on function public.ov_admin_announce_list() from public, anon;
grant execute on function public.ov_admin_announce_list() to authenticated;

create or replace function public.ov_admin_announce_stop(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  update public.ov_announce set active = false where id = p_id;
end $$;
revoke all on function public.ov_admin_announce_stop(uuid) from public, anon;
grant execute on function public.ov_admin_announce_stop(uuid) to authenticated;
