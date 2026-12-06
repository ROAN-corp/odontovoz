/* Prueba: al anular un movimiento de la cuenta la pantalla no salta.   Uso: node tests/ui/scroll.js */
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');const ROOT=path.resolve(__dirname,'..','..'),CHROME=process.env.CHROME||['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
(async()=>{const b=await chromium.launch({args:['--no-sandbox'],...(CHROME?{executablePath:CHROME}:{})});const pg=await(await b.newContext({viewport:{width:420,height:700}})).newPage();
await pg.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
await pg.goto('file://'+ROOT+'/index.html');await pg.waitForTimeout(1800);
const r=await pg.evaluate(async()=>{document.querySelectorAll('#intro,.intro').forEach(x=>x.remove());
const A=window.App,S=A.S,g=n=>new Promise(r=>setTimeout(r,n));const pid=A.PATS.filter(p=>A.pd(p.id).ledger.filter(e=>e.type==='pago').length>1)[0].id;
A.openFicha(pid,'cuenta');await g(500);const out={};
const bs=[...document.querySelectorAll('[data-act="ledVoid"]')];out.n=bs.length;
const b=bs[bs.length-1];if(!b)return out;window.scrollTo(0,250);await g(200);
out.y0=Math.round(window.scrollY);out.h0=document.documentElement.scrollHeight;
b.click();await g(600);out.modal=S.modal&&S.modal.type;out.y1=Math.round(window.scrollY);
const go=[...document.querySelectorAll('.modal [data-act]')].filter(x=>/Go|Anul/i.test(x.getAttribute('data-act')+x.textContent)).pop();out.go=go&&go.getAttribute('data-act');
if(go){document.querySelectorAll('.modal input,.modal textarea').forEach(w=>{if(w.type!=='checkbox'&&w.type!=='radio')w.value='prueba'});out.inp=[...document.querySelectorAll('.modal input,.modal textarea,.modal select')].map(x=>x.id).join();go.click();await g(800);}
out.msg=(document.querySelector('.modal')||{}).innerText||'cerrado';out.voided=A.pd(S.fichaPid).ledger.filter(e=>e.voided).length;out.y2=Math.round(window.scrollY);out.h2=document.documentElement.scrollHeight;return out;});
const good=r.voided>=1&&Math.abs(r.y2-r.y0)<5;console.log((good?'OK  ':'MAL ')+'anular en la cuenta no mueve la pantalla '+JSON.stringify(r));await b.close();process.exit(good?0:1);})();
