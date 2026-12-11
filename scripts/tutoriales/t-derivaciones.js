/* Historia clínica 5: derivaciones. */
const { seg, FICHA } = require('./lib');
module.exports = {
  titulo: 'Derivar a un paciente', subtitulo: 'Interconsultas y derivaciones a otros profesionales, con PDF',
  cierre: 'Derivaciones prolijas', cierreSub: 'Queda en la historia clínica',
  posterEn: 6,
  segmentos: [
    seg('Cuando tenés que derivar a un paciente a otro profesional, por ejemplo a un endodoncista, a un ortodoncista, o a un cardiólogo, usás la solapa Derivaciones, en la ficha del paciente.', FICHA('deriv', 2), ['Derivaciones']),
    seg('Tocás Nueva derivación. Elegís la especialidad, odontológica o médica, el tipo, el profesional al que va, las piezas y el motivo. Y escribís qué le pedís.', null, [], { muestra: 'Nueva derivación: especialidad, tipo, a quién va, piezas, motivo y qué se solicita.',
      antes: async h => { await h.click('[data-act="dvNew"]'); await h.sleep(1500); await h.ev(() => { const m = window.App.S.modal; if (m && m.d) { m.d.why = 'Pulpitis irreversible pieza 36'; m.d.ask = 'Tratamiento de conducto'; m.d.tooth = '36'; window.App.renderModal(); } }); await h.sleep(1200); } }),
    seg('Guardás, y la derivación queda anotada en la historia clínica. Importante: lo que derivás no se cobra.', null, ['Guardar'], { muestra: 'Se guarda en la historia clínica. Lo derivado no se cobra.', despues: async h => { await h.click('[data-act="dvSave"][data-k=""]').catch(() => {}); await h.sleep(1800); } }),
    seg('Después la mandás en PDF, con tu sello y tu firma, o por WhatsApp. También anotás el estado, pendiente, enviada o atendida, y la respuesta del colega cuando te la manda.', "App.S.modal=null;App.renderModal();App.S.fichaTab='deriv';App.refresh()", ['PDF', 'WhatsApp'], { muestra: 'Mandala en PDF (con sello y firma) o por WhatsApp. Seguí el estado hasta que te respondan.' }),
    seg('Y si en la evolución escribís derivo, la aplicación te pregunta si querés armar la derivación. Te ahorra el trabajo.', null, [], { muestra: 'Si escribís «derivo…» en la evolución, te ofrece armar la derivación.' })
  ]
};
