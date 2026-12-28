set lock_timeout = '8s';
-- 1.166: obra social elegida de una lista (la del centro y sus odontólogos) y número de afiliado al cargar un paciente
-- (turnero del centro, secretaría y «Pacientes»), para que salga solo en la ficha impresa. Se puede volver a correr.
-- completa lo que falta de la obra social y el número de afiliado, sin pisar lo que ya está cargado
create or replace function public.ov_cpat_fill(a jsonb, b jsonb) returns jsonb
language sql immutable as $$
  select coalesce(a, '{}'::jsonb)
    || case when coalesce(a->>'cov', '') in ('', 'Particular') and coalesce(b->>'cov', '') not in ('', 'Particular')
            then jsonb_build_object('cov', b->>'cov') else '{}'::jsonb end
    || case when coalesce(a->>'afil', '') = '' and coalesce(b->>'afil', '') <> ''
              and (coalesce(a->>'cov', '') in ('', 'Particular') or lower(a->>'cov') = lower(coalesce(b->>'cov', '')))
            then jsonb_build_object('afil', b->>'afil') else '{}'::jsonb end
$$;
revoke all on function public.ov_cpat_fill(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.ov_center_profile_set(p_name text, p_profile jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); p jsonb := '{}'::jsonb; k text; v text; lg text;
begin
  if cb is null or not public.ov_center_on(cb) then raise exception 'Solo para quienes administran el centro'; end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then p_profile := '{}'::jsonb; end if;
  foreach k in array array['phone', 'wa', 'email', 'address', 'web', 'welcome', 'hours', 'color'] loop
    v := trim(coalesce(p_profile->>k, ''));
    if v <> '' then p := p || jsonb_build_object(k, left(v, case when k in ('welcome', 'hours') then 400 else 120 end)); end if;
  end loop;
  if (p->>'color') is not null and (p->>'color') !~ '^#[0-9a-fA-F]{6}$' then p := p - 'color'; end if;
  lg := coalesce(p_profile->>'logo', '');
  if lg <> '' and lg ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' and length(lg) <= 240000 then p := p || jsonb_build_object('logo', lg); end if;
  -- obras sociales con las que trabaja el centro; si la app que guarda es vieja y no las manda, quedan las que había
  if jsonb_typeof(p_profile->'os') = 'array' then
    p := p || jsonb_build_object('os', coalesce((select jsonb_agg(distinct left(trim(z.s), 40)) from (select jsonb_array_elements_text(p_profile->'os') as s limit 80) z where trim(z.s) <> ''), '[]'::jsonb));
  else
    p := p || coalesce((select jsonb_build_object('os', o.profile->'os') from public.ov_center o where o.owner = cb and o.profile ? 'os'), '{}'::jsonb);
  end if;
  update public.ov_center set name = coalesce(nullif(left(trim(coalesce(p_name, '')), 80), ''), name), profile = p where owner = cb;
  return found;
end $$;
revoke all on function public.ov_center_profile_set(text, jsonb) from public, anon;
grant execute on function public.ov_center_profile_set(text, jsonb) to authenticated;

create or replace function public.ov_cbook_request(p_code text, p_h text, p_req jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.ov_center; src record; b public.ov_booking; k text; d text; t int; pro text; ok boolean; ocode text; ph text; dn text; n int; ky text; du int;
  al constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  select * into src from public.ov_cbook_src(c.owner, c.code) x where x.h = coalesce(p_h, '') limit 1;
  if not found then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo ya no está disponible.'); end if;
  select * into b from public.ov_booking where owner = src.member and enabled for update;
  if not found or not public.ov_is_active(b.owner) then return jsonb_build_object('ok', false, 'msg', 'Ese odontólogo ya no está disponible.'); end if;
  ky := src.ky;                                       -- «cslots» (consultorio del centro) o «slots»
  k := p_req->>'type'; d := p_req->>'date'; t := (p_req->>'start')::int; pro := coalesce(src.only_pro, p_req->>'pro'); du := coalesce((p_req->>'dur')::int, 30);
  ph := regexp_replace(coalesce(p_req->>'phone', ''), '\D', '', 'g'); dn := regexp_replace(coalesce(p_req->>'dni', ''), '\D', '', 'g');
  if length(coalesce(p_req->>'first', '')) < 2 or length(coalesce(p_req->>'last', '')) < 2 or length(dn) < 6 or length(ph) < 8 then
    return jsonb_build_object('ok', false, 'msg', 'Revisá nombre, apellido, DNI y teléfono.');
  end if;
  if not (coalesce(src.data->ky, '{}'::jsonb) ? coalesce(k, '')) then    -- el centro puede no ofrecer esa práctica con esa persona
    return jsonb_build_object('ok', false, 'msg', 'Ese horario ya no está libre. Elegí otro.', 'taken', true);
  end if;
  if d < to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') then return jsonb_build_object('ok', false, 'msg', 'Esa fecha ya pasó.'); end if;
  select exists (select 1 from jsonb_array_elements(coalesce(b.data->ky->k->d, '[]'::jsonb)) s where s->>0 = pro and (s->>1)::int = t) into ok;
  if not ok then return jsonb_build_object('ok', false, 'msg', 'Ese horario ya no está libre. Elegí otro.', 'taken', true); end if;
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 day'
    and (regexp_replace(r.data->>'phone', '\D', '', 'g') = ph or regexp_replace(r.data->>'dni', '\D', '', 'g') = dn);
  if n >= 3 then return jsonb_build_object('ok', false, 'msg', 'Ya pediste varios turnos hoy. Si necesitás otro, comunicate con el centro.'); end if;
  select count(*) into n from public.ov_booking_req r where r.owner = b.owner and r.created_at > now() - interval '1 hour';
  if n >= 30 then return jsonb_build_object('ok', false, 'msg', 'Hay muchos pedidos en este momento. Probá en unos minutos.'); end if;
  ocode := 'OV-' || (select string_agg(substr(al, 1 + floor(random() * length(al))::int, 1), '') from generate_series(1, 4));
  insert into public.ov_booking_req (owner, code, data) values (b.owner, ocode, jsonb_build_object(
    'type', k, 'date', d, 'start', t, 'pro', pro, 'dur', du, 'src', 'centro',
    'first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60), 'dni', left(dn, 12), 'phone', left(ph, 20),
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'afil', left(trim(coalesce(p_req->>'afil', '')), 40), 'note', left(coalesce(p_req->>'note', ''), 300)));
  -- se saca ese horario (y los que se pisan) de todos los motivos
  update public.ov_booking set data = jsonb_set(data, array[ky], (
    select coalesce(jsonb_object_agg(kk, (
      select coalesce(jsonb_object_agg(dd, (
        select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
        where not (dd = d and s->>0 = pro and (s->>1)::int < t + du and t < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
      from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
    from jsonb_each(coalesce(data->ky, '{}'::jsonb)) as x1(kk, v1)))
  where owner = b.owner;
  if length(dn) >= 6 then          -- el paciente queda también en el directorio del centro
    insert into public.ov_center_pat (center, dni, data, by_member) values (c.owner, dn, jsonb_strip_nulls(jsonb_build_object('first', left(p_req->>'first', 60), 'last', left(p_req->>'last', 60),
        'phone', left(ph, 20), 'email', nullif(left(p_req->>'email', 120), ''), 'cov', nullif(left(p_req->>'cov', 60), ''), 'afil', nullif(left(trim(p_req->>'afil'), 40), ''))), src.member)
    on conflict (center, dni) do update set data = public.ov_cpat_fill(public.ov_center_pat.data, excluded.data), upd = now()
      where public.ov_cpat_fill(public.ov_center_pat.data, excluded.data) is distinct from public.ov_center_pat.data;
  end if;
  return jsonb_build_object('ok', true, 'code', ocode);
end $$;
revoke all on function public.ov_cbook_request(text, text, jsonb) from public;
grant execute on function public.ov_cbook_request(text, text, jsonb) to anon, authenticated;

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
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'afil', nullif(left(trim(p_req->>'afil'), 40), ''), 'note', left(coalesce(p_req->>'note', ''), 300))));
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
        'phone', left(ph, 20), 'email', nullif(left(p_req->>'email', 120), ''), 'cov', nullif(left(p_req->>'cov', 60), ''), 'afil', nullif(left(trim(p_req->>'afil'), 40), ''))), l.member)
    on conflict (center, dni) do update set data = public.ov_cpat_fill(public.ov_center_pat.data, excluded.data), upd = now()
      where public.ov_cpat_fill(public.ov_center_pat.data, excluded.data) is distinct from public.ov_center_pat.data;
  end if;
  return jsonb_build_object('ok', true, 'code', ocode);
end $$;
revoke all on function public.ov_cag_book(text, jsonb, boolean) from public, anon;
grant execute on function public.ov_cag_book(text, jsonb, boolean) to authenticated;

create or replace function public.ov_srv_book(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  q public.ov_booking_req; d jsonb; bk jsonb; pats jsonb; pat jsonb; appt jsonb; fila jsonb;
  v_day text; v_start int; v_dur int; v_pro text; v_first text; v_last text; v_nom text; v_dni text; v_tel text; v_what text; v_src text;
  aid text; pid text; v_center uuid; nuevo jsonb;
begin
  select * into q from public.ov_booking_req where id = p_id and status = 'nuevo' for update skip locked;
  if not found then return false; end if;
  d := q.data; v_src := coalesce(d->>'src', '');
  if v_src = 'mudanza' then return false; end if;                       -- la mudanza tiene su propio camino
  v_day := coalesce(d->>'date', '');
  if v_day !~ '^\d{4}-\d\d-\d\d$' or coalesce(d->>'start', '') !~ '^\d{1,4}$' then return false; end if;
  if v_day < to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') then return false; end if;
  v_start := (d->>'start')::int; if v_start > 1439 then return false; end if;
  v_dur := case when coalesce(d->>'dur', '') ~ '^\d{1,3}$' then greatest(5, (d->>'dur')::int) else 30 end;
  v_first := trim(coalesce(d->>'first', '')); v_last := trim(coalesce(d->>'last', '')); v_nom := trim(v_first || ' ' || v_last);
  if v_nom = '' then return false; end if;
  select data into bk from public.ov_booking where owner = q.owner;
  v_pro := coalesce(d->>'pro', '');
  if v_pro = '' and jsonb_typeof(bk->'pros') = 'array' and jsonb_array_length(bk->'pros') = 1 then v_pro := coalesce(bk->'pros'->0->>'id', ''); end if;
  if v_pro = '' then return false; end if;                              -- sin saber de quién es, lo anota la app
  v_dni := regexp_replace(coalesce(d->>'dni', ''), '\D', '', 'g');
  v_tel := regexp_replace(coalesce(d->>'phone', ''), '\D', '', 'g');
  aid := 'onl' || q.id;
  perform set_config('ov.server_owner', q.owner::text, true);

  -- 1) la ficha del paciente: por DNI; sin DNI, por nombre y apellido; si no está, ficha nueva
  insert into public.ov_records (owner, k, v, device) values (q.owner, 'pats', '[]'::jsonb, 'servidor') on conflict (owner, k) do nothing;
  select v into pats from public.ov_records where owner = q.owner and k = 'pats' for update;
  if jsonb_typeof(pats) is distinct from 'array' then pats := '[]'::jsonb; end if;
  select x into pat from jsonb_array_elements(pats) x
   where coalesce(x->>'deleted', '') <> 'true'
     and case when v_dni <> '' then regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g') = v_dni
              else public.ov_norm(coalesce(x->>'first', '') || ' ' || coalesce(x->>'last', '')) in (public.ov_norm(v_first || ' ' || v_last), public.ov_norm(v_last || ' ' || v_first)) end
   limit 1;
  if pat is null then
    pid := 'onlp' || replace(q.id::text, '-', '');
    pat := jsonb_build_object('id', pid, 'first', v_first, 'last', v_last, 'name', v_nom, 'age', 0, 'cov', coalesce(nullif(d->>'cov', ''), 'Particular'),
      'dni', coalesce(d->>'dni', ''), 'phone', coalesce(d->>'phone', ''), 'email', coalesce(d->>'email', ''),
      'seed', '[]'::jsonb, 'debt', 0, 'conds', '[]'::jsonb, 'pro', v_pro, 'custom', true, 'srv', 1)
      || jsonb_strip_nulls(jsonb_build_object('afil', nullif(left(trim(d->>'afil'), 40), '')));
    update public.ov_records set v = pats || jsonb_build_array(pat), device = 'servidor' where owner = q.owner and k = 'pats';
  else
    pid := pat->>'id';
    nuevo := public.ov_cpat_fill(pat, jsonb_build_object('cov', left(coalesce(d->>'cov', ''), 60), 'afil', left(trim(coalesce(d->>'afil', '')), 40)));
    if coalesce(pat->>'phone', '') = '' and coalesce(d->>'phone', '') <> '' then nuevo := nuevo || jsonb_build_object('phone', d->>'phone'); end if;
    if nuevo is distinct from pat then
      pat := nuevo;
      update public.ov_records set device = 'servidor', v = (select jsonb_agg(case when x->>'id' = pid then pat else x end order by n) from jsonb_array_elements(pats) with ordinality z(x, n))
       where owner = q.owner and k = 'pats';
    end if;
  end if;

  -- 2) el turno (con el mismo identificador que usa la app: nunca queda dos veces)
  v_what := case when d->>'type' = 'otro' then trim(split_part(regexp_replace(coalesce(d->>'note', ''), '^Motivo:\s*', ''), '. ', 1))
    else (select x->>'label' from jsonb_array_elements(case when jsonb_typeof(bk->'types') = 'array' then bk->'types' else '[]'::jsonb end) x where x->>'k' = d->>'type' limit 1) end;
  v_what := coalesce(nullif(v_what, ''), case when d->>'type' = 'otro' then 'Otro motivo' else coalesce(nullif(d->>'type', ''), 'Turno') end);
  v_what := upper(left(v_what, 1)) || substr(v_what, 2);
  appt := jsonb_strip_nulls(jsonb_build_object('id', aid, 'regId', aid,
    'reg', jsonb_build_array(jsonb_build_object('at', q.created_at, 'act', 'dado',
      'who', coalesce(nullif(d->>'byName', ''), case when v_src = 'centro' then 'Secretaría del centro' else 'El paciente (turnero online)' end))),
    'pid', pid, 'pro', v_pro, 'date', v_day, 'start', v_start, 'dur', v_dur, 'sobre', case when d->>'over' = 'true' then true end,
    'what', v_what, 'status', 'pendiente', 'rem', 'porenviar', 'online', true, 'centro', case when v_src = 'centro' then true end,
    'code', q.code, 'onlineAt', q.created_at, 'note', coalesce(d->>'note', ''), 'srv', 1));
  insert into public.ov_records (owner, k, v, device) values (q.owner, 'day:' || v_day, jsonb_build_array(appt), 'servidor')
  on conflict (owner, k) do update set device = 'servidor', v = (case when jsonb_typeof(ov_records.v) = 'array' then ov_records.v else '[]'::jsonb end) || excluded.v
    where not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(ov_records.v) = 'array' then ov_records.v else '[]'::jsonb end) x where x->>'id' = aid);
  update public.ov_booking_req set status = 'cargado' where id = q.id;

  -- 3) lo dado para el centro se ve enseguida en la agenda del centro y lo encuentra el tótem
  if v_src = 'centro' then
    select l.center into v_center from public.ov_center_link l where l.member = q.owner and l.status = 'activo' limit 1;
    if v_center is not null then
      fila := jsonb_build_object('i', left(aid, 40), 't', v_start, 'd', v_dur, 'n', left(v_nom, 80), 'w', left(v_what, 80), 's', 'pendiente', 'a', '',
        'p', left(regexp_replace(coalesce(pat->>'phone', ''), '[^0-9+ ()-]', '', 'g'), 24), 'k', left(q.code, 40));
      insert into public.ov_center_agenda (member, center, day, rows) values (q.owner, v_center, v_day, jsonb_build_array(fila))
      on conflict (member, day) do update set rows = ov_center_agenda.rows || excluded.rows, center = excluded.center, upd = now()
        where not exists (select 1 from jsonb_array_elements(ov_center_agenda.rows) x where x->>'i' = left(aid, 40));
      if length(v_dni) >= 6 then
        insert into public.ov_center_pat (center, dni, data, by_member) values (v_center, v_dni, jsonb_strip_nulls(jsonb_build_object('first', left(v_first, 60), 'last', left(v_last, 60),
          'phone', left(v_tel, 20), 'email', nullif(left(d->>'email', 120), ''), 'cov', nullif(left(d->>'cov', 60), ''), 'afil', nullif(left(trim(d->>'afil'), 40), ''))), q.owner)
        on conflict (center, dni) do update set data = public.ov_cpat_fill(public.ov_center_pat.data, excluded.data), upd = now()
          where public.ov_cpat_fill(public.ov_center_pat.data, excluded.data) is distinct from public.ov_center_pat.data;
      end if;
    end if;
  end if;
  -- 4) «mis turnos» del turnero
  if length(v_dni) >= 6 and length(v_tel) >= 4 then
    insert into public.ov_booking_appt (owner, dni, tel4, day, start, pro, what, st) values (q.owner, v_dni, right(v_tel, 4), v_day::date, v_start, left(v_pro, 60), left(v_what, 80), 'pendiente');
  end if;
  perform set_config('ov.server_owner', '', true);
  return true;
