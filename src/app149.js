/* ===== 1.65: imágenes más livianas (radiografías y fotos se guardan con un poco menos de peso, sin perder lectura) y miniaturas más nítidas ===== */
(function () {
  'use strict';
  const A = window.App;
  if (!A || !A.imgAdd) return;
  /* ajustes: foto común 1280 px / calidad 0,72; radiografía 1600 px / 0,74 (se ven los detalles finos); miniatura 280 px / 0,65 */
  const Q = { foto: [1280, 0.72], rx: [1600, 0.74], thumb: [280, 0.65] };
  A.IMG_Q = Q;
  const KEEP = /^(consent|hcpapel)$/;                       /* documentos escaneados: no se tocan, tienen que leerse bien */
  const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('imagen')); im.src = src; });
  async function shrink(src, max, q) {
    const im = await load(src), w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  }
  A.imgShrink = shrink;
  const prev = A.imgAdd;
  A.imgAdd = async function (pid, meta, full, thumb) {
    meta = meta || {};
    if (!KEEP.test(meta.kind || '') && typeof full === 'string' && /^data:image\//.test(full)) {
      try {
        const rx = /^rx/.test(meta.kind || '') || meta.kind === 'estudio', cfg = rx ? Q.rx : Q.foto;
        const small = await shrink(full, cfg[0], cfg[1]); if (small.length < full.length) full = small;     /* solo si de verdad pesa menos */
        thumb = await shrink(full, Q.thumb[0], Q.thumb[1]);
      } catch (e) { /* si algo falla, se guarda como venía */ }
    }
    return prev.call(this, pid, meta, full, thumb);
  };
})();
