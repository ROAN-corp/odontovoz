-- =====================================================================
-- OdontoVoz 1.77 · Permisos con tilde para cada usuario del equipo
-- Correr una vez en Supabase › SQL Editor. Se puede volver a correr sin problema.
--
-- El dueño (o un socio) tilda o destilda, persona por persona:
--   agedit   · agregar, mover y cancelar turnos           agall   · ver las agendas de los colegas
--   patedit  · agregar y sacar pacientes                  cajaall · ver la caja del consultorio (grupal)
--   cajamine · tener una caja personal (solo lo suyo)
-- Se guardan en ov_members.perms (jsonb). Lo que no está guardado vale lo de siempre según el puesto.
-- El servidor hace cumplir «agedit» (los turnos que guarde quien no puede modificar la agenda quedan como estaban);
-- el resto lo hace cumplir la pantalla.
-- =====================================================================

alter table public.ov_members add column if not exists perms jsonb not null default '{}'::jsonb;

/* ov_member_perms solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_member_perms') then execute $fn$
create or replace function public.ov_member_perms(p_member uuid, p_perms jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid := public.ov_owner(); clean jsonb := '{}'::jsonb; k text;
begin
  if uid is null or not ((public.ov_role() = 'dueno' and o = uid) or public.ov_is_socio()) then return jsonb_build_object('ok', false, 'msg', 'Solo el dueño de la cuenta o un socio.'); end if;
  if not exists (select 1 from public.ov_members where member = p_member and owner = o) then return jsonb_build_object('ok', false, 'msg', 'Esa persona no es de tu equipo.'); end if;
  if p_perms is null or jsonb_typeof(p_perms) <> 'object' then return jsonb_build_object('ok', false, 'msg', 'Permisos inválidos.'); end if;
  foreach k in array array['agedit', 'agall', 'patedit', 'cajaall', 'cajamine'] loop
    if p_perms ? k and jsonb_typeof(p_perms->k) = 'boolean' then clean := clean || jsonb_build_object(k, p_perms->k); end if;
  end loop;
  update public.ov_members set perms = clean where member = p_member and owner = o;
  return jsonb_build_object('ok', true, 'perms', clean);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_member_perms(uuid, jsonb) from public, anon;
grant execute on function public.ov_member_perms(uuid, jsonb) to authenticated;

-- el equipo y «quién soy» ahora traen los permisos
create or replace function public.ov_team() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.ov_role() not in ('dueno', 'admin') then '{"ok":false}'::jsonb else jsonb_build_object('ok', true,
    'code', (select a.code from public.ov_accounts a where a.owner = public.ov_owner()),
    'socio', public.ov_is_socio(),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('member', m.member, 'role', m.role, 'socio', m.socio, 'sede', m.sede, 'pro', m.pro, 'perms', m.perms, 'name', m.name, 'email', case when m.sub then null else m.email end, 'username', m.username, 'sub', m.sub, 'active', m.active, 'created_at', m.created_at, 'last_seen', m.last_seen,
        'devices', (select count(*) from public.ov_devices d where d.owner = m.owner and d.member = m.member and d.removed_at is null)) order by m.active desc, m.created_at), '[]'::jsonb)
      from public.ov_members m where m.owner = public.ov_owner()),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('code', i.code, 'role', i.role, 'sede', i.sede, 'pro', i.pro, 'name', i.name, 'created_at', i.created_at, 'expires_at', i.expires_at) order by i.created_at desc), '[]'::jsonb)
      from public.ov_invites i where i.owner = public.ov_owner() and i.used_by is null and not i.revoked and i.expires_at > now())) end;
$$;
revoke all on function public.ov_team() from public, anon;
grant execute on function public.ov_team() to authenticated;

create or replace function public.ov_whoami() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'me', auth.uid(), 'owner', public.ov_owner(), 'role', public.ov_role(),
    'member', (select jsonb_build_object('role', m.role, 'socio', m.socio, 'sede', m.sede, 'pro', m.pro, 'perms', m.perms, 'name', m.name, 'email', m.email, 'username', m.username, 'sub', m.sub) from public.ov_members m where m.member = auth.uid() and m.owner = public.ov_owner() and m.active),
    'member_off', (public.ov_owner() = auth.uid() and not exists (select 1 from public.ov_accounts where owner = auth.uid()) and exists (select 1 from public.ov_members m where m.member = auth.uid() and not m.active) and not exists (select 1 from public.ov_members m where m.member = auth.uid() and m.active)),
    'code', (select a.code from public.ov_accounts a where a.owner = public.ov_owner()),
    'account', (select to_jsonb(a) - 'notes' - 'flags' from public.ov_accounts a where a.owner = public.ov_owner()),
    'places', (select coalesce(jsonb_agg(p order by (p->>'mine')::boolean desc, p->>'clinic'), '[]'::jsonb) from (
        select jsonb_build_object('owner', a.owner, 'mine', true, 'role', 'dueno', 'clinic', coalesce((select r.v->>'clinic' from public.ov_records r where r.owner = a.owner and r.k = 'setup'), 'Mi consultorio')) p
          from public.ov_accounts a where a.owner = auth.uid()
        union all
        select jsonb_build_object('owner', m.owner, 'mine', false, 'role', m.role, 'sede', m.sede, 'pro', m.pro, 'sub', m.sub,
            'clinic', coalesce((select r.v->>'clinic' from public.ov_records r where r.owner = m.owner and r.k = 'setup'), (select a.email from public.ov_accounts a where a.owner = m.owner)))
          from public.ov_members m where m.member = auth.uid() and m.active) q));
$$;
revoke all on function public.ov_whoami() from public, anon;
grant execute on function public.ov_whoami() to authenticated;

-- el servidor frena los cambios de agenda de quien no tiene el tilde «agedit»
/* ov_day_guard solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_day_guard') then execute $fn$
create or replace function public.ov_day_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me text; r text; pm jsonb;
  o jsonb := '[]'::jsonb; e jsonb; b jsonb;
  bm jsonb := '{}'::jsonb; seen jsonb := '{}'::jsonb; outv jsonb := '[]'::jsonb;
  changed boolean := false;
begin
  if new.k not like 'day:%' or auth.uid() is null then return new; end if;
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
$fn$; end if; end $guard$;

drop trigger if exists ov_day_guard_trg on public.ov_records;
create trigger ov_day_guard_trg before insert or update on public.ov_records
  for each row execute function public.ov_day_guard();
