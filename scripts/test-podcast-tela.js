'use strict';
// PODCASTS: TELA DO EPISÓDIO E BOTÃO COMPARTILHAR (22/12/2026). Professor, com prints do Spotify: tocar no card abre o
// episódio numa tela única, com setinha de voltar, no aluno e no professor; e "Compartilhar" leva a imagem do episódio ao
// WhatsApp, aos Stories e aos outros aplicativos.
// 🧨 Os modos de quebrar isto em silêncio:
//  - a tela criar um segundo <audio> (dois sons) ou parar o que estava tocando ao abrir ou voltar;
//  - o play, o "Ler mais", as Referências ou o "Marcar como ouvido" do card passarem a abrir a tela;
//  - o episódio só para assinantes ganhar player, capítulos tocáveis ou "ouvido" para quem não assina;
//  - o WhatsApp voltar a receber a foto no lugar do link, ou o Stories receber texto junto (o Instagram some das opções).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) { falhas.push('sumiu a função ' + nome); return ''; }
  let d = 0; const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i + 1, k + 1); } }
  return '';
}
const linha = (re) => { const m = html.match(re); if (!m) falhas.push('sumiu: ' + re); return m ? m[0] : ''; };
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<body><div id="pod-list" class="pod-area"></div><div id="adm-pod-lista" class="pod-area"></div></body>', { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc });
const W = dom.window, doc = W.document;
W.HTMLMediaElement.prototype.play = function () { this._p = true; this.dispatchEvent(new W.Event('play')); return Promise.resolve(); };
W.HTMLMediaElement.prototype.pause = function () { if (!this._p) return; this._p = false; this.dispatchEvent(new W.Event('pause')); };
W.HTMLMediaElement.prototype.load = function () {};
Object.defineProperty(W.HTMLMediaElement.prototype, 'paused', { get() { return !this._p; }, configurable: true });
Object.defineProperty(W.HTMLMediaElement.prototype, 'ended', { get() { return false; }, configurable: true });
Object.defineProperty(W.HTMLMediaElement.prototype, 'duration', { get() { return this._d === undefined ? NaN : this._d; }, configurable: true });
Object.defineProperty(W.HTMLMediaElement.prototype, 'currentTime', { get() { return this._t || 0; }, set(v) { this._t = v; }, configurable: true });
W.URL.createObjectURL = () => 'blob:x'; W.URL.revokeObjectURL = () => {};
W.Element.prototype.getClientRects = () => [1];
let pontoFino = true;
W.matchMedia = (q) => ({ matches: /reduced-motion/.test(q) ? true : /coarse/.test(q) ? !pontoFino : false });
const ctx = vm.createContext(dom.getInternalVMContext());
const salvo = { ls: {}, share: [], copia: 0, avisos: [] };
ctx.__salvo = salvo;
vm.runInContext(`
  var DB={podOuvidos:{}},podDurCache={},podVel=1,marcou=0;
  var podcasts=[
    {title:'FD 114 - Nova diretriz da ADA 2027: o que mudou',area:'Diabetes',at:114,audio:'a.mp3',desc:'Neste FD vamos comentar a diretriz.\\n\\nCapítulos:\\n00:00 Abertura\\n00:51 A diretriz de 2027\\n1:02:03 Resumo'},
    {title:'FD 112 - Hipoaldosteronismo',area:'Adrenal',at:112,audio:'b.mp3',desc:'Texto.\\nReferencias:\\nBornstein 2016\\nSpeiser 2018'},
    {title:'FD 113 - Só para assinantes',area:'Tireoide',at:113,soAssinante:true,desc:'Texto.\\n00:00 Abertura'}
  ];
  function lsGet(k){return __salvo.ls[k];} function lsSet(k,v){__salvo.ls[k]=v;} function persist(){}
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function podArea(p){return p.area;} function rotuloSubesp(v){return v;} function podDataStr(){return '22/12/2026';} function podDurTxt(){return '20 min';} function podTempoInicial(){return '0:00';}
  function podcastPlayerHTML(){return '<iframe></iframe>';} function admIco(n){return '<svg data-ico="'+n+'"></svg>';} function textoCompra(s){return s;}
  function podSubClasse(){return 'tag';} function podCardPinta(c,ok){marcou++;c.classList.toggle('pod-ouvido',ok);} function notify(m){__salvo.avisos.push(m);}
  function isAppLoja(){return false;} function appNativoIOS(){return false;} function podMaisLigar(){}
`, ctx);
vm.runInContext((html.match(/\nvar POD_REF_CAB=[^\n]+\n/) || [''])[0] + (html.match(/\nvar POD_ABERTURA=[^\n]+\n/) || [''])[0]
  + [/\nvar POD_ICO_OUVIR=[^\n]+\n/, /\nvar POD_ICO_PLAY=[^\n]+\n/, /\nvar POD_ICO_PAUSA=[^\n]+\n/, /\nvar POD_VELS=[^\n]+\n/, /\nvar podTela=null[^\n]+\n/, /\nvar POD_ICO_VOLTA=[^\n]+\n/, /\nvar POD_ICO_COMP=[^\n]+\n/, /\nvar POD_ICO_WA=[^\n]+\n/, /\nvar POD_ICO_IG=[^\n]+\n/, /\nvar POD_ICO_LINK=[^\n]+\n/, /\nvar POD_ICO_MAIS=[^\n]+\n/, /\nvar POD_FUNDOS=[^\n]+\n/].map(linha).join(''), ctx);
