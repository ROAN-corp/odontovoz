-- Turnero del tótem de SalaVoz: el paciente que saca el turno en persona no deja teléfono (pasa 'kiosk' = '1').
-- El resto es igual que antes. Se puede repetir sin problema.
create or replace function public.ov_booking_request(p_slug text, p_req jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  kio boolean := coalesce(p_req->>'kiosk', '') = '1';
  b public.ov_booking; k text; d text; t int; pro text; ok boolean; code text; ph text; dni text; n int;
  al constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into b from public.ov_booking where slug = lower(p_slug) and enabled for update;
  if not found or not public.ov_is_active(b.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  k := p_req->>'type'; d := p_req->>'date'; t := (p_req->>'start')::int; pro := p_req->>'pro';
  ph := regexp_replace(coalesce(p_req->>'phone', ''), '\D', '', 'g'); dni := regexp_replace(coalesce(p_req->>'dni', ''), '\D', '', 'g');
  if length(coalesce(p_req->>'first', '')) < 2 or length(coalesce(p_req->>'last', '')) < 2 or length(dni) < 6 or (length(ph) < 8 and not kio) then
    return jsonb_build_object('ok', false, 'msg', 'Revisá nombre, apellido, DNI y teléfono.');
  end if;
  if d < to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') then return jsonb_build_object('ok', false, 'msg', 'Esa fecha ya pasó.'); end if;
  -- el horario tiene que estar publicado como libre
  select exists (select 1 from jsonb_array_elements(coalesce(b.data->'slots'->k->d, '[]'::jsonb)) s where s->>0 = pro and (s->>1)::int = t) into ok;
  if not ok then return jsonb_build_object('ok', false, 'msg', 'Ese horario ya no está libre. Elegí otro.', 'taken', true); end if;
  -- límites: 3 pedidos por día por teléfono o DNI, 30 por hora por consultorio
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 day'
    and ((ph <> '' and regexp_replace(r.data->>'phone', '\D', '', 'g') = ph) or regexp_replace(r.data->>'dni', '\D', '', 'g') = dni);
  if n >= 3 then return jsonb_build_object('ok', false, 'msg', 'Ya pediste varios turnos hoy. Si necesitás otro, comunicate con el consultorio.'); end if;
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 hour';
  if n >= 30 then return jsonb_build_object('ok', false, 'msg', 'Hay muchos pedidos en este momento. Probá en unos minutos.'); end if;
  code := 'OV-' || (select string_agg(substr(al, 1 + floor(random() * length(al))::int, 1), '') from generate_series(1, 4));
  insert into public.ov_booking_req (owner, code, data) values (b.owner, code, jsonb_build_object(
    'type', k, 'date', d, 'start', t, 'pro', pro, 'dur', coalesce((p_req->>'dur')::int, 30),
    'first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60), 'dni', left(dni, 12), 'phone', left(ph, 20),
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'note', left(coalesce(p_req->>'note', ''), 300)));
  -- se saca ese horario (y los que se pisan) de todos los motivos
  update public.ov_booking set data = jsonb_set(data, '{slots}', (
    select coalesce(jsonb_object_agg(kk, (
      select coalesce(jsonb_object_agg(dd, (
        select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
        where not (dd = d and s->>0 = pro and (s->>1)::int < t + coalesce((p_req->>'dur')::int, 30) and t < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
      from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
    from jsonb_each(coalesce(data->'slots', '{}'::jsonb)) as x1(kk, v1)))
  where owner = b.owner;
  return jsonb_build_object('ok', true, 'code', code);
end $$;
revoke all on function public.ov_booking_request(text, jsonb) from public;
grant execute on function public.ov_booking_request(text, jsonb) to anon, authenticated;
