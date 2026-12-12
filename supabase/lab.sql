-- =====================================================================
-- OdontoVoz 1.100 · OdontoLAB: laboratorios dentales conectados con los odontólogos
-- Correr una vez en Supabase › SQL Editor (después de los demás). Se puede volver a correr sin problema.
--
-- Cómo funciona (diseño completo en docs/ODONTOLAB.md; nada de lo anterior cambia):
--  · Un laboratorio se registra con su propia cuenta (mail y contraseña) en /lab/ y carga su perfil. ROAN lo aprueba (ov_admin_lab_set).
--  · El laboratorio SIEMPRE paga (suscripción base de referencia USD 15 por mes; la publicidad para salir primero en su ciudad se paga aparte).
--    Estados: pendiente (recién registrado, sin plan) · activo (recibe trabajos y sale en el directorio mientras tenga el plan al día o sea «sin cargo») · suspendido.
--    ('invitado' queda en la tabla por compatibilidad pero ya no se usa.) Los administradores de ROAN entran como laboratorio activo y sin cargo.
--  · El odontólogo busca por ciudad, pide vincularse (el laboratorio acepta) o invita a su laboratorio de siempre (link).
--  · Orden de trabajo: el laboratorio NO ve la historia clínica; solo lo que el odontólogo pone (por defecto iniciales y edad).
--  · El historial de cada orden es SOLO DE AGREGAR (un trigger impide update y delete): sirve de trazabilidad.
--  · Todo pasa por funciones; las tablas no se leen ni escriben directo.
--  · Archivos (escáner, fotos, radiografías): bucket privado «ov-lab», carpeta = id de la orden.
-- =====================================================================

create table if not exists public.ov_lab (
  owner uuid primary key,
  name text not null default '',
  mech text,
  city text,
  zones text[] not null default '{}',
  phone text,
  wa text,
  addr text,
  hours text,
  specs text[] not null default '{}',
  delivery boolean not null default false,
  lead_days int,
  about text,
  prices jsonb not null default '[]'::jsonb,
  cuit text,
  hab text,
  status text not null default 'pendiente' check (status in ('pendiente', 'invitado', 'activo', 'suspendido')),
  verified boolean not null default false,
  free boolean not null default false,
  plan_until date,
  featured_until date,
  featured_city text,
  notes text,
  created_at timestamptz not null default now(),
  upd timestamptz not null default now()
);

create table if not exists public.ov_lab_link (
  lab uuid not null,
  doc uuid not null,
  doc_name text,
  doc_mat text,
  doc_city text,
  doc_phone text,
  status text not null default 'pendiente' check (status in ('pendiente', 'activo', 'bloqueado', 'baja')),
  via text,
  created_at timestamptz not null default now(),
  upd timestamptz not null default now(),
  primary key (lab, doc)
);
create index if not exists ov_lab_link_doc on public.ov_lab_link (doc);

