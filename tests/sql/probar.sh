#!/usr/bin/env bash
# Prueba de los SQL de Supabase en una base común (PostgreSQL), con las piezas de Supabase simuladas (stubs.sql).
# 1) Se aplican todos en orden sobre una base vacía.  2) ov_health() tiene que dar ok.
# 3) Cada archivo se vuelve a correr SOLO, como haría alguien por error, y ov_health() tiene que seguir en ok (no se pisan los nuevos).
# 4) Se rompe una función a propósito y ov_health() tiene que avisar.
# Uso:  bash tests/sql/probar.sh      (con psql configurado: PGHOST/PGUSER/PGPASSWORD, o  su postgres -c "bash tests/sql/probar.sh")
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; SQL="$HERE/../../supabase"; DB="${DB:-ovtest}"; T="$(mktemp -d)"; FALLAS=0; OKS=0
ok() { if [ "$1" = "0" ]; then OKS=$((OKS+1)); [ -n "${VERBOSE:-}" ] && echo "OK   $2"; else FALLAS=$((FALLAS+1)); echo "FALLA $2"; [ -n "${3:-}" ] && echo "$3" | head -8; fi; }
P() { psql -q -X -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
archivo() { sed '/create extension if not exists pg_net/d' "$SQL/$1.sql" > "$T/$1.sql"; echo "$T/$1.sql"; }
FILES=$(grep -v '^#' "$HERE/orden.txt" | grep -v '^$')
psql -q -X -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null 2>&1 || { echo "No se pudo crear la base de prueba"; exit 2; }
P -f "$HERE/stubs.sql" >/dev/null 2>"$T/e"; ok $? "se arman las piezas de Supabase simuladas" "$(cat "$T/e")"
for f in $FILES; do P -f "$(archivo $f)" >/dev/null 2>"$T/e"; ok $? "se aplica $f.sql en una base nueva" "$(cat "$T/e")"; done
# huella del estado: todas las funciones, reglas de acceso y avisos de cambios. Si volver a correr un archivo la cambia, pisó algo.
huella() { P -At -c "select md5(coalesce((select string_agg(p.oid::regprocedure::text || p.prosrc, '|' order by p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'), '') || coalesce((select string_agg(schemaname || tablename || policyname || cmd || coalesce(qual, '') || coalesce(with_check, '') || roles::text, '|' order by schemaname, tablename, policyname) from pg_policies where schemaname in ('public', 'storage')), '') || coalesce((select string_agg(pg_get_triggerdef(t.oid), '|' order by t.tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where not t.tgisinternal and n.nspname = 'public'), ''))" 2>/dev/null; }
salud() { P -At -c "select (ov_health()->>'ok')" 2>/dev/null; }
detalle() { P -At -c "select ov_health()->'faltan'" 2>&1; }
[ "$(salud)" = "true" ]; ok $? "ov_health() da ok con todo aplicado" "$(detalle)"
BASE="$(huella)"
for f in $FILES; do
  [ "$f" = "salud" ] && continue
  P -f "$(archivo $f)" >/dev/null 2>"$T/e"; ok $? "se puede volver a correr $f.sql" "$(cat "$T/e")"
  [ "$(salud)" = "true" ]; ok $? "después de volver a correr $f.sql ov_health() sigue ok" "$(detalle)"
  [ "$(huella)" = "$BASE" ]; ok $? "volver a correr $f.sql no cambió nada de lo instalado (no pisó versiones nuevas)"
  BASE="$(huella)"
done
P -c "create or replace function public.ov_key_ok(p_k text) returns boolean language sql as \$\$ select true \$\$;" >/dev/null 2>&1
[ "$(salud)" = "false" ] && detalle | grep -q "ov_key_ok"; ok $? "ov_health() avisa si una función queda en versión vieja"
P -f "$(archivo perfil-profesional)" >/dev/null 2>&1; [ "$(salud)" = "true" ]; ok $? "volver a correr el archivo nuevo repara el aviso"
P -c "grant select on public.ov_wpush_vapid to authenticated" >/dev/null 2>&1; [ "$(salud)" = "false" ]; ok $? "ov_health() avisa si la clave privada de los avisos queda legible"
P -c "revoke select on public.ov_wpush_vapid from authenticated" >/dev/null 2>&1
# saldo de hojas con IA, historial y uso (ia-uso.sql)
P -c "insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@x.com') on conflict do nothing" >/dev/null 2>&1
P -c "insert into public.ov_accounts (owner, email) values ('11111111-1111-1111-1111-111111111111', 'a@x.com') on conflict do nothing" >/dev/null 2>&1
[ "$(P -At -c "select public.ov_ai_take('11111111-1111-1111-1111-111111111111', 1)")" = "-1" ]; ok $? "sin hojas cargadas la lectura con IA no anda"
P -c "update public.ov_accounts set ai_sheets = 5 where owner = '11111111-1111-1111-1111-111111111111'" >/dev/null 2>&1
[ "$(P -At -c "select public.ov_ai_take('11111111-1111-1111-1111-111111111111', 2)")" = "3" ]; ok $? "leer 2 hojas descuenta 2 y quedan 3"
[ "$(P -At -c "select public.ov_ai_take('11111111-1111-1111-1111-111111111111', 4)")" = "-1" ]; ok $? "no deja leer más hojas de las que hay"
[ "$(P -At -c "select public.ov_ai_give('11111111-1111-1111-1111-111111111111', 2)")" = "5" ]; ok $? "si la lectura falla se devuelven las hojas"
[ "$(P -At -c "select ai_sheets from public.ov_accounts where owner = '11111111-1111-1111-1111-111111111111'")" = "5" ]; ok $? "el saldo quedó en 5"
P -c "update public.ov_accounts set plan = 'basico', notes = 'prueba' where owner = '11111111-1111-1111-1111-111111111111'" >/dev/null 2>&1
[ "$(P -At -c "select count(*) from public.ov_audit where owner = '11111111-1111-1111-1111-111111111111'")" = "1" ]; ok $? "un cambio de plan queda en el historial"
P -c "update public.ov_accounts set ai_sheets = ai_sheets - 1 where owner = '11111111-1111-1111-1111-111111111111'" >/dev/null 2>&1
[ "$(P -At -c "select count(*) from public.ov_audit where owner = '11111111-1111-1111-1111-111111111111'")" = "1" ]; ok $? "el saldo de hojas no llena el historial de cuentas"
# cancelar un turno desde el turnero (turnero-cancelar.sql)
U=11111111-1111-1111-1111-111111111111
P -c "insert into public.ov_booking (owner, slug, data) values ('$U', 'abc123xyz', '{\"cancelHours\": 24, \"wa\": \"5492990000000\"}') on conflict (owner) do update set slug = excluded.slug, data = excluded.data, enabled = true" >/dev/null 2>&1
P -c "delete from public.ov_booking_req where owner = '$U'" >/dev/null 2>&1
P -c "insert into public.ov_booking_req (owner, code, status, data) values ('$U', 'OV-AAAA', 'cargado', jsonb_build_object('date', to_char(now() + interval '5 days', 'YYYY-MM-DD'), 'start', 600, 'pro', 'p1', 'type', 'control', 'first', 'Ana', 'dni', '12345678', 'phone', '2994561234')), ('$U', 'OV-BBBB', 'cargado', jsonb_build_object('date', to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'), 'start', 1439, 'pro', 'p1', 'type', 'control', 'first', 'Beto', 'dni', '87654321', 'phone', '2990001111'))" >/dev/null 2>&1
Q() { P -At -c "select $1"; }
[ "$(Q "(public.ov_booking_find('abc123xyz', 'OV-AAAA', '99999999', '1234')->>'ok')")" = "false" ]; ok $? "el turno no aparece con un DNI que no es"
[ "$(Q "(public.ov_booking_find('abc123xyz', 'OV-AAAA', '12345678', '9999')->>'ok')")" = "false" ]; ok $? "con el código y el DNI pero sin los últimos 4 del celular no se ve el turno"
[ "$(Q "(public.ov_booking_find('abc123xyz', 'ov-aaaa', '12.345.678', '1234')->>'can_cancel')")" = "true" ]; ok $? "con el código y el DNI correctos se ve el turno y se puede cancelar"
[ "$(Q "(public.ov_booking_cancel('abc123xyz', 'OV-BBBB', '87654321', '1111')->>'ok')")" = "false" ]; ok $? "faltando menos de 24 h no deja cancelar online"
[ "$(Q "status from public.ov_booking_req where code = 'OV-BBBB'")" = "cargado" ]; ok $? "el turno de menos de 24 h queda como estaba"
[ "$(Q "(public.ov_booking_cancel('abc123xyz', 'OV-AAAA', '12345678', '1234', 'no puedo')->>'canceled')")" = "true" ]; ok $? "el paciente cancela su turno"
[ "$(Q "status from public.ov_booking_req where code = 'OV-AAAA'")" = "cancelar" ]; ok $? "el pedido queda para que la app lo tome"
[ "$(Q "(public.ov_booking_cancel('abc123xyz', 'OV-AAAA', '12345678', '1234')->>'canceled')")" = "true" ]; ok $? "cancelar dos veces no da error"
[ "$(Q "count(*) from public.ov_booking_fail where owner = '$U'")" = "2" ]; ok $? "los intentos con datos equivocados quedan anotados para frenar abusos"
for i in 1 2 3 4 5 6 7 8 9 10; do P -c "insert into public.ov_booking_req (owner, code, status, data) values ('$U', 'OV-Z$i', 'cancelado', jsonb_build_object('date', to_char(now() + interval '9 days', 'YYYY-MM-DD'), 'start', 600, 'dni', '1', 'cancel', jsonb_build_object('at', now())))" >/dev/null 2>&1; done
P -c "insert into public.ov_booking_req (owner, code, status, data) values ('$U', 'OV-CCCC', 'cargado', jsonb_build_object('date', to_char(now() + interval '6 days', 'YYYY-MM-DD'), 'start', 600, 'pro', 'p1', 'type', 'control', 'first', 'Cleo', 'dni', '55555555', 'phone', '2995550000'))" >/dev/null 2>&1
[ "$(Q "(public.ov_booking_cancel('abc123xyz', 'OV-CCCC', '55555555', '0000')->>'ok')")" = "false" ]; ok $? "tope de seguridad: con 10 cancelaciones en el día no deja cancelar más online"
# mis turnos desde el turnero (turnero-mis-turnos.sql)
P -c "delete from public.ov_booking_appt; delete from public.ov_booking_fail where owner = '$U'" >/dev/null 2>&1
P -c "insert into public.ov_booking_appt (owner, dni, tel4, day, start, pro, what, st) values ('$U', '30111222', '5678', (now() at time zone 'America/Argentina/Buenos_Aires')::date + 3, 600, 'Dra. Ejemplo', 'Control', 'confirmado'), ('$U', '30111222', '5678', (now() at time zone 'America/Argentina/Buenos_Aires')::date - 3, 600, 'Dra. Ejemplo', 'Viejo', 'pendiente'), ('$U', '40999888', '1111', (now() at time zone 'America/Argentina/Buenos_Aires')::date + 4, 700, 'Dra. Ejemplo', 'Otro paciente', 'pendiente')" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_booking_mine('abc123xyz', '30.111.222', '5678')->'appts')")" = "1" ]; ok $? "el paciente ve solo sus turnos que vienen (no los pasados ni los de otros)"
[ "$(Q "(public.ov_booking_mine('abc123xyz', '30111222', '5678')->'appts'->0->>'st')")" = "confirmado" ]; ok $? "se ve si el turno está confirmado"
[ "$(Q "jsonb_array_length(public.ov_booking_mine('abc123xyz', '30111222', '0000')->'appts')")" = "0" ]; ok $? "con otro final de celular no ve nada"
[ "$(Q "(public.ov_booking_mine('abc123xyz', '123', '5678')->>'ok')")" = "false" ]; ok $? "pide DNI completo y 4 números del celular"
P -c "insert into public.ov_booking_req (owner, code, status, data) values ('$U', 'OV-MINE', 'nuevo', jsonb_build_object('date', to_char(now() + interval '5 days', 'YYYY-MM-DD'), 'start', 900, 'pro', 'p1', 'type', 'control', 'dni', '22333444', 'phone', '2990001234'))" >/dev/null 2>&1
[ "$(Q "(public.ov_booking_mine('abc123xyz', '22333444', '1234')->'appts'->0->>'st')")" = "pedido" ]; ok $? "un pedido recién hecho (que la app no cargó) también se ve"
# avisos para los administradores (avisos-admin.sql)
A2=22222222-2222-2222-2222-222222222222
P -c "insert into public.ov_admins (user_id) values ('$U') on conflict do nothing; insert into public.ov_push_tokens (member, owner, device, token) values ('$U', '$U', 'dev1', 'tok1') on conflict do nothing; delete from public.ov_push_q; delete from public.ov_admin_notified; delete from public.ov_accounts where owner = '$A2'; delete from auth.users where id = '$A2'" >/dev/null 2>&1
P -c "insert into auth.users (id, email) values ('$A2', 'nuevo@x.com')" >/dev/null 2>&1
P -c "insert into public.ov_accounts (owner, email) values ('$A2', 'nuevo@x.com') on conflict do nothing" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_push_q where k = 'admin' and new_v->>'t' = 'Cuenta nueva en OdontoVoz' and new_v->>'to' = '$U'")" = "1" ]; ok $? "una cuenta nueva le avisa a los administradores (y a nadie más)"
P -c "update public.ov_accounts set status = 'activa', plan = 'basico', trial_until = (now() at time zone 'America/Argentina/Buenos_Aires')::date - 10, paid_until = (now() at time zone 'America/Argentina/Buenos_Aires')::date + 3 where owner = '$U'; update public.ov_accounts set status = 'suspendida' where owner = '$A2'; delete from public.ov_push_q" >/dev/null 2>&1
Q "public.ov_admin_sweep()" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_push_q where k = 'admin' and new_v->>'t' like '%vence en 3 días'")" = "1" ]; ok $? "a los 3 días del vencimiento avisa"
Q "public.ov_admin_sweep()" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_push_q where k = 'admin' and new_v->>'t' like '%vence en 3 días'")" = "1" ]; ok $? "el mismo aviso no se repite aunque se vuelva a revisar"
# celular de contacto y anuncios (contacto-anuncios.sql)
P -c "set test.uid = '$U'; select public.ov_set_contact('299 456-1234')" >/dev/null 2>&1
[ "$(Q "contact_phone from public.ov_accounts where owner = '$U'")" = "2994561234" ]; ok $? "el celular de contacto se guarda solo con números"
P -c "set test.uid = '$U'; select public.ov_set_contact('123')" >/dev/null 2>&1; [ "$(Q "contact_phone from public.ov_accounts where owner = '$U'")" = "2994561234" ]; ok $? "un celular no válido no se guarda"
[ "$(P -At -c "set test.uid = '$U'; select phone from public.ov_admin_phones() where owner = '$U'" | tail -1)" = "2994561234" ]; ok $? "el panel de administradores ve el celular de contacto"
P -c "delete from public.ov_announce" >/dev/null 2>&1
P -c "set test.uid = '$U'; select public.ov_admin_announce('Actualizamos a las 13 hs', 2, 'importante')" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_announce_get())")" = "1" ]; ok $? "un administrador publica un anuncio y la app lo ve"
P -c "set test.uid = '$A2'; select public.ov_admin_announce('Intento de alguien que no es administrador', 2)" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_announce")" = "1" ]; ok $? "quien no es administrador no puede publicar anuncios"
P -c "set test.uid = '$U'; select public.ov_admin_announce_stop((select id from public.ov_announce limit 1))" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_announce_get())")" = "0" ]; ok $? "retirar el anuncio lo saca de la app"
# SalaVoz: tótem, televisor y «pasar paciente» (sala.sql)
P -c "update public.ov_accounts set sala = false where owner = '$U'" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$U'; select public.ov_sala_sync('[]'::jsonb)->>'off'" | tail -1)" = "true" ]; ok $? "sin habilitar, SalaVoz no anda"
P -c "set test.uid = '$U'; select public.ov_admin_sala('$U', true)" >/dev/null 2>&1
[ "$(Q "sala from public.ov_accounts where owner = '$U'")" = "t" ]; ok $? "un administrador habilita SalaVoz"
P -c "set test.uid = '$A2'; select public.ov_admin_sala('$A2', true)" >/dev/null 2>&1
[ "$(Q "sala from public.ov_accounts where owner = '$A2'")" = "f" ]; ok $? "quien no es administrador no puede habilitarlo"
TT="$(P -At -c "set test.uid = '$U'; select public.ov_sala_dev_new('totem', 'Entrada')" | tail -1)"; TV="$(P -At -c "set test.uid = '$U'; select public.ov_sala_dev_new('tv', 'Sala')" | tail -1)"
[ "${#TT}" -ge 30 ] && [ "${#TV}" -ge 30 ]; ok $? "el dueño crea un tótem y un televisor con su código"
P -c "set test.uid = '$U'; select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"30111222\",\"first\":\"María\",\"ini\":\"P.\",\"start\":930,\"pro\":\"Dra. Pérez\",\"st\":\"pendiente\"},{\"k\":\"a2\",\"dni\":\"28999888\",\"first\":\"Juan\",\"ini\":\"G.\",\"start\":960,\"pro\":\"Dr. Ruiz\",\"st\":\"confirmado\"}]'::jsonb, '{\"title\":\"Consultorio\"}'::jsonb)" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_sala_find('$TT', '30.111.222')->'items')")" = "1" ]; ok $? "el tótem encuentra solo los turnos de ese DNI"
[ "$(Q "(public.ov_sala_find('$TT', '30111222')->'items'->0->>'first')")" = "María" ]; ok $? "el tótem muestra el nombre de pila"
[ "$(Q "(public.ov_sala_find('$TV', '30111222')->>'ok')")" = "false" ]; ok $? "un televisor no puede usarse como tótem"
[ "$(Q "(public.ov_sala_find('codigo-falso', '30111222')->>'ok')")" = "false" ]; ok $? "sin el código del equipo no se busca nada"
[ "$(Q "(public.ov_sala_arrive('$TT', '30111222', 'a2')->>'ok')")" = "false" ]; ok $? "no se puede marcar la llegada de otro turno con un DNI ajeno"
[ "$(Q "(public.ov_sala_arrive('$TT', '30111222', 'a1')->>'ok')")" = "true" ]; ok $? "el paciente marca que llegó"
[ "$(Q "jsonb_array_length(public.ov_sala_tv('$TV')->'wait')")" = "1" ]; ok $? "el televisor muestra al paciente en la sala de espera"
[ "$(Q "(public.ov_sala_tv('$TV')->'wait'->0->>'first')")" = "María" ]; ok $? "el televisor muestra el nombre de pila"
[ "$(Q "(public.ov_sala_tv('$TV')->'wait'->0)::text like '%30111222%'")" = "f" ]; ok $? "el televisor no muestra el DNI"
[ "$(Q "(public.ov_sala_tv('$TT')->>'ok')")" = "false" ]; ok $? "un tótem no puede usarse como televisor"
R="$(P -At -c "set test.uid = '$U'; select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"30111222\",\"first\":\"María\",\"ini\":\"P.\",\"start\":930,\"pro\":\"Dra. Pérez\",\"st\":\"pendiente\"},{\"k\":\"a2\",\"dni\":\"28999888\",\"first\":\"Juan\",\"ini\":\"G.\",\"start\":960,\"pro\":\"Dr. Ruiz\",\"st\":\"confirmado\"}]'::jsonb)" | tail -1)"
echo "$R" | grep -q '"k": "a1"'; ok $? "la app recibe la llegada del tótem para ponerla en la agenda"
[ "$(Q "st from public.ov_sala_item where owner = '$U' and k = 'a1'")" = "llego" ]; ok $? "una sincronización con datos viejos no borra la llegada"
R="$(P -At -c "set test.uid = '$U'; select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"30111222\",\"first\":\"María\",\"ini\":\"P.\",\"start\":930,\"pro\":\"Dra. Pérez\",\"st\":\"llego\",\"arr\":\"15:27\"}]'::jsonb)" | tail -1)"
echo "$R" | grep -q '"arrived": \[\]'; ok $? "la llegada se entrega una sola vez"
[ "$(Q "count(*) from public.ov_sala_item where owner = '$U'")" = "1" ]; ok $? "lo que ya no está en la agenda de hoy se borra"
P -c "set test.uid = '$U'; select public.ov_sala_call('a1', 'Consultorio 6')" >/dev/null 2>&1
[ "$(Q "(public.ov_sala_tv('$TV')->'calls'->0->>'room')")" = "Consultorio 6" ]; ok $? "«Pasar paciente» llama al paciente al consultorio en el televisor"
[ "$(Q "jsonb_array_length(public.ov_sala_tv('$TV')->'wait')")" = "0" ]; ok $? "el paciente llamado sale de la lista de espera"
for i in $(seq 1 26); do Q "public.ov_sala_find('$TT', '1999000$i')" >/dev/null 2>&1; done
[ "$(Q "(public.ov_sala_find('$TT', '19990001')->>'ok')")" = "false" ]; ok $? "tope de seguridad: demasiadas búsquedas sin resultado frenan el tótem"
P -c "set test.uid = '$U'; select public.ov_sala_dev_del('$TV')" >/dev/null 2>&1
[ "$(Q "(public.ov_sala_tv('$TV')->>'ok')")" = "false" ]; ok $? "un equipo borrado deja de funcionar"
P -c "set test.uid = '$U'; select public.ov_admin_sala('$U', false)" >/dev/null 2>&1
[ "$(Q "(public.ov_sala_find('$TT', '30111222')->>'ok')")" = "false" ]; ok $? "al quitar el servicio, el tótem deja de funcionar"
P -c "update public.ov_accounts set sala = true where owner = '$U'" >/dev/null 2>&1
P -c "set test.uid = '$U'; select public.ov_sala_dev_del('$TT')" >/dev/null 2>&1   # el plan incluye un tótem
TT2="$(P -At -c "set test.uid = '$U'; select public.ov_sala_dev_new('totem', 'Entrada 2')" | tail -1)"
P -c "set test.uid = '$U'; select public.ov_sala_sync('[{\"k\":\"b1\",\"dni\":\"27333444\",\"first\":\"Rosa\",\"ini\":\"L.\",\"start\":600,\"pro\":\"Dr. X\",\"st\":\"pendiente\"}]'::jsonb)" >/dev/null 2>&1
[ "$(Q "(public.ov_sala_find('$TT2', '27333444')->>'acc') is null")" = "t" ]; ok $? "un paciente que nunca aceptó los términos figura sin aceptar"
[ "$(Q "(public.ov_sala_accept('$TT2', '27333444', '1')->>'ok')")" = "true" ]; ok $? "el paciente acepta los términos en el tótem"
[ "$(Q "(public.ov_sala_find('$TT2', '27333444')->>'acc')")" = "1" ]; ok $? "queda guardada la versión que aceptó"
[ "$(Q "(public.ov_sala_accept('$TT2', '20000000', '1')->>'ok')")" = "false" ]; ok $? "no se puede aceptar a nombre de un DNI sin turno"
R="$(P -At -c "set test.uid = '$U'; select public.ov_sala_sync('[{\"k\":\"b1\",\"dni\":\"27333444\",\"first\":\"Rosa\",\"ini\":\"L.\",\"start\":600,\"pro\":\"Dr. X\",\"st\":\"pendiente\"}]'::jsonb)" | tail -1)"
echo "$R" | grep -q '"dni": "27333444"'; ok $? "la app recibe la aceptación para dejarla en la ficha del paciente"
R="$(P -At -c "set test.uid = '$U'; select public.ov_sala_sync('[{\"k\":\"b1\",\"dni\":\"27333444\",\"first\":\"Rosa\",\"ini\":\"L.\",\"start\":600,\"pro\":\"Dr. X\",\"st\":\"pendiente\"}]'::jsonb)" | tail -1)"
echo "$R" | grep -q '"acc": \[\]'; ok $? "la aceptación se informa una sola vez"
# centro odontológico: odontólogos con cuenta propia vinculados al centro (centro.sql)
D3=33333333-3333-3333-3333-333333333333
P -c "insert into auth.users (id, email) values ('$D3', 'odo3@x.com') on conflict do nothing; insert into public.ov_accounts (owner, email) values ('$D3', 'odo3@x.com') on conflict do nothing; delete from public.ov_center_link; delete from public.ov_center; update public.ov_accounts set centro = false" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_join('XXXXXXXX', 'Dra. A', '5')->>'ok'" | tail -1)" = "false" ]; ok $? "con un código que no existe no se puede unir"
CODE="$(P -At -c "set test.uid = '$U'; select public.ov_admin_centro('$U', true, 'Centro de prueba')" | tail -1)"
[ "${#CODE}" = "8" ]; ok $? "un administrador habilita el centro y se crea un código de 8 letras"
P -c "set test.uid = '$A2'; select public.ov_admin_centro('$A2', true)" >/dev/null 2>&1
[ "$(Q "centro from public.ov_accounts where owner = '$A2'")" = "f" ]; ok $? "quien no es administrador no puede habilitar un centro"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_join('$CODE', 'Dra. A', '5')->>'ok'" | tail -1)" = "true" ]; ok $? "un odontólogo se une con el código (queda pendiente)"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_me()->'link'->>'status'" | tail -1)" = "pendiente" ]; ok $? "el odontólogo ve su vínculo pendiente"
[ "$(P -At -c "set test.uid = '$U'; select public.ov_center_me()->'center'->'links'->0->>'room'" | tail -1)" = "5" ]; ok $? "el centro ve la solicitud con el consultorio"
P -c "set test.uid = '$A2'; select public.ov_center_set('$A2', 'activo', '9')" >/dev/null 2>&1
[ "$(Q "status from public.ov_center_link where member = '$A2'")" = "pendiente" ]; ok $? "un odontólogo no puede aprobarse a sí mismo"
P -c "set test.uid = '$U'; select public.ov_center_set('$A2', 'activo', '5')" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_me()->'link'->>'status'" | tail -1)" = "activo" ]; ok $? "el dueño del centro aprueba al odontólogo"
[ "$(P -At -c "set test.uid = '$D3'; select (public.ov_center_me()->'center')::text" | tail -1)" = "null" ]; ok $? "un tercero no ve nada del centro"
[ "$(P -At -c "set test.uid = '$D3'; select public.ov_center_join('$CODE', 'Dr. C', '7')->>'ok'" | tail -1)" = "true" ]; ok $? "otro odontólogo se une"
P -c "set test.uid = '$A2'; select public.ov_center_leave()" >/dev/null 2>&1
[ "$(Q "status from public.ov_center_link where member = '$A2'")" = "baja" ]; ok $? "el odontólogo se puede ir del centro"
P -c "set test.uid = '$U'; select public.ov_admin_centro('$U', false)" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D3'; select public.ov_center_join('$CODE', 'Dr. C', '7')->>'ok'" | tail -1)" = "false" ]; ok $? "si se quita el modo centro, el código deja de servir"
# centro: invitaciones, SalaVoz del centro, pacientes, historia compartida inalterable, turnero del centro (centro.sql, centro2.sql, sala.sql)
P -c "update public.ov_accounts set status = 'activa', sala = true, centro = true where owner = '$U'; update public.ov_accounts set status = 'activa', trial_until = (now() at time zone 'America/Argentina/Buenos_Aires')::date + 30 where owner in ('$A2', '$D3'); delete from public.ov_center_link; delete from public.ov_center_inv; delete from public.ov_sala_item; delete from public.ov_sala_dev" >/dev/null 2>&1
P -c "set test.uid = '$U'; select public.ov_admin_centro('$U', true, 'Centro de prueba')" >/dev/null 2>&1
CODE="$(Q "code from public.ov_center where owner = '$U'")"
INV="$(P -At -c "set test.uid = '$U'; select public.ov_center_invite('[{\"name\":\"Dra. Pérez\",\"room\":\"5\"},{\"name\":\"Dr. Ruiz\",\"room\":\"7\"}]'::jsonb)" | tail -1)"
T1="$(echo "$INV" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['token'])")"; T2="$(echo "$INV" | python3 -c "import sys,json; print(json.load(sys.stdin)[1]['token'])")"
[ "${#T1}" = "10" ]; ok $? "el centro crea invitaciones personales para una lista de odontólogos"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_join('$CODE', '', '', '$T1')->>'status'" | tail -1)" = "activo" ]; ok $? "con la invitación personal el odontólogo queda aprobado directamente"
P -c "set test.uid = '$D3'; select public.ov_center_join('$CODE', 'Dr. Otro', '9', '$T1')" >/dev/null 2>&1
[ "$(Q "status from public.ov_center_link where member = '$D3'")" = "pendiente" ]; ok $? "una invitación ya usada no sirve para aprobarse"
P -c "set test.uid = '$D3'; select public.ov_center_join('$CODE', '', '', '$T2')" >/dev/null 2>&1
[ "$(Q "status from public.ov_center_link where member = '$D3'")" = "activo" ]; ok $? "la segunda invitación aprueba al segundo odontólogo"
[ "$(Q "room from public.ov_center_link where member = '$A2'")" = "5" ] && [ "$(Q "name from public.ov_center_link where member = '$A2'")" = "Dra. Pérez" ]; ok $? "la invitación trae el nombre y el consultorio"
# SalaVoz del centro
TTC="$(P -At -c "set test.uid = '$U'; select public.ov_sala_dev_new('totem', 'Entrada')" | tail -1)"; TVC="$(P -At -c "set test.uid = '$U'; select public.ov_sala_dev_new('tv', 'Sala')" | tail -1)"
P -c "set test.uid = '$A2'; select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"30111222\",\"first\":\"María\",\"ini\":\"P.\",\"start\":930,\"pro\":\"Dra. Pérez\",\"st\":\"pendiente\",\"room\":\"Consultorio 5\"}]'::jsonb)" >/dev/null 2>&1
P -c "set test.uid = '$D3'; select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"28999888\",\"first\":\"Juan\",\"ini\":\"G.\",\"start\":960,\"pro\":\"Dr. Ruiz\",\"st\":\"pendiente\",\"room\":\"Consultorio 7\"}]'::jsonb)" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_sala_item where owner = '$U'")" = "2" ]; ok $? "los turnos de dos odontólogos con el mismo código de turno no se pisan en la sala del centro"
[ "$(Q "jsonb_array_length(public.ov_sala_find('$TTC', '30111222')->'items')")" = "1" ]; ok $? "el tótem del centro encuentra el turno de cualquiera de los odontólogos"
Q "public.ov_sala_arrive('$TTC', '30111222', (public.ov_sala_find('$TTC', '30111222')->'items'->0->>'k'))" >/dev/null 2>&1
R="$(P -At -c "set test.uid = '$D3'; select public.ov_sala_sync('[]'::jsonb)" | tail -1)"; echo "$R" | grep -q '"arrived": \[\]'; ok $? "la llegada de un paciente de otro odontólogo no le llega al que no es"
R="$(P -At -c "set test.uid = '$A2'; select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"30111222\",\"first\":\"María\",\"ini\":\"P.\",\"start\":930,\"pro\":\"Dra. Pérez\",\"st\":\"pendiente\",\"room\":\"Consultorio 5\"}]'::jsonb)" | tail -1)"; echo "$R" | grep -q '"k": "a1"'; ok $? "la llegada le llega al odontólogo del turno, con su código original"
P -c "set test.uid = '$A2'; select public.ov_sala_call('a1', 'Consultorio 5')" >/dev/null 2>&1
[ "$(Q "(public.ov_sala_tv('$TVC')->'calls'->0->>'room')")" = "Consultorio 5" ]; ok $? "el odontólogo llama a su paciente y el televisor del centro dice su consultorio"
# pacientes del centro
P -c "set test.uid = '$A2'; select public.ov_cpat_put('[{\"dni\":\"30.111.222\",\"first\":\"María\",\"last\":\"Pérez\",\"phone\":\"299 555-1234\",\"cov\":\"Particular\",\"age\":40}]'::jsonb)" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D3'; select public.ov_cpat_search('30111')->0->>'last'" | tail -1)" = "Pérez" ]; ok $? "otro odontólogo del centro encuentra al paciente por DNI"
[ "$(P -At -c "set test.uid = '$D3'; select public.ov_cpat_search('maría pér')->0->>'dni'" | tail -1)" = "30111222" ]; ok $? "y por nombre"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_cpat_search('30111')->0 ? 'agenda'" | tail -1)" = "f" ]; ok $? "el directorio solo tiene datos generales (sin agenda, caja ni notas)"
D4=44444444-4444-4444-4444-444444444444
P -c "insert into auth.users (id, email) values ('$D4', 'ajeno@x.com') on conflict do nothing; insert into public.ov_accounts (owner, email) values ('$D4', 'ajeno@x.com') on conflict do nothing" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D4'; select public.ov_cpat_search('30111')" | tail -1)" = "[]" ]; ok $? "quien no es del centro no ve los pacientes"
# historia clínica compartida
P -c "set test.uid = '$A2'; select public.ov_chc_add('30111222', '[{\"id\":\"n1\",\"date\":\"2026-11-20\",\"kind\":\"nota\",\"text\":\"Obturación pieza 36\",\"name\":\"Dra. Pérez\",\"mat\":\"MP 123\",\"room\":\"5\"}]'::jsonb)" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D3'; select jsonb_array_length(public.ov_chc_list('30111222')->'entries')" | tail -1)" = "0" ]; ok $? "sin el consentimiento del paciente, otro odontólogo no ve lo que hizo el primero"
[ "$(P -At -c "set test.uid = '$A2'; select jsonb_array_length(public.ov_chc_list('30111222')->'entries')" | tail -1)" = "1" ]; ok $? "cada odontólogo siempre ve lo suyo"
P -c "set test.uid = '$A2'; select public.ov_cpat_consent('30111222', 'decl')" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D3'; select public.ov_chc_list('30111222')->'entries'->0->>'name'" | tail -1)" = "Dra. Pérez" ]; ok $? "con el consentimiento, el otro odontólogo ve lo que se hizo antes, con su autor"
[ "$(P -At -c "set test.uid = '$D3'; select public.ov_chc_list('30111222')->'entries'->0->>'mine'" | tail -1)" = "false" ]; ok $? "y la marca como de otro"
P -c "update public.ov_center_hc set text = 'cambiado' where id = 'n1'" >/dev/null 2>&1; [ "$(Q "text from public.ov_center_hc where id = 'n1'")" = "Obturación pieza 36" ]; ok $? "la historia compartida no se puede modificar ni siquiera desde la base"
P -c "delete from public.ov_center_hc where id = 'n1'" >/dev/null 2>&1; [ "$(Q "count(*) from public.ov_center_hc where id = 'n1'")" = "1" ]; ok $? "ni borrar"
P -c "set test.uid = '$D3'; select public.ov_chc_add('30111222', '[{\"id\":\"n1\",\"date\":\"2026-11-21\",\"text\":\"Quiero pisar la nota\"}]'::jsonb)" >/dev/null 2>&1
[ "$(Q "text from public.ov_center_hc where id = 'n1'")" = "Obturación pieza 36" ]; ok $? "publicar con el mismo código no pisa un asiento existente"
[ "$(P -At -c "set test.uid = '$U'; select jsonb_array_length(public.ov_chc_access_log('30111222'))" | tail -1)" != "0" ]; ok $? "queda registrado quién consultó la historia y el dueño del centro lo ve"
[ "$(P -At -c "set test.uid = '$D4'; select public.ov_chc_list('30111222')->>'ok'" | tail -1)" = "false" ]; ok $? "quien no es del centro no puede consultar historias"
# 1.143: la historia del centro dentro de «Evolución clínica»: quién la puede leer (otro centro, pendiente, dado de baja)
D5=55555555-5555-5555-5555-555555555555; D6=66666666-6666-6666-6666-666666666666
P -c "insert into auth.users (id, email) values ('$D5', 'otro5@x.com'), ('$D6', 'odo6@x.com') on conflict do nothing; insert into public.ov_accounts (owner, email) values ('$D5', 'otro5@x.com'), ('$D6', 'odo6@x.com') on conflict do nothing; update public.ov_accounts set status = 'activa', trial_until = (now() at time zone 'America/Argentina/Buenos_Aires')::date + 30 where owner in ('$D4', '$D5', '$D6')" >/dev/null 2>&1
P -c "set test.uid = '$U'; select public.ov_admin_centro('$D4', true, 'Otro centro')" >/dev/null 2>&1
CODE2="$(Q "code from public.ov_center where owner = '$D4'")"
P -c "set test.uid = '$D5'; select public.ov_center_join('$CODE2', 'Dr. De Otro', '1')" >/dev/null 2>&1
P -c "set test.uid = '$D4'; select public.ov_center_set('$D5', 'activo', '1')" >/dev/null 2>&1
P -c "set test.uid = '$D5'; select public.ov_cpat_consent('30111222', 'decl')" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D5'; select jsonb_array_length(public.ov_chc_list('30111222')->'entries')" | tail -1)" = "0" ]; ok $? "un odontólogo de otro centro no ve nada del mismo DNI, ni con consentimiento en el suyo"
P -c "set test.uid = '$D5'; select public.ov_chc_add('30111222', '[{\"id\":\"otro1\",\"date\":\"2026-11-22\",\"text\":\"Nota del otro centro\"}]'::jsonb)" >/dev/null 2>&1
echo "$(P -At -c "set test.uid = '$A2'; select public.ov_chc_list('30111222')" | tail -1)" | grep -q 'otro centro'; [ $? != 0 ]; ok $? "y lo que carga el otro centro no aparece en este"
P -c "set test.uid = '$D6'; select public.ov_center_join('$CODE', 'Dr. Seis', '3')" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D6'; select public.ov_chc_list('30111222')->>'ok'" | tail -1)" = "false" ]; ok $? "pendiente de aprobación no puede leer la historia"
P -c "set test.uid = '$U'; select public.ov_center_set('$D6', 'activo', '3')" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D6'; select jsonb_array_length(public.ov_chc_list('30111222')->'entries')" | tail -1)" = "1" ]; ok $? "aprobado y con consentimiento, la lee"
P -c "set test.uid = '$U'; select public.ov_center_set('$D6', 'baja')" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$D6'; select public.ov_chc_list('30111222')->>'ok'" | tail -1)" = "false" ]; ok $? "dado de baja deja de leerla"
[ "$(P -At -c "set test.uid = '$U'; select public.ov_chc_add('30111222', '[{\"id\":\"imp1\",\"date\":\"2024-01-05\",\"text\":\"[Sistema anterior] Control\",\"name\":\"Dra. Importada\"}]'::jsonb)" | tail -1)" = "1" ] && [ "$(P -At -c "set test.uid = '$U'; select public.ov_chc_add('30111222', '[{\"id\":\"imp1\",\"date\":\"2024-01-05\",\"text\":\"[Sistema anterior] Control\",\"name\":\"Otra\"}]'::jsonb)" | tail -1)" = "0" ] && [ "$(Q "author_name from public.ov_center_hc where id = 'imp1'")" = "Dra. Importada" ]; ok $? "volver a enviar una nota no la repite ni le cambia el autor"
P -c "delete from public.ov_center_link where member in ('$D5', '$D6'); update public.ov_accounts set centro = false where owner = '$D4'" >/dev/null 2>&1
# turnero del centro
DIA="$(Q "to_char((now() at time zone 'America/Argentina/Buenos_Aires') + interval '3 days', 'YYYY-MM-DD')")"
P -c "delete from public.ov_booking where owner = '$A2'; insert into public.ov_booking (owner, slug, enabled, data) values ('$A2', 'dra0perez01', true, jsonb_build_object('types', '[{\"k\":\"control\",\"label\":\"Control\",\"dur\":30},{\"k\":\"endo\",\"label\":\"Endodoncia\",\"dur\":60}]'::jsonb, 'pros', '[{\"id\":\"p1\",\"name\":\"Dra. Pérez\",\"spec\":\"General\"}]'::jsonb, 'slots', jsonb_build_object('control', jsonb_build_object('$DIA', '[[\"p1\",600,30],[\"p1\",630,30]]'::jsonb))))" >/dev/null 2>&1
[ "$(Q "(public.ov_cbook_get('$CODE')->'dentists'->0->>'name')")" = "Dra. Pérez" ]; ok $? "la página del centro lista a los odontólogos con turnero activo"
[ "$(Q "jsonb_array_length(public.ov_cbook_get('$CODE')->'motives')")" = "1" ]; ok $? "los motivos son los que alguien tiene con horarios libres"
H="$(Q "(public.ov_cbook_get('$CODE')->'dentists'->0->>'h')")"
[ "$(Q "jsonb_array_length(public.ov_cbook_slots('$CODE', 'control')->'days'->'$DIA')")" = "2" ]; ok $? "se ven los horarios libres de ese motivo en el día"
[ "$(Q "public.ov_cbook_slots('$CODE', 'control', 'otroh')->'days' = '{}'::jsonb")" = "t" ]; ok $? "se puede filtrar por odontólogo"
[ "$(Q "(public.ov_cbook_request('$CODE', '$H', jsonb_build_object('type','control','date','$DIA','start',600,'dur',30,'pro','p1','first','Rosa','last','Lopez','dni','27333444','phone','2995551234'))->>'ok')")" = "true" ]; ok $? "el paciente pide turno con ese odontólogo"
[ "$(Q "count(*) from public.ov_booking_req where owner = '$A2' and data->>'dni' = '27333444'")" = "1" ]; ok $? "el pedido cae en la agenda de ese odontólogo (su propio turnero)"
[ "$(Q "(public.ov_cbook_request('$CODE', '$H', jsonb_build_object('type','control','date','$DIA','start',600,'dur',30,'pro','p1','first','Ana','last','Gomez','dni','20111000','phone','2995550000'))->>'ok')")" = "false" ]; ok $? "un horario ya tomado no se puede pedir de nuevo"
[ "$(Q "count(*) from public.ov_center_pat where center = '$U' and dni = '27333444'")" = "1" ]; ok $? "el paciente nuevo queda en el directorio del centro"
[ "$(Q "(public.ov_cbook_mine('$CODE', '30111222', '9999')->>'ok')")" = "false" ]; ok $? "«ya me atendí» con celular equivocado no da nada"
[ "$(Q "(public.ov_cbook_mine('$CODE', '30111222', '299 555-1234')->'dentists'->0->>'name')")" = "Dra. Pérez" ]; ok $? "«ya me atendí» con DNI y celular muestra los odontólogos que lo atendieron"
# 1.163: el centro elige quién aparece y qué prácticas se ofrecen con cada uno (centro-web.sql)
P -c "update public.ov_booking set data = data || jsonb_build_object('slots', jsonb_build_object('control', jsonb_build_object('$DIA', '[[\"p1\",630,30]]'::jsonb), 'endo', jsonb_build_object('$DIA', '[[\"p1\",700,60]]'::jsonb))) where owner = '$A2'" >/dev/null 2>&1
P -c "delete from public.ov_booking where owner = '$U'; insert into public.ov_booking (owner, slug, enabled, data) values ('$U', 'centro0x01', true, jsonb_build_object('types', '[{\"k\":\"control\",\"label\":\"Control\"},{\"k\":\"limpieza\",\"label\":\"Limpieza\"}]'::jsonb, 'pros', '[{\"id\":\"c1\",\"name\":\"Dr. Cargado\"}]'::jsonb, 'slots', jsonb_build_object('control', jsonb_build_object('$DIA', '[[\"c1\",480,30],[\"c1\",1170,30]]'::jsonb), 'limpieza', jsonb_build_object('$DIA', '[[\"c1\",480,30]]'::jsonb))))" >/dev/null 2>&1
CB() { P -At -c "set test.uid = '$U'; select $1" | tail -1; }
IT() { CB "(select i $2 from jsonb_array_elements(public.ov_center_book_status()->'items') i where i->>'name' = '$1')"; }
[ "$(IT 'Dr. Cargado' "->>'key'")" = "p:c1" ] && [ "$(IT 'Dr. Cargado' "->>'t0'")/$(IT 'Dr. Cargado' "->>'t1'")" = "480/1200" ]; ok $? "la lista muestra también a los cargados en la cuenta del centro, con su horario de punta a punta"
[ "$(IT 'Dra. Pérez' "->'types'->>1" | grep -c endo)" = "1" ]; ok $? "y las prácticas que ofrece cada uno"
[ "$(Q "string_agg(m->>'k', ',') from jsonb_array_elements(public.ov_cbook_get('$CODE')->'motives') m")" = "control,endo,limpieza" ] || [ "$(Q "string_agg(m->>'k', ',') from jsonb_array_elements(public.ov_cbook_get('$CODE')->'motives') m")" = "control,limpieza,endo" ]; ok $? "cada práctica aparece una sola vez en la página, aunque la tengan varios"
[ "$(CB "public.ov_center_book_cfg('p:c1', false)")" = "t" ] && [ "$(Q "count(*) from jsonb_array_elements(public.ov_cbook_get('$CODE')->'dentists') d where d->>'name' = 'Dr. Cargado'")" = "0" ]; ok $? "se puede ocultar a un profesional cargado en la cuenta del centro"
[ "$(IT 'Dr. Cargado' "->>'web'")" = "false" ]; ok $? "y queda en la lista como oculto, para volver a mostrarlo"
CB "public.ov_center_book_cfg('p:c1', true)" >/dev/null
[ "$(Q "count(*) from jsonb_array_elements(public.ov_cbook_get('$CODE')->'dentists') d where d->>'name' = 'Dr. Cargado'")" = "1" ]; ok $? "mostrarlo de nuevo"
[ "$(CB "public.ov_center_book_cfg('$A2', null, array['endo'])")" = "t" ]; ok $? "el centro destilda una práctica de un odontólogo"
[ "$(Q "(select d->'motives' from jsonb_array_elements(public.ov_cbook_get('$CODE')->'dentists') d where d->>'name' = 'Dra. Pérez')::text")" = '["control"]' ]; ok $? "la página ya no la ofrece con esa persona"
[ "$(Q "public.ov_cbook_slots('$CODE', 'endo')->'days' = '{}'::jsonb")" = "t" ]; ok $? "ni muestra horarios para esa práctica"
[ "$(Q "(public.ov_cbook_request('$CODE', '$H', jsonb_build_object('type','endo','date','$DIA','start',700,'dur',60,'pro','p1','first','Eva','last','Diaz','dni','22333444','phone','2995551111'))->>'ok')")" = "false" ]; ok $? "ni deja pedirla aunque la página esté vieja"
[ "$(Q "data->'slots'->'endo' ? '$DIA' from public.ov_booking where owner = '$A2'")" = "t" ]; ok $? "sin tocar lo que publicó el odontólogo"
[ "$(IT 'Dra. Pérez' "->>'hide'")" = '["endo"]' ] && [ "$(IT 'Dra. Pérez' "->'types'->>1" | grep -c endo)" = "1" ]; ok $? "en la configuración sigue apareciendo, destildada"
CB "public.ov_center_book_cfg('$A2', false, null)" >/dev/null
[ "$(Q "noweb from public.ov_center_link where center = '$U' and member = '$A2'")" = "t" ] && [ "$(Q "hide::text from public.ov_center_web where center = '$U' and k = '$A2'")" = "{endo}" ]; ok $? "ocultar a un vinculado no borra lo destildado"
CB "public.ov_center_book_cfg('$A2', true, array[]::text[])" >/dev/null
[ "$(Q "jsonb_array_length(public.ov_cbook_slots('$CODE', 'endo')->'days'->'$DIA')")" = "1" ]; ok $? "al volver a tildar, se ofrece de nuevo"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_book_cfg('p:c1', false)" | tail -1)" = "f" ]; ok $? "un odontólogo vinculado no puede cambiar la configuración del centro"
[ "$(CB "public.ov_center_book_cfg('$D4', false)")" = "f" ] && [ "$(CB "public.ov_center_book_cfg('p:noexiste', false)")" = "f" ]; ok $? "no se puede configurar a alguien que no es del centro"
[ "$(P -At -c "set role anon; select count(*) from public.ov_center_web" 2>&1 | grep -ci 'denied\|permiso')" != "0" ]; ok $? "la tabla nueva no se puede leer desde afuera"
# el «Profesional» de relleno de una cuenta sin odontólogos no aparece
P -c "update public.ov_booking set data = jsonb_set(data, '{pros}', (data->'pros') || '[{\"id\":\"pr1\",\"name\":\"Profesional\"}]'::jsonb) where owner = '$U'" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_cbook_src('$U', '$CODE') s where s.name = 'Profesional'")" = "0" ] && [ "$(Q "count(*) from public.ov_cbook_src('$U', '$CODE') s where s.name = 'Dr. Cargado'")" = "1" ]; ok $? "el profesional de relleno no sale en el turnero ni para dar turnos"
# «ya me atendí»: se ofrecen todos; primero quien lo atendió, aunque la historia sea importada (figura por nombre)
CB "public.ov_center_book_cfg('p:c1', true)" >/dev/null
P -c "insert into public.ov_booking (owner, slug, enabled, data) values ('$U', 'centro0x01', true, jsonb_build_object('types', '[{\"k\":\"control\",\"label\":\"Control\"}]'::jsonb, 'pros', '[{\"id\":\"c1\",\"name\":\"Dr. Cargado\"}]'::jsonb, 'slots', jsonb_build_object('control', jsonb_build_object('$DIA', '[[\"c1\",480,30]]'::jsonb)))) on conflict (owner) do update set data = excluded.data, enabled = true; insert into public.ov_center_pat (center, dni, data) values ('$U', '40111222', '{\"first\":\"Lola\",\"last\":\"Prueba\",\"phone\":\"2995554321\"}'::jsonb) on conflict (center, dni) do update set data = excluded.data, by_member = null" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_cbook_mine('$CODE', '40111222', '4321')->'dentists')")" = "2" ] && [ "$(Q "count(*) from jsonb_array_elements(public.ov_cbook_mine('$CODE', '40111222', '4321')->'dentists') d where (d->>'mine')::boolean")" = "0" ]; ok $? "un paciente sin historial igual puede elegir entre todos"
P -c "insert into public.ov_center_hc (center, dni, id, date, author, author_name, text) values ('$U', '40111222', 'imp9', '2025-03-01', '$U', 'CARGADO', 'nota importada')" >/dev/null 2>&1
[ "$(Q "(public.ov_cbook_mine('$CODE', '40111222', '4321')->'dentists'->0->>'name') || '/' || (public.ov_cbook_mine('$CODE', '40111222', '4321')->'dentists'->0->>'mine')")" = "Dr. Cargado/true" ]; ok $? "quien lo atendió va primero, también con la historia importada (figura solo por el nombre)"
# matrícula en la ficha impresa: la de «Mis datos profesionales» y la que escribe el centro
P -c "set test.uid = '$A2'; delete from public.ov_records where owner = '$A2' and (k = 'pros' or k like 'pf:%'); insert into public.ov_records (owner, k, v) values ('$A2', 'pros', '[{\"id\":\"p1\",\"name\":\"Dra. Pérez\"}]'::jsonb), ('$A2', 'pf:p1', '{\"mats\":[{\"n\":\"4321\",\"j\":\"Río Negro\"}]}'::jsonb)" >/dev/null 2>&1
FD() { Q "public.ov_sala_fdata('$U', '$A2', '{}'::jsonb, 'p1', 'Dra. Pérez', '40111222')->>'mat'"; }
[ "$(FD)" = "4321" ]; ok $? "la matrícula cargada en «Mis datos profesionales» sale en la ficha"
[ "$(CB "public.ov_center_mats()->'$A2'->>'own'")" = "4321" ]; ok $? "el centro ve la matrícula que tiene cada uno"
[ "$(CB "public.ov_center_mat_set('$A2', ' 999 ')")" = "t" ] && [ "$(FD)" = "999" ]; ok $? "la que escribe el centro manda"
CB "public.ov_center_book_cfg('$A2', null, array['endo'])" >/dev/null
[ "$(FD)" = "999" ]; ok $? "tocar las prácticas no borra la matrícula"
CB "public.ov_center_mat_set('$A2', '')" >/dev/null
[ "$(FD)" = "4321" ]; ok $? "borrarla vuelve a la del odontólogo"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_mat_set('$A2', '1')" | tail -1)" = "f" ]; ok $? "un vinculado no puede escribirla desde el centro"
P -c "delete from public.ov_center_pat where center = '$U' and dni = '40111222'" >/dev/null 2>&1
P -c "delete from public.ov_booking where owner = '$U'; delete from public.ov_center_web" >/dev/null 2>&1
# consultorio del centro dentro de la cuenta del odontólogo: horarios propios, SalaVoz separada y un consultorio más sin cambiar de plan
D5=55555555-5555-5555-5555-555555555555
P -c "insert into auth.users (id, email) values ('$D5', 'odo5@x.com') on conflict do nothing; insert into public.ov_accounts (owner, email, plan, status) values ('$D5', 'odo5@x.com', 'basico', 'activa') on conflict (owner) do update set plan = 'basico', max_locs = null, status = 'activa'" >/dev/null 2>&1
INV5="$(P -At -c "set test.uid = '$U'; select public.ov_center_invite('[{\"name\":\"Dr. Cinco\",\"room\":\"9\"}]'::jsonb)" | tail -1)"; T5="$(echo "$INV5" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['token'])")"
P -c "set test.uid = '$D5'; select public.ov_center_join('$CODE', '', '', '$T5')" >/dev/null 2>&1
[ "$(Q "max_locs from public.ov_accounts where owner = '$D5'")" = "2" ]; ok $? "al aprobarlo, su cuenta puede tener un consultorio más (el del centro) sin cambiar de plan"
P -c "set test.uid = '$U'; select public.ov_center_set('$D5', 'activo', '9')" >/dev/null 2>&1
[ "$(Q "max_locs from public.ov_accounts where owner = '$D5'")" = "2" ]; ok $? "aprobarlo de nuevo no suma otro consultorio"
# SalaVoz: los turnos del consultorio del centro van a la sala del centro; los demás, a su propia sala (si la tiene)
R="$(P -At -c "set test.uid = '$A2'; select public.ov_sala_sync('[]'::jsonb, null, 'propio')" | tail -1)"; echo "$R" | grep -q '"off": true'; ok $? "sin SalaVoz propia, lo que no es del centro no se manda a ninguna sala"
P -c "update public.ov_accounts set sala = true where owner = '$A2'; delete from public.ov_sala_item" >/dev/null 2>&1
P -c "set test.uid = '$A2'; select public.ov_sala_sync('[{\"k\":\"c1\",\"dni\":\"30111222\",\"first\":\"María\",\"ini\":\"P.\",\"start\":930,\"pro\":\"Dra. Pérez\",\"st\":\"pendiente\",\"room\":\"Consultorio 5\"}]'::jsonb, null, 'centro')" >/dev/null 2>&1
P -c "set test.uid = '$A2'; select public.ov_sala_sync('[{\"k\":\"p1\",\"dni\":\"28999888\",\"first\":\"Juan\",\"ini\":\"G.\",\"start\":960,\"pro\":\"Dra. Pérez\",\"st\":\"pendiente\",\"room\":\"Consultorio 1\"}]'::jsonb, null, 'propio')" >/dev/null 2>&1
[ "$(Q "count(*) from public.ov_sala_item where owner = '$U' and dni = '30111222'")" = "1" ] && [ "$(Q "count(*) from public.ov_sala_item where owner = '$U' and dni = '28999888'")" = "0" ]; ok $? "el turno del consultorio del centro va a la sala del centro y el otro no"
[ "$(Q "count(*) from public.ov_sala_item where owner = '$A2' and dni = '28999888'")" = "1" ]; ok $? "el otro turno va a su propia sala"
P -c "set test.uid = '$A2'; select public.ov_sala_call('c1', 'Consultorio 5', 'centro')" >/dev/null 2>&1
[ "$(Q "st from public.ov_sala_item where owner = '$U' and dni = '30111222'")" = "en-atencion" ]; ok $? "llamar a un paciente del centro lo llama en el televisor del centro"
# turnero del centro: solo los horarios del consultorio del centro
P -c "update public.ov_booking set data = data || jsonb_build_object('slots', jsonb_build_object('control', jsonb_build_object('$DIA', '[[\"p1\",600,30],[\"p1\",630,30],[\"p1\",900,30]]'::jsonb)), 'cslots', jsonb_build_object('control', jsonb_build_object('$DIA', '[[\"p1\",900,30]]'::jsonb))) where owner = '$A2'" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_cbook_slots('$CODE', 'control')->'days'->'$DIA')")" = "1" ] && [ "$(Q "(public.ov_cbook_slots('$CODE', 'control')->'days'->'$DIA'->0->>'t')")" = "900" ]; ok $? "el turnero del centro ofrece solo los horarios del consultorio del centro (no los de su otro consultorio)"
[ "$(Q "(public.ov_cbook_request('$CODE', '$H', jsonb_build_object('type','control','date','$DIA','start',600,'dur',30,'pro','p1','first','Ana','last','Gomez','dni','20111000','phone','2995550000'))->>'ok')")" = "false" ]; ok $? "no se puede pedir por el centro un horario de su otro consultorio"
[ "$(Q "(public.ov_cbook_request('$CODE', '$H', jsonb_build_object('type','control','date','$DIA','start',900,'dur',30,'pro','p1','first','Ana','last','Gomez','dni','20111000','phone','2995550000'))->>'ok')")" = "true" ]; ok $? "sí se puede pedir uno del consultorio del centro"
[ "$(Q "data->>'src' from public.ov_booking_req where owner = '$A2' and data->>'dni' = '20111000'")" = "centro" ]; ok $? "el pedido llega marcado como del centro"
[ "$(Q "jsonb_array_length(coalesce(data->'cslots'->'control'->'$DIA', '[]'::jsonb)) from public.ov_booking where owner = '$A2'")" = "0" ]; ok $? "el horario pedido sale de los disponibles del centro"
[ "$(Q "jsonb_array_length(data->'slots'->'control'->'$DIA') from public.ov_booking where owner = '$A2'")" = "3" ]; ok $? "y no toca los horarios de su otro consultorio"
# mudanza al centro: turnos en tanda a la agenda del odontólogo (mudanza-centro.sql)
DIA2="$(Q "to_char((now() at time zone 'America/Argentina/Buenos_Aires') + interval '4 days', 'YYYY-MM-DD')")"
P -c "delete from public.ov_push_q; delete from public.ov_push_tokens where owner = '$A2'; insert into public.ov_push_tokens (member, owner, device, token) values ('$A2', '$A2', 'd1', 'tok-de-prueba-mudanza')" >/dev/null 2>&1
P -c "update public.ov_booking set data = data || jsonb_build_object('slots', jsonb_build_object('control', jsonb_build_object('$DIA2', '[[\"p1\",600,30],[\"p1\",660,30]]'::jsonb))) where owner = '$A2'" >/dev/null 2>&1
LOTE="'[{\"date\":\"$DIA2\",\"start\":600,\"dur\":30,\"first\":\"Ana\",\"last\":\"Mudada\",\"dni\":\"25.000.111\",\"phone\":\"299 555-7777\",\"cov\":\"OSDE\",\"note\":\"Control\"},{\"date\":\"$DIA2\",\"start\":630,\"first\":\"Sin\",\"last\":\"Datos\"},{\"date\":\"2020-01-01\",\"start\":600,\"first\":\"Viejo\",\"last\":\"Turno\"}]'::jsonb"
M() { P -At -c "set test.uid = '$1'; select public.ov_cag_import('$2', $3)$4" | tail -1; }
[ "$(M $U $H "$LOTE" "->>'n'")" = "2" ]; ok $? "la mudanza carga los turnos futuros del odontólogo (también sin DNI ni celular)"
[ "$(Q "count(*) from public.ov_booking_req where owner = '$A2' and data->>'src' = 'mudanza' and status = 'nuevo'")" = "2" ]; ok $? "quedan para que los baje su app"
[ "$(Q "count(*) from public.ov_push_q where owner = '$A2'")" = "0" ]; ok $? "sin mandarle un aviso por cada uno"
[ "$(Q "count(*) from public.ov_booking_req where owner = '$A2' and data->>'src' = 'mudanza' and created_at > now() - interval '1 day'")" = "0" ]; ok $? "no cuentan para el tope de pedidos del turnero"
[ "$(Q "jsonb_array_length(data->'slots'->'control'->'$DIA2') from public.ov_booking where owner = '$A2'")" = "1" ]; ok $? "el horario ocupado deja de ofrecerse"
[ "$(M $U $H "$LOTE" "->>'dup'")" = "2" ]; ok $? "mandar la misma tanda de nuevo no duplica"
[ "$(Q "count(*) from public.ov_center_pat where center = '$U' and dni = '25000111'")" = "1" ]; ok $? "el paciente con DNI queda en el directorio del centro"
[ "$(M $D4 $H "$LOTE" "->>'ok'")" = "false" ]; ok $? "quien no administra el centro no puede cargar turnos en tanda"
P -c "insert into public.ov_booking_req (owner, code, data) select '$A2', 'OV-L' || i, jsonb_build_object('src', 'mudanza', 'date', '$DIA2', 'start', 700) from generate_series(1, 250) i" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$A2'; select count(*) from public.ov_booking_claim()" | tail -1)" = "200" ]; ok $? "la app baja de a 200 pedidos"
[ "$(Q "count(*) > 0 from public.ov_booking_req where owner = '$A2' and status = 'nuevo'")" = "t" ]; ok $? "los demás quedan para la tanda siguiente"
P -c "delete from public.ov_booking_req where owner = '$A2' and data->>'src' = 'mudanza'; delete from public.ov_push_tokens where owner = '$A2'; delete from public.ov_push_q" >/dev/null 2>&1
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_me()->'link'->>'h'" | tail -1)" = "$H" ]; ok $? "el odontólogo ve su identificador para armar el link personal (el mismo que usa el turnero del centro)"
[ "$(P -At -c "set test.uid = '$A2'; select public.ov_center_me()->'link'->>'code'" | tail -1)" = "$CODE" ]; ok $? "y el código del centro"
# OdontoLAB: laboratorios dentales conectados (lab.sql)
LB=aaaaaaaa-0000-0000-0000-00000000000a; LB2=aaaaaaaa-0000-0000-0000-00000000000b; DC=bbbbbbbb-0000-0000-0000-00000000000a; DC2=bbbbbbbb-0000-0000-0000-00000000000b; AD=cccccccc-0000-0000-0000-00000000000a
for u in $LB $LB2 $DC $DC2 $AD; do P -c "insert into auth.users (id, email) values ('$u', '$u@x.com') on conflict do nothing" >/dev/null 2>&1; P -c "insert into public.ov_accounts (owner, email) values ('$u', '$u@x.com') on conflict do nothing" >/dev/null 2>&1; done
P -c "insert into public.ov_admins (user_id) values ('$AD') on conflict do nothing" >/dev/null 2>&1
L() { P -At -c "set test.uid = '$1'; select $2" | tail -1; }
[ "$(L $LB "public.ov_lab_save('{\"name\":\"Laboratorio Otto\",\"city\":\"Neuquén\",\"specs\":[\"Zirconio\"],\"prices\":[{\"n\":\"Corona\",\"p\":\"90000\"}]}'::jsonb)->>'ok'")" = "true" ]; ok $? "un laboratorio se registra y carga su perfil"
[ "$(L $DC "jsonb_array_length(public.ov_lab_cities())")" = "0" ]; ok $? "un laboratorio sin aprobar no sale en el directorio"
[ "$(L $DC "public.ov_lab_join('$LB', 'Dr. Rodrigo', '123', 'Allen', '299')->>'ok'")" = "false" ]; ok $? "no se puede pedir vínculo a un laboratorio que no está en el directorio"
[ "$(L $DC "public.ov_admin_lab_set('$LB', '{\"status\":\"activo\"}'::jsonb)->>'ok'" 2>&1)" != "true" ]; ok $? "solo un administrador aprueba laboratorios"
P -At -c "set test.uid = '$AD'; select public.ov_admin_lab_set('$LB', '{\"status\":\"activo\",\"free\":true,\"verified\":true}'::jsonb)" >/dev/null 2>&1
[ "$(L $DC "public.ov_lab_cities()->0->>'city'")" = "Neuquén" ]; ok $? "aprobado, aparece en su ciudad"
[ "$(L $DC "jsonb_array_length(public.ov_lab_dir('Neuquén'))")" = "1" ]; ok $? "el odontólogo ve la lista de la ciudad"
[ "$(L $DC "(public.ov_lab_dir('Neuquén')->0->'stats'->>'nuevo')")" = "true" ]; ok $? "un laboratorio sin trabajos figura como «Nuevo»"
[ "$(L $DC "public.ov_lab_order_new(jsonb_build_object('lab','$LB','kind','Corona'))->>'ok'")" = "false" ]; ok $? "sin vínculo no se puede mandar un trabajo"
[ "$(L $DC "public.ov_lab_join('$LB', 'Dr. Rodrigo', '123', 'Allen', '299')->>'status'")" = "pendiente" ]; ok $? "el odontólogo pide vincularse y queda pendiente"
[ "$(L $LB "jsonb_array_length(public.ov_lab_sync()->'links')")" = "1" ]; ok $? "el laboratorio ve la solicitud"
[ "$(L $LB "public.ov_lab_link_set('$DC', 'activo')->>'ok'")" = "true" ]; ok $? "el laboratorio acepta"
OID=$(L $DC "public.ov_lab_order_new(jsonb_build_object('lab','$LB','kind','Corona zirconio','teeth','36','who','M. P.','age','54','shade','A2','due',(current_date+5)::text))->>'id'")
[ -n "$OID" ] && [ "$OID" != "null" ]; ok $? "el odontólogo manda una orden"
[ "$(L $LB "public.ov_lab_status('$OID', 'recibido')->>'ok'")" = "true" ]; ok $? "el laboratorio la recibe"
[ "$(L $DC "public.ov_lab_status('$OID', 'entregado')->>'ok'")" = "false" ]; ok $? "el odontólogo no puede marcar que el laboratorio entregó"
[ "$(L $DC2 "public.ov_lab_status('$OID', 'cancelado')->>'ok'")" = "false" ]; ok $? "otro odontólogo no toca la orden"
[ "$(L $DC2 "jsonb_array_length(public.ov_lab_sync()->'orders')")" = "0" ]; ok $? "otro odontólogo no ve la orden"
[ "$(L $LB "public.ov_lab_msg('$OID', 'Necesito la guía de color')->>'ok'")" = "true" ]; ok $? "mensaje en la orden"
[ "$(L $LB "public.ov_lab_status('$OID', 'proceso')->>'ok'")" = "true" ]; ok $? "en proceso"
[ "$(L $LB "public.ov_lab_status('$OID', 'entregado')->>'ok'")" = "true" ]; ok $? "entregado"
[ "$(L $DC "public.ov_lab_rate('$OID', 5, 'Muy bien')->>'ok'")" = "true" ]; ok $? "el odontólogo califica un trabajo entregado"
[ "$(L $LB "public.ov_lab_rate('$OID', 1, 'x')->>'ok'")" = "false" ]; ok $? "el laboratorio no se califica solo"
[ "$(L $DC "public.ov_lab_status('$OID', 'confirmado')->>'ok'")" = "true" ]; ok $? "el odontólogo confirma la recepción"
[ "$(L $DC "public.ov_lab_status('$OID', 'ajuste', 'No ajusta')->>'ok'")" = "true" ]; ok $? "pide un ajuste con motivo"
[ "$(L $LB "(public.ov_lab_stats('$LB')->>'docs')")" = "1" ]; ok $? "los números cuentan odontólogos vinculados"
[ "$(L $LB "public.ov_lab_sync()->'orders'->0->>'who'")" = "M. P." ]; ok $? "el laboratorio ve las iniciales que puso el odontólogo"
[ "$(L $LB "(public.ov_lab_sync()->'orders'->0) ? 'dni'")" = "f" ]; ok $? "y no recibe el DNI ni otros datos del paciente"
P -c "update public.ov_lab_event set body = 'x'" >/dev/null 2>&1; [ $? -ne 0 ]; ok $? "el historial de la orden no se puede modificar"
P -c "delete from public.ov_lab_event" >/dev/null 2>&1; [ $? -ne 0 ]; ok $? "ni borrar"
[ "$(L $DC "public.ov_lab_can_file('$OID/a.stl')")" = "t" ]; ok $? "el odontólogo puede subir archivos a su orden"
[ "$(L $LB "public.ov_lab_can_file('$OID/b.jpg')")" = "t" ]; ok $? "el laboratorio también"
[ "$(L $DC2 "public.ov_lab_can_file('$OID/a.stl')")" = "f" ]; ok $? "otro odontólogo no"
# invitación: «mi laboratorio de siempre»
TK=$(L $DC2 "public.ov_lab_inv_new('Lab de Roca', 'Dra. Ana', '456', 'Roca', '298')")
[ -n "$TK" ]; ok $? "el odontólogo arma la invitación"
[ "$(L $LB2 "public.ov_lab_save('{\"name\":\"Lab Roca\",\"city\":\"Roca\"}'::jsonb)->>'ok'")" = "true" ]; ok $? "el laboratorio invitado se registra (pendiente: todavía no pagó)"
[ "$(L $LB2 "public.ov_lab_claim('$TK')->>'ok'")" = "true" ]; ok $? "abre la invitación y queda vinculado"
[ "$(L $DC2 "public.ov_lab_order_new(jsonb_build_object('lab','$LB2','kind','Prótesis'))->>'ok'")" = "false" ]; ok $? "sin plan pago no recibe trabajos (nadie entra gratis)"
P -At -c "set test.uid = '$AD'; select public.ov_admin_lab_set('$LB2', jsonb_build_object('status','activo','plan_until', (current_date + 30)::text))" >/dev/null 2>&1
[ "$(L $DC2 "public.ov_lab_order_new(jsonb_build_object('lab','$LB2','kind','Prótesis'))->>'ok'")" = "true" ]; ok $? "con el plan pago ya recibe trabajos"
[ "$(L $DC "jsonb_array_length(public.ov_lab_cities())")" = "2" ]; ok $? "y aparece en el directorio de su ciudad"
# datos privados del laboratorio (stock, clientes, cobros)
[ "$(L $LB "public.ov_lab_data_set('stock', '[{\"n\":\"Zirconio\"}]'::jsonb)->>'ok'")" = "true" ]; ok $? "el laboratorio guarda sus datos privados"
[ "$(L $LB "public.ov_lab_data_get()->'stock'->'d'->0->>'n'")" = "Zirconio" ]; ok $? "y los lee"
[ "$(L $DC "public.ov_lab_data_get()::text")" = "{}" ]; ok $? "un odontólogo no ve los datos del laboratorio"
[ "$(L $LB2 "public.ov_lab_data_get()->'stock'::text")" = "" ]; ok $? "otro laboratorio tampoco"
[ "$(L $DC "public.ov_lab_data_set('stock', '[]'::jsonb)->>'ok'")" = "false" ]; ok $? "un odontólogo no puede escribir datos de laboratorio"
# cotización
[ "$(L $DC "public.ov_lab_quote_new('{\"kind\":\"Corona\",\"who\":\"J. G.\"}'::jsonb, array['$LB']::uuid[])->>'ok'")" = "true" ]; ok $? "pide cotización"
QID=$(L $LB "public.ov_lab_sync()->'quotes'->0->>'id'")
[ "$(L $LB "public.ov_lab_quote_answer('$QID', 85000, 6, 'Zirconio')->>'ok'")" = "true" ]; ok $? "el laboratorio responde con precio y días"
[ "$(L $DC "public.ov_lab_quote_pick('$QID', '$LB')->>'ok'")" = "true" ]; ok $? "el odontólogo elige y se arma la orden"
[ "$(L $LB "(select count(*) from jsonb_array_elements(public.ov_lab_sync()->'orders') o where (o->>'price')::numeric = 85000)")" = "1" ]; ok $? "la orden queda con el precio cotizado"
# SalaVoz: ficha FORN desde el tótem (sala-ficha.sql) y búsqueda en la agenda del centro (sala-centro.sql)
FC=f1f1f1f1-0000-0000-0000-000000000001; FD=f1f1f1f1-0000-0000-0000-000000000002
HOY="to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD')"
cat > "$T/ficha.sql" <<EOF
insert into auth.users (id, email) values ('$FC', 'fc@x.com'), ('$FD', 'fd@x.com') on conflict do nothing;
insert into public.ov_accounts (owner, email, plan, status, trial_until, centro, sala) values ('$FC', 'fc@x.com', 'consultorio', 'activa', current_date + 30, true, true)
  on conflict (owner) do update set centro = true, sala = true, status = 'activa', trial_until = excluded.trial_until;
