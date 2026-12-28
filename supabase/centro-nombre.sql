set lock_timeout = '8s';
-- 1.160: quien administra el centro (dueño, socios, secretaría con acceso total) cambia cómo se ve cada odontólogo en el centro.
-- Solo cambia el nombre del vínculo: la cuenta personal del odontólogo queda como está.
create or replace function public.ov_center_rename(p_member uuid, p_name text) returns boolean
language plpgsql security definer set search_path = public as $$
declare cb uuid := public.ov_center_boss(); nm text := left(trim(coalesce(p_name, '')), 60); n int;
begin
  if cb is null or not public.ov_center_on(cb) or length(nm) < 2 then return false; end if;
  update public.ov_center_link set name = nm, upd = now() where center = cb and member = p_member and status <> 'baja';
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.ov_center_rename(uuid, text) from public, anon;
grant execute on function public.ov_center_rename(uuid, text) to authenticated;
