/* Cobros y caja 1: la caja. */
const { seg, CAJA } = require('./lib');
module.exports = {
  titulo: 'La caja del consultorio', subtitulo: 'Cobros · gastos · quién te debe · cierre de caja',
  cierre: 'Tu plata, ordenada', cierreSub: 'Caja en seis secciones',
  posterEn: 6,
  segmentos: [
    seg('La caja es donde ves toda la plata del consultorio. Está en el menú, en Caja, y tiene seis secciones arriba.', CAJA('hoy'), ['Hoy']),
    seg('En Hoy ves lo que entró y lo que salió en el día, y lo que queda en el cajón. Desde acá abrís y cerrás la caja, anotás un gasto o un ingreso, y revisás lo que está pendiente.', null, ['Entró hoy', 'Salió hoy', 'Queda en el cajón', 'Cerrar la caja'], { muestra: 'Hoy: entró, salió y lo que queda en el cajón. Abrí y cerrá la caja.' }),
    seg('En Te deben ves los pacientes y las obras sociales que tienen saldo pendiente. Con un toque le mandás un recordatorio por WhatsApp.', CAJA('deben'), ['Te deben en total', 'Pacientes', 'Obras sociales', 'Recordarle']),
    seg('En Tenés que pagar anotás tus gastos y vencimientos, como alquiler, laboratorio o insumos, y ves qué está vencido y qué vence esta semana.', CAJA('pagar'), ['Vencido', 'Esta semana', 'Ya lo pagué']),
    seg('En Tu plata ves cuánta tenés en el cajón, en el banco y en Mercado Pago. Si no coincide con la realidad, la aplicación te lo marca para que ajustes.', CAJA('plata'), ['En el cajón', 'En el banco', 'En Mercado Pago']),
    seg('Y en El mes ves cuánto entró, cuánto salió y cuánto te llevaste, con un detalle de en qué se fue la plata. Así sabés cómo viene tu consultorio.', CAJA('mes'), ['Entró', 'Salió', 'Te llevaste'])
  ]
};