create table if not exists public.ov_lab_inv (
  token text primary key,
  doc uuid not null,
  doc_name text,
  doc_mat text,
  doc_city text,
  doc_phone text,
  hint text,
  used_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists ov_lab_inv_doc on public.ov_lab_inv (doc);

create sequence if not exists public.ov_lab_seq;
create table if not exists public.ov_lab_order (
  id uuid primary key default gen_random_uuid(),
  num bigint not null default nextval('public.ov_lab_seq'),
  lab uuid not null,
  doc uuid not null,
  doc_by uuid,
  doc_name text,
  who text,
  age text,
  kind text not null default '',
  teeth text,
  material text,
  shade text,
  due date,
  urgent boolean not null default false,
  notes text,
  price numeric,
  quote uuid,
  status text not null default 'enviado' check (status in ('enviado', 'recibido', 'proceso', 'prueba', 'listo', 'entregado', 'confirmado', 'ajuste', 'cancelado', 'rechazado')),
  created_at timestamptz not null default now(),
  upd timestamptz not null default now(),
  delivered_at timestamptz,
  confirmed_at timestamptz
);
create index if not exists ov_lab_order_lab on public.ov_lab_order (lab, upd);
create index if not exists ov_lab_order_doc on public.ov_lab_order (doc, upd);

create table if not exists public.ov_lab_event (
  id bigserial primary key,
  ord uuid not null,
  at timestamptz not null default now(),
  by_uid uuid,
  role text not null check (role in ('doc', 'lab', 'sistema')),
  kind text not null check (kind in ('estado', 'mensaje', 'ajuste', 'archivo', 'calificacion')),
  status text,
  body text
);
create index if not exists ov_lab_event_ord on public.ov_lab_event (ord, id);

create table if not exists public.ov_lab_file (
  id uuid primary key default gen_random_uuid(),
  ord uuid not null,
  path text not null,
  name text,
  size bigint,
  role text,
  at timestamptz not null default now()
);
create index if not exists ov_lab_file_ord on public.ov_lab_file (ord);

create table if not exists public.ov_lab_rating (
  ord uuid primary key,
  lab uuid not null,
  doc uuid not null,
  stars int not null check (stars between 1 and 5),
  comment text,
  reply text,
  at timestamptz not null default now(),
  hidden boolean not null default false
);
create index if not exists ov_lab_rating_lab on public.ov_lab_rating (lab);

create table if not exists public.ov_lab_quote (
  id uuid primary key default gen_random_uuid(),
  doc uuid not null,
  doc_name text,
  who text,
  age text,
  kind text not null default '',
  teeth text,
  material text,
  shade text,
  due date,
  notes text,
  status text not null default 'abierta' check (status in ('abierta', 'cerrada')),
  created_at timestamptz not null default now()
);
create index if not exists ov_lab_quote_doc on public.ov_lab_quote (doc);

create table if not exists public.ov_lab_quote_ans (
  quote uuid not null,
  lab uuid not null,
  price numeric,
  days int,
  note text,
  status text not null default 'pendiente' check (status in ('pendiente', 'respondida', 'elegida', 'descartada')),
  upd timestamptz not null default now(),
  primary key (quote, lab)
);
create index if not exists ov_lab_quote_ans_lab on public.ov_lab_quote_ans (lab);

alter table public.ov_lab enable row level security;
alter table public.ov_lab_link enable row level security;
alter table public.ov_lab_inv enable row level security;
alter table public.ov_lab_order enable row level security;
alter table public.ov_lab_event enable row level security;
alter table public.ov_lab_file enable row level security;
alter table public.ov_lab_rating enable row level security;
alter table public.ov_lab_quote enable row level security;
alter table public.ov_lab_quote_ans enable row level security;
revoke all on public.ov_lab, public.ov_lab_link, public.ov_lab_inv, public.ov_lab_order, public.ov_lab_event, public.ov_lab_file, public.ov_lab_rating, public.ov_lab_quote, public.ov_lab_quote_ans from anon, authenticated;
revoke all on sequence public.ov_lab_seq from anon, authenticated;

-- el historial de cada orden solo se agrega: no se cambia ni se borra
create or replace function public.ov_lab_event_lock() returns trigger language plpgsql as $$
begin raise exception 'El historial de una orden no se puede modificar'; end $$;
drop trigger if exists ov_lab_event_nomod on public.ov_lab_event;
create trigger ov_lab_event_nomod before update or delete on public.ov_lab_event for each row execute function public.ov_lab_event_lock();

-- ---------------------------------------------------------------------
-- ayudas internas
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_clean(t text, n int default 200) returns text
language sql immutable as $$ select left(nullif(trim(coalesce(t, '')), ''), n) $$;

-- números de un laboratorio (todos calculados acá, nadie los puede editar)
create or replace function public.ov_lab_stats(l uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare done int; docs int; ont numeric; avgd numeric; rem numeric; st numeric; stn int; total int; sc numeric; verif boolean; nuevo boolean;
begin
  select count(*) into done from public.ov_lab_order where lab = l and status in ('entregado', 'confirmado') and delivered_at > now() - interval '12 months';
  select count(*) into total from public.ov_lab_order where lab = l and status in ('entregado', 'confirmado');
  select count(*) into docs from public.ov_lab_link where lab = l and status = 'activo';
  select case when count(*) = 0 then null else round(100.0 * count(*) filter (where delivered_at::date <= due) / count(*), 0) end into ont
    from public.ov_lab_order where lab = l and status in ('entregado', 'confirmado') and due is not null and delivered_at > now() - interval '12 months';
  select round(avg(extract(epoch from (delivered_at - created_at)) / 86400)::numeric, 1) into avgd from public.ov_lab_order where lab = l and status in ('entregado', 'confirmado') and delivered_at > now() - interval '12 months';
  select case when total = 0 then null else round(100.0 * count(*) / total, 0) end into rem
    from public.ov_lab_order o where o.lab = l and o.status in ('entregado', 'confirmado') and exists (select 1 from public.ov_lab_event e where e.ord = o.id and e.kind = 'ajuste');
  select round(avg(stars)::numeric, 1), count(*) into st, stn from public.ov_lab_rating where lab = l and not hidden;
  select verified into verif from public.ov_lab where owner = l;
  nuevo := done < 3;
  -- puntaje de mérito (0 a 100): no se compra y no lo edita nadie. Con pocos datos queda neutro (50).
  sc := case when nuevo then 50 else round(
        coalesce(st, 4) / 5.0 * 30 + coalesce(ont, 70) * 0.3 + (100 - coalesce(rem, 10)) * 0.2 + least(done, 50) / 50.0 * 10 + least(docs, 15) / 15.0 * 10, 0) end;
  return jsonb_build_object('done', done, 'total', total, 'docs', docs, 'ontime', ont, 'days', avgd, 'remake', rem, 'stars', st, 'votes', stn, 'score', sc, 'nuevo', nuevo,
    'recommended', (not nuevo and done >= 10 and sc >= 80 and coalesce(verif, false)));
end $$;
revoke all on function public.ov_lab_stats(uuid) from public, anon;
grant execute on function public.ov_lab_stats(uuid) to authenticated;

-- ¿el laboratorio puede recibir órdenes?
create or replace function public.ov_lab_works(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'activo' and (free or coalesce(plan_until, current_date - 1) >= current_date) from public.ov_lab where owner = l), false)
$$;
revoke all on function public.ov_lab_works(uuid) from public, anon, authenticated;

-- ¿está en el directorio? (activo y con el plan al día o sembrado gratis)
create or replace function public.ov_lab_listed(l public.ov_lab) returns boolean
language sql stable as $$ select l.status = 'activo' and (l.free or coalesce(l.plan_until, current_date - 1) >= current_date) $$;

create or replace function public.ov_lab_info(l public.ov_lab) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', l.owner, 'name', l.name, 'mech', l.mech, 'city', l.city, 'zones', to_jsonb(l.zones), 'phone', l.phone, 'wa', l.wa, 'addr', l.addr, 'hours', l.hours,
    'specs', to_jsonb(l.specs), 'delivery', l.delivery, 'lead_days', l.lead_days, 'about', l.about, 'prices', l.prices, 'verified', l.verified,
    'featured', (l.featured_until is not null and l.featured_until >= current_date), 'status', l.status, 'works', public.ov_lab_works(l.owner), 'stats', public.ov_lab_stats(l.owner))
