#!/usr/bin/env node
// PROPOSTAS 13, 14 E 16 DA REVISÃO DE FORMATAÇÃO + FEEDBACK FORA DO TOPO (professor, 17/11/2026: "Concordo com tudo").
// 🧨 Os modos de quebrar isto em silêncio:
//  - a caixa do Chat voltar ao topo no celular (resto da tela vazio) ou deixar de ficar presa embaixo;
//  - o Chat parar de rolar até a resposta no celular (quem rola lá é a página, não a caixa);
//  - as escolhas voltarem a bolinhas pequenas, ou os rádios sumirem (o JS lê :checked);
//  - o botão de Feedback voltar ao topo, ou sumir de vez (fica no menu e no Perfil; o convite automático segue).
'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
function corpo(nome) {
  const ini = html.indexOf('\nfunction ' + nome + '(');
  if (ini < 0) { ok('achei function ' + nome, false); return ''; }
  return html.slice(ini + 1, html.indexOf('\n}', ini) + 2);
}
// 13. Chat
const chat = (html.match(/<div class="panel" id="panel-chat"[\s\S]*?\n    <\/div>\n/) || [''])[0];
ok('🧨 conversa primeiro; sugestões e caixa juntas embaixo', /<div class="chat-msgs" id="chat-msgs">[\s\S]*<div class="chat-rodape">\s*(<!--[\s\S]*?-->\s*)?<div class="chat-sugg" id="chat-sugg">[\s\S]*<div class="chat-input-row">[\s\S]*id="btn-clear-chat"[\s\S]*<\/div>\s*<\/div>\s*<\/div>\s*<\/div>/.test(chat) && chat.indexOf('chat-msgs') < chat.indexOf('chat-sugg'));
ok('🧨 no celular a caixa fica presa embaixo e a conversa ocupa a tela', /#panel-chat\{overflow:visible!important\}/.test(html) && /#panel-chat \.chat-wrap\{height:auto;min-height:calc\(100dvh - 58px - env\(safe-area-inset-top,0px\)\)/.test(html) && /#panel-chat \.chat-rodape\{position:sticky;bottom:0;/.test(html));
ok('no celular, sugestões somem depois da 1ª pergunta e voltam ao limpar', /#panel-chat \.chat-em-conversa \.chat-sugg\{display:none\}/.test(html) && /classList\.toggle\('chat-em-conversa'/.test(corpo('appendMsg')) && /_cw\.classList\.remove\('chat-em-conversa'\)/.test(html));
// 08/12/2026, o professor com print do painel dele: "Chat do professor — pode levar". As MESMAS
// perguntas de exemplo nos dois chats. 🧨 O jeito silencioso de quebrar isto é editar a lista de um
// lado só, por isso o teste compara as quatro perguntas do HTML do aluno com CHAT_SUGESTOES.
const perguntasAluno = (chat.match(/<button class="chat-sugg-btn">([^<]+)<\/button>/g) || [])
  .map((b) => b.replace(/<[^>]+>/g, ''));
const listaProf = (html.match(/\nvar CHAT_SUGESTOES=\[([^\n]*?)\];/) || [, ''])[1]
  .split(/','/).map((x) => x.replace(/^'|'$/g, ''));
ok('🧨 as perguntas de exemplo do aluno e as do professor são as mesmas',
  perguntasAluno.length === 4 && listaProf.length === 4 && perguntasAluno.every((q, i) => q === listaProf[i]),
  JSON.stringify([perguntasAluno, listaProf]));
ok('o Chat do professor mostra as sugestões acima da caixa e some ao começar a conversa',
  /\+chatSuggHTML\('adm-chat-sugg'\)\n\s*\+'<div style="padding:\.7rem 1rem;border-top/.test(html)
    && /sg\.style\.display='none';sendAdmChat\(\);/.test(html));
ok('🧨 rolar até o fim rola também a página no celular', /window\.scrollTo\(0,document\.documentElement\.scrollHeight\)/.test(corpo('chatRolarFim')) && /chatRolarFim\(\);/.test(corpo('appendMsg')) && /chatRolarFim\(\);\n  \}\)\.catch\(/.test(corpo('sendChat')));
// 14. Escolhas
// 30/11/2026 (professor, com print: "Botões de simulado cronometrado e OSCE, caso clínico, ainda muito grandes"):
// Simulado e OSCE com a versão compacta (seg-comp), do tamanho do texto; o Plano de estudo segue com os grandes.
// 06/12/2026: os botões do Cronograma ficaram menores (professor: "Diminua um pouco o tamanho dos botões aqui no
// cronograma semanal") — seguem sendo um radiogroup de três botões, agora no tamanho compacto (.seg-comp).
ok('🧨 grupo "Preferência de horário" em botões, no tamanho compacto', html.indexOf('<div class="seg seg-comp" role="radiogroup" aria-label="Preferência de horário">') > 0);
// 01/12/2026: a "Fonte das questões" (IA/Provas/Misto) do Simulado saiu; no lugar, "Tipo de questão" (Objetivas/
// Discursivas/Ambas), também compacto.
// 23/12/2026: o "Modo de resposta" do OSCE saiu (casos mistos; ver test-osce-banco.js).
['Tipo de questão'].forEach((r) => ok('🧨 grupo "' + r + '" em botões compactos', html.indexOf('<div class="seg seg-comp" role="radiogroup" aria-label="' + r + '">') > 0));
ok('botões compactos: altura 32 px e largura do texto', /\.seg\.seg-comp>label\{flex:0 0 auto;min-height:32px/.test(html));
ok('Simulado sem "Cronometrado" no título', /<h1>Simulado<\/h1>/.test(html) && !/<h1>Simulado Cronometrado<\/h1>/.test(html));
['crono-sess', 'sf-tipo'].forEach((n) => ok('rádios de ' + n + ' seguem no HTML (o JS lê :checked)', (html.match(new RegExp('<input type="radio" name="' + n + '"', 'g')) || []).length >= 2));
ok('🧨 botão de 44 px, rádio escondido mas presente, marcado em azul, travado sem cursor', /\.seg>label\{[^}]*min-height:44px/.test(html) && /\.seg>label input\[type=radio\]\{position:absolute;opacity:0;/.test(html) && /\.seg>label:has\(input:checked\)\{background:var\(--blue\)/.test(html) && /\.seg>label:has\(input:disabled\)\{cursor:not-allowed\}/.test(html));
ok('Simulado sem a Fonte (IA/Provas/Misto) e sem a trava dela na degustação (01/12/2026)', !/name="sf-fonte"/.test(html) && !/function applyDegLocks\(/.test(html));
// 16. Feedback
ok('🧨 sem botão de Feedback no topo', !/id="btn-feedback-cta"/.test(html));
ok('🧨 "Feedback" no menu (rodapé, ao lado do Suporte; menu lateral novo de 29/11/2026), abrindo o formulário', /<button class="sb-item" data-p="support">[\s\S]*?<\/button>\n\s*<button class="sb-item" id="sb-feedback" type="button"><svg class="sb-ic"[^>]*>[\s\S]*?<\/svg><span class="sb-tx">Feedback<\/span><\/button>/.test(html) && /getElementById\('sb-feedback'\);if\(_sbfb\)_sbfb\.addEventListener\('click',function\(\)\{document\.body\.classList\.remove\('mobile-nav-open'\);openFeedback\(\);\}\)/.test(html));
ok('"Sua opinião" no Perfil, ligado no wirePerfil', /pfItem\('opiniao','💬','Sua opinião',opiniaoCard\)/.test(html) && /id="perfil-feedback"/.test(html) && /getElementById\('perfil-feedback'\);if\(_pfb\)_pfb\.addEventListener\('click',openFeedback\)/.test(corpo('wirePerfil')));
ok('o convite automático de feedback segue', /maybeAskFeedback\(\);/.test(html) && /function maybeAskFeedback\(\)/.test(html));
if (bad) { console.log('✗ Chat, escolhas e feedback: ' + bad + ' falha(s)'); process.exit(1); }
console.log('✓ Chat com a caixa embaixo no celular, escolhas em botões grandes, Feedback no menu e no Perfil (fora do topo)');
