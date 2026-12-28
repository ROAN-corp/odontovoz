-- =====================================================================
-- OdontoVoz 1.147 · Centro en red: registro de quién dio y movió cada turno, recordatorios compartidos
-- y acceso total para Administración (y para las secretarias a las que se les dé el tilde).
-- Correr una vez en Supabase › SQL Editor, DESPUÉS de los demás archivos de centro. Se puede volver a correr.
-- No modifica turnos, pacientes ni historias ya cargados.
-- =====================================================================

-- 1) ¿quién puede administrar el centro? El titular, los socios, los odontólogos con «Administra el centro»
--    y las personas del equipo con el tilde «Centro en red: acceso total» (Administración lo trae puesto).
/* ov_center_staff solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_center_staff') then execute $fn$
create or replace function public.ov_center_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ov_members m where m.member = auth.uid() and m.owner = public.ov_owner() and m.active
    and coalesce((m.perms->>'ctr')::boolean, m.role = 'admin'));
$$;
$fn$; end if; end $guard$;
revoke all on function public.ov_center_staff() from public, anon;
grant execute on function public.ov_center_staff() to authenticated;

create or replace function public.ov_center_boss() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); o uuid; c uuid;
begin
  if me is null then return null; end if;
  o := public.ov_owner();
  if (o = me or public.ov_is_socio() or public.ov_center_staff()) and public.ov_center_on(o) then return o; end if;
  select l.center into c from public.ov_center_link l where l.member = me and l.status = 'activo' and l.admin and public.ov_center_on(l.center) limit 1;
  return c;
end $$;
revoke all on function public.ov_center_boss() from public, anon;
grant execute on function public.ov_center_boss() to authenticated;

-- el tilde nuevo («ctr») se puede guardar; lo pone el dueño o un socio
/* ov_member_perms solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_member_perms') then execute $fn$
create or replace function public.ov_member_perms(p_member uuid, p_perms jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid := public.ov_owner(); clean jsonb := '{}'::jsonb; k text;
begin
  if uid is null or not ((public.ov_role() = 'dueno' and o = uid) or public.ov_is_socio()) then return jsonb_build_object('ok', false, 'msg', 'Solo el dueño de la cuenta o un socio.'); end if;
  if not exists (select 1 from public.ov_members where member = p_member and owner = o) then return jsonb_build_object('ok', false, 'msg', 'Esa persona no es de tu equipo.'); end if;
  if p_perms is null or jsonb_typeof(p_perms) <> 'object' then return jsonb_build_object('ok', false, 'msg', 'Permisos inválidos.'); end if;
  foreach k in array array['agedit', 'agall', 'patedit', 'cajaall', 'cajamine', 'ctr'] loop
    if p_perms ? k and jsonb_typeof(p_perms->k) = 'boolean' then clean := clean || jsonb_build_object(k, p_perms->k); end if;
  end loop;
  update public.ov_members set perms = clean where member = p_member and owner = o;
  return jsonb_build_object('ok', true, 'perms', clean);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_member_perms(uuid, jsonb) from public, anon;
grant execute on function public.ov_member_perms(uuid, jsonb) to authenticated;

-- 2) el registro (solo se agrega; nadie de la app lo puede leer ni cambiar directo: se usa por las funciones de abajo)
create table if not exists public.ov_center_agenda_log (
  id      bigint generated always as identity primary key,
  center  uuid not null,
  member  uuid not null,                  -- el odontólogo del turno
  appt    text not null,                  -- número del turno o del pedido
  act     text not null,                  -- dado | mover | cancelar | motivo | estado | recordatorio | rechazado
  data    jsonb not null default '{}'::jsonb,
  by_user uuid,
  by_name text not null default '',
  at      timestamptz not null default now()
);
create index if not exists ov_center_agenda_log_a on public.ov_center_agenda_log (center, member, appt);
create index if not exists ov_center_agenda_log_t on public.ov_center_agenda_log (center, act, at desc);
alter table public.ov_center_agenda_log enable row level security;

-- el nombre con el que queda registrada la persona que está usando la app
create or replace function public.ov_cag_name(p_c uuid) returns text
language sql stable security definer set search_path = public as $$
  select left(coalesce(
    (select coalesce(nullif(trim(m.name), ''), nullif(trim(m.username), '')) from public.ov_members m where m.member = auth.uid() and m.owner = p_c and m.active limit 1),
    (select nullif(trim(l.name), '') from public.ov_center_link l where l.member = auth.uid() and l.center = p_c and l.status <> 'baja' limit 1),
    case when auth.uid() = p_c then 'Administración' end,
    'Usuario'), 60);
$$;
revoke all on function public.ov_cag_name(uuid) from public, anon, authenticated;

-- 3) turno nuevo (de la secretaría o del turnero online del centro): se anota solo. Si algo fallara, el turno se guarda igual.
create or replace function public.ov_cag_log_book() returns trigger
language plpgsql security definer set search_path = public as $$
declare c uuid; who text;
begin
  if coalesce(new.data->>'src', '') <> 'centro' then return new; end if;
  begin
    if auth.uid() is null then
      select l.center into c from public.ov_center_link l where l.member = new.owner and l.status = 'activo' limit 1;
      who := 'El paciente (turnero online)';
    else
      c := public.ov_cag_who(); who := public.ov_cag_name(c);
    end if;
    if c is null then return new; end if;
    new.data := new.data || jsonb_build_object('byName', who);
    insert into public.ov_center_agenda_log (center, member, appt, act, data, by_user, by_name)
    values (c, new.owner, new.code, 'dado', jsonb_build_object('date', new.data->>'date', 'start', new.data->>'start',
      'n', trim(coalesce(new.data->>'first', '') || ' ' || coalesce(new.data->>'last', ''))), auth.uid(), who);
  exception when others then null;
  end;
  return new;
end $$;
revoke all on function public.ov_cag_log_book() from public, anon, authenticated;
drop trigger if exists ov_cag_log_book on public.ov_booking_req;
create trigger ov_cag_log_book before insert on public.ov_booking_req for each row execute function public.ov_cag_log_book();

-- 4) mover / cancelar / motivo / llegó: cada pedido queda anotado con su autor
create or replace function public.ov_cag_log_act() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text;
begin
  begin
    if tg_op = 'INSERT' then
      who := public.ov_cag_name(new.center);
      new.data := new.data || jsonb_build_object('byName', who);
      insert into public.ov_center_agenda_log (center, member, appt, act, data, by_user, by_name)
      values (new.center, new.member, new.appt, new.act, jsonb_strip_nulls(new.data - 'byName'), auth.uid(), who);
    elsif new.status = 'rechazado' and old.status = 'pendiente' and coalesce(new.note, '') not like 'Reemplazado%' then
      insert into public.ov_center_agenda_log (center, member, appt, act, data, by_user, by_name)
      values (new.center, new.member, new.appt, 'rechazado', jsonb_build_object('act', new.act, 'note', new.note), auth.uid(),
        coalesce((select nullif(trim(l.name), '') from public.ov_center_link l where l.member = new.member and l.center = new.center limit 1), 'El odontólogo'));
    end if;
  exception when others then null;
  end;
  return new;
end $$;
revoke all on function public.ov_cag_log_act() from public, anon, authenticated;
drop trigger if exists ov_cag_log_act on public.ov_center_agenda_acts;
create trigger ov_cag_log_act before insert on public.ov_center_agenda_acts for each row execute function public.ov_cag_log_act();
drop trigger if exists ov_cag_log_act_done on public.ov_center_agenda_acts;
create trigger ov_cag_log_act_done after update of status on public.ov_center_agenda_acts for each row execute function public.ov_cag_log_act();

-- 5) un pedido nuevo reemplaza solo al anterior DEL MISMO TIPO (mover un turno ya no borra, por ejemplo, el cambio de motivo pendiente)
create or replace function public.ov_cag_act(p_h text, p_appt text, p_act text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center; l public.ov_center_link; nid uuid; d jsonb := coalesce(p_data, '{}'::jsonb);
begin
  if c is null then raise exception 'Sin permiso'; end if;
  if p_act not in ('mover', 'cancelar', 'motivo', 'estado') or coalesce(p_appt, '') = '' then raise exception 'Datos inválidos'; end if;
  if p_act = 'estado' and coalesce(d->>'st', '') not in ('llego', 'confirmado', 'ausente', 'pendiente') then raise exception 'Datos inválidos'; end if;
  if p_act = 'mover' and (coalesce(d->>'date', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(d->>'start', '') !~ '^\d{1,4}$') then raise exception 'Datos inválidos'; end if;
  select * into ce from public.ov_center where owner = c;
  select * into l from public.ov_center_link k where k.center = c and k.status = 'activo' and public.ov_cbook_handle(k.member, ce.code) = p_h limit 1;
  if l.member is null then raise exception 'Odontólogo no encontrado'; end if;
  update public.ov_center_agenda_acts set status = 'rechazado', note = 'Reemplazado por un pedido más nuevo', done = now()
    where member = l.member and appt = left(p_appt, 40) and status = 'pendiente' and act = p_act;
  insert into public.ov_center_agenda_acts (center, member, appt, act, data, by_user)
    values (c, l.member, left(p_appt, 40), p_act, jsonb_build_object('date', d->>'date', 'start', d->>'start', 'what', left(coalesce(d->>'what', ''), 120), 'st', d->>'st'), auth.uid())
    returning ov_center_agenda_acts.id into nid;
  return nid;
end $$;
revoke all on function public.ov_cag_act(text, text, text, jsonb) from public, anon;
grant execute on function public.ov_cag_act(text, text, text, jsonb) to authenticated;

-- 6) la agenda publicada guarda además el número del pedido (k) y quién cargó el turno en el consultorio (g)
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
             'p', left(regexp_replace(coalesce(r->>'p', ''), '[^0-9+ ()-]', '', 'g'), 24), 'a', left(coalesce(r->>'a', ''), 8))
             || case when coalesce(r->>'k', '') <> '' then jsonb_build_object('k', left(r->>'k', 40)) else '{}'::jsonb end
             || case when jsonb_typeof(r->'g') = 'object' then jsonb_build_object('g', jsonb_build_object('w', left(coalesce(r->'g'->>'w', ''), 60), 'a', left(coalesce(r->'g'->>'a', ''), 30))) else '{}'::jsonb end
             order by (r->>'t')::int), '[]'::jsonb)
        from (select x as r from jsonb_array_elements(v) x limit 120) q));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.ov_cag_put(text, jsonb) from public, anon;
grant execute on function public.ov_cag_put(text, jsonb) to authenticated;

-- 7) anotar que se mandó un recordatorio por WhatsApp
create or replace function public.ov_cag_log_add(p_h text, p_appt text, p_act text, p_data jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center; l public.ov_center_link; d jsonb := coalesce(p_data, '{}'::jsonb);
begin
  if c is null or p_act <> 'recordatorio' or coalesce(p_appt, '') = '' then return false; end if;
  select * into ce from public.ov_center where owner = c;
  select * into l from public.ov_center_link k where k.center = c and k.status = 'activo' and public.ov_cbook_handle(k.member, ce.code) = p_h limit 1;
  if l.member is null then return false; end if;
  insert into public.ov_center_agenda_log (center, member, appt, act, data, by_user, by_name)
  values (c, l.member, left(p_appt, 40), 'recordatorio', jsonb_build_object('date', d->>'date', 'start', d->>'start', 'n', left(coalesce(d->>'n', ''), 120)), auth.uid(), public.ov_cag_name(c));
  return true;
end $$;
revoke all on function public.ov_cag_log_add(text, text, text, jsonb) from public, anon;
grant execute on function public.ov_cag_log_add(text, text, text, jsonb) to authenticated;

-- 8) la historia de un turno (por su número, por el número del pedido o por día y nombre si todavía no se conocen entre sí)
create or replace function public.ov_cag_log_list(p_h text, p_appt text, p_code text default null, p_day text default null, p_name text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center; l public.ov_center_link; ids text[];
begin
  if c is null then return '[]'::jsonb; end if;
  select * into ce from public.ov_center where owner = c;
  select * into l from public.ov_center_link k where k.center = c and k.status = 'activo' and public.ov_cbook_handle(k.member, ce.code) = p_h limit 1;
  if l.member is null then return '[]'::jsonb; end if;
  ids := array_remove(array[left(p_appt, 40), left(p_code, 40)], null);
  if coalesce(p_name, '') <> '' then
    ids := ids || coalesce((select array_agg(x.appt) from public.ov_center_agenda_log x where x.center = c and x.member = l.member and x.act = 'dado'
      and x.data->>'date' = p_day and lower(x.data->>'n') = lower(trim(p_name))), '{}'::text[]);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', y.at, 'who', y.by_name, 'act', y.act, 'data', y.data) order by y.at, y.id)
    from (select * from public.ov_center_agenda_log x where x.center = c and x.member = l.member and x.appt = any(ids) order by x.at desc limit 60) y), '[]'::jsonb);
end $$;
revoke all on function public.ov_cag_log_list(text, text, text, text, text) from public, anon;
grant execute on function public.ov_cag_log_list(text, text, text, text, text) to authenticated;

-- 9) los recordatorios ya mandados (para que todas las secretarias vean la misma marca)
create or replace function public.ov_cag_rem_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center;
begin
  if c is null then return '[]'::jsonb; end if;
  select * into ce from public.ov_center where owner = c;
  return coalesce((select jsonb_agg(jsonb_build_object('m', public.ov_cbook_handle(y.member, ce.code), 'appt', y.appt, 'date', y.data->>'date', 'n', y.data->>'n', 'who', y.by_name, 'at', y.at) order by y.at)
    from (select * from public.ov_center_agenda_log x where x.center = c and x.act = 'recordatorio' and x.at > now() - interval '45 days' order by x.at desc limit 1500) y), '[]'::jsonb);
end $$;
revoke all on function public.ov_cag_rem_list() from public, anon;
grant execute on function public.ov_cag_rem_list() to authenticated;

-- 10) pacientes del directorio: quien atiende la agenda del centro puede dar de alta, corregir y buscar (antes solo la cuenta principal);
--     la baja, solo con acceso total. La historia clínica compartida NO cambia: la secretaría no la puede leer.
/* ov_cpat_put solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cpat_put') then execute $fn$
create or replace function public.ov_cpat_put(p_list jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid := coalesce(public.ov_center_of(auth.uid()), public.ov_cag_who()); x jsonb; d text; n int := 0;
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
declare c uuid := coalesce(public.ov_center_of(auth.uid()), public.ov_cag_who()); q text := lower(trim(coalesce(p_q, ''))); qd text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g');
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

create or replace function public.ov_cpat_del(p_dni text) returns boolean
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_center_boss(); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int;
begin
  if c is null or not exists (select 1 from public.ov_center where owner = c) then return false; end if;
  delete from public.ov_center_pat where center = c and dni = d;
  get diagnostics n = row_count; return n > 0;
end $$;
revoke all on function public.ov_cpat_del(text) from public, anon;
grant execute on function public.ov_cpat_del(text) to authenticated;
