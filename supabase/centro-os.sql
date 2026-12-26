set lock_timeout = '8s';
-- 1.159: qué obras sociales atiende cada odontólogo del centro, para que el turnero muestre solo los horarios de quienes la atienden.
-- Devuelve {identificador público: ["OSDE", ...]}; quien no configuró nada no figura (se lo muestra para cualquiera).
create or replace function public.ov_cbook_os(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.ov_center; R jsonb;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return '{}'::jsonb; end if;
  select coalesce(jsonb_object_agg(s.h, s.data->'os'), '{}'::jsonb) into R from public.ov_cbook_src(c.owner, c.code) s where jsonb_typeof(s.data->'os') = 'array';
  return R;
end $$;
revoke all on function public.ov_cbook_os(text) from public;
grant execute on function public.ov_cbook_os(text) to anon, authenticated;

-- Para el reporte de la secretaría: datos mínimos de los pacientes del centro (nombre, celular y obra social), a quien puede ver la agenda del centro.
create or replace function public.ov_cag_covs(p_after text default '', p_limit int default 500) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_cag_who();
begin
  if c is null then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(t) from (
    select p.dni, p.data->>'first' as first, p.data->>'last' as last, p.data->>'phone' as phone, p.data->>'cov' as cov
      from public.ov_center_pat p where p.center = c and p.dni > coalesce(p_after, '') order by p.dni limit least(greatest(coalesce(p_limit, 500), 1), 1000)) t), '[]'::jsonb);
end $$;
revoke all on function public.ov_cag_covs(text, int) from public, anon;
grant execute on function public.ov_cag_covs(text, int) to authenticated;
