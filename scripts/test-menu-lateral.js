// Regressão: menu lateral novo (29/11/2026; o professor escolheu "a clara" entre duas prévias). Ícones de traço no lugar
// dos emojis, grupos que recolhem, um só item aceso, busca no topo (Ctrl K), recolher a faixa só de ícones, Chat IA em
// destaque e Perfil/Suporte/Feedback no rodapé. O menu segue o tema no computador; no celular a gaveta continua.
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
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

// Marcação
const iSb = html.indexOf('<div class="workspace">\n    <div class="sidebar">');
const sb = html.slice(iSb, html.indexOf('<div class="panel on" id="panel-dash">', iSb));
ok(iSb > 0, 'achei o menu lateral do aluno');
const aluno = sb.slice(sb.indexOf('<div id="sb-aluno">'), sb.indexOf('<div id="sb-admin"'));
const grupos = [...aluno.matchAll(/<div class="sb-grp" data-grp="([a-z]+)">/g)].map((m) => m[1]).join(',');
ok(grupos === 'estudar,praticar,clinica,meu', '🧨 quatro grupos na ordem aprovada (Estudar, Praticar, Clínica, Meu estudo): ' + grupos);
const ordem = [...aluno.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1]);
ok(ordem[0] === 'dash' && ordem[1] === 'mural', '🧨 Dashboard primeiro e Mural de artigos logo abaixo (pedido antigo do professor): ' + ordem.slice(0, 2));
// 08/12/2026: o item 'ref' (Diretrizes) saiu do menu — virou aba dentro de 'resu' ("Áreas").
['quest', 'qotd', 'simfull', 'flash', 'sr', 'mmap', 'calc', 'sim', 'rx', 'presc', 'art', 'plano', 'crono', 'erros', 'favs', 'notas', 'resu', 'cursos', 'podcast', 'aovivo', 'parceria', 'congressos']
  .forEach((p) => ok(ordem.indexOf(p) >= 0, 'o item ' + p + ' continua no menu'));
