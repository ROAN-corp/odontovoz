/* Historia clínica 4: plan y presupuesto. */
const { seg, FICHA } = require('./lib');
module.exports = {
  titulo: 'Plan de tratamiento y presupuesto', subtitulo: 'Armarlo, mostrar costos y mandarlo en PDF',
  cierre: 'Presupuestos en un minuto', cierreSub: 'Plan en PDF para el paciente',
  posterEn: 6,
  segmentos: [
    seg('El plan de tratamiento es lo que el paciente va a necesitar, con el costo de cada cosa. Está en la ficha, en Plan y presupuesto.', FICHA('plan'), ['Plan de tratamiento']),
    seg('Lo que marcaste en azul en el odontograma pasa solo al plan, con el precio de tu lista de aranceles. No tenés que cargar nada dos veces.', null, ['Plan de tratamiento']),
    seg('Podés elegir si mostrar o no los costos, y si el paciente tiene obra social, se calcula lo que cubre y lo que paga de su bolsillo.', null, ['Mostrar costos'], { muestra: 'Elegí si mostrar costos; con obra social se calcula la cobertura.' }),
    seg('Con el botón PDF bajás el plan armado, con tu membrete, listo para mandar por WhatsApp o imprimir. El paciente lo ve claro y vos cerrás el tratamiento más fácil.', null, ['PDF'], { muestra: 'Botón «PDF»: plan con tu membrete, listo para WhatsApp o imprimir.' }),
    seg('Cuando hacés cada práctica, la tildás como realizada y pasa a la solapa Realizado, y a la cuenta del paciente para cobrarla.', FICHA('hecho'), ['Realizado', 'Falta hacer'])
  ]
};
