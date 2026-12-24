// A CORREÇÃO DE UM CARTÃO DO PROFESSOR CHEGA A QUEM JÁ TEM O CARTÃO.
//
// ⚠️ 24/12/2026. O professor corrige um cartão publicado (fc_shared) e o texto novo só
// aparecia no baralho que ainda não tinha o cartão. Quem já o tinha seguia estudando a
// resposta antiga: 46 dos 533 cartões de agosto estavam assim. Além disso, 11 cartões
// embutidos no app (FC_SEED/FC_MEMBER) diferiam da coleção, e o app devolvia o texto dele.
//
// 🧨 O QUE ESTE TESTE PRENDE, com as funções recortadas do index.html:
// (1) o verso corrigido chega ao card SEED, sem mexer em id, caixa e data da revisão;
// (2) o card criado pelo aluno, com a mesma pergunta, não muda;
// (3) o card que o aluno apagou não volta por causa da correção;
// (4) a segunda carga não muda nada (sem vaivém entre o texto do app e o do professor);
// (5) card embutido que não está na coleção continua recebendo a correção do app;
// (6) pergunta repetida na coleção: vale a primeira, sem vaivém;
// (7) quando há correção, o baralho é gravado.
// Uso: node scripts/test-cartoes-corrigidos.js [index.html alternativo, para mutação]
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const SRC = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
function trecho(nome) {
  const i = SRC.indexOf('function ' + nome + '(');
  if (i < 0) throw new Error('não achei function ' + nome);
  const j = SRC.indexOf('\nfunction ', i + 1);
  return SRC.slice(i, j < 0 ? undefined : j);
}
const copia = (x) => JSON.parse(JSON.stringify(x));
function mundo(fc, fcShared, ledgers, embutidos) {
  const store = copia(ledgers || {});
  const gravou = [];
  const ctx = vm.createContext({
    console, DB: { fc: copia(fc), cursoProg: {} }, fcShared: copia(fcShared),
    lsGet: (k) => (k in store ? copia(store[k]) : null),
    lsSet: (k, v) => { store[k] = copia(v); gravou.push(k); },
    isDegustacao: () => false, canonSub: (s) => (s === 'Esportiva' ? 'Endocrinologia do Esporte' : s), store, gravou,
    FC_SEED: (embutidos || {}).seed || {}, FC_MEMBER: (embutidos || {}).member || {},
  });
  vm.runInContext([trecho('sompTxt'), trecho('sompChaveFc'), trecho('sompEstado'), trecho('dedupFcDeck'), trecho('seedFlashcards')].join('\n'), ctx);
  return ctx;
}
const COL = [
  { id: 'p1', front: 'Alvo no idoso frágil?', back: 'Verso corrigido.', sub: 'Diabetes' },
  { id: 'p2', front: 'Pergunta que o aluno também escreveu?', back: 'Verso do professor.', sub: 'Adrenal' },
  { id: 'p3', front: 'Cartão apagado pelo aluno?', back: 'Verso novo.', sub: 'Adrenal' },
  { id: 'p4', front: 'Embutido e publicado?', back: 'Verso do professor, o que vale.', sub: 'Tireoide' },
  { id: 'p5', front: 'Embutido de esporte?', back: 'Verso do professor no esporte.', sub: 'Endocrinologia do Esporte' },
];
const EMB = { member: { Tireoide: [['Embutido e publicado?', 'Verso antigo do app.'], ['Só no app?', 'Verso novo do app.']], Esportiva: [['Embutido de esporte?', 'Verso antigo do app no esporte.']] } };
const BARALHO = [
  { id: 1, front: 'Alvo no idoso frágil?', back: 'Verso errado.', cat: 'Diabetes', due: 1790000000000, box: 4, at: 1, seed: true, shared: true },
  { id: 2, front: 'Pergunta que o aluno também escreveu?', back: 'Resposta minha.', cat: 'Adrenal', due: 5, box: 2, at: 2 },
  { id: 3, front: 'Embutido e publicado?', back: 'Verso antigo do app.', cat: 'Tireoide', due: 7, box: 3, at: 3, seed: true, member: true },
  { id: 4, front: 'Só no app?', back: 'Verso velho.', cat: 'Tireoide', due: 9, box: 5, at: 4, seed: true, member: true },
  { id: 5, front: 'Embutido de esporte?', back: 'Verso antigo do app no esporte.', cat: 'Endocrinologia do Esporte', due: 11, box: 2, at: 5, seed: true, member: true, shared: true },
];
const LEDGERS = { fc_shared_seeded: { 'alvo no idoso frágil?': 1, 'cartão apagado pelo aluno?': 1 }, fc_member_seeded: { 'embutido e publicado?': 1, 'só no app?': 1, 'embutido de esporte?': 1 } };

