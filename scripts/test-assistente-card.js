'use strict';
// CARD "CONECTE SEU ASSISTENTE AO ENDODIRECT" no Perfil do aluno (12/2026). O botão abre o muse.ai com a mensagem
// já escrita e também a copia.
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
ok(/assistenteCardHTML\(\)/.test(h.slice(h.indexOf('function renderPerfil(){'))) && /closest\('#btn-pf-as-copia,#btn-pf-as'\)\)tpCopiar\(ASSISTENTE_PEDIDO,/.test(h), '🧨 card no Perfil; os dois botões copiam a mensagem');
const bloco = h.slice(h.indexOf('var ASSISTENTE_PEDIDO='), h.indexOf('document.addEventListener', h.indexOf('var ASSISTENTE_PEDIDO=')));
const card = new Function('esc', bloco + ';return {html:assistenteCardHTML(),link:assistenteLink()};')((s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'));
ok(card.link === 'https://muse.ai/?prompt=' + encodeURIComponent(pedido) && card.html.includes('id="btn-pf-as" href="' + card.link), '🧨 o botão abre o Muse com a mensagem inteira já escrita');
ok(!/wa\.me/.test(card.html), '🧨 sem wa.me: o WhatsApp não mostra o Muse em "Enviar para"');
ok(/function tpCopiar\(txt,msg\)/.test(h) && /notify\(msg\|\|'Resumo copiado\.'/.test(h), 'a cópia do resumo do peso mantém o aviso dela');
if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('OK: card do assistente no Perfil');
