# ESTADO · lo más importante de todo lo hecho (leer primero al empezar un tema nuevo)

**Cómo se usa:** esta nota se lee entera al empezar una conversación nueva. **Claude la actualiza cada vez que termina un cambio** (versión, qué se hizo, qué queda pendiente). Si algo cambia, se edita acá y no se agrega historia larga: el detalle por versión va en `LEEME.md`.
Última actualización: 29/12/2026 · versión **1.166.5** (compilación 1.285.0).

- **1.166.5 (lista en la rama, sin publicar):** la agenda armada que volvía en cada entrada a cuentas de un centro (la app no esperaba la bajada). **Falta:** publicar y que entren a la cuenta afectada para confirmar.
- **1.166.4 (publicada el 28/12):** la secretaría ya no choca con el tope anti abuso del turnero (30/hora) al elegir un horario de la lista. Ojo: ese tope cuenta todos los turnos, así que tras cargar muchos el turnero online de ese odontólogo puede pausarse hasta una hora (cambiarlo pide SQL).
- **1.166.3 (publicada el 28/12):** centro en red, duración elegible al dar y al abrir un turno (la mudanza con la extensión dejaba todo en 30 min; corregir los ya cargados abriendo cada turno, con la app del odontólogo abierta).
- **1.166.2 (publicada el 28/12):** el televisor dice el nombre aunque el aparato no tenga voz (nombres grabados). Sin escuchar en el equipo real. Incluye: si recepción ya marcó la llegada, la ficha igual sale sola (posible causa de la que no salió el 28/12; sin confirmar).
- **1.166.1 (publicada el 28/12):** la ficha del tótem salía de costado con Firefox sin preguntar; ahora se arma vertical y girada (probado con Firefox 162 real, imprimiendo a PDF). **Falta:** que la prueben en el cartón.
- **1.166.0 (publicada el 28/12; el usuario ya corrió el SQL):** Centro en red: obra social de una lista + número de afiliado (turnero del centro, turno nuevo, Pacientes, Datos del centro); recuadros con más contraste; aclaración del «Imprimir» del tótem (solo se saca abriéndolo en Windows con el archivo de «Imprimir sin preguntar»). **Falta:** probarlo en el centro y saber qué equipo es el tótem.
- **1.165.0 (publicada el 28/12):** cuentas nuevas sin horarios armados (con aviso para cargarlos); se saca solo el consultorio propio automático sin usar en cuentas de un centro; Centro en red › Pacientes: «Historia clínica» y «Dar turno». No lleva SQL.
- **1.164.0 (publicada el 28/12):** arreglado «Todavía no está listo tu consultorio»; cuentas de centro odontológico en Centro en red publican solo al dueño; Ajustes separado (datos / horarios / consultorio opcional). No lleva SQL.
- **1.163.0 (publicada el 28/12):** turnero del centro con calendario; el centro elige quién aparece y qué hace cada uno; paciente nuevo elige odontólogo; el ya atendido nunca queda sin opciones; sin «Profesional» de relleno en cuentas de centro; casilleros y matrícula de la ficha FORN impresa; el link del tótem en celular va al turnero. `supabase/centro-web.sql` ya corrido. Falta probar la ficha impresa en el cartón.
- **1.162.0 (publicada, web):** duración de turnos en «Mis horarios en el centro».
- **1.161.0 (publicada el 26/12, web y APK, pruebas bien):** agenda del centro a lo ancho; «Ver y pasar» al odontograma con la historia del centro.
- **1.160.0 (publicada el 26/12, web y APK, pruebas bien; incluye botón «Mostrar» en contraseñas):** nombre del odontólogo editable por el centro (`centro-nombre.sql`, falta correrlo). Próximo: rehacer la mudanza de Darchivio con los odontólogos nuevos.
- **1.159.0 (publicada el 26/12, web y APK, pruebas bien; SQL ya corrido):** aviso de suscripción cerrable; centro no borra lo escrito; fondo quieto con ventanas; «Bienvenido» espera los datos; mismo equipo = un lugar; turnero del centro por obra social; Centro en red › Reportes. Falta: que cada odontólogo marque sus obras sociales; probar en el celular de Ángel el corrimiento de pantalla. Prueba `tests/ui/arreglos-1159.js`.
- **1.158.0 (publicada el 26/12, web y APK, pruebas bien):** turnos que no se mueven con un roce, Centro en red sin recuadro ni saltos, link de turnos propio separado del centro, televisor más fuerte con volumen y voz elegibles, receta/indicaciones para la secretaría del centro. **Falta:** correr `supabase/centro-rx.sql`, probar el televisor real (antes no hablaba) y la ficha impresa del tótem (preguntar qué dato falta, con foto).
- **Controles diarios de GitHub (subido a `main` con la 1.158.0):** `salud.yml` y `avisos-admin.yml` fallaban desde el 23/12 porque leían la dirección vacía del visor de solo lectura (1.154). Arreglado; corridos a mano: servidor ok y 0 avisos el 26/12 (los vencimientos del 23 al 25 no avisaron).
- **1.157.0 (publicada el 26/12, web y APK, pruebas bien):** pedidos de una clienta: anamnesis con Sí/No, detalle y aclaraciones por apartado (`app212`); botón «restauración filtrada» y marca «por erupcionar» en el odontograma; limpieza y apertura pasan a cobrar aunque les hayan cambiado el nombre en la lista. Decirle que revise el precio de «Apertura» en «Prácticas y aranceles».
- **1.156.5 (publicada el 24/12, web y APK, pruebas bien):** los turnos online los anota el servidor (`supabase/turnero-servidor.sql`). El usuario ya corrió el SQL (dio bien, 0 pendientes). **Falta** probar con un turno real y la app cerrada, y la cancelación. El aviso al celular con la app cerrada ya existía (depende de que tengan las notificaciones activadas).
- **1.156.4 (publicada el 24/12, web y APK, pruebas bien):** los turnos online recién pedidos que no se guardaron se anotan solos. Falta saber qué equipo los toma sin guardarlos (pedir que actualicen y reabran todos). Sin SQL.
- **1.156.3 (publicada el 24/12, web y APK, pruebas bien):** Centro en red, la tira de días muestra los turnos de todos los días. Sin SQL.
- **1.156.2 (publicada el 23/12, web y APK, pruebas bien):** pérdida de turnos y evoluciones anotados a mano (ver LEEME, error de fondo de la sincronización). Sin SQL. **Falta:** actualizar todos los equipos y que el consultorio revise la agenda de hoy y los próximos días.
- **1.156.1 (publicada el 23/12, web y APK, pruebas bien):** «atrás» y ventana que saltaba en la ficha que ve la secretaría. Sin SQL.
- **1.156.0 (publicada el 23/12, web y APK):** turnos online que no aparecían (ver LEEME). Sin SQL. **Falta:** que abran la app, revisen el aviso «turnos online sin anotar» y digan quiénes usan la cuenta.
- **1.155.0 (publicada el 23/12, web y APK):** aviso de cambio de turno por WhatsApp (`app210`), mensajes editables desde donde se usan (también la secretaría; registro «watpl»), y arreglados 4 botones pisados: indicaciones con medicamentos, «Guardar» de gastos de Caja, solapas de Laboratorios y ejemplos del motivo. **Falta:** permiso para publicar. El usuario cortó un pedido en «quiero que corrijas…»: preguntar qué era.
- **1.154.0:** la secretaría ve la ficha como el odontólogo (`app209`, sin consentimiento; el odontólogo puede no permitirlo), ficha FORN completada con la del centro, tótem sin cartel de impresión (`.bat` desde SalaVoz), fecha de nacimiento entera en el resumen. Publicada el 23/12 (web y APK) y el usuario corrió `supabase/centro-secretaria.sql`. **Falta:** probar en el consultorio (la ficha y el archivo del tótem). Ojo legal (dicho al usuario): conviene sumar al consentimiento del centro que el equipo ve la historia.

