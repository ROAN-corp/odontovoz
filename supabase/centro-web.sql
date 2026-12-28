set lock_timeout = '8s';
-- 1.163: turnero del centro: el centro elige quién aparece (también los profesionales cargados en su propia cuenta) y qué
-- prácticas se ofrecen con cada uno. Las prácticas van en una lista de «ocultas», así una nueva aparece sola.
-- Además: el paciente ya atendido nunca queda sin odontólogo para elegir, la matrícula sale en la ficha FORN impresa
-- y el «Profesional» de relleno de una cuenta sin odontólogos no aparece.
-- Se puede volver a correr sin problema.

create table if not exists public.ov_center_web (
  center uuid not null,
  k text not null,                       -- usuario del odontólogo vinculado, o 'p:<id>' de un profesional cargado en la cuenta del centro
  off boolean not null default false,    -- oculto (solo para 'p:'; a los vinculados se los oculta con ov_center_link.noweb)
  hide text[] not null default '{}',     -- prácticas que el turnero del centro no ofrece con esa persona
  mat text,                              -- matrícula que escribió el centro (manda sobre la que se encuentre sola)
  primary key (center, k)
);
alter table public.ov_center_web enable row level security;
revoke all on public.ov_center_web from anon, authenticated;

-- todo lo que podría ofrecer el turnero de un centro, sin aplicar lo que eligió el centro (interna)
create or replace function public.ov_cbook_raw(c uuid, p_code text) returns table (h text, member uuid, only_pro text, name text, room text, spec text, data jsonb, ky text, k text, off boolean)
language sql stable security definer set search_path = public as $$
  select public.ov_cbook_handle(l.member, p_code), l.member, null::text, l.name, l.room, b.data->'pros'->0->>'spec', b.data, case when b.data ? 'cslots' then 'cslots' else 'slots' end, l.member::text, l.noweb
    from public.ov_center_link l join public.ov_booking b on b.owner = l.member and b.enabled
   where l.center = c and l.status = 'activo' and public.ov_is_active(l.member)
  union all
  select public.ov_cbook_handle(c, p_code || ':' || (p.x->>'id')), c, p.x->>'id', p.x->>'name', null::text, p.x->>'spec', b.data, 'slots', 'p:' || (p.x->>'id'), false
    from public.ov_booking b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.data->'pros') = 'array' then b.data->'pros' else '[]'::jsonb end) p(x)
   where b.owner = c and b.enabled and public.ov_is_active(c)
     and lower(trim(coalesce(p.x->>'name', ''))) not in ('', 'profesional')   -- el de relleno que la app pone cuando no hay nadie
     and not exists (select 1 from public.ov_center_link l where l.center = c and l.status = 'activo' and public.ov_norm(l.name) = public.ov_norm(p.x->>'name'))
$$;
revoke all on function public.ov_cbook_raw(uuid, text) from public, anon, authenticated;

-- lo que de verdad ofrece: sin los ocultos y sin las prácticas que el centro destildó (la usan la página, los horarios y el pedido)
create or replace function public.ov_cbook_src(c uuid, p_code text) returns table (h text, member uuid, only_pro text, name text, room text, spec text, data jsonb, ky text)
language sql stable security definer set search_path = public as $$
  select r.h, r.member, r.only_pro, r.name, r.room, r.spec,
         case when w.hide is null or cardinality(w.hide) = 0 then r.data
              else jsonb_set(jsonb_set(r.data, array['types'], coalesce((select jsonb_agg(t.x order by t.n)
                       from jsonb_array_elements(coalesce(r.data->'types', '[]'::jsonb)) with ordinality t(x, n) where not coalesce(t.x->>'k' = any (w.hide), false)), '[]'::jsonb)),
                     array[r.ky], coalesce(r.data->r.ky, '{}'::jsonb) - w.hide) end,
         r.ky
    from public.ov_cbook_raw(c, p_code) r left join public.ov_center_web w on w.center = c and w.k = r.k
   where not r.off and not coalesce(w.off, false)
$$;
revoke all on function public.ov_cbook_src(uuid, text) from public, anon, authenticated;