$$;
revoke all on function public.ov_lab_info(public.ov_lab) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- laboratorio: su perfil
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_save(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nm text := public.ov_lab_clean(p->>'name', 80); sp text[]; zn text[]; pr jsonb;
begin
  if me is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  if nm is null then return jsonb_build_object('ok', false, 'msg', 'Poné el nombre del laboratorio.'); end if;
  if exists (select 1 from public.ov_members m where m.member = me) then return jsonb_build_object('ok', false, 'msg', 'Esta cuenta es de un consultorio. Usá otro mail para el laboratorio.'); end if;
  select coalesce(array_agg(left(x, 40)), '{}') into sp from (select jsonb_array_elements_text(coalesce(p->'specs', '[]'::jsonb)) x limit 16) s;
  select coalesce(array_agg(left(x, 40)), '{}') into zn from (select jsonb_array_elements_text(coalesce(p->'zones', '[]'::jsonb)) x limit 12) s;
  select coalesce(jsonb_agg(jsonb_build_object('n', left(coalesce(e->>'n', ''), 80), 'p', nullif(e->>'p', ''))), '[]'::jsonb) into pr
    from (select e from jsonb_array_elements(case when jsonb_typeof(p->'prices') = 'array' then p->'prices' else '[]'::jsonb end) e limit 80) s where coalesce(e->>'n', '') <> '';
  insert into public.ov_lab (owner, name, mech, city, zones, phone, wa, addr, hours, specs, delivery, lead_days, about, prices, cuit, hab, status, free)
  values (me, nm, public.ov_lab_clean(p->>'mech', 80), public.ov_lab_clean(p->>'city', 60), zn, public.ov_lab_clean(p->>'phone', 40), public.ov_lab_clean(p->>'wa', 20), public.ov_lab_clean(p->>'addr', 120),
    public.ov_lab_clean(p->>'hours', 120), sp, coalesce((p->>'delivery')::boolean, false), nullif(p->>'lead_days', '')::int, public.ov_lab_clean(p->>'about', 600), pr,
    public.ov_lab_clean(p->>'cuit', 20), public.ov_lab_clean(p->>'hab', 60), case when public.ov_is_admin() then 'activo' else 'pendiente' end, public.ov_is_admin())
  on conflict (owner) do update set name = excluded.name, mech = excluded.mech, city = excluded.city, zones = excluded.zones, phone = excluded.phone, wa = excluded.wa, addr = excluded.addr,
    hours = excluded.hours, specs = excluded.specs, delivery = excluded.delivery, lead_days = excluded.lead_days, about = excluded.about, prices = excluded.prices, cuit = excluded.cuit, hab = excluded.hab, upd = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_save(jsonb) from public, anon;
grant execute on function public.ov_lab_save(jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- odontólogo: directorio por ciudad
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_cities() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('city', c, 'n', n) order by n desc, c), '[]'::jsonb)
  from (select coalesce(nullif(trim(l.city), ''), 'Sin ciudad') c, count(*) n from public.ov_lab l where public.ov_lab_listed(l) group by 1) t
$$;
revoke all on function public.ov_lab_cities() from public, anon;
grant execute on function public.ov_lab_cities() to authenticated;

-- lista de una ciudad: primero los destacados (máximo 3, rotan por día, marcados «Publicidad»), después por mérito
create or replace function public.ov_lab_dir(p_city text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.ov_owner(); r jsonb;
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(x.j order by x.pub desc, x.rot, x.sc desc, x.nm), '[]'::jsonb) into r from (
    select public.ov_lab_info(l) || jsonb_build_object('link', (select k.status from public.ov_lab_link k where k.lab = l.owner and k.doc = me)) j,
      (l.featured_until is not null and l.featured_until >= current_date and (l.featured_city is null or lower(l.featured_city) = lower(coalesce(nullif(trim(p_city), ''), l.featured_city)))) pub,
      md5(l.owner::text || current_date::text) rot,
      coalesce((public.ov_lab_stats(l.owner)->>'score')::numeric, 50) sc, lower(l.name) nm
    from public.ov_lab l
    where public.ov_lab_listed(l)
      and (nullif(trim(coalesce(p_city, '')), '') is null or lower(l.city) = lower(trim(p_city)) or lower(trim(p_city)) = any (select lower(z) from unnest(l.zones) z))
  ) x;
  return r;
end $$;
revoke all on function public.ov_lab_dir(text) from public, anon;
grant execute on function public.ov_lab_dir(text) to authenticated;

