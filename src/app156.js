/* ===== 1.68: SalaVoz · recepción automática: el paciente marca su llegada en un tótem, el televisor muestra la sala de espera y llama al consultorio cuando el profesional aprieta «Pasar paciente»; avisa por voz y imprime la ficha de atención. Servicio aparte: lo habilitan los administradores de ROAN por cuenta (ov_accounts.sala) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const PUBLIC = 'https://odontovoz.com.ar/';
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const lic = () => CL.lic || null;
  /* ¿está habilitado el servicio en esta cuenta? (lo decide ROAN desde el panel de administración) */
  /* en un centro, el odontólogo vinculado usa la SalaVoz del centro aunque su propia cuenta no la tenga */
  const viaCentro = () => { const l = A.centroLink && A.centroLink(); return !!(l && l.sala === true); };
  A.salaOn = () => !!(real() && !off && ((lic() && lic().sala === true) || viaCentro()));
  let off = false;
  const CF = () => A.CFG.sala || (A.CFG.sala = {});
  const save = () => { (A.saveNow || A.save)(); };
  const digits = s => String(s || '').replace(/\D/g, '');
  const hhmm = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  A.salaIsOwner = () => !!(CL.session && CL.session.user && CL.ownerId && CL.session.user.id === CL.ownerId);
  const isOwner = () => A.salaIsOwner();
  /* 1.148: el equipo con el permiso «SalaVoz: manejo completo» (de entrada secretaría y administración) también arma equipos y cambia ajustes */
  A.salaCanManage = () => isOwner() || !!(A.memberRaw && A.memberRaw() && A.perm && A.perm('sala'));
  /* los ajustes viven en la configuración de la cuenta, que el equipo no puede guardar entera: se manda solo la parte de SalaVoz */
  const share = () => { if (isOwner() || !A.salaCanManage()) return; CL.api('/rest/v1/rpc/ov_sala_cfg_save', { method: 'POST', body: { p_sala: CF() } }).catch(e => { if (e && e.status === 404) A.toast('Falta correr el SQL nuevo (secretaria-total) para guardar estos ajustes para todos.'); }); };
  A.salaShare = share;
  const proOf = a => A.PRO(a.pro) || {};
  const pros = () => (A.PROS || []).filter(p => p && p.active !== false);

  /* ---------- consultorio de cada profesional (lo que dice el televisor: «Consultorio 6») ---------- */
  const centroRoomTxt = r => (/^\d+[a-zA-Z]?$/.test(String(r).trim()) ? 'Consultorio ' + String(r).trim() : String(r).trim());
  const cLoc = () => (A.centroLocId && A.centroLocId()) || null;
  /* 1.149: sin SalaVoz propia, los turnos sin consultorio anotado también van (son los mismos que se publican en la agenda del centro) */
  const isC = a => { const c = cLoc(); if (!c) return false; if (A.ctrMulti && A.ctrMulti()) return A.ctrMine(a); if (!a.loc && !(lic() && lic().sala === true)) return true; return !!(A.locOf && A.locOf(a) === c); };      /* ¿el turno es del consultorio del centro? */
  const roomFor = a => { if (isC(a)) { const l = A.centroLink && A.centroLink(); if (l && l.room) return centroRoomTxt(l.room); } return A.salaRoom(a.pro); };
  A.salaRoom = proId => {
    const r = (CF().rooms || {})[proId]; if (r) return r;
    const ajeno = A.ctrMulti && A.ctrMulti() && A.ctrRep() && A.ctrRep().id !== proId;
    if (!ajeno && !(A.locMulti && A.locMulti())) { const l = A.centroLink && A.centroLink(); if (l && l.room) return centroRoomTxt(l.room); }   /* cuentas sin varios consultorios: el consultorio fijo que le asignó el centro */
    const i = pros().findIndex(p => p.id === proId); return 'Consultorio ' + (i < 0 ? 1 : i + 1);
  };
  const priv = () => CF().priv || 'ini';
  const firstOf = p => String(p.first || p.name || '').trim().split(/\s+/)[0] || '';
  const lastOf = p => { const l = String(p.last || '').trim(); if (priv() === 'first' || !l) return ''; return priv() === 'full' ? l : l[0].toUpperCase() + '.'; };
  const shown = p => (firstOf(p) + ' ' + lastOf(p)).trim();
  const OKST = { pendiente: 1, confirmado: 1, llego: 1, 'en-atencion': 1, atendido: 1, ausente: 1 };

  /* ---------- lista de hoy para el servidor (solo DNI, nombre de pila e inicial, hora, profesional y estado; nada clínico) ---------- */
  A.salaList = () => {
    const out = [], t = A.today();
    (A.day(t) || []).forEach(a => {
      if (!a || a.type === 'block' || !OKST[a.status] || !a.id) return; const p = A.PAT(a.pid); if (!p) return;
      out.push({ k: a.id, dni: digits(p.dni), first: firstOf(p), ini: lastOf(p), start: a.start, pro: String(proOf(a).name || '').slice(0, 40), st: a.status, arr: a.arr || '', room: roomFor(a), c: isC(a) });
    });
    return out.slice(0, 400);
  };
  const tvNum = (v, d, lo, hi) => (v === undefined || v === null || v === '' || !isFinite(+v) ? d : Math.max(lo, Math.min(hi, Math.round(+v))));
  const cfgOut = () => { const c = CF(); return { t: A.CLINIC || '', v: c.tvVoice !== false, vol: tvNum(c.tvVol, 100, 20, 100), vm: c.tvMode === 'rec' ? 'rec' : undefined, ads: String(c.ads || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 6), sound: c.tvSound !== false, pin: c.pinH || undefined, rp: tvNum(c.tvRep, 2, 1, 10), cs: tvNum(c.tvSec, 20, 5, 600), rg: tvNum(c.tvGap, 1, 0, 60), hc: !!c.hcShared, st: c.st || undefined, bk: ((A.CFG.online || {}).on !== false && (A.CFG.online || {}).link !== false && (A.CFG.online || {}).slug) || '', pf: c.frnTotem !== false, px: +(c.frnAdj || {}).x || undefined, py: +(c.frnAdj || {}).y || undefined, pz: c.frnPaper === 'card' ? 'card' : undefined, place: c.frnPlace || undefined }; };

  /* ---------- 1.151: la sala del centro, para la administración y la secretaría ----------
     Los pacientes de los odontólogos no están en la agenda de esta cuenta: vienen del servidor (tótem o «Llegó» en la agenda del centro). */
  const deskOn = () => !!(A.salaOn() && A.centroOn && A.centroOn() && A.salaCanManage());
  let room = [], roomAt = 0, roomSeen = null, roomNoSql = false;
  const asAppt = x => ({ id: 'r:' + x.k, k: x.k, remote: true, name: x.name || 'Paciente', start: x.start, proName: x.pro || '', arr: x.arr || '', room: x.room || '', status: x.st === 'llego' ? 'llego' : 'en-atencion', sc: x.st !== 'llego' && x.sc ? 1 : 0, aviso: !!x.aviso, dni: x.dni || '' });
  const isLocal = x => !!(A.apptById(x.k) || (x.k.charAt(8) === '~' && A.apptById(x.k.slice(9))));
  const remote = () => (deskOn() ? room.filter(x => !isLocal(x)).map(asAppt) : []);
  const whoOf = a => (a.remote ? a.name : ((A.PAT(a.pid) || {}).name || 'Paciente'));
  const whereTo = a => (a.aviso ? 'Recepción' : a.room ? centroRoomTxt(a.room) : 'Consultorio');
  const announce = a => {
    const t = a.aviso ? (a.name === 'Paciente' ? 'Un paciente' : a.name) + ' avisó en el tótem que está acá y no se encontró su turno.' : 'El paciente ' + a.name + ' está en la sala de espera.' + (a.proName ? ' Turno con ' + a.proName + '.' : '');
    A.toast(t); if (voiceOn()) A.salaSay(t);
    try { if (document.hidden && window.Notification && Notification.permission === 'granted') new Notification('Llegó ' + a.name, { body: t }); } catch (e) { /* nada */ }
  };
  A.salaRoomSync = async force => {
    if (!deskOn()) { room = []; roomSeen = null; return; }
    if (roomNoSql || navigator.onLine === false || (!force && Date.now() - roomAt < 7000)) return;
    roomAt = Date.now();
    let r; try { r = await CL.api('/rest/v1/rpc/ov_sala_room', { method: 'POST', body: {} }); } catch (e) { if (e && e.status === 404) { roomNoSql = true; A.toast('Para ver la sala del centro falta correr el SQL nuevo (sala-recepcion) en Supabase.'); } return; }
    if (!r || !r.ok) return;
    const L = r.items || [], changed = JSON.stringify(L) !== JSON.stringify(room); room = L;
    const wait = remote().filter(a => a.status === 'llego');
    if (roomSeen) wait.filter(a => !roomSeen.has(a.k)).forEach(announce);      /* se anuncia a los que llegan desde ahora */
    roomSeen = roomSeen || new Set(); wait.forEach(a => roomSeen.add(a.k));
    if (changed) { updPill(); listRefresh(); if (A.ctrRoomPaint) A.ctrRoomPaint(); }
  };
  A.salaDesk = deskOn;
  A.salaRemote = appt => remote().find(a => a.k.slice(9) === String(appt)) || null;

  /* ---------- quién está esperando (para este usuario) ---------- */
  const mineOnly = () => { const me = A.myProId && A.myProId(); return me || null; };
  A.salaWaiting = all => {
    const me = all ? null : mineOnly();
    return (A.day(A.today()) || []).filter(a => a && a.status === 'llego' && a.type !== 'block' && (!me || a.pro === me)).concat(remote().filter(a => a.status === 'llego')).sort((x, y) => String(x.arr || '99:99').localeCompare(String(y.arr || '99:99')) || x.start - y.start);
  };

  /* ---------- voz: avisa al profesional ---------- */
  /* la voz es por equipo: por defecto suena para el odontólogo y el dueño; en el equipo de la secretaría (o asistente) empieza apagada y se prende a mano */
  /* 1.151: en un centro la recepción es la que anuncia, así que ahí arranca prendida */
  const voiceOn = () => { const v = ls.get('odontovoz.salaVoz', ''); return v ? v !== '0' : (deskOn() || !(A.isCarga && A.isCarga())); };
  function beep() {
    try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = new C(), o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(.25, c.currentTime + .03); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + .5); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .55); setTimeout(() => { try { c.close(); } catch (e) { /* nada */ } }, 900); } catch (e) { /* nada */ }
  }
  A.salaSay = text => {
    if (!text) return; A.salaLastSay = text;
    try {
      beep();
      const tts = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech;
      if (tts && tts.speak) { tts.speak({ text, lang: 'es-AR', rate: 1 }).catch(() => { /* nada */ }); return; }
      const ss = window.speechSynthesis; if (!ss) return; const u = new SpeechSynthesisUtterance(text); u.lang = 'es-AR'; u.rate = 1.02;
      const es = (ss.getVoices() || []).filter(v => /^es/i.test(v.lang)); const pick = es.filter(v => /AR|419|US|MX/i.test(v.lang))[0] || es[0]; if (pick) u.voice = pick;
      setTimeout(() => { try { ss.speak(u); } catch (e) { /* nada */ } }, 450);
    } catch (e) { /* nada */ }
  };
  const mm = A.mm;
  /* el aviso por voz al profesional: corto: quién está y cuántos esperan */
  const arrivalText = a => {
    const p = A.PAT(a.pid), n = p ? p.name : 'Un paciente', w = Math.max(1, A.salaWaiting().length);
    return 'El paciente ' + n + ' está en la sala de espera. ' + (w === 1 ? 'Hay 1 paciente esperando.' : 'Hay ' + w + ' pacientes esperando.');
  };

  /* mira la agenda de hoy: cuando alguien pasa a «Llegó» (por el tótem, por recepción o a mano) avisa a quien corresponde */
  let snap = null, snapDay = '';
  A.salaWatch = () => {
    if (!A.salaOn()) { updPill(); return; }
    const t = A.today(), cur = {}; (A.day(t) || []).forEach(a => { if (a && a.id) cur[a.id] = a.status; });
    if (snap && snapDay === t) {
      const me = mineOnly();
      Object.keys(cur).forEach(id => {
        if (cur[id] !== 'llego' || snap[id] === 'llego') return; const a = A.apptById(id); if (!a || a.type === 'block') return;
        if (me && a.pro !== me) return;
        if (voiceOn()) A.salaSay(arrivalText(a));
        try { if (document.hidden && window.Notification && Notification.permission === 'granted') new Notification('Llegó ' + ((A.PAT(a.pid) || {}).name || 'un paciente'), { body: 'Turno de las ' + mm(a.start) + '. Está en la sala de espera.' }); } catch (e) { /* nada */ }
      });
    }
    snap = cur; snapDay = t; updPill(); if (S.modal && S.modal.type === 'sala') listRefresh();
  };

  /* ---------- sincronización con el servidor ---------- */
  let busy = false, last = null;
  /* con consultorio del centro: lo del centro va a la sala del centro; lo demás, a la sala propia (si la cuenta la tiene); nada se cruza */
  const applyOne = async r => {
    /* el paciente aceptó los términos en el tótem: queda en su ficha, con fecha y versión */
    ((r && r.acc) || []).forEach(x => { const p = A.PATS.filter(q => digits(q.dni) === x.dni)[0]; if (!p) return; const pd = A.pd(p.id); if (pd.salaOk && pd.salaOk.at === x.at) return; pd.salaOk = { v: x.v, at: x.at }; A.touchPd(p.id); });
    const L = (r && r.arrived) || []; let ch = false;
    L.forEach(x => {
      const a = A.apptById(x.k); if (!a || a.date !== A.today() || (a.status !== 'pendiente' && a.status !== 'confirmado')) return;
      const p = A.PAT(a.pid);
      A.mutate([a.date], () => { a.status = 'llego'; a.arr = x.arr || hhmm(); a.rem = 'confirmo'; }, 'Llegó ' + (p ? p.name : 'un paciente') + ' (tótem)'); ch = true;
      if (CF().autoPrint) { try { A.salaFicha(a.id, { print: true }); } catch (e) { /* nada */ } }
    });
    ((r && r.called) || []).forEach(x => {
      const a = A.apptById(x.k); if (!a || a.date !== A.today() || ['pendiente', 'confirmado', 'llego'].indexOf(a.status) < 0) return;
      const p = A.PAT(a.pid);
      A.mutate([a.date], () => { a.status = 'en-atencion'; if (!a.arr) a.arr = hhmm(); if (x.sc) a.sc = 1; }, 'Recepción llamó a ' + (p ? p.name : 'un paciente')); ch = true;
    });
    return ch;
  };
  A.salaSync = async force => {
    if (busy || !A.salaOn() || navigator.onLine === false) return false;
    const all = A.salaList(), cfg = cfgOut(); let calls;
    if (viaCentro() && cLoc()) { calls = [['centro', all.filter(x => x.c)]]; if (lic() && lic().sala === true) calls.push(['propio', all.filter(x => !x.c)]); }
    else calls = [['auto', all]];
    busy = true; let ch = false;
    try {
      for (const c of calls) {
        const r = await CL.api('/rest/v1/rpc/ov_sala_sync', { method: 'POST', body: { p_list: c[1], p_cfg: cfg, p_dest: c[0] } });
        if (r && r.off) { if (c[0] === 'auto') { off = true; updPill(); return false; } continue; }
        if (await applyOne(r)) ch = true;
      }
      last = true;
      if (ch) { A.refresh(); A.salaWatch(); }
      return true;
    } catch (e) { return false; } finally { busy = false; }
  };
  const sv = A.saveNow; let st = null;
  if (sv) A.saveNow = function () { const r = sv.apply(this, arguments); clearTimeout(st); st = setTimeout(() => { A.salaSync(); }, 900); return r; };
  setInterval(() => { if (A.salaOn()) { A.salaWatch(); A.salaSync(); A.salaRoomSync(); } }, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.salaOn()) A.salaSync(); });

  /* ---------- «Pasar paciente»: el televisor lo llama al consultorio ---------- */
  const roomCall = async a => {
    const to = whereTo(a);
    try { if (await CL.api('/rest/v1/rpc/ov_sala_room_call', { method: 'POST', body: { p_k: a.k, p_room: to } }) === false) throw new Error('no'); } catch (e) { A.toast('No se pudo avisar al televisor. Actualizá la lista y probá de nuevo.'); return false; }
    A.toast('Llamado: ' + a.name + ' → ' + to + '.'); await A.salaRoomSync(true); listRefresh(); updPill();
    return true;
  };
  A.salaCall = async id => {
    if (String(id).indexOf('r:') === 0) { const x = remote().find(y => y.id === id); return x ? roomCall(x) : false; }
    const a = A.apptById(id); if (!a) return false; const p = A.PAT(a.pid), room = roomFor(a);
    const dest = (viaCentro() && cLoc()) ? (isC(a) ? 'centro' : 'propio') : 'auto';
    try { await CL.api('/rest/v1/rpc/ov_sala_call', { method: 'POST', body: { p_k: a.id, p_room: room, p_dest: dest } }); } catch (e) { A.toast('No se pudo avisar al televisor. Revisá la conexión.'); return false; }
    if (a.status !== 'en-atencion') A.setStatus(a.id, 'en-atencion');
    if (!a.sc) A.mutate([a.date], () => { a.sc = 1; }, 'Llamado a la sala: ' + (p ? p.name : 'paciente'));
    A.toast('Llamado: ' + (p ? p.name : 'paciente') + ' → ' + room + '.'); A.salaSync(); listRefresh(); updPill();
    return true;
  };
  A.salaNext = async () => {
    const w = A.salaWaiting()[0]; if (!w) { A.toast('No hay nadie en la sala de espera.'); return { ok: false, msg: 'No hay nadie en la sala de espera.' }; }
    const to = w.remote ? whereTo(w) : A.salaRoom(w.pro), ok = await A.salaCall(w.id);
    return { ok, msg: ok ? 'Llamé a ' + whoOf(w) + ' al ' + to + '.' : 'No pude avisar al televisor.' };
  };
  /* los llamados que todavía no entraron: siguen en la burbuja y en el televisor hasta que se marca «Ya pasó» */
  A.salaCalled = all => { const me = all ? null : mineOnly(); return (A.day(A.today()) || []).filter(a => a && a.sc && a.status === 'en-atencion' && a.type !== 'block' && (!me || a.pro === me)).concat(remote().filter(a => a.sc)); };
  A.salaDone = async id => {
    if (String(id).indexOf('r:') === 0) {
      try { await CL.api('/rest/v1/rpc/ov_sala_done', { method: 'POST', body: { p_k: String(id).slice(2), p_dest: 'auto' } }); } catch (e) { A.toast('No se pudo avisar al televisor. Revisá la conexión.'); return false; }
      await A.salaRoomSync(true); listRefresh(); updPill(); return true;
    }
    const a = A.apptById(id); if (!a) return false;
    const dest = (viaCentro() && cLoc()) ? (isC(a) ? 'centro' : 'propio') : 'auto';
    try { await CL.api('/rest/v1/rpc/ov_sala_done', { method: 'POST', body: { p_k: a.id, p_dest: dest } }); } catch (e) { A.toast('No se pudo avisar al televisor. Revisá la conexión.'); return false; }
    A.mutate([a.date], () => { delete a.sc; }, 'Ya pasó al consultorio'); A.salaSync(); listRefresh(); updPill(); return true;
  };
  A.acts.salaDone = el => { A.salaDone(el.getAttribute('data-id')); };
  A.acts.salaPasar = el => { A.salaCall(el.getAttribute('data-id')); };
  A.acts.salaAvisoOk = async el => { try { await CL.api('/rest/v1/rpc/ov_sala_room_del', { method: 'POST', body: { p_k: String(el.getAttribute('data-id')).slice(2) } }); } catch (e) { A.toast('No se pudo quitar. Revisá la conexión.'); return; } await A.salaRoomSync(true); listRefresh(); updPill(); };
  A.acts.salaSig = () => { A.salaNext(); };
  /* por voz: «pasá al siguiente», «que pase el siguiente», «llamá al paciente» */
  const exPrev = A.cmd && A.cmd.exec;
  if (exPrev) A.cmd.exec = function (txt) {
    const n = String(txt || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (A.salaOn() && /^(que )?(pase|pasa|pasen|llama|llamar|llame|hace pasar|haga pasar) (a )?(el |la |al )?(siguiente|proximo|proxima|paciente|paciente que espera|paciente que esta esperando)$|^(siguiente|proximo) paciente$/.test(n)) {
      const w = A.salaWaiting()[0]; if (!w) return { ok: false, msg: 'No hay nadie en la sala de espera.' };
      A.salaNext(); return { ok: true, msg: 'Llamo a ' + whoOf(w) + ' al ' + (w.remote ? whereTo(w) : A.salaRoom(w.pro)) + '.' };
    }
    return exPrev.apply(this, arguments);
  };

  /* ---------- ficha de atención para imprimir ---------- */
  A.salaFicha = (id, opt) => {
    const a = A.apptById(id), p = a && A.PAT(a.pid); if (!a || !p) return null;
    const o = A.pdfDoc_ && A.pdfDoc_('Ficha de atención'); if (!o) return null;
    const d = o.d, M = o.M, W = o.W, pro = proOf(a), INK = [20, 35, 42], MUT = [100, 115, 120];
    o.head('Ficha de atención', 'Turno del ' + A.fmtDMY(a.date) + ' a las ' + mm(a.start) + (pro.name ? ' · ' + pro.name : ''), p, '');
    const box = (label, val, x, y, w) => { d.setDrawColor(190, 205, 205); d.setLineWidth(0.25); d.rect(x, y, w, 10); d.setFont('helvetica', 'normal'); d.setFontSize(6.5); o.setC(MUT); o.text(label, x + 1.5, y + 3.2); if (val) { d.setFontSize(9.5); o.setC(INK); o.text(String(val), x + 1.5, y + 7.6); } };
    const cw = (W - 2 * M) / 2; let y = o.y;
    box('Teléfono', p.phone, M, y, cw); box('Correo electrónico', p.email, M + cw, y, cw); y += 11;
    box('Obra social / plan', [p.cov, p.plan].filter(Boolean).join(' · '), M, y, cw); box('N.º de afiliado', p.afil || p.afiliado || '', M + cw, y, cw); y += 11;
    box('Motivo de consulta', a.what || '', M, y, cw); box('Profesional', pro.name || '', M + cw, y, cw); y += 14;
    d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC([11, 107, 111]); o.text('Antecedentes (marcar con una X)', M, y); y += 4;
    const ants = ['Alergias', 'Diabetes', 'Hipertensión', 'Problemas cardíacos', 'Anticoagulantes', 'Embarazo / lactancia', 'Medicación habitual', 'Fuma', 'Otros: ____________'];
    d.setFont('helvetica', 'normal'); d.setFontSize(8.5); o.setC(INK);
    ants.forEach((t, i) => { const x = M + (i % 3) * ((W - 2 * M) / 3), yy = y + Math.floor(i / 3) * 6.2; d.setDrawColor(90, 110, 112); d.setLineWidth(0.3); d.rect(x, yy, 3.4, 3.4); o.text(t, x + 5, yy + 2.8); });
    y += 3 * 6.2 + 4;
    d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC([11, 107, 111]); o.text('Odontograma (azul = a realizar · rojo = realizado)', M, y); y += 3.5;
    const up = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], lo = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38], bw = (W - 2 * M) / 16;
    [up, lo].forEach(row => {
      d.setFont('helvetica', 'normal'); d.setFontSize(6.5); o.setC(MUT);
      row.forEach((n, i) => { const x = M + i * bw; o.text(String(n), x + bw / 2, y + 2.4, { align: 'center' }); d.setDrawColor(150, 170, 172); d.setLineWidth(0.25); d.rect(x, y + 3.2, bw, 9); });
      d.setDrawColor(200, 120, 120); d.setLineWidth(0.2); d.line(M + 8 * bw, y, M + 8 * bw, y + 12.5); y += 15;
    });
    y += 1;
    d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC([11, 107, 111]); o.text('Evolución y prácticas realizadas', M, y); y += 3;
    const cols = [['Fecha', 20], ['Diente / cara', 26], ['Práctica', 62], ['Observaciones', 48], ['Firma', 22]], tw = W - 2 * M, sum = cols.reduce((s, c) => s + c[1], 0);
    d.setFillColor(238, 243, 244); d.rect(M, y, tw, 6, 'F'); let x = M; d.setFont('helvetica', 'bold'); d.setFontSize(8); o.setC(MUT);
    cols.forEach(c => { o.text(c[0], x + 1.5, y + 4.1); x += c[1] * tw / sum; }); y += 6;
    const bottom = 297 - 20 - 20, n = Math.max(3, Math.min(9, Math.floor((bottom - y) / 8)));
    d.setDrawColor(190, 205, 205); d.setLineWidth(0.25);
    for (let i = 0; i < n; i++) { x = M; cols.forEach(c => { d.line(x, y, x, y + 8); x += c[1] * tw / sum; }); d.line(M + tw, y, M + tw, y + 8); d.line(M, y + 8, M + tw, y + 8); y += 8; }
    d.line(M, y - n * 8, M + tw, y - n * 8);
    y += 12; d.setDrawColor(INK[0], INK[1], INK[2]); d.setLineWidth(0.25); d.line(M, y, M + 70, y); d.line(W - M - 70, y, W - M, y);
    d.setFont('helvetica', 'normal'); d.setFontSize(8); o.setC(MUT); o.text('Firma del paciente' + (p.dni ? ' · DNI ' + p.dni : ''), M, y + 4); o.text('Firma y sello del profesional', W - M - 70, y + 4);
    const name = 'ficha-atencion-' + String(p.last || 'paciente').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-') + '.pdf';
    if (opt && opt.print && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
      try {
        const url = URL.createObjectURL(d.output('blob')), f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'; f.src = url; document.body.appendChild(f);
        f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(url, '_blank'); } setTimeout(() => { try { f.remove(); URL.revokeObjectURL(url); } catch (e) { /* nada */ } }, 60000); };
        return name;
      } catch (e) { /* cae al guardado común */ }
    }
    o.finish(name); return name;
  };
  A.acts.salaFicha = el => { A.salaFicha(el.getAttribute('data-id'), { print: true }); };
  A.acts.salaFichasHoy = () => { const l = (A.day(A.today()) || []).filter(a => a && a.type !== 'block' && ['pendiente', 'confirmado', 'llego', 'en-atencion'].indexOf(a.status) >= 0 && (A.isBoss && A.isBoss() ? true : (!mineOnly() || a.pro === mineOnly()))); if (!l.length) { A.toast('No hay turnos para imprimir.'); return; } l.slice(0, 12).forEach((a, i) => setTimeout(() => A.salaFicha(a.id, { print: true }), i * 1500)); };

  /* ---------- equipos: tótem de llegada y televisores ---------- */
  let devs = [], devErr = '';
  const linkOf = t => PUBLIC + 'sala.html?t=' + encodeURIComponent(t);
  /* el link que sí se manda a los pacientes: el turnero del centro, o el propio */
  const patLink = () => { const i = A.centroInfo && A.centroInfo(), c = i && i.center; const on = (A.CFG && A.CFG.online) || {}; return c && c.code ? PUBLIC + 'centro.html?c=' + encodeURIComponent(c.code) : (A.tnLink && on.slug && on.on !== false && on.link !== false ? A.tnLink() : ''); };
  A.acts.salaPatCopy = () => { const u = patLink(); try { navigator.clipboard.writeText(u).then(() => A.toast('Link de turnos copiado.'), () => A.toast('Copialo a mano: ' + u)); } catch (e) { A.toast('Copialo a mano: ' + u); } };
  async function loadDevs() { if (!isOwner() && A.salaCanManage()) { try { await CL.api('/rest/v1/rpc/ov_sala_boss', { method: 'POST', body: {} }); } catch (e) { if (e && e.status === 404) { devs = []; devErr = 'Falta correr el SQL nuevo (secretaria-total) para manejar los equipos desde este usuario.'; devRefresh(); return; } } } try { const r = await CL.api('/rest/v1/rpc/ov_sala_dev_list', { method: 'POST', body: {} }); devs = Array.isArray(r) ? r : []; devErr = ''; try { const cs = await CL.api('/rest/v1/rpc/ov_sala_dev_codes', { method: 'POST', body: {} }); (Array.isArray(cs) ? cs : []).forEach(c => { const d = devs.filter(x => x.token === c.token)[0]; if (d) d.short = c.short; }); } catch (e) { /* sin código corto todavía */ } } catch (e) { devErr = 'No se pudo traer la lista de equipos.'; } try { const l = await CL.api('/rest/v1/rpc/ov_sala_limits', { method: 'POST', body: {} }); if (l && l.tot) lim = { tot: +l.tot, tv: +l.tv }; } catch (e) {} devRefresh(); }
  let lim = null;
  A.acts.salaDevNew = async el => {
    const kind = el.getAttribute('data-kind'), nm = kind === 'tv' ? 'Televisor' : 'Tótem de llegada';
    try { await CL.api('/rest/v1/rpc/ov_sala_dev_new', { method: 'POST', body: { p_kind: kind, p_name: nm + ' ' + (devs.filter(d => d.kind === kind).length + 1) } }); A.toast('Equipo creado. Abrí su link en el tótem o en el televisor.'); } catch (e) { const m = String((e && e.message) || ''); A.toast(/servicio incluye/.test(m) ? m.replace(/^.*?(Tu servicio incluye)/, '$1').replace(/["}\\]+.*$/, '') : 'No se pudo crear el equipo.'); }
    loadDevs();
  };
  A.acts.salaDevDel = async el => {
    const t = el.getAttribute('data-t'); if (!window.confirm('¿Quitar este equipo? Esa pantalla deja de funcionar.')) return;
    try { await CL.api('/rest/v1/rpc/ov_sala_dev_del', { method: 'POST', body: { p_token: t } }); } catch (e) { A.toast('No se pudo quitar.'); }
    loadDevs();
  };
  A.acts.salaDevCopy = el => { const u = linkOf(el.getAttribute('data-t')); try { navigator.clipboard.writeText(u).then(() => A.toast('Link copiado.'), () => A.toast('Copialo a mano: ' + u)); } catch (e) { A.toast('Copialo a mano: ' + u); } };
  /* Ficha sin cartel: un navegador solo imprime sin preguntar si se lo abre con --kiosk-printing. Este archivo abre así el tótem en Windows. */
  A.salaKioskBat = link => ['@echo off', 'rem OdontoVoz SalaVoz: abre el totem y la ficha se imprime sola en la impresora predeterminada',
    'set "C=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%C%" set "C=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%C%" set "C=%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%C%" set "C=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not exist "%C%" set "C=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not exist "%C%" goto sin',
    'start "" "%C%" --kiosk-printing --user-data-dir="%LocalAppData%\\OdontoVozTotem" --no-first-run --no-default-browser-check --start-fullscreen --app="' + String(link).replace(/%/g, '%%') + '"',
    'exit /b 0', ':sin', 'echo No se encontro Chrome ni Edge en esta computadora.', 'pause', ''].join('\r\n');
  A.acts.salaDevKiosk = el => {
    const name = 'Totem-OdontoVoz.bat', blob = new Blob([A.salaKioskBat(linkOf(el.getAttribute('data-t')))], { type: 'application/octet-stream' });
    if (A.saveFile) A.saveFile(name, blob); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
    const d = document.getElementById('slKio'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); }
  };
  A.acts.salaDevOpen = el => { let u = linkOf(el.getAttribute('data-t')); if (el.getAttribute('data-old')) u = u.replace(/sala\.html/, 'tv/sala.html'); window.open(u, '_blank'); };

  /* ---------- ventana ---------- */
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M7 9h4M7 12h7"/></svg>';
  function remoteRow(a, called) {
    const info = a.aviso ? 'DNI ' + a.dni + ' · avisó en el tótem a las ' + (a.arr || '—') + ' · sin turno encontrado' : (called ? 'Llamado, todavía no entró · ' + whereTo(a) : 'Turno ' + mm(a.start || 0) + ' · llegó ' + (a.arr || '—') + ' · ' + a.proName);
    return '<li class="sl-row' + (called ? ' sl-in' : '') + '"><div class="sl-who"><b>' + esc(a.name) + '</b><span>' + esc(info) + '</span></div><div class="sl-b">' +
      '<button class="btn small' + (called ? '' : ' primary') + '" data-act="salaPasar" data-id="' + esc(a.id) + '">' + (called ? 'Volver a llamar' : a.aviso ? 'Llamar a recepción' : 'Pasar al ' + esc(whereTo(a))) + '</button>' +
      (a.aviso ? '' : '<button class="btn small" data-act="salaFichaK" data-k="' + esc(a.k) + '">Ficha FORN</button>') +
      (a.aviso ? '<button class="btn small" data-act="salaAvisoOk" data-id="' + esc(a.id) + '">Quitar</button>' : called ? '<button class="btn small primary" data-act="salaDone" data-id="' + esc(a.id) + '">Ya pasó</button>' : '') + '</div></li>';
  }
  function listHTML() {
    const w = A.salaWaiting(true), me = mineOnly(), t = A.today();
    const rows = w.map(a => { if (a.remote) return remoteRow(a, false); const p = A.PAT(a.pid), mine = !me || a.pro === me; return '<li class="sl-row"><div class="sl-who"><b>' + esc(p ? p.name : 'Paciente') + '</b><span>Turno ' + mm(a.start) + ' · llegó ' + esc(a.arr || '—') + ' · ' + esc(proOf(a).name || '') + '</span></div><div class="sl-b"><button class="btn small primary" data-act="salaPasar" data-id="' + esc(a.id) + '"' + (mine ? '' : ' title="Es de otro profesional"') + '>Pasar al ' + esc(A.salaRoom(a.pro)) + '</button><button class="btn small" data-act="salaFicha" data-id="' + esc(a.id) + '">Ficha</button></div></li>'; }).join('');
    const calling = (A.day(t) || []).filter(a => a && a.status === 'en-atencion').concat(remote().filter(a => a.sc)).map(a => { if (a.remote) return remoteRow(a, true); const p = A.PAT(a.pid); return '<li class="sl-row sl-in"><div class="sl-who"><b>' + esc(p ? p.name : 'Paciente') + '</b><span>' + (a.sc ? 'Llamado, todavía no entró' : 'En atención') + ' · ' + esc(A.salaRoom(a.pro)) + '</span></div><div class="sl-b"><button class="btn small" data-act="salaPasar" data-id="' + esc(a.id) + '">Volver a llamar</button>' + (a.sc ? '<button class="btn small primary" data-act="salaDone" data-id="' + esc(a.id) + '">Ya pasó</button>' : '') + '</div></li>'; }).join('');
    return (rows ? '<ul class="sl-ul">' + rows + '</ul>' : '<p class="small-note">Nadie esperando por ahora. Cuando un paciente marque su llegada en el tótem aparece acá y suena el aviso.</p>') + (calling ? '<p class="sl-lbl">Ahora en el consultorio</p><ul class="sl-ul">' + calling + '</ul>' : '');
  }
  function devHTML() {
    if (!A.salaCanManage()) return '<p class="small-note">Los equipos los arma el dueño de la cuenta o quien tenga el permiso «SalaVoz: manejo completo».</p>';
    const rows = devs.map(d => '<li class="sl-row"><div class="sl-who"><b>' + (d.kind === 'tv' ? '📺 ' : '🖐 ') + esc(d.name || '') + '</b>' + (d.short ? '<span>Código: <b class="sl-code">' + esc(d.short) + '</b> · en el televisor: odontovoz.com.ar/tv</span>' : '') + '<span>' + (d.seen ? 'visto ' + esc(new Date(d.seen).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) : 'todavía no se abrió') + '</span></div><div class="sl-b"><button class="btn small" data-act="salaDevOpen" data-t="' + esc(d.token) + '">Abrir' + (d.kind === 'tv' ? ' (moderno)' : '') + '</button>' + (d.kind === 'tv' ? '<button class="btn small ghost" data-act="salaDevOpen" data-t="' + esc(d.token) + '" data-old="1">TV antiguo</button>' : '') + (d.kind === 'totem' ? '<button class="btn small" data-act="salaDevKiosk" data-t="' + esc(d.token) + '">🖨 Imprimir sin preguntar</button>' : '') + '<button class="btn small" data-act="salaStyleOpen" data-kind="' + esc(d.kind) + '">✎ Editar</button><button class="btn small" data-act="salaDevCopy" data-t="' + esc(d.token) + '">Copiar link</button><button class="btn small danger" data-act="salaDevDel" data-t="' + esc(d.token) + '">Quitar</button></div></li>').join('');
    return (devErr ? '<p class="m-msg">' + esc(devErr) + '</p>' : '') + (rows ? '<ul class="sl-ul">' + rows + '</ul>' : '<p class="small-note">Todavía no hay equipos. Creá un tótem para la entrada y un televisor para la sala.</p>') +
      (lim ? '<p class="small-note">Tu servicio incluye <b>' + lim.tot + '</b> tótem' + (lim.tot > 1 ? 's' : '') + ' y <b>' + lim.tv + '</b> televisor' + (lim.tv > 1 ? 'es' : '') + '. ¿Necesitás más? Cada equipo de más suma USD 10 por mes: escribinos y lo agregamos.</p>' : '') +
      '<div class="row-btns" style="margin-top:8px"><button class="btn small primary" data-act="salaDevNew" data-kind="totem"' + (lim && devs.filter(d => d.kind === 'totem').length >= lim.tot ? ' disabled' : '') + '>+ Tótem de llegada</button><button class="btn small primary" data-act="salaDevNew" data-kind="tv"' + (lim && devs.filter(d => d.kind === 'tv').length >= lim.tv ? ' disabled' : '') + '>+ Televisor</button></div>' +
      '<p class="small-note">Abrí el link en el navegador de una tablet (tótem) y de un televisor o mini PC (sala). Solo anda con esos links: no los compartas con pacientes.</p>' +
      (patLink() ? '<p class="small-note"><b>Para tus pacientes mandá el link de turnos:</b> <button class="btn small" data-act="salaPatCopy">Copiar link de turnos</button></p>' : '') +
      '<details class="sl-det" id="slKio"><summary>Que la ficha salga sola, sin cartel (PC con Windows)</summary><p class="small-note">En la computadora del tótem:<br>1) Poné la impresora de las fichas como <b>predeterminada</b> (Windows › Impresoras; apagá «Permitir que Windows administre mi impresora»).<br>2) Tocá <b>«🖨 Imprimir sin preguntar»</b> en el tótem de arriba: baja el archivo <b>Totem-OdontoVoz.bat</b>. Si Chrome avisa, elegí <b>«Conservar»</b>.<br>3) Cerrá el tótem que esté abierto y hacé doble clic en el archivo (si Windows pregunta: «Más información» › «Ejecutar de todas formas»).<br>4) Para que arranque solo al prender: tecla Windows + R, escribí <b>shell:startup</b> y pegá ahí el archivo.<br>Desde ese acceso, cuando el paciente confirma que llegó, la ficha sale sin preguntar nada. En una tablet no se puede.</p></details>' +
      '<details class="sl-det"><summary>Cómo dejarlo fijo en pantalla completa</summary><p class="small-note">1) En la tablet o el televisor abrí el link y tocá <b>«⛶ Pantalla completa»</b>: desaparece la barra del navegador y, si se sale sin querer, con tocar la pantalla vuelve sola.<br>2) Para sacar los botones de Android: en la tablet activá <b>«Fijar pantalla»</b> (Ajustes › Seguridad) y fijá el navegador; se destraba manteniendo apretados Atrás y Recientes. Otra opción es instalar la app gratuita «Fully Kiosk Browser», que bloquea todo.<br>3) Para salir: tocá <b>5 veces</b> la esquina de abajo a la izquierda y escribí el PIN (lo cargás en Ajustes de SalaVoz).<br>4) Si querés un ícono: en Chrome, menú › «Instalar app» o «Agregar a la pantalla de inicio»: abre sin barra y se acuerda del equipo.</p></details>';
  }
  function cfgHTML() {
    const c = CF(), ps = pros();
    return '<div class="sl-cfg">' + ps.map(p => '<div class="field"><label for="slR' + esc(p.id) + '">Consultorio de ' + esc(p.name) + ' (así lo dice el televisor)</label><input id="slR' + esc(p.id) + '" data-chg="salaCfg" data-k="room" data-pro="' + esc(p.id) + '" value="' + esc(A.salaRoom(p.id)) + '" maxlength="30"></div>').join('') +
      '<div class="field"><label for="slPriv">Cómo se muestran los pacientes en el televisor</label><select id="slPriv" data-chg="salaCfg" data-k="priv"><option value="ini"' + (priv() === 'ini' ? ' selected' : '') + '>Nombre e inicial del apellido (María P.) · recomendado</option><option value="first"' + (priv() === 'first' ? ' selected' : '') + '>Solo el nombre (María)</option><option value="full"' + (priv() === 'full' ? ' selected' : '') + '>Nombre y apellido completos</option></select></div>' +
      '<label class="chk"><input type="checkbox" data-chg="salaCfg" data-k="tvVoice"' + (c.tvVoice !== false ? ' checked' : '') + '> El televisor dice en voz alta a quién llama</label>' +
      '<div class="field"><label for="slVm">Voz del televisor</label><select id="slVm" data-chg="salaCfg" data-k="tvMode"><option value="">La del televisor (si no tiene, usa la grabada)</option><option value="rec"' + (c.tvMode === 'rec' ? ' selected' : '') + '>Grabada (dice el nombre y el consultorio; suena en cualquier televisor)</option></select></div>' +
      '<label>Volumen del televisor, del 20 al 100 <span class="small-note">(además subí el volumen con el control del televisor)</span><input type="number" inputmode="numeric" min="20" max="100" step="10" data-chg="salaCfg" data-k="tvVol" value="' + tvNum(c.tvVol, 100, 20, 100) + '"></label>' +
      '<label>PIN para salir del modo quiosco <span class="small-note">(4 a 8 números; vacío = sin PIN)</span><input id="slPin" inputmode="numeric" maxlength="8" autocomplete="off" name="sv-pin-equipo" data-lpignore="true" data-1p-ignore="true" data-chg="salaCfg" data-k="pin" value="' + esc(c.pinTxt || '') + '" placeholder="Ej.: 4812"></label>' +
      '<h3 class="sl-h">Llamado en el televisor</h3>' +
      '<label>Cuántos segundos queda el llamado en grande <input type="number" inputmode="numeric" min="5" max="600" data-chg="salaCfg" data-k="tvSec" value="' + tvNum(c.tvSec, 20, 5, 600) + '"></label>' +
      '<label>Cuántas veces dice el nombre <input type="number" inputmode="numeric" min="1" max="10" data-chg="salaCfg" data-k="tvRep" value="' + tvNum(c.tvRep, 2, 1, 10) + '"></label>' +
      '<label>Segundos de pausa entre una vez y la otra <input type="number" inputmode="numeric" min="0" max="60" data-chg="salaCfg" data-k="tvGap" value="' + tvNum(c.tvGap, 1, 0, 60) + '"></label>' +
      '<p class="small-note">Si hay otro paciente para llamar, el televisor pasa al siguiente sin esperar todo el tiempo. El televisor toma el cambio solo. Después de encenderlo hay que apretar OK una vez para que suene.</p>' +
      (A.centroOn && A.centroOn() ? '<label class="chk"><input type="checkbox" data-chg="salaCfg" data-k="hcShared"' + (c.hcShared ? ' checked' : '') + '> Centro con historia clínica compartida: el tótem también pide el consentimiento para compartirla entre los odontólogos</label>' : '') +
      '<label class="chk"><input type="checkbox" data-chg="salaCfg" data-k="autoPrint"' + (c.autoPrint ? ' checked' : '') + '> Imprimir la ficha de atención apenas el paciente marca que llegó (en este equipo)</label>' +
      '<label class="chk"><input type="checkbox" id="slVoz" data-chg="salaVoz"' + (voiceOn() ? ' checked' : '') + '> Avisar por voz cuando llega un paciente (solo en este equipo)</label>' +
      '<div class="field"><label for="slAds">Mensajes para el televisor (uno por línea, rotan abajo)</label><textarea id="slAds" rows="3" data-chg="salaCfg" data-k="ads" placeholder="Ej.: Cepillate después de cada comida&#10;Consultá por blanqueamiento">' + esc(c.ads || '') + '</textarea></div></div>';
  }
  MF.sala = () => {
    const body = '<p class="m-lead">Recepción automática: el paciente marca su llegada en el tótem, se avisa por voz al profesional y el televisor lo llama al consultorio.</p>' +
      '<div class="row-btns"><button class="btn primary" data-act="salaSig">Pasar al siguiente</button><button class="btn" data-act="salaFichasHoy">' + (deskOn() ? 'Fichas FORN de hoy' : 'Imprimir fichas de hoy') + '</button></div><div id="salaFichas">' + (A.salaFichasHTML ? A.salaFichasHTML() : '') + '</div>' +
      '<h3 class="sl-h">En la sala de espera</h3><div id="salaList">' + listHTML() + '</div>' +
      '<h3 class="sl-h">Equipos (tótem y televisores)</h3><div id="salaDevs">' + devHTML() + '</div>' +
      '<details class="sl-det"><summary>Ajustes de SalaVoz</summary>' + cfgHTML() + '</details>';
    return A.modalShell('SalaVoz · Sala de espera', body, '<button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
  function listRefresh() { const h = $('#salaList'); if (h) h.innerHTML = listHTML(); }
  function devRefresh() { const h = $('#salaDevs'); if (h) h.innerHTML = devHTML(); }
  A.acts.salaOpen = () => { if (!A.salaOn()) { A.toast('SalaVoz no está habilitado en tu cuenta. Escribinos y te lo activamos.'); return; } S.modal = { type: 'sala' }; A.renderModal(); loadDevs(); };
  A.chg.salaCfg = el => {
    const k = el.getAttribute('data-k'), c = CF();
    if (k === 'room') { c.rooms = c.rooms || {}; c.rooms[el.getAttribute('data-pro')] = String(el.value || '').trim().slice(0, 30); }
    else if (k === 'pin') {
      const v = String(el.value || '').replace(/\D/g, '').slice(0, 8); el.value = v;
      if (v && v.length < 4) { A.toast('El PIN tiene que tener al menos 4 números.'); return; }
      c.pinTxt = v;
      (async () => { try { if (!v) { delete c.pinH; } else { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('salavoz:' + v)); c.pinH = Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); } save(); share(); A.salaSync(true); A.toast(v ? 'PIN guardado.' : 'PIN quitado.'); } catch (e) { A.toast('No se pudo guardar el PIN.'); } })();
      return;
    }
    else if (k === 'priv') c.priv = el.value;
    else if (k === 'ads') c.ads = el.value.slice(0, 600);
    else if (k === 'tvRep' || k === 'tvSec' || k === 'tvGap') { c[k] = tvNum(el.value, k === 'tvSec' ? 20 : k === 'tvRep' ? 2 : 1, k === 'tvSec' ? 5 : k === 'tvRep' ? 1 : 0, k === 'tvSec' ? 600 : k === 'tvRep' ? 10 : 60); el.value = c[k]; A.toast('Guardado. El televisor lo toma en unos segundos.'); }
    else c[k] = !!el.checked;
    save(); share(); A.salaSync(true);
  };
  A.chg.salaVoz = el => { A.salaVoiceSet(el.checked); if (el.checked) A.salaSay('Listo, te aviso por voz cuando llegue un paciente.'); };

  /* ---------- entrada en el menú y aviso flotante ---------- */
  function menu() {
    const nav = $('#gearMenu .dr-nav'); if (!nav) return; const ex = $('#drSala');
    const vx = $('#drSalaVoz');
    if (!A.salaOn()) { if (ex) ex.remove(); if (vx) vx.remove(); return; }
    if (!ex) nav.insertAdjacentHTML('afterbegin', '<button class="dnav" id="drSala" data-act="salaOpen">' + ICO + '<span class="t">SalaVoz · Sala de espera</span></button>');
    /* 1.78: prender o apagar el aviso por voz («llegó un paciente») sin abrir nada; vale para este equipo */
    const on = voiceOn(), h = '<span class="t">Aviso por voz de la sala de espera<small>' + (on ? 'Activado en este equipo · tocá para apagarlo' : 'Apagado en este equipo · tocá para prenderlo') + '</small></span>';
    const d = $('#drSala'), cur = $('#drSalaVoz');
    if (!cur) d.insertAdjacentHTML('afterend', '<button class="dnav" id="drSalaVoz" data-act="salaVozTog" aria-pressed="' + on + '">' + h + '</button>');
    else if (cur.getAttribute('aria-pressed') !== String(on)) { cur.setAttribute('aria-pressed', String(on)); cur.innerHTML = h; }
    /* 1.140: mostrar u ocultar la burbuja flotante */
    const po = !pillOff(), hp = '<span class="t">Burbuja flotante de la sala<small>' + (po ? 'Se ve en pantalla · tocá para ocultarla' : 'Oculta (queda arriba, al lado de las notificaciones) · tocá para mostrarla') + '</small></span>', cp = $('#drSalaPill');
    if (!cp) $('#drSalaVoz').insertAdjacentHTML('afterend', '<button class="dnav" id="drSalaPill" data-act="salaTogPill" aria-pressed="' + po + '">' + hp + '</button>');
    else if (cp.getAttribute('aria-pressed') !== String(po)) { cp.setAttribute('aria-pressed', String(po)); cp.innerHTML = hp; }
  }
  A.acts.salaTogPill = () => { if (pillOff()) A.acts.salaShowPill(); else A.acts.salaHide(); try { menu(); } catch (e) { /* nada */ } };
  /* un solo interruptor para el menú, la burbuja y la ventana de SalaVoz */
  A.salaVoiceSet = on => { ls.set('odontovoz.salaVoz', on ? '1' : '0'); try { menu(); updPill(); } catch (e) { /* nada */ } const c = $('#slVoz'); if (c) c.checked = on; };
  A.acts.salaVozTog = () => { const on = !voiceOn(); A.salaVoiceSet(on); if (on) A.salaSay('Listo, te aviso por voz cuando llegue un paciente.'); else A.toast('Aviso por voz apagado en este equipo.'); };
  /* la burbuja de la sala de espera: se arrastra a cualquier lado (se acuerda dónde) y se achica a un circulito con el número */
  const PK = 'odontovoz.salaPillPos', MK = 'odontovoz.salaPillMin';
  const pillMin = () => ls.get(MK, '0') === '1';
  /* 1.140: la burbuja se puede ocultar; entonces la sala de espera queda en un botón arriba, al lado de las notificaciones, y en el menú ⋮ de la agenda */
  const OFFK = 'odontovoz.salaPillOff', pillOff = () => ls.get(OFFK, '0') === '1';
  A.salaPillOff = pillOff;
  const clamp = el => { const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight; if (!el.style.left) return; el.style.left = Math.max(4, Math.min(W - r.width - 4, r.left)) + 'px'; el.style.top = Math.max(4, Math.min(H - r.height - 4, r.top)) + 'px'; };
  function pillDrag(el) {
    let st = null, moved = false;
    el.addEventListener('pointerdown', e => { if (e.button) return; const r = el.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, l: r.left, t: r.top }; moved = false; });
    window.addEventListener('pointermove', e => {
      if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return; moved = true; e.preventDefault();
      el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.left = (st.l + dx) + 'px'; el.style.top = (st.t + dy) + 'px'; clamp(el);
    }, { passive: false });
    const end = () => { if (st && moved) { try { ls.set(PK, el.style.left + '|' + el.style.top); } catch (e) { /* nada */ } } st = null; };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    el.style.touchAction = 'none';
  }
  A.acts.salaMin = () => { ls.set(MK, pillMin() ? '0' : '1'); updPill(); };
  A.acts.salaHide = () => { ls.set(OFFK, '1'); popOpen = false; updPill(); A.toast('Burbuja oculta. La sala de espera queda arriba, al lado de las notificaciones, y en el menú ⋮ de la agenda.', null, 5000); };
  A.acts.salaShowPill = () => { ls.set(OFFK, '0'); popOpen = false; updPill(); try { menu(); } catch (e) { /* nada */ } };
  const SALA_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/><circle cx="18" cy="9" r="2.2"/><path d="M17 14.2a4 4 0 0 1 4 3.8V19"/></svg>';
  /* botón de arriba (al lado de las notificaciones): solo cuando la burbuja está oculta y hay alguien esperando */
  function hdrBtn(n) {
    let b = $('#salaBtn'); const bar = document.querySelector('header.appbar .top-in');
    if (!n || !pillOff() || !bar) { if (b) b.remove(); return null; }
    if (!b) { b = document.createElement('button'); b.id = 'salaBtn'; b.className = 'ab-btn nf-btn sala-hb'; b.setAttribute('data-act', 'salaPop'); b.setAttribute('aria-haspopup', 'dialog'); const nf = $('#nfBtn'); if (nf && nf.parentNode === bar) bar.insertBefore(b, nf); else bar.appendChild(b); }
    const h = SALA_IC + '<span class="sala-hbn">' + n + '</span>', lbl = 'Sala de espera: ' + n + (n === 1 ? ' paciente' : ' pacientes');
    if (b.getAttribute('data-n') !== String(n)) { b.setAttribute('data-n', String(n)); b.innerHTML = h; b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
    b.setAttribute('aria-label', lbl); b.title = lbl; return b;
  }
  /* en el menú ⋮ de la agenda: ver quién espera y hacerlo pasar */
  function agItem() {
    const mm = document.querySelector('#view-agenda .more-menu'); if (!mm || !A.salaOn()) return; if (mm.querySelector('[data-act="salaOpen"]')) return;
    const n = A.salaWaiting().length + A.salaCalled().length;
    mm.insertAdjacentHTML('afterbegin', '<button role="menuitem" data-act="salaOpen">Sala de espera' + (n ? ' (' + n + ')' : '') + '<small>' + (n ? 'Ver quién espera y hacerlo pasar' : 'Nadie esperando por ahora') + '</small></button>');
  }
  function updPill() {
    let el = $('#salaPill'); const nw = A.salaOn() ? A.salaWaiting().length : 0, nc = A.salaOn() ? A.salaCalled().length : 0, n = nw + nc;
    if (!n || (S.modal && S.modal.type === 'sala')) { if (el) el.remove(); const q = $('#salaPop'); if (q) q.remove(); popOpen = false; hdrBtn(0); return; }
    if (pillOff()) { if (el) el.remove(); const hb = hdrBtn(n); if (hb) popDraw(hb, false); return; }
    hdrBtn(0);
    if (!el) {
      el = document.createElement('div'); el.id = 'salaPill'; el.className = 'sala-pill'; document.body.appendChild(el); pillDrag(el);
      const pos = (ls.get(PK, '') || '').split('|'); if (pos.length === 2 && pos[0]) { el.style.left = pos[0]; el.style.top = pos[1]; el.style.bottom = 'auto'; }
    }
    const w = A.salaWaiting()[0], p = w && { name: whoOf(w) }, mn = pillMin(), cl = A.salaCalled()[0], cp = cl && { name: whoOf(cl) };
    el.className = 'sala-pill' + (mn ? ' sp-min' : '');
    el.innerHTML = mn ? '<button class="sp-open" data-act="salaMin" aria-label="Mostrar la sala de espera" title="Mostrar la sala de espera"><span class="n">' + n + '</span></button>'
      : '<span class="sp-grip" aria-hidden="true">⠿</span><button class="sp-open" data-act="salaPop"><span class="n">' + n + '</span> ' + (nw ? 'en la sala de espera' + (p ? ' · ' + esc(p.name) : '') : 'llamado' + (nc > 1 ? 's' : '') + (cp ? ' · ' + esc(cp.name) : '')) + '</button><button class="sp-voz" data-act="salaVozTog" aria-pressed="' + voiceOn() + '" aria-label="' + (voiceOn() ? 'Apagar el aviso por voz' : 'Prender el aviso por voz') + '" title="' + (voiceOn() ? 'Aviso por voz prendido: tocá para apagarlo' : 'Aviso por voz apagado: tocá para prenderlo') + '">' + (voiceOn() ? '🔊' : '🔇') + '</button><button class="sp-x" data-act="salaMin" aria-label="Achicar" title="Achicar">–</button><button class="sp-x" data-act="salaHide" aria-label="Ocultar la burbuja" title="Ocultar la burbuja">×</button>';
    clamp(el); popDraw(el, mn);
  }
  /* la burbuja se abre sobre sí misma: acá se pasa al paciente, se vuelve a llamar y se marca «Ya pasó» sin entrar a la configuración */
  let popOpen = false;
  A.acts.salaPop = () => { popOpen = !popOpen; updPill(); };
  function popDraw(el, mn) {
    let q = $('#salaPop');
    if (!popOpen || mn) { if (q) q.remove(); return; }
    const w = A.salaWaiting(), c = A.salaCalled();
    const row = (a, called) => { if (a.remote) return remoteRow(a, called); const p = A.PAT(a.pid); return '<li class="sl-row' + (called ? ' sl-in' : '') + '"><div class="sl-who"><b>' + esc(p ? p.name : 'Paciente') + '</b><span>' + (called ? 'Llamado · ' + esc(roomFor(a)) + ' · todavía no entró' : 'Turno ' + mm(a.start) + ' · llegó ' + esc(a.arr || '—')) + '</span></div><div class="sl-b"><button class="btn small' + (called ? '' : ' primary') + '" data-act="salaPasar" data-id="' + esc(a.id) + '">' + (called ? 'Llamar de nuevo' : 'Pasar al ' + esc(roomFor(a))) + '</button>' + (called ? '<button class="btn small primary" data-act="salaDone" data-id="' + esc(a.id) + '">Ya pasó</button>' : '<button class="btn small" data-act="salaFicha" data-id="' + esc(a.id) + '">Ficha</button>') + '</div></li>'; };
    const html = '<div class="sp-h"><b>Sala de espera</b><button class="sp-c" data-act="salaPop" aria-label="Cerrar">×</button></div>' + (w.length ? '<ul class="sl-ul">' + w.map(a => row(a, false)).join('') + '</ul>' : '') + (c.length ? '<p class="sl-lbl">Llamados, todavía no entraron</p><ul class="sl-ul">' + c.map(a => row(a, true)).join('') + '</ul>' : '') + '<button class="sp-cfg" data-act="salaOpen">Ajustes de SalaVoz</button>';
    if (!q) { q = document.createElement('div'); q.id = 'salaPop'; q.className = 'sala-pop'; document.body.appendChild(q); }
    if (q.innerHTML !== html) q.innerHTML = html;
    const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, below = r.top < H / 2;
    q.style.left = Math.max(8, Math.min(W - q.offsetWidth - 8, r.left)) + 'px'; q.style.top = below ? (r.bottom + 8) + 'px' : 'auto'; q.style.bottom = below ? 'auto' : (H - r.top + 8) + 'px';
  }
  window.addEventListener('resize', () => { const el = $('#salaPill'); if (el) clamp(el); });
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); updPill(); agItem(); } catch (e) { /* nada */ } };
  setTimeout(() => { A.salaWatch(); A.salaSync(true); A.salaRoomSync(true); menu(); }, 2500);

  const css = document.createElement('style'); css.id = 'ovApp156';
  css.textContent = '.sala-pill{position:fixed;left:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:8000;border:0;border-radius:999px;padding:6px 8px 6px 6px;background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.22);cursor:grab;display:flex;gap:4px;align-items:center;max-width:calc(100vw - 28px);user-select:none}' +
    '.sala-pill button{border:0;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;display:flex;gap:8px;align-items:center;padding:6px 8px;text-align:left}.sala-pill .sp-grip{padding:0 2px 0 8px;opacity:.7;font-size:18px}.sala-pill .sp-x{font-size:22px;line-height:1;padding:2px 12px;border-left:1px solid rgba(255,255,255,.35);border-radius:0}.sala-pill .sp-voz{font-size:17px;line-height:1;padding:2px 10px;border-left:1px solid rgba(255,255,255,.35);border-radius:0}.sala-pill.sp-min{padding:4px}.sala-pill.sp-min .n{min-width:30px;height:30px;font-size:15px}' +
    '.sala-pill .n{background:var(--surface);color:var(--ink);border-radius:999px;min-width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;padding:0 6px}' +
    '.sl-h{margin:16px 0 6px;font-size:15px}.sl-lbl{margin:12px 0 4px;font-weight:700;font-size:13px;color:var(--ink-2)}' +
    '.sl-ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}' +
    '.sl-row{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:var(--surface-2)}' +
    '.sl-code{font-size:17px;letter-spacing:3px;color:var(--ink)}.sl-in{border-left:4px solid var(--ok)}.sl-who{display:flex;flex-direction:column;min-width:0}.sl-who span{font-size:12.5px;color:var(--ink-2)}' +
    '.sl-b{display:flex;gap:6px;flex-wrap:wrap}.sl-det{margin-top:14px;border:1px solid var(--line);border-radius:12px;padding:8px 12px}.sl-det summary{cursor:pointer;font-weight:600}.sl-cfg{display:flex;flex-direction:column;gap:10px;margin-top:10px}';
  css.textContent += '.sala-hb{position:relative}.sala-hb .sala-hbn{position:absolute;top:2px;right:0;min-width:18px;height:18px;border-radius:999px;background:var(--accent);color:var(--accent-ink);font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;padding:0 4px}.sala-hb.pulse{animation:salaHb 1.2s ease-out 2}@keyframes salaHb{0%{transform:scale(1)}30%{transform:scale(1.18)}100%{transform:scale(1)}}@media (prefers-reduced-motion:reduce){.sala-hb.pulse{animation:none}}' +
    '.sala-pop{position:fixed;z-index:8001;width:min(380px,calc(100vw - 16px));max-height:60vh;overflow:auto;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:10px 12px;box-shadow:0 10px 30px rgba(0,0,0,.28)}.sala-pop .sp-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.sala-pop .sp-c{border:0;background:transparent;color:var(--ink-2);font-size:24px;line-height:1;cursor:pointer;padding:0 6px}.sala-pop .sp-cfg{margin-top:8px;border:0;background:transparent;color:var(--accent);font:inherit;font-weight:600;cursor:pointer;padding:4px 0}';
  document.head.appendChild(css);
})();
