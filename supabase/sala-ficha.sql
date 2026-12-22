-- 1.150: SalaVoz · el paciente imprime su ficha FORN desde el tótem (solo los datos, sobre la hoja de papel).
-- Solo si la cuenta lo activó, para quien ya avisó que llegó, y hasta 2 veces. Se puede volver a correr sin problema.

alter table public.ov_sala_item add column if not exists prn int not null default 0;

/* ov_sala_ficha solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_ficha') then execute $fn$
create or replace function public.ov_sala_ficha(p_token text, p_dni text, p_k text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d public.ov_sala_dev; i public.ov_sala_item; dn text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
  m uuid; aid text; tu jsonb; pa jsonb; bq jsonb; pr jsonb; lugar text; mat text;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if coalesce((select c.cfg->>'pf' from public.ov_sala_cfg c where c.owner = d.owner), '') <> 'true' then
    return jsonb_build_object('ok', false, 'msg', 'La ficha se pide en recepción.'); end if;
  select * into i from public.ov_sala_item where owner = d.owner and k = p_k and dni = dn and length(dn) >= 6
    and upd >= date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
  if not found or i.st not in ('llego', 'en-atencion') then return jsonb_build_object('ok', false, 'msg', 'Primero avisá que llegaste.'); end if;
  if i.prn >= 2 then return jsonb_build_object('ok', false, 'msg', 'Tu ficha ya se imprimió. Si la necesitás de nuevo, pedila en recepción.'); end if;

  -- de quién es el turno: en un centro, el odontólogo tiene que seguir vinculado
  m := coalesce(i.member, d.owner);
  if m <> d.owner and not exists (select 1 from public.ov_center_link l where l.center = d.owner and l.member = m and l.status = 'activo') then
    return jsonb_build_object('ok', false, 'msg', 'La ficha se pide en recepción.'); end if;
  aid := case when i.member is not null then substr(i.k, 10) else i.k end;
  select x into tu from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
   where r.owner = m and r.k = 'day:' || hoy and x->>'id' = aid limit 1;
  select q.data into bq from public.ov_booking_req q where q.owner = m and q.code = aid;

  -- paciente: el del turno; si no, por documento. Nunca uno con otro documento (puede ser un homónimo)
  select z.doc into pa from (
      select x || coalesce((select p.v->'prof' from public.ov_records p where p.owner = m and p.k = 'pd:' || (x->>'id') and jsonb_typeof(p.v->'prof') = 'object'), '{}'::jsonb) as doc,
             (x->>'id' = coalesce(tu->>'pid', '')) as del_turno
        from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
       where r.owner = m and r.k = 'pats' and (x->>'id' = coalesce(tu->>'pid', '') or regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g') = dn)
    ) z
   where regexp_replace(coalesce(z.doc->>'dni', ''), '\D', '', 'g') = dn
   order by z.del_turno desc limit 1;
  -- sin ficha con ese documento: solo lo que cargó el propio centro o el turno
  if pa is null and regexp_replace(coalesce(bq->>'dni', ''), '\D', '', 'g') = dn then pa := bq; end if;
  if pa is null then select c.data into pa from public.ov_center_pat c where c.center = d.owner and c.dni = dn; end if;
  if pa is null then return jsonb_build_object('ok', false, 'msg', 'Todavía no están tus datos. Pedí la ficha en recepción.'); end if;

  select x into pr from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
   where r.owner = m and r.k = 'pros' and x->>'id' = coalesce(tu->>'pro', bq->>'pro') limit 1;
  select e->>'n' into mat from jsonb_array_elements(case when jsonb_typeof(pr->'mats') = 'array' then pr->'mats' else '[]'::jsonb end) e
   where coalesce(e->>'n', '') <> '' and coalesce(e->>'j', '') ~* 'r[ií]o\s*negro|\mrn\M' limit 1;
  select r.v->>'addr' into lugar from public.ov_records r where r.k = 'cfg' and r.owner = d.owner;

  update public.ov_sala_item set prn = prn + 1 where owner = i.owner and k = i.k;
  return jsonb_build_object('ok', true, 'v', jsonb_build_object(
    'last', coalesce(pa->>'last', ''), 'first', coalesce(pa->>'first', ''), 'name', coalesce(pa->>'name', ''),
    'addr', coalesce(pa->>'addr', ''), 'loc', coalesce(pa->>'loc', ''), 'tel', coalesce(pa->>'phone', ''), 'dni', dn,
    'birth', coalesce(pa->>'birth', ''), 'age', coalesce(pa->>'age', ''), 'cov', coalesce(pa->>'cov', ''),
    'afil', coalesce(nullif(pa->>'afil', ''), pa->>'afiliado', ''), 'odon', coalesce(pr->>'name', i.pro, ''),
    'mat', coalesce(mat, pr->>'mat', ''), 'lugar', coalesce(lugar, '')));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_ficha(text, text, text) from public;
grant execute on function public.ov_sala_ficha(text, text, text) to anon, authenticated;