insert into public.ov_accounts (owner, email, plan, status, trial_until) values ('$FD', 'fd@x.com', 'basico', 'activa', current_date + 30)
  on conflict (owner) do update set status = 'activa', trial_until = excluded.trial_until;
insert into public.ov_center (owner, code, name) values ('$FC', 'FICHA001', 'Centro Ficha') on conflict do nothing;
insert into public.ov_center_link (center, member, name, room, status) values ('$FC', '$FD', 'Dra. Ficha', '1', 'activo');
insert into public.ov_sala_dev (token, owner, kind, name) values ('totemficha', '$FC', 'totem', 'Entrada');
set test.uid = '$FC';
insert into public.ov_records (owner, k, v) values ('$FC', 'cfg', '{"addr":"Calle 1, Ciudad Prueba"}') on conflict (owner, k) do update set v = excluded.v;
set test.uid = '$FD';
insert into public.ov_records (owner, k, v) values
  ('$FD', 'pats', '[{"id":"x1","first":"Uno","last":"Inventado","dni":"30.111.222","phone":"2991234567","cov":"OSPE","age":30},{"id":"x2","first":"Uno","last":"Inventado","dni":"40999888","addr":"Otra casa"}]'),
  ('$FD', 'pd:x1', '{"prof":{"addr":"Calle Falsa 123","loc":"Pueblo","birth":"1990-03-15","afil":"123"}}'),
  ('$FD', 'pros', '[{"id":"p1","name":"Dra. Prueba","mat":"111","mats":[{"j":"Neuquén","n":"222"},{"j":"Río Negro","n":"999"}]}]');
