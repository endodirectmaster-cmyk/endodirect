#!/usr/bin/env node
'use strict';
// REVISÃO NO FORMATO NOVO (01/12/2026; professor: "vamos melhorar também o layout aqui das revisões, deixá-lo mais
// moderno, e mais funcional e bonito"). Só a apresentação e a navegação mudaram; a agenda é a mesma.
// 🧨 Os modos de quebrar isto em silêncio:
//  - a tela nova mexer na agenda (srUpdate, srBuildQueue, limite de 20 novos/dia) ou regravar os cards só por abrir
//    a tela, filtrar ou buscar;
//  - a sessão de hoje mostrar um número diferente da fila de verdade (srBuildQueue), ou "Iniciar" quando o aluno já
//    começou ("Continuar"), ou não dizer quando é a próxima revisão quando não há nada para hoje;
//  - a previsão de 7 dias contar cards fora das datas de vencimento (c.due) ou trocar o dia;
//  - filtro por estado/subespecialidade/busca deixar card de fora ou de sobra, ou não voltar à página 1;
//  - "Resetar" voltar a apagar tudo num toque só (sem a confirmação), ou a confirmação apagar ao cancelar;
//  - emoji nos números (o pedido é ícone de traço), botão sem rótulo, foco invisível, rolagem lateral no celular.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) { ok('achei function ' + nome, false); return ''; }
  let d = 0; const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i + 1, k + 1); } }
  return '';
}
function varObj(nome) {
  const i = html.indexOf('\nvar ' + nome + '={');
  if (i < 0) { ok('achei var ' + nome, false); return ''; }
  let d = 0; const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i + 1, k + 2); } }
  return '';
}
const linha = (re, nome) => { const m = html.match(re); if (!m) ok('achei ' + nome, false); return m ? m[0] : ''; };

// ── 1. A agenda não mudou (mesmas funções, byte a byte, da versão anterior à tela nova) ──
const AGENDA = ['srInit', 'srIsDue', 'srUpdate', 'srIsNew', 'srNewRemaining', 'srDueReviews', 'srNewAvail', 'srBuildQueue', 'srSessionCount', 'rateSR'];
const impressao = crypto.createHash('sha1').update(AGENDA.map(corpo).join('\n') + linha(/\nvar SR_NEW_PER_DAY=\d+;/, 'SR_NEW_PER_DAY')).digest('hex');
ok('🧨 agenda intacta (srUpdate, fila, 20 novos/dia): se a mudança for de propósito, atualize a impressão aqui',
  impressao === 'ada6f5fdba35d0f6c4fdf371f31bf6beb32b3199', impressao);

