/* ===== 1.96: Abreviaturas odontológicas en la evolución y en los cobros: «op. pd 24(md)» = operatoria, pieza dentaria 24, mesial y distal ===== */
(function () {
  'use strict';
  const A = window.App;
  if (!A) return;
  const FACE = { m: 'mesial', d: 'distal', o: 'oclusal', v: 'vestibular', b: 'vestibular', l: 'lingual', p: 'palatina', i: 'incisal' };
  const faces = letters => { const seen = {}, ws = []; String(letters).toLowerCase().split('').forEach(c => { if (FACE[c] && !seen[FACE[c]]) { seen[FACE[c]] = 1; ws.push(FACE[c]); } });
    return ws.length > 1 ? ws.slice(0, -1).join(' ') + ' y ' + ws[ws.length - 1] : ws[0] || ''; };
  /* palabras sueltas (solo cuando son la palabra entera; con o sin punto) */
  const WORDS = [
    [/\boperatoria\b|\bop\b\.?/gi, 'restauración'], [/\brest\b\.?|\bresta\b\.?|\brestau\b\.?/gi, 'restauración'], [/\bobt\b\.?/gi, 'obturación'],
    [/\bpiezas?\s+dentarias?\b|\bp\.\s?d\.?|\bpd\b\.?|\bpza\b\.?|\bpzas\b\.?|\bpz\b\.?/gi, 'pieza'],
    [/\bext\b\.?/gi, 'extracción'], [/\bt\.\s?c\.?(?=\s|$)|\btc\b/gi, 'tratamiento de conducto'], [/\bprof\b\.?/gi, 'profilaxis'], [/\brap\b\.?/gi, 'raspaje'],
    [/\bamalg\b\.?/gi, 'amalgama'], [/\bcomp\b\.?/gi, 'composite'], [/\bcem\b\.?/gi, 'cementado'], [/\bsell\b\.?/gi, 'sellador']
  ];
  /* «24(md)», «24 (mod)», «24-md», «24/o»: las letras de las caras justo después de la pieza */
  /* letras sueltas sin paréntesis: «36 MO», «46 ob», «37 mod»; se descartan palabras comunes que casualmente usan esas letras */
  const NOCARAS = /^(mil|dolo|bol|pol|lim|pil|lid|vil|pivo)$/i;
  const FACES_SP = /\b([1-8][1-8])\s+([mdovlpbi]{2,5})(?![a-záéíóúñ0-9])/gi;
  const FACES_RE = [/\b([1-8][1-8])\s*[\(\[]\s*([mdovlpbi]{1,5})\s*[\)\]]/gi, /\b([1-8][1-8])\s*[-\/]\s*([mdovlpbi]{1,5})\b(?![a-záéíóú])/gi];
  /* Lo que NO se hizo en el consultorio (derivar, pedir, indicar, sugerir, «no se realizó»…) se lee como «pendiente»: queda en azul (a realizar) y no se cobra */
  const NOHECHO = /\b(deriv(?:o|a|as|amos|an|ar|ado|ada|ados|adas|aci[oó]n|e|ando)|remit(?:o|e|imos|ir|ido|ida)|interconsultas?|enviar?|env[ií]o|env[ií]amos|mando|solicit(?:o|a|amos|ar|ado|ada|e)|pido|pedimos|pedir|pidi[oó]|sugier(?:e|en|o)|sugerimos|recomiend(?:o|a|an)|recomendamos|recomendado|requier(?:e|en)|necesit(?:a|an)|amerita|se indica|indicado|indico|a realizar|por realizar|se plane(?:a|o)|se presupuest(?:a|o)|no se (?:realiz[oó]|hizo|pudo)|no (?:realic[eé]|hice|hicimos|se hace)|a cargo de|le corresponde a)(?![a-záéíóúñ])/gi;
  A.abbrevExpand = text => {
    let t = String(text == null ? '' : text);
    /* si después viene OTRA pieza («36 MO y 46 OB»), se corta con «;» para que cada pieza lleve sus propias caras */
    const PRAC = /(restauraci[oó]n(?:es)?|obturaci[oó]n(?:es)?|composite|resinas?|amalgamas?|ionomero|ionómero|operatoria|\brest\b\.?|\bop\b\.?|\bobt\b\.?|extracci[oó]n(?:es)?|\bext\b\.?|endodoncias?|coronas?|selladores?|sellador)/gi;
    const sep = (s, at, off) => { if (!/^\s*(?:y|e|,|\+|;|&)?\s*(?:(?:la|el|pieza|piezas|pza|pd)\s+)?[1-8][1-8](?!\d)/i.test(s.slice(at))) return ' '; const m = s.slice(0, off).match(PRAC); return '; ' + (m ? m[m.length - 1].replace(/^restauraciones$/i, 'restauración').replace(/es$/i, '') : '') + ' '; };
    FACES_RE.forEach(re => { t = t.replace(re, (all, n, l, off, str) => { const f = faces(l); return f ? n + ' ' + f + sep(str, off + all.length, off) : all; }); });
    /* letras antes de la pieza: «MO del 36», «OB en la 46» */
    t = t.replace(/\b([mdovlpbi]{2,5})\s+(?:del?\s+(?:la\s+)?|en\s+(?:la\s+|el\s+)?)([1-8][1-8])(?!\d)/gi, (all, l, n, off, str) => { if (NOCARAS.test(l)) return all; const f = faces(l); return f ? n + ' ' + f + sep(str, off + all.length, off) : all; });
    t = t.replace(/([a-záéíóúñ]):\s+/gi, '$1 ');
    t = t.replace(FACES_SP, (all, n, l, off, str) => { if (NOCARAS.test(l)) return all; const f = faces(l); return f ? n + ' ' + f + sep(str, off + all.length, off) : all; });
    t = t.replace(NOHECHO, 'pendiente');
    /* si la misma frase ya dice el material, «op.» y «rest.» sobran (cada frase por separado: «op pd 24(md) y composite pd 16» son dos prácticas) */
    t = t.split(/(;|,|\sy\s)/).map(piece => { const mat = /\b(composite|resina|amalgama|ionomero|ionómero|ceramica|cerámica)\b/i.test(piece); WORDS.forEach(w => { piece = piece.replace(w[0], mat && w[1] === 'restauración' ? '' : w[1]); }); return piece; }).join('');
    /* «restauración restauración» o «restauración composite» no duplican: queda una sola práctica porque el lector junta por pieza */
    return t.replace(/(restauración)(\s+restauración)+/gi, '$1').replace(/[ \t]{2,}/g, ' ');
  };
  ['pracParse', 'evoOdon'].forEach(k => { const prev = A[k]; if (typeof prev === 'function') A[k] = function (txt) { const a = [].slice.call(arguments); a[0] = A.abbrevExpand(txt); return prev.apply(this, a); }; });
})();
