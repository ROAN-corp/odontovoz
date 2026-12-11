/* Pacientes 1: agregar pacientes. */
const { seg } = require('./lib');
module.exports = {
  titulo: 'Cómo agregar pacientes', subtitulo: 'A mano, por voz o trayendo los de otro programa',
  cierre: 'Ya podés cargar tus pacientes', cierreSub: 'Después: la ficha del paciente',
  posterEn: 6,
  segmentos: [
    seg('Vamos a ver cómo agregar un paciente. Hay tres formas: a mano, hablando, o trayendo todos los que ya tenías en otro programa.', "App.goHome()", ['Paciente nuevo']),
    seg('La más común: desde el inicio, o desde la lista de Pacientes, tocás Paciente nuevo. Se abre la ficha para completar.', "App.S.tab='pacientes';App.refresh()", ['+ Paciente nuevo', 'Con turno hoy'], { muestra: 'En Pacientes tocá «+ Paciente nuevo».' }),
    seg('Lo único obligatorio es el nombre. Pero conviene cargar el documento, el teléfono, la obra social y el número de afiliado. Así después buscás rápido, y cobrás o presentás a la obra social sin volver a preguntar.', "App.acts.newPatient()", ['Paciente nuevo', 'css:.modal input'], { pausa: 1800, muestra: 'Nombre (obligatorio), documento, teléfono, obra social y afiliado.' }),
    seg('También podés pedirlo hablando. Decí: paciente nuevo, Juan Gómez, documento treinta millones. Y la ficha se arma sola, para que revises y guardes.', "App.S.modal=null;App.renderModal();App.goHome()", [], { muestra: 'Por voz: «Paciente nuevo, Juan Gómez, documento 30 millones».' }),
    seg('Dentro de la ficha, en Datos e historia, completás los antecedentes, las alertas como alergias o medicación, y el motivo de la consulta. Las alertas importantes aparecen siempre arriba, para que no se te pasen.', "App.openFicha(App.PATS[1].id,'datos')", ['Datos personales', 'Motivo de la consulta']),
    seg('Y si ya tenés pacientes en otro programa o en un Excel, no los cargues de a uno. En el menú, en Mudanza, los traés todos juntos: pacientes, historias clínicas y agenda. Tenemos un video aparte para eso.', "App.goHome();App.acts.gear(document.createElement('button'))", ['Mudanza'], { muestra: 'Menú › Mudanza: traé pacientes, historias y agenda de otro programa.' })
  ]
};
