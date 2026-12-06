// O CARD DE FLASHCARDS DO DASHBOARD CONTA OS DOIS LUGARES (06/12/2026).
//
// O professor viu a contradição: "fala que tem 935 flashcards, mas além de page fala mais de 2.000".
// Os flashcards moram em dois lugares — o baralho compartilhado (`fcShared`) e dentro de cada capítulo
// (`diretrizes[*].flashcards`) — e o card contava só o primeiro, enquanto a landing soma os dois.
//
// 🧨 ISTO VOLTA SOZINHO se alguém "simplificar" a conta de novo para `fcShared.length`: o número cai
// pela metade, nada quebra, nenhum erro aparece, e só se descobre quando um aluno compara as duas telas.
// O teste roda a expressão de verdade, tirada do index.html, com um acervo de brinquedo.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

// A expressão que o Dashboard usa, recortada do arquivo (da chave `flashcards:` até a vírgula que
// fecha, antes de `podcasts:`).
const m = html.match(/flashcards:\(typeof fcShared[\s\S]*?\n\s*podcasts:/);
ok('a conta de flashcards do acervo foi encontrada no index.html', !!m);
if (!m) { console.log('\n1 verificação falhou.'); process.exit(1); }
const expr = m[0].replace(/^flashcards:/, '').replace(/,\s*\n\s*podcasts:$/, '');

ok('a conta soma o baralho compartilhado', /fcShared/.test(expr));
ok('a conta soma os flashcards dos capítulos', /\.flashcards/.test(expr) && /pub\b/.test(expr), expr.slice(0, 120));

// Roda a expressão com um acervo de brinquedo: 3 no baralho e 7 em capítulos publicados
// (o capítulo em rascunho não entra porque `pub` já vem filtrado, como no index.html).
const rodar = (fcShared, pub) => Function('fcShared', 'pub', 'return (' + expr + ');')(fcShared, pub);
const pub = [
  { tema: 'T1', flashcards: [1, 2, 3, 4] },
  { tema: 'T2', flashcards: [1, 2, 3] },
  { tema: 'T3' }                            // capítulo sem flashcards não quebra a conta
];
ok('soma os dois lugares', rodar([{ f: 'a' }, { f: 'b' }, { f: 'c' }], pub) === 10, String(rodar([{}, {}, {}], pub)));
ok('baralho vazio ainda conta os capítulos', rodar([], pub) === 7, String(rodar([], pub)));
ok('sem capítulos ainda conta o baralho', rodar([{}, {}], []) === 2, String(rodar([{}, {}], [])));
ok('acervo vazio é zero, não NaN', rodar([], []) === 0, String(rodar([], [])));
// 🧨 Capítulo com `flashcards` que não é lista (dado velho ou meio salvo) não pode virar NaN e
// apagar o card inteiro.
ok('capítulo com flashcards inválido não vira NaN', rodar([{}], [{ flashcards: 'xx' }, { flashcards: [1, 2] }]) === 3,
  String(rodar([{}], [{ flashcards: 'xx' }, { flashcards: [1, 2] }])));

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Dashboard: o card de flashcards soma o baralho e os capítulos.');
