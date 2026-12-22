-- Mudanza al Centro en red: los turnos de otro sistema que son de un odontólogo vinculado le llegan a su agenda, en tanda.
-- Correr una sola vez en Supabase › SQL Editor (se puede volver a correr sin problema). Va después de centro-turno.sql y webpush.sql.

-- si falta un paso anterior, se frena acá y no cambia nada
do $$ begin
  if to_regclass('public.ov_wpush_subs') is null then raise exception 'Primero corré supabase/webpush.sql y después este archivo.'; end if;
  if to_regclass('public.ov_center_agenda') is null then raise exception 'Primero corré supabase/centro-agenda.sql y después este archivo.'; end if;
end $$;

-- 1) los turnos de la mudanza no mandan un aviso al celular por cada uno
create or replace function public.ov_push_enq_booking() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.data->>'src', '') = 'mudanza' then return new; end if;
  if exists (select 1 from public.ov_push_tokens t where t.owner = new.owner)
     or exists (select 1 from public.ov_wpush_subs w where w.owner = new.owner) then
    insert into public.ov_push_q (owner, k, new_v) values (new.owner, 'booking', new.data);
    perform public.ov_push_wake();
  end if;
  return new;
end $$;

-- 2) el odontólogo baja los pedidos de a 200 (con más de 1.000 juntos el servidor cortaba la respuesta y se perdían)
create or replace function public.ov_booking_claim() returns setof public.ov_booking_req
language sql security definer set search_path = public as $$
  update public.ov_booking_req set status = 'cargado'
   where id in (select id from public.ov_booking_req where owner = public.ov_owner() and status = 'nuevo'
                order by created_at, id limit 200 for update skip locked)
  returning *;
$$;

-- 3) carga en tanda, solo para la secretaría o la administración del centro. No duplica si se vuelve a mandar.
create or replace function public.ov_cag_import(p_h text, p_list jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cw uuid := public.ov_cag_who(); c public.ov_center; l public.ov_center_link; x jsonb;
  d text; t int; du int; fn text; ln text; nm text; dn text; ph text; ocode text; ky text;
  n int := 0; dup int := 0; bad int := 0; done jsonb := '[]'::jsonb;
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
  al constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if cw is null then return jsonb_build_object('ok', false, 'msg', 'Solo la secretaría o la administración del centro puede cargar turnos.'); end if;
  select * into c from public.ov_center where owner = cw;
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este centro no está disponible.'); end if;
  select ll.* into l from public.ov_center_link ll where ll.center = c.owner and ll.status = 'activo' and public.ov_cbook_handle(ll.member, c.code) = coalesce(p_h, '');
  if not found then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo ya no está disponible.'); end if;
  if p_list is null or jsonb_typeof(p_list) <> 'array' or jsonb_array_length(p_list) > 500 then return jsonb_build_object('ok', false, 'msg', 'La tanda de turnos no es válida.'); end if;
  for x in select value from jsonb_array_elements(p_list) loop
    d := x->>'date';
    if d is null or d !~ '^\d{4}-\d\d-\d\d$' or d < hoy or coalesce(x->>'start', '') !~ '^\d{1,4}$' then bad := bad + 1; continue; end if;
    t := (x->>'start')::int;
    du := case when coalesce(x->>'dur', '') ~ '^\d{1,3}$' then least(240, greatest(10, (x->>'dur')::int)) else 30 end;
    fn := left(trim(coalesce(x->>'first', '')), 60); ln := left(trim(coalesce(x->>'last', '')), 60); nm := lower(trim(fn || ' ' || ln));
    if t > 1439 or nm = '' then bad := bad + 1; continue; end if;
    if exists (select 1 from public.ov_booking_req r where r.owner = l.member and r.status in ('nuevo', 'cargado') and r.data->>'date' = d and r.data->>'start' = t::text
                 and lower(trim(coalesce(r.data->>'first', '') || ' ' || coalesce(r.data->>'last', ''))) = nm)
       or exists (select 1 from public.ov_center_agenda a, jsonb_array_elements(a.rows) q where a.center = c.owner and a.member = l.member and a.day = d
                 and q->>'t' = t::text and lower(trim(coalesce(q->>'n', ''))) = nm)
    then dup := dup + 1; continue; end if;
    dn := left(regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'), 12); ph := left(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 20);
    ocode := 'OV-' || (select string_agg(substr(al, 1 + floor(random() * length(al))::int, 1), '') from generate_series(1, 6));
    -- con fecha de hace dos días: así no cuenta para el tope de pedidos diarios del turnero público
    insert into public.ov_booking_req (owner, code, created_at, data) values (l.member, ocode, now() - interval '2 days', jsonb_strip_nulls(jsonb_build_object(
      'type', 'otro', 'date', d, 'start', t, 'pro', '', 'dur', du, 'src', 'mudanza', 'first', fn, 'last', ln, 'dni', dn, 'phone', ph,
      'email', left(coalesce(x->>'email', ''), 120), 'cov', left(coalesce(x->>'cov', ''), 60), 'note', left(coalesce(x->>'note', ''), 300))));
    if length(dn) >= 6 then
      insert into public.ov_center_pat (center, dni, data, by_member) values (c.owner, dn, jsonb_strip_nulls(jsonb_build_object('first', fn, 'last', ln,
          'phone', nullif(ph, ''), 'email', nullif(left(x->>'email', 120), ''), 'cov', nullif(left(x->>'cov', 60), ''))), l.member)
      on conflict (center, dni) do nothing;
    end if;
    done := done || jsonb_build_object('d', d, 't', t, 'du', du);
    n := n + 1;
  end loop;
  -- esos horarios dejan de ofrecerse en el turnero público (propio y del centro) sin esperar a que el odontólogo abra la app
  if n > 0 then
    foreach ky in array array['slots', 'cslots'] loop
      update public.ov_booking set data = jsonb_set(data, array[ky], (
        select coalesce(jsonb_object_agg(kk, (
          select coalesce(jsonb_object_agg(dd, (
            select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
            where not exists (select 1 from jsonb_array_elements(done) q where q->>'d' = dd
              and (s->>1)::int < (q->>'t')::int + (q->>'du')::int and (q->>'t')::int < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
          from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
        from jsonb_each(coalesce(data->ky, '{}'::jsonb)) as x1(kk, v1)))
      where owner = l.member and data ? ky;
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'n', n, 'dup', dup, 'bad', bad);
end $$;
revoke all on function public.ov_cag_import(text, jsonb) from public, anon;
grant execute on function public.ov_cag_import(text, jsonb) to authenticated;
