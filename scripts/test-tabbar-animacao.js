// Regressão: animação na troca entre os botões das barras de baixo do celular, na do ALUNO (#tabbar) e na do PROFESSOR
// (#tabbar-adm) (21/12/2026; professor: "As trocas entre os botões dá para fazer em formato de animação?" e, sobre a
// proposta, "essa animação sendo tanto no painel do professor como também do aluno"). Um destaque só por barra (.tb-ind)
// desliza até o botão aceso (tabbarIndicador, por transform e largura medidos); vai direto, sem deslizar, no primeiro
// desenho e quando a barra reaparece ou muda de tamanho; o ícone tocado cresce e volta (.tb-salta); a tela aberta pela
// barra entra esmaecendo (.tb-entra). Com "reduzir movimento", tudo instantâneo. No computador nada muda.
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

// ── Marcação: um destaque em cada barra, o primeiro filho da <nav>, escondido do leitor de tela.
const IND = '<span class="tb-ind" aria-hidden="true"></span>';
const iNav = html.indexOf('<nav class="tabbar" id="tabbar"');
const iNavAdm = html.indexOf('<nav id="tabbar-adm" class="tabbar"');
ok(iNav > 0 && iNavAdm > 0, 'as duas barras existem');
const nav = html.slice(iNav, html.indexOf('</nav>', iNav) + 6);
const navAdm = html.slice(iNavAdm, html.indexOf('</nav>', iNavAdm) + 6);
ok(/^<nav[^>]*>\n\s*<span class="tb-ind" aria-hidden="true"><\/span>\n/.test(nav), '🧨 a barra do aluno tem o destaque (.tb-ind) como primeiro filho');
ok(/^<nav[^>]*>\n\s*<span class="tb-ind" aria-hidden="true"><\/span>\n/.test(navAdm), '🧨 a barra do professor tem o destaque (.tb-ind) como primeiro filho');
ok(html.split(IND).length === 3, 'um destaque por barra, dois no total');