-- la página del centro: cada práctica una sola vez (aunque cada uno la llame distinto) y en el orden de siempre
create or replace function public.ov_cbook_get(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.ov_center; D jsonb; M jsonb;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  with src as (select * from public.ov_cbook_src(c.owner, c.code)),
  mot as (          -- qué prácticas tienen horarios cargados, por odontólogo
    select s.h, t.x->>'k' as k, t.x->>'label' as label, t.n from src s cross join lateral jsonb_array_elements(coalesce(s.data->'types', '[]'::jsonb)) with ordinality t(x, n)
     where coalesce(s.data->s.ky, '{}'::jsonb) ? (t.x->>'k')
       and (s.only_pro is null or exists (select 1 from jsonb_each(s.data->s.ky->(t.x->>'k')) dd, jsonb_array_elements(dd.value) e where e->>0 = s.only_pro))),
  uno as (select distinct on (m.k) m.k, m.label, m.n from mot m order by m.k, m.n, m.label)
  select (select coalesce(jsonb_agg(jsonb_build_object('h', s.h, 'name', s.name, 'room', s.room, 'spec', s.spec,
             'motives', (select coalesce(jsonb_agg(m.k order by m.n), '[]'::jsonb) from mot m where m.h = s.h)) order by s.room, s.name), '[]'::jsonb) from src s),
         (select coalesce(jsonb_agg(jsonb_build_object('k', u.k, 'label', u.label) order by (u.k = 'otro'), u.n, u.label), '[]'::jsonb) from uno u)
    into D, M;
  return jsonb_build_object('ok', true, 'name', c.name, 'dentists', D, 'motives', M);
end $$;
revoke all on function public.ov_cbook_get(text) from public;
grant execute on function public.ov_cbook_get(text) to anon, authenticated;

/* ov_cbook_request solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_request') then execute $fn$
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
    'email', left(coalesce(p_req->>'email', ''), 120), 'cov', left(coalesce(p_req->>'cov', ''), 60), 'note', left(coalesce(p_req->>'note', ''), 300)));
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
        'phone', left(ph, 20), 'email', nullif(left(p_req->>'email', 120), ''), 'cov', nullif(left(p_req->>'cov', 60), ''))), src.member)
    on conflict (center, dni) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'code', ocode);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cbook_request(text, text, jsonb) from public;
grant execute on function public.ov_cbook_request(text, text, jsonb) to anon, authenticated;

-- la administración del centro: quién aparece, qué prácticas se ofrecen con cada uno, en qué horarios y, si no aparece, por qué
create or replace function public.ov_center_book_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); c public.ov_center; today text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); l jsonb;
begin
  if cb is null then return jsonb_build_object('ok', false); end if;
  select * into c from public.ov_center where owner = cb;
  if not found then return jsonb_build_object('ok', false); end if;
  with src as (
    select k.member, null::text as only_pro, k.name, k.member::text as k, k.noweb as off, b.enabled, b.data, case when b.data ? 'cslots' then 'cslots' else 'slots' end as ky, public.ov_is_active(k.member) as vig
      from public.ov_center_link k left join public.ov_booking b on b.owner = k.member where k.center = cb and k.status = 'activo'
    union all
    select r.member, r.only_pro, r.name, r.k, false, true, r.data, r.ky, true from public.ov_cbook_raw(cb, c.code) r where r.only_pro is not null
  ), todos as (
    select s.*, coalesce(w.hide, '{}'::text[]) as hide, coalesce(w.off, false) or s.off as oculto from src s left join public.ov_center_web w on w.center = cb and w.k = s.k
  ), hor as (
    select t.k, d.key as dia, e->>0 as pro, (e->>1)::int as ini, coalesce((e->>2)::int, 30) as dura
      from todos t, jsonb_each((case when jsonb_typeof(t.data->t.ky) = 'object' then t.data->t.ky else '{}'::jsonb end) - t.hide) m, jsonb_each(m.value) d, jsonb_array_elements(d.value) e
     where d.key >= today and (t.only_pro is null or e->>0 = t.only_pro)
  ), res as (
    select h.k, count(distinct (h.dia, h.pro, h.ini)) as n, min(h.ini) as t0, max(h.ini + h.dura) as t1, jsonb_agg(distinct extract(isodow from h.dia::date)::int) as dows from hor h group by h.k
  )
  select coalesce(jsonb_agg(jsonb_build_object('key', x.k, 'm', case when x.only_pro is null then x.member end, 'name', x.name, 'web', not x.oculto,
           'n', coalesce(r.n, 0), 't0', r.t0, 't1', r.t1, 'dows', coalesce(r.dows, '[]'::jsonb), 'hide', to_jsonb(x.hide),
           'types', case when x.enabled is true then coalesce((select jsonb_agg(jsonb_build_object('k', y.v->>'k', 'label', y.v->>'label') order by y.o)
                          from jsonb_array_elements(coalesce(x.data->'types', '[]'::jsonb)) with ordinality y(v, o) where coalesce(x.data->x.ky, '{}'::jsonb) ? (y.v->>'k')), '[]'::jsonb) else '[]'::jsonb end,
           'st', case when not x.vig then 'licencia' when x.enabled is not true then 'apagado' when coalesce(r.n, 0) = 0 then 'sinhorarios' else 'ok' end) order by x.name), '[]'::jsonb)
    into l from todos x left join res r on r.k = x.k;
  return jsonb_build_object('ok', true, 'code', c.code, 'items', l);
end $$;
revoke all on function public.ov_center_book_status() from public, anon;
grant execute on function public.ov_center_book_status() to authenticated;

-- guardar lo que elige el centro. p_show / p_hide en null = no cambiar eso
create or replace function public.ov_center_book_cfg(p_key text, p_show boolean default null, p_hide text[] default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); c public.ov_center; m uuid; h text[];
begin
  if cb is null then return false; end if;
  select * into c from public.ov_center where owner = cb;
  if not found then return false; end if;
  if coalesce(p_key, '') like 'p:%' then
    if not exists (select 1 from public.ov_cbook_raw(cb, c.code) r where r.k = p_key) then return false; end if;
  else
    select l.member into m from public.ov_center_link l where l.center = cb and l.member::text = p_key and l.status = 'activo';
    if m is null then return false; end if;
    if p_show is not null then update public.ov_center_link set noweb = not p_show where center = cb and member = m; end if;
  end if;
  if p_hide is not null then
    select coalesce(array_agg(distinct left(x, 40)), '{}'::text[]) into h from unnest(p_hide[1:60]) x where coalesce(x, '') <> '';
  end if;
  insert into public.ov_center_web as w (center, k, off, hide) values (cb, p_key, m is null and p_show is false, coalesce(h, '{}'::text[]))
  on conflict (center, k) do update set off = case when m is null and p_show is not null then not p_show else w.off end, hide = coalesce(h, w.hide);
  return true;
end $$;
revoke all on function public.ov_center_book_cfg(text, boolean, text[]) from public, anon;
grant execute on function public.ov_center_book_cfg(text, boolean, text[]) to authenticated;

-- «ya me atendí»: nunca queda sin odontólogo para elegir
create or replace function public.ov_cbook_mine(p_code text, p_dni text, p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.ov_center; d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); t4 text := right(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 4); n int; P public.ov_center_pat; dl jsonb; tok text;
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); nom text;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  if length(d) < 6 or length(t4) <> 4 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu DNI y los últimos 4 números de tu celular.'); end if;
  tok := 'cb:' || c.code;
  select count(*) into n from public.ov_sala_fail f where f.token = tok and f.at > now() - interval '1 hour';
  if n >= 40 then return jsonb_build_object('ok', false, 'msg', 'Hubo demasiados intentos. Probá más tarde.'); end if;
  select * into P from public.ov_center_pat where center = c.owner and dni = d;
  if not found or right(coalesce(P.data->>'phone', ''), 4) <> t4 then
    insert into public.ov_sala_fail (token) values (tok);
    return jsonb_build_object('ok', false, 'msg', 'No encontramos tus datos con ese DNI y celular. Probá como paciente nuevo.');
  end if;
  nom := public.ov_sala_words(coalesce(P.data->>'first', '') || ' ' || coalesce(P.data->>'last', ''));
  -- se ofrecen todos; primero los que ya lo atendieron, el más reciente arriba. Se lo reconoce por su historia (también la
  -- importada, que figura por el nombre del profesional), por la agenda del centro y por quién cargó su ficha
  with v as (
    select s.h, s.name, s.room,
           greatest(
             (select max(h.date)::text from public.ov_center_hc h where h.center = c.owner and h.dni = d
                and ((s.only_pro is null and h.author = s.member) or public.ov_sala_words(h.author_name) = public.ov_sala_words(s.name))),
             (select max(a.day) from public.ov_center_agenda a cross join lateral jsonb_array_elements(a.rows) r
               where s.only_pro is null and a.center = c.owner and a.member = s.member and a.day <= hoy
                 and public.ov_sala_words(r->>'n') = nom and right(regexp_replace(coalesce(r->>'p', ''), '\D', '', 'g'), 4) = t4)
           ) as ult,
           coalesce(s.only_pro is null and s.member = P.by_member, false) as cargo
      from public.ov_cbook_src(c.owner, c.code) s
  )
  select coalesce(jsonb_agg(jsonb_build_object('h', v.h, 'name', v.name, 'room', v.room, 'mine', v.ult is not null or v.cargo)
           order by (v.ult is not null or v.cargo) desc, v.ult desc nulls last, v.room, v.name), '[]'::jsonb) into dl from v;
  return jsonb_build_object('ok', true, 'first', P.data->>'first', 'dentists', dl);
end $$;
revoke all on function public.ov_cbook_mine(text, text, text) from public;
grant execute on function public.ov_cbook_mine(text, text, text) to anon, authenticated;

-- ficha FORN impresa: la matrícula también sale de lo que escribió el centro o de «Mis datos profesionales»
create or replace function public.ov_sala_fdata(c uuid, m uuid, pa jsonb, proid text, pron text, dn text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr jsonb; pros jsonb; mat text; a text; l text;
begin
  select case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end into pros from public.ov_records r where r.owner = m and r.k = 'pros';
  pros := coalesce(pros, '[]'::jsonb);
  select x into pr from jsonb_array_elements(pros) x where x->>'id' = proid limit 1;
  if pr is null then select x into pr from jsonb_array_elements(pros) x where public.ov_sala_words(x->>'name') = public.ov_sala_words(pron) limit 1; end if;
  if pr is null and jsonb_array_length(pros) = 1 then pr := pros->0; end if;
  -- lo que le falte a la ficha del odontólogo sale de la ficha del centro (mismo documento, nunca por nombre)
  pa := public.ov_sala_fill(pa, public.ov_sala_cpat(c, dn));
  pa := public.ov_sala_fill(pa, (select d.data from public.ov_center_pat d where d.center = c and d.dni = dn));
  if m <> c then select nullif(trim(w.mat), '') into mat from public.ov_center_web w where w.center = c and w.k = m::text; end if;
  if mat is null then mat := public.ov_sala_mat(pr); end if;
  -- lo que el profesional cargó en «Mis datos profesionales» (registro aparte: pf:<id>)
  if mat is null then
    select public.ov_sala_mat(r.v) into mat from public.ov_records r where r.owner = m and r.k = 'pf:' || coalesce(pr->>'id', proid) limit 1;
  end if;
  if mat is null then
    select public.ov_sala_mat(x) into mat from public.ov_records r, jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
     where r.owner = c and r.k = 'pros' and public.ov_sala_words(x->>'name') = public.ov_sala_words(coalesce(pr->>'name', pron))
       and public.ov_sala_mat(x) is not null limit 1;
  end if;
  if mat is null then
    select h.author_mat into mat from public.ov_center_hc h where h.center = c and h.author = m and coalesce(h.author_mat, '') <> '' order by h.at desc limit 1;
  end if;
  select s.addr, s.loc into a, l from public.ov_sala_split(pa->>'addr', pa->>'loc') s;
  return jsonb_build_object(
    'last', coalesce(pa->>'last', ''), 'first', coalesce(pa->>'first', ''), 'name', coalesce(pa->>'name', ''),
    'addr', coalesce(a, ''), 'loc', coalesce(l, ''), 'tel', coalesce(pa->>'phone', ''), 'dni', dn,
    'birth', coalesce(pa->>'birth', ''), 'age', coalesce(pa->>'age', ''), 'cov', coalesce(pa->>'cov', ''),
    'afil', coalesce(nullif(pa->>'afil', ''), pa->>'afiliado', ''), 'odon', coalesce(pr->>'name', pron, ''),
    'mat', coalesce(mat, ''), 'lugar', public.ov_sala_place(c));
end $$;
revoke all on function public.ov_sala_fdata(uuid, uuid, jsonb, text, text, text) from public, anon, authenticated;

-- la administración del centro ve la matrícula de cada odontólogo vinculado y la puede escribir
create or replace function public.ov_center_mats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); R jsonb;
begin
  if cb is null then return '{}'::jsonb; end if;
  select coalesce(jsonb_object_agg(l.member, jsonb_build_object(
           'typed', coalesce((select w.mat from public.ov_center_web w where w.center = cb and w.k = l.member::text), ''),
           'own', coalesce(
             (select public.ov_sala_mat(x) from public.ov_records r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.v) = 'array' then r.v else '[]'::jsonb end) x
               where r.owner = l.member and r.k = 'pros' and public.ov_sala_mat(x) is not null
                 and (public.ov_sala_words(x->>'name') = public.ov_sala_words(l.name) or jsonb_array_length(r.v) = 1) limit 1),
             (select public.ov_sala_mat(r.v) from public.ov_records r where r.owner = l.member and r.k like 'pf:%' and public.ov_sala_mat(r.v) is not null limit 1),
             ''))), '{}'::jsonb)
    into R from public.ov_center_link l where l.center = cb and l.status = 'activo';
  return R;
end $$;
revoke all on function public.ov_center_mats() from public, anon;
grant execute on function public.ov_center_mats() to authenticated;

create or replace function public.ov_center_mat_set(p_member uuid, p_mat text) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss();
begin
  if cb is null or not exists (select 1 from public.ov_center_link l where l.center = cb and l.member = p_member and l.status = 'activo') then return false; end if;
  insert into public.ov_center_web (center, k, mat) values (cb, p_member::text, nullif(left(trim(coalesce(p_mat, '')), 30), ''))
  on conflict (center, k) do update set mat = excluded.mat;
  return true;
end $$;
revoke all on function public.ov_center_mat_set(uuid, text) from public, anon;
grant execute on function public.ov_center_mat_set(uuid, text) to authenticated;
