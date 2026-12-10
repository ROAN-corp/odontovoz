/* Genera docs/manual/OdontoVoz-Manual.pdf desde scripts/manual/cap/*.md
   Uso: NODE_PATH=$(npm root -g) node scripts/manual/generar.js */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const dir = path.join(__dirname, 'cap');
const VER = (fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8').match(/"version":\s*"([^"]+)"/) || [])[1] || '';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/«([^»]+)»/g, '«$1»');
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const toc = []; let body = '';
fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort().forEach((f, ci) => {
  const lines = fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
  let list = null, para = [];
  const flushP = () => { if (para.length) { body += '<p>' + inl(para.join(' ')) + '</p>'; para = []; } };
  const flushL = () => { if (list) { body += '</' + list + '>'; list = null; } };
  let sub = [];
  lines.forEach(l => {
    let m;
    if ((m = l.match(/^# (.+)/))) { flushP(); flushL(); const id = 'c' + (ci + 1); toc.push({ n: ci + 1, t: m[1], id, subs: [] }); sub = toc[toc.length - 1].subs; body += `<h1 id="${id}"><span class="num">Capítulo ${ci + 1}</span>${inl(m[1])}</h1>`; }
    else if ((m = l.match(/^## (.+)/))) { flushP(); flushL(); const id = `c${ci + 1}-${slug(m[1])}`; sub.push({ t: m[1], id }); body += `<h2 id="${id}">${inl(m[1])}</h2>`; }
    else if (l.trim() === '[[indice]]') { flushP(); flushL(); body += '<p class="vol"><a href="#indice">↑ Volver al índice</a></p>'; }
    else if ((m = l.match(/^> (.+)/))) { flushP(); flushL(); const t = m[1]; const k = /^\*\*Ojo/.test(t) ? 'ojo' : 'tip'; body += `<div class="nota ${k}">${inl(t)}</div>`; }
    else if ((m = l.match(/^- (.+)/))) { flushP(); if (list !== 'ul') { flushL(); list = 'ul'; body += '<ul>'; } body += '<li>' + inl(m[1]) + '</li>'; }
    else if ((m = l.match(/^\d+\. (.+)/))) { flushP(); if (list !== 'ol') { flushL(); list = 'ol'; body += '<ol>'; } body += '<li>' + inl(m[1]) + '</li>'; }
    else if (!l.trim()) { flushP(); flushL(); }
    else para.push(l.trim());
  });
  flushP(); flushL();
});
const tocHtml = toc.map(c => `<div class="tc"><a href="#${c.id}"><b>${c.n}.</b> ${inl(c.t)}</a><div class="ts">${c.subs.map(s => `<a href="#${s.id}">${inl(s.t)}</a>`).join('')}</div></div>`).join('');
const css = `
@page{size:A4;margin:20mm 18mm 22mm}
*{box-sizing:border-box}
body{font-family:'Inter','Helvetica Neue',Arial,sans-serif;color:#1d2733;font-size:11pt;line-height:1.55}
a{color:#0a6a8a;text-decoration:none}
.portada{height:250mm;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;page-break-after:always;padding-left:6mm;border-left:10px solid #0a6a8a}
.portada h1{font-size:46pt;margin:0;color:#0a6a8a;letter-spacing:-1px;border:0;page-break-before:auto}
.portada .sub{font-size:20pt;margin:8px 0 40px;color:#1d2733}
.portada p{margin:3px 0;color:#53606d;font-size:12pt}
h1{font-size:26pt;color:#0a6a8a;margin:0 0 14px;padding-bottom:8px;border-bottom:3px solid #0a6a8a;page-break-before:always}
h1 .num{display:block;font-size:11pt;letter-spacing:2px;text-transform:uppercase;color:#53606d;margin-bottom:4px}
h2{font-size:15pt;margin:22px 0 6px;color:#12384a;page-break-after:avoid}
p{margin:0 0 8px}
ul,ol{margin:0 0 10px;padding-left:22px}li{margin-bottom:3px}
.nota{border-left:4px solid #0a6a8a;background:#eaf4f8;padding:8px 12px;margin:10px 0;border-radius:0 6px 6px 0;page-break-inside:avoid}
.nota.ojo{border-color:#c77d00;background:#fff4e0}
.vol{margin-top:18px;font-size:9.5pt}
.indice h1{page-break-before:always}
.tc{margin-bottom:10px;page-break-inside:avoid}
.tc>a{font-size:12.5pt;color:#12384a}
.ts{display:flex;flex-wrap:wrap;gap:2px 14px;margin:2px 0 0 18px;font-size:9.5pt}
`;
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>OdontoVoz · Manual de uso</title><style>${css}</style></head><body>
<div class="portada"><h1>OdontoVoz</h1><div class="sub">Manual de uso completo</div><p>Gestión odontológica manejada por voz</p><p>Versión ${VER} · ${new Date().toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })}</p><p>ROAN corp · odontovoz.com.ar · somosroan@gmail.com</p></div>
<div class="indice" id="indice"><h1 style="page-break-before:auto"><span class="num">Contenido</span>Índice</h1><p>Tocá cualquier título para ir directo a esa parte.</p>${tocHtml}</div>
${body}</body></html>`;
(async () => {
  const out = path.join(__dirname, '../../docs/manual'); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'manual.html'), html);
  const b = await chromium.launch(); const pg = await b.newPage();
  await pg.setContent(html, { waitUntil: 'load' });
  await pg.pdf({ path: path.join(out, 'OdontoVoz-Manual.pdf'), format: 'A4', printBackground: true, outline: true, tagged: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#777">OdontoVoz · Manual de uso · página <span class="pageNumber"></span> de <span class="totalPages"></span></div>',
    margin: { top: '20mm', bottom: '22mm', left: '18mm', right: '18mm' } });
  await b.close(); fs.unlinkSync(path.join(out, 'manual.html'));
  console.log('listo', toc.length, 'capítulos');
})();
