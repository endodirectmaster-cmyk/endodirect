// PRÉVIA DA ABA VIDEOAULAS NO PAINEL DO PROFESSOR — prints em Chromium real.
//
// Pedido do professor (01/12/2026), com o print da aba aberta num capítulo dos
// Resumos: "Deixar esse layout mais moderno, bonito. E eficaz."
//
// O que este harness faz: serve uma CÓPIA do index.html (sem o sw.js), entra
// como PROFESSOR (sessão do Supabase falsa com e-mail de admin), abre
// Resumos → capítulo → aba Videoaulas e tira os prints nos dois temas, no
// computador (1366) e no celular (390), com e sem videoaula.
//
// Como rodar:  node scratchpad/videoaulas-painel-navegador/prints.js [pasta-de-saida]
'use strict';
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..', '..');
const SAIDA = process.argv[2] || path.join(__dirname, 'prints');
const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'videoaulas-serve-'));
const SERVE = path.join(TMP, 'serve');
const UID = '11111111-2222-3333-4444-555555555555';
const PROF = 'nakamura.epm79@gmail.com';

// ── 1. a cópia servida ──────────────────────────────────────────────────────
fs.mkdirSync(SERVE, { recursive: true });
fs.mkdirSync(SAIDA, { recursive: true });
let html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const WHATSNEW_VER = (html.match(/var WHATSNEW_VER='([^']+)'/) || [])[1] || '';
// Atalho para rodar JS na página. SÓ NA CÓPIA SERVIDA — nunca no arquivo do repositório.
// ⚠️ DENTRO da função anônima que embrulha o app (o index.html é um IIFE): num
// <script> solto o eval não veria `diretrizes` nem `renderAdmSec`.
const ANCORA = "(function(){\n'use strict';\n";
if (html.indexOf(ANCORA) < 0) throw new Error('não achei o começo do IIFE do index.html');
html = html.replace(ANCORA, ANCORA + 'window.__ev=function(s){return eval(s);};\n');
fs.writeFileSync(path.join(SERVE, 'index.html'), html);
['vendor', 'icons', 'img', 'professores'].forEach((d) => fs.cpSync(path.join(RAIZ, d), path.join(SERVE, d), { recursive: true }));
['growth-lms.js', 'manifest.webmanifest', 'logo.png.png', 'Icone - MD.png', 'Icone - MD 2.png']
  .forEach((f) => fs.copyFileSync(path.join(RAIZ, f), path.join(SERVE, f)));
// sw.js NÃO é copiado (a cópia servida não tem service worker).

// Três MP4 curtos de verdade, com cara de slide, para o player mostrar o primeiro quadro.
const VID = path.join(SERVE, 'v');
fs.mkdirSync(VID, { recursive: true });
[['a.mp4', 'Rastreio do HAP'], ['b.mp4', 'Confirmacao do diagnostico'], ['c.mp4', 'Subtipagem e conduta']]
  .forEach(([nome, texto]) => {
    execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-f', 'lavfi',
      '-i', 'color=c=0xeff3f9:s=1280x720:d=2:r=25',
      '-vf', "drawbox=x=0:y=0:w=1280:h=14:color=0x3b6fd4:t=fill,"
        + "drawtext=fontfile=/usr/share/fonts/opentype/inter/Inter-Bold.otf:text='" + texto
        + "':fontcolor=0x1a2744:fontsize=58:x=(w-text_w)/2:y=(h-text_h)/2-30,"
        + "drawtext=fontfile=/usr/share/fonts/opentype/inter/Inter-Regular.otf:text='Hiperaldosteronismo primario':fontcolor=0x5a6a8a:fontsize=30:x=(w-text_w)/2:y=(h-text_h)/2+60",
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(VID, nome)]);
  });

// PNG 1×1 transparente, para as imagens que a cópia servida não tem.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

