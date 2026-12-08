// Regressão: telas do aluno no formato novo (30/11/2026; professor, com prints: "Melhorar o layout dessas duas
// ferramentas no painel do aluno" [Diretrizes, Cursos], "Melhorar o layout também desses dois" [Flashcards, Mapas
// mentais] e "Layout dos podcasts também"). Grades no desenho dos Resumos (resumo no topo, 4 colunas, ícone em
// quadrado), cursos com módulos, progresso e "Em breve" para o curso sem aula, e episódios com o número em selo.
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

// Grades no formato dos Resumos
const dv = corpo('diretrizesViewHTML');
ok(/'<div class="dir-sub-grid resu-grade">'/.test(dv) && /'<button class="dir-sub-btn resu-subbtn" data-dir-sub="/.test(dv), '🧨 Diretrizes do aluno na grade dos Resumos (4 colunas, ícone em quadrado)');
// 08/12/2026: a linha de contagem saiu da grade, a pedido do professor ("só com o nome de cada
// área, sem contagens"); o número de itens passou a ficar na aba, dentro da área.
ok(/<i>'\+_nAba\[x\[0\]\]\+'<\/i>/.test(dv) && !/class="resu-resumo"/.test(dv), 'Áreas: a contagem vive nas abas, não na grade');
const fc = corpo('renderFC');
ok(/<div class="resu-resumo">/.test(fc) && /'<div class="dir-sub-grid resu-grade">'\+_fl\.map/.test(fc) && /class="dir-sub-btn resu-subbtn" data-fcsub=/.test(fc), '🧨 Flashcards: resumo no topo e grade nova');
ok(/<div class="fc-sub-tit">/.test(fc) && !/border-left:5px solid/.test(fc), 'Flashcards: título da subespecialidade aberta e cartão sem a faixa grossa à esquerda');
ok(/<div class="ph fc-ph"><h1>Flashcards<\/h1>\s*<div class="fc-acoes">\s*<button class="btn btn-outline" id="fc-btn-create">\+ Novo card<\/button>\s*<button class="btn btn-primary" id="fc-btn-study">Estudar<\/button>/.test(html), 'Flashcards: "Estudar" em destaque e "Novo card" no cabeçalho');
const mm = corpo('renderMMList');
ok(/'<div class="dir-sub-grid resu-grade">'\+cards/.test(mm) && /class="dir-sub-btn resu-subbtn" data-mmsubsel=/.test(mm) && /<div class="resu-resumo">/.test(mm), '🧨 Mapas mentais: resumo no topo e grade nova');

// Cursos
const cr = corpo('renderCursosAluno');
ok(/if\(!n&&!sample\)\{/.test(cr) && /class="curso-tile breve" aria-disabled="true"/.test(cr) && /Em breve/.test(cr), '🧨 curso sem aula vira "Em breve", sem clique');
ok(/catVis=catVis\.filter\(function\(cc\)\{return !_vazio\(cc\);\}\)\.concat\(catVis\.filter\(_vazio\)\);/.test(cr), 'cursos sem aula vão para o fim da grade');
ok(/_nm>1\?' · '\+_nm\+' módulos'/.test(cr) && /class="ct-prog"/.test(cr), 'card do curso com módulos e progresso');
ok(/cursoProgHTML\(scope\)/.test(cr) && /class="dir-sub-btn resu-subbtn" data-cursomod=/.test(cr), 'curso aberto: linha de progresso e módulos na grade nova');
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const d = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', virtualConsole: vc });
d.window.eval('function esc(s){return String(s);}var FEITO={};function cursoAulaDone(c){return !!FEITO[c.title];}var admCursos=[{curso:"x",modulo:"Tireoide",title:"T1"},{curso:"x",modulo:"Diabetes",title:"D1"},{curso:"x",modulo:"Diabetes",title:"D2"}];' + corpo('cursoProgHTML'));
let pg = d.window.eval('FEITO={D1:1};cursoProgHTML(admCursos)');
ok(/Você concluiu <b>1 de 3<\/b> aulas/.test(pg) && /data-curso-play="1"/.test(pg) === false && /data-curso-play="2">Continuar: D2/.test(pg), '🧨 "Continuar" vai à próxima aula não concluída, na ordem dos módulos: ' + pg);
pg = d.window.eval('FEITO={D1:1,D2:1,T1:1};cursoProgHTML(admCursos)');
ok(/todas as 3/.test(pg) && !/data-curso-play/.test(pg), 'curso todo concluído: sem botão de continuar');
ok(/\.curso-grade\{display:flex;flex-wrap:wrap/.test(html) && /@media\(min-width:900px\)\{\.curso-grade\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(230px,1fr\)\)\}/.test(html), 'no celular, dois cursos por linha; no computador, grade de colunas iguais');

// Podcasts
d.window.eval(corpo('podTituloHTML'));
ok(d.window.eval('podTituloHTML("FD 111 - Devo prescrever?")') === '<span class="pod-num">FD 111</span>Devo prescrever?', '🧨 "FD 111 - ..." vira o selo do número e o título');
ok(d.window.eval('podTituloHTML("Episódio especial")') === 'Episódio especial', 'título sem número fica como está');
ok(/podTituloPartes\(p\.title\)/.test(corpo('podCardHTML')) && /<span class="pod-num">'\+esc\(tp\.num\)/.test(corpo('podCardHTML')) && !/📅/.test(corpo('podCardHTML')), 'lista do aluno usa o selo e a data sem emoji');
ok(/\n\.pod-card \.pod-links\{display:none\}/.test(html) && /\.pod-corpo\{display:grid;grid-template-columns:minmax\(0,1fr\) auto;/.test(html), 'sem "Acesse/Siga"; player e "Marcar como ouvido" na mesma linha no computador');

if (falhas.length) {
  console.error('test-telas-aluno-novas: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-telas-aluno-novas: ok');
