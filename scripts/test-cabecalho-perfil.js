// Regressão: canto do topo novo do painel do aluno (01/12/2026; o professor aprovou montar a prévia). Antes: botão azul
// "🤖 Chat IA", selo amarelo "Gold" solto, nome com "Médico(a) Residente" embaixo e um quadrado escuro com a inicial.
// Agora:
//  1. o perfil num bloco só: avatar REDONDO com as INICIAIS e um anel na cor do plano (dourado no Gold, prateado no
//     Standard, neutro na degustação e enquanto a lista de acessos não chega), "Gold · Médico(a) Residente" embaixo do
//     nome e um menu (Meu perfil, Meu plano, Suporte, Tema, Sair) ligado às MESMAS ações de antes; acessível: botão com
//     aria-expanded, Esc e clique fora fecham, foco visível;
//  2. o Chat IA discreto (borda azul e faísca em SVG, sem emoji; no celular só o ícone), abrindo o mesmo Chat IA;
//  3. o sininho entre os dois, com o que entrou desde a última visita, das MESMAS fontes do Dashboard (a marca de
//     acervoRefVisita, os artigos do Mural, o Mural de avisos com videoaulas, aulas da EMC e podcasts, e os Resumos e
//     Diretrizes novos), um painel com tipo, título, data e link de cada item, e "Nada novo desde a sua última visita".
// O painel do professor tem o mesmo bloco, sem plano, sem sininho e sem Chat IA (não existiam no topo dele).
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const falhas = [];
function ok(c, m) { if (!c) falhas.push(m); }
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}
// Uma declaração `var X=...;` de várias linhas (até o `;` que fecha no nível zero).
function decl(inicio) {
  const i = html.indexOf('\n' + inicio);
  if (i < 0) throw new Error('declaração não encontrada: ' + inicio);
  let d = 0, aspas = '';
  for (let j = i + 1; j < html.length; j++) {
    const ch = html[j];
    if (aspas) { if (ch === '\\') { j++; continue; } if (ch === aspas) aspas = ''; continue; }
    if (ch === "'" || ch === '"') { aspas = ch; continue; }
    if (ch === '{' || ch === '[' || ch === '(') d++;
    else if (ch === '}' || ch === ']' || ch === ')') d--;
    else if (ch === ';' && !d) return html.slice(i + 1, j + 1);
  }
  throw new Error('não fechou ' + inicio);
}

