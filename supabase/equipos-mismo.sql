set lock_timeout = '8s';
-- 1.159: el mismo equipo que vuelve a entrar (con otro número: borró datos del navegador o ventana privada) no ocupa otro lugar del plan.
alter table public.ov_devices add column if not exists fp text;

create or replace function public.ov_device_same(p_id text, p_fp text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); old text; f text := left(coalesce(p_fp, ''), 300);
begin
  if uid is null or length(f) < 20 or coalesce(p_id, '') !~ '^[A-Za-z0-9_-]{12,64}$' then return jsonb_build_object('ok', false); end if;
  perform pg_advisory_xact_lock(hashtext('ovdev' || uid::text));
  if exists (select 1 from public.ov_devices where owner = uid and id = p_id) then
    update public.ov_devices set fp = f where owner = uid and id = p_id and fp is distinct from f;
    return jsonb_build_object('ok', true, 'same', false);
  end if;
  -- solo si el anterior está quieto (no se ve hace 3 minutos): dos equipos iguales usados a la vez siguen contando dos
  select id into old from public.ov_devices where owner = uid and fp = f and removed_at is null and last_seen < now() - interval '3 minutes' order by last_seen desc limit 1;
  if old is null then return jsonb_build_object('ok', true, 'same', false); end if;
  update public.ov_devices set id = p_id, last_seen = now() where owner = uid and id = old;
  return jsonb_build_object('ok', true, 'same', true);
end $$;
revoke all on function public.ov_device_same(text, text) from public, anon;
grant execute on function public.ov_device_same(text, text) to authenticated;