- **1.153.0:** tocar el nombre en la agenda de Centro en red abre la historia clínica en solo lectura, también a la secretaría (`app208`, `supabase/centro-hc.sql`). Publicada el 22/12 (web y APK) y el usuario corrió el SQL. Tótem: al confirmar la llegada la ficha FORN sale sola. Posiciones de la ficha rehechas sobre foto del cartón (~20×14 cm, impresora en A4). **Falta:** que impriman una y digan cuánto quedó corrida (ajuste fino en SalaVoz) y medir el cartón con regla.
- **1.152.0:** fichas FORN desde la recepción del centro (todos los odontólogos) y botón del tótem prendido de entrada. Además: turnero del centro con todos (tótem, QR y link; lista de quién aparece en Centro en red › Configuración › Turnero), tiempos del llamado en el televisor y voz grabada de respaldo (`sitio/voz/`). **Falta:** correr `supabase/sala-fichas.sql` y `supabase/centro-turnero.sql`, que cada odontólogo cargue horarios en el consultorio del centro, probar el televisor y la impresora reales y calibrar los milímetros con una foto.
- **1.151.0:** la secretaría y la administración del centro manejan la sala de espera de todos; el tótem busca por DNI en las fichas de cada odontólogo y deja avisar en recepción. Publicada el 22/12 y el usuario corrió el SQL. **Falta:** probarlo en el centro.
- **1.150.0:** botón «Imprimir mi ficha» en el tótem (ficha FORN de papel en su impresora), se activa en SalaVoz. Publicada el 22/12 y el usuario corrió el SQL. **Falta:** tildarlo en SalaVoz, calibrar con una impresión real y confirmar que la impresora está en el equipo del tótem.
- **1.149.0 (tótem del centro):** no encontraba pacientes porque dependía de la app abierta de cada odontólogo y porque lo dado fuera de horario caía en su consultorio propio. `supabase/sala-centro.sql` busca en la agenda del centro. Publicada el 22/12 y el usuario avisó que corrió el SQL. **Falta** la foto del resumen que devuelve y que prueben con un turno nuevo.
- **1.149.0:** tilde «Acceso completo» para la secretaría (= puesto Administración) y el cambio de puesto se ve sin reiniciar. No abre las fichas de cada odontólogo vinculado (son otra cuenta): si piden eso, es un desarrollo aparte con autorización de cada uno.
- **1.148.0:** la secretaría (y Administración) maneja todo Centro en red y todo SalaVoz, con tilde para sacarlo. Publicada el 22/12; el usuario avisó que ya corrió el SQL (falta que confirme que la secretaría lo ve bien). Sin definir: si cada odontólogo podrá elegir que la secretaría vea la ficha completa o solo la agenda (pedido del 22/12).
- **1.147.0:** Centro en red: se puede volver a mover un turno ya movido; registro de quién dio/movió/avisó (`app206`); acceso total para Administración y, con tilde, Secretaría. **Falta que corran `supabase/centro-registro.sql`** y creen los 3 usuarios de secretaría (cada una el suyo, así queda su nombre).
- **1.146.1:** «+ Excepción» de porcentaje guardaba «Diagnóstico» (id repetido entre Ajustes y Liquidaciones). Las mal guardadas las borran ellos. Ojo: `$('#id')` en formularios que se muestran en dos lados lee la copia oculta.
- **1.146.0:** cobros (`app205`): la seña/saldo a favor se descuenta solo al cobrar, «Corregir» en la cuenta con registro, anular ya no deja ajustes huérfanos (plata a favor fantasma) y las ventanas no saltan. Casos de Castelli del 22/12. Ojo: si lo que corrige la secretaria «vuelve solo», falta `supabase/secretaria.sql`.
- **1.145.0:** WhatsApp en cada turno de la agenda del Centro en red (`app188`/`app202`). Pendiente: confirmar que en el centro lleguen los celulares de los vinculados (si salen en gris, correr `supabase/centro-agenda-tel.sql`).
- **1.144.0:** planilla de facturación del mes (`app204`): junta las anotaciones «Facturado a obras sociales» del mes y baja el PDF para el Colegio/Federación. Pedido de Rodrigo para presentar diciembre. Pendiente: que la pruebe con sus datos y diga si la Federación pide algo más (afiliado y DNI ya se pueden agregar).

