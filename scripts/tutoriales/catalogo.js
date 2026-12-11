/* Arma las dos listas de tutoriales (web y app) desde catalogo.json.  Uso: node scripts/tutoriales/catalogo.js
   - src/app180.js: lista por categorías dentro de la app (después correr node scripts/inline-src.js)
   - sitio/tutoriales/index.html: la sección de videos entre las marcas <!--TUTS--> */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const R = path.resolve(__dirname, '../..'), cat = JSON.parse(fs.readFileSync(path.join(__dirname, 'catalogo.json'), 'utf8'));
const exists = f => fs.existsSync(path.join(R, 'sitio/video', f));
/* solo los que ya tienen video; los demás no se muestran todavía */
const lista = cat.map(c => Object.assign({}, c, { items: c.items.filter(i => exists((i.file || 'tut-' + i.id) + '.mp4')) })).filter(c => c.items.length);
const dur = f => { try { const s = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(R, 'sitio/video', f + '.mp4')]).toString()); const m = Math.max(1, Math.round(s / 60)); return m + ' min'; } catch (e) { return ''; } };
lista.forEach(c => c.items.forEach(i => { i.dur = dur(i.file || 'tut-' + i.id); }));
fs.writeFileSync(path.join(R, 'src/app180.js'), fs.readFileSync(path.join(__dirname, 'app180.tpl.js'), 'utf8').replace('/*CATALOGO*/[]', JSON.stringify(lista.map(c => ({ cat: c.cat, titulo: c.titulo, desc: c.desc, items: c.items.map(i => ({ id: i.id, file: i.file, poster: i.poster, titulo: i.titulo, desc: i.desc })) })))));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const nav = '<nav class="tut-cats" aria-label="Categorías de tutoriales">' + lista.map(c => '<a href="#cat-' + c.cat + '">' + esc(c.titulo) + '</a>').join('') + '</nav>';
const html = nav + lista.map(c => '<div class="tut-cat" id="cat-' + c.cat + '"><h3>' + esc(c.titulo) + '</h3><p class="lede">' + esc(c.desc) + '</p><div class="tut-wide-list">' + c.items.map(i => { const f = i.file || 'tut-' + i.id, p = i.poster || 'poster-tut-' + i.id;
  return '<figure class="tut-w" id="' + i.id + '">' + (i.badge ? '<span class="tut-badge">' + esc(i.badge) + '</span>' : '') + '<video src="/video/' + f + '.mp4" poster="/video/' + p + '.jpg" playsinline controls preload="none" aria-label="Tutorial: ' + esc(i.titulo) + '"></video><figcaption><b>' + esc(i.titulo) + '</b>' + (i.dur ? ' <span class="tut-dur">· ' + i.dur + '</span>' : '') + '<br>' + esc(i.desc) + '</figcaption></figure>'; }).join('') + '</div></div>').join('');
const pg = path.join(R, 'sitio/tutoriales/index.html'); let t = fs.readFileSync(pg, 'utf8');
if (t.indexOf('<!--TUTS-->') < 0) t = t.replace(/(<div class="tut-wide-list">)[\s\S]*?(<\/div>\s*<\/div>\s*<\/section>)/, '<!--TUTS--><!--/TUTS-->$2');
t = t.replace(/<!--TUTS-->[\s\S]*<!--\/TUTS-->/, '<!--TUTS-->' + html + '<!--/TUTS-->');
fs.writeFileSync(pg, t); console.log('Listo:', lista.map(c => c.cat + ' ' + c.items.length).join(', '));
