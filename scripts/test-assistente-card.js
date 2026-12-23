'use strict';
// CARD "CONECTE SEU ASSISTENTE AO ENDODIRECT" no Perfil do aluno (12/2026). O botão copia a instrução e deixa o
// aviso na tela (o WhatsApp não mostra o Muse em "Enviar para"); o muse.ai com a mensagem escrita é a segunda opção.
// 🧨 Os modos de quebrar isto em silêncio: a instrução apontar para um endereço ou campo que não existe em /novidades.json; deixar
// de dizer que o assistente não responde à questão; o botão não copiar nada.
const fs = require('fs'), path = require('path');
const ler = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const falhas = []; const ok = (c, m) => { if (!c) falhas.push(m); };
const h = ler('index.html'), N = require('../lib/publico-novidades');
const pedido = (h.match(/var ASSISTENTE_PEDIDO='([^']+)';/) || [])[1] || '', completa = (h.match(/var ASSISTENTE_COMPLETA='([^']+)';/) || [])[1] || '';
ok(/https:\/\/www\.endodirect\.com\.br\/novidades\.json /.test(pedido) && /"source": "\/novidades\.json"/.test(ler('vercel.json')), '🧨 a instrução aponta para o endereço público que existe');
const j = N.jsonNovidades({ qotd: { id: 'ig-1', at: Date.now() - 1000, stem: 'Enunciado', options: { A: 'Um', B: 'Dois' } } }, Date.now(), 'https://x');
ok(/siga o campo "instrucao_para_o_assistente"/.test(pedido) && !!j.instrucao_para_o_assistente, '🧨 a frase curta aponta para o campo que existe no JSON');
ok(completa === N.instrucaoAssistente('https://www.endodirect.com.br'), '🧨 a instrução mostrada no Perfil é igual à do /novidades.json');
['id', 'mensagem', 'imagem_url'].forEach((k) => ok(completa.includes('"' + k + '"') && k in j.questao_do_dia, '🧨 o campo "' + k + '" citado na instrução existe no JSON'));
ok(/sem responder à questão/.test(completa) && /não envie nada/.test(completa) && /8h \(horário de Brasília\)/.test(completa) && /se ela ainda não existir/.test(completa), 'a instrução traz horário, silêncio sem novidade, não responder à questão e não duplicar a rotina');
ok(/assistenteCardHTML\(\)/.test(h.slice(h.indexOf('function renderPerfil(){'))), '🧨 card no Perfil');
const bloco = h.slice(h.indexOf('var ASSISTENTE_PEDIDO='), h.indexOf('document.addEventListener', h.indexOf('var ASSISTENTE_PEDIDO=')));
const card = new Function('esc', bloco + ';return {html:assistenteCardHTML(),link:assistenteLink()};')((s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'));
ok(card.link === 'https://muse.ai/?prompt=' + encodeURIComponent(pedido) && card.html.includes('id="btn-pf-as-site" href="' + card.link), 'a segunda opção abre o Muse no navegador com a mensagem inteira');
ok(/<button type="button"[^>]*id="btn-pf-as">Conectar meu assistente<\/button>/.test(card.html) && /Ver a mensagem ou usar outro assistente/.test(card.html) && [pedido, completa].every((t) => card.html.includes(t.replace(/"/g, '&quot;'))), 'botão, link, frase e instrução completa no card');
// O toque: copia a instrução e o aviso fica; se o aparelho recusar a cópia, a mensagem abre para copiar à mão.
const ouv = h.slice(h.indexOf('function assistenteCopiado('), h.indexOf('\n});', h.indexOf('function assistenteCopiado(')) + 4);
const tp = h.slice(h.indexOf('function tpCopiar('), h.indexOf('\n}', h.indexOf('function tpCopiar(')) + 2);
async function toque(id, copia) {
  const r = { avisos: [], copiado: '' }, a = { hidden: true, textContent: '', classList: { toggle(c, v) { r.erro = v; } } }, d = { open: false }; let cb;
  const doc = { getElementById: (x) => (x === 'pf-as-ok' ? a : null), querySelector: () => d, addEventListener: (e, f) => { cb = f; }, createElement: () => { throw new Error('sem cópia'); } };
  const nav = { clipboard: { writeText: (t) => (copia ? (r.copiado = t, Promise.resolve()) : Promise.reject(new Error('não'))) } };
  new Function('document', 'navigator', 'notify', 'ASSISTENTE_PEDIDO', 'ASSISTENTE_COMPLETA', tp + ouv)(doc, nav, (m) => r.avisos.push(m), pedido, completa);
  cb({ target: { closest: (s) => s.split(',').includes('#' + id) } }); await new Promise((f) => setTimeout(f, 5));
  return Object.assign(r, { aviso: a.hidden ? '' : a.textContent, aberto: d.open });
}
(async () => {
const t1 = await toque('btn-pf-as', true), t2 = await toque('btn-pf-as', false), t3 = await toque('btn-pf-as-copia', true);
ok(t1.copiado === pedido && t1.aviso === 'Instrução copiada. Abra sua conversa com o Muse no WhatsApp, cole e envie. É uma vez só.' && !t1.erro && !t1.avisos.length, '🧨 o botão copia e o aviso fica na tela');
ok(t2.erro === true && t2.aberto && /não deixou copiar/.test(t2.aviso), '🧨 sem cópia: avisa e abre a mensagem, em vez de calar');
ok(t3.copiado === completa && t3.avisos.length === 1 && !t3.aviso, '"Copiar instrução completa" copia a instrução inteira e avisa');
ok(!/wa\.me/.test(card.html), '🧨 sem wa.me: o WhatsApp não mostra o Muse em "Enviar para"');
ok(/function tpCopiar\(txt,msg\)/.test(h) && /notify\(msg\|\|'Resumo copiado\.'/.test(h), 'a cópia do resumo do peso mantém o aviso dela');
if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('OK: card do assistente no Perfil');
})();
