/* ===== 1.43: Novedades sin cansar (tarjeta única en el inicio, casilla y Ajustes › Novedades) + «Sugerencias y críticas» en Ayuda ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };

  /* Lo nuevo, de lo más nuevo a lo más viejo. «top» = lo que va en la tarjeta (máx. 3 en total). Escribir corto y en lo que le sirve al usuario. */
  const NEWS = [
    { v: '1.166.5', b: '1.285.0', d: '2026-12-29', items: [
      ['Centro en red: ya no vuelve a aparecer una agenda armada', 'Al entrar a la cuenta se espera a que bajen tus datos, sin mostrar horarios de relleno ni crear consultorios. Los consultorios vacíos que la app había sumado sola se sacan solos.']
    ] },
    { v: '1.166.4', b: '1.284.0', d: '2026-12-28', items: [
      ['Centro en red: la secretaría puede dar todos los turnos que necesite', 'Al elegir un horario de la lista ya no frena el tope pensado para el turnero online.']
    ] },
    { v: '1.166.3', b: '1.283.0', d: '2026-12-28', items: [
      ['Centro en red: elegir cuánto dura el turno', 'Al dar un turno, y también al abrir uno ya dado, se puede elegir la duración (hasta 3 horas). La agenda del odontólogo la aplica en un minuto.']
    ] },
    { v: '1.166.2', b: '1.282.0', d: '2026-12-28', items: [
      ['La ficha sale aunque ya te hayan marcado en recepción', 'Si secretaría marca la llegada antes, al poner el documento en el tótem la ficha ahora sale sola.'],
      ['El televisor dice el nombre en cualquier aparato', 'Si el televisor no tiene voz propia en español, antes decía solo el consultorio. Ahora dice el nombre, la inicial y a qué consultorio pasar, con voz grabada.']
    ] },
    { v: '1.166.1', b: '1.281.0', d: '2026-12-28', items: [
      ['La ficha del tótem salía de costado', 'Si el tótem imprimía sin preguntar (por ejemplo, con Firefox), los datos quedaban girados sobre la ficha. Ahora salen derechos.']
    ] },
    { v: '1.166.0', b: '1.280.0', d: '2026-12-28', items: [
      ['Obra social de una lista, con número de afiliado', 'En Centro en red, al cargar un paciente (turnero, turno nuevo o «Pacientes») se elige la obra social de una lista y se anota el número de afiliado, que sale solo en la ficha impresa. La lista del centro se marca en «Datos del centro».'],
      ['Recuadros más visibles', 'Los lugares donde se escribe ahora tienen el borde marcado, en la app y en el turnero.'],
      ['Imprimir sin preguntar en el tótem', 'Si el tótem muestra la ventana con «Imprimir», abrilo con el archivo de «Imprimir sin preguntar» de SalaVoz (computadora con Windows).']] },
    { v: '1.165.0', b: '1.279.0', d: '2026-12-28', items: [
      ['La agenda arranca vacía', 'Las cuentas nuevas ya no traen horarios armados: cargás los tuyos con «Cargar mis horarios». Las cuentas que ya usás no cambian.'],
      ['Un solo consultorio en el centro', 'Si la app te había armado un consultorio propio que nunca usaste, se saca solo y queda el del centro.'],
      ['Pacientes del Centro en red', 'Al buscar un paciente ahora podés abrir su historia clínica y darle un turno.']
    ] },
    { v: '1.164.0', b: '1.278.0', d: '2026-12-28', items: [
      ['Horarios en el centro', 'Arreglado: algunos odontólogos veían «todavía no está listo tu consultorio» y no podían cargar sus horarios.'],
      ['Cuentas de centro odontológico', 'Pueden sumarse a un Centro en red: ahí aparece solo el dueño (sus horarios, turnos y pacientes). Los otros profesionales de la cuenta no se publican.'],
      ['Ajustes más claro en un centro', 'Van separados «Mis datos profesionales», «Mis horarios» y «Consultorio propio».'],
      ['Sin consultorio propio', 'Si atendés solo en el centro, marcá «No tengo consultorio propio» y no hace falta configurar ninguno.']
    ] },
    { v: '1.163.0', b: '1.276.0', d: '2026-12-28', items: [
      ['Turnero del centro: calendario', 'El paciente ahora elige el día en un calendario y las horas separadas en mañana y tarde.'],
      ['Quién aparece y qué hace cada uno', 'En Centro en red › Configuración › Turnero se elige quién aparece y qué prácticas se ofrecen con cada odontólogo.'],
      ['El paciente elige con quién', 'El paciente nuevo puede elegir odontólogo. El que ya es del centro siempre puede sacar turno: arriba ve con quién se atendió.'],
      ['Sin odontólogo de relleno', 'La cuenta del centro ya no publica un «Profesional» inventado. En Configuración › Profesionales se marca «solo de administración».'],
      ['Ficha FORN impresa', 'El número de afiliado cae dentro de los casilleros. La matrícula sale de los datos del odontólogo, o la escribe la administración en Centro en red › Odontólogos.'],
      ['Link del tótem en un celular', 'Si un paciente lo abre en su teléfono, va directo a sacar turno.']
    ] },
    { v: '1.162.0', b: '1.275.0', d: '2026-12-26', items: [
      ['Cada cuánto son los turnos, en el centro', 'En «Mis horarios en el centro» cada odontólogo elige la duración de sus turnos. La secretaría, al tocar un hueco, recibe esa duración.']
    ] },
    { v: '1.161.0', b: '1.274.0', d: '2026-12-26', items: [
      ['Agenda del centro a lo ancho', 'La agenda de Centro en red usa toda la pantalla y cada odontólogo se distingue mejor.'],
      ['Odontograma desde la historia del centro', 'Si un paciente trae evoluciones del sistema anterior cargadas por otro odontólogo del centro, arriba del odontograma aparece «Ver y pasar».']
    ] },
    { v: '1.160.0', b: '1.273.0', d: '2026-12-26', items: [
      ['Ver la contraseña', 'Debajo de cada contraseña o PIN hay un botón «Mostrar» para revisar lo que escribiste.'],
      ['Nombre de cada odontólogo en el centro', 'En Centro en red › Configuración › Odontólogos podés cambiar cómo figura cada uno y tocar «Guardar». En su cuenta personal no cambia nada.']
    ] },
    { v: '1.159.0', b: '1.272.0', d: '2026-12-26', items: [
      ['Reportes del centro', 'En Centro en red › Reportes: pacientes por obra social, cuántos vienen por primera vez cada día y cuántos siguen. Se descarga para Excel.'],
      ['Turnero del centro por obra social', 'Cada odontólogo marca las obras sociales que atiende (Centro en red › Inicio) y el paciente nuevo ve solo los horarios de quienes la atienden.'],
      ['Arreglos', 'El aviso de suscripción se puede cerrar. Lo que escribís en el centro ya no se borra solo. La pantalla no se corre detrás de una ventana. No vuelve a pedir configurar el consultorio, y el mismo equipo no se cuenta dos veces.']
    ] },
    { v: '1.158.0', b: '1.271.0', d: '2026-12-26', items: [
      ['Los turnos ya no se mueven sin querer', 'En el celular y la tablet, para mover o estirar un turno mantené apretado el asa un momento. Si solo pasás el dedo, la agenda se desplaza. Y el Centro en red ya no queda en un recuadro ni vuelve arriba al actualizarse.'],
      ['Secretaría: recetas e indicaciones', 'Desde la historia que abre en el Centro en red, el botón «Receta / indicaciones». Queda anotado en la historia, a nombre del odontólogo.'],
      ['Televisor de la sala', 'Suena más fuerte, con timbre nuevo, y en SalaVoz se elige el volumen y la voz (la del televisor o una grabada). Tu link de turnos vuelve a mostrar tu consultorio.']
    ] },
    { v: '1.157.0', b: '1.270.0', d: '2026-12-26', items: [
      ['Anamnesis más detallada', 'En cada punto podés marcar Sí o No y escribir el detalle (por ejemplo, qué medicación toma). Y cada apartado (Alergias, Corazón, Metabólicas…) tiene su cuadro para escribir. Lo que anotes en Alergias sale como alerta.'],
      ['Restauración filtrada y por erupcionar', 'En el odontograma hay un botón para marcar la restauración filtrada y otro para «Por erupcionar» (doble línea roja). También se pueden dictar.'],
      ['Limpieza y apertura pasan a cobrar', 'Se reconocen con el nombre y el precio que tengan en tu lista de aranceles, aunque los hayas cambiado. Lo que anotes como «para la próxima» o «no se hizo» no se cobra.']
    ] },
    { v: '1.156.5', b: '1.269.0', d: '2026-12-24', items: [
      ['Turnos online directo a la agenda', 'Cuando un paciente saca un turno, queda anotado en el momento aunque nadie tenga la app abierta. Si lo cancela, queda como «Canceló».']
    ] },
    { v: '1.156.4', b: '1.268.0', d: '2026-12-24', items: [
      ['Turnos online que no entraban solos', 'Si un turno recién pedido no llegó a guardarse (por ejemplo, porque lo tomó otro equipo), ahora se anota solo en unos minutos.']
    ] },
    { v: '1.156.3', b: '1.267.0', d: '2026-12-24', items: [
      ['Centro en red: turnos en la tira de días', 'En la vista «Día», cada día de la tira muestra cuántos turnos tiene, no solo el que estás mirando.']
    ] },
    { v: '1.156.2', b: '1.266.0', d: '2026-12-23', items: [
      ['Turnos y evoluciones que desaparecían', 'Lo que anotabas mientras la app estaba guardando podía borrarse después. Arreglado. Actualizá todos los equipos: cada uno vuelve a subir lo que le haya quedado sin llegar.']
    ] },
    { v: '1.156.1', b: '1.265.0', d: '2026-12-23', items: [
      ['Ficha que ve la secretaría', '«Atrás» cierra la foto y no toda la ficha, y ya no salta adentro la ventana de aranceles.']
    ] },
    { v: '1.156.0', b: '1.264.0', d: '2026-12-23', items: [
      ['Turnos online que no aparecían', 'Arreglado: algunos pedidos se perdían antes de llegar a la agenda. Si tenés alguno sin anotar, aparece un aviso abajo para ponerlo con un toque.']
    ] },
    { v: '1.155.0', b: '1.263.0', d: '2026-12-23', items: [
      ['Avisar el cambio de turno', 'Cuando movés un turno aparece «Avisar por WhatsApp», con la hora que tenía y la nueva. Sirve en tu agenda y en Centro en red.'],
      ['Tus mensajes de WhatsApp', 'Cambiá el texto desde el turno, desde los recordatorios del centro o desde el menú. La secretaría también puede.'],
      ['Indicaciones con medicamentos', 'No dejaban guardar y pedían una dirección «https://». Ya se guardan.'],
      ['Gastos e ingresos de Caja', '«Guardar» no hacía nada. Ya guarda: revisá si te faltó cargar alguno.'],
      ['Otros dos botones', 'Las solapas de Laboratorios y los ejemplos de «¿Qué lo trae a la consulta?» volvieron a responder.']
    ] },
    { v: '1.154.0', b: '1.262.0', d: '2026-12-23', items: [
      ['La secretaría ve la ficha como el odontólogo', 'En Centro en red, tocá el nombre del paciente: se abre la ficha completa con sus solapas, solo para mirar. El odontólogo que no quiera puede destildarlo en Centro odontológico.'],
      ['La ficha FORN sale completa', 'El domicilio, la localidad, el nacimiento, el número de afiliado y la matrícula se toman también de la ficha del centro.'],
      ['El tótem puede imprimir sin preguntar', 'En SalaVoz, en el tótem, «Imprimir sin preguntar» (computadora con Windows).'],
      ['Fecha de nacimiento', 'En el resumen de datos del paciente se veía solo el día. Ahora se ve entera.']
    ] },
    { v: '1.153.0', b: '1.261.0', d: '2026-12-22', items: [
      ['Tocás el nombre y se abre la historia clínica', 'En la agenda de Centro en red, tocá el nombre del paciente. La secretaría la ve sin poder cambiar nada; el dueño puede sacarle ese permiso.'],
      ['El tótem imprime la ficha al llegar', 'El paciente pone su documento, toca «Confirmar que llegué» y sale sola su ficha FORN. Ya no hay un botón aparte.'],
      ['La ficha FORN sale en su lugar', 'Acomodamos los datos al tamaño real de la ficha de papel. Si tu impresora necesita otro ajuste, está en SalaVoz.']
    ] },
    { v: '1.152.0', b: '1.260.0', d: '2026-12-22', items: [
      ['El turnero del centro muestra a todos', 'El tótem, el QR y tu link llevan al turnero del centro. En Centro en red › Configuración › Turnero ves quién aparece y por qué.'],
      ['El televisor llama más tiempo y como quieras', 'En los ajustes de SalaVoz elegís cuántos segundos queda el llamado y cuántas veces se repite. Si el televisor no tiene voz, anuncia el consultorio con una grabada.'],
      ['Fichas FORN desde la recepción', 'En SalaVoz, «Fichas FORN de hoy» muestra los pacientes de todos los odontólogos del centro para imprimir una o todas.'],
      ['El botón de la ficha ya aparece en el tótem', '«Imprimir mi ficha de hoy» viene prendido. Se apaga desde los ajustes de SalaVoz.']
    ] },
    { v: '1.151.0', b: '1.259.0', d: '2026-12-22', items: [
      ['La secretaría maneja la sala de espera del centro', 'Ve quién llegó, se le anuncia por voz y lo llama al consultorio desde SalaVoz o desde la agenda de Centro en red.'],
      ['El tótem reconoce a todos los pacientes del centro', 'Busca el documento en las fichas de cada odontólogo. Si no encuentra el turno, el paciente puede avisar en recepción.']
    ] },
    { v: '1.150.0', b: '1.258.0', d: '2026-12-22', items: [
      ['El paciente imprime su ficha FORN en el tótem', 'Activalo en SalaVoz: el paciente pone su documento, toca «Imprimir mi ficha» y salen sus datos sobre la hoja de papel puesta en la impresora.']
    ] },
    { v: '1.149.0', b: '1.257.0', d: '2026-12-22', items: [
      ['El tótem del centro encuentra a todos los pacientes', 'Busca en la agenda del centro aunque el odontólogo no tenga la app abierta, y los turnos dados por el centro quedan siempre en su consultorio.'],
      ['Secretaría con acceso completo, con un tilde', 'En Usuarios del equipo, cada secretaria tiene «Acceso completo»: ve y maneja todo, también odontograma e historia clínica. Destildado queda como siempre.'],
    ] },
    { v: '1.148.0', b: '1.256.0', d: '2026-12-22', items: [
      ['La secretaría maneja Centro en red y SalaVoz', 'Los usuarios de Secretaría y Administración pueden manejar todo el centro y toda la sala de espera: crear el tótem y el televisor y cambiar sus ajustes. Se le puede sacar a cada persona en Usuarios del equipo › Permisos.'],
    ] },
    { v: '1.147.0', b: '1.255.0', d: '2026-12-22', items: [
      ['Centro en red: un turno movido se puede volver a mover', 'El botón ⠿ queda también en los turnos ya movidos y en los recién dados, y el turno se ve enseguida a la hora nueva.'],
      ['Quién dio y movió cada turno', 'Abajo de cada turno: cuándo se cargó, quién lo movió o canceló y si se mandó el recordatorio por WhatsApp (y quién). En el centro vale desde que se corre el SQL nuevo.'],
      ['Acceso total a Centro en red', 'Los usuarios de Administración ya pueden administrarlo. A una secretaria se lo das en Usuarios del equipo › Permisos › «Centro en red: acceso total».'],
    ] },
    { v: '1.146.1', b: '1.254.0', d: '2026-12-22', items: [
      ['Excepciones de porcentaje: se guarda la rama elegida', 'En el acuerdo de cada profesional, «+ Excepción» guardaba «Diagnóstico y prevención» en vez de la que elegías. Revisá las que hayan quedado mal y borralas con la ✕.'],
    ] },
    { v: '1.146.0', b: '1.253.0', d: '2026-12-22', items: [
      ['La seña se descuenta sola al cobrar', 'Si el paciente ya dejó plata, «Cobrar» muestra las prácticas, lo que ya pagó y lo que falta. Si la seña cubre todo, tocás «Listo, usar lo que dejó».'],
      ['Corregir un cobro o una práctica', 'En la Cuenta del paciente, cada renglón tiene «Corregir»: cómo se cobra, importe y medio de pago. Queda anotado quién lo cambió, cuándo y por qué.'],
      ['Anular ya no deja plata «a favor» de más', 'Si se anula una práctica que estaba cubierta o bonificada, también se anula ese descuento. Lo que ya estaba mal se acomoda solo.'],
      ['Las ventanas no vuelven arriba', 'Al cambiar una opción te quedás en el mismo lugar.'],
    ] },
    { v: '1.145.0', b: '1.252.0', d: '2026-12-22', items: [
      ['WhatsApp en cada turno del Centro en red', 'Como en tu agenda: tocás el círculo verde y sale el recordatorio escrito. Verde claro = ya avisado o confirmado; gris = falta el celular.'],
    ] },
    { v: '1.144.0', b: '1.251.0', d: '2026-12-22', items: [
      ['Planilla de facturación del mes, en PDF', 'Menú › Planilla de facturación del mes: junta sola lo que anotaste en «Facturado a obras sociales» de cada ficha (paciente, edad, obra social, prácticas y fecha), lista para el Colegio o la Federación.'],
      ['Fecha en cada anotación', 'Al anotar lo facturado podés elegir la fecha de la práctica.'],
    ] },
    { v: '1.143.0', b: '1.250.0', d: '2026-12-22', items: [
      ['La historia del centro, dentro de «Evolución clínica»', 'En un centro en red, lo que cargaron otros odontólogos se ve junto a lo tuyo, ordenado por fecha, con su autor y solo para leer. El buscador y los filtros también lo incluyen.'],
      ['La mudanza guarda quién escribió cada nota', 'Si el archivo trae la columna «Profesional», ese nombre queda como autor.'],
      ['Arreglos', 'Las notas cargadas por un usuario socio ya no quedan sin enviarse al centro. La ficha gasta menos batería.'],
    ] },
    { v: '1.142.1', b: '1.249.0', d: '2026-12-22', items: [
      ['Mudanza: la lista de odontólogos del centro aparece siempre', 'Si importabas apenas abierta la app, podía no mostrar a los odontólogos del centro.'],
    ] },
    { v: '1.142.0', b: '1.248.0', d: '2026-12-22', items: [
      ['Mudanza al Centro en red: cada turno a su odontólogo', 'Al traer la agenda de otro programa elegís de quién son los turnos de cada profesional. A los odontólogos del centro les llegan a su agenda, todos juntos y con un solo aviso.'],
      ['La mudanza no pierde datos', 'Quien solo estaba en la agenda ahora conserva el teléfono y la obra social, y si no se sabe la edad no se inventa.'],
    ] },
    { v: '1.141.0', b: '1.247.0', d: '2026-12-21', items: [
      ['Centro en red: el turno que movés ya no se duplica', 'Al arrastrar un turno se ve enseguida en la hora nueva, una sola vez, con «Pedido enviado» hasta que el odontólogo lo recibe. Si no puede moverlo (horario ocupado), vuelve a su lugar y te avisa.'],
      ['Centro en red: dar un turno o un sobreturno es más fácil', '«+ Turno» arriba y «+» en la columna de cada odontólogo abren el formulario con el primer hueco libre. Tocando un turno aparece «+ Sobreturno a las…».'],
      ['«Ver» en el aviso de turno nuevo', 'Te lleva al día y al turno en tu agenda, marcado, sin abrir la historia clínica resumida.'],
    ] },
    { v: '1.140.1', b: '1.246.0', d: '2026-12-21', items: [
      ['Centro en red: pacientes también para quien administra', 'Los odontólogos que además administran el centro ahora reciben solos los pacientes del centro en su lista, igual que los demás.'],
    ] },
    { v: '1.140.0', b: '1.245.0', d: '2026-12-21', items: [
      ['Agenda del centro: más precisa y con arrastre', 'Las columnas de los odontólogos ya no se pisan (el sombreado fuera de horario quedaba sobre el vecino). Al pasar el mouse por un espacio libre se ve la hora exacta (de a 15 minutos), y los turnos se mueven arrastrando el asa ⠿ a otra hora, como en tu agenda.'],
      ['La burbuja de la sala de espera se puede ocultar', 'Con la × la sacás de la pantalla: queda un botón arriba, al lado de las notificaciones, y una entrada «Sala de espera» en el menú ⋮ de la agenda para hacer pasar al paciente. En el menú de arriba a la izquierda podés mostrarla de nuevo.'],
    ] },
    { v: '1.139.0', b: '1.244.0', d: '2026-12-21', items: [
      ['Agenda del celular: los tres puntitos', 'El botón «Más» de la agenda ahora son tres puntitos (⋮), más chicos, y entran siempre en pantalla. Ahí están sobreturno, bloquear, cancelar el día y recordatorios.'],
    ] },
    { v: '1.138.1', b: '1.243.0', d: '2026-12-21', items: [
      ['Firma electrónica', 'En el recibo, la casilla ahora dice «Pedir la firma electrónica del paciente» (antes decía «firma digital», que es otra cosa).'],
    ] },
    { v: '1.138.0', b: '1.242.0', d: '2026-12-20', items: [
      ['Centro en red: recordatorios por WhatsApp', 'En la Agenda del centro hay un botón «📲 Recordatorios»: elegís el día (por defecto mañana) y ves los turnos de todos los odontólogos con un botón para avisarle a cada paciente por WhatsApp, con el mensaje ya escrito. Queda marcado «Avisado ✓». Para los turnos de los odontólogos vinculados hace falta correr un SQL nuevo y que actualicen OdontoVoz.'],
    ] },
    { v: '1.137.0', b: '1.241.0', d: '2026-12-20', items: [
      ['Abrir agenda por excepción, arrastrando', 'En la agenda, mantené presionado un lugar donde no hay agenda abierta (fuera de horario o un día sin atención) y arrastrá hasta la hora que querés abrir. Confirmás y queda abierta solo ese día; se puede deshacer. También le llega al centro en red.'],
    ] },
    { v: '1.136.0', b: '1.240.0', d: '2026-12-19', items: [
      ['Centro en red: la agenda primero, y solo quien atiende ese día', 'Al entrar al centro lo primero es la Agenda. Cada día se ven solo los odontólogos que atienden ese día (con sus horarios, lo demás en gris). Invitar odontólogos y los datos del centro pasaron a «Configuración». Agregaste «+ Paciente» en la agenda. Cada odontólogo tiene que abrir su OdontoVoz una vez con internet para que se vean sus días y horarios.']
    ] },
    { v: '1.135.0', b: '1.239.0', d: '2026-12-18', items: [
      ['Editar las notas de la evolución', 'En cada nota ahora hay un botón «Editar». Lo que estaba escrito antes no se pierde: queda guardado con quién y cuándo lo cambió (botón «Ver versiones») y la nota se ve como «editada».']
    ] },
    { v: '1.134.0', b: '1.238.0', d: '2026-12-17', items: [
      ['Diseño renovado en toda la aplicación', 'Barra blanca, tarjetas con bordes finos, ventanas emergentes, campos, botones y menús con el mismo estilo limpio y más aire. Solo cambia cómo se ve; todo funciona igual.'],
      ['Agenda en semana', 'Los turnos ya no se salen del recuadro de su día y el nombre del paciente se lee mejor en columnas angostas.']
    ] },
    { v: '1.133.2', b: '1.237.0', d: '2026-12-17', items: [
      ['Ficha FORN con los datos del paciente', 'Al abrir una ficha FORN, lo que falte (obra social, N° de afiliado, domicilio, localidad, teléfono y fecha de nacimiento) se completa solo con lo que ya está cargado en el paciente.']
    ] },
    { v: '1.133.1', b: '1.236.0', d: '2026-12-17', items: [
      ['Agenda más prolija', 'El aviso del recordatorio por WhatsApp se ve por delante de la ventanita del turno, el recuadro de «Motivo u observación» se lee entero y los turnos de media hora muestran la seña sin cortarse.'],
      ['Ficha: historia del centro en una línea', 'La historia del centro viene cerrada, con una sola línea de lo último que se hizo; tocala para ver todo.']
    ] },
    { v: '1.133.0', b: '1.234.0', d: '2026-12-16', items: [
      ['Libro diario: comparar con Liquidaciones', 'En la vista del mes, un cuadro compara por profesional lo que da el libro con lo que calcula Liquidaciones, y marca las diferencias para revisar. Solo mira.']
    ] },
    { v: '1.132.0', b: '1.233.0', d: '2026-12-16', items: [
      ['«Libro diario» ahora es una solapa de Caja', 'Sin botón ni ventana: en Caja, al lado de Historial, está la solapa «Libro diario» (libro diario, por obra social y avisos). Si no la usás, la ocultás con un toque y la podés volver a mostrar al final de Caja.']
    ] },
    { v: '1.131.0', b: '1.232.0', d: '2026-12-16', items: [
      ['Caja: libro diario, obras sociales y avisos', 'En Caja › Control del día, «Libro diario en planilla» ahora tiene tres solapas: el libro diario, «Por obra social» (por profesional, con afiliado, DNI, código y valor final, con Excel) y «Avisos» con lo que falta cargar para no facturar de menos. Es opcional y solo mira.']
    ] },
    { v: '1.130.0', b: '1.231.0', d: '2026-12-16', items: [
      ['Libro diario en planilla (opcional)', 'En Caja › Control del día: una fila por paciente con medios de pago, códigos, valor de la obra social y profesional. Por día o por mes, con totales y Excel. Solo mira lo cargado y se puede ocultar.']
    ] },
    { v: '1.129.0', b: '1.230.0', d: '2026-12-16', items: [
      ['Turnos «sin ficha» se arreglan solos', 'Si un equipo no bajó bien los pacientes o las historias, ahora los completa solo desde la nube al sincronizar. No borra nada.']
    ] },
    { v: '1.128.0', b: '1.229.0', d: '2026-12-16', items: [
      ['Cierre de la obra social: comparar con lo que pagaron', 'En Presentaciones del mes, dentro de cada obra social, subís el Excel o CSV de la liquidación y OdontoVoz te dice qué pagaron de menos, qué no apareció y qué figura sin que lo hayas presentado. Copiás el reclamo o bajás la planilla. Además avisa qué prácticas no tienen código antes de presentar.']
    ] },
    { v: '1.127.0', b: '1.228.0', d: '2026-12-16', items: [
      ['Agenda: un turno sin paciente ya no traba el día', 'Si un turno quedaba con un paciente que no existe (borrado o que todavía no llegó de otro equipo), la agenda de ese día no se abría cuando mirabas a todos los profesionales. Ahora se abre y el turno dice «Paciente sin ficha».']
    ] },
    { v: '1.126.0', b: '1.227.0', d: '2026-12-16', items: [
      ['SalaVoz: el televisor moderno vuelve a verse lindo', 'Al escribir el código en odontovoz.com.ar/tv, un televisor moderno abre la pantalla completa y linda, y uno viejo la versión simple. Se elige sola, y en SalaVoz › Equipos podés abrir cada televisor en la versión que quieras.']
    ] },
    { v: '1.125.0', b: '1.226.0', d: '2026-12-16', items: [
      ['Centro en red: aviso al celular con la app cerrada', 'Cuando la secretaría del centro marca que llegó un paciente, cancela o mueve un turno tuyo, o te da un turno nuevo, te llega la notificación al celular aunque la app esté cerrada (si tenés activados los avisos en Ajustes › Avisos y sonidos).']
    ] },
    { v: '1.124.0', b: '1.225.0', d: '2026-12-16', items: [
      ['Centro en red: la agenda se actualiza sola, de ida y vuelta', 'Lo que marca la secretaría («Llegó», cancelar) se ve al instante y le llega al odontólogo en segundos. Y lo que hace el odontólogo (pasar, atender) aparece solo en la agenda del centro, con un aviso. Ya no hace falta recargar.']
    ] },
    { v: '1.123.0', b: '1.224.0', d: '2026-12-16', items: [
      ['Centro en red: marcar «Llegó» en un turno recién dado', 'Antes no se podía tocar un turno que acababas de dar hasta que el odontólogo lo recibía. Ahora se toca, se marca «Llegó» (o se mueve o cancela) y se le aplica apenas lo reciba.']
    ] },
    { v: '1.122.0', b: '1.223.0', d: '2026-12-16', items: [
      ['Centro en red: dar turnos más fácil', 'Al dar un turno desde la agenda del centro, podés buscar al paciente entre los del centro y ya no hace falta cargar todo: alcanza con nombre, apellido y el DNI o el celular. El odontólogo lo recibe en segundos y dice «turno del centro» en vez de «online».']
    ] },
    { v: '1.121.0', b: '1.222.0', d: '2026-12-16', items: [
      ['Centro en red: el turno que da la secretaría aparece en tu agenda', 'Si la secretaría te daba un turno y llegaba el aviso pero no se veía, ahora cae en tu agenda (en tu horario del centro). Y en Inicio y Agenda se ve en qué consultorio atendés (por ejemplo «Centro · Sensa»).']
    ] },
    { v: '1.120.0', b: '1.221.0', d: '2026-12-16', items: [
      ['Cuentas: ya no se mezclan al cambiar de mail', 'Si entrabas con otro mail en el mismo equipo mientras la app estaba sincronizando, se subían datos de la cuenta anterior a la nueva (así aparecían consultorios y pacientes ajenos). Ahora se corta al instante.', 'top']
    ] },
    { v: '1.119.0', b: '1.220.0', d: '2026-12-16', items: [
      ['Centro en red: turno completo, como en tu agenda', 'Al dar un turno se busca al paciente entre los que ya están (o se carga uno nuevo), se elige odontólogo, día, hora, duración y motivo, y se avisa si ya hay un turno a esa hora. La agenda del centro ahora anima el cambio de día y el turno nuevo aparece al instante.', 'top']
    ] },
    { v: '1.118.0', b: '1.219.0', d: '2026-12-16', items: [
      ['Centro en red: dar turnos más fácil', 'Tocá un espacio libre de la agenda de todos para dar un turno o un sobreturno. Al dar un turno, elegís el motivo y después cada odontólogo aparece en un desplegable con sus horarios. Si a un odontólogo le falta el número de consultorio, ahora lo dice.', 'top']
    ] },
    { v: '1.117.0', b: '1.218.0', d: '2026-12-16', items: [
      ['Cuenta en blanco: los otros equipos se limpian solos', 'Cuando dejás una cuenta en blanco, los demás equipos que tenían datos viejos se limpian solos y ya no vuelven a subir lo viejo (eso era lo que mezclaba consultorios).', 'top']
    ] },
    { v: '1.116.0', b: '1.217.0', d: '2026-12-16', items: [
      ['Horarios por consultorio', 'Si atendés en más de un consultorio, en tu ficha de profesional cada consultorio muestra sus propios horarios y se cargan por separado: ya no se mezclan con los del centro.', 'top']
    ] },
    { v: '1.115.0', b: '1.216.0', d: '2026-12-16', items: [
      ['Centro en red: cuenta solo de administración', 'En «Datos del centro» podés marcar que la cuenta es solo de administración: se esconde su agenda y no sale ningún odontólogo propio. Además, si la cuenta no figura como centro, ahora dice por qué.', 'top']
    ] },
    { v: '1.114.0', b: '1.215.0', d: '2026-12-16', items: [
      ['Centro en red: consultorio del centro sin repetidos', 'Si el consultorio del centro aparecía dos veces, ahora se unen solos (los turnos y horarios pasan al que queda) y no se vuelve a crear otro. Además toma el nombre del centro.', 'top']
    ] },
    { v: '1.113.0', b: '1.214.0', d: '2026-12-16', items: [
      ['Dejar una cuenta en blanco', 'Si a una cuenta nueva se le mezclaron datos de otra persona, en Cuenta y equipos › «Dejar esta cuenta en blanco» borra todo (nube y equipo) y la deja vacía para empezar.', 'top']
    ] },
    { v: '1.112.0', b: '1.213.0', d: '2026-12-15', items: [
      ['Entrar con otra cuenta ya no mezcla datos', 'Si en el equipo hay datos cargados que no son de ninguna cuenta, al ingresar te pregunta si son tuyos. Si decís que no, la cuenta empieza de cero y esos datos se guardan aparte.', 'top']
    ] },
    { v: '1.111.0', b: '1.212.0', d: '2026-12-15', items: [
      ['Centro en red: datos del centro', 'Quienes administran el centro (titular, socios y odontólogos con permiso) pueden poner el nombre, logo, teléfono, WhatsApp, dirección, correo, web, horarios, mensaje de bienvenida y color. Se ve en el turnero online del centro.', 'top']
    ] },
    { v: '1.110.0', b: '1.211.0', d: '2026-12-15', items: [
      ['Centro en red: los pacientes del centro llegan solos', 'Al unirte a un centro, todos sus pacientes aparecen en tu lista, sin pasarlos uno por uno. Si no vas a atender a alguno, abrís su ficha y lo sacás de tu lista.', 'top'],
      ['Pasar los pacientes de la cuenta al centro', 'La administración del centro puede pasar todos los pacientes de su cuenta (por ejemplo, los de la mudanza) al directorio con un botón.']
    ] },
    { v: '1.109.0', b: '1.210.0', d: '2026-12-15', items: [
      ['Centro en red: sala de espera', 'En «Agenda de todos», arriba de la grilla, ves quién llegó hoy, con qué odontólogo y cuántos minutos espera.', 'top'],
      ['Centro en red: pacientes', 'La administración del centro da de alta, corrige y da de baja pacientes del directorio desde la solapa «Pacientes».']
    ] },
    { v: '1.108.0', b: '1.209.0', d: '2026-12-15', items: [
      ['Centro en red: agenda como la de siempre', 'La agenda de todos ahora se ve igual que tu agenda: barra con flechas, tira de días, grilla por horas, semana y mes. En el celular se lee y se maneja mucho mejor.', 'top'],
      ['Mis horarios en el centro, completos', 'Elegís cada día con su propio horario, con más de un tramo (mañana y tarde), y podés traer los horarios de tu consultorio.'],
      ['Arreglo del logo del consultorio', 'En «Mi consultorio» el botón de subir el logo ya no se superpone en el celular.']
    ] },
    { v: '1.107.0', b: '1.208.0', d: '2026-12-15', items: [
      ['SalaVoz: imprimir solo los datos sobre la ficha FORN de papel', 'Poné la ficha de la Federación en la impresora y se imprimen arriba los datos del paciente y del odontólogo. Se elige en SalaVoz, y hay un botón «Datos en ficha FORN» por paciente y un ajuste fino para calibrar.', 'top']
    ] },
    { v: '1.106.0', b: '1.207.0', d: '2026-12-15', items: [
      ['«Centro odontológico» pasa a llamarse «Centro en red»', 'Así se distingue del consultorio o centro de una sola cuenta con usuarios. Es el que une a odontólogos que tienen su propia cuenta, por invitación.'],
      ['Marcar que llegó el paciente desde la agenda de todos', 'La secretaría toca el turno de un odontólogo del centro y marca «Llegó»: le avisa al odontólogo y aparece en la sala de espera y en los televisores. También «Confirmado» y «No vino».'],
      ['¿Por qué no aparece un odontólogo?', 'En «Centro en red › Odontólogos» hay un botón «Revisar ahora» que dice qué le falta a cada uno (licencia, turnero, horarios, agenda).']
    ] },
    { v: '1.105.1', b: '1.206.0', d: '2026-12-15', items: [
      ['Televisores viejos', 'Con el código corto, los televisores con navegador viejo ahora abren una pantalla más simple (llamado, lista de espera y aviso sonoro) que sí pueden mostrar.']
    ] },
    { v: '1.105.0', b: '1.205.0', d: '2026-12-15', items: [
      ['SalaVoz: código corto para el televisor', 'Cada equipo tiene un código de 7 letras y números. En un televisor viejo abrí odontovoz.com.ar/tv y escribí el código: ya no hace falta copiar el link largo.']
    ] },
    { v: '1.104.0', b: '1.204.0', d: '2026-12-15', items: [
      ['Agenda de todos: Día, Semana y Mes', 'Elegís un odontólogo con los botones de arriba o los ves a todos juntos. Tocás un turno de un odontólogo vinculado y podés cambiar el motivo, moverlo o cancelarlo: el pedido le llega a su agenda y se aplica solo (si el horario nuevo está libre). Te avisa si no se pudo.']
    ] },
    { v: '1.103.0', b: '1.203.0', d: '2026-12-15', items: [
      ['Agenda de todos, como una agenda de verdad', 'En «Centro odontológico › Agenda de todos» elegís Día por horas (una columna por odontólogo, con Fabián y Gustavo), Día en lista o Mes. En el mes tocás un día y lo abrís.'],
      ['Cobros a rendir', 'Si la secretaría cobra una práctica de un odontólogo del centro, la anota en la solapa «Cobros a rendir»: queda pendiente hasta que se la entreguen, con rendición en PDF. El odontólogo lo ve en su pantalla del centro y confirma «Recibí la plata».']
    ] },
    { v: '1.102.13', b: '1.202.0', d: '2026-12-15', items: [
      ['Agenda de todos incluye a los de la cuenta', 'En «Centro odontológico › Agenda de todos» ahora también aparecen los profesionales de la propia cuenta del centro, con sus turnos, «+ Turno» y «Cuenta y cobro». La secretaría maneja todo desde ahí.']
    ] },
    { v: '1.102.12', b: '1.201.0', d: '2026-12-15', items: [
      ['Cuenta de centro: tu nombre es opcional', 'Al crear una cuenta «Consultorio o centro», si vos solo administrás no hace falta que pongas tu nombre como profesional.']
    ] },
    { v: '1.102.11', b: '1.200.0', d: '2026-12-15', items: [
      ['Centro odontológico: pantalla nueva', 'Ahora es una pantalla entera con solapas: Inicio, Agenda de todos, Odontólogos, Invitaciones y Pacientes. En Inicio ves en claro si ya estás dentro del centro o si falta algo.'],
      ['Mis horarios en el centro', 'Si te uniste a un centro, en Inicio cargás los días y horarios en que atendés ahí. Con eso la secretaría y los pacientes te dan turnos, y los administradores ven tu agenda.']
    ] },
    { v: '1.102.10', b: '1.199.0', d: '2026-12-15', items: [
      ['Invitación al centro más segura', 'El link de invitación queda guardado hasta que la persona entre con su cuenta y ahí se abre «Unirme al centro».'],
      ['Agenda del centro a un toque', 'En la ventana «Centro odontológico» hay un botón «Abrir la agenda del centro».']
    ] },
    { v: '1.102.9', b: '1.198.0', d: '2026-12-15', items: [
      ['Cuenta: lo anulado ya no cuenta', 'El saldo del paciente ignora todo lo anulado, así no se superponen cargos o cobros anulados con los que están bien (se arreglan solas las cuentas que quedaron con diferencias).']
    ] },
    { v: '1.102.8', b: '1.197.0', d: '2026-12-15', items: [
      ['Anuladas ocultas', 'Los movimientos y las notas anuladas ya no se ven de entrada. Si querés verlas, tocá «Mostrar anuladas».'],
      ['«Control de la extracción» no cobra', 'Si anotás «control de la extracción del 45», es un control de algo ya hecho y no se carga la extracción.']
    ] },
    { v: '1.102.7', b: '1.196.0', d: '2026-12-15', items: [
      ['Cobrar antes de atender, a la vista', 'Ahora hay un botón grande «Cobrar antes de atender» arriba de la ficha del paciente.'],
      ['Paciente nuevo: elegís el odontólogo', 'Si hay varios odontólogos, al crear un paciente tenés que elegir el de cabecera (ya no queda siempre el primero).'],
      ['Odontograma: pellizcá para agrandar', 'Con dos dedos podés agrandar o achicar el odontograma para marcar mejor.'],
      ['Dictado más tolerante', 'Si el micrófono entiende mal («calles» en vez de «caries»), la app lo corrige sola.']
    ] },
    { v: '1.102.6', b: '1.195.0', d: '2026-12-15', items: [
      ['«Registrar cobro»: ¿qué es?', 'Al registrar un cobro elegís si es la consulta, otro servicio o un adelanto. Si es consulta o servicio, se carga el cargo y la cuenta queda en cero (antes quedaba como saldo a favor).']
    ] },
    { v: '1.102.5', b: '1.194.0', d: '2026-12-15', items: [
      ['Cobrar: avisa si ya dejó plata a favor', 'Si el paciente había pagado antes (por ejemplo un cobro previo), la ventana «Cobrar» te lo muestra y con un toque descontás ese dinero, para no cobrarle dos veces.']
    ] },
    { v: '1.102.4', b: '1.193.0', d: '2026-12-15', items: [
      ['«Cobrar una práctica» se manda a secretaría', 'En la evolución, el botón «💲 Cobrar una práctica» ahora tiene «Mandar a secretaría →»: elegís la práctica y le llega a la secretaría para que la cobre.']
    ] },
    { v: '1.102.3', b: '1.192.0', d: '2026-12-15', items: [
      ['Anular una nota deshace lo que cargó', 'Si te equivocás, anulás la nota y se anulan también las prácticas que había cargado: sale de «Para cobrar» de la secretaría, no queda como realizado y se limpia la marca del odontograma. Si ya se cobró, te avisa para anularlo desde la cuenta del paciente.']
    ] },
    { v: '1.102.2', b: '1.191.0', d: '2026-12-15', items: [
      ['La evolución no pierde lo que escribiste', 'Si anotabas prácticas en la evolución y cerrabas la ventana de cobro sin guardar, el texto se borraba. Ahora queda en el cuadro hasta que lo guardás.']
    ] },
    { v: '1.102.1', b: '1.190.0', d: '2026-12-15', items: [
      ['El centro, en una pantalla entera', 'Menú › «Centro: agenda y odontólogos». Dos solapas grandes y simples: la agenda de todos (con «+ Dar turno») y los odontólogos (ver quiénes están, aprobar pedidos y crear invitaciones para mandar por WhatsApp).']
    ] },
    { v: '1.102.0', b: '1.189.0', d: '2026-12-15', items: [
      ['Agenda del centro', 'Para centros con varios odontólogos: los socios, quienes administran el centro y la secretaría ven las agendas de todos en una sola pantalla y pueden dar turnos. Cada odontólogo sigue viendo solo la suya, y nadie ve cobros ni aranceles de otro.']
    ] },
    { v: '1.101.1', b: '1.188.0', d: '2026-12-14', items: [
      ['Restauración filtrada', 'Nueva marca en el odontograma: la cara sale roja con borde azul. Decí «restauración filtrada oclusal del 36» o «arreglo filtrado» y lo entiende. En la evolución se cobra como restauración y queda aclarado que reemplaza una filtrada.'],
      ['Apertura y protección pulpar aparte', 'Escribir «apertura 46», «pulpectomía 25» o «con protección pulpar» ahora arma una práctica propia para cobrar, sin abrir la sección de conductos.'],
      ['Cobrar una práctica a mano', 'En la ficha, botón «Cobrar una práctica»: elegís de tus aranceles y la mandás a secretaría o la cobrás vos, si la evolución no la armó sola.']
    ] },
    { v: '1.101.0', b: '1.187.0', d: '2026-12-14', items: [
      ['Caja reorganizada: lo primero es «Este mes»', 'Al abrir la caja ves cómo viene el mes: cuánto atendiste (con las obras sociales aunque todavía no hayan pagado), cuánto ya cobraste y cuánto te deben, con la ganancia. Abajo, el detalle por obra social y particulares: tocás una fila y ves los pacientes y los importes.'],
      ['«Te deben», mes por mes', 'Lista por mes (diciembre, noviembre…) con lo que te debe cada obra social y los pacientes, y el total al final.']
    ] },
    { v: '1.100.7', b: '1.186.0', d: '2026-12-14', items: [
      ['Mi producción del mes', 'Cada odontólogo con su usuario tiene en el menú «Mi producción del mes»: lo que atendió, por práctica y paciente, con el total del mes, para llevar su contabilidad. Es solo lectura, no muestra lo de otros profesionales y se puede bajar en CSV.']
    ] },
    { v: '1.100.6', b: '1.185.0', d: '2026-12-14', items: [
      ['Inicio del odontólogo sin cobros ajenos', 'A un profesional que trabaja para un consultorio ya no le aparece «Mis pacientes por cobrar» con lo que cobra la secretaría. Solo ve lo que le toca cobrar a él. La secretaría y el dueño siguen viendo «Para cobrar» como siempre.']
    ] },
    { v: '1.100.5', b: '1.184.0', d: '2026-12-13', items: [
      ['Anamnesis: «Sin particularidades (S/P)»', 'Si el paciente no tiene ninguno de los antecedentes, tildás «Sin particularidades (S/P)» (o guardás sin marcar nada y se asienta solo) y la anamnesis queda como hecha, en la ficha y en los PDF, en vez de quedar en blanco.']
    ] },
    { v: '1.100.4', b: '1.183.0', d: '2026-12-12', items: [
      ['Laboratorios, pantalla propia', 'Ahora «Laboratorio» del menú abre una pantalla completa: resumen del día, trabajos, mis laboratorios (los de OdontoLAB y los propios que cargues), buscador de laboratorios por zona y cotizaciones. Los laboratorios que no usan la aplicación se siguen pudiendo cargar como propios.']
    ] },
    { v: '1.100.3', b: '1.182.0', d: '2026-12-12', items: [
      ['OdontoLAB: aplicación completa para laboratorios', 'Ahora el laboratorio tiene su propia aplicación en odontovoz.com.ar/lab/, que se instala en el celular o la PC: inicio, tablero de trabajos, entregas, clientes con cuenta corriente, cobranzas, stock, precios, equipo y estadísticas.']
    ] },
    { v: '1.100.2', b: '1.181.0', d: '2026-12-12', items: [
      ['OdontoLAB por suscripción', 'Los laboratorios se suman con una suscripción mensual y pueden pagar publicidad para aparecer primeros en su ciudad.']
    ] },
    { v: '1.100.1', b: '1.180.0', d: '2026-12-12', items: [
      ['OdontoLAB: cuenta de muestra', 'Los laboratorios pueden ver cómo funciona OdontoLAB con datos de ejemplo, sin registrarse.']
    ] },
    { v: '1.100.0', b: '1.179.0', d: '2026-12-12', items: [
      ['OdontoLAB: laboratorios conectados', 'Buscá laboratorios por zona, agregalos a tu lista y mandales los trabajos con fotos, escáner o radiografías. Seguís el estado de cada trabajo, chateás con el laboratorio y lo calificás. El laboratorio no ve la historia clínica. Entrá desde Laboratorio › «Buscar por zona».']
    ] },
    { v: '1.99.3', b: '1.178.0', d: '2026-12-11', items: [
      ['Tutoriales con voz nueva', 'Regrabamos todos los videos tutoriales con una voz de mujer argentina, más natural y amable.']
    ] },
    { v: '1.99.2', b: '1.177.0', d: '2026-12-11', items: [
      ['Video: avisos en el iPhone', 'Nuevo tutorial paso a paso para activar las notificaciones en el iPhone, también si antes tocaste «No permitir». Está en Ayuda › Tutoriales y en la web.']
    ] },
    { v: '1.99.1', b: '1.176.0', d: '2026-12-11', items: [
      ['Evolución: letras de las caras', 'Ahora entiende «12M», «pd 12 m», «pd 24 m o v», «PD.24 (M O V)», «(m,o,v)» y «11M, 12D y 13V», pegadas o con espacios. M mesial, V vestibular (la B también), O oclusal, D distal, P palatino, L lingual.'],
      ['Ya no inventa piezas', 'Las horas, fechas y plazos («a las 12 hs», «12/12», «en 12 meses») dejaron de leerse como el diente 12.'],
      ['Más jergas', 'Empaste, tapadura, funda, profi, TC, exo, «primer molar inferior derecho», clase I, rx y muchas más.'],
      ['Hecho, por hacer y no hecho', 'Lo que anotás para después («próxima sesión», «en un mes voy a…») o lo que no se pudo hacer queda en azul y no se cobra. Si escribís «voy a derivar», te ofrece dejar la derivación Planificada.']
    ] },
    { v: '1.98.0', b: '1.174.0', d: '2026-12-11', items: [
      'Mudanza más amplia: podés elegir varios archivos juntos (pacientes, turnos y evoluciones), un ZIP, la agenda en calendario .ics, contactos .vcf o un JSON de otro sistema. Probado con miles de pacientes: 4.000 pacientes con 12.000 turnos y 20.000 evoluciones entran en pocos segundos.',
      'Videos tutoriales nuevos y por categorías (primeros pasos, agenda, pacientes, historia clínica, cobros y más), en la app (Ayuda › Videos tutoriales) y en la web.',
      'Manual de uso en PDF disponible desde el menú (Ayuda).',
      'Evolución clínica: «op. pd 24(md) y composite pd 16» ya no pierde la primera práctica.'
    ] },
    { v: '1.97.1', b: '1.173.0', d: '2026-12-11', items: [
      'Evolución clínica: corregido el error de las restauraciones. Si escribías «2 restauraciones: 36 MO y 46 OB» (letras de las caras sin paréntesis) la app armaba 3 prácticas o perdía las caras. Ahora cada pieza lleva sus propias caras (MO, OB, MOD, MOB…) y se cuentan bien.',
      'La página web suma la sección de la alianza con la Federación Odontológica de Río Negro.'
    ] },
    { v: '1.97.0', b: '1.172.0', d: '2026-12-10', items: [
      'Solapa nueva «Derivaciones» en la ficha del paciente: derivalo a cualquier especialidad (endodoncia, ortodoncia, implantes, cardiología, etc.) con un informe en PDF o por WhatsApp. Queda anotado en la historia y no se cobra.',
      'Si escribís «derivo…» en la evolución, la app te pregunta si querés armar la derivación.',
      'Si cobrás algo que no es de tu especialidad, te avisa por si en realidad lo derivaste.'
    ] },
    { v: '1.96.1', b: '1.171.0', d: '2026-12-10', items: [
      'Evolución clínica: lo que NO hiciste en el consultorio ya no se cobra. Si escribís «derivo para endodoncia pd 46», «requiere…», «se indica…», «interconsulta…», «se solicita…» o «no se realizó…», queda en el odontograma como a realizar (azul) y no aparece para cobrar.'
    ] },
    { v: '1.96.0', b: '1.170.0', d: '2026-12-10', items: [
      'Abreviaturas de la evolución: «op. pd 24(md)» se lee como operatoria, pieza dentaria 24, mesial y distal, y se marca así en el odontograma y en el cobro. También entiende rest., pd, pza, ext., TC, prof., rap., amalg., comp. y las caras entre paréntesis (m, d, o, v, l, p, i).',
      'Cobrar desde la evolución: cada práctica de «¿Quién cobra?» tiene el botón «✕ Sacar» para quitar lo que no hiciste, sin tener que explicar por qué no se cobra.'
    ] },
    { v: '1.95.1', b: '1.169.0', d: '2026-12-08', items: [
      'Tótem y televisor: el PIN para salir de pantalla completa ya no ofrece contraseñas guardadas y ahora sí sale de pantalla completa.'
    ] },
    { v: '1.95.0', b: '1.168.0', d: '2026-12-08', items: [
      'Tótem y televisor: botón «Pantalla completa» (sin barras del navegador). Si se sale sin querer, tocando la pantalla vuelve solo. Se sale con 5 toques en la esquina de abajo a la izquierda y un PIN que ponés en Ajustes de SalaVoz.',
      'Se puede instalar como ícono (Chrome › Instalar app): abre en pantalla completa y se acuerda del equipo. En SalaVoz › Equipos hay una guía para dejarlo fijo.'
    ] },
    { v: '1.94.0', b: '1.167.0', d: '2026-12-08', items: [
      'Tótem: el turnero ahora es para usar en persona. Letra y botones grandes, no pide teléfono, no manda a WhatsApp. Al terminar muestra el turno, el alias para pagar la seña (si la pedís) y un QR por si prefiere seguir desde el celular.',
      'Turnero online › configuración: nuevo campo «Cómo pagar la seña en el tótem».',
      'Centro odontológico: dos formas de administrarlo. Usuarios socios de la cuenta del centro, o odontólogos con el rol «Administra el centro» (botón «Hacer administrador» o invitación para socios).'
    ] },
    { v: '1.93.0', b: '1.166.0', d: '2026-12-07', items: [
      'SalaVoz: la burbuja de la sala de espera ahora se abre ahí mismo: «Pasar al consultorio», «Llamar de nuevo» y «Ya pasó», sin entrar a la configuración. Queda flotando mientras el paciente no entra.',
      'Televisor: los llamados se presentan de a uno y en orden (nombre dicho 2 veces, configurable, y 2 segundos quieto). Los que ya se llamaron y no entraron pasan a una lista chica «Ya llamados» hasta que marcás «Ya pasó».'
    ] },
    { v: '1.92.0', b: '1.165.0', d: '2026-12-07', items: [
      'Nuevo plan SalaVoz en la web: tótem + televisor por USD 154 al mes, y cada tótem o televisor de más suma USD 10.',
      'SalaVoz › Equipos: ves cuántos tótems y televisores incluye tu servicio.',
      'Plan Profesional: ahora USD 24,80 al mes (≈ $42.160).'
    ] },
    { v: '1.91.0', b: '1.164.0', d: '2026-12-07', items: [
      'Tótem: si ya sos paciente y escribís tu documento, te saluda por tu nombre y no te pide de nuevo los datos: solo confirmás el celular y seguís con el motivo, el profesional (solo los que atienden ese motivo), el día y el horario.',
      'Paciente nuevo: carga sus datos primero (nombre, apellido, documento, obra social) y después elige el turno. Siempre se puede volver atrás.',
      'SalaVoz › Equipos: botón «Editar» para cambiar el aspecto del tótem y del televisor (fondo blanco, oscuro, de un color, degradé o difuminado, y color de acento).'
    ] },
    { v: '1.90.0', b: '1.163.0', d: '2026-12-07', items: [
      'Tótem de SalaVoz con dos caminos grandes: «Ya tengo un turno hoy» (avisa que llegaste, como siempre) y «Quiero sacar un turno».',
      'Sacar un turno: «Ya soy paciente» (escribe su documento) o «Soy paciente nuevo», y elige motivo, profesional, día y horario con el turnero online dentro del tótem. También hay un código QR para hacerlo desde el celular.',
      'Si el consultorio no tiene el turnero online encendido, el tótem queda como antes.'
    ] },
    { v: '1.89.2', b: '1.162.0', d: '2026-12-06', items: [
      'Al anular, borrar, guardar o agregar algo (cuenta del paciente, historia clínica y demás), la pantalla se queda en el mismo lugar en vez de irse al final.'
    ] },
    { v: '1.89.1', b: '1.161.0', d: '2026-12-06', items: [
      'Endodoncia: al agregar o guardar una sesión, un conducto, un control o los honorarios, la pantalla se queda en el mismo lugar (ya no salta hasta el fondo).'
    ] },
    { v: '1.89.0', b: '1.160.0', d: '2026-12-06', items: [
      'Endodoncia en varias sesiones: poné el total del tratamiento y en cuántas sesiones lo dividís; cada sesión se cobra por separado y queda en la caja y en la cuenta del paciente, con lo cobrado y lo que falta.',
      'Lo que escribís en la evolución (por ejemplo «conductometría 19 mm, instrumenté… próxima sesión sellar») arma solo la sesión de endodoncia de esa pieza, y si es el inicio, también el tratamiento.'
    ] },
    { v: '1.88.0', b: '1.159.0', d: '2026-12-06', items: [
      'Pedidos e indicaciones con formato de recetario: datos del paciente, lo que se solicita, diagnóstico y fecha, con la firma y el sello chicos a la derecha. Sin «Para presentar» y con menos detalle. Se ve igual en pantalla, PDF y WhatsApp.',
      'Podés firmar con el dedo en la pantalla al finalizar un pedido, sin cargar la foto de la firma (y guardarla para los próximos).',
      'El sello y la firma cargados desde una foto quedan con fondo transparente: se ve solo la tinta.',
      'Pedidos nuevos: fotos extraorales e intraorales, y cefalometrías de Ricketts, Gianni Pistoni, Steiner, McNamara, Jarabak, Tweed y Downs.'
    ] },
    { v: '1.87.0', b: '1.158.0', d: '2026-12-11', items: [
      { t: 'Indicaciones y pedidos con formato de recetario: arriba tu nombre, especialidad y matrícula; después los datos del paciente, lo que se solicita, el diagnóstico, la fecha y, a la derecha, la firma y el sello. Igual en pantalla, en PDF y en WhatsApp.', top: true }
    ] },
    { v: '1.86.0', b: '1.157.0', d: '2026-12-10', items: [
      { t: 'Indicaciones y pedidos de estudios: salen con la firma y el sello del profesional (los que cargaste en Ajustes › Profesionales), en pantalla, en el PDF y en lo que mandás por WhatsApp. Si faltan, te avisa.', top: true }
    ] },
    { v: '1.85.0', b: '1.156.0', d: '2026-12-10', items: [
      { t: 'Pedido de estudios más ordenado y completo: 23 estudios en 4 grupos (radiografías, ortodoncia, tomografías, laboratorio) y pedidos armados con un toque (Implante, Ortodoncia, Terceros molares, Endodoncia…) que tildan los estudios y escriben el diagnóstico. Abajo ves cómo va a quedar el pedido.', top: true }
    ] },
    { v: '1.84.0', b: '1.155.0', d: '2026-12-09', items: [
      { t: 'Indicaciones y recetas: ahora podés hacer indicaciones para el paciente (cuidados, cómo tomar algo) y pedidos de estudios (panorámica, tomografía, etc.). Se pueden firmar y sellar, bajar en PDF para imprimir y mandar por WhatsApp.', top: true },
      { t: 'En la PC, las secciones de la ficha se pueden ver resumidas (íconos, como en el celular) o con detalle: botón «Ver resumido» / «Ver con detalle».' }
    ] },
    { v: '1.83.0', b: '1.154.0', d: '2026-12-08', items: [
      { t: 'El menú lateral se cierra solo cuando entrás a una sección (Mis ingresos, Ajustes, etc.) y te deja ver la ventana.' }
    ] },
    { v: '1.82.0', b: '1.153.0', d: '2026-12-07', items: [
      { t: 'Mis ingresos (menú): llevá todo lo que ganás en un solo lugar. Suma lo cobrado en tu consultorio de OdontoVoz con lo que te pagan otros lugares (sueldo fijo, porcentaje, etc.), por día, semana y mes. Solo lo ves vos y queda en este equipo.', top: true }
    ] },
    { v: '1.81.0', b: '1.152.0', d: '2026-12-06', items: [
      { t: 'Inicio ordenado: primero el saludo con tu nombre, abajo los accesos directos y después «Para cobrar», turnos online, Hoy y novedades.' }
    ] },
    { v: '1.80.0', b: '1.151.0', d: '2026-12-04', items: [
      { t: 'Modificar turno: tocá un turno y apretá «✎ Modificar turno» para corregir paciente, motivo, día, hora, duración o profesional en una sola ventana. Si se pisa con otro turno, te avisa.', top: true }
    ] },
    { v: '1.79.0', b: '1.150.0', d: '2026-12-04', items: [
      { t: 'Volvió el inicio como estaba: accesos chicos y el orden de siempre (se sacó el cambio de los íconos grandes).' }
    ] },
    { v: '1.78.0', b: '1.149.0', d: '2026-12-04', items: [
      { t: 'SalaVoz: prendé o apagá el aviso por voz de «llegó un paciente» cuando quieras, desde el menú (Aviso por voz de la sala de espera) o con el parlante de la burbuja de la sala de espera. Es por equipo.' }
    ] },
    { v: '1.77.0', b: '1.148.0', d: '2026-12-04', items: [
      { t: 'Permisos con tilde para cada usuario del equipo (Equipo › Permisos): agregar y cambiar turnos, ver las agendas de los colegas, agregar y sacar pacientes, caja del consultorio y caja personal.' },
      { t: 'Las casillas de elegir (motivo del turno, profesional…) se abren y se cierran como una lista prolija, y hay nuevos motivos: consulta de ortodoncia, periodontal, implantes, cirugía y más.' }
    ] },
    { v: '1.76.0', b: '1.147.0', d: '2026-12-04', items: [
      { t: 'Evolución clínica más limpia: lo que se pasó al odontograma ya no se repite como una nota roja; la nota que escribiste lleva un ícono chiquito del odontograma. En el celular, todas las secciones de la ficha se ven de una vez como íconos, con una línea que dice dónde estás.' }
    ] },
    { v: '1.75.0', b: '1.146.0', d: '2026-12-04', items: [
      { t: 'Mudanza desde cualquier programa: subí un Excel o CSV de tu sistema anterior con pacientes, agenda (turnos) y evoluciones, aunque tenga varias hojas. Se reconocen solos por las columnas y los turnos se cargan en la agenda, sin adivinar de qué paciente son.' }
    ] },
    { v: '1.74.0', b: '1.145.0', d: '2026-12-04', items: [
      { t: 'Liquidaciones más claras: ranking de quién facturó más, quién hizo más prácticas y atendió más pacientes; y, al elegir un profesional, el detalle separado en Particular y cada obra social, con los pacientes y las prácticas de cada uno.' }
    ] },
    { v: '1.72.4', b: '1.143.0', d: '2026-12-03', items: [
      { t: 'Odontograma y periodontograma por voz: ya no repite en voz alta lo que marcaste (hablar frenaba el micrófono y se perdía lo que seguías diciendo). Lo ves escrito en pantalla.' }
    ] },
    { v: '1.72.3', b: '1.142.0', d: '2026-12-03', items: [
      { t: 'Odontograma por voz: si decís «caries del 35, 36, 37» sin la cara, se pinta oclusal (incisal en los dientes de adelante) sin preguntarte; después la cambiás. Y «caries oclusal del 24, 25, 26 y mesial del 36» ahora marca bien cada grupo con su cara.' }
    ] },
    { v: '1.72.2', b: '1.141.0', d: '2026-12-03', items: [
      { t: 'Odontograma por voz: ahora podés dictar todo el odontograma en una sola oración («ausente el 34, 35, 36 y 37, caries en el 45 por mesial, corona en el 11 y 21…»). Antes, la última pieza de una lista se pegaba a la práctica siguiente.' }
    ] },
    { v: '1.72.1', b: '1.140.0', d: '2026-12-03', items: [
      { t: 'Odontograma por voz más fluido: dictá todo seguido. «Caries oclusal del 24, del 25, del 26» o «ausencia del 14, del 26, del 27…» marca todas las piezas con la misma acción (y las mismas caras); si hacés una pausa en el medio, también sigue con la anterior.' }
    ] },
    { v: '1.72.0', b: '1.139.0', d: '2026-12-02', items: [
      { t: 'Menú › Presentaciones del mes: un botón grande por cada obra social con la que trabajaste en el mes. Ves las prácticas ya resumidas para cargarlas en su portal (Apigen, Frontini, OdontoQ…), con un toque copiás DNI, afiliado o código; las fichas de la Federación quedan «Próximamente» (con el link a la página de la Federación). Marcás Cargado / Presentado / Cobrado.' }
    ] },
    { v: '1.71.1', b: '1.138.0', d: '2026-12-02', items: [
      { t: 'Centros: cada odontólogo tiene su link personal para el centro (Centro odontológico › Copiar mi link personal): el paciente ve solo sus horarios y pide turno con él.' }
    ] },
    { v: '1.71.0', b: '1.137.0', d: '2026-12-02', items: [
      { t: 'Centros: el centro es un consultorio más de tu agenda, con sus propios horarios. El turnero del centro ofrece solo esos horarios y SalaVoz del centro solo usa esos turnos; tus otros consultorios no se mezclan.' }
    ] },
    { v: '1.70.3', b: '1.136.0', d: '2026-12-02', items: [
      { t: 'SalaVoz: el aviso por voz al odontólogo es más corto («El paciente X está en la sala de espera. Hay 2 pacientes esperando»). El televisor tiene un botón para apagar la voz y otro para probarla.' }
    ] },
    { v: '1.70.2', b: '1.135.0', d: '2026-12-02', items: [
      { t: 'Centros: si un paciente decide seguir con vos fuera del centro, lo marcás «ya no es paciente del centro» y te llevás su historia completa. También podés compartir un paciente tuyo con el centro.' }
    ] },
    { v: '1.70.1', b: '1.134.0', d: '2026-12-02', items: [
      { t: 'Centros: los pacientes del centro aparecen en el buscador de siempre y en «Turno nuevo»; con un toque quedan en tu consultorio.' }
    ] },
    { v: '1.70.0', b: '1.133.0', d: '2026-12-02', items: [
      { t: 'Centros odontológicos: pacientes del centro, historia clínica compartida e inalterable (con el consentimiento del paciente), SalaVoz del centro y turnero online del centro, con invitaciones para todos los odontólogos. Para los centros que habilitamos.' }
    ] },
    { v: '1.69.0', b: '1.132.0', d: '2026-12-02', items: [
      { t: 'Centros odontológicos: cada odontólogo mantiene su propia cuenta (agenda, caja y stock solo suyos) y se une al centro con un código. Disponible para los centros que habilitamos.' }
    ] },
    { v: '1.68.0', b: '1.131.0', d: '2026-12-02', items: [
      { t: 'Nuevo servicio SalaVoz (se contrata aparte): tótem de llegada con DNI, televisor de sala de espera que llama al paciente al consultorio, aviso por voz al profesional y ficha de atención para imprimir.' },
      { t: 'Historia clínica: cada evolución de un día anterior queda sellada (huella con fecha). Si alguien la modifica después, la lista la marca como modificada.' }
    ] },
    { v: '1.67.1', b: '1.130.0', d: '2026-12-02', items: [
      { t: 'La app ya no se achica ni se agranda al pellizcar la pantalla ni con doble toque. En el visor de fotos y radiografías el zoom con los dedos sigue funcionando.' }
    ] },
    { v: '1.67.0', b: '1.129.0', d: '2026-12-02', items: [
      { t: 'Turno nuevo: ahora el motivo puede ser «Prótesis», «Ortodoncia» (además de «Control de ortodoncia») u «Otro motivo», que te deja escribir el motivo que quieras (por ejemplo, «prueba de prótesis»).' }
    ] },
    { v: '1.66.1', b: '1.128.0', d: '2026-12-02', items: [
      { t: 'Agenda: ya no vuelve al día de hoy cuando volvés de mandar un recordatorio por WhatsApp. Podés mandar los recordatorios de mañana, uno tras otro, sin perder el día. Tampoco te lleva a Inicio en ese caso.' }
    ] },
    { v: '1.66.0', b: '1.127.0', d: '2026-12-01', items: [
      { t: 'Agenda: ahora se ve el motivo de la consulta también en los turnos de 30 minutos (y los de 15, al lado del nombre).' },
      { t: 'Reprogramar un turno: podés pasarlo a otro profesional (y, si querés, cambiar también el profesional de cabecera del paciente).' },
      { t: 'Evolución clínica: botón «Cargar historia anterior» para pasar prestaciones viejas de una historia de papel con su fecha real. No generan cobros ni cuentan en el mes actual. Podés escribir la fecha al principio de cada línea (15/03/2024 obturación 16).' },
      { t: 'Al crear la cuenta se pide un celular de contacto (para avisarte de vencimientos). Si tu cuenta es anterior, la app te lo pide una vez.' },
      { t: 'Aviso de ROAN: de vez en cuando vas a ver una ventanita chica con anuncios, por ejemplo cuando vamos a actualizar la app.' }
    ] },
    { v: '1.65.1', b: '1.126.0', d: '2026-12-01', items: [
      { t: 'Las radiografías y fotos que ya estaban subidas se reducen solas, de a poco y en segundo plano, para no saturar tu espacio en la nube. No hace falta hacer nada.' }
    ] },
    { v: '1.65.0', b: '1.125.0', d: '2026-12-01', items: [
      { t: 'Radiografías y fotos: ahora se ven enteras (antes las miniaturas y el visor las cortaban), y se pueden acercar con los dedos o con + y −, mover y volver a «Ajustar».' },
      { t: 'Ahora podés eliminar una radiografía o foto directo desde el visor (botón «Eliminar», pide confirmar y tiene «Deshacer»). Con las flechas pasás a la siguiente.' },
      { t: 'Las imágenes nuevas se guardan más livianas (menos espacio en la nube) sin perder lectura. Los documentos escaneados no se tocan.' }
    ] },
    { v: '1.64.0', b: '1.124.0', d: '2026-11-30', items: [
      { t: 'Mejoras internas del servicio: avisos para el equipo de OdontoVoz y ajustes de estabilidad.' }
    ] },
    { v: '1.63.2', b: '1.123.0', d: '2026-11-30', items: [
      { t: 'WhatsApp en la computadora: nueva opción «Usar siempre la misma pestaña». WhatsApp Web se abre en la misma pestaña (sin acumular pestañas nuevas), y con la flecha ‹ Atrás del navegador volvés a OdontoVoz exactamente donde estabas. La primera vez que mandás un WhatsApp te deja elegir entre la misma pestaña, la app de WhatsApp de la compu o una pestaña por mensaje; se cambia después en Ajustes › WhatsApp para recordatorios.' }
    ] },
    { v: '1.63.1', b: '1.122.0', d: '2026-11-30', items: [
      { t: 'WhatsApp Business en el iPhone: al confirmar un turno o mandar un recordatorio, ahora podés elegir con cuál WhatsApp se abre (común o Business), igual que en Android. Se cambia en Ajustes › WhatsApp para recordatorios. Si WhatsApp Business no se abre, se usa el común.' }
    ] },
    { v: '1.63.0', b: '1.121.0', d: '2026-11-30', items: [
      { t: 'En la página odontovoz.com.ar ahora hay un botón «Ingresar» (arriba y en el menú) que lleva directo a la pantalla para entrar a la app con tu usuario.' }
    ] },
    { v: '1.62.1', b: '1.120.0', d: '2026-11-30', items: [
      { t: 'Agenda: para cambiar la duración de un turno ahora hay que agarrar el puntito del centro del borde de abajo. Ya no se mueve sin querer al deslizar el dedo por la agenda.' }
    ] },
    { v: '1.62.0', b: '1.119.0', d: '2026-11-30', items: [
      { t: 'Turnero online: el paciente puede entrar de nuevo al enlace y tocar «Consultar si quedó agendado»: con su DNI y los últimos 4 números de su celular ve sus próximos turnos y si están confirmados.' },
      { t: 'WhatsApp en la computadora: cuando mandás recordatorios seguidos, te ofrece usar la app de WhatsApp de la compu para que todo vaya a una sola ventana (WhatsApp Web no deja reusar su pestaña).' }
    ] },
    { v: '1.61.1', b: '1.118.0', d: '2026-11-28', items: [
      { t: 'Corregido: al tocar «Turnero online» en Ajustes, Ajustes volvía a abrirse encima y había que cerrarlo a mano. Ahora el turnero se abre directo. Además, en esa pantalla hay un botón «Configurar prácticas, seña y horarios».' }
    ] },
    { v: '1.61.0', b: '1.117.0', d: '2026-11-28', items: [
      { t: 'Turnero online: ahora elegís qué prácticas puede pedir el paciente por su cuenta (por ejemplo, sin extracciones), cuánto tiempo reservás para cada una (de 15 min a 4 h), el precio que se le muestra (opcional, lo podés traer de tu lista de precios) y podés agregar prácticas propias. También el aviso para «otro motivo» y un mensaje en la página. Está en Configuración › Turnero online › Editar prácticas, tiempos y precios.' }
    ] },
    { v: '1.60.0', b: '1.116.0', d: '2026-11-27', items: [
      { t: 'Presupuesto: nuevo botón «Enviar por WhatsApp» en la vista previa. En el teléfono se comparte el PDF directo (elegís el chat del paciente); en la computadora podés compartirlo con la app de WhatsApp instalada o abrir el chat y adjuntarlo.' }
    ] },
    { v: '1.59.0', b: '1.115.0', d: '2026-11-27', items: [
      { t: 'Membrete profesional en todos los PDF (historia clínica, anamnesis, consentimientos, presupuestos, planes, informes, estado de cuenta y más): logo, nombre, dirección, teléfono, correo y web del consultorio.' },
      { t: 'En Menú › Datos del centro ahora podés subir el logo y cargar el correo y la web (o Instagram) del consultorio.' }
    ] },
    { v: '1.58.0', b: '1.114.0', d: '2026-11-27', items: [
      { t: 'Turnero online: ahora el paciente también puede cancelar su turno desde la página de turnos, con su código, su DNI y los últimos 4 números de su celular (respeta las horas de anticipación que fijaste). El turno pasa solo a «Canceló», el horario queda libre y te llega un aviso.' }
    ] },
    { v: '1.57.0', b: '1.113.0', d: '2026-11-27', items: [
      { t: 'Pasar historias de papel con IA: ahora es un servicio por paquetes de hojas. En la pantalla ves cuántas hojas te quedan y desde ahí podés contratar más por WhatsApp. Cargar a mano sigue siendo gratis.' },
      { t: 'Mejoras internas para que podamos acompañarte mejor: guardamos contadores de uso (solo números, nunca datos de tus pacientes).' }
    ] },
    { v: '1.56.0', b: '1.112.0', d: '2026-11-27', items: [
      { t: 'Informe para un colega: desde Endodoncia, Implantes u Ortodoncia armás un PDF (derivación o contrarreferencia) con el resumen del tratamiento, radiografías, indicaciones, tu sello y tu firma, y lo mandás por WhatsApp.' },
      { t: 'Logo del consultorio: ahora se sube en Menú › Datos del centro y sale arriba en todos los PDF, con el nombre, la dirección y el teléfono.' }
    ] },
    { v: '1.55.1', b: '1.111.0', d: '2026-11-27', items: [
      { t: 'Revisión general antes del lanzamiento: se probaron todos los botones de todas las pantallas (celular y PC), la seguridad de los textos y las cuentas de cobros y caja. Se corrigió un detalle de seguridad en la lista de pacientes.' }
    ] },
    { v: '1.55.0', b: '1.110.0', d: '2026-11-26', items: [
      { t: 'Tres solapas nuevas en la ficha: «Implantes» (cirugía, marca y lote, prótesis, controles y tarjeta del implante en PDF), «Endodoncia» (diagnóstico, conductos y conductometría, sesiones, obturación, controles y radiografías periapicales por etapa) y «Escaneos 3D» (adjuntás STL, PLY u OBJ y los ves girando y acercando).' },
      { t: 'Las radiografías del radiovisiógrafo se suben en JPG, PNG, BMP o DICOM (.dcm sin comprimir).' }
    ] },
    { v: '1.54.0', b: '1.109.0', d: '2026-11-26', items: [
      { t: 'Alquiler de módulos y consultorios: en el acuerdo de cada profesional (Liquidaciones o Profesionales) ahora cargás la cantidad de módulos (por ejemplo 3 × $300.000), desde qué día hasta qué día del mes se paga y el WhatsApp del profesional. Podés registrar cada cobro y ves los últimos 6 meses.' },
      { t: 'El último día para pagar aparece una ventana (y un aviso): a quien alquila le dice «Pagar» y al dueño, los socios y la administración, «Cobrar». Con «Avisar por WhatsApp» se abre el mensaje listo y editable, y el texto original se cambia en «Editar los mensajes».' }
    ] },
    { v: '1.53.0', b: '1.108.0', d: '2026-11-26', items: [
      { t: 'Consentimientos desde tu propio PDF o foto: en la lista de consentimientos, «+ Desde un PDF o una foto». El paciente lo lee en pantalla y firma en la app; el PDF final lleva las páginas del documento y la hoja de firmas, y se puede mandar por WhatsApp.' }
    ] },
    { v: '1.52.0', b: '1.107.0', d: '2026-11-26', items: [
      { t: 'Mensajes de WhatsApp editables: en Ajustes › La app en este equipo › WhatsApp para recordatorios › «Editar los mensajes» cambiás el texto del recordatorio de turno como quieras. Las palabras entre llaves ({nombre}, {fecha}, {hora}…) se reemplazan solas, y abajo ves cómo queda. Podés volver al texto original.' }
    ] },
    { v: '1.51.0', b: '1.106.0', d: '2026-11-26', items: [
      { t: 'Cada profesional del equipo completa sus propios datos: en Cuenta › «Mis datos profesionales» carga su especialidad, sus matrículas, el sello, la firma y la foto de la matrícula, una sola vez y desde su usuario. El dueño los recibe en su cuenta, así no hace falta mandar fotos por mensaje.' }
    ] },
    { v: '1.50.0', b: '1.105.0', d: '2026-11-26', items: [
      { t: 'Consentimientos editables: en la lista de consentimientos, «✎ Editar» cambia el texto para todos los pacientes (procedimiento, riesgos, alternativas y declaraciones), y «+ Nuevo consentimiento» crea uno propio. Podés volver al texto original cuando quieras.' },
      { t: 'Antes de firmar, «✎ Agregar o quitar cosas antes de firmar» ajusta el texto solo para esa persona (sirve para cualquier documento: consentimiento, presupuesto, recibo…). Queda escrito en lo que se firma.' },
      { t: 'Una vez firmado, «Enviar por WhatsApp»: en el teléfono comparte el PDF y elegís el chat; en la PC lo descarga y abre el chat del paciente.' }
    ] },
    { v: '1.49.0', b: '1.104.0', d: '2026-11-26', items: [
      { t: 'Si trabajás en otro consultorio con un usuario que te dieron (sin correo) y ahora tenés tu propia cuenta, podés vincularlos: en Dónde trabajás tocá «Vincular mi usuario de otro consultorio». El acceso a ese consultorio pasa a tu cuenta y elegís dónde trabajar con un solo ingreso.' }
    ] },
    { v: '1.48.0', b: '1.103.0', d: '2026-11-26', items: [
      { t: 'Avisos con la app cerrada también en iPhone, iPad y PC: en Menú › Avisos y sonidos, tocá «Activar avisos con la app cerrada». En el iPhone, primero instalá OdontoVoz en la pantalla de inicio (botón «Instalar como aplicación») y abrila desde ese ícono. Te llega cuando llega un paciente, cancelan un turno, hay una nota de otro, queda poco stock o piden un turno online.' }
    ] },
    { v: '1.47.0', b: '1.102.0', d: '2026-11-26', items: [
      { t: 'Profesionales: la especialidad ahora se elige de una lista (con «Otra» para escribirla) y se pueden cargar varias matrículas, cada una con su provincia o colegio (por ejemplo Río Negro y Neuquén). Salen todas juntas en las indicaciones y firmas, y las fichas de la FORN usan la de Río Negro.' },
      { t: 'Sello y foto de la matrícula: si tenés más de una matrícula, cada una puede tener su propio sello y su foto (la firma es una sola).' }
    ] },
    { v: '1.46.0', b: '1.101.0', d: '2026-11-26', items: [
      { t: 'Al cargar lo que hiciste desde la evolución, cada práctica tiene su tilde «Cobrar». Si destildás una (por ejemplo la consulta), queda registrada en la historia clínica pero no se cobra, y escribís el motivo: la secretaría lo ve en «Para cobrar» y en la cuenta del paciente. Después elegís igual si cobra la secretaría o cobrás vos.' }
    ] },
    { v: '1.45.0', b: '1.100.0', d: '2026-11-26', items: [
      { t: 'iPhone y iPad: el botón «Instalar como aplicación» ahora abre una guía de 4 pasos (Compartir › Agregar a inicio › Agregar), con los íconos de Safari y un botón para copiar el enlace. Apple no permite instalar con un solo toque.' }
    ] },
    { v: '1.44.0', b: '1.99.0', d: '2026-11-26', items: [
      { t: 'Cada profesional ve solo su agenda: en Usuarios del equipo hay una opción nueva, «Cada profesional ve solo su agenda». Prendida, los usuarios con puesto Profesional o Asistente ven únicamente los turnos de su profesional. El dueño, los socios, la administración y la secretaría siguen viendo todas las agendas.' }
    ] },
    { v: '1.43.0', b: '1.98.0', d: '2026-11-26', items: [
      { t: 'Tope mensual de prácticas por obra social: en Ajustes › Obras sociales, en cada una podés poner cuántas prácticas por mes cubre. En la ficha del paciente (y en la resumida) aparece un aviso: cuántas prácticas lleva este mes, «le queda 1» cuando está por llegar, y en rojo cuando llegó o se pasó del tope. Tocando el aviso ves cuáles son. También te avisa al registrar la práctica que llega al tope.', top: true }
    ] },
    { v: '1.42.1', b: '1.97.1', d: '2026-11-26', items: [
      { t: 'Stock: lo que agregás del catálogo ahora se acomoda en las categorías del stock (por ejemplo, «Composites y resinas» pasa a «Restauración») y queda asociado a su tipo, así el descuento automático por práctica funciona. Lo que ya habías cargado se corrige solo al abrir el stock.' }] },
    { v: '1.42.0', b: '1.97.0', d: '2026-11-26', items: [
      { t: 'Stock más simple: «Llegó mercadería» y «Cargar una compra» eran lo mismo y ahora es un solo botón: «Cargar compra · llegó mercadería». «Contar el stock» e «Insumo nuevo» se juntaron en un solo botón, «Editar stock».' },
      { t: 'Editar stock: ves todo lo que tenés por categoría (desplegable), cambiás la cantidad exacta con − y + o escribiéndola, sacás un producto (con deshacer), y con «＋ Agregar producto» buscás en el catálogo (por ejemplo «composite») y elegís la variedad que tenés, o cargás hablando o a mano.' }] },
    { v: '1.41.1', b: '1.96.1', d: '2026-11-26', items: [
      { t: 'Stock en la PC: los botones de arriba (Llegó mercadería, Usé algo, Contar el stock…) y las categorías ahora se acomodan en varias líneas y se ven completos; si no entraran, se arrastran con el mouse o con la rueda.' }] },
    { v: '1.41.0', b: '1.96.0', d: '2026-11-26', items: [
      { t: 'Stock: «Cargar una compra». Dictás o escribís lo que llegó con su precio («5 composite 3M A3 a 18500, 2 composite 3M A1 a 18500…»), la app arma las líneas con el producto del catálogo, corregís cantidad y precio, y al confirmar se suma todo al stock con el costo de cada uno. Podés repetir una compra anterior.' },
      { t: 'Comparación de precios: cada producto guarda el historial de lo que pagaste; al cargar una nueva compra ves «última vez $X» con la diferencia (▲ sube, ▼ baja), y en el stock aparece el último precio con su variación.' },
      { t: 'Mi stock ahora muestra las categorías contraídas, como botones con ícono, la cantidad de productos y un aviso de cuántos hay que reponer. Tocás una y se despliega; hay «Abrir todas / Cerrar todas», y al buscar o filtrar se abren solas.' }] },
    { v: '1.40.0', b: '1.95.0', d: '2026-11-26', items: [
      { t: 'Stock con productos concretos: en Mi stock, «Agregar producto» te deja buscar en el catálogo de Rutiden (marca, tono, presentación: «composite voco b2»), cargar hablando («2 composite 3M A2, una jeringa de composite Voco B2, baberos…») o cargar a mano. Cada producto queda con su código, así el pedido sale exacto.' },
      { t: 'Si tenés varios productos del mismo tipo (por ejemplo, composites de 3M y de Voco), el descuento automático por práctica gasta primero el que vence antes y, si no, el que más tiene.' }] },
    { v: '1.39.0', b: '1.94.0', d: '2026-11-26', items: [
      { t: 'Tutoriales nuevos, grabados con la app como está hoy y con una voz que te va explicando: «Configurá tu consultorio» (lo primero que tenés que hacer: Primeros pasos y todos los Ajustes), «La agenda» y «Ficha y ortodoncia». Los videos viejos se borraron.' },
      { t: 'En Inicio, en la tarjeta de Primeros pasos, y arriba en Ajustes hay un botón para mirar el video de cómo configurar tu consultorio. También están en Ajustes › Videos tutoriales y en la web, en Tutoriales.' }] },
    { v: '1.38.1', b: '1.93.1', d: '2026-11-26', items: [
      { t: 'Agenda: mantené apretado un turno (o un bloqueo) y, después de un instante, sale un menú chiquito para borrarlo (con aviso de deshacer). Mientras apretás se llena un anillo rojo que muestra cuánto falta. El tiempo es el mismo que el de bloquear horas (mínimo 1,5 s; se puede subir a 4 s desde la burbuja).' },
      { t: 'Calendario de la agenda: el selector de mes ahora es un botón que abre una grilla de meses, se cierra al volver a tocarlo o al tocar afuera.' },
      { t: 'La burbuja de turnos (menú + lista de pacientes) y el cuadrito del motivo se pueden mover arrastrando su título.' }] },
    { v: '1.38.0', b: '1.93.0', d: '2026-11-26', items: [
      { t: 'Animaciones suaves en las ventanas emergentes: las ventanas aparecen con un pequeño rebote (en el celular suben un poco), se desvanecen al cerrarlas con la X o «Cerrar», y lo mismo la ventanita del turno, los menús y los avisos. Los botones se hunden un poquito al tocarlos. Si tu celular tiene activada la opción de reducir movimiento, se apagan solas.' }] },
    { v: '1.37.0', b: '1.92.0', d: '2026-11-26', items: [
      { t: 'Agenda, arrastrar pacientes: ahora la tarjetita del paciente se levanta con una animación, el horario donde cae late suave (y se pone rojo si está ocupado), y al soltar el paciente «vuela» hasta el turno, que aparece con un resplandor.' },
      { t: 'Apenas se crea el turno sale un cuadrito con animación para escribir el motivo, con botones rápidos (Control, Limpieza, Dolor, Urgencia…). Se guarda con Enter o «Guardar», y «Omitir» lo cierra. En el celular aparece desde abajo.' }] },
    { v: '1.36.2', b: '1.91.2', d: '2026-11-26', items: [
      { t: 'Calendario de la agenda más compacto: los tres meses entran completos en la pantalla sin bajar, aun en pantallas chicas. Arriba hay un selector de mes (hasta un año adelante) para saltar directo a la fecha del turno, por ejemplo dentro de 5 meses.' }] },
    { v: '1.36.1', b: '1.91.1', d: '2026-11-26', items: [
      { t: 'Arreglo en la agenda: al pasar de un mes al siguiente (por ejemplo del 30 al 1) la tira de fechas ya no da la vuelta para atrás; se mueve suave desde donde estaba.' }] },
    { v: '1.36.0', b: '1.91.0', d: '2026-11-26', items: [
      { t: 'Agenda en la PC y tablet: el calendario de la derecha se rediseñó (tarjetas por mes, colores, leyenda arriba). Los días sin atención por vacaciones, feriado o agenda cancelada se ven en rojo suave y los días que se atiende en verde suave. Si elegís «Todos» y solo algún profesional no está, el día lleva un puntito rojo.' },
      { t: 'Vacaciones: al cargar un período en Profesionales, si ya había turnos esos días te ofrece cancelarlos y avisar a cada paciente por WhatsApp. Las columnas de esos días dicen «Vacaciones» (o «Cerrado» en los feriados) con el motivo.' }] },
    { v: '1.35.1', b: '1.90.1', d: '2026-11-26', items: [
      { t: 'Arreglo en la agenda (web y tablet): al cambiar de día, la tira de fechas ya no da toda la vuelta; se mueve suave desde donde estaba hasta el día elegido.' }] },
    { v: '1.35.0', b: '1.90.0', d: '2026-11-26', items: [
      { t: 'Ortodoncia: si en la evolución clínica escribís un control de ortodoncia (por ejemplo «control de ortodoncia, cambié arco superior .014 NiTi, cadena elástica…»), se crea solo el control en la solapa Ortodoncia con el arco, lo que hiciste y el próximo control, y te avisa con la opción de deshacer. La nota queda tal cual la escribiste.' },
      { t: 'En esa nota de la evolución aparece «Agregar foto» (con el tipo de foto) y «Ver en Ortodoncia». En la solapa, cada control tiene un lápiz ✎ para completar o corregir los detalles.' }] },
    { v: '1.34.1', b: '1.89.1', d: '2026-11-26', items: [
      { t: 'Ficha del paciente en el celular: el selector de secciones ahora dice «Estás en…» con el ícono de la sección y un botón verde «Cambiar sección» (que late las primeras veces). Al abrirlo, cada sección es una tarjeta con ícono y una línea que explica qué hay adentro.' },
      { t: 'Ortodoncia: ícono nuevo, un diente con bracket y arco por delante.' }] },
    { v: '1.34.0', b: '1.89.0', d: '2026-11-26', items: [
      { t: 'El puesto «Recepción» ahora se llama «Secretaría» y administra el consultorio: da y borra turnos, maneja pacientes (datos y cuenta), cobros, caja y cuentas. No modifica la historia clínica, los precios ni borra o archiva pacientes. Para que pueda corregir cobros hay que correr una vez supabase/secretaria.sql.' },
      { t: 'Arreglo en el celular: al buscar un paciente arriba en el inicio, los resultados se veían cortados y con las letras en vertical; ahora ocupan todo el ancho.' }] },
    { v: '1.33.1', b: '1.88.1', d: '2026-11-25', items: [
      { t: 'Turno con paciente nuevo: la obra social ahora se elige igual que en la ficha (lista para elegir o escribir, N.º de afiliado y plan con un toque).' },
      { t: 'Arreglo: las ventanas podían quedar chicas después de usar el teclado en la tablet y tapar botones como «Borrar turno»; ahora se reacomodan solas.' }] },
    { v: '1.33.0', b: '1.88.0', d: '2026-11-25', items: [
      { t: 'Plan y presupuesto: ahora podés subir planes de tratamiento en PDF (por ejemplo, los de ortodoncia que armás fuera de la aplicación). Les ponés nombre, y desde la ficha del paciente los abrís, descargás, renombrás o quitás.' }] },
    { v: '1.32.0', b: '1.87.0', d: '2026-11-25', items: [
      { t: 'Ortodoncia: solapa nueva en la ficha del paciente. Empezás el tratamiento (aparatología, inicio, duración) y en cada control cargás las fotos del día, el arco, los elásticos y lo que hiciste. Se anota solo en la evolución clínica (con las fotos) y las fotos quedan también en «Fotos y radiografías».' },
      { t: 'Ortodoncia: «Antes y ahora» compara la primera y la última foto de cada vista, barra de avance del tratamiento y botón para dar el turno del próximo control.' }] },
    { v: '1.31.0', b: '1.86.0', d: '2026-11-25', items: [
      { t: 'Agenda: dar turno arrastrando. En la burbuja de un espacio libre, arrastrá un paciente (en el celu, mantenelo presionado un instante) hasta el horario que quieras de la agenda y soltalo: se crea el turno ahí. Mientras arrastrás ves dónde cae y si está ocupado.' },
      { t: 'Agenda: estirá el borde de abajo de cualquier turno o bloqueo (la rayita gris) hacia abajo o arriba para cambiar la duración de a 15 minutos: 45 min, 1 hora, etc. Si se pisa con otro turno, te pregunta qué hacer.' }] },
    { v: '1.30.4', b: '1.85.4', d: '2026-11-25', items: [
      { t: 'Tablets: las ventanas (por ejemplo Nuevo turno) se ajustan al espacio visible y los botones de abajo ya no quedan tapados por la barra del teclado.' }] },
    { v: '1.30.3', b: '1.85.3', d: '2026-11-25', items: [
      { t: 'Arreglo: las ventanas flotantes ahora se arrastran con el dedo (en tablets y pantallas táctiles se soltaban a los pocos milímetros).' }] },
    { v: '1.30.2', b: '1.85.2', d: '2026-11-25', items: [
      { t: 'Stock: al cerrar con la X una ventanita (insumo, pedido, conteo, etc.) volvés al stock y seguís trabajando, en vez de salir al menú.' }] },
    { v: '1.30.1', b: '1.85.1', d: '2026-11-25', items: [
      { t: 'Rutiden: el pedido por WhatsApp ya sale con el número de Rutiden cargado.' }] },
    { v: '1.30.0', b: '1.85.0', d: '2026-11-25', items: [
      { t: 'Stock rediseñado: dos lugares claros, «Mi stock» y «Comprar stock». En Mi stock ves cuántos insumos tenés, cuántos andan bien, cuáles están por acabarse y cuáles vencen pronto; tocás un número y se filtra.' },
      { t: 'Mi stock: buscador, categorías, orden (lo más urgente, nombre, vence antes, más usado, mayor valor), agrupado o lista compacta, barra de cuánto queda y botones − / + para descontar o sumar uno al instante. Botón Compartir para mandar el stock por WhatsApp.' },
      { t: 'Comprar stock: «Lo que falta» (con el aviso de cuántos hay para reponer), Rutiden con su catálogo, «Mi pedido» y Surdental (próximamente). Los insumos ahora pueden tener costo por unidad y el stock calcula cuánto vale.' }] },
    { v: '1.29.0', b: '1.84.0', d: '2026-11-25', items: [
      { t: 'Agenda: mantené presionado un espacio libre (1 segundo; se cambia a 0,5, 2 o 4 s desde la burbuja) y arrastrá hacia abajo o hacia arriba para elegir las horas. Soltás, ajustás el final si hace falta, ponés un motivo y tocás «Bloquear».', top: true },
      { t: 'Agenda: al tocar un espacio libre se abre una burbuja con el menú (Turno, Sobreturno, Bloquear, Nota) y, a la derecha, la lista de pacientes con buscador: elegís uno y se arma el turno en ese horario.' }] },
    { v: '1.28.1', b: '1.83.1', d: '2026-11-25', items: [
      { t: 'Rutiden: al filtrar por marca ya se puede volver a «Todas».' }] },
    { v: '1.28.0', b: '1.83.0', d: '2026-11-25', items: [
      { t: 'Stock › Rutiden: la casa de insumos de la zona, adentro del stock. Más de 2.900 productos agrupados por categoría, marca y variantes (colores, medidas). Cargás tus precios (de lista y el último al que compraste), armás el pedido y se lo mandás a Rutiden por WhatsApp. Podés seguir cualquier producto en tu stock.', top: true }] },
    { v: '1.27.1', b: '1.82.1', d: '2026-11-24', items: [
      { t: 'La fecha de nacimiento ahora se carga en tres casilleros: día, mes y año. Escribís o elegís el día, elegís el mes, escribís el año, y calcula la edad sola. Ya no hay que buscarla en el calendario.' }] },
    { v: '1.27.0', b: '1.82.0', d: '2026-11-24', items: [
      { t: 'Planes nuevos: Profesional USD 22,21, Consultorio o Centro USD 45 (hasta 5 profesionales y 6 equipos, sin adicionales) y Empresa USD 96. Sin descuentos fijos: consultá por los disponibles. El precio en pesos se actualiza cada lunes con el dólar oficial.', top: true }] },
    { v: '1.26.0', b: '1.81.0', d: '2026-11-24', items: [
      { t: 'Cada profesional puede tener cargada su matrícula, su sello y su firma (Ajustes › Profesionales): se suben una sola vez con una foto y quedan registrados con fecha y quién los cargó. Se estampan solos en las fichas FORN.', top: true },
      { t: 'FORN: al presentar las fichas del mes se sellan. Cada una lleva un código de verificación, ya no se pueden modificar (si hay un error, se hace una ficha de corrección) y el PDF mensual trae una nota de presentación con la firma y el sello del profesional.' }] },
    { v: '1.25.2', b: '1.80.2', d: '2026-11-24', items: [
      { t: 'En «Mis números» ahora elegís quién ve tu caja: Visible, Privada o Solo yo. En «Solo yo» además tus cobros no aparecen en «Para cobrar» y nadie más puede abrir tu caja, ni siquiera el dueño de la cuenta.', top: true }] },
    { v: '1.25.1', b: '1.80.1', d: '2026-11-24', items: [
      { t: 'El puesto «Dueño/a (socio/a)» ahora tiene los mismos permisos que el dueño de la cuenta: usuarios, invitaciones, código, ajustes y todas las pantallas. Además atiende con su agenda. Solo el plan, el cobro de la cuenta y la caja privada de otro profesional siguen aparte. Hay que volver a correr socio.sql en Supabase.', top: true }] },
    { v: '1.25.0', b: '1.80.0', d: '2026-11-24', items: [
      { t: 'Nuevo puesto «Dueño/a (socio/a)»: maneja el equipo igual que el dueño de la cuenta (crea y quita usuarios, cambia puestos) y también atiende. Para activarlo hay que correr una vez socio.sql en Supabase.', top: true },
      { t: '«Mi caja en privado»: en «Mis números», cada dueño/a o socio/a decide si sus cobros se ven en la caja general. Si los deja en privado, no aparecen en la caja, el inicio ni las liquidaciones del consultorio.' }] },
    { v: '1.24.0', b: '1.79.0', d: '2026-11-24', items: [
      { t: 'Acuerdos nuevos para quien alquila: módulo (horas por semana a convenir, con días y horarios y un valor que se edita) o consultorio entero (por mes o por hora). Siempre se queda con el 100%. También hay «Socia / dueña».', top: true },
      { t: 'Caja privada: quien alquila (o una socia que lo elija) puede ocultar sus cobros y números. La administración ve solo el alquiler. Por ahora se oculta en Liquidaciones y «Mis números»; la caja del día y la cuenta de cada paciente todavía muestran los cobros.' }] },
    { v: '1.23.3', b: '1.78.3', d: '2026-11-24', items: [
      { t: 'Si administrás y también atendés (o sos dueño/a y atendés), los avisos de «llegó un paciente» ahora son solo de tus pacientes, en pantalla y con la app cerrada. Podés cambiarlo en Avisos y sonidos. Los «Para cobrar» quedan para la secretaria. En Usuarios del equipo se ve «Administra y atiende».', top: true }] },
    { v: '1.23.2', b: '1.78.2', d: '2026-11-24', items: [
      { t: 'Si el dueño de la cuenta también atiende: en Usuarios del equipo elige «Atiendo como…». Se le abre su agenda, firma como ese profesional y sus notas quedan a su nombre (antes figuraban con el mail de la cuenta).', top: true }] },
    { v: '1.23.1', b: '1.78.1', d: '2026-11-24', items: [
      { t: 'Socios del mismo centro: un usuario con puesto Administración ahora puede «Atender como» un profesional. Se le abre su agenda, firma y presenta las fichas FORN como ese profesional, y sigue viendo todo lo demás. Se elige en Usuarios del equipo.' }] },
    { v: '1.23', b: '1.78.0', d: '2026-11-24', items: [
      { t: 'FORN: botón «+ Ficha nueva» en la presentación mensual. Elegís el paciente (se completa sola) o la creás sin paciente y la completás a mano; después la podés asignar a un paciente. Todo queda en el registro de la organización.' }] },
    { v: '1.22.3', b: '1.77.3', d: '2026-11-24', items: [
      { t: 'En el menú, FORN aparece con el logo de la Federación y «Presentación mensual» debajo.' }] },
    { v: '1.22.2', b: '1.77.2', d: '2026-11-23', items: [
      { t: '«FORN · Presentación mensual» está ahora en el menú principal, arriba de «Cambios de hoy · deshacer».' }] },
    { v: '1.22.1', b: '1.77.1', d: '2026-11-23', items: [
      { t: 'Ficha FORN: «Código» ahora es una lista desplegable con los códigos de la obra social del paciente, por capítulos y con lo que paga la obra social, tomados de los aranceles de la Federación (se actualizan solos cada mes).' },
      { t: 'La presentación mensual y el PDF llevan el logo de la Federación Odontológica de Río Negro.' }] },
    { v: '1.22', b: '1.77.0', d: '2026-11-23', items: [
      { t: 'Fichas FORN: en la ficha del paciente (Datos e historia › FORN) se arma la ficha de la Federación Odontológica de Río Negro del mes, con sus datos ya cargados, lo que le hiciste ese mes con su código y la firma del paciente con el dedo.', top: true },
      { t: 'Menú › FORN · Presentación mensual: todas las fichas del mes en un PDF (con un resumen al principio), para mandar por WhatsApp o mail y marcarlas como presentadas.' }] },
    { v: '1.21.3', b: '1.76.3', d: '2026-11-23', items: [
      { t: '«Revisar una mudanza ya hecha» es más segura: solo mueve lo que trajo la mudanza (no toca lo que cargaste vos, lo anulado ni lo que pasaste a mano), podés destildar cada pase, no crea pacientes salvo que lo pidas y se puede deshacer.' }] },
    { v: '1.21.2', b: '1.76.2', d: '2026-11-23', items: [
      { t: 'Mudanza más segura: si no se puede saber con certeza de qué paciente es una evolución o un turno (dos pacientes con el mismo nombre, datos que no coinciden), ya no se adivina. No se carga y al final te muestra la lista.', top: true },
      { t: 'En la evolución, las notas traídas del sistema anterior tienen «No es de este paciente»: la pasás a la ficha correcta buscando al paciente, o la anulás.', top: true },
      { t: 'El asistente de mudanza ya no mezcla dos registros distintos del sistema anterior que tengan el mismo número interno.' }] },
    { v: '1.21.1', b: '1.76.1', d: '2026-11-20', items: [
      { t: 'Arriba de la ficha completa se ve también el N° de afiliado (edad · DNI · obra social · N° afiliado · teléfono).' },
      { t: 'En la ficha resumida: el N° de afiliado en «Datos principales» y las últimas 3 notas de la evolución clínica, debajo de «Qué hice hoy».' },
      { t: '«Facturado a obras sociales» pasó al final de la ficha, más compacto: se anota con «+ Anotar facturación».' }] },
    { v: '1.21', b: '1.76.0', d: '2026-11-20', items: [
      { t: 'Nuevo en la ficha (Datos e historia): «Facturado a obras sociales». Anotás mes por mes qué le facturaste a la obra social (prácticas y piezas) para no volver a facturarlo por error. Queda como un registro continuo, aparte de la evolución.' },
      { t: 'La última nota de facturación aparece en la ficha resumida, debajo de «Abrir ficha completa».' }] },
    { v: '1.20.3', b: '1.75.3', d: '2026-11-20', items: [
      { t: 'Arreglo: el logo al lado de «Buen día» ya no parpadea ni desaparece cuando la app se sincroniza.' }] },
    { v: '1.20.2', b: '1.75.2', d: '2026-11-20', items: [
      { t: 'En el celular, los 4 accesos directos del inicio entran en una sola fila.' },
      { t: 'Stock de insumos mantiene el mismo tamaño al pasar de una pestaña a otra (antes se achicaba en «Movimientos»).' }] },
    { v: '1.20.1', b: '1.75.1', d: '2026-11-20', items: [
      { t: 'Más fluido al desplazarse en Ajustes, en las ventanas y en la ficha (sobre todo en celulares Android).' },
      { t: 'En la computadora, la ventanita de un turno ya no queda cortada en los últimos turnos del día: siempre entra entera en la pantalla.' }] },
    { v: '1.20', b: '1.75.0', d: '2026-11-20', items: [
      { t: 'Foto del paciente: tocá su cara (o sus iniciales) en la ficha para sacarle una foto o elegirla de la galería. Aparece en el buscador y en la lista de pacientes. Es opcional y pide la autorización del paciente.', top: true },
      { t: 'Arreglo: en el odontograma se pueden volver a pintar varias caras seguidas del mismo diente y saltar entre dientes libremente.' },
      { t: 'En el plan de tratamiento, el nombre de cada fase se ve completo aunque se muestren los costos.' },
      { t: 'El botón «Ficha completa» de la ficha resumida tiene el estilo nuevo.' }] },
    { v: '1.19', b: '1.74.0', d: '2026-11-20', items: [
      { t: 'OdontoVoz se renovó por fuera: letra nueva más legible, colores y sombras más prolijos, botones más cómodos y un micrófono más visible. Todo funciona igual que antes.' },
      { t: 'Odontograma con dientes color marfil, con forma y surcos según la pieza (incisivo, canino, premolar o molar). Se tocan y se dictan igual.' }] },
    { v: '1.18.2', b: '1.73.2', d: '2026-11-20', items: [
      { t: 'En la computadora podés mandar los recordatorios con la app de WhatsApp de escritorio (también Business): todo va a la misma ventana, sin abrir una pestaña por paciente. Se elige en Ajustes › WhatsApp para recordatorios.' }] },
    { v: '1.18.1', b: '1.73.1', d: '2026-11-20', items: [
      { t: 'En la computadora, la app intenta reusar la misma pestaña de WhatsApp Web.' }] },
    { v: '1.18', b: '1.73.0', d: '2026-11-20', items: [
      { t: 'Cobros, pagos y precios aceptan centavos (por ejemplo 75.000,50).' },
      { t: 'Stock renovado: kit recomendado según cuántos odontólogos atienden, botones grandes y el pedido se puede tildar, editar y mandar desde una barra fija.' }] },
    { v: '1.17.4', b: '1.72.4', d: '2026-11-20', items: [
      { t: 'En el resumen del paciente, si debe, hay un botón «Cobrar deuda» para registrar el pago al toque.', top: true },
      { t: 'En «Para cobrar», el nombre del paciente abre su ficha resumida.', top: true }] },
    { v: '1.17.3', b: '1.72.3', d: '2026-11-20', items: [
      { t: 'Arreglo: en el turno nuevo ya se puede elegir al paciente de la lista de sugerencias.', top: true }] },
    { v: '1.17.2', b: '1.72.2', d: '2026-11-20', items: [
      { t: 'Plan de tratamiento renovado: a lo ancho, cada fase en su tarjeta de color y la evaluación al final, cerrada.', top: true },
      { t: 'Accesos directos centrados: con muchos ya no se salen del recuadro.' }] },
    { v: '1.17.1', b: '1.72.1', d: '2026-11-20', items: [
      { t: 'Medios de pago y recargos: botón «Usar valores preestablecidos» con valores de referencia actualizados (después los cambiás).', top: true },
      { t: 'Turno nuevo: ya no se marcan Bloquear y Nota al cambiar de Turno a Sobreturno; hora y duración sin superponerse; la ventana no cambia de tamaño. La ficha resumida queda fija.' }] },
    { v: '1.17', b: '1.72.0', d: '2026-11-20', items: [
      { t: 'Ficha: datos personales y anamnesis quedan como resumen al guardar, con «Editar» para cambiarlos. Así la evolución queda más arriba.', top: true },
      { t: 'Bloquear todo el día con un botón, y los días bloqueados se ven en el calendario.', top: true },
      { t: 'Al tocar la agenda, el turno cae en el horario configurado (cada 30 min, por ejemplo). Accesos directos con × al editarlos. Estilo degradé en Apariencia.' }] },
    { v: '1.16.1', b: '1.71.1', d: '2026-11-20', items: [
      { t: 'En la PC también se arrastran la ventanita del turno, «Para cobrar» y el resumen del paciente.', top: true },
      { t: 'Los íconos de los accesos directos vuelven a su color de siempre.' }] },
    { v: '1.16', b: '1.71.0', d: '2026-11-20', items: [
      { t: 'El botón Atrás te lleva a la pantalla anterior (por ejemplo, de la ficha a la agenda), sin pasar por cada pestaña que tocaste.', top: true },
      { t: 'Caja y Liquidaciones: botón «Ver en gráficos» con lo cobrado por día, por medio de pago, por profesional y más.', top: true }] },
    { v: '1.15', b: '1.70.0', d: '2026-11-20', items: [
      { t: 'Anamnesis más completa y por grupos: VIH, hepatitis B o C, tuberculosis, coagulación, alergia a AINE, válvula protésica y más.', top: true },
      { t: 'Al lado de las alertas aparecen chiquitos los antecedentes (bruxismo, fuma, asma…).', top: true },
      { t: 'Ficha: menú de secciones con íconos (en el celular, un botón que despliega todas) y el resumen nuevo también al abrir un paciente desde el buscador.' }] },
    { v: '1.14', b: '1.69.0', d: '2026-11-20', items: [
      { t: 'Menú más ordenado: cada opción en su recuadro y Laboratorio más arriba.', top: true },
      { t: '«Tu cuenta», «Ayuda» y «Turnos por internet» se despliegan al tocarlos.', top: true }] },
    { v: '1.13', b: '1.68.0', d: '2026-11-20', items: [
      { t: 'Inicio: los accesos directos van en un recuadro con colores y se cambian con «Cambiar». Para dar un turno, entrá a la agenda.', top: true },
      { t: 'En la agenda, el nombre del paciente es un botón: tocalo para ver su ficha resumida.', top: true },
      { t: 'La ventanita del turno tiene un marco nuevo y podés elegirle el color.' }] },
    { v: '1.12.1', b: '1.67.1', d: '2026-11-20', items: [
      { t: 'Arreglo: al destildar prácticas en «Prácticas de hoy» ya no se tapa la ventana con una franja rayada.', top: true }] },
    { v: '1.12', b: '1.67.0', d: '2026-11-20', items: [
      { t: 'Las ventanas se pueden minimizar (botón –) y quedan en una burbuja que movés por la pantalla. En la PC también se arrastran.', top: true },
      { t: 'Turno nuevo más prolijo: el tipo en una sola fila y los horarios libres del día para tocar.', top: true },
      { t: 'Los botones de voz son más chicos, se arrastran y se pueden achicar todavía más.' }] },
    { v: '1.11', b: '1.66.0', d: '2026-11-20', items: [
      { t: 'Primeros pasos: una guía en el inicio te dice qué falta configurar (paso 3 de 7, por ejemplo).', top: true },
      { t: 'Ajustes más claros: cada sección en su recuadro de color, y Consultorio ordenado por pasos.', top: true },
      { t: '«Equipo e invitaciones» ahora está en Ajustes › Consultorio, debajo de Centro y profesionales.' }] },
    { v: '1.10.1', b: '1.65.1', d: '2026-11-17', items: [
      { t: 'Los aranceles aceptan centavos: escribí por ejemplo 12.500,50.', top: true }] },
    { v: '1.10', b: '1.65.0', d: '2026-11-17', items: [
      { t: 'Planes a la vista: en Obras sociales y aranceles cada obra social muestra sus planes y podés ver los aranceles de cada uno.', top: true },
      { t: 'Al cobrar, si la obra social tiene planes, tocás el del paciente y los importes se acomodan solos (queda guardado en la ficha).', top: true },
      { t: 'Cuando sale una versión nueva aparece una ventana con «Actualizar» (o «Descargar» en el celular). Podés dejarlo para más tarde.' }] },
    { v: '1.9.1', b: '1.64.1', d: '2026-11-17', items: [
      { t: 'Las restauraciones dicen si son simples (1 cara), compuestas (2) o complejas (3 o más), y se cobran con ese código. También entiende «por oclusal y por vestibular» y siglas como «27 OV» o «36 MOD».', top: true }] },
    { v: '1.9', b: '1.64.0', d: '2026-11-17', items: [
      { t: 'Al anotar lo que hiciste, primero solo elegís quién cobra. Si cobra la secretaría, ella decide cómo: coseguro, diferencial, cubierto por la obra social, todo particular o nada.', top: true },
      { t: 'Planes de cada obra social: cada plan con sus valores (los de la Federación se cargan solos). En la ficha elegís el plan del paciente y al cobrar se usan esos valores.', top: true }] },
    { v: '1.8', b: '1.63.0', d: '2026-11-17', items: [
      { t: 'Cobrar con varios medios de pago a la vez (por ejemplo, una parte en efectivo y el resto con tarjeta), también en «Cobrar antes de atender».', top: true },
      { t: 'Recargos por cuotas de tarjeta y descuentos por medio de pago, fijos para cada consultorio: Ajustes › Medios de pago y recargos. Si se cambian en un cobro, pide el motivo.' },
      { t: 'Toda corrección o aclaración en un cobro lleva su motivo y el dueño la ve en Caja › Historial › Correcciones.' }] },
    { v: '1.7', b: '1.62.0', d: '2026-11-17', items: [
      { t: 'Al anotar lo que hiciste en la evolución, primero te pregunta: «¿Cobra secretaría o lo cobro yo?». A secretaría le aparece un cartel con lo que escribiste y lo que hay que cobrar, y lo puede corregir.', top: true },
      { t: 'Entiende varias prácticas juntas: «arreglo en 24, 25 y 33 por oclusal, por mesial y por distal, y limpieza».' },
      { t: 'Nuevas opciones de cobro: «Cubierto 100% por la obra social» y «No le cobro nada» (pide el motivo y queda anotado).' }] },
    { v: '1.6.1', b: '1.61.1', d: '2026-11-17', items: [
      { t: '«Deshacer» en Cambios de hoy ya no borra la historia clínica ni los cobros: lo escrito queda anulado, con quién y por qué.', top: true },
      { t: 'Modo oscuro: se arreglaron textos que no se leían (letras claras sobre fondo blanco), también en la página de mudanza.' }] },
    { v: '1.6', b: '1.61.0', d: '2026-11-17', items: [
      { t: 'Caja nueva, más fácil: Hoy, Te deben, Tenés que pagar, Tu plata, El mes e Historial. Arriba, lo que entró, lo que salió y lo que queda en el cajón, y un semáforo con lo que hay que revisar.', top: true },
      { t: 'Abrir y cerrar la caja contando los billetes; si falta o sobra plata queda anotado por qué. Transferencias para confirmar, comisiones de tarjetas, facturas y resumen para el contador.' },
      { t: 'Liquidaciones: adelantos, gastos a cargo del profesional y confirmación desde «Mis números». Nada se borra: lo anulado queda tachado con el motivo.' }] },
    { v: '1.5', b: '1.60.0', d: '2026-11-17', items: [
      { t: 'Al tocar el nombre de un paciente en la agenda: arriba sus datos, el odontograma y el motivo; «Abrir ficha completa» bien grande junto a lo realizado, lo pagado y lo que debe; la seña en una línea chiquita.', top: true }] },
    { v: '1.4', b: '1.59.0', d: '2026-11-17', items: [
      { t: 'Navi conversa: «¿cuántos turnos tengo el viernes?», «¿y mañana?», «¿puedo sumar más gente?» y pedidos largos como «llevame a la agenda de mañana y contame cuántos turnos tengo».', top: true },
      { t: 'Si le pedís sumar un paciente nuevo, te pregunta a quién y lo agenda en el primer turno libre. También abre por voz cualquier pantalla del menú (stock, obras sociales, novedades…).' }] },
    { v: '1.3', b: '1.58.0', d: '2026-11-17', items: [
      { t: 'El asistente habla menos: si no entiende, dice solo «No entendí», y las respuestas en voz alta son cortas.', top: true }] },
    { v: '1.2.3', b: '1.57.3', d: '2026-11-16', items: [
      { t: 'Si trabajás en más de un lugar, abrí el menú y tocá el nombre del lugar (arriba de todo) para cambiar.' }] },
    { v: '1.2', b: '1.57.0', d: '2026-11-16', items: [
      { t: 'Pedidos de stock más rápidos: cuando haya un proveedor recomendado, le mandás el pedido armado por WhatsApp con un toque.' }] },
    { v: '1.1.3', b: '1.56.3', d: '2026-11-16', items: [
      { t: 'En el celular, el inicio muestra el nombre OdontoVoz centrado en la barra de arriba.' }] },
    { v: '1.1.2', b: '1.56.2', d: '2026-11-16', items: [
      { t: 'Stock de insumos ahora está en el menú principal.', top: 1 },
      { t: 'En Stock › «Cuándo avisar y cuánto pedir» elegís, para cada insumo, cuándo te avisa (se puede media caja: 0,5) y hasta cuánto pedir.' },
      { t: 'El logo de OdontoVoz pasó a la barra de arriba.' }] },
    { v: '1.1', b: '1.56.0', d: '2026-11-16', items: [
      { t: 'Cobrar antes de atender: si el paciente viene con prácticas autorizadas (por ejemplo de SOSUNC), la secretaria se las cobra al llegar. Cuando el odontólogo carga lo que hizo, le aparece «ya cobrado en secretaría» y no se cobra dos veces.', top: 1 },
      { t: 'Está en la ventanita del turno («Cobrar antes de atender»), en la cuenta del paciente y, al marcar «Llegó» a alguien de una obra social que pide autorización, la app lo pregunta sola.' },
      { t: 'SOSUNC ya está en la lista de obras sociales (pide autorización; aranceles de la Federación de Río Negro).' }] },
    { v: '1.0', b: '1.55.0', d: '2026-11-16', items: [
      { t: 'OdontoVoz 1.0: la primera versión oficial. Desde ahora los números de versión arrancan de nuevo.', top: 1 },
      { t: 'Incluye todo lo de las versiones de prueba: voz, agenda, historia clínica, historias de papel, caja, obras sociales, stock, equipo y más.' }] },
    { v: '1.54.1', d: '2026-11-16', items: [
      { t: 'Elegir la obra social es más fácil: la lista aparece debajo del campo, con renglones grandes, y busca por sigla o por nombre («luz» encuentra Luz y Fuerza).', top: 1 }] },
    { v: '1.54', d: '2026-11-16', items: [
      { t: 'Cancelar la agenda de un día entero: «Navi, cancelame la agenda del viernes porque me tuve que ir». Suspende los turnos, bloquea el día y te deja avisar a cada paciente por WhatsApp.', top: 1 },
      { t: 'Agregar agenda un día puntual: «Navi, agregame una agenda el jueves de 9 a 14» o «extendeme el jueves hasta las 18». También en la agenda › Más.', top: 1 }] },
    { v: '1.53.1', d: '2026-11-16', items: [
      { t: 'El asistente por voz entiende muchas más formas de pedir lo mismo: «¿me abrís…?», «¿me abrirías…?», «chusmeame la historia de…», «Julián pagó 20 lucas», «cayó Julián», «¿cómo pinta mañana?».', top: 1 }] },
    { v: '1.53', d: '2026-11-16', items: [
      { t: 'Pasar historias de papel: sacale fotos a cada historia clínica, OdontoVoz la lee y vos revisás y confirmás sección por sección.', top: 1 },
      { t: 'Descargar todas las historias clínicas en PDF (Ajustes › Copia de seguridad), con constancia y códigos para comprobar que no se tocaron.', top: 1 }] },
    { v: '1.52.1', d: '2026-11-15', items: [
      { t: 'Nueva dirección: odontovoz.com.ar (la anterior te lleva sola). Si usás la web, entrá de nuevo con tu usuario.', top: 1 }] },
    { v: '1.52', d: '2026-11-14', items: [
      { t: 'Planes nuevos: Profesional, Consultorio o Centro y Empresa, todos con todas las funciones. Se pueden sumar consultorios o profesionales (con un equipo más) por USD 3.', top: 1 },
      { t: 'El modo LITE ya no está: la app es una sola, completa.' }] },
    { v: '1.51', d: '2026-11-14', items: [
      { t: 'Al tocar «Cobrar» elegís: «Cobro yo ahora» o «Lo cobra la secretaria». Si la cobra ella, le aparece en «Para cobrar» de su usuario con aviso en el teléfono.', top: 1 }] },
    { v: '1.50.4', d: '2026-11-14', items: [
      { t: 'Consultorios de Neuquén: pueden precargar los aranceles de Río Negro como referencia y cambiarlos por los suyos (lo editado no se toca más).' }] },
    { v: '1.50.3', d: '2026-11-14', items: [
      { t: 'Elegís de dónde se precargan los aranceles de tus obras sociales: Federación de Río Negro (automático), Neuquén u otra provincia (a mano). Se cambia en Ajustes › Obras sociales.', top: 1 }] },
    { v: '1.50.2', d: '2026-11-14', items: [
      { t: 'Los aranceles de la Federación solo suben: si publican un valor más bajo que el que tenés o editaste, queda el tuyo. Lo editado se marca con ✎.', top: 1 },
      { t: 'En Obras sociales podés apagar la carga automática (por ejemplo, si tu consultorio está en Neuquén) o apagarla para una obra social sola.' }] },
    { v: '1.50.1', d: '2026-11-14', items: [
      { t: 'Los aranceles de la Federación Odontológica de Río Negro se cargan solos en tus obras sociales (OSPe, Prevención Salud, OSDE, Swiss Medical y más) y se actualizan cada mes.', top: 1 },
      { t: 'Si la tabla trae coseguro, la primera vez te pregunta si lo cobrás; queda como predeterminado.' }] },
    { v: '1.50', d: '2026-11-14', items: [
      { t: 'Al cargar prácticas a un paciente con obra social elegís qué le cobrás: «No le cobro nada», coseguro, diferencial (el monto que quieras) o todo particular.', top: 1 },
      { t: 'Lo que paga la obra social queda pendiente en Caja › Obras sociales, aunque todavía no tengas su arancel cargado (lo podés escribir en el momento y se recuerda).', top: 1 }] },
    { v: '1.49.3', d: '2026-11-14', items: [
      { t: 'Cada celular y computadora guarda su copia de los datos en un espacio mucho más grande: ahora entran consultorios y centros con decenas de miles de pacientes, también sin internet.' }] },
    { v: '1.49.2', d: '2026-11-13', items: [
      { t: 'En la historia clínica, «Indicaciones» ahora se llama «Indicaciones y recetas»: arriba está el botón para hacer la receta electrónica (RCTA) y abajo las indicaciones para el paciente.', top: 1 }] },
    { v: '1.49.1', d: '2026-11-13', items: [
      { t: 'Receta electrónica: en Android, «Recetar en RCTA» abre la app de RCTA si la tenés instalada (si no, la web). Los datos del paciente quedan copiados para pegar.', top: 1 }] },
    { v: '1.49', d: '2026-11-12', items: [
      { t: 'Al cobrar: descuento o recargo libre según cómo paga (efectivo, débito, transferencia…), y cuotas con tarjeta o del consultorio. Queda asentado quién lo aplicó y cuándo.', top: 1 },
      { t: 'Presupuestos en pesos, dólares, euros o reales (también mezclados), con precio por ítem e ítems libres. Lista de precios para compartir por WhatsApp o PDF.', top: 1 },
      { t: 'Turnos de 15 minutos a 8 horas. Receta electrónica (RCTA u otra) desde la ficha, con los datos del paciente listos para pegar. Insumos: aumento contra la primera compra.', top: 1 }] },
    { v: '1.48.1', d: '2026-11-12', items: [
      { t: 'Porcentaje de cada profesional a elección, del 5% al 100% (por ejemplo 30% o 50%), también al sumarlo al centro y en cada excepción.', top: 1 }] },
    { v: '1.48', d: '2026-11-11', items: [
      { t: 'Aranceles de la Federación Odontológica de Río Negro: en Obras sociales tocá «Federación RN» y se cargan solos. Cada mes te avisamos cuando haya valores nuevos; tus coseguros los decidís vos.', top: 1 },
      { t: 'Subir precios por porcentaje (todos o por categoría) y «Costos y rentabilidad»: precios de insumos mes a mes, gastos fijos y precio sugerido para no perder margen.', top: 1 },
      { t: 'Consentimiento en papel: se imprime, se firma y se sube la foto a la historia clínica. Radiografías en PDF, arrastrando o pegando. Secretaría carga sin poder borrar lo hecho.', top: 1 }] },
    { v: '1.47', d: '2026-11-11', items: [
      { t: 'La Caja abre en «Cobros del día»: el total de hoy, por medio de pago y por odontólogo, con quién cobró y qué pagó cada paciente.', top: 1 },
      { t: 'Obras sociales que pagan después (como OSOEFRNyN): lo que pagan no queda «para cobrar» al paciente; en Caja › Obras sociales ves lo que te deben por mes y marcás «Llegó el pago».', top: 1 },
      { t: 'Acuerdo de cada profesional al crearlo o editarlo: porcentaje con excepciones (ej.: 40% y Ortodoncia 60%), módulo, consultorio entero u otro. La liquidación se hace sobre lo cobrado.' }] },
    { v: '1.46.4', d: '2026-11-11', items: [
      { t: 'Cerrar sesión en un equipo ya no cierra la sesión de esa persona en sus otros equipos.', top: 1 },
      { t: 'Lo que se cobra desde la evolución usa tus precios de «Prácticas y aranceles» (por ejemplo, composite por cantidad de caras).', top: 1 }] },
    { v: '1.46.3', d: '2026-11-11', items: [
      { t: 'Si escribís un pago en la evolución («hoy paga 130.000 de 150.000 que debía»), la app te ofrece registrar el cobro con un toque y te dice cuánto queda debiendo.', top: 1 },
      { t: 'Si alguien después carga el mismo cobro a mano, la app avisa que ya está y no se duplica.', top: 1 }] },
    { v: '1.46.2', d: '2026-11-11', items: [
      { t: 'En un centro, cada odontólogo del equipo ve todas las agendas pero solo cambia la suya, y le llegan solo los avisos de sus pacientes.', top: 1 }] },
    { v: '1.46.1', d: '2026-11-11', items: [
      { t: 'Arreglado: con varios equipos abiertos la pantalla parpadeaba y se sincronizaba de más.', top: 1 }] },
    { v: '1.46', d: '2026-11-11', items: [
      { t: 'Tus datos se respaldan en tres lugares: la nube, una copia cifrada cada noche en otra empresa y un disco nuestro. Lo ves en Ajustes › Copia de seguridad.', top: 1 },
      { t: 'En el celular, los avisos llegan aunque la app esté cerrada (llegó un paciente, cancelaciones, notas, stock bajo y turnos online).', top: 1 }] },
    { v: '1.45.4', d: '2026-11-11', items: [
      { t: 'Turnero online: los pacientes reservan como máximo 30 minutos, y cada día dice claro cuántos «turnos libres» quedan.', top: 1 }] },
    { v: '1.45.3', d: '2026-11-11', items: [
      { t: 'Los equipos se enteran al instante de lo que hace otro (por ejemplo, cuando secretaría marca que llegó un paciente).', top: 1 }] },
    { v: '1.45.2', d: '2026-11-11', items: [
      { t: 'La sesión ya no se cierra sola: queda abierta hasta que toques «Cerrar sesión» (al ingresar podés elegirlo).', top: 1 },
      { t: 'En el celular, los avisos (llegó un paciente, stock, laboratorio, turnos online…) aparecen arriba, en la barra de notificaciones, como un mensaje de WhatsApp.', top: 1 }] },
    { v: '1.45.1', d: '2026-11-11', items: [
      { t: 'Si hiciste la mudanza desde Bilog: Ajustes › Mudanza › «Revisar una mudanza ya hecha» comprueba que cada evolución esté en la ficha correcta y corrige lo que no.', top: 1 }] },
    { v: '1.45', d: '2026-11-11', items: [
      { t: 'Queda registrado qué usuario cargó, cambió o anuló cada cosa (Historial de cambios en el menú ⋮ del paciente).', top: 1 },
      { t: '¿Paciente repetido? Menú ⋮ › «Unir con otra ficha»: junta todo en una sola, sin perder nada.', top: 1 },
      { t: 'Al crear un paciente podés tildar «Es de prueba»: esos se borran del todo. Los reales se archivan.' }] },
    { v: '1.44', d: '2026-11-09', items: [
      { t: 'Odontograma: lo que marcás en rojo al revisar al paciente queda como «ya lo tenía» y no se cobra. Si lo hiciste vos hoy, elegí «Lo hice yo hoy» o decí «hice…».', top: 1 }] },
    { v: '1.43', d: '2026-11-09', items: [
      { t: 'Ajustes › Ayuda › «Sugerencias y críticas»: contanos qué mejorarías, lo leemos todo.', top: 1 },
      { t: 'Ajustes › Novedades: la lista de lo nuevo de cada versión.' }] },
    { v: '1.42', d: '2026-11-09', items: [
      { t: 'Lo que escribís en la evolución («hice restauración en 25») se marca solo en el odontograma.', top: 1 },
      { t: 'Lo que dejás para la próxima («la próx 24») queda planificado en azul, sin cobrar.' }] },
    { v: '1.41', d: '2026-11-09', items: [
      { t: 'Las evoluciones traídas de otro sistema se pueden pasar al odontograma: «Ver y pasar» en el odontograma del paciente.', top: 1 },
      { t: 'Si cambiás de consultorio sin internet, la app te avisa en vez de perder lo que no se guardó.' }] },
    { v: '1.40', d: '2026-11-09', items: [
      { t: 'Mudanza gratis: traé pacientes, turnos y evoluciones desde Bilog u otro sistema (Ajustes › Mudanza).', top: 1 },
      { t: 'Ajustes › Equipo e invitaciones, para sumar odontólogos y secretaría.' },
      { t: 'Más seguridad al usar la app en varios equipos y en varios consultorios.' }] }
  ];
  const vnum = v => String(v || '0').split('.').map(n => +n || 0).reduce((s, n, i) => s + n * Math.pow(1000, 2 - i), 0);
  const key = n => n.b || n.v;   /* desde la 1.0 cada versión lleva su compilación interna en b */
  const LATEST = key(NEWS[0]);
  const KEY = 'odontovoz.newsSeen';
  /* el primer uso de esta función en un equipo: se toma como visto lo anterior a 1.40 (no se muestra la historia entera) */
  if (!LS.get(KEY, '')) LS.set(KEY, '1.39.9');
  const unseen = () => { const seen = vnum(LS.get(KEY, '0')); return NEWS.filter(n => vnum(key(n)) > seen); };

  /* ---------- tarjeta en el inicio: una sola, aunque haya varias versiones nuevas ---------- */
  const card = () => {
    const v = document.getElementById('view-inicio'); if (!v || S.tab !== 'inicio') return;
    const old = v.querySelector('.nw-card'), un = unseen();
    if (!un.length) { if (old) old.remove(); return; }
    if (old) return;
    const tops = []; un.forEach(n => n.items.forEach(i => { if (i.top && tops.length < 3) tops.push(i.t); }));
    un.forEach(n => n.items.forEach(i => { if (tops.length < 3 && tops.indexOf(i.t) < 0) tops.push(i.t); }));
    const n = un.reduce((s, x) => s + x.items.length, 0);
    const d = document.createElement('section'); d.className = 'nw-card'; d.setAttribute('aria-label', 'Novedades');
    d.innerHTML = '<button class="nw-x" data-act="nwSeen" aria-label="Cerrar novedades">×</button><b class="nw-h">Novedades' + (n > 1 ? ' · ' + n + ' mejoras' : '') + '</b><ul>' + tops.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' +
      '<div class="nw-b"><button class="btn small" data-act="newsOpen">Ver todo</button><button class="btn small ghost" data-act="fbOpen">Dejar una sugerencia</button></div>';
    const hi = v.querySelector('.home-hi'), host = v.querySelector('.home') || v;
    if (hi && hi.parentNode) hi.parentNode.insertBefore(d, hi.nextSibling); else host.insertBefore(d, host.firstChild);
  };
  const quietInbox = () => {
    if (!A.nfAdd) return;
    unseen().forEach(n => { A.nfAdd({ id: 'news:' + n.v, k: 'info', t: 'Novedades de la versión ' + n.v, b: n.items[0].t, act: 'newsOpen', at: n.d + 'T12:00:00' }); if (A.nfRead) A.nfRead('news:' + n.v); });   /* queda en la casilla, sin globito */
  };
  A.afterRefresh = (prev => function () { const r = prev && prev.apply(this, arguments); try { card(); } catch (e) { /* nada */ } return r; })(A.afterRefresh);
  try { new MutationObserver(() => { try { card(); } catch (e) { /* nada */ } }).observe(document.getElementById('view-inicio') || document.body, { childList: true }); } catch (e) { /* nada */ }
  setTimeout(() => { try { quietInbox(); card(); } catch (e) { /* nada */ } }, 1500);
  A.acts.nwSeen = () => { LS.set(KEY, LATEST); if (A.nfRead) unseen().concat(NEWS).forEach(n => { try { A.nfRead('news:' + n.v); } catch (e) { /* nada */ } }); const c = $('.nw-card'); if (c) c.remove(); };

  /* ---------- Ajustes › Novedades ---------- */
  MF.news = () => {
    const seen = vnum(LS.get(KEY, '0'));
    const b = '<div class="nw-list">' + NEWS.map(n => '<section class="nw-v' + (vnum(n.v) > seen ? ' new' : '') + '"><h3>Versión ' + esc(n.v) + (vnum(n.v) > seen ? ' <span class="nw-dot">nuevo</span>' : '') + '</h3><ul>' + n.items.map(i => '<li>' + esc(i.t) + '</li>').join('') + '</ul></section>').join('') + '</div>' +
      '<p class="hint">¿Algo de esto no anda como esperabas? <button class="linkbtn" data-act="fbOpen">Contanos acá</button>.</p>';
    return A.modalShell('Novedades', b, '<button class="btn primary" data-act="newsClose">Listo</button>');
  };
  A.acts.newsOpen = () => { if (A.hideDrawer) A.hideDrawer(); S.modal = { type: 'news' }; A.renderModal(); };
  A.acts.newsClose = () => { A.acts.nwSeen(); S.modal = null; A.renderModal(); };

  /* ---------- Ajustes › Ayuda › Sugerencias y críticas ---------- */
  const KINDS = [['sugerencia', 'Idea o sugerencia'], ['critica', 'Crítica'], ['problema', 'Algo no anda'], ['felicitacion', 'Me gustó']];
  MF.fbBox = () => {
    const f = S.fbF || (S.fbF = { kind: 'sugerencia', text: '', sent: false });
    let b;
    if (f.sent) b = '<p><b>¡Gracias!</b> Lo leemos nosotros, Rodrigo y Angel. Cada comentario nos ayuda a decidir qué mejorar primero.</p><button class="btn small" data-act="fbAgain">Mandar otro</button>';
    else b = '<p class="hint" style="margin-top:0">Escribí lo que quieras: qué te falta, qué te molesta, qué cambiarías o qué te gustó. Las críticas también suman. Lo leemos todo.</p>' +
      '<div class="seg fb-seg" role="group" aria-label="Tipo de comentario">' + KINDS.map(x => '<button data-act="fbKind" data-k="' + x[0] + '" aria-pressed="' + (f.kind === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' +
      '<label class="sr" for="fbTxt">Comentario</label><textarea id="fbTxt" class="inp" rows="6" maxlength="2000" placeholder="Escribí acá…">' + esc(f.text) + '</textarea>' +
      '<div class="hint" id="fbMsg"></div><p class="hint">Si es algo urgente que no te deja trabajar, escribinos por WhatsApp desde «Ayuda y soporte».</p>';
    return A.modalShell('Sugerencias y críticas', b, f.sent ? '<button class="btn primary" data-act="closeModal">Listo</button>' : '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="fbSend">Enviar</button>');
  };
  A.acts.fbOpen = () => { if (A.hideDrawer) A.hideDrawer(); S.fbF = S.fbF && !S.fbF.sent ? S.fbF : { kind: 'sugerencia', text: '', sent: false }; S.modal = { type: 'fbBox' }; A.renderModal(); };
  /* la base acepta sugerencia/problema/felicitacion/otro: la crítica viaja como «otro» con su etiqueta */
  const sendPrev = A.acts.fbSend;
  A.acts.fbSend = function () {
    const f = S.fbF, ta = $('#fbTxt');
    if (f && f.kind === 'critica' && ta && ta.value.trim() && !/^\[Crítica\]/.test(ta.value)) { ta.value = '[Crítica] ' + ta.value.trim(); f.kind = 'otro'; const r = sendPrev.apply(this, arguments); f.kind = 'critica'; return r; }
    return sendPrev.apply(this, arguments);
  };

  /* ---------- entradas en el menú (y por lo tanto en Ajustes › Ayuda) ---------- */
  const SVG_N = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z"/></svg>';
  const SVG_F = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>';
  const mountMenu = () => {
    const sup = document.querySelector('#gearMenu .dnav[data-act="supportOpen"]'); if (!sup || document.querySelector('#gearMenu .dnav[data-act="fbOpen"]')) return;
    sup.insertAdjacentHTML('beforebegin', '<button class="dnav" data-act="newsOpen">' + SVG_N + '<span class="t">Novedades</span></button><button class="dnav" data-act="fbOpen">' + SVG_F + '<span class="t">Sugerencias y críticas</span></button>');
  };
  mountMenu(); setTimeout(mountMenu, 800);

  const css = document.createElement('style');
  css.textContent = '.nw-card{position:relative;border:1px solid var(--line,#d6e2e2);background:var(--card,#fff);border-radius:16px;padding:12px 40px 12px 14px;margin:10px 0 12px;box-shadow:0 1px 0 rgba(0,0,0,.02)}' +
    '.nw-card .nw-h{display:block;font-size:14px;margin-bottom:4px;color:var(--accent,#0b6b6f)}.nw-card ul{margin:0;padding-left:18px;font-size:14px;line-height:1.4}.nw-card li{margin:2px 0}' +
    '.nw-card .nw-x{position:absolute;top:6px;right:8px;width:30px;height:30px;border:0;background:transparent;font-size:20px;line-height:1;color:var(--muted,#567);cursor:pointer;border-radius:8px}' +
    '.nw-card .nw-b{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
    '.nw-list .nw-v{border-bottom:1px solid var(--line,#e3ecec);padding:4px 0 8px}.nw-list h3{font-size:15px;margin:8px 0 4px}.nw-list ul{margin:0;padding-left:18px}.nw-list li{margin:3px 0}' +
    '.nw-dot{display:inline-block;font-size:11px;font-weight:800;background:#f6c453;color:#08484b;border-radius:999px;padding:1px 8px;margin-left:6px;vertical-align:middle}' +
    '.linkbtn{border:0;background:none;padding:0;color:var(--accent,#0b6b6f);text-decoration:underline;font:inherit;cursor:pointer}' +
    '.fb-seg{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.fb-seg button{flex:1 1 auto}';
  document.head.appendChild(css);
})();