function portaLivre() {
  return new Promise((res) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}

// ── 2. Supabase falso: sessão de PROFESSOR, sem rede e sem escrever nada ────
const FAKE_SUPABASE = `
(function(){
  var session={access_token:'t',user:{id:${JSON.stringify(UID)},email:${JSON.stringify(PROF)},user_metadata:{nome:'Nakamura'}}};
  function builder(){
    var st={single:false},b={};
    ['select','eq','neq','in','order','limit','upsert','insert','update','delete','gte','lte','is','contains','range']
      .forEach(function(m){b[m]=function(){return b;};});
    b.maybeSingle=function(){st.single=true;return b;};b.single=b.maybeSingle;
    b.then=function(ok,ko){return Promise.resolve({data:st.single?null:[],error:null}).then(ok,ko);};
    b.catch=function(ko){return b.then(null,ko);};
    return b;
  }
  var client={
    auth:{
      getSession:function(){return Promise.resolve({data:{session:session}});},
      getUser:function(){return Promise.resolve({data:{user:session.user}});},
      onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}};},
      signOut:function(){return Promise.resolve({error:null});}
    },
    rpc:function(nome){
      if(nome==='endodirect_member_provas_pagina')return Promise.resolve({data:{versao:'v',total:0,por_pagina:500,paginas:1,pagina:0,itens:[]},error:null});
      if(nome==='endodirect_member_content'||nome==='endodirect_member_content_sem_provas')
        return Promise.resolve({data:{acessos:['plano','plano:gold'],member:true,provas:[],adm_avisos:[],podcasts:[],mm_shared:[],fc_shared:[],adm_cursos:[],cursos:[],radar_hidden:[],acervo_totais:{provas:0,temas:{}}},error:null});
      if(nome==='endodirect_acessos_ativos')return Promise.resolve({data:['plano','plano:gold'],error:null});
      if(nome==='endodirect_member_resumos')return Promise.resolve({data:{diretrizes:[],diretrizes_temas:[]},error:null});
      return Promise.resolve({data:null,error:null});
    },
    from:function(){return builder();},
    storage:{from:function(){return {upload:function(){return Promise.resolve({data:null,error:null});},getPublicUrl:function(){return {data:{publicUrl:''}};}};}},
    channel:function(){var c={on:function(){return c;},subscribe:function(){return c;},unsubscribe:function(){}};return c;},
    removeChannel:function(){}
  };
  window.supabase={createClient:function(){return client;}};
})();`;

// ── 3. o capítulo da prévia ─────────────────────────────────────────────────
const CAP_BASE = {
  sub: 'Adrenal', tema: 'Hiperaldosteronismo Primário', titulo: 'Hiperaldosteronismo Primário',
  privado: true, tipo: 'capitulo', fonte: 'Endocrine Society', ano: 2026,
  texto: 'Rastreio, confirmação e subtipagem do hiperaldosteronismo primário.',
};
const VIDEOS = (base) => [
  {
    titulo: 'Rastreio do hiperaldosteronismo primário', src: base + '/v/a.mp4', dur: 673, at: 1,
    degustacao: true,
    caps: [{ t: 44, titulo: 'Quando rastrear' }, { t: 152, titulo: 'Relação aldosterona/renina' },
      { t: 310, titulo: 'Interferência dos anti-hipertensivos' }, { t: 505, titulo: 'Conduta diante do resultado' }],
  },
  { titulo: 'Confirmação do diagnóstico: testes de supressão', src: base + '/v/b.mp4', dur: 1142, at: 2 },
  { titulo: 'Subtipagem: TC e cateterismo de veias adrenais', src: base + '/v/c.mp4', dur: 1588, at: 3 },
];

(async () => {
  const porta = await portaLivre();
  const py = spawn('python3', ['-m', 'http.server', String(porta), '--bind', '127.0.0.1'],
    { cwd: SERVE, stdio: 'ignore' });
  const BASE = 'http://127.0.0.1:' + porta;
  await new Promise((r) => setTimeout(r, 900));

  const browser = await chromium.launch();
  const problemas = [];
  const feitos = [];

  async function tela({ nome, largura, altura, tema, videos, abrirCaps, conferirCliques }) {
    const ctx = await browser.newContext({
      viewport: { width: largura, height: altura }, deviceScaleFactor: 2,
      locale: 'pt-BR', isMobile: largura < 500, hasTouch: largura < 500,
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', (e) => erros.push('pageerror: ' + String((e && e.message) || e).slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 200)); });
    page.on('response', (r) => { if (r.status() >= 400) erros.push('http ' + r.status() + ': ' + r.url().replace(BASE, '')); });
    await page.addInitScript(({ uid, wn, tema }) => {
      try { localStorage.setItem('endodirect_theme', tema); } catch (e) {}
      try {
        localStorage.setItem('endodirect_v1_whatsnew_seen', JSON.stringify(wn));
        localStorage.setItem('endodirect_v1_last_uid', JSON.stringify(uid));
        localStorage.setItem('endodirect_v1_adm_sec', JSON.stringify('resumos'));
      } catch (e) {}
      // A cópia servida não tem sw.js: sem isto o registro falha e sujaria o console.
      try {
        Object.defineProperty(navigator, 'serviceWorker', {
          configurable: true,
          get: function () {
            return { register: function () { return Promise.resolve({}); }, getRegistrations: function () { return Promise.resolve([]); }, addEventListener: function () {}, ready: Promise.resolve({}) };
          },
        });
      } catch (e) {}
    }, { uid: UID, wn: WHATSNEW_VER, tema });
    await page.route('**', (route) => {
      const u = route.request().url();
      // A cópia servida é estática: os POST do app (/api/…) voltam vazios.
      if (u.startsWith(BASE) && (u.indexOf('/api/') >= 0 || route.request().method() !== 'GET')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      if (u.startsWith(BASE)) return route.continue();
      if (u.indexOf('supabase-js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_SUPABASE });
      if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: '/* Inter do sistema */' });
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      if (/\.(png|jpe?g|gif|webp|ico)(\?|$)/i.test(u)) return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
      if (/\.json(\?|$)/i.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub offline */' });
    });
    await page.goto(BASE + '/', { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction("!!(window.__ev&&window.__ev(\"currentUser&&currentUser.role==='admin'\"))", null, { timeout: 30000 });
    await page.waitForTimeout(400);
    // Nenhum modal na frente da prévia.
    await page.evaluate(() => { document.querySelectorAll('.modal-bg').forEach((m) => { m.style.display = 'none'; }); });
    // O capítulo da prévia entra no estado da página; nada é gravado no banco.
    await page.evaluate(({ cap, vids }) => window.__ev(
      'diretrizes=' + JSON.stringify([Object.assign({}, cap, vids.length ? { videos: vids } : {})]) + ';'
      + "admRefMode='res';admRefTipo='capitulo';admRefSub='Adrenal';admRefTema='Hiperaldosteronismo Primário';refFormat='video';"
      + "renderAdmSec('resumos');"), { cap: CAP_BASE, vids: videos ? VIDEOS(BASE) : [] });
    await page.waitForTimeout(1200);
    // O menu do professor no celular fica fechado.
    await page.evaluate(() => document.body.classList.remove('admin-menu-open'));
    // Um cartão com "Nesta aula" ABERTO, para o professor ver o bloco recolhível por dentro.
    if (abrirCaps) { await page.click('.adm-vid-det summary'); await page.waitForTimeout(250); }
    await page.waitForTimeout(300);
    // ⚠️ O REDESENHO É SÓ MARCAÇÃO — e é por isso que os botões têm de ser CLICADOS aqui.
    // No vm o teste prova que o atributo está no HTML; só o navegador prova que o clique chega
    // ao handler. Este print sai DEPOIS dos cliques, com o que cada um deixou na tela.
    if (conferirCliques) {
      const le = (expr) => page.evaluate('window.__ev(' + JSON.stringify('(' + expr + ')') + ')');
      // Salvar título
      await page.fill('#adm-vid-t-0-1', 'Confirmação do diagnóstico — revisado');
      await page.click('[data-advid-save="0-1"]');
      await page.waitForTimeout(400);
      const t1 = await le('diretrizes[0].videos[1].titulo');
      if (t1 !== 'Confirmação do diagnóstico — revisado') problemas.push('clique: "Salvar título" não gravou (ficou ' + JSON.stringify(t1) + ')');
      // Capítulos: abre o bloco recolhido, digita e salva
      await page.click('.adm-vid-det summary');
      await page.fill('#adm-vid-caps-0-0', '00:30 Quando rastrear\n02:00 Relação aldosterona/renina');
      await page.click('[data-advid-caps="0-0"]');
      await page.waitForTimeout(400);
      const caps = await le('JSON.stringify(diretrizes[0].videos[0].caps)');
      if (caps !== '[{"t":30,"titulo":"Quando rastrear"},{"t":120,"titulo":"Relação aldosterona/renina"}]') problemas.push('clique: "Salvar capítulos" não gravou (ficou ' + caps + ')');
      // Degustação: liberar a 2ª tira a 1ª da mesma área
      await page.click('[data-advid-deg="0-1"]');
      await page.waitForTimeout(400);
      const d1 = await le("[!!diretrizes[0].videos[0].degustacao,!!diretrizes[0].videos[1].degustacao].join(',')");
      if (d1 !== 'false,true') problemas.push('clique: a degustação não trocou de vídeo (' + d1 + ')');
      // Ordem
      await page.click('[data-advid-mv="0-2-up"]');
      await page.waitForTimeout(400);
      const ordem = await le("diretrizes[0].videos.map(function(v){return v.titulo;}).join(' | ')");
      if (ordem.indexOf('Subtipagem') >= ordem.indexOf('Confirmação')) problemas.push('clique: ↑ não subiu a videoaula (' + ordem + ')');
      // Capítulo clicado move o <video> do PRÓPRIO cartão (o vídeo de exemplo tem 2 s: o salto encosta no fim)
      await page.click('.adm-vid-det summary');
      await page.click('.adm-vid-card .aula-cap');
      await page.waitForTimeout(600);
      const tempo = await page.evaluate(() => {
        const v = document.querySelector('.adm-vid-card video');
        return v ? v.currentTime : -1;
      });
      if (!(tempo > 0.4)) problemas.push('clique: o capítulo não saltou o vídeo do cartão (currentTime=' + tempo + ')');
      // Excluir (com a confirmação aceita)
      page.once('dialog', (dlg) => dlg.accept());
      await page.click('[data-advid-del="0-2"]');
      await page.waitForTimeout(500);
      const n = await le('diretrizes[0].videos.length');
      if (n !== 2) problemas.push('clique: 🗑 não excluiu a videoaula (sobraram ' + n + ')');
      // Enviar sem título: o aviso continua vindo do mesmo caminho
      await page.click('[data-advid-add="0"]');
      await page.waitForTimeout(400);
      const aviso = await page.evaluate(() => [...document.querySelectorAll('.notify')].map((x) => x.textContent).join(' | '));
      if (aviso.indexOf('título') < 0) problemas.push('clique: "Adicionar videoaula" sem título não avisou (' + JSON.stringify(aviso) + ')');
      console.log('  cliques conferidos: salvar título, salvar capítulos, degustação, ordem, salto do capítulo, excluir e adicionar');
    }
    const medidas = await page.evaluate(() => {
      const el = document.getElementById('adm-main');
      return {
        temAba: !!document.querySelector('[data-advid-add]'),
        rolagemLateral: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        transborda: el ? el.scrollWidth - el.clientWidth : 0,
      };
    });
    if (!medidas.temAba) problemas.push(nome + ': a aba Videoaulas não abriu');
    if (medidas.rolagemLateral > 1) problemas.push(nome + ': rolagem lateral de ' + medidas.rolagemLateral + 'px');
    if (medidas.transborda > 1) problemas.push(nome + ': #adm-main transborda ' + medidas.transborda + 'px');
    if (erros.length) problemas.push(nome + ': ' + erros.join(' | '));
    const arq = path.join(SAIDA, nome + '.png');
    await page.screenshot({ path: arq, fullPage: true });
    feitos.push(arq);
    console.log('  ' + nome + ' → ' + arq + '  ' + JSON.stringify(medidas));
    await ctx.close();
  }

  await tela({ nome: 'pc-vazio-escuro', largura: 1366, altura: 900, tema: 'dark', videos: false });
  await tela({ nome: 'pc-vazio-claro', largura: 1366, altura: 900, tema: 'light', videos: false });
  await tela({ nome: 'pc-videos-escuro', largura: 1366, altura: 900, tema: 'dark', videos: true });
  await tela({ nome: 'pc-videos-claro', largura: 1366, altura: 900, tema: 'light', videos: true });
  await tela({ nome: 'celular-vazio-escuro', largura: 390, altura: 844, tema: 'dark', videos: false });
  await tela({ nome: 'celular-videos-escuro', largura: 390, altura: 844, tema: 'dark', videos: true });
  await tela({ nome: 'celular-vazio-claro', largura: 390, altura: 844, tema: 'light', videos: false });
  await tela({ nome: 'celular-videos-claro', largura: 390, altura: 844, tema: 'light', videos: true });
  await tela({ nome: 'pc-capitulos-abertos-escuro', largura: 1366, altura: 900, tema: 'dark', videos: true, abrirCaps: true });
  await tela({ nome: 'pc-capitulos-abertos-claro', largura: 1366, altura: 900, tema: 'light', videos: true, abrirCaps: true });
  await tela({ nome: 'pc-depois-dos-cliques-escuro', largura: 1366, altura: 900, tema: 'dark', videos: true, conferirCliques: true });

  await browser.close();
  py.kill();
  fs.rmSync(TMP, { recursive: true, force: true });
  if (problemas.length) { console.error('\nREPROVADO:\n- ' + problemas.join('\n- ')); process.exit(1); }
  console.log('\nOK — ' + feitos.length + ' prints em ' + SAIDA + ' (sem erro de console, sem rolagem lateral).');
})().catch((e) => { console.error('erro no harness:', e); process.exit(2); });
