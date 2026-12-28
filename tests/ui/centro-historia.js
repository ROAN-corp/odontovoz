/* Historia del centro dentro de «Evolución clínica»: dos odontólogos del mismo centro, uno de otro centro, uno pendiente,
   la cuenta del centro que trae 200 notas del sistema anterior, y un usuario socio. El servidor se simula con las mismas reglas
   que el real (las reales se prueban en tests/sql/probar.sh).   Uso: node tests/ui/centro-historia.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const DNI = '28111222';
const srv = {
  owners: { ownA: 'A', ownB: 'B' }, links: { a1: ['A', 'activo'], a2: ['A', 'activo'], b1: ['B', 'activo'], pe: ['A', 'pendiente'] }, hc: { A: [], B: [] }, cons: { A: {}, B: {} }, calls: [],
  of(u) { return this.owners[u] || (this.links[u] && this.links[u][1] === 'activo' ? this.links[u][0] : null); },
  rpc(u, fn, b) {
    this.calls.push(u + ' ' + fn); const c = this.of(u);
    if (fn === 'ov_center_me') return this.owners[u] ? { center: { code: 'CODE000' + c, name: 'Centro ' + c, links: [] }, link: null } : this.links[u] ? { center: null, link: { center: 'x', name: 'Centro ' + this.links[u][0], room: '1', status: this.links[u][1], code: 'CODE000' + this.links[u][0] } } : { center: null, link: null };
    if (fn === 'ov_chc_add') { if (!c) return 0; let n = 0; b.p_list.slice(0, 100).forEach(x => { if (!this.hc[c].some(h => h.dni === b.p_dni && h.id === x.id)) { this.hc[c].push(Object.assign({ dni: b.p_dni, author: u }, x)); n++; } }); return n; }
    if (fn === 'ov_chc_list') { if (!c) return { ok: false }; const cons = !!this.cons[c][b.p_dni]; return { ok: true, cons, entries: this.hc[c].filter(h => h.dni === b.p_dni && (h.author === u || cons)).map(h => ({ id: h.id, date: h.date, at: h.date + 'T12:00:00Z', kind: h.kind, text: h.text, ref: h.ref, name: h.name, mat: h.mat, room: h.room, mine: h.author === u })).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0)) }; }
    if (fn === 'ov_cpat_consent') { if (!c) return false; this.cons[c][b.p_dni] = true; return true; }
    if (fn === 'ov_cpat_put') return c ? b.p_list.length : 0;
    if (fn === 'ov_cpat_list' || fn === 'ov_cpat_search') return [];
    return null;
  }
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const open = async u => {
    const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(u + ': ' + e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1500);
    await pg.exposeFunction('__srv', (fn, body) => srv.rpc(u, fn, body));
    await pg.evaluate(async uid => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.cloud.session = { user: { id: uid }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = uid; A.cloud.lic = { centro: uid.indexOf('own') === 0, contact_phone: '2984000000' }; localStorage.setItem('odontovoz.centroLink', '1'); A.cloud.api = (p, op) => window.__srv(p.split('/rpc/')[1], op && op.body); await A.centroLoad(); A.refresh(); }, u); await pg.waitForTimeout(2500);
    return pg;
  };
  const patient = pg => pg.evaluate(dni => { const A = window.App, p = A.addPatient({ first: 'Rosa', last: 'Prueba', dni }); return p.id; }, DNI);
  const note = (pg, pid, n) => pg.evaluate(async ([pid, n]) => { const A = window.App, pd = A.pd(pid); pd.notes = pd.notes || []; pd.notes.unshift({ id: n.id, date: n.date, text: n.text, pro: A.PAT(pid).pro }); A.touchPd(pid); await A.ctrPublish(true); }, [pid, n]);
  const ficha = async (pg, pid) => { await pg.evaluate(() => { const A = window.App; A.S.modal = null; A.renderModal(); }); await pg.waitForTimeout(400); await pg.evaluate(pid => { const A = window.App; A.S.fichaPid = pid; A.S.tab = 'ficha'; A.S.fichaTab = 'datos'; A.refresh(); }, pid); await pg.waitForTimeout(900); };
  const txt = pg => pg.evaluate(() => (document.querySelector('#evList') ? document.querySelector('#evList').closest('section').innerText : '').replace(/\s+/g, ' '));
  const rows = pg => pg.$$eval('#evList li.ev-n', l => l.map(x => ({ t: x.querySelector('.ev-txt').textContent, m: x.querySelector('.meta').textContent, ajena: x.classList.contains('ev-ajena'), acts: [...x.querySelectorAll('.ev-acts button')].map(k => k.textContent) })));

  /* 1) la cuenta del centro trae 200 evoluciones del sistema anterior, con su columna «Profesional» */
  const own = await open('ownA');
  await own.evaluate(() => { const A = window.App; A.PROS.splice(0, A.PROS.length, { id: 'pr1', name: 'Profesional', short: 'Profesional', blank: false, sched: {} }); });
  let csv = 'Fecha;Paciente;DNI;Profesional;Evolución\n';
  for (let i = 0; i < 200; i++) { const d = new Date(Date.UTC(2024, 0, 1 + i * 3)), f = String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); csv += f + ';Prueba, Rosa;' + DNI + ';' + (i === 0 ? '' : i % 2 ? 'Dra. Uno' : 'Dr. Dos') + ';Registro viejo número ' + i + (i === 7 ? ' con amoxicilina' : '') + '\n'; }
  await own.evaluate(() => window.App.acts.importOpen()); await own.waitForSelector('#impFile', { state: 'attached' }); await own.setInputFiles('#impFile', { name: 'evoluciones.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await own.waitForSelector('[data-act="impGo"]', { timeout: 8000 }); await own.click('[data-act="impGo"]'); await own.waitForTimeout(1500);
  const imp = await own.evaluate(async dni => { const A = window.App, p = A.PATS.filter(x => String(x.dni) === dni)[0], N = A.pd(p.id).notes; await A.ctrPublish(true); return { n: N.length, uno: N.filter(x => x.autor === 'Dra. Uno').length, sin: N.filter(x => !x.autor).length, pid: p.id }; }, DNI);
  ok('la mudanza guarda el autor de la columna «Profesional»', imp.n === 200 && imp.uno === 100 && imp.sin === 1, JSON.stringify(imp));
  ok('las 200 se publican al centro con su autor (y sin matrícula ajena)', srv.hc.A.length === 200 && srv.hc.A.filter(h => h.name === 'Dra. Uno').length === 100 && srv.hc.A.every(h => h.mat === '') && srv.hc.A.filter(h => h.name === '').length === 1, srv.hc.A.length);
  await ficha(own, imp.pid);
  let L = await rows(own); ok('en la cuenta del centro, las importadas muestran su autor', L.length === 30 && L.some(x => /Dra\. Uno/.test(x.m)) && L.some(x => /Dr\. Dos/.test(x.m)), L.length);

  /* 2) odontólogo dos del mismo centro carga lo suyo */
  const a2 = await open('a2'), p2 = await patient(a2);
  await note(a2, p2, { id: 'a2n', date: '2024-03-10', text: 'Control del odontólogo dos' });

  /* 3) odontólogo uno: antes y después del consentimiento */
  const a1 = await open('a1'), p1 = await patient(a1);
  await note(a1, p1, { id: 'a1n', date: '2024-06-15', text: 'Nota propia del odontólogo uno' });
  await ficha(a1, p1); let s = await txt(a1); L = await rows(a1);
  ok('sin consentimiento: ve solo lo suyo y el aviso', L.length === 1 && !L[0].ajena && /todavía no aceptó compartir/.test(s), s.slice(0, 200));
  await a1.click('#evList [data-act="ctrCons"]'); await a1.waitForTimeout(900); s = await txt(a1); L = await rows(a1);
  ok('con consentimiento: aparecen juntas, 202 notas, 201 del centro', /202 notas · 201 del centro/.test(s), s.slice(0, 160));
  ok('«Ver más notas» cuenta las del centro', L.length === 30 && /quedan 172/.test(s), L.length);
  const dates = () => a1.$$eval('#evList li.ev-n .meta span:first-child', l => l.map(x => x.textContent.split('/').reverse().join('')));
  for (let i = 0; i < 8; i++) { const m = await a1.$('#evList [data-act="evMore"]'); if (!m) break; await m.click(); await a1.waitForTimeout(80); }
  L = await rows(a1); const d = await dates();
  ok('están todas, sin repetir, ordenadas por fecha', L.length === 202 && new Set(L.map(x => x.t)).size === 202 && d.every((x, i) => !i || d[i - 1] >= x), L.length);
  ok('las ajenas son de solo lectura', L.filter(x => x.ajena).length === 201 && L.filter(x => x.ajena).every(x => x.acts.every(t => /Copiar|Ver completa|Ver menos/.test(t))));
  ok('la propia conserva sus botones', L.filter(x => !x.ajena)[0].acts.some(t => /Borrar|Anular/.test(t)) && L.filter(x => !x.ajena)[0].acts.some(t => /Editar/.test(t)), JSON.stringify(L.filter(x => !x.ajena)[0]));
  ok('la importada sin profesional se muestra como «Sistema anterior»', L.some(x => /del centro · Sistema anterior/.test(x.m) && /número 0$/.test(x.t)));
  const quieto = await a1.evaluate(() => new Promise(res => { let n = 0; const o = new MutationObserver(l => { n += l.length; }); setTimeout(() => { o.observe(document.querySelector('#view-ficha'), { childList: true, subtree: true }); setTimeout(() => { o.disconnect(); res(n); }, 1200); }, 800); }));
  ok('la ficha no se queda redibujando sola', quieto < 5, quieto);
  ok('lo del centro NO se copia a la ficha', (await a1.evaluate(pid => window.App.pd(pid).notes.length, p1)) === 1);
  await a1.fill('#evQ', 'amoxicilina'); await a1.waitForTimeout(400); L = await rows(a1);
  ok('el buscador encuentra las del centro', L.length === 1 && /amoxicilina/.test(L[0].t), L.length);
  await a1.fill('#evQ', ''); await a1.waitForTimeout(300);
  const opts = await a1.$$eval('[data-chg="evPro"] option', l => l.map(o => [o.value, o.textContent]));
  ok('el filtro por profesional incluye a los del centro', opts.some(o => o[1] === 'Dra. Uno') && opts.some(o => o[1] === 'Dr. Dos'), JSON.stringify(opts));
  await a1.selectOption('[data-chg="evPro"]', 'a:Dra. Uno'); await a1.waitForTimeout(300); s = await txt(a1);
  ok('filtra por el autor', /100 notas encontradas/.test(s), s.slice(0, 160));
  await a1.selectOption('[data-chg="evPro"]', ''); await a1.fill('[data-chg="evFrom"]', '2024-06-01'); await a1.fill('[data-chg="evTo"]', '2024-06-30'); await a1.waitForTimeout(300); L = await rows(a1);
  ok('filtra por fecha, propias y del centro juntas', L.length > 5 && L.some(x => !x.ajena) && L.some(x => x.ajena) && (await dates()).every(x => x.slice(0, 6) === '202406'), L.length);
  await a1.evaluate(() => window.App.acts.evClear()); await a1.waitForTimeout(500);

  /* 4) una anulación del autor se respeta */
  await a2.evaluate(async pid => { const A = window.App; A.pd(pid).notes[0].void = { date: A.today(), why: 'paciente equivocado' }; A.touchPd(pid); await A.ctrPublish(); }, p2);
  await a1.evaluate(pid => window.App.acts.ctrRetry({ getAttribute: () => pid }), p1); await a1.waitForTimeout(700); s = await txt(a1);
  ok('la que su autor anuló queda oculta', /201 notas · 200 del centro/.test(s) && /Mostrar anuladas \(1\)/.test(s), s.slice(0, 220));

  /* 5) otro centro y pendiente: nada */
  const b1 = await open('b1'), pb = await patient(b1); await ficha(b1, pb);
  await b1.evaluate(() => { const x = document.querySelector('#evList [data-act="ctrCons"]'); if (x) x.click(); }); await b1.waitForTimeout(800); L = await rows(b1); s = await txt(b1);
  ok('un odontólogo de otro centro no ve nada, ni aceptando en el suyo', !L.length && !/Registro viejo|odontólogo uno|odontólogo dos/.test(s), s.slice(0, 160));
  const pe = await open('pe'), pp = await patient(pe); await ficha(pe, pp); s = await txt(pe);
  ok('uno pendiente de aprobación no ve nada', !/Registro viejo|del centro/.test(s) && !srv.calls.includes('pe ov_chc_list'), s.slice(0, 160));
  srv.links.a1 = ['A', 'baja']; await a1.evaluate(async pid => { const A = window.App; await A.centroLoad(); A.refresh(); }, p1); await a1.waitForTimeout(700); L = await rows(a1);
  ok('dado de baja, deja de verlas', L.length === 1 && !L[0].ajena, L.length);

  /* 6) un socio de la cuenta del centro no «pierde» envíos, y el repaso recupera lo que falte */
  const soc = await own.evaluate(async pid => { const A = window.App, m = A.memberRaw; A.memberRaw = () => ({ socio: true, role: 'admin' }); A.pd(pid).notes.unshift({ id: 'soc1', date: '2026-01-02', text: 'Cargada por el socio', pro: 'pr1' }); const r = await A.ctrPublish(true); const mark = A.pd(pid).notes[0].ctrPub || 0; A.memberRaw = m; return { r, mark }; }, imp.pid);
  ok('con un usuario socio no se marca como enviada (la manda el titular)', soc.r === false && soc.mark === 0, JSON.stringify(soc));
  srv.hc.A = srv.hc.A.filter(h => !/número 1\d$/.test(h.text));        /* como si se hubieran perdido 10 */
  const antes = srv.hc.A.length, res = await own.evaluate(async () => { const A = window.App; await A.acts.ctrResend(); return A.ctrLast; });
  ok('«Revisar que esté todo enviado» manda solo lo que faltaba', res.added === 11 && srv.hc.A.length === antes + 11, JSON.stringify(res));

  /* 7) odontograma: lo que otro odontólogo trajo del sistema anterior también se puede pasar (1.161) */
  await note(own, await own.evaluate(dni => window.App.PATS.filter(x => String(x.dni) === dni)[0].id, DNI), { id: 'vieja-odon', date: '2026-01-05', text: '[Sistema anterior] obturación oclusal 16' });
  await ficha(a2, p2); await a2.evaluate(pid => window.App.openFicha(pid, 'odon', {}), p2); await a2.waitForTimeout(600); await a2.evaluate(pid => window.App.acts.ctrRetry({ getAttribute: () => pid }), p2); await a2.waitForTimeout(1500);
  const bn = await a2.evaluate(() => { const x = document.querySelector('#view-ficha .ev-bnr'); return x ? x.textContent : ''; });
  ok('en la ficha del otro odontólogo aparece «Ver y pasar»', /Ver y pasar/.test(bn), bn);
  const od = await a2.evaluate(async pid => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); const btn = document.querySelector('#view-ficha .ev-bnr button'); if (!btn) return null; btn.click(); await w(400); document.querySelector('[data-act="evoOneGo"]').click(); await w(900); const pd = A.pd(pid); return { done: (pd.odonCtr || []).length, odon: JSON.stringify(pd), left: A.ctrImported(pid).length, banner: !!document.querySelector('#view-ficha .ev-bnr'), notes: pd.notes.length }; }, p2);
  ok('marca el odontograma, no copia notas y no vuelve a ofrecerlo', !!od && od.done > 0 && od.left === 0 && !od.banner && /obturacion/.test(od.odon), JSON.stringify(od && { done: od.done, left: od.left, banner: od.banner }));

  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
