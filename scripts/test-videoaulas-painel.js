// A ABA VIDEOAULAS DO PAINEL DO PROFESSOR — o layout novo sem quebrar os handlers.
//
// ⚠️ POR QUE ESTE TESTE EXISTE (01/12/2026). O professor mandou o print da aba aberta num
// capítulo dos Resumos: "Deixar esse layout mais moderno, bonito. E eficaz." O redesenho de
// `admRefVideoHTML` mexe SÓ na marcação e no CSS — mas é exatamente aí que mora o defeito
// silencioso: os botões continuam na tela, bonitos, e param de funcionar porque o atributo que
// `bindAdmSec` lê mudou de nome, de formato de índice ou saiu de dentro do elemento certo.
// Nada avisa: o professor clica em "Salvar título" e não acontece nada.
//
// O que fica preso aqui:
//   1. cada `data-advid-*` no HTML GERADO, com o mesmo formato de índice (i, i-j, i-j-up/down);
//   2. cada id que o JS procura por getElementById (adm-vid-titulo/file/link/prog/msg/t/caps);
//   3. a barra do envio no formato que `admAddRefVideo` espera: `.adm-vid-prog` começa `hidden`
//      e o PRIMEIRO FILHO é o <span> (o JS escreve `barra.firstChild.style.width`) — um espaço
//      em branco ali vira nó de texto e `style` seria undefined;
//   4. o `accept` do campo de arquivo, igual ao de antes;
//   5. o estado VAZIO (a área de envio como ação principal, sem o aviso em itálico) e o estado
//      COM VÍDEOS (um cartão por entrada, na ordem, com o seletor que o clique dos capítulos usa);
//   6. cor só por variável do tema, no HTML e no CSS da aba (tem de servir ao tema claro e ao escuro).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

// O index.html é um monólito: recorta pelo nome, contando chaves.
function recorta(abre, nome) {
  const i = SRC.indexOf(abre);
  if (i < 0) throw new Error('não achei no index.html: ' + nome);
  let nivel = 0;
  for (let k = SRC.indexOf('{', i); k < SRC.length; k++) {
    if (SRC[k] === '{') nivel++;
    else if (SRC[k] === '}') { nivel--; if (!nivel) return SRC.slice(i, k + 1); }
  }
  throw new Error('chaves não fecham em ' + nome);
}
const extrai = (nome) => recorta('function ' + nome + '(', 'function ' + nome);

const NOMES = ['esc', 'safeHttpUrl', 'ytId', 'vimeoId', 'dirVideosDe', 'dirVideoDur', 'dirVideoPlayerHTML',
  'dirVideoCabHTML', 'dirVideoLiberado', 'dirVideoCapsHTML', 'dirIsRascunho', 'dirTipoOf', 'dirTemaOf',
  'capSegundos', 'capsParse', 'capsNormaliza', 'capsFmt', 'capsTexto', 'aulaCaps', 'aulaCapsHTML',
  'admIco', 'admVideoLiberadoDaSub', 'admRefVideoHTML'];
const ctx = { String, Math, Array, Number, isFinite, JSON, RegExp, console };
vm.createContext(ctx);
vm.runInContext(recorta('var ADM_ICONES={', 'var ADM_ICONES') + ';\nvar diretrizes=[];\n'
  + NOMES.map(extrai).join('\n'), ctx);
NOMES.forEach((f) => ok(f + ' foi extraída', typeof ctx[f] === 'function'));

const MP4 = 'https://eutizblmrcypzyqzczgq.supabase.co/storage/v1/object/public/endodirect-assets/resumos/videos/2026-12-01/rastreio.mp4';
const BUNNY = 'https://vz-0161a494-b29.b-cdn.net/90f8b00c/playlist.m3u8';
const capitulo = (videos) => ({
  sub: 'Adrenal', tema: 'Hiperaldosteronismo Primário', titulo: 'Hiperaldosteronismo Primário',
  privado: true, tipo: 'capitulo', videos: videos,
});
const VIDEOS = [
  { titulo: 'Rastreio do hiperaldosteronismo primário', src: MP4, dur: 673, at: 1, degustacao: true,
    caps: [{ t: 44, titulo: 'Quando rastrear' }, { t: 152, titulo: 'Relação aldosterona/renina' }] },
  { titulo: 'Confirmação do diagnóstico', src: BUNNY, dur: 1142, at: 2 },
  { titulo: 'Subtipagem', src: MP4, dur: 1588, at: 3 },
];

