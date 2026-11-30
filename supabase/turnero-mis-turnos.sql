-- =====================================================================
-- OdontoVoz 1.62 · El paciente consulta sus turnos desde el turnero online (con su DNI y los últimos 4 números del celular)
-- Correr una vez en Supabase › SQL Editor (después de los demás). Se puede volver a correr sin problema.
--
-- La app del consultorio manda, de vez en cuando, la lista de turnos que vienen (solo DNI, celular, día, hora, profesional,
-- práctica y si está confirmado). El paciente entra al turnero, escribe su DNI y los últimos 4 números de su celular
-- y ve sus turnos. Hay que acertar los dos datos; nadie puede ver la lista completa.
-- =====================================================================

create table if not exists public.ov_booking_appt (
  owner uuid not null,
  dni   text not null,
  tel4  text not null,
  day   date not null,
  start int  not null,
  pro   text,
  what  text,
  st    text not null default 'pendiente'
);
create index if not exists ov_booking_appt_owner on public.ov_booking_appt (owner, dni);
alter table public.ov_booking_appt enable row level security;
revoke all on public.ov_booking_appt from anon, authenticated;

-- la app reemplaza la lista completa de turnos próximos de su cuenta
create or replace function public.ov_booking_sync_appts(p_list jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner();
begin
  if o is null then return; end if;
  delete from public.ov_booking_appt where owner = o;
  if p_list is null or jsonb_typeof(p_list) <> 'array' then return; end if;
  insert into public.ov_booking_appt (owner, dni, tel4, day, start, pro, what, st)
  select o, d, t, (x->>'date')::date, (x->>'start')::int, left(x->>'pro', 60), left(x->>'what', 80),
         case when x->>'st' in ('confirmado', 'llego') then 'confirmado' else 'pendiente' end
    from (select x, regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g') d, right(regexp_replace(coalesce(x->>'tel', ''), '\D', '', 'g'), 4) t
            from jsonb_array_elements(p_list) x limit 1000) q
   where length(d) >= 6 and length(t) = 4 and (x->>'date') ~ '^\d{4}-\d{2}-\d{2}$' and (x->>'start') ~ '^\d{1,4}$';
end $$;
revoke all on function public.ov_booking_sync_appts(jsonb) from public, anon;
grant execute on function public.ov_booking_sync_appts(jsonb) to authenticated;

-- Pública: mis turnos (DNI + últimos 4 del celular)
create or replace function public.ov_booking_mine(p_slug text, p_dni text, p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b public.ov_booking; v_dni text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); v_tel text := right(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 4);
        n int; today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; L jsonb;
begin
  select * into b from public.ov_booking where slug = lower(coalesce(p_slug, '')) and enabled;
  if not found then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  if length(v_dni) < 6 or length(v_tel) <> 4 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu DNI y los últimos 4 números de tu celular.'); end if;
  delete from public.ov_booking_fail where at < now() - interval '1 day';
  select count(*) into n from public.ov_booking_fail f where f.owner = b.owner and f.at > now() - interval '1 hour';
  if n >= 30 then return jsonb_build_object('ok', false, 'msg', 'Hubo demasiados intentos. Probá más tarde o comunicate con el consultorio.'); end if;
  select coalesce(jsonb_agg(t order by t->>'date', (t->>'start')::int), '[]'::jsonb) into L from (
    select jsonb_build_object('date', to_char(a.day, 'YYYY-MM-DD'), 'start', a.start, 'pro', a.pro, 'what', a.what, 'st', a.st) t
      from public.ov_booking_appt a where a.owner = b.owner and a.dni = v_dni and a.tel4 = v_tel and a.day >= today
    union all
    -- pedidos recién hechos que la app todavía no cargó en la agenda
    select jsonb_build_object('date', r.data->>'date', 'start', (r.data->>'start')::int, 'pro', r.data->>'pro', 'what', r.data->>'type', 'st', 'pedido', 'code', r.code)
      from public.ov_booking_req r where r.owner = b.owner and r.status = 'nuevo' and regexp_replace(coalesce(r.data->>'dni', ''), '\D', '', 'g') = v_dni
       and right(regexp_replace(coalesce(r.data->>'phone', ''), '\D', '', 'g'), 4) = v_tel and (r.data->>'date') >= to_char(today, 'YYYY-MM-DD')
  ) u;
  if jsonb_array_length(L) = 0 then insert into public.ov_booking_fail (owner) values (b.owner); end if;
  return jsonb_build_object('ok', true, 'appts', L, 'wa', b.data->>'wa', 'phone', b.data->>'phone');
end $$;
revoke all on function public.ov_booking_mine(text, text, text) from public;
grant execute on function public.ov_booking_mine(text, text, text) to anon, authenticated;
