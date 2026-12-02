// As revistas de maior fator de impacto SEMPRE chegam ao aluno (02/12/2026).
//
// Professor, com print do Dashboard: o card "Destaques: NEJM e Lancet" mostrava 2 artigos, um de
// 09/07/2026, com 39 artigos visíveis de NEJM/Lancet no banco (o mais novo de 26/11). Causa: a
// entrega ao aluno é janelada nos 200 artigos mais recentes, e esses 200 cobrem só os últimos 10
// dias — só a Frontiers responde por 706 dos 2.066 artigos. Apenas 1 dos 200 era de NEJM/Lancet.
//
// E: "Devemos sempre priorizar as seguintes revistas: New England Journal of Medicine, Journal de
// Clinical Endocrinology and Metabolism, The Lancet, JAMA, Nature Reviews in Endocrinology, Nature
// Reviews, Nature Medicine, Obesity, Endocrine Reviews, Diabetes Care, etc. Essas de maior fator
// de impacto."
//
// Este teste tranca as três coisas: a cota por revista no servidor, a prioridade por revista no
// cliente, e o fato de as duas listas espelharem uma à outra.
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const sql = fs.readFileSync(path.join(raiz, 'supabase', 'revistas-prioritarias-no-aluno.sql'), 'utf8');
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };

// As 15 revistas prioritárias, com o nome canônico que o SQL devolve.
const PRIORITARIAS = ['NEJM', 'The Lancet', 'Lancet Diabetes & Endocrinology', 'JAMA', 'Nature Medicine',
  'Nature Reviews Endocrinology', 'Cell Metabolism', 'Endocrine Reviews', 'Diabetes Care',
  'Journal of Clinical Endocrinology & Metabolism', 'Metabolism: Clinical and Experimental',
  'Diabetologia', 'Thyroid', 'Diabetes', 'Obesity'];

// ── 1. O SQL: cota POR REVISTA, fora da janela, e a lista completa ───────────
ok(/create or replace function public\.endodirect_revista_prioritaria/.test(sql), 'SQL define endodirect_revista_prioritaria');
ok(/create or replace function public\.endodirect_member_content_sem_provas/.test(sql), 'SQL traz o corpo COMPLETO do member_content (não um patch parcial)');
ok(/partition by public\.endodirect_revista_prioritaria\(v->>'fonte'\)/.test(sql), 'cota é POR REVISTA (partition by), não os N mais novos do conjunto');
ok(/where t\.rn <= 5 and t\.ord < \(select corte from w\)/.test(sql), 'cota de 5 por revista e só o que está FORA da janela de 200 (sem duplicata)');
ok(/limit 200\) s\), '\[\]'::jsonb\)/.test(sql), 'a janela de 200 continua (a cota soma, não substitui)');
// O corpo completo precisa continuar entregando tudo o que entregava.
['acervo_totais', 'member', 'acessos', 'cursos', 'adm_avisos', 'radar_hidden', 'podcasts',
  'avisos_alunos', 'mm_shared', 'fc_shared', 'adm_cursos'].forEach((k) => {
  ok(sql.indexOf("'" + k + "'") > 0, 'member_content continua devolvendo ' + k);
});
ok(/radar_hidden/.test(sql) && (sql.match(/hidden from h\) \? coalesce/g) || []).length === 3,
  'os três trechos do mural filtram o que o professor apagou (radar_hidden)');
// A lista do SQL tem exatamente as 15, nem mais nem menos.
const noSql = (sql.match(/then '([^']+)'/g) || []).map((s) => s.slice(6, -1));
PRIORITARIAS.forEach((j) => ok(noSql.indexOf(j) >= 0, 'SQL classifica "' + j + '"'));
ok(noSql.length === PRIORITARIAS.length, 'SQL tem exatamente ' + PRIORITARIAS.length + ' revistas (achei ' + noSql.length + ')');

