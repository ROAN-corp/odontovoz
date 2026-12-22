-- SalaVoz · CÓDIGO CORTO de cada equipo (1.105): 7 letras y números fáciles de escribir en un televisor viejo.
-- En el televisor se abre odontovoz.com.ar/tv y se escribe el código; el link largo sigue andando.
-- Se puede repetir sin problema.

alter table public.ov_sala_dev add column if not exists short text;
create unique index if not exists ov_sala_dev_short on public.ov_sala_dev (short);

create or replace function public.ov_sala_short_gen() returns text
language plpgsql volatile set search_path = public as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; r text; b bytea; i int;
begin
  loop
    b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex'); r := '';
    for i in 0..6 loop r := r || substr(a, 1 + (get_byte(b, i) % length(a)), 1); end loop;
    exit when not exists (select 1 from public.ov_sala_dev where short = r);
  end loop;
  return r;
end $$;
revoke all on function public.ov_sala_short_gen() from public, anon, authenticated;

create or replace function public.ov_sala_short_trg() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.short is null then new.short := public.ov_sala_short_gen(); end if;
  return new;
end $$;
drop trigger if exists ov_sala_dev_short_t on public.ov_sala_dev;
create trigger ov_sala_dev_short_t before insert on public.ov_sala_dev for each row execute function public.ov_sala_short_trg();

-- los equipos que ya existían reciben su código
update public.ov_sala_dev set short = public.ov_sala_short_gen() where short is null;

-- el dueño ve el código corto de cada equipo
/* ov_sala_dev_codes solo se crea si todavía no existe: hay una versión más nueva en un archivo posterior y volver a correr este no tiene que pisarla (scripts/guardar-sql.py) */
do $guard$ begin if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ov_sala_dev_codes') then execute $fn$
create or replace function public.ov_sala_dev_codes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o uuid := auth.uid();
begin
  if o is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'short', d.short)) from public.ov_sala_dev d where d.owner = o), '[]'::jsonb);
end $$;
$fn$; end if; end $guard$;
revoke all on function public.ov_sala_dev_codes() from public, anon;
grant execute on function public.ov_sala_dev_codes() to authenticated;

-- el televisor o la tablet cambia el código corto por el equipo (devuelve el código largo, o nada)
create or replace function public.ov_sala_resolve(p_c text) returns text
language plpgsql stable security definer set search_path = public as $$
declare c text := upper(regexp_replace(coalesce(p_c, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if length(c) <> 7 then return null; end if;
  return (select d.token from public.ov_sala_dev d where d.short = c limit 1);
end $$;
revoke all on function public.ov_sala_resolve(text) from public;
grant execute on function public.ov_sala_resolve(text) to anon, authenticated;
