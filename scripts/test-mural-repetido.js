// Regressão: o mesmo artigo aparecia duas vezes no Mural (25/12/2026).
//
// 81 artigos entraram entre 28/09 e 11/11/2026 pelo PubMed e pelo RSS da revista, antes de o servidor comparar o título
// normalizado (16/11). O site também junta cópias, mas comparava o título com a pontuação, e as duas versões diferem no
// hífen (‐ U+2010 × -) e no ponto final. Agora vale a regra do servidor, e entre as cópias fica a do PubMed: em 8 dos 81,
// a discussão só existia nela.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const { chaveTitulo } = require(path.join(__dirname, '..', 'lib', 'radar.js'));
const falhas = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); };

function fonte(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) throw new Error('não achei ' + nome + ' no index.html');
  let n = 0, j = html.indexOf('{', i);
  for (; j < html.length; j++) { if (html[j] === '{') n++; else if (html[j] === '}' && --n === 0) break; }
  return html.slice(i, j + 1);
}
const c = {};
vm.createContext(c);
vm.runInContext(['muralPlain', 'muralChaveTitulo', 'muralCopiaMelhor', 'dedupeMuralList'].map(fonte).join('\n'), c);

const T1 = 'Accuracy and Safety of the LinX Continuous Glucose Monitoring System in Adults With Diabetes: A Prospective Multicentre Open‐Label Clinical Performance Study';
const T2 = 'Accuracy and Safety of the LinX Continuous Glucose Monitoring System in Adults With Diabetes: A Prospective Multicentre Open-Label Clinical Performance Study.';
const rss = { sourceId: 'journalrss:DOM:https://dom/1', titulo: T1, fonte: 'Diabetes, Obesity and Metabolism', at: 200 };
const pub = { sourceId: 'pubmed:42823911', titulo: T2, fonte: 'Diabetes, Obesity and Metabolism', at: 100 };
const outro = { sourceId: 'pubmed:1', titulo: 'Tirzepatide for the treatment of obesity in adolescents: a randomised trial', fonte: 'JAMA', at: 150 };

let r = c.dedupeMuralList([rss, outro, pub]);
ok(r.length === 2, '🧨 o mesmo artigo aparece duas vezes (hífen e ponto final diferentes)');
ok(r[0] === pub, '🧨 ficou a cópia da revista: a discussão, que está na do PubMed, sumiria');
r = c.dedupeMuralList([pub, outro, rss]);
ok(r.length === 2 && r[0] === pub, '⚠️ a ordem de chegada muda a cópia que fica');
ok(r[1] === outro, '⚠️ artigo diferente foi fundido ou trocado de lugar');
// Mesma origem: fica a mais recente, e a referência do objeto é a mesma (o painel acha o card por indexOf).
const v1 = { sourceId: 'news:a', titulo: 'Anvisa aprova novo tratamento para a obesidade no Brasil', fonte: 'Anvisa', at: 1 };
const v2 = { sourceId: 'news:b', titulo: 'Anvisa aprova novo tratamento para a obesidade no Brasil', fonte: 'Anvisa', at: 2 };
ok(c.dedupeMuralList([v1, v2])[0] === v2 && c.dedupeMuralList([v2, v1])[0] === v2, '⚠️ entre duas cópias da mesma origem, deixou de ficar a mais recente');
// Título curto não vira chave: dois "Editorial" de revistas diferentes continuam sendo dois.
ok(c.dedupeMuralList([{ titulo: 'Editorial', fonte: 'JAMA', at: 1 }, { titulo: 'Editorial', fonte: 'NEJM', at: 2 }]).length === 2, '🧨 título curto fundiu artigos diferentes');
ok(c.dedupeMuralList([{ titulo: '', fonte: '' }, { titulo: '', fonte: '' }]).length === 2, '⚠️ item sem título foi fundido');
// A regra é a mesma do servidor.
[T1, T2, outro.titulo, 'Editorial', 'Hipotireoidismo subclínico no idoso: tratar ou não tratar?'].forEach((t) => {
  ok((chaveTitulo(t) || '').replace(/^titulo:/, '') === c.muralChaveTitulo(t), '⚠️ o site e o servidor divergem no título: ' + t.slice(0, 60));
});

if (falhas.length) { console.error('✗ Mural: artigo repetido'); falhas.forEach((f) => console.error('  - ' + f)); process.exit(1); }
console.log('✓ Mural: o mesmo artigo pelo PubMed e pela revista aparece uma vez só, na cópia que tem a discussão');
