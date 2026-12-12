#!/usr/bin/env node
// Cabeçalho da discussão do Mural: "## Aplicação clínica" (professor, 12/12/2026).
//
// "## O que isto muda na prática" era um dos cinco cabeçalhos que o molde exigia, e estava em todas as 425 discussões
// gravadas. O pente de jargão de 04/12 proíbe a família "o que isto muda", e a única ocorrência que ele deixava
// passar era justo o cabeçalho fixo. O professor escolheu o substituto ("Aplicação clínica": "melhor"); as 425
// discussões foram trocadas no banco com backup e md5 (etapa disc_titulo em endodirect_tarefa_cc_bkp).
//
// Este teste trava o molde: a discussão nova tem de sair com o cabeçalho novo e sem o antigo, nos cinco lugares.

const assert = require('assert');
const path = require('path');

const D = require(path.resolve(__dirname, '..', 'lib', 'discussao.js'));

const ft = { figuras: [], tabelas: [], licenca: null, secoes: [], texto: 'Texto integral de teste.', palavras: 4 };
const artigo = { titulo: 'Semaglutida e desfechos renais', fonte: 'NEJM', studyType: 'Ensaio clínico randomizado' };

let pedido;
try { pedido = D.montarPrompt(artigo, ft); } catch (e) {
  // Se o leitor de texto integral exigir outro campo, o teste diz qual em vez de passar em silêncio.
  throw new Error('montarPrompt quebrou com o texto integral mínimo do teste: ' + e.message);
}

const cabecalhos = (pedido.match(/^## .+$/gm) || []).map((l) => l.trim());
for (const c of ['## Pergunta e contexto', '## Métodos', '## Achados', '## Aplicação clínica', '## Limitações']) {
  assert.ok(cabecalhos.indexOf(c) >= 0, 'o molde da discussão perdeu o cabeçalho ' + c + ' (veio: ' + cabecalhos.join(' | ') + ')');
}
assert.ok(!/o que isto muda/i.test(pedido), 'o molde voltou a pedir "O que isto muda na prática"');
assert.ok(cabecalhos.indexOf('## Aplicação clínica') < cabecalhos.indexOf('## Limitações'),
  'a "Aplicação clínica" vem antes das "Limitações", como o antigo cabeçalho vinha');
// A regra que o cabeçalho carrega não mudou: conduta concreta, e dizer quando não muda conduta.
assert.ok(/## Aplicação clínica\nConduta concreta\. Se não muda conduta, escreva isso\./.test(pedido),
  'a instrução da seção mudou junto com o nome');

// O sistema também não pode ensinar o cabeçalho antigo.
assert.ok(!/o que isto muda na pr/i.test(D.SISTEMA), 'o SISTEMA da discussão ainda cita o cabeçalho antigo');

console.log('ok: discussão do Mural com "## Aplicação clínica" no molde');