function render(videos, i) {
  i = i || 0;
  const lista = []; for (let k = 0; k < i; k++) lista.push(capitulo([]));
  lista.push(capitulo(videos));
  ctx.diretrizes = lista;
  return ctx.admRefVideoHTML(lista[i], i);
}
const cheio = render(VIDEOS);
const vazio = render([]);
// O índice do capítulo NÃO é sempre 0: com dois capítulos na tela, o segundo é o 1.
const cheio1 = render(VIDEOS, 1);

// ---- 1. os atributos que bindAdmSec lê -----------------------------------------------------
// Qualquer um destes que saia do HTML (ou mude de formato) deixa um botão bonito e morto.
[['data-advid-add="0"', cheio], ['data-advid-add="0"', vazio],
  ['data-advid-save="0-0"', cheio], ['data-advid-save="0-2"', cheio],
  ['data-advid-deg="0-0"', cheio], ['data-advid-deg="0-2"', cheio],
  ['data-advid-mv="0-0-up"', cheio], ['data-advid-mv="0-0-down"', cheio],
  ['data-advid-mv="0-2-up"', cheio], ['data-advid-mv="0-2-down"', cheio],
  ['data-advid-del="0-0"', cheio], ['data-advid-del="0-2"', cheio],
  ['data-advid-caps="0-0"', cheio], ['data-advid-caps="0-2"', cheio]]
  .forEach(([attr, html]) => ok('o HTML traz ' + attr, html.indexOf(attr) > 0));
['data-advid-add="1"', 'data-advid-save="1-0"', 'data-advid-deg="1-1"', 'data-advid-mv="1-1-up"',
  'data-advid-mv="1-2-down"', 'data-advid-del="1-2"', 'data-advid-caps="1-0"']
  .forEach((attr) => ok('o índice do capítulo entra no atributo: ' + attr, cheio1.indexOf(attr) > 0));
// E continuam ligados do outro lado.
const bind = recorta('function bindAdmSec(', 'function bindAdmSec');
[['[data-advid-add]', 'admAddRefVideo(parseInt(b.dataset.advidAdd,10),b)'],
  ['[data-advid-save]', "admRefVideoAcao('save',b.dataset.advidSave)"],
  ['[data-advid-del]', "admRefVideoAcao('del',b.dataset.advidDel)"],
  ['[data-advid-mv]', "admRefVideoAcao('mv',b.dataset.advidMv)"],
  ['[data-advid-deg]', "admRefVideoAcao('deg',b.dataset.advidDeg)"],
  ['[data-advid-caps]', "admRefVideoAcao('caps',b.dataset.advidCaps)"]]
  .forEach(([sel, chamada]) => ok('bindAdmSec liga ' + sel, bind.indexOf(sel) > 0 && bind.indexOf(chamada) > 0));

// ---- 2. os ids que o JS procura ------------------------------------------------------------
['adm-vid-titulo-0', 'adm-vid-file-0', 'adm-vid-link-0', 'adm-vid-prog-0', 'adm-vid-msg-0']
  .forEach((id) => {
    ok('o formulário tem id="' + id + '"', cheio.indexOf('id="' + id + '"') > 0);
    ok('o capítulo vazio também tem id="' + id + '"', vazio.indexOf('id="' + id + '"') > 0);
  });
['adm-vid-t-0-0', 'adm-vid-t-0-2', 'adm-vid-caps-0-0', 'adm-vid-caps-0-2']
  .forEach((id) => ok('o cartão tem id="' + id + '"', cheio.indexOf('id="' + id + '"') > 0));
ok('o título do vídeo volta no value do campo', cheio.indexOf('id="adm-vid-t-0-0" value="Rastreio do hiperaldosteronismo primário"') > 0);
ok('o campo de capítulos volta com o texto atual, uma linha cada',
  cheio.indexOf('<textarea id="adm-vid-caps-0-0"') > 0 && cheio.indexOf('00:44 Quando rastrear\n02:32 Relação aldosterona/renina</textarea>') > 0);
