/* Primeros pasos 2: recorrido por el inicio y el menú. */
const { seg } = require('./lib');
module.exports = {
  titulo: 'Conocé el inicio y el menú', subtitulo: 'Primeros pasos · dónde está cada cosa',
  cierre: 'Ya sabés moverte por OdontoVoz', cierreSub: 'Seguí con el video de la agenda',
  posterEn: 6,
  segmentos: [
    seg('Esta es la pantalla de inicio de OdontoVoz. Es lo primero que ves cada mañana, y desde acá llegás a todo.', "App.goHome()", ['css:[data-act=gear]']),
    seg('Arriba tenés los accesos rápidos: buscar un paciente, cargar un paciente nuevo y la agenda. Con un toque llegás.', null, ['Buscar paciente', 'Paciente nuevo', 'Agenda'], { muestra: 'Accesos rápidos: Buscar paciente, Paciente nuevo y Agenda.' }),
    seg('Más abajo ves lo que hay para cobrar, los turnos de hoy y los avisos importantes. Si todavía estás empezando, también aparece la tarjeta de Primeros pasos, que te guía.', null, ['Para cobrar', 'Primeros pasos'], { muestra: 'Lo que hay para cobrar, los turnos de hoy y la tarjeta de Primeros pasos.' }),
    seg('El menú está arriba, en la tuerquita. Desde ahí entrás a Agenda, Pacientes, Caja, Stock, Laboratorio y todo lo demás. Cada opción abre su pantalla.', "App.acts.gear(document.createElement('button'))", ['Agenda', 'Pacientes', 'Caja']),
    seg('En Ajustes configurás el consultorio, los profesionales, las prácticas y aranceles, las obras sociales y los medios de pago. Es lo primero que conviene completar.', "App.acts.ajOpen()", ['Centro, profesionales y horarios', 'Prácticas y aranceles', 'Obras sociales']),
    seg('Y en Ayuda tenés el manual, los videos tutoriales, las novedades y el contacto con nosotros. Si te trabás con algo, escribinos por WhatsApp y te ayudamos.', "App.goHome();App.acts.gear(document.createElement('button'))", ['Ayuda', 'Novedades'], { muestra: 'En Ayuda: videos, novedades y soporte por WhatsApp.' })
  ]
};
