'use strict';
// PODCASTS EM CARDS LADO A LADO (30/11/2026; proposta A aprovada pelo professor: "achei melhor esse do modelo um ao
// lado do outro no computador"). Grade 3/2/1, card com número, área, data, título, descrição em 3 linhas, player
// próprio e o pé com Referências e "Marcar como ouvido". Filtros em caixa (Subespecialidade e Ordenar).
// 🧨 Os modos de quebrar isto em silêncio:
//  - o player próprio não tocar (o <audio> escondido não recebe o play) ou dois episódios tocarem juntos;
//  - a barra não levar o áudio ao ponto, ou o tempo/velocidade ficarem errados;
//  - "Mais antigos" não inverter a ordem, ou o link do Mural cair na página errada com a ordem trocada;
//  - "GLP-1" quebrar no hífen; o "Acesse/Siga" voltar ao card; a grade perder as 3/2/1 colunas.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) { falhas.push('sumiu a função ' + nome); return ''; }
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i + 1, k + 1); } }
  return '';
}
const linha = (re) => { const m = html.match(re); if (!m) falhas.push('sumiu: ' + re); return m ? m[0] : ''; };
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<body><div id="pod-list" class="pod-area"></div><div id="adm-pod-lista" class="pod-area"></div></body>', { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc });
const W = dom.window;
// O jsdom não toca mídia: play/pause viram eventos, como no navegador.
let tocando = 0;
W.HTMLMediaElement.prototype.play = function () { this._p = true; tocando++; this.dispatchEvent(new W.Event('play')); return Promise.resolve(); };
W.HTMLMediaElement.prototype.pause = function () { if (!this._p) return; this._p = false; this.dispatchEvent(new W.Event('pause')); };
Object.defineProperty(W.HTMLMediaElement.prototype, 'paused', { get() { return !this._p; }, configurable: true });
Object.defineProperty(W.HTMLMediaElement.prototype, 'duration', { get() { return this._d === undefined ? NaN : this._d; }, configurable: true });
Object.defineProperty(W.HTMLMediaElement.prototype, 'currentTime', { get() { return this._t || 0; }, set(v) { this._t = v; }, configurable: true });
const ctx = vm.createContext(dom.getInternalVMContext());
const salvo = { ls: {} };
ctx.__salvo = salvo;
vm.runInContext(`
  var DB={podOuvidos:{}},podFilter='',podPagina=0,podPor=12;
  var podcasts=[
    {title:'FD 110 - Suspender análogo do GLP-1 aumenta risco?',area:'Obesidade',at:1795118400000,audio:'a.mp3',desc:'Neste FD abordamos o estudo.\\nAcesse: endodirect.com.br e siga @endodirect\\nReferencias:\\nCeriello et al. 2026\\nSattar et al. 2021'},
    {title:'FD 111 - Devo prescrever profilaxia TEV no Cushing?',area:'Adrenal',at:1795723200000,audio:'b.mp3',desc:'Texto curto.'},
    {title:'Episódio especial',area:'Endocrinologia Esportiva',at:1790000000000,audio:'c.mp3',desc:''}
  ];
  function lsGet(k){return __salvo.ls[k];}
  function lsSet(k,v){__salvo.ls[k]=v;}
  function persist(){}
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function podArea(p){return (p&&p.area)?p.area:'Miscelânea';}
  function rotuloSubesp(v){return v==='Endocrinologia Esportiva'?'Endocrinologia do esporte':(v==='Dislipidemia'?'Lípides':v);}
  function podDataStr(p){var t=p&&Number(p.at);if(!t)return '';return new Date(t).toLocaleDateString('pt-BR');}
  function podcastPlayerHTML(p){return '<iframe></iframe>';}
  var goPanel=function(){};
  function admIco(n){return '<svg data-ico="'+n+'"></svg>';}
  function textoCompra(site,app){return site;}
  function podTelaLigar(){} // a tela do episódio tem teste próprio: test-podcast-tela.js
`, ctx);
const cab = (html.match(/\nvar POD_REF_CAB=[^\n]+\n/) || [''])[0]
  + (html.match(/\nvar POD_ABERTURA=[^\n]+\n/) || [''])[0]
  + "function podDurTxt(){return '';}function podTempoInicial(){return '0:00';}";
vm.runInContext(cab + linha(/\nvar POD_ICO_OUVIR=[^\n]+\n/) + linha(/\nvar POD_ICO_PLAY=[^\n]+\n/) + linha(/\nvar POD_ICO_PAUSA=[^\n]+\n/)
  + linha(/\nvar POD_VELS=[^\n]+\n/) + linha(/\nvar POD_SUBS_ADM=[^\n]+\n/) + "var podOrdem='recentes',podMaisLigado=false;", ctx);
