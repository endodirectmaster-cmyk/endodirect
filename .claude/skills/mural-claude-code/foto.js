#!/usr/bin/env node
// Fotografa cards (em slides, como o aluno vê no celular) e páginas do Mural com o código do próprio aplicativo, antes ou
// depois de gravar. Uso: node foto.js <pasta da rodada ou do lote> [id,id…]   → <pasta>/fotos/<id>-s1.png … e <id>-pagina.png
// Varredura: node foto.js <arquivo.json com [{a,card,pagina,base}]> --so-texto   → só os problemas, sem imagens.
// Lê <slug>.resposta.json e <slug>.fonte.json; a figura vem de figuras-escolhas.json da pasta, se houver. Nada vai ao banco, e a
// rede fica fechada, menos a figura em cdn.ncbi.nlm.nih.gov. A etiqueta da subespecialidade é estimada pelo título (o item do
// radar não está na pasta). No fim, diz o que a foto não mostra bem: texto cortado, coberto pela seta ou fora da tela.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const RAIZ = path.join(__dirname, '..', '..', '..'), GANCHO = 'function prescMemedOpen(){';

function arquivos(p) {
  return fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (/^lote-/.test(e.name) ? arquivos(path.join(p, e.name)) : [])
    : (/\.resposta\.json$/.test(e.name) ? [path.join(p, e.name)] : [])));
}
function carregar(pasta, ids) {
  const le = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  if (/\.json$/.test(pasta)) return le(pasta).filter((o) => o.card && o.pagina && (!ids.length || ids.some((x) => String(o.a.sourceId).includes(x))));
  const ef = path.join(pasta, 'figuras-escolhas.json');
  const fig = {}; (fs.existsSync(ef) ? le(ef) : []).forEach((x) => { fig[x.sid] = x; });
  return arquivos(pasta).map((f) => {
    const r = le(f), fo = le(f.replace('.resposta.json', '.fonte.json')), it = fo.item || {}, sid = it.source_id || it.sourceId;
    const a = Object.assign({}, it, { sourceId: sid, oa: /pmc/i.test(it.link || ''), at: Date.now() });
    if (fig[sid]) { a.img = fig[sid].img; a.img_credito = fig[sid].credito; }
    return { a, card: r.card, pagina: r.pagina, base: (fo.fonte || {}).base };
  }).filter((o) => o.card && o.pagina && (!ids.length || ids.some((x) => String(o.a.sourceId).includes(x))));
}
// Roda na página: o que o aluno não consegue ler no slide que está na tela.
function problemas() {
  const sai = [], slide = document.querySelector('#vc .mv-car-pg:not([aria-hidden="true"])') || document.querySelector('#vc');
  const setas = [...document.querySelectorAll('#vc .mv-car-sa')].filter((x) => getComputedStyle(x).display !== 'none').map((x) => x.getBoundingClientRect());
  const bl = [...slide.querySelectorAll('.mv-car-bl')];
  if (bl.length && !bl.some((b) => { const k = b.cloneNode(true); k.querySelectorAll('.mv-car-bts').forEach((x) => x.remove()); return k.textContent.trim() || k.querySelector('img'); })) sai.push('slide vazio: só os botões');
  const w = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const t = n.textContent.trim(); if (!t) continue;
    const p = n.parentElement, c = getComputedStyle(p); if (c.textOverflow === 'ellipsis' && p.scrollWidth > p.clientWidth + 2) sai.push('cortado: ' + t.slice(0, 50));
    const r = document.createRange(); r.selectNodeContents(n);
    for (const q of r.getClientRects()) for (const s of setas) {
      const cx = (s.left + s.right) / 2, cy = (s.top + s.bottom) / 2, dx = Math.max(q.left, Math.min(cx, q.right)) - cx, dy = Math.max(q.top, Math.min(cy, q.bottom)) - cy;
      if (s.width / 2 - Math.hypot(dx, dy) > 3) sai.push('sob a seta: ' + t.slice(0, 50));
    }
  }
  document.querySelectorAll('#vp *').forEach((e) => { const r = e.getBoundingClientRect(); if (!e.children.length && e.textContent.trim() && r.width && r.right > innerWidth + 1 && !e.closest('.mv-tabw,.mv-navchips')) sai.push('fora da tela: ' + e.textContent.trim().slice(0, 50)); });
  if (/undefined|NaN|\[object/.test(document.body.innerText)) sai.push('undefined, NaN ou [object] na tela');
  return [...new Set(sai)];
}
async function main() {
  const soTexto = process.argv.includes('--so-texto'), arg = process.argv.slice(2).filter((x) => x !== '--so-texto');
  const pasta = path.resolve(arg[0] || ''), ids = String(arg[1] || '').split(',').filter(Boolean);
  if (!arg[0] || !fs.existsSync(pasta)) { console.error('uso: foto.js <pasta da rodada ou do lote> [id,id…]'); process.exit(1); }
  const itens = carregar(pasta, ids), html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  if (html.split(GANCHO).length !== 2) throw new Error('não achei o ponto de teste no index.html (' + GANCHO + ')');
  const app = html.replace(GANCHO, 'window.__ed=function(s){return eval(s);};\n' + GANCHO), saida = soTexto ? '' : path.join(/\.json$/.test(pasta) ? path.dirname(pasta) : pasta, 'fotos'); if (saida) fs.mkdirSync(saida, { recursive: true });
  const srv = http.createServer((q, r) => { if (q.url.split('?')[0] === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(app); } r.statusCode = 404; r.end(); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const nav = await require('playwright').chromium.launch(), cx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', isMobile: true, hasTouch: true }), p = await cx.newPage();
  await p.route('**/*', (ro) => (/^(http:\/\/127\.0\.0\.1|data:|https:\/\/cdn\.ncbi\.nlm\.nih\.gov\/)/.test(ro.request().url()) ? ro.continue() : ro.abort()));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__ed === 'function', null, { timeout: 20000 });
  let ruins = 0;
  for (const o of itens) {
    const id = String(o.a.sourceId).replace(/[^a-z0-9]+/gi, '-').slice(-40), dif = new Set();
    await p.evaluate((o) => {
      window.__ed('muralCards')[o.a.sourceId] = o.card;
      const card = window.__ed('muralNoticeCardHTML')(o.a, false), pag = window.__ed('muralPagina3HTML')(o.a, { card: o.card, pagina: o.pagina, base: o.base });
      document.body.innerHTML = '<div id="vc" style="padding:10px 12px;background:var(--bg)"><div class="mv-grade">' + card + '</div></div><div id="vp" style="padding:14px;background:var(--bg)">' + pag + '</div>';
      document.body.style.cssText = 'margin:0;height:auto;overflow:auto;background:var(--bg)';
    }, o);
    await p.waitForTimeout(600);
    const n = await p.evaluate(() => { window.__ed('muralCarPaginarGrade')(document.querySelector('#vc .mv-grade')); return (document.querySelector('#vc .mv-car-tr') || { children: [1] }).children.length; });
    for (let k = 0; k < n; k++) {
      if (k) await p.evaluate(() => window.__ed('muralCarIr')(document.querySelector('#vc .mv-card'), null, 1));
      await p.waitForTimeout(450); (await p.evaluate(problemas)).forEach((x) => dif.add('slide ' + (k + 1) + ', ' + x));
      if (saida) await p.locator('#vc').screenshot({ path: path.join(saida, id + '-s' + (k + 1) + '.png') });
    }
    if (saida) await p.locator('#vp').screenshot({ path: path.join(saida, id + '-pagina.png') });
    if (dif.size) ruins++; console.log((dif.size ? '✗ ' : '✓ ') + o.a.sourceId + ' (' + n + ' slides)' + [...dif].map((x) => '\n    ' + x).join(''));
  }
  console.log(itens.length + (saida ? ' fotografados em ' + saida : ' conferidos') + (ruins ? '; ' + ruins + ' com texto difícil de ler' : ''));
  await nav.close(); srv.close();
}
if (require.main === module) main().catch((e) => { console.error('PAROU: ' + e.message); process.exit(1); });
module.exports = { carregar };
