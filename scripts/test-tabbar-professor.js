// Regressão: barra de baixo no PAINEL DO PROFESSOR no celular (21/12/2026; professor, no iPhone, na tela Estudantes:
// "deixar aqueles botões suspensos que fica no canto inferior, que existe no painel do aluno [...] O de videoaulas, o
// painel analítico ou de estudantes [...] E algo que você sugira também"). Painel, Estudantes, Videoaulas, Questão do
// Dia e Mais (abre o menu do professor, o mesmo do ☰). É a mesma .tabbar do aluno, numa <nav> própria (#tabbar-adm),
// ligada por body.tabbar-adm-on (tabbarAdmSync) só no modo professor; a barra do aluno continua desligada ali.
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

// ── Marcação: uma <nav> própria, cinco botões nesta ordem, cada um com ícone de traço em linha.
const iNav = html.indexOf('<nav id="tabbar-adm" class="tabbar"');
ok(iNav > 0, '🧨 existe <nav id="tabbar-adm" class="tabbar"> (a mesma .tabbar do aluno, numa nav separada)');
ok(html.split('id="tabbar-adm"').length === 2, 'um só #tabbar-adm');
const navAdm = iNav > 0 ? html.slice(iNav, html.indexOf('</nav>', iNav) + 6) : '';
const tabs = [...navAdm.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]).join(',');
ok(tabs === 'analytics,estudantes,vids,stories,mais', '🧨 destinos da barra do professor (Painel, Estudantes, Videoaulas, Questão do Dia, Mais): ' + tabs);
['Painel', 'Estudantes', 'Videoaulas', 'Q. do Dia', 'Mais'].forEach((t) => ok(navAdm.includes('<span>' + t + '</span>'), 'rótulo ' + t));
ok((navAdm.match(/<button class="tb-it" type="button" data-tab="[a-z]+"[^>]*><svg viewBox="0 0 24 24" aria-hidden="true">/g) || []).length === 5, 'os cinco botões usam .tb-it e ícone SVG em linha (o mesmo traço da barra do aluno)');
ok(/data-tab="mais" aria-haspopup="true"/.test(navAdm), '"Mais" avisa que abre um menu');
// A barra do aluno continua a mesma, antes da do professor.
const iNavAluno = html.indexOf('<nav class="tabbar" id="tabbar"');
ok(iNavAluno > 0 && iNavAluno < iNav, 'a barra do aluno continua no lugar, antes da do professor');