- **1.143.0:** la historia del centro se ve dentro de «Evolución clínica» (`app15`/`app159`, solo lectura, sin copiar a la ficha) y la mudanza guarda el autor. Arreglado: usuario socio marcaba notas como enviadas sin que llegaran (en la cuenta del centro, tocar «Revisar que esté todo enviado»); redibujo continuo en `app97`. Sin SQL nuevo. Fallan desde antes (también en main, no están en GitHub): `tests/ui/centro-perfil.js`, `centro-soloadm.js`, `lab-pantalla.js`. Pendiente: las ~19.800 ya importadas no tienen autor (se podría guardar aparte si está el archivo original).
- **1.142.1:** la mudanza pide la lista de odontólogos del centro aunque la licencia todavía no haya cargado (si no, proponía todo al primer profesional). Pruebas: con cuenta sin celular de contacto se abre un aviso a los 20 s y traba las pruebas en GitHub: cargar `contact_phone` en `cloud.lic`.
- **1.142.0:** mudanza al Centro en red: se elige de quién son los turnos (`app53`), a los vinculados les llegan en tanda (`supabase/mudanza-centro.sql`, `app17`), se conservan teléfono y obra social y no se inventa la edad. **Falta correr `mudanza-centro.sql` en Supabase.** Probado con datos inventados.
- **1.141.0:** agenda del Centro en red (`app188`): el turno movido ya no se ve duplicado (la copia provisoria se descarta con la respuesta del servidor; lo movido se ve ya en la hora nueva), «+ Turno»/«+» por columna/«Sobreturno a las…», y «Ver» del aviso lleva al turno en la agenda (`app35`). Falta SQL: nada.
- **1.140.1:** los odontólogos que administran el centro también reciben los pacientes del centro (`app194`).
- **Web para Google (21/12, en main):** `sitio/favicon.ico`, datos estructurados y `og:site_name` en la portada. Falta: pedir indexación en Search Console.
- **Web con más movimiento (1.138.1, en main):** `sitio/js/fx.js` + final de `sitio/css/diseno.css` (entrada de la portada, barra de lectura, sombra de la barra al bajar, inclinación de capturas). **No cambiar textos de la web: los revisó una abogada.** «firma digital» → «firma electrónica» en el recibo de la app (`index.html`) y «Firma de la app» en descargas.
- **Pendiente (Castelli):** pasarle a ajustar `app197` con un Excel real de cierre de obra social y su Excel actual (anonimizados).

