-- 1.138: la agenda del centro guarda también el teléfono del paciente (para el recordatorio por WhatsApp de la secretaría) y la hora de llegada.
-- Se puede volver a correr.
/* ov_cag_put solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cag_put') then execute $fn$
create or replace function public.ov_cag_put(p_from text, p_days jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := public.ov_owner(); c uuid; k text; v jsonb; n int := 0;
begin
  if me is null or p_days is null or jsonb_typeof(p_days) <> 'object' or p_from !~ '^\d{4}-\d\d-\d\d$' then return 0; end if;
  c := public.ov_center_of(me);
  if c is null or c = me then return 0; end if;
  delete from public.ov_center_agenda where member = me and day >= p_from;
  for k, v in select key, value from jsonb_each(p_days) limit 62 loop
    continue when k !~ '^\d{4}-\d\d-\d\d$' or k < p_from or jsonb_typeof(v) <> 'array';
    insert into public.ov_center_agenda (member, center, day, rows) values (me, c, k, (
      select coalesce(jsonb_agg(jsonb_build_object('i', left(r->>'i', 40), 't', (r->>'t')::int, 'd', coalesce((r->>'d')::int, 30), 'n', left(coalesce(r->>'n', ''), 80),
             'w', left(coalesce(r->>'w', ''), 80), 's', left(coalesce(r->>'s', ''), 20),
             'p', left(regexp_replace(coalesce(r->>'p', ''), '[^0-9+ ()-]', '', 'g'), 24), 'a', left(coalesce(r->>'a', ''), 8)) order by (r->>'t')::int), '[]'::jsonb)
        from (select x as r from jsonb_array_elements(v) x limit 120) q));
    n := n + 1;
  end loop;
  return n;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cag_put(text, jsonb) from public, anon;
grant execute on function public.ov_cag_put(text, jsonb) to authenticated;
