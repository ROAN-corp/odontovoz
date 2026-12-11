/* Primeros pasos 3: hablarle a la app. */
const { seg } = require('./lib');
module.exports = {
  titulo: 'Hablale a OdontoVoz', subtitulo: 'Primeros pasos · comandos de voz para ganar tiempo',
  cierre: 'Hablá y listo', cierreSub: 'Practicá con una frase por día',
  posterEn: 6,
  segmentos: [
    seg('OdontoVoz se maneja con la voz. Eso quiere decir que podés pedirle cosas hablando, con las manos ocupadas, sin tocar la pantalla.', "App.goHome()", ['css:[data-act=voiceToggle], [data-act=handsFree], .mic']),
    seg('Tocás el micrófono y hablás normal, como le hablarías a tu secretaria. Por ejemplo: agendá a Pérez mañana a las diez para una limpieza. La aplicación entiende, agenda, y te lo confirma.', null, [], { muestra: 'Tocá el micrófono y decí, por ejemplo: «Agendá a Pérez mañana a las diez para una limpieza».' }),
    seg('También podés abrir fichas, pasar de pantalla, cargar cobros y anotar la evolución clínica. Decí: abrí la ficha de López. O: anotá en la evolución, control de ortodoncia, cambié el arco.', "App.acts.voiceHelp()", ['Agenda', 'Pacientes'], { muestra: 'Ayuda › Qué puedo decir: la lista de frases que entiende.' }),
    seg('Para el odontograma, dictás como lo harías en voz alta: caries en el treinta y seis, oclusal. Ausente el dieciocho. Y queda marcado en el diagrama, en azul lo que hay que hacer y en rojo lo ya hecho.', "App.openFicha(App.PATS[0].id,'odon')", ['css:#view-ficha .odo, #view-ficha svg'], { pausa: 2500, muestra: 'Odontograma por voz: «Caries en el 36, oclusal». Azul = a realizar, rojo = ya hecho.' }),
    seg('Si la aplicación no entiende bien, probá hablar más despacio o repetir. En Ayuda, en Qué puedo decir, tenés todas las frases. Con la práctica, vas a ver que es mucho más rápido que escribir.', "App.acts.voiceHelp()", [])
  ]
};