insert into public.ov_records (owner, k, v) select '$FD', 'day:' || $HOY, '[{"id":"a1","pid":"x1","pro":"p1","start":600}]'::jsonb;
reset test.uid;
insert into public.ov_sala_item (owner, k, dni, first, start, pro, st, member) values ('$FC', left('$FD', 8) || '~a1', '30111222', 'Uno', 600, 'Dra. Ficha', 'pendiente', '$FD');
EOF
P -f "$T/ficha.sql" >/dev/null 2>"$T/e"; ok $? "datos para la ficha del tótem" "$(cat "$T/e")"
FK="f1f1f1f1~a1"; F() { Q "public.ov_sala_ficha('totemficha', '$1', '$FK')$2"; }
P -c "insert into public.ov_sala_cfg (owner, cfg) values ('$FC', '{\"pf\":false}') on conflict (owner) do update set cfg = excluded.cfg; update public.ov_sala_item set st = 'llego' where owner = '$FC'" >/dev/null 2>&1
[ "$(F 30111222 "->>'ok'")" = "false" ]; ok $? "apagado en los ajustes, el tótem no entrega la ficha"
P -c "update public.ov_sala_cfg set cfg = '{}' where owner = '$FC'; update public.ov_sala_item set st = 'pendiente' where owner = '$FC'" >/dev/null 2>&1
[ "$(F 30111222 "->>'ok'")" = "false" ]; ok $? "ni antes de avisar que llegó"
P -c "update public.ov_sala_item set st = 'llego' where owner = '$FC'" >/dev/null 2>&1
[ "$(F 40999888 "->>'ok'")" = "false" ]; ok $? "ni con el documento de otra persona"
R="$(F 30111222 "->'v'")"
echo "$R" | grep -q '"addr": "Calle Falsa 123"' && echo "$R" | grep -q '"birth": "1990-03-15"' && echo "$R" | grep -q '"afil": "123"'; ok $? "trae los datos de la ficha del paciente, con la app del odontólogo cerrada" "$R"
echo "$R" | grep -q '"mat": "999"' && echo "$R" | grep -q '"odon": "Dra. Prueba"' && echo "$R" | grep -q '"lugar": "Ciudad Prueba"'; ok $? "odontólogo, matrícula de Río Negro y lugar del centro" "$R"
[ "$(F 30111222 "->>'ok'")" = "true" ] && [ "$(F 30111222 "->>'ok'")" = "false" ]; ok $? "se puede imprimir dos veces, no más"
P -c "update public.ov_sala_item set prn = 0 where owner = '$FC'; update public.ov_center_link set status = 'baja' where center = '$FC'" >/dev/null 2>&1
[ "$(F 30111222 "->>'ok'")" = "false" ]; ok $? "si el odontólogo ya no está en el centro, no se leen sus datos"

