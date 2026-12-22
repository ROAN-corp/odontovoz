-- Centro en red: la administración del centro da de baja a un paciente del directorio (la historia compartida no se toca: es de solo agregar).
/* ov_cpat_del solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cpat_del') then execute $fn$
create or replace function public.ov_cpat_del(p_dni text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int;
begin
  if me is null or not public.ov_center_on(me) or not exists (select 1 from public.ov_center where owner = me) then return false; end if;
  delete from public.ov_center_pat where center = me and dni = d;
  get diagnostics n = row_count; return n > 0;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cpat_del(text) from public, anon;
grant execute on function public.ov_cpat_del(text) to authenticated;
