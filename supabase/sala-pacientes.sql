-- SalaVoz · sacar un turno desde el tótem: el paciente que ya se atendió escribe su documento y el tótem lo reconoce.
-- La app manda (cuando SalaVoz y el turnero online están encendidos) una lista mínima de sus pacientes: documento, nombre, apellido y obra social.
-- No se guarda el teléfono ni ningún dato de salud. Nadie puede leer la tabla directamente: solo estas dos funciones.

create table if not exists public.ov_sala_pat (
  owner uuid not null,
  dni text not null,
  first text not null default '',
  last text not null default '',
  cov text not null default '',
  upd timestamptz not null default now(),
  primary key (owner, dni)
);
alter table public.ov_sala_pat enable row level security;
revoke all on public.ov_sala_pat from anon, authenticated;

-- la app sube su lista de pacientes (de a pedazos; el primero con p_reset = true limpia la anterior)
create or replace function public.ov_sala_pats_sync(p_list jsonb, p_reset boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid := public.ov_owner(); x jsonb; v text; n int := 0;
begin
  if o is null or not public.ov_sala_on(o) then return jsonb_build_object('ok', false, 'off', true); end if;
  if coalesce(p_reset, false) then delete from public.ov_sala_pat where owner = o; end if;
  if p_list is not null and jsonb_typeof(p_list) = 'array' then
    for x in select e from jsonb_array_elements(p_list) e limit 500 loop
      v := regexp_replace(coalesce(x->>'dni', ''), '\D', '', 'g');
      continue when length(v) < 6 or length(v) > 9;
      insert into public.ov_sala_pat (owner, dni, first, last, cov) values (o, v, left(coalesce(x->>'first', ''), 40), left(coalesce(x->>'last', ''), 40), left(coalesce(x->>'cov', ''), 40))
        on conflict (owner, dni) do update set first = excluded.first, last = excluded.last, cov = excluded.cov, upd = now();
      n := n + 1;
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'n', n);
end $$;
revoke all on function public.ov_sala_pats_sync(jsonb, boolean) from public, anon;
grant execute on function public.ov_sala_pats_sync(jsonb, boolean) to authenticated;

-- el tótem pregunta si ese documento es de un paciente (con el mismo límite de intentos que la llegada)
/* ov_sala_pat_find solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_pat_find') then execute $fn$
create or replace function public.ov_sala_pat_find(p_token text, p_dni text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.ov_sala_dev; v text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); n int; r public.ov_sala_pat;
begin
  select * into d from public.ov_sala_dev where token = coalesce(p_token, '') and kind = 'totem';
  if not found or not public.ov_sala_on(d.owner) then return jsonb_build_object('ok', false, 'msg', 'Este equipo no está habilitado.'); end if;
  if length(v) < 6 or length(v) > 9 then return jsonb_build_object('ok', false, 'msg', 'Escribí tu número de documento completo.'); end if;
  select count(*) into n from public.ov_sala_fail where token = d.token and at > now() - interval '10 minutes';
  if n >= 25 then return jsonb_build_object('ok', false, 'msg', 'Demasiados intentos. Avisá en el consultorio.'); end if;
  select * into r from public.ov_sala_pat where owner = d.owner and dni = v;
  if not found then
    insert into public.ov_sala_fail (token) values (d.token);
    return jsonb_build_object('ok', true, 'found', false);
  end if;
  return jsonb_build_object('ok', true, 'found', true, 'first', r.first, 'last', r.last, 'cov', r.cov);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_pat_find(text, text) from public;
grant execute on function public.ov_sala_pat_find(text, text) to anon, authenticated;