# SalaVoz del centro para recepción (sala-recepcion.sql)
FS=f1f1f1f1-0000-0000-0000-000000000003
cat > "$T/rec.sql" <<EOF
insert into auth.users (id, email) values ('$FS', 'fs@x.com') on conflict do nothing;
update public.ov_center_link set status = 'activo' where center = '$FC';
delete from public.ov_sala_item where owner = '$FC';
delete from public.ov_sala_fail;
insert into public.ov_sala_dev (token, owner, kind, name) values ('tvficha', '$FC', 'tv', 'Sala');
EOF
P -f "$T/rec.sql" >/dev/null 2>"$T/e"; ok $? "datos para la recepción del centro" "$(cat "$T/e")"
FN() { Q "public.ov_sala_find('totemficha', '30111222')->'items'$1"; }
[ "$(Q "jsonb_array_length(public.ov_sala_find('totemficha', '30111222')->'items')")" = "1" ] && [ "$(FN "->0->>'pro'")" = "Dra. Ficha" ]; ok $? "por documento encuentra el turno en la ficha del odontólogo, con su app cerrada y sin estar en el directorio" "$(FN "")"
P -c "delete from public.ov_sala_item where owner = '$FC'; update public.ov_records set v = '[{\"id\":\"a1\",\"pid\":\"x1\",\"pro\":\"p1\",\"start\":600,\"loc\":\"otro\"}]' where owner = '$FD' and k like 'day:%'" >/dev/null 2>&1
[ "$(Q "jsonb_array_length(public.ov_sala_find('totemficha', '30111222')->'items')")" = "0" ]; ok $? "un turno de su otro consultorio no aparece en el tótem del centro"
P -c "update public.ov_records set v = '[{\"id\":\"a1\",\"pid\":\"x1\",\"pro\":\"p1\",\"start\":600}]' where owner = '$FD' and k like 'day:%'" >/dev/null 2>&1
[ "$(Q "public.ov_sala_pat_find('totemficha', '30111222')->>'first'")" = "Uno" ]; ok $? "«Ya soy paciente» reconoce al paciente de un odontólogo del centro"
[ "$(Q "public.ov_sala_find('totemficha', '30111222')->>'desk'")" = "true" ]; ok $? "el tótem sabe que hay recepción"
[ "$(Q "public.ov_sala_arrive('totemficha', '30111222', 'f1f1f1f1~a1')->>'ok'")" = "true" ]; ok $? "avisa que llegó"
RM() { P -At -c "set test.uid = '$1'; select $2" | tail -1; }
[ "$(RM $FC "public.ov_sala_room()->'items'->0->>'k'")" = "f1f1f1f1~a1" ]; ok $? "la cuenta del centro lo ve en su sala de espera" "$(RM $FC "public.ov_sala_room()")"
P -c "insert into public.ov_members (owner, member, email, name, role) values ('$FC', '$FS', 'fs@x.com', 'Secre', 'recepcion') on conflict do nothing" >/dev/null 2>"$T/e"; ok $? "se crea la secretaria del centro" "$(cat "$T/e")"
[ "$(RM $FS "public.ov_sala_room()->>'ok'")" = "true" ]; ok $? "y la secretaría también lo ve"
[ "$(RM $FD "public.ov_sala_room()->>'ok'")" = "false" ]; ok $? "un odontólogo vinculado no ve la sala de los demás"
[ "$(RM $FD "public.ov_sala_room_call('f1f1f1f1~a1', '9')")" = "f" ]; ok $? "ni puede llamar desde ahí"
[ "$(RM $FS "public.ov_sala_room_call('f1f1f1f1~a1', 'Consultorio 3')")" = "t" ]; ok $? "la secretaria lo llama al consultorio"
[ "$(Q "public.ov_sala_tv('tvficha')->'calls'->0->>'room'")" = "Consultorio 3" ]; ok $? "y sale en el televisor"
SY="select public.ov_sala_sync('[{\"k\":\"a1\",\"dni\":\"30111222\",\"first\":\"Uno\",\"ini\":\"I.\",\"start\":600,\"pro\":\"Dra. Prueba\",\"st\":\"llego\"}]'::jsonb, null, 'centro')"
R="$(P -At -c "set test.uid = '$FD'; $SY" | tail -1)"
echo "$R" | grep -q '"k": "a1"' && [ "$(Q "st from public.ov_sala_item where owner = '$FC' and k = 'f1f1f1f1~a1'")" = "en-atencion" ]; ok $? "la app del odontólogo se entera del llamado y no lo vuelve a poner en espera" "$R"
R="$(P -At -c "set test.uid = '$FD'; $SY" | tail -1)"
echo "$R" | grep -q '"called": \[\]'; ok $? "el aviso del llamado se entrega una sola vez" "$R"
[ "$(Q "public.ov_sala_here('totemficha', '55666777')->>'ok'")" = "true" ]; ok $? "sin turno encontrado, el paciente puede avisar en recepción"
[ "$(RM $FS "(select x->>'dni' from jsonb_array_elements(public.ov_sala_room()->'items') x where x->>'aviso' = 'true')")" = "55666777" ]; ok $? "recepción ve el aviso con el documento"
[ "$(Q "jsonb_array_length(public.ov_sala_find('totemficha', '55666777')->'items')")" = "0" ]; ok $? "el aviso no se muestra como un turno"
[ "$(RM $FS "public.ov_sala_room_del('aviso-55666777')")" = "t" ]; ok $? "recepción lo quita cuando ya lo atendió"
P -c "delete from public.ov_sala_item where owner = '$FC'; insert into public.ov_center_agenda (member, center, day, rows) values ('$FD', '$FC', to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'), '[{\"i\":\"z9\",\"t\":660,\"d\":30,\"n\":\"Dos Probando\",\"s\":\"llego\",\"a\":\"10:55\"}]') on conflict (member, day) do update set rows = excluded.rows" >/dev/null 2>"$T/e"; ok $? "turno marcado «Llegó» en la agenda del centro" "$(cat "$T/e")"
[ "$(RM $FS "public.ov_sala_room()->'items'->0->>'name'")" = "Dos Probando" ]; ok $? "lo marcado en la agenda también entra en la sala de espera"
[ "$(Q "public.ov_sala_tv('tvficha')->'wait'->0->>'first'")" = "Dos" ]; ok $? "y en el televisor"

