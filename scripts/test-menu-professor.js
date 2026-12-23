// Regressão: menu do painel do professor no formato novo (29/11/2026; professor, com print do Analytics: "A mudança do
// layout não entrou no painel do professor. Modifique aqui também."). Mesmo desenho do menu do aluno (v529): ícones de
// traço, grupos que recolhem (Gestão, Comunicação, Conteúdo, Clínica), um item aceso, faixa recolhida só de ícones e
// Perfil/Suporte/Sair no rodapé. No computador segue o tema; no celular continua a gaveta azul-marinho.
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
const iSb = html.indexOf('<div class="adm-sidebar">');
const sb = html.slice(iSb, html.indexOf('id="adm-main"', iSb));
ok(iSb > 0, 'achei o menu do professor');
const grupos = [...sb.matchAll(/<div class="sb-grp" data-grp="([a-z]+)">/g)].map((m) => m[1]).join(',');
ok(grupos === 'gestao,comunicacao,conteudo,clinica', '🧨 quatro grupos (Gestão, Comunicação, Conteúdo, Clínica): ' + grupos);
const secs = [...sb.matchAll(/data-asec="([a-z]+)"/g)].map((m) => m[1]);
// 08/12/2026: 'ref' e 'resumos' saíram do menu e viraram 'areas' (os nomes antigos seguem
// aceitos em renderAdmSec, para o `adm_sec` guardado de quem já usava o painel).
// 13/12/2026: entrou 'vids' (Videoaulas), logo abaixo de Áreas.
// 23/12/2026: entrou 'osce' (banco de casos), em Conteúdo, depois de Podcasts.
['analytics', 'estudantes', 'parcerias', 'pendencias', 'cme', 'stories', 'qotdarq', 'mural', 'avisos', 'areas', 'vids', 'provas', 'cursos', 'conteudo', 'osce', 'mapas', 'flashcards', 'favs', 'calc', 'consultorio', 'rx', 'chat', 'perfil', 'suporte']
  .forEach((s) => ok(secs.indexOf(s) >= 0, '🧨 a seção ' + s + ' continua no menu do professor'));