ok('o rótulo do campo aponta para o próprio textarea', cheio.indexOf('<label for="adm-vid-caps-0-0">') > 0);

// ---- 3. a barra do envio -------------------------------------------------------------------
// `admAddRefVideo` faz barra.hidden=false e barra.firstChild.style.width=pc+'%'.
const BARRA = '<div class="adm-vid-prog" id="adm-vid-prog-0" hidden><span></span></div>';
[['com vídeo', cheio], ['vazio', vazio]].forEach(([q, html]) =>
  ok('a barra de progresso (' + q + ') nasce escondida e com o <span> como primeiro filho, sem espaço no meio',
    html.indexOf(BARRA) > 0, html.slice(Math.max(0, html.indexOf('adm-vid-prog') - 30), html.indexOf('adm-vid-prog') + 90)));
ok('o CSS anima a largura do <span> de dentro da barra',
  /\.adm-vid-prog>span\{[^}]*width:0[^}]*\}/.test(SRC) && /\.adm-vid-prog>span\{[^}]*transition:width/.test(SRC));
ok('a mensagem do envio fica num elemento próprio', cheio.indexOf('<div class="adm-vid-msg" id="adm-vid-msg-0">') > 0);

// ---- 4. o campo de arquivo ------------------------------------------------------------------
const ACCEPT = 'accept="video/mp4,video/webm,video/quicktime,video/*"';
ok('o campo de arquivo mantém o mesmo accept', cheio.indexOf(ACCEPT) > 0 && vazio.indexOf(ACCEPT) > 0);
ok('o campo de arquivo continua type=file', /<input type="file" id="adm-vid-file-0"/.test(cheio));
ok('os limites combinados seguem no texto da tela (30 min)',
  /Vídeos curtos do capítulo \(até 30 min cada\)/.test(cheio) && cheio.indexOf('Arquivo de vídeo (MP4, até 30 min)') > 0 && !/até 15 min/.test(cheio));

// ---- 5. estado vazio × estado com vídeos ----------------------------------------------------
ok('vazio: a área de envio é a ação principal, não um aviso em itálico',
  vazio.indexOf('class="adm-vid-form vazio"') > 0 && vazio.indexOf('dir-empty-fmt') < 0
  && vazio.indexOf('Nenhuma videoaula neste capítulo ainda') < 0);
ok('vazio: o convite diz o que fazer e o botão de enviar continua lá',
  vazio.indexOf('Suba a primeira videoaula deste capítulo') > 0 && vazio.indexOf('⬆ Adicionar videoaula') > 0);
ok('vazio: o cabeçalho conta zero sem mentir', vazio.indexOf('nenhum vídeo ainda') > 0 && vazio.indexOf('3 vídeos') < 0);
ok('vazio: nenhum cartão de vídeo é desenhado', vazio.indexOf('adm-vid-card') < 0 && vazio.indexOf('data-advid-save') < 0);
ok('com vídeos: um cartão por entrada e a contagem no cabeçalho',
  (cheio.match(/class="dir-video adm-vid-card"/g) || []).length === 3 && cheio.indexOf('>3 vídeos<') > 0);
ok('com vídeos: a lista sai na ordem do array',
  cheio.indexOf('adm-vid-t-0-0') < cheio.indexOf('adm-vid-t-0-1') && cheio.indexOf('adm-vid-t-0-1') < cheio.indexOf('adm-vid-t-0-2'));
ok('com vídeos: o formulário de envio continua depois da lista',
  cheio.indexOf('adm-vid-t-0-2') < cheio.indexOf('data-advid-add') && cheio.indexOf('class="adm-vid-form"') > 0);
ok('um vídeo só: a contagem fica no singular', render([VIDEOS[0]]).indexOf('>1 vídeo<') > 0);
// Subir no primeiro e descer no último não existem.
ok('o primeiro não sobe e o último não desce',
  /data-advid-mv="0-0-up" disabled/.test(cheio) && /data-advid-mv="0-2-down" disabled/.test(cheio)
  && !/data-advid-mv="0-0-down" disabled/.test(cheio) && !/data-advid-mv="0-2-up" disabled/.test(cheio));
