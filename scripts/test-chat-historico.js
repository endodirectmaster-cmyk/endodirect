#!/usr/bin/env node
// HISTÓRICO DO CHAT (professor, 17/12/2026: "Deixar a opção do histórico", depois de uma aluna perguntar ao suporte se
// as pesquisas do chat ficavam salvas). As conversas ficam só no aparelho, por conta; "＋" começa outra e "🕘" abre a
// lista para reabrir, apagar uma ou apagar todas.
// 🧨 Os modos de quebrar isto em silêncio:
//  - a resposta que chega depois de o aluno trocar de conversa cair na conversa errada, ou sumir na próxima pergunta;
//  - a conversa de uma conta aparecer para outra conta no mesmo navegador;
//  - a pergunta feita com a lista aberta ser desenhada no meio da lista;
//  - o histórico ir para o servidor (lsSet/app_state) em vez de ficar só no aparelho;
//  - título com HTML entrar cru na lista.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(cond, msg, det) { if (!cond) falhas.push(msg + (det !== undefined ? ' [' + det + ']' : '')); }

// Marcação: os dois botões, nesta ordem, no fim da linha da caixa.
const painel = (html.match(/<div class="panel" id="panel-chat"[\s\S]*?\n    <\/div>\n/) || [''])[0];
ok(/id="btn-send-chat">Enviar →<\/button>\s*<button class="chat-ico-btn" id="btn-hist-chat" type="button" title="Conversas salvas" aria-label="Conversas salvas"><svg[^>]*>[\s\S]*?<\/svg><\/button>\s*<button class="chat-ico-btn" id="btn-clear-chat" type="button" title="Nova conversa \(a atual fica salva no histórico\)" aria-label="Nova conversa"><svg[^>]*>[\s\S]*?<\/svg><\/button>/.test(painel),
  '🧨 botões de histórico (relógio) e de nova conversa (+) ao lado do Enviar');
ok(/\.chat-ico-btn\{flex:0 0 auto;width:40px;height:40px;[^}]*border:1px solid var\(--bd2\)/.test(html), 'os dois botões com borda e 40 px (visíveis)');
ok(/getElementById\('btn-hist-chat'\)\.addEventListener\('click',function\(\)\{chatHistRender\(\);\}\)/.test(html)
  && /getElementById\('btn-clear-chat'\)\.addEventListener\('click',function\(\)\{chatNova\(\);\}\)/.test(html)
  && /getElementById\('chat-msgs'\)\.addEventListener\('click',chatHistClique\)/.test(html), 'botões e cliques da lista ligados');
