-- SalaVoz · llamados en orden: el llamado queda en el televisor hasta que el profesional marca «Ya pasó»
-- (antes se borraba solo a los 10 minutos). Se puede repetir sin problema.

-- el profesional marca que el paciente ya entró: sale de la lista de llamados del televisor
create or replace function public.ov_sala_done(p_k text, p_dest text default 'auto') returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); so uuid; n int; kk text := p_k;
begin
  if o is null then return false; end if;
  so := public.ov_sala_target(o, coalesce(p_dest, 'auto'));
  if so is null or not public.ov_sala_on(so) then return false; end if;
  if so <> o then kk := left(o::text, 8) || '~' || p_k; end if;
  update public.ov_sala_item set called = null, upd = now() where owner = so and k = kk;
  get diagnostics n = row_count; return n > 0;
end $$;
revoke all on function public.ov_sala_done(text, text) from public, anon;
grant execute on function public.ov_sala_done(text, text) to authenticated;

-- el televisor: los llamados se mantienen hasta que «ya pasó» (tope de 6 horas por si se olvidan)
create or replace function public.ov_sala_tv(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; W jsonb; C jsonb; seq bigint;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'tv';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este televisor no está habilitado.'); end if;
  update public.ov_sala_dev set seen_at = now() where token = d.token;
  select coalesce(jsonb_agg(jsonb_build_object('first', i.first, 'ini', i.ini, 'pro', i.pro, 'room', i.room, 'start', i.start, 'arr', i.arr) order by i.arr_at nulls last, i.start), '[]'::jsonb) into W
    from public.ov_sala_item i where i.owner = d.owner and i.st = 'llego';
  select coalesce(jsonb_agg(jsonb_build_object('first', i.first, 'ini', i.ini, 'room', i.room, 'pro', i.pro, 'at', (extract(epoch from i.called) * 1000)::bigint) order by i.called desc), '[]'::jsonb),
         coalesce(max((extract(epoch from i.called) * 1000)::bigint), 0) into C, seq
    from public.ov_sala_item i where i.owner = d.owner and i.st = 'en-atencion' and i.called is not null and i.called > now() - interval '6 hours';
  return jsonb_build_object('ok', true, 'wait', W, 'calls', C, 'seq', seq, 'cfg', coalesce((select cfg from public.ov_sala_cfg where owner = d.owner), '{}'::jsonb));
end $$;
revoke all on function public.ov_sala_tv(text) from public;
grant execute on function public.ov_sala_tv(text) to anon, authenticated;