// ── CSS: tudo dentro do corte do celular; o destaque desliza por transform; reduzir movimento zera.
const iBloco = html.indexOf('/* ANIMAÇÃO NA TROCA ENTRE OS BOTÕES DAS BARRAS DE BAIXO');
ok(iBloco > 0, 'bloco de CSS da animação existe');
const bloco = iBloco > 0 ? html.slice(iBloco, html.indexOf('/* MENU LATERAL NOVO', iBloco)) : '';
const iMed = bloco.indexOf('@media (max-width:820px){');
const med = iMed >= 0 ? bloco.slice(iMed, bloco.indexOf('\n}\n', iMed)) : '';
ok(iMed > 0, '🧨 as regras da animação ficam no corte do celular (820px), o mesmo das barras: no computador nada muda');
const regra = (sel) => { const m = med.match(new RegExp('\\n  ' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : ''; };
const ind = regra('.tb-ind');
ok(/position:absolute/.test(ind) && /pointer-events:none/.test(ind), 'o destaque fica fora do fluxo (não empurra os botões) e não pega toque');
ok(/border-radius:26px/.test(ind), 'o destaque tem a mesma pílula do botão aceso (26px)');
ok(/background:rgba\(255,255,255,\.1\)/.test(ind) && /html\[data-theme="light"\] \.tb-ind\{background:rgba\(26,39,68,\.08\)\}/.test(med), 'o destaque tem o mesmo fundo do botão aceso de hoje (escuro e claro)');
const tr = (ind.match(/transition:([^;]*)/) || [])[1] || '';
const durTr = +((tr.match(/transform (\.\d+|\d+(?:\.\d+)?)s/) || [])[1] || NaN);
ok(durTr >= 0.2 && durTr <= 0.3, '🧨 o destaque desliza por transform em ~0,25 s (' + tr + ')');
ok(/transform [^,]*cubic-bezier\(/.test(tr) || /transform [^,]*ease-out/.test(tr), 'curva suave (desacelera no fim)');
ok(/opacity:0/.test(ind) && regra('.tabbar.tb-ind-on .tb-ind') === 'opacity:1', '🧨 o destaque só aparece depois de posto (tb-ind-on), nunca no canto errado');
ok(regra('.tabbar.tb-ind-on .tb-it.on') === 'background:transparent', '🧨 com o destaque posto, o botão aceso não pinta o próprio fundo (sem fundo duplo)');
ok(/html\[data-theme="light"\] \.tb-it\.on\{color:var\(--blue\);background:rgba\(26,39,68,\.08\)\}/.test(html), 'sem o destaque (antes do JS) continua valendo o fundo do próprio botão aceso');
ok(/position:relative/.test(regra('.tabbar .tb-it')) && /z-index:1/.test(regra('.tabbar .tb-it')), 'os botões ficam por cima do destaque');
ok(regra('.tb-ind.tb-ind-ja') === 'transition:none', '🧨 há o modo "vai direto" (sem transição) para o primeiro desenho e o reaparecimento');
const salta = regra('.tb-it.tb-salta svg'), entra = regra('.tb-entra');
const durSalta = +((salta.match(/animation:tbSalta (\.\d+|\d+(?:\.\d+)?)s/) || [])[1] || NaN);
const durEntra = +((entra.match(/animation:tbEntra (\.\d+|\d+(?:\.\d+)?)s/) || [])[1] || NaN);
ok(durSalta >= 0.15 && durSalta <= 0.25, '🧨 o ícone tocado cresce e volta em ~0,2 s (' + salta + ')');
ok(durEntra >= 0.15 && durEntra <= 0.2, '🧨 a tela nova entra esmaecendo em 0,15–0,2 s (' + entra + ')');
const kSalta = (bloco.match(/@keyframes tbSalta\{([^\n]*)\}\n/) || [])[1] || '';
ok(/0%\{transform:scale\(1\)\}/.test(kSalta) && /\{transform:scale\(1\.1[0-5]?\)\}/.test(kSalta) && /100%\{transform:scale\(1\)\}/.test(kSalta), 'o ícone vai de 1 a ~1,12 e volta a 1 (' + kSalta + ')');
const kEntra = (bloco.match(/@keyframes tbEntra\{([^\n]*)\}\n/) || [])[1] || '';
const desl = +((kEntra.match(/from\{opacity:0;transform:translateY\((\d+)px\)\}/) || [])[1] || NaN);
ok(desl >= 4 && desl <= 6 && /to\{opacity:1;transform:none\}/.test(kEntra), 'a tela entra de opacidade 0 e 4–6 px abaixo, e termina sem transform (' + kEntra + ')');
ok(!/display/.test(entra) && !/display/.test(kEntra), 'a entrada da tela não mexe em display');
const red = (bloco.match(/@media \(prefers-reduced-motion:reduce\)\{([^\n]*)\}\n/) || [])[1] || '';
ok(/\.tb-ind[,{][^}]*transition:none!important/.test(red), '🧨 reduzir movimento: o destaque não desliza');
ok(/\.tb-it\.tb-salta svg[,{][^}]*animation:none!important/.test(red) || /\.tb-it\.tb-salta svg,\.tb-entra\{animation:none!important\}/.test(red), '🧨 reduzir movimento: o ícone não cresce');
ok(/\.tb-entra\{animation:none!important\}/.test(red), '🧨 reduzir movimento: a tela não esmaece');

// ── Ganchos: as duas sincronizações posicionam o destaque depois de pintar o .on; os toques fazem o ícone crescer e a
// tela nova entrar; o observador de tamanho é ligado nas duas barras.
const sync = corpo('tabbarSync'), syncAdm = corpo('tabbarAdmSync'), ini = corpo('tabbarIniciar'), iniAdm = corpo('tabbarAdmIniciar');
ok(sync.indexOf('try{tabbarIndicador(bar);}catch(e){}') > sync.indexOf("b.classList.toggle('on',ativo);"), '🧨 tabbarSync posiciona o destaque depois de acender o botão');
ok(syncAdm.indexOf('try{tabbarIndicador(bar);}catch(e){}') > syncAdm.indexOf("b.classList.toggle('on',ativo);"), '🧨 tabbarAdmSync posiciona o destaque depois de acender o botão');
ok(ini.includes('try{tabbarIndicadorObservar(bar);}catch(e){}') && iniAdm.includes('try{tabbarIndicadorObservar(bar);}catch(e){}'), 'as duas barras observam o próprio tamanho (girar o celular, reaparecer)');
ok(ini.includes('try{tabbarSalta(b);}catch(e){}') && iniAdm.includes('try{tabbarSalta(b);}catch(e){}'), 'os dois toques fazem o ícone crescer');
ok(ini.indexOf('tabbarEntra(nova)') > ini.indexOf('goPanel(b.dataset.tab);'), 'aluno: a tela nova entra esmaecendo, depois de aberta (não atrasa a navegação)');
ok(iniAdm.indexOf("tabbarEntra(document.getElementById('adm-main'))") > iniAdm.indexOf('renderAdmSec(sec);'), 'professor: a seção nova entra esmaecendo, depois de aberta');

// ── Comportamento, num DOM simulado (sem motor de layout: as medidas dos botões são dadas à mão).
const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body>' +
  '<div id="app-screen" style="display:none"><div class="panel on" id="panel-dash"></div><div class="panel" id="panel-cursos"></div>' +
  '<div class="panel" id="panel-resu"></div><div class="panel" id="panel-quest"></div><div class="panel" id="panel-adm"><div id="adm-main"></div></div>' +
  '<button id="adm-menu-btn" aria-expanded="false"></button></div>' + nav + navAdm +
  '</body>', { runScripts: 'outside-only', virtualConsole: vc, pretendToBeVisual: true });
const w = dom.window;
w.eval('var reduz=false;window.matchMedia=function(q){return {matches:/prefers-reduced-motion: reduce/.test(q)&&reduz};};' +
  'var admCurrentSec="analytics";var secs=[];var menuAluno=0;var vidsAberto="",vidsAbrirEm=0,vidsBusca="",vidsArea="";' +
  'function isQotdOwner(){return true;}function toggleMobileNav(){menuAluno++;}' +
  'function goPanel(id){document.querySelectorAll(".panel").forEach(function(p){p.classList.remove("on");});var el=document.getElementById("panel-"+id);if(el)el.classList.add("on");tabbarSync(id);}' +
  'function renderAdmSec(s){secs.push(s);admCurrentSec=s;tabbarAdmSync(s);}');
['tabbarSync', 'tabbarVideo', 'tabbarCampoDeTexto', 'tabbarIniciar', 'tabbarAdmSync', 'tabbarAdmIniciar', 'toggleAdminNav', 'closeAdminNav',
  'tabbarMovimentoReduzido', 'tabbarIndicador', 'tabbarIndicadorObservar', 'tabbarSalta', 'tabbarEntra'].forEach((n) => w.eval(corpo(n)));
w.eval(html.slice(html.indexOf('var TABBAR_ESCONDE='), html.indexOf('\nfunction tabbarSync(')));
w.eval(html.slice(html.indexOf('var TABBAR_ADM_ALVO='), html.indexOf('\nfunction tabbarAdmSync(')));
const doc = w.document, body = doc.body, app = doc.getElementById('app-screen');
// Medidas: barra em x=12 (largura 366); cinco botões de 70,8 px a partir de x=18, com 6 px de folga em cima.
let largura = 70.8;
function mede(barId) {
  const bar = doc.getElementById(barId);
  bar.getBoundingClientRect = () => ({ left: 12, top: 770, width: 366, height: 64, right: 378, bottom: 834 });
  [...bar.querySelectorAll('.tb-it')].forEach((b, i) => {
    b.getBoundingClientRect = () => {
      const escondida = w.getComputedStyle(bar).display === 'none';
      return escondida ? { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 } : { left: 18 + i * largura, top: 776, width: largura, height: 52, right: 18 + (i + 1) * largura, bottom: 828 };
    };
  });
  // Registra cada vez que o destaque vai "direto" (sem deslizar).
  const ind = bar.querySelector('.tb-ind');
  ind.__diretos = 0;
  const add = ind.classList.add.bind(ind.classList);
  ind.classList.add = (...c) => { if (c.includes('tb-ind-ja')) ind.__diretos++; return add(...c); };
  return { bar, ind };
}
const A = mede('tabbar'), P = mede('tabbar-adm');
const esperado = (i) => 'translate(' + (6 + i * largura) + 'px,6px)';
const pos = (x) => x.ind.style.transform;

// Aluno entra: primeiro desenho vai direto ao Início.
app.style.display = 'flex';
w.eval('tabbarSync("dash")');
ok(A.bar.classList.contains('tb-ind-on'), '🧨 aluno: destaque posto no primeiro desenho');
ok(pos(A) === esperado(0) && A.ind.style.width === largura + 'px' && A.ind.style.height === '52px', '🧨 aluno: destaque em cima do Início, com a largura e a altura do botão (' + pos(A) + ', ' + A.ind.style.width + ')');
ok(A.ind.__diretos === 1 && !A.ind.classList.contains('tb-ind-ja'), '🧨 primeiro desenho: vai direto, sem deslizar (e devolve a transição)');
// Troca: desliza (não vai direto).
w.eval('tabbarIniciar()');
const tocaA = (t) => doc.querySelector('#tabbar [data-tab="' + t + '"] span').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
tocaA('quest');
ok(pos(A) === esperado(3), '🧨 tocar Questões leva o destaque até Questões (' + pos(A) + ')');
ok(A.ind.__diretos === 1, '🧨 com a barra à vista, a troca desliza (não vai direto)');
ok(doc.querySelector('#tabbar [data-tab="quest"]').classList.contains('tb-salta'), 'o ícone tocado cresce (tb-salta)');
ok(doc.getElementById('panel-quest').classList.contains('tb-entra') && !doc.getElementById('panel-dash').classList.contains('tb-entra'), '🧨 a tela nova (e só ela) entra esmaecendo');
ok(w.eval('document.querySelector(".panel.on").id') === 'panel-quest', 'a navegação acontece na hora (o esmaecimento não atrasa nada)');
doc.getElementById('panel-quest').classList.remove('tb-entra');
tocaA('quest');
ok(!doc.getElementById('panel-quest').classList.contains('tb-entra'), 'tocar no botão que já está aceso não esmaece a tela');
// Tela fora da barra acende "Mais": o destaque vai junto (mesma regra do botão aceso).
w.eval('goPanel("calc");tabbarSync("calc")');
ok(pos(A) === esperado(4), '🧨 tela do menu acende "Mais" e o destaque vai para "Mais" (' + pos(A) + ')');
// "Mais" só abre o menu: o destaque não sai do lugar.
tocaA('cursos');
const antesMais = pos(A);
tocaA('mais');
ok(w.eval('menuAluno') === 1 && pos(A) === antesMais && pos(A) === esperado(1), '🧨 tocar "Mais" abre o menu e o destaque fica no botão aceso (' + pos(A) + ')');
// Barra escondida (teclado, vídeo, tela sem barra): não mede; ao voltar, vai direto ao botão novo.
A.bar.style.display = 'none';
w.eval('tabbarSync("resu")');
ok(!A.bar.classList.contains('tb-ind-on') && pos(A) === esperado(1), '🧨 barra escondida: o destaque sai de cena e não é medido (' + pos(A) + ')');
A.bar.style.display = '';
const d0 = A.ind.__diretos;
w.eval('tabbarSync("resu")');
ok(pos(A) === esperado(2) && A.ind.__diretos === d0 + 1 && A.bar.classList.contains('tb-ind-on'), '🧨 a barra reaparece com o destaque já no botão novo, sem deslizar');
// Tamanho muda (sem ResizeObserver no DOM simulado: ouve o resize da janela): reposiciona direto.
largura = 60;
const d1 = A.ind.__diretos;
w.dispatchEvent(new w.Event('resize'));
ok(pos(A) === esperado(2) && A.ind.style.width === '60px' && A.ind.__diretos === d1 + 1, '🧨 girar o celular / mudar a largura: destaque reposto direto no botão aceso (' + pos(A) + ', ' + A.ind.style.width + ')');
largura = 70.8; w.dispatchEvent(new w.Event('resize'));
// Sem botão aceso (não deve acontecer): o destaque some em vez de ficar num lugar errado.
doc.querySelectorAll('#tabbar .tb-it').forEach((b) => b.classList.remove('on'));
w.eval('tabbarIndicador(document.getElementById("tabbar"))');
ok(!A.bar.classList.contains('tb-ind-on'), 'sem botão aceso, sem destaque');
w.eval('tabbarSync("dash")');

// Reduzir movimento: sem crescer o ícone e sem esmaecer a tela (o deslize é zerado pelo CSS).
w.eval('reduz=true');
doc.querySelectorAll('.tb-salta,.tb-entra').forEach((e) => e.classList.remove('tb-salta', 'tb-entra'));
const telaAntes = w.eval('document.querySelector(".panel.on").id');
tocaA('resu');
ok(telaAntes !== 'panel-resu' && w.eval('document.querySelector(".panel.on").id') === 'panel-resu', 'reduzir movimento: a troca de tela acontece (' + telaAntes + ' → resu)');
ok(!doc.querySelector('#tabbar .tb-salta') && !doc.querySelector('.tb-entra'), '🧨 reduzir movimento: o toque não liga tb-salta nem tb-entra');
ok(pos(A) === esperado(2), 'reduzir movimento: o destaque continua indo para o botão certo');
w.eval('reduz=false');

// Professor: mesma coisa na barra dele.
app.classList.add('admin-mode');
w.eval('tabbarSync("adm")');
ok(body.classList.contains('tabbar-adm-on') && P.bar.classList.contains('tb-ind-on') && pos(P) === esperado(0), '🧨 professor: destaque posto no Painel no primeiro desenho (' + pos(P) + ')');
w.eval('tabbarAdmIniciar()');
const tocaP = (t) => doc.querySelector('#tabbar-adm [data-tab="' + t + '"] span').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const dP = P.ind.__diretos;
tocaP('vids');
ok(pos(P) === esperado(2) && P.ind.__diretos === dP, '🧨 professor: tocar Videoaulas desliza o destaque até Videoaulas (' + pos(P) + ')');
ok(doc.querySelector('#tabbar-adm [data-tab="vids"]').classList.contains('tb-salta'), 'professor: o ícone tocado cresce');
ok(doc.getElementById('adm-main').classList.contains('tb-entra'), '🧨 professor: a seção nova entra esmaecendo');
doc.getElementById('adm-main').classList.remove('tb-entra');
w.eval('vidsAberto="x"');
w.eval('renderAdmSec=(function(r){return function(s){if(s==="vids"&&admCurrentSec==="vids")return;r(s);};})(renderAdmSec)');
tocaP('vids');
ok(!doc.getElementById('adm-main').classList.contains('tb-entra'), 'professor: tocar na seção que já está aberta não esmaece');
tocaP('stories');
ok(pos(P) === esperado(3), 'professor: Q. do Dia leva o destaque (' + pos(P) + ')');
w.eval('renderAdmSec("mural")');
ok(pos(P) === esperado(4), '🧨 professor: seção do menu acende "Mais" e o destaque vai junto (' + pos(P) + ')');
const antesMaisP = pos(P);
tocaP('mais');
ok(body.classList.contains('admin-menu-open') && pos(P) === antesMaisP, 'professor: "Mais" abre o menu e o destaque fica onde estava');

// Com ResizeObserver no aparelho, é ele que avisa a mudança de tamanho (e o reaparecimento da barra).
const dom2 = new JSDOM('<!doctype html><body>' + nav + '</body>', { runScripts: 'outside-only', virtualConsole: vc });
dom2.window.eval('var vistos=[];window.ResizeObserver=function(cb){this.observe=function(el){vistos.push(el.id);cb([]);};};function tabbarIndicador(){vistos.push("medir");}');
dom2.window.eval(corpo('tabbarIndicadorObservar'));
dom2.window.eval('tabbarIndicadorObservar(document.getElementById("tabbar"));tabbarIndicadorObservar(document.getElementById("tabbar"))');
ok(dom2.window.eval('vistos.join()') === 'tabbar,medir', 'usa ResizeObserver quando existe, uma vez só por barra (' + dom2.window.eval('vistos.join()') + ')');

if (falhas.length) {
  console.error('test-tabbar-animacao: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-tabbar-animacao: ok');