['podSemAbertura', 'podDescParagrafos', 'podDescPartes', 'podDescLinhaHTML', 'podOuvidosMapa', 'podKey', 'podOuvido', 'podMarcaOuvido', 'podPorChave', 'podBotaoOuvidoInner', 'podBotaoOuvidoHTML', 'podTituloPartes', 'podPlayerHTML',
  'podTrancado', 'podPrivado', 'podCadeadoHTML', 'podToca', 'podVelTxt', 'podTempoTxt', 'podCardHTML', 'podIcoPulo', 'podCapitulos', 'podSlug', 'podLinkEpisodio', 'podTitJunto', 'podTelaAudio', 'podCapaHTML', 'podTelaHTML', 'podTelaPinta', 'podTelaToca', 'podTelaVai',
  'podTelaAbre', 'podTelaFecha', 'podTelaLigar', 'podTelaOuvido', 'podArteLinhas', 'podCompAbre', 'podCompFecha'].forEach((n) => vm.runInContext(corpo(n), ctx));
const run = (c) => vm.runInContext(c, ctx);
const q = (s) => doc.querySelector(s);
const clica = (e) => e.dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true }));
const tecla = (k) => doc.dispatchEvent(new W.KeyboardEvent('keydown', { key: k, bubbles: true }));

(async () => {
  q('#pod-list').innerHTML = '<div class="pod-grade">' + run("podcasts.map(podCardHTML).join('')") + '</div>';
  q('#adm-pod-lista').innerHTML = '<article class="pod-card" data-pod-key="' + run('podKey(podcasts[0])') + '"><h3 class="pod-nome"><button type="button" class="pod-abre">x</button></h3><select><option>Diabetes</option></select><div class="pod-player"><audio data-pod-audio="' + run('podKey(podcasts[0])') + '" src="a.mp3"></audio></div></article>';
  run('podTelaLigar();podTelaLigar()');
  const c = doc.querySelectorAll('#pod-list .pod-card'), a = c[0].querySelector('audio');
  ok(c[0].querySelector('.pod-nome > button.pod-abre') && /ADA 2027/.test(c[0].querySelector('.pod-abre').textContent), 'o título do card é um botão (abre pelo teclado)');

  // 1) o que abre e o que não abre
  clica(c[0].querySelector('.pod-desc'));
  ok(q('.pod-tela') && doc.querySelectorAll('.pod-tela').length === 1, '🧨 tocar no card abre a tela do episódio');
  ok(q('.pod-tela h2').textContent === 'Nova diretriz da ADA 2027: o\u00a0que mudou', 'título sem o número e com o "o" preso à palavra seguinte');
  ok(!q('.pod-tela audio'), '🧨 a tela não cria outro <audio>: controla o do card');
  ok(doc.body.style.overflow === 'hidden', 'o fundo não rola com a tela aberta');
  clica(q('[data-pt="volta"]'));
  ok(!q('.pod-tela') && doc.body.style.overflow === '', 'a setinha volta à lista');
  [c[0].querySelector('.pod-player'), c[0].querySelector('[data-pod-play]'), c[0].querySelector('[data-pod-ouvido]'), c[1].querySelector('summary') || c[1].querySelector('details'), q('#adm-pod-lista select')].forEach((e, i) => {
    ok(e, 'elemento ' + i + ' do card existe'); if (e) clica(e); ok(!q('.pod-tela'), '🧨 o controle ' + i + ' do card continua no card, sem abrir a tela'); run('podTelaFecha(true)');
  });

  // 2) áudio
  clica(c[0].querySelector('.pod-abre')); a._d = 1194;
  clica(q('[data-pt="play"]'));
  ok(a._p === true && q('[data-pt="play"]').getAttribute('aria-label') === 'Pausar', 'o play da tela toca o áudio do card');
  const caps = doc.querySelectorAll('[data-pt-cap]');
  ok(caps.length === 3 && caps[1].getAttribute('data-pt-cap') === '51' && caps[2].getAttribute('data-pt-cap') === '3723', 'capítulos da descrição, com hora quando há');
  ok(!/00:51/.test(q('.pt-desc').textContent) && !/Capítulos/.test(q('.pt-desc').textContent), 'a minutagem não se repete no texto');
  clica(caps[1]); ok(a.currentTime === 51 && caps[1].classList.contains('atual'), '🧨 tocar no capítulo leva o áudio ao ponto e o acende');
  clica(q('[data-pt="mais"]')); ok(a.currentTime === 66, 'avança 15 s'); clica(q('[data-pt="menos"]')); clica(q('[data-pt="menos"]')); ok(a.currentTime === 36, 'volta 15 s');
  const r = q('[data-pt-barra]'); r.value = '500'; r.dispatchEvent(new W.Event('input', { bubbles: true })); ok(a.currentTime === 36, 'arrastar ainda não mexe no áudio'); r.dispatchEvent(new W.Event('change', { bubbles: true })); ok(a.currentTime === 597, 'soltar a barra leva o áudio ao ponto');
  tecla('Escape'); ok(!q('.pod-tela') && a._p === true, '🧨 voltar não interrompe o episódio');
  clica(c[1].querySelector('.pod-abre')); clica(q('[data-pt="play"]')); ok(a._p === false && c[1].querySelector('audio')._p === true, '🧨 um episódio por vez');
  ok(doc.querySelectorAll('.pt-refs li').length === 2, 'referências na tela');
  clica(q('[data-pt="ouvido"]')); ok(run('podOuvido(podcasts[1])') && c[1].classList.contains('pod-ouvido') && q('[data-pt="ouvido"]').classList.contains('feito'), '"Marcar como ouvido" vale na tela e no card');
  run('podTelaFecha(true)');

  // 3) professor e cadeado
  clica(q('#adm-pod-lista .pod-abre')); ok(q('.pod-tela') && !q('[data-pt="ouvido"]') && q('.pt-acoes [data-pt="comp"]'), 'professor: a mesma tela, com Compartilhar e sem "ouvido"'); run('podTelaFecha(true)');
  clica(c[2].querySelector('.pod-abre'));
  ok(q('.pod-tela .pod-lk') && !q('[data-pt-barra]') && !q('[data-pt-cap]') && !q('[data-pt="ouvido"]'), '🧨 episódio só para assinantes: cadeado, sem player nem capítulo tocável');
  ok(q('.pt-caps li').textContent === '0:00Abertura', 'os capítulos do episódio trancado aparecem só como texto'); run('podTelaFecha(true)');

  // 4) compartilhar
  ok(html.indexOf('Compartilhar nos Stories') < 0, 'o botão chama-se só "Compartilhar"');
  run("var F=function(){return Promise.resolve({toBlob:function(cb){cb(new Blob(['x'],{type:'image/png'}));}});};podArteCanvas=F;");
  const espera = () => new Promise((s) => setTimeout(s, 20));
  Object.defineProperty(W.navigator, 'clipboard', { value: { writeText: (t) => { salvo.copia = t; return Promise.resolve(); } }, configurable: true });
  const ops = () => [...doc.querySelectorAll('.pc-op')].filter((x) => !x.hidden).map((x) => x.getAttribute('data-pc')).join();
  const LINK = 'https://www.endodirect.com.br/podcast/fd-114';
  clica(c[0].querySelector('.pod-abre')); ok(/^\s*Compartilhar\s*$/.test(q('.pt-acoes [data-pt="comp"]').textContent), 'rótulo do botão'); clica(q('.pt-acoes [data-pt="comp"]')); await espera();
  ok(ops() === 'whats,link,baixa', 'computador: WhatsApp, copiar link e salvar a imagem: ' + ops());
  ok(q('[data-pc="whats"]').getAttribute('href') === 'https://wa.me/?text=' + encodeURIComponent(LINK) && q('[data-pc="whats"]').target === '_blank', '🧨 o WhatsApp leva o LINK do episódio, não a foto (professor, 22/12)');
  clica(q('[data-pc="link"]')); await espera(); ok(salvo.copia === LINK && /Link copiado/.test(salvo.avisos.join()), 'copiar link');
  clica(q('[data-pc-fundo="preto"]')); await espera(); ok(salvo.ls.pod_fundo === 'preto' && q('[data-pc-fundo="preto"]').getAttribute('aria-pressed') === 'true', 'a cor escolhida fica guardada');
  tecla('Escape'); ok(!q('.pod-comp') && q('.pod-tela'), 'Esc fecha só a folha de compartilhar');
  pontoFino = false; W.navigator.canShare = (d) => !!(d.files && d.files.length); W.navigator.share = (d) => { salvo.share.push(d); return Promise.resolve(); };
  clica(q('.pt-cab [data-pt="comp"]')); await espera();
  ok(ops() === 'whats,stories,link,baixa,mais', 'celular: WhatsApp, Stories, copiar link, salvar foto e Mais: ' + ops());
  clica(q('[data-pc="stories"]')); ok(salvo.share.length === 1 && salvo.share[0].files[0].name === 'endodirect-fd-114.png' && !salvo.share[0].url && !salvo.share[0].text, '🧨 Stories: só a imagem, no próprio toque');
  clica(q('[data-pc="mais"]')); ok(salvo.share.length === 2 && salvo.share[1].url === LINK && !salvo.share[1].files, '🧨 Mais: só o link');

  // 5) imagem: linhas parejas, sem palavra solta, com reticências no excesso
  const med = '{measureText:function(s){return {width:s.length*10};}}';
  const l = run("podArteLinhas(" + med + ",'Nova diretriz da ADA 2027: o que mudou em relação a 2026',240,4)");
  ok(l.length === 3 && l[2].replace(/\u00a0/g, ' ').split(' ').length > 1, 'a última linha da imagem não fica com uma palavra só: ' + JSON.stringify(l));
  const lg = run("podArteLinhas(" + med + ",'" + 'palavra '.repeat(40).trim() + "',240,4)"); ok(lg.length === 4 && /…$/.test(lg[3]), 'título comprido: 4 linhas e reticências');
  const art = corpo('podArteCanvas'); ok(/W=1080,H=1920/.test(art) && !/fetch\(|currentUser/.test(art), 'imagem 1080×1920 feita no aparelho, sem dado do aluno');
  const css = (html.match(/\.pod-tela\{[^}]+\}/) || [''])[0]; ok(+(css.match(/z-index:(\d+)/) || [])[1] > 950, 'a tela cobre a faixa da barra de status do iPhone (body::after, 950)');
  if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
  console.log('OK: tela do episódio e compartilhar');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