# fichas FORN del día para recepción (sala-fichas.sql)
R="$(RM $FS "public.ov_sala_fichas()")"
echo "$R" | grep -q '"ok": true' && echo "$R" | grep -q '"k": "f1f1f1f1~a1"' && echo "$R" | grep -q '"addr": "Calle Falsa 123"' && echo "$R" | grep -q '"mat": "999"'; ok $? "la secretaria recibe las fichas de hoy de los odontólogos del centro" "$R"
[ "$(RM $FC "jsonb_array_length(public.ov_sala_fichas()->'items')")" = "1" ]; ok $? "y la cuenta del centro también"
[ "$(RM $FD "public.ov_sala_fichas()->>'ok'")" = "false" ]; ok $? "un odontólogo vinculado no recibe las fichas de los demás"
P -c "set role anon; select public.ov_sala_fichas()" >/dev/null 2>&1; [ $? != 0 ]; ok $? "sin sesión no se pueden pedir"
P -c "set role anon; select public.ov_sala_fdata('$FC', '$FD', '{}', 'p1', 'x', '1')" >/dev/null 2>&1; [ $? != 0 ]; ok $? "el armado interno de la ficha no se puede llamar de afuera"
P -c "update public.ov_records set v = '[{\"id\":\"a1\",\"pid\":\"x1\",\"pro\":\"p1\",\"start\":600,\"loc\":\"otro\"}]' where owner = '$FD' and k like 'day:%'" >/dev/null 2>&1
[ "$(RM $FS "jsonb_array_length(public.ov_sala_fichas()->'items')")" = "0" ]; ok $? "los turnos de su otro consultorio no entran"

