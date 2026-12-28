-- 1.158: la secretaría del centro hace indicaciones, recetas y pedidos de estudios desde la historia del paciente
-- (que sigue en solo lectura para todo lo demás). Lo que hace queda anotado en la historia compartida, a nombre del
-- odontólogo y diciendo quién lo preparó. Se puede volver a correr sin problema.
set lock_timeout = '8s';

create or replace function public.ov_chc_rx(p_dni text, p_owner uuid, p_e jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare c uuid := public.ov_center_hc_reader(); d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); a uuid; who text; n int;
begin
  if c is null or length(d) < 6 or not public.ov_center_knows(c, d) then return false; end if;
  if coalesce(p_e->>'id', '') = '' or coalesce(p_e->>'text', '') = '' then return false; end if;
  -- a nombre del odontólogo de la ficha, solo si es del centro y deja que la secretaría vea sus historias
  select l.member into a from public.ov_center_link l where l.center = c and l.member = p_owner and l.status = 'activo' and not l.nohc limit 1;
  select nullif(trim(m.name), '') into who from public.ov_members m where m.member = auth.uid() and m.owner = c;
  insert into public.ov_center_hc (center, dni, id, date, author, author_name, author_mat, room, kind, text, ref)
  values (c, d, 'rx-' || left(p_e->>'id', 50), (now() at time zone 'America/Argentina/Buenos_Aires')::date, coalesce(a, c),
          left(p_e->>'name', 80), left(p_e->>'mat', 40), null, 'nota',
          left(p_e->>'text', 3800) || ' (Preparado en secretaría' || coalesce(' por ' || left(who, 60), '') || '.)', null)
  on conflict (center, dni, id) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.ov_chc_rx(text, uuid, jsonb) from public, anon;
grant execute on function public.ov_chc_rx(text, uuid, jsonb) to authenticated;
