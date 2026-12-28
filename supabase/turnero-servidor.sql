set lock_timeout = '8s';
-- =====================================================================
-- Turnos online anotados por el servidor
-- Cuando alguien saca un turno (turnero propio, tótem, turnero del centro o secretaría del centro), el servidor lo
-- anota en la agenda en ese mismo momento, aunque ningún equipo tenga la app abierta.
-- Si falta un dato o algo falla, el pedido queda «nuevo» y lo anota la app, como hasta ahora. Se puede volver a correr.
-- =====================================================================

-- lo que guarda el servidor lleva el dueño que corresponde (un paciente no tiene usuario; la secretaría es otra cuenta)
create or replace function public.ov_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'UPDATE' then
    new.rev := old.rev + 1;
    new.owner := old.owner;
    new.k := old.k;
  else
    new.rev := 1;
    new.owner := coalesce(nullif(current_setting('ov.server_owner', true), '')::uuid, public.ov_owner());
  end if;
  return new;
end $$;

create or replace function public.ov_day_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me text; r text; pm jsonb;
  o jsonb := '[]'::jsonb; e jsonb; b jsonb;
  bm jsonb := '{}'::jsonb; seen jsonb := '{}'::jsonb; outv jsonb := '[]'::jsonb;
  changed boolean := false;
begin
  if new.k not like 'day:%' or auth.uid() is null then return new; end if;
  /* lo que anota el propio servidor (turnos online) no se revisa; la app no puede poner esta marca */
  if coalesce(current_setting('ov.server_owner', true), '') <> '' then return new; end if;
  select m.pro, m.role, m.perms into me, r, pm from public.ov_members m
    where m.member = auth.uid() and m.owner = new.owner and m.active limit 1;
  /* sin permiso para modificar la agenda (lo destildó el dueño): lo que guarde no cambia nada */
  if r is not null and coalesce(pm->>'agedit', '') = 'false' then
    if tg_op = 'UPDATE' and jsonb_typeof(old.v) = 'array' then new.v := old.v; else new.v := '[]'::jsonb; end if;
    return new;
  end if;
  if me is null or me = '' or r not in ('profesional', 'asistente') then return new; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.v) = 'array' then o := old.v; end if;
  for b in select x from jsonb_array_elements(o) x loop
    if b->>'id' is not null then bm := bm || jsonb_build_object(b->>'id', b); end if;
  end loop;
  if jsonb_typeof(new.v) = 'array' then
    for e in select x from jsonb_array_elements(new.v) x loop
      if e->>'id' is null then outv := outv || jsonb_build_array(e); continue; end if;
      seen := seen || jsonb_build_object(e->>'id', true);
      b := bm -> (e->>'id');
      if b is not null then
        if (coalesce(b->>'pro', '') not in ('', me) or coalesce(e->>'pro', '') not in ('', me)) and b is distinct from e then
          outv := outv || jsonb_build_array(b); changed := true;          -- turno de otro: queda como estaba
        else
          outv := outv || jsonb_build_array(e);
        end if;
      elsif coalesce(e->>'pro', '') not in ('', me) then
        changed := true;                                                  -- turno nuevo en la agenda de otro: no entra
      else
        outv := outv || jsonb_build_array(e);
      end if;
    end loop;
  end if;
  for b in select x.value from jsonb_each(bm) x loop
    if not (seen ? (b->>'id')) and coalesce(b->>'pro', '') not in ('', me) then
      outv := outv || jsonb_build_array(b); changed := true;              -- borró un turno de otro: vuelve
    end if;
  end loop;
  if changed then new.v := outv; end if;
  return new;
end $$;