const W = mundo(BARALHO, COL, LEDGERS, EMB);
const n1 = W.seedFlashcards();
const de = (w, id) => w.DB.fc.find((c) => c.id === id) || {};
ok(de(W, 1).back === 'Verso corrigido.', '(1) a correção não chegou ao cartão que o aluno já tinha: ' + de(W, 1).back);
ok(de(W, 1).box === 4 && de(W, 1).due === 1790000000000 && de(W, 1).cat === 'Diabetes', '(1) a correção mexeu na revisão do aluno: ' + JSON.stringify(de(W, 1)));
ok(de(W, 2).back === 'Resposta minha.' && !de(W, 2).seed, '(2) o cartão criado pelo aluno mudou: ' + JSON.stringify(de(W, 2)));
ok(!W.DB.fc.some((c) => c.front === 'Cartão apagado pelo aluno?'), '(3) o cartão apagado pelo aluno voltou');
ok(de(W, 3).back === 'Verso do professor, o que vale.', '(4) no cartão embutido e publicado, valeu o texto do app: ' + de(W, 3).back);
ok(de(W, 5).back === 'Verso do professor no esporte.', '(4) no cartão de esporte (categoria renomeada), valeu o texto do app: ' + de(W, 5).back);
ok(de(W, 4).back === 'Verso novo do app.', '(5) o cartão só do app deixou de receber a correção: ' + de(W, 4).back);
ok(n1 > 0 && W.gravou.indexOf('fc') >= 0, '(7) houve correção e o baralho não foi gravado: ' + n1 + ' ' + W.gravou.join(','));

const W2 = mundo(W.DB.fc, COL, W.store, EMB);
const n2 = W2.seedFlashcards();
ok(n2 === 0 && W2.gravou.indexOf('fc') < 0, '(4) a segunda carga mudou o baralho de novo (vaivém): ' + n2 + ' ' + W2.gravou.join(','));
ok(JSON.stringify(W2.DB.fc) === JSON.stringify(W.DB.fc), '(4) o baralho da segunda carga ficou diferente do da primeira');

// carga sem a coleção na memória do aparelho (cota cheia): o texto do app não desfaz o do professor
const W3 = mundo(W.DB.fc, [], W.store, EMB);
ok(W3.seedFlashcards() === 0, '(4) sem a coleção na memória, o app devolveu o texto antigo');

const DUP = [{ id: 'a', front: 'Repetida?', back: 'Primeira.', sub: 'Adrenal' }, { id: 'b', front: 'repetida? ', back: 'Segunda.', sub: 'Adrenal' }];
const D1 = mundo([{ id: 9, front: 'Repetida?', back: 'Antiga.', cat: 'Adrenal', due: 1, box: 1, at: 1, seed: true, shared: true }], DUP, {}, {});
D1.seedFlashcards();
const D2 = mundo(D1.DB.fc, DUP, D1.store, {});
ok(de(D1, 9).back === 'Primeira.' && D2.seedFlashcards() === 0, '(6) pergunta repetida na coleção: ' + de(D1, 9).back);

// aluno novo, sem baralho: recebe a coleção inteira, com o texto do professor
const N = mundo([], COL, {}, EMB);
N.seedFlashcards();
ok(COL.every((c) => N.DB.fc.filter((x) => x.front === c.front).length === 1 && N.DB.fc.find((x) => x.front === c.front).back === c.back), 'aluno novo não recebeu a coleção com o texto do professor');

if (falhas.length) { console.log(falhas.length + ' falha(s):\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('Cartões corrigidos: ok (verso novo em quem já tem, revisão intacta, card do aluno e card apagado respeitados, sem vaivém)');