['podSemAbertura', 'podDescParagrafos', 'podDescPartes', 'podDescLinhaHTML', 'podOuvidosMapa', 'podKey', 'podOuvido', 'podPorChave', 'podBotaoOuvidoInner', 'podBotaoOuvidoHTML',
  'podTituloPartes', 'podOrdenada', 'podOrdenadaPor', 'podMaisLigar', 'podMaisAjusta', 'podCardAdmHTML', 'podSubClasse', 'podSelHTML', 'podPlayerHTML', 'podTrancado', 'podPrivado', 'podCadeadoHTML', 'podToca', 'podVelTxt', 'podTempoTxt', 'podPlayerPinta', 'podPlayerLigar', 'podCardHTML', 'podcastAbrirEpisodio']
  .forEach((n) => vm.runInContext(corpo(n), ctx));
const run = (c) => vm.runInContext(c, ctx);
const doc = W.document;

// 1) ordem
ok(JSON.stringify(run("podOrdenada(podcasts).map(function(p){return p.at;})")) === JSON.stringify([1795723200000, 1795118400000, 1790000000000]), 'mais recentes primeiro (pelo dia de publicação)');
run("podOrdem='antigos'");
ok(run("podOrdenada(podcasts)[0].at") === 1790000000000, '🧨 "Mais antigos" inverte a ordem');
ok(run("podcasts[0].at") === 1795118400000, 'ordenar não mexe na lista gravada');
run("podOrdem='recentes'");

// 2) card
const lista = doc.getElementById('pod-list');
lista.innerHTML = '<div class="pod-grade">' + run("podcasts.map(podCardHTML).join('')") + '</div>';
const c0 = lista.querySelector('.pod-card');
ok(c0 && c0.tagName === 'ARTICLE' && c0.getAttribute('data-pod-at') === '1795118400000' && c0.getAttribute('data-pod-key') === 'a1795118400000', 'card com data-pod-at (link do Mural) e a chave do ouvido');
ok(c0.querySelector('.pod-meta .pod-num').textContent === 'FD 110' && c0.querySelector('.pod-meta .tag-sub-obesidade') && c0.querySelector('.pod-meta .pod-data'), 'topo: selo do número, área com a cor dela e a data');
ok(/GLP‑1/.test(c0.querySelector('.pod-nome').textContent) && !/FD 110/.test(c0.querySelector('.pod-nome').textContent), '🧨 título sem o número e "GLP-1" sem quebrar no hífen');
ok(c0.querySelectorAll('.pod-desc p').length === 1 && !/Acesse|Siga/.test(c0.textContent), 'descrição em parágrafos, sem "Acesse/Siga"');
ok(c0.querySelector('.pod-pe details.pod-refs summary') && /Referências \(2\)/.test(c0.querySelector('.pod-refs summary').textContent) && c0.querySelectorAll('.pod-refs li').length === 2, 'pé: Referências recolhidas com a contagem');
ok(c0.querySelector('.pod-pe [data-pod-ouvido]'), 'pé: "Marcar como ouvido"');
const c2 = lista.querySelectorAll('.pod-card')[2];
ok(!c2.querySelector('.pod-num') && c2.querySelector('.pod-nome').textContent === 'Episódio especial' && /Endocrinologia do esporte/.test(c2.textContent) && !c2.querySelector('.pod-desc') && !c2.querySelector('[data-pod-mais]'), 'sem número e sem descrição: o card não quebra; rótulo "do Esporte"');

