-- Promoción «todo diciembre gratis» (hasta el 31/12/2026): toda cuenta en prueba llega, como mínimo, hasta el 31/12/2026.
-- No reemplaza ninguna función existente: agrega su propio disparador. Se puede volver a correr.

create or replace function public.ov_dic_gratis() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.plan = 'prueba' and current_date <= date '2026-12-31' and (new.trial_until is null or new.trial_until < date '2026-12-31') then
    new.trial_until := date '2026-12-31';
  end if;
  return new;
end $$;

drop trigger if exists ov_dic_gratis on public.ov_accounts;
create trigger ov_dic_gratis before insert on public.ov_accounts for each row execute function public.ov_dic_gratis();

-- las cuentas que ya estaban en prueba también
update public.ov_accounts set trial_until = date '2026-12-31'
 where plan = 'prueba' and current_date <= date '2026-12-31' and (trial_until is null or trial_until < date '2026-12-31');
