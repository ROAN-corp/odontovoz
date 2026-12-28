set lock_timeout = '8s';
-- 1.154: la ficha FORN sale completa (se completa con la ficha del centro) y la secretaría del centro ve la historia
-- como la ve el odontólogo. Correr DESPUÉS de centro-hc.sql. Se puede volver a correr sin problema.

-- ===================== ficha FORN de papel =====================

-- «Calle Inventada 173, Cipolletti, Río Negro» → domicilio y localidad por separado
create or replace function public.ov_sala_split(a text, l text, out addr text, out loc text)
language plpgsql immutable as $$
declare p text[]; n int;
begin
  loc := btrim(split_part(coalesce(l, ''), ',', 1));
  p := array(select btrim(u.x) from unnest(string_to_array(coalesce(a, ''), ',')) with ordinality u(x, i) where btrim(u.x) <> '' order by u.i);
  n := coalesce(array_length(p, 1), 0);
  if n >= 2 and lower(p[n]) = 'argentina' then n := n - 1; end if;
  if n >= 3 and lower(p[n]) ~ '^(r[ií]o negro|neuqu[eé]n|chubut|la pampa|buenos aires|mendoza|santa cruz|santa fe|c[oó]rdoba|san luis)$' then n := n - 1; end if;
  if n >= 2 and p[n] !~ '[0-9]' and lower(p[n]) !~ '^(dpto|depto|dto|departamento|piso|pb|planta|local|casa|oficina|torre|monoblock|barrio)' then
    if loc = '' then loc := p[n]; end if;
    if lower(p[n]) = lower(loc) then n := n - 1; end if;
  end if;
  addr := coalesce(array_to_string(p[1:n], ', '), '');
end $$;