ok(secs.length === 24, 'nenhuma seção a mais nem a menos (' + secs.length + ')');
ok(secs.indexOf('areas') + 1 === secs.indexOf('vids'), 'Videoaulas logo abaixo de Áreas');
ok(secs.indexOf('mural') + 1 === secs.indexOf('avisos'), 'Mural de artigos logo antes de Avisos aos alunos');
const itens = [...sb.matchAll(/<button class="adm-nav[^"]*"[^>]*>([\s\S]*?)<\/button>/g)];
const semIcone = itens.filter((m) => !/^<svg class="sb-ic" viewBox="0 0 24 24" aria-hidden="true">/.test(m[1])).map((m) => m[0].slice(0, 60));
ok(itens.length >= 23 && !semIcone.length, '🧨 todo item tem ícone de traço (sem emoji): ' + semIcone.join(' | '));
const emoji = itens.filter((m) => /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(m[1].replace(/<svg[\s\S]*?<\/svg>/g, '')));
ok(!emoji.length, 'nenhum emoji sobrou no menu do professor: ' + emoji.map((m) => m[0].slice(0, 50)).join(' | '));
ok(/data-asec="pendencias"[\s\S]*?id="adm-pend-badge"/.test(sb) && /data-asec="avisos"[\s\S]*?id="adm-congr-badge"/.test(sb), 'contadores de Pendências e de Avisos (congressos) continuam');
const pe = sb.slice(sb.indexOf('<div class="adm-sb-pe">'));
ok(/data-asec="perfil"/.test(pe) && /data-asec="suporte"[\s\S]*id="adm-support-badge"/.test(pe) && /id="adm-logout"/.test(pe), 'rodapé: Perfil, Suporte (com o contador) e Sair');
ok(/id="adm-recolher"/.test(sb) && /id="logo-adm-img"/.test(sb), 'topo: logo e botão de recolher');

// CSS
const iCss = html.indexOf('MENU DO PROFESSOR NO FORMATO NOVO');
ok(iCss > 0, 'achei o CSS do menu do professor');
const css = html.slice(iCss, iCss + 9000);
ok(/@media\(min-width:761px\)\{/.test(css) && /#panel-adm\{--adm-sb-w:248px\}/.test(css) && /body\.adm-recolhido #panel-adm\{--adm-sb-w:68px\}/.test(css) && /#panel-adm \.adm-sidebar\{width:var\(--adm-sb-w\);background:var\(--surface\)/.test(css), '🧨 no computador: menu de 248 px, recolhido em faixa de 68 px');
ok(/@media\(max-width:760px\)\{/.test(css), 'no celular a gaveta continua');

// Ganchos
ok(html.includes('try{admMenuIniciar();}catch(e){}'), 'admMenuIniciar é chamado na carga');
ok(/try\{admMenuAbrirGrupoDaSecao\(sec\);\}catch\(e\)\{\}/.test(corpo('renderAdmSec')), 'abrir uma seção abre o grupo dela no menu');

// Comportamento num DOM simulado
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<!doctype html><body><div id="panel-adm">' + html.slice(iSb, html.indexOf('<div style="flex:1;overflow-y:auto" id="adm-main"></div>', iSb)) + '</div></body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window;
w.eval('var LS={};function lsGet(k){return LS[k]||null;}function lsSet(k,v){LS[k]=String(v);}window.matchMedia=function(){return {matches:true};};');
['sbGrupoAplicar', 'admMenuIniciar', 'admMenuGruposSalvar', 'admMenuRecolher', 'admMenuAbrirGrupoDaSecao'].forEach((n) => w.eval(corpo(n)));
const doc = w.document, body = doc.body;
w.eval('LS.adm_grupos_fechados=JSON.stringify(["clinica"]);admMenuIniciar()');
const gClin = doc.querySelector('[data-grp="clinica"]'), gCom = doc.querySelector('[data-grp="comunicacao"]');
ok(gClin.classList.contains('fechado') && gClin.querySelector('.sb-sec').getAttribute('aria-expanded') === 'false', 'grupo recolhido antes volta recolhido');
gCom.querySelector('.sb-sec').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(gCom.classList.contains('fechado') && JSON.parse(w.eval('LS.adm_grupos_fechados')).sort().join() === 'clinica,comunicacao', '🧨 tocar no título recolhe o grupo e guarda');
w.eval('admMenuAbrirGrupoDaSecao("rx")');
ok(!gClin.classList.contains('fechado'), 'abrir uma seção de um grupo fechado abre o grupo');
// 08/12/2026: Diretrizes e Resumos viraram um item só, "Áreas" (os dois nomes de seção continuam
// valendo em renderAdmSec, para o estado guardado de quem já usava o painel).
ok(doc.querySelector('[data-asec="areas"]').title === 'Áreas', 'o nome do item vira dica para o modo recolhido');
ok(!doc.querySelector('[data-asec="ref"]') && !doc.querySelector('[data-asec="resumos"]'), '🧨 não sobrou item separado de Diretrizes nem de Resumos no menu');
doc.getElementById('adm-recolher').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(body.classList.contains('adm-recolhido') && w.eval('LS.adm_recolhido') === '1' && doc.getElementById('adm-recolher').title === 'Abrir menu', '🧨 recolher vira faixa de ícones e guarda');
gCom.querySelector('.sb-sec').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(gCom.classList.contains('fechado'), 'recolhido: o título do grupo não alterna nada');
doc.getElementById('adm-recolher').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(!body.classList.contains('adm-recolhido') && w.eval('LS.adm_recolhido') === '0', 'abrir de novo');

if (falhas.length) {
  console.error('test-menu-professor: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-menu-professor: ok');
