#!/usr/bin/env node
// TELAS DE "MEU ESTUDO" (professor, 06/12/2026): "Diminua um pouco o tamanho dos botões aqui no cronograma
// semanal. Melhora também o layout aqui do caderno de erros e do plano de estudos" e, na Questão do Dia,
// "Deixa aparecendo apenas 5 por página e a figura sempre centralizada na questão".
// 🧨 Os modos de quebrar isto em silêncio:
//  - o seletor de turno e o botão do Cronograma voltarem a ter alturas diferentes (já aconteceu em 05/12);
//  - a caixa "Erros de hoje" sair das colunas porque `.rv-hoje` traz `grid-area` NOMEADO da grade da Revisão;
//  - a etiqueta e o "quando" do item do Caderno dizerem os dois "Revisar hoje";
//  - um toque no item revisar o caderno inteiro em vez de só aquela questão;
//  - a figura da questão voltar a ter a medida no atributo `style` (ali ela vence a folha de estilo);
//  - o formulário do Plano de estudo voltar a atravessar a tela.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
function corpo(nome) {
  const ini = html.indexOf('\nfunction ' + nome + '(');
  if (ini < 0) { ok('achei function ' + nome, false); return ''; }
  return html.slice(ini + 1, html.indexOf('\n}', ini) + 2);
}

// ── 1. Cronograma: botões menores e das duas alturas iguais ───────────────────
ok('🧨 turno em botões compactos (.seg-comp)',
  html.indexOf('<div class="seg seg-comp" role="radiogroup" aria-label="Preferência de horário">') > 0);
const comp = (html.match(/\.seg\.seg-comp>label\{[^}]*min-height[^}]*\}/) || [''])[0];
const ger = (html.match(/\.crono-gerar\{[^}]*\}/) || [''])[0];
const alturaSeg = +((comp.match(/min-height:(\d+)px/) || [])[1] || 0);
const alturaBtn = +((ger.match(/min-height:(\d+)px/) || [])[1] || 0);
ok('🧨 botão e seletor na mesma altura (o seletor soma 2 px das bordas)', alturaSeg > 0 && alturaBtn === alturaSeg + 2,
  'label ' + alturaSeg + 'px + 2 de borda, botão ' + alturaBtn + 'px');
ok('botões menores do que eram (46 px no botão, 44 no rótulo)', alturaBtn < 46 && alturaSeg < 44);
ok('🧨 "Manhã/Tarde/Noite" sem caixa alta (o .fld2 em volta deixa tudo em maiúsculas)',
  /\.crono-rodape \.seg>label\{text-transform:none;letter-spacing:0\}/.test(html));
ok('rótulo do botão sem "IA"', /▶ Gerar plano de estudos/.test(html) && !/Gerar plano com IA/.test(html));

// ── 2. Questão do Dia: 5 por página e figura centralizada ─────────────────────
ok('🧨 5 entre os tamanhos de página da Questão do Dia', /var QOTD_POR_OPCOES=\[5,/.test(html));
ok('🧨 as outras listas seguem em 10/30/50', /var LISTA_POR_OPCOES=\[10,30,50\];/.test(html)
  && /function listaPorLido\(chave,opcoes\)\{var op=opcoes\|\|LISTA_POR_OPCOES/.test(html));
const fig = corpo('qFigHTML');
ok('🧨 a medida da figura NÃO vai no atributo style', !/style="[^"]*max-width/.test(fig));
ok('figura e legenda numa <figure class="qp-fig">', /<figure class="qp-fig">/.test(fig) && /<figcaption>/.test(fig));
const figCss = (html.match(/\.qp-fig\{[^}]*\}/) || [''])[0];
ok('🧨 .qp-fig centraliza a figura e a legenda', /align-items:center/.test(figCss) && /text-align:center/.test(figCss));
ok('a figura não estoura a largura nem a altura da tela', /\.qp-fig img\{[^}]*max-width:min\(100%,\d+px\)/.test(html)
  && /\.qp-fig img\{[^}]*max-height:\d+px/.test(html));
ok('sumindo a figura, some a legenda junto', /closest\(\\?'\.qp-fig\\?'\)\.style\.display=\\?'none\\?'/.test(fig));

// ── 3. Caderno de erros no formato da Revisão ─────────────────────────────────
ok('🧨 .rv-hoje e .rv-kpis voltam a ser itens normais da grade do Caderno',
  /\.ce-topo>\.rv-hoje,\.ce-topo>\.rv-kpis\{grid-area:auto\}/.test(html));
ok('três números que também filtram a lista',
  ['hoje', 'todos', 'dominados'].every((k) => html.indexOf('data-err-kpi="' + k + '"') > 0));
ok('busca, filtro por área e chips de estado', /id="err-busca"/.test(html) && /id="err-f-sub"/.test(html) && /id="err-f-estado"/.test(html));
ok('🧨 nada de .g3 contadores sobrando no painel', !/<div class="panel" id="panel-erros">[\s\S]*?g3 contadores/.test(html));

