/* Prueba de imágenes: radiografías y fotos se guardan más livianas, se ven enteras (no cortadas), se pueden acercar, mover y eliminar (con «Deshacer»).
   Uso: node tests/ui/imagenes.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message)); await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const res = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.S.modal = null; A.CFG.demo = false; const pid = A.PATS[1].id, pd = A.pd(pid); A.S.fichaPid = pid; A.S.tab = 'ficha'; A.S.fichaTab = 'img'; A.refresh();
    const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    const noise = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); for (let i = 0; i < 4000; i++) { g.fillStyle = 'hsl(' + (i * 7 % 360) + ',60%,' + (20 + i % 60) + '%)'; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 80, 30 + Math.random() * 80); } g.fillStyle = '#fff'; g.font = '90px sans-serif'; g.fillText('ARRIBA', 20, 110); g.fillText('ABAJO', 20, h - 30); return c; };
    const dim = src => new Promise(r => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.src = src; });
    const big = noise(3000, 2000).toDataURL('image/jpeg', 1), tall = noise(1200, 1800).toDataURL('image/jpeg', 0.95);
    /* peso y tamaño al guardar */
    const a = await A.imgAdd(pid, { kind: 'intra', date: A.today() }, big, big.slice(0, 100)), fa = await A.media.get(a.id), da = await dim(fa), ta = await dim(a.thumb);
    out.fotoLiviana = Math.max(da[0], da[1]) <= 1280 && fa.length < big.length * 0.5; out.miniatura = Math.max(ta[0], ta[1]) <= 280 && Math.max(ta[0], ta[1]) >= 200;
    const r = await A.imgAdd(pid, { kind: 'rx-peri', date: A.today() }, big, big.slice(0, 100)), fr = await A.media.get(r.id), dr = await dim(fr); out.rxMasGrande = Math.max(dr[0], dr[1]) <= 1600 && Math.max(dr[0], dr[1]) > 1280 && fr.length < big.length;
    const d = await A.imgAdd(pid, { kind: 'consent', date: A.today() }, big, big.slice(0, 100)), fd = await A.media.get(d.id); out.documentoIntacto = fd === big;
    const t = await A.imgAdd(pid, { kind: 'rx-pano', date: A.today() }, tall, tall.slice(0, 100)); A.refresh();
    /* galería: las miniaturas no se cortan */
    const gi = document.querySelector('.gal-item img'); out.miniaturaEntera = !!gi && getComputedStyle(gi).objectFit === 'contain';
    /* visor: la foto vertical entra entera */
    A.acts.imOpen({ getAttribute: () => t.id }); await wait(600);
    const img = document.getElementById('lbxImg'), st = document.querySelector('.lbx-stage'), ir = img.getBoundingClientRect(), sr = st.getBoundingClientRect();
    out.visorEntera = ir.width <= sr.width + 1 && ir.height <= sr.height + 1 && ir.top >= sr.top - 1 && ir.bottom <= sr.bottom + 1; out.visorDatos = [Math.round(ir.width), Math.round(ir.height), Math.round(sr.width), Math.round(sr.height)].join('x');
    /* acercar y mover */
    document.querySelector('[data-act="lbxZoom"][data-d="1"]').click(); document.querySelector('[data-act="lbxZoom"][data-d="1"]').click(); await wait(100); const tf = img.style.transform; out.acerca = /scale\((1\.[5-9]|[2-9])/.test(tf);
    st.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 200, clientY: 400, bubbles: true })); st.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 150, clientY: 360, bubbles: true })); st.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 150, clientY: 360, bubbles: true })); await wait(100);
    out.mueve = /translate\(-?[1-9]/.test(img.style.transform) || /translate\([^)]*-[1-9]/.test(img.style.transform); out.mueveDato = img.style.transform;
    document.querySelector('[data-act="lbxFit"]').click(); await wait(80); out.ajusta = /scale\(1\)/.test(img.style.transform);
    /* eliminar con confirmación y deshacer */
    const n0 = A.pd(pid).images.length; document.querySelector('[data-act="lbxDel"]').click(); await wait(100); out.pideConfirmar = !!document.querySelector('[data-act="lbxDelGo"]') && A.pd(pid).images.length === n0;
    document.querySelector('[data-act="lbxDelGo"]').click(); await wait(400); out.elimina = A.pd(pid).images.length === n0 - 1 && !A.pd(pid).images.some(x => x.id === t.id); out.sigueVisor = !!document.getElementById('lbxImg');
    const undo = Array.from(document.querySelectorAll('#toastHost button, .toast button')).filter(b => /deshacer/i.test(b.textContent))[0]; out.hayDeshacer = !!undo; if (undo) { undo.click(); await wait(500); out.deshace = A.pd(pid).images.some(x => x.id === t.id) && !!(await A.media.get(t.id)); }
    /* optimizar lo ya guardado */
    const old1 = await A.imgAdd(pid, { kind: 'intra', date: A.today() }, tall, tall.slice(0, 100)), oldItem = A.pd(pid).images.find(x => x.id === old1.id); const rawId = A.uid(); await A.media.put(rawId, big); A.pd(pid).images.push({ id: rawId, kind: 'extra', date: A.today(), thumb: big.slice(0, 100), pro: A.PAT(pid).pro });
    const rawC = A.uid(); await A.media.put(rawC, big); A.pd(pid).images.push({ id: rawC, kind: 'consent', date: A.today(), thumb: big.slice(0, 100), pro: A.PAT(pid).pro });
    const s1 = await A.imgOptimize({ pid }); const fo = await A.media.get(rawId), dio = await dim(fo);
    out.optimiza = s1.done >= 1 && Math.max(dio[0], dio[1]) <= 1280 && fo.length < big.length * 0.5 && s1.saved > 0; out.optimizaMarca = A.pd(pid).images.find(x => x.id === rawId).opt === 1; out.optimizaNoTocaDocs = (await A.media.get(rawC)) === big;
    const s2 = await A.imgOptimize({ pid }); out.optimizaUnaVez = s2.total === 0;
    A.S.tab = 'ficha'; A.S.fichaTab = 'img'; A.refresh(); out.sinBoton = !document.querySelector('[data-act="imgOptOpen"]') && !/Optimizar imágenes/.test(document.body.innerText);
    const ids3 = []; for (let k = 0; k < 3; k++) { const id = A.uid(); ids3.push(id); await A.media.put(id, big); A.pd(pid).images.push({ id, kind: 'intra', date: A.today(), thumb: big.slice(0, 100), pro: A.PAT(pid).pro }); }
    A.S.fichaPid = pid; const bg = await A.imgAutoTick(true); out.segundoPlano = !!bg && bg.total <= 2 && bg.done >= 1 && ids3.filter(id => A.pd(pid).images.find(x => x.id === id).opt === 1).length === 2;
    return out;
  });
  await b.close();
  const E = { fotoLiviana: 'la foto se guarda a 1280 px y pesa menos de la mitad', miniatura: 'la miniatura es nítida (hasta 280 px)', rxMasGrande: 'la radiografía conserva hasta 1600 px y pesa menos', documentoIntacto: 'los documentos escaneados no se tocan', miniaturaEntera: 'las miniaturas de la galería no se cortan', visorEntera: 'una foto vertical entra entera en el visor', acerca: 'se puede acercar', mueve: 'se puede mover al acercar', ajusta: 'se puede volver a ajustar', pideConfirmar: 'eliminar pide confirmar', elimina: 'elimina la imagen', sigueVisor: 'el visor sigue con la imagen siguiente', hayDeshacer: 'ofrece «Deshacer»', deshace: 'deshacer la devuelve (con su imagen completa)', optimiza: 'optimizar reduce una imagen ya guardada a menos de la mitad', optimizaMarca: 'la imagen optimizada queda marcada', optimizaNoTocaDocs: 'optimizar no toca los documentos escaneados', optimizaUnaVez: 'no se vuelve a optimizar lo ya optimizado', sinBoton: 'no hay botón: se hace solo', segundoPlano: 'en segundo plano se reducen de a pocas imágenes ya guardadas' };
  Object.keys(E).forEach(k => ok(E[k], res[k], k === 'visorEntera' ? res.visorDatos : k === 'mueve' ? res.mueveDato : ''));
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
