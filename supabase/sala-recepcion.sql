-- 1.151: SalaVoz del centro. La secretaría ve la sala de espera y llama a los pacientes; el tótem reconoce por DNI a los pacientes
-- de cada odontólogo y, si no encuentra el turno, avisa en recepción. Se puede volver a correr sin problema.

alter table public.ov_sala_item add column if not exists desk boolean not null default false;   -- llamó recepción y la app del odontólogo no lo sabe todavía

-- datos de un paciente del centro por documento: su directorio y, si no está, las fichas de sus odontólogos
create or replace function public.ov_sala_center_pat(c uuid, dn text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p jsonb;
begin
  if length(dn) < 6 or not exists (select 1 from public.ov_center where owner = c) then return null; end if;
  select cp.data into p from public.ov_center_pat cp where cp.center = c and cp.dni = dn;
  if p is null then
    select pa.x into p from public.ov_center_link l join public.ov_records rp on rp.owner = l.member and rp.k = 'pats'
      cross join lateral jsonb_array_elements(case when jsonb_typeof(rp.v) = 'array' then rp.v else '[]'::jsonb end) pa(x)
     where l.center = c and l.status = 'activo' and regexp_replace(coalesce(pa.x->>'dni', ''), '\D', '', 'g') = dn limit 1;
  end if;
  return p;
end $$;
revoke all on function public.ov_sala_center_pat(uuid, text) from public, anon, authenticated;

-- la sala del centro, para la secretaría y la administración: quién espera y a quién se llamó
create or replace function public.ov_sala_room() returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss(); L jsonb;
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
  desde timestamptz := date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
begin
  if o is null or not public.ov_sala_on(o) or not exists (select 1 from public.ov_center where owner = o) then return jsonb_build_object('ok', false); end if;
  -- lo que figura «Llegó» en la agenda del centro (o lo acaba de marcar la secretaría) también va a la sala y al televisor
  with ag as (
    select a.member, l.name, l.room, r.x
      from public.ov_center_agenda a
      join public.ov_center_link l on l.member = a.member and l.center = o and l.status = 'activo'
      cross join lateral jsonb_array_elements(a.rows) r(x)
     where a.center = o and a.day = hoy and coalesce(r.x->>'i', '') <> '' and left(r.x->>'i', 1) <> '~' and coalesce(r.x->>'t', '') ~ '^\d+$'
       and coalesce(r.x->>'s', '') not in ('en-atencion', 'atendido', 'ausente', 'cancelado')
       and (r.x->>'s' = 'llego' or exists (select 1 from public.ov_center_agenda_acts q
             where q.member = a.member and q.appt = r.x->>'i' and q.act = 'estado' and q.status = 'pendiente' and q.data->>'st' = 'llego'))
  )
  insert into public.ov_sala_item (owner, k, dni, first, ini, start, pro, st, arr, arr_at, room, applied, member)
  select o, left(ag.member::text, 8) || '~' || (ag.x->>'i'), '', left(split_part(trim(coalesce(ag.x->>'n', '')), ' ', 1), 30),
         case when trim(coalesce(ag.x->>'n', '')) ~ ' ' then upper(left(regexp_replace(trim(ag.x->>'n'), '^.*\s', ''), 1)) || '.' else '' end,
         (ag.x->>'t')::int, left(ag.name, 40), 'llego', coalesce(nullif(ag.x->>'a', ''), to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI')), now(), left(ag.room, 30), false, ag.member
    from ag
  on conflict (owner, k) do update set st = 'llego', arr = coalesce(public.ov_sala_item.arr, excluded.arr), arr_at = coalesce(public.ov_sala_item.arr_at, now()), applied = false, upd = now()
    where public.ov_sala_item.st in ('pendiente', 'confirmado') and public.ov_sala_item.called is null;

  select coalesce(jsonb_agg(jsonb_build_object('k', i.k, 'st', i.st, 'start', i.start, 'pro', i.pro, 'room', i.room, 'arr', i.arr, 'sc', i.called is not null,
           'aviso', i.k like 'aviso-%', 'dni', case when i.k like 'aviso-%' then i.dni end,
           'name', coalesce((select r.x->>'n' from public.ov_center_agenda a cross join lateral jsonb_array_elements(a.rows) r(x)
                              where a.center = o and a.member = i.member and a.day = hoy and r.x->>'i' = substr(i.k, 10) limit 1),
                            trim(coalesce(i.first, '') || ' ' || coalesce(i.ini, '')))) order by i.arr_at nulls last, i.start), '[]'::jsonb) into L
    from public.ov_sala_item i
   where i.owner = o and i.upd >= desde
     and (i.member is null or i.member = o or exists (select 1 from public.ov_center_link l where l.center = o and l.member = i.member and l.status = 'activo'))
     and (i.st = 'llego' or (i.st = 'en-atencion' and i.called is not null and i.called > now() - interval '6 hours'));
  return jsonb_build_object('ok', true, 'items', L);
end $$;
revoke all on function public.ov_sala_room() from public, anon;
grant execute on function public.ov_sala_room() to authenticated;

-- recepción llama al paciente: sale en el televisor y se le avisa a la app del odontólogo
create or replace function public.ov_sala_room_call(p_k text, p_room text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss(); e public.ov_sala_item;
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
begin
  if o is null or not public.ov_sala_on(o) or not exists (select 1 from public.ov_center where owner = o) then return false; end if;
  update public.ov_sala_item set st = 'en-atencion', called = now(), room = left(coalesce(nullif(trim(p_room), ''), room), 30), applied = true,
         desk = (member is not null and member <> o), upd = now()
   where owner = o and k = p_k returning * into e;
  if e.k is null then return false; end if;
  if e.member is not null and e.member <> o then
    update public.ov_center_agenda a set rows = (select coalesce(jsonb_agg(case when r.x->>'i' = substr(e.k, 10) then r.x || jsonb_build_object('s', 'en-atencion') else r.x end order by r.n), '[]'::jsonb)
        from jsonb_array_elements(a.rows) with ordinality r(x, n))
     where a.center = o and a.member = e.member and a.day = hoy;
  end if;
  return true;
end $$;
revoke all on function public.ov_sala_room_call(text, text) from public, anon;
grant execute on function public.ov_sala_room_call(text, text) to authenticated;

-- recepción saca de la lista un aviso sin turno, cuando ya lo atendió
create or replace function public.ov_sala_room_del(p_k text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_sala_boss(); n int;
begin
  if o is null or coalesce(p_k, '') not like 'aviso-%' then return false; end if;
  delete from public.ov_sala_item where owner = o and k = p_k;
  get diagnostics n = row_count; return n > 0;
end $$;
revoke all on function public.ov_sala_room_del(text) from public, anon;
grant execute on function public.ov_sala_room_del(text) to authenticated;

-- el tótem no encontró el turno: el paciente avisa en recepción que está
create or replace function public.ov_sala_here(p_token text, p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; dn text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int; p jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) or not exists (select 1 from public.ov_center where owner = d.owner) then return jsonb_build_object('ok', false, 'msg', 'Avisá en recepción.'); end if;
  if length(dn) < 6 or length(dn) > 9 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu número de documento completo.'); end if;
  select count(*) into n from public.ov_sala_fail where token = d.token and at > now() - interval '10 minutes';
  if n >= 25 then return jsonb_build_object('ok', false, 'msg', 'Demasiados intentos. Avisá en recepción.'); end if;
  p := public.ov_sala_center_pat(d.owner, dn);
  insert into public.ov_sala_item (owner, k, dni, first, ini, st, arr, arr_at, applied, member)
  values (d.owner, 'aviso-' || dn, dn, coalesce(nullif(left(split_part(trim(coalesce(p->>'first', '')), ' ', 1), 30), ''), 'Paciente'),
          case when coalesce(p->>'last', '') <> '' then upper(left(trim(p->>'last'), 1)) || '.' else '' end,
          'llego', to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI'), now(), true, d.owner)
  on conflict (owner, k) do update set st = 'llego', arr = excluded.arr, arr_at = now(), called = null, upd = now();
  insert into public.ov_sala_fail (token) values (d.token);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ov_sala_here(text, text) from public;
grant execute on function public.ov_sala_here(text, text) to anon, authenticated;

create or replace function public.ov_sala_center_fill(c uuid, v text) returns void
language plpgsql security definer set search_path = public as $$
declare hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); p jsonb; n1 text; n2 text; ph text; dn text := v;
begin
  if not exists (select 1 from public.ov_center where owner = c) then return; end if;
  -- 0) por documento, en las fichas de cada odontólogo del centro: no depende del nombre ni de que tenga la app abierta
  insert into public.ov_sala_item (owner, k, dni, first, ini, start, pro, st, arr, room, applied, member)
  select c, left(l.member::text, 8) || '~' || (tu.x->>'id'), dn, left(split_part(trim(coalesce(pa.x->>'first', '')), ' ', 1), 30),
         case when coalesce(pa.x->>'last', '') <> '' then upper(left(trim(pa.x->>'last'), 1)) || '.' else '' end,
         (tu.x->>'start')::int, left(l.name, 40),
         case when tu.x->>'status' in ('confirmado', 'llego', 'en-atencion') then tu.x->>'status' else 'pendiente' end, nullif(tu.x->>'arr', ''), left(l.room, 30), true, l.member
    from public.ov_center_link l
    join public.ov_records rp on rp.owner = l.member and rp.k = 'pats'
    cross join lateral jsonb_array_elements(case when jsonb_typeof(rp.v) = 'array' then rp.v else '[]'::jsonb end) pa(x)
    join public.ov_records rd on rd.owner = l.member and rd.k = 'day:' || hoy
    cross join lateral jsonb_array_elements(case when jsonb_typeof(rd.v) = 'array' then rd.v else '[]'::jsonb end) tu(x)
   where l.center = c and l.status = 'activo' and regexp_replace(coalesce(pa.x->>'dni', ''), '\D', '', 'g') = dn
     and tu.x->>'pid' = pa.x->>'id' and coalesce(tu.x->>'id', '') <> '' and coalesce(tu.x->>'start', '') ~ '^\d+$' and coalesce(tu.x->>'type', '') <> 'block'
     and coalesce(tu.x->>'status', 'pendiente') in ('pendiente', 'confirmado', 'llego', 'en-atencion')
     -- solo lo que es del centro: su consultorio, sin consultorio anotado, o dado por el centro
     and (coalesce(tu.x->>'loc', '') in ('', coalesce((select g.v->>'centroLoc' from public.ov_records g where g.owner = l.member and g.k = 'cfg'), ''))
          or exists (select 1 from public.ov_booking_req q where q.owner = l.member and q.code = tu.x->>'code' and q.data->>'src' = 'centro'))
     and not exists (select 1 from public.ov_sala_item i where i.owner = c and i.dni = dn and i.member = l.member and i.start = (tu.x->>'start')::int)
  on conflict (owner, k) do update set dni = excluded.dni where public.ov_sala_item.dni = '';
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
revoke all on function public.ov_sala_center_fill(uuid, text) from public, anon, authenticated;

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
    from public.ov_sala_item i where i.owner = d.owner and i.dni = v and i.k not like 'aviso-%' and i.st in ('pendiente', 'confirmado', 'llego', 'en-atencion');
  if jsonb_array_length(L) = 0 then insert into public.ov_sala_fail (token) values (d.token); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  return jsonb_build_object('ok', true, 'items', L, 'desk', exists (select 1 from public.ov_center ce where ce.owner = d.owner), 'acc', (select o.version from public.ov_sala_ok o where o.owner = d.owner and o.dni = v));
end $$;
revoke all on function public.ov_sala_find(text, text) from public;
grant execute on function public.ov_sala_find(text, text) to anon, authenticated;

create or replace function public.ov_sala_pat_find(p_token text, p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int; r public.ov_sala_pat; p jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if length(v) < 6 or length(v) > 9 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu número de documento completo.'); end if;
  select count(*) into n from public.ov_sala_fail where token = d.token and at > now() - interval '10 minutes';
  if n >= 25 then return jsonb_build_object('ok', false, 'msg', 'Demasiados intentos. Avisá en el consultorio.'); end if;
  select * into r from public.ov_sala_pat where owner = d.owner and dni = v;
  if not found then
    p := public.ov_sala_center_pat(d.owner, v);
    if p is not null then return jsonb_build_object('ok', true, 'found', true, 'first', p->>'first', 'last', p->>'last', 'cov', p->>'cov'); end if;
    insert into public.ov_sala_fail (token) values (d.token);
    return jsonb_build_object('ok', true, 'found', false);
  end if;
  return jsonb_build_object('ok', true, 'found', true, 'first', r.first, 'last', r.last, 'cov', r.cov);
end $$;
revoke all on function public.ov_sala_pat_find(text, text) from public;
grant execute on function public.ov_sala_pat_find(text, text) to anon, authenticated;

create or replace function public.ov_sala_sync(p_list jsonb, p_cfg jsonb default null, p_dest text default 'auto') returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); so uuid; m uuid; pre text := ''; x jsonb; e public.ov_sala_item; kk text; stn text; keep text[] := '{}'; arrived jsonb; accs jsonb; llam jsonb;
begin
  if o is null then return jsonb_build_object('ok', false, 'off', true); end if;
  so := public.ov_sala_target(o, coalesce(p_dest, 'auto'));
  if so is null or not public.ov_sala_on(so) then return jsonb_build_object('ok', false, 'off', true); end if;
  if so <> o then m := o; pre := left(o::text, 8) || '~'; end if;            -- modo centro: mis turnos van a la sala del centro
  if so = o and p_cfg is not null and jsonb_typeof(p_cfg) = 'object' and length(p_cfg::text) < 6000 then
    insert into public.ov_sala_cfg (owner, cfg) values (o, p_cfg) on conflict (owner) do update set cfg = excluded.cfg, upd = now();
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('k', substr(i.k, length(pre) + 1), 'sc', i.called is not null)), '[]'::jsonb) into llam
    from public.ov_sala_item i where i.owner = so and i.member is not distinct from m and i.desk;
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
        if e.desk then
          stn := 'en-atencion';                             -- lo llamó recepción y esta app todavía no lo sabe
        elsif e.applied = false and e.st = 'llego' and stn in ('pendiente', 'confirmado') then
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
  update public.ov_sala_item set desk = false where owner = so and member is not distinct from m and desk;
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
  return jsonb_build_object('ok', true, 'arrived', arrived, 'acc', accs, 'called', llam);
end $$;
revoke all on function public.ov_sala_sync(jsonb, jsonb, text) from public, anon;
grant execute on function public.ov_sala_sync(jsonb, jsonb, text) to authenticated;
