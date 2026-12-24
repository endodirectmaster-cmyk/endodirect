// Fluxograma dos Resumos: a pergunta que está dentro de uma resposta mostra as respostas dela.
//
// Até 24/12/2026 o `dirFluxoHTML` desenhava um só nível de ramos. Em seis capítulos (osteoporose, diagnóstico do
// diabetes, incidentaloma adrenal, fisiologia dos eixos, avaliação laboratorial e ganho de peso por fármacos) o aluno via
// "FRAX de alto risco?" e não via "tratar" nem "medidas gerais". O texto estava gravado; a tela não o mostrava.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(cond, msg) { if (!cond) falhas.push(msg); }

const linhaEsc = (html.match(/^function esc\(s\)\{.*\}$/m) || [])[0];
const ini = html.indexOf('function dfxTexto(');
const fim = html.indexOf('// Figuras ilustrativas dos resumos', ini);
ok(!!linhaEsc && ini > 0 && fim > ini, 'esc, dfxTexto, dfxRamosHTML e dirFluxoHTML têm de estar no index.html, nessa ordem');

if (!falhas.length) {
  const ctx = vm.createContext({});
  vm.runInContext(linhaEsc + '\n' + html.slice(ini, fim), ctx);
  const desenha = (nos) => ctx.dirFluxoHTML([{ titulo: 'T', nos }]);
  const conta = (h, re) => (h.match(re) || []).length;

  const h = desenha([
    { tipo: 'inicio', texto: 'Começo' },
    { tipo: 'decisao', texto: 'T-score ≤ −2,5?', ramos: [
      { tipo: 'acao', rotulo: 'SIM', texto: 'Tratar' },
      { tipo: 'decisao', rotulo: 'NÃO', texto: 'FRAX de alto risco?', ramos: [
        { tipo: 'acao', rotulo: 'SIM', texto: 'Tratar como osteoporose' },
        { tipo: 'fim', rotulo: 'NÃO', texto: 'Medidas gerais' },
      ] },
    ] },
    { tipo: 'fim', texto: 'Anabólico (teriparatida/abaloparatida) se 5 µg/dL' },
  ]);
  ok(/FRAX de alto risco\?/.test(h), 'a pergunta de dentro aparece');
  ok(/Tratar como osteoporose/.test(h) && /Medidas gerais/.test(h), 'as respostas da pergunta de dentro aparecem');
  ok(conta(h, /class="dfx-branch dfx-tem-sub"/g) === 1, 'só o ramo com pergunta dentro ganha a moldura');
  ok(conta(h, /class="dfx-branches"/g) === 2, 'um grupo de respostas por pergunta');
  ok(conta(h, /dfx-arrow/g) === 2, 'uma seta entre cada passo principal, nenhuma dentro da moldura');
  ok(conta(h, /<div/g) === conta(h, /<\/div>/g), 'as divs abrem e fecham em número igual');
  ok(/teriparatida\/<wbr>abaloparatida/.test(h), 'a barra entre palavras longas pode quebrar a linha');
  ok(/5 µg\/dL/.test(h), 'a unidade não ganha ponto de quebra');
  ok(/T-score ≤&nbsp;−2,5\?/.test(h) && /massa &gt;&nbsp;4 cm/.test(desenha([{ tipo: 'fim', texto: 'massa > 4 cm' }])), 'o sinal de maior ou menor não se separa do número');

  const simples = desenha([{ tipo: 'decisao', texto: 'P?', ramos: [{ rotulo: 'SIM', texto: 'A' }, { rotulo: 'NÃO', texto: 'B' }] }]);
  ok(!/dfx-tem-sub/.test(simples) && conta(simples, /dfx-fim/g) === 2, 'fluxograma de um nível continua como era');

  // Conteúdo torto não derruba o capítulo, e um ciclo não trava a tela.
  const ciclo = { tipo: 'decisao', texto: 'c', ramos: [] };
  ciclo.ramos.push(ciclo);
  [[{ tipo: 'decisao', texto: 'x', ramos: 'SIM' }], [{ tipo: 'decisao', texto: 'x', ramos: [null, { tipo: 'decisao', texto: 'y', ramos: 'n' }] }], [ciclo]].forEach((nos, i) => {
    try { desenha(nos); } catch (e) { ok(false, 'conteúdo torto ' + (i + 1) + ' derrubou o fluxograma: ' + e.message); }
  });
  ok(!/<img/.test(desenha([{ tipo: 'decisao', texto: 'x', ramos: [{ tipo: 'decisao', rotulo: '<img src=x>', texto: '<img src=x>', ramos: [{ texto: '<img src=x>' }] }] }])), 'texto e rótulo continuam escapados em todos os níveis');
}

const css = html.match(/\.dir-card \.dfx-branch\.dfx-tem-sub\{[^}]*\}/);
ok(!!css && /flex-basis:100%/.test(css[0]), 'no celular, o ramo com pergunta dentro ocupa a linha inteira');

if (falhas.length) {
  console.error('✗ fluxograma com pergunta dentro de resposta:');
  falhas.forEach((f) => console.error('  - ' + f));
  process.exit(1);
}
console.log('✓ fluxograma mostra as respostas da pergunta que está dentro de outra resposta');