// ── 2. O cliente: muralJournalRank sobre as fontes REAIS do banco ────────────
const i = html.indexOf('function muralJournalRank(');
const rank = new Function('return ' + html.slice(i, html.indexOf('\n}\n', i) + 2))();
// Nome exatamente como o banco grava (PubMed e RSS escrevem diferente) → posto esperado.
const ESPERADO = [
  ['The New England Journal of Medicine', 1],
  ['Lancet (London, England)', 2], ['The Lancet Diabetes & Endocrinology', 2], ['The lancet. Diabetes & endocrinology', 2],
  ['Nature Medicine', 3], ['JAMA', 3],
  ['Nature reviews. Endocrinology', 4],
  ['Endocrine Reviews', 5], ['Cell Metabolism', 5],
  ['Diabetes Care', 6], ['Journal of Clinical Endocrinology & Metabolism', 6],
  ['Metabolism: Clinical and Experimental', 7], ['Metabolism', 7], ['Diabetologia', 7],
  ['Thyroid : official journal of the American Thyroid Association', 7], ['Diabetes', 7],
  ['Obesity (Silver Spring, Md.)', 7],
  // Não prioritárias: ficam no último posto e NÃO podem ser capturadas pelas vizinhas de nome parecido.
  ['Frontiers in Endocrinology', 8], ['Molecular Metabolism', 8], ['European Thyroid Journal', 8],
  ['Diabetes, Obesity and Metabolism', 8], ['Journal of Pediatric Endocrinology and Metabolism', 8],
  ['Annals of Pediatric Endocrinology & Metabolism', 8], ['Archives of Endocrinology and Metabolism', 8],
  ['Clinical Endocrinology', 8], ['Endocrinology', 8], ['Journal of the Endocrine Society', 8],
  ['Endocrine Practice', 8], ['Bone', 8], ['Pituitary', 8], ['Osteoporosis International', 8],
  ['Hormone Research in Paediatrics', 8]
];
ESPERADO.forEach(([fonte, posto]) => {
  const r = rank({ fonte: fonte });
  ok(r === posto, '"' + fonte + '" no posto ' + posto + ' (deu ' + r + ')');
});
// 🧨 A regressão que este teste existe para impedir: os postos 3 e 4 nunca eram alcançados,
// porque os padrões ('nature reviews endocrin', 'j clin endocrinol') não casavam com o que chega.
ok(rank({ fonte: 'Nature reviews. Endocrinology' }) < 8, 'Nature Reviews NÃO cai no posto do resto (o ponto no nome quebrava o casamento)');
ok(rank({ fonte: 'Journal of Clinical Endocrinology & Metabolism' }) < 8, 'JCEM NÃO cai no posto do resto (o padrão era "j clin endocrinol")');

// ── 3. As duas listas espelham uma à outra ──────────────────────────────────
// Toda revista que o SQL garante tem de ter posto melhor que o resto no cliente, e vice-versa.
const repr = { 'NEJM': 'The New England Journal of Medicine', 'The Lancet': 'Lancet (London, England)',
  'Lancet Diabetes & Endocrinology': 'The Lancet Diabetes & Endocrinology', 'JAMA': 'JAMA',
  'Nature Medicine': 'Nature Medicine', 'Nature Reviews Endocrinology': 'Nature reviews. Endocrinology',
  'Cell Metabolism': 'Cell Metabolism', 'Endocrine Reviews': 'Endocrine Reviews', 'Diabetes Care': 'Diabetes Care',
  'Journal of Clinical Endocrinology & Metabolism': 'Journal of Clinical Endocrinology & Metabolism',
  'Metabolism: Clinical and Experimental': 'Metabolism: Clinical and Experimental', 'Diabetologia': 'Diabetologia',
  'Thyroid': 'Thyroid : official journal of the American Thyroid Association', 'Diabetes': 'Diabetes', 'Obesity': 'Obesity (Silver Spring, Md.)' };
PRIORITARIAS.forEach((j) => ok(rank({ fonte: repr[j] }) <= 7, 'espelho: "' + j + '" é prioritária no SQL e no cliente'));

// ── 4. O card de Destaques continua sendo NEJM e Lancet (postos 1 e 2) ──────
const dest = html.slice(html.indexOf('function destaquesLista('), html.indexOf('function renderDashDestaques('));
ok(/muralJournalRank\(a\)>2/.test(dest), 'card de Destaques segue nos postos 1 e 2 (NEJM e Lancet) — ampliar o rank não pode mudá-lo sozinho');

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Revistas prioritárias: cota por revista no servidor, postos corrigidos no cliente, listas espelhadas.');
