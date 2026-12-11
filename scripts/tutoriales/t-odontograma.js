/* Historia clínica 3: odontograma. */
const { seg, FICHA } = require('./lib');
module.exports = {
  titulo: 'El odontograma', subtitulo: 'Historia clínica · marcar a mano o dictando',
  cierre: 'Un odontograma claro y rápido', cierreSub: 'Azul: a realizar · Rojo: ya hecho',
  posterEn: 6,
  segmentos: [
    seg('El odontograma es el dibujo de la boca del paciente. Está en la ficha, en la solapa Odontograma. Acá marcás el estado de cada diente y cada cara.', FICHA('odon', 0), ['Odontograma']),
    seg('La regla de colores es simple: en azul, lo que hay que hacer. En rojo, lo que ya está hecho o ya existe. Así, de un vistazo, sabés qué falta y qué se hizo.', null, ['Caries', 'Ausente'], { muestra: 'Azul = a realizar · Rojo = existente o realizado.' }),
    seg('Para marcar a mano, elegís la condición, caries, ausente, corona, endodoncia, y tocás la cara del diente. Podés marcar varias caras seguidas.', null, ['Ya lo tenía', 'Lo hice yo hoy'], { muestra: 'Elegí la condición y tocá el diente o la cara. «Ya lo tenía» o «Lo hice yo hoy».' }),
    seg('O lo dictás. Decí: caries en el treinta y seis, oclusal y distal. Ausente el dieciocho. Corona en el veinticuatro. La aplicación lo entiende y lo marca sola.', null, [], { muestra: 'Por voz: «Caries en el 36, oclusal y distal», «Ausente el 18», «Corona en el 24».' }),
    seg('Y lo que escribís en la evolución también se marca solo. Si anotás obturación del veinticuatro, mesial y distal, el diente aparece pintado. Todo lo cargado queda guardado con fecha en la historia.', FICHA('datos', 0), ['Evolución clínica'])
  ]
};
