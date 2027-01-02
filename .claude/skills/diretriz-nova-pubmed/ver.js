#!/usr/bin/env node
// Desenha a diretriz com o código do próprio aplicativo (mdToHtml e dirFluxoHTML), no celular e no computador.
// uso: node ver.js <pasta>   → <pasta>/fotos/celular-N.png, computador-N.png, fluxo-N.png; no fim, o que ficou quebrado na tela.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const RAIZ = path.join(__dirname, '..', '..', '..'), GANCHO = 'function prescMemedOpen(){', P = path.resolve(process.argv[2] || '');
(async () => {
  const le = (f) => fs.readFileSync(path.join(P, f), 'utf8'), html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  if (html.split(GANCHO).length !== 2) throw new Error('não achei o ponto de teste no index.html');
  const app = html.replace(GANCHO, 'window.__ed=function(s){return eval(s);};\n' + GANCHO), fotos = path.join(P, 'fotos'); fs.mkdirSync(fotos, { recursive: true });
  const d = { resumo: le('resumo.md'), fx: JSON.parse(le('fluxogramas.json')) };
  const srv = http.createServer((q, r) => { if (q.url.split('?')[0] === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(app); } r.statusCode = 404; r.end(); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const nav = await require('playwright').chromium.launch(), ruins = new Set();
  for (const [nome, w, h] of [['celular', 390, 2400], ['computador', 1100, 1800]]) {
    const cx = await nav.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await cx.newPage();
    await p.route('**/*', (ro) => (/^(http:\/\/127\.0\.0\.1|data:)/.test(ro.request().url()) ? ro.continue() : ro.abort()));
    await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__ed === 'function', null, { timeout: 20000 });
    await p.evaluate((d) => {
      document.body.innerHTML = '<div id="v" style="padding:14px;background:var(--bg)"><div class="art-md" style="font-size:.85rem;line-height:1.7">' + window.__ed('mdToHtml')(d.resumo) + '</div></div><div id="f" style="padding:14px;background:var(--bg)">' + d.fx.map((x) => '<div class="um">' + window.__ed('dirFluxoHTML')([x]) + '</div>').join('') + '</div>';
      document.body.style.cssText = 'margin:0;height:auto;overflow:auto;background:var(--bg)';
    }, d);
    await p.waitForTimeout(500);
    (await p.evaluate(() => {
      const s = [], v = document.querySelector('#v'), t = v.innerText;
      (t.match(/(\*\*|\]\(|^#{1,4} |\|.{0,30}\||\[\[|\{\w+:)/gm) || []).forEach((x) => s.push('marcação crua: ' + x.slice(0, 40)));
      if (/undefined|NaN|\[object/.test(document.body.innerText)) s.push('undefined, NaN ou [object]');
      v.querySelectorAll('table').forEach((tb) => { const c = tb.rows[0].cells.length; [...tb.rows].forEach((r) => { if (r.cells.length !== c) s.push('tabela com linha de ' + r.cells.length + ' colunas: ' + r.innerText.slice(0, 50)); }); });
      document.querySelectorAll('#f .dfx-node').forEach((n) => { const r = n.getBoundingClientRect(); if (r.right > innerWidth + 1 || n.scrollWidth > n.clientWidth + 2) s.push('nó do fluxograma fora da tela: ' + n.innerText.slice(0, 50)); });
      return s;
    })).forEach((x) => ruins.add(nome + ', ' + x));
    const alt = await p.evaluate(() => document.querySelector('#v').getBoundingClientRect().height);
    for (let k = 0; k * h < alt; k++) await p.screenshot({ path: path.join(fotos, nome + '-' + (k + 1) + '.png'), clip: { x: 0, y: k * h, width: w, height: Math.min(h, alt - k * h) }, fullPage: true });
    if (nome === 'celular') for (const [k, e] of (await p.$$('#f .um')).entries()) await e.screenshot({ path: path.join(fotos, 'fluxo-' + (k + 1) + '.png') });
    await cx.close();
  }
  await nav.close(); srv.close(); [...ruins].forEach((x) => console.log('VER', x)); console.log(ruins.size ? ruins.size + ' problema(s) na tela' : 'tela sem problema', '· fotos em', fotos);
})().catch((e) => { console.error(e); process.exit(1); });
