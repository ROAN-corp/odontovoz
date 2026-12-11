/* Cobros y caja 2: obras sociales. */
const { seg } = require('./lib');
module.exports = {
  titulo: 'Obras sociales y presentaciones', subtitulo: 'Aranceles, coseguros y el cobro del mes',
  cierre: 'Obras sociales sin dolores de cabeza', cierreSub: 'Aranceles al día, presentación lista',
  posterEn: 6,
  segmentos: [
    seg('Si atendés por obras sociales, OdontoVoz te lo hace mucho más fácil. Primero, cargás las que trabajás, en Ajustes, en Obras sociales y aranceles.', "App.acts.osOpen()", ['Aranceles precargados de', 'Buscar obra social']),
    seg('Hay aranceles ya precargados de varias obras sociales y de la Federación Odontológica de Río Negro. Elegís la obra social y completás el coseguro que paga el paciente.', null, ['OSDE', 'Coseguros']),
    seg('Cuando cobrás una práctica a un paciente con obra social, la aplicación calcula sola cuánto le cobrás al paciente y cuánto le va a deber la obra social.', "App.S.tab='caja';App.S.caja.sub='deben';App.refresh()", ['Obras sociales', 'Te deben en total'], { muestra: 'En Caja › Te deben › Obras sociales ves cuánto te debe cada una.' }),
    seg('A fin de mes, en Presentaciones, ves lo atendido de cada obra social, listo para presentar. Controlás que esté todo y lo presentás sin armar planillas a mano.', "App.acts.presOpen()", ['OSDE'], { muestra: 'Presentaciones del mes por obra social: lo atendido, listo para presentar.' })
  ]
};
