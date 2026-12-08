// Regressão: barra de baixo no celular (29/11/2026; professor, aprovando a prévia: "Pode ser assim").
// Início, Cursos, Resumos, Questões e Mais. Só no celular (CSS) e só com body.tabbar-on, que tabbarSync liga para o
// aluno logado fora das telas com botões embaixo (chat, OSCE, simulado, prescrição, consultório, flashcards, revisão)
// e desliga no painel do professor e ao sair da conta. Teclado aberto e vídeo tocando escondem por classe própria.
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

// Marcação: os cinco botões, nesta ordem.
const iNav = html.indexOf('<nav class="tabbar" id="tabbar"');
ok(iNav > 0, 'existe <nav id="tabbar">');
const nav = html.slice(iNav, html.indexOf('</nav>', iNav));
const tabs = [...nav.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]).join(',');
ok(tabs === 'dash,cursos,resu,quest,mais', '🧨 botões da barra na ordem aprovada (Início, Cursos, Resumos, Questões, Mais): ' + tabs);
// 08/12/2026: "Resumos" virou "Áreas" — Diretrizes e Resumos numa ferramenta só.
['Início', 'Cursos', 'Áreas', 'Questões', 'Mais'].forEach((t) => ok(nav.includes('<span>' + t + '</span>'), 'rótulo ' + t));

