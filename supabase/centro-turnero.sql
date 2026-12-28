-- 1.152: el turnero del centro muestra a TODOS los que atienden ahí (odontólogos vinculados y profesionales cargados en la
-- cuenta del centro), la administración ve quién aparece y por qué, puede ocultar a alguien, y el tótem usa ese turnero.
-- Se puede volver a correr sin problema.

alter table public.ov_center_link add column if not exists noweb boolean not null default false;   -- oculto en el turnero del centro

-- de dónde salen los odontólogos que ofrece el turnero de un centro (interna)
/* ov_cbook_src solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_src') then execute $fn$
create or replace function public.ov_cbook_src(c uuid, p_code text) returns table (h text, member uuid, only_pro text, name text, room text, spec text, data jsonb, ky text)
language sql stable security definer set search_path = public as $$
  select public.ov_cbook_handle(l.member, p_code), l.member, null::text, l.name, l.room, b.data->'pros'->0->>'spec', b.data, case when b.data ? 'cslots' then 'cslots' else 'slots' end
    from public.ov_center_link l join public.ov_booking b on b.owner = l.member and b.enabled
   where l.center = c and l.status = 'activo' and not l.noweb and public.ov_is_active(l.member)
  union all
  select public.ov_cbook_handle(c, p_code || ':' || (p.x->>'id')), c, p.x->>'id', p.x->>'name', null::text, p.x->>'spec', b.data, 'slots'
    from public.ov_booking b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.data->'pros') = 'array' then b.data->'pros' else '[]'::jsonb end) p(x)
   where b.owner = c and b.enabled and public.ov_is_active(c)
     and not exists (select 1 from public.ov_center_link l where l.center = c and l.status = 'activo' and public.ov_norm(l.name) = public.ov_norm(p.x->>'name'))
$$;
$fn$; end if; end $guard$;
revoke all on function public.ov_cbook_src(uuid, text) from public, anon, authenticated;

/* ov_cbook_get solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_get') then execute $fn$
create or replace function public.ov_cbook_get(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.ov_center; D jsonb; M jsonb;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false, 'msg', 'Este turnero no está disponible.'); end if;
  with src as (select * from public.ov_cbook_src(c.owner, c.code)),
  mot as (          -- qué motivos tienen horarios cargados, por odontólogo
    select s.h, t.x->>'k' as k, t.x->>'label' as label from src s cross join lateral jsonb_array_elements(coalesce(s.data->'types', '[]'::jsonb)) t(x)
     where coalesce(s.data->s.ky, '{}'::jsonb) ? (t.x->>'k')
       and (s.only_pro is null or exists (select 1 from jsonb_each(s.data->s.ky->(t.x->>'k')) dd, jsonb_array_elements(dd.value) e where e->>0 = s.only_pro)))
  select (select coalesce(jsonb_agg(jsonb_build_object('h', s.h, 'name', s.name, 'room', s.room, 'spec', s.spec,
             'motives', (select coalesce(jsonb_agg(m.k), '[]'::jsonb) from mot m where m.h = s.h)) order by s.room, s.name), '[]'::jsonb) from src s),
         (select coalesce(jsonb_agg(distinct jsonb_build_object('k', m.k, 'label', m.label)), '[]'::jsonb) from mot m)
    into D, M;
  return jsonb_build_object('ok', true, 'name', c.name, 'dentists', D, 'motives', M);
end $$;
$fn$; end if; end $guard$;

create or replace function public.ov_cbook_slots(p_code text, p_k text, p_h text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.ov_center; today text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); lim text := to_char((now() at time zone 'America/Argentina/Buenos_Aires') + interval '45 days', 'YYYY-MM-DD'); R jsonb;
begin
  select * into c from public.ov_center where code = upper(trim(coalesce(p_code, '')));
  if not found or not public.ov_center_on(c.owner) then return jsonb_build_object('ok', false); end if;
  -- el identificador público de cada uno sale de ov_cbook_handle, dentro de ov_cbook_src
  select coalesce(jsonb_object_agg(dd, arr), '{}'::jsonb) into R from (
    select d.key dd, jsonb_agg(jsonb_build_object('t', (e->>1)::int, 'd', coalesce((e->>2)::int, 30), 'h', s.h, 'pro', e->>0) order by (e->>1)::int) arr
      from public.ov_cbook_src(c.owner, c.code) s,
           jsonb_each(coalesce(s.data->s.ky->p_k, '{}'::jsonb)) d, jsonb_array_elements(d.value) e
     where d.key >= today and d.key <= lim and (s.only_pro is null or e->>0 = s.only_pro) and (p_h is null or s.h = p_h)
     group by d.key) z;
  return jsonb_build_object('ok', true, 'days', R);
end $$;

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

/* ov_cbook_mine solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_cbook_mine') then execute $fn$
create or replace function public.ov_cbook_mine(p_code text, p_dni text, p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.ov_center; d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); t4 text := right(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 4); n int; P public.ov_center_pat; dl jsonb; tok text;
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
  select coalesce(jsonb_agg(jsonb_build_object('h', s.h, 'name', s.name, 'room', s.room)), '[]'::jsonb) into dl
    from public.ov_cbook_src(c.owner, c.code) s
   where s.member = P.by_member or exists (select 1 from public.ov_center_hc h where h.center = c.owner and h.dni = d and h.author = s.member);
  return jsonb_build_object('ok', true, 'first', P.data->>'first', 'dentists', dl);
end $$;
$fn$; end if; end $guard$;

create or replace function public.ov_sala_dev_info(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; c jsonb;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '');
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado. Pedile al consultorio que lo vuelva a configurar.'); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  select cfg into c from public.ov_sala_cfg where owner = d.owner;
  return jsonb_build_object('ok', true, 'kind', d.kind, 'name', d.name, 'cfg', coalesce(c, '{}'::jsonb),
    'cc', (select z.code from public.ov_center z where z.owner = d.owner and public.ov_center_on(z.owner) and exists (select 1 from public.ov_cbook_src(z.owner, z.code))));   -- el tótem usa el turnero del centro
end $$;

-- el turnero propio de la cuenta del centro (un link viejo) lleva al del centro, donde están todos
create or replace function public.ov_cbook_of_slug(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('code', z.code) from public.ov_booking b join public.ov_center z on z.owner = b.owner
    where b.slug = coalesce(p_slug, '') and b.enabled and public.ov_center_on(z.owner) and exists (select 1 from public.ov_cbook_src(z.owner, z.code) s where s.only_pro is null)), '{}'::jsonb)
$$;
revoke all on function public.ov_cbook_of_slug(text) from public;
grant execute on function public.ov_cbook_of_slug(text) to anon, authenticated;

-- la administración del centro: quién aparece en el turnero y, si no, por qué
/* ov_center_book_status solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_center_book_status') then execute $fn$
create or replace function public.ov_center_book_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); c public.ov_center; today text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'); l jsonb;
begin
  if cb is null then return jsonb_build_object('ok', false); end if;
  select * into c from public.ov_center where owner = cb;
  if not found then return jsonb_build_object('ok', false); end if;
  with todos as (
    select k.member, null::text as only_pro, k.name, k.noweb, b.enabled, b.data, case when b.data ? 'cslots' then 'cslots' else 'slots' end as ky, public.ov_is_active(k.member) as vig
      from public.ov_center_link k left join public.ov_booking b on b.owner = k.member where k.center = cb and k.status = 'activo'
    union all
    select s.member, s.only_pro, s.name, false, true, s.data, s.ky, true from public.ov_cbook_src(cb, c.code) s where s.only_pro is not null
  ), cuenta as (
    select t.*, (select count(*) from (select distinct d.key, e->>0, e->>1
                   from jsonb_each(case when jsonb_typeof(t.data->t.ky) = 'object' then t.data->t.ky else '{}'::jsonb end) m, jsonb_each(m.value) d, jsonb_array_elements(d.value) e
                  where d.key >= today and (t.only_pro is null or e->>0 = t.only_pro)) q) as n
      from todos t
  )
  select coalesce(jsonb_agg(jsonb_build_object('m', case when x.only_pro is null then x.member end, 'name', x.name, 'web', not x.noweb, 'n', x.n,
           'st', case when not x.vig then 'licencia' when x.enabled is not true then 'apagado' when x.n = 0 then 'sinhorarios' else 'ok' end) order by x.name), '[]'::jsonb)
    into l from cuenta x;
  return jsonb_build_object('ok', true, 'code', c.code, 'items', l);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_center_book_status() from public, anon;
grant execute on function public.ov_center_book_status() to authenticated;

create or replace function public.ov_center_book_set(p_member uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss();
begin
  if cb is null then return false; end if;
  update public.ov_center_link set noweb = not coalesce(p_on, true) where center = cb and member = p_member;
  return found;
end $$;
revoke all on function public.ov_center_book_set(uuid, boolean) from public, anon;
grant execute on function public.ov_center_book_set(uuid, boolean) to authenticated;
