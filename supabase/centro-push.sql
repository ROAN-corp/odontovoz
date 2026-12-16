-- Centro en red · aviso al celular del odontólogo (con la app cerrada) cuando la secretaría o la administración del centro
-- marca que el paciente llegó, cancela o mueve un turno suyo. Se apoya en la cola de avisos de push.sql / webpush.sql.
-- Se puede volver a correr sin problema.
create or replace function public.ov_push_enq_cact() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text; dy text; st int;
begin
  if not (exists (select 1 from public.ov_push_tokens t where t.owner = new.member)
          or exists (select 1 from public.ov_wpush_subs w where w.owner = new.member)) then return new; end if;
  select r->>'n', a.day, (r->>'t')::int into nm, dy, st
    from public.ov_center_agenda a, jsonb_array_elements(a.rows) r where a.member = new.member and r->>'i' = new.appt limit 1;
  if nm is null then
    select trim(coalesce(q.data->>'first', '') || ' ' || coalesce(q.data->>'last', '')), q.data->>'date', (q.data->>'start')::int into nm, dy, st
      from public.ov_booking_req q where q.owner = new.member and q.code = new.appt limit 1;
  end if;
  insert into public.ov_push_q (owner, k, by_uid, new_v) values (new.member, 'centro-act', auth.uid(), jsonb_build_object(
    'act', new.act, 'st', new.data->>'st', 'n', coalesce(nm, ''), 'date', dy, 'start', st, 'nd', new.data->>'date', 'ns', new.data->>'start', 'w', new.data->>'what', 'id', new.id));
  perform public.ov_push_wake();
  return new;
end $$;
drop trigger if exists ov_push_cact_trg on public.ov_center_agenda_acts;
create trigger ov_push_cact_trg after insert on public.ov_center_agenda_acts
  for each row execute function public.ov_push_enq_cact();