// ── CSS: escondida fora do celular; no celular só com tabbar-adm-on; mesmo corte da gaveta do menu do professor.
ok(/\n#tabbar-adm\{display:none\}\n@media \(max-width:760px\)\{/.test(html), '🧨 fora do celular a barra do professor não aparece (o id vence a regra que liga a do aluno)');
const iMed = html.indexOf('#tabbar-adm{display:none}\n@media (max-width:760px){');
const med = iMed > 0 ? html.slice(iMed, html.indexOf('\n}\n', iMed)) : '';
ok(med.includes('body.tabbar-adm-on:not(.teclado-aberto):not(.video-tocando) #tabbar-adm{display:flex}'), '🧨 só aparece com tabbar-adm-on e some com teclado aberto ou vídeo tocando');
ok(/@media\(max-width:760px\)\{\n  #panel-adm\.on\{position:relative;overflow:hidden\}\n  #panel-adm \.adm-sidebar\{position:fixed;/.test(html), 'o corte (760px) é o mesmo em que o menu do professor vira gaveta');
const zBar = +((med.match(/#tabbar-adm\{z-index:(\d+)\}/) || [])[1] || NaN);
const zCortina = +((html.match(/\.adm-backdrop\{display:none;position:fixed;inset:0;[^}]*z-index:(\d+)\}/) || [])[1] || NaN);
const zGaveta = +((html.match(/#panel-adm \.adm-sidebar\{position:fixed;[^}]*z-index:(\d+);/) || [])[1] || NaN);
ok(zBar > 0 && zBar < zCortina && zCortina < zGaveta, '🧨 a barra fica abaixo da cortina e da gaveta do menu do professor (z ' + zBar + ' < ' + zCortina + ' < ' + zGaveta + ')');
ok(/body\.tabbar-adm-on #adm-main\{padding-bottom:calc\(var\(--tb-h\) \+ var\(--tb-b\) \+ 10px\)\}/.test(med), '🧨 o fim do painel não fica escondido atrás da barra');
ok(med.includes('body.tabbar-adm-on .notify{bottom:calc(var(--tb-h) + var(--tb-b) + 12px)}'), 'os avisos sobem por cima da barra');
ok(med.includes('body.tabbar-adm-on .grifo-barra{') && med.includes('body.tabbar-adm-on #ed-update-banner{'), 'o menu do grifo e o "Nova versão" sobem por cima da barra');
ok(/@media \(max-width:359px\)\{\n  #tabbar-adm\{padding:6px 4px;gap:0\}\n  #tabbar-adm \.tb-it\{font-size:9\.5px\}/.test(html), 'celular estreito (320 px): rótulos não encostam');
// As variáveis da altura vêm do bloco da barra do aluno (820px), que cobre o corte de 760px.
ok(/@media \(max-width:820px\)\{[\s\S]{0,600}body\{--tb-h:64px;--tb-b:/.test(html), '--tb-h e --tb-b definidos no celular');

// ── Ganchos: renderAdmSec acende a seção (antes de qualquer saída antecipada de seção), tabbarSync liga e desliga
// com a sessão, os ouvintes são ligados na carga.
const ras = corpo('renderAdmSec');
const iCur = ras.indexOf('admCurrentSec=sec;'), iSync = ras.indexOf('try{tabbarAdmSync(sec);}catch(e){}'), iAvisos = ras.indexOf("if(sec==='avisos')");
ok(iCur > 0 && iSync > iCur && iSync < iAvisos, '🧨 renderAdmSec chama tabbarAdmSync(sec) logo depois de mudar a seção, antes das seções que saem cedo');
ok(corpo('tabbarSync').includes('try{tabbarAdmSync();}catch(e){}'), 'tabbarSync (entrar e sair da conta) também sincroniza a barra do professor');
ok(html.includes('try{tabbarAdmIniciar();}catch(e){} // barra de baixo do professor no celular'), 'tabbarAdmIniciar é chamado na carga');

// ── Comportamento, num DOM simulado.
const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body>' +
  '<div id="app-screen" style="display:none"><div class="panel on" id="panel-dash"></div><div class="panel" id="panel-adm"></div>' +
  '<button id="adm-menu-btn" aria-expanded="false"></button></div>' +
  html.slice(iNavAluno, html.indexOf('</nav>', iNavAluno) + 6) + navAdm +
  '</body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window;
w.eval('var admCurrentSec="analytics";var secs=[];var dono=true;var menuAluno=0;var vidsAberto="x",vidsAbrirEm=9,vidsBusca="b",vidsArea="a";' +
  'function renderAdmSec(s){secs.push(s);admCurrentSec=s;tabbarAdmSync(s);}function isQotdOwner(){return dono;}function goPanel(){}function toggleMobileNav(){menuAluno++;}');
['tabbarSync', 'tabbarVideo', 'tabbarAdmSync', 'tabbarAdmIniciar', 'toggleAdminNav', 'closeAdminNav'].forEach((n) => w.eval(corpo(n)));
w.eval(html.slice(html.indexOf('var TABBAR_ESCONDE='), html.indexOf('\nfunction tabbarSync(')));
w.eval(html.slice(html.indexOf('var TABBAR_ADM_ALVO='), html.indexOf('\nfunction tabbarAdmSync(')));
const doc = w.document, body = doc.body, app = doc.getElementById('app-screen');
const on = () => [...doc.querySelectorAll('#tabbar-adm [data-tab].on')].map((b) => b.dataset.tab).join(',');
const toca = (t) => doc.querySelector('#tabbar-adm [data-tab="' + t + '"] span').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

w.eval('tabbarSync("adm")');
ok(!body.classList.contains('tabbar-adm-on'), '🧨 deslogado (tela do app escondida): sem barra do professor');
// Professor entra: startApp põe admin-mode e display block, goPanel('adm') chama tabbarSync.
app.style.display = 'block'; app.classList.add('admin-mode');
w.eval('tabbarSync("adm")');
ok(body.classList.contains('tabbar-adm-on'), '🧨 professor logado: barra do professor ligada');
ok(!body.classList.contains('tabbar-on'), '🧨 professor logado: a barra do ALUNO continua desligada');
ok(on() === 'analytics', 'sem seção dada, lê a seção aberta (admCurrentSec): Painel aceso (' + on() + ')');
ok(doc.querySelector('#tabbar-adm [data-tab="analytics"]').getAttribute('aria-current') === 'page', 'item aceso leva aria-current');
[['estudantes', 'estudantes'], ['vids', 'vids'], ['stories', 'stories'], ['qotdarq', 'stories'], ['analytics', 'analytics'],
  ['mural', 'mais'], ['provas', 'mais'], ['chat', 'mais'], ['perfil', 'mais']].forEach(([sec, alvo]) => {
  w.eval('tabbarAdmSync("' + sec + '")');
  ok(on() === alvo, '🧨 seção ' + sec + ' acende ' + alvo + ' (' + on() + ')');
});
ok(doc.querySelectorAll('#tabbar-adm [aria-current]').length === 1, 'um só item com aria-current');
w.eval('tabbarAdmSync("chat")');
ok(body.classList.contains('tabbar-adm-on'), 'no Chat do professor a barra fica (a caixa de texto fica dentro do cartão, não presa embaixo)');

// Toques: cada botão abre a sua seção e fecha o menu; "Mais" abre o menu do professor.
w.eval('tabbarAdmIniciar()');
body.classList.add('admin-menu-open');
toca('analytics');
ok(w.eval('secs.join()') === 'analytics' && !body.classList.contains('admin-menu-open'), '🧨 Painel abre o Analytics e fecha o menu (' + w.eval('secs.join()') + ')');
toca('estudantes');
ok(w.eval('secs[secs.length-1]') === 'estudantes' && on() === 'estudantes', '🧨 Estudantes abre a lista de alunos e fica aceso');
toca('vids');
ok(w.eval('secs[secs.length-1]') === 'vids' && w.eval('vidsAberto+vidsAbrirEm+vidsBusca+vidsArea') === '0', '🧨 Videoaulas abre na lista (sem vídeo aberto nem busca), como pelo menu');
toca('stories');
ok(w.eval('secs[secs.length-1]') === 'stories', 'Q. do Dia abre o gerador da Questão do Dia para o dono');
w.eval('dono=false');
toca('stories');
ok(w.eval('secs[secs.length-1]') === 'qotdarq' && on() === 'stories', '🧨 quem não é dono do gerador abre o arquivo da Questão do Dia (o mesmo item do menu dele)');
const antes = w.eval('secs.length');
toca('mais');
ok(body.classList.contains('admin-menu-open') && w.eval('secs.length') === antes, '🧨 "Mais" abre o menu do professor e não troca a seção');
ok(doc.getElementById('adm-menu-btn').getAttribute('aria-expanded') === 'true', '"Mais" marca o ☰ como aberto');
ok(w.eval('menuAluno') === 0, '"Mais" do professor não mexe no menu do aluno');
toca('mais');
ok(!body.classList.contains('admin-menu-open'), 'tocar de novo em "Mais" fecha o menu');

// Sai da conta: a tela do app some e a barra vai junto.
app.style.display = 'none'; app.classList.remove('admin-mode');
w.eval('tabbarSync()');
ok(!body.classList.contains('tabbar-adm-on'), '🧨 sair da conta desliga a barra do professor');
// Aluno logado: a do aluno liga, a do professor não.
app.style.display = 'flex';
w.eval('tabbarSync("dash")');
ok(body.classList.contains('tabbar-on') && !body.classList.contains('tabbar-adm-on'), '🧨 aluno logado: barra do aluno ligada, a do professor desligada');

if (falhas.length) {
  console.error('test-tabbar-professor: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-tabbar-professor: ok');
