-- Centro odontológico · AGENDA DEL CENTRO (1.102).
-- Cada odontólogo vinculado publica una copia de sus turnos (hora, paciente, motivo, estado: nada de cobros ni aranceles).
-- Quienes administran el centro (titular, socios, odontólogos «Administra el centro») y la secretaría de la cuenta del centro ven todas las agendas
-- y pueden dar turnos (por el mismo camino del turnero del centro: le llega al odontólogo como pedido online).
-- Se puede repetir sin problema.

create table if not exists public.ov_center_agenda (
  member uuid not null references auth.users (id) on delete cascade,
  center uuid not null,
  day    text not null,
  rows   jsonb not null default '[]'::jsonb,
  upd    timestamptz not null default now(),
  primary key (member, day)
);
create index if not exists ov_center_agenda_cd on public.ov_center_agenda (center, day);
alter table public.ov_center_agenda enable row level security;   -- sin reglas: solo se llega por las funciones de abajo

-- ¿quién llama puede ver la agenda del centro? Devuelve la cuenta del centro (o null)
create or replace function public.ov_cag_who() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid; o uuid;
begin
  if me is null then return null; end if;
  c := public.ov_center_boss(); if c is not null then return c; end if;
  o := public.ov_owner();
  if o is not null and public.ov_center_on(o) and exists (select 1 from public.ov_center where owner = o) and public.ov_role() = 'recepcion' then return o; end if;
  return null;
end $$;
revoke all on function public.ov_cag_who() from public, anon;
grant execute on function public.ov_cag_who() to authenticated;

-- el odontólogo vinculado publica sus turnos desde p_from en adelante: {"2026-12-15": [{"i":"…","t":540,"d":30,"n":"Ana Pérez","w":"Control","s":"confirmado"}], …}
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
             'w', left(coalesce(r->>'w', ''), 80), 's', left(coalesce(r->>'s', ''), 20)) order by (r->>'t')::int), '[]'::jsonb)
        from (select x as r from jsonb_array_elements(v) x limit 120) q));
    n := n + 1;
  end loop;
  return n;
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cag_put(text, jsonb) from public, anon;
grant execute on function public.ov_cag_put(text, jsonb) to authenticated;

-- ver las agendas de todos los odontólogos del centro entre dos fechas (máx. 31 días)
create or replace function public.ov_cag_list(p_from text, p_to text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center; D jsonb; R jsonb;
begin
  if c is null then raise exception 'Sin permiso'; end if;
  if p_from !~ '^\d{4}-\d\d-\d\d$' or p_to !~ '^\d{4}-\d\d-\d\d$' or p_to < p_from or p_to::date - p_from::date > 31 then raise exception 'Fechas inválidas'; end if;
  select * into ce from public.ov_center where owner = c;
  select coalesce(jsonb_agg(jsonb_build_object('m', public.ov_cbook_handle(l.member, ce.code), 'name', l.name, 'room', l.room) order by l.name), '[]'::jsonb) into D
    from public.ov_center_link l where l.center = c and l.status = 'activo';
  select coalesce(jsonb_object_agg(day, arr), '{}'::jsonb) into R from (
    select day, jsonb_agg(row || jsonb_build_object('m', h) order by (row->>'t')::int) arr from (
      select a.day, public.ov_cbook_handle(a.member, ce.code) h, r.value as row
        from public.ov_center_agenda a join public.ov_center_link l on l.member = a.member and l.center = c and l.status = 'activo', jsonb_array_elements(a.rows) r
       where a.center = c and a.day between p_from and p_to
      union all
      -- pedidos recién hechos que el odontólogo todavía no bajó a su agenda (así no se pisan)
      select q.data->>'date', public.ov_cbook_handle(q.owner, ce.code), jsonb_build_object('i', q.code, 't', (q.data->>'start')::int, 'd', coalesce((q.data->>'dur')::int, 30),
             'n', trim(coalesce(q.data->>'first', '') || ' ' || coalesce(q.data->>'last', '')), 'w', '', 's', 'pedido')
        from public.ov_booking_req q join public.ov_center_link l on l.member = q.owner and l.center = c and l.status = 'activo'
       where q.status = 'nuevo' and q.data->>'date' between p_from and p_to) z
    group by day) y;
  return jsonb_build_object('ok', true, 'code', ce.code, 'name', ce.name, 'dentists', D, 'days', R);
end $$;
revoke all on function public.ov_cag_list(text, text) from public, anon;
grant execute on function public.ov_cag_list(text, text) to authenticated;