-- ---------------------------------------------------------------------
-- vínculos
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_join(p_lab uuid, p_name text, p_mat text, p_city text, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.ov_owner(); l public.ov_lab; k public.ov_lab_link;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  select * into l from public.ov_lab where owner = p_lab;
  if not found or not public.ov_lab_listed(l) then return jsonb_build_object('ok', false, 'msg', 'Ese laboratorio no está disponible.'); end if;
  select * into k from public.ov_lab_link where lab = p_lab and doc = me;
  if found and k.status = 'bloqueado' then return jsonb_build_object('ok', false, 'msg', 'Ese laboratorio no puede recibir tu solicitud.'); end if;
  if found and k.status in ('pendiente', 'activo') then return jsonb_build_object('ok', true, 'status', k.status); end if;
  insert into public.ov_lab_link (lab, doc, doc_name, doc_mat, doc_city, doc_phone, status, via)
  values (p_lab, me, public.ov_lab_clean(p_name, 80), public.ov_lab_clean(p_mat, 30), public.ov_lab_clean(p_city, 60), public.ov_lab_clean(p_phone, 40), 'pendiente', 'directorio')
  on conflict (lab, doc) do update set status = 'pendiente', doc_name = excluded.doc_name, doc_mat = excluded.doc_mat, doc_city = excluded.doc_city, doc_phone = excluded.doc_phone, upd = now();
  return jsonb_build_object('ok', true, 'status', 'pendiente');
end $$;
revoke all on function public.ov_lab_join(uuid, text, text, text, text) from public, anon;
grant execute on function public.ov_lab_join(uuid, text, text, text, text) to authenticated;

-- el laboratorio acepta o bloquea (recibe trabajos recién cuando tiene el plan pago)
create or replace function public.ov_lab_link_set(p_doc uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.ov_lab; n int;
begin
  select * into l from public.ov_lab where owner = me;
  if not found then return jsonb_build_object('ok', false, 'msg', 'No tenés un laboratorio.'); end if;
  if p_status not in ('activo', 'bloqueado') then return jsonb_build_object('ok', false, 'msg', 'Estado inválido.'); end if;
  if p_status = 'activo' then
    if l.status = 'suspendido' then return jsonb_build_object('ok', false, 'msg', 'Tu laboratorio está suspendido.'); end if;
  end if;
  update public.ov_lab_link set status = p_status, upd = now() where lab = me and doc = p_doc;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_link_set(uuid, text) from public, anon;
grant execute on function public.ov_lab_link_set(uuid, text) to authenticated;

-- el odontólogo se desvincula
create or replace function public.ov_lab_link_drop(p_lab uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.ov_lab_link set status = 'baja', upd = now() where lab = p_lab and doc = public.ov_owner() and status <> 'bloqueado';
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_link_drop(uuid) from public, anon;
grant execute on function public.ov_lab_link_drop(uuid) to authenticated;

-- invitación: «mi laboratorio de siempre»
create or replace function public.ov_lab_inv_new(p_hint text, p_name text, p_mat text, p_city text, p_phone text) returns text
language plpgsql security definer set search_path = public as $$
declare t text; i int := 0;
begin
  if auth.uid() is null then raise exception 'Entrá con tu cuenta'; end if;
  loop
    t := upper(translate(substr(md5(random()::text || clock_timestamp()::text || auth.uid()::text), 1, 10), '0o1ilu', 'XYZWKM'));
    exit when not exists (select 1 from public.ov_lab_inv where token = t); i := i + 1; exit when i > 20;
  end loop;
  insert into public.ov_lab_inv (token, doc, doc_name, doc_mat, doc_city, doc_phone, hint)
  values (t, public.ov_owner(), public.ov_lab_clean(p_name, 80), public.ov_lab_clean(p_mat, 30), public.ov_lab_clean(p_city, 60), public.ov_lab_clean(p_phone, 40), public.ov_lab_clean(p_hint, 80));
  return t;
end $$;
revoke all on function public.ov_lab_inv_new(text, text, text, text, text) from public, anon;
grant execute on function public.ov_lab_inv_new(text, text, text, text, text) to authenticated;

-- el laboratorio abre el link de invitación: queda vinculado (recibe trabajos recién cuando tiene el plan pago)
create or replace function public.ov_lab_claim(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); iv public.ov_lab_inv; l public.ov_lab; n int;
begin
  if me is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  select * into l from public.ov_lab where owner = me;
  if not found then return jsonb_build_object('ok', false, 'msg', 'Primero completá los datos de tu laboratorio.'); end if;
  select * into iv from public.ov_lab_inv where token = upper(trim(coalesce(p_token, '')));
  if not found then return jsonb_build_object('ok', false, 'msg', 'Esa invitación no existe.'); end if;
  if iv.used_by is not null and iv.used_by <> me then return jsonb_build_object('ok', false, 'msg', 'Esa invitación ya se usó.'); end if;
  if l.status = 'suspendido' then return jsonb_build_object('ok', false, 'msg', 'Tu laboratorio está suspendido.'); end if;
  insert into public.ov_lab_link (lab, doc, doc_name, doc_mat, doc_city, doc_phone, status, via) values (me, iv.doc, iv.doc_name, iv.doc_mat, iv.doc_city, iv.doc_phone, 'activo', 'invitacion')
  on conflict (lab, doc) do update set status = 'activo', upd = now();
  update public.ov_lab_inv set used_by = me where token = iv.token;
  return jsonb_build_object('ok', true, 'doc', iv.doc_name);
end $$;
revoke all on function public.ov_lab_claim(text) from public, anon;
grant execute on function public.ov_lab_claim(text) to authenticated;

-- ---------------------------------------------------------------------
-- órdenes
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_event_add(o uuid, r text, k text, s text, b text) returns void
language sql security definer set search_path = public as $$
  insert into public.ov_lab_event (ord, by_uid, role, kind, status, body) values (o, auth.uid(), r, k, s, left(b, 2000));
  update public.ov_lab_order set upd = now() where id = o;
$$;
revoke all on function public.ov_lab_event_add(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.ov_lab_order_new(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.ov_owner(); lb uuid := nullif(p->>'lab', '')::uuid; k public.ov_lab_link; o public.ov_lab_order; kd text := public.ov_lab_clean(p->>'kind', 120);
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  if kd is null then return jsonb_build_object('ok', false, 'msg', 'Poné qué trabajo es.'); end if;
  if not public.ov_is_active(me) then return jsonb_build_object('ok', false, 'msg', 'Tu plan está vencido. Renovalo para mandar trabajos nuevos.'); end if;
  select * into k from public.ov_lab_link where lab = lb and doc = me and status = 'activo';
  if not found or not public.ov_lab_works(lb) then return jsonb_build_object('ok', false, 'msg', 'Ese laboratorio no está vinculado o no recibe trabajos.'); end if;
  insert into public.ov_lab_order (lab, doc, doc_by, doc_name, who, age, kind, teeth, material, shade, due, urgent, notes, price, quote)
  values (lb, me, auth.uid(), coalesce(k.doc_name, ''), public.ov_lab_clean(p->>'who', 60), public.ov_lab_clean(p->>'age', 10), kd, public.ov_lab_clean(p->>'teeth', 60), public.ov_lab_clean(p->>'material', 60),
    public.ov_lab_clean(p->>'shade', 30), nullif(p->>'due', '')::date, coalesce((p->>'urgent')::boolean, false), public.ov_lab_clean(p->>'notes', 2000), nullif(p->>'price', '')::numeric, nullif(p->>'quote', '')::uuid)
  returning * into o;
  perform public.ov_lab_event_add(o.id, 'doc', 'estado', 'enviado', 'Orden enviada');
  return jsonb_build_object('ok', true, 'id', o.id, 'num', o.num);
end $$;
revoke all on function public.ov_lab_order_new(jsonb) from public, anon;
grant execute on function public.ov_lab_order_new(jsonb) to authenticated;

-- cambios de estado; cada parte solo puede hacer lo suyo
create or replace function public.ov_lab_status(p_order uuid, p_status text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.ov_lab_order; me uuid := auth.uid(); isdoc boolean; islab boolean; ok boolean := false;
begin
  select * into o from public.ov_lab_order where id = p_order;
  if not found then return jsonb_build_object('ok', false, 'msg', 'No existe esa orden.'); end if;
  isdoc := o.doc = public.ov_owner(); islab := o.lab = me;
  if not (isdoc or islab) then return jsonb_build_object('ok', false, 'msg', 'No es tu orden.'); end if;
  if islab and p_status in ('recibido', 'proceso', 'prueba', 'listo', 'entregado', 'rechazado') then
    ok := o.status not in ('cancelado', 'rechazado', 'confirmado') and (p_status <> 'rechazado' or o.status in ('enviado', 'recibido'));
  elsif isdoc and p_status = 'cancelado' then ok := o.status in ('enviado', 'recibido');
  elsif isdoc and p_status = 'confirmado' then ok := o.status = 'entregado';
  elsif isdoc and p_status = 'ajuste' then ok := o.status in ('prueba', 'listo', 'entregado', 'confirmado');
  end if;
  if not ok then return jsonb_build_object('ok', false, 'msg', 'Ese cambio no corresponde ahora.'); end if;
  update public.ov_lab_order set status = p_status, upd = now(),
    delivered_at = case when p_status = 'entregado' and delivered_at is null then now() else delivered_at end,
    confirmed_at = case when p_status = 'confirmado' then now() else confirmed_at end where id = p_order;
  perform public.ov_lab_event_add(p_order, case when isdoc then 'doc' else 'lab' end, case when p_status = 'ajuste' then 'ajuste' else 'estado' end, p_status, public.ov_lab_clean(p_note, 1000));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_status(uuid, text, text) from public, anon;
grant execute on function public.ov_lab_status(uuid, text, text) to authenticated;

create or replace function public.ov_lab_msg(p_order uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.ov_lab_order; isdoc boolean;
begin
  select * into o from public.ov_lab_order where id = p_order;
  if not found or not (o.doc = public.ov_owner() or o.lab = auth.uid()) then return jsonb_build_object('ok', false); end if;
  if public.ov_lab_clean(p_body, 2000) is null then return jsonb_build_object('ok', false); end if;
  isdoc := o.doc = public.ov_owner();
  perform public.ov_lab_event_add(p_order, case when isdoc then 'doc' else 'lab' end, 'mensaje', null, p_body);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_msg(uuid, text) from public, anon;
grant execute on function public.ov_lab_msg(uuid, text) to authenticated;

create or replace function public.ov_lab_file_add(p_order uuid, p_path text, p_name text, p_size bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.ov_lab_order; isdoc boolean;
begin
  select * into o from public.ov_lab_order where id = p_order;
  if not found or not (o.doc = public.ov_owner() or o.lab = auth.uid()) then return jsonb_build_object('ok', false); end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_order::text then return jsonb_build_object('ok', false, 'msg', 'Ruta inválida.'); end if;
  isdoc := o.doc = public.ov_owner();
  insert into public.ov_lab_file (ord, path, name, size, role) values (p_order, left(p_path, 300), left(coalesce(p_name, ''), 120), p_size, case when isdoc then 'doc' else 'lab' end);
  perform public.ov_lab_event_add(p_order, case when isdoc then 'doc' else 'lab' end, 'archivo', null, left(coalesce(p_name, 'archivo'), 120));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_file_add(uuid, text, text, bigint) from public, anon;
grant execute on function public.ov_lab_file_add(uuid, text, text, bigint) to authenticated;

-- calificación: solo el odontólogo, una por orden, y solo si el trabajo fue entregado
create or replace function public.ov_lab_rate(p_order uuid, p_stars int, p_comment text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.ov_lab_order;
begin
  select * into o from public.ov_lab_order where id = p_order;
  if not found or o.doc <> public.ov_owner() then return jsonb_build_object('ok', false, 'msg', 'No es tu orden.'); end if;
  if o.status not in ('entregado', 'confirmado') then return jsonb_build_object('ok', false, 'msg', 'Se puede calificar cuando el trabajo está entregado.'); end if;
  if p_stars is null or p_stars < 1 or p_stars > 5 then return jsonb_build_object('ok', false, 'msg', 'Elegí de 1 a 5.'); end if;
  insert into public.ov_lab_rating (ord, lab, doc, stars, comment) values (p_order, o.lab, o.doc, p_stars, public.ov_lab_clean(p_comment, 500))
  on conflict (ord) do update set stars = excluded.stars, comment = excluded.comment, at = now();
  perform public.ov_lab_event_add(p_order, 'doc', 'calificacion', p_stars::text, public.ov_lab_clean(p_comment, 500));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_rate(uuid, int, text) from public, anon;
grant execute on function public.ov_lab_rate(uuid, int, text) to authenticated;

create or replace function public.ov_lab_reply(p_order uuid, p_reply text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.ov_lab_rating set reply = public.ov_lab_clean(p_reply, 500) where ord = p_order and lab = auth.uid();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_reply(uuid, text) from public, anon;
grant execute on function public.ov_lab_reply(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- cotizaciones: pedir precio a varios laboratorios y elegir
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_quote_new(p jsonb, p_labs uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.ov_owner(); q uuid; l uuid; n int := 0;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'msg', 'Entrá con tu cuenta.'); end if;
  if public.ov_lab_clean(p->>'kind', 120) is null then return jsonb_build_object('ok', false, 'msg', 'Poné qué trabajo es.'); end if;
  if coalesce(array_length(p_labs, 1), 0) = 0 then return jsonb_build_object('ok', false, 'msg', 'Elegí al menos un laboratorio.'); end if;
  insert into public.ov_lab_quote (doc, doc_name, who, age, kind, teeth, material, shade, due, notes)
  values (me, coalesce((select doc_name from public.ov_lab_link where doc = me and doc_name is not null limit 1), ''), public.ov_lab_clean(p->>'who', 60), public.ov_lab_clean(p->>'age', 10), public.ov_lab_clean(p->>'kind', 120),
    public.ov_lab_clean(p->>'teeth', 60), public.ov_lab_clean(p->>'material', 60), public.ov_lab_clean(p->>'shade', 30), nullif(p->>'due', '')::date, public.ov_lab_clean(p->>'notes', 1000)) returning id into q;
  foreach l in array p_labs loop
    exit when n >= 5;
    if exists (select 1 from public.ov_lab_link where lab = l and doc = me and status = 'activo') and public.ov_lab_works(l) then
      insert into public.ov_lab_quote_ans (quote, lab) values (q, l) on conflict do nothing; n := n + 1;
    end if;
  end loop;
  if n = 0 then delete from public.ov_lab_quote where id = q; return jsonb_build_object('ok', false, 'msg', 'Ninguno de esos laboratorios está vinculado.'); end if;
  return jsonb_build_object('ok', true, 'id', q, 'n', n);
end $$;
revoke all on function public.ov_lab_quote_new(jsonb, uuid[]) from public, anon;
grant execute on function public.ov_lab_quote_new(jsonb, uuid[]) to authenticated;

create or replace function public.ov_lab_quote_answer(p_quote uuid, p_price numeric, p_days int, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.ov_lab_quote_ans a set price = p_price, days = p_days, note = public.ov_lab_clean(p_note, 300), status = 'respondida', upd = now()
   where a.quote = p_quote and a.lab = auth.uid() and a.status in ('pendiente', 'respondida') and exists (select 1 from public.ov_lab_quote q where q.id = p_quote and q.status = 'abierta');
  return jsonb_build_object('ok', found);
end $$;
revoke all on function public.ov_lab_quote_answer(uuid, numeric, int, text) from public, anon;
grant execute on function public.ov_lab_quote_answer(uuid, numeric, int, text) to authenticated;

-- el odontólogo elige una cotización: se arma la orden con ese precio
create or replace function public.ov_lab_quote_pick(p_quote uuid, p_lab uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q public.ov_lab_quote; a public.ov_lab_quote_ans; r jsonb;
begin
  select * into q from public.ov_lab_quote where id = p_quote and doc = public.ov_owner() and status = 'abierta';
  if not found then return jsonb_build_object('ok', false, 'msg', 'Esa cotización ya no está abierta.'); end if;
  select * into a from public.ov_lab_quote_ans where quote = p_quote and lab = p_lab and status = 'respondida';
  if not found then return jsonb_build_object('ok', false, 'msg', 'Ese laboratorio todavía no respondió.'); end if;
  r := public.ov_lab_order_new(jsonb_build_object('lab', p_lab, 'who', q.who, 'age', q.age, 'kind', q.kind, 'teeth', q.teeth, 'material', q.material, 'shade', q.shade,
    'due', q.due, 'notes', q.notes, 'price', a.price, 'quote', q.id));
  if (r->>'ok')::boolean then
    update public.ov_lab_quote set status = 'cerrada' where id = p_quote;
    update public.ov_lab_quote_ans set status = case when lab = p_lab then 'elegida' else 'descartada' end, upd = now() where quote = p_quote;
  end if;
  return r;
end $$;
revoke all on function public.ov_lab_quote_pick(uuid, uuid) from public, anon;
grant execute on function public.ov_lab_quote_pick(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- sincronización: lo que ve cada parte (odontólogo o laboratorio)
-- ---------------------------------------------------------------------
create or replace function public.ov_lab_sync(p_since timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); dc uuid := public.ov_owner(); lb public.ov_lab; islab boolean; ords jsonb; evs jsonb; fls jsonb; lks jsonb; qts jsonb; rts jsonb;
begin
  if me is null then return jsonb_build_object('role', null); end if;
  select * into lb from public.ov_lab where owner = me; islab := found;
  select coalesce(jsonb_agg(to_jsonb(o) || jsonb_build_object('lab_name', (select l.name from public.ov_lab l where l.owner = o.lab)) order by o.upd desc), '[]'::jsonb) into ords
    from (select * from public.ov_lab_order where (case when islab then lab = me else doc = dc end) and (p_since is null or upd > p_since) order by upd desc limit 300) o;
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'ord', e.ord, 'at', e.at, 'role', e.role, 'kind', e.kind, 'status', e.status, 'body', e.body) order by e.id), '[]'::jsonb) into evs
    from public.ov_lab_event e where e.ord in (select (x->>'id')::uuid from jsonb_array_elements(ords) x);
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'ord', f.ord, 'path', f.path, 'name', f.name, 'size', f.size, 'role', f.role, 'at', f.at) order by f.at), '[]'::jsonb) into fls
    from public.ov_lab_file f where f.ord in (select (x->>'id')::uuid from jsonb_array_elements(ords) x);
  select coalesce(jsonb_agg(jsonb_build_object('ord', r.ord, 'stars', r.stars, 'comment', r.comment, 'reply', r.reply)), '[]'::jsonb) into rts
    from public.ov_lab_rating r where r.ord in (select (x->>'id')::uuid from jsonb_array_elements(ords) x) and not r.hidden;
  if islab then
    select coalesce(jsonb_agg(jsonb_build_object('doc', k.doc, 'name', k.doc_name, 'mat', k.doc_mat, 'city', k.doc_city, 'phone', k.doc_phone, 'status', k.status, 'via', k.via, 'at', k.created_at)), '[]'::jsonb) into lks
      from public.ov_lab_link k where k.lab = me and k.status <> 'baja';
    select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'who', q.who, 'age', q.age, 'kind', q.kind, 'teeth', q.teeth, 'material', q.material, 'shade', q.shade, 'due', q.due, 'notes', q.notes, 'doc_name', q.doc_name,
        'status', a.status, 'price', a.price, 'days', a.days, 'note', a.note, 'at', q.created_at) order by q.created_at desc), '[]'::jsonb) into qts
      from public.ov_lab_quote_ans a join public.ov_lab_quote q on q.id = a.quote where a.lab = me and q.created_at > now() - interval '60 days';
    return jsonb_build_object('role', 'lab', 'now', now(), 'lab', (public.ov_lab_info(lb) || jsonb_build_object('cuit', lb.cuit, 'hab', lb.hab, 'plan_until', lb.plan_until, 'free', lb.free)),
      'links', lks, 'orders', ords, 'events', evs, 'files', fls, 'ratings', rts, 'quotes', qts);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('lab', k.lab, 'status', k.status, 'via', k.via, 'info', public.ov_lab_info(l)) order by l.name), '[]'::jsonb) into lks
    from public.ov_lab_link k join public.ov_lab l on l.owner = k.lab where k.doc = dc and k.status <> 'baja';
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'who', q.who, 'age', q.age, 'kind', q.kind, 'teeth', q.teeth, 'material', q.material, 'shade', q.shade, 'due', q.due, 'notes', q.notes, 'status', q.status, 'at', q.created_at,
      'answers', (select coalesce(jsonb_agg(jsonb_build_object('lab', a.lab, 'lab_name', (select l.name from public.ov_lab l where l.owner = a.lab), 'status', a.status, 'price', a.price, 'days', a.days, 'note', a.note)), '[]'::jsonb) from public.ov_lab_quote_ans a where a.quote = q.id)) order by q.created_at desc), '[]'::jsonb) into qts
    from public.ov_lab_quote q where q.doc = dc and q.created_at > now() - interval '60 days';
  return jsonb_build_object('role', 'doc', 'now', now(), 'links', lks, 'orders', ords, 'events', evs, 'files', fls, 'ratings', rts, 'quotes', qts);
