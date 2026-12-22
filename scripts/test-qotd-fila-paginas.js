// Regressão: fila da Questão do Dia do PAINEL DO PROFESSOR em páginas de 10 e figuras do cartão em tamanho contido
// (21/12/2026). Professor, olhando a tela: "Essa imagem do comentário ficou muito grande, dá uma diminuída nela e nas
// próximas também", "filtra para aparecer só 10 questões por página" e, depois, "Deixa 5 por página e coloca também a
// opção de um filtro de escolher quantos por página quer. 5, 10 ou 20".
//  - a lista da Fila mostra 5 por vez (padrão), com o seletor 5/10/20 guardado no aparelho, "‹ Anterior", "Próxima ›"
//    e a contagem da página;
//  - a posição (próxima, 2ª, 11ª...) continua sendo a da fila inteira, e os ícones usam o índice de igStories;
//  - arrastar dentro da página troca só aquele trecho: igAplicarOrdemFila recebe a fila INTEIRA (senão recusa);
//  - as figuras do cartão "Próxima publicação" ficam contidas (largura e altura), tocar amplia.
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(c, m) { if (!c) falhas.push(m); }
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}
function trecho(ini, fim) {
  const i = html.indexOf(ini);
  if (i < 0) throw new Error('trecho não encontrado: ' + ini.slice(0, 40));
  return html.slice(i, html.indexOf(fim, i) + fim.length);
}
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// ── CSS das figuras do cartão ──
const regra = (sel) => { const m = html.match(new RegExp('\\n' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : ''; };
ok(/max-height:2[0-9]{2}px/.test(regra('.ig-prox-q .qp-expfig img')), '🧨 figura do comentário com altura contida no cartão (≤ 299 px)');
ok(/max-width:4[0-9]{2}px/.test(regra('.ig-prox-q .qp-expfig')), '🧨 quadro da figura do comentário com largura contida no cartão');
ok(/max-height:2[0-9]{2}px/.test(regra('.ig-prox-q .qp-fig img')) && /max-width:min\(100%,3[0-9]{2}px\)/.test(regra('.ig-prox-q .qp-fig img')), '🧨 figura do enunciado contida no cartão');
ok(/class="qp-zoom"/.test(corpo('qExpFigHTML')), 'a figura do comentário continua ampliando ao toque (.qp-zoom)');

// ── Arraste dentro da página: a ordem da página entra no lugar dela ──
const drag = corpo('bindIgFilaDrag');
ok(/var todos=\[\];\(igStories\|\|\[\]\)\.forEach\(function\(it,k\)\{if\(it&&it\.status!=='posted'\)todos\.push\(k\);\}\);/.test(drag)
  && /var ordem=todos\.slice\(0,ini\)\.concat\(pagina,todos\.slice\(ini\+pagina\.length\)\);/.test(drag)
  && /igAplicarOrdemFila\(ordem\)/.test(drag), '🧨 o arraste monta a fila inteira (antes + página + depois) antes de igAplicarOrdemFila');
// A mesma conta, executada: página 2 (ini 10) com dois cartões trocados.
const { JSDOM: J2 } = require('jsdom');
const w0 = new J2('<!doctype html>', { runScripts: 'outside-only' }).window;
w0.eval('var igStories=[];for(var k=0;k<25;k++)igStories.push({id:"q"+k,status:k<3?"posted":"queued"});');
w0.eval(corpo('igAplicarOrdemFila'));
w0.eval('var todos=[];igStories.forEach(function(it,k){if(it&&it.status!=="posted")todos.push(k);});var ini=10;var pagina=todos.slice(10,20);var t=pagina[0];pagina[0]=pagina[1];pagina[1]=t;'
  + 'var ordem=todos.slice(0,ini).concat(pagina,todos.slice(ini+pagina.length));var okA=igAplicarOrdemFila(ordem);');
ok(w0.eval('okA') === true, '🧨 com a fila inteira, igAplicarOrdemFila aceita a ordem nova');
ok(w0.eval('igStories.map(function(x){return x.id;}).join(",")') === 'q0,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10,q11,q12,q14,q13,q15,q16,q17,q18,q19,q20,q21,q22,q23,q24',
  'só os dois cartões da página 2 trocaram de lugar; o resto da fila e as postadas ficaram onde estavam');

// ── Montagem num DOM simulado: 25 na fila, 2 postadas ──
const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body><div id="adm-main"></div><div id="stview-fila-ancora"></div></body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window, doc = w.document;
ok(/\nvar IG_FILA_OPCOES=\[5,10,20\],IG_FILA_PADRAO=5,igFilaPag=0;\n/.test(html), '🧨 padrão de 5 por página, com as opções 5, 10 e 20');
w.eval('var IG_FILA_OPCOES=[5,10,20],IG_FILA_PADRAO=5,igFilaPag=0;var __ls={};function lsGet(k){return k in __ls?__ls[k]:null;}function lsSet(k,v){__ls[k]=v;}'
  + 'var igStories=[],admStoriesView="fila",igEditId=null,igDraftImg="",igDraftImgRef="",igDraftExpImg="",igDraftExpImgRef="",igDraftExpImgTema="",igDraftExpImgOrigem="",igDraftExpMotivo="";'
  + 'var rolou=[];'
  + 'function igAutoStatusHTML(){return "status do robô";}function admPostadosHTML(){return "<div class=\\"card\\">postadas</div>";}function admPendByProfHTML(){return "";}'
  + 'function renderAdmQotdAluno(){}function renderIgLote(){}function bindIgFilaDrag(){}function ensureLightbox(){}'
  + 'function notify(){}function admSendPush(){return Promise.resolve({});}'
  + 'function renderAdmSec(){var m=document.getElementById("adm-main");m.innerHTML=admStoriesHTML();bindAdmStories();}'
  + 'Element.prototype.scrollIntoView=function(){rolou.push(this.id);};');
w.eval(trecho('var DIR_SUBS=[', '];'));
w.eval(trecho('var IG_TOOLS=[', '\n];'));
w.eval(trecho('var ADM_ICONES={', '\n};'));
['esc', 'safeImgSrc', 'igShortRef', 'qFigHTML', 'qExpFigHTML', 'igExpCampos', 'qotdPartes', 'igLbl', 'admIco', 'igArteHash', 'igArteOk',
  'igProxQuestaoHTML', 'admStoriesHTML', 'admQotdAlunoHTML', 'stShowView', 'igLoteTemas', 'igSetV', 'igFillForm', 'igDraftExpLimpa',
  'igRenderImgPrev', 'igRenderExpImgPrev', 'bindAdmStories', 'igFilaPorPag'].forEach((n) => w.eval(corpo(n)));
w.eval('igStories.push({id:"p1",sub:"Tireoide",status:"posted",stem:"postada 1?",options:{A:"a",B:"b",C:"c",D:"d"},answer:"A",explanation:"x"});'
  + 'for(var k=1;k<=25;k++)igStories.push({id:"f"+k,sub:"Adrenal",status:"queued",stem:"Questão número "+k+" da fila?",options:{A:"a",B:"b",C:"c",D:"d"},answer:"B",explanation:"y"});'
  + 'igStories.push({id:"p2",sub:"Tireoide",status:"posted",stem:"postada 2?",options:{A:"a",B:"b",C:"c",D:"d"},answer:"A",explanation:"x"});');
w.eval('renderAdmSec("stories")');
const main = doc.getElementById('adm-main');
const linhas = () => [...main.querySelectorAll('#ig-fila-lista .ig-fila-card')];
const stems = () => linhas().map((c) => norm((c.querySelector('.ig-fila-stem') || {}).textContent));
const pag = () => norm((main.querySelector('.ig-pag > span.adm-mini') || {}).textContent);
const bt = (d) => main.querySelector('.ig-pag [data-ig-pag="' + d + '"]');

const sel = () => main.querySelector('.ig-pag select[data-ig-porpag]');
const muda = (n) => { const s = sel(); s.value = String(n); s.dispatchEvent(new w.Event('change', { bubbles: true })); };

ok(linhas().length === 5, '🧨 página 1 com 5 questões (padrão): ' + linhas().length);
ok(stems()[0] === 'Questão número 1 da fila?' && stems()[4] === 'Questão número 5 da fila?', 'página 1 da 1ª à 5ª');
ok(pag() === 'Página 1 de 5 · 1ª a 5ª de 25', 'contagem da página: ' + pag());
ok(sel() && [...sel().options].map((o) => o.value).join(',') === '5,10,20' && sel().value === '5', '🧨 seletor "Por página" com 5, 10 e 20 (5 marcado)');
ok(bt(-1) && bt(-1).disabled && bt(1) && !bt(1).disabled, 'na 1ª página, "Anterior" desligado e "Próxima" ligado');
ok(/próxima/.test(norm(linhas()[0].textContent)), 'a 1ª da página 1 é a "próxima"');
ok(linhas()[0].getAttribute('data-ig-idx') === '1', 'o cartão usa o índice de igStories (a postada vem antes)');
ok(main.querySelector('#ig-fila-lista').getAttribute('data-ini') === '0', 'a lista diz onde a página começa (data-ini)');
ok(main.querySelector('#ig-prox') && !/da fila|na fila/.test(norm(main.querySelector('#ig-prox .ig-hero-meta').textContent)), 'o destaque não repete a posição nem o total da fila (professor, 22/12/2026)');

bt(1).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(stems()[0] === 'Questão número 6 da fila?' && linhas().length === 5, '🧨 "Próxima" mostra da 6ª à 10ª');
ok(/6ª/.test(norm(linhas()[0].textContent)), 'a posição na página 2 é a da fila inteira (6ª)');
ok(main.querySelector('#ig-fila-lista').getAttribute('data-ini') === '5', 'data-ini 5 na página 2');
ok(w.eval('rolou').indexOf('stview-fila') >= 0, 'trocar de página leva a tela ao começo da lista');

muda(10);
ok(linhas().length === 10 && stems()[0] === 'Questão número 1 da fila?' && pag() === 'Página 1 de 3 · 1ª a 10ª de 25', '🧨 escolher 10 mostra 10 e volta à página 1: ' + pag());
ok(w.eval('__ls.ig_fila_por_pag') === 10 && sel().value === '10', 'a escolha fica guardada no aparelho e marcada no seletor');
bt(1).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
bt(1).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(linhas().length === 5 && stems()[4] === 'Questão número 25 da fila?' && bt(1).disabled && !bt(-1).disabled, 'com 10 por página, a última página tem as 5 que sobram');

muda(20);
ok(linhas().length === 20 && pag() === 'Página 1 de 2 · 1ª a 20ª de 25', '🧨 escolher 20 mostra 20: ' + pag());

w.eval('__ls.ig_fila_por_pag=7;renderAdmSec("stories")');
ok(linhas().length === 5 && sel().value === '5', 'valor guardado fora de 5/10/20 volta ao padrão de 5');

// Fila curta: o seletor continua, sem páginas para virar.
w.eval('__ls={};igStories=igStories.slice(0,4);igFilaPag=2;renderAdmSec("stories")');
ok(linhas().length === 3 && sel() && bt(-1).disabled && bt(1).disabled && pag() === 'Página 1 de 1 · 1ª a 3ª de 3', 'com até 5 na fila, uma página só (e a página volta ao limite): ' + pag());

if (falhas.length) {
  console.error('Fila da Questão do Dia em páginas: ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - '));
  process.exit(1);
}
console.log('ok: fila da Questão do Dia em páginas (5, 10 ou 20; padrão 5) e figuras do cartão contidas');