// 3) player
run('podPlayerLigar()');
const a0 = c0.querySelector('audio'), a1 = lista.querySelectorAll('.pod-card')[1].querySelector('audio');
ok(a0 && a0.getAttribute('preload') === 'none' && a0.getAttribute('src') === 'a.mp3', 'o <audio> do site segue no card (preload none)');
const play0 = c0.querySelector('[data-pod-play]'), play1 = lista.querySelectorAll('.pod-card')[1].querySelector('[data-pod-play]');
play0.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
ok(!a0.paused && c0.classList.contains('pod-tocando') && play0.getAttribute('aria-label') === 'Pausar', '🧨 o botão toca o episódio e vira "Pausar"');
play1.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
ok(a0.paused && !a1.paused && !c0.classList.contains('pod-tocando'), '🧨 tocar outro episódio pausa o primeiro');
play1.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
ok(a1.paused && play1.getAttribute('aria-label') === 'Ouvir o episódio', 'tocar de novo pausa');
// tempo e barra
a0._d = 980; a0._t = 372; a0.dispatchEvent(new W.Event('timeupdate'));
ok(c0.querySelector('[data-pod-tempo]').textContent === '6:12 / 16:20' && c0.querySelector('[data-pod-barra]').value === '380', 'tempo "6:12 / 16:20" e barra no ponto');
const r0 = c0.querySelector('[data-pod-barra]');
r0.value = '500'; r0.dispatchEvent(new W.Event('input', { bubbles: true }));
ok(Math.abs(a0.currentTime - 490) < 0.01, '🧨 arrastar a barra leva o áudio ao ponto');
ok(run('podTempoTxt(3725)') === '1:02:05' && run('podTempoTxt(0)') === '0:00', 'tempo com hora quando passa de 60 min');
// velocidade
const v0 = c0.querySelector('[data-pod-vel]');
v0.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
ok(v0.textContent === '1,25×' && salvo.ls.pod_vel === 1.25 && lista.querySelectorAll('.pod-card')[1].querySelector('[data-pod-vel]').textContent === '1,25×', 'velocidade troca em todos os cards e fica guardada');
for (let k = 0; k < 4; k++) v0.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
ok(v0.textContent === '1×', 'velocidade volta ao 1× depois do 2×');

