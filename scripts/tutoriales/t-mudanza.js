/* Pacientes 2: mudanza desde otro programa. */
const { seg } = require('./lib');
const fut = d => { const x = new Date(Date.now() + d * 864e5); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear(); };
const PAC = 'Apellido;Nombre;DNI;Teléfono;Obra social\nGómez;Laura;30111222;2984111111;OSDE\nPérez;Juan;28999888;2984222222;Particular\nRossi;Marta;22333444;2984333333;PAMI\nSuárez;Diego;35444555;2984444444;Swiss Medical\n';
const TUR = 'Fecha y hora;Paciente;DNI;Odontólogo;Tratamiento\n' + fut(3) + ' 10:30;Gómez Laura;30111222;Vega;Limpieza\n' + fut(4) + ' 11:00;Pérez Juan;28999888;Vega;Control\n' + fut(5) + ' 09:00;Rossi Marta;22333444;Vega;Extracción\n';
module.exports = {
  titulo: 'Traé tus datos de otro programa', subtitulo: 'Mudanza · pacientes, historias clínicas y agenda, sin cargar nada de nuevo',
  cierre: 'Tus datos ya están en OdontoVoz', cierreSub: 'Revisá la agenda y las fichas',
  posterEn: 7,
  segmentos: [
    seg('Si ya usabas otro programa de gestión odontológica, no tenés que cargar todo de nuevo. OdontoVoz trae tus pacientes, tus historias clínicas y tu agenda, desde cualquier sistema. Y es gratis.', "App.goHome()", ['Paciente nuevo']),
    seg('Se hace desde el menú, en Mudanza. Acá te explica las opciones: el asistente de mudanza para la computadora, o un archivo de Excel que te dé tu sistema anterior.', "App.acts.importOpen()", ['Traé tus pacientes', 'Elegir archivo'], { muestra: 'Menú › Mudanza: con el asistente o con un archivo de Excel.' }),
    seg('Si tu programa te deja bajar planillas, bajá una de pacientes, otra de turnos y otra de evoluciones. Podés elegir los tres archivos juntos. También sirve un ZIP con todo adentro, un calendario con extensión punto i c s, o contactos en punto v c f.', null, ['Elegir archivo', 'Planilla modelo'], { muestra: 'Elegí varios archivos juntos: Excel, CSV, ZIP, calendario .ics o contactos .vcf.' }),
    seg('Si no sabés cómo sacar los datos de tu programa, tocá Pedirle los datos por escrito. Te armamos el mensaje para mandarle a tu proveedor. Y si preferís, nos escribís y te ayudamos nosotros, gratis.', null, ['Pedirle los datos por escrito', 'Que nos ayuden (gratis)']),
    seg('Elijo los archivos, y OdontoVoz los lee. Reconoce solo qué es cada columna: apellido, documento, fecha, hora, profesional, motivo. Y te cuenta cuántos pacientes y cuántos turnos encontró.', null, ['Traer', 'turnos'], { muestra: 'Reconoce las columnas solo y te cuenta cuántos pacientes y turnos encontró.',
      antes: async h => { await h.page.setInputFiles('#impFile', [{ name: 'pacientes.csv', mimeType: 'text/csv', buffer: Buffer.from(PAC) }, { name: 'turnos.csv', mimeType: 'text/csv', buffer: Buffer.from(TUR) }]); await h.sleep(2500); } }),
    seg('Revisás, y tocás Traer. Los pacientes repetidos no se duplican, y si hay dos con el mismo nombre y no se sabe de cuál es un turno, no lo adivina: te lo deja en una lista para que lo revises vos. Así nunca se mezclan historias clínicas.', null, ['Traer'], { muestra: 'Los pacientes repetidos no se duplican. Si hay dudas, no adivina: te lo avisa.',
      despues: async h => { await h.click('[data-act="impGo"]').catch(() => {}); await h.sleep(2500); } }),
    seg('Y listo. Los pacientes están en la lista, los turnos en la agenda, y las historias clínicas dentro de cada ficha, marcadas como del sistema anterior. Si necesitás volver a revisar, podés hacerlo después.', "App.S.modal=null;App.renderModal();App.S.tab='pacientes';App.refresh()", ['Pacientes'])
  ]
};
