// Regressão: EPISÓDIO COMPLETO SÓ PARA ASSINANTES (22/12/2026). Professor, sobre fechar o acesso ao áudio do nosso
// servidor: "pode ser"; "Quem pode ouvir os episódios completos?": "Só assinantes".
//  - o áudio sobe para o bucket PRIVADO `assinantes`, e o item não guarda endereço público;
//  - quem não assina recebe o episódio sem o caminho e com `soAssinante`: título e descrição, cadeado e "Ver planos"
//    (no app das lojas, sem o botão e sem convite à compra);
//  - quem assina ouve pelo endereço assinado, pedido ao desenhar os cartões e refeito se expirar, do mesmo ponto;
//  - no banco, a regra é a mesma do resto (escopo `plano`), e os episódios do feed seguem abertos a todos.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const sql = fs.readFileSync(path.join(raiz, 'supabase', 'podcasts-so-assinantes.sql'), 'utf8');
const falhas = [];
function ok(c, m) { if (!c) falhas.push(m); }
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', html.indexOf(')', i)); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}
const linha = (re) => (html.match(re) || [''])[0];
const espera = () => new Promise((r) => setTimeout(r, 0));

(async () => {
  const dom = new JSDOM('<!doctype html><body><div class="pod-area" id="pod-list"></div></body>', { runScripts: 'outside-only' });
  const W = dom.window;
  Object.defineProperty(W.HTMLMediaElement.prototype, 'paused', { get() { return !this._p; }, configurable: true });
  Object.defineProperty(W.HTMLMediaElement.prototype, 'duration', { get() { return this._d === undefined ? NaN : this._d; }, configurable: true });
  Object.defineProperty(W.HTMLMediaElement.prototype, 'currentTime', { get() { return this._t || 0; }, set(v) { this._t = v; }, configurable: true });
  W.HTMLMediaElement.prototype.play = function () { this._p = true; this._srcAoTocar = this.getAttribute('src'); this.dispatchEvent(new W.Event('play')); return Promise.resolve(); };
  W.HTMLMediaElement.prototype.pause = function () { if (!this._p) return; this._p = false; this.dispatchEvent(new W.Event('pause')); };
  W.eval(`
    var __pedidos=[],__falha=false,__avisos=[],__planos=0,__app=false,currentUser={email:'x'},DB={podOuvidos:{}};
    var podcasts=[
      {title:'FD 114 - Completo',area:'Diabetes',at:3,tipo:'arquivo',bucket:'assinantes',path:'podcasts/2026/fd114.mp3',audio:'',desc:'Texto.'},
      {title:'FD 113 - Do feed',area:'Diabetes',at:2,tipo:'rss',audio:'https://anchor.fm/x.mp3',desc:'Texto.'},
      {title:'FD 115 - Completo',area:'Diabetes',at:4,tipo:'arquivo',soAssinante:true,desc:'Texto do 115.'}
    ];
    function getSupabaseClient(){return {storage:{from:function(b){return {createSignedUrl:function(p,s){__pedidos.push([b,p,s]);
      return Promise.resolve(__falha?{error:new Error('negado')}:{data:{signedUrl:'https://auth.exemplo/sign/'+b+'/'+p+'?token='+__pedidos.length}});}};}}};}
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
    function notify(m){__avisos.push(m);}function showAssineScreen(){__planos++;}function isDegustacao(){return true;}
    function textoCompra(s,a){return __app?a:s;}function admIco(n){return '<svg data-ico="'+n+'"></svg>';}
    function podArea(p){return p.area;}function rotuloSubesp(v){return v;}function podSubClasse(){return 'tag';}
    function podDataStr(){return '';}function podDurTxt(){return '';}function podDurGuarda(){}function podTempoInicial(){return '0:00';}
    function podDescPartes(t){return {texto:t?[t]:[],links:[],refs:[]};}function podDescLinhaHTML(x){return '<p>'+x+'</p>';}
    function podCardAdmHTML(){return '<div class="adm"></div>';}function podcastPlayerHTML(){return '';}function lsSet(){}function lsGet(){}
  `);
  W.eval(linha(/\nvar POD_ICO_OUVIR=[^\n]+\n/) + linha(/\nvar POD_ICO_PLAY=[^\n]+\n/) + linha(/\nvar POD_ICO_PAUSA=[^\n]+\n/) + linha(/\nvar POD_VELS=[^\n]+\n/) + linha(/\nvar POD_LINK_S=[^\n]+\n/));
  ['podOuvidosMapa', 'podKey', 'podOuvido', 'podPorChave', 'podBotaoOuvidoInner', 'podBotaoOuvidoHTML', 'podTituloPartes', 'podVelTxt', 'podTempoTxt',
    'podPlayerPinta', 'podTrancado', 'podPrivado', 'podCadeadoHTML', 'podLink', 'podPrivSrc', 'podPrivLigar', 'podPrivFalhou', 'podToca', 'podPrivErro',
    'podPlayerHTML', 'podPlayerLigar', 'podCardHTML'].forEach((n) => W.eval(corpo(n)));
  const doc = W.document, lista = doc.getElementById('pod-list');
  const desenha = () => { lista.innerHTML = W.eval("podcasts.map(function(p){return podCardHTML(p);}).join('')"); };
  const clique = (el) => el.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
  W.eval('function podTelaLigar(){}'); // a tela do episódio tem teste próprio: test-podcast-tela.js
  W.eval('podPlayerLigar()');

  // 1. Quem não assina: cadeado, sem player, sem caminho e sem "Marcar como ouvido"
  desenha();
  const cards = () => lista.querySelectorAll('.pod-card');
  const lk = cards()[2];
  ok(lk.querySelector('.pod-lk [data-ico="cadeado"]') && /Episódio completo para assinantes/.test(lk.textContent) && !lk.querySelector('audio') && !lk.querySelector('[data-pod-play]'), '🧨 sem plano: cadeado no lugar do player');
  ok(/FD 115/.test(lk.textContent) && /Texto do 115/.test(lk.textContent), 'o título e a descrição continuam à vista');
  ok(!lk.querySelector('[data-pod-ouvido]') && cards()[1].querySelector('[data-pod-ouvido]'), 'sem "Marcar como ouvido" no episódio trancado (e com ele nos outros)');
  clique(lk.querySelector('[data-pod-planos]'));
  ok(W.eval('__planos') === 1, '"Ver planos" abre a tela de pacotes');
  W.eval('__app=true'); desenha();
  ok(!lista.querySelector('[data-pod-planos]') && /não liberado na sua conta/.test(cards()[2].textContent) && !/assinantes|planos/i.test(cards()[2].textContent), '🧨 app das lojas: sem botão e sem convite à compra');
  W.eval('__app=false'); desenha();

  // 2. Assinante: o endereço assinado chega antes do toque, sem baixar o áudio
  const a = cards()[0].querySelector('audio');
  ok(a.hasAttribute('data-pod-priv') && !a.hasAttribute('src') && a.getAttribute('preload') === 'none', '🧨 o cartão nasce sem endereço do arquivo');
  ok(cards()[1].querySelector('audio').getAttribute('src') === 'https://anchor.fm/x.mp3' && !cards()[1].querySelector('audio').hasAttribute('data-pod-priv'), 'episódio do feed continua com o endereço do feed');
  W.eval("podPrivLigar(document.getElementById('pod-list'))"); await espera();
  ok(a.getAttribute('src') === 'https://auth.exemplo/sign/assinantes/podcasts/2026/fd114.mp3?token=1', '🧨 endereço assinado posto ao desenhar: ' + a.getAttribute('src'));
  ok(JSON.stringify(W.eval('__pedidos')) === JSON.stringify([['assinantes', 'podcasts/2026/fd114.mp3', 21600]]), 'um pedido só, com validade de 6 horas');
  clique(cards()[0].querySelector('[data-pod-play]'));
  ok(!a.paused && /token=1/.test(a._srcAoTocar), '🧨 toca no próprio toque (iPhone)');
  desenha(); W.eval("podPrivLigar(document.getElementById('pod-list'))"); await espera();
  ok(W.eval('__pedidos').length === 1, 'redesenhar a lista reaproveita o endereço que ainda vale');

  // 3. Endereço expirado no meio: pede outro e continua do mesmo ponto
  const b = cards()[0].querySelector('audio');
  clique(cards()[0].querySelector('[data-pod-play]'));
  b._t = 600; b._d = 1800; b.dispatchEvent(new W.Event('timeupdate'));
  b._t = 0; b.dispatchEvent(new W.Event('error')); await espera(); await espera();
  ok(W.eval('__pedidos').length === 2 && /token=2/.test(b.getAttribute('src')) && !b.paused, '🧨 expirou: pede outro endereço e segue tocando');
  b.dispatchEvent(new W.Event('loadedmetadata'));
  ok(b.currentTime === 600, '🧨 continua do ponto em que estava: ' + b.currentTime);
  b.dispatchEvent(new W.Event('error')); await espera();
  ok(W.eval('__pedidos').length === 2 && W.eval('__avisos').length === 1, 'falha repetida: não fica pedindo sem parar, avisa');

  // 4. Sem permissão: não toca e avisa
  W.eval('podLinks={};__falha=true;__avisos=[];podcasts[0].at=9;'); desenha();
  W.eval("podPrivLigar(document.getElementById('pod-list'))"); await espera();
  const c = cards()[0].querySelector('audio');
  ok(!c.hasAttribute('src') && W.eval('__avisos').length === 0, 'falha ao desenhar não incomoda');
  clique(cards()[0].querySelector('[data-pod-play]')); await espera(); await espera();
  ok(c.paused && W.eval('__avisos').length === 1, 'ao tocar sem endereço, avisa');

  // 5. Envio pelo painel e fusão
  ok(/var SUPABASE_SUBS_BUCKET='assinantes';/.test(html), 'bucket privado');
  const h = html.slice(html.indexOf("var bp=document.getElementById('btn-adm-addpod');"));
  ok(/\},SUPABASE_SUBS_BUCKET\)\.then\(function\(r\)\{/.test(h.slice(0, 2500)), '🧨 o painel envia o áudio para o bucket privado');
  ok(/metadata:\{bucketName:bucket,/.test(corpo('uploadAdminAssetResumable')) && /uploadAdminAsset\(file,folder,bucket\)/.test(corpo('uploadAdminAssetResumable')), 'o envio em partes e o simples usam o bucket pedido');
  ok(/if\(bucket===SUPABASE_SUBS_BUCKET\)return '';/.test(corpo('assetUrlPublica')), 'o bucket privado não gera endereço público');
  const kf = W.eval('(function(){var o={' + linha(/\n  podcasts:function\(it\)\{return \(it\.src[^\n]+\n/) + '};return o.podcasts;})()');
  ok(kf({ title: 'FD 114', path: 'p/a.mp3', audio: 'https://publico/a.mp3' }) === kf({ title: 'FD 114', path: 'p/a.mp3', bucket: 'assinantes', audio: '' }), '🧨 a troca de endereço não duplica o episódio na fusão do painel');
  ok(!/signedUrl/.test(corpo('persistPodcasts')) && !/\.audio\s*=\s*u\b/.test(html), 'o endereço assinado nunca é gravado');
  ok(/podPrivLigar\(el\)/.test(corpo('renderPodcasts')) && /podPrivLigar\(document\.getElementById\('adm-pod-lista'\)\)/.test(html), 'as duas listas (aluno e professor) pedem o endereço ao desenhar');

  // 6. Banco
  ok(/values \('assinantes', 'assinantes', false,/.test(sql), '🧨 bucket criado como privado');
  ok(/endodirect_acessos_ativos\(\) @> array\['plano'\]/.test(sql), 'assinante = escopo `plano`, a regra do resto da plataforma');
  ok(/for select to authenticated\s+using \(bucket_id = 'assinantes' and \(select public\.endodirect_e_assinante\(\)\)\)/.test(sql) && !/to anon/.test(sql), '🧨 só conta com plano lê o arquivo');
  ok(/v - array\['audio','path','bucket','src','link'\]/.test(sql) && /v->>'tipo' = 'arquivo' and not coalesce\(p_assinante, false\)/.test(sql), '🧨 sem plano, o caminho não sai do servidor');

  if (falhas.length) { console.error('Podcast só para assinantes: ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - ')); process.exit(1); }
  console.log('ok: episódio completo só para assinantes (bucket privado, endereço assinado, cadeado para quem não assina)');
})().catch((e) => { console.error(e); process.exit(1); });
