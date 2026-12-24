/* 1.147: mover dos veces en la agenda del centro, quién dio/movió cada turno, recordatorios compartidos y acceso de la secretaría.
   1.148: la secretaría trae de entrada Centro en red y SalaVoz completos.
   Datos inventados. Uso: node tests/ui/centro-registro.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), INDEX = process.env.INDEX || path.join(ROOT, 'index.html');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1500, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  let claim = [], pend = []; const saved = []; const acts = [], rems = [], log = [{ at: '2026-12-15T13:53:00', who: 'Abril Prueba', act: 'dado', data: {} }]; let sql = true;
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_act') { acts.push({ p: body, m: 'hA', appt: String(body.p_appt), act: body.p_act, data: body.p_data, status: 'pendiente' }); log.push({ at: '2026-12-16T10:02:00', who: 'Carla Prueba', act: body.p_act, data: body.p_data }); return 'x'; }
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_sala_cfg_save') { saved.push(body.p_sala); return true; }
    if (fn === 'ov_sala_dev_list' || fn === 'ov_sala_dev_codes') return [];
    if (fn === 'ov_sala_boss') return 'due';
    if (fn === 'ov_sala_limits') return { tot: 1, tv: 1 };
    if (fn === 'ov_booking_claim') { const r = claim; claim = []; return r; }
    if (fn === 'ov_cag_acts_pending') { const r = pend; pend = []; return r; }
    if (fn === 'ov_cag_list') { const d = body.p_from; return { ok: true, code: 'CT', name: 'C', dentists: [{ m: 'hA', name: 'Dr A', room: '1' }, { m: 'hB', name: 'Dr B', room: '2' }], days: { [d]: [
      { m: 'hA', i: 'a1', t: 600, d: 30, n: 'Uno Inventado', w: 'Control', s: 'pendiente', p: '1155550001' },
      { m: 'hA', i: 'OV-AAAA', t: 660, d: 60, n: 'Dos Inventado', w: '', s: 'pedido' },
      { m: 'hA', i: 'a3', t: 780, d: 45, n: 'Tres Inventado', w: 'Obturar', s: 'pendiente', p: '1155550003' },
      { m: 'hA', i: 'a4', t: 795, d: 45, n: 'Cuatro Inventado Con Nombre Larguísimo', w: 'Poste', s: 'pendiente', p: '1155550004' },
      { m: 'hB', i: 'b1', t: 600, d: 15, n: 'Cinco Inventado', w: 'Control', s: 'pendiente', p: '1155550005' }] } }; }
    if (fn === 'ov_cag_acts_list') return acts.slice().reverse().map(a => ({ m: a.m, appt: a.appt, act: a.act, data: a.data, status: a.status, note: '' }));
    if (fn === 'ov_cag_log_add') { rems.push({ m: body.p_h, appt: body.p_appt, date: body.p_data.date, n: body.p_data.n, who: 'Sofi Prueba', at: '2026-12-16T11:00:00' }); return true; }
    if (fn === 'ov_cag_rem_list') { if (!sql) throw new Error('Could not find the function'); return rems; }
    if (fn === 'ov_cag_log_list') { if (!sql) throw new Error('Could not find the function public.ov_cag_log_list'); return body.p_appt === 'a1' ? log : []; }
    return null; });
  await pg.goto('file://' + INDEX); await pg.waitForTimeout(1800);
  await pg.evaluate(async () => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1], o && o.body); A.waOpen = () => {}; A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro Prueba', links: [] } }); A.isSolo = () => true; A.acts.cagOpen(); await w(900); });

  /* ---------- 1) arrastrar, y volver a arrastrar lo ya movido ---------- */
  const card = n => pg.evaluate(n => { const x = [...document.querySelectorAll('.cag-gw .blk')].find(e => e.textContent.includes(n)); if (!x) return null; const g = x.querySelector('.cag-grip'), r = g && g.getBoundingClientRect(); return { txt: x.textContent, grip: !!g, x: r && r.left + r.width / 2, y: r && r.top + r.height / 2 }; }, n);
  const drag = async (n, slots) => { const c = await card(n); if (!c || !c.grip) return false; await pg.mouse.move(c.x, c.y); await pg.mouse.down(); await pg.mouse.move(c.x, c.y + slots * 28, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(700); return true; };
  await drag('Uno Inventado', 2);
  let c = await card('Uno Inventado');
  ok(acts.length === 1 && acts[0].data.start === '630', 'arrastrar manda el pedido a las 10:30', acts.map(a => a.data));
  ok(c.grip && /10:30/.test(c.txt) && /Pedido enviado/.test(c.txt), 'el turno ya movido sigue teniendo ⠿ y se ve a la hora nueva', c);
  await drag('Uno Inventado', 2);
  ok(acts.length === 2 && acts[1].data.start === '660', 'se puede volver a mover (11:00)', acts.map(a => a.data));
  ok((await card('Dos Inventado')).grip, 'un turno recién dado (todavía sin bajar) también se puede arrastrar');
  const over = await pg.evaluate(() => [...document.querySelectorAll('.cag-gw .blk')].filter(x => { const g = x.querySelector('.cag-grip'), w = x.querySelector('.wab'); if (!g || !w) return false; const a = g.getBoundingClientRect(), b = w.getBoundingClientRect(); return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; }).map(x => x.textContent.slice(0, 40)));
  ok(!over.length, 'en ningún turno el WhatsApp tapa el ⠿', over);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-agenda.png' });

  /* ---------- 2) recordatorio compartido y registro en la ventana del turno ---------- */
  await pg.evaluate(async () => { [...document.querySelectorAll('.cag-gw .blk')].find(e => e.textContent.includes('Tres Inventado')).querySelector('.wab').click(); await new Promise(r => setTimeout(r, 700)); });
  ok(rems.length === 1 && rems[0].n === 'Tres Inventado', 'el recordatorio enviado queda anotado en el servidor', rems);
  await pg.evaluate(() => localStorage.removeItem('odontovoz.cagRem'));      /* otra computadora: sin la marca local */
  await pg.evaluate(async () => { await window.App.cagRemRefresh(true); window.App.render.ctrpan(); });
  ok(await pg.evaluate(() => { const w = [...document.querySelectorAll('.cag-gw .blk')].find(e => e.textContent.includes('Tres Inventado')).querySelector('.wab'); return w.classList.contains('sent') && /Sofi Prueba/.test(w.title); }), 'otra secretaria ve que ya fue avisado, y por quién');
  const reg = async n => pg.evaluate(async n => { window.App.acts.closeModal(); await new Promise(r => setTimeout(r, 400)); [...document.querySelectorAll('.cag-gw .blk')].find(e => e.textContent.includes(n)).click(); await new Promise(r => setTimeout(r, 700)); const x = document.querySelector('#cagReg'); return x ? x.innerText : ''; }, n);
  let t = await reg('Uno Inventado');
  ok(/Cargado el 15\/12\/2026, 13:53 por Abril Prueba/.test(t) && /Movido el 16\/12\/2026, 10:02 por Carla Prueba/.test(t) && /no enviado/.test(t), 'la ventana del turno dice quién lo cargó, quién lo movió y si se avisó', t);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-turno.png' });
  t = await reg('Tres Inventado');
  ok(/Sin registro/.test(t) && /enviado · Sofi Prueba/.test(t), 'turno anterior al registro: lo dice claro y muestra el aviso enviado', t);
  sql = false; t = await reg('Cinco Inventado');
  ok(/SQL nuevo/.test(t), 'sin el SQL nuevo se avisa en lugar de fallar', t);
  sql = true;

  /* ---------- 3) la secretaría con y sin acceso total ---------- */
  const see = perms => pg.evaluate(async perms => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.closeModal(); await w(300);
    A.cloud.lic = { centro: true }; A.cloud.ownerId = 'due'; A.cloud.member = { role: 'recepcion', name: 'Sofi Prueba', perms };
    return { staff: A.perm('ctr') }; }, perms);
  ok((await see({})).staff === true && (await see({ ctr: false })).staff === false, 'secretaría: trae el acceso total y el dueño se lo puede sacar');
  ok(await pg.evaluate(() => { const A = window.App; A.cloud.member = { role: 'admin', perms: {} }; const a = A.perm('ctr'); A.cloud.member = { role: 'admin', perms: { ctr: false } }; const n = A.perm('ctr'); return a === true && n === false; }), 'Administración lo trae puesto y se le puede sacar');
  const tilde = await pg.evaluate(async () => { const A = window.App; A.cloud.member = null; A.cloud.ownerId = 'u1'; A.S.modal = { type: 'tmPerms', id: 'm1', name: 'Sofi', role: 'recepcion', perms: {} }; A.renderModal(); await new Promise(r => setTimeout(r, 300));
    const con = !!document.querySelector('[data-chg="tmPerm"][data-k="ctr"]'); A.cloud.lic = {}; A.renderModal(); const sin = !!document.querySelector('[data-chg="tmPerm"][data-k="ctr"]'); A.acts.closeModal(); return { con, sin }; });
  ok(tilde.con && !tilde.sin, 'el tilde «Centro en red» aparece solo en cuentas que son centro', tilde);

  /* ---------- SalaVoz desde la secretaría: equipos y ajustes ---------- */
  const sala = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.closeModal(); await w(300);
    A.cloud.sync = async () => {}; A.cloud.queue = () => {}; A.cloud.lic = { centro: true, sala: true }; A.cloud.ownerId = 'due';   /* sin sincronizar: con otro dueño simulado la app recargaría */
    const ver = async perms => { A.cloud.member = { role: 'recepcion', name: 'Sofi Prueba', perms }; A.acts.salaOpen(); await w(700);
      const t = document.querySelector('#salaDevs').innerText, btn = !!document.querySelector('[data-act="salaDevNew"]'), s = document.querySelector('#slPriv');
      s.value = 'first'; s.dispatchEvent(new Event('change', { bubbles: true })); await w(500); A.acts.closeModal(); await w(300); return { t, btn }; };
    const con = await ver({}), sin = await ver({ sala: false }); A.cloud.lic = {}; return { con, sin }; });
  ok(sala.con.btn && !/dueño/.test(sala.con.t), 'secretaría: puede crear el tótem y el televisor', sala.con);
  ok(!sala.sin.btn && /permiso/.test(sala.sin.t), 'sin el tilde de SalaVoz no', sala.sin);
  ok(saved.length === 1 && saved[0].priv === 'first', 'sus ajustes de SalaVoz se guardan para todos (solo con el permiso)', saved);

  /* ---------- 4) agenda de siempre: cargado, movido y recordatorio ---------- */
  const own = await pg.evaluate(async () => { const A = window.App, S = A.S, w = ms => new Promise(r => setTimeout(r, ms));
    A.cloud.member = { role: 'recepcion', name: 'Carla Prueba', perms: {} }; A.cloud.session.user.email = 'x@prueba.test';
    const d = A.add(A.today(), 2), d2 = A.add(A.today(), 3), p = A.addPatient({ first: 'Seis', last: 'Inventado', phone: '1155550006' }), pro = A.PROS[0].id;
    const a = { id: A.uid(), pid: p.id, pro, date: d, start: 600, dur: 30, what: 'Control', status: 'pendiente', rem: 'porenviar' };
    A.mutate([d], () => { A.day(d).push(a); });
    A.cloud.member.name = 'Sofi Prueba';
    A.mutate([d, d2], () => { A.day(d).splice(A.day(d).indexOf(a), 1); a.date = d2; a.start = 630; A.day(d2).push(a); });
    S.tab = 'agenda'; S.date = d2; A.refresh(); await w(300); A.acts.openAppt({ getAttribute: () => a.id }); await w(600);
    const antes = (document.querySelector('#panelHost .ap-reg') || {}).innerText || '';
    A.mutate([d2], () => { a.rem = 'enviado'; }); A.renderPanel(); await w(500);
    const box = document.querySelector('#panelHost .ap-reg'), last = !!box && !box.nextElementSibling;
    return { antes, despues: box ? box.innerText : '', last, n: document.querySelectorAll('#panelHost .ap-reg').length, reg: a.reg.map(e => e.act + ':' + e.who) }; });
  ok(/Cargado el .* por Carla Prueba/.test(own.antes) && /Movido el .* por Sofi Prueba: \d\d\/\d\d 10:00 → \d\d\/\d\d 10:30/.test(own.antes) && /no enviado/.test(own.antes), 'agenda de siempre: el turno dice quién lo cargó y quién lo movió', own);
  ok(/enviado · Sofi Prueba/.test(own.despues) && own.last && own.n === 1, 'y queda el recordatorio, abajo del todo y una sola vez', own);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-panel.png' });

  /* ---------- 5) del lado del odontólogo: lo que llega del centro queda a nombre de quien lo hizo ---------- */
  const dia = await pg.evaluate(() => { const A = window.App; A.centroLink = () => ({ status: 'activo' }); const d = A.add(A.today(), 4); A.S.days[d] = []; return d; });   /* sin turnos de ejemplo: según la fecha chocaban */
  claim = [{ id: 'r1', code: 'OV-ZZZZ', created_at: '2026-12-20T09:30:00', data: { src: 'centro', byName: 'Abril Prueba', date: dia, start: 900, dur: 30, type: 'otro', first: 'Siete', last: 'Inventado', phone: '1155550007' } }];
  const llega = await pg.evaluate(async () => { const A = window.App; await A.tnClaim(); await new Promise(r => setTimeout(r, 500)); const a = Object.values(A.S.days).flat().find(x => x.code === 'OV-ZZZZ'); return a ? a.reg.map(e => e.act + ':' + e.who) : null; });
  ok(llega && llega.join() === 'dado:Abril Prueba', 'turno que llega del centro: queda a nombre de quien lo dio', llega);
  pend = [{ id: 'p1', appt: 'OV-ZZZZ', act: 'mover', data: { date: dia, start: '960', byName: 'Carla Prueba' } }];
  const mov = await pg.evaluate(async () => { const A = window.App; await A.cagClaimActs(); await new Promise(r => setTimeout(r, 500)); const a = Object.values(A.S.days).flat().find(x => x.code === 'OV-ZZZZ'); return { s: a.start, reg: a.reg.map(e => e.act + ':' + e.who), as: A.regAs }; });
  ok(mov.s === 960 && mov.reg.join() === 'dado:Abril Prueba,mover:Carla Prueba (centro)' && !mov.as, 'y el cambio que aplica queda a nombre de quien lo pidió', mov);
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
