// Corte clínico com "<" e ">" não pode ser apagado como se fosse HTML (02/12/2026).
//
// 🧨 ACHADO NA RODADA DIÁRIA DO MURAL. O `limpar` de lib/mural-artigo.js tirava HTML com /<[^>]*>/g, que
// casa com TUDO entre um "<" e o ">" seguinte do MESMO campo. Num card com faixas de quartil,
// "(Q1 <7,56; Q2 7,56 a 10,14; Q3 10,14 a 13,79; Q4 >13,79)" foi gravado como "(Q1 13,79)".
//
// O pior caso não é perder texto, é MUDAR O SENTIDO sem deixar rastro: "HbA1c <7% nos que tinham TSH
// >10 mUI/L" virava "HbA1c 10 mUI/L". E acontecia ANTES da conferência de números, então `conferirNumeros`
// via o texto já cortado e não acusava nada.
//
// Corte clínico com "<" e ">" é rotina em endocrinologia (TSH, HbA1c, clearance, quartis), e os três
// pontos afetados são por onde passa texto científico: o texto escrito (mural-artigo) e o texto-FONTE
// que se lê para escrever (radar e news).
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };

// ── 1. Nenhum dos QUATRO ficou com o padrão largo ───────────────────────────
// 🧨 ERAM TRÊS, E O QUARTO APARECEU SOZINHO EM 06/12/2026. A rotina diária do Mural lê o resumo
// publicado pelo Europe PMC por uma limpeza PRÓPRIA, em .claude/skills/mural-claude-code/radar.js,
// que ficou de fora da correção de 02/12 porque não está em lib/. Ela usava `/<[^>]+>/g` (com mais,
// não com asterisco: a varredura antiga nem a veria) e entregou ao redator "suboptimal (%EWL 2 and
// waist-to-height ratio (WHtR) 2 )" no lugar de "suboptimal (%EWL < 66%) ... BMI < 25 kg/m2 and
// waist-to-height ratio (WHtR) < 0,5)". O redator escreveu certo com o que tinha, e a página do
// aluno saiu com a meta de IMC sem o valor de corte.
// A lição é a da própria lista: quem trata TEXTO CIENTÍFICO entra aqui, esteja em lib/ ou não.
// 🧨 E O TERCEIRO PADRÃO CAIU EM 06/12/2026, ao refazer os artigos no formato novo: `<` + LETRA também não
// basta. "peso ao nascer (<P3, P3–<P10, P10–P90, >P90–P97 e >P97)" virava "(P90–P97 e >P97)", porque `<P3,`
// começa com letra e o `>` de ">P90" fecha o suposto marcador. Agora só sai o que tem NOME DE TAG de verdade.
const PADROES_LARGOS = [/replace\(\/<\[\^>\][*+]>\/g/g, /replace\(\/<\\\/\?\[a-zA-Z\]\[\^>\]\*>\/g/g];
const ARQUIVOS = ['lib/mural-artigo.js', 'lib/radar.js', 'lib/news.js', '.claude/skills/mural-claude-code/radar.js'];
let padraoComum = '';
ARQUIVOS.forEach((f) => {
  const s = fs.readFileSync(path.join(raiz, f), 'utf8');
  PADROES_LARGOS.forEach((re) => {
    const n = (s.match(re) || []).length;
    ok(n === 0, f + ' não usa mais o padrão largo ' + re.source.slice(0, 30) + ' (achei ' + n + ')');
  });
  const m = s.match(/\/<\\\/\?\(\?:a\|abbr[^\n]*?\/gi/);
  ok(!!m, f + ' tira só o que tem nome de tag (lista de HTML + JATS)');
  // 🧨 Os quatro têm de usar O MESMO padrão: foi a divergência entre eles que deixou o 4º para trás em 06/12.
  if (m) { if (!padraoComum) padraoComum = m[0]; else ok(m[0] === padraoComum, f + ' usa o MESMO padrão dos outros três'); }
});

// ── 2. O comportamento, nas duas pontas ─────────────────────────────────────
const tira = (s) => String(s).replace(eval(padraoComum), '');
// O que PRECISA sobreviver: corte clínico, faixa de quartil, intervalo.
[['HbA1c <7% nos que tinham TSH >10 mUI/L', 'HbA1c <7% nos que tinham TSH >10 mUI/L'],
  // 06/12/2026: faixa de percentil é o caso em que o "<" vem seguido de LETRA.
  ['peso ao nascer (<P3, P3–<P10, P10–P90, >P90–P97 e >P97)', 'peso ao nascer (<P3, P3–<P10, P10–P90, >P90–P97 e >P97)'],
  ['de <P3 a >P97', 'de <P3 a >P97'],
  ['estágio <T2 e ≥T3 na classificação', 'estágio <T2 e ≥T3 na classificação'],
  ['(Q1 <7,56; Q2 7,56 a 10,14; Q3 10,14 a 13,79; Q4 >13,79)', '(Q1 <7,56; Q2 7,56 a 10,14; Q3 10,14 a 13,79; Q4 >13,79)'],
  ['TSH <0,1 isolado', 'TSH <0,1 isolado'],
  ['clearance <30 mL/min e proteinúria >300 mg/g', 'clearance <30 mL/min e proteinúria >300 mg/g'],
  ['p <0,001 para a diferença >2 kg', 'p <0,001 para a diferença >2 kg']].forEach(([entra, sai]) => {
  const r = tira(entra);
  ok(r === sai, 'sobrevive: "' + entra.slice(0, 46) + '" (deu "' + r.slice(0, 46) + '")');
});
// O que PRECISA sumir: HTML de verdade, que é o motivo de a limpeza existir.
[['texto com <b>negrito</b> e <i>itálico</i>', 'texto com negrito e itálico'],
  ['faixa de <p>2,5</p> a 8', 'faixa de 2,5 a 8'],
  ['<h2>ABSTRACT</h2>Aims', 'ABSTRACTAims'],
  ['<sup>2</sup>', '2'],
  ['<a href="x">link</a>', 'link'],
  ['<br/>quebra', 'quebra'],
  // XML do PMC (JATS): o texto integral não vem em HTML.
  ['<italic>Lys</italic> no <sub>2</sub>', 'Lys no 2'],
  ['com <xref ref-type="bibr" rid="b1">1</xref> citação', 'com 1 citação'],
  ['<mml:math><mml:mi>x</mml:mi></mml:math>', 'x'],
  ['<SPAN>maiúscula</SPAN>', 'maiúscula']].forEach(([entra, sai]) => {
  const r = tira(entra);
  ok(r === sai, 'HTML sai: "' + entra.slice(0, 40) + '" (deu "' + r.slice(0, 40) + '")');
});

// ── 3. O caso real, ponta a ponta pelo lib ──────────────────────────────────
// 🧨 O corte acontecia ANTES da conferência de números: o validar aceitava o texto já estragado.
// Aqui se prova que o `limpar` de verdade (o do lib, com farmacosPt junto) preserva a faixa.
const { _limpar } = (() => {
  const src = fs.readFileSync(path.join(raiz, 'lib', 'mural-artigo.js'), 'utf8');
  const i = src.indexOf('function limpar(');
  const corpo = src.slice(i, src.indexOf('\nconst lista =', i));
  // farmacosPt é de outro módulo; para o teste basta a identidade.
  return { _limpar: new Function('farmacosPt', corpo + '\nreturn limpar;')((x) => x) };
})();
ok(_limpar('HbA1c <7% nos que tinham TSH >10 mUI/L') === 'HbA1c <7% nos que tinham TSH >10 mUI/L',
  'o limpar do lib preserva o corte clínico');
ok(_limpar('com <b>tag</b> de verdade') === 'com tag de verdade', 'o limpar do lib continua tirando HTML');
ok(_limpar('peso ao nascer (<P3, P3–<P10, >P90–P97 e >P97)') === 'peso ao nascer (<P3, P3–<P10, >P90–P97 e >P97)',
  '🧨 o limpar do lib preserva a faixa de percentil (o "<" seguido de letra)');

// ── 4. O caso real de 06/12/2026, pelo semTags da skill ─────────────────────
// O resumo do Europe PMC chega com <i>, <sub> e <h4> no meio dos cortes clínicos. Recorta-se a
// função de verdade do arquivo da skill e roda-se com o trecho que se perdeu naquele dia.
{
  const src = fs.readFileSync(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'radar.js'), 'utf8');
  const i = src.indexOf('function semTags(');
  const corpo = src.slice(i, src.indexOf('\n}', i) + 2);
  const semTags = new Function('P', corpo + '\nreturn semTags;')({ entidades: (x) => x });
  const entra = 'optimal (%EWL \u2265 66%) or suboptimal (%EWL < 66%); <i>BMI</i> < 25 kg/m2 and WHtR < 0,5 (p < 0,001)';
  const saiu = semTags(entra);
  const pct = semTags('birthweight (<P3, P3-<P10, >P90-P97 and >P97) by <italic>group</italic>');
  ok(/<P3, P3-<P10, >P90-P97 and >P97/.test(pct), '🧨 semTags da skill preserva a faixa de percentil (deu "' + pct.slice(0, 70) + '")');
  ok(!/<italic>/.test(pct), 'semTags da skill tira a tag do XML do PMC no mesmo texto');
  ok(/%EWL < 66%/.test(saiu), 'semTags da skill preserva o corte do %EWL (deu "' + saiu.slice(0, 70) + '")');
  ok(/BMI < 25 kg\/m2/.test(saiu), 'semTags da skill preserva a meta de IMC');
  ok(/p < 0,001/.test(saiu), 'semTags da skill preserva o p');
  ok(!/<i>|<\/i>/.test(saiu), 'semTags da skill continua tirando HTML de verdade');
}

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Corte clínico (< e >) sobrevive à limpeza de HTML, nos quatro arquivos que tratam texto científico.');