const ctx = {
  LISTA_POR_OPCOES: [10, 30, 50], lsGet: () => undefined, esc: (x) => String(x),
  srInit: (c) => { if (c.interval === undefined) c.interval = 0; if (c.due === undefined) c.due = Date.now(); },
  srIsDue: (c) => c.due <= Date.now(), srDiasAte: (t) => Math.max(0, Math.round((t - Date.now()) / 864e5)),
  srQuandoTxt: (d) => (d <= 0 ? 'hoje' : (d === 1 ? 'amanhã' : 'em ' + d + ' dias')),
  srN: (n) => String(n), srSemAcento: (t) => String(t || '').toLowerCase(),
  srIco: () => '<svg></svg>', fcCatColor: () => '#2563eb', DB: { srs: [] }
};
vm.createContext(ctx);
vm.runInContext([
  (html.match(/\nvar ERR_EST_NOME=\{[^}]*\};/) || [''])[0],
  (html.match(/\nvar ERR_EST_CHIP=\{[^}]*\};/) || [''])[0],
  "var errFiltro={estado:'todos',sub:'',busca:''};",
  corpo('errSubDe'), corpo('errEstadoDe'), corpo('errPanorama'), corpo('errFiltrada'), corpo('errItemHTML')
].join('\n'), ctx);
const ag = Date.now();
ctx.DB.srs = [
  { q: { sub: 'Adrenal', stem: 'Incidentaloma adrenal de 3 cm' }, interval: 1, due: ag - 864e5 },   // vence hoje, em fixação
  { q: { sub: 'Tireoide', stem: 'Nódulo de tireoide Bethesda III' }, interval: 12, due: ag - 864e5 }, // vence hoje, dominada
  { q: { sub: 'Diabetes', stem: 'Cetoacidose diabética' }, interval: 3, due: ag + 3 * 864e5 },       // daqui a 3 dias
  { q: { sub: 'Diabetes', stem: 'Hipoglicemia pós-bariátrica' }, interval: 20, due: ag + 20 * 864e5 }
];
const pan = vm.runInContext('errPanorama()', ctx);
ok('panorama: 2 vencem hoje, 2 dominadas, 4 no caderno', pan.hoje === 2 && pan.dominados === 2 && pan.total === 4,
  JSON.stringify({ hoje: pan.hoje, dominados: pan.dominados, total: pan.total }));
const f = (est) => { ctx.errFiltro.estado = est; const r = vm.runInContext('errFiltrada(errPanorama())', ctx).length; ctx.errFiltro.estado = 'todos'; return r; };
ok('🧨 filtro "hoje" pega a dominada que vence hoje', f('hoje') === 2, 'veio ' + f('hoje'));
ok('filtro "dominados" conta pelo intervalo, não pelo vencimento', f('dominados') === 2);
ok('filtro "em fixação" fica com as outras', f('fixacao') === 2);
ctx.errFiltro.busca = 'cetoacidose';
ok('busca no enunciado', vm.runInContext('errFiltrada(errPanorama())', ctx).length === 1);
ctx.errFiltro.busca = '';
ctx.errFiltro.sub = 'Diabetes';
ok('filtro por área', vm.runInContext('errFiltrada(errPanorama())', ctx).length === 2);
ctx.errFiltro.sub = '';
const itens = vm.runInContext('errFiltrada(errPanorama()).map(errItemHTML)', ctx);
ok('🧨 a etiqueta não repete o "quando": uma diz o aprendizado, a outra a data',
  !/Revisar hoje[\s\S]{0,80}Revisar hoje/.test(itens[0]), itens[0].replace(/<[^>]*>/g, '|').slice(0, 120));
ok('item com a cor da área e o estado em palavras', /--rv-cor:#2563eb/.test(itens[0]) && /(Em fixação|Dominada)/.test(itens[0]));
ok('o que vence hoje aparece primeiro', /Revisar hoje/.test(itens[0]) && /daqui a/.test(itens[3]));
ok('🧨 um toque no item revisa só aquela questão', /data-err-abre="/.test(itens[0])
  && /\[data-err-abre\]'\)\)\)\{var it=DB\.srs\[\+b\.getAttribute\('data-err-abre'\)\];if\(it\)startErr\(true,\[it\]\)/.test(html));
ok('🧨 startErr aceita uma lista pronta (sem ela, "Revisar estas N" revisaria tudo)',
  /function startErr\(all,lista\)\{/.test(html) && /errQueue=lista\?lista\.slice\(\):/.test(html));
ok('"Revisar estas N" usa a lista filtrada da tela',
  /#btn-err-sel[\s\S]{0,160}errUltimo&&errUltimo\.lista\.length\)startErr\(true,errUltimo\.lista\.map/.test(html));

// ── 4. Plano de estudo: formulário com largura de leitura ─────────────────────
ok('🧨 o formulário não atravessa mais a tela', /\.plano-setup-wrap\{[^}]*max-width:1080px/.test(html)
  && !/class="card" style="max-width:none;width:100%;overflow:hidden;padding:0"/.test(html));
ok('o lado direito explica o que o plano acrescenta, em vez de ficar vazio',
  /<aside class="card plano-ajuda">/.test(html) && /Contagem regressiva/.test(html) && /Checklist diário/.test(html));
ok('no celular as duas caixas empilham', /@media\(max-width:900px\)\{\.plano-setup-wrap\{grid-template-columns:minmax\(0,1fr\)\}\}/.test(html));

if (bad) { console.log('\n' + bad + ' falha(s): telas de Meu estudo'); process.exit(1); }
console.log('✓ Cronograma com botões compactos, Caderno de erros no formato da Revisão, Plano de estudo em duas colunas e figura da questão centralizada');
