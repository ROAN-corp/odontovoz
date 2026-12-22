-- =====================================================================
-- OdontoVoz 1.70 · Centro odontológico, parte 2: pacientes del centro, historia clínica compartida e inalterable,
-- registro de accesos y turnero online del centro.  Correr después de centro.sql. Se puede volver a correr sin problema.
--
--  · Directorio de pacientes del centro (solo datos generales: nombre, DNI, teléfono, correo, obra social, edad).
--  · Historia clínica compartida: cada odontólogo PUBLICA sus asientos; son de solo agregar (el servidor no deja modificarlos
--    ni borrarlos) y llevan autor, matrícula, fecha y hora del servidor. Los asientos de otros odontólogos solo se ven si el
--    paciente aceptó compartir su historia (consentimiento). Cada consulta queda en un registro de accesos.
--  · Turnero del centro (página pública): suma los horarios libres que ya publica cada odontólogo.
--  Las cuentas siguen siendo de cada odontólogo: agenda, caja, stock y notas privadas NO cruzan.
-- =====================================================================

create table if not exists public.ov_center_pat (
  center uuid not null,
  dni text not null,
  data jsonb not null default '{}'::jsonb,
  by_member uuid,
  upd timestamptz not null default now(),
  cons_at timestamptz,
  cons_v text,
  cons_by uuid,
  primary key (center, dni)
);

create table if not exists public.ov_center_hc (
  center uuid not null,
  dni text not null,
  id text not null,
  date date not null,
  at timestamptz not null default now(),
  author uuid not null,
  author_name text,
  author_mat text,
  room text,
  kind text not null default 'nota' check (kind in ('nota', 'practica', 'anulacion', 'rectificacion')),
  text text not null,
  ref text,
  primary key (center, dni, id)
);
create index if not exists ov_center_hc_pat on public.ov_center_hc (center, dni, date);

create table if not exists public.ov_center_hc_access (
  id bigserial primary key,
  center uuid not null,
  dni text not null,
  member uuid not null,
  at timestamptz not null default now()
);
create index if not exists ov_center_hc_access_pat on public.ov_center_hc_access (center, dni, at desc);

alter table public.ov_center_pat enable row level security;
alter table public.ov_center_hc enable row level security;
alter table public.ov_center_hc_access enable row level security;
revoke all on public.ov_center_pat, public.ov_center_hc, public.ov_center_hc_access from anon, authenticated;

-- la historia clínica compartida NO se modifica ni se borra (Ley 26.529: íntegra e inviolable; las correcciones se agregan)
create or replace function public.ov_center_hc_lock() returns trigger
language plpgsql as $$
begin
  raise exception 'La historia clínica compartida no se modifica ni se borra: agregá una rectificación';
end $$;
drop trigger if exists ov_center_hc_lock_t on public.ov_center_hc;
create trigger ov_center_hc_lock_t before update or delete on public.ov_center_hc for each row execute function public.ov_center_hc_lock();