end $$;
revoke all on function public.ov_lab_sync(timestamptz) from public, anon;
grant execute on function public.ov_lab_sync(timestamptz) to authenticated;


-- ---------------------------------------------------------------------
-- datos privados del laboratorio (su aplicación de gestión): stock, clientes propios, técnicos,
-- trabajos manuales, cobros y gastos. Cada clave es un documento que solo ve el dueño del laboratorio.
-- ---------------------------------------------------------------------
create table if not exists public.ov_lab_data (
  lab uuid not null references public.ov_lab(owner) on delete cascade,
  k text not null check (k ~ '^[a-z_]{1,24}$'),
  d jsonb not null default '[]'::jsonb,
  upd timestamptz not null default now(),
  primary key (lab, k)
);
alter table public.ov_lab_data enable row level security;
revoke all on public.ov_lab_data from anon, authenticated;

create or replace function public.ov_lab_data_get() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from public.ov_lab where owner = auth.uid()) then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(k, jsonb_build_object('d', d, 'upd', upd)) from public.ov_lab_data where lab = auth.uid()), '{}'::jsonb);
end $$;
revoke all on function public.ov_lab_data_get() from public, anon;
grant execute on function public.ov_lab_data_get() to authenticated;

create or replace function public.ov_lab_data_set(p_key text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from public.ov_lab where owner = me) then return jsonb_build_object('ok', false, 'msg', 'Sin laboratorio.'); end if;
  if p_key is null or p_key !~ '^[a-z_]{1,24}$' then return jsonb_build_object('ok', false, 'msg', 'Clave inválida.'); end if;
  if pg_column_size(p_data) > 2000000 then return jsonb_build_object('ok', false, 'msg', 'Demasiados datos en esta sección.'); end if;
  insert into public.ov_lab_data (lab, k, d, upd) values (me, p_key, coalesce(p_data, '[]'::jsonb), now())
  on conflict (lab, k) do update set d = excluded.d, upd = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_lab_data_set(text, jsonb) from public, anon;
