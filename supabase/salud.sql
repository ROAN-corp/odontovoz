-- =====================================================================
-- OdontoVoz · chequeo de salud del servidor (ov_health)
-- Correr una vez en Supabase › SQL Editor (al final, después de todos los demás). Se puede volver a correr.
--
-- Devuelve {"ok": true} si todo lo importante está instalado en su versión nueva, o {"ok": false, "faltan": [...]}
-- con lo que falta o quedó en una versión vieja (por ejemplo, si alguien volvió a correr un SQL viejo).
-- Lo mira todos los días la prueba «Salud del servidor» de GitHub (.github/workflows/salud.yml): si algo falla,
-- GitHub avisa por mail. No devuelve datos de nadie: solo nombres de piezas técnicas.
-- Cada vez que un SQL nuevo reemplace una función de otro archivo, sumá acá su marca (ver tests/sql/).
-- =====================================================================

create or replace function public.ov_fn_has(p_fn text, p_marker text) returns text
language plpgsql stable security definer set search_path = public as $$
declare src text;
begin
  select p.prosrc into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = p_fn order by length(p.prosrc) desc limit 1;
  if src is null then return p_fn || ': no está instalada'; end if;
  if p_marker is not null and position(p_marker in src) = 0 then return p_fn || ': quedó en una versión vieja (falta «' || p_marker || '»)'; end if;
  return null;
end $$;
revoke all on function public.ov_fn_has(text, text) from public, anon, authenticated;

