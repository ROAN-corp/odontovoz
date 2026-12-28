-- Centro en red · la secretaría o la administración da un turno o un sobreturno tocando un espacio libre de la agenda de todos.
-- A diferencia del turnero público (ov_cbook_request), acá no hace falta que el horario esté publicado como libre:
-- lo pide quien administra el centro (ov_cag_who). El turno le llega al odontólogo como un pedido más; si es sobreturno queda marcado.
/* ov_cag_book solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cag_book') then execute $fn$
create or replace function public.ov_cag_book(p_h text, p_req jsonb, p_over boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cw uuid := public.ov_cag_who(); c public.ov_center; l public.ov_center_link; b public.ov_booking;
  k text; d text; t int; pro text; du int; ph text; dn text; ocode text; ky text;
  al constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if cw is null then return jsonb_build_object('ok', false, 'msg', 'Solo la secretaría o la administración del centro puede dar turnos.'); end if;
  select * into c from public.ov_center where owner = cw;
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este centro no está disponible.'); end if;
  select ll.* into l from public.ov_center_link ll where ll.center = c.owner and ll.status = 'activo' and public.ov_cbook_handle(ll.member, c.code) = coalesce(p_h, '');
  if not found then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo ya no está disponible.'); end if;
  select * into b from public.ov_booking where owner = l.member and enabled for update;
  if not found or not public.ov_is_active(b.owner) then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo no tiene el turnero activo.'); end if;
  k := coalesce(nullif(p_req->>'type', ''), 'otro'); d := p_req->>'date'; t := (p_req->>'start')::int; pro := coalesce(p_req->>'pro', ''); du := least(240, greatest(10, coalesce((p_req->>'dur')::int, 30)));
  ph := regexp_replace(coalesce(p_req->>'phone', ''), '\D', '', 'g'); dn := regexp_replace(coalesce(p_req->>'dni', ''), '\D', '', 'g');
  if length(coalesce(p_req->>'first', '')) < 2 or length(coalesce(p_req->>'last', '')) < 2 or (length(dn) < 6 and length(ph) < 8) then
    return jsonb_build_object('ok', false, 'msg', 'Poné nombre y apellido, y el DNI o el celular.');
  end if;
  if d is null or d !~ '^\d{4}-\d\d-\d\d$' or t is null or t < 0 or t > 1439 then return jsonb_build_object('ok', false, 'msg', 'Revisá la fecha y la hora.'); end if;
  if d < to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') then return jsonb_build_object('ok', false, 'msg', 'Esa fecha ya pasó.'); end if;
  ocode := 'OV-' || (select string_agg(substr(al, 1 + floor(random() * length(al))::int, 1), '') from generate_series(1, 4));
  insert into public.ov_booking_req (owner, code, data) values (b.owner, ocode, jsonb_strip_nulls(jsonb_build_object(
    'type', k, 'date', d, 'start', t, 'pro', pro, 'dur', du, 'src', 'centro', 'over', case when coalesce(p_over, false) then true else null end,
    'first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60), 'dni', left(dn, 12), 'phone', left(ph, 20),
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'note', left(coalesce(p_req->>'note', ''), 300))));
  -- se saca ese horario (y los que se pisan) de lo que ve el turnero público
  ky := case when b.data ? 'cslots' then 'cslots' else 'slots' end;
  update public.ov_booking set data = jsonb_set(data, array[ky], (
    select coalesce(jsonb_object_agg(kk, (
      select coalesce(jsonb_object_agg(dd, (
        select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
        where not (dd = d and (pro = '' or s->>0 = pro) and (s->>1)::int < t + du and t < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
      from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
    from jsonb_each(coalesce(data->ky, '{}'::jsonb)) as x1(kk, v1)))
  where owner = b.owner and data ? ky;
  if length(dn) >= 6 then
    insert into public.ov_center_pat (center, dni, data, by_member) values (c.owner, dn, jsonb_strip_nulls(jsonb_build_object('first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60),
        'phone', left(ph, 20), 'email', nullif(left(p_req->>'email', 120), ''), 'cov', nullif(left(p_req->>'cov', 60), ''))), l.member)
    on conflict (center, dni) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'code', ocode);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cag_book(text, jsonb, boolean) from public, anon;
grant execute on function public.ov_cag_book(text, jsonb, boolean) to authenticated;