// ── 2. Estrutura da tela ──
const pIni = html.indexOf('<div class="panel" id="panel-sr">'), pFim = html.indexOf('<div class="panel" id="panel-erros">');
const painel = pIni >= 0 && pFim > pIni ? html.slice(pIni, pFim) : '';
ok('achei o painel da Revisão', !!painel);
const ocioso = painel.slice(painel.indexOf('<div id="sr-idle">'));
ok('sessão de hoje, números, previsão e lista, nessa ordem', /id="sr-hoje"/.test(ocioso) && ocioso.indexOf('id="sr-hoje"') < ocioso.indexOf('id="sr-kpis"') && ocioso.indexOf('id="sr-kpis"') < ocioso.indexOf('id="sr-prev"') && ocioso.indexOf('id="sr-prev"') < ocioso.indexOf('id="sr-card-list"'));
ok('quatro números (Para hoje, Aprendendo, Dominados, Total) que levam ao filtro', ['hoje', 'aprendendo', 'dominados', 'todos'].every((k) => ocioso.indexOf('data-sr-kpi="' + k + '"') > 0) && /id="sr-learning"/.test(ocioso));
ok('busca, subespecialidade e estado com rótulo', /<input type="search" id="sr-busca"[^>]*aria-label="Buscar nos cards"/.test(ocioso) && /<select id="sr-f-sub" aria-label="Subespecialidade">/.test(ocioso) && /id="sr-f-estado" role="group" aria-label="Filtrar por estado"/.test(ocioso));
ok('🧨 "Todos os cards" virou o filtro "Todos" (o botão antigo saiu)', !/btn-sr-all/.test(html) && /todos:'Todos'/.test(html));
ok('🧨 "Resetar" só no menu ⋯, que abre fechado e tem rótulo', /<button type="button" class="rv-mais-btn" id="btn-sr-mais" aria-label="Mais opções da Revisão"[^>]*aria-haspopup="true" aria-expanded="false"/.test(painel) && /<div class="rv-mais-menu" id="sr-mais-menu" hidden>\s*<button type="button" class="rv-mais-item" id="btn-sr-reset">/.test(painel) && (painel.match(/Resetar/g) || []).length === 3);
ok('🧨 confirmação do reset: alertdialog fechado, com Cancelar e Resetar progresso', /<div class="rv-confirma" id="sr-reset-conf" role="alertdialog"[^>]*hidden>/.test(painel) && /id="btn-sr-reset-nao">Cancelar</.test(painel) && /id="btn-sr-reset-sim">Resetar progresso</.test(painel));
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const novas = ['srHojeHTML', 'srPrevHTML', 'srItemHTML', 'renderSR'].map(corpo).join('\n') + ocioso + painel.slice(0, painel.indexOf('<div id="sr-session"'));
ok('🧨 sem emoji na tela nova (ícones de traço em SVG)', !EMOJI.test(novas), (novas.match(EMOJI) || [''])[0]);
ok('sem "Clarity" no index.html', html.indexOf('Clarity') < 0);
const css = (html.match(/\/\* REVISÃO NO FORMATO NOVO[\s\S]*?\n(?=\/\* NOTAS NO CELULAR)/) || [''])[0];
ok('achei o CSS da tela nova', !!css);
ok('cores só das variáveis do tema (claro e escuro)', /var\(--surface\)/.test(css) && /html\[data-theme="light"\] \.rv-barra-t span\{background:var\(--blue\)\}/.test(css) && /html\[data-theme="light"\] \.rv-est-aprendendo/.test(css));
ok('🧨 [hidden] vence o display das peças (menu, confirmação, resposta)', /\.rv-mais-menu\[hidden\],\.rv-confirma\[hidden\],\.rv-item-resp\[hidden\]\{display:none!important\}/.test(css));
ok('foco visível nos botões novos', /\.rv-mais-btn:focus-visible,\.rv-mais-item:focus-visible,\.rv-kpi:focus-visible,\.rv-seg:focus-visible,\.rv-item-btn:focus-visible[^{]*\{outline:2px solid var\(--blue2\)/.test(css));
const cel = (css.match(/@media \(max-width:820px\)\{([\s\S]*?)\n\}/) || ['', ''])[1];
ok('🧨 celular: números 2×2, busca e filtro em largura toda, 16 px (o iPhone não amplia)', /\.rv-kpis\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(cel) && /\.rv-busca,\.rv-sub\{flex-basis:100%\}/.test(cel) && /\.rv-busca input\[type=search\],\.rv-sub select\{font-size:16px\}/.test(cel));
ok('celular: o botão da sessão ocupa a largura do cartão', /#sr-hoje \.rv-btn-grande\{grid-column:1\/-1;width:100%/.test(cel) && /\.rv-hoje-info\{display:contents\}/.test(cel));
ok('init liga a tela uma vez (sem o listener antigo do reset direto)', /\n  srLigaTela\(\);/.test(html) && !/getElementById\('btn-sr-reset'\)\.addEventListener\('click',function\(\)\{DB\.fc\.forEach/.test(html));
ok('fcCatColor sem acento ("Endocrinologia Pediátrica" e "Lípides" com a cor delas)', /normalize\('NFD'\)/.test(corpo('fcCatColor')));

// ── 3. Comportamento, no navegador de mentira ──
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<body>' + painel + '</body>', { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc });
const ctx = vm.createContext(dom.getInternalVMContext());
const ls = {}, chamadas = { persist: 0, goPanel: [], notify: [] };
ctx.__ls = ls; ctx.__ch = chamadas;
vm.runInContext(`
  var DB={fc:[],srNew:{},act:{}};var QOTD_POR_OPCOES=[10,30,50];
  function lsGet(k){return __ls[k];} function lsSet(k,v){__ls[k]=v;}
  function persist(){__ch.persist++;} function notify(m){__ch.notify.push(m);} function refreshDash(){} function goPanel(id){__ch.goPanel.push(id);}
  function subOf(c){return c.cat||'Geral';} function temaOf(c){return c.tema||'';}
  function fcSubList(){var n={};DB.fc.forEach(function(c){n[c.cat]=(n[c.cat]||0)+1;});return Object.keys(n).map(function(s){return {sub:s,count:n[s]};});}
`, ctx);
const fns = ['todayKey', 'computeStreak', 'esc', 'setText', 'listaPorLido', 'listaPaginas', 'listaPorHTML', 'muralPagerHTML', 'qotdArchLigaPaginacao', 'fcCatColor']
  .concat(AGENDA, ['srIco', 'srDiaIni', 'srDiasAte', 'srQuandoTxt', 'srN', 'srPlural', 'srSemAcento', 'srTempoTxt', 'srPanorama', 'srHojeHTML', 'srPrevHTML', 'srListaFiltrada', 'srItemHTML', 'renderSR', 'srMudaFiltro', 'srMenu', 'srConfirmaReset', 'srResetar', 'srLigaTela', 'startSR', 'renderSRCard', 'flipSR', 'finishSR']);
vm.runInContext([
  linha(/\nvar LISTA_POR_OPCOES=\[[^\]]*\];/, 'LISTA_POR_OPCOES'),
  linha(/\nvar SR_NEW_PER_DAY=\d+;/, 'SR_NEW_PER_DAY'), linha(/\nvar srQueue=\[\],srIdx=0,srFlipped=false;/, 'srQueue'),
  linha(/\nvar srPor=listaPorLido\('sr_por_pagina'\),srPagina=0;/, 'srPor'), linha(/\nvar SR_SEG_POR_CARD=\d+;/, 'SR_SEG_POR_CARD'),
  linha(/\nvar srFiltro=\{estado:'todos',sub:'',busca:''\};/, 'srFiltro'), varObj('SR_EST_NOME'), varObj('SR_ICO'), linha(/\nvar srUltimo=null;/, 'srUltimo')
].join('\n') + '\n' + fns.map(corpo).join('\n'), ctx);
const D = dom.window.document, $ = (s) => D.querySelector(s), txt = (s) => ($(s) ? $(s).textContent.replace(/\s+/g, ' ').trim() : '');
const run = (s) => vm.runInContext(s, ctx);
// Baralho: 3 revisões vencidas, 1 revista hoje, 2 aprendendo (amanhã e em 3 dias), 2 dominados (em 2 e em 10 dias), 30 novos.
// Datas no meio do dia, longe da meia-noite, para o teste não depender da hora em que roda.
run(`
  var H=new Date();H.setHours(0,0,0,0);H=H.getTime();var DIA=864e5,ag=Date.now();
  function rev(cat,front,intv,due,extra){var c={front:front,back:'Resposta de '+front,cat:cat,ef:2.5,interval:intv,reps:intv>=7?3:1,due:due,lastRev:H-5*DIA};for(var k in (extra||{}))c[k]=extra[k];return c;}
  function monta(n){
    DB.fc=[rev('Tireoide','Vencida 1',2,ag-3600e3),rev('Diabetes','Vencida 2',1,ag-7200e3),rev('Adrenal','Vencida dominada',9,ag-60e3),
      rev('Diabetes','Revista hoje',1,H+DIA+12*3600e3,{lastRev:ag-60e3}),
      rev('Tireoide','Aprendendo amanhã',3,H+DIA+12*3600e3),rev('Lípides','Aprendendo em 3 dias',4,H+3*DIA+12*3600e3),
      rev('Endocrinologia Pediátrica','Dominado em 2 dias',12,H+2*DIA+12*3600e3),rev('Diabetes','Dominado em 10 dias',20,H+10*DIA+12*3600e3)];
    for(var i=0;i<n;i++)DB.fc.push({front:'Novo '+i+(i===4?' tireóide':''),back:'r',cat:i%2?'Diabetes':'Tireoide',ef:2.5,interval:0,reps:0,due:ag-30*DIA});
  }
  monta(30);DB.srNew={d:todayKey(),n:5};DB.act={};DB.act[todayKey()]=2;
  srLigaTela();renderSR();
`);
const antes = run('JSON.stringify(DB.fc)');
const fila = run('srBuildQueue().length');
ok('🧨 sessão de hoje = a fila de verdade (3 revisões + 15 novos)', /3 revisões \+ 15 novos/.test(txt('#sr-hoje')) && fila === 18 && txt('#sr-due') === '18', txt('#sr-hoje'));
ok('🧨 já começou hoje: "Continuar revisão"; anel com 1 de 19', txt('#btn-sr-start') === 'Continuar revisão' && /1\/19/.test(txt('.rv-anel-c')), txt('#btn-sr-start') + ' | ' + txt('.rv-anel-c'));
ok('tempo estimado (~10 s por card: 18 cards ≈ 3 min)', /cerca de 3 min/.test(txt('#sr-hoje')) && /~10 s por card/.test(txt('#sr-hoje')));
ok('ofensiva só com o dado que o app já tem (DB.act)', /1 dia de ofensiva/.test(txt('#sr-hoje')));
ok('números: aprendendo 5, dominados 3, total 38, 30 ainda não vistos', txt('#sr-learning') === '5' && txt('#sr-mastered') === '3' && txt('#sr-total') === '38' && /30 ainda não vistos/.test(txt('#sr-total-sub')), [txt('#sr-learning'), txt('#sr-mastered'), txt('#sr-total'), txt('#sr-total-sub')].join(','));
const barras = Array.from(D.querySelectorAll('#sr-prev .rv-barra .rv-barra-n')).map((e) => e.textContent).join(',');
ok('🧨 previsão de 7 dias pelas datas de vencimento (hoje 3, amanhã 2, +2d 1, +3d 1)', barras === '3,2,1,1,0,0,0', barras);
ok('previsão com rótulo para leitor de tela', /Hoje: 3 revisões/.test(D.querySelector('#sr-prev .rv-barra').textContent) && /Amanhã: 2 revisões/.test(D.querySelectorAll('#sr-prev .rv-barra')[1].getAttribute('title')));
const clica = (s) => { const e = $(s); if (!e) { ok('achei ' + s, false); return; } e.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); };
const nLista = () => D.querySelectorAll('#sr-card-list .rv-item').length;
ok('lista: 10 por página, contagem total', nLista() === 10 && txt('#sr-list-count') === '(38)');
ok('🧨 a fila de hoje vem primeiro na lista, com "Revisar hoje"', /Vencida 1/.test(txt('#sr-card-list .rv-item')) && /Revisar hoje/.test(txt('#sr-card-list .rv-item')));
clica('[data-sr-estado="hoje"]');
ok('🧨 filtro "Hoje" = a fila (18), com o botão ligado', /\(18 de 38\)/.test(txt('#sr-list-count')) && $('[data-sr-estado="hoje"]').getAttribute('aria-pressed') === 'true');
run('srPagina=1;renderSR();');
clica('[data-sr-estado="novos"]');
ok('🧨 trocar o filtro volta à página 1 (Novos: 30 em 3 páginas)', run('srPagina') === 0 && nLista() === 10 && /Página 1 de 3/.test(txt('#sr-card-list')));
clica('[data-sr-estado="dominados"]');
ok('"Dominados" só os 3', nLista() === 3 && Array.from(D.querySelectorAll('#sr-card-list .rv-est')).every((e) => e.textContent === 'Dominado'));
ok('linha: próxima data em palavras ("em 2 dias", "em 10 dias")', /em 2 dias/.test(txt('#sr-card-list')) && /em 10 dias/.test(txt('#sr-card-list')));
ok('linha: faixa na cor da subespecialidade (Pediátrica em azul-claro, não cinza)', /--rv-cor:#0ea5e9/.test($('#sr-card-list').innerHTML));
clica('[data-sr-kpi="aprendendo"]');
ok('número "Aprendendo" leva ao filtro', run('srFiltro.estado') === 'aprendendo' && nLista() === 5);
clica('[data-sr-estado="todos"]');
const sel = $('#sr-f-sub'); sel.value = 'Tireoide'; sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
ok('🧨 subespecialidade: só Tireoide (2 revisões + 15 novos = 17), bolinha na cor dela', /\(17 de 38\)/.test(txt('#sr-list-count')) && /0d9488/.test($('#sr-f-sub-wrap').getAttribute('style') || ''), txt('#sr-list-count'));
ok('contagem dos estados dentro da subespecialidade', txt('[data-sr-estado="todos"] .rv-n') === '17' && txt('[data-sr-estado="novos"] .rv-n') === '15');
run("srMudaFiltro('busca','TIREOIDE');");
ok('🧨 busca sem acento e sem maiúscula acha "tireóide"', /\(1 de 38\)/.test(txt('#sr-list-count')) && /Novo 4 tireóide/.test(txt('#sr-card-list')), txt('#sr-list-count'));
run("srMudaFiltro('busca','nada disso');");
ok('sem resultado: aviso e "Limpar filtros"', /Nenhum card com esses filtros/.test(txt('#sr-card-list')) && $('#btn-sr-sel').style.display === 'none');
clica('[data-sr-limpa]');
ok('"Limpar filtros" volta a todos', /^\(38\)$/.test(txt('#sr-list-count')) && run('srFiltro.sub') === '' && $('#sr-busca').value === '');
const item = $('#sr-card-list .rv-item-btn'); clica('#sr-card-list .rv-item-btn');
ok('tocar na linha mostra a resposta (aria-expanded)', item.getAttribute('aria-expanded') === 'true' && !$('#sr-card-list .rv-item-resp').hidden && /Resposta de Vencida 1/.test(txt('#sr-card-list .rv-item-resp')));
ok('🧨 abrir a tela, filtrar e buscar não regrava nenhum card', run('JSON.stringify(DB.fc)') === antes && chamadas.persist === 0);
// "Revisar estes": sessão com a lista filtrada (como o antigo "Todos os cards"), sem o menu ⋯.
clica('[data-sr-estado="dominados"]'); clica('#btn-sr-sel');
ok('"Revisar estes" abre a sessão com os cards do filtro e esconde o ⋯', txt('#sr-prog-lbl') === 'Card 1 de 3' && $('#panel-sr').classList.contains('rv-em-sessao') && $('#sr-idle').style.display === 'none');
run('finishSR();');
ok('encerrar volta à tela', !$('#panel-sr').classList.contains('rv-em-sessao') && $('#sr-idle').style.display === 'block');
clica('[data-sr-estado="todos"]');
// Reset: menu → confirmação → Cancelar não muda nada → Resetar progresso zera (o mesmo reset de antes).
clica('#btn-sr-mais');
ok('⋯ abre o menu', !$('#sr-mais-menu').hidden && $('#btn-sr-mais').getAttribute('aria-expanded') === 'true');
clica('#btn-sr-reset');
ok('🧨 "Resetar progresso…" só abre a confirmação (nada apagado ainda)', !$('#sr-reset-conf').hidden && $('#sr-mais-menu').hidden && /38 cards voltam a ser novos/.test(txt('#sr-reset-txt')) && run('DB.fc.filter(function(c){return c.lastRev!==undefined;}).length') === 8);
clica('#btn-sr-reset-nao');
ok('🧨 Cancelar fecha sem apagar', $('#sr-reset-conf').hidden && run('DB.fc.filter(function(c){return c.lastRev!==undefined;}).length') === 8 && chamadas.persist === 0);
clica('#btn-sr-mais'); $('#panel-sr').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok('Esc fecha o menu', $('#sr-mais-menu').hidden);
clica('#btn-sr-mais'); clica('#btn-sr-reset'); clica('#btn-sr-reset-sim');
ok('🧨 confirmar zera o progresso como antes (ef 2,5, intervalo 0, sem lastRev, srNew do dia em 0)',
  run('DB.fc.every(function(c){return c.ef===2.5&&c.interval===0&&c.reps===0&&c.lastRev===undefined;})') && run('DB.srNew.n') === 0 && chamadas.persist === 1 && $('#sr-reset-conf').hidden && /Progresso resetado/.test(chamadas.notify.join('|')));
// Nada para hoje: mensagem positiva e a próxima revisão (amanhã: 2 revisões + 20 novos).
run(`monta(30);DB.fc.splice(0,3);DB.srNew={d:todayKey(),n:20};DB.act={};renderSR();`);
ok('🧨 nada para hoje: "Tudo em dia!" e a próxima revisão com data e quantidade', /Tudo em dia!/.test(txt('#sr-hoje')) && /Próxima revisão: amanhã \([^)]+\), 22 cards\./.test(txt('#sr-hoje')) && !$('#btn-sr-start') && $('#sr-hoje').classList.contains('ok'), txt('#sr-hoje'));
ok('nada para hoje: avisa que os 20 novos do dia já foram', /Os 20 novos de hoje já foram vistos/.test(txt('#sr-hoje')));
ok('sem ofensiva (sem dado), sem selo', !$('.rv-ofensiva'));
run(`DB.fc=[];renderSR();`);
ok('baralho vazio: caminho para os Flashcards', /Você ainda não tem flashcards/.test(txt('#sr-hoje')) && !!$('[data-sr-ir="flash"]'));
clica('[data-sr-ir="flash"]');
ok('"Ir para Flashcards" navega', chamadas.goPanel.indexOf('flash') >= 0);
run(`monta(2);DB.fc.forEach(function(c){delete c.lastRev;});DB.srNew={};renderSR();`);
ok('sem nada feito hoje: "Iniciar revisão"', txt('#btn-sr-start') === 'Iniciar revisão');

if (bad) { console.log('✗ Revisão no formato novo: ' + bad + ' falha(s)'); process.exit(1); }
console.log('✓ Revisão no formato novo: agenda intacta, sessão de hoje igual à fila, previsão pelas datas, filtros e busca, reset só com confirmação');
