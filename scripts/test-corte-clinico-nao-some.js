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

// ── 1. Nenhum dos três ficou com o padrão largo ─────────────────────────────
['lib/mural-artigo.js', 'lib/radar.js', 'lib/news.js'].forEach((f) => {
  const s = fs.readFileSync(path.join(raiz, f), 'utf8');
  const largo = (s.match(/replace\(\/<\[\^>\]\*>\/g/g) || []).length;
  ok(largo === 0, f + ' não usa mais /<[^>]*>/g (achei ' + largo + ')');
  ok(/replace\(\/<\\\/\?\[a-zA-Z\]\[\^>\]\*>\/g/.test(s), f + ' tira só tag de verdade (< seguido de letra)');
});

// ── 2. O comportamento, nas duas pontas ─────────────────────────────────────
const tira = (s) => String(s).replace(/<\/?[a-zA-Z][^>]*>/g, '');
// O que PRECISA sobreviver: corte clínico, faixa de quartil, intervalo.
[['HbA1c <7% nos que tinham TSH >10 mUI/L', 'HbA1c <7% nos que tinham TSH >10 mUI/L'],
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
  ['<br/>quebra', 'quebra']].forEach(([entra, sai]) => {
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

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Corte clínico (< e >) sobrevive à limpeza de HTML, nos três pontos que tratam texto científico.');
