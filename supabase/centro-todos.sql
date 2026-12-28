-- Centro en red: cada odontólogo vinculado recibe de entrada todos los pacientes del directorio del centro (por tandas, ordenados por DNI).
/* ov_cpat_list solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cpat_list') then execute $fn$
create or replace function public.ov_cpat_list(p_after text default '', p_limit int default 500) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_center_of(auth.uid());
begin
  if c is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(t) from (
    select p.dni, p.data->>'first' as first, p.data->>'last' as last, p.data->>'phone' as phone, p.data->>'email' as email, p.data->>'cov' as cov, p.data->'age' as age
      from public.ov_center_pat p where p.center = c and p.dni > coalesce(p_after, '') order by p.dni limit least(greatest(coalesce(p_limit, 500), 1), 1000)) t), '[]'::jsonb);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cpat_list(text, int) from public, anon;
grant execute on function public.ov_cpat_list(text, int) to authenticated;
