-- =====================================================================
-- OdontoVoz 1.64 · Avisos para los administradores (los dueños de OdontoVoz)
-- Correr una vez en Supabase › SQL Editor (después de los demás). Se puede volver a correr sin problema.
--
-- Cada administrador (tabla ov_admins) recibe una notificación en su teléfono o computadora (los mismos avisos de OdontoVoz,
-- hay que tenerlos activados en su propia cuenta: Ajustes › Avisos) cuando:
--   · alguien se crea una cuenta nueva,
--   · una prueba o una suscripción vence en 7 días, en 3, mañana, hoy, o venció ayer (una vez por cada aviso),
--   · llega un pedido de baja, arrepentimiento o eliminación (hay que responderlos en 24 h),
--   · llega un comentario o sugerencia.
-- El aviso de vencimientos lo dispara todos los días la tarea de GitHub «Avisos para los administradores» (ov_admin_sweep).
-- =====================================================================

create table if not exists public.ov_admin_notified (
  owner uuid not null,
  kind  text not null,
  ref   text not null,
  at    timestamptz not null default now(),
  primary key (owner, kind, ref)
);
alter table public.ov_admin_notified enable row level security;
revoke all on public.ov_admin_notified from anon, authenticated;

-- manda un aviso a todos los administradores (a los equipos donde tengan activadas las notificaciones); nadie más lo recibe
create or replace function public.ov_admin_notify(p_t text, p_b text, p_tag text) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  insert into public.ov_push_q (owner, k, new_v)
  select distinct x.owner, 'admin', jsonb_build_object('to', a.user_id, 't', left(coalesce(p_t, ''), 120), 'b', left(coalesce(p_b, ''), 240), 'tag', left(coalesce(p_tag, 'admin'), 80))
    from public.ov_admins a
    join (select member, owner from public.ov_push_tokens union select member, owner from public.ov_wpush_subs) x on x.member = a.user_id;
  get diagnostics n = row_count;
  if n > 0 then perform public.ov_push_wake(); end if;
  return n;
end $$;
revoke all on function public.ov_admin_notify(text, text, text) from public, anon, authenticated;

-- cuenta nueva
create or replace function public.ov_admin_trg_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.ov_admin_notify('Cuenta nueva en OdontoVoz', coalesce(new.email, 'sin correo') || ' · prueba hasta ' || to_char(new.trial_until, 'DD/MM') || ' · tocá para ver y escribirle', 'acct:' || new.owner);
  return new;
end $$;
drop trigger if exists ov_admin_acct_t on public.ov_accounts;
create trigger ov_admin_acct_t after insert on public.ov_accounts for each row execute function public.ov_admin_trg_account();

-- pedidos de baja, arrepentimiento o eliminación
create or replace function public.ov_admin_trg_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.ov_admin_notify('Pedido de ' || case new.kind when 'baja' then 'baja' when 'arrepentimiento' then 'arrepentimiento' else 'eliminación de cuenta' end, coalesce(new.email, '') || ' · responder dentro de las 24 h', 'req:' || new.id);
  return new;
end $$;
drop trigger if exists ov_admin_req_t on public.ov_requests;
create trigger ov_admin_req_t after insert on public.ov_requests for each row execute function public.ov_admin_trg_request();

-- comentarios y sugerencias
create or replace function public.ov_admin_trg_feedback() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.ov_admin_notify('Comentario nuevo (' || new.kind || ')', left(coalesce(new.email, '') || ': ' || coalesce(new.text, ''), 200), 'fb:' || new.id);
  return new;
end $$;
drop trigger if exists ov_admin_fb_t on public.ov_feedback;
create trigger ov_admin_fb_t after insert on public.ov_feedback for each row execute function public.ov_admin_trg_feedback();

-- vencimientos: una vez por cuenta, por fecha de vencimiento y por aviso (7 días, 3, 1, 0 y «venció ayer»)
create or replace function public.ov_admin_sweep() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; d int; k text; t text; today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; ins int;
begin
  for r in select a.owner, a.email, a.plan, a.paid_until, a.trial_until, greatest(a.trial_until, coalesce(a.paid_until, a.trial_until)) as hasta
             from public.ov_accounts a where a.status = 'activa' order by 6 loop
    d := r.hasta - today;
    if d in (7, 3, 1, 0, -1) then
      k := 'v' || (case when d < 0 then 'm1' else d::text end);
      insert into public.ov_admin_notified (owner, kind, ref) values (r.owner, k, r.hasta::text) on conflict do nothing;
      get diagnostics ins = row_count;
      if ins > 0 then
        t := case when r.paid_until is not null and r.paid_until >= r.trial_until then 'Suscripción' else 'Prueba' end;
        perform public.ov_admin_notify(
          case when d = 0 then t || ' vence HOY' when d = 1 then t || ' vence mañana' when d < 0 then t || ' venció ayer' else t || ' vence en ' || d || ' días' end,
          coalesce(r.email, '?') || ' · plan ' || r.plan || ' · tocá para contactarlo', 'v:' || r.owner || ':' || k);
        n := n + 1; exit when n >= 25;
      end if;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'avisos', n);
end $$;
revoke all on function public.ov_admin_sweep() from public;
grant execute on function public.ov_admin_sweep() to anon, authenticated;

-- aviso de prueba, solo para quien lo pide (administradores)
create or replace function public.ov_admin_test_notify() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if not public.ov_is_admin() then raise exception 'Solo para administradores'; end if;
  insert into public.ov_push_q (owner, k, new_v)
  select distinct x.owner, 'admin', jsonb_build_object('to', auth.uid(), 't', 'Aviso de prueba', 'b', 'Si ves esto, los avisos para administradores funcionan.', 'tag', 'prueba:' || extract(epoch from now())::bigint)
    from (select member, owner from public.ov_push_tokens union select member, owner from public.ov_wpush_subs) x where x.member = auth.uid();
  get diagnostics n = row_count;
  if n > 0 then perform public.ov_push_wake(); end if;
  return n;
end $$;
revoke all on function public.ov_admin_test_notify() from public, anon;
grant execute on function public.ov_admin_test_notify() to authenticated;

-- teléfono del consultorio de cada cuenta (el que cargaron en Datos del centro), para escribirles por WhatsApp desde el panel
/* ov_admin_phones solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_admin_phones') then execute $fn$
create or replace function public.ov_admin_phones() returns table (owner uuid, phone text)
language sql stable security definer set search_path = public as $$
  select r.owner, nullif(trim(r.v->>'phone'), '') from public.ov_records r where r.k = 'cfg' and public.ov_is_admin();
$$;
$fn$; end if; end $guard$;
revoke all on function public.ov_admin_phones() from public, anon;
grant execute on function public.ov_admin_phones() to authenticated;
