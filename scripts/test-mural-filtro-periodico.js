// Filtro "Periódico" do Mural: UMA entrada por revista (professor, 02/12/2026, com prints do filtro).
//
// A mesma revista aparecia duas vezes — "Metabolism" e "Metabolism: Clinical and Experimental",
// "The Lancet" e "Lancet (London, England)", "Obesity" e "Obesity Early View". A causa: o artigo
// entra por dois caminhos e cada um grava a `fonte` com um nome diferente — a busca no PubMed grava
// o nome no padrão da Biblioteca Nacional de Medicina, o RSS da editora grava o rótulo dela.
// `muralPeriodicoFp` só colapsa grafias que diferem em pontuação/maiúsculas ("Nature reviews.
// Endocrinology" já colapsava sozinha); nome realmente diferente precisa do mapa de
// `normalizeMuralSource`.
//
// Decisão do professor: "deixa padronizado mesmo, ao invés de excluir" — NENHUMA revista sai do
// radar; o que some é o nome repetido. Este teste tranca as duas pontas: a revista continua no
// radar E aparece uma vez só no filtro.
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const radar = fs.readFileSync(path.join(raiz, 'lib', 'radar.js'), 'utf8');
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };

// ── 1. Nenhuma revista saiu do radar ─────────────────────────────────────────
ok(/name: 'Metabolism: Clinical and Experimental', query: 'Metabolism'/.test(radar), 'radar: Metabolism: Clinical and Experimental continua na busca do PubMed');
ok(/22128778/.test(radar) && /journal: 'Molecular Metabolism'/.test(radar), 'radar: feed RSS da Molecular Metabolism continua');
ok(/00260495/.test(radar), 'radar: feed RSS da Metabolism continua');
// O feed grava o NOME OFICIAL, não o rótulo curto — assim o artigo novo já entra padronizado,
// sem depender do mapa do index.html (que cobre os antigos).
ok(/journal: 'Metabolism: Clinical and Experimental', feeds: \[\{ url: '[^']*00260495'/.test(radar), 'radar: o feed da Metabolism grava o nome oficial (não o rótulo curto "Metabolism")');
ok(!/journal: 'Metabolism'[,\s]/.test(radar), 'radar: nenhum feed grava a fonte como "Metabolism" puro');

// ── 2. O código do filtro, lido do index.html ────────────────────────────────
function fn(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  const f = html.indexOf('\n}\n', i);
  return f < 0 ? '' : html.slice(i, f + 2);
}
const ini = html.indexOf('var MURAL_PERIODICO_FILTERS=[');
const base = html.slice(ini, html.indexOf('];', ini) + 2);
const fonte = [base, fn('normalizeMuralSource'), fn('muralPeriodicoFp'), fn('muralPeriodicoDisplay'), fn('muralPeriodicoOptions')].join('\n');
ok(base.length > 200 && fonte.indexOf('function muralPeriodicoOptions') > 0, 'bloco do filtro Periódico encontrado no index.html');

const caixa = {};
new Function('esc', 'muralDisplayType', fonte + '\nthis.MURAL_PERIODICO_FILTERS=MURAL_PERIODICO_FILTERS;this.normalizeMuralSource=normalizeMuralSource;this.muralPeriodicoOptions=muralPeriodicoOptions;this.muralPeriodicoFp=muralPeriodicoFp;')
  .call(caixa, (s) => String(s), (a) => (a && a.tipo) || 'Estudo Original');

ok(caixa.MURAL_PERIODICO_FILTERS.indexOf('Metabolism: Clinical and Experimental') >= 0, 'lista-base do filtro traz a Metabolism pelo nome oficial');
ok(caixa.MURAL_PERIODICO_FILTERS.indexOf('Metabolism') < 0, 'lista-base sem o "Metabolism" solto (duplicaria com o nome oficial)');
ok(caixa.MURAL_PERIODICO_FILTERS.indexOf('Obesity') >= 0 && caixa.MURAL_PERIODICO_FILTERS.indexOf('The Lancet') >= 0, 'lista-base mantém Obesity e The Lancet');

// ── 3. O mapa colapsa os nomes que a fingerprint não alcança ─────────────────
[['Metabolism', 'Metabolism: Clinical and Experimental'],
  ['Lancet (London, England)', 'The Lancet'],
  ['Obesity Early View', 'Obesity'],
  ['Thyroid : official journal of the American Thyroid Association', 'Thyroid'],
  ['Obesity (Silver Spring, Md.)', 'Obesity']].forEach(([de, para]) => {
  ok(caixa.normalizeMuralSource(de) === para, 'normaliza "' + de + '" → "' + para + '"');
});
// Revista de nome próprio passa intacta — a padronização não pode capturar vizinha de nome parecido.
['The Lancet Diabetes & Endocrinology', 'Molecular Metabolism', 'Cell Metabolism',
  'Diabetes, Obesity and Metabolism'].forEach((j) => {
  ok(caixa.normalizeMuralSource(j) === j, '"' + j + '" passa intacta');
});

// ── 4. De ponta a ponta: nenhuma revista aparece duas vezes no filtro ────────
const avisos = [
  { fonte: 'Metabolism' }, { fonte: 'Metabolism: Clinical and Experimental' },
  { fonte: 'Molecular Metabolism' }, { fonte: 'Cell Metabolism' },
  { fonte: 'Lancet (London, England)' }, { fonte: 'The Lancet' },
  { fonte: 'Obesity Early View' }, { fonte: 'Obesity (Silver Spring, Md.)' }, { fonte: 'Obesity' },
  { fonte: 'Thyroid : official journal of the American Thyroid Association' }, { fonte: 'Thyroid' },
  { fonte: 'Nature reviews. Endocrinology' }, { fonte: 'Nature Reviews Endocrinology' },
  { fonte: 'The lancet. Diabetes & endocrinology' }, { fonte: 'The Lancet Diabetes & Endocrinology' }
];
const rotulos = caixa.muralPeriodicoOptions(avisos, '').items.map((x) => x.label);
const vezes = (nome) => rotulos.filter((r) => caixa.muralPeriodicoFp(r) === caixa.muralPeriodicoFp(nome)).length;
['Metabolism: Clinical and Experimental', 'Molecular Metabolism', 'Cell Metabolism', 'The Lancet',
  'Obesity', 'Thyroid', 'Nature Reviews Endocrinology', 'The Lancet Diabetes & Endocrinology'].forEach((j) => {
  ok(vezes(j) === 1, 'filtro mostra "' + j + '" uma vez só (achei ' + vezes(j) + ')');
});
// Os rótulos repetidos sumiram da lista — mas as revistas continuam lá, sob o nome certo.
[[/^Metabolism$/, '"Metabolism" solto'], [/^Lancet \(London/, '"Lancet (London, England)"'],
  [/Early View/, '"Obesity Early View"'], [/official journal of the American Thyroid/, 'o nome longo da Thyroid'],
  [/^Nature reviews\./, '"Nature reviews. Endocrinology"'], [/^The lancet\./, '"The lancet. Diabetes & endocrinology"']
].forEach(([re, nome]) => ok(!rotulos.some((r) => re.test(r)), 'filtro sem a entrada ' + nome));

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Filtro Periódico do Mural: uma entrada por revista, nenhuma revista fora do radar.');