-- anota un pedido en la agenda: ficha del paciente, turno y, si es del centro, la agenda del centro
/* ov_srv_book solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_srv_book') then execute $fn$
create or replace function public.ov_srv_book(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  q public.ov_booking_req; d jsonb; bk jsonb; pats jsonb; pat jsonb; appt jsonb; fila jsonb;
  v_day text; v_start int; v_dur int; v_pro text; v_first text; v_last text; v_nom text; v_dni text; v_tel text; v_what text; v_src text;
  aid text; pid text; v_center uuid;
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
      'seed', '[]'::jsonb, 'debt', 0, 'conds', '[]'::jsonb, 'pro', v_pro, 'custom', true, 'srv', 1);
    update public.ov_records set v = pats || jsonb_build_array(pat), device = 'servidor' where owner = q.owner and k = 'pats';
  else
    pid := pat->>'id';
    if coalesce(pat->>'phone', '') = '' and coalesce(d->>'phone', '') <> '' then
      pat := pat || jsonb_build_object('phone', d->>'phone');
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
          'phone', left(v_tel, 20), 'email', nullif(left(d->>'email', 120), ''), 'cov', nullif(left(d->>'cov', 60), ''))), q.owner)
        on conflict (center, dni) do nothing;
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
$fn$; end if; end $guard$;
revoke all on function public.ov_srv_book(uuid) from public, anon, authenticated;

create or replace function public.ov_srv_book_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.ov_srv_book(new.id);
  return null;
end $$;
revoke all on function public.ov_srv_book_trg() from public, anon, authenticated;
drop trigger if exists ov_srv_book_trg on public.ov_booking_req;
create trigger ov_srv_book_trg after insert on public.ov_booking_req for each row execute function public.ov_srv_book_trg();

-- si el paciente cancela, el turno queda «Canceló» en el momento (y sale de la agenda del centro)
create or replace function public.ov_srv_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare aid text := 'onl' || new.id; v_day text := coalesce(new.data->>'date', '');
begin
  if new.status is distinct from 'cancelar' or old.status = 'cancelar' or v_day !~ '^\d{4}-\d\d-\d\d$' then return null; end if;
  begin
    perform set_config('ov.server_owner', new.owner::text, true);
    update public.ov_records r set device = 'servidor', v = (select jsonb_agg(case when x->>'id' = aid then x || '{"status": "cancelado", "rem": "cancelo"}'::jsonb else x end order by n)
        from jsonb_array_elements(r.v) with ordinality z(x, n))
     where r.owner = new.owner and r.k = 'day:' || v_day and jsonb_typeof(r.v) = 'array'
       and exists (select 1 from jsonb_array_elements(r.v) x where x->>'id' = aid and x->>'status' in ('pendiente', 'confirmado'));
    if found then
      update public.ov_center_agenda a set upd = now(), rows = (select coalesce(jsonb_agg(x order by n), '[]'::jsonb) from jsonb_array_elements(a.rows) with ordinality z(x, n) where x->>'i' is distinct from left(aid, 40))
       where a.member = new.owner and a.day = v_day;
      delete from public.ov_booking_appt where owner = new.owner and day = v_day::date and start::text = new.data->>'start'
        and dni = regexp_replace(coalesce(new.data->>'dni', ''), '\D', '', 'g');
    end if;
    perform set_config('ov.server_owner', '', true);
  exception when others then
    raise warning 'ov_srv_cancel %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.ov_srv_cancel() from public, anon, authenticated;
drop trigger if exists ov_srv_cancel_trg on public.ov_booking_req;
create trigger ov_srv_cancel_trg after update on public.ov_booking_req for each row execute function public.ov_srv_cancel();

-- un equipo con la agenda atrasada no puede volver a ofrecer un horario que ya se sacó por internet
create or replace function public.ov_booking_keep_taken() returns trigger
language plpgsql security definer set search_path = public as $$
declare q record; ky text; hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
begin
  for q in
    select r.data->>'date' d,
           coalesce((a.x->>'start')::int, (r.data->>'start')::int) t,
           coalesce(a.x->>'pro', r.data->>'pro', '') pro,
           coalesce((a.x->>'dur')::int, (r.data->>'dur')::int, 30) du,
           coalesce(r.data->>'src', '') src
      from public.ov_booking_req r
      left join lateral (select x from public.ov_records o, jsonb_array_elements(case when jsonb_typeof(o.v) = 'array' then o.v else '[]'::jsonb end) x
                          where o.owner = r.owner and o.k = 'day:' || (r.data->>'date') and x->>'id' = 'onl' || r.id limit 1) a on true
     where r.owner = new.owner and r.status in ('nuevo', 'cargado') and r.data->>'date' >= hoy and coalesce(r.data->>'start', '') ~ '^\d{1,4}$'
       and coalesce(a.x->>'status', '') <> 'cancelado' and (a.x is not null or r.status = 'nuevo' or r.created_at > now() - interval '20 minutes')
  loop
    /* lo del centro saca horarios del consultorio del centro; lo propio, de los propios (igual que al pedir) */
    ky := case when q.src = 'centro' and new.data ? 'cslots' then 'cslots' else 'slots' end;
    if jsonb_typeof(new.data->ky) = 'object' then
        new.data := jsonb_set(new.data, array[ky], (
          select coalesce(jsonb_object_agg(kk, (
            select coalesce(jsonb_object_agg(dd, (
              select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(v2) s
               where not (dd = q.d and (q.pro = '' or s->>0 = q.pro) and (s->>1)::int < q.t + q.du and q.t < (s->>1)::int + coalesce((s->>2)::int, 30)))), '{}'::jsonb)
              from jsonb_each(v1) as x2(dd, v2))), '{}'::jsonb)
            from jsonb_each(new.data->ky) as x1(kk, v1)));
    end if;
  end loop;
  return new;
exception when others then
  raise warning 'ov_booking_keep_taken: %', sqlerrm;      -- ante cualquier problema, se publica como venía
  return new;
end $$;
revoke all on function public.ov_booking_keep_taken() from public, anon, authenticated;
drop trigger if exists ov_booking_taken_trg on public.ov_booking;
create trigger ov_booking_taken_trg before insert or update on public.ov_booking for each row execute function public.ov_booking_keep_taken();

-- los pedidos que ahora mismo estén sin anotar (de hoy en adelante) se anotan ya
select count(*) filter (where ok) as turnos_anotados
  from (select public.ov_srv_book(id) as ok from public.ov_booking_req where status = 'nuevo' order by created_at) z;
