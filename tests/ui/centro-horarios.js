/* Agenda del centro: cada día solo se ven los odontólogos que atienden ese día; Agenda va primero y lo de administrar está en Configuración.   Uso: node tests/ui/centro-horarios.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  let put = null; await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_put') { put = body; return 1; }
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') {
      const days = {}, d = body.p_from, dw = new Date(d + 'T12:00:00').getDay();
      /* Ana atiende todos los días 9–13; Beto publica horarios pero no atiende este día; Carla no publica horarios (versión vieja) */
      days[d] = [{ m: 'hA', i: '~h0', t: 540, d: 240, n: '', w: '45', s: 'horario' }, { m: 'hB', i: '~h', t: 0, d: 0, n: '', w: '', s: 'horario' }, { m: 'hA', i: 'ap1', t: 600, d: 30, n: 'Paciente Uno', w: 'Control', s: 'confirmado' }];
      return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'hA', name: 'Dra Ana', room: '1' }, { m: 'hB', name: 'Dr Beto', room: '2' }, { m: 'hC', name: 'Dra Carla', room: '3' }], days }; }
    if (fn === 'ov_cag_acts_list') return [];
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {}; A.cloud.pulled = Date.now();      /* con la cuenta ya bajada, como en la app */
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.isSolo = () => true;
    A.acts.cagOpen(); await w(900);
    const heads = () => [...document.querySelectorAll('.cag-gw .gcol .gh b')].map(x => x.textContent);
    const tabs = [...document.querySelectorAll('#view-ctrpan .cag-seg')[0].querySelectorAll('button')].map(x => x.textContent);
    o.primero = tabs[0]; o.tabs = tabs.join('|'); o.cols = heads().join('|');
    o.sinBeto = heads().indexOf('Dr Beto') < 0 && heads().indexOf('Dra Ana') >= 0 && heads().indexOf('Dra Carla') >= 0;
    o.sinMarcaComoTurno = !/horario/i.test(q('.cag-gw').innerText) && /1 turnos|1 turno/.test(q('.cag-gw').innerText);
    o.sombra = !!q('.cag-gw .cag-off');
    A.acts.cagNewCol({ getAttribute: a => (a === 'data-k' ? 'l:hA' : A.add(A.today(), 0)) }); await w(400);
    o.du = (q('#cg_du') || {}).value; A.S.modal = null; A.renderModal(); await w(200);
    document.querySelector('[data-act="cagTab"][data-t="inicio"]').click(); await w(300);
    o.conf = !!q('.cag-sub') && /Odontólogos/.test(q('.cag-sub').innerText) && /Invitaciones/.test(q('.cag-sub').innerText) && /Datos del centro/.test(q('.cag-sub').innerText);
    return o;
  });
  /* lo que publica el odontólogo vinculado: sus horarios del centro como marcas, y «no atiende» los demás días */
  const pub = await pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), pr = A.PROS[0];
    A.centroLink = () => ({ status: 'activo' }); A.centroOn = () => false; A.centroLocId = () => 'locX'; A.myProId = () => pr.id;
    pr.sched = { '1': [[540, 780, 'locX'], [900, 1080, 'locX']], '3': [[600, 700, 'otro']] };
    await A.cagPublish(true); await w(200); return A.today();
  });
  let mk = {}; Object.keys((put && put.p_days) || {}).forEach(d => { mk[d] = (put.p_days[d] || []).filter(x => x.s === 'horario').map(x => x.t + '-' + (x.t + x.d)).join(','); });
  const dd = Object.keys(mk).sort(), lun = dd.filter(d => new Date(d + 'T12:00:00').getDay() === 1)[0], mie = dd.filter(d => new Date(d + 'T12:00:00').getDay() === 3)[0];
  const pubOk = !!lun && mk[lun] === '540-780,900-1080' && !!mie && mk[mie] === '0-0';
  console.log((pubOk ? '  ok  ' : ' MAL  ') + 'el odontólogo publica sus horarios del centro', JSON.stringify({ lun: mk[lun], mie: mk[mie] }));
  /* 1.162: cada cuánto son los turnos */
  const sl = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.cagHrs(); await w(300); const s = document.querySelector('#cgSlot'); if (!s) return null; s.value = '45'; document.querySelector('[data-act="cagHrsSave"]').click(); await w(300); await A.cagPublish(true); await w(200); return A.PROS[0].slot; });
  const sent = Object.keys((put && put.p_days) || {}).some(d => put.p_days[d].some(x => x.s === 'horario' && x.w === '45'));
  console.log((sl === 45 && sent ? '  ok  ' : ' MAL  ') + 'la duración de los turnos se elige en los horarios del centro y viaja', JSON.stringify({ sl, sent }));
  const good = sl === 45 && sent && pubOk && r.primero === 'Agenda' && r.sinBeto && r.sinMarcaComoTurno && r.sombra && r.du === '45' && r.conf && !/Odontólogos|Invitaciones/.test(r.tabs) && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'agenda del centro: primero la agenda, solo quienes atienden ese día', JSON.stringify(r), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