ok(/if\(id==='chat'\)try\{chatConvGarantirDono\(\);\}catch\(e\)\{\}/.test(html), '🧨 ao abrir o Chat confere de quem é a conversa da tela');
ok(/#panel-chat \.chat-vendo-hist \.chat-sugg\{display:none\}/.test(html), 'sugestões somem com a lista aberta');

const i0 = html.indexOf('\n// ── CHAT ──\n');
const i1 = html.indexOf('\n// ── ADMIN (layout estilo Lexia) ──');
ok(i0 > 0 && i1 > i0, 'trecho do Chat antes do ADMIN');
const modulo = html.slice(i0, i1);
ok(!/lsSet\(|remoteState|saveState\(/.test(modulo.slice(modulo.indexOf('// ── HISTÓRICO DO CHAT'))), '🧨 o histórico não usa lsSet nem o estado sincronizado (fica só no aparelho)');

const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM(`<body><div class="panel" id="panel-chat"><div class="chat-wrap">
  <div class="chat-msgs" id="chat-msgs"><div class="chat-bubble ai"><div class="chat-name">Endodirect IA</div>Olá! Como posso ajudar?</div></div>
  <div class="chat-rodape"><div class="chat-sugg" id="chat-sugg"></div><textarea id="chat-input"></textarea></div>
</div></div></body>`, { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc });
const ctx = vm.createContext(dom.getInternalVMContext());
vm.runInContext(`
  var currentUser={id:'U1',role:'aluno'},confirma=true,pendentes=[],FERRAMENTA_PROFUNDO=1;
  (function(){var t=1797500000000;Date.now=function(){return t+=60000;};})();
  window.confirm=function(){return confirma;};
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function consumeTrial(){return true;}
  function groundSys(s){return s;}
  function ldHTML(){return '<span class="ld">…</span>';}
  function mdToHtml(md){return '<p>'+esc(md)+'</p>';}
  function callAI(){var f;var p=new Promise(function(r){f=r;});pendentes.push(f);return p;}
`, ctx);
vm.runInContext(modulo, ctx);
// a mesma ligação do init (fora do trecho do Chat)
vm.runInContext(`document.getElementById('chat-msgs').addEventListener('click',chatHistClique);`, ctx);
const run = (c) => vm.runInContext(c, ctx);
const tela = () => run(`document.getElementById('chat-msgs').textContent`);
const salvas = (uid) => JSON.parse(run(`localStorage.getItem('endodirect_chat_v1:${uid || 'u1'}')||'[]'`));
const responde = async (txt) => { run(`pendentes.shift()(${JSON.stringify(txt)})`); await new Promise((r) => setTimeout(r, 0)); };

(async () => {
  // 1. Lista vazia
  run('chatHistRender()');
  ok(/Nenhuma conversa salva ainda/.test(tela()), 'lista vazia avisa que não há conversa');
  ok(run(`document.querySelector('.chat-wrap').classList.contains('chat-vendo-hist')`), 'lista aberta marca a tela (esconde as sugestões)');
  run(`chatHistVoltar()`);
  ok(/Olá! Como posso ajudar\?/.test(tela()) && !run(`document.querySelector('.chat-wrap').classList.contains('chat-vendo-hist')`), 'voltar sem conversa mostra o início');

  // 2. Primeira conversa: a pergunta já fica salva; a resposta entra depois
  run(`sendChat('Pergunta A sobre TSH')`);
  let s = salvas();
  ok(s.length === 1 && s[0].msgs.length === 1 && s[0].titulo === 'Pergunta A sobre TSH', 'a pergunta fica salva antes da resposta', JSON.stringify(s));
  await responde('Resposta A');
  s = salvas();
  ok(s.length === 1 && s[0].msgs.length === 2 && s[0].msgs[1].content === 'Resposta A', 'a resposta entra na conversa');
  const idA = s[0].id;

  // 3. Nova conversa
  run('chatNova()');
  ok(/Olá! Como posso ajudar\?/.test(tela()) && !/Pergunta A/.test(tela()), '"＋" limpa a tela');
  ok(salvas().length === 1, 'a conversa anterior continua salva');
  run(`sendChat('Pergunta B')`); await responde('Resposta B');
  s = salvas();
  ok(s.length === 2, 'duas conversas salvas');

  // 4. Lista: mais recente primeiro, contagem e a atual marcada
  run('chatHistRender()');
  const titulos = run(`Array.from(document.querySelectorAll('.chat-hist-abrir b')).map(function(b){return b.textContent;}).join('|')`);
  ok(titulos === 'Pergunta B|Pergunta A sobre TSH', 'mais recente primeiro', titulos);
  ok(/1 pergunta(?!s)/.test(tela()), 'contagem no singular');
  ok(run(`document.querySelectorAll('.chat-hist-item.atual').length`) === 1, 'a conversa atual vem marcada');

  // 5. Reabrir A e continuar nela
  run(`document.querySelector('[data-chat-abrir="${idA}"]').click()`);
  ok(/Pergunta A sobre TSH/.test(tela()) && /Resposta A/.test(tela()) && !/Pergunta B/.test(tela()), 'abrir mostra a conversa A');
  ok(run('chatConvId') === idA && run('chatHistory.length') === 2, 'abrir retoma a conversa A');
  run(`sendChat('Pergunta A2')`); await responde('Resposta A2');
  s = salvas();
  const A = s.find((c) => c.id === idA);
  ok(s.length === 2 && A && A.msgs.length === 4 && s[0].id === idA, 'continuar em A grava em A e a põe no topo');

  // 6. 🧨 Resposta que chega depois de trocar de conversa
  run('chatNova()');
  run(`sendChat('Pergunta C')`);
  const idC = run('chatConvId');
  const idB = salvas().find((c) => c.titulo === 'Pergunta B').id;
  run(`chatConvAbrir('${idB}')`);
  await responde('Resposta C');
  ok(salvas().find((c) => c.id === idC).msgs.length === 2, '🧨 a resposta de C entra em C mesmo com B aberta');
  ok(salvas().find((c) => c.id === idB).msgs.length === 2 && !/Resposta C/.test(tela()), '🧨 B não recebe a resposta de C');
  run(`chatConvAbrir('${idC}')`);
  ok(/Resposta C/.test(tela()), 'reabrir C mostra a resposta que chegou');

  // 7. 🧨 Saiu para a lista e voltou antes da resposta: a resposta aparece e não se perde na próxima pergunta
  run('chatNova()');
  run(`sendChat('Pergunta D')`);
  const idD = run('chatConvId');
  run('chatHistRender()'); run('chatHistVoltar()');
  await responde('Resposta D');
  ok(/Resposta D/.test(tela()), '🧨 voltou à conversa: a resposta aparece');
  run(`sendChat('Pergunta D2')`); await responde('Resposta D2');
  const D = salvas().find((c) => c.id === idD);
  ok(D && D.msgs.map((m) => m.content).join('|') === 'Pergunta D|Resposta D|Pergunta D2|Resposta D2', '🧨 a resposta D não some na pergunta seguinte', D && JSON.stringify(D.msgs));

  // 8. 🧨 Pergunta feita com a lista aberta volta antes para a conversa
  run('chatHistRender()');
  run(`sendChat('Pergunta D3')`);
  ok(!run(`document.querySelector('.chat-hist')`) && /Pergunta D3/.test(tela()) && /Resposta D2/.test(tela()), '🧨 pergunta com a lista aberta vai para a conversa, fora da lista');
  await responde('Resposta D3');

  // 9. Título com HTML sai escapado
  run('chatNova()');
  run(`sendChat('<img src=x onerror=alert(1)> dose?')`); await responde('ok');
  run('chatHistRender()');
  ok(!run(`document.querySelector('.chat-hist img')`) && /&lt;img/.test(run(`document.querySelector('.chat-hist').innerHTML`)), '🧨 título com HTML sai escapado');

  // 10. Apagar uma (com confirmação) e apagar tudo
  const antes = salvas().length;
  run('confirma=false');
  run(`document.querySelector('[data-chat-apagar="${idB}"]').click()`);
  ok(salvas().length === antes, 'sem confirmar, nada sai');
  run('confirma=true');
  run(`document.querySelector('[data-chat-apagar="${idB}"]').click()`);
  ok(salvas().length === antes - 1 && !salvas().some((c) => c.id === idB), 'apagar uma conversa');
  run(`document.querySelector('[data-chat-apagar-tudo]').click()`);
  ok(salvas().length === 0 && /Nenhuma conversa salva ainda/.test(tela()), 'apagar todo o histórico');

  // 11. 🧨 Outra conta no mesmo navegador
  run(`sendChat('Pergunta da conta 1')`); await responde('Resposta 1');
  run(`currentUser={id:'u2',role:'aluno'}`);
  run('chatConvGarantirDono()');
  ok(!/Pergunta da conta 1/.test(tela()) && run('chatHistory.length') === 0, '🧨 a conversa da conta anterior sai da tela');
  run('chatHistRender()');
  ok(/Nenhuma conversa salva ainda/.test(tela()), '🧨 a outra conta não vê o histórico da primeira');
  ok(salvas('u1').length === 1, 'o histórico da primeira conta segue no aparelho');
  run(`currentUser=null`);
  ok(run(`chatConvSalvar([{role:'user',content:'x'}],null)`) === null && run(`chatConvLer().length`) === 0, 'sem conta logada não grava');

  // 12. Limite de conversas e cota
  run(`currentUser={id:'u3'}`);
  run(`for(var i=0;i<35;i++)chatConvSalvar([{role:'user',content:'q'+i}],null)`);
  s = salvas('u3');
  ok(s.length === 30 && s[0].titulo === 'q34' && !s.some((c) => c.titulo === 'q4'), 'guarda as 30 mais recentes', s.length);
  run(`CHAT_CONV_MAX_CHARS=2000`);
  run(`chatConvSalvar([{role:'user',content:'grande'},{role:'assistant',content:new Array(400).join('a')}],null)`);
  s = salvas('u3');
  ok(JSON.stringify(s).length <= 2000 && s[0].titulo === 'grande', 'cota estourada: saem as mais antigas e a nova fica', JSON.stringify(s).length);

  if (falhas.length) { console.log('✗ Histórico do chat: ' + falhas.length + ' falha(s)\n  - ' + falhas.join('\n  - ')); process.exit(1); }
  console.log('✓ Histórico do chat: salva no aparelho por conta, reabre, continua, apaga, resposta na conversa certa');
})().catch((e) => { console.log('✗ Histórico do chat: erro ' + (e && e.stack || e)); process.exit(1); });
