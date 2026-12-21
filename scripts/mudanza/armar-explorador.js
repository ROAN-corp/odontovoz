// Arma el archivo HTML con el botón de favoritos del explorador.  Uso: node scripts/mudanza/armar-explorador.js salida.html
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, 'explorar.js'), 'utf8');
const href = 'javascript:' + encodeURIComponent(code + ';void 0');
fs.writeFileSync(process.argv[2], `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Explorador de mudanza</title>
<style>body{font:17px/1.55 system-ui,sans-serif;max-width:640px;margin:30px auto;padding:0 18px;color:#0f2b2c;background:#f5f9f9}li{margin:12px 0}
.bm{display:inline-block;background:#f6c453;color:#08484b;border:2px dashed #08484b;border-radius:12px;padding:12px 18px;font-weight:800;text-decoration:none;cursor:grab}
.ok{background:#e6f4f3;border-radius:12px;padding:12px 16px}</style></head><body>
<h1>Mudanza: primer paso</h1>
<p class="ok">Este botón <b>solo mira</b> cómo está hecho el sistema. No borra, no cambia y no envía nada. El informe no lleva nombres, DNI ni teléfonos.</p>
<ol>
<li>En Chrome, mostrá la barra de favoritos: <b>Ctrl + Shift + B</b>.</li>
<li>Arrastrá este botón hasta la barra:<br><a class="bm" href="${href.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" onclick="alert('Arrastralo a la barra de favoritos y tocalo adentro de BlipDoc.');return false">🔍 Explorar BlipDoc</a></li>
<li>Andá a la pestaña de BlipDoc (ya con tu sesión abierta) y tocá <b>«🔍 Explorar BlipDoc»</b> en favoritos. Aparece un cuadrito abajo a la derecha.</li>
<li>Recorré, sin guardar ni editar nada:
 <br>• el listado de pacientes, y pasá a la página 2;
 <br>• un paciente: datos, historia clínica, odontograma, archivos, pagos, todo lo que tenga;
 <br>• la agenda: otro día, otra semana y otro profesional.</li>
<li>Tocá <b>«Bajar informe»</b> y adjuntá ese archivo en el chat con Claude.</li>
</ol>
<p>Si en algún momento se recarga la página y el cuadrito desaparece, volvé a tocar el botón: lo anotado no se pierde.</p>
</body></html>`);
console.log('ok', href.length);
