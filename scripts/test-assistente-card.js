'use strict';
// CARD "CONECTE SEU ASSISTENTE AO ENDODIRECT" no Perfil do aluno (12/2026). O botão abre o WhatsApp com a mensagem
// já escrita (wa.me); o aluno escolhe o Muse e envia.
// 🧨 Os modos de quebrar isto em silêncio: a instrução apontar para um endereço ou campo que não existe em /novidades.json; deixar
// de dizer que o assistente não responde à questão; o botão não copiar nada.
const fs = require('fs'), path = require('path');
const ler = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const falhas = []; const ok = (c, m) => { if (!c) falhas.push(m); };
const h = ler('index.html'), N = require('../lib/publico-novidades');
const pedido = (h.match(/var ASSISTENTE_PEDIDO='([^']+)';/) || [])[1] || '';
ok(/https:\/\/www\.endodirect\.com\.br\/novidades\.json /.test(pedido) && /"source": "\/novidades\.json"/.test(ler('vercel.json')), '🧨 a instrução aponta para o endereço público que existe');
const j = N.jsonNovidades({ qotd: { id: 'ig-1', at: Date.now() - 1000, stem: 'Enunciado', options: { A: 'Um', B: 'Dois' } } }, Date.now(), 'https://x');
['id', 'mensagem', 'imagem_url'].forEach((k) => ok(pedido.includes('"' + k + '"') && k in j.questao_do_dia, '🧨 o campo "' + k + '" citado na instrução existe no JSON'));
ok(/sem responder à questão/.test(pedido) && /não me mande nada/.test(pedido) && /8h \(horário de Brasília\)/.test(pedido), 'a instrução traz horário, silêncio sem novidade e não responder à questão');
ok(/lembreteCardHTML\(\)\+assistenteCardHTML\(\)/.test(h) && /closest\('#btn-pf-as-copia,#btn-pf-as-site'\)\)tpCopiar\(ASSISTENTE_PEDIDO,/.test(h), '🧨 card no Perfil e botão que copia a mensagem');
const bloco = h.slice(h.indexOf('var ASSISTENTE_ZAP='), h.indexOf('document.addEventListener', h.indexOf('var ASSISTENTE_ZAP=')));
const card = new Function('esc', bloco + ';return {html:assistenteCardHTML(),link:assistenteLink(),zap:ASSISTENTE_ZAP};')((s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'));
ok(/^\d*$/.test(card.zap) && card.link === 'https://wa.me/' + card.zap + '?text=' + encodeURIComponent(pedido) && card.html.includes('id="btn-pf-as" href="' + card.link), '🧨 o botão abre o WhatsApp com a mensagem inteira já escrita');
ok(/id="btn-pf-as-site" href="https:\/\/muse\.ai\/"/.test(card.html) && /https:\/\/ai\.meta\.com\/muse\//.test(card.html), 'quem usa o Muse pelo site copia a mensagem e abre o muse.ai, endereço que a ajuda da Meta indica');
ok(/function tpCopiar\(txt,msg\)/.test(h) && /notify\(msg\|\|'Resumo copiado\.'/.test(h), 'a cópia do resumo do peso mantém o aviso dela');
if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('OK: card do assistente no Perfil');
