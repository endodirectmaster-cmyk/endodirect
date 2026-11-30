// A GRADE DAS CALCULADORAS: layout, busca e teclado (14/10/2026).
//
// Pedido do professor, olhando a tela: "Melhora o layout pra deixar mais bonito
// e organizado". O que entrou: colunas que seguem a largura da tela (auto-fill,
// em vez de 3 cartões esticados), cartão com nome, a unidade do resultado e o
// convite "Abrir", régua ao lado do título de cada grupo, busca por nome ao lado
// das abas e acesso por teclado. Em 31/10/2026 o professor pediu "Retirar esses
// subtítulos de cada calculadora": a descrição saiu do cartão e ficou só na busca.
//
// 🧨 O QUE ESTE TESTE PRENDE: (1) as colunas por auto-fill, e o colapso em uma
// coluna no celular continua; (2) o cartão tem nome e rodapé, com a unidade (ou a
// marca de ferramenta oficial), e não mostra a descrição; (3) a busca existe, é sem acento e sem caixa, e
// esconde cartão e grupo sem redesenhar; (4) Enter e espaço abrem o cartão;
// (5) a mensagem de busca vazia; (6) o que já valia (classe de cor, data-calc,
// borda com fallback) segue valendo.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
function corpo(nome) {
  const i = SRC.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função não encontrada: ' + nome);
  const f = SRC.indexOf('\nfunction ', i + 1);
  return SRC.slice(i + 1, f < 0 ? SRC.length : f);
}