## Mudanza BlipDoc → Centro en red (en curso)
- Cliente nuevo: pasar pacientes y agenda de los odontólogos vinculados. En BlipDoc **solo leer**. La sesión en la nube no controla el navegador: hace falta Claude in Chrome desde la compu del usuario.
- Plan B sin control: `scripts/mudanza/explorar.js` (botón «solo mira», informe sin datos de pacientes).
- Importador listo (1.142.0). Falta: archivo real de BlipDoc (formato `odontovoz-mudanza` o Excel con pacientes y turnos, con columna de profesional).

## 1. Cómo trabajamos con el usuario
- Rodrigo (odontólogo) y Angel (socio fundador, **no** es odontólogo: nunca poner «Odontólogo» a su nombre). Hablarles en castellano rioplatense, corto y simple.
- Pagan por tokens: respuestas cortas, pocas capturas, cambios agrupados.
- **Publicar a `main` solo cuando dicen «dale main» / «pasalo a main».** Mientras tanto se sube a la rama de trabajo (`claude/admiring-wright-5llhix`).
- El SQL de Supabase lo corre el usuario a mano (se le da el archivo, en orden, que se pueda repetir). Nunca pedir claves secretas.
- Antes de hacer un diseño grande: mostrar una imagen y preguntar. **Pero no cambiar la estética** (colores, formas, íconos): solo orden, tamaño y claridad.

- **1.106.0:** «Centro odontológico» (odontólogos con su cuenta) pasa a «Centro en red»; «Llegó» desde la agenda de todos; revisor de conexión de cada odontólogo (`ov_center_diag`, volver a correr `centro-agenda2.sql`). Pendiente para igualar al sistema de cuenta única: pacientes en la sala de espera del centro desde la agenda, alta/baja de pacientes por la secretaría, sala de espera propia en «Agenda de todos», turnero con los propios de la cuenta del centro.
- **1.105.1:** pantalla de televisor ES5 en `sitio/tv/sala.html` (la `sala.html` normal queda en blanco en televisores viejos). Pendiente: confirmar en el televisor real.
- **1.105.0:** SalaVoz con código corto por equipo y página `odontovoz.com.ar/tv` (`supabase/sala-corto.sql`, falta correrlo). Pendiente: probarlo en el televisor viejo.
- **1.104.0:** «Agenda de todos» con Día/Semana/Mes, filtro por odontólogo y pedidos de mover/motivo/cancelar sobre turnos de vinculados (`supabase/centro-agenda2.sql`, falta correrlo). Pendiente: poder mover arrastrando; avisar a la secretaría cuando un pedido se aplica (hoy lo ve al abrir la agenda).
- **1.103.0:** «Agenda de todos» con vista por horas / lista / mes; solapa «Cobros a rendir» (`app191`, `supabase/centro-cobros.sql`, falta correrlo en Supabase). Pendiente: preguntar si el centro retiene un porcentaje de lo que cobra la secretaría.
- **1.102.13:** «Agenda de todos» muestra también a los profesionales de la propia cuenta del centro (ej. Fabián y Gustavo), con turnos, «+ Turno» y «Cuenta y cobro» (`ownCols` en `app188`).
- **1.102.12:** al crear una cuenta «Consultorio o centro», el nombre propio es opcional (quien solo administra no tiene que figurar como profesional).
- **1.102.11:** «Centro odontológico» es una pantalla entera con solapas (Inicio, Agenda de todos, Odontólogos, Invitaciones, Pacientes), avisos claros de estado y «Mis horarios en el centro» para el odontólogo vinculado (`app188`/`app158`).
- **1.102.10:** invitación al centro: se guarda hasta que la persona entre con su cuenta (`odontovoz.ctrPend`), siempre abre «Unirme»; la ventana del centro tiene «Abrir la agenda del centro».
- **1.102.9:** el saldo de la cuenta ignora todo lo anulado (lo anulado y su contraasiento), así no se superponen ni se arrastran diferencias.
- **1.102.8:** las anuladas (movimientos de la cuenta y notas) se ocultan de entrada con botón «Mostrar anuladas» (`app190`); «control de la extracción del 45» ya no cobra la extracción (`app187` `CTRL`).
- **1.102.7:** «Cobrar antes de atender» a la vista arriba de la ficha; paciente nuevo obliga a elegir odontólogo (si hay varios); pellizcar el odontograma (`app189`); el dictado corrige palabras mal oídas («calles» → caries).
- **1.102.6:** «Registrar cobro» pregunta qué es (consulta/otro servicio carga el cargo; adelanto no) y el aviso de «a favor» al cobrar prácticas se aclaró.
- **1.102.5:** la ventana «Cobrar» avisa si el paciente ya dejó plata a favor (cobro previo) y deja descontarla.
- **1.102.4:** «Cobrar una práctica» a mano ya se puede mandar a secretaría.
- **1.102.3:** anular una nota deshace sus prácticas y cobros (caso Castelli 15/12: la anulada quedaba para cobrar y como realizada). Notas viejas no tienen el vínculo `nid`.
- **1.102.2:** la nota de la evolución no se pierde si cierran la ventana de cobro. Caso Castelli 15/12: «restauracion oclusal en 24 y 26» no se cobró; en las pruebas el parser sí arma las prácticas, pendiente confirmar con el usuario qué botón tocó (el X/Volver perdía el texto).
- **1.102.0:** Agenda del centro (`app188`, SQL `supabase/centro-agenda.sql` — el usuario lo corre a mano). Caso Darchivio/Sensa: ver `docs/DARCHIVIO.md`.
- **1.101.1:** restauración filtrada (odontograma + evolución), apertura/pulpectomía y protección pulpar como prácticas aparte, botón «Cobrar una práctica» (`app187`).
- **1.92.0:** plan SalaVoz en la web (USD 154 con 1 tótem + 1 televisor; +USD 10 por equipo de más); Profesional USD 24,80. SQL `supabase/sala-equipos.sql` (`sala_tot`/`sala_tv`, `ov_sala_limits`, `ov_admin_sala_equipos`): el usuario lo corre a mano. Admin: campos Tótems/Televisores en la tarjeta SalaVoz.

