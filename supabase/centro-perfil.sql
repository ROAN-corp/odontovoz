-- Centro en red: la administración (titular, socios y odontólogos con permiso de administrar) personaliza el centro:
-- nombre, teléfono, dirección, correo, web, mensaje de bienvenida, color y logo. Se ve en el turnero online del centro.
alter table public.ov_center add column if not exists profile jsonb not null default '{}'::jsonb;

create or replace function public.ov_center_profile_get() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); c public.ov_center;
begin
  if cb is null then return null; end if;
  select * into c from public.ov_center where owner = cb;
  if not found then return null; end if;
  return jsonb_build_object('name', c.name, 'profile', coalesce(c.profile, '{}'::jsonb));
end $$;
revoke all on function public.ov_center_profile_get() from public, anon;
grant execute on function public.ov_center_profile_get() to authenticated;

/* ov_center_profile_set solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_center_profile_set') then execute $fn$
create or replace function public.ov_center_profile_set(p_name text, p_profile jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); p jsonb := '{}'::jsonb; k text; v text; lg text;
begin
  if cb is null or not public.ov_center_on(cb) then raise exception 'Solo para quienes administran el centro'; end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then p_profile := '{}'::jsonb; end if;
  foreach k in array array['phone', 'wa', 'email', 'address', 'web', 'welcome', 'hours', 'color'] loop
    v := trim(coalesce(p_profile->>k, ''));
    if v <> '' then p := p || jsonb_build_object(k, left(v, case when k in ('welcome', 'hours') then 400 else 120 end)); end if;
  end loop;
  if (p->>'color') is not null and (p->>'color') !~ '^#[0-9a-fA-F]{6}$' then p := p - 'color'; end if;
  lg := coalesce(p_profile->>'logo', '');
  if lg <> '' and lg ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' and length(lg) <= 240000 then p := p || jsonb_build_object('logo', lg); end if;
  update public.ov_center set name = coalesce(nullif(left(trim(coalesce(p_name, '')), 80), ''), name), profile = p where owner = cb;
  return found;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_center_profile_set(text, jsonb) from public, anon;
grant execute on function public.ov_center_profile_set(text, jsonb) to authenticated;

-- lo que ve el público en el turnero del centro
create or replace function public.ov_cbook_profile(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select c.profile from public.ov_center c where c.code = upper(trim(coalesce(p_code, ''))) and public.ov_center_on(c.owner)), '{}'::jsonb);
$$;
revoke all on function public.ov_cbook_profile(text) from public;
grant execute on function public.ov_cbook_profile(text) to anon, authenticated;
