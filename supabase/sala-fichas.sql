-- 1.152: SalaVoz · fichas FORN del día para la recepción del centro, y el botón «Imprimir mi ficha» del tótem
-- prendido de entrada (se apaga en los ajustes de SalaVoz). Se puede volver a correr sin problema.

-- arma los datos de una ficha (solo datos administrativos: nada clínico)
/* ov_sala_fdata solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_fdata') then execute $fn$
create or replace function public.ov_sala_fdata(c uuid, m uuid, pa jsonb, proid text, pron text, dn text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr jsonb; mat text; lugar text;
begin
  select x into pr from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
   where r.owner = m and r.k = 'pros' and x->>'id' = proid limit 1;
  select e->>'n' into mat from jsonb_array_elements(case when jsonb_typeof(pr->'mats') = 'array' then pr->'mats' else '[]'::jsonb end) e
   where coalesce(e->>'n', '') <> '' and coalesce(e->>'j', '') ~* 'r[ií]o\s*negro|\mrn\M' limit 1;
  select r.v->>'addr' into lugar from public.ov_records r where r.k = 'cfg' and r.owner = c;
  return jsonb_build_object(
    'last', coalesce(pa->>'last', ''), 'first', coalesce(pa->>'first', ''), 'name', coalesce(pa->>'name', ''),
    'addr', coalesce(pa->>'addr', ''), 'loc', coalesce(pa->>'loc', ''), 'tel', coalesce(pa->>'phone', ''), 'dni', dn,
    'birth', coalesce(pa->>'birth', ''), 'age', coalesce(pa->>'age', ''), 'cov', coalesce(pa->>'cov', ''),
    'afil', coalesce(nullif(pa->>'afil', ''), pa->>'afiliado', ''), 'odon', coalesce(pr->>'name', pron, ''),
    'mat', coalesce(mat, pr->>'mat', ''), 'lugar', coalesce(lugar, ''));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_fdata(uuid, uuid, jsonb, text, text, text) from public, anon, authenticated;

-- tótem: el paciente imprime su ficha (ahora salvo que el consultorio lo haya apagado)
/* ov_sala_ficha solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_ficha') then execute $fn$
create or replace function public.ov_sala_ficha(p_token text, p_dni text, p_k text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d public.ov_sala_dev; i public.ov_sala_item; dn text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
  m uuid; aid text; tu jsonb; pa jsonb; bq jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if coalesce((select c.cfg->>'pf' from public.ov_sala_cfg c where c.owner = d.owner), '') = 'false' then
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

  update public.ov_sala_item set prn = prn + 1 where owner = i.owner and k = i.k;
  return jsonb_build_object('ok', true, 'v', public.ov_sala_fdata(d.owner, m, pa, coalesce(tu->>'pro', bq->>'pro'), i.pro, dn));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_ficha(text, text, text) from public;
grant execute on function public.ov_sala_ficha(text, text, text) to anon, authenticated;

-- recepción del centro: las fichas de todos los turnos de hoy en el centro, de cada odontólogo
create or replace function public.ov_sala_fichas() returns jsonb
language plpgsql security definer set search_path = public as $$
declare so uuid := public.ov_sala_boss(); hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); res jsonb;
begin
  if so is null or not public.ov_sala_on(so) or not exists (select 1 from public.ov_center where owner = so) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb); end if;
  with dia as (          -- lo que cada odontólogo tiene hoy en su agenda, en el consultorio del centro
    select l.member, l.name as lname, tu.x as tu, pa.doc as pa, (tu.x->>'start')::int as start
      from public.ov_center_link l
      join public.ov_records rd on rd.owner = l.member and rd.k = 'day:' || hoy
      cross join lateral jsonb_array_elements(case when jsonb_typeof(rd.v) = 'array' then rd.v else '[]'::jsonb end) tu(x)
      cross join lateral (
        select z.x || coalesce((select p.v->'prof' from public.ov_records p where p.owner = l.member and p.k = 'pd:' || (z.x->>'id') and jsonb_typeof(p.v->'prof') = 'object'), '{}'::jsonb) as doc
          from public.ov_records rp, jsonb_array_elements(case when jsonb_typeof(rp.v) = 'array' then rp.v else '[]'::jsonb end) z(x)
         where rp.owner = l.member and rp.k = 'pats' and z.x->>'id' = tu.x->>'pid' limit 1) pa
     where l.center = so and l.status = 'activo' and coalesce(tu.x->>'type', '') <> 'block' and coalesce(tu.x->>'start', '') ~ '^\d+$'
       and coalesce(tu.x->>'status', 'pendiente') in ('pendiente', 'confirmado', 'llego', 'en-atencion')
       and (coalesce(tu.x->>'loc', '') in ('', coalesce((select g.v->>'centroLoc' from public.ov_records g where g.owner = l.member and g.k = 'cfg'), ''))
            or exists (select 1 from public.ov_booking_req q where q.owner = l.member and q.code = tu.x->>'code' and q.data->>'src' = 'centro'))
  ), nuevos as (         -- turnos que dio el centro y el odontólogo todavía no bajó
    select q.owner as member, l.name as lname, jsonb_build_object('id', q.code, 'pro', q.data->>'pro') as tu, q.data as pa, (q.data->>'start')::int as start
      from public.ov_booking_req q join public.ov_center_link l on l.member = q.owner and l.center = so and l.status = 'activo'
     where q.status = 'nuevo' and q.data->>'date' = hoy and coalesce(q.data->>'start', '') ~ '^\d+$'
  ), todo as (select * from dia union all select * from nuevos)
  select coalesce(jsonb_agg(jsonb_build_object('k', left(t.member::text, 8) || '~' || (t.tu->>'id'), 'start', t.start, 'pro', t.lname,
           'v', public.ov_sala_fdata(so, t.member, t.pa, t.tu->>'pro', t.lname, regexp_replace(coalesce(t.pa->>'dni', ''), '\D', '', 'g'))) order by t.start, t.lname), '[]'::jsonb)
    into res from (select * from todo order by start limit 200) t;
  return jsonb_build_object('ok', true, 'items', res);
end $$;
revoke all on function public.ov_sala_fichas() from public, anon;
grant execute on function public.ov_sala_fichas() to authenticated;