create or replace function public.ov_health() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f text[] := '{}'; x text; t text;
begin
  /* funciones: tienen que existir y ser la versión nueva (la que tiene la marca) */
  foreach x in array array[
    public.ov_fn_has('ov_owner', 'ov_place_hdr'),                 -- varios lugares por cuenta (vinculos.sql)
    public.ov_fn_has('ov_role', 'ov_owner() = auth.uid()'),
    public.ov_fn_has('ov_member_sede', 'm.owner = public.ov_owner()'),
    public.ov_fn_has('ov_join_invite', 'on conflict (member, owner)'),
    public.ov_fn_has('ov_key_ok', '''pf:%'''),                    -- datos propios de cada profesional (perfil-profesional.sql)
    public.ov_fn_has('ov_rec_ok', '''aran'''),                    -- precios solo del dueño (permisos.sql)
    public.ov_fn_has('ov_pd_guard', 'r = ''asistente'' and'),     -- secretaría administra cobros (secretaria.sql)
    public.ov_fn_has('ov_push_enq_rec', 'ov_wpush_subs'),         -- avisos en iPhone/PC (webpush.sql)
    public.ov_fn_has('ov_push_enq_booking', 'ov_wpush_subs'),
    public.ov_fn_has('ov_whoami', 'places'), public.ov_fn_has('ov_whoami', 'socio'), public.ov_fn_has('ov_whoami', 'perms'), public.ov_fn_has('ov_team', 'perms'), public.ov_fn_has('ov_day_guard', 'agedit'), public.ov_fn_has('ov_member_perms', 'agedit'),  -- permisos con tilde (permisos-equipo.sql)
   
    public.ov_fn_has('ov_booking_find', 'cancelHours'), public.ov_fn_has('ov_booking_cancel', 'cancelar'), public.ov_fn_has('ov_booking_claim_cancels', 'cancelar'),  -- cancelar turno desde el turnero (turnero-cancelar.sql)
    public.ov_fn_has('ov_booking_mine', 'ov_booking_appt'), public.ov_fn_has('ov_booking_sync_appts', 'ov_booking_appt'),  -- mis turnos desde el turnero (turnero-mis-turnos.sql)
    public.ov_fn_has('ov_admin_phones', 'contact_phone'), public.ov_fn_has('ov_set_contact', 'contact_phone'), public.ov_fn_has('ov_announce_get', 'ov_announce'), public.ov_fn_has('ov_admin_announce', 'ov_announce'),  -- celular de contacto y anuncios (contacto-anuncios.sql)
    public.ov_fn_has('ov_admin_sweep', 'ov_admin_notified'), public.ov_fn_has('ov_admin_notify', 'ov_push_q'),  -- avisos para los administradores (avisos-admin.sql)
    public.ov_fn_has('ov_admin_accounts', 'ai_sheets'), public.ov_fn_has('ov_ai_take', 'ai_sheets'), public.ov_fn_has('ov_usage_add', 'ov_usage'),  -- saldo de hojas con IA y uso (ia-uso.sql)
    public.ov_fn_has('ov_sala_sync', 'ov_sala_item'), public.ov_fn_has('ov_sala_find', 'ov_sala_fail'), public.ov_fn_has('ov_sala_tv', 'ov_sala_item'), public.ov_fn_has('ov_admin_sala', 'ov_audit'), public.ov_fn_has('ov_sala_dev_new', 'sala_tot'), public.ov_fn_has('ov_sala_tv', '6 hours'), public.ov_fn_has('ov_booking_request', 'kio'), public.ov_fn_has('ov_center_set', 'ov_center_boss'), public.ov_fn_has('ov_center_me', 'ov_center_boss'), public.ov_fn_has('ov_center_admin_set', 'ov_center_boss'), public.ov_fn_has('ov_sala_done', 'called = null'),  -- SalaVoz (sala.sql)
    public.ov_fn_has('ov_center_me', 'ov_center_link'), public.ov_fn_has('ov_center_join', 'ov_center_on'), public.ov_fn_has('ov_center_set', 'ov_center_link'), public.ov_fn_has('ov_admin_centro', 'ov_audit'),  -- centro odontológico (centro.sql)
    public.ov_fn_has('ov_chc_add', 'ov_center_hc'), public.ov_fn_has('ov_chc_list', 'ov_center_hc_access'), public.ov_fn_has('ov_cpat_put', 'ov_center_pat'), public.ov_fn_has('ov_cbook_slots', 'ov_cbook_handle'), public.ov_fn_has('ov_cbook_request', 'cslots'), public.ov_fn_has('ov_cbook_mine', 'ov_center_hc'), public.ov_fn_has('ov_center_invite', 'ov_center_inv'), public.ov_fn_has('ov_sala_target', 'ov_center_link'), public.ov_fn_has('ov_sala_sync', 'p_dest'), public.ov_fn_has('ov_sala_call', 'p_dest'), public.ov_fn_has('ov_center_bump', 'max_locs'),  -- historia compartida y turnero del centro (centro2.sql)
    public.ov_fn_has('ov_cag_put', 'regexp_replace'), public.ov_fn_has('ov_cag_import', 'mudanza'), public.ov_fn_has('ov_booking_claim', 'limit 200'), public.ov_fn_has('ov_push_enq_booking', 'mudanza'), public.ov_fn_has('ov_push_register', null), public.ov_fn_has('ov_wpush_register', null), public.ov_fn_has('ov_wpush_unregister', null),
    public.ov_fn_has('ov_srv_book', 'ov_booking_appt'), public.ov_fn_has('ov_touch', 'ov.server_owner'), public.ov_fn_has('ov_day_guard', 'ov.server_owner'),  -- turnos online anotados por el servidor (turnero-servidor.sql)
    public.ov_fn_has('ov_link_start', null), public.ov_fn_has('ov_link_accept', null), public.ov_fn_has('ov_new_account', null),
    public.ov_fn_has('ov_center_boss', 'ov_center_staff'), public.ov_fn_has('ov_member_perms', '''ctr'''), public.ov_fn_has('ov_center_staff', null),  -- acceso total a Centro en red (centro-registro.sql)
    public.ov_fn_has('ov_cag_act', 'act = p_act'), public.ov_fn_has('ov_cag_put', 'r->''g'''), public.ov_fn_has('ov_cag_log_book', 'byName'), public.ov_fn_has('ov_cag_log_act', 'Reemplazado'),
    public.ov_fn_has('ov_cag_log_add', null), public.ov_fn_has('ov_cag_log_list', null), public.ov_fn_has('ov_cag_rem_list', 'recordatorio'),
    public.ov_fn_has('ov_cpat_put', 'ov_cag_who'), public.ov_fn_has('ov_cpat_search', 'ov_cag_who'), public.ov_fn_has('ov_cpat_del', 'ov_center_boss'),
    public.ov_fn_has('ov_center_staff', 'recepcion'), public.ov_fn_has('ov_member_perms', '''sala'''), public.ov_fn_has('ov_sala_boss', 'recepcion'),
    public.ov_fn_has('ov_sala_dev_new', 'ov_sala_boss'), public.ov_fn_has('ov_sala_dev_list', 'ov_sala_boss'), public.ov_fn_has('ov_sala_dev_codes', 'ov_sala_boss'),
    public.ov_fn_has('ov_sala_dev_del', 'ov_sala_boss'), public.ov_fn_has('ov_sala_limits', 'ov_sala_boss'), public.ov_fn_has('ov_sala_cfg_save', 'ov_sala_boss'),
    public.ov_fn_has('ov_sala_find', 'ov_sala_center_fill'), public.ov_fn_has('ov_sala_center_fill', 'ov_center_agenda'), public.ov_fn_has('ov_sala_arrive', 'ov_center_agenda'), public.ov_fn_has('ov_sala_sync', 'no se pierde la llegada'),
    public.ov_fn_has('ov_cbook_request', 'ov_cbook_src'), public.ov_fn_has('ov_cbook_get', 'ov_cbook_src'), public.ov_fn_has('ov_cbook_slots', 'ov_cbook_src'), public.ov_fn_has('ov_cbook_mine', 'ov_cbook_src'), public.ov_fn_has('ov_sala_dev_info', 'ov_cbook_src'), public.ov_fn_has('ov_cbook_of_slug', 'ov_cbook_src'), public.ov_fn_has('ov_center_book_status', 'ov_center_boss'),
    public.ov_fn_has('ov_sala_ficha', 'La ficha se pide en recepción'), public.ov_fn_has('ov_sala_ficha', 'ov_sala_fdata'), public.ov_fn_has('ov_sala_fichas', 'ov_sala_boss'),
    public.ov_fn_has('ov_center_hc_reader', null), public.ov_fn_has('ov_chc_list', 'ov_center_hc_reader'), public.ov_fn_has('ov_cag_patient', null), public.ov_fn_has('ov_member_perms', '''hc'''),  -- 1.153
    public.ov_fn_has('ov_sala_fdata', 'ov_sala_cpat'), public.ov_fn_has('ov_sala_ficha', 'ov_sala_cpat'), public.ov_fn_has('ov_chc_list', 'nohc'), public.ov_fn_has('ov_chc_full', null), public.ov_fn_has('ov_hc_media', null), public.ov_fn_has('ov_center_hc_optout', null), public.ov_fn_has('ov_center_hc_mine', null), public.ov_fn_has('ov_chc_rx', 'ov_center_knows'), public.ov_fn_has('ov_device_same', 'fp'), public.ov_fn_has('ov_cbook_os', null), public.ov_fn_has('ov_center_rename', 'ov_center_boss'), public.ov_fn_has('ov_cag_covs', 'ov_cag_who'),  -- historia desde la agenda del centro (centro-hc.sql)
    public.ov_fn_has('ov_sala_center_fill', 'fichas de cada odontólogo del centro'), public.ov_fn_has('ov_sala_find', 'aviso-%'), public.ov_fn_has('ov_sala_pat_find', 'ov_sala_center_pat'), public.ov_fn_has('ov_sala_sync', 'llamó recepción'), public.ov_fn_has('ov_sala_room', 'ov_center_agenda_acts'), public.ov_fn_has('ov_sala_room_call', 'ov_sala_boss'), public.ov_fn_has('ov_sala_here', 'aviso-'),
    public.ov_fn_has('ov_cbook_src', 'ov_center_web'), public.ov_fn_has('ov_cbook_get', 'distinct on'), public.ov_fn_has('ov_cbook_request', 'src.data->ky'), public.ov_fn_has('ov_center_book_status', 'hide'), public.ov_fn_has('ov_center_book_cfg', null), public.ov_fn_has('ov_cbook_mine', 'ov_sala_words'), public.ov_fn_has('ov_sala_fdata', 'ov_center_web'), public.ov_fn_has('ov_center_mats', null), public.ov_fn_has('ov_center_mat_set', null),  -- prácticas por odontólogo en el turnero del centro (centro-web.sql)
    public.ov_fn_has('ov_cpat_fill', null), public.ov_fn_has('ov_center_profile_set', 'jsonb_array_elements_text'), public.ov_fn_has('ov_cbook_request', 'afil'), public.ov_fn_has('ov_cag_book', 'afil'), public.ov_fn_has('ov_srv_book', 'ov_cpat_fill'), public.ov_fn_has('ov_cpat_put', 'afil'), public.ov_fn_has('ov_cpat_search', 'afil'), public.ov_fn_has('ov_cpat_list', 'afil')  -- obra social y número de afiliado (centro-obras.sql)
  ] loop if x is not null then f := array_append(f, x); end if; end loop;
  /* tablas que tienen que estar */
  foreach t in array array['ov_records', 'ov_accounts', 'ov_members', 'ov_invites', 'ov_devices', 'ov_push_tokens', 'ov_push_q', 'ov_wpush_subs', 'ov_wpush_vapid', 'ov_link_codes'] loop
    if to_regclass('public.' || t) is null then f := array_append(f, t || ': la tabla no existe'); end if;
  end loop;
  /* una persona puede estar en varios consultorios: la clave es (persona, dueño) */
  if to_regclass('public.ov_members') is not null and not exists (
      select 1 from pg_constraint c where c.conrelid = 'public.ov_members'::regclass and c.contype = 'p'
        and (select count(*) from unnest(c.conkey)) = 2) then f := array_append(f, 'ov_members: la clave primaria no es (persona, dueño)'::text); end if;
  /* seguridad: protección por filas prendida y las claves del servidor que nadie de la app puede leer */
  foreach t in array array['ov_records', 'ov_members', 'ov_wpush_subs', 'ov_wpush_vapid', 'ov_link_codes'] loop
    if to_regclass('public.' || t) is not null and not (select c.relrowsecurity from pg_class c where c.oid = ('public.' || t)::regclass) then f := array_append(f, t || ': le falta la protección por filas'); end if;
  end loop;
  if to_regclass('public.ov_wpush_vapid') is not null and (has_table_privilege('authenticated', 'public.ov_wpush_vapid', 'select') or has_table_privilege('anon', 'public.ov_wpush_vapid', 'select')) then f := array_append(f, 'ov_wpush_vapid: la clave privada de los avisos quedó legible desde la app'::text); end if;
  if to_regclass('public.ov_records') is not null and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'ov_records') < 3 then f := array_append(f, 'ov_records: faltan reglas de acceso'::text); end if;
  if to_regclass('public.ov_records') is not null and not exists (select 1 from pg_trigger where tgrelid = 'public.ov_records'::regclass and tgname = 'ov_push_rec_trg') then f := array_append(f, 'ov_records: falta el aviso de cambios (ov_push_rec_trg)'::text); end if;
  if to_regclass('public.ov_records') is not null and not exists (select 1 from pg_trigger where tgrelid = 'public.ov_records'::regclass and tgname = 'ov_pd_guard_trg') then f := array_append(f, 'ov_records: falta la protección de las fichas (ov_pd_guard_trg)'::text); end if;
  if to_regclass('public.ov_booking_req') is not null and not exists (select 1 from pg_trigger where tgrelid = 'public.ov_booking_req'::regclass and tgname = 'ov_cag_log_book') then f := array_append(f, 'ov_booking_req: falta el registro de turnos del centro (centro-registro.sql)'::text); end if;
  if to_regclass('public.ov_booking_req') is not null and (select count(*) from pg_trigger where tgrelid = 'public.ov_booking_req'::regclass and tgname in ('ov_srv_book_trg', 'ov_srv_cancel_trg')) < 2 then f := array_append(f, 'ov_booking_req: el servidor no está anotando los turnos online (turnero-servidor.sql)'::text); end if;
  if to_regclass('public.ov_booking') is not null and not exists (select 1 from pg_trigger where tgrelid = 'public.ov_booking'::regclass and tgname = 'ov_booking_taken_trg') then f := array_append(f, 'ov_booking: falta el freno de horarios ya tomados (turnero-servidor.sql)'::text); end if;
  if to_regclass('public.ov_center_agenda_acts') is not null and not exists (select 1 from pg_trigger where tgrelid = 'public.ov_center_agenda_acts'::regclass and tgname = 'ov_cag_log_act') then f := array_append(f, 'ov_center_agenda_acts: falta el registro de cambios del centro (centro-registro.sql)'::text); end if;
  return jsonb_build_object('ok', coalesce(array_length(f, 1), 0) = 0, 'faltan', to_jsonb(f), 'at', now());
end $$;
revoke all on function public.ov_health() from public;
grant execute on function public.ov_health() to anon, authenticated;