// CSS: escondida fora do celular; no celular só com body.tabbar-on e sem teclado/vídeo.
ok(/\n\.tabbar\{display:none\}/.test(html), 'fora do celular a barra não aparece');
const iMed = html.indexOf('.tabbar{display:none}');
const med = html.slice(iMed, html.indexOf('\n}\n', iMed));
ok(/@media \(max-width:820px\)/.test(med), 'regras da barra no mesmo corte do celular (820px)');
ok(med.includes('body.tabbar-on:not(.teclado-aberto):not(.video-tocando) .tabbar{display:flex}'), '🧨 a barra só aparece com tabbar-on e some com teclado aberto ou vídeo tocando');
ok(/\.tabbar\{position:fixed;[^}]*z-index:60;/.test(med), 'barra fixa embaixo, abaixo do menu lateral (z 80) e das telas cheias');
ok(/env\(safe-area-inset-bottom/.test(med), 'respeita a faixa do indicador do iPhone');
ok(med.includes('body.tabbar-on .workspace{padding-bottom:'), 'o fim da tela não fica escondido atrás da barra');
// Vidro flutuante (29/11/2026; professor, com print do WhatsApp: "nesse formato meio que suspenso, transparente"; "Pode fazer").
ok(/\.tabbar\{position:fixed;left:max\(12px,[^}]*bottom:var\(--tb-b\);[^}]*border-radius:32px;[^}]*-webkit-backdrop-filter:blur\(18px\)[^}]*backdrop-filter:blur\(18px\)/.test(med), '🧨 barra em pílula flutuante, afastada das bordas, com desfoque (inclusive o -webkit- do iPhone)');
ok(/--tb-b:max\(10px,calc\(env\(safe-area-inset-bottom,0px\) - 10px\)\)/.test(med), 'a folga de baixo sai do indicador do iPhone e fica em 10 px sem ele');
ok(/html\[data-theme="light"\] \.tabbar\{background:rgba\(255,255,255,\.62\)/.test(med) && /\.tabbar\{[^}]*background:rgba\(22,35,63,\.62\)/.test(med), 'vidro claro no tema claro e escuro no tema escuro');
ok(/html\[data-theme="light"\] \.tb-it\.on\{color:var\(--blue\);background:rgba\(26,39,68,\.08\)\}/.test(med) && /\.tb-it\{[^}]*border-radius:26px/.test(med), 'botão aberto numa pílula própria');
ok(/body\.tabbar-on \.workspace\{padding-bottom:calc\(var\(--tb-h\) \+ var\(--tb-b\) \+ 10px\)\}/.test(med), 'o fim da tela reserva a altura da barra e a folga de baixo');
ok(/@supports not \(\(-webkit-backdrop-filter:blur\(1px\)\) or \(backdrop-filter:blur\(1px\)\)\)\{\n  \.tabbar\{background:var\(--surface\)!important\}/.test(html), 'sem suporte a desfoque, a barra fica opaca');
ok(med.includes('body.tabbar-on .grifo-barra{') && med.includes('body.tabbar-on .notify{') && med.includes('body.tabbar-on #ed-update-banner{'), 'o menu do grifo, o aviso e o "Nova versão" sobem por cima da barra');

// Ganchos: goPanel sincroniza, sair da conta esconde, os ouvintes são ligados no início.
ok(/try\{tabbarSync\(id\);\}catch\(e\)\{\} \/\/ barra de baixo do celular\n(?:  [^\n]*\n)?  closeMobileNav\(\);\n\}/.test(html), 'goPanel chama tabbarSync no fim');
ok(/style\.display='none';\n  try\{tabbarSync\(\);\}catch\(e\)\{\} \/\/ barra de baixo some com a sessão/.test(html), 'sair da conta chama tabbarSync');
ok(html.includes('try{tabbarIniciar();}catch(e){} // barra de baixo do celular'), 'tabbarIniciar é chamado na carga');

// Comportamento, num DOM simulado.
const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body>' +
  '<div id="app-screen" style="display:none"><div class="panel on" id="panel-dash"></div><div class="panel" id="panel-chat"></div></div>' +
  html.slice(iNav, html.indexOf('</nav>', iNav) + 6) +
  '<input id="txt" type="text"><input id="chk" type="checkbox"><textarea id="ta"></textarea><button id="bt">x</button>' +
  '</body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window;
w.eval('var navs=[];var menu=0;function goPanel(id){navs.push(id);}function toggleMobileNav(){menu++;}');
['tabbarSync', 'tabbarCampoDeTexto', 'tabbarVideo', 'tabbarIniciar'].forEach((n) => w.eval(corpo(n)));
w.eval(html.slice(html.indexOf('var TABBAR_ESCONDE='), html.indexOf('\nfunction tabbarSync(')));
const doc = w.document, body = doc.body, app = doc.getElementById('app-screen');
const on = () => [...doc.querySelectorAll('#tabbar [data-tab].on')].map((b) => b.dataset.tab).join(',');

w.eval('tabbarSync("dash")');
ok(!body.classList.contains('tabbar-on'), '🧨 deslogado (tela do app escondida): sem barra');
app.style.display = 'flex';
w.eval('tabbarSync("dash")');
ok(body.classList.contains('tabbar-on') && on() === 'dash', '🧨 aluno no Início: barra ligada e Início aceso (' + on() + ')');
ok(doc.querySelector('[data-tab="dash"]').getAttribute('aria-current') === 'page', 'item aceso leva aria-current');
w.eval('tabbarSync("qotd")');
ok(on() === 'quest', 'Questão do Dia acende "Questões" (' + on() + ')');
w.eval('tabbarSync("calc")');
ok(body.classList.contains('tabbar-on') && on() === 'mais', 'telas que estão no menu acendem "Mais" (' + on() + ')');
['chat', 'sim', 'simfull', 'rx', 'presc', 'flash', 'sr'].forEach((p) => {
  w.eval('tabbarSync("' + p + '")');
  ok(!body.classList.contains('tabbar-on'), '🧨 a barra some em ' + p + ' (tela com botões embaixo)');
});
app.classList.add('admin-mode');
w.eval('tabbarSync("dash")');
ok(!body.classList.contains('tabbar-on'), 'painel do professor (admin-mode): sem barra');
app.classList.remove('admin-mode');
w.eval('tabbarSync()');
ok(body.classList.contains('tabbar-on') && on() === 'dash', 'sem id, lê o painel aberto (.panel.on)');

// Cliques: botão navega; "Mais" abre o menu.
w.eval('tabbarIniciar()');
doc.querySelector('[data-tab="resu"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
doc.querySelector('[data-tab="mais"] span').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(w.eval('navs.join(",")') === 'resu' && w.eval('menu') === 1, '🧨 tocar em Resumos abre Resumos; tocar em Mais abre o menu (navs=' + w.eval('navs.join(",")') + ', menu=' + w.eval('menu') + ')');

// Teclado: campo de texto liga; caixa marcável não.
ok(w.eval('tabbarCampoDeTexto(document.getElementById("txt"))') === true, 'campo de texto abre teclado');
ok(w.eval('tabbarCampoDeTexto(document.getElementById("ta"))') === true, 'caixa de texto abre teclado');
ok(w.eval('tabbarCampoDeTexto(document.getElementById("chk"))') === false && w.eval('tabbarCampoDeTexto(document.getElementById("bt"))') === false, 'caixa marcável e botão não abrem teclado');
doc.getElementById('txt').dispatchEvent(new w.FocusEvent('focusin', { bubbles: true }));
ok(body.classList.contains('teclado-aberto'), 'focar o campo de texto marca teclado-aberto (a barra some)');

if (falhas.length) {
  console.error('test-barra-inferior: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-barra-inferior: ok');