// OSCE e Prescrição simulada em "Praticar", logo depois do Simulado (professor, 30/11/2026: "Coloque OSCE e
// Prescrição simulada, em \"Praticar\"").
const grpItens = (g) => { const i0 = aluno.indexOf('<div class="sb-grp" data-grp="' + g + '">'); const i1 = aluno.indexOf('<div class="sb-grp" data-grp="', i0 + 10); return [...aluno.slice(i0, i1 > 0 ? i1 : undefined).matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1]).join(','); };
ok(grpItens('praticar') === 'quest,qotd,simfull,sim,rx,flash,sr,mmap', '🧨 Praticar: Banco, Questão do Dia, Simulado, OSCE, Prescrição simulada, Flashcards, Revisão, Mapas mentais: ' + grpItens('praticar'));
ok(grpItens('clinica') === 'calc,presc,art', 'Clínica fica com Calculadoras, Consultório e Resumidor: ' + grpItens('clinica'));
const itens = [...sb.matchAll(/<button class="sb-item[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].filter((m) => !/data-p="adm"/.test(m[0]));
// 13/12/2026: entrou "Videoaulas" (todas as videoaulas dos capítulos), logo abaixo de Áreas. 28 → 29 itens.
ok(itens.length === 29, 'achei os itens do menu (' + itens.length + ')');
ok(grpItens('estudar') === 'dash,mural,resu,vids,cursos,aovivo,podcast', '🧨 Estudar: Videoaulas logo abaixo de Áreas: ' + grpItens('estudar'));
const semIcone = itens.filter((m) => !/^<svg class="sb-ic" viewBox="0 0 24 24" aria-hidden="true">/.test(m[1])).map((m) => m[0].slice(0, 60));
ok(!semIcone.length, '🧨 todo item tem ícone de traço (sem emoji): ' + semIcone.join(' | '));
const emoji = itens.filter((m) => /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(m[1].replace(/<svg[\s\S]*?<\/svg>/g, '')));
ok(!emoji.length, '🧨 nenhum emoji sobrou no menu: ' + emoji.map((m) => m[0].slice(0, 50)).join(' | '));
ok(/id="sb-busca"[\s\S]*?Buscar em tudo[\s\S]*?Ctrl K/.test(sb) && /id="sb-recolher"/.test(sb), 'busca e recolher no topo do menu');
const pe = sb.slice(sb.indexOf('<div class="sb-pe">'));
ok(/class="sb-item sb-chat" data-p="chat"/.test(pe) && /data-p="perfil"/.test(pe) && /data-p="support"[\s\S]*id="sup-nav-badge"/.test(pe) && /id="sb-feedback"/.test(pe), 'rodapé: Chat IA em destaque, Perfil, Suporte (com o contador) e Feedback');
ok(/id="sb-bdg-sr"/.test(aluno) && /id="sb-dot-qotd"/.test(aluno), 'avisos de Revisão e Questão do Dia no menu');
['sb-aovivo', 'sb-presc', 'sb-parceria', 'sb-congressos'].forEach((id) => ok(new RegExp('id="' + id + '" style="display:none"').test(aluno), id + ' nasce escondido'));

// CSS
const iCss = html.indexOf('/* MENU LATERAL NOVO');
const css = html.slice(iCss, html.indexOf('@media (prefers-reduced-motion:reduce){.tb-logo', iCss));
ok(iCss > 0, 'achei o CSS do menu novo');
ok(/@media \(min-width:821px\)\{/.test(css) && /\.workspace>\.sidebar\{width:var\(--sb-w\);background:var\(--surface\);border-right:1px solid var\(--bd\)/.test(css), '🧨 no computador o menu segue o tema (fundo var(--surface)), não o azul-marinho fixo');
ok(/html\[data-theme="light"\] \.workspace>\.sidebar \.sb-item\.on\{color:#2f5fc4\}/.test(css) && /\.sb-grp \.sb-item\.on::before\{content:"";position:absolute;left:-\.65rem/.test(css), 'item aceso: azul-claro com filete à esquerda');
ok(/body\.sb-recolhido\{--sb-w:68px\}/.test(css) && /body\.sb-recolhido \.workspace>\.sidebar \.sb-tx/.test(css), 'recolhido: faixa de 68 px só com ícones');
ok(!/\n\.sb-item\{[^}]*var\(--surface\)/.test(html) && /#panel-adm \.sb-sec\{color:rgba\(255,255,255,\.32\)\}/.test(html), 'o painel do professor (mesmas classes) não foi tocado');
ok(/@media \(max-width:820px\)\{\n  \.sb-grp>\.sb-sec\{display:flex!important\}/.test(css), 'na gaveta do celular o título do grupo continua com a setinha');

// Ganchos
ok(html.includes("try{sbIniciar();}catch(e){} // menu lateral novo"), 'sbIniciar é chamado na carga');
ok(/try\{sbAvisos\(\);sbAbrirGrupoDoAtivo\(menuAlvo\);\}catch\(e\)\{\}/.test(corpo('goPanel')), 'goPanel atualiza avisos e abre o grupo do item aberto');
ok(/sbAvisos\(\)/.test(corpo('refreshDash')) && /sbAvisos\(\)/.test(corpo('qotdPick')), 'Dashboard e resposta da Questão do Dia atualizam os avisos');
ok(/'#sb-aluno \.sb-item\[data-p\], \.sb-pe \.sb-item\[data-p\]'/.test(corpo('markLockedNavItems')), '🧨 o cadeado de acesso também cobre Chat IA e Perfil, que foram para o rodapé');

// Comportamento num DOM simulado
const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body><div id="app-screen" style="display:flex"><div class="workspace">' + sb.slice(sb.indexOf('<div class="sidebar">')) + '</div></div></body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window;
w.eval('var LS={};function lsGet(k){return LS[k]||null;}function lsSet(k,v){LS[k]=String(v);}var buscas=0;function abrirBusca(){buscas++;}' +
  'var DB={fc:[1,2,3]};function srInit(){}var NDUE=0;function srSessionCount(){return NDUE;}var HOJE=null,RESP={};function qotdTodaysAluno(){return HOJE;}function qotdReadAns(){return RESP;}');
['sbIniciar', 'sbGruposFechados', 'sbGruposSalvar', 'sbGrupoAplicar', 'sbRecolher', 'sbAvisos', 'sbAbrirGrupoDoAtivo'].forEach((n) => w.eval(corpo(n)));
const doc = w.document, body = doc.body;
w.eval('LS.sb_grupos_fechados=JSON.stringify(["clinica"]);sbIniciar()');
const gClin = doc.querySelector('[data-grp="clinica"]'), gPrat = doc.querySelector('[data-grp="praticar"]');
ok(gClin.classList.contains('fechado') && gClin.querySelector('.sb-sec').getAttribute('aria-expanded') === 'false', 'grupo recolhido antes volta recolhido (estado do aparelho)');
gPrat.querySelector('.sb-sec').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(gPrat.classList.contains('fechado') && JSON.parse(w.eval('LS.sb_grupos_fechados')).sort().join() === 'clinica,praticar', '🧨 tocar no título recolhe o grupo e guarda');
w.eval('sbAbrirGrupoDoAtivo("calc")');
ok(!gClin.classList.contains('fechado'), 'item aberto por outro caminho abre o grupo dele');
ok(doc.querySelector('[data-p="resu"]').title === 'Áreas', 'o nome do item vira dica para o modo recolhido');
doc.getElementById('sb-recolher').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(body.classList.contains('sb-recolhido') && w.eval('LS.sb_recolhido') === '1' && doc.getElementById('sb-recolher').title === 'Abrir menu', '🧨 recolher vira faixa de ícones e guarda');
gPrat.querySelector('.sb-sec').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(gPrat.classList.contains('fechado'), 'recolhido: o título do grupo (uma linha) não alterna nada');
doc.getElementById('sb-recolher').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(!body.classList.contains('sb-recolhido') && w.eval('LS.sb_recolhido') === '0', 'abrir de novo');
doc.getElementById('sb-busca').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
ok(w.eval('buscas') === 2, '🧨 a busca do menu e o Ctrl K abrem a busca (' + w.eval('buscas') + ')');
doc.getElementById('app-screen').classList.add('admin-mode');
doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
ok(w.eval('buscas') === 2, 'no painel do professor o Ctrl K não abre a busca do aluno');
w.eval('NDUE=0;HOJE=null;sbAvisos()');
ok(doc.getElementById('sb-bdg-sr').style.display === 'none' && doc.getElementById('sb-dot-qotd').style.display === 'none', 'sem cartões e sem questão: nenhum aviso');
w.eval('NDUE=12;HOJE={id:"q1"};RESP={};sbAvisos()');
ok(doc.getElementById('sb-bdg-sr').textContent === '12' && doc.getElementById('sb-bdg-sr').style.display === '' && doc.getElementById('sb-dot-qotd').style.display === '', '🧨 12 cartões para revisar e a questão de hoje sem resposta aparecem no menu');
w.eval('NDUE=150;RESP={q1:{letter:"A"}};sbAvisos()');
ok(doc.getElementById('sb-bdg-sr').textContent === '99+' && doc.getElementById('sb-dot-qotd').style.display === 'none', 'mais de 99 vira 99+; respondida, o ponto some');

if (falhas.length) {
  console.error('test-menu-lateral: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-menu-lateral: ok');