// 3b) painel do professor (30/11/2026; "Deixe esse layout do podcast também igual no painel do professor"):
// o mesmo card, com a subespecialidade e Excluir no lugar de "Marcar como ouvido".
const adm = doc.getElementById('adm-pod-lista');
run("DB.podOuvidos[podKey(podcasts[0])]=1");
adm.innerHTML = '<div class="pod-grade">' + run("podcasts.map(function(p){return podCardHTML(p,true);}).join('')") + '</div>';
const ca = adm.querySelector('.pod-card');
ok(ca.querySelector('.pod-meta .pod-num').textContent === 'FD 110' && ca.querySelector('.pod-player [data-pod-play]') && ca.querySelector('.pod-refs'), 'professor: o mesmo card (selo, player, Referências)');
ok(!ca.querySelector('[data-pod-ouvido]') && !ca.querySelector('.pod-ouvido-tag') && !ca.classList.contains('pod-ouvido'), 'professor: sem "Marcar como ouvido" nem o selo de ouvido');
const selA = ca.querySelector('.pod-adm-linha select[data-adm-pod-cat="0"]'), delA = ca.querySelector('.pod-adm-linha [data-adm-delpod="0"]');
ok(selA && selA.value === 'Obesidade' && selA.querySelectorAll('option').length === 13 && delA && /Excluir/.test(delA.textContent), 'professor: subespecialidade (com a atual marcada) e Excluir, com o índice do episódio');
const vazio = adm.querySelectorAll('.pod-card')[2].querySelector('select');
ok(vazio && /Endocrinologia do esporte/.test(vazio.options[vazio.selectedIndex].textContent), 'professor: rótulo "do Esporte" na caixa');
run('podMaisLigar()');
const pa = adm.querySelector('[data-adm-delpod]').closest('.pod-card').querySelector('[data-pod-play]');
pa.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
ok(!adm.querySelector('audio').paused, '🧨 o player também toca na lista do professor');
adm.querySelector('audio').pause();
run("DB.podOuvidos={}");
ok(JSON.stringify(run("podOrdenadaPor(podcasts,'antigos').map(function(p){return p.at;})")) === JSON.stringify([1790000000000, 1795118400000, 1795723200000]), 'professor: ordem própria (sem mexer na do aluno)');
const adH = corpo('admConteudoHTML');
ok(/podSelHTML\('Subespecialidade','admpodsub'/.test(adH) && /'Sem subespecialidade \('\+semSub\+'\)'/.test(adH) && /podSelHTML\('Ordenar','admpodordem'/.test(adH) && /id="adm-pod-busca"/.test(adH) && /id="btn-adm-pod-recat"/.test(adH) && /podCardHTML\(p,true\)/.test(adH) && /data-filtro="admpodpor"/.test(adH), 'professor: busca, Subespecialidade (com "Sem subespecialidade"), Ordenar, Categorizar e por página');
ok(/k==='admpodsub'\)\{admPodSemSub=v==='__sem';admPodFiltro=admPodSemSub\?'':v;admPodPag=0;renderAdmSec\('conteudo'\);\}/.test(html), 'professor: "Sem subespecialidade" na caixa liga o filtro dos sem categoria');

// 4) link do Mural respeita a ordem da tela
run("podFilter='';podOcultaOuvidos=false;podPor=1;podOrdem='antigos'");
run("podcastAbrirEpisodio(podcasts[1])");
ok(run('podFilter') === 'Adrenal' && run('podPagina') === 0, 'abrir o episódio filtra a área dele e vai à página dele');
run("podFilter='';podOrdem='antigos'");
ok(/var lista=podOrdenada\(podcasts\.filter/.test(corpo('podcastAbrirEpisodio')), '🧨 a página do episódio é contada na mesma ordem da tela');

// 5) estático: grade, filtros e por página
ok(/#pod-list \.pod-grade,#adm-pod-lista \.pod-grade\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(html) && /@media\(max-width:1180px\)\{#pod-list \.pod-grade,#adm-pod-lista \.pod-grade\{grid-template-columns:repeat\(2,/.test(html) && /@media\(max-width:700px\)\{#pod-list \.pod-grade,#adm-pod-lista \.pod-grade\{grid-template-columns:1fr/.test(html), 'grade 3/2/1 colunas (aluno e professor)');
// 🧨 12/12/2026: o Chrome de um computador do professor ignorava as regras escritas com :is(#pod-list,#adm-pod-lista),
// e a página do ALUNO saía sem grade, sem card e com a barra nativa (o Edge mostrava o painel do professor certo).
// As regras dos podcasts e das sugestões do chat ficam em lista comum de seletores, que qualquer navegador lê.
ok(!/:is\(#pod-list/.test(html) && !/:is\(#panel-chat/.test(html), '🧨 nenhuma regra dos podcasts (nem das sugestões do chat) depende de :is()');
const rp = corpo('renderPodcasts');
// 🧨 v546: `_mostra.map(podCardHTML)` passava o índice como `adm` e o 2º/3º card do aluno saíam com "Excluir".
ok(/_mostra\.map\(function\(p\)\{return podCardHTML\(p\);\}\)/.test(rp) && !/\.map\(podCardHTML\)/.test(html), '🧨 a lista do aluno chama podCardHTML(p) — nunca map(podCardHTML), que passa o índice como "professor"');
const idx = W.document.createElement('div'); idx.innerHTML = run("[podcasts[0],podcasts[1],podcasts[2]].map(function(p,i){return podCardHTML(p,i);}).join('')");
ok(!idx.querySelector('.pod-adm-linha') && !idx.querySelector('[data-adm-delpod]') && idx.querySelectorAll('[data-pod-ouvido]').length === 3, '🧨 mesmo com um número no 2º argumento, o card do aluno não vira o do professor');
ok(/podSelHTML\('Subespecialidade','podfilter'/.test(rp) && /podSelHTML\('Ordenar','podordem'/.test(rp), 'filtros em caixa: Subespecialidade e Ordenar');
ok(/k==='podordem'\)\{podOrdem=v==='antigos'\?'antigos':'recentes';try\{lsSet\('pod_ordem',podOrdem\);\}catch\(e\)\{\}podPagina=0;renderPodcasts\(\);\}/.test(html), 'trocar a ordem volta à página 1 e fica guardada');
ok(/<div class="ph"><h1>Podcasts<\/h1><p id="pod-sub"><\/p><\/div>/.test(html) && /o mais recente em /.test(rp), 'cabeçalho com "N episódios · o mais recente em"');
ok(/\.mv-sel select\{[^}]*font-size:16px/.test(html), 'select de 16px por cima da caixa (o iPhone não dá zoom)');
ok(/#pod-list input\.pod-barra::-webkit-slider-thumb,#adm-pod-lista input\.pod-barra::-webkit-slider-thumb\{/.test(html) && /#pod-list input\.pod-barra::-moz-range-thumb,#adm-pod-lista input\.pod-barra::-moz-range-thumb\{/.test(html), 'barra do player desenhada no Chrome/Safari e no Firefox');
ok(/ms\.metadata=new MediaMetadata\(\{title:String\(\(p&&p\.title\)\|\|'Podcast'\)/.test(corpo('podPlayerLigar')), 'tela bloqueada (app do iPhone): título do episódio');

if (falhas.length) { console.log('✗ podcasts em cards:\n  - ' + falhas.join('\n  - ')); process.exit(1); }
console.log('✓ Podcasts em cards: ordem, card completo, player próprio (tocar, pausar, barra, velocidade), filtros e grade 3/2/1');
