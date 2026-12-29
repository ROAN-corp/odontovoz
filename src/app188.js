/* ===== 1.102: Agenda del centro: quienes administran el centro y la secretaría ven las agendas de todos los odontólogos vinculados y dan turnos; cada odontólogo ve solo la suya ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  /* las marcas de horario no son turnos: se guardan aparte (d.hrs[odontólogo][día] = [[desde, hasta]…]; vacío = no atiende ese día) */
  const normHrs = d => {
    if (!d || !d.days) return d; d.hrs = {}; d.step = {};
    Object.keys(d.days).forEach(day => {
      const keep = [];
      (d.days[day] || []).forEach(r => { if (r && r.s === 'horario') { if (+r.w > 0) d.step[r.m] = +r.w; const o = d.hrs[r.m] || (d.hrs[r.m] = {}); (o[day] = o[day] || []); if (r.d > 0) o[day].push([r.t, r.t + r.d]); } else keep.push(r); });
      d.days[day] = keep;
    });
    return d;
  };
  const today = () => A.today();

  /* ---------- 1. el odontólogo vinculado publica sus turnos (hora, paciente, motivo y estado; nunca cobros) ---------- */
  let lastJ = '', busy = false, pt = null;
  const inCenter = () => !!(A.centroLink && A.centroLink()) && !A.centroOn();
  /* horarios del odontólogo en el consultorio del centro para un día: lista de [desde, hasta]; [] = no atiende; null = no se sabe (no publica nada) */
  const hrsOn = d => {
    const pr = A.ctrRep(), sc = pr && pr.sched; if (!sc) return null;
    const id = A.centroLocId ? A.centroLocId() : null, dw = String(A.dow(d)), out = [];
    const ex = (pr.extra || []).filter(x => x.d === d)[0];   /* 1.137: apertura excepcional de ese día */
    if (ex) ex.r.forEach(r => { if (!id || !r[2] || r[2] === id) out.push([r[0], r[1]]); });
    else (sc[dw] || []).forEach(r => { if (!id || r[2] === id) out.push([r[0], r[1]]); });
    if (A.closedOn && A.closedOn(d)) return [];
    return out.sort((a, b) => a[0] - b[0]);
  };
  const collect = () => {
    const from = today(), cl = A.centroLocId ? A.centroLocId() : null, days = {}, me = A.ctrRep(), slot = String((me && me.slot) || 30);   /* 1.162: cada cuánto da turnos */
    for (let i = 0; i < 31; i++) {
      const d = A.add(from, i), rows = [];
      (A.day(d) || []).forEach(a => {
        if (!a || a.type === 'block' || a.status === 'cancelado') return;
        if (!A.ctrMine(a)) return;                                     /* lo de otro consultorio propio (u otro profesional de la cuenta) no se publica */
        const p = A.PAT && A.PAT(a.pid);
        const g = a.reg && a.reg[0] && a.reg[0].act === 'dado' && !a.code ? { w: a.reg[0].who, a: a.reg[0].at } : undefined;
        rows.push({ i: String(a.id || ''), t: +a.start || 0, d: +a.dur || 30, n: (p && p.name) || 'Paciente', w: String(a.what || ''), s: String(a.status || 'pendiente'), a: String(a.arr || ''), p: String((p && p.phone) || '').slice(0, 24), k: a.code || undefined, g });
      });
      /* 1.134: los días y horarios que atiende en el centro (para que la agenda de todos muestre solo a quien trabaja ese día): una marca por intervalo, o «no atiende» */
      const hrs = hrsOn(d); if (hrs) { if (hrs.length) hrs.forEach((r, j) => rows.push({ i: '~h' + j, t: r[0], d: Math.max(0, r[1] - r[0]), n: '', w: slot, s: 'horario' })); else rows.push({ i: '~h', t: 0, d: 0, n: '', w: slot, s: 'horario' }); }
      if (rows.length) days[d] = rows;
    }
    return { from, days };
  };
  async function publish(force) {
    if (!real() || busy || !inCenter() || (CL.sync && !CL.pulled)) return;      /* 1.166.5: ni antes de bajar la cuenta */
    /* 1.157: con la agenda atrasada se borraría de la agenda del centro lo que anotó el servidor: primero se baja */
    if (CL && CL.sync && CL.pulled && Date.now() - CL.pulled > 60000) { try { await CL.sync(); } catch (e) { /* sin conexión */ } }
    if (A.tnSrvFix) A.tnSrvFix();
    if (busy) return;
    const c = collect(), js = JSON.stringify(c);
    if (!force && js === lastJ) return;
    busy = true;
    try { await api('ov_cag_put', { p_from: c.from, p_days: c.days }); lastJ = js; } catch (e) { /* se reintenta */ } finally { busy = false; }
  }
  A.cagPublish = publish;
  const sn = A.saveNow; A.saveNow = function () { const r = sn.apply(this, arguments); clearTimeout(pt); pt = setTimeout(() => publish(false), 1200); return r; };
  setInterval(() => publish(false), 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) publish(false); });
  setTimeout(() => publish(true), 9000);

  /* ---------- 2. quién la ve: lo decide el servidor ---------- */
  let can = ls.get('odontovoz.cagCan', '') === '1';
  async function who() {
    if (!real()) { can = false; menu(); return; }
    try { const r = await api('ov_cag_who'); can = !!r; ls.set('odontovoz.cagCan', can ? '1' : ''); } catch (e) { /* queda lo último que se supo */ }
    menu();
  }
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14h2M12 14h2M16 14h2M8 18h2M12 18h2"/></svg>';
  function menu() {
    const nav = $('#gearMenu .dr-nav'); if (!nav) return; const ex = $('#drCag'), oth = $('#drCentro');
    if (oth) oth.querySelector('.t').textContent = 'Centro en red';
    if (!(real() && can) || oth) { if (ex) ex.remove(); return; }
    if (ex) return;
    nav.insertAdjacentHTML('afterbegin', '<button class="dnav" id="drCag" data-act="cagOpen">' + ICO + '<span class="t">Centro en red</span></button>');
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } };
  setTimeout(who, 5000); setInterval(() => { if (!document.hidden) who(); }, 10 * 60000);


  /* ---------- 1.102.11: el odontólogo vinculado arma sus días y horarios en el centro (de ahí salen los turnos que da la secretaría y el turnero del centro) ---------- */
  const DAYN = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];
  const myPro = () => A.ctrRep();
  const cLoc = () => (A.centroLocId && A.centroLocId()) || null;
  const myHrs = () => { const sc = (myPro() && myPro().sched) || {}, id = cLoc(), o = {}; if (!id) return o; Object.keys(sc).forEach(d => (sc[d] || []).forEach(r => { if (r[2] === id) (o[d] = o[d] || []).push([r[0], r[1]]); })); return o; };
  const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const toMin = v => { const m = /^(\d{1,2}):(\d\d)$/.exec(v || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const hrsTxt = () => { const h = myHrs(); return DAYN.filter(d => h[d[0]]).map(d => d[1] + ' ' + h[d[0]].map(r => A.mm(r[0]) + '–' + A.mm(r[1])).join(' y ')).join(' · '); };
  /* los horarios del consultorio propio (fuera del centro), para traspasarlos */
  const otherHrs = () => { if (A.ctrMulti()) return {}; const sc = (myPro() && myPro().sched) || {}, id = cLoc(), o = {}; Object.keys(sc).forEach(d => (sc[d] || []).forEach(r => { if (r[2] !== id) (o[d] = o[d] || []).push([r[0], r[1]]); })); return o; };
  /* el consultorio del centro tiene que existir antes de cargar horarios: si falta, se crea en el momento */
  const readyLoc = () => { const lk = A.centroLink && A.centroLink(); if (!cLoc() && lk && A.centroEnsureLoc) A.centroEnsureLoc('Centro · ' + (lk.name || 'odontológico')); return cLoc(); };
  const bajando = () => !!(CL && CL.session && CL.sync && !CL.pulled), BAJANDO = 'Todavía se están bajando tus datos. Probá de nuevo en unos segundos.';
  A.acts.cagHrs = () => { if (!readyLoc() && bajando()) { A.toast(BAJANDO); return; } S.modal = { type: 'cagHrs', rows: JSON.parse(JSON.stringify(myHrs())), slot: (myPro() && myPro().slot) || 30, msg: '' }; A.renderModal(); };
  /* lo escrito en pantalla pasa al estado antes de redibujar */
  const hrsRead = () => {
    const m = S.modal; if (!m || m.type !== 'cagHrs') return; const rows = {}, sl = $('#cgSlot'); if (sl) m.slot = +sl.value || 30;
    document.querySelectorAll('.cgh-day').forEach(el => {
      const d = el.getAttribute('data-d'), on = el.querySelector('.cgD').checked; if (!on) return;
      const rr = [].slice.call(el.querySelectorAll('.cgh-r')).map(r => [toMin(r.querySelector('.cgF').value), toMin(r.querySelector('.cgT').value)]); if (rr.length) rows[d] = rr;
    });
    m.rows = rows;
  };
  MF.cagHrs = m => A.modalShell('Mis horarios en el centro', A.ctrWhoHTML() +
    '<p class="m-lead">Elegí los días que atendés en el centro y, para cada uno, su horario. Podés poner más de un tramo por día (mañana y tarde) y un horario distinto cada día. Con esto la secretaría y el turnero del centro pueden darte turnos.</p>' +
    '<div class="field"><label for="cgSlot">Cada cuánto son tus turnos</label><select id="cgSlot">' + [15, 20, 30, 40, 45, 60, 90].concat([15, 20, 30, 40, 45, 60, 90].indexOf(+m.slot) < 0 && m.slot ? [+m.slot] : []).map(n => '<option value="' + n + '"' + (n === +m.slot ? ' selected' : '') + '>' + n + ' minutos</option>').join('') + '</select></div>' +
    '<div class="cgh">' + DAYN.map(d => {
      const rs = m.rows[d[0]], on = !!rs;
      return '<div class="cgh-day' + (on ? ' on2' : '') + '" data-d="' + d[0] + '"><label class="chk cgh-h"><input type="checkbox" class="cgD" data-chg="cagHrsDay" data-d="' + d[0] + '"' + (on ? ' checked' : '') + '> <b>' + d[1] + '</b></label>' +
        (on ? rs.map((r, i) => '<div class="cgh-r"><input type="time" class="cgF" value="' + (r[0] == null ? '' : hhmm(r[0])) + '" aria-label="Desde"> <span>a</span> <input type="time" class="cgT" value="' + (r[1] == null ? '' : hhmm(r[1])) + '" aria-label="Hasta">' + (rs.length > 1 ? '<button class="btn small ghost" data-act="cagHrsDel" data-d="' + d[0] + '" data-i="' + i + '" aria-label="Quitar este tramo">✕</button>' : '') + '</div>').join('') + (rs.length < 3 ? '<button class="btn small ghost" data-act="cagHrsAdd" data-d="' + d[0] + '">+ otro tramo</button>' : '') : '<span class="small-note">No atiendo</span>') + '</div>';
    }).join('') + '</div>' +
    '<div class="row-btns"><button class="btn small" data-act="cagHrsAll">Copiar el primer día a los demás marcados</button>' + (Object.keys(otherHrs()).length ? '<button class="btn small" data-act="cagHrsCopy">Traer los horarios de mi consultorio</button>' : '') + '</div>' +
    '<p class="small-note">Los horarios de tu otro consultorio no se tocan. Si un día ya estás en otro consultorio a esa hora, te avisa.</p><div class="m-msg" id="cgMsg">' + esc(m.msg || '') + '</div>',
    '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="cagHrsSave">Guardar</button>');
  A.chg.cagHrsDay = el => { hrsRead(); const m = S.modal, d = el.getAttribute('data-d'); if (!el.checked) delete m.rows[d]; else if (!m.rows[d]) { const f = Object.keys(m.rows).map(k => m.rows[k])[0]; m.rows[d] = f ? JSON.parse(JSON.stringify(f)) : [[540, 780]]; } A.renderModal(); };
  A.acts.cagHrsAdd = el => { hrsRead(); const m = S.modal, d = el.getAttribute('data-d'), l = m.rows[d] || []; l.push([l.length ? Math.min(1320, (l[l.length - 1][1] || 780) + 60) : 540, l.length ? Math.min(1380, (l[l.length - 1][1] || 780) + 240) : 780]); m.rows[d] = l; A.renderModal(); };
  A.acts.cagHrsDel = el => { hrsRead(); const m = S.modal, d = el.getAttribute('data-d'); (m.rows[d] || []).splice(+el.getAttribute('data-i'), 1); if (!(m.rows[d] || []).length) delete m.rows[d]; A.renderModal(); };
  A.acts.cagHrsAll = () => { hrsRead(); const m = S.modal, ks = DAYN.map(d => String(d[0])).filter(k => m.rows[k]); if (ks.length < 2) { m.msg = 'Marcá al menos dos días: el horario del primero se copia a los otros.'; A.renderModal(); return; } const f = m.rows[ks[0]]; ks.forEach(k => { m.rows[k] = JSON.parse(JSON.stringify(f)); }); m.msg = ''; A.renderModal(); };
  A.acts.cagHrsCopy = () => { hrsRead(); const m = S.modal, o = otherHrs(); Object.keys(o).forEach(d => { m.rows[d] = JSON.parse(JSON.stringify(o[d])); }); m.msg = 'Traje los horarios de tu consultorio. Revisalos y tocá Guardar.'; A.renderModal(); };
  A.acts.cagHrsSave = () => {
    const m = S.modal; if (!m || m.type !== 'cagHrs') return; hrsRead(); const id = readyLoc(), pr = myPro(), msg = t => { const e = $('#cgMsg'); if (e) e.textContent = t; };
    if (!pr && A.ctrMulti()) { msg('Arriba elegí cuál sos vos.'); return; }
    if (!pr || !id) { msg(bajando() ? BAJANDO : 'No se pudo preparar tu consultorio del centro. Cerrá la app, abrila de nuevo y probá; si sigue, avisanos.'); return; }
    const sc = pr.sched || (pr.sched = {}), days = Object.keys(m.rows).map(Number), nm = d => DAYN.filter(x => x[0] === d)[0][1];
    for (let i = 0; i < days.length; i++) {
      const d = days[i], rs = m.rows[d].slice().sort((x, y) => (x[0] || 0) - (y[0] || 0));
      for (let j = 0; j < rs.length; j++) {
        const r = rs[j]; if (r[0] == null || r[1] == null || r[1] <= r[0]) { msg(nm(d) + ': poné una hora de inicio y una de fin (el fin después del inicio).'); return; }
        if (j && rs[j - 1][1] > r[0]) { msg(nm(d) + ': los tramos se pisan entre sí.'); return; }
        const clash = (sc[d] || []).filter(x => x[2] !== id && x[0] < r[1] && r[0] < x[1])[0];
        if (clash) { msg('El ' + nm(d) + ' ya estás en otro consultorio de ' + A.mm(clash[0]) + ' a ' + A.mm(clash[1]) + '.'); return; }
      }
    }
    Object.keys(sc).forEach(d => { sc[d] = (sc[d] || []).filter(r => r[2] !== id); });
    pr.slot = +m.slot || 30; if (A.dropDayCache) A.dropDayCache();
    days.forEach(d => { const rs = sc[d] || []; m.rows[d].forEach(r => rs.push([r[0], r[1], id])); rs.sort((x, y) => x[0] - y[0]); sc[d] = rs; });
    const ks = Object.keys(sc).filter(k => (sc[k] || []).length).map(Number).sort(); if (ks.length) A.CFG.days = ks;
    (A.saveNow || A.save)(); S.modal = null; A.renderModal(); A.refresh(); A.toast(days.length ? 'Listo: ya figurás en el centro esos días.' : 'Quitaste tus horarios del centro.');
    try { if (A.tnPublish) A.tnPublish(true); if (A.cagPublish) A.cagPublish(true); } catch (e) { /* nada */ }
    if (S.tab === 'ctrpan') A.render.ctrpan();
  };

  /* ---------- 3. la pantalla ---------- */
  const G = { day: today(), data: null, err: '', busy: false, q: '', only: '', book: null, tab: 'inicio', inv: null, msg: '', sel: '', acts: [] };
  const stCls = s => (s === 'atendido' ? 'ok' : s === 'confirmado' ? 'ok' : s === 'ausente' || s === 'cancelado' ? 'bad' : s === 'pedido' ? 'warn' : '');
  const stTxt = s => s === 'pedido' ? 'Pedido nuevo' : (A.STATUS_LABEL && A.STATUS_LABEL[s]) || s;
  /* 1.166.3: duración elegible al dar un turno y al abrirlo. El cambio viaja en el pedido «mover» (what = «du:60»): no hace falta SQL nuevo */
  const DURS = [15, 20, 30, 40, 45, 60, 75, 90, 120, 150, 180];
  const durSel = (id, v, extra) => '<div class="field"><label for="' + id + '">Duración</label><select id="' + id + '"' + (extra || '') + '>' + (v && DURS.indexOf(+v) < 0 ? [+v].concat(DURS).sort((a, b) => a - b) : DURS).map(n => '<option value="' + n + '"' + (n === (+v || 30) ? ' selected' : '') + '>' + n + ' min</option>').join('') + '</select></div>';
  const duOf = w => { const m = /^du:(\d+)$/.exec(w || ''); return m ? Math.min(240, Math.max(10, +m[1])) : 0; };
  A.cagDuOf = duOf;
  /* lo que acabás de marcar se ve al instante; vale hasta que el odontólogo conteste (o 3 minutos) */
  G.ovr = G.ovr || {};
  function applyOvr(D) {
    const now = Date.now(); if (!D || !D.days) return D;
    Object.keys(D.days).forEach(day => (D.days[day] || []).forEach(r => {
      const k = r.m + '|' + r.i, o = G.ovr[k]; if (!o) return;
      if (now - o.at > 180000 || r.s !== o.from) { delete G.ovr[k]; return; }
      r.s = o.to; if (o.to === 'llego' && !r.a) { const h = new Date(o.at); r.a = String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0'); }
    }));
    return D;
  }
  /* 1.141: lo que acabás de mover se ve ya en la hora nueva (como en tu agenda); vale hasta que el odontólogo lo publique, lo rechace o pasen 3 minutos */
  G.mv = G.mv || {};
  /* 1.145: celular de los turnos que diste desde acá (el pedido todavía sin bajar no lo trae) */
  const telMemo = {}, telKey = (h, day, t, n) => h + '|' + day + '|' + t + '|' + n;
  function applyMv(D, acts) {
    const now = Date.now(); if (!D || !D.days) return D;
    const pend = {}; (acts || G.acts || []).forEach(x => { const k = x.m + '|' + x.appt; if (x.act === 'mover' && x.status === 'pendiente' && x.data && !pend[k]) pend[k] = x.data; });   /* el más nuevo viene primero */
    Object.keys(D.days).forEach(day => (D.days[day] || []).forEach(r => {
      const k = r.m + '|' + r.i, o = G.mv[k], q = pend[k];
      if (o && o.day === day) { if (now - o.at > 180000 || (r.t !== o.from && r.t !== o.to)) delete G.mv[k]; else { r.t = o.to; if (o.du) r.d = o.du; } }
      if (q && q.date === day && !(o && o.day === day && now - o.at < 15000)) { r.t = +q.start; if (duOf(q.what)) r.d = duOf(q.what); }
    }));
    return D;
  }
  function mvSettle(acts) {
    Object.keys(G.mv).forEach(k => {
      const x = (acts || []).filter(a => a.act === 'mover' && a.m + '|' + a.appt === k)[0];   /* el más nuevo viene primero */
      if (x && x.status === 'rechazado') { delete G.mv[k]; A.toast('No se pudo mover: ' + (x.note || 'el odontólogo no pudo hacerlo') + '.', null, 5000); }
    });
  }
  const noteMv = (h, i, day, to, du) => {
    const r = (((G.data || {}).days || {})[day] || []).filter(x => x.m === h && String(x.i) === String(i))[0];
    if (r) { const o = G.mv[h + '|' + r.i]; G.mv[h + '|' + r.i] = { day, from: o && o.day === day ? o.from : r.t, to, du, at: Date.now() }; r.t = to; if (du) r.d = du; }
  };
  /* la agenda se actualiza sola mientras la mirás (sin parpadeos: solo se redibuja si algo cambió) */
  let polling = false;
  async function poll() {
    if (polling || document.hidden || S.tab !== 'ctrpan' || G.busy || S.modal || G.book || !G.data || !real() || navigator.onLine === false) return;
    loadCounts();
    polling = true;
    try {
      const rr = G.view === 'mes' ? monthRange(G.day) : G.view === 'semana' ? weekRange(G.day) : [G.day, G.day];
      const t0 = Date.now(), d = await api('ov_cag_list', { p_from: rr[0], p_to: rr[1] }); let ac = G.acts; try { ac = (await api('ov_cag_acts_list')) || []; } catch (e) { /* nada */ }
      if (S.modal || G.book || G.busy) return;
      const before = JSON.stringify([G.data, G.acts]); normHrs(d); applyOvr(d); mvSettle(ac); applyMv(d, ac);
      G.opt = (G.opt || []).filter(o => o.at > t0);   /* el servidor ya trae esos turnos: la copia provisoria sobra */
      if (JSON.stringify([d, ac]) !== before) {
        const old = {}; Object.keys((G.data || {}).days || {}).forEach(k => (G.data.days[k] || []).forEach(r => { old[r.m + '|' + r.i] = r.s; }));
        const dn = {}; ((d && d.dentists) || []).forEach(x => { dn[x.m] = x.name || 'Odontólogo'; });
        Object.keys((d || {}).days || {}).forEach(k => (d.days[k] || []).forEach(r => { const o = old[r.m + '|' + r.i]; if (o && o !== r.s && !G.ovr[r.m + '|' + r.i]) A.toast(dn[r.m] + ': ' + (r.n || 'Paciente') + ' · ' + stTxt(r.s)); }));
        G.data = d; G.acts = ac; noteCnt(rr); paint();
      }
    } catch (e) { /* se reintenta */ } finally { polling = false; }
  }
  setInterval(poll, 6000); document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  async function load() {
    G.busy = true; G.err = ''; paint();
    try { const rr = G.view === 'mes' ? monthRange(G.day) : G.view === 'semana' ? weekRange(G.day) : [G.day, G.day], t0 = Date.now(), d = normHrs(await api('ov_cag_list', { p_from: rr[0], p_to: rr[1] })); try { G.acts = (await api('ov_cag_acts_list')) || []; } catch (e) { G.acts = []; } applyOvr(d); mvSettle(G.acts); G.data = applyMv(d); noteCnt(rr); G.opt = (G.opt || []).filter(o => o.at > t0); }
    catch (e) { G.err = 'No se pudo traer la agenda. Revisá la conexión.'; }
    G.busy = false; paint(); loadCounts();
  }
  function paint() { if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); if (S.modal && S.modal.type === 'cag') A.renderModal(); }
  MF.cag = () => {
    const bk = G.book; if (!bk) return A.modalShell('Dar un turno', '<p class="small-note">Listo.</p>', '<button class="btn primary" data-act="closeModal">Cerrar</button>', true);
    return A.modalShell('Dar un turno', bookHTML(), '<button class="btn" data-act="cagBack">‹ Volver</button>' + (bk.step === 'form' ? '<button class="btn primary" data-act="cagSave">Dar el turno</button>' : ''), true);
  };
  /* 1.102.13: los profesionales de la propia cuenta del centro (por ejemplo, los socios) también salen acá, con su agenda y su cuenta */
  function ownCols() {
    if (!A.PROS || (A.isSolo && A.isSolo()) || (A.CFG && A.CFG.ctrSoloAdm) || inCenter()) return [];      /* en la cuenta vinculada, sus otros profesionales no son del centro */
    const q = G.q.trim().toLowerCase(), day = (A.day && A.day(G.day)) || [], out = [];
    (A.visPros ? A.visPros() : A.PROS).forEach(p => {
      if (!p || (p.blank && p.name === 'Profesional')) return;
      if (q && (p.name || '').toLowerCase().indexOf(q) < 0 && 'cuenta del centro'.indexOf(q) < 0) return;
      const r = day.filter(a => a && a.pro === p.id && a.type !== 'block' && a.status !== 'cancelado').sort((x, y) => x.start - y.start);
      out.push('<section class="cag-col cag-own"><header><b>' + esc(p.name || 'Profesional') + '</b><span>De la cuenta del centro</span></header>' +
        (r.length ? '<ul>' + r.map(a => { const pt = A.PAT && A.PAT(a.pid); return '<li class="cag-t ' + stCls(a.status) + '"><button class="cag-tb" data-act="openAppt" data-id="' + esc(a.id) + '"><b>' + A.mm(a.start) + '</b>' + nmH({ id: a.id, n: (pt && pt.name) || 'Paciente' }, 'cag-n') + '<small>' + esc(a.what || '') + (a.what ? ' · ' : '') + esc(stTxt(a.status)) + '</small></button>' + waB({ id: a.id, s: a.start, n: (pt && pt.name) || 'Paciente', st: a.status, p: (pt && pt.phone) || '' }, G.day) + (pt ? '<button class="btn small" data-act="cagCuenta" data-pid="' + esc(a.pid) + '">Cuenta y cobro</button>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="small-note">Sin turnos este día.</p>') +
        '<button class="btn small" data-act="cagNewOwn" data-pro="' + esc(p.id) + '">+ Turno con este odontólogo</button></section>');
    });
    return out;
  }
  A.acts.cagNewOwn = el => { if (A.openNewAppt) A.openNewAppt({ pro: el.getAttribute('data-pro'), date: G.day }); };
  A.acts.cagCuenta = el => { const pid = el.getAttribute('data-pid'); if (pid && A.openFicha) A.openFicha(pid, 'cuenta'); };
  /* 1.103: la agenda de todos se ve como una agenda de verdad: grilla por horas, lista o mes */
  const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const monthRange = d => { const x = A.parse(d); return [A.key(new Date(x.getFullYear(), x.getMonth(), 1)), A.key(new Date(x.getFullYear(), x.getMonth() + 1, 0))]; };
  function colsOf(day) {
    const q = G.q.trim().toLowerCase(), out = [], D = G.data;
    if (A.PROS && !(A.isSolo && A.isSolo()) && !(A.CFG && A.CFG.ctrSoloAdm) && !inCenter()) (A.visPros ? A.visPros() : A.PROS).forEach(p => {
      if (!p || (p.blank && p.name === 'Profesional')) return;
      if (q && (p.name || '').toLowerCase().indexOf(q) < 0 && 'cuenta del centro'.indexOf(q) < 0) return;
      const t = ((A.day && A.day(day)) || []).filter(a => a && a.pro === p.id && a.type !== 'block' && a.status !== 'cancelado').map(a => { const pt = A.PAT && A.PAT(a.pid); return { s: a.start, d: a.dur || 30, n: (pt && pt.name) || 'Paciente', w: a.what || '', st: a.status, id: a.id, arr: a.arr || '', p: (pt && pt.phone) || '' }; });
      const sc = p.sched || {}, hasSc = Object.keys(sc).some(k => (sc[k] || []).length), hh = (sc[String(A.dow(day))] || []).map(r => [r[0], r[1]]);
      if (hasSc && !hh.length && !t.length) return;                            /* no atiende ese día */
      out.push({ key: 'o:' + p.id, name: p.name || 'Profesional', sub: 'Cuenta del centro', t, hrs: hasSc ? hh : null });
    });
    if (D) {
      const by = {}; (((D.days || {})[day]) || []).forEach(r => { (by[r.m] = by[r.m] || []).push(r); });
      (D.dentists || []).filter(x => !q || (x.name + ' ' + (x.room || '')).toLowerCase().indexOf(q) >= 0).filter(x => {
        /* solo los que atienden ese día en el centro (si todavía no publican sus horarios, se ven siempre, como antes) */
        const H = (D.hrs || {})[x.m], known = H && H[day] !== undefined;
        return !known || H[day].length > 0 || (by[x.m] || []).length > 0;
      }).forEach(x => out.push({ key: 'l:' + x.m, hrs: (((D.hrs || {})[x.m] || {})[day]) || null, name: x.name || 'Odontólogo', sub: x.room ? 'Consultorio ' + x.room : 'Consultorio sin número', t: (by[x.m] || []).map(r => ({ s: r.t, d: r.d || 30, n: r.n || '', w: r.w || '', st: r.s, i: r.i, h: x.m, day, arr: r.a || '', p: r.p || telMemo[telKey(x.m, day, r.t, r.n || '')] || '' })).concat((G.opt || []).filter(o => o.h === x.m && o.day === day && Date.now() - o.at < 240000 && !(by[x.m] || []).some(r => r.t === o.s)).map(o => ({ s: o.s, d: o.d, n: o.n, w: o.w, st: 'pedido', h: x.m, day, opt: 1, p: o.p || '' }))) }));
    }
    return out;
  }
  const weekRange = d => { const m = A.add(d, -((A.parse(d).getDay() + 6) % 7)); return [m, A.add(m, 6)]; };
  const actOf = t => (G.acts || []).filter(a => a.m === t.h && a.appt === String(t.i) && a.status === 'pendiente')[0];
  /* 1.108: la agenda del centro usa la misma grilla, barra y tira de días que la agenda de siempre */
  const SH = 28, cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const lanesOf = items => {
    const list = items.slice().sort((x, y) => x.s - y.s || y.d - x.d), res = []; let cl = [], end = 0;
    const flush = () => { const ln = []; cl.forEach(t => { let i = 0; while (ln[i] && ln[i] > t.s) i++; ln[i] = t.s + t.d; res.push({ t, lane: i, ref: cl }); }); cl.lanes = ln.length; };
    list.forEach(t => { if (cl.length && t.s >= end) { flush(); cl = []; end = 0; } cl.push(t); end = Math.max(end, t.s + t.d); });
    if (cl.length) flush(); return res;
  };
  const nmH = (t, cls) => (A.cagName ? A.cagName(t, cls) : '<span class="' + cls + '">' + esc(t.n) + '</span>');
  const stKey = s => ({ pedido: 'pendiente' }[s] || s || 'pendiente');
  const waB = (t, day, big) => (A.cagWaBtn ? A.cagWaBtn(t, day, t.h ? names()[t.h] || '' : '', big) : '');
  function blkHTML(t, g0, lane, n, day) {
    const lk = !t.id && t.i, pa = lk ? actOf(t) : null, hgt = Math.max(SH - 2, t.d / 15 * SH - 2);
    const ex = t.id ? ' data-act="openAppt" data-id="' + esc(t.id) + '" data-appt="' + esc(t.id) + '"' : lk ? ' data-act="cagApptOpen" data-h="' + esc(t.h) + '" data-i="' + esc(t.i) + '" data-d="' + esc(t.day) + '"' : '';
    const cls = 'blk st-' + stKey(t.st) + (t.st === 'pedido' || pa ? ' cag-pend' : '') + (t.d <= 15 ? ' sz-xs' : t.d <= 30 ? ' sz-s' : '') + (n > 1 ? ' narrow' : '') + (G.nb && G.nb.h === t.h && G.nb.t === t.s && G.nb.d === t.day ? ' blk-new' : '');
    const style = 'top:' + ((t.s - g0) / 15 * SH) + 'px;height:' + hgt + 'px;left:calc(' + (lane / n * 100) + '% + 2px);width:calc(' + (100 / n) + '% - 4px)';
    const pv = pa && pa.act === 'mover' && pa.data && pa.data.date && pa.data.date !== t.day ? ': pasa al ' + pa.data.date.slice(8, 10) + '/' + pa.data.date.slice(5, 7) + ' ' + A.mm(+pa.data.start) : '';
    const note = (t.st === 'pedido' ? 'Pedido nuevo' : '') + (pa ? ' ⏳ Pedido enviado' + pv : '');
    /* 1.140: asa ⠿ para arrastrar el turno a otra hora (como en la agenda de siempre). 1.147: también en los recién dados y en los ya movidos */
    const grip = (t.id || lk) && !pv && !(pa && pa.act === 'cancelar') && ['cancelado', 'atendido', 'ausente', 'llego', 'en-atencion'].indexOf(t.st) < 0 ? '<button class="grip cag-grip" data-act="noop" data-cg="1" data-id="' + esc(t.id || '') + '" data-h="' + esc(t.h || '') + '" data-i="' + esc(t.i || '') + '" data-day="' + esc(t.day || '') + '" data-s="' + t.s + '" data-du="' + t.d + '" aria-label="Arrastrar para mover" title="Arrastrar para mover">⠿</button>' : '';
    const ttl = esc(t.n + ' · ' + A.mm(t.s) + '–' + A.mm(t.s + t.d) + (t.w ? ' · ' + t.w : '') + ' · ' + stTxt(t.st)), wa = waB(t, day), gc = cls + (grip ? ' cag-g' : '');
    if (t.d <= 15) return '<div class="' + gc + '" style="' + style + '"' + ex + ' role="button" tabindex="0" title="' + ttl + '">' + grip + '<div class="n">' + nmH(t, 'nm') + '' + (t.w ? '<span class="mot">· ' + esc(t.w) + '</span>' : '') + wa + '</div></div>';
    return '<div class="' + gc + '" style="' + style + '"' + ex + ' role="button" tabindex="0" title="' + ttl + '">' + grip + '<div class="t"><span>' + A.mm(t.s) + '–' + A.mm(t.s + t.d) + '</span>' + wa + '</div><div class="n">' + nmH(t, 'nm') + '</div><div class="k">' + esc(t.w || '') + (note ? (t.w ? ' · ' : '') + esc(note) : '') + '</div></div>';
  }
  function gridHTML(cols0) {
    let cols = cols0 || colsOf(G.day); if (!cols0 && G.sel) cols = cols.filter(c => c.key === G.sel); if (!cols.length) return '<p class="small-note">' + (G.busy ? 'Trayendo las agendas…' : 'No hay odontólogos para mostrar.') + '</p>';
    let a = 9 * 60, z = 18 * 60; cols.forEach(c => { c.t.forEach(t => { a = Math.min(a, Math.floor(t.s / 60) * 60); z = Math.max(z, Math.ceil((t.s + t.d) / 60) * 60); }); (c.hrs || []).forEach(r => { a = Math.min(a, Math.floor(r[0] / 60) * 60); z = Math.max(z, Math.ceil(r[1] / 60) * 60); }); });
    const H = (z - a) / 15 * SH, nowM = A.nowMin ? A.nowMin() : -1, tdy = today();
    const L = Math.min(4, Math.max(1, ...cols.map(c => Math.max(1, ...lanesOf(c.t).map(x => x.ref.lanes)))));
    const minW = cols.length === 1 ? 'min(' + (150 + (L - 1) * 120) + 'px,calc(100vw - 90px))' : (150 + (L - 1) * 120) + 'px';
    let h = '<div class="grid-wrap cag-gw"><div class="grid" style="grid-template-columns:52px repeat(' + cols.length + ',minmax(' + minW + ',1fr));--sh:' + SH + 'px;--slotk:2"><div class="gutter"><div class="gh"></div><div style="position:relative;height:' + H + 'px">';
    for (let m = a; m < z; m += 30) h += '<span class="tl' + (m === a ? ' first' : '') + (m % 60 ? ' sub' : '') + '" style="top:' + ((m - a) / 15 * SH) + 'px">' + A.mm(m) + '</span>';
    h += '</div></div>';
    cols.forEach(c => {
      h += '<div class="gcol"><div class="gh' + (c.date === tdy ? ' today' : '') + '"><button class="cag-add" data-act="cagNewCol" data-k="' + esc(c.key) + '" data-dt="' + (c.date || G.day) + '" aria-label="Dar un turno: ' + esc(c.name) + '" title="Dar un turno">+</button><b>' + esc(c.name) + '</b><span>' + esc(c.sub) + (c.t.length ? ' · ' + c.t.filter(t => t.st !== 'pedido').length + (c.t.filter(t => t.st !== 'pedido').length === 1 ? ' turno' : ' turnos') : '') + '</span></div><div class="gb" data-k="' + esc(c.key) + '" data-a="' + a + '" data-dt="' + (c.date || G.day) + '" style="height:' + H + 'px">';
      if (c.hrs && c.hrs.length) { let cur = a; c.hrs.slice().sort((p, q) => p[0] - q[0]).concat([[z, z]]).forEach(r => { if (r[0] > cur) h += '<div class="cag-off" style="top:' + ((cur - a) / 15 * SH) + 'px;height:' + ((Math.min(r[0], z) - cur) / 15 * SH) + 'px"></div>'; cur = Math.max(cur, r[1]); }); }
      lanesOf(c.t).forEach(x => { h += blkHTML(x.t, a, x.lane, x.ref.lanes, c.date || G.day); });
      if ((c.date === tdy || (!c.date && G.day === tdy)) && nowM >= a && nowM <= z) h += '<div class="now" style="top:' + ((nowM - a) / 15 * SH) + 'px"></div>';
      h += '</div></div>';
    });
    return h + '</div></div>';
  }
  /* 1.156.3: cuántos turnos tiene cada día de la tira. En «Día» la agenda trae solo ese día, así que los números se piden aparte,
     de a 31 días (el máximo del servidor). Las marcas de horario vienen mezcladas con los turnos y no se cuentan */
  const cntRows = rows => (rows || []).filter(r => r && r.s !== 'horario').length;
  G.cnt = {};
  const noteCnt = rr => { for (let k = rr[0], i = 0; k <= rr[1] && i < 32; k = A.add(k, 1), i++) G.cnt[k] = cntRows(((G.data || {}).days || {})[k]); };
  const dayCount = k => ((A.isSolo && A.isSolo()) || (A.CFG && A.CFG.ctrSoloAdm) ? 0 : ((A.day && A.day(k)) || []).filter(a => a && a.type !== 'block' && a.status !== 'cancelado').length) + (G.cnt[k] || 0);
  const nTxt = n => (n ? n + ' t.' : '—');
  let cntBusy = false;
  async function loadCounts() {
    if (cntBusy || !real() || document.hidden || G.view !== 'grilla' || navigator.onLine === false) return;
    const first = A.monthStart(G.day), key = CL.session.user.id + first;
    if (G.cntKey === key && Date.now() - G.cntAt < 120000) return;
    cntBusy = true;
    try {
      const from = A.add(first, -7), to = A.add(A.addMonths(first, 2), 13), n = {};           /* todo lo que puede mostrar la tira */
      for (let k = from; k <= to; k = A.add(k, 1)) n[k] = 0;
      for (let a = from; a <= to; a = A.add(a, 32)) {
        const b = A.add(a, 31), d = await api('ov_cag_list', { p_from: a, p_to: b < to ? b : to });
        Object.keys((d && d.days) || {}).forEach(k => { n[k] = cntRows(d.days[k]); });
      }
      Object.assign(G.cnt, n); G.cntKey = key; G.cntAt = Date.now();
      /* solo se cambian los números: no se redibuja la pantalla mientras la están usando */
      document.querySelectorAll('.daystrip [data-act="cagDayPick"] span').forEach(s => { s.textContent = nTxt(dayCount(s.parentNode.getAttribute('data-d'))); });
    } catch (e) { /* se reintenta */ } finally { cntBusy = false; }
  }
  function stripHTML() {
    const first = A.monthStart(G.day), from = A.add(first, -7), to = A.add(A.addMonths(G.day, 1), 13), tdy = today();
    let h = '<div class="daystrip" id="cagStrip" role="group" aria-label="Días">', k = from, guard = 0;
    while (k <= to && guard++ < 70) {
      const dw = A.dow(k);
      if (k.slice(8) === '01') h += '<span class="ds-month">' + A.MON[A.parse(k).getMonth()].slice(0, 3) + '</span>';
      const n = dayCount(k);
      h += '<button class="wk' + (k === tdy ? ' today' : '') + (dw === 0 ? ' closed' : '') + '" data-act="cagDayPick" data-d="' + k + '" aria-pressed="' + (k === G.day) + '"><small>' + A.DOW[dw].slice(0, 3) + '</small><b>' + A.parse(k).getDate() + '</b><span>' + nTxt(n) + '</span></button>';
      k = A.add(k, 1);
    }
    return h + '</div><p class="swipe-hint">Tocá un día para verlo. Deslizá la tira de días para ver otras fechas.</p>';
  }
  /* 1.151: cuando cambia la sala (llegó alguien por el tótem) se repinta el recuadro y se vuelve a pedir la agenda */
  A.ctrRoomPaint = () => { const h = $('.cag-wait'); if (!h) return; const html = waitHTML(); if (html && h.outerHTML !== html) h.outerHTML = html; };
  /* sala de espera del centro: quién llegó hoy, con cuánto espera y con qué odontólogo */
  function waitHTML() {
    if (G.day !== today()) return '';
    const now = A.nowMin ? A.nowMin() : 0, rows = [];
    colsOf(G.day).forEach(c => c.t.forEach(t => { if (t.st === 'llego') { const m = /^(\d{1,2}):(\d\d)$/.exec(t.arr || ''), w = m ? Math.max(0, now - (+m[1] * 60 + +m[2])) : null; rows.push({ c, t, w }); } }));
    const att = []; colsOf(G.day).forEach(c => c.t.forEach(t => { if (t.st === 'en-atencion') att.push({ c, t }); }));
    if (!rows.length && !att.length) return '<div class="cag-wait cag-wait0"><b>Sala de espera</b><span>Nadie esperando por ahora. Cuando marques «Llegó» a un paciente (o lo marque él en el tótem) aparece acá.</span></div>';
    rows.sort((x, y) => (y.w == null ? -1 : y.w) - (x.w == null ? -1 : x.w));
    return '<div class="cag-wait"><div class="cag-wh"><b>Sala de espera</b><span class="count">' + rows.length + '</span></div><ul>' + rows.map(x => '<li><div><b>' + esc(x.t.n) + '</b><small>con ' + esc(x.c.name) + (x.t.arr ? ' · llegó ' + esc(x.t.arr) : '') + ' · turno ' + A.mm(x.t.s) + '</small></div><span class="cag-wm' + (x.w != null && x.w >= 20 ? ' late' : '') + '">' + (x.w == null ? '' : x.w + ' min') + '</span>' +
      (x.t.id && A.salaCall ? '<button class="btn small primary" data-act="salaPasar" data-id="' + esc(x.t.id) + '">Pasar</button>' : A.salaRemote && A.salaRemote(x.t.i) ? '<button class="btn small primary" data-act="salaPasar" data-id="' + esc(A.salaRemote(x.t.i).id) + '">Pasar</button>' : '<button class="btn small" data-act="cagApptOpen" data-h="' + esc(x.t.h) + '" data-i="' + esc(x.t.i) + '" data-d="' + esc(x.t.day) + '">Abrir</button>') + '</li>').join('') + '</ul>' + (att.length ? '<p class="small-note">En atención: ' + att.map(x => esc(x.t.n) + ' (' + esc(x.c.name) + ')').join(', ') + '</p>' : '') + '</div>';
  }
  function mesHTML() {
    const r = monthRange(G.day), first = A.parse(r[0]), last = A.parse(r[1]), lead = (first.getDay() + 6) % 7, tdy = today();
    let cells = ''; for (let i = 0; i < lead; i++) cells += '<div class="mc out"></div>'; let tot = 0;
    for (let d = 1; d <= last.getDate(); d++) {
      const k = A.key(new Date(first.getFullYear(), first.getMonth(), d)), n = dayCount(k); tot += n;
      cells += '<div class="mc' + (k === tdy ? ' today' : '') + (!n ? ' closed' : '') + '" data-act="cagDayPick" data-d="' + k + '"><button class="mc-d" data-act="cagDayPick" data-d="' + k + '"><span class="d"><span>' + d + '</span></span><span class="cnt">' + (n ? n + ' turno' + (n === 1 ? '' : 's') : 'sin turnos') + '</span></button></div>';
    }
    return '<div class="stats"><div class="stat"><b>' + tot + '</b>turnos en ' + esc(MONTHS[first.getMonth()]) + '</div></div><div class="month" style="grid-template-columns:repeat(7,minmax(0,1fr))">' + ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(x => '<div class="mh">' + x + '</div>').join('') + cells + '</div>';
  }
  A.acts.cagDayPick = el => { G.view = 'grilla'; const nd = el.getAttribute('data-d'); G.slide = nd === G.day ? '' : nd > G.day ? 'l' : 'r'; G.day = nd; load(); };
  A.acts.cagView = el => { G.view = el.getAttribute('data-v'); load(); };
  /* ningún turno de los vinculados trae el dato del celular: falta el SQL o que actualicen */
  const noTelHint = () => {
    const r = ((((G.data || {}).days || {})[G.day]) || []).filter(x => x.s !== 'pedido');
    return r.length && r.every(x => x.p === undefined) ? '<p class="small-note">⚠ Los celulares de los odontólogos vinculados todavía no llegan (por eso el WhatsApp sale en gris). Que cada uno abra OdontoVoz actualizada; si sigue igual, falta correr en Supabase el archivo <b>centro-agenda-tel.sql</b>.</p>' : '';
  };
  /* la pantalla del centro: solapas «Agenda» y «Odontólogos» */
  function agendaHTML() {
    const D = G.data;
    const mes = G.view === 'mes', vw = G.view || 'grilla', rg = monthRange(G.day), fd = x => cap(A.fmtLong(x));
    const ttl = mes ? cap(MONTHS[A.parse(G.day).getMonth()]) + '<small>' + A.parse(G.day).getFullYear() + '</small>' : vw === 'semana' ? esc(A.fmtShort(weekRange(G.day)[0]) + ' – ' + A.fmtShort(weekRange(G.day)[1])) + '<small>semana</small>' : esc(fd(G.day)) + '<small>' + A.parse(G.day).getFullYear() + (G.day === today() ? ' · hoy' : '') + '</small>';
    let b = '<div class="ag-head"><button class="btn" data-act="cagDay" data-n="-1" aria-label="' + (mes ? 'Mes anterior' : vw === 'semana' ? 'Semana anterior' : 'Día anterior') + '">‹</button><h2 class="ag-title" aria-live="polite">' + ttl + '</h2><button class="btn" data-act="cagDay" data-n="1" aria-label="' + (mes ? 'Mes siguiente' : vw === 'semana' ? 'Semana siguiente' : 'Día siguiente') + '">›</button></div>' +
      '<div class="ag-tools"><div class="seg" role="group" aria-label="Vista">' + [['grilla', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['lista', 'Lista']].map(x => '<button data-act="cagView" data-v="' + x[0] + '" aria-pressed="' + (vw === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' +
      (G.day !== today() ? '<button class="btn" data-act="cagDay" data-n="0">Hoy</button>' : '') + '<label class="sr" for="cagDt">Ir a la fecha</label><input type="date" id="cagDt" value="' + esc(G.day) + '" data-chg="cagDate"><span class="grow"></span>' + (boss() && A.acts.cpAdm ? '<button class="btn" data-act="cagAlta">+ Paciente</button>' : '') + '<button class="btn" data-act="cagRem">📲 Recordatorios</button><button class="btn primary" data-act="cagNewTop">+ Turno</button></div>';
    if (G.err) b += '<p class="m-msg">' + esc(G.err) + '</p>';
    if (vw === 'grilla' || vw === 'semana') {
      const all = colsOf(G.day); if (vw === 'semana' && !all.some(c => c.key === G.sel)) G.sel = (all[0] || {}).key || '';
      const lbl = vw === 'semana' ? ((all.filter(c => c.key === G.sel)[0] || {}).name || '') : (G.sel ? ((all.filter(c => c.key === G.sel)[0] || {}).name || '') : 'todos los odontólogos');
      if (all.length > 1) b += '<details class="pro-filter" data-key="cagpros"' + (G.proOpen ? ' open' : '') + '><summary>Agenda de: ' + esc(lbl) + '</summary><div class="filters" role="group" aria-label="Odontólogos">' + (vw === 'grilla' ? '<button class="pill" data-act="cagSel" data-k="" aria-pressed="' + (!G.sel) + '">Todos</button>' : '') + all.map(c => '<button class="pill" data-act="cagSel" data-k="' + esc(c.key) + '" aria-pressed="' + (G.sel === c.key) + '">' + esc(c.name) + '</button>').join('') + '</div></details>';
      if (vw === 'grilla') b += stripHTML() + waitHTML();
    }
    if (vw === 'semana') {
      const w0 = weekRange(G.day)[0], cs = [];
      for (let i = 0; i < 7; i++) { const dk = A.add(w0, i), c = colsOf(dk).filter(x => x.key === G.sel)[0]; cs.push({ key: G.sel, date: dk, name: A.fmtLong(dk), sub: (c && c.name) || '', t: (c && c.t) || [] }); }
      return b + gridHTML(cs) + '<p class="small-note">' + (G.busy ? 'Actualizando…' : 'Tocá un turno para abrirlo, moverlo, cambiar el motivo o cancelarlo.') + '</p>';
    }
    if (vw === 'grilla') return b + gridHTML() + noTelHint() + '<p class="small-note">' + (G.busy ? 'Actualizando…' : 'Ves hora, paciente y motivo. No ves cobros ni aranceles de los odontólogos vinculados. Tocá un turno para abrirlo, moverlo, cambiar el motivo o cancelarlo.') + '</p>';
    if (mes) return b + mesHTML() + '<p class="small-note">Tocá un día para ver la agenda de ese día.</p>';
    const own = ownCols();
    if (!D && !own.length) return b + '<p class="small-note">' + (G.busy ? 'Trayendo las agendas…' : '') + '</p>';
    if (!D) return b + '<div class="cag-grid">' + own.join('') + '</div><p class="small-note">' + (G.busy ? 'Trayendo las agendas de los odontólogos vinculados…' : '') + '</p>';
    const q = G.q.trim().toLowerCase(), list = (D.dentists || []).filter(x => !q || (x.name + ' ' + (x.room || '')).toLowerCase().indexOf(q) >= 0);
    const rows = (D.days || {})[G.day] || [], by = {}; rows.forEach(r => { (by[r.m] = by[r.m] || []).push(r); });
    b += '<div class="cag-f"><input type="search" id="cagQ" data-in="cagQ" value="' + esc(G.q) + '" placeholder="Buscar odontólogo o consultorio" aria-label="Buscar odontólogo"><span class="small-note">' + rows.length + ' turnos en ' + (D.dentists || []).length + ' consultorios' + (G.busy ? ' · actualizando…' : '') + '</span><button class="btn" data-act="cagReload">Actualizar</button></div>';
    b += (list.length || own.length) ? '<div class="cag-grid">' + own.join('') + list.map(x => {
      const r = by[x.m] || [];
      return '<section class="cag-col"><header><b>' + esc(x.name || 'Odontólogo') + '</b><span>Consultorio ' + esc(x.room || '—') + '</span></header>' +
        (r.length ? '<ul>' + r.map(t => '<li class="cag-t ' + stCls(t.s) + '"><b>' + A.mm(t.t) + '</b>' + nmH({ h: x.m, i: t.i, day: G.day, n: t.n || '' }, 'cag-n') + '<small>' + esc(t.w || '') + (t.w ? ' · ' : '') + esc(stTxt(t.s)) + '</small>' + waB({ h: x.m, i: t.i, s: t.t, n: t.n || '', st: t.s, p: t.p || '' }, G.day) + '</li>').join('') + '</ul>' : '<p class="cag-e">Sin turnos</p>') +
        '<button class="btn small" data-act="cagNew" data-h="' + esc(x.m) + '">+ Turno con este odontólogo</button></section>';
    }).join('') + '</div>' : '<p class="small-note">' + ((D.dentists || []).length ? 'No hay odontólogos con ese nombre.' : 'Todavía no hay odontólogos vinculados. Invitalos desde la solapa «Odontólogos».') + '</p>';
    return b + '<p class="small-note">Ves hora, paciente, motivo y estado. No ves cobros ni aranceles: eso es de cada odontólogo. Los turnos que das a odontólogos vinculados le llegan a su agenda en un minuto; los de la cuenta del centro se anotan directo y desde «Cuenta y cobro» se cobra.</p>';
  }
  const boss = () => !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
  const PUB = 'https://odontovoz.com.ar/app/?centro=';
  function odonHTML() {
    const D = G.data, c = boss() ? A.centroInfo().center : null, dl = (D && D.dentists) || [];
    let b = '<div class="cag-sec"><h2>Odontólogos del centro <span class="count">' + ((c && c.links) || dl).length + '</span></h2>' + (c && A.ctrLinksHTML && A.ctrLinksHTML() ? A.ctrLinksHTML() : c ? ((c.links || []).length ? '<ul class="cag-ul">' + c.links.map(l => '<li><b>' + esc(l.name || l.email || 'Odontólogo') + '</b><span>Consultorio ' + esc(l.room || '—') + ' · ' + (l.status === 'pendiente' ? 'Esperando aprobación' : 'Aprobado') + '</span>' + (l.status === 'pendiente' ? '<button class="btn small primary" data-act="cagApr" data-m="' + esc(l.member) + '">Aprobar</button>' : '') + '</li>').join('') + '</ul>' : '<p class="small-note">Todavía no hay nadie vinculado.</p>') : (dl.length ? '<ul class="cag-ul">' + dl.map(x => '<li><b>' + esc(x.name || 'Odontólogo') + '</b><span>Consultorio ' + esc(x.room || '—') + '</span></li>').join('') + '</ul>' : '<p class="small-note">Todavía no hay nadie vinculado.</p>')) + '</div>';
    if (!c) return b + '<p class="small-note">Los socios del centro son quienes invitan y aprueban odontólogos.</p>';
    return b + diagHTML();
  }
  /* ¿por qué no aparece alguien? revisa cada odontólogo vinculado */
  const ago = t => { if (!t) return null; const m = Math.round((Date.now() - new Date(t).getTime()) / 60000); return m < 2 ? 'recién' : m < 90 ? 'hace ' + m + ' min' : m < 2880 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + ' días'; };
  function diagHTML() {
    const D = G.diag, chk = (okk, txt, fix) => '<li class="' + (okk ? 'ok' : 'bad2') + '">' + (okk ? '✔ ' : '✖ ') + esc(txt) + (!okk && fix ? '<small>' + esc(fix) + '</small>' : '') + '</li>';
    let b = '<div class="cag-sec"><h2>¿Por qué no aparece un odontólogo?</h2><p class="small-note">Revisa a cada uno: si está aprobado, si su cuenta es común, si tiene licencia, turnero online, horarios cargados en el centro y si ya mandó su agenda.</p><div class="row-btns"><button class="btn primary" data-act="cagDiag">Revisar ahora</button></div>' + (G.diagErr ? '<p class="m-msg">' + esc(G.diagErr) + '</p>' : '');
    if (D) b += D.length ? D.map(x => '<div class="cag-dg"><h3 class="sl-h">' + esc(x.name || 'Odontólogo') + ' · consultorio ' + esc(x.room || '—') + '</h3><ul class="cag-chk">' +
      chk(x.status === 'activo', 'Aprobado en el centro', 'Falta que lo apruebes en la lista de arriba.') +
      chk(!x.es_centro, 'Su cuenta es de odontólogo común', 'Esta cuenta tiene «Centro en red» habilitado en el panel de licencias y por eso no puede ser odontólogo de otro centro. Sacale esa opción en el panel de licencias.') +
      chk(x.activa, 'Licencia activa', 'Su prueba o su plan está vencido: no sale en la agenda ni en el turnero.') +
      chk(x.turnero, 'Turnero online activo', 'Que entre a su OdontoVoz › Turnero online y lo active (o lo vuelva a guardar).') +
      chk(x.dias_centro > 0, 'Tiene horarios cargados en el centro (' + (x.dias_centro || 0) + ' días)', 'Que entre a Centro en red › Inicio y toque «Cargar mis horarios en el centro». Sin horarios no sale en el turnero.') +
      chk(!!x.agenda && Date.now() - new Date(x.agenda).getTime() < 3 * 86400000, x.agenda ? 'Mandó su agenda ' + ago(x.agenda) : 'Todavía no mandó su agenda', 'Que abra OdontoVoz con internet y espere un minuto.') + '</ul></div>').join('') : '<p class="small-note">Todavía no hay odontólogos vinculados.</p>';
    return b + '</div>';
  }
  A.acts.cagDiag = async () => { G.diagErr = ''; try { G.diag = await api('ov_center_diag'); } catch (e) { G.diagErr = 'No se pudo revisar. ¿Corriste el SQL nuevo en Supabase?'; } A.render.ctrpan(); };
  function invitHTML() {
    const c = boss() ? A.centroInfo().center : null; if (!c) return '<p class="small-note">Solo los socios del centro invitan odontólogos.</p>';
    let b = '';
    b += '<div class="cag-sec"><h2>Invitar odontólogos</h2><p class="small-note">Escribí una línea por odontólogo: nombre, coma y número de consultorio. Después copiás los links y se los mandás por WhatsApp a cada uno.</p>' +
      '<textarea id="cagInv" rows="5" placeholder="Dra. Pérez, 5&#10;Dr. Ruiz, 7">' + esc(G.invTxt || '') + '</textarea><label class="chk"><input type="checkbox" id="cagInvAdm"> Estas invitaciones son para socios: van a poder administrar el centro</label><div class="row-btns"><button class="btn primary" data-act="cagInvite">Crear invitaciones</button>' + (G.inv && G.inv.length ? '<button class="btn" data-act="cagInvCopy">Copiar todos los links</button>' : '') + '</div>' +
      (G.inv && G.inv.length ? '<ul class="cag-ul">' + G.inv.map(i => '<li><b>' + esc(i.name) + '</b><span>Consultorio ' + esc(i.room || '—') + '</span><button class="btn small" data-act="cagCopy" data-t="' + esc(PUB + encodeURIComponent(c.code) + '&i=' + encodeURIComponent(i.token)) + '">Copiar link</button></li>').join('') + '</ul>' : '') + '</div>' +
      '<div class="cag-sec"><h2>Link general</h2><p class="small-note">Para que los pacientes pidan turno con cualquier odontólogo del centro.</p><div class="row-btns"><button class="btn" data-act="cagCopy" data-t="https://odontovoz.com.ar/centro.html?c=' + esc(c.code) + '">Copiar link del turnero</button></div></div>';
    return b + (G.msg ? '<p class="m-msg">' + esc(G.msg) + '</p>' : '');
  }
  /* «Inicio»: quién sos en el centro y si todo anduvo bien, en claro */
  function inicioHTML() {
    const I = A.centroInfo && A.centroInfo(), c = I && I.center, lk = I && I.link, pre = A.ctrPre ? A.ctrPre() : '';
    const ban = (cls, t, d) => '<div class="cag-ban ' + cls + '"><b>' + t + '</b>' + (d ? '<span>' + d + '</span>' : '') + '</div>';
    let b = '';
    if (!I) return '<p class="small-note">Cargando…</p>';
    if (c) {
      const act = (c.links || []).filter(l => l.status === 'activo').length, pend = (c.links || []).filter(l => l.status === 'pendiente').length;
      if (pre) b += ban('bad', 'Esta cuenta es un centro y no puede unirse a otro', 'Para entrar como odontólogo a otro centro, usá una cuenta de odontólogo común (que no tenga habilitado «Centro en red»).');
      b += ban('ok', '✔ Estás en tu centro: ' + esc(c.name || 'Centro odontológico'), act + ' odontólogo' + (act === 1 ? '' : 's') + ' activo' + (act === 1 ? '' : 's') + (pend ? ' · ' + pend + ' esperando tu aprobación (solapa «Odontólogos»)' : ''));
      b += '<div class="ctr-code"><span>Código del centro</span><b>' + esc(c.code) + '</b></div>' +
        '<div class="row-btns"><button class="btn primary" data-act="cagTab" data-t="agenda">Ver la agenda de todos</button><button class="btn" data-act="cagTab" data-t="invit">Invitar odontólogos</button><button class="btn" data-act="cagCopy" data-t="' + esc(PUB + encodeURIComponent(c.code)) + '">Copiar el link para invitar</button><button class="btn" data-act="cagTab" data-t="odon">Ver odontólogos</button></div>' +
        '<h3 class="sl-h">Cómo funciona</h3><ol class="cag-how"><li><b>Invitaciones:</b> creás un link por odontólogo y se lo mandás por WhatsApp.</li><li><b>Cada uno entra</b> con su propia cuenta de OdontoVoz y queda en el centro. Después, en esta misma pantalla, carga <b>sus días y horarios en el centro</b>.</li><li><b>Agenda:</b> ustedes ven y dan turnos a todos; cada odontólogo ve solo la suya.</li><li><b>Pacientes y turnero:</b> los pacientes piden turno con el link del centro.</li></ol>';
      return b;
    }
    if (lk) {
      if (lk.status === 'activo') b += ban('ok', '✔ Ya estás dentro del centro ' + esc(lk.name || ''), 'Consultorio ' + esc(lk.room || '—') + '. Tu agenda, tu caja y tu stock siguen siendo solo tuyos.');
      else b += ban('warn', '⏳ Pediste entrar a ' + esc(lk.name || 'un centro') + ': esperando aprobación', 'Cuando el centro te apruebe, acá te va a aparecer «Ya estás dentro».');
      if (lk.status === 'activo') {
        const ht = hrsTxt();
        b += '<div class="cag-sec"><h2>Tu agenda en el centro</h2>' + A.ctrWhoHTML() +
          (ht ? '<p class="small-note">Atendés en el centro: <b>' + esc(ht) + '</b>.</p>' : '<div class="cag-ban warn"><b>Todavía no cargaste tus días y horarios en el centro</b><span>Sin eso, la secretaría y los pacientes no pueden darte turnos.</span></div>') +
          '<div class="row-btns"><button class="btn primary" data-act="cagHrs">' + (ht ? 'Cambiar mis horarios en el centro' : 'Cargar mis horarios en el centro') + '</button><button class="btn" data-act="goAgenda">Ver mi agenda</button></div>' +
          '<p class="small-note">Los turnos del centro aparecen en tu agenda de siempre, con el color del centro. Los administradores del centro ven tus turnos (hora, paciente y motivo; nunca tus cobros) en «Agenda de todos».</p></div>';
      }
      return b + (A.ctrLinkedHTML ? A.ctrLinkedHTML() : '');
    }
    if (A.ctrDiag) b += A.ctrDiag();
    b += ban('warn', 'Todavía no estás en ningún centro', pre ? 'Tenés una invitación guardada: completá tus datos y tocá «Unirme al centro».' : 'Pedile al centro su link de invitación o su código.');
    return b + (A.ctrJoinHTML ? A.ctrJoinHTML() : '') + (A.ctrMsg && A.ctrMsg() ? '<p class="m-msg">' + esc(A.ctrMsg()) + '</p>' : '');
  }
  /* 1.134: lo primero es la agenda (lo que usa la secretaría todo el día); invitar, odontólogos y datos del centro están en «Configuración» */
  const CONF = ['inicio', 'odon', 'invit', 'perfil', 'turnero'];
  A.cagGo = t => { A.acts.cagOpen(); G.tab = t; A.render.ctrpan(); };
  const tabsFor = () => {
    const t = [], ag = can || boss();
    if (!ag) t.push(['inicio', 'Inicio']);
    if (ag) t.push(['agenda', 'Agenda']);
    if (A.centroActive && A.centroActive()) t.push(['pac', 'Pacientes']);
    const cb = A.ccobTab && A.ccobTab(); if (cb) t.push(['cob', cb]);
    if (ag && A.crepHTML) t.push(['rep', 'Reportes']);
    if (boss()) t.push(['inicio', 'Configuración']);
    return t;
  };
  A.render.ctrpan = () => {
    const host = $('#view-ctrpan'); if (!host) return;
    const I = A.centroInfo && A.centroInfo(), nm = (I && I.center && I.center.name) || (I && I.link && I.link.name) || (G.data && G.data.name) || '';
    const np = boss() ? (A.centroInfo().center.links || []).filter(l => l.status === 'pendiente').length : 0, T = tabsFor();
    if (!T.some(x => x[0] === G.tab) && !(boss() && CONF.indexOf(G.tab) >= 0)) G.tab = (can || boss()) ? 'agenda' : 'inicio';
    const body = G.tab === 'agenda' ? agendaHTML() : G.tab === 'odon' ? odonHTML() : G.tab === 'invit' ? invitHTML() : G.tab === 'perfil' ? (A.ctrPerfilHTML ? A.ctrPerfilHTML() : '') : G.tab === 'turnero' ? (A.ctrTurneroHTML ? A.ctrTurneroHTML() : '') : G.tab === 'cob' ? (A.ccobHTML ? A.ccobHTML() : '') : G.tab === 'rep' ? A.crepHTML() : G.tab === 'pac' ? ((A.ctrExtra || []).map(f => { try { return f(); } catch (e) { return ''; } }).join('') || '<p class="small-note">Todavía no hay pacientes del centro.</p>') : inicioHTML();
    host.innerHTML = '<div class="cag' + (G.tab === 'agenda' ? ' cag-wide' : '') + '"><div class="ag-bar"><h1 class="ag-title">Centro en red<small>' + esc(nm) + '</small></h1></div>' +
      '<div class="seg cag-seg" role="tablist" aria-label="Secciones">' + T.map(x => '<button role="tab" data-act="cagTab" data-t="' + x[0] + '" aria-pressed="' + (G.tab === x[0] || (boss() && x[1] === 'Configuración' && CONF.indexOf(G.tab) >= 0)) + '">' + x[1] + (x[1] === 'Configuración' && np ? ' (' + np + ')' : '') + '</button>').join('') + '</div>' +
      (boss() && CONF.indexOf(G.tab) >= 0 ? '<div class="seg cag-seg cag-sub" role="tablist" aria-label="Configuración del centro">' + [['inicio', 'Resumen'], ['odon', 'Odontólogos' + (np ? ' (' + np + ')' : '')], ['invit', 'Invitaciones'], ['turnero', 'Turnero'], ['perfil', 'Datos del centro']].map(x => '<button role="tab" data-act="cagTab" data-t="' + x[0] + '" aria-pressed="' + (G.tab === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' : '') +
      body + '</div>';
    const gw = host.querySelector('.cag-gw'); if (gw && G.slide) { gw.classList.add('slide-' + G.slide); G.slide = ''; } if (G.nb) { const nb = G.nb; setTimeout(() => { if (G.nb === nb) G.nb = null; }, 900); }
    const st = $('#cagStrip'), sb = st && st.querySelector('.wk[aria-pressed="true"]');
    if (st && sb) { st.style.scrollBehavior = 'auto'; st.scrollLeft = Math.max(0, sb.offsetLeft - st.clientWidth / 2 + sb.offsetWidth / 2); st.style.scrollBehavior = ''; }
  };
  /* mover un turno a otra hora del mismo día: los propios al instante; los de un odontólogo vinculado van como pedido (él lo aplica en su agenda) */
  /* 1.155: ofrecer avisarle al paciente el cambio de turno (los de un odontólogo vinculado) */
  const offerMv = (h, r, d0, d1, s1, who) => { if (A.movOffer && (d0 !== d1 || r.t !== s1)) { const I = (A.centroInfo && A.centroInfo()) || {}; A.movOffer({ name: r.n || 'Paciente', phone: r.p || telMemo[telKey(h, d0, r.t, r.n || '')] || '', from: { d: d0, s: r.t }, to: { d: d1, s: s1 }, pro: who || '', center: (I.center && I.center.name) || (I.link && I.link.name) || '' }); } };
  A.cagMove = async o => {
    if (o.id) { if (A.tryMove) { const a = A.apptById(o.id); if (a) A.tryMove(o.id, { date: a.date, pro: a.pro, start: o.to }); } return true; }
    const dn = ((G.data && G.data.dentists) || []).filter(x => x.m === o.h)[0];
    const row = (((G.data || {}).days || {})[o.day] || []).filter(x => x.m === o.h && String(x.i) === String(o.i))[0], was = row && Object.assign({}, row);   /* copia: noteMv cambia la hora de la fila */
    try { await api('ov_cag_act', { p_h: o.h, p_appt: String(o.i), p_act: 'mover', p_data: { date: o.day, start: String(o.to) } }); noteMv(o.h, o.i, o.day, o.to); if (was) offerMv(o.h, was, o.day, o.day, o.to, dn && dn.name); A.toast('Pedido enviado' + (dn ? ' a ' + dn.name : '') + ': pasa a las ' + A.mm(o.to) + ' cuando lo aplique (un minuto).', null, 5000); load(); return true; }
    catch (e) { A.toast('No se pudo enviar el pedido. Revisá la conexión.'); return false; }
  };
  A.cagApi = api; A.cagNorm = normHrs; A.cagDayNow = () => G.day;
  A.acts.cagAlta = () => { if (A.acts.cpAdm) A.acts.cpAdm({ getAttribute: k => (k === 'data-i' ? '-1' : '') }); };
  A.acts.cagTab = el => { G.tab = el.getAttribute('data-t'); G.msg = ''; if (G.tab === 'perfil' && A.ctrPerfilLoad) A.ctrPerfilLoad(); if (G.tab === 'cob' && A.ccobLoad) A.ccobLoad(); if (G.tab === 'rep' && A.crepLoad) A.crepLoad(); if ((G.tab === 'odon' || G.tab === 'inicio' || G.tab === 'invit') && A.centroLoad) A.centroLoad().then(() => A.render.ctrpan()); A.render.ctrpan(); };
  A.acts.cagApr = async el => { try { await api('ov_center_set', { p_member: el.getAttribute('data-m'), p_status: 'activo', p_room: null }); G.msg = ''; A.toast('Odontólogo aprobado.'); } catch (e) { G.msg = 'No se pudo aprobar.'; } if (A.centroLoad) await A.centroLoad(); await load(); };
  A.acts.cagInvite = async () => {
    const txt = (($('#cagInv') || {}).value || ''); G.invTxt = txt;
    const list = txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split(/[,;\t]/); return { name: (p[0] || '').trim(), room: (p.slice(1).join(' ') || '').trim(), admin: !!(($('#cagInvAdm') || {}).checked) }; });
    if (!list.length) { G.msg = 'Escribí al menos un odontólogo.'; A.render.ctrpan(); return; }
    try { G.inv = await api('ov_center_invite', { p_list: list }); G.msg = ''; G.invTxt = ''; A.toast('Invitaciones creadas.'); } catch (e) { G.msg = 'No se pudieron crear las invitaciones.'; }
    A.render.ctrpan();
  };
  A.acts.cagInvCopy = () => { const c = boss() && A.centroInfo().center; if (!c || !G.inv) return; const t = G.inv.map(i => i.name + (i.room ? ' (consultorio ' + i.room + ')' : '') + ': ' + PUB + encodeURIComponent(c.code) + '&i=' + encodeURIComponent(i.token)).join('\n'); A.acts.cagCopy({ getAttribute: () => t }); };
  A.acts.goAgenda = () => { S.tab = 'agenda'; S.panel = null; A.refresh(); window.scrollTo(0, 0); };
  A.acts.cagCopy = el => { const t = el.getAttribute('data-t'); try { navigator.clipboard.writeText(t).then(() => A.toast('Copiado.'), () => A.toast('No se pudo copiar.')); } catch (e) { A.toast('No se pudo copiar.'); } };
  A.acts.cagOpen = () => { if (!real()) return; if (A.hideDrawer) A.hideDrawer(); if (S.modal) { S.modal = null; A.renderModal(); } G.day = today(); G.book = null; G.tab = (can || boss()) ? 'agenda' : 'inicio'; S.tab = 'ctrpan'; S.panel = null; A.refresh(); window.scrollTo(0, 0); who().then(() => paint()); if (A.ccobLoad) A.ccobLoad(); if (A.centroLoad) A.centroLoad().then(() => paint()); load(); };
  A.acts.ctrOpen = A.acts.cagOpen;
  A.acts.cagDay = el => { const n = +el.getAttribute('data-n'), od = G.day; if (n !== 0 && G.view === 'mes') { const x = A.parse(G.day); G.day = A.key(new Date(x.getFullYear(), x.getMonth() + n, 1)); } else G.day = n === 0 ? today() : A.add(G.day, G.view === 'semana' ? n * 7 : n); G.slide = G.day === od ? '' : G.day > od ? 'l' : 'r'; load(); };
  A.chg.cagDate = el => { if (/^\d{4}-\d\d-\d\d$/.test(el.value)) { G.day = el.value; load(); } };
  A.acts.cagReload = () => load();
  A.ins.cagQ = el => { G.q = el.value; const pos = el.selectionStart; A.render.ctrpan(); const i = $('#cagQ'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { /* nada */ } } };

  A.acts.cagSel = el => { G.sel = el.getAttribute('data-k') || ''; A.render.ctrpan(); };
  /* ---------- 1.104: la secretaría mueve, cambia el motivo o cancela un turno de un odontólogo vinculado (le llega como pedido y su app lo aplica) ---------- */
  A.acts.cagApptOpen = el => {
    const h = el.getAttribute('data-h'), i = el.getAttribute('data-i'), d = el.getAttribute('data-d');
    const r = (((G.data || {}).days || {})[d] || []).filter(x => x.m === h && String(x.i) === i)[0]; if (!r) return;
    const dn = ((G.data && G.data.dentists) || []).filter(x => x.m === h)[0];
    S.modal = { type: 'cagAppt', h, i, d, r, dn: (dn && dn.name) || 'Odontólogo', msg: '' }; A.renderModal(); if (A.cagRegLoad) A.cagRegLoad(S.modal);
  };
  MF.cagAppt = m => {
    const r = m.r, pa = (G.acts || []).filter(a => a.m === m.h && a.appt === String(m.i)).slice(0, 1)[0];
    const st = pa ? (pa.status === 'pendiente' ? '⏳ Pedido enviado: esperando que ' + esc(m.dn) + ' lo aplique.' : pa.status === 'aplicado' ? '✔ El último pedido ya se aplicó.' : '✖ No se pudo aplicar: ' + esc(pa.note || 'el odontólogo no pudo hacerlo') + '.') : '';
    return A.modalShell('Turno de ' + m.dn,
      '<p class="m-lead"><b>' + esc(A.fmtLong(m.d)) + ' · ' + A.mm(r.t) + '</b><br>' + esc(r.n || 'Paciente') + (r.w ? ' · ' + esc(r.w) : '') + ' · ' + esc(stTxt(r.s)) + '</p>' + (st ? '<p class="small-note">' + st + '</p>' : '') +
      '<div class="row-btns">' + waB({ h: m.h, i: m.i, s: r.t, n: r.n || '', st: r.s, p: r.p || telMemo[telKey(m.h, m.d, r.t, r.n || '')] || '' }, m.d, true) + '<button class="btn" data-act="cagSobre">+ Sobreturno a las ' + A.mm(r.t) + '</button>' + (A.cagHCBtn ? A.cagHCBtn({ h: m.h, i: m.i, day: m.d }) : '') + '</div>' +
      '<h3 class="sl-h">Estado del turno</h3><div class="row-btns"><button class="btn primary" data-act="cagApptAct" data-a="estado" data-st="llego">✔ Llegó el paciente</button><button class="btn" data-act="cagApptAct" data-a="estado" data-st="confirmado">Confirmado</button><button class="btn" data-act="cagApptAct" data-a="estado" data-st="ausente">No vino</button></div><p class="small-note">«Llegó» le avisa al odontólogo y el paciente aparece en la sala de espera y en los televisores.</p>' +
      '<h3 class="sl-h">Cambiar el motivo</h3><div class="row2"><div class="field"><input id="caW" type="text" value="' + esc(r.w || '') + '" aria-label="Motivo"></div><button class="btn" data-act="cagApptAct" data-a="motivo">Cambiar</button></div>' +
      '<h3 class="sl-h">Mover o cambiar la duración</h3><div class="row3"><div class="field"><label for="caD">Día</label><input id="caD" type="date" value="' + esc(m.d) + '"></div><div class="field"><label for="caT">Hora</label><input id="caT" type="time" value="' + esc(A.mm(r.t)) + '"></div>' + durSel('caDu', r.d || 30) + '</div><div class="row-btns"><button class="btn" data-act="cagApptAct" data-a="mover">Guardar cambio</button></div>' +
      (m.r.s === 'pedido' ? '<p class="small-note">Este turno recién se dio: la agenda del odontólogo todavía no lo recibió. Podés marcar igual que llegó; se le aplica apenas lo reciba.</p>' : '') + '<p class="small-note">Los cambios los aplica la agenda del odontólogo en un minuto. Si el horario nuevo está ocupado, no se mueve y te lo avisa acá.</p>' + (m.msg ? '<p class="m-msg">' + esc(m.msg) + '</p>' : '') + (A.cagRegHTML ? A.cagRegHTML(m) : ''),
      '<button class="btn" data-act="closeModal">Cerrar</button><button class="btn danger" data-act="cagApptAct" data-a="cancelar">Cancelar el turno</button>', true);
  };
  A.acts.cagApptAct = async el => {
    const m = S.modal; if (!m || m.type !== 'cagAppt') return; const a = el.getAttribute('data-a'), v = id => (($('#' + id) || {}).value || '').trim();
    const data = {}; if (a === 'estado') data.st = el.getAttribute('data-st') || 'llego'; if (a === 'motivo') { data.what = v('caW'); if (!data.what) { m.msg = 'Escribí el motivo.'; A.renderModal(); return; } }
    if (a === 'mover') { const t = toMin(v('caT')); if (!/^\d{4}-\d\d-\d\d$/.test(v('caD')) || t == null) { m.msg = 'Elegí día y hora.'; A.renderModal(); return; } data.date = v('caD'); data.start = String(t);
      const du = +v('caDu') || 0, old = m.r.d || 30;
      if (du && du !== old) {
        data.what = 'du:' + du;
        /* alargarlo no puede pisar un turno que antes no pisaba (la agenda del odontólogo lo rechazaría) */
        const hit = (((G.data || {}).days || {})[data.date] || []).filter(x => x.m === m.h && String(x.i) !== String(m.i) && x.s !== 'cancelado' && x.t < t + du && t < x.t + (x.d || 30) && !(data.date === m.d && x.t < m.r.t + old && m.r.t < x.t + (x.d || 30)))[0];
        if (du > old && hit) { m.msg = 'Con ' + du + ' minutos se pisa con el turno de las ' + A.mm(hit.t) + '. Mové primero ese turno o elegí menos tiempo.'; A.renderModal(); return; }
      }
    }
    if (a === 'cancelar' && !confirm('¿Cancelar este turno? Le llega el pedido al odontólogo.')) return;
    const was = Object.assign({}, m.r);
    try { await api('ov_cag_act', { p_h: m.h, p_appt: String(m.i), p_act: a, p_data: data }); if (a === 'mover' && data.date === m.d) noteMv(m.h, m.i, m.d, +data.start, duOf(data.what)); if (a === 'mover') offerMv(m.h, was, m.d, data.date, +data.start, m.dn); if (a === 'estado' || a === 'cancelar') G.ovr[m.h + '|' + m.i] = { from: m.r.s, to: a === 'cancelar' ? 'cancelado' : ({ llego: 'llego', confirmado: 'confirmado', ausente: 'ausente', pendiente: 'pendiente' }[data.st] || m.r.s), at: Date.now() }; S.modal = null; A.renderModal(); A.toast(a === 'estado' && data.st === 'llego' ? 'Avisamos al odontólogo: llegó el paciente.' : 'Pedido enviado al odontólogo.'); load(); } catch (e) { m.msg = 'No se pudo enviar el pedido. Revisá la conexión.'; A.renderModal(); }
  };
  /* el odontólogo vinculado aplica los pedidos del centro en su agenda */
  let claiming = false;
  async function claimActs() {
    if (claiming || !real() || !inCenter() || navigator.onLine === false) return;
    claiming = true;
    try {
      let rows = []; try { rows = (await api('ov_cag_acts_pending')) || []; } catch (e) { return; }
      if (!rows.length) return;
      if (A.tnClaim) { try { await A.tnClaim(); } catch (e) { /* nada */ } }   /* primero baja los turnos nuevos: el pedido puede ser sobre uno que recién llegó */
      for (const r of rows) {
        const d = r.data || {}; let a = null, ak = '';
        for (const k in S.days) { const f = (S.days[k] || []).filter(x => String(x.id) === String(r.appt) || (x.code && String(x.code) === String(r.appt)))[0]; if (f) { a = f; ak = k; break; } }
        let st = 'aplicado', note = '';
        A.regAs = d.byName ? d.byName + ' (centro)' : 'El centro';
        if (!a || a.status === 'cancelado') { st = 'rechazado'; note = 'El turno ya no está en la agenda'; }
        else if (r.act === 'estado') {
          const ns = String(d.st || '');
          if (ns === 'llego') {
            if (a.status === 'llego') { /* ya estaba */ }
            else if (a.status === 'en-atencion' || a.status === 'atendido') { st = 'rechazado'; note = 'El paciente ya estaba en atención'; }
            else { const hh = new Date(); A.mutate([a.date], () => { a.status = 'llego'; a.arr = String(hh.getHours()).padStart(2, '0') + ':' + String(hh.getMinutes()).padStart(2, '0'); a.rem = 'confirmo'; }); }
          } else if (['confirmado', 'ausente', 'pendiente'].indexOf(ns) >= 0) A.setStatus(a.id, ns);
          else { st = 'rechazado'; note = 'Estado no válido'; }
        }
        else if (r.act === 'cancelar') A.setStatus(a.id, 'cancelado');
        else if (r.act === 'motivo') A.mutate([a.date], () => { a.what = String(d.what || '').slice(0, 120); });
        else if (r.act === 'mover') {
          const du = duOf(d.what) || a.dur || 30, n = { pro: a.pro, date: d.date, start: +d.start, dur: du, sobre: a.sobre };
          if (A.conflicts && A.conflicts(n, a.id).length) { st = 'rechazado'; note = 'Ese horario está ocupado'; }
          else { const od = ak; A.mutate([od, d.date], () => { const L = A.day(od), x = L.indexOf(a); if (x >= 0) L.splice(x, 1); a.date = d.date; a.start = +d.start; a.dur = du; A.day(d.date).push(a); }); }
        }
        A.regAs = '';
        const what = r.act === 'estado' ? (d.st === 'llego' ? 'marcaron que llegó' : 'cambiaron el estado del turno') : r.act === 'cancelar' ? 'cancelaron el turno' : r.act === 'motivo' ? 'cambiaron el motivo' : duOf(d.what) ? 'cambiaron la duración o el horario del turno' : 'movieron el turno', pn = (A.PAT && a && A.PAT(a.pid) && A.PAT(a.pid).name) || 'un paciente';
        if (A.nfAdd) A.nfAdd({ id: 'cagact:' + r.id, k: 'info', t: st === 'aplicado' ? 'El centro cambió un turno' : 'El centro pidió un cambio que no se pudo hacer', b: st === 'aplicado' ? 'La secretaría del centro ' + what + ' de ' + pn + '.' : 'No se pudo: ' + note + '.', act: '' });
        A.toast(st === 'aplicado' ? 'El centro ' + what + ' de ' + pn + '.' : 'Pedido del centro no aplicado: ' + note + '.');
        try { await api('ov_cag_act_done', { p_id: r.id, p_status: st, p_note: note }); } catch (e) { /* se reintenta */ }
      }
      A.saveNow(); A.refresh(); publish(true);
    } finally { claiming = false; A.regAs = ''; }
  }
  A.cagClaimActs = claimActs;
  setInterval(claimActs, 6000); document.addEventListener('visibilitychange', () => { if (!document.hidden) claimActs(); }); setTimeout(claimActs, 11000);

  /* ---------- 4. dar un turno (mismo camino que el turnero del centro: el horario tiene que estar libre y le llega al odontólogo) ---------- */
  const names = () => { const m = {}; ((G.data && G.data.dentists) || []).forEach(x => { m[x.m] = x.name || 'Odontólogo'; }); return m; };
  A.acts.cagNew = async el => {
    const h = el && el.getAttribute && el.getAttribute('data-h') || '';
    const keep = el && el.getAttribute && el.getAttribute('data-keep') && G.book ? G.book.f : {};        /* no perder el paciente ya elegido */
    G.book = { step: 'k', h, k: '', motives: null, days: null, pick: null, msg: '', f: keep }; S.modal = { type: 'cag' }; A.renderModal();
    try { const r = await api('ov_cbook_get', { p_code: G.data.code }); G.book.motives = (r && r.motives) || []; if (!r || !r.ok) G.book.msg = (r && r.msg) || 'El turnero del centro no está disponible.'; }
    catch (e) { G.book.msg = 'No se pudo traer los motivos.'; }
    A.renderModal();
  };
  /* 1.165: «Dar turno» desde «Pacientes»: el mismo camino, con el paciente ya puesto */
  A.cagNewFor = async p => {
    if (!G.data) await load();
    if (!G.data || !G.data.code) { A.toast('No se pudo traer la agenda del centro. Revisá la conexión.'); return; }
    const dni = String(p.dni || '').replace(/\D/g, ''), loc = (A.PATS || []).filter(x => String(x.dni || '').replace(/\D/g, '') === dni)[0];
    G.book = { step: 'k', h: '', k: '', motives: null, days: null, pick: null, msg: '', f: { pid: null, dir: true, first: p.first || (loc && loc.first) || '', last: p.last || (loc && loc.last) || '', dni, phone: p.phone || (loc && loc.phone) || '', cov: p.cov && p.cov !== 'Particular' ? p.cov : '', afil: p.afil || (loc && loc.afil) || '' } };
    const bk = G.book; S.modal = { type: 'cag' }; A.renderModal();
    try { const r = await api('ov_cbook_get', { p_code: G.data.code }); bk.motives = (r && r.motives) || []; if (!r || !r.ok) bk.msg = (r && r.msg) || 'El turnero del centro no está disponible.'; }
    catch (e) { bk.msg = 'No se pudo traer los motivos.'; }
    if (G.book === bk) A.renderModal();
  };
  /* sin horarios libres (o fuera de hora): elegir odontólogo, día y hora a mano, sin perder el paciente */
  A.acts.cagByHand = () => {
    const bk = G.book, first = ((G.data && G.data.dentists) || [])[0]; if (!bk) return;
    const h = bk.h || (first && first.m); if (!h) { A.toast('Todavía no hay odontólogos para dar turnos.'); return; }
    const d = today(); bk.free = true; bk.step = 'form'; bk.pick = { date: d, t: freeAt('l:' + h, d), du: stepOfH(h), h, pro: '' };
    bk.f.du = stepOfH(h); bk.f.k = bk.k || bk.f.k; bk.busy = busyAt(bk); if (bk.busy) bk.f.over = true; bk.msg = ''; A.renderModal();
  };
  A.acts.cagBack = () => { G.book = null; S.modal = null; A.renderModal(); load(); };
  A.chg.cagK = async el => {
    const bk = G.book; bk.k = el.value; bk.days = null; bk.pick = null; bk.msg = ''; bk.open = bk.h || ''; if (!bk.k) { A.renderModal(); return; }
    A.renderModal();
    try { const r = await api('ov_cbook_slots', { p_code: G.data.code, p_k: bk.k, p_h: bk.h || null }); bk.days = (r && r.days) || {}; }
    catch (e) { bk.msg = 'No se pudieron traer los horarios.'; }
    A.renderModal();
  };
  A.acts.cagPick = el => { const bk = G.book; bk.pick = { date: el.getAttribute('data-d'), t: +el.getAttribute('data-t'), du: +el.getAttribute('data-du'), h: el.getAttribute('data-h'), pro: el.getAttribute('data-pro') }; bk.f.du = bk.pick.du; bk.f.over = undefined; bk.busy = false; bk.step = 'form'; bk.msg = ''; A.renderModal(); };
  A.acts.cagEdit = () => { G.book.step = 'k'; A.renderModal(); };
  A.cagCode = () => (G.data && G.data.code) || '';
  const roomOf = h => { const x = ((G.data && G.data.dentists) || []).filter(d => d.m === h)[0]; return x && x.room ? 'Consultorio ' + x.room : 'Consultorio sin número'; };
  function bookHTML() {
    const bk = G.book, nm = names();
    if (bk.step === 'form' && bk.pick) {
      const p = bk.pick, f = bk.f, ms = bk.motives || [], dl = (G.data && G.data.dentists) || [], pt = f.pid && A.PAT ? A.PAT(f.pid) : (f.dir ? { name: ((f.first || '') + ' ' + (f.last || '')).trim(), dni: f.dni, cov: f.cov } : null);
      const F = (id, lab, ph, extra) => '<div class="field"><label for="cg_' + id + '">' + lab + '</label><input id="cg_' + id + '" value="' + esc(f[id] || '') + '" placeholder="' + (ph || '') + '" ' + (extra || '') + '></div>';
      let h = '';
      if (bk.free) {
        h += '<div class="row2"><div class="field"><label for="cg_h">Odontólogo</label><select id="cg_h" data-chg="cagFreeChg">' + dl.map(x => '<option value="' + esc(x.m) + '"' + (x.m === p.h ? ' selected' : '') + '>' + esc((x.name || 'Odontólogo') + (x.room ? ' · consultorio ' + x.room : '')) + '</option>').join('') + '</select></div>' +
          '<div class="field"><label for="cg_k">Motivo</label><select id="cg_k"><option value="">Elegí…</option>' + ms.map(m => '<option value="' + esc(m.k) + '"' + (m.k === (f.k || bk.k) ? ' selected' : '') + '>' + esc(m.label) + '</option>').join('') + '</select></div></div>' +
          '<div class="row3"><div class="field"><label for="cg_dt">Día</label><input type="date" id="cg_dt" data-chg="cagFreeChg" value="' + esc(p.date) + '"></div><div class="field"><label for="cg_tm">Hora</label><input type="time" id="cg_tm" step="300" data-chg="cagFreeChg" value="' + A.mm(p.t) + '"></div>' +
          durSel('cg_du', f.du) + '</div>' +
          '<label class="chk"><input type="checkbox" id="cg_over"' + (f.over ? ' checked' : '') + '> Sobreturno (se suma a un horario que ya tiene turno)</label>' + (bk.busy ? '<p class="small-note" style="color:var(--warn)">⚠ A esa hora este odontólogo ya tiene un turno. Si seguís, tildá «Sobreturno».</p>' : '');
        h += '<p class="small-note"><button class="link" data-act="cagNew" data-keep="1">Ver los próximos horarios libres por motivo</button></p>';
      } else h += '<p class="m-lead"><b>' + esc(nm[p.h] || 'Odontólogo') + '</b> · ' + esc(A.fmtLong(p.date)) + ' · ' + A.mm(p.t) + ' <button class="btn small" data-act="cagEdit">Cambiar horario</button></p>' + durSel('cg_du', f.du || p.du, ' data-chg="cagFreeChg"') +
        (bk.busy ? '<p class="small-note" style="color:var(--warn)">⚠ Con esa duración se pisa con otro turno.</p><label class="chk"><input type="checkbox" id="cg_over"' + (f.over ? ' checked' : '') + '> Sobreturno (darlo igual)</label>' : '');
      h += '<div class="field"><label for="cg_q">Paciente</label>' + (pt ? '<div class="block" style="flex-direction:row;justify-content:space-between;align-items:center"><div><b>' + esc(pt.name) + '</b><div class="hint">DNI ' + esc(pt.dni || '—') + ' · ' + esc(pt.cov || 'Particular') + '</div></div><button class="btn small" data-act="cagPatClear">Cambiar</button></div>'
        : '<input id="cg_q" data-in="cagPatQ" autocomplete="off" placeholder="Buscar por nombre, apellido o DNI" value="' + esc(bk.q || '') + '"><div id="cgRes"></div><p class="small-note">¿No está? Cargalo abajo como paciente nuevo.</p>') + '</div>';
      if (!pt) h += '<div class="block"><h3>Paciente nuevo</h3><div class="row2">' + F('first', 'Nombre', '', 'autocomplete="off"') + F('last', 'Apellido', '', 'autocomplete="off"') + '</div><div class="row2">' + F('dni', 'DNI', 'Sin puntos', 'inputmode="numeric"') + F('phone', 'Celular', 'Con característica', 'inputmode="tel"') + '</div>' + '<div class="row2">' + (A.covPickHTML ? A.covPickHTML('cg_', f.cov, f.afil) : F('cov', 'Obra social (opcional)', '')) + '</div></div>';
      h += F('note', 'Nota (opcional)', '');
      return h + (bk.msg ? '<p class="m-msg">' + esc(bk.msg) + '</p>' : '');
    }
    const ms = bk.motives || [], quien = bk.f.dir || bk.f.pid ? ((bk.f.first || '') + ' ' + (bk.f.last || '')).trim() : '';
    let b = (quien ? '<p class="m-lead">Turno para <b>' + esc(quien) + '</b></p><p class="small-note"><button class="link" data-act="cagByHand">Elegir odontólogo, día y hora a mano</button></p>' : '') +
      '<div class="field"><label for="cgK">1 · Motivo de la consulta</label><select id="cgK" data-chg="cagK"><option value="">Elegí…</option>' + ms.map(m => '<option value="' + esc(m.k) + '"' + (m.k === bk.k ? ' selected' : '') + '>' + esc(m.label) + '</option>').join('') + '</select></div>';
    if (bk.motives === null && !bk.msg) b += '<p class="small-note">Trayendo motivos…</p>';
    if (bk.k) {
      const dl = ((G.data && G.data.dentists) || []).filter(x => !bk.h || x.m === bk.h), per = {};
      if (bk.days) Object.keys(bk.days).sort().forEach(d => (bk.days[d] || []).forEach(sl => { ((per[sl.h] = per[sl.h] || {})[d] = per[sl.h][d] || []).push(sl); }));
      b += '<div class="cag-who"><b class="cag-whol">2 · ¿Con qué odontólogo?</b>' + (bk.h ? ' <button class="btn small" data-act="cagAny">Ver todos</button>' : '') + '</div>';
      if (!bk.days && !bk.msg) b += '<p class="small-note">Buscando horarios…</p>';
      else if (bk.days) {
        b += dl.length ? '<div class="cag-docs">' + dl.map(x => {
          const dd = per[x.m] || {}, ks = Object.keys(dd).sort(), n = ks.reduce((q, d) => q + dd[d].length, 0), open = bk.open === x.m && n > 0;
          return '<div class="cag-doc' + (open ? ' open' : '') + (n ? '' : ' none') + '"><button class="cag-dh" data-act="cagDoc" data-h="' + esc(x.m) + '" aria-expanded="' + open + '"' + (n ? '' : ' disabled') + '><span class="cag-dn"><b>' + esc(x.name || 'Odontólogo') + '</b><small>' + esc(x.room ? 'Consultorio ' + x.room : 'Consultorio sin número') + '</small></span><span class="cag-dc">' + (n ? n + ' horario' + (n === 1 ? '' : 's') : 'Sin horarios') + '</span><i aria-hidden="true">' + (open ? '▾' : '▸') + '</i></button>' +
            (open ? '<div class="cag-dd">' + ks.slice(0, 14).map(d => '<h3 class="sl-h">' + esc(A.fmtLong(d)) + '</h3><div class="cag-sl">' + dd[d].map(sl => '<button class="btn small" data-act="cagPick" data-d="' + d + '" data-t="' + sl.t + '" data-du="' + (sl.d || 30) + '" data-h="' + esc(sl.h) + '" data-pro="' + esc(sl.pro || '') + '">' + A.mm(sl.t) + '</button>').join('') + '</div>').join('') + '</div>' : '') + '</div>';
        }).join('') + '</div>' : '<p class="small-note">Todavía no hay odontólogos vinculados.</p>';
        if (!Object.keys(per).length) b += '<p class="small-note">Ningún odontólogo tiene horarios libres para ese motivo. Cada uno carga sus horarios del centro en su agenda. Si querés, tocá un espacio libre de la agenda de todos para dar un turno o un sobreturno igual.</p>';
      }
    }
    return b + (bk.msg ? '<p class="m-msg">' + esc(bk.msg) + '</p>' : '');
  }
  /* buscar al paciente entre los que ya están en la cuenta (incluye los del directorio del centro) */
  const readForm = () => {
    const bk = G.book; if (!bk || bk.step !== 'form') return; const g = id => { const e = $('#cg_' + id); return e ? (e.value || '').trim() : undefined; };
    ['first', 'last', 'dni', 'phone', 'note'].forEach(k => { const v = g(k); if (v !== undefined) bk.f[k] = v; });
    const os = A.covPickRead ? A.covPickRead('cg_') : null; if (os) { bk.f.cov = os.cov; bk.f.afil = os.afil || ''; } else { const v = g('cov'); if (v !== undefined) bk.f.cov = v; }
    { const du = g('du'), ov = $('#cg_over'); if (du !== undefined) bk.f.du = du; if (ov) bk.f.over = !!ov.checked; }
    if (bk.free) {
      const k = g('k'), h = g('h'), dt = g('dt'), tm = g('tm');
      if (k !== undefined) bk.f.k = k;
      if (h) bk.pick.h = h; if (/^\d{4}-\d\d-\d\d$/.test(dt || '')) bk.pick.date = dt; const t = toMin(tm); if (t != null) bk.pick.t = t;
    }
  };
  const hitsAt = (rows, bk) => { const p = bk.pick; return (rows || []).some(r => r.m === p.h && r.s !== 'cancelado' && r.s !== 'horario' && r.t < p.t + (+bk.f.du || 30) && p.t < r.t + (r.d || 30)); };
  const busyAt = bk => hitsAt(((G.data || {}).days || {})[bk.pick.date], bk);
  A.chg.cagFreeChg = () => { const bk = G.book; if (!bk) return; readForm(); bk.busy = busyAt(bk); if (bk.busy && bk.f.over === undefined && bk.free) bk.f.over = true; A.renderModal(); };
  A.ins.cagPatQ = el => {
    const bk = G.book; bk.q = el.value; const host = $('#cgRes'); if (!host) return; const q = A.norm(el.value);
    if (q.length < 2) { host.innerHTML = ''; return; }
    const r = A.searchPats(q, 6); bk.dirQ = el.value;
    const mine = new Set(r.map(x => String(x.dni || '').replace(/\D/g, '')).filter(Boolean));
    api('ov_cpat_search', { p_q: el.value.trim() }).then(L => {   /* y entre los pacientes del directorio del centro */
      if (bk.dirQ !== el.value || !$('#cgRes')) return; bk.dir = (L || []).filter(x => !mine.has(String(x.dni || ''))).slice(0, 6);
      const h2 = $('#cgDir'); if (h2) h2.innerHTML = bk.dir.map((x, i) => '<button data-act="cagDirPick" data-i="' + i + '"><b>' + esc(((x.first || '') + ' ' + (x.last || '')).trim()) + '</b> · DNI ' + esc(x.dni || '—') + ' <span class="muted">· del centro</span></button>').join('');
    }).catch(() => { /* nada */ });
    host.innerHTML = '<div class="mini-list">' + r.map(x => '<button data-act="cagPatPick" data-pid="' + esc(x.id) + '"><b>' + esc(x.name) + '</b> · DNI ' + esc(x.dni || '—') + ' <span class="muted">· ' + esc(x.cov || '') + '</span></button>').join('') + '<div id="cgDir"></div>' + (r.length ? '' : '<p class="small-note">Si no aparece, cargalo abajo como paciente nuevo.</p>') + '</div>';
  };
  A.acts.cagDirPick = el => {
    readForm(); const bk = G.book, x = (bk.dir || [])[+el.getAttribute('data-i')]; if (!x) return;
    bk.f.pid = null; bk.f.dir = true; bk.f.first = x.first || ''; bk.f.last = x.last || ''; bk.f.dni = String(x.dni || ''); bk.f.phone = String(x.phone || ''); bk.f.cov = x.cov && x.cov !== 'Particular' ? x.cov : ''; bk.f.afil = x.afil || ''; A.renderModal();
  };
  A.acts.cagPatPick = el => {
    readForm(); const bk = G.book, x = A.PAT && A.PAT(el.getAttribute('data-pid')); if (!x) return;
    bk.f.pid = x.id; bk.f.dir = false; bk.f.first = x.first || ''; bk.f.last = x.last || ''; bk.f.dni = String(x.dni || ''); bk.f.phone = String(x.phone || ''); bk.f.cov = x.cov && x.cov !== 'Particular' ? x.cov : ''; bk.f.afil = x.afil || ''; A.renderModal();
  };
  A.acts.cagPatClear = () => { readForm(); const bk = G.book; bk.f.pid = null; bk.f.dir = false; bk.f.first = bk.f.last = bk.f.dni = bk.f.phone = bk.f.cov = bk.f.afil = ''; A.renderModal(); };
  A.acts.cagDoc = el => { const bk = G.book, h = el.getAttribute('data-h'); bk.open = bk.open === h ? '' : h; A.renderModal(); };
  A.acts.cagAny = () => { G.book.h = ''; if (G.book.k) A.chg.cagK({ value: G.book.k }); else A.renderModal(); };
  /* tocar un espacio libre de la agenda de todos: dar un turno o un sobreturno ahí mismo */
  const stepOfH = h => (((G.data || {}).step || {})[h]) || 30;
  A.cagFree = async (key, date, t) => {
    if (!key) return;
    if (key.indexOf('o:') === 0) { if (A.openNewAppt) A.openNewAppt({ pro: key.slice(2), date, start: t }); return; }
    if (key.indexOf('l:') !== 0 || !G.data) return;
    const h = key.slice(2);
    G.book = { step: 'form', free: true, h, k: '', motives: null, days: null, pick: { date, t, du: stepOfH(h), h, pro: '' }, msg: '', f: { du: stepOfH(h) } }; G.book.busy = busyAt(G.book); if (G.book.busy) G.book.f.over = true; S.modal = { type: 'cag' }; A.renderModal();
    try { const r = await api('ov_cbook_get', { p_code: G.data.code }); G.book.motives = (r && r.motives) || []; if (!r || !r.ok) G.book.msg = (r && r.msg) || 'El turnero del centro no está disponible.'; }
    catch (e) { G.book.msg = 'No se pudo traer los motivos.'; }
    A.renderModal();
  };
  document.addEventListener('click', e => {
    const gb = e.target && e.target.closest && e.target.closest('.cag-gw .gb'); if (!gb || e.target.closest('.blk,.cag-tb,button,a')) return;
    const r = gb.getBoundingClientRect(), a = +gb.getAttribute('data-a');
    let t = a + Math.floor((e.clientY - r.top) / SH) * 15;
    const k = gb.getAttribute('data-k') || '';                                  /* 1.162: el toque cae en el comienzo de un turno de ese odontólogo */
    if (k.indexOf('l:') === 0) { const c = colsOf(gb.getAttribute('data-dt')).filter(x => x.key === k)[0], h = ((c && c.hrs) || []).filter(x => t >= x[0] && t < x[1])[0], st = stepOfH(k.slice(2)); if (h) t = h[0] + Math.floor((t + 14 - h[0]) / st) * st; }
    if (isFinite(t)) A.cagFree(gb.getAttribute('data-k'), gb.getAttribute('data-dt'), t);
  });
  /* 1.141: «+ Turno» y «+» de cada columna: el primer hueco libre del día (se puede cambiar en el formulario) */
  const freeAt = (key, date) => {
    const c = colsOf(date).filter(x => x.key === key)[0], t = (c && c.t) || [], hrs = c && c.hrs && c.hrs.length ? c.hrs.slice().sort((p, q) => p[0] - q[0]) : [[540, 1080]];
    const min = date === today() && A.nowMin ? Math.ceil(A.nowMin() / 15) * 15 : 0;
    const own = String(key).indexOf('l:') === 0, du = own ? stepOfH(key.slice(2)) : 30, inc = own ? du : 15;
    for (let i = 0; i < hrs.length; i++) for (let m = hrs[i][0] + Math.ceil(Math.max(0, min - hrs[i][0]) / inc) * inc; m + du <= hrs[i][1]; m += inc) if (!t.some(x => x.s < m + du && m < x.s + x.d)) return m;
    return Math.min(1380, Math.max(hrs[0][0], min));
  };
  const newIn = (key, date) => { const d = date < today() ? today() : date; A.cagFree(key, d, freeAt(key, d)); };
  A.acts.cagNewCol = el => newIn(el.getAttribute('data-k'), el.getAttribute('data-dt') || G.day);
  A.acts.cagNewTop = () => {
    const cols = colsOf(G.day), first = ((G.data && G.data.dentists) || [])[0];
    const key = (cols.filter(c => c.key === G.sel)[0] || cols.filter(c => c.key.indexOf('l:') === 0)[0] || cols[0] || {}).key || (first ? 'l:' + first.m : '');
    if (!key) { A.toast('Todavía no hay odontólogos para dar turnos.'); return; }
    newIn(key, G.day);
  };
  A.acts.cagSobre = () => { const m = S.modal; if (!m || m.type !== 'cagAppt') return; const h = m.h, d = m.d, t = m.r.t; S.modal = null; A.renderModal(); A.cagFree('l:' + h, d, t); };
  A.acts.cagSave = async () => {
    readForm(); const bk = G.book, p = bk.pick;
    if (bk.free && !bk.f.k) { bk.msg = 'Elegí el motivo del turno.'; A.renderModal(); return; }
    const own = !!(bk.free || (+bk.f.du && +bk.f.du !== +p.du));
    if (own) {
      bk.busy = busyAt(bk);
      if (!((G.data || {}).days || {})[p.date]) {   /* un día fuera de lo que se ve en pantalla: se pregunta por ese día */
        try { const L = await api('ov_cag_list', { p_from: p.date, p_to: p.date }); bk.busy = hitsAt(((L || {}).days || {})[p.date], bk); } catch (e) { /* sin conexión: se sigue */ }
      }
    }
    if (own && bk.busy && !bk.f.over) { bk.msg = 'A esa hora ya hay un turno: tildá «Sobreturno» para darlo igual, o cambiá la hora.'; A.renderModal(); return; }
    const dg = x => String(x || '').replace(/\D/g, '').length, miss = [];
    if (bk.f.first.length < 2) miss.push('el nombre'); if (bk.f.last.length < 2) miss.push('el apellido');
    if (miss.length) { bk.msg = 'Falta ' + miss.join(' y ') + ' del paciente.'; A.renderModal(); return; }
    if (dg(bk.f.dni) < 6 && dg(bk.f.phone) < 8) { bk.msg = 'Poné el DNI o el celular del paciente (alguno de los dos, para encontrarlo después).'; A.renderModal(); return; }
    if (bk.f.dni && dg(bk.f.dni) < 6) { bk.msg = 'Ese DNI parece incompleto: revisalo o dejalo vacío.'; A.renderModal(); return; }
    const req = { type: bk.free ? bk.f.k : bk.k, date: p.date, start: p.t, pro: p.pro, dur: own ? (+bk.f.du || 30) : p.du, first: bk.f.first, last: bk.f.last, dni: bk.f.dni, phone: bk.f.phone, cov: bk.f.cov, afil: bk.f.afil || '', note: bk.f.note || (bk.f.over ? 'Sobreturno dado por la secretaría del centro' : 'Dado por la secretaría del centro') };
    try {
      /* 1.166.4: la secretaría no usa el pedido del turnero público (tiene un tope contra abusos: 30 por hora por odontólogo y 3 por día por paciente) */
      if (!own) {   /* elegido de la lista: que siga libre */
        const s = await api('ov_cbook_slots', { p_code: G.data.code, p_k: bk.k, p_h: p.h });
        if (s && s.ok && !((s.days || {})[p.date] || []).some(x => x.t === p.t && x.h === p.h && (x.pro || '') === (p.pro || ''))) { A.toast('Ese horario ya no está libre. Elegí otro.'); bk.step = 'k'; A.chg.cagK({ value: bk.k }); return; }
      }
      const r = await api('ov_cag_book', { p_h: p.h, p_req: req, p_over: !!bk.f.over });
      if (!r || !r.ok) { bk.msg = (r && r.msg) || 'No se pudo dar el turno.'; A.renderModal(); return; }
      A.toast((bk.f.over ? 'Sobreturno dado.' : 'Turno dado.') + ' Le llega al odontólogo en un minuto.'); if (bk.f.phone) telMemo[telKey(p.h, p.date, p.t, (bk.f.first + ' ' + bk.f.last).trim())] = bk.f.phone; G.nb = { h: p.h, t: p.t, d: p.date }; (G.opt = (G.opt || []).filter(o => Date.now() - o.at < 240000)).push({ h: p.h, day: p.date, s: p.t, d: req.dur, p: bk.f.phone || '', n: (bk.f.first + ' ' + bk.f.last).trim(), w: bk.free ? (((bk.motives || []).filter(m => m.k === bk.f.k)[0] || {}).label || '') : (((bk.motives || []).filter(m => m.k === bk.k)[0] || {}).label || ''), at: Date.now() }); G.slide = p.date > G.day ? 'l' : 'r'; G.day = p.date; G.book = null; S.modal = null; A.renderModal(); await load();
    } catch (e) { bk.msg = (e.status === 404 || /could not find the function|schema cache/i.test(String(e.message))) ? 'Falta correr el SQL nuevo en Supabase (centro-turno.sql).' : 'No se pudo dar el turno. Revisá la conexión.'; A.renderModal(); }
  };

  const css = document.createElement('style'); css.id = 'ovApp188';
  css.textContent = '.cag-wait{border:1px solid var(--line);background:var(--surface);border-radius:14px;padding:10px 12px;margin:8px 0}.cag-wait0{display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--ink-2)}.cag-wait0 b{color:var(--ink)}.cag-wh{display:flex;gap:8px;align-items:center}.cag-wait ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}.cag-wait li{display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding-top:6px}.cag-wait li>div{flex:1;min-width:0;display:flex;flex-direction:column}.cag-wait small{color:var(--ink-2)}.cag-wm{font-family:var(--f-mono);font-weight:700;color:var(--ok)}.cag-wm.late{color:var(--red)}.cgh{display:grid;gap:8px;margin:8px 0}.cgh-day{border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--surface);display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}.cgh-day.on2{background:var(--accent-soft)}.cgh-h{min-width:64px}.cgh-r{display:flex;gap:6px;align-items:center}.cgh-r input{min-width:0;width:7.4em}.cag-seg{display:flex;max-width:100%;overflow-x:auto;scrollbar-width:none;margin:6px 0 10px}.cag-seg::-webkit-scrollbar{display:none}.cag-seg button{flex:0 0 auto;white-space:nowrap}.cag-gw{margin-top:6px}.blk.cag-pend{outline:2px dashed var(--warn);outline-offset:-2px}.cag .ag-title{margin:0}.cag-chk{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:4px;font-size:14px}.cag-chk li.ok{color:var(--ok)}.cag-chk li.bad2{color:var(--red)}.cag-chk small{display:block;color:var(--ink-2);font-size:13px}.cag-dg{margin:8px 0 0}.cag-chips .btn{font-size:14px;padding:8px 14px}.cgg-t.pend{border-style:dashed}.cgg-t.pend small:last-child{color:var(--warn)}.cgg{display:grid;grid-template-columns:48px repeat(var(--n),minmax(170px,1fr));overflow-x:auto;border:1px solid var(--line);border-radius:12px;background:var(--surface)}.cgg-hd{height:48px;box-sizing:border-box;padding:6px 8px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;position:sticky;top:0;background:var(--surface-2)}.cgg-hd span{font-size:12px;color:var(--ink-2)}.cgg-c{border-left:1px solid var(--line)}.cgg-bd{position:relative;background-image:linear-gradient(var(--line) 1px,transparent 1px);background-size:100% 54px}.cgg-ax .cgg-bd span{position:absolute;left:4px;font-size:11px;color:var(--ink-2);transform:translateY(-6px)}.cgg-t{position:absolute;left:3px;right:3px;box-sizing:border-box;overflow:hidden;text-align:left;font:inherit;font-size:12.5px;line-height:1.25;padding:3px 6px;border:1px solid var(--accent);border-radius:8px;background:var(--accent-soft);color:var(--ink);cursor:default}button.cgg-t{cursor:pointer}.cgg-t small{display:block;color:var(--ink-2)}.cgg-t.ok{border-color:var(--ok)}.cgg-t.bad{border-color:var(--red);opacity:.7}.cgg-t.warn{border-color:var(--warn)}.cgm-h,.cgm-g{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.cgm-h span{text-align:center;font-size:12px;color:var(--ink-2)}.cgm-g{margin-top:4px}.cgm-d{min-height:64px;text-align:left;font:inherit;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);padding:6px;cursor:pointer;display:flex;flex-direction:column;gap:2px}.cgm-d span{font-size:12px;color:var(--accent)}.cgm-d.has{background:var(--accent-soft)}.cgm-d.hoy{border-color:var(--accent);border-width:2px}.cgm-x{min-height:64px}' +
    '.cag-own header span{color:var(--accent)}.cag-tb{display:grid;gap:1px;text-align:left;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;width:100%}.cag-ban{display:grid;gap:3px;border-radius:12px;padding:12px 14px;margin:0 0 12px;border:1px solid var(--line);background:var(--surface-2)}.cag-ban b{font-size:16px}.cag-ban span{font-size:13.5px;color:var(--ink-2)}.cag-ban.ok{border-color:var(--ok)}.cag-ban.warn{border-color:var(--warn)}.cag-ban.bad{border-color:var(--red)}.cag-how{padding-left:20px;display:grid;gap:6px;font-size:14px;color:var(--ink-2)}.cag{max-width:1200px;margin:0 auto;padding:0 16px 40px}.cag.cag-wide{max-width:none;padding:0 0 40px}' +
    /* 1.161: la agenda ocupa todo el ancho y cada odontólogo se distingue mejor */
    '.cag-wide .cag-gw{border-radius:16px;box-shadow:0 6px 22px rgba(0,0,0,.07)}.cag-wide .cag-gw .gh{background:var(--surface-2);box-shadow:inset 0 3px 0 var(--accent);align-items:stretch;text-align:center;padding-left:6px;padding-right:40px}.cag-wide .cag-gw .gh span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cag-wide .cag-gw .gh b{display:block;min-width:0;font-size:13px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.cag-wide .cag-gw .gcol+.gcol{border-left:1px solid var(--line)}.cag-wide .cag-gw .gcol:nth-child(odd) .gb{background-color:color-mix(in srgb,var(--accent) 4%,transparent)}.cag-wide .cag-gw .blk{border-radius:10px}.cag-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}.cag-tabs .btn{font-size:16px;padding:12px 18px}.cag-sec{border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:14px;margin:0 0 14px}.cag-sec h2{margin:0 0 8px;font-size:18px}.cag-sec textarea{width:100%;box-sizing:border-box;margin:6px 0}.cag-ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}.cag-ul li{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--line);border-radius:10px}.cag-ul li b{flex:1;min-width:140px}.cag-ul li span{color:var(--ink-2);font-size:14px}.cag-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.cag-day{flex:1;min-width:150px;text-align:center;font-size:17px}.cag-date{border:1px solid var(--line);border-radius:8px;padding:6px;background:var(--surface);color:var(--ink)}' +
    '.cag-f{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.cag-f input{flex:1;min-width:180px}' +
    '.cag-grid{display:flex;gap:10px;overflow-x:auto;padding-bottom:8px;align-items:flex-start}.cag-col{flex:0 0 210px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);padding:8px;display:flex;flex-direction:column;gap:6px}' +
    '.cag-col header{display:flex;flex-direction:column}.cag-col header span{font-size:12px;color:var(--ink-2)}.cag-col ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}' +
    '.cag-t{display:grid;grid-template-columns:auto 1fr;gap:0 8px;border-left:3px solid var(--accent);background:var(--surface);border-radius:6px;padding:4px 6px}.cag-t b{grid-row:span 2;font-family:var(--f-mono);font-size:13px}.cag-t .cag-n{font-size:13px;font-weight:600}.cag-t small{color:var(--ink-2);font-size:11px}' +
    '.cag-t.ok{border-left-color:var(--ok)}.cag-t.bad{border-left-color:var(--red)}.cag-t.warn{border-left-color:var(--warn)}.cag-e{margin:0;font-size:12px;color:var(--ink-2)}.cag-sl{display:flex;gap:6px;flex-wrap:wrap}' +
    '.cag-who{display:flex;align-items:center;gap:8px;margin:12px 0 6px}.cag-docs{display:grid;gap:8px}.cag-doc{border:1px solid var(--line);border-radius:12px;background:var(--surface);overflow:hidden}.cag-doc.open{border-color:var(--accent)}.cag-doc.none{opacity:.6}.cag-dh{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:10px 12px;cursor:pointer}.cag-dn{flex:1;display:flex;flex-direction:column;min-width:0}.cag-dn small{color:var(--ink-2)}.cag-dc{font-size:13px;font-weight:700;color:var(--accent)}.cag-doc.none .cag-dc{color:var(--ink-2);font-weight:400}.cag-dd{padding:0 12px 12px;border-top:1px solid var(--line)}.cag-gw .gb{cursor:pointer}.cag-gw.slide-l{animation:slideL .26s ease-out}.cag-gw.slide-r{animation:slideR .26s ease-out}.cag-gw .blk{transition:transform .12s ease,box-shadow .12s ease}.cag-gw .blk:active{transform:scale(.98)}.cag-doc{transition:border-color .15s}.cag-dd{animation:popIn .18s ease-out}';
  css.textContent += '.cag-gw .gh{position:relative;padding-right:40px;padding-left:40px}.cag-add{position:absolute;right:6px;top:8px;width:30px;height:30px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--accent);font:800 19px/1 inherit;font-family:var(--f-body,inherit);cursor:pointer}.cag-add:hover{background:var(--accent-soft)}.cag-gw .gcol{min-width:0}.cag-gw .blk .cag-grip{position:absolute;top:1px;right:2px;z-index:3;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:15px;border-radius:8px;background:color-mix(in srgb,var(--surface) 70%,transparent)}.cag-gw .blk.sz-xs .cag-grip{height:18px;top:0}.cag-gw .blk.cag-dragging{opacity:.85;box-shadow:0 8px 22px rgba(0,0,0,.28);z-index:40;transition:none}.cag-hov{position:absolute;left:0;right:0;pointer-events:none;z-index:1;background:color-mix(in srgb,var(--accent) 10%,transparent);border-top:1px dashed var(--accent)}.cag-hov span{position:absolute;right:4px;top:1px;font-size:11px;font-weight:700;color:var(--accent);background:var(--surface);border-radius:6px;padding:0 5px}.cag-tip{position:absolute;left:4px;right:4px;z-index:41;pointer-events:none;background:var(--accent);color:var(--accent-ink);border-radius:8px;padding:2px 8px;font-size:12px;font-weight:800;text-align:center}.cag-off{position:absolute;left:0;right:0;background:var(--surface-2);opacity:.75;pointer-events:none;z-index:0;background-image:repeating-linear-gradient(135deg,transparent 0 6px,var(--line) 6px 7px)}.cag-sub{margin-top:8px;font-size:.92em}';
  document.head.appendChild(css);
})();
