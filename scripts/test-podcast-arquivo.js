// Regressão: episódio de podcast pelo ARQUIVO DE ÁUDIO (21/12/2026). Professor: "no Spotify vai uma versão incompleta
// do episódio, a versão completa vai ficar só na nossa plataforma [...] a gente vai ter que adicionar mesmo
// manualmente, através desse botão, adicionar podcast".
//  - o formulário "Adicionar podcast" pede o arquivo de áudio (não mais o link do Spotify) e sobe pelo upload
//    resumável das videoaulas (uploadAdminAssetResumable, pasta 'podcasts');
//  - o episódio entra como tipo 'arquivo', com audio = URL pública, e toca no player do site;
//  - o card "Importar todos os episódios (RSS)" e o botão "Buscar episódios novos (RSS)" saíram;
//  - o cron do radar não importa mais o feed do Spotify (traria a versão incompleta).
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const cron = fs.readFileSync(path.join(raiz, 'api', 'cron', 'endocrine-radar.js'), 'utf8');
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

// 1. Formulário
const form = corpo('admConteudoHTML');
ok(/<input type="file" id="adm-pod-file" accept="audio\/\*/.test(form), '🧨 o formulário pede o arquivo de áudio (#adm-pod-file, accept audio/*)');
ok(!/adm-pod-link/.test(form) && !/Link do Spotify/.test(form), '🧨 o campo do link do Spotify saiu do formulário');
ok(!/btn-adm-rss-import|Importar todos os episódios \(RSS\)|adm-pod-rss/.test(form), '🧨 o card de importar pelo RSS saiu');
ok(!/Buscar episódios novos \(RSS\)/.test(html), 'o botão "Buscar episódios novos (RSS)" do cabeçalho saiu');
ok(/id="btn-adm-addpod">\+ Adicionar podcast</.test(form) && /id="adm-pod-upload-status"/.test(form), 'continua o botão "+ Adicionar podcast" e o aviso de envio');

// 2. O botão sobe o arquivo e grava o episódio como áudio do site
const i = html.indexOf("var bp=document.getElementById('btn-adm-addpod');");
const h = i > 0 ? html.slice(i, html.indexOf('\n      });\n', i) + 10) : '';
ok(/uploadAdminAssetResumable\(file,'podcasts',function\(enviado,total\)/.test(h), '🧨 o arquivo sobe pelo upload resumável, na pasta podcasts, com progresso');
ok(/podcasts\.unshift\(\{title:title,area:area,desc:desc,audio:r\.url,path:r\.path,tipo:'arquivo',at:Date\.now\(\)\}\)/.test(h), '🧨 o episódio entra com audio = URL pública e tipo "arquivo"');
ok(/persistPodcasts\(\)/.test(h) && /bp\.disabled=true/.test(h) && /bp\.disabled=false/.test(h), 'grava e trava o botão durante o envio (destrava se falhar)');
ok(/if\(!file\)\{notify\('Escolha o arquivo de áudio do episódio\.','err'\);return;\}/.test(h), 'sem arquivo, avisa e não grava');

// 3. Tipo do arquivo
const w = new JSDOM('<!doctype html>', { runScripts: 'outside-only' }).window;
w.eval(corpo('podArquivoEhAudio'));
const t = (type, name) => w.eval('podArquivoEhAudio(' + JSON.stringify({ type, name }) + ')');
ok(t('audio/mpeg', 'ep.mp3') && t('audio/mp4', 'ep.m4a') && t('', 'FD 114.m4a') && t('', 'episodio.MP3'), 'aceita MP3 e M4A, inclusive com o tipo vazio (Windows)');
ok(!t('video/mp4', 'aula.mp4') && !t('application/pdf', 'x.pdf') && !t('', 'foto.jpg'), 'recusa vídeo, PDF e imagem');

// 4. O player do site toca o episódio do tipo "arquivo"
w.eval('var POD_ICO_PLAY="",podVel=1;function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");}'
  + 'function podKey(p){return p.audio;}function podTempoInicial(){return "0:00";}function podVelTxt(){return "1×";}function podcastPlayerHTML(){return "spotify";}');
w.eval(corpo('podPlayerHTML'));
const ph = w.eval('podPlayerHTML({title:"FD 114",tipo:"arquivo",audio:"https://auth.endodirect.com.br/storage/v1/object/public/endodirect-assets/podcasts/fd114.m4a"})');
ok(/<audio preload="none"[^>]*src="https:\/\/auth\.endodirect\.com\.br\/storage\/v1\/object\/public\/endodirect-assets\/podcasts\/fd114\.m4a"/.test(ph) && /data-pod-play/.test(ph), '🧨 o episódio do tipo "arquivo" toca no player do site');

// 5. O cron não importa mais o feed do Spotify
ok(!/refreshPodcastsFromFeed\(/.test(cron), '🧨 o cron do radar não chama mais refreshPodcastsFromFeed (feed com a versão incompleta)');
ok(/const podcasts = \{ added: 0, reason: 'desligado' \};/.test(cron), 'o resultado do cron registra a importação como desligada');

if (falhas.length) {
  console.error('Podcast pelo arquivo de áudio: ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - '));
  process.exit(1);
}
console.log('ok: podcast pelo arquivo de áudio (upload resumável, tipo arquivo, sem importação do Spotify)');