-- la localidad de «Lugar y Fecha»: la que se escriba en SalaVoz; si no, la de la dirección del consultorio; si no,
-- la que más se repite entre los pacientes
create or replace function public.ov_sala_place(c uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare v text; a text;
begin
  select btrim(coalesce(g.cfg->>'place', '')) into v from public.ov_sala_cfg g where g.owner = c;
  if coalesce(v, '') <> '' then return v; end if;
  select r.v->>'addr' into a from public.ov_records r where r.owner = c and r.k = 'cfg';
  select s.loc into v from public.ov_sala_split(a, '') s;
  if coalesce(v, '') <> '' then return v; end if;
  select e.profile->>'address' into a from public.ov_center e where e.owner = c;
  select s.loc into v from public.ov_sala_split(a, '') s;
  if coalesce(v, '') <> '' then return v; end if;
  select min(s.loc) into v
    from public.ov_records r
    cross join lateral jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
    left join public.ov_records p on p.owner = r.owner and p.k = 'pd:' || (x->>'id')
    cross join lateral public.ov_sala_split(coalesce(p.v->'prof'->>'addr', x->>'addr'), coalesce(p.v->'prof'->>'loc', x->>'loc')) s
   where r.owner = c and r.k = 'pats' and s.loc <> ''
   group by lower(s.loc) order by count(*) desc limit 1;
  return coalesce(v, '');
end $$;
revoke all on function public.ov_sala_place(uuid) from public, anon, authenticated;

-- la ficha que el centro tiene de ese documento (la más completa)
create or replace function public.ov_sala_cpat(c uuid, dn text) returns jsonb
language sql stable security definer set search_path = public as $$
  select q.d from (
    select x || coalesce(case when jsonb_typeof(p.v->'prof') = 'object' then p.v->'prof' end, '{}'::jsonb) as d
      from public.ov_records r
      cross join lateral jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
      left join public.ov_records p on p.owner = r.owner and p.k = 'pd:' || (x->>'id')
     where r.owner = c and r.k = 'pats' and length(dn) >= 6 and regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g') = dn
  ) q
  order by (coalesce(q.d->>'addr', '') <> '')::int + (coalesce(q.d->>'birth', '') <> '')::int + (coalesce(q.d->>'afil', q.d->>'afiliado', '') <> '')::int desc
  limit 1
$$;
revoke all on function public.ov_sala_cpat(uuid, text) from public, anon, authenticated;

-- completa solo lo que está vacío
create or replace function public.ov_sala_fill(pa jsonb, more jsonb) returns jsonb
language plpgsql immutable as $$
declare k text; r jsonb := coalesce(pa, '{}'::jsonb);
begin
  if more is null then return r; end if;
  foreach k in array array['last', 'first', 'name', 'addr', 'loc', 'phone', 'birth', 'age', 'cov', 'afil', 'afiliado', 'email'] loop
    if coalesce(r->>k, '') = '' and coalesce(more->>k, '') <> '' then r := r || jsonb_build_object(k, more->k); end if;
  end loop;
  if coalesce(r->>'cov', '') ~* 'particular' and coalesce(more->>'cov', '') <> '' and more->>'cov' !~* 'particular' then
    r := r || jsonb_build_object('cov', more->'cov'); end if;
  return r;
end $$;

-- matrícula de un profesional: la de Río Negro y, si no está marcada, la que tenga
create or replace function public.ov_sala_mat(pr jsonb) returns text
language sql immutable as $$
  select coalesce(
    (select e->>'n' from jsonb_array_elements(case when jsonb_typeof(pr->'mats') = 'array' then pr->'mats' else '[]'::jsonb end) e
      where coalesce(e->>'n', '') <> '' and coalesce(e->>'j', '') ~* 'r[ií]o\s*negro|\mrn\M' limit 1),
    nullif(pr->>'mat', ''),
    (select e->>'n' from jsonb_array_elements(case when jsonb_typeof(pr->'mats') = 'array' then pr->'mats' else '[]'::jsonb end) e
      where coalesce(e->>'n', '') <> '' limit 1),
    nullif(pr->'cred'->>'mat', ''), nullif(pr->'cred'->>'mp', ''))
$$;

-- el mismo profesional escrito «Apellido Nombre» o «Nombre Apellido»
create or replace function public.ov_sala_words(t text) returns text
language sql immutable as $$
  select coalesce(string_agg(w, ' ' order by w), '')
    from unnest(regexp_split_to_array(lower(regexp_replace(coalesce(t, ''), '^\s*(dra|dr|od|lic)\.?\s+', '', 'i')), '[\s.,]+')) w
   where w <> ''
$$;

/* ov_sala_fdata solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_fdata') then execute $fn$
create or replace function public.ov_sala_fdata(c uuid, m uuid, pa jsonb, proid text, pron text, dn text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr jsonb; pros jsonb; mat text; a text; l text;
begin
  select case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end into pros from public.ov_records r where r.owner = m and r.k = 'pros';
  pros := coalesce(pros, '[]'::jsonb);
  select x into pr from jsonb_array_elements(pros) x where x->>'id' = proid limit 1;
  if pr is null then select x into pr from jsonb_array_elements(pros) x where public.ov_sala_words(x->>'name') = public.ov_sala_words(pron) limit 1; end if;
  if pr is null and jsonb_array_length(pros) = 1 then pr := pros->0; end if;
  -- lo que le falte a la ficha del odontólogo sale de la ficha del centro (mismo documento, nunca por nombre)
  pa := public.ov_sala_fill(pa, public.ov_sala_cpat(c, dn));
  pa := public.ov_sala_fill(pa, (select d.data from public.ov_center_pat d where d.center = c and d.dni = dn));
  mat := public.ov_sala_mat(pr);
  if mat is null then
    select public.ov_sala_mat(x) into mat from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
     where r.owner = c and r.k = 'pros' and public.ov_sala_words(x->>'name') = public.ov_sala_words(coalesce(pr->>'name', pron))
       and public.ov_sala_mat(x) is not null limit 1;
  end if;
  if mat is null then
    select h.author_mat into mat from public.ov_center_hc h where h.center = c and h.author = m and coalesce(h.author_mat, '') <> '' order by h.at desc limit 1;
  end if;
  select s.addr, s.loc into a, l from public.ov_sala_split(pa->>'addr', pa->>'loc') s;
  return jsonb_build_object(
    'last', coalesce(pa->>'last', ''), 'first', coalesce(pa->>'first', ''), 'name', coalesce(pa->>'name', ''),
    'addr', coalesce(a, ''), 'loc', coalesce(l, ''), 'tel', coalesce(pa->>'phone', ''), 'dni', dn,
    'birth', coalesce(pa->>'birth', ''), 'age', coalesce(pa->>'age', ''), 'cov', coalesce(pa->>'cov', ''),
    'afil', coalesce(nullif(pa->>'afil', ''), pa->>'afiliado', ''), 'odon', coalesce(pr->>'name', pron, ''),
    'mat', coalesce(mat, ''), 'lugar', public.ov_sala_place(c));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_fdata(uuid, uuid, jsonb, text, text, text) from public, anon, authenticated;

-- tótem: si el odontólogo todavía no tiene la ficha, sirve la del centro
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
  if pa is null and regexp_replace(coalesce(bq->>'dni', ''), '\D', '', 'g') = dn then pa := bq; end if;
  if pa is null then pa := public.ov_sala_cpat(d.owner, dn); end if;
  if pa is null then select c.data into pa from public.ov_center_pat c where c.center = d.owner and c.dni = dn; end if;
  if pa is null then return jsonb_build_object('ok', false, 'msg', 'Todavía no están tus datos. Pedí la ficha en recepción.'); end if;

  update public.ov_sala_item set prn = prn + 1 where owner = i.owner and k = i.k;
  return jsonb_build_object('ok', true, 'v', public.ov_sala_fdata(d.owner, m, pa, coalesce(tu->>'pro', bq->>'pro'), i.pro, dn));
end $$;
revoke all on function public.ov_sala_ficha(text, text, text) from public;
grant execute on function public.ov_sala_ficha(text, text, text) to anon, authenticated;

-- ===================== la secretaría ve la historia como el odontólogo =====================

-- el odontólogo vinculado puede no permitirlo (por defecto, sí)
alter table public.ov_center_link add column if not exists nohc boolean not null default false;

create or replace function public.ov_center_hc_optout(p_center uuid, p_off boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.ov_center_link set nohc = coalesce(p_off, false), upd = now() where center = p_center and member = auth.uid();
  return found;
end $$;
revoke all on function public.ov_center_hc_optout(uuid, boolean) from public, anon;
grant execute on function public.ov_center_hc_optout(uuid, boolean) to authenticated;

-- para la app del odontólogo: en qué centros está y si dejó ver sus historias
create or replace function public.ov_center_hc_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('center', l.center, 'name', c.name, 'off', l.nohc)), '[]'::jsonb)
    from public.ov_center_link l join public.ov_center c on c.owner = l.center
   where l.member = auth.uid() and l.status = 'activo' and public.ov_center_on(l.center)
$$;
revoke all on function public.ov_center_hc_mine() from public, anon;
grant execute on function public.ov_center_hc_mine() to authenticated;

-- ¿es un paciente del centro? (lo tiene en sus fichas, en su directorio o le dio un turno)
create or replace function public.ov_center_knows(c uuid, dn text) returns boolean
language sql stable security definer set search_path = public as $$
  select length(dn) >= 6 and (
       exists (select 1 from public.ov_center_pat p where p.center = c and p.dni = dn)
    or public.ov_sala_cpat(c, dn) is not null
    or exists (select 1 from public.ov_booking_req q join public.ov_center_link l on l.member = q.owner and l.center = c and l.status = 'activo'
                where q.data->>'src' = 'centro' and regexp_replace(coalesce(q.data->>'dni', ''), '\D', '', 'g') = dn))
$$;
revoke all on function public.ov_center_knows(uuid, text) from public, anon, authenticated;

-- la ficha sin nada de plata (cuenta, presupuestos, precios, laboratorio y facturación son de cada uno)
create or replace function public.ov_hc_strip(pd jsonb) returns jsonb
language sql immutable as $$
  select case when pd is null or jsonb_typeof(pd) <> 'object' then '{}'::jsonb else
    (pd - 'ledger' - 'budgets' - 'labs' - 'factNotes' - 'cuotas' - 'planPdfs' - 'rcpSeq')
    || case when jsonb_typeof(pd->'tx') = 'array' then
         jsonb_build_object('tx', (select coalesce(jsonb_agg(t - 'price' - 'os' order by i), '[]'::jsonb) from jsonb_array_elements(pd->'tx') with ordinality u(t, i)))
       else '{}'::jsonb end
  end
$$;

-- todo lo que hay de un paciente del centro, por cuenta: la del centro y la de cada odontólogo que lo permite
create or replace function public.ov_chc_full(p_h text, p_i text, p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid := public.ov_center_hc_reader(); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
  r record; pa jsonb; pd jsonb; pros jsonb; src jsonb := '[]'::jsonb; who jsonb; turn_m uuid; ce public.ov_center;
begin
  if c is null then return jsonb_build_object('ok', false); end if;
  if coalesce(p_i, '') <> '' then                                   -- desde un turno de la agenda del centro
    who := public.ov_cag_patient(p_h, p_i);
    if not coalesce((who->>'ok')::boolean, false) then return jsonb_build_object('ok', false); end if;
    d := who->>'dni';
    select * into ce from public.ov_center where owner = c;
    select l.member into turn_m from public.ov_center_link l where l.center = c and l.status = 'activo' and public.ov_cbook_handle(l.member, ce.code) = p_h limit 1;
    if length(d) < 6 then return jsonb_build_object('ok', false, 'msg', 'nodni'); end if;
  elsif not public.ov_center_knows(c, d) then
    return jsonb_build_object('ok', false);
  end if;
  if not exists (select 1 from public.ov_center_hc_access a where a.center = c and a.dni = d and a.member = me and a.at > now() - interval '10 minutes') then
    insert into public.ov_center_hc_access (center, dni, member) values (c, d, me);
  end if;
  for r in
    select q.o, q.nm, q.ord from (
      select c as o, null::text as nm, 1 as ord
      union all
      select l.member, l.name, case when l.member = turn_m then 0 else 2 end from public.ov_center_link l
       where l.center = c and l.status = 'activo' and not l.nohc and l.member <> c
    ) q order by q.ord, q.nm
  loop
    for pa in
      select x from public.ov_records rr, jsonb_array_elements(case when jsonb_typeof(rr.v) = 'array' then rr.v else '[]'::jsonb end) x
       where rr.owner = r.o and rr.k = 'pats' and regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g') = d limit 2
    loop
      select p.v into pd from public.ov_records p where p.owner = r.o and p.k = 'pd:' || (pa->>'id');
      if coalesce(pd->>'deleted', '') = 'true' then continue; end if;
      -- de los profesionales solo lo que hace falta para mostrar quién hizo cada cosa (nada de porcentajes)
      select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', x->'id', 'name', x->'name', 'short', x->'short', 'color', x->'color', 'spec', x->'spec', 'mat', x->'mat', 'mats', x->'mats'))), '[]'::jsonb) into pros
        from public.ov_records rr, jsonb_array_elements(case when jsonb_typeof(rr.v) = 'array' then rr.v else '[]'::jsonb end) x
       where rr.owner = r.o and rr.k = 'pros';
      src := src || jsonb_build_array(jsonb_build_object('center', r.o = c, 'turn', coalesce(r.o = turn_m, false), 'who', r.nm, 'owner', r.o,
        'pat', (pa - 'debt') || coalesce(case when jsonb_typeof(pd->'prof') = 'object' then pd->'prof' end, '{}'::jsonb),
        'pd', public.ov_hc_strip(pd), 'pros', coalesce(pros, '[]'::jsonb)));
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'dni', d, 'sources', src);
end $$;
revoke all on function public.ov_chc_full(text, text, text) from public, anon;
grant execute on function public.ov_chc_full(text, text, text) to authenticated;

-- la evolución compartida: el equipo del centro la ve sin pedir consentimiento (salvo lo de quien no lo permite)
create or replace function public.ov_chc_list(p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); st uuid := public.ov_center_hc_reader(); c uuid := coalesce(public.ov_center_of(auth.uid()), public.ov_center_hc_reader());
  d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); cons boolean; staff boolean; E jsonb;
begin
  if c is null or length(d) < 6 then return jsonb_build_object('ok', false); end if;
  staff := coalesce(st = c, false);
  select coalesce((select p.cons_at is not null from public.ov_center_pat p where p.center = c and p.dni = d), false) into cons;
  if not exists (select 1 from public.ov_center_hc_access a where a.center = c and a.dni = d and a.member = me and a.at > now() - interval '10 minutes') then
    insert into public.ov_center_hc_access (center, dni, member) values (c, d, me);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'date', h.date, 'at', h.at, 'kind', h.kind, 'text', h.text, 'ref', h.ref, 'name', h.author_name, 'mat', h.author_mat, 'room', h.room,
           'mine', h.author = me or (staff and h.author = st)) order by h.date desc, h.at desc), '[]'::jsonb) into E
    from public.ov_center_hc h where h.center = c and h.dni = d and (h.author = me
      or (staff and (h.author = c or not exists (select 1 from public.ov_center_link l where l.center = c and l.member = h.author and l.nohc)))
      or (not staff and cons));
  return jsonb_build_object('ok', true, 'cons', cons, 'full', staff, 'entries', E);
end $$;
revoke all on function public.ov_chc_list(text) from public, anon;
grant execute on function public.ov_chc_list(text) to authenticated;

-- fotos y radiografías: el equipo del centro puede abrir solo las de pacientes del centro, de quien lo permite
create or replace function public.ov_hc_media(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_center_hc_reader(); folder text := split_part(coalesce(p_name, ''), '/', 1); img text := regexp_replace(split_part(coalesce(p_name, ''), '/', 2), '\.[a-z]+$', '');
begin
  if c is null or folder = c::text or img = '' then return false; end if;
  if not exists (select 1 from public.ov_center_link l where l.center = c and l.member::text = folder and l.status = 'activo' and not l.nohc) then return false; end if;
  return exists (
    select 1 from public.ov_records p
      join public.ov_records r on r.owner = p.owner and r.k = 'pats'
      cross join lateral jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
     where p.owner::text = folder and p.k = 'pd:' || (x->>'id') and p.v->'images' @> jsonb_build_array(jsonb_build_object('id', img))
       and public.ov_center_knows(c, regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g')));
end $$;
revoke all on function public.ov_hc_media(text) from public, anon;
grant execute on function public.ov_hc_media(text) to authenticated;

do $$ begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists ov_media_centro_hc on storage.objects';
    execute 'create policy ov_media_centro_hc on storage.objects for select to authenticated using (bucket_id = ''ov-media'' and public.ov_hc_media(name))';
  end if;
end $$;
