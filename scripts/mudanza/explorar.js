/* OdontoVoz · Explorador para la mudanza (SOLO MIRA).
   Se usa como botón de favoritos dentro del sistema anterior. Anota CÓMO pide los datos la página (direcciones y nombres de campos),
   nunca los valores. No hace ningún pedido propio, no toca ni envía formularios y no manda nada a ningún lado.
   El informe queda en la compu; lo baja el usuario y lo adjunta. */
(function () {
  if (window.__ovEx) { window.__ovEx.show(); return; }
  var KEY = 'ovExplora', E = window.__ovEx = {};
  var R; try { R = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { }
  R = R || { v: 1, sitio: location.host, desde: new Date().toISOString(), consultas: {}, pantallas: {}, enlaces: {}, exportar: {} };
  var save = function () { try { sessionStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { } };
  var PAG = /^(total|count|cant|cantidad|page|pagina|pag|per_?page|pagesize|page_?size|limit|offset|skip|take|size|last_?page|total_?pages|total_?count|total_?records|records_?total|records_?filtered)$/i;

  /* ---------- tapar todo lo que pueda ser un dato ---------- */
  var isDate = function (s) { return /^\d{4}-\d\d-\d\d([T ].*)?$/.test(s) || /^\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/.test(s); };
  var isId = function (s) { return /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(s) || /^[0-9a-f]{16,}$/i.test(s) || (/^[\w-]{16,}$/.test(s) && /\d/.test(s) && /[a-zA-Z]/.test(s)); };
  var seg = function (s) {
    var d = s; try { d = decodeURIComponent(s); } catch (e) { }
    if (/^\d+$/.test(d)) return ':n'; if (isDate(d)) return ':fecha'; if (isId(d)) return ':id';
    if (/^v\d$/.test(d) || /^[a-zA-Z_-]{1,30}(\.(php|aspx|ashx|asmx|do|json|action))?$/.test(d)) return d;
    return ':x';
  };
  var key = function (k) {
    k = String(k); if (/^\d+$/.test(k)) return 'N'; if (isDate(k)) return 'FECHA'; if (isId(k)) return 'ID';
    if (k.length > 40 || /[\s@,]|\d{4,}/.test(k)) return 'X'; return k;
  };
  var kind = function (s) {
    if (s === '') return 'vacio'; if (/^\d{4}-\d\d-\d\d[T ]\d/.test(s)) return 'fechahora'; if (isDate(s)) return 'fecha';
    if (/^\d{1,2}:\d\d/.test(s)) return 'hora'; if (/^-?\d+([.,]\d+)?$/.test(s)) return 'numero-texto';
    if (/^\S+@\S+\.\S+$/.test(s)) return 'email'; if (/^https?:\/\//.test(s) || /\.(jpe?g|png|pdf|dcm|webp)(\?|$)/i.test(s)) return 'archivo-o-link';
    return 'texto';
  };
  var merge = function (a, b) {
    if (a === undefined) return b; if (b === undefined) return a;
    if (a === 'null') return b; if (b === 'null') return a;
    if (a && b && typeof a === 'object' && typeof b === 'object') { var o = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { if (o[k] === undefined) o[k] = k === 'n' ? Math.max(a.n || 0, b.n || 0) : merge(a[k], b[k]); }); return o; }
    return a;
  };
  var shape = function (v, depth, k) {
    if (v === null || v === undefined) return 'null';
    if (Array.isArray(v)) { var it; for (var i = 0; i < v.length && i < 40; i++) it = merge(it, shape(v[i], depth + 1)); return { lista: it === undefined ? 'vacia' : it, n: v.length }; }
    if (typeof v === 'object') { if (depth > 6) return 'obj'; var o = {}; Object.keys(v).slice(0, 200).forEach(function (kk) { var m = key(kk); o[m] = merge(o[m], shape(v[kk], depth + 1, kk)); }); return o; }
    if (typeof v === 'number') return k && PAG.test(k) ? v : 'num';
    if (typeof v === 'boolean') return 'bool';
    return kind(String(v));
  };
  var urlShape = function (u) {
    var x; try { x = new URL(u, location.href); } catch (e) { return null; }
    var q = {}; x.searchParams.forEach(function (v, k) { q[key(k)] = PAG.test(k) && /^\d+$/.test(v) ? +v : kind(v); });
    return { donde: x.host + x.pathname.split('/').map(function (s) { return s ? seg(s) : ''; }).join('/'), q: q };
  };
  var gql = function (s) { return String(s).replace(/"(\\.|[^"\\])*"/g, '"X"').replace(/([:(,=\[]\s*)-?\d+(\.\d+)?/g, '$1N').slice(0, 1500); };
  var bodyShape = function (b) {
    if (b === null || b === undefined) return undefined;
    try {
      if (typeof URLSearchParams !== 'undefined' && b instanceof URLSearchParams) b = b.toString();
      if (typeof FormData !== 'undefined' && b instanceof FormData) { var f = {}; b.forEach(function (v, k) { f[key(k)] = typeof v === 'string' ? kind(v) : 'archivo'; }); return f; }
      if (typeof b !== 'string') return 'binario';
      if (/^\s*[\[{]/.test(b)) { var j = JSON.parse(b), s = shape(j, 0); if (j && typeof j.query === 'string') { s.query = gql(j.query); if (typeof j.operationName === 'string') s.operationName = key(j.operationName); } return s; }
      if (b.indexOf('=') > 0) { var o = {}; new URLSearchParams(b).forEach(function (v, k) { o[key(k)] = PAG.test(k) && /^\d+$/.test(v) ? +v : kind(v); }); return o; }
    } catch (e) { }
    return 'texto';
  };
  var heads = function (h) {
    var out = [], add = function (k, v) { k = String(k).toLowerCase(); out.push(k === 'authorization' ? 'authorization: ' + String(v).split(' ')[0].slice(0, 10).replace(/[^a-z]/gi, '') : k); };
    try { if (!h) return out; if (typeof Headers !== 'undefined' && h instanceof Headers) h.forEach(function (v, k) { add(k, v); }); else if (Array.isArray(h)) h.forEach(function (p) { add(p[0], p[1]); }); else Object.keys(h).forEach(function (k) { add(k, h[k]); }); } catch (e) { }
    return out;
  };

  /* ---------- anotar una consulta ---------- */
  var STATIC = /\.(js|mjs|css|map|woff2?|ttf|eot|svg|ico)(\?|$)/i;
  function note(method, url, info) {
    if (!url || STATIC.test(url) || /^(data|blob|chrome-extension):/.test(url)) return;
    var s = urlShape(url); if (!s) return;
    var id = String(method || 'GET').toUpperCase() + ' ' + s.donde + (Object.keys(s.q).length ? ' ?' + Object.keys(s.q).sort().join('&') : '');
    var c = R.consultas[id] || (R.consultas[id] = { q: s.q, veces: 0, pantalla: here() });
    if (info) {
      c.veces++;
      if (info.status) c.status = info.status; if (info.tipo) c.tipo = info.tipo;
      if (info.cabeceras && info.cabeceras.length) c.cabeceras = info.cabeceras;
      if (info.envia !== undefined) c.envia = merge(c.envia, info.envia);
      if (info.texto) {
        var t = info.texto;
        if (/^\s*[\[{]/.test(t)) { try { c.recibe = merge(c.recibe, shape(JSON.parse(t), 0)); } catch (e) { c.recibe = c.recibe || 'texto'; } }
        else if (/^[0-9a-f]+:/.test(t)) t.split('\n').forEach(function (l) { var m = /^[0-9a-f]+:([\[{].*)$/.exec(l); if (m) try { c.recibe = merge(c.recibe, shape(JSON.parse(m[1]), 0)); } catch (e) { } });
        else c.recibe = c.recibe || (/^\s*</.test(t) ? 'html' : 'texto');
      }
    }
    save(); paint();
  }

  /* ---------- escuchar lo que la página pide sola (no se cambia nada de lo que envía ni de lo que recibe) ---------- */
  var of = window.fetch;
  if (of) window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && (input.url || input.href)) || '', method = (init && init.method) || (input && input.method) || 'GET';
    var envia = bodyShape(init && init.body), cab = heads((init && init.headers) || (input && input.headers));
    var p = of.apply(this, arguments);
    p.then(function (res) {
      try {
        var tipo = (res.headers.get('content-type') || '').split(';')[0], info = { status: res.status, tipo: tipo, cabeceras: cab, envia: envia };
        if (/json|text|x-component/.test(tipo)) res.clone().text().then(function (t) { info.texto = t; note(method, url, info); }, function () { note(method, url, info); }); else note(method, url, info);
      } catch (e) { }
    }, function () { });
    return p;
  };
  var XP = XMLHttpRequest.prototype, XO = XP.open, XS = XP.send, XH = XP.setRequestHeader;
  XP.open = function (m, u) { this.__ovx = { m: m, u: String(u), h: {} }; return XO.apply(this, arguments); };
  XP.setRequestHeader = function (k, v) { if (this.__ovx) this.__ovx.h[k] = v; return XH.apply(this, arguments); };
  XP.send = function (b) {
    var x = this, i = x.__ovx;
    if (i) {
      var envia = bodyShape(b);
      x.addEventListener('load', function () {
        try {
          var tipo = (x.getResponseHeader('content-type') || '').split(';')[0], t = '';
          if (x.responseType === '' || x.responseType === 'text') t = x.responseText; else if (x.responseType === 'json') t = JSON.stringify(x.response);
          note(i.m, i.u, { status: x.status, tipo: tipo, cabeceras: heads(i.h), envia: envia, texto: t });
        } catch (e) { }
      });
    }
    return XS.apply(this, arguments);
  };

  /* ---------- la pantalla: solo títulos de columnas, nombres de campos y secciones ---------- */
  function here() { return location.pathname.split('/').map(function (s) { return s ? seg(s) : ''; }).join('/') + (location.hash ? '#' + location.hash.slice(1).split('?')[0].split('/').map(function (s) { return s ? seg(s) : ''; }).join('/') : ''); }
  var short = function (s) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s && s.length <= 30 && !/\d{3,}|@/.test(s) ? s : ''; };
  function screen() {
    var p = R.pantallas[here()] || (R.pantallas[here()] = { columnas: {}, campos: {} });
    var all = function (q, f) { Array.prototype.forEach.call(document.querySelectorAll(q), function (el) { if (!el.closest('#ovEx')) f(el); }); };
    all('th,[role="columnheader"]', function (e) { var t = short(e.textContent); if (t) p.columnas[t] = 1; });
    all('label', function (e) { var t = short(e.textContent); if (t) p.campos[t] = 1; });
    all('input[name],select[name],textarea[name]', function (e) { p.campos['name=' + key(e.getAttribute('name'))] = 1; });
    all('a[href]', function (e) { var h = e.getAttribute('href'); if (!h || /^(javascript|mailto|tel|https?:\/\/(?!))/i.test(h) && !/^https?:/i.test(h)) return; var s = urlShape(h); if (s && s.donde.indexOf(location.host) === 0) R.enlaces[s.donde.slice(location.host.length) + (/^#/.test(h) ? '#' + h.slice(1).split('?')[0].split('/').map(function (x) { return x ? seg(x) : ''; }).join('/') : '')] = 1; });
    all('button,a,[role="button"],[role="menuitem"]', function (e) { var t = short(e.textContent); if (t && /export|excel|descargar|csv|backup|respaldo|reporte|informe|imprimir|listado/i.test(t)) R.exportar[t] = here(); });
    try { performance.getEntriesByType('resource').forEach(function (e) { if (/fetch|xmlhttprequest/.test(e.initiatorType)) { var s = urlShape(e.name); if (s && !STATIC.test(e.name)) note('?', e.name); } }); } catch (e) { }
    save(); paint();
  }

  /* ---------- informe ---------- */
  E.report = function () {
    screen(); var c = {};
    Object.keys(R.consultas).forEach(function (k) { if (k.charAt(0) === '?' && Object.keys(R.consultas).some(function (o) { return o !== k && o.slice(o.indexOf(' ')) === k.slice(1); })) return; c[k] = R.consultas[k]; });
    return JSON.stringify({ v: R.v, sitio: R.sitio, desde: R.desde, consultas: c, pantallas: R.pantallas, enlaces: Object.keys(R.enlaces), exportar: R.exportar }, null, 1);
  };
  var box = document.createElement('div'); box.id = 'ovEx';
  box.setAttribute('style', 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;max-width:calc(100vw - 32px);background:#fff;color:#0f2b2c;border:2px solid #0b6b6f;border-radius:16px;box-shadow:0 18px 50px -12px rgba(0,0,0,.45);font:13.5px/1.45 system-ui,sans-serif;padding:12px');
  var btn = function (k, t, main) { return '<button type="button" data-ovx="' + k + '" style="padding:9px;border-radius:10px;cursor:pointer;font:inherit;font-weight:700;border:1px solid #0b6b6f;background:' + (main ? '#0b6b6f;color:#fff' : '#fff;color:#0b4f52') + '">' + t + '</button>'; };
  box.innerHTML = '<div style="display:flex;gap:8px;align-items:center"><b style="flex:1;font-size:15px">Explorador · solo mira</b><button type="button" data-ovx="x" style="border:0;background:none;font-size:20px;cursor:pointer;color:#0f2b2c">×</button></div>' +
    '<div data-ovx="n" style="margin:6px 0;font-weight:700"></div>' +
    '<ol style="margin:0 0 8px;padding-left:18px"><li>Pacientes: listado y pasá a la página 2</li><li>Abrí un paciente y recorré todas sus pestañas</li><li>Agenda: cambiá de día, de semana y de profesional</li></ol>' +
    '<div style="display:grid;gap:6px">' + btn('dl', 'Bajar informe', true) + btn('cl', 'Empezar de cero') + '</div>' +
    '<div style="font-size:11.5px;color:#5a6b6c;margin-top:8px">No toca ni envía nada. No anota nombres, DNI ni teléfonos.</div>';
  document.body.appendChild(box);
  function paint() { var n = box.querySelector('[data-ovx=n]'); if (n) n.textContent = 'Anotado: ' + Object.keys(R.consultas).length + ' consultas · ' + Object.keys(R.pantallas).length + ' pantallas'; }
  E.show = function () { box.style.display = ''; paint(); };
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ovx]'); if (!b) return; var k = b.getAttribute('data-ovx');
    if (k === 'x') box.style.display = 'none';
    if (k === 'cl') { R.consultas = {}; R.pantallas = {}; R.enlaces = {}; R.exportar = {}; save(); paint(); }
    if (k === 'dl') { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([E.report()], { type: 'text/plain' })); a.download = 'informe-' + location.host.replace(/[^a-z0-9]+/gi, '-') + '.txt'; box.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  });
  screen(); setInterval(screen, 1500);
})();