- **1.93.0:** SalaVoz: burbuja con popover (`#salaPop`: Pasar / Llamar de nuevo / Ya pasó; `a.sc` = llamado que no entró), televisor con cola de llamados y lista «Ya llamados» (`sala.html`, `cfg.rp` = veces que dice el nombre). SQL `supabase/sala-llamado.sql` (`ov_sala_done`, `ov_sala_tv` con 6 h): lo corre el usuario.

- **1.94.0:** tótem con turnero propio (`turnos.html?kiosk=1`: letra grande, sin teléfono ni WhatsApp, pantalla final con seña/alias `D.senaInfo` y QR). Centro: administran el titular, los socios de la cuenta y los odontólogos con `ov_center_link.admin` (`ov_center_boss()`, `ov_center_admin_set`). SQL a correr: `supabase/turnero-totem.sql` y `supabase/centro-socios.sql`.

- **1.98.0:** (1) Mudanza: `app179` (varios archivos juntos, ZIP vía JSZip de cdnjs, `.ics`, `.vcf`, JSON de otros sistemas) y `app53` con índice por DNI/nombre (la importación era cuadrática: 4.000 pacientes ~1 min → 3 s). Prueba `tests/ui/mudanza-formatos.js`. Sigue faltando probar con archivos reales de otros programas. (2) Tutoriales por categorías: `scripts/tutoriales/catalogo.json` + `node scripts/tutoriales/catalogo.js` genera `src/app180.js` (app) y la sección de `sitio/tutoriales/index.html`; guiones `t-*.js` con `scripts/tutoriales/lib.js` (`seg(dice, ir, ver)`); se graban con `rec.js` (modelo de voz en README). (3) ZIP de bienvenida para WhatsApp: `python3 scripts/bienvenida/armar-zip.py` (manual + videos + mensaje). (4) Manual PDF en `sitio/manual/` (copiar de `docs/manual/` al regenerarlo) y enlace en el menú.
- **1.97.1:** error de restauraciones de una clienta («2 restauraciones: 36 MO y 46 OB» daba 3 prácticas): `app177` ahora entiende letras de caras sueltas («36 MO», «MO del 36»), corta por pieza repitiendo la práctica y quita los «:». Caras en parte aún sin entender: «restauraciones de 2 caras en 36 y 46» (no sabe cuáles). Web: sección de la Federación (`sitio/img/forn.jpg`, falta confirmar permiso de uso del logo). Admin: botón «Bienvenida» en el WhatsApp de cada cuenta (manual en `sitio/manual/`).
- **1.97.0:** solapa «Derivaciones» (`app178`: `pd.derivs`, PDF con sello/firma, WhatsApp, nota automática sin cobro; al escribir «derivo…» ofrece cargarla; aviso en «¿Quién cobra?» si lo cobrado es de otra especialidad que la del profesional). Prueba `tests/ui/derivaciones.js`.
- **1.96.1:** lo derivado/indicado/sugerido/«no se realizó» en la evolución no se cobra y queda azul (`app177` `NOHECHO`). Límite: la palabra clave tapa lo que sigue hasta la próxima coma o « y ».
- **1.96.0:** abreviaturas en la evolución (`app177`: «op. pd 24(md)» → restauración pieza 24 mesial y distal; prueba `tests/ui/abreviaturas.js`) y «✕ Sacar» por práctica en «¿Quién cobra?» (`app129`). Pedido de una clienta: la «lista larga» era el desplegable de prácticas en «Corregir antes de mandar»; el «pd 12» de más no se pudo reproducir (si vuelve, pedir el texto exacto). Manual PDF en `docs/manual/` (`scripts/manual/`).
- **1.95.0:** modo quiosco en `sala.html` (pantalla completa, reentra al tocar, 5 toques abajo-izquierda + PIN `cfg.pin` = SHA-256 de `salavoz:PIN`, `sala.webmanifest` fullscreen, token recordado en localStorage). Sin SQL nuevo. Falta: bloqueo real a nivel Android (Fijar pantalla / Fully Kiosk) lo hace el usuario en el equipo.

