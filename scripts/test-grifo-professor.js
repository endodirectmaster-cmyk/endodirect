// Regressão: grifo também no painel do professor (29/11/2026; professor: "a parte de grifar só entrou no painel do
// aluno, deixe também no painel do professor"). Nos Resumos e nas Diretrizes do painel, o capítulo aberto em texto
// ganha a mesma barra do topo e o mesmo menu ao selecionar; os grifos são os pessoais (DB.grifos), com as mesmas
// chaves do aluno. "Meus grifos" abre a lista numa janela (o painel não tem a aba Notas) e "Abrir no capítulo" volta
// ao capítulo dentro do próprio painel. O editor do professor (.wys-edit) nunca é grifado.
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

// Ganchos no painel
const bind = corpo('bindAdmSec');
// 08/12/2026: a seção do painel passou a ser 'areas' (Diretrizes e Resumos numa ferramenta só).
const iRef = bind.indexOf("if(sec==='areas'){");
ok(iRef > 0 && /if\(admRefTema&&!admRefShowForm&&refFormat!=='flash'&&refFormat!=='mapa'&&refFormat!=='video'\)\{try\{grifosInit\(\);grifosAplicar\(main\);\}catch\(e\)\{\}\}/.test(bind.slice(iRef, iRef + 500)),
  '🧨 ao abrir o capítulo em texto no painel (Resumos ou Diretrizes), os grifos são ligados e reaplicados');
