/* Historia clínica 2: escribir la evolución y cobrar. */
const { seg, FICHA } = require('./lib');
module.exports = {
  titulo: 'Anotar lo que hiciste y cobrar', subtitulo: 'Evolución clínica · cobro automático · derivaciones',
  cierre: 'Escribís una vez y queda todo', cierreSub: 'Evolución, odontograma y cobro',
  posterEn: 7,
  segmentos: [
    seg('Este es uno de los trucos más útiles de OdontoVoz. Escribís o dictás lo que hiciste, y la aplicación carga el odontograma, la historia clínica y el cobro, todo junto.', FICHA('datos', 2), ['Evolución clínica']),
    seg('Por ejemplo, escribí: op pieza dentaria veinticuatro, mesial y distal. Las abreviaturas las entiende: operatoria es restauración, y las caras, mesial, distal, oclusal, también.', null, [], { muestra: 'Por ejemplo: «op. pd 24(md)». Entiende abreviaturas y caras.',
      antes: async h => { const t = h.page.locator('#noteTxt'); await t.scrollIntoViewIfNeeded(); await h.click(t); await h.page.keyboard.type('op. pd 24(md) y composite pd 16', { delay: 60 }); await h.sleep(800); } }),
    seg('Tocás Agregar a la historia, y aparece la pregunta: quién cobra. Ves cada práctica con su precio, y elegís si la cobrás, a quién, y cómo.', null, ['Cobrar', '¿Quién cobra?'], { muestra: 'Se abre «¿Quién cobra?» con cada práctica y su precio.',
      antes: async h => { await h.click('[data-act="addNote"]'); await h.sleep(1500); } }),
    seg('Si una práctica no corresponde, por ejemplo porque no la hiciste, la sacás con la X, y no se cobra. No hace falta explicar nada.', null, ['✕ Sacar'], { muestra: 'Si no la hiciste: «✕ Sacar», y no se cobra.' }),
    seg('Y cuando derivás al paciente a otro profesional, por ejemplo derivo a endodoncia, la aplicación sabe que eso no se hizo en tu consultorio. No lo cobra, lo deja en azul en el odontograma, y te ofrece armar la derivación.', "App.S.modal=null;App.renderModal()", [], { muestra: '«Derivo a endodoncia…»: no se cobra y te ofrece armar la derivación.' })
  ]
};