- **1.99.0**: `app181` (glosario ampliado + capa de intención futuro/negado + letras de caras pegadas/en paréntesis, sin horas/fechas como piezas); `app178` ofrece derivación «Planificada» si es a futuro y no duplica. Prueba: `tests/ui/glosario.js`.

- **OdontoLAB** (1.100.0, 12/12/2026): armado completo. App: `src/app182.js` (directorio por zona, vincular, enviar trabajo/pedir cotización, estados, archivos, mensajes, calificar); página del laboratorio `sitio/lab.html`; SQL `supabase/lab.sql` (**hay que correrlo en Supabase**; probar con `select ov_health();`); panel `admin.html` › «Laboratorios» (aprobar, verificar, destacar). Pruebas: `tests/ui/lab.js`, `tests/ui/lab-pagina.js`. Página pública `sitio/laboratorios/` (en el menú del sitio). Diseño en `docs/ODONTOLAB.md`. Falta: piloto con un laboratorio real, revisión legal, precio de la suscripción, borrar archivos a los 90 días (no automático), avisos push al laboratorio (hoy consulta cada 30 s con la página abierta).

## 1.120.0 (compilación 1.221.0)
- Arreglada la causa de fondo de las cuentas mezcladas (carrera al cambiar de cuenta durante una sincronización, `cloud.js`). Las cuentas ya mezcladas siguen necesitando «Dejar en blanco» (con todos los equipos en 1.120+). Consejo de uso: cerrar sesión con «borrar de este equipo» antes de entrar con otra cuenta.

## 1.119.0 (compilación 1.220.0)
- La agenda del centro sigue siendo aparte de la de la cuenta (los turnos de otros odontólogos llegan publicados: hora, paciente, motivo, estado; no hay datos clínicos). Falta para parecerse más: arrastrar para crear/mover/estirar turnos, ficha del paciente desde el turno, recordatorio por WhatsApp. Pedir al usuario qué más extraña.

## 1.118.0 (compilación 1.219.0)
- Turno por toque en la grilla del centro + desplegable por odontólogo (`app188`, `app17` claim marca `sobre`). SQL nuevo pendiente de correr: `supabase/centro-turno.sql`. Pendiente: motivos configurables del turnero del centro; probar con secretaría real.

## 1.117.0 (compilación 1.218.0)
- Causa de la remezcla: «en blanco» borraba la nube pero otro equipo con copia vieja volvía a subirla (`pushKey` re-crea lo que falta). Arreglo: marca `meta:epoch` + `epochCheck`. Solo protege a equipos con 1.117 o más: antes de volver a dejar en blanco una cuenta, actualizar todos los equipos que la usaron.

## 1.116.0 (compilación 1.217.0)
- Horarios por consultorio (`app21` tarjetas por consultorio, `app13` filtro `locsFilter`/`locsOpenFor`). Causa: con varios consultorios la ficha del profesional usaba el editor viejo, que mezcla todas las franjas sin decir de qué consultorio son.

## 1.115.0 (compilación 1.216.0)
- Centro en red: casilla «solo de administración» (`CFG.ctrSoloAdm`, `src/app196.js`, test `centro-soloadm.js`) y aviso de por qué la cuenta no figura como centro. Pendiente: confirmar con la cuenta real de Sensa DMI si el servidor la reconoce como centro (`ov_center_me`).

## 2. Qué se construyó en esta etapa (1.68 → 1.73)
- **SalaVoz** (servicio aparte, se habilita por cuenta desde `admin.html`): tótem donde el paciente marca su llegada con el DNI, televisor que llama «consultorio N», botón «Pasar paciente», aviso por voz al profesional (corto: quién está y cuántos esperan), ficha imprimible. Módulo `src/app156.js`, `sitio/sala.html`, `supabase/sala.sql`.
  - 1.72: el aviso por voz arranca **apagado** en el equipo de la secretaría (es por equipo). La burbuja «en la sala de espera» se arrastra y se achica a un circulito.
