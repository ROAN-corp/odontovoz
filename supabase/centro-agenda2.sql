-- Centro odontológico · MOVER / CANCELAR / CAMBIAR MOTIVO de un turno de un odontólogo vinculado (1.104).
-- La secretaría (o quien administra el centro) deja un pedido; la app del odontólogo lo aplica en su agenda (si el horario nuevo está libre) y avisa si lo aplicó o no.
-- Se puede repetir sin problema.

create table if not exists public.ov_center_agenda_acts (
  id      uuid primary key default gen_random_uuid(),
  center  uuid not null,
  member  uuid not null references auth.users (id) on delete cascade,
  appt    text not null,
  act     text not null check (act in ('mover', 'cancelar', 'motivo')),
  data    jsonb not null default '{}'::jsonb,
  by_user uuid,
  created timestamptz not null default now(),
  status  text not null default 'pendiente',   -- pendiente | aplicado | rechazado
  note    text not null default '',
  done    timestamptz
);
create index if not exists ov_center_agenda_acts_m on public.ov_center_agenda_acts (member, status);
create index if not exists ov_center_agenda_acts_c on public.ov_center_agenda_acts (center, created desc);
alter table public.ov_center_agenda_acts enable row level security;   -- sin reglas: solo por las funciones de abajo

-- el centro deja un pedido sobre un turno publicado de un odontólogo (p_h = su código en la agenda del centro)
create or replace function public.ov_cag_act(p_h text, p_appt text, p_act text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center; l public.ov_center_link; nid uuid; d jsonb := coalesce(p_data, '{}'::jsonb);
begin
  if c is null then raise exception 'Sin permiso'; end if;
  if p_act not in ('mover', 'cancelar', 'motivo') or coalesce(p_appt, '') = '' then raise exception 'Datos inválidos'; end if;
  if p_act = 'mover' and (coalesce(d->>'date', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(d->>'start', '') !~ '^\d{1,4}$') then raise exception 'Datos inválidos'; end if;
  select * into ce from public.ov_center where owner = c;
  select * into l from public.ov_center_link k where k.center = c and k.status = 'activo' and public.ov_cbook_handle(k.member, ce.code) = p_h limit 1;
  if l.member is null then raise exception 'Odontólogo no encontrado'; end if;
  update public.ov_center_agenda_acts set status = 'rechazado', note = 'Reemplazado por un pedido más nuevo', done = now()
    where member = l.member and appt = left(p_appt, 40) and status = 'pendiente';
  insert into public.ov_center_agenda_acts (center, member, appt, act, data, by_user)
    values (c, l.member, left(p_appt, 40), p_act, jsonb_build_object('date', d->>'date', 'start', d->>'start', 'what', left(coalesce(d->>'what', ''), 120)), auth.uid())
    returning ov_center_agenda_acts.id into nid;
  return nid;
end $$;
revoke all on function public.ov_cag_act(text, text, text, jsonb) from public, anon;
grant execute on function public.ov_cag_act(text, text, text, jsonb) to authenticated;

-- el odontólogo vinculado trae lo que le pidieron
create or replace function public.ov_cag_acts_pending() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.ov_owner();
begin
  if me is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'appt', a.appt, 'act', a.act, 'data', a.data) order by a.created)
    from public.ov_center_agenda_acts a where a.member = me and a.status = 'pendiente'), '[]'::jsonb);
end $$;
revoke all on function public.ov_cag_acts_pending() from public, anon;
grant execute on function public.ov_cag_acts_pending() to authenticated;

-- el odontólogo contesta: aplicado o rechazado (con el motivo)
create or replace function public.ov_cag_act_done(p_id uuid, p_status text, p_note text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := public.ov_owner();
begin
  if me is null or p_status not in ('aplicado', 'rechazado') then return false; end if;
  update public.ov_center_agenda_acts set status = p_status, note = left(coalesce(p_note, ''), 160), done = now() where id = p_id and member = me and status = 'pendiente';
  return found;
end $$;
revoke all on function public.ov_cag_act_done(uuid, text, text) from public, anon;
grant execute on function public.ov_cag_act_done(uuid, text, text) to authenticated;

-- el centro ve cómo van sus pedidos (los últimos 14 días)
create or replace function public.ov_cag_acts_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center;
begin
  if c is null then return '[]'::jsonb; end if;
  select * into ce from public.ov_center where owner = c;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'm', public.ov_cbook_handle(a.member, ce.code), 'appt', a.appt, 'act', a.act, 'data', a.data, 'status', a.status, 'note', a.note) order by a.created desc)
    from public.ov_center_agenda_acts a where a.center = c and a.created > now() - interval '14 days'), '[]'::jsonb);
end $$;
revoke all on function public.ov_cag_acts_list() from public, anon;
grant execute on function public.ov_cag_acts_list() to authenticated;
