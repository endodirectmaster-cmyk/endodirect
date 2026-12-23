'use strict';
// CARD "CONECTE SEU ASSISTENTE AO ENDODIRECT" no Perfil do aluno (12/2026). O aluno copia a instrução e cola no assistente dele.
// 🧨 Os modos de quebrar isto em silêncio: a instrução apontar para um endereço ou campo que não existe em /novidades.json; deixar
// de dizer que o assistente não responde à questão; o botão não copiar nada.
const fs = require('fs'), path = require('path');
const ler = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const falhas = []; const ok = (c, m) => { if (!c) falhas.push(m); };
const h = ler('index.html'), N = require('../lib/publico-novidades');
const pedido = (h.match(/var ASSISTENTE_PEDIDO='([^']+)';/) || [])[1] || '';
ok(/https:\/\/www\.endodirect\.com\.br\/novidades\.json /.test(pedido) && /"source": "\/novidades\.json"/.test(ler('vercel.json')), '🧨 a instrução aponta para o endereço público que existe');
const j = N.jsonNovidades({ qotd: { id: 'ig-1', at: Date.now() - 1000, stem: 'Enunciado', options: { A: 'Um', B: 'Dois' } } }, Date.now(), 'https://x');
['id', 'mensagem'].forEach((k) => ok(pedido.includes('"' + k + '"') && j.questao_do_dia[k], '🧨 o campo "' + k + '" citado na instrução existe no JSON'));
ok(/sem responder à questão/.test(pedido) && /não me mande nada/.test(pedido) && /8h \(horário de Brasília\)/.test(pedido), 'a instrução traz horário, silêncio sem novidade e não responder à questão');
ok(/lembreteCardHTML\(\)\+assistenteCardHTML\(\)/.test(h) && /id="btn-pf-as"/.test(h) && /closest\('#btn-pf-as'\)\)tpCopiar\(ASSISTENTE_PEDIDO,/.test(h), '🧨 card no Perfil e botão que copia a instrução');
ok(/function tpCopiar\(txt,msg\)/.test(h) && /notify\(msg\|\|'Resumo copiado\.'/.test(h), 'a cópia do resumo do peso mantém o aviso dela');
if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('OK: card do assistente no Perfil');
