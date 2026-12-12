/* OdontoLAB · cuenta de muestra (?demo=1): todo en memoria, no toca el servidor */
(function () {
  'use strict';
  const LB = window.LB; if (!LB.DEMO) return;
  const iso = (d, h) => new Date(Date.now() - d * 864e5 - (h || 0) * 36e5).toISOString();
  const day = n => LB.add(LB.today(), n);
  const st = {
    lab: { id: 'demo', name: 'Laboratorio Dental Patagonia', mech: 'Pedro Giménez', city: 'Allen', zones: ['Cipolletti', 'Roca'], phone: '2984 000000', wa: '5492984000000', addr: 'Av. Roca 123', hours: 'Lun a vie 8 a 17', specs: ['Zirconio', 'Cerámica', 'Prótesis removible', 'CAD/CAM'], delivery: true, lead_days: 5, about: 'Laboratorio de muestra para mostrar cómo funciona OdontoLAB.',
      prices: [{ n: 'Corona de zirconio', p: 80000 }, { n: 'Corona metal-cerámica', p: 55000 }, { n: 'Placa de relajación', p: 30000 }, { n: 'Prótesis total (par)', p: 140000 }, { n: 'Provisorio acrílico', p: 12000 }, { n: 'Carilla de cerámica', p: 70000 }],
      verified: true, featured: false, status: 'activo', works: true, cuit: '30-00000000-0', hab: 'Hab. 0000', free: true, stats: { docs: 3, done: 48, ontime: 96, days: 4.2, remake: 4, stars: 4.8, votes: 21 } },
    links: [{ doc: 'd1', name: 'Dra. Laura Pérez', mat: 'MP 1234', city: 'Allen', phone: '2984 111111', status: 'activo', via: 'directorio', at: iso(60) }, { doc: 'd2', name: 'Dr. Martín Soto', mat: 'MP 2345', city: 'Cipolletti', phone: '299 4222222', status: 'activo', via: 'invitacion', at: iso(30) }, { doc: 'd3', name: 'Dra. Ana Ríos', mat: 'MP 3456', city: 'Roca', phone: '298 4333333', status: 'pendiente', via: 'directorio', at: iso(0, 3) }],
    orders: [
      { id: 'o1', num: 41, doc: 'd1', doc_name: 'Dra. Laura Pérez', kind: 'Corona de zirconio', teeth: '36', material: 'Zirconio', shade: 'A2', who: 'M.G.', age: 47, due: day(5), urgent: false, price: 80000, notes: 'Hombro cerámico vestibular. Contacto firme con el 35.', status: 'enviado', created_at: iso(0, 1), upd: iso(0, 1) },
      { id: 'o2', num: 40, doc: 'd2', doc_name: 'Dr. Martín Soto', kind: 'Placa de relajación', teeth: '', material: 'Acrílico', shade: '', who: 'J.R.', age: 33, due: day(2), urgent: true, price: 30000, notes: 'Superior. Modelo escaneado adjunto.', status: 'proceso', created_at: iso(3), upd: iso(1) },
      { id: 'o3', num: 39, doc: 'd1', doc_name: 'Dra. Laura Pérez', kind: 'Corona metal-cerámica', teeth: '26', material: 'Metal-cerámica', shade: 'A3', who: 'C.L.', age: 58, due: day(1), urgent: false, price: 55000, notes: '', status: 'prueba', created_at: iso(6), upd: iso(1) },
      { id: 'o4', num: 38, doc: 'd2', doc_name: 'Dr. Martín Soto', kind: 'Corona de zirconio', teeth: '11', material: 'Zirconio', shade: 'A1', who: 'S.P.', age: 29, due: day(-1), urgent: false, price: 80000, notes: '', status: 'listo', created_at: iso(8), upd: iso(0, 5) },
      { id: 'o5', num: 37, doc: 'd1', doc_name: 'Dra. Laura Pérez', kind: 'Corona de zirconio', teeth: '46', material: 'Zirconio', shade: 'B2', who: 'R.A.', age: 52, due: day(-6), urgent: false, price: 80000, notes: '', status: 'confirmado', created_at: iso(14), upd: iso(7), delivered_at: iso(7) },
      { id: 'o6', num: 36, doc: 'd2', doc_name: 'Dr. Martín Soto', kind: 'Prótesis total (par)', teeth: '', material: 'Acrílico', shade: 'A2', who: 'E.F.', age: 71, due: day(-12), urgent: false, price: 140000, notes: '', status: 'entregado', created_at: iso(25), upd: iso(14), delivered_at: iso(14) }],
    events: [], files: [{ id: 'f1', ord: 'o2', path: 'o2/modelo.stl', name: 'modelo-superior.stl', size: 4200000, role: 'doc', at: iso(3) }, { id: 'f2', ord: 'o1', path: 'o1/foto.jpg', name: 'foto-preparacion.jpg', size: 900000, role: 'doc', at: iso(0, 1) }],
    ratings: [{ ord: 'o5', stars: 5, comment: 'Ajustó perfecto, entregaron en fecha.', reply: null }],
    quotes: [{ id: 'q1', who: 'T.B.', age: 61, kind: 'Prótesis total superior e inferior', teeth: '', material: 'Acrílico', shade: '', due: day(12), notes: 'Con prueba de dientes en cera.', doc_name: 'Dra. Ana Ríos', status: 'pendiente', price: null, days: null, note: null, at: iso(0, 2) }] };
  let eid = 1; const ev = (o, role, kind, status, body, d) => st.events.push({ id: eid++, ord: o, at: iso(d || 0), role, kind, status, body: body || null });
  ev('o1', 'doc', 'estado', 'enviado', 'Orden enviada', 0); ev('o2', 'doc', 'estado', 'enviado', 'Orden enviada', 3); ev('o2', 'lab', 'estado', 'recibido', null, 2); ev('o2', 'lab', 'estado', 'proceso', null, 1); ev('o2', 'doc', 'mensaje', null, '¿Llegás para el jueves? El paciente viaja.', 1); ev('o3', 'doc', 'estado', 'enviado', 'Orden enviada', 6); ev('o3', 'lab', 'estado', 'prueba', 'Lista la estructura para probar.', 1);
  ev('o4', 'lab', 'estado', 'listo', null, 0.2); ev('o5', 'lab', 'estado', 'entregado', null, 8); ev('o5', 'doc', 'estado', 'confirmado', null, 7);
  LB.D = Object.assign({ role: 'lab' }, st);

  const d = LB.data;
  d.techs = [{ id: 't1', name: 'Pedro Giménez', role: 'Mecánico dental (responsable)' }, { id: 't2', name: 'Lucía Fernández', role: 'Cerámica y color' }, { id: 't3', name: 'Joaquín Mena', role: 'Diseño CAD/CAM' }];
  d.clients = [{ id: 'c1', name: 'Dr. Federico Sosa', phone: '299 4555555', city: 'Neuquén', addr: 'Av. Argentina 450', notes: 'Retira en persona los viernes.' }];
  d.stock = [
    { id: 's1', name: 'Disco de zirconio A2 98×14', cat: 'Zirconio', unit: 'u', qty: 3, min: 2, cost: 62000 }, { id: 's2', name: 'Disco de zirconio A1 98×14', cat: 'Zirconio', unit: 'u', qty: 1, min: 2, cost: 62000 },
    { id: 's3', name: 'Cerámica en polvo A2', cat: 'Cerámica', unit: 'g', qty: 120, min: 50, cost: 450 }, { id: 's4', name: 'Aleación Ni-Cr', cat: 'Metal', unit: 'g', qty: 800, min: 300, cost: 55 },
    { id: 's5', name: 'Acrílico autocurable', cat: 'Acrílico', unit: 'kg', qty: 1.5, min: 1, cost: 18000 }, { id: 's6', name: 'Yeso tipo IV', cat: 'Yeso', unit: 'kg', qty: 6, min: 4, cost: 4500 },
    { id: 's7', name: 'Dientes acrílicos (juego)', cat: 'Acrílico', unit: 'u', qty: 4, min: 6, cost: 9000 }, { id: 's8', name: 'Cera de modelar', cat: 'Cera', unit: 'u', qty: 10, min: 4, cost: 1800 }];
  d.moves = [{ id: 'm1', item: 's1', name: 'Disco de zirconio A2 98×14', kind: 'entrada', qty: 4, date: day(-10), note: 'Compra' }, { id: 'm2', item: 's7', name: 'Dientes acrílicos (juego)', kind: 'salida', qty: 2, date: day(-3), note: 'Trabajo 36' }];
  d.jobs = [{ id: 'j1', num: 'P1', cid: 'c1', kind: 'Corona de zirconio', teeth: '24', material: 'Zirconio', shade: 'A2', who: 'N.R.', due: day(3), urgent: false, status: 'proceso', price: 80000, notes: '', created: day(-4), tech: 't3', mats: [{ id: 'mm1', item: 's1', name: 'Disco de zirconio A2 98×14', unit: 'u', qty: 0.1, cost: 62000 }], inote: '' },
    { id: 'j2', num: 'P2', cid: 'c1', kind: 'Provisorio acrílico', teeth: '11-21', material: 'Acrílico', shade: 'A2', who: 'V.G.', due: day(-2), urgent: false, status: 'entregado', price: 24000, notes: '', created: day(-9), deliv: day(-2), tech: 't1', mats: [], inote: '' }];
  d.cfg = { seq: 2 };
  d.pays = [{ id: 'p1', client: 'd:d1', amt: 80000, date: day(-5), med: 'Transferencia', note: 'Corona 46' }, { id: 'p2', client: 'd:d2', amt: 100000, date: day(-12), med: 'Efectivo', note: 'A cuenta' }];
  d.exps = [{ id: 'e1', concept: 'Alquiler del local', cat: 'Alquiler', amt: 180000, date: day(-8) }, { id: 'e2', concept: 'Compra de discos de zirconio', cat: 'Insumos', amt: 248000, date: day(-10) }];
  d.meta = { o2: { tech: 't2' }, o3: { tech: 't2' }, o4: { tech: 't3' } };

  const orderOf = id => st.orders.filter(o => o.id === id)[0];
  LB.demoRpc = async (fn, b) => {
    b = b || {};
    if (fn === 'ov_lab_sync') return LB.D;
    if (fn === 'ov_lab_data_get') return {};
    if (fn === 'ov_lab_data_set') return { ok: true };
    if (fn === 'ov_lab_save') { Object.assign(st.lab, b.p || {}); return { ok: true }; }
    if (fn === 'ov_lab_claim') return { ok: true };
    if (fn === 'ov_lab_link_set') { const k = st.links.filter(x => x.doc === b.p_doc)[0]; if (k) k.status = b.p_status; return { ok: true }; }
    if (fn === 'ov_lab_status') { const o = orderOf(b.p_order); if (o) { o.status = b.p_status; o.upd = new Date().toISOString(); if (b.p_status === 'entregado') o.delivered_at = o.upd; ev(o.id, 'lab', 'estado', b.p_status, b.p_note, 0); } return { ok: true }; }
    if (fn === 'ov_lab_msg') { ev(b.p_order, 'lab', 'mensaje', null, b.p_body, 0); return { ok: true }; }
    if (fn === 'ov_lab_reply') { const r = st.ratings.filter(x => x.ord === b.p_order)[0]; if (r) r.reply = b.p_reply; return { ok: true }; }
    if (fn === 'ov_lab_quote_answer') { const q = st.quotes.filter(x => x.id === b.p_quote)[0]; if (q) { q.status = 'respondida'; q.price = b.p_price; q.days = b.p_days; q.note = b.p_note; } return { ok: true }; }
    return { ok: true };
  };
})();
