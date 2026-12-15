-- Centro odontológico · COBROS A RENDIR (1.103).
-- La secretaría (o quien administra el centro) cobra una práctica de un odontólogo vinculado y la anota acá: queda «A rendir».
-- El odontólogo ve lo que cobraron por él y lo anota en la cuenta de su paciente; el centro marca «Entregado» y el odontólogo confirma «Recibí».
-- La secretaría nunca toca la cuenta, la caja ni los aranceles del odontólogo. Se puede repetir sin problema.

create table if not exists public.ov_center_cobros (
  id        uuid primary key default gen_random_uuid(),
  center    uuid not null,
  member    uuid not null references auth.users (id) on delete cascade,
  dname     text not null default '',
  day       text not null,
  pat       text not null default '',
  what      text not null default '',
  amount    numeric(14,2) not null check (amount > 0),
  method    text not null default 'efectivo',
  note      text not null default '',
  status    text not null default 'arendir',   -- arendir | entregado | anulado
  dlv_day   text,
  dlv_method text,
  recv      boolean not null default false,    -- el odontólogo confirmó que lo recibió
  booked    boolean not null default false,    -- el odontólogo ya lo anotó en la cuenta de su paciente
  by_user   uuid,
  created   timestamptz not null default now()
);
create index if not exists ov_center_cobros_c on public.ov_center_cobros (center, day desc);
create index if not exists ov_center_cobros_m on public.ov_center_cobros (member, day desc);
alter table public.ov_center_cobros enable row level security;   -- sin reglas: solo por las funciones de abajo

-- anotar un cobro hecho por cuenta de un odontólogo vinculado (p_h = el código del odontólogo en la agenda del centro)
create or replace function public.ov_ccob_add(p_h text, p_day text, p_pat text, p_what text, p_amount numeric, p_method text, p_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); ce public.ov_center; l public.ov_center_link; nid uuid;
begin
  if c is null then raise exception 'Sin permiso'; end if;
  if p_amount is null or p_amount <= 0 or p_day !~ '^\d{4}-\d\d-\d\d$' then raise exception 'Datos inválidos'; end if;
  select * into ce from public.ov_center where owner = c;
  select * into l from public.ov_center_link k where k.center = c and k.status = 'activo' and public.ov_cbook_handle(k.member, ce.code) = p_h limit 1;
  if l.member is null then raise exception 'Odontólogo no encontrado'; end if;
  insert into public.ov_center_cobros (center, member, dname, day, pat, what, amount, method, note, by_user)
    values (c, l.member, left(coalesce(l.name, ''), 80), p_day, left(coalesce(p_pat, ''), 120), left(coalesce(p_what, ''), 160), round(p_amount, 2),
            left(coalesce(nullif(p_method, ''), 'efectivo'), 30), left(coalesce(p_note, ''), 200), auth.uid())
    returning ov_center_cobros.id into nid;
  return nid;
end $$;
revoke all on function public.ov_ccob_add(text, text, text, text, numeric, text, text) from public, anon;
grant execute on function public.ov_ccob_add(text, text, text, text, numeric, text, text) to authenticated;

-- ver los cobros: el centro ve todos; el odontólogo vinculado, solo los suyos
create or replace function public.ov_ccob_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); me uuid := public.ov_owner(); ce public.ov_center; R jsonb; role text; D jsonb := '[]'::jsonb;
begin
  if c is not null then
    role := 'centro';
    select * into ce from public.ov_center where owner = c;
    select coalesce(jsonb_agg(jsonb_build_object('m', public.ov_cbook_handle(l.member, ce.code), 'name', l.name) order by l.name), '[]'::jsonb) into D
      from public.ov_center_link l where l.center = c and l.status = 'activo';
    select coalesce(jsonb_agg(to_jsonb(x) order by x.day desc, x.created desc), '[]'::jsonb) into R from (
      select id, member, dname, day, pat, what, amount, method, note, status, dlv_day, dlv_method, recv, booked, created
        from public.ov_center_cobros where center = c order by day desc, created desc limit 400) x;
  else
    c := public.ov_center_of(me);
    if me is null or c is null or c = me then return jsonb_build_object('role', null); end if;
    role := 'odon';
    select coalesce(jsonb_agg(to_jsonb(x) order by x.day desc, x.created desc), '[]'::jsonb) into R from (
      select id, dname, day, pat, what, amount, method, note, status, dlv_day, dlv_method, recv, booked, created
        from public.ov_center_cobros where member = me and status <> 'anulado' order by day desc, created desc limit 400) x;
  end if;
  return jsonb_build_object('role', role, 'dentists', D, 'rows', R);
end $$;
revoke all on function public.ov_ccob_list() from public, anon;
grant execute on function public.ov_ccob_list() to authenticated;

-- acciones: entregar / anular (el centro, mientras no esté entregado el anular), recibi / cargado (el odontólogo)
create or replace function public.ov_ccob_set(p_id uuid, p_act text, p_method text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_cag_who(); me uuid := public.ov_owner(); r public.ov_center_cobros;
begin
  select * into r from public.ov_center_cobros where id = p_id;
  if r.id is null then return false; end if;
  if c is not null and r.center = c then
    if p_act = 'entregar' and r.status = 'arendir' then
      update public.ov_center_cobros set status = 'entregado', dlv_day = to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'), dlv_method = left(coalesce(nullif(p_method, ''), 'efectivo'), 30) where id = p_id; return true;
    elsif p_act = 'anular' and r.status = 'arendir' then
      update public.ov_center_cobros set status = 'anulado' where id = p_id; return true;
    end if;
    return false;
  end if;
  if me is not null and r.member = me then
    if p_act = 'recibi' and r.status = 'entregado' then update public.ov_center_cobros set recv = true where id = p_id; return true;
    elsif p_act = 'cargado' then update public.ov_center_cobros set booked = true where id = p_id; return true;
    end if;
  end if;
  return false;
end $$;
revoke all on function public.ov_ccob_set(uuid, text, text) from public, anon;
grant execute on function public.ov_ccob_set(uuid, text, text) to authenticated;
