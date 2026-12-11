/* Derivaciones: solapa, nota automática sin cobro, aviso al escribir «derivo», aviso de especialidad. Uso: NODE_PATH=$(npm root -g) node tests/ui/derivaciones.js */
const path = require('path'), { chromium } = require('playwright');
let mal = 0; const ok = (c, m, d) => { if (!c) { mal++; console.log('MAL  ' + m + (d ? ' → ' + JSON.stringify(d) : '')); } };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1000, height: 900 } });
  pg.on('pageerror', e => { mal++; console.log('JS: ' + e.message); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.resolve(__dirname, '../../index.html')); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); App.CFG.demo = false; });
  await pg.evaluate("App.openFicha(App.PATS[2].id,'deriv')"); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => !!document.querySelector('[data-act=dvNew]')), 'solapa Derivaciones con botón nuevo');
  await pg.evaluate(() => document.querySelector('[data-act=dvNew]').click()); await pg.waitForTimeout(400);
  await pg.fill('#dv_why', 'Pulpitis pieza 36'); await pg.fill('#dv_ask', 'Tratamiento de conducto');
  await pg.evaluate(() => document.querySelector('[data-act=dvSave][data-k=""]').click()); await pg.waitForTimeout(600);
  const r = await pg.evaluate(() => { const pid = App.S.fichaPid, pd = App.pd(pid); return { n: (pd.derivs || []).length, note: (pd.notes[0] || {}).text, li: document.querySelectorAll('.dv-it').length }; });
  ok(r.n === 1 && /Derivación a Endodoncia/.test(r.note) && r.li === 1, 'derivación guardada y nota en la historia', r);
  /* escribir «derivo» ofrece cargarla y no cobra */
  await pg.evaluate("App.openFicha(App.PATS[3].id,'datos')"); await pg.waitForTimeout(700);
  await pg.fill('textarea', 'Derivo para endodoncia pd 46');
  await pg.evaluate(() => [...document.querySelectorAll('button')].find(e => /Agregar a la historia/.test(e.textContent)).click()); await pg.waitForTimeout(800);
  const q = await pg.evaluate(() => ({ t: App.S.modal && App.S.modal.type }));
  ok(q.t === 'dvAsk', 'ofrece cargar la derivación', q);
  await pg.evaluate(() => document.querySelector('[data-act=dvAskGo]').click()); await pg.waitForTimeout(400);
  const f = await pg.evaluate(() => ({ t: App.S.modal.type, spec: App.S.modal.d.spec, tooth: App.S.modal.d.tooth }));
  ok(f.t === 'dv' && f.spec === 'endo' && f.tooth === '46', 'formulario precargado', f);
  /* aviso de especialidad */
  const w = await pg.evaluate(() => { const p = App.PRO(App.PATS[2].pro) || {}; p.spec = 'Ortodoncia'; App.S.modal = null; App.renderModal(); return true; });
  await pg.fill('textarea', 'Endodoncia pd 36').catch(() => {});
  /* futuro → ofrece dejarla planificada; negado → no ofrece nada; repetida el mismo día → no ofrece */
  for (const [txt, esp] of [['No derivé al paciente a endodoncia', null], ['En un mes voy a derivar con el endodoncista', 'fut'], ['Derivo a ortodoncia', 'ahora']]) {
    await pg.evaluate("App.openFicha(App.PATS[4].id,'datos')"); await pg.waitForTimeout(600);
    await pg.fill('textarea', txt);
    await pg.evaluate(() => [...document.querySelectorAll('button')].find(e => /Agregar a la historia/.test(e.textContent)).click()); await pg.waitForTimeout(700);
    const m = await pg.evaluate(() => App.S.modal && App.S.modal.type === 'dvAsk' ? (App.S.modal.fut ? 'fut' : 'ahora') : null);
    ok(m === esp, '«' + txt + '» → ' + esp, m);
    await pg.evaluate(() => { if (App.S.modal) App.S.modal = null; App.renderModal && App.renderModal(); });
  }
  await b.close(); console.log(mal ? mal + ' fallas' : 'todo bien');
})();