// ── (1) Marcação do topo do aluno ─────────────────────────────────────────────────────────────────────────────
const iTop = html.indexOf('<div class="tb-right">');
const top = html.slice(iTop, html.indexOf('<div class="mobile-nav-backdrop"', iTop));
ok(iTop > 0, 'achei o canto do topo do aluno');
ok(!/🤖/.test(top) && !/id="tb-plan"/.test(html), '🧨 sem o "🤖 Chat IA" e sem o selo amarelo solto (#tb-plan)');
const iChat = top.indexOf('id="btn-chat-cta"'), iSino = top.indexOf('id="tb-sino"'), iPerfil = top.indexOf('id="tb-user-btn"');
ok(iChat > 0 && iSino > iChat && iPerfil > iSino, '🧨 ordem: Chat IA, sininho, perfil');
ok(/<button class="tb-chat" id="btn-chat-cta" type="button"[^>]*><svg class="tb-ic"[^>]*aria-hidden="true">[\s\S]*?<\/svg><span>Chat IA<\/span><\/button>/.test(top), 'Chat IA: botão com a faísca em SVG e o texto num <span> (some no celular)');
ok(/<button class="tb-sino" id="tb-sino" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="tb-sino-pop"/.test(top) && /id="tb-sino-n" style="display:none"/.test(top) && /id="tb-sino-pop" role="dialog"/.test(top), 'sininho: botão acessível, número escondido e painel suspenso');
ok(/<button class="tb-perfil" id="tb-user-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="user-menu"/.test(top), '🧨 perfil é UM botão (aria-haspopup, aria-expanded, aria-controls)');
ok(/<span class="tb-av" id="tb-av" data-plano=""><span class="tb-avatar" id="tb-avatar">/.test(top), 'avatar dentro do anel do plano');
ok(/<span class="tb-uplano" id="tb-uplano" style="display:none"><\/span><span id="tb-usub">/.test(top), 'linha de baixo: plano antes do perfil ("Gold · Médico(a) Residente")');
ok(/<span class="tb-selo" id="tb-selo" style="display:none"/.test(top), 'o selo de embaixador continua na linha de baixo');
const menuAl = top.slice(top.indexOf('id="user-menu"'));
const umAl = [...menuAl.matchAll(/data-um="([a-z]+)"/g)].map((m) => m[1]).join(',');
ok(umAl === 'perfil,plano,suporte,tema,sair', '🧨 menu do aluno: Meu perfil, Meu plano, Suporte, Tema, Sair (' + umAl + ')');
ok(/role="menu"/.test(menuAl) && /class="um-it so-site" type="button" role="menuitem" data-um="plano"/.test(menuAl), '"Meu plano" some no app das lojas (so-site), como os outros caminhos para a tela de planos');
ok(/role="menuitemcheckbox" aria-checked="false" data-um="tema"/.test(menuAl), 'Tema é um interruptor (menuitemcheckbox)');
ok(/data-um="sair" id="btn-logout"/.test(menuAl), 'Sair mantém o id de sempre');
const iconesMenu = [...menuAl.matchAll(/<button class="um-it[^"]*"[^>]*>([\s\S]*?)<\/button>/g)];
ok(iconesMenu.length === 5 && iconesMenu.every((m) => /^<svg class="tb-ic" viewBox="0 0 24 24" aria-hidden="true">/.test(m[1])), 'todo item do menu tem ícone de traço (sem emoji)');

// ── (2) Topo do professor ─────────────────────────────────────────────────────────────────────────────────────
const iAdm = html.indexOf('<div class="adm-topbar">');
const adm = html.slice(iAdm, html.indexOf('id="adm-main"', iAdm));
ok(/<button class="tb-perfil" id="adm-user-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="adm-user-menu"/.test(adm) && /<span class="tb-av" data-plano=""><span class="tb-avatar" id="adm-uavatar">/.test(adm), '🧨 professor: o mesmo bloco de perfil');
const umAdm = [...adm.matchAll(/data-um="([a-z]+)"/g)].map((m) => m[1]).join(',');
ok(umAdm === 'perfil,suporte,tema,sair', 'professor: Meu perfil, Suporte, Tema, Sair, sem plano (' + umAdm + ')');
ok(!/tb-sino|tb-chat|tb-uplano/.test(adm), 'professor: sem sininho, sem Chat IA e sem plano no topo');
ok(/data-um="sair" id="adm-logout-top"/.test(adm), 'professor: Sair mantém o id de sempre');

// ── (3) CSS: anel, celular, foco visível e as variáveis dos temas ────────────────────────────────────────────
const iCss = html.indexOf('/* CANTO DO TOPO NOVO');
const css = html.slice(iCss, html.indexOf('</style>', iCss));
ok(iCss > 0, 'achei o CSS do canto do topo');
ok(/\.tb-av\[data-plano="gold"\]\{--anel:linear-gradient/.test(css) && /\.tb-av\[data-plano="standard"\]\{--anel:linear-gradient/.test(css) && /\.tb-av\{--anel:var\(--bd2\)/.test(css), '🧨 anel dourado no Gold, prateado no Standard, neutro sem plano');
ok(/\.tb-perfil \.tb-avatar\{width:100%;height:100%;border-radius:50%/.test(css), 'avatar redondo');
ok(/@media \(max-width:820px\)\{\s*\.tb-ident,\.tb-chev\{display:none\}/.test(css), 'celular: o nome vira só o avatar');
ok(/@media \(max-width:560px\)\{[\s\S]*?\.tb-chat span\{display:none\}/.test(css), 'celular: Chat IA só com o ícone');
ok(/\.tb-sino-pop\{position:fixed;[^}]*left:12px;right:12px/.test(css), 'celular: o painel do sino cabe na tela (sem rolagem lateral)');
ok(/\.tb-chat:focus-visible,[^{]*\.tb-sino:focus-visible,[^{]*\.tb-perfil:focus-visible,[^{]*\.um-it:focus-visible,[^{]*\.tb-sino-it:focus-visible\{outline:2px solid/.test(css), 'foco visível em todos os botões novos');
const semVar = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/(?:^|[;{])(?:color|background):#[0-9a-f]{3,6}/gi) || [];
ok(semVar.every((m) => /#fff$/i.test(m) || /#e5484d$/i.test(m)), 'cores pelas variáveis dos temas (só branco e o vermelho do contador do Suporte fixos): ' + semVar.join(' '));

// ── (4) Ganchos no código ─────────────────────────────────────────────────────────────────────────────────────
ok(/document\.getElementById\('tb-avatar'\)\.textContent=iniciaisDe\(u\.name\);/.test(corpo('startApp')), 'login: o avatar recebe as iniciais');
ok(/av\.textContent=iniciaisDe\(nome\|\|'A'\)/.test(corpo('refreshAdminIdentity')), 'professor: as iniciais também');
ok(/try\{tbPopFechar\(false\);\}catch\(e\)\{\}/.test(corpo('doLogout')), 'sair fecha o menu aberto');
ok(/try\{tbTopoIniciar\(\);\}catch\(e\)\{\}/.test(html) && !/getElementById\('tb-user-btn'\)\.addEventListener/.test(html), 'o topo é ligado por tbTopoIniciar (sem o clique antigo do menu)');
ok(/getElementById\('btn-chat-cta'\)\.addEventListener\('click',function\(\)\{if\(document\.body\.classList\.contains\('aj-existe'\)\)ajAbre\(true\);else goPanel\('chat'\);\}\)/.test(html), 'o botão do topo abre o Tito; sem o mascote, o Chat IA de sempre');
ok(/try\{sinoAgendar\(\);\}catch\(e\)\{\}/.test(corpo('refreshDash')) && /try\{sinoAgendar\(\);\}catch\(e\)\{\}/.test(corpo('renderDashAvisos')) && /try\{sinoAgendar\(\);\}catch\(e\)\{\}/.test(corpo('renderDashDestaques')) && /try\{sinoAgendar\(\);\}catch\(e\)\{\}/.test(corpo('updatePlanBadge')), '🧨 o sino se atualiza junto com o Dashboard (dados, avisos, artigos e acesso)');
ok(/var label=k\?labels\[k\]:\(acessosPendentes\(\)\?'…':'Degustação'\);/.test(corpo('updatePlanBadge')), 'pendente continua "…", não "Degustação"');
ok(/acervoRefVisita\(\)/.test(corpo('sinoLista')) && /avisosDoMural\(agora\)/.test(corpo('sinoLista')) && /muralVisivelAoAluno\(a\)/.test(corpo('sinoLista')) && /acervoEhNovo\(d,ref\)/.test(corpo('sinoLista')), '🧨 o sino lê as MESMAS fontes do Dashboard');
const cache = Number((fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8').match(/var CACHE = 'endodirect-v(\d+)';/) || [])[1]);
ok(cache >= 559, 'sw.js com o cache novo (index.html mudou): v' + cache);
ok(!/Clarity/.test(html), 'sem "Clarity" no index.html');

// ── (5) Comportamento num DOM simulado ───────────────────────────────────────────────────────────────────────
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<!doctype html><html data-theme="light"><body><div class="topbar">' + top + '</div><div id="panel-adm">' + adm + '</div></body></html>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window, doc = w.document;
// O jsdom não desenha: "visível" = nenhum ancestral com display:none (é o que o menu usa para pular itens escondidos).
w.eval(`HTMLElement.prototype.getClientRects=function(){for(var e=this;e&&e.style;e=e.parentElement){if(e.style.display==='none'||(e.classList.contains('so-site')&&document.documentElement.classList.contains('app-loja')))return [];}return [1];};`);
w.eval(`
  var LOG=[],TEMA='light',currentUser=null,userAcessos=[],PENDENTE=false,PODE={};
  var DB={acervoVisto:0},remoteStateLoaded=true;
  function lsSet(){} function queueRemoteStateSave(){}
  function goPanel(id){LOG.push('goPanel:'+id);} function renderAdmSec(s){LOG.push('adm:'+s);} function closeAdminNav(){}
  function showAssineScreen(e,o){LOG.push('planos:'+JSON.stringify(o));} function confirmLogout(){LOG.push('sair');}
  function currentTheme(){return TEMA;} function setTheme(t){TEMA=t;document.documentElement.setAttribute('data-theme',t);LOG.push('tema:'+t);}
  function isAdminUser(){return !!(currentUser&&currentUser.role==='admin');}
  function isDegustacao(){return !!(currentUser&&currentUser.role==='aluno'&&!userAcessos.length);}
  function acessosPendentes(){return PENDENTE;}
  function canSeePanel(id){return PODE[id]!==false;}
  // 08/12/2026: as abas Capítulos e Artigos da ferramenta Áreas têm portão próprio (o painel é
  // aberto). Aqui ele acompanha o mesmo PODE do painel 'resu', que o teste já manipula.
  function podeVerCapitulos(){return PODE.resu!==false;}
  function currentPlanKey(){if(userAcessos.indexOf('plano:gold')>=0)return 'gold';if(userAcessos.indexOf('plano:standard')>=0)return 'standard';return '';}
  function muralDisplayType(a){return a.tipo||'';} function muralCardSituacao(a){return a.semCard?'falta':'ok';}
  function muralAbrir(k){LOG.push('artigo:'+k);} function avisoAbrir(a){LOG.push('aviso:'+a.tipo+':'+a.titulo);}
  var admAvisos=[],avisosAlunos=[],congressosMural=[],podcasts=[],admCursos=[],diretrizes=[],sharedMM=[],fcShared=[];
  function congressoParaMural(){return null;}
  function setText(id,v){var e=document.getElementById(id);if(e)e.textContent=v;}
`);
[decl('var MURAL_RESUMO_PENDENTE_DESDE='), decl('var MURAL_TIPOS_RETIRADOS='), decl('var acervoVistoRef='), decl('var AVISOS_AUTO_DIAS='), decl('var AVISO_TIPOS='), decl('var ACERVO_NOVO_DIAS='), decl('var EMC_SLUG=')].forEach((s) => w.eval(s));
['esc', 'nBR', 'hojeBR', 'muralResumoPendente', 'muralTipoRetirado', 'muralVisivelAoAluno', 'muralTitulo', 'avisoKeyStr', 'avisoLinkSeguro', 'avisoEhPraMim', 'avisosDoMural', 'acervoRefVisita', 'acervoEhNovo',
  'dirTipoOf', 'dirIsRascunho', 'dirTemaOf', 'dirSoNosResumos', 'estSubDe', 'updatePlanBadge',
  'iniciaisDe', 'tbPopFechar', 'tbPopLigar', 'tbMenuItens', 'tbMenuTeclas', 'tbTemaSync', 'tbMenuAcao', 'tbMenuCabSync', 'tbMenuLigar',
  'sinoAbrirCapitulo', 'sinoAbrirArtigo', 'sinoLista', 'sinoNaoLidos', 'sinoAtualizar', 'sinoAgendar', 'sinoRender', 'sinoMarcarLido', 'tbTopoIniciar'].forEach((n) => w.eval(corpo(n)));
['var tbPopAberto=null;', decl('var SINO_MAX='), decl('var SINO_ICO='), decl('var SINO_COR=')].forEach((s) => w.eval(s));
w.eval('tbTopoIniciar();');
const $ = (id) => doc.getElementById(id);
const clique = (el, detalhe) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: detalhe === undefined ? 1 : detalhe }));
const tecla = (el, key) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true }));
const LOG = () => w.eval('LOG.splice(0)');

// iniciais
ok(w.eval('iniciaisDe("Aluno Premium")') === 'AP' && w.eval('iniciaisDe("maria da silva")') === 'MS' && w.eval('iniciaisDe("Administrador")') === 'A' && w.eval('iniciaisDe("  ")') === '?', '🧨 iniciais: primeiro e último nome, sem "da/de/do"');

// plano → anel e linha de baixo
w.eval(`currentUser={role:'aluno',name:'Aluno Premium'};userAcessos=['plano','plano:gold'];updatePlanBadge();`);
ok($('tb-av').getAttribute('data-plano') === 'gold' && $('tb-uplano').textContent === 'Gold' && $('tb-uplano').style.display === '' && $('tb-usub-linha').classList.contains('com-plano') && $('um-plano').textContent === 'Gold', '🧨 Gold: anel dourado e "Gold" antes do perfil e no "Meu plano"');
w.eval(`userAcessos=['plano','plano:standard'];updatePlanBadge();`);
ok($('tb-av').getAttribute('data-plano') === 'standard' && $('tb-uplano').textContent === 'Standard', 'Standard: anel prateado');
w.eval(`userAcessos=[];updatePlanBadge();`);
ok($('tb-av').getAttribute('data-plano') === '' && $('tb-uplano').textContent === 'Degustação', 'degustação: anel neutro e "Degustação"');
w.eval(`PENDENTE=true;updatePlanBadge();PENDENTE=false;`);
ok($('tb-av').getAttribute('data-plano') === '' && $('tb-uplano').style.display === 'none' && !$('tb-usub-linha').classList.contains('com-plano'), 'acessos pendentes: anel neutro e nenhum nome de plano');
w.eval(`userAcessos=['plano','plano:gold'];updatePlanBadge();`);

// menu da conta
const btn = $('tb-user-btn'), menu = $('user-menu');
$('tb-usub').textContent = 'Médico(a) Residente';
clique(btn);
ok(menu.style.display === 'block' && btn.getAttribute('aria-expanded') === 'true', '🧨 clique abre o menu e aria-expanded=true');
ok($('um-sub').textContent === 'Gold · Médico(a) Residente', 'cabeçalho do menu repete "Gold · Médico(a) Residente" (no celular o nome sai do topo): ' + $('um-sub').textContent);
clique(doc.body);
ok(menu.style.display === 'none' && btn.getAttribute('aria-expanded') === 'false', '🧨 clique fora fecha');
clique(btn, 0);
ok(doc.activeElement && doc.activeElement.getAttribute('data-um') === 'perfil', 'pelo teclado (Enter/espaço) o foco entra no primeiro item');
tecla(menu, 'ArrowDown'); ok(doc.activeElement.getAttribute('data-um') === 'plano', 'seta para baixo anda pelos itens');
tecla(menu, 'ArrowUp'); tecla(menu, 'ArrowUp'); ok(doc.activeElement.getAttribute('data-um') === 'sair', 'seta para cima dá a volta');
tecla(doc, 'Escape');
ok(menu.style.display === 'none' && doc.activeElement === btn, '🧨 Esc fecha e devolve o foco ao botão');
w.document.documentElement.classList.add('app-loja'); clique(btn, 0); tecla(menu, 'ArrowDown');
ok(doc.activeElement.getAttribute('data-um') === 'suporte', 'no app das lojas o "Meu plano" escondido fica fora da navegação');
tecla(doc, 'Escape'); w.document.documentElement.classList.remove('app-loja');
LOG();
clique(btn); clique(menu.querySelector('[data-um="tema"]'));
ok(w.eval('TEMA') === 'dark' && menu.style.display === 'block' && menu.querySelector('[data-um="tema"]').getAttribute('aria-checked') === 'true', '🧨 Tema troca pelo mesmo setTheme do Perfil e o menu fica aberto');
const acoes = [['perfil', 'goPanel:perfil'], ['suporte', 'goPanel:support'], ['plano', 'planos:{"upgrade":true}'], ['sair', 'sair']];
acoes.forEach(([q, esperado]) => {
  LOG(); if (menu.style.display !== 'block') clique(btn);
  clique(menu.querySelector('[data-um="' + q + '"]'));
  const log = LOG();
  ok(log.join() === esperado && menu.style.display === 'none', '🧨 ' + q + ' → ' + esperado + ' (veio ' + log.join() + ') e fecha o menu');
});
// professor
w.eval(`currentUser={role:'admin',name:'Professor'};`);
const abtn = $('adm-user-btn'), amenu = $('adm-user-menu');
[['perfil', 'adm:perfil'], ['suporte', 'adm:suporte'], ['sair', 'sair']].forEach(([q, esperado]) => {
  LOG(); clique(abtn); clique(amenu.querySelector('[data-um="' + q + '"]'));
  ok(LOG().join() === esperado, 'professor: ' + q + ' → ' + esperado);
});
clique(abtn); clique(btn);
ok(amenu.style.display === 'none' && menu.style.display === 'block', 'um menu aberto por vez');
tecla(doc, 'Escape');
w.eval(`sinoAtualizar();`);
ok($('tb-sino-wrap').style.display === 'none', 'professor: sem sininho');

// sininho: as mesmas fontes do Dashboard, desde a última visita
const agora = Date.now(), H = 3600000, D = 86400000;
w.eval(`currentUser={role:'aluno',name:'Aluno Premium'};acervoVistoRef=null;DB.acervoVisto=${agora - 2 * D};
  admAvisos=[
    {titulo:'A1',titulo_pt:'Artigo novo',tipo:'Ensaio Clínico',fonte:'NEJM',at:${agora - H},sourceId:'manual:a1'},
    {titulo:'A2',tipo:'Perspectiva Clínica',at:${agora - 2 * H},sourceId:'manual:a2'},
    {titulo:'A3',tipo:'Ensaio Clínico',at:${agora - 3 * H},sourceId:'manual:a3',semCard:true},
    {titulo:'A4',tipo:'Ensaio Clínico',at:${agora - 3 * D},sourceId:'manual:a4'}];
  podcasts=[{title:'Pod novo',area:'Diabetes',at:${agora - 5 * H}},{title:'Pod velho',at:${agora - 9 * D}}];
  diretrizes=[
    {sub:'Tireoide',tema:'Nódulo',privado:true,tipo:'capitulo',at:${agora - 40 * D},videos:[{titulo:'V1',src:'s1',at:${agora - 26 * H}},{titulo:'V2',src:'s2',at:${agora - 26 * H}}]},
    {sub:'Adrenal',tema:'Feocromocitoma',privado:true,tipo:'capitulo',at:${agora - 6 * H}},
    {sub:'Diabetes',tema:'Diretriz ADA',privado:false,tipo:'capitulo',at:${agora - 7 * H}},
    {sub:'Diabetes',tema:'Rascunho',privado:true,rascunho:true,tipo:'capitulo',at:${agora - 7 * H}}];
  admCursos=[{curso:'emc',title:'Aula EMC',at:${agora - 8 * H}}];
  avisosAlunos=[{titulo:'Edital da prova',tipo:'edital',at:${agora - 9 * H}}];
  fcShared=[{at:${agora - 10 * H}},{at:${agora - 10 * H}},{at:${agora - 10 * D}}];
  sinoAtualizar();`);
const tipos = JSON.parse(w.eval('JSON.stringify(sinoItens.map(function(i){return i.tipo+":"+i.titulo;}))'));
const esperado = ['artigo:Artigo novo', 'podcast:Pod novo', 'resumo:Feocromocitoma', 'diretriz:Diretriz ADA', 'emc:Aula EMC', 'edital:Edital da prova', 'flash:2 flashcards novos', 'video:V1', 'video:V2'];
ok(JSON.stringify(tipos.slice().sort()) === JSON.stringify(esperado.slice().sort()), '🧨 entra o que o Dashboard mostra desde a última visita (artigo, podcast, videoaulas uma a uma, aula da EMC, aviso, Resumo, Diretriz, flashcards numa linha) e fica fora o tipo retirado, o artigo sem card, o rascunho e o que é de antes: ' + tipos.join(' | '));
ok(tipos[0] === 'artigo:Artigo novo', 'mais novo primeiro');
ok($('tb-sino-n').textContent === '9' && $('tb-sino-n').style.display === '' && /9 novas desde a sua última visita/.test($('tb-sino').getAttribute('aria-label')), '🧨 o número conta as novidades (e o leitor de tela também ouve)');
ok(w.eval('DB.acervoVisto') > agora - 60000, 'a marca da visita é a do Dashboard (acervoRefVisita grava a visita de agora)');
w.eval(`PODE.mural=false;PODE.podcast=false;sinoAtualizar();`);
ok($('tb-sino-n').textContent === '7', 'sem acesso ao Mural e aos Podcasts, eles não contam');
w.eval(`PODE={};sinoAtualizar();`);
// painel
const sino = $('tb-sino'), pop = $('tb-sino-pop');
clique(sino);
ok(pop.style.display === 'block' && sino.getAttribute('aria-expanded') === 'true', 'clique no sino abre o painel');
const linhas = [...pop.querySelectorAll('.tb-sino-it')];
ok(linhas.length === 9 && /Artigo do Mural/.test(linhas[0].textContent) && new RegExp(new Date(agora - H).toLocaleDateString('pt-BR')).test(linhas[0].textContent), '🧨 cada linha com tipo, data e título');
ok(/desde a sua última visita \(/.test(pop.querySelector('.tb-sino-cab').textContent), 'cabeçalho diz desde quando');
LOG(); clique(linhas[0]);
ok(LOG().join() === 'goPanel:mural,artigo:manual:a1' && pop.style.display === 'none', '🧨 o artigo abre a página dele no Mural');
ok($('tb-sino-n').style.display === 'none', '🧨 fechar o painel depois de abrir = visto: o número some');
clique(sino);
const iPod = [...pop.querySelectorAll('.tb-sino-it')].findIndex((b) => /Pod novo/.test(b.textContent));
LOG(); clique(pop.querySelectorAll('.tb-sino-it')[iPod]);
ok(LOG().join() === 'aviso:podcast:Pod novo', 'o podcast abre o episódio (o mesmo avisoAbrir do Dashboard)');
// mais de 5 artigos: 5 um por um + "Mais N artigos novos"
w.eval(`for(var k=0;k<8;k++)admAvisos.push({titulo:'X'+k,tipo:'Estudo Original',at:${agora - 30 * 60000}-k,sourceId:'manual:x'+k});sinoLidoAte=0;sinoAtualizar();`);
clique(sino);
const its = [...pop.querySelectorAll('.tb-sino-it')].map((b) => b.textContent);
ok(its.filter((t) => /Artigo do Mural/.test(t)).length === 5 && /Mais 4 artigos novos/.test(its[its.length - 1]) && $('tb-sino-n').textContent === '17', '🧨 artigos do radar não empurram o resto para fora: 5 na lista + "Mais 4 artigos novos" (o número conta todos)');
LOG(); clique(pop.querySelectorAll('.tb-sino-it')[its.length - 1]);
ok(LOG().join() === 'goPanel:mural', '"Mais N artigos novos" abre o Mural');
// sem novidades
w.eval(`admAvisos=[];podcasts=[];diretrizes=[];admCursos=[];avisosAlunos=[];fcShared=[];sinoAtualizar();`);
clique(sino);
ok($('tb-sino-n').style.display === 'none' && /Nada novo desde a sua última visita\./.test(pop.textContent) && /nada novo desde a sua última visita/.test(sino.getAttribute('aria-label')), '🧨 sem novidades: sino sem número e "Nada novo desde a sua última visita"');
tecla(doc, 'Escape');
ok(pop.style.display === 'none' && doc.activeElement === sino, 'Esc fecha o painel do sino e devolve o foco');
// estado pessoal ainda não chegou: o sino não fixa a marca da visita antes da hora
w.eval(`acervoVistoRef=null;remoteStateLoaded=false;currentUser={id:'u1',role:'aluno',name:'X'};DB.acervoVisto=123;sinoAtualizar();`);
ok(w.eval('acervoVistoRef') === null && w.eval('DB.acervoVisto') === 123, '🧨 sem o estado pessoal, o sino espera (não grava a visita por cima da do servidor)');

if (falhas.length) {
  console.error('test-cabecalho-perfil: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-cabecalho-perfil: ok');