# turnero del centro con todos los que atienden (centro-turnero.sql)
DIA2="to_char((now() at time zone 'America/Argentina/Buenos_Aires') + interval '2 days', 'YYYY-MM-DD')"
cat > "$T/tur.sql" <<EOF
insert into public.ov_booking (owner, slug, data) select '$FC', 'centroficha1', jsonb_build_object('pros', '[{"id":"c1","name":"Dr. De La Casa"},{"id":"c2","name":"Dra. Ficha"}]'::jsonb,
  'types', '[{"k":"control","label":"Control"}]'::jsonb, 'slots', jsonb_build_object('control', jsonb_build_object($DIA2, '[["c1",600,30],["c1",630,30],["c2",660,30]]'::jsonb)))
  on conflict (owner) do update set slug = excluded.slug, enabled = true, data = excluded.data;
insert into public.ov_booking (owner, slug, data) select '$FD', 'dentficha01', jsonb_build_object('pros', '[{"id":"p1","name":"Dra. Prueba","spec":"General"}]'::jsonb,
  'types', '[{"k":"control","label":"Control"}]'::jsonb, 'slots', '{}'::jsonb, 'cslots', jsonb_build_object('control', jsonb_build_object($DIA2, '[["p1",700,30],["p1",730,30]]'::jsonb)))
  on conflict (owner) do update set slug = excluded.slug, enabled = true, data = excluded.data;
EOF
P -f "$T/tur.sql" >/dev/null 2>"$T/e"; ok $? "datos del turnero del centro" "$(cat "$T/e")"
NM="(select string_agg(x->>'name', ',' order by x->>'name' collate \"C\") from jsonb_array_elements(public.ov_cbook_get('FICHA001')->'dentists') x)"
[ "$(Q "$NM")" = "Dr. De La Casa,Dra. Ficha" ]; ok $? "aparecen el vinculado y el profesional de la cuenta del centro, sin repetir al que está en los dos lados" "$(Q "$NM")"
HC="$(Q "(select x->>'h' from jsonb_array_elements(public.ov_cbook_get('FICHA001')->'dentists') x where x->>'name' = 'Dr. De La Casa')")"
D2="$(Q "$DIA2")"
[ "$(Q "(select string_agg(x->>'t', ',') from jsonb_array_elements(public.ov_cbook_slots('FICHA001', 'control', '$HC')->'days'->'$D2') x)")" = "600,630" ]; ok $? "el profesional del centro muestra solo sus horarios"
[ "$(Q "jsonb_array_length(public.ov_cbook_slots('FICHA001', 'control')->'days'->'$D2')")" = "4" ]; ok $? "sin elegir odontólogo se juntan los de todos"
REQ="{\"type\":\"control\",\"date\":\"$D2\",\"start\":600,\"dur\":30,\"pro\":\"c1\",\"first\":\"Ana\",\"last\":\"Ficticia\",\"dni\":\"50111222\",\"phone\":\"2995550000\"}"
[ "$(Q "public.ov_cbook_request('FICHA001', '$HC', '$REQ')->>'ok'")" = "true" ]; ok $? "se puede pedir turno con el profesional del centro"
[ "$(Q "owner::text from public.ov_booking_req where data->>'dni' = '50111222'")" = "$FC" ]; ok $? "el pedido llega a la cuenta del centro"
[ "$(Q "jsonb_array_length(public.ov_cbook_slots('FICHA001', 'control')->'days'->'$D2')")" = "3" ]; ok $? "y ese horario deja de ofrecerse"
HD="$(Q "(select x->>'h' from jsonb_array_elements(public.ov_cbook_get('FICHA001')->'dentists') x where x->>'name' = 'Dra. Ficha')")"
REQ2="{\"type\":\"control\",\"date\":\"$D2\",\"start\":700,\"dur\":30,\"pro\":\"p1\",\"first\":\"Beto\",\"last\":\"Ficticio\",\"dni\":\"50111333\",\"phone\":\"2995550001\"}"
[ "$(Q "public.ov_cbook_request('FICHA001', '$HD', '$REQ2')->>'ok'")" = "true" ] && [ "$(Q "owner::text from public.ov_booking_req where data->>'dni' = '50111333'")" = "$FD" ]; ok $? "con el vinculado, el pedido le llega a él"
[ "$(Q "public.ov_sala_dev_info('totemficha')->>'cc'")" = "FICHA001" ]; ok $? "el tótem del centro usa el turnero del centro"
[ "$(Q "public.ov_cbook_of_slug('centroficha1')->>'code'")" = "FICHA001" ] && [ "$(Q "public.ov_cbook_of_slug('dentficha01') = '{}'::jsonb")" = "t" ]; ok $? "el link viejo del centro lleva al del centro; el de un odontólogo no"
ST() { RM "$1" "(select x->>'$3' from jsonb_array_elements(public.ov_center_book_status()->'items') x where x->>'name' = '$2')"; }
[ "$(ST $FC "Dra. Ficha" st)" = "ok" ] && [ "$(ST $FC "Dr. De La Casa" st)" = "ok" ]; ok $? "la administración ve quién está publicado" "$(RM $FC "public.ov_center_book_status()")"
[ "$(RM $FD "public.ov_center_book_status()->>'ok'")" = "false" ]; ok $? "un odontólogo vinculado sin rol no ve ese estado"
P -c "update public.ov_booking set data = jsonb_set(data, '{cslots}', '{}'::jsonb) where owner = '$FD'" >/dev/null 2>&1
[ "$(ST $FC "Dra. Ficha" st)" = "sinhorarios" ]; ok $? "avisa si no cargó horarios en el consultorio del centro"
P -c "update public.ov_booking set enabled = false where owner = '$FD'" >/dev/null 2>&1
[ "$(ST $FC "Dra. Ficha" st)" = "apagado" ]; ok $? "avisa si tiene el turnero apagado"
P -c "update public.ov_booking set enabled = true where owner = '$FD'" >/dev/null 2>&1
[ "$(RM $FD "public.ov_center_book_set('$FD', false)")" = "f" ]; ok $? "un odontólogo sin rol no puede ocultar a nadie"
[ "$(RM $FC "public.ov_center_book_set('$FD', false)")" = "t" ] && [ "$(Q "(select count(*) from jsonb_array_elements(public.ov_cbook_get('FICHA001')->'dentists') x where x->>'name' = 'Dra. Ficha')")" = "0" ]; ok $? "la administración lo puede ocultar del turnero"
[ "$(ST $FC "Dra. Ficha" web)" = "false" ]; ok $? "y queda anotado como oculto"
RM $FC "public.ov_center_book_set('$FD', true)" >/dev/null
P -c "set role anon; select public.ov_cbook_src('$FC', 'FICHA001')" >/dev/null 2>&1; [ $? != 0 ]; ok $? "la lista interna no se puede pedir de afuera"
P -c "set role anon; select public.ov_center_book_status()" >/dev/null 2>&1; [ $? != 0 ]; ok $? "ni el estado sin sesión"

