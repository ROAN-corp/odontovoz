/* ===== 1.137: agenda: abrir agenda por excepción — mantené presionado un lugar sin agenda abierta y arrastrá hasta la hora que querés abrir ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q);
  const esc = A.esc || (s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const holdMs = () => { try { const v = +localStorage.getItem('odontovoz.holdMs'); return v >= 300 && v <= 6000 ? v : 1000; } catch (e) { return 1000; } };
  const hhmm = m => A.mm(m);
  const SHof = gb => { const g = gb.closest('.grid'), v = g ? parseFloat(getComputedStyle(g).getPropertyValue('--sh')) : 0; return v > 0 ? v : 28; };
  const ctx = gb => { const pr = A.PRO(gb.getAttribute('data-pro')); return { gb, pr, date: gb.getAttribute('data-date'), g0: parseInt(gb.getAttribute('data-g0'), 10), sh: SHof(gb), step: Math.max(5, Math.min(60, (A.slotOf ? A.slotOf(pr) : 30) || 30)) }; };
  const gMaxOf = c => c.g0 + Math.round(c.gb.getBoundingClientRect().height / c.sh * 15);
  const minuteAt = (c, y) => c.g0 + (y - c.gb.getBoundingClientRect().top) / c.sh * 15;
  const range = (c, a, cur) => {
    const st = c.step, base = Math.floor((a - c.g0) / st) * st + c.g0; let from, to;
    if (cur >= base) { from = base; to = Math.max(base + st, Math.ceil((cur - c.g0) / st) * st + c.g0); } else { from = Math.floor((cur - c.g0) / st) * st + c.g0; to = base + st; }
    return [Math.max(c.g0, from), Math.min(gMaxOf(c), to)];
  };
  /* ¿ese punto de la columna está fuera de la agenda abierta? (y el día no pasó) */
  A.openAgendaZone = (gb, y) => {
    try {
      if (!gb || !gb.getAttribute('data-pro')) return false; const c = ctx(gb); if (!c.pr || !c.date || c.date < A.today()) return false;
      const m = minuteAt(c, y); return !(A.hoursFor(c.pr, c.date) || []).some(r => m >= r[0] && m < r[1]);
    } catch (e) { return false; }
  };
  let sel = null, press = null, suppressUntil = 0, raf = 0, lastPt = null;
  function paint() {
    if (!sel) return; const c = sel.c; let ov = sel.ov;
    if (!ov) { ov = sel.ov = document.createElement('div'); ov.className = 'sel-blk sel-open'; c.gb.appendChild(ov); }
    ov.style.top = ((sel.from - c.g0) / 15 * c.sh) + 'px'; ov.style.height = (Math.max(1, sel.to - sel.from) / 15 * c.sh) + 'px';
    ov.innerHTML = '<span>🔓 ' + hhmm(sel.from) + ' – ' + hhmm(sel.to) + '</span>';
    const t = $('#opnBar .bb-t'); if (t) t.textContent = '🔓 Abrir agenda de ' + hhmm(sel.from) + ' a ' + hhmm(sel.to);
  }
  function end() { if (sel && sel.ov) sel.ov.remove(); sel = null; const b = $('#opnBar'); if (b) b.remove(); document.body.classList.remove('blk-drag'); }
  const fx = (x, y, ms) => { let f = $('#holdFx'); if (!f) { f = document.createElement('div'); f.id = 'holdFx'; document.body.appendChild(f); } f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.setProperty('--hold', ms + 'ms'); f.className = ''; void f.offsetWidth; f.className = 'on'; };
  const fxOff = () => { const f = $('#holdFx'); if (f) f.className = ''; };
  function mv(y) { if (!sel) return; const r = range(sel.c, sel.a, minuteAt(sel.c, y)); sel.from = r[0]; sel.to = r[1]; paint(); }
  function loop() {
    if (!sel || !sel.drag || !lastPt) { raf = 0; return; }
    const y = lastPt.y, H = window.innerHeight, edge = 70; let d = 0;
    if (y < edge + 50) d = -Math.ceil((edge + 50 - y) / 5); else if (y > H - edge - 40) d = Math.ceil((y - (H - edge - 40)) / 5);
    if (d) { window.scrollBy(0, d); const gw = sel.c.gb.closest('.grid-wrap'); if (gw && gw.scrollHeight > gw.clientHeight + 2) gw.scrollTop += d; mv(lastPt.y); }
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('pointerdown', e => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || sel || S.modal || document.body.classList.contains('clip-on')) return;
    const gb = e.target.closest && e.target.closest('#gridWrap .gb'); if (!gb) return;
    if (e.target.closest('.blk, [data-appt], .grip, [data-grip], [data-act="openAppt"]')) return;
    if (!A.openAgendaZone(gb, e.clientY)) return;
    const c = ctx(gb), ms = holdMs(); press = { c, x: e.clientX, y: e.clientY };
    fx(e.clientX, e.clientY, ms);
    press.t = setTimeout(() => {
      if (!press) return; fxOff(); const a = minuteAt(c, press.y), r = range(c, a, a);
      sel = { c, a, from: r[0], to: r[1], drag: true, ov: null }; lastPt = { x: press.x, y: press.y }; press = null;
      document.body.classList.add('blk-drag'); try { navigator.vibrate && navigator.vibrate(35); } catch (er) { /* nada */ }
      paint(); if (!raf) raf = requestAnimationFrame(loop);
    }, ms);
  }, true);
  document.addEventListener('pointermove', e => {
    if (press) { if (Math.abs(e.clientX - press.x) > 10 || Math.abs(e.clientY - press.y) > 10) { clearTimeout(press.t); press = null; fxOff(); } return; }
    if (!sel || !sel.drag) return; lastPt = { x: e.clientX, y: e.clientY }; mv(e.clientY);
  }, true);
  const release = e => {
    if (press) { clearTimeout(press.t); press = null; fxOff(); return; }
    if (!sel || !sel.drag) return; sel.drag = false; suppressUntil = Date.now() + 500; lastPt = null; document.body.classList.remove('blk-drag');
    if (e && e.type === 'pointercancel') { end(); return; }
    bar();
  };
  document.addEventListener('pointerup', release, true); document.addEventListener('pointercancel', release, true);
  document.addEventListener('touchmove', e => { if (sel && sel.drag && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener('contextmenu', e => { if (press || sel) e.preventDefault(); }, true);
  document.addEventListener('click', e => { if (Date.now() < suppressUntil && e.target.closest && e.target.closest('#gridWrap')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) end(); });
  function bar() {
    if (!sel) return; const old = $('#opnBar'); if (old) old.remove(); const c = sel.c, p = c.pr || {};
    const hay = (A.hoursFor(p, c.date) || []).length, why = A.closedOn && A.closedOn(c.date) ? 'El día figuraba cerrado: se reabre solo para esta agenda.' : (A.vacOn && A.vacOn(p, c.date) ? 'Tenía licencia ese día: se la saca solo por ese día.' : '');
    const b = document.createElement('div'); b.id = 'opnBar'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Abrir agenda');
    b.innerHTML = '<div class="bb-h"><div><b class="bb-t"></b><small>' + esc(p.name || '') + ' · ' + esc(A.fmtShort ? A.fmtShort(c.date) : c.date) + ' · solo por esta vez</small></div><button class="bb-x" data-act="opnCancel" aria-label="Cancelar">×</button></div>' +
      '<div class="bb-adj"><button data-act="opnShr" aria-label="Terminar antes">− ' + c.step + ' min</button><span>Ajustá la hora de fin</span><button data-act="opnExt" aria-label="Terminar después">+ ' + c.step + ' min</button></div>' +
      '<small class="opn-n">' + (hay ? 'Se suma a los horarios que ya tiene ese día.' : 'Ese día no atendía: queda abierto solo ese rato.') + (why ? ' ' + esc(why) : '') + ' Después lo podés quitar desde Horarios.</small>' +
      '<div class="bb-btns"><button class="btn" data-act="opnCancel">Cancelar</button><button class="btn primary" data-act="opnGo">🔓 Abrir agenda</button></div>';
    document.body.appendChild(b); paint(); setTimeout(() => { if (!sel || !sel.ov) return; const r = sel.ov.getBoundingClientRect(); if (r.bottom > window.innerHeight - b.offsetHeight - 14 || r.top < 80) window.scrollBy({ top: r.top - 90, behavior: 'smooth' }); }, 60);
  }
  A.acts.opnCancel = () => end();
  A.acts.opnExt = () => { if (!sel) return; sel.to = Math.min(gMaxOf(sel.c), sel.to + sel.c.step); paint(); };
  A.acts.opnShr = () => { if (!sel) return; sel.to = Math.max(sel.from + sel.c.step, sel.to - sel.c.step); paint(); };
  const merge = rs => { const s = rs.slice().sort((a, b) => a[0] - b[0]), o = []; s.forEach(r => { const l = o[o.length - 1]; if (l && r[0] <= l[1] && (l[2] || '') === (r[2] || '')) l[1] = Math.max(l[1], r[1]); else o.push(r.slice()); }); return o; };
  /* horario normal de ese día sin contar cierres ni licencias */
  const raw = (p, d) => {
    const ex = (p.extra || []).filter(x => x.d === d)[0]; if (ex) return ex.r.map(r => r.slice());
    const dw = A.dow(d), fq = p.freq && p.freq[dw], odd = A.isoWeek(d) % 2 === 1;
    if ((fq === 'even' && odd) || (fq === 'odd' && !odd)) return [];
    return ((p.sched || {})[dw] || []).map(r => r.slice());
  };
  A.openAgendaExtra = (p, d, from, to) => {
    const snap = JSON.stringify({ extra: p.extra || [], vac: p.vac || [], closed: A.CFG.closed || [] }), sede = A.empSede && A.empSede();
    const nr = [from, to]; if (sede) nr.push(sede);
    p.extra = (p.extra || []).filter(x => x.d !== d); p.extra.push({ d, r: merge(raw(p, d).concat([nr])), by: A.actor ? A.actor().who : '' });
    if (A.closedOn(d)) A.CFG.closed = A.CFG.closed.filter(c => c.d !== d);
    const vac = A.vacOn(p, d);
    if (vac) { const out = []; (p.vac || []).forEach(x => { if (x !== vac) { out.push(x); return; } const t = x.to || x.from; if (x.from < d) out.push(Object.assign({}, x, { to: A.add(d, -1) })); if (t > d) out.push(Object.assign({}, x, { from: A.add(d, 1), to: t })); }); p.vac = out; }
    A.dropDayCache(); if (A.fixMe) A.fixMe(); A.save(); S.date = d; A.refresh();
    A.toast('🔓 Agenda abierta de ' + hhmm(from) + ' a ' + hhmm(to) + ' el ' + A.fmtShort(d) + '.', () => { const o = JSON.parse(snap); p.extra = o.extra; p.vac = o.vac; A.CFG.closed = o.closed; A.dropDayCache(); A.save(); A.refresh(); }, 6000);
  };
  A.acts.opnGo = () => { if (!sel) return; const c = sel.c, f = sel.from, t = sel.to; end(); A.openAgendaExtra(c.pr, c.date, f, t); };
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; if (sel && !sel.c.gb.isConnected) end(); return r; };
  const css = document.createElement('style');
  css.textContent = '.sel-blk.sel-open{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 18%,transparent)}.sel-blk.sel-open span{background:var(--ok);color:var(--surface)}' +
    '#opnBar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:300;width:min(460px,calc(100vw - 20px));background:var(--surface);border:1px solid var(--ok);border-radius:18px;padding:12px;box-shadow:0 14px 40px rgba(0,0,0,.25);display:flex;flex-direction:column;gap:10px}' +
    '#opnBar .opn-n{color:var(--ink-2);font-size:.8rem}';
  document.body.appendChild(css);
})();