exception when others then
  raise warning 'ov_srv_book %: %', p_id, sqlerrm;       -- el pedido queda «nuevo»: lo anota la app
  return false;
end $$;
revoke all on function public.ov_srv_book(uuid) from public, anon, authenticated;

create or replace function public.ov_cpat_put(p_list jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid := coalesce(public.ov_center_of(auth.uid()), public.ov_cag_who()); x jsonb; d text; n int := 0;
begin
  if c is null or p_list is null or jsonb_typeof(p_list) <> 'array' then return 0; end if;
  for x in select v from jsonb_array_elements(p_list) v limit 200 loop
    d := regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g'); continue when length(d) < 6 or length(d) > 9;
    insert into public.ov_center_pat (center, dni, data, by_member) values (c, d, jsonb_strip_nulls(jsonb_build_object(
        'first', left(x->>'first', 60), 'last', left(x->>'last', 60), 'phone', left(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 20),
        'email', left(x->>'email', 120), 'cov', left(x->>'cov', 60), 'afil', nullif(left(trim(x->>'afil'), 40), ''), 'age', nullif(x->>'age', '')::int)), me)
    on conflict (center, dni) do update set
      data = (case when x ? 'afil' and coalesce(trim(x->>'afil'), '') = '' then public.ov_center_pat.data - 'afil' else public.ov_center_pat.data end) || jsonb_strip_nulls(jsonb_build_object(
        'first', nullif(left(x->>'first', 60), ''), 'last', nullif(left(x->>'last', 60), ''), 'phone', nullif(left(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 20), ''),
        'email', nullif(left(x->>'email', 120), ''), 'cov', nullif(left(x->>'cov', 60), ''), 'afil', nullif(left(trim(x->>'afil'), 40), ''), 'age', nullif(x->>'age', '')::int)),
      upd = now();
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.ov_cpat_put(jsonb) from public, anon;
grant execute on function public.ov_cpat_put(jsonb) to authenticated;

create or replace function public.ov_cpat_search(p_q text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := coalesce(public.ov_center_of(auth.uid()), public.ov_cag_who()); q text := lower(trim(coalesce(p_q, ''))); qd text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g');
begin
  if c is null or length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(t) from (
    select jsonb_build_object('dni', p.dni, 'first', p.data->>'first', 'last', p.data->>'last', 'phone', p.data->>'phone', 'email', p.data->>'email', 'cov', p.data->>'cov', 'afil', p.data->>'afil', 'age', p.data->'age', 'cons', p.cons_at is not null) t
      from public.ov_center_pat p where p.center = c and ((length(qd) >= 3 and p.dni like qd || '%') or lower(coalesce(p.data->>'first', '') || ' ' || coalesce(p.data->>'last', '')) like '%' || q || '%')
      order by p.upd desc limit 20) z), '[]'::jsonb);
end $$;
revoke all on function public.ov_cpat_search(text) from public, anon;
grant execute on function public.ov_cpat_search(text) to authenticated;

create or replace function public.ov_cpat_list(p_after text default '', p_limit int default 500) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid := public.ov_center_of(auth.uid());
begin
  if c is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(t) from (
    select p.dni, p.data->>'first' as first, p.data->>'last' as last, p.data->>'phone' as phone, p.data->>'email' as email, p.data->>'cov' as cov, p.data->>'afil' as afil, p.data->'age' as age
      from public.ov_center_pat p where p.center = c and p.dni > coalesce(p_after, '') order by p.dni limit least(greatest(coalesce(p_limit, 500), 1), 1000)) t), '[]'::jsonb);
end $$;
revoke all on function public.ov_cpat_list(text, int) from public, anon;
grant execute on function public.ov_cpat_list(text, int) to authenticated;
