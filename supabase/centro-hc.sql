set lock_timeout = '8s';
-- 1.153: Centro en red · al tocar un paciente en la agenda del centro se abre su historia clínica (solo lectura),
-- también para la secretaría. Correr DESPUÉS de secretaria-total.sql. Se puede volver a correr sin problema.

-- 1) ¿Quién del equipo de la cuenta del centro puede leer historias? El dueño y los socios; Administración y Secretaría
--    (salvo que se les destilde «ver historia clínica», permiso 'hc') y cualquier otra persona del equipo a la que se le tilde.
--    Devuelve la cuenta del centro o nada.
create or replace function public.ov_center_hc_reader() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); o uuid;
begin
  if me is null then return null; end if;
  o := public.ov_owner();
  if o is null or not public.ov_center_on(o) or not exists (select 1 from public.ov_center where owner = o) then return null; end if;
  if o = me or public.ov_is_socio() then return o; end if;
  if exists (select 1 from public.ov_members m where m.member = me and m.owner = o and m.active
             and coalesce((m.perms->>'hc')::boolean, m.role in ('admin', 'recepcion'))) then return o; end if;
  return null;
end $$;
revoke all on function public.ov_center_hc_reader() from public, anon;
grant execute on function public.ov_center_hc_reader() to authenticated;

-- 2) la historia compartida: ahora también la lee el equipo de la cuenta del centro. Lo que cargó el propio centro es suyo;
--    lo de los odontólogos independientes sigue pidiendo el consentimiento del paciente, como hasta ahora.
/* ov_chc_list solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_chc_list') then execute $fn$
create or replace function public.ov_chc_list(p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); st uuid := public.ov_center_hc_reader(); c uuid := coalesce(public.ov_center_of(auth.uid()), public.ov_center_hc_reader());
  d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); cons boolean; E jsonb;
begin
  if c is null or length(d) < 6 then return jsonb_build_object('ok', false); end if;
  select coalesce((select p.cons_at is not null from public.ov_center_pat p where p.center = c and p.dni = d), false) into cons;
  if not exists (select 1 from public.ov_center_hc_access a where a.center = c and a.dni = d and a.member = me and a.at > now() - interval '10 minutes') then
    insert into public.ov_center_hc_access (center, dni, member) values (c, d, me);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'date', h.date, 'at', h.at, 'kind', h.kind, 'text', h.text, 'ref', h.ref, 'name', h.author_name, 'mat', h.author_mat, 'room', h.room,
           'mine', h.author = me or coalesce(h.author = st and st = c, false)) order by h.date desc, h.at desc), '[]'::jsonb) into E
    from public.ov_center_hc h where h.center = c and h.dni = d and (h.author = me or (st = c and h.author = c) or cons);
  return jsonb_build_object('ok', true, 'cons', cons, 'entries', E);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_chc_list(text) from public, anon;
grant execute on function public.ov_chc_list(text) to authenticated;

-- 3) ¿de qué paciente es un turno de un odontólogo vinculado? Solo datos para identificarlo (nada clínico),
--    y solo de turnos que ese odontólogo publicó en la agenda del centro (o que pidió el centro para él)
create or replace function public.ov_cag_patient(p_h text, p_i text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid := public.ov_center_hc_reader(); ce public.ov_center; m uuid; tu jsonb; pa jsonb; q jsonb; d text;
begin
  if c is null then                                             -- un odontólogo vinculado que además administra el centro
    select l.center into c from public.ov_center_link l where l.member = me and l.status = 'activo' and l.admin and public.ov_center_on(l.center) limit 1;
  end if;
  if c is null or coalesce(p_i, '') = '' then return jsonb_build_object('ok', false); end if;
  select * into ce from public.ov_center where owner = c;
  select l.member into m from public.ov_center_link l where l.center = c and l.status = 'activo' and public.ov_cbook_handle(l.member, ce.code) = p_h limit 1;
  if m is null then return jsonb_build_object('ok', false); end if;
  select b.data into q from public.ov_booking_req b where b.owner = m and b.code = p_i limit 1;
  if q is null and not exists (select 1 from public.ov_center_agenda a, jsonb_array_elements(a.rows) r where a.center = c and a.member = m and r->>'i' = p_i) then
    return jsonb_build_object('ok', false); end if;
  select x into tu from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
   where r.owner = m and r.k like 'day:%' and (x->>'id' = p_i or x->>'code' = p_i) limit 1;
  if tu is not null then
    select x || coalesce((select p.v->'prof' from public.ov_records p where p.owner = m and p.k = 'pd:' || (x->>'id') and jsonb_typeof(p.v->'prof') = 'object'), '{}'::jsonb) into pa
      from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
     where r.owner = m and r.k = 'pats' and x->>'id' = tu->>'pid' limit 1;
  end if;
  if pa is null then pa := q; end if;
  if pa is null then return jsonb_build_object('ok', false); end if;
  d := regexp_replace(coalesce(pa->>'dni', ''), '\D', '', 'g');
  return jsonb_build_object('ok', true, 'dni', d, 'first', coalesce(pa->>'first', ''), 'last', coalesce(pa->>'last', ''),
    'name', coalesce(nullif(pa->>'name', ''), trim(coalesce(pa->>'first', '') || ' ' || coalesce(pa->>'last', ''))),
    'cov', coalesce(pa->>'cov', ''), 'phone', coalesce(pa->>'phone', ''), 'age', coalesce(pa->>'age', ''));
end $$;
revoke all on function public.ov_cag_patient(text, text) from public, anon;
grant execute on function public.ov_cag_patient(text, text) to authenticated;

-- 4) el tilde nuevo («hc») se puede guardar; lo pone el dueño o un socio
create or replace function public.ov_member_perms(p_member uuid, p_perms jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid := public.ov_owner(); clean jsonb := '{}'::jsonb; k text;
begin
  if uid is null or not ((public.ov_role() = 'dueno' and o = uid) or public.ov_is_socio()) then return jsonb_build_object('ok', false, 'msg', 'Solo el dueño de la cuenta o un socio.'); end if;
  if not exists (select 1 from public.ov_members where member = p_member and owner = o) then return jsonb_build_object('ok', false, 'msg', 'Esa persona no es de tu equipo.'); end if;
  if p_perms is null or jsonb_typeof(p_perms) <> 'object' then return jsonb_build_object('ok', false, 'msg', 'Permisos inválidos.'); end if;
  foreach k in array array['agedit', 'agall', 'patedit', 'cajaall', 'cajamine', 'ctr', 'sala', 'hc'] loop
    if p_perms ? k and jsonb_typeof(p_perms->k) = 'boolean' then clean := clean || jsonb_build_object(k, p_perms->k); end if;
  end loop;
  update public.ov_members set perms = clean where member = p_member and owner = o;
  return jsonb_build_object('ok', true, 'perms', clean);
end $$;
revoke all on function public.ov_member_perms(uuid, jsonb) from public, anon;
grant execute on function public.ov_member_perms(uuid, jsonb) to authenticated;