ok(/try\{if\(grifoAuto&&admCurrentSec!==sec\)grifoAutoLiga\(false\);\}catch\(e\)\{\}/.test(corpo('renderAdmSec')), 'o grifo contínuo desliga ao trocar de seção do painel');
ok(/if\(e\.target\.closest\('\[data-grifos-ver\]'\)\)\{if\(grifoNoPainelProf\(\)\)\{grifosProfLista\(\);return;\}/.test(corpo('grifosInit')), '🧨 "Meus grifos" no painel abre a janela, não a aba Notas do aluno');
ok(/var _grifoTopo=\(refFormat==='resumo'&&grifoCtx\(\)\.tema\)\?grifoTopoHTML\(d\):'';/.test(corpo('dirCardHTML')), 'o cartão do capítulo usa o contexto único (aluno ou professor)');
ok(/\.grifo-barra\.adm \[data-grifar="card"\]\{display:none\}/.test(html), 'no painel, a barra não oferece criar flashcard no baralho pessoal');
ok(/#grifo-modal\{z-index:99992\}/.test(html) && /\.grifo-modal\{position:fixed;inset:0;z-index:99990;/.test(html), 'a janela de um grifo abre por cima da lista "Meus grifos"');

// Comportamento num DOM simulado
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<!doctype html><body>'
  + '<div id="app-screen" class="admin-mode"><div id="adm-main"></div></div><div id="resu-body"></div>'
  + '</body>', { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window;
w.eval(`
  var DB={grifos:[]};var LS={};var persistiu=0,secs=[],paineis=[];
  var diretrizes=[{sub:'Tireoide',tema:'Graves',privado:true},{sub:'Tireoide',tema:'Nódulo',privado:false},{sub:'Tireoide',tema:'Rascunho',privado:true,rascunho:true}];
  var admRefMode='res',admRefSub='Tireoide',admRefTema='Graves',admRefTipo='capitulo',admCurrentSec='resumos',admRefShowForm=false,admRefEdit=null,admRefInline=null,admRefTemaAdd=false,admRefTemaEdit=null;
  var refPrivadoMode=false,refSubSel='',refTipoSel='capitulo',refTemaSel='',refFormat='resumo',refVoltaCap=null,refRevArt=null;
  var grifoSel=null,grifosLigado=true;
  function lsGet(k){return LS[k]||null;}function lsSet(k,v){LS[k]=v;}
  function persist(){persistiu++;}function notify(){}function renderNoteList(){}function grifosInit(){}
  function favStarHTML(){return '<span class="fav"></span>';}
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function dirIsRascunho(d){return !!(d&&d.rascunho);}function dirTipoOf(d){return d.tipo==='artigo'?'artigo':'capitulo';}
  function dirTemaOf(d){return d.tema;}function estSubDe(d){return d.sub;}
  function capitulo(){document.getElementById('adm-main').innerHTML='<div class="dir-card"><div class="dir-texto"><p id="t">Selênio melhora a orbitopatia leve de Graves.</p></div></div>'
    +'<div class="dir-card"><div class="dir-texto"><div class="wys-edit"><p id="ed">Texto em edição pelo professor no editor.</p></div></div></div>';}
  function renderAdmSec(s){secs.push(s);admCurrentSec=s;capitulo();}
  function goPanel(p){paineis.push(p);}
  function seleciona(id,a,b){var n=document.getElementById(id).firstChild,r=document.createRange();r.setStart(n,a);r.setEnd(n,b);var s=window.getSelection();s.removeAllRanges();s.addRange(r);}
`);
w.eval(html.match(/var GRIFO_CORES=\[[^\n]*\];/)[0]);
w.eval(html.match(/var grifoAuto=false,grifoAutoT=null,grifoPonteiro=false;/)[0]);
w.eval(html.match(/var GRIFO_DICA_ALUNO='[^\n]*';/)[0] + html.match(/var GRIFO_DICA_PROF='[^\n]*';/)[0]);
['grifoNoPainelProf', 'areasBody', 'grifoCtx', 'grifoRaiz', 'grifoCorOk', 'grifoClasse', 'grifosLista', 'grifosDoCapitulo', 'grifoCapituloExiste', 'grifoMarca', 'grifosAplicar',
  'grifoCoresHTML', 'grifoPref', 'grifoPrefSalva', 'grifoBarraPinta', 'grifoBarraModo', 'grifoBarra', 'grifoAutoLiga', 'grifoSelecao', 'grifoBarraSolta', 'grifoBarraPosiciona',
  'grifoCria', 'grifoTopoPinta', 'grifoTopoHTML', 'grifoIco', 'grifoModal', 'grifoRepinta', 'grifoRemove', 'grifosNotasHTML', 'grifosProfPinta', 'grifosProfLista',
  'grifosNotasAtualiza', 'grifoAbreNoCapitulo', 'grifoCardModal'].forEach((n) => w.eval(corpo(n)));
const doc = w.document;
const run = (c) => w.eval(c);

run('capitulo()');
let c = run('JSON.stringify((function(){var x=grifoCtx();return {adm:x.adm,sub:x.sub,tipo:x.tipo,tema:x.tema,painel:x.painel,root:x.root&&x.root.id};})())');
ok(c === JSON.stringify({ adm: true, sub: 'Tireoide', tipo: 'capitulo', tema: 'Graves', painel: 'resu', root: 'adm-main' }), '🧨 no painel (Resumos), o contexto é o capítulo aberto no painel: ' + c);

// Selecionar no texto do capítulo oferece grifar, com as chaves do aluno
run('seleciona("t",0,26);grifoSelecao()');
ok(run('grifoSel&&grifoSel.painel') === 'resu' && run('grifoSel.tema') === 'Graves' && run('grifoSel.sub') === 'Tireoide', '🧨 selecionar texto no capítulo do painel abre o menu de grifo');
const barra = doc.getElementById('grifo-barra');
ok(barra && barra.classList.contains('on') && barra.classList.contains('adm'), 'a barra do grifo aparece, no modo do painel');
ok(barra && barra.querySelector('.grifo-dica-txt').textContent.indexOf('Meus grifos') >= 0, 'a dica aponta para "Meus grifos" (o painel não tem a aba Notas)');
run('grifoCria(false)');
ok(run('DB.grifos.length') === 1 && run('DB.grifos[0].painel') === 'resu' && run('persistiu') >= 1, '🧨 o grifo é guardado nos grifos pessoais do professor');
ok(doc.querySelectorAll('#adm-main mark.grifo').length >= 1, 'o trecho fica marcado no capítulo do painel');

// Redesenho do painel: os grifos voltam
run('capitulo();grifosAplicar(document.getElementById("adm-main"))');
ok(doc.querySelectorAll('#adm-main mark.grifo').length >= 1, '🧨 ao redesenhar o capítulo no painel, o grifo é reaplicado');

// Editor do professor nunca é grifado
run('seleciona("ed",0,20);grifoSelecao()');
ok(run('grifoSel') === null, '🧨 selecionar no editor do professor (.wys-edit) não oferece grifar');

// Barra do topo conta os grifos do capítulo aberto no painel
ok(/Meus grifos \(1\)/.test(run('grifoTopoHTML({titulo:"Graves"})')), 'a barra do topo conta os grifos deste capítulo (1)');

// Diretrizes do painel: painel "ref"
run('admRefMode="dir";admCurrentSec="ref"');
ok(run('grifoCtx().painel') === 'ref' && run('grifoCtx().tipo') === 'capitulo', 'nas Diretrizes do painel, o grifo é das Diretrizes');
// Outra seção do painel: nada a grifar
run('admCurrentSec="analytics";capitulo();seleciona("t",0,26);grifoSelecao()');
ok(run('grifoSel') === null && run('grifoCtx().tema') === '', 'fora de Resumos e Diretrizes, o painel não oferece grifar');

// "Meus grifos" em janela e "Abrir no capítulo" dentro do painel
run('admRefMode="dir";admRefTema="";admCurrentSec="ref";grifosProfLista()');
const jan = doc.getElementById('grifos-prof');
ok(jan && jan.style.display === 'flex' && /Meus grifos/.test(jan.textContent) && jan.querySelector('[data-grifo-abre]'), '🧨 "Meus grifos" abre a janela com a lista dos grifos');
jan.querySelector('[data-grifo-abre]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(run('secs[secs.length-1]') === 'resumos' && run('admRefMode') === 'res' && run('admRefTema') === 'Graves' && run('admRefSub') === 'Tireoide' && run('paineis.length') === 0,
  '🧨 "Abrir no capítulo" abre o capítulo nos Resumos do próprio painel (sem ir para a tela do aluno)');
ok(jan.style.display === 'none', 'a janela fecha ao abrir o capítulo');
run('grifosProfLista()');
jan.querySelector('[data-grifos-volta]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(jan.style.display === 'none', '"Fechar" fecha a janela');
run('grifosProfLista()');
jan.querySelector('[data-grifo-remove]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(run('DB.grifos.length') === 0 && !/data-grifo-abre/.test(jan.innerHTML), 'remover na janela tira o grifo e atualiza a lista');
ok(run('grifoCapituloExiste({painel:"resu",tipo:"capitulo",sub:"Tireoide",tema:"Rascunho"})') === true, 'o professor abre o grifo de um capítulo em rascunho');

// Aluno continua igual
doc.getElementById('app-screen').classList.remove('admin-mode');
run('refPrivadoMode=true;refSubSel="Tireoide";refTemaSel="Graves"');
c = run('JSON.stringify((function(){var x=grifoCtx();return {adm:x.adm,tema:x.tema,painel:x.painel,root:x.root&&x.root.id};})())');
ok(c === JSON.stringify({ adm: false, tema: 'Graves', painel: 'resu', root: 'resu-body' }), 'na tela do aluno o contexto continua o dos Resumos: ' + c);
ok(run('grifoCapituloExiste({painel:"resu",tipo:"capitulo",sub:"Tireoide",tema:"Rascunho"})') === false, 'o aluno não abre grifo de capítulo em rascunho');
run('grifoBarraModo(document.getElementById("grifo-barra"))');
ok(!barra.classList.contains('adm') && barra.querySelector('.grifo-dica-txt').textContent.indexOf('aba Notas') >= 0, 'na tela do aluno a barra volta ao modo do aluno (com flashcard e dica da aba Notas)');

if (falhas.length) {
  console.error('test-grifo-professor: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-grifo-professor: ok');
