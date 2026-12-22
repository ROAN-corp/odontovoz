-- 1.149: SalaVoz del centro. El tótem encuentra los turnos de TODOS los odontólogos del centro, tengan o no la app abierta.
-- Se puede volver a correr sin problema.

-- nombre comparable: sin mayúsculas, tildes ni espacios de más
create or replace function public.ov_norm(t text) returns text
language sql immutable as $$
  select trim(regexp_replace(translate(lower(coalesce(t, '')), 'áàäâéèëêíìïîóòöôúùüûñ', 'aaaaeeeeiiiioooouuuun'), '\s+', ' ', 'g'))
$$;

-- el centro pone en su sala los turnos de HOY de ese documento, aunque el odontólogo no tenga la app abierta
/* ov_sala_center_fill solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_center_fill') then execute $fn$
create or replace function public.ov_sala_center_fill(c uuid, v text) returns void
language plpgsql security definer set search_path = public as $$
declare hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); p jsonb; n1 text; n2 text; ph text;
begin
  if not exists (select 1 from public.ov_center where owner = c) then return; end if;
  -- 1) turnos que el centro acaba de dar y el odontólogo todavía no bajó (traen el documento)
  insert into public.ov_sala_item (owner, k, dni, first, ini, start, pro, st, room, applied, member)
  select c, left(q.owner::text, 8) || '~' || q.code, v, left(split_part(trim(coalesce(q.data->>'first', '')), ' ', 1), 30),
         case when coalesce(q.data->>'last', '') <> '' then upper(left(trim(q.data->>'last'), 1)) || '.' else '' end,
         (q.data->>'start')::int, left(l.name, 40), 'pendiente', left(l.room, 30), true, q.owner
    from public.ov_booking_req q join public.ov_center_link l on l.member = q.owner and l.center = c and l.status = 'activo'
   where q.status = 'nuevo' and q.data->>'date' = hoy and regexp_replace(coalesce(q.data->>'dni', ''), '\D', '', 'g') = v
     and not exists (select 1 from public.ov_sala_item i where i.owner = c and i.dni = v and i.member = q.owner and i.start = (q.data->>'start')::int)
  on conflict (owner, k) do nothing;
  -- 2) turnos de la agenda del centro (no llevan documento: se reconocen por la ficha del paciente en el centro, nombre y celular)
  select data into p from public.ov_center_pat where center = c and dni = v;
  if p is null then return; end if;
  n1 := public.ov_norm(coalesce(p->>'first', '') || ' ' || coalesce(p->>'last', ''));
  n2 := public.ov_norm(coalesce(p->>'last', '') || ' ' || coalesce(p->>'first', ''));
  ph := right(regexp_replace(coalesce(p->>'phone', ''), '\D', '', 'g'), 8);
  if position(' ' in n1) = 0 then return; end if;                 -- sin nombre y apellido no se adivina
  insert into public.ov_sala_item (owner, k, dni, first, ini, start, pro, st, arr, room, applied, member)
  select c, left(a.member::text, 8) || '~' || (r->>'i'), v, left(split_part(trim(coalesce(p->>'first', '')), ' ', 1), 30),
         case when coalesce(p->>'last', '') <> '' then upper(left(trim(p->>'last'), 1)) || '.' else '' end,
         (r->>'t')::int, left(l.name, 40), coalesce(nullif(r->>'s', ''), 'pendiente'), nullif(r->>'a', ''), left(l.room, 30), true, a.member
    from public.ov_center_agenda a join public.ov_center_link l on l.member = a.member and l.center = c and l.status = 'activo',
         jsonb_array_elements(a.rows) r
   where a.center = c and a.day = hoy and coalesce(nullif(r->>'s', ''), 'pendiente') in ('pendiente', 'confirmado', 'llego', 'en-atencion')
     and coalesce(r->>'i', '') <> '' and left(r->>'i', 1) <> '~' and public.ov_norm(r->>'n') in (n1, n2)
     and (length(ph) < 8 or length(regexp_replace(coalesce(r->>'p', ''), '\D', '', 'g')) < 8 or right(regexp_replace(r->>'p', '\D', '', 'g'), 8) = ph)
     and not exists (select 1 from public.ov_sala_item i where i.owner = c and i.dni = v and i.member = a.member and i.start = (r->>'t')::int)
  on conflict (owner, k) do update set dni = excluded.dni where public.ov_sala_item.dni = '';
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_center_fill(uuid, text) from public, anon, authenticated;

/* ov_sala_find solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_find') then execute $fn$
create or replace function public.ov_sala_find(p_token text, p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int; L jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if length(v) < 6 or length(v) > 9 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu número de documento completo.'); end if;
  select count(*) into n from public.ov_sala_fail where token = d.token and at > now() - interval '10 minutes';
  if n >= 25 then return jsonb_build_object('ok', false, 'msg', 'Demasiados intentos. Avisá en recepción.'); end if;
  delete from public.ov_sala_item where owner = d.owner and upd < date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';   -- lo de ayer no cuenta
  perform public.ov_sala_center_fill(d.owner, v);
  select coalesce(jsonb_agg(jsonb_build_object('k', i.k, 'first', i.first, 'ini', i.ini, 'start', i.start, 'pro', i.pro, 'st', i.st, 'arr', i.arr) order by i.start), '[]'::jsonb) into L
    from public.ov_sala_item i where i.owner = d.owner and i.dni = v and i.st in ('pendiente', 'confirmado', 'llego', 'en-atencion');
  if jsonb_array_length(L) = 0 then insert into public.ov_sala_fail (token) values (d.token); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  return jsonb_build_object('ok', true, 'items', L, 'acc', (select o.version from public.ov_sala_ok o where o.owner = d.owner and o.dni = v));
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_find(text, text) from public;
grant execute on function public.ov_sala_find(text, text) to anon, authenticated;

create or replace function public.ov_sala_arrive(p_token text, p_dni text, p_k text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); i public.ov_sala_item; hh text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI');
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  select * into i from public.ov_sala_item where owner = d.owner and k = coalesce(p_k, '') and dni = v and length(v) >= 6;
  if not found then
    insert into public.ov_sala_fail (token) values (d.token);
    return jsonb_build_object('ok', false, 'msg', 'No encontramos ese turno. Avisá en recepción.');
  end if;
  if i.st in ('pendiente', 'confirmado') then
    update public.ov_sala_item set st = 'llego', arr = hh, arr_at = now(), applied = false, upd = now() where owner = i.owner and k = i.k;
    if i.member is not null then   -- en el centro: la secretaría lo ve llegar aunque el odontólogo no tenga la app abierta
      update public.ov_center_agenda a set rows = (select coalesce(jsonb_agg(case when r.x->>'i' = substr(i.k, 10) then r.x || jsonb_build_object('s', 'llego', 'a', hh) else r.x end order by r.n), '[]'::jsonb)
          from jsonb_array_elements(a.rows) with ordinality r(x, n))
       where a.center = i.owner and a.member = i.member and a.day = to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
    end if;
    return jsonb_build_object('ok', true, 'arr', hh);
  end if;
  return jsonb_build_object('ok', true, 'already', true, 'st', i.st, 'arr', i.arr);
end $$;
revoke all on function public.ov_sala_arrive(text, text, text) from public;
grant execute on function public.ov_sala_arrive(text, text, text) to anon, authenticated;

/* ov_sala_sync solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_sync') then execute $fn$
create or replace function public.ov_sala_sync(p_list jsonb, p_cfg jsonb default null, p_dest text default 'auto') returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); so uuid; m uuid; pre text := ''; x jsonb; e public.ov_sala_item; kk text; stn text; keep text[] := '{}'; arrived jsonb; accs jsonb;
begin
  if o is null then return jsonb_build_object('ok', false, 'off', true); end if;
  so := public.ov_sala_target(o, coalesce(p_dest, 'auto'));
  if so is null or not public.ov_sala_on(so) then return jsonb_build_object('ok', false, 'off', true); end if;
  if so <> o then m := o; pre := left(o::text, 8) || '~'; end if;            -- modo centro: mis turnos van a la sala del centro
  if so = o and p_cfg is not null and jsonb_typeof(p_cfg) = 'object' and length(p_cfg::text) < 6000 then
    insert into public.ov_sala_cfg (owner, cfg) values (o, p_cfg) on conflict (owner) do update set cfg = excluded.cfg, upd = now();
  end if;
  if p_list is not null and jsonb_typeof(p_list) = 'array' then
    for x in select v from jsonb_array_elements(p_list) v limit 400 loop
      kk := left(coalesce(x->>'k', ''), 50); continue when kk = ''; kk := pre || kk;
      stn := case when x->>'st' in ('pendiente', 'confirmado', 'llego', 'en-atencion', 'atendido', 'ausente') then x->>'st' else 'pendiente' end;
      keep := array_append(keep, kk);
      select * into e from public.ov_sala_item where owner = so and k = kk;
      if not found then
        -- llegó por el tótem mientras el turno todavía figuraba con otro número (recién dado por el centro): no se pierde la llegada
        delete from public.ov_sala_item where owner = so and member is not distinct from m and applied = false and st = 'llego' and dni <> ''
           and dni = regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g') and start = nullif(x->>'start', '')::int and stn in ('pendiente', 'confirmado')
        returning * into e;
        insert into public.ov_sala_item (owner, k, dni, first, ini, start, pro, st, arr, arr_at, room, applied, member)
        values (so, kk, regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'), left(x->>'first', 30), left(x->>'ini', 30), nullif(x->>'start', '')::int, left(x->>'pro', 40),
                case when e.k is not null then 'llego' else stn end, coalesce(e.arr, left(x->>'arr', 5)),
                case when e.k is not null or stn in ('llego', 'en-atencion') then now() end, left(x->>'room', 30), e.k is null, m);
      else
        if e.applied = false and e.st = 'llego' and stn in ('pendiente', 'confirmado') then
          stn := 'llego';                                   -- llegada del tótem que la app todavía no aplicó
        elsif e.called is not null and e.called > now() - interval '60 seconds' and stn = 'llego' then
          stn := 'en-atencion';                             -- se acaba de llamar y la app todavía no lo sabe
        end if;
        update public.ov_sala_item set
          dni = coalesce(nullif(regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'), ''), dni), first = left(x->>'first', 30), ini = left(x->>'ini', 30), start = nullif(x->>'start', '')::int, pro = left(x->>'pro', 40),
          st = stn,
          arr = case when stn in ('pendiente', 'confirmado') then null else coalesce(nullif(left(x->>'arr', 5), ''), arr) end,
          arr_at = case when stn in ('pendiente', 'confirmado') then null when arr_at is null then now() else arr_at end,
          called = case when stn = 'en-atencion' then called else null end,
          room = coalesce(nullif(left(x->>'room', 30), ''), room),
          member = m,
          upd = now()
         where owner = so and k = kk;
      end if;
    end loop;
    delete from public.ov_sala_item where owner = so and member is not distinct from m and not (k = any (keep));
  end if;
  delete from public.ov_sala_fail where at < now() - interval '1 day';
  with t as (update public.ov_sala_item set applied = true where owner = so and member is not distinct from m and applied = false and st = 'llego' returning k, arr)
    select coalesce(jsonb_agg(jsonb_build_object('k', case when m is null then t.k else substr(t.k, length(pre) + 1) end, 'arr', t.arr)), '[]'::jsonb) into arrived from t;
  if m is null then
    with a as (update public.ov_sala_ok set reported = true where owner = so and not reported returning dni, version, at)
      select coalesce(jsonb_agg(jsonb_build_object('dni', a.dni, 'v', a.version, 'at', a.at)), '[]'::jsonb) into accs from a;
  else      -- en un centro cada odontólogo recibe las aceptaciones de SUS pacientes (sin marcarlas: las pueden necesitar varios)
    select coalesce(jsonb_agg(jsonb_build_object('dni', k.dni, 'v', k.version, 'at', k.at)), '[]'::jsonb) into accs
      from public.ov_sala_ok k where k.owner = so and k.at > now() - interval '3 days' and exists (select 1 from public.ov_sala_item i where i.owner = so and i.member = m and i.dni = k.dni);
  end if;
  return jsonb_build_object('ok', true, 'arrived', arrived, 'acc', accs);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_sync(jsonb, jsonb, text) from public, anon;
grant execute on function public.ov_sala_sync(jsonb, jsonb, text) to authenticated;
