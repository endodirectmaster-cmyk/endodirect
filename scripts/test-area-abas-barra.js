#!/usr/bin/env node
/* Abas da área em barra (professor, 12/12/2026, opção B da prévia): "Eu também achei que a opção B ficou melhor,
   sobretudo no telefone. Então vamos aplicar essa opção, tanto no painel do professor como no aluno."
   Ele temia que o aluno não percebesse as abas Diretrizes · Capítulos · Artigos nas pílulas pequenas. */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
function ok(nome, cond) { if (cond) console.log('✓ ' + nome); else { bad++; console.log('✗ ' + nome); } }

const barra = '<div class="area-abas-rot">Nesta área</div><div class="area-abas area-abas-barra" role="tablist">';
ok('painel do aluno: rótulo "Nesta área" e a barra de abas', html.indexOf("var _tog='" + barra + "'+AREA_ABAS.filter(") >= 0);
ok('painel do professor: o mesmo rótulo e a mesma barra', html.indexOf("var _atog='" + barra + "'+AREA_ABAS.map(") >= 0);
ok('aluno: cada aba leva o ícone antes do nome', html.indexOf(`data-dir-aba="'+x[0]+'">'+areaAbaIco(x[0])+esc(x[1])`) >= 0);
ok('professor: cada aba leva o ícone antes do nome', html.indexOf(`data-admref-aba="'+x[0]+'">'+areaAbaIco(x[0])+esc(x[1])`) >= 0);
ok('há ícone para as três abas', /var AREA_ABA_ICO=\{\s*diretriz:'[^']+',\s*capitulo:'[^']+',\s*artigo:'[^']+'\}/.test(html));
ok('o alternador Grade/Cobertura do professor continua em pílulas', /var _modo='<div class="area-abas" role="tablist">'/.test(html));

// CSS: barra com traço na aba aberta, letra maior, número em selo; no celular sem ícone e mais justa.
ok('barra numa linha só, com a linha de base embaixo',
  html.indexOf('.area-abas.area-abas-barra{flex-wrap:nowrap;gap:.2rem;border-bottom:1px solid var(--bd2)') >= 0);
ok('aba sem moldura de pílula, letra de 1.05rem e traço embaixo',
  /\.area-abas-barra \.area-aba\{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;[^}]*font-size:1\.05rem/.test(html));
ok('aba aberta em azul, com o traço azul', html.indexOf('.area-abas-barra .area-aba.on{background:none;color:var(--blue2);border-bottom-color:var(--blue)}') >= 0);
ok('número da aba aberta em selo azul', html.indexOf('.area-abas-barra .area-aba.on i{background:var(--blue);color:#fff}') >= 0);
ok('foco do teclado visível na aba', /\.area-abas-barra \.area-aba:focus-visible\{outline:2px solid var\(--blue\)/.test(html));
ok('no celular: sem ícone e aba mais justa, para as três caberem',
  /@media\(max-width:600px\)\{\.area-abas-barra \.area-aba\{padding:\.6rem \.55rem;font-size:\.92rem;gap:\.35rem\}\.area-aba-ico\{display:none\}/.test(html));
// Sem frase embaixo da barra (professor, 12/12/2026: "Retira essas frases").
ok('sem a frase embaixo da barra (nem a classe dela)', html.indexOf('area-aba-nota') < 0
  && html.indexOf('Cada diretriz tem resumo, flashcards e mapa mental') < 0
  && html.indexOf('Os capítulos seguem a ordem de estudo da área') < 0
  && html.indexOf('Os principais estudos da área, um resumo por estudo') < 0);
// Traço que desliza (professor, 12/12/2026: "quando clica de um para o outro, o azulzinho embaixo vai modificando").
ok('o traço corre por transform e width, com curva suave',
  /\.area-abas-ind\{position:absolute;left:0;bottom:-1px;height:3px;background:var\(--blue\);pointer-events:none;transition:transform \.32s [^;]+,width \.32s/.test(html));
ok('durante a corrida o traço fixo da aba some (não fica traço duplo)', html.indexOf('.area-abas-anim .area-aba.on{border-bottom-color:transparent}') >= 0);
ok('a barra é a referência de posição do traço', html.indexOf('.area-abas.area-abas-barra{position:relative}') >= 0);
ok('quem pediu menos movimento no sistema não vê a corrida', /function areaAbasDeslizar\(raiz,de\)\{[\s\S]{0,400}prefers-reduced-motion: reduce/.test(html));
ok('aluno: guarda a posição antes do clique e corre depois do redesenho',
  /\[data-dir-aba\]'\)\.forEach\(function\(b\)\{b\.addEventListener\('click',function\(\)\{var _de=areaAbaPos\(root\);[\s\S]{0,240}?renderDiretrizesInto\(root\);areaAbasDeslizar\(root,_de\);/.test(html));
ok('professor: o mesmo, dentro do painel do professor',
  /\[data-admref-aba\]'\)\.forEach\(function\(b\)\{b\.addEventListener\('click',function\(\)\{var _am=document\.getElementById\('adm-main'\),_de=areaAbaPos\(_am\);[^}]*rerenderRef\(\);areaAbasDeslizar\(document\.getElementById\('adm-main'\),_de\);/.test(html));

// Tema escuro mais claro (professor, 12/12/2026: "só na tela escura deixar ela mais visível, porque ficou muito escuro").
ok('escuro: nome das abas quase branco', html.indexOf('html[data-theme="dark"] .area-abas-barra .area-aba{color:#dbe3f2}') >= 0);
ok('escuro: aba aberta num azul mais vivo, com traço claro', html.indexOf('html[data-theme="dark"] .area-abas-barra .area-aba.on{color:#8db1ff;border-bottom-color:#6f9bff}') >= 0);
ok('escuro: número em selo claro', html.indexOf('html[data-theme="dark"] .area-abas-barra .area-aba i{background:#2b3d66;color:#e9eef8}') >= 0);
ok('escuro: linha de base visível', html.indexOf('html[data-theme="dark"] .area-abas.area-abas-barra{border-bottom-color:#4a5f96}') >= 0);

// 🧨 12/12/2026 (foto do professor, Chrome antigo): a barra rolava 1px na vertical e mostrava uma barrinha com setas.
ok('barra sem rolagem vertical (overflow-y:hidden)', /\.area-abas\.area-abas-barra\{[^}]*overflow-x:auto;overflow-y:hidden;scrollbar-width:none\}/.test(html));
ok('barra de rolagem escondida também no Chrome antigo', html.indexOf('.area-abas-barra::-webkit-scrollbar{display:none}') >= 0);

if (bad) { console.log('\n' + bad + ' falha(s)'); process.exit(1); }
console.log('\nTodos os testes passaram.');
