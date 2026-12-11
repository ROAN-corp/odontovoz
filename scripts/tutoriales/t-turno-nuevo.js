/* Agenda 2: turnos, sobreturnos, bloqueos y seña. */
const { seg, AG } = require('./lib');
module.exports = {
  titulo: 'Turnos, sobreturnos y seña', subtitulo: 'Agenda · todas las formas de dar un turno',
  cierre: 'Tu agenda, siempre al día', cierreSub: 'Probá también el turnero online',
  posterEn: 6,
  segmentos: [
    seg('En este video vemos todas las formas de dar un turno. Empecemos por la más simple: el botón más Turno, arriba en la agenda.', AG, ['+ Turno', 'Más'], { muestra: 'Botón «+ Turno» arriba en la agenda.' }),
    seg('Elegís el paciente, el profesional, el día y la hora. Si el horario está ocupado, la aplicación te avisa. Y el motivo lo escribís o lo elegís de la lista: control, limpieza, extracción.', "App.acts.newAppt(document.createElement('button'))", ['Turno', 'Sobreturno', 'Bloqueo']),
    seg('El sobreturno es para cuando necesitás meter a alguien en un horario ya ocupado. Queda marcado distinto, para que no te confundas.', null, ['Sobreturno']),
    seg('Si el paciente tiene que dejar una seña, abrís el turno y tocás Registrar seña. Queda anotada en la cuenta del paciente, y se descuenta cuando cobrás.', AG + ";document.querySelector('[data-act=openAppt]').click()", ['Registrar seña', 'Abrir ficha completa'], { muestra: 'En el turno: «Registrar seña» y «Abrir ficha completa».' }),
    seg('Desde ese mismo cuadro podés cambiar la hora, avisar por WhatsApp, marcar que llegó, que no vino, o cancelarlo. Todo queda registrado en Cambios de hoy.', null, ['Abrir ficha completa'], { muestra: 'Desde el turno: mover, avisar por WhatsApp, marcar asistencia o cancelar.' })
  ]
};