grant execute on function public.ov_lab_data_set(text, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- administradores de ROAN
-- ---------------------------------------------------------------------
create or replace function public.ov_admin_labs() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  return coalesce((select jsonb_agg(public.ov_lab_info(l) || jsonb_build_object('email', (select u.email from auth.users u where u.id = l.owner), 'cuit', l.cuit, 'hab', l.hab, 'free', l.free,
    'plan_until', l.plan_until, 'featured_until', l.featured_until, 'featured_city', l.featured_city, 'notes', l.notes, 'created_at', l.created_at,
    'links', (select count(*) from public.ov_lab_link k where k.lab = l.owner and k.status = 'activo'), 'listed', public.ov_lab_listed(l)) order by l.created_at desc) from public.ov_lab l), '[]'::jsonb);
end $$;
revoke all on function public.ov_admin_labs() from public, anon;
grant execute on function public.ov_admin_labs() to authenticated;

create or replace function public.ov_admin_lab_set(p_lab uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  update public.ov_lab set
    status = coalesce(nullif(p->>'status', ''), status),
    verified = coalesce((p->>'verified')::boolean, verified),
    free = coalesce((p->>'free')::boolean, free),
    plan_until = case when p ? 'plan_until' then nullif(p->>'plan_until', '')::date else plan_until end,
    featured_until = case when p ? 'featured_until' then nullif(p->>'featured_until', '')::date else featured_until end,
    featured_city = case when p ? 'featured_city' then public.ov_lab_clean(p->>'featured_city', 60) else featured_city end,
    notes = case when p ? 'notes' then public.ov_lab_clean(p->>'notes', 400) else notes end,
    upd = now()
  where owner = p_lab;
  if p ? 'hide_rating' then update public.ov_lab_rating set hidden = true where ord = (p->>'hide_rating')::uuid; end if;
  insert into public.ov_audit (owner, by_email, change) values (p_lab, coalesce((select email from auth.users where id = auth.uid()), 'sistema'), jsonb_build_object('lab', p));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_admin_lab_set(uuid, jsonb) from public, anon;
grant execute on function public.ov_admin_lab_set(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- archivos: bucket privado; carpeta = id de la orden; solo las dos partes de esa orden
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit) values ('ov-lab', 'ov-lab', false, 104857600) on conflict (id) do update set file_size_limit = 104857600, public = false;

create or replace function public.ov_lab_can_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (select 1 from public.ov_lab_order o where o.id = split_part(p_name, '/', 1)::uuid and (o.lab = auth.uid() or o.doc = public.ov_owner()))
$$;
revoke all on function public.ov_lab_can_file(text) from public, anon;
grant execute on function public.ov_lab_can_file(text) to authenticated;

drop policy if exists "ov_lab_files_read" on storage.objects;
create policy "ov_lab_files_read" on storage.objects for select to authenticated using (bucket_id = 'ov-lab' and public.ov_lab_can_file(name));
drop policy if exists "ov_lab_files_insert" on storage.objects;
create policy "ov_lab_files_insert" on storage.objects for insert to authenticated with check (bucket_id = 'ov-lab' and public.ov_lab_can_file(name));
drop policy if exists "ov_lab_files_delete" on storage.objects;
create policy "ov_lab_files_delete" on storage.objects for delete to authenticated using (bucket_id = 'ov-lab' and public.ov_lab_can_file(name));