- **Sello de integridad de la historia clínica** (`src/app157.js`) y marco legal en `docs/LEGAL-HC.md`.
- **Centro odontológico** (1.69–1.71): cada odontólogo con SU cuenta, vinculado a la del centro con código o invitación; directorio de pacientes, historia compartida de solo agregar (con consentimiento del paciente), turnero online del centro, el centro como un consultorio más de la cuenta, link personal por odontólogo. Módulos `app158`, `app159`, `sitio/centro.html`, SQL `centro.sql`/`centro2.sql`. Detalle: `docs/SALAVOZ-CENTROS.md`.
- **Web**: botón «Ingresar» con buen contraste; página **Descargas** reescrita (recomendar «Instalar como aplicación» desde el navegador; APK como «otras opciones»; Play Store/App Store como próximamente); tutoriales con el video de instalación primero.
- **Presentaciones del mes** (1.72.0, `src/app160.js`, Menú › Presentaciones del mes): un botón grande por obra social atendida en el mes, con prácticas listas para copiar (DNI, afiliado, código), estado Cargado/Presentado/Cobrado en `A.CFG.pres`, forma de presentación por obra social (portal / ficha / resumen). OSDE→Apigen, OSPe→Frontini, Sancor→OdontoQ, OSPEPRI→validador, Avalian→fichas. No se guardan usuarios ni claves de portales; la dirección del portal la pega cada uno. Prueba: `tests/ui/presentaciones.js`.
- **Federación Odontológica de Río Negro**: la presentación de fichas desde la app pasó a «Próximamente» (código viejo guardado como `A.acts.frnOpenOld`). La ventana muestra el logo, texto de beneficios y botón a **odontorionegro.com**. La tarjeta FORN de la ficha del paciente sigue (con lo ya cargado).
- **Odontograma por voz** (parser en `index.html`, función `parse` de `OdontoParser`; **no** está en `src/`): 
  - continuidad: «caries oclusal del 24, 25, 26» marca todas igual; «ausente 34 35 36 37 y caries 45 mesial»; funciona con cualquier práctica; entre frases sigue 40 s (`S.od.sticky`);
  - sin cara dicha → **oclusal por defecto** (incisal en dientes de adelante), sin preguntar;
  - una cara nueva con piezas después abre otro grupo («…26 y mesial del 36»);
  - el odontograma y el periodontograma **ya no repiten por voz lo marcado** (hablar frenaba el micrófono). `V.speak` en `src/app6.js`.
  - Prueba: `node tests/odonto.test.js` (17 casos). Límite: decir la cara **antes** de las piezas.
  - Micrófono: con barbijo y a 1 m entiende mal; recomendar micrófono de solapa o auricular Bluetooth.
- **Inicio más claro** (1.73.0, `src/app161.js`): arriba saludo con nombre y accesos directos más grandes («Agenda de turnos», «Pacientes e historias»); debajo Hoy (compacto), Para cobrar, Turnos online, Primeros pasos, Novedades. Misma estética. A la derecha siguen próximos turnos, 7 días y caja.
- **Liquidaciones más claras** (1.74.0, `src/app162.js`): ranking «Quién trabajó más» (facturó / prácticas / pacientes) y, por profesional, detalle Particular vs cada obra social con pacientes y prácticas. Prueba: `tests/ui/liquidaciones.js`. Falta: PDF de liquidación con ese detalle.
- **Promoción «todo diciembre gratis»**: textos de la web cambiados (menos `terminos.html`) y SQL `supabase/diciembre-gratis.sql` (disparador `ov_dic_gratis`: cuentas en prueba llegan al 31/12/2026, también las existentes, incluso vencidas).

## 3. Pendiente / decisiones abiertas
- **Correr en Supabase** (en este orden, ya entregados antes): `sala`, `centro`, `centro2` (se reenvió `2-centro.sql`), `salud`, y ahora **`diciembre-gratis.sql`** (copia en el borrador: `5-diciembre-gratis.sql`). Después `select ov_health();` → `ok: true`.
- **Publicar en `main`** cuando el usuario diga «dale main»: 1.73.0 (inicio nuevo) + textos de diciembre + SQL.
- `sitio/terminos.html` todavía dice 7 y 14 días: decidir si se agrega un anexo de la promoción de diciembre (es texto legal; consultar).
- Después del 31/12: volver los textos a 7 días y borrar el disparador (hay que pedirlo).
- Presentaciones del mes: faltan las direcciones reales de los portales (Apigen, Frontini, OdontoQ, OSPEPRI), capturas de cada portal con datos de prueba, y consultar a la Federación si aceptan carga masiva. Fichas FORN desde la app: «Próximamente».
- Plan «profesional en centro» ($40.000 ≈ USD 23): pasarlo a USD y sumarlo a `PLAN`/`USD`/`ov_limits`/`DEF`/`datos.js`/`terminos`.
- Firma digital opcional y sello de tiempo del servidor (ver `docs/LEGAL-HC.md`); revisión con abogado antes de lanzar el modo centro; AAIP.
- Pruebas en equipos reales: tablet, televisor, impresora de SalaVoz; piloto con 2–3 odontólogos.
- Ideas ofrecidas sin respuesta: opción «solo agenda y pacientes» en el menú inicial; mostrar en pantalla lo que va entendiendo el micrófono mientras se habla; video de instalación en Android; oscurecer el logo en la web en modo claro.
- Lo de siempre de `CLAUDE.md › Pendiente` (INPI, Play Store, IA de historias de papel, planes OSPe).
- **OdontoLAB** (1.100.4: pantalla «Laboratorios» propia en OdontoVoz, `app183`; los laboratorios propios/anexos se conservan) (1.100.3): app del laboratorio en `sitio/lab/` (PWA). Pendiente: correr de nuevo `supabase/lab.sql` (tabla `ov_lab_data`), piloto con un laboratorio real, precio de publicidad, APK nativo (no hecho, solo PWA), borrado de archivos a los 90 días sin automatizar, avisos push (hoy solo sondeo cada 30 s).