// (1) colunas
// 30/11/2026 (professor: "Melhore o layout aqui da calculadora. Deixe ele mais organizado e mais moderno"): 4 colunas
// no computador, 3 e 2 conforme a largura, cartão com ícone da cor da área, nome, unidade e seta.
ok(/\.calc-area-grid\{grid-column:1\/-1;display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:\.75rem;align-items:stretch\}/.test(SRC) && /@media\(max-width:1280px\)\{\.calc-area-grid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}\}/.test(SRC) && /@media\(max-width:980px\)\{\.calc-area-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}\}/.test(SRC), '(1) a sub-grade não tem 4, 3 e 2 colunas conforme a largura');
ok(/\.g2,\.g3,\.g4,\.calc-area-grid\{grid-template-columns:1fr\}/.test(SRC), '(1) o colapso em uma coluna no celular sumiu');
ok(/\.calc-area-tit::after\{content:'';flex:1 1 auto;height:1px;background:var\(--bd\)/.test(SRC), '(1) a régua ao lado do título do grupo sumiu');
ok(/\.calc-area-grid \.calc-card\{display:grid;grid-template-columns:2\.6rem minmax\(0,1fr\) auto;/.test(SRC), '(1) o cartão não é ícone | nome e unidade | seta');
ok(/\.calc-card-nm\{[^}]*-webkit-line-clamp:2/.test(SRC), '(1) o nome não fica em até 2 linhas');

// (2) o cartão
const card = corpo('calcCardHTML');
ok(/class="card calc-card" data-calc="'\+c\.id\+'" role="button" tabindex="0"/.test(card), '(2) o cartão perdeu o data-calc ou o papel de botão');
ok(/<span class="calc-ico '\+meta\.tag\+'" aria-hidden="true">'\+\(c\.external\?CALC_ICO_EXT:CALC_ICO\)/.test(card), '(2) o ícone não leva a cor da área (meta.tag) ou não marca a ferramenta externa');
ok(/class="calc-card-nm">'\+esc\(c\.name\)/.test(card), '(2) o nome não está no cartão');
ok(!/meta\.card/.test(card), '(2) a faixa colorida grossa à esquerda voltou (o cartão novo usa o ícone com a cor da área)');
ok(!/calc-card-ds/.test(card) && !/esc\(c\.desc\)\+'<\/div>/.test(card), '(2) a descrição voltou ao cartão: o professor pediu para tirar os subtítulos (31/10/2026)');
ok(!/\.calc-card-ds\{/.test(SRC), '(2) o CSS da descrição do cartão voltou sem uso');
// 15/11/2026: o rótulo aceita `rotuloExt` (o piloto da Mayo Clinic é "Ferramenta dos autores"),
// e "Ferramenta oficial" segue como padrão (FRAX).
ok(/c\.external\?'<span class="calc-unit calc-ext">'\+esc\(c\.rotuloExt\|\|'Ferramenta oficial'\)\+' ↗<\/span>'/.test(card), '(2) a ferramenta externa não é marcada');
ok(/c\.unit\?'<span class="calc-unit" title="Resultado em '\+esc\(c\.unit\)\+'">'\+esc\(c\.unit\)\+'<\/span>'/.test(card), '(2) a unidade do resultado não aparece no cartão');
ok(/<span class="calc-go" aria-hidden="true">'\+CALC_ICO_SETA\+'<\/span>/.test(card), '(2) a seta de abrir sumiu');
ok(/data-busca="'\+esc\(calcNormaliza\(c\.name\+' '\+c\.desc\+' '\+\(c\.area\|\|''\)\)\)\+'"/.test(card), '(2) o texto de busca do cartão não cobre nome, descrição e área');
ok(!/#[0-9a-f]{3}\b|#[0-9a-f]{6}\b/i.test(card), '(2) cor literal dentro do cartão: a cor vem de muralSubMeta');

// (3) busca
const grid = corpo('renderCalcGrid');
ok(/<input type="search" id="calc-busca" placeholder="Buscar calculadora"/.test(grid), '(3) o campo de busca sumiu da grade');
ok(/\.calc-busca input\[type=search\]\{width:100%;box-sizing:border-box;padding:\.5rem \.85rem \.5rem 2\.1rem/.test(SRC), '(3) a regra do campo de busca perdeu o [type=search]: a regra global de inputs volta a vencer e a lupa cobre o texto');
ok(/value="'\+esc\(calcBusca\)\+'"/.test(grid), '(3) a busca não sobrevive ao redesenho (trocar de aba apagaria o que foi digitado)');
ok(/campo\.addEventListener\('input',function\(\)\{calcBusca=campo\.value;calcAplicarBusca\(el\);\}\)/.test(grid), '(3) digitar não filtra, ou redesenha a grade (perderia o foco)');
ok(/calcAplicarBusca\(el\);\n\}/.test(grid), '(3) a busca não é aplicada ao desenhar a grade');
const ctx = vm.createContext({});
vm.runInContext(corpo('calcNormaliza'), ctx);
ok(ctx.calcNormaliza('Lípides — Na⁺ Corrigido') === 'lipides — na⁺ corrigido', '(3) a normalização não tira acento e caixa: ' + ctx.calcNormaliza('Lípides — Na⁺ Corrigido'));
const aplica = corpo('calcAplicarBusca');
ok(/card\.classList\.toggle\('calc-oculto',!ok\)/.test(aplica) && /g\.classList\.toggle\('calc-oculto',!vis\)/.test(aplica) && /tit\.classList\.toggle\('calc-oculto',!vis\)/.test(aplica), '(3) a busca não esconde cartão, grupo e título do grupo');
ok(/\.calc-oculto\{display:none!important\}/.test(SRC), '(3) a classe que esconde não vence o display da grade');

// (4) teclado
ok(/if\(e\.key==='Enter'\|\|e\.key===' '\)\{e\.preventDefault\(\);openCalc\(card\.getAttribute\('data-calc'\)\);\}/.test(grid), '(4) Enter e espaço não abrem o cartão');
ok(/\.calc-area-grid \.calc-card:focus-visible\{box-shadow:0 0 0 2px var\(--blue\)/.test(SRC), '(4) o foco por teclado não é visível');

// (5) busca vazia
ok(/<div class="calc-vazio">Nenhuma calculadora com esse nome\./.test(grid) && /vazio\.classList\.toggle\('calc-oculto',algum\)/.test(aplica), '(5) a mensagem de busca sem resultado sumiu');
ok(/\.calc-vazio\{grid-column:1\/-1/.test(SRC), '(5) a mensagem de busca vazia não ocupa a linha inteira da grade');

// (6) o que já valia
ok(!/\.calc-card\{border-left:3px solid/.test(SRC) && /\.calc-area-grid \.calc-card\{[^}]*border:1px solid var\(--bd\);border-radius:14px/.test(SRC), '(6) o cartão perdeu a borda fina uniforme (ou a faixa grossa voltou)');
ok(/var meta=muralSubMeta\(a\);/.test(grid) && /calcCardHTML\(c,meta\)/.test(grid), '(6) o cartão deixou de receber a cor da subespecialidade');
ok(/\.calc-pills-wrap\{grid-column:1\/-1;min-width:0\}/.test(SRC) && /\.calc-pills-wrap\{display:flex;flex-wrap:wrap/.test(SRC) && /\.filtro-caixa\{[^}]*min-width:12rem;max-width:100%\}/.test(SRC), '(6) a faixa do filtro perdeu o min-width:0 (estourava a página no iPhone) ou deixou de ser linha flex com a busca');

if (falhas.length) { console.error('test-calc-grade: ' + falhas.length + ' falha(s)'); falhas.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
console.log('test-calc-grade: ok (auto-fill, cartão com unidade e Abrir, busca sem acento que esconde sem redesenhar, Enter/espaço abrem, busca vazia avisa)');
