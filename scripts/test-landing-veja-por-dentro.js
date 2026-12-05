// "VEJA POR DENTRO": O MACBOOK DO MAPA MENTAL E O CABEÇALHO DAS FAIXAS (05/12/2026).
//
// Pedidos do professor, no mesmo dia: "Trocar o mapa mental da landing page por esse daqui,
// colocando essa imagem aí dentro de um MacBook" e "Colocar o título de endocrinologia essencial,
// videoaula com os professores, acima das imagens das videoaulas e centralizado o título".
//
// 🧨 OS TRÊS MODOS DE QUEBRAR ISTO SÃO SILENCIOSOS, e nenhum derruba a página:
//   1. alguém apaga ou renomeia o arquivo da imagem e sobra um retângulo vazio dentro do MacBook;
//   2. alguém devolve o cabeçalho para baixo dos vídeos, que é de onde ele saiu;
//   3. alguém aumenta o `max-width` do MacBook. A captura tem 650 px de conteúdo real: mostrada
//      maior que isso, o texto do mapa borra, e borrão não aparece em teste de layout.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

const secao = html.slice(html.indexOf('<section class="lp-section" id="dentro">'), html.indexOf('</section>', html.indexOf('<section class="lp-section" id="dentro">')));
ok('a seção "Veja por dentro" existe', secao.length > 500, String(secao.length));

// ---- 1. a imagem do mapa mental existe mesmo, e é a que o HTML pede ---------------------------
const src = (secao.match(/<img src="(img\/landing\/[^"]+)"/) || [])[1];
ok('o MacBook aponta para uma imagem em img/landing/', !!src, src || '(nenhuma)');
if (src) {
  const arq = path.join(RAIZ, src);
  ok('o arquivo da imagem está no repositório', fs.existsSync(arq), src);
  if (fs.existsSync(arq)) ok('a imagem não está vazia', fs.statSync(arq).size > 2000, fs.statSync(arq).size + ' bytes');
}
ok('a imagem tem texto alternativo', /<img src="img\/landing\/[^"]+"[^>]*\salt="[^"]{20,}"/.test(secao));
ok('a imagem não atrasa o primeiro desenho (loading=lazy)', /<img src="img\/landing\/[^"]+"[^>]*\sloading="lazy"/.test(secao));
ok('a moldura do MacBook tem tampa e base', /class="lp-mac"/.test(secao) && /class="lp-mac-tampa"/.test(secao) && /class="lp-mac-base"/.test(secao));
ok('o mapa mental desenhado à mão saiu da seção', !/<rect x="196" y="14"/.test(secao));

// ---- 2. o MacBook não pode passar da largura real da captura ----------------------------------
// 650 px é o conteúdo da captura; 680 é a caixa (tampa + 2×13 px de moldura e 2×1 px de borda).
const larg = (html.match(/\.lp-mac\{[^}]*max-width:(\d+)px/) || [])[1];
ok('o MacBook tem largura máxima declarada', !!larg, larg || '(nenhuma)');
ok('a largura máxima não ultrapassa 680 px, senão o texto do mapa borra', larg && Number(larg) <= 680, larg + 'px');

// ---- 3. o cabeçalho das faixas vem ANTES das imagens, e centralizado -------------------------
const vid = secao.slice(secao.indexOf('🎬 Cursos · Videoaulas'));
const iCab = vid.indexOf('Videoaulas com os professores');
const iGrade = vid.indexOf('class="lp-prof-grid"');
ok('o título "Videoaulas com os professores" está na seção', iCab >= 0);
ok('o título vem ACIMA das imagens das videoaulas', iCab >= 0 && iGrade >= 0 && iCab < iGrade, 'título em ' + iCab + ', grade em ' + iGrade);
ok('o selo "Endocrinologia Essencial" também vem acima', vid.indexOf('Endocrinologia Essencial') >= 0 && vid.indexOf('Endocrinologia Essencial') < iGrade);
ok('o cabeçalho das videoaulas usa a classe .lp-faixa-cab', (secao.match(/class="lp-faixa-cab"/g) || []).length === 1, String((secao.match(/class="lp-faixa-cab"/g) || []).length));
ok('.lp-faixa-cab é centralizado no CSS', /\.lp-faixa-cab\{[^}]*text-align:center/.test(html));

// ---- 4. as colunas são fixas: faixa larga nunca sobra sozinha numa fileira --------------------
// 🧨 NUNCA 3 COLUNAS: são 4 cards, e com 3 colunas um deles fica órfão numa fileira sozinho.
ok('o "Veja por dentro" tem colunas fixas em 2 e em 4', /@media\(min-width:660px\)\{\.lp-show\{grid-template-columns:repeat\(2,1fr\)\}/.test(html) && /@media\(min-width:1200px\)\{\.lp-show\{grid-template-columns:repeat\(4,1fr\)\}/.test(html));
ok('a faixa das videoaulas ocupa a fileira inteira nos dois degraus', /\.lp-shot-wide\{grid-column:span 2\}/.test(html) && /\.lp-shot-wide\{grid-column:span 4\}/.test(html));
ok('são 4 cards do mesmo tamanho e 1 faixa larga', (secao.match(/class="lp-shot"/g) || []).length === 4 && (secao.match(/class="lp-shot lp-shot-wide"/g) || []).length === 1);
// O professor pediu o card de Mapas Mentais do tamanho dos outros e o MacBook menor no iPhone.
ok('o MacBook encolhe no celular', /@media\(max-width:659px\)\{\.lp-mac\{max-width:(\d+)px\}\}/.test(html) && Number(html.match(/@media\(max-width:659px\)\{\.lp-mac\{max-width:(\d+)px\}\}/)[1]) <= 280);
ok('o card do mapa não é faixa larga', !/lp-shot lp-shot-wide">\s*<div class="lp-shot-tag">✦ Mapas/.test(secao));

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Veja por dentro: MacBook com a imagem real, cabeçalho acima e centralizado, colunas fixas — tudo certo.');