- **Modificar turno** (1.80.0): `app167`. **Rodrigo pidió: cuando pide una actualización, publicar directo a `main` sin preguntar «dale main».**
- **Mis ingresos** (1.82.0, `app169`): contabilidad personal de Rodrigo (5 consultorios). Local al equipo a propósito (el equipo no lo ve). Pendiente si lo pide: sincronizarlo en privado entre equipos (necesita SQL con clave solo-dueño), sueldo fijo que se repite solo cada mes.
- **Indicaciones/estudios y ficha resumida** (1.84.0, `app171`/`app172`). Pendiente: la validez legal de pedidos de estudios depende de la firma y sello del profesional (firma electrónica registrada, no digital); imprimir = bajar PDF.
- **Inicio ordenado** (1.81.0, `app168`): lo pidió Rodrigo (saludo → accesos → resto); los íconos grandes de 1.73 NO le gustaron: no agrandarlos.
- **Inicio de antes** (1.79.0, rama): se revirtió el cambio de 1.73.0 (íconos grandes); a Rodrigo no le gustó. No volver a tocar el inicio sin preguntar.
- **Aviso por voz de la sala de espera con interruptor** (1.78.0, rama, sin publicar): menú + parlante en la burbuja.
- **Permisos con tilde + casillas de elegir + motivos nuevos** (1.77.0, en la rama, sin publicar): ver LEEME 1.77.0. **El usuario tiene que correr `supabase/permisos-equipo.sql`** (copia `6-permisos-equipo.sql` en el borrador) y después `select ov_health();`. Falta: probar con un subusuario real; el resto de los tildes (pacientes, colegas, caja) los hace cumplir la pantalla, no el servidor.
- **Evolución sin repetir + ficha en celular** (1.76.0, `app15`, `app164`): ver LEEME 1.76.0. Prueba `tests/ui/evolucion.js`.
- **Mudanza desde cualquier programa** (1.75.0, `src/app163.js`): Excel/CSV con varias hojas (pacientes + agenda + evoluciones), columnas reconocidas por nombre; turnos por el camino seguro de `app53` (no adivina). Prueba `tests/ui/mudanza-excel.js`. Falta: probar con archivos reales de otros programas (pedirle uno de ejemplo a Rodrigo) y que el asistente de favoritos funcione en más sistemas (hoy solo se probó con Bilog).
- `tests/ui/humo.js` tiene 1 falla vieja («turno nuevo: motivos…», `guarda`), parece depender de la fecha de hoy.

## 4. Cosas a no olvidar (errores ya cometidos)
- El parser del odontograma está **dentro de `index.html`**, no en `src/`: se edita ahí y se prueba con `tests/odonto.test.js`.
- Si cambia la primera línea de un módulo, `inline-src.js` lo agrega como bloque nuevo: borrar el viejo.
- Un módulo nuevo se registra en `scripts/inline-src.js` (último: `app166.js`).
- SQL: archivo nuevo al final de `tests/sql/orden.txt` (antes de `salud`); si reemplaza una función, correr `python3 scripts/guardar-sql.py` y sumar marca en `salud.sql`; probar con `su postgres -c "bash tests/sql/probar.sh"` (273 pruebas).
- Pruebas de pantalla: `NODE_PATH=$(npm root -g) node tests/ui/NOMBRE.js` (Chrome en `/usr/bin/google-chrome`). Capturas siempre en el borrador, nunca en el repo.
- El inicio se redibuja solo: lo que se reordene o agregue ahí necesita `MutationObserver` (así lo hace `app161`).
- Las voces: `V.speak` (app6) es el que manda; hablar frena el micrófono.
- Publicar = subir versión en los 6 lugares (ver `CLAUDE.md`), `inline-src`, tests, commit, push; **`main` solo con permiso**.

## 5. Dónde está cada cosa (mapa mínimo)
`CLAUDE.md` (reglas y mapa de módulos) · `LEEME.md` (detalle por versión) · `docs/HISTORIA.md` · `docs/LEGAL-HC.md` · `docs/SALAVOZ-CENTROS.md` · `docs/SQL.md` · `sitio/` (web) · `src/` (módulos) · `supabase/` (SQL) · `tests/` (pruebas).

- 1.135.0 (18/12/2026): editar notas de la evolución (`src/app200.js`, prueba `tests/ui/evedit.js`). Guarda la versión anterior en `n.ed` (con su sello) y vuelve a sellar; no edita firmadas, anuladas ni automáticas; la secretaría/carga no ve el botón. Pendiente: editar el texto de un movimiento de la cuenta (no pedido).
