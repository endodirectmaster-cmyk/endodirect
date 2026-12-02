// Filtro "Periódico" do Mural sem revista repetida (professor, 02/12/2026, com prints do filtro:
// a mesma revista aparecia duas vezes — "Metabolism" e "Metabolism: Clinical and Experimental",
// "The Lancet" e "Lancet (London, England)", "Obesity" e "Obesity Early View").
//
// A causa: o artigo entra por dois caminhos — a busca no PubMed, que grava o nome no padrão da
// Biblioteca Nacional de Medicina, e o RSS da editora, que grava o rótulo dela. A fingerprint
// (muralPeriodicoFp) só colapsa grafias que diferem em pontuação/maiúsculas; nome realmente
// diferente precisa do mapa de normalizeMuralSource.
//
// O professor também mandou tirar do radar e do filtro a Metabolism: Clinical and Experimental
// e a Molecular Metabolism. Este teste tranca as duas coisas.
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const radar = fs.readFileSync(path.join(raiz, 'lib', 'radar.js'), 'utf8');
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };

// ── 1. As duas revistas saíram do radar (PubMed e RSS) ───────────────────────
ok(!/name: 'Metabolism: Clinical and Experimental'/.test(radar), 'radar: Metabolism: Clinical and Experimental fora da busca do PubMed');
ok(!/journal: 'Metabolism'/.test(radar), 'radar: feed RSS da Metabolism (ScienceDirect 00260495) removido');
ok(!/Molecular Metabolism/.test(radar) && !/22128778/.test(radar), 'radar: feed RSS da Molecular Metabolism (22128778) removido');
// As vizinhas de nome parecido continuam — a remoção não pode levar junto quem fica.
['Cell Metabolism', 'Diabetes, Obesity and Metabolism', 'Journal of Clinical Endocrinology & Metabolism',
  'Archives of Endocrinology and Metabolism'].forEach((j) => {
  ok(radar.indexOf(j) > 0, 'radar: ' + j + ' continua');
});

// ── 2. O código do filtro, lido do index.html ────────────────────────────────
function fn(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  const f = html.indexOf('\n}\n', i);
  return f < 0 ? '' : html.slice(i, f + 2);
}
const base = html.slice(html.indexOf('var MURAL_PERIODICO_FILTERS=['), html.indexOf('];', html.indexOf('var MURAL_PERIODICO_FILTERS=[')) + 2);
const fonte = [base, fn('normalizeMuralSource'), fn('muralPeriodicoFp'), fn('muralPeriodicoDisplay'), fn('muralPeriodicoOptions')].join('\n');
ok(base.length > 200 && fonte.indexOf('function muralPeriodicoOptions') > 0, 'bloco do filtro Periódico encontrado no index.html');

const caixa = {};
new Function('esc', 'muralDisplayType', fonte + '\nthis.MURAL_PERIODICO_FILTERS=MURAL_PERIODICO_FILTERS;this.normalizeMuralSource=normalizeMuralSource;this.muralPeriodicoOptions=muralPeriodicoOptions;this.muralPeriodicoFp=muralPeriodicoFp;')
  .call(caixa, (s) => String(s), (a) => (a && a.tipo) || 'Estudo Original');

ok(caixa.MURAL_PERIODICO_FILTERS.indexOf('Metabolism') < 0, 'lista-base do filtro sem "Metabolism"');
ok(caixa.MURAL_PERIODICO_FILTERS.indexOf('Obesity') >= 0 && caixa.MURAL_PERIODICO_FILTERS.indexOf('The Lancet') >= 0, 'lista-base mantém Obesity e The Lancet');

// ── 3. O mapa colapsa os nomes que a fingerprint não alcança ─────────────────
[['Lancet (London, England)', 'The Lancet'],
  ['Obesity Early View', 'Obesity'],
  ['Thyroid : official journal of the American Thyroid Association', 'Thyroid'],
  ['Obesity (Silver Spring, Md.)', 'Obesity']].forEach(([de, para]) => {
  ok(caixa.normalizeMuralSource(de) === para, 'normaliza "' + de + '" → "' + para + '"');
});
ok(caixa.normalizeMuralSource('The Lancet Diabetes & Endocrinology') === 'The Lancet Diabetes & Endocrinology', 'revista de nome próprio passa intacta');

// ── 4. De ponta a ponta: nenhuma revista aparece duas vezes no filtro ────────
const avisos = [
  { fonte: 'Lancet (London, England)' }, { fonte: 'The Lancet' },
  { fonte: 'Obesity Early View' }, { fonte: 'Obesity (Silver Spring, Md.)' }, { fonte: 'Obesity' },
  { fonte: 'Thyroid : official journal of the American Thyroid Association' }, { fonte: 'Thyroid' },
  { fonte: 'Nature reviews. Endocrinology' }, { fonte: 'Nature Reviews Endocrinology' },
  { fonte: 'The lancet. Diabetes & endocrinology' }, { fonte: 'The Lancet Diabetes & Endocrinology' }
];
const rotulos = caixa.muralPeriodicoOptions(avisos, '').items.map((x) => x.label);
const repetida = (nome) => rotulos.filter((r) => caixa.muralPeriodicoFp(r) === caixa.muralPeriodicoFp(nome)).length;
['The Lancet', 'Obesity', 'Thyroid', 'Nature Reviews Endocrinology', 'The Lancet Diabetes & Endocrinology'].forEach((j) => {
  ok(repetida(j) === 1, 'filtro mostra "' + j + '" uma vez só (achei ' + repetida(j) + ')');
});
ok(!rotulos.some((r) => /^Lancet \(London/.test(r)), 'filtro sem a entrada "Lancet (London, England)"');
ok(!rotulos.some((r) => /Early View/.test(r)), 'filtro sem a entrada "Obesity Early View"');
ok(!rotulos.some((r) => /official journal of the American Thyroid/.test(r)), 'filtro sem o nome longo da Thyroid');
ok(!rotulos.some((r) => caixa.muralPeriodicoFp(r) === 'metabolism' || /Molecular Metabolism/.test(r)), 'filtro sem Metabolism e sem Molecular Metabolism');

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Filtro Periódico do Mural: sem revista repetida; Metabolism e Molecular Metabolism fora.');
