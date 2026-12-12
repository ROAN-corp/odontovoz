/* OdontoLAB · núcleo: sesión, servidor, datos propios del laboratorio y trabajos unificados (de OdontoVoz y propios) */
(function () {
  'use strict';
  const LB = window.LB = {};
  const SB = LB.SB = { url: 'https://hcppfvioiaaejayzzhpa.supabase.co', key: 'sb_publishable_N-Qc-l7kJc4A7rvX68ko7Q_CiTI2HtU' };
  LB.SUPPORT = '5492984513279';
  LB.DEMO = new URLSearchParams(location.search).get('demo') === '1';

  /* ---------- ayudas ---------- */
  const esc = LB.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  LB.$ = q => document.querySelector(q);
  LB.ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  LB.money = v => '$' + Math.round(Number(v || 0)).toLocaleString('es-AR');
  LB.uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const pad = n => String(n).padStart(2, '0');
  LB.today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  LB.add = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  LB.dmy = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] : ''; };
  LB.dmyy = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  LB.DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  LB.dow = k => LB.DOW[new Date(k + 'T12:00:00').getDay()];
  LB.month = k => String(k || '').slice(0, 7);
  LB.MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  LB.num = v => { let s = String(v == null ? '' : v).replace(/[^\d.,-]/g, ''); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = parseFloat(s); return isFinite(n) ? n : 0; };
  LB.val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
  LB.chip = (t, c) => '<span class="chip' + (c ? ' ' + c : '') + '">' + esc(t) + '</span>';
  LB.toast = t => { const x = document.createElement('div'); x.className = 'toast'; x.textContent = t; document.body.appendChild(x); setTimeout(() => x.remove(), 3200); };
  LB.waLink = (num, text) => { let d = String(num || '').replace(/\D/g, '').replace(/^0+/, ''); if (d.length === 10) d = '549' + d; else if (d.length === 11 && d[0] === '9') d = '54' + d; return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : ''); };

  /* ---------- estados de un trabajo ---------- */
  LB.ST = { enviado: 'Nueva', recibido: 'Recibida', proceso: 'En proceso', prueba: 'En prueba', listo: 'Lista para retirar', entregado: 'Entregada', confirmado: 'Confirmada por el odontólogo', ajuste: 'Piden ajuste', cancelado: 'Cancelada', rechazado: 'Rechazada' };
  LB.NEXT = { enviado: [['recibido', 'Recibir la orden', 1], ['rechazado', 'No puedo hacerla', 0]], recibido: [['proceso', 'Empezar a trabajar', 1]], proceso: [['prueba', 'Prueba lista (para probar en boca)', 1], ['listo', 'Terminada: lista para retirar', 0]], prueba: [['proceso', 'Vuelve a proceso', 0], ['listo', 'Terminada: lista para retirar', 1]], ajuste: [['proceso', 'Empezar el ajuste', 1]], listo: [['entregado', 'Entregada', 1]], entregado: [], confirmado: [] };
  LB.STAGES = [{ k: 'nueva', t: 'Nuevas', st: ['enviado'] }, { k: 'proceso', t: 'En proceso', st: ['recibido', 'proceso', 'ajuste'] }, { k: 'prueba', t: 'En prueba', st: ['prueba'] }, { k: 'lista', t: 'Listas', st: ['listo'] }, { k: 'entregada', t: 'Entregadas', st: ['entregado', 'confirmado'] }];
  LB.LIVE = ['enviado', 'recibido', 'proceso', 'prueba', 'listo', 'ajuste'];
  LB.stageOf = st => (LB.STAGES.filter(s => s.st.indexOf(st) >= 0)[0] || {}).k || 'otra';
  LB.statusChip = st => LB.chip(LB.ST[st] || st, st === 'enviado' ? 'warn' : st === 'ajuste' ? 'bad' : st === 'entregado' || st === 'confirmado' ? 'ok' : st === 'cancelado' || st === 'rechazado' ? '' : 'blue');
  LB.SPECS = ['Prótesis fija', 'Prótesis removible', 'Cerámica', 'Zirconio', 'Metal-cerámica', 'Implantes', 'Ortodoncia', 'Férulas', 'CAD/CAM', 'Escáner / modelos digitales', 'Guías quirúrgicas', 'Provisorios'];

  /* ---------- sesión ---------- */
  LB.sess = null;
  LB.save = s => { LB.sess = s; LB.ls.set('ovlab.sess', s ? JSON.stringify(s) : null); };
  LB.asSess = d => ({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + ((d.expires_in || 3600) - 60) * 1000, user: { id: d.user && d.user.id, email: d.user && d.user.email } });
  async function raw(path, body, tok, method) {
    const h = { apikey: SB.key, 'Content-Type': 'application/json' }; if (tok) h.Authorization = 'Bearer ' + tok;
    const r = await fetch(SB.url + path, { method: method || 'POST', headers: h, body: body ? JSON.stringify(body) : undefined });
    let d = null; try { d = await r.json(); } catch (e) { d = null; }
    if (!r.ok) { const er = new Error(msgOf(d, r.status)); er.status = r.status; throw er; }
    return d;
  }
  LB.raw = raw;
  function msgOf(d, st) {
    const m = String((d && (d.error_description || d.msg || d.message || d.error)) || '');
    if (/invalid login|invalid_credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
    if (/already registered|already been registered/i.test(m)) return 'Ese correo ya tiene cuenta. Tocá «Ingresar».';
    if (/email not confirmed/i.test(m)) return 'Falta confirmar el correo: revisá tu mail y tocá el enlace.';
    if (/rate limit|too many/i.test(m)) return 'Demasiados intentos seguidos. Esperá unos minutos.';
    return m || ('Error del servidor (' + st + ').');
  }
  LB.token = async () => {
    if (!LB.sess) throw new Error('Sin sesión');
    if (Date.now() < LB.sess.expires_at) return LB.sess.access_token;
    const d = await raw('/auth/v1/token?grant_type=refresh_token', { refresh_token: LB.sess.refresh_token });
    LB.save(LB.asSess(d)); return LB.sess.access_token;
  };
  LB.rpc = async (fn, body) => { if (LB.DEMO) return LB.demoRpc(fn, body); return raw('/rest/v1/rpc/' + fn, body || {}, await LB.token()); };
  LB.fromHash = () => {
    const h = location.hash.replace(/^#/, ''); if (!/access_token=/.test(h)) return false;
    const p = new URLSearchParams(h), at = p.get('access_token'); if (!at) return false;
    let uid = null, email = null; try { const j = JSON.parse(atob(at.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); uid = j.sub; email = j.email; } catch (e) { /* nada */ }
    LB.save({ access_token: at, refresh_token: p.get('refresh_token'), expires_at: Date.now() + ((+p.get('expires_in') || 3600) - 60) * 1000, user: { id: uid, email } });
    history.replaceState(null, '', location.pathname + location.search); return true;
  };

  /* ---------- datos propios del laboratorio (stock, clientes, técnicos, cobros…) ---------- */
  const KEYS = ['techs', 'clients', 'jobs', 'meta', 'stock', 'moves', 'pays', 'exps', 'cfg'];
  const fresh = () => ({ techs: [], clients: [], jobs: [], meta: {}, stock: [], moves: [], pays: [], exps: [], cfg: { seq: 0 } });
  LB.data = fresh(); LB.D = null; LB.stamp = {}; const dirty = {}; let flushT = null, flushing = false;
  const cacheKey = () => 'ovlab.data.' + ((LB.sess && LB.sess.user && LB.sess.user.id) || 'x');
  LB.loadData = async () => {
    if (LB.DEMO) return;
    let cached = null; try { cached = JSON.parse(LB.ls.get(cacheKey()) || 'null'); } catch (e) { cached = null; }
    if (cached) KEYS.forEach(k => { if (cached[k] != null) LB.data[k] = cached[k]; });
    try {
      const r = await LB.rpc('ov_lab_data_get', {}), pend = JSON.parse(LB.ls.get('ovlab.pend') || '[]');
      KEYS.forEach(k => { if (r && r[k] && pend.indexOf(k) < 0) { LB.data[k] = r[k].d; LB.stamp[k] = r[k].upd; } });
      pend.forEach(k => { dirty[k] = 1; }); if (pend.length) LB.flush();
    } catch (e) { /* queda la copia local */ }
    if (!LB.data.cfg || typeof LB.data.cfg !== 'object' || Array.isArray(LB.data.cfg)) LB.data.cfg = { seq: 0 };
    if (!LB.data.meta || Array.isArray(LB.data.meta)) LB.data.meta = {};
  };
  LB.put = k => {
    try { const o = {}; KEYS.forEach(x => { o[x] = LB.data[x]; }); LB.ls.set(cacheKey(), JSON.stringify(o)); } catch (e) { /* nada */ }
    if (LB.DEMO) return; dirty[k] = 1; LB.ls.set('ovlab.pend', JSON.stringify(Object.keys(dirty)));
    clearTimeout(flushT); flushT = setTimeout(LB.flush, 700);
  };
  LB.flush = async () => {
    if (flushing || LB.DEMO) return; flushing = true;
    try { for (const k of Object.keys(dirty)) { const r = await LB.rpc('ov_lab_data_set', { p_key: k, p_data: LB.data[k] }); if (r && r.ok === false) LB.toast(r.msg || 'No se pudo guardar.'); delete dirty[k]; LB.ls.set('ovlab.pend', JSON.stringify(Object.keys(dirty))); } }
    catch (e) { /* se reintenta en el próximo ciclo */ }
    flushing = false;
  };
  LB.hasDirty = () => Object.keys(dirty).length > 0;

  /* ---------- sincronización con OdontoVoz ---------- */
  LB.sync = async quiet => {
    try {
      const r = await LB.rpc('ov_lab_sync', { p_since: null });
      LB.D = r; return r;
    } catch (e) { if (!quiet) LB.toast('No se pudo actualizar. Revisá tu conexión.'); if (e.status === 401) { LB.save(null); location.reload(); } return LB.D; }
  };
  LB.lab = () => (LB.D && LB.D.role === 'lab' ? LB.D.lab : null);
  LB.active = () => { const l = LB.lab(); return !!(l && l.status === 'activo' && (l.free || l.works || (l.plan_until && l.plan_until >= LB.today()))); };
  LB.orders = () => (LB.D && LB.D.orders) || [];
  LB.events = o => ((LB.D && LB.D.events) || []).filter(e => e.ord === o);
  LB.files = o => ((LB.D && LB.D.files) || []).filter(f => f.ord === o);
  LB.rating = o => ((LB.D && LB.D.ratings) || []).filter(r => r.ord === o)[0] || null;

  /* ---------- clientes y trabajos unificados ---------- */
  LB.clients = () => {
    const out = [], links = (LB.D && LB.D.links) || [];
    links.filter(k => k.status === 'activo').forEach(k => out.push({ key: 'd:' + k.doc, name: k.name || 'Odontólogo', city: k.city || '', phone: k.phone || '', mat: k.mat || '', src: 'ov' }));
    // odontólogos con órdenes pero ya no vinculados
    LB.orders().forEach(o => { if (!out.some(c => c.key === 'd:' + o.doc)) out.push({ key: 'd:' + o.doc, name: o.doc_name || 'Odontólogo', city: '', phone: '', src: 'ov' }); });
    LB.data.clients.forEach(c => out.push({ key: 'c:' + c.id, id: c.id, name: c.name, city: c.city || '', phone: c.phone || '', addr: c.addr || '', notes: c.notes || '', src: 'own' }));
    return out.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  };
  LB.client = key => LB.clients().filter(c => c.key === key)[0] || null;
  LB.jobs = () => {
    const out = [], M = LB.data.meta;
    LB.orders().forEach(o => { const m = M[o.id] || {}; out.push({ id: o.id, src: 'ov', num: '#' + o.num, kind: o.kind, teeth: o.teeth || '', material: o.material || '', shade: o.shade || '', who: o.who || '', age: o.age, due: o.due || '', urgent: !!o.urgent, status: o.status, price: +(m.price || o.price || 0), notes: o.notes || '', client: 'd:' + o.doc, cname: o.doc_name || 'Odontólogo', created: String(o.created_at || '').slice(0, 10), deliv: String(o.delivered_at || '').slice(0, 10), tech: m.tech || '', mats: m.mats || [], inote: m.inote || '', raw: o }); });
    LB.data.jobs.forEach(j => { const c = LB.data.clients.filter(x => x.id === j.cid)[0]; out.push({ id: j.id, src: 'man', num: j.num, kind: j.kind, teeth: j.teeth || '', material: j.material || '', shade: j.shade || '', who: j.who || '', due: j.due || '', urgent: !!j.urgent, status: j.status, price: +(j.price || 0), notes: j.notes || '', client: 'c:' + j.cid, cname: c ? c.name : '—', created: j.created || '', deliv: j.deliv || '', tech: j.tech || '', mats: j.mats || [], inote: j.inote || '', raw: j }); });
    return out;
  };
  LB.job = id => LB.jobs().filter(j => j.id === id)[0] || null;
  LB.late = j => !!(j.due && j.due < LB.today() && LB.LIVE.indexOf(j.status) >= 0 && j.status !== 'listo');
  LB.cost = j => (j.mats || []).reduce((s, m) => s + (+m.qty || 0) * (+m.cost || 0), 0);
  LB.charges = key => LB.jobs().filter(j => j.client === key && (j.status === 'entregado' || j.status === 'confirmado'));
  LB.billed = key => LB.charges(key).reduce((s, j) => s + j.price, 0);
  LB.paidBy = key => LB.data.pays.filter(p => p.client === key).reduce((s, p) => s + (+p.amt || 0), 0);
  LB.balance = key => LB.billed(key) - LB.paidBy(key);
  LB.techName = id => (LB.data.techs.filter(t => t.id === id)[0] || {}).name || '';
  LB.nextNum = () => { LB.data.cfg.seq = (LB.data.cfg.seq || 0) + 1; LB.put('cfg'); return 'P' + LB.data.cfg.seq; };

  /* cambiar el estado de un trabajo (los de OdontoVoz avisan al odontólogo) */
  LB.setStatus = async (j, st, note) => {
    if (j.src === 'ov') {
      const r = await LB.rpc('ov_lab_status', { p_order: j.id, p_status: st, p_note: note || null });
      if (!r || !r.ok) { LB.toast((r && r.msg) || 'No se pudo cambiar el estado.'); return false; }
      await LB.sync(true); return true;
    }
    const x = LB.data.jobs.filter(y => y.id === j.id)[0]; if (!x) return false;
    x.status = st; if (st === 'entregado') x.deliv = LB.today(); LB.put('jobs'); return true;
  };
  /* guardar datos internos de un trabajo (técnico, precio, notas, insumos) */
  LB.setJob = (j, patch) => {
    if (j.src === 'man') { const x = LB.data.jobs.filter(y => y.id === j.id)[0]; if (x) { Object.assign(x, patch); LB.put('jobs'); } return; }
    LB.data.meta[j.id] = Object.assign(LB.data.meta[j.id] || {}, patch); LB.put('meta');
  };
  LB.useMat = (j, itemId, qty) => {
    const it = LB.data.stock.filter(s => s.id === itemId)[0]; if (!it || !(qty > 0)) return false;
    it.qty = Math.round(((+it.qty || 0) - qty) * 1000) / 1000;
    LB.data.moves.unshift({ id: LB.uid(), item: it.id, name: it.name, kind: 'salida', qty, date: LB.today(), note: 'Trabajo ' + j.num + ' · ' + j.kind, job: j.id });
    LB.data.moves = LB.data.moves.slice(0, 600);
    const mats = (j.mats || []).concat([{ id: LB.uid(), item: it.id, name: it.name, unit: it.unit, qty, cost: +it.cost || 0 }]);
    LB.setJob(j, { mats }); LB.put('stock'); LB.put('moves'); return true;
  };
  LB.dropMat = (j, matId) => {
    const m = (j.mats || []).filter(x => x.id === matId)[0]; if (!m) return;
    const it = LB.data.stock.filter(s => s.id === m.item)[0]; if (it) { it.qty = Math.round(((+it.qty || 0) + (+m.qty || 0)) * 1000) / 1000; LB.put('stock'); }
    LB.data.moves.unshift({ id: LB.uid(), item: m.item, name: m.name, kind: 'entrada', qty: m.qty, date: LB.today(), note: 'Devuelto del trabajo ' + j.num, job: j.id }); LB.put('moves');
    LB.setJob(j, { mats: (j.mats || []).filter(x => x.id !== matId) });
  };

  /* ---------- archivos ---------- */
  LB.upload = async (oid, files, onProgress) => {
    if (LB.DEMO) { LB.toast('En la cuenta de muestra no se suben archivos.'); return; }
    const safe = n => String(n).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
    for (let i = 0; i < files.length; i++) {
      const f = files[i]; if (f.size > 104857600) { LB.toast('«' + f.name + '» pesa más de 100 MB.'); continue; }
      if (onProgress) onProgress('Subiendo ' + (i + 1) + ' de ' + files.length + '…');
      const path = oid + '/' + Date.now() + '-' + safe(f.name);
      try { const tk = await LB.token(); const r = await fetch(SB.url + '/storage/v1/object/ov-lab/' + path, { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + tk, 'Content-Type': f.type || 'application/octet-stream', 'x-upsert': 'true' }, body: f }); if (!r.ok) throw new Error('x'); await LB.rpc('ov_lab_file_add', { p_order: oid, p_path: path, p_name: f.name, p_size: f.size }); } catch (e) { LB.toast('No se pudo subir «' + f.name + '».'); }
    }
  };
  LB.download = async (path, name) => {
    if (LB.DEMO) return LB.toast('En la cuenta de muestra no se descargan archivos.');
    const tk = await LB.token(), r = await fetch(SB.url + '/storage/v1/object/authenticated/ov-lab/' + path.split('/').map(encodeURIComponent).join('/'), { headers: { apikey: SB.key, Authorization: 'Bearer ' + tk } });
    if (!r.ok) return LB.toast('No se pudo bajar (puede haberse borrado a los 90 días).');
    const u = URL.createObjectURL(await r.blob()), a = document.createElement('a'); a.href = u; a.download = name || 'archivo'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  };

  /* ---------- imprimir ---------- */
  LB.print = (title, html) => {
    const w = window.open('', '_blank'); if (!w) { LB.toast('El navegador bloqueó la ventana. Permití las ventanas emergentes.'); return; }
    w.document.write('<!doctype html><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font:15px/1.4 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:18px 0 6px}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ccc;padding:6px 4px;text-align:left;font-size:14px}.r{text-align:right}.big{font-size:20px;font-weight:700}.box{border:2px solid #111;padding:10px 14px;border-radius:8px;margin:10px 0}small{color:#555}</style>' + html + '<script>setTimeout(function(){window.print()},250)<\/script>');
    w.document.close();
  };

  /* ---------- notificaciones del navegador ---------- */
  LB.notify = (title, body) => { try { if (window.Notification && Notification.permission === 'granted') new Notification(title, { body, icon: '/img/icono.png' }); } catch (e) { /* nada */ } };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); LB.installEvt = e; if (LB.onInstall) LB.onInstall(); });
})();