// O clique do capítulo procura `.dir-video .aula-cap` e salta o <video> do MESMO cartão.
ok('os capítulos ficam dentro do mesmo .dir-video que o <video> do cartão', (function () {
  const ini = cheio.indexOf('<div class="dir-video adm-vid-card">');
  const fim = cheio.indexOf('<div class="dir-video adm-vid-card">', ini + 1);
  const card = cheio.slice(ini, fim > 0 ? fim : cheio.length);
  return card.indexOf('<video') > 0 && card.indexOf('class="aula-cap"') > 0 && card.indexOf('data-cap="44"') > 0;
})());
ok('o player continua montando o HLS do Bunny por data-hls (nunca no src)',
  cheio.indexOf('data-hls="' + BUNNY + '"') > 0 && cheio.indexOf('src="' + BUNNY) < 0);
ok('a degustação mostra o selo no vídeo marcado e o botão de tirar',
  cheio.indexOf('🎁 Liberada na degustação') > 0 && cheio.indexOf('>Tirar da degustação</button>') > 0
  && (cheio.match(/🎁 Liberar na degustação/g) || []).length === 2);
ok('o cabeçalho diz qual videoaula está na degustação da área',
  cheio.indexOf('Degustação de Adrenal: Rastreio do hiperaldosteronismo primário — neste capítulo') > 0
  && vazio.indexOf('Degustação de Adrenal: nenhuma marcada') > 0);
ok('as duas notas viraram UMA dica só', (cheio.match(/class="adm-vid-dica"/g) || []).length === 1 && cheio.indexOf('adm-vid-deg"') < 0);
ok('"Nesta aula" é recolhível e nasce fechado',
  (cheio.match(/<details class="adm-vid-det">/g) || []).length === 3 && !/<details class="adm-vid-det" open/.test(cheio)
  && cheio.indexOf('Capítulos (“Nesta aula”)') > 0);
ok('a prévia do aluno só aparece quando há capítulos para mostrar',
  (cheio.match(/class="adm-vid-prev"/g) || []).length === 1);

// ---- 6. cor só por variável do tema ----------------------------------------------------------
// Hex novo quebra um dos dois temas sem avisar: no claro ou no escuro algo fica ilegível.
const semEntidades = (s) => s.replace(/&#\d+;/g, '');
[['com vídeo', cheio], ['vazio', vazio]].forEach(([q, html]) => {
  const h = semEntidades(html);
  ok('o HTML (' + q + ') não traz cor literal', !/#[0-9a-fA-F]{3,8}\b/.test(h) && !/\b(rgba?|hsla?)\(/.test(h),
    (h.match(/#[0-9a-fA-F]{3,8}\b/) || h.match(/\b(rgba?|hsla?)\(/) || [''])[0]);
});
const cssDaAba = SRC.split('\n').filter((l) => /\.adm-vid/.test(l) && l.indexOf('{') >= 0);
ok('o CSS da aba foi achado (mais de 30 regras)', cssDaAba.length > 30, String(cssDaAba.length));
cssDaAba.forEach((l) => {
  const achou = (l.match(/#[0-9a-fA-F]{3,8}\b/) || l.match(/\b(rgba?|hsla?)\(/) || [])[0];
  ok('CSS sem cor literal: ' + l.trim().slice(0, 60), !achou, achou);
});
ok('o CSS usa as variáveis do tema', /\.adm-vid-dica\{[^}]*var\(--t2\)/.test(SRC) && /\.adm-vid-form\.vazio\{[^}]*var\(--blue-l\)/.test(SRC));
// O cartão compacto é o que tira a rolagem: o player deixa de ocupar a largura inteira.
ok('o cartão põe o player ao lado do título (e empilha no celular)',
  /\.adm-vid-card \.adm-vid-g\{display:grid;grid-template-columns:minmax\(0,clamp\(/.test(SRC)
  && /@media\(max-width:760px\)\{\s*\.adm-vid-card \.adm-vid-g\{grid-template-columns:minmax\(0,1fr\)\}/.test(SRC));

if (bad) { console.log('\n' + bad + ' falha(s) na aba Videoaulas do painel'); process.exit(1); }
console.log('videoaulas (painel do professor): ok');