# Historia clínica desde la agenda del centro (centro-hc.sql)
HS=f1f1f1f1-0000-0000-0000-000000000009; HP=f1f1f1f1-0000-0000-0000-00000000000a
P -c "insert into auth.users (id, email) values ('$HS', 'hs@x.com'), ('$HP', 'hp@x.com') on conflict do nothing;
  delete from public.ov_accounts where owner in ('$HS', '$HP');
  insert into public.ov_members (owner, member, username, name, role, active) values ('$FC', '$HS', 'hsecre', 'Secre Prueba', 'recepcion', true), ('$FC', '$HP', 'hprof', 'Prof Prueba', 'profesional', true);
  update public.ov_records set v = '[{\"id\":\"a1\",\"pid\":\"x1\",\"pro\":\"p1\",\"start\":600}]' where owner = '$FD' and k like 'day:%';
  insert into public.ov_center_pat (center, dni, data, by_member) values ('$FC', '30111222', '{}'::jsonb, '$FD') on conflict (center, dni) do update set cons_at = null;
  insert into public.ov_center_hc (center, dni, id, author, author_name, date, kind, text) values ('$FC', '30111222', 'h-centro', '$FC', 'Del Centro', current_date, 'nota', 'del centro'), ('$FC', '30111222', 'h-indep', '$FD', 'Dra. Ficha', current_date, 'nota', 'del independiente');" >/dev/null 2>"$T/e"; ok $? "datos para la historia desde la agenda" "$(cat "$T/e")"
CH="$(Q "public.ov_cbook_handle('$FD', (select code from public.ov_center where owner = '$FC'))")"
P -c "insert into public.ov_center_agenda (member, center, day, rows) values ('$FD', '$FC', to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'), '[{\"i\":\"a1\",\"t\":600,\"d\":30,\"n\":\"Uno Inventado\"},{\"i\":\"z9\",\"t\":660,\"d\":30,\"n\":\"Dos Probando\"}]') on conflict (member, day) do update set rows = excluded.rows" >/dev/null 2>"$T/e"; ok $? "el turno está publicado en la agenda del centro" "$(cat "$T/e")"
[ "$(RM $HS "public.ov_cag_patient('$CH', 'a1')->>'dni'")" = "30111222" ] && [ "$(RM $HS "public.ov_cag_patient('$CH', 'z9')->>'dni'")" = "" ]; ok $? "la secretaría identifica al paciente de un turno publicado" "$(RM $HS "public.ov_cag_patient('$CH', 'z9')")"
[ "$(RM $HS "public.ov_cag_patient('$CH', 'no-existe')->>'ok'")" = "false" ]; ok $? "un turno que no está en la agenda del centro no dice nada"
HL="(select string_agg(x->>'text', ',' order by x->>'text') from jsonb_array_elements(public.ov_chc_list('30111222')->'entries') x)"
[ "$(RM $HS "$HL")" = "del centro,del independiente" ]; ok $? "la secretaría ve lo del centro y lo de los odontólogos, sin pedir consentimiento" "$(RM $HS "$HL")"
[ "$(RM $FD "public.ov_center_hc_optout('$FC', true)")" = "t" ] && [ "$(RM $HS "$HL")" = "del centro" ]; ok $? "el odontólogo que no lo permite queda afuera" "$(RM $HS "$HL")"
P -c "update public.ov_center_pat set cons_at = now() where center = '$FC' and dni = '30111222'" >/dev/null 2>&1
[ "$(RM $HS "$HL")" = "del centro" ]; ok $? "ni con el consentimiento del paciente si el odontólogo no quiere"
[ "$(RM $FD "public.ov_center_hc_mine()->0->>'off'")" = "true" ] && [ "$(RM $FD "public.ov_center_hc_optout('$FC', false)")" = "t" ] && [ "$(RM $HS "$HL")" = "del centro,del independiente" ]; ok $? "lo vuelve a permitir desde su app"
[ "$(Q "(select count(*) from public.ov_center_hc_access where member = '$HS')")" != "0" ]; ok $? "queda anotado quién la miró"
[ "$(RM $HP "public.ov_chc_list('30111222')->>'ok'")" = "false" ] && [ "$(RM $HP "public.ov_cag_patient('$CH', 'a1')->>'ok'")" = "false" ]; ok $? "otro puesto del equipo no, salvo que se lo tilde"
[ "$(RM $FC "public.ov_member_perms('$HS', '{\"hc\":false,\"ctr\":true}')->'perms'->>'hc'")" = "false" ]; ok $? "el dueño puede destildarlo"
[ "$(RM $HS "public.ov_chc_list('30111222')->>'ok'")" = "false" ] && [ "$(RM $HS "public.ov_cag_patient('$CH', 'a1')->>'ok'")" = "false" ]; ok $? "destildada deja de verla"
[ "$(RM $FC "public.ov_member_perms('$HP', '{\"hc\":true}')->>'ok'")" = "true" ] && [ "$(RM $HP "public.ov_chc_list('30111222')->>'ok'")" = "true" ]; ok $? "tildado a otra persona, la ve"
P -c "set role anon; select public.ov_cag_patient('$CH', 'a1')" >/dev/null 2>&1; [ $? != 0 ]; ok $? "sin sesión no se puede pedir"


# 1.154: la ficha de papel se completa con la ficha del centro, y la secretaría ve la historia entera (centro-secretaria.sql)
SP() { Q "(select coalesce(addr,'') || '|' || coalesce(loc,'') from public.ov_sala_split($1, $2))"; }
[ "$(SP "'Calle Inventada 173, Cipolletti, Río Negro'" "''")" = "Calle Inventada 173|Cipolletti" ]; ok $? "separa domicilio y localidad" "$(SP "'Calle Inventada 173, Cipolletti, Río Negro'" "''")"
[ "$(SP "'Mitre 5, 2° B'" "''")" = "Mitre 5, 2° B|" ] && [ "$(SP "'Sarmiento 10, Neuquén'" "''")" = "Sarmiento 10|Neuquén" ] && [ "$(SP "'Calle 1, barrio Norte'" "'Roca, Río Negro'")" = "Calle 1, barrio Norte|Roca" ]; ok $? "no confunde piso ni barrio con la localidad"
# el odontólogo tiene una ficha pelada; el centro, la completa (importada)
P -c "set test.uid = '$FC'; insert into public.ov_records (owner, k, v) values
  ('$FC', 'pats', '[{\"id\":\"c1\",\"first\":\"Dos\",\"last\":\"Importada\",\"dni\":\"27000111\",\"addr\":\"Inventada 173, Cipolletti, Río Negro\",\"birth\":\"1997-05-06\",\"afil\":\"112233400\",\"cov\":\"Sancor\"}]'),
  ('$FC', 'pd:c1', '{\"notes\":[{\"id\":\"n1\",\"text\":\"vieja\"}]}') on conflict (owner, k) do update set v = excluded.v" >/dev/null 2>"$T/e"; ok $? "ficha del centro de prueba" "$(cat "$T/e")"
P -c "set test.uid = '$FD'; insert into public.ov_records (owner, k, v) values
  ('$FD', 'pats', '[{\"id\":\"x3\",\"first\":\"Dos\",\"last\":\"Importada\",\"dni\":\"27000111\",\"phone\":\"299\",\"cov\":\"Particular\",\"debt\":5000}]'),
  ('$FD', 'pd:x3', '{\"notes\":[{\"id\":\"n2\",\"text\":\"del odontologo\"}],\"ledger\":[{\"amount\":99}],\"budgets\":[{\"total\":88}],\"tx\":[{\"id\":\"t1\",\"label\":\"Arreglo\",\"price\":77}],\"images\":[{\"id\":\"foto1\"}]}'),
  ('$FD', 'pats-x', '[]') on conflict (owner, k) do update set v = excluded.v" >/dev/null 2>"$T/e"; ok $? "ficha del odontólogo de prueba" "$(cat "$T/e")"
P -c "set test.uid = '$FD'; update public.ov_records set v = '[{\"id\":\"p1\",\"name\":\"Dra. Prueba\",\"pct\":60,\"mats\":[{\"j\":\"Río Negro\",\"n\":\"999\"}]}]' where owner = '$FD' and k = 'pros'" >/dev/null 2>&1
FV="public.ov_sala_fdata('$FC', '$FD', '{\"first\":\"Dos\",\"last\":\"Importada\",\"phone\":\"299\",\"cov\":\"Particular\"}', 'p1', 'Dra. Ficha', '27000111')"
FL="$(Q "(select concat_ws('|', v->>'addr', v->>'loc', v->>'birth', v->>'afil', v->>'cov', v->>'mat', v->>'lugar') from (select $FV as v) z)")"
[ "$FL" = "Inventada 173|Cipolletti|1997-05-06|112233400|Sancor|999|Ciudad Prueba" ]; ok $? "la ficha sale completa con los datos del centro, matrícula y localidad" "$FL"
P -c "update public.ov_records set v = '{\"addr\":\"Calle 1\"}' where owner = '$FC' and k = 'cfg'" >/dev/null 2>&1
[ "$(Q "public.ov_sala_place('$FC')")" = "Cipolletti" ]; ok $? "sin localidad en la dirección, usa la de los pacientes" "$(Q "public.ov_sala_place('$FC')")"
P -c "insert into public.ov_sala_cfg (owner, cfg) values ('$FC', '{\"place\":\"General Roca\"}') on conflict (owner) do update set cfg = excluded.cfg" >/dev/null 2>&1
[ "$(Q "public.ov_sala_place('$FC')")" = "General Roca" ]; ok $? "la localidad escrita en SalaVoz manda"
# la secretaría y la historia entera
P -c "update public.ov_members set perms = '{}'::jsonb where member = '$HS'" >/dev/null 2>&1
FU="public.ov_chc_full('', '', '27000111')"
[ "$(RM $HS "jsonb_array_length($FU->'sources')")" = "2" ]; ok $? "la secretaría recibe la ficha del centro y la del odontólogo" "$(RM $HS "$FU")"
ST="$(RM $HS "(select (x->'pd' ? 'ledger')::text || (x->'pd' ? 'budgets')::text || (x->'pd'->'tx'->0 ? 'price')::text || (x->'pat' ? 'debt')::text || (x->'pros'->0 ? 'pct')::text || (x->'pd'->'notes'->0->>'text') from jsonb_array_elements($FU->'sources') x where x->>'center' = 'false')")"
[ "$ST" = "falsefalsefalsefalsefalsedel odontologo" ]; ok $? "sin nada de plata: ni cuenta, ni precios, ni porcentajes" "$ST"
[ "$(RM $HS "public.ov_chc_full('', '', '40999888')->>'ok'")" = "false" ]; ok $? "un paciente privado del odontólogo, que no es del centro, no se puede pedir" "$(RM $HS "public.ov_chc_full('', '', '40999888')")"
P -c "update public.ov_members set perms = '{}'::jsonb where member = '$HP'" >/dev/null 2>&1
[ "$(RM $HP "public.ov_chc_full('', '', '27000111')->>'ok'")" = "false" ]; ok $? "otro puesto del equipo no, sin el tilde"
[ "$(RM $HS "public.ov_hc_media('$FD/foto1.jpg')")" = "t" ] && [ "$(RM $HS "public.ov_hc_media('$FD/otra.jpg')")" = "f" ]; ok $? "abre las fotos de ese paciente y no otras"
P -c "set test.uid = '$FD'; select public.ov_center_hc_optout('$FC', true)" >/dev/null 2>&1
[ "$(RM $HS "jsonb_array_length($FU->'sources')")" = "1" ] && [ "$(RM $HS "public.ov_hc_media('$FD/foto1.jpg')")" = "f" ]; ok $? "si el odontólogo no lo permite, ni ficha ni fotos"
P -c "set test.uid = '$FD'; select public.ov_center_hc_optout('$FC', false)" >/dev/null 2>&1
P -c "set role anon; select public.ov_chc_full('', '', '27000111')" >/dev/null 2>&1; [ $? != 0 ]; ok $? "sin sesión no se puede pedir la historia"

# 1.158: la secretaría anota en la historia compartida las indicaciones que prepara (centro-rx.sql)
RX="public.ov_chc_rx('27000111', '$FD', '{\"id\":\"r1\",\"text\":\"Pedido de estudios: panorámica\",\"name\":\"Dra. Prueba\",\"mat\":\"999\"}')"
[ "$(RM $HS "$RX")" = "t" ]; ok $? "la secretaría deja anotada la indicación" "$(RM $HS "$RX")"
RA="$(Q "(select (author = '$FD')::text || '|' || id || '|' || (text like '%Preparado en secretaría%')::text from public.ov_center_hc where dni = '27000111' and id = 'rx-r1')")"
[ "$RA" = "true|rx-r1|true" ]; ok $? "queda a nombre del odontólogo y dice que la preparó secretaría" "$RA"
[ "$(RM $HS "public.ov_chc_rx('40999888', '$FD', '{\"id\":\"r2\",\"text\":\"x\"}')")" = "f" ]; ok $? "no sobre un paciente que no es del centro"
[ "$(RM $HP "$RX")" = "f" ]; ok $? "otro puesto sin permiso de historia no puede"
P -c "set role anon; select $RX" >/dev/null 2>&1; [ $? != 0 ]; ok $? "sin sesión no"

