#!/usr/bin/env node
/* Animações aprovadas pelo professor em 12/12/2026 (prévias em GIF, "Pode publicar as sugestões acima"):
   1) nas abas de formato do capítulo (Texto · Flashcards · Mapa mental · Videoaulas), a pílula clara corre da aba
      antiga para a nova, no aluno e no professor;
   2) "Ver card completo" abre o card do Mural deslizando para baixo, e "Recolher" fecha do mesmo jeito.
   Quem pediu ao aparelho menos movimento vê a troca direta. */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
function ok(nome, cond) { if (cond) console.log('✓ ' + nome); else { bad++; console.log('✗ ' + nome); } }
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); } }
  return '';
}

// 1) Pílula das abas de formato
ok('CSS: barra vira referência só durante a animação', html.indexOf('.adm-seg.seg-anim{position:relative}') >= 0);
ok('CSS: abas por cima da pílula e aba aberta transparente durante a animação',
  html.indexOf('.adm-seg.seg-anim .adm-seg-it{position:relative;z-index:1}') >= 0 && html.indexOf('.adm-seg.seg-anim .adm-seg-it.on{background:none;box-shadow:none}') >= 0);
ok('CSS: pílula anda em transform, largura e altura (grade 2×2 do celular)', /\.seg-ind\{position:absolute;[^}]*transition:transform \.32s[^}]*width \.32s[^}]*height \.32s/.test(html));
const des = corpo('segAbaDeslizar');
ok('pílula copia a cor e a sombra da aba aberta (tema claro e escuro)', /cs=getComputedStyle\(a\)/.test(des) && /ind\.style\.background=cs\.backgroundColor/.test(des) && /ind\.style\.boxShadow=cs\.boxShadow/.test(des));
ok('pílula: lê a cor ANTES de pôr a classe que deixa a aba transparente', des.indexOf('getComputedStyle(a)') >= 0 && des.indexOf('getComputedStyle(a)') < des.indexOf("classList.add('seg-anim')"));
ok('pílula respeita "reduzir movimento"', /prefers-reduced-motion: reduce/.test(des));
ok('pílula some e a classe sai no fim (ou em 700 ms)', /removeChild\(ind\)/.test(des) && /classList\.remove\('seg-anim'\)/.test(des) && /setTimeout\(fim,700\)/.test(des));
ok('posição medida pela caixa da barra (vale com rolagem e na grade do celular)', /function segPosDe\(b,a\)\{var cr=b\.getBoundingClientRect\(\),r=a\.getBoundingClientRect\(\);return \{x:r\.left-cr\.left-b\.clientLeft\+b\.scrollLeft,y:r\.top-cr\.top-b\.clientTop\+b\.scrollTop/.test(html));
ok('aluno: posição antes do redesenho e deslize depois',
  html.indexOf("var _de=segAbaPos(root,'.dir-abas'),_fmtAntes=refFormat,_yAntes=window.pageYOffset||0;\n    refFormat=b.dataset.dirFmt;refFlashOpen={};refVideoAberto='';renderDiretrizesInto(root);segAbaDeslizar(root,'.dir-abas',_de);") >= 0);
ok('professor: posição antes do redesenho e deslize depois',
  html.indexOf("var _de=segAbaPos(document.getElementById('adm-main'),'.adm-ref-abas .adm-seg');refFormat=b.dataset.admrefFmt;rerenderRef();segAbaDeslizar(document.getElementById('adm-main'),'.adm-ref-abas .adm-seg',_de);") >= 0);

// 2) Card do Mural
const alt = corpo('muralCardAlternar');
ok('card: altura medida antes de trocar a classe', alt.indexOf('var h0=card.offsetHeight;') >= 0 && alt.indexOf('var h0=card.offsetHeight;') < alt.indexOf("card.classList.toggle('mv-fechado'"));
ok('card: anima depois de trocar a classe', alt.indexOf('muralCardDeslizar(card,h0,abrir);') > alt.indexOf("card.classList.toggle('mv-aberto',abrir);"));
ok('card: um 2º clique no meio termina a animação anterior', alt.indexOf('if(card._mvAnimFim)card._mvAnimFim();') >= 0 && alt.indexOf('if(card._mvAnimFim)card._mvAnimFim();') < alt.indexOf('var h0='));
const dz = corpo('muralCardDeslizar');
ok('card respeita "reduzir movimento"', /prefers-reduced-motion: reduce/.test(dz));
ok('card: altura anima em .34 s e volta a "auto" no fim', /card\.style\.transition='height \.34s cubic-bezier\(\.4,0,\.2,1\)'/.test(dz) && /card\.style\.height='';card\.style\.overflow='';card\.style\.transition='';/.test(dz) && /setTimeout\(fim,650\)/.test(dz));
ok('card: ao fechar, os vizinhos da linha não esticam junto', /if\(g&&!abrir\)g\.classList\.add\('mv-grade-anim'\)/.test(dz) && html.indexOf('.mv-grade.mv-grade-anim>.mv-card{align-self:start}') >= 0);

if (bad) { console.log('\n' + bad + ' falha(s)'); process.exit(1); }
console.log('\nTodos os testes passaram.');