-- ¿a qué centro pertenece quien llama? (el dueño del centro, o un odontólogo aprobado)
create or replace function public.ov_center_of(me uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare c uuid;
begin
  if me is null then return null; end if;
  if public.ov_center_on(me) and exists (select 1 from public.ov_center where owner = me) then return me; end if;
  select l.center into c from public.ov_center_link l where l.member = me and l.status = 'activo' and public.ov_center_on(l.center) limit 1;
  return c;
end $$;
revoke all on function public.ov_center_of(uuid) from public, anon, authenticated;

-- ---------- pacientes del centro ----------
/* ov_cpat_put solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cpat_put') then execute $fn$
create or replace function public.ov_cpat_put(p_list jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid := public.ov_center_of(auth.uid()); x jsonb; d text; n int := 0;
begin
  if c is null or p_list is null or jsonb_typeof(p_list) <> 'array' then return 0; end if;
  for x in select v from jsonb_array_elements(p_list) v limit 200 loop
    d := regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'); continue when length(d) < 6 or length(d) > 9;
    insert into public.ov_center_pat (center, dni, data, by_member) values (c, d, jsonb_strip_nulls(jsonb_build_object(
        'first', left(x->>'first', 60), 'last', left(x->>'last', 60), 'phone', left(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 20),
        'email', left(x->>'email', 120), 'cov', left(x->>'cov', 60), 'age', nullif(x->>'age', '')::int)), me)
    on conflict (center, dni) do update set
      data = public.ov_center_pat.data || jsonb_strip_nulls(jsonb_build_object(
        'first', nullif(left(x->>'first', 60), ''), 'last', nullif(left(x->>'last', 60), ''), 'phone', nullif(left(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 20), ''),
        'email', nullif(left(x->>'email', 120), ''), 'cov', nullif(left(x->>'cov', 60), ''), 'age', nullif(x->>'age', '')::int)),
      upd = now();
    n := n + 1;
  end loop;
  return n;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cpat_put(jsonb) from public, anon;
grant execute on function public.ov_cpat_put(jsonb) to authenticated;

/* ov_cpat_search solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cpat_search') then execute $fn$
create or replace function public.ov_cpat_search(p_q text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_center_of(auth.uid()); q text := lower(trim(coalesce(p_q, ''))); qd text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g');
begin
  if c is null or length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(t) from (
    select jsonb_build_object('dni', p.dni, 'first', p.data->>'first', 'last', p.data->>'last', 'phone', p.data->>'phone', 'email', p.data->>'email', 'cov', p.data->>'cov', 'age', p.data->'age', 'cons', p.cons_at is not null) t
      from public.ov_center_pat p where p.center = c and ((length(qd) >= 3 and p.dni like qd || '%') or lower(coalesce(p.data->>'first', '') || ' ' || coalesce(p.data->>'last', '')) like '%' || q || '%')
      order by p.upd desc limit 20) z), '[]'::jsonb);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cpat_search(text) from public, anon;
grant execute on function public.ov_cpat_search(text) to authenticated;

-- el paciente aceptó compartir su historia entre los odontólogos del centro (lo registra quien lo atiende)
create or replace function public.ov_cpat_consent(p_dni text, p_v text) returns boolean
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_center_of(auth.uid()); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
begin
  if c is null or length(d) < 6 then return false; end if;
  insert into public.ov_center_pat (center, dni, data, cons_at, cons_v, cons_by) values (c, d, '{}'::jsonb, now(), left(coalesce(p_v, 'decl'), 12), auth.uid())
    on conflict (center, dni) do update set cons_at = coalesce(public.ov_center_pat.cons_at, now()), cons_v = coalesce(public.ov_center_pat.cons_v, left(coalesce(p_v, 'decl'), 12)), cons_by = coalesce(public.ov_center_pat.cons_by, auth.uid());
  return true;
end $$;
revoke all on function public.ov_cpat_consent(text, text) from public, anon;
grant execute on function public.ov_cpat_consent(text, text) to authenticated;

-- ---------- historia clínica compartida ----------
-- cada odontólogo publica sus asientos: [{"id":…, "date":"2026-12-01", "kind":"nota", "text":…, "name":"Dra. Pérez", "mat":"MP 123", "room":"5", "ref":null}]
create or replace function public.ov_chc_add(p_dni text, p_list jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_center_of(auth.uid()); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); x jsonb; n int := 0; k int;
begin
  if c is null or length(d) < 6 or p_list is null or jsonb_typeof(p_list) <> 'array' then return 0; end if;
  for x in select v from jsonb_array_elements(p_list) v limit 100 loop
    continue when length(coalesce(x->>'id', '')) < 1 or length(coalesce(x->>'text', '')) < 1 or coalesce(x->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$';
    insert into public.ov_center_hc (center, dni, id, date, author, author_name, author_mat, room, kind, text, ref)
    values (c, d, left(x->>'id', 60), (x->>'date')::date, auth.uid(), left(x->>'name', 80), left(x->>'mat', 40), left(x->>'room', 30),
            case when x->>'kind' in ('nota', 'practica', 'anulacion', 'rectificacion') then x->>'kind' else 'nota' end, left(x->>'text', 4000), left(x->>'ref', 60))
    on conflict (center, dni, id) do nothing;
    get diagnostics k = row_count; n := n + k;
  end loop;
  return n;
end $$;
revoke all on function public.ov_chc_add(text, jsonb) from public, anon;
grant execute on function public.ov_chc_add(text, jsonb) to authenticated;

-- ver la historia del paciente: lo propio siempre; lo de otros odontólogos solo si el paciente aceptó compartirla. Queda registrado quién la consultó.
/* ov_chc_list solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_chc_list') then execute $fn$
create or replace function public.ov_chc_list(p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid := public.ov_center_of(auth.uid()); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); cons boolean; E jsonb;
begin
  if c is null or length(d) < 6 then return jsonb_build_object('ok', false); end if;
  select coalesce((select p.cons_at is not null from public.ov_center_pat p where p.center = c and p.dni = d), false) into cons;
  if not exists (select 1 from public.ov_center_hc_access a where a.center = c and a.dni = d and a.member = me and a.at > now() - interval '10 minutes') then
    insert into public.ov_center_hc_access (center, dni, member) values (c, d, me);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'date', h.date, 'at', h.at, 'kind', h.kind, 'text', h.text, 'ref', h.ref, 'name', h.author_name, 'mat', h.author_mat, 'room', h.room, 'mine', h.author = me) order by h.date desc, h.at desc), '[]'::jsonb) into E
    from public.ov_center_hc h where h.center = c and h.dni = d and (h.author = me or cons);
  return jsonb_build_object('ok', true, 'cons', cons, 'entries', E);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_chc_list(text) from public, anon;
grant execute on function public.ov_chc_list(text) to authenticated;

-- el dueño del centro ve quién consultó la historia de un paciente
/* ov_chc_access_log solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_chc_access_log') then execute $fn$
create or replace function public.ov_chc_access_log(p_dni text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g');
begin
  if me is null or not public.ov_center_on(me) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'who', coalesce((select l.name from public.ov_center_link l where l.center = me and l.member = a.member), (select u.email from auth.users u where u.id = a.member)))
          order by a.at desc) from (select * from public.ov_center_hc_access x where x.center = me and x.dni = d order by x.at desc limit 100) a), '[]'::jsonb);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_chc_access_log(text) from public, anon;
grant execute on function public.ov_chc_access_log(text) to authenticated;

-- ---------- turnero online del centro (público) ----------
create or replace function public.ov_cbook_handle(m uuid, code text) returns text
language sql immutable as $$ select substr(md5(m::text || coalesce(code, '')), 1, 10) $$;
revoke all on function public.ov_cbook_handle(uuid, text) from public, anon, authenticated;

/* ov_cbook_get solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_get') then execute $fn$
create or replace function public.ov_cbook_get(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.ov_center; D jsonb; M jsonb;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('h', public.ov_cbook_handle(l.member, c.code), 'name', l.name, 'room', l.room,
      'spec', b.data->'pros'->0->>'spec',
      'motives', (select coalesce(jsonb_agg(t->>'k'), '[]'::jsonb) from jsonb_array_elements(coalesce(b.data->'types', '[]'::jsonb)) t where coalesce(b.data->'cslots', b.data->'slots', '{}'::jsonb) ? (t->>'k'))) order by l.room, l.name), '[]'::jsonb) into D
    from public.ov_center_link l join public.ov_booking b on b.owner = l.member and b.enabled
   where l.center = c.owner and l.status = 'activo' and public.ov_is_active(l.member);
  select coalesce(jsonb_agg(distinct jsonb_build_object('k', t->>'k', 'label', t->>'label')), '[]'::jsonb) into M
    from public.ov_center_link l join public.ov_booking b on b.owner = l.member and b.enabled, jsonb_array_elements(coalesce(b.data->'types', '[]'::jsonb)) t
   where l.center = c.owner and l.status = 'activo' and coalesce(b.data->'cslots', b.data->'slots', '{}'::jsonb) ? (t->>'k');
  return jsonb_build_object('ok', true, 'name', c.name, 'dentists', D, 'motives', M);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cbook_get(text) from public;
grant execute on function public.ov_cbook_get(text) to anon, authenticated;

-- horarios libres de un motivo, de todos los odontólogos que lo atienden (o solo de uno): {"2026-12-30": [{"t":900,"d":30,"h":"…","pro":"pr1"}, …], …}
/* ov_cbook_slots solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_slots') then execute $fn$
create or replace function public.ov_cbook_slots(p_code text, p_k text, p_h text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.ov_center; today text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); lim text := to_char((now() at time zone 'America/Argentina/Buenos_Aires') + interval '45 days', 'YYYY-MM-DD'); R jsonb;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false); end if;
  select coalesce(jsonb_object_agg(dd, arr), '{}'::jsonb) into R from (
    select s.key dd, jsonb_agg(jsonb_build_object('t', (e->>1)::int, 'd', coalesce((e->>2)::int, 30), 'h', public.ov_cbook_handle(l.member, c.code), 'pro', e->>0) order by (e->>1)::int) arr
      from public.ov_center_link l join public.ov_booking b on b.owner = l.member and b.enabled,
           jsonb_each(coalesce(coalesce(b.data->'cslots', b.data->'slots')->p_k, '{}'::jsonb)) s, jsonb_array_elements(s.value) e
     where l.center = c.owner and l.status = 'activo' and public.ov_is_active(l.member) and s.key >= today and s.key <= lim
       and (p_h is null or public.ov_cbook_handle(l.member, c.code) = p_h)
     group by s.key) z;
  return jsonb_build_object('ok', true, 'days', R);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cbook_slots(text, text, text) from public;
grant execute on function public.ov_cbook_slots(text, text, text) to anon, authenticated;

-- pedir el turno con un odontólogo del centro: cae en SU agenda (mismo pedido que su turnero), pero solo en los horarios de su consultorio del centro
/* ov_cbook_request solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_request') then execute $fn$
create or replace function public.ov_cbook_request(p_code text, p_h text, p_req jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.ov_center; l public.ov_center_link; b public.ov_booking; k text; d text; t int; pro text; ok boolean; ocode text; ph text; dn text; n int; ky text; du int;
  al constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  select ll.* into l from public.ov_center_link ll where ll.center = c.owner and ll.status = 'activo' and public.ov_cbook_handle(ll.member, c.code) = coalesce(p_h, '');
  if not found then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo ya no está disponible.'); end if;
  select * into b from public.ov_booking where owner = l.member and enabled for update;
  if not found or not public.ov_is_active(b.owner) then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo ya no está disponible.'); end if;
  ky := case when b.data ? 'cslots' then 'cslots' else 'slots' end;
  k := p_req->>'type'; d := p_req->>'date'; t := (p_req->>'start')::int; pro := p_req->>'pro'; du := coalesce((p_req->>'dur')::int, 30);
  ph := regexp_replace(coalesce(p_req->>'phone', ''), '\D', '', 'g'); dn := regexp_replace(coalesce(p_req->>'dni', ''), '\D', '', 'g');
  if length(coalesce(p_req->>'first', '')) < 2 or length(coalesce(p_req->>'last', '')) < 2 or length(dn) < 6 or length(ph) < 8 then
    return jsonb_build_object('ok', false, 'msg', 'Revisá nombre, apellido, DNI y teléfono.');
  end if;
  if d < to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') then return jsonb_build_object('ok', false, 'msg', 'Esa fecha ya pasó.'); end if;
  select exists (select 1 from jsonb_array_elements(coalesce(b.data->ky->k->d, '[]'::jsonb)) s where s->>0 = pro and (s->>1)::int = t) into ok;
  if not ok then return jsonb_build_object('ok', false, 'msg', 'Ese horario ya no está libre. Elegí otro.', 'taken', true); end if;
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 day'
    and (regexp_replace(r.data->>'phone', '\D', '', 'g') = ph or regexp_replace(r.data->>'dni', '\D', '', 'g') = dn);
  if n >= 3 then return jsonb_build_object('ok', false, 'msg', 'Ya pediste varios turnos hoy. Si necesitás otro, comunicate con el centro.'); end if;
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 hour';
  if n >= 30 then return jsonb_build_object('ok', false, 'msg', 'Hay muchos pedidos en este momento. Probá en unos minutos.'); end if;
  ocode := 'OV-' || (select string_agg(substr(al, 1 + floor(random() * length(al))::int, 1), '') from generate_series(1, 4));
  insert into public.ov_booking_req (owner, code, data) values (b.owner, ocode, jsonb_build_object(
    'type', k, 'date', d, 'start', t, 'pro', pro, 'dur', du, 'src', 'centro',
    'first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60), 'dni', left(dn, 12), 'phone', left(ph, 20),
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'note', left(coalesce(p_req->>'note', ''), 300)));
  -- se saca ese horario (y los que se pisan) de todos los motivos
  update public.ov_booking set data = jsonb_set(data, array[ky], (
    select coalesce(jsonb_object_agg(kk, (
      select coalesce(jsonb_object_agg(dd, (
        select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
        where not (dd = d and s->>0 = pro and (s->>1)::int < t + du and t < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
      from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
    from jsonb_each(coalesce(data->ky, '{}'::jsonb)) as x1(kk, v1)))
  where owner = b.owner;
  if length(dn) >= 6 then          -- el paciente queda también en el directorio del centro
    insert into public.ov_center_pat (center, dni, data, by_member) values (c.owner, dn, jsonb_strip_nulls(jsonb_build_object('first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60),
        'phone', left(ph, 20), 'email', nullif(left(p_req->>'email', 120), ''), 'cov', nullif(left(p_req->>'cov', 60), ''))), l.member)
    on conflict (center, dni) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'code', ocode);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cbook_request(text, text, jsonb) from public;
grant execute on function public.ov_cbook_request(text, text, jsonb) to anon, authenticated;

-- «ya me atendí en el centro»: con el DNI y los últimos 4 números del celular, los odontólogos que lo atendieron
/* ov_cbook_mine solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_mine') then execute $fn$
create or replace function public.ov_cbook_mine(p_code text, p_dni text, p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.ov_center; d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); t4 text := right(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 4); n int; P public.ov_center_pat; dl jsonb; tok text;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  if length(d) < 6 or length(t4) <> 4 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu DNI y los últimos 4 números de tu celular.'); end if;
  tok := 'cb:' || c.code;
  select count(*) into n from public.ov_sala_fail f where f.token = tok and f.at > now() - interval '1 hour';
  if n >= 40 then return jsonb_build_object('ok', false, 'msg', 'Hubo demasiados intentos. Probá más tarde.'); end if;
  select * into P from public.ov_center_pat where center = c.owner and dni = d;
  if not found or right(coalesce(P.data->>'phone', ''), 4) <> t4 then
    insert into public.ov_sala_fail (token) values (tok);
    return jsonb_build_object('ok', false, 'msg', 'No encontramos tus datos con ese DNI y celular. Probá como paciente nuevo.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('h', public.ov_cbook_handle(l.member, c.code), 'name', l.name, 'room', l.room)), '[]'::jsonb) into dl
    from public.ov_center_link l join public.ov_booking b on b.owner = l.member and b.enabled
   where l.center = c.owner and l.status = 'activo' and public.ov_is_active(l.member)
     and (l.member = P.by_member or exists (select 1 from public.ov_center_hc h where h.center = c.owner and h.dni = d and h.author = l.member));
  return jsonb_build_object('ok', true, 'first', P.data->>'first', 'dentists', dl);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cbook_mine(text, text, text) from public;
grant execute on function public.ov_cbook_mine(text, text, text) to anon, authenticated;