# turnos online anotados por el servidor (turnero-servidor.sql)
SU=a5a5a5a5-0000-0000-0000-000000000001; SC=a5a5a5a5-0000-0000-0000-000000000002; SM=a5a5a5a5-0000-0000-0000-000000000003; SX=a5a5a5a5-0000-0000-0000-000000000004
MAN=$(P -At -c "select to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date + 3, 'YYYY-MM-DD')")
P >/dev/null 2>"$T/e" <<SQL
insert into auth.users (id, email) values ('$SU', 's1@x.com'), ('$SC', 's2@x.com'), ('$SM', 's3@x.com'), ('$SX', 's4@x.com') on conflict do nothing;
insert into public.ov_booking (owner, slug, data) values ('$SU', 'srvuno1', '{"pros":[{"id":"pr1"}],"types":[{"k":"control","label":"Control y consulta"}]}'),
  ('$SM', 'srvdos2', '{"pros":[{"id":"pr1"},{"id":"pr2"}],"types":[]}') on conflict do nothing;
insert into public.ov_center (owner, code, name) values ('$SC', 'SERV0001', 'Centro Servidor') on conflict do nothing;
insert into public.ov_center_link (center, member, name, room, status) values ('$SC', '$SM', 'Dr. Servidor', '2', 'activo') on conflict do nothing;
SQL
ok $? "se preparan las cuentas de prueba del turnero" "$(cat "$T/e")"
REQ() { P -At -c "set role postgres; insert into public.ov_booking_req (owner, code, data) values ('$1', '$2', jsonb_build_object('type','$3','date','$MAN','start',$4,'pro','$5','dur',30,'first','Prueba','last','Servidor','dni','30111222','phone','2990000000','cov','Particular','note','$6')) returning id" | grep -v '^SET' | head -1; }
DAY() { P -At -c "select $2 from public.ov_records r where r.owner = '$1' and r.k = 'day:$MAN'"; }
R1=$(REQ $SU OV-SRV1 control 900 pr1 '')
[ "$(DAY $SU "jsonb_array_length(v)")" = "1" ] && [ "$(DAY $SU "v->0->>'id' = 'onl$R1' and v->0->>'what' = 'Control y consulta' and v->0->>'status' = 'pendiente'")" = "t" ]; ok $? "el turno online entra solo a la agenda, sin ningún equipo abierto" "$(DAY $SU v)"
[ "$(P -At -c "select status from public.ov_booking_req where id = '$R1'")" = "cargado" ]; ok $? "el pedido queda tomado: la app no lo vuelve a anotar"
[ "$(P -At -c "select jsonb_array_length(v) = 1 and v->0->>'dni' = '30111222' and v->0->>'id' = (select d.v->0->>'pid' from public.ov_records d where d.owner = '$SU' and d.k = 'day:$MAN') from public.ov_records where owner = '$SU' and k = 'pats'")" = "t" ]; ok $? "se crea la ficha del paciente"
R2=$(REQ $SU OV-SRV2 otro 960 pr1 'Motivo: se me rompió una muela. Es de ayer')
[ "$(DAY $SU "jsonb_array_length(v) = 2 and v->1->>'what' = 'Se me rompió una muela' and v->1->>'pid' = v->0->>'pid'")" = "t" ] && [ "$(P -At -c "select jsonb_array_length(v) from public.ov_records where owner = '$SU' and k = 'pats'")" = "1" ]; ok $? "el segundo turno del mismo paciente usa la misma ficha" "$(DAY $SU v)"
P -c "update public.ov_booking_req set status = 'cancelar' where id = '$R1'" >/dev/null 2>&1
[ "$(DAY $SU "(v->0->>'status') || (v->1->>'status')")" = "canceladopendiente" ]; ok $? "si cancela, el turno queda como Canceló y el otro sigue" "$(DAY $SU v)"
# un equipo atrasado vuelve a publicar libre un horario ya tomado: el servidor lo saca
P -c "update public.ov_booking set data = jsonb_set(data, '{slots}', '{\"control\":{\"$MAN\":[[\"pr1\",960,30],[\"pr1\",990,30],[\"pr1\",900,30]]}}') where owner = '$SU'" >/dev/null 2>&1
L=$(P -At -c "select data->'slots'->'control'->'$MAN' from public.ov_booking where owner = '$SU'")
[ "$L" = '[["pr1", 990, 30], ["pr1", 900, 30]]' ]; ok $? "un horario ya sacado no vuelve a quedar libre; el que se canceló sí" "$L"
R3=$(P -At -c "set test.uid = '$SC'; insert into public.ov_booking_req (owner, code, data) values ('$SM', 'OV-SRV3', '{\"type\":\"control\",\"date\":\"$MAN\",\"start\":600,\"pro\":\"pr2\",\"src\":\"centro\",\"first\":\"Ana\",\"last\":\"Centro\",\"dni\":\"28999111\",\"phone\":\"2991111111\"}') returning id" | grep -v '^SET' | head -1)
[ "$(DAY $SM "v->0->>'id' = 'onl$R3' and v->0->>'centro' = 'true'")" = "t" ] && [ -z "$(DAY $SC v)" ]; ok $? "lo que da la secretaría queda en la agenda del odontólogo, no en la del centro" "$(DAY $SM v)$(DAY $SC v)"
[ "$(P -At -c "select rows->0->>'i' = 'onl$R3' and rows->0->>'n' = 'Ana Centro' and rows->0->>'k' = 'OV-SRV3' from public.ov_center_agenda where member = '$SM' and day = '$MAN'")" = "t" ]; ok $? "y se ve enseguida en la agenda del centro"
R4=$(REQ $SM OV-SRV4 control 700 '' '')
[ "$(P -At -c "select status from public.ov_booking_req where id = '$R4'")" = "nuevo" ] && [ "$(DAY $SM "jsonb_array_length(v)")" = "1" ]; ok $? "si no se sabe de qué profesional es, queda para que lo anote la app"
P -c "set role authenticated; set test.uid = '$SX'; set ov.server_owner = '$SU'; insert into public.ov_records (owner, k, v) values ('$SU', 'cfg', '{}')" >/dev/null 2>&1; [ $? != 0 ]; ok $? "nadie puede usar la marca del servidor para escribir en la cuenta de otro"
[ "$(P -At -c "select has_function_privilege('anon', 'public.ov_srv_book(uuid)', 'execute') or has_function_privilege('authenticated', 'public.ov_srv_book(uuid)', 'execute')")" = "f" ]; ok $? "desde afuera no se puede llamar al anotador"

# 1.159: el mismo equipo no ocupa dos lugares (equipos-mismo.sql) y datos para el turnero y el reporte del centro (centro-os.sql)
ED=ed000000-0000-0000-0000-000000000001; FPR='Mozilla (Windows)|Win32|1920|1080|8|8|es-AR|web|America/Buenos_Aires'
P -c "insert into auth.users (id, email) values ('$ED', 'ed@x.com') on conflict do nothing; insert into public.ov_devices (owner, id, name, fp, last_seen) values ('$ED', 'equipoviejo0001', 'PC', '$FPR', now() - interval '1 hour')" >/dev/null 2>&1
[ "$(RM $ED "public.ov_device_same('equiponuevo0001', '$FPR')->>'same'")" = "true" ]; ok $? "el mismo equipo con otro número toma el lugar del anterior"
[ "$(Q "(select count(*) || '|' || max(id) from public.ov_devices where owner = '$ED')")" = "1|equiponuevo0001" ]; ok $? "sigue contando uno solo"
[ "$(RM $ED "public.ov_device_same('equipootro00001', '$FPR')->>'same'")" = "false" ]; ok $? "dos equipos iguales usados a la vez cuentan dos"
P -c "set role anon; select public.ov_device_same('equiponuevo0002', '$FPR')" >/dev/null 2>&1; [ $? != 0 ]; ok $? "sin sesión no"
[ "$(RM $HS "jsonb_typeof(public.ov_cag_covs('', 500))")" = "array" ] && [ "$(RM $HS "jsonb_array_length(public.ov_cag_covs('', 500)) > 0")" = "t" ]; ok $? "la secretaría lee nombre y obra social para el reporte" "$(RM $HS "public.ov_cag_covs('', 500)")"
RM $ED "public.ov_cag_covs('', 500)" >/dev/null 2>&1; [ $? != 0 ] || [ -z "$(RM $ED "public.ov_cag_covs('', 500)" 2>/dev/null)" ]; ok $? "alguien de afuera no"
[ "$(P -At -c "set role anon; select jsonb_typeof(public.ov_cbook_os('SERV0001'))" | tail -1)" = "object" ]; ok $? "el turnero puede preguntar las obras sociales"

# 1.160: el nombre del odontólogo en el centro lo cambia quien lo administra (centro-nombre.sql)
[ "$(RM $FC "public.ov_center_rename('$FD', 'Dra. Ana Prueba')")" = "t" ] && [ "$(Q "(select name from public.ov_center_link where center = '$FC' and member = '$FD')")" = "Dra. Ana Prueba" ]; ok $? "el centro cambia cómo se ve el odontólogo"
[ "$(RM $FD "public.ov_center_rename('$FD', 'Otro nombre')")" = "f" ]; ok $? "quien no administra el centro no puede"
[ "$(RM $FC "public.ov_center_rename('$FD', ' ')")" = "f" ]; ok $? "vacío no"

# 1.166: obra social y número de afiliado (centro-obras.sql)
P -c "insert into public.ov_accounts (owner, email, plan, status, trial_until, centro) values ('$SC', 's2@x.com', 'consultorio', 'activa', current_date + 30, true) on conflict (owner) do update set centro = true, status = 'activa', trial_until = excluded.trial_until" >/dev/null 2>&1
R5=$(P -At -c "insert into public.ov_booking_req (owner, code, data) values ('$SM', 'OV-SRV5', '{\"type\":\"control\",\"date\":\"$MAN\",\"start\":800,\"pro\":\"pr2\",\"src\":\"centro\",\"first\":\"Lia\",\"last\":\"Afil\",\"dni\":\"33222111\",\"phone\":\"2993333333\",\"cov\":\"OSDE\",\"afil\":\"123/45\"}') returning id" | head -1)
[ "$(Q "(select x->>'cov' || '|' || (x->>'afil') from public.ov_records r, jsonb_array_elements(r.v) x where r.owner = '$SM' and r.k = 'pats' and x->>'dni' = '33222111')")" = "OSDE|123/45" ]; ok $? "la ficha nace con la obra social y el número de afiliado"
[ "$(Q "(select data->>'cov' || '|' || (data->>'afil') from public.ov_center_pat where center = '$SC' and dni = '33222111')")" = "OSDE|123/45" ]; ok $? "y quedan en el directorio del centro"
P -c "insert into public.ov_booking_req (owner, code, data) values ('$SM', 'OV-SRV6', '{\"type\":\"control\",\"date\":\"$MAN\",\"start\":830,\"pro\":\"pr2\",\"first\":\"Ana\",\"last\":\"Centro\",\"dni\":\"28999111\",\"phone\":\"2991111111\",\"cov\":\"IPROSS\",\"afil\":\"999\",\"src\":\"centro\"}')" >/dev/null 2>&1
[ "$(Q "(select x->>'cov' || '|' || (x->>'afil') from public.ov_records r, jsonb_array_elements(r.v) x where r.owner = '$SM' and r.k = 'pats' and x->>'dni' = '28999111')")" = "IPROSS|999" ] && [ "$(Q "(select data->>'afil' from public.ov_center_pat where center = '$SC' and dni = '28999111')")" = "999" ]; ok $? "a quien ya estaba sin obra social se le completa"
P -c "insert into public.ov_booking_req (owner, code, data) values ('$SM', 'OV-SRV7', '{\"type\":\"control\",\"date\":\"$MAN\",\"start\":860,\"pro\":\"pr2\",\"first\":\"Ana\",\"last\":\"Centro\",\"dni\":\"28999111\",\"phone\":\"2991111111\",\"cov\":\"OSECAC\",\"afil\":\"777\",\"src\":\"centro\"}')" >/dev/null 2>&1
[ "$(Q "(select data->>'cov' || '|' || (data->>'afil') from public.ov_center_pat where center = '$SC' and dni = '28999111')")" = "IPROSS|999" ]; ok $? "lo que ya estaba cargado no se pisa desde un turno"
[ "$(RM $SC "public.ov_cpat_put('[{\"dni\":\"28999111\",\"cov\":\"PAMI\",\"afil\":\"555\"}]'::jsonb)")" = "1" ] && [ "$(RM $SC "public.ov_cpat_search('28999111')->0->>'afil'")" = "555" ]; ok $? "la administración lo puede corregir y lo ve al buscar"
[ "$(RM $SC "public.ov_cpat_put('[{\"dni\":\"28999111\",\"first\":\"Ana\"}]'::jsonb)")" = "1" ] && [ "$(Q "(select data->>'afil' from public.ov_center_pat where center = '$SC' and dni = '28999111')")" = "555" ]; ok $? "publicar datos sin número de afiliado no lo borra"
[ "$(RM $SC "public.ov_cpat_put('[{\"dni\":\"28999111\",\"cov\":\"Particular\",\"afil\":\"\"}]'::jsonb)")" = "1" ] && [ "$(Q "(select coalesce(data->>'afil', '-') from public.ov_center_pat where center = '$SC' and dni = '28999111')")" = "-" ]; ok $? "al dejarlo vacío se borra"
[ "$(RM $SC "public.ov_center_profile_set('Centro Servidor', '{\"phone\":\"299\",\"os\":[\"IPROSS\",\"OSDE\",\"IPROSS\",\"  \"]}'::jsonb)")" = "t" ] && [ "$(P -At -c "set role anon; select public.ov_cbook_profile('SERV0001')->'os'" | tail -1)" = '["OSDE", "IPROSS"]' -o "$(P -At -c "set role anon; select jsonb_array_length(public.ov_cbook_profile('SERV0001')->'os')" | tail -1)" = "2" ]; ok $? "el centro guarda con qué obras sociales trabaja y el turnero las puede leer"
[ "$(RM $SC "public.ov_center_profile_set('Centro Servidor', '{\"phone\":\"300\"}'::jsonb)")" = "t" ] && [ "$(Q "(select jsonb_array_length(profile->'os') from public.ov_center where owner = '$SC')")" = "2" ]; ok $? "una app vieja que guarda los datos no borra la lista"
P -c "set role anon; select public.ov_cpat_fill('{}'::jsonb, '{}'::jsonb)" >/dev/null 2>&1; [ $? != 0 ]; ok $? "la ayuda para completar no se puede llamar desde afuera"

rm -rf "$T"; if [ "$FALLAS" = "0" ]; then echo "todo bien · $OKS pruebas"; else echo "$FALLAS FALLAS (de $((FALLAS+OKS)))"; exit 1; fi
