// Regressão: "Videoaulas", todas as videoaulas dos capítulos num lugar só (13/12/2026).
//
// Pedido do professor: "as videoaulas dos resumos tá muito escondido. São muitas etapas até alguém chegar à
// videoaula [...] talvez um botão de atalho da plataforma ou uma ferramenta". Prévia aprovada ("Videoaulas de
// acordo"). O que este teste prende:
//   1. o item "Videoaulas" no menu (o mesmo da gaveta do celular), logo abaixo de Áreas, e o painel dele;
//   2. o atalho no alto da grade de Áreas (no celular, Áreas está na barra de baixo e Videoaulas, no "Mais");
//   3. acesso igual ao da aba Videoaulas do capítulo: Gold vê todas; Standard e degustação, só a liberada
//      (Standard com "Mais N … No plano Gold"; degustação sem número, porque o servidor não manda o total);
//      quem não abre Capítulos vê o convite; na degustação o capítulo só abre se for o 1º da área;
//   4. a busca que acha no tópico "Nesta aula" e abre o vídeo naquele minuto;
//   5. "Continuar assistindo": lido de DB.vidPos e gravado; no aparelho a cada 5 s, ao servidor só na pausa,
//      no fim do vídeo e ao sair da tela/página; só as 30 mais recentes; servidor × aparelho pelo `at`;
//   6. DB.vidPos nos 5 lugares do estado pessoal e no "sair da conta".
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i + 1, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}
function variavel(nome) {
  const i = html.indexOf('\nvar ' + nome + '=');
  if (i < 0) throw new Error('var ' + nome + ' não encontrada');
  let d = 0;
  for (let j = i + 5; j < html.length; j++) {
    const c = html[j];
    if (c === '{' || c === '[' || c === '(') d++;
    else if (c === '}' || c === ']' || c === ')') d--;
    else if (c === ';' && !d) return html.slice(i + 1, j + 1);
  }
  throw new Error('não fechou var ' + nome);
}

// ── 1. Marcação, painel e ligações ────────────────────────────────────────────────────────────────
const aluno = html.slice(html.indexOf('<div id="sb-aluno">'), html.indexOf('<div id="sb-admin"'));
const ordem = [...aluno.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1]);
ok(ordem.indexOf('vids') === ordem.indexOf('resu') + 1, '🧨 o item Videoaulas fica logo abaixo de Áreas: ' + ordem.slice(0, 6));
ok(/<button class="sb-item" data-p="vids"><svg class="sb-ic"[^>]*>[\s\S]*?<\/svg><span class="sb-tx">Videoaulas<\/span><\/button>/.test(aluno), 'item "Videoaulas" com ícone de traço (sem emoji)');
ok(/<div class="panel" id="panel-vids"><div class="pc" id="vids-body"/.test(html), 'painel panel-vids com #vids-body');
ok(/vids:'Videoaulas'/.test(variavel('PANEL_LABELS')), 'rótulo do topo e do uso das ferramentas: Videoaulas');
ok(/vids:'resu'/.test(variavel('TABBAR_ALVO')), 'na barra de baixo do celular, Videoaulas acende "Áreas"');
ok(/vids:1/.test(variavel('DEGUSTACAO_PANELS')), 'a degustação abre a tela (vê a videoaula liberada de cada área)');
ok(!/vids:/.test(variavel('PANEL_SCOPE')), '🧨 sem escopo no painel: o Standard também entra (vê a liberada)');
const gp = corpo('goPanel');
ok(/if\(id==='vids'\)\{vidsAberto='';vidsAbrirEm=0;vidsBusca='';vidsArea='';renderVids\(\);\}/.test(gp), 'goPanel desenha Videoaulas, sempre a partir da lista');
ok(/if\(id!=='vids'\)try\{document\.querySelectorAll\('#panel-vids video'\)[^\n]*v\.pause\(\)/.test(gp), 'goPanel pausa o vídeo de Videoaulas ao sair (não segue tocando escondido)');
ok(/vidsPosEnviar\(\)/.test(gp), 'goPanel manda ao servidor a posição que ficou só no aparelho');
ok(/if\(id==='vids'&&!vidsAberto\)\{try\{renderVids\(\);\}catch\(e\)\{\}\}/.test(corpo('reavaliarPainelAtual')), 'acessos que chegam depois refazem a lista (vídeo aberto não é interrompido)');
// 13/12/2026: a tela abre só com as áreas; o seletor de área saiu (a área é o próprio cartão).
ok(!/k==='vidsarea'/.test(html) && !/podSelHTML\('Área','vidsarea'/.test(html), 'sem o seletor de área (a tela já abre pelas áreas)');
// O atalho "Videoaulas dos capítulos" no alto da grade de Áreas saiu a pedido do professor (13/12/2026, v630).
ok(!/vidsAtalhoHTML|data-vids-ir|vids-atalho/.test(html), '🧨 sem o atalho de Videoaulas no alto de Áreas (pedido do professor)');
ok(/\+offlineAvisoHTML\(\)\n\s*\+'<div class="dir-sub-grid resu-grade areas-grade">'/.test(corpo('diretrizesViewHTML')), 'a grade de Áreas vem logo depois dos avisos');
ok(/<button class="tb-it" type="button" data-tab="resu">/.test(html) && /data-tab="mais"/.test(html), 'no celular: Videoaulas fica no menu do "Mais"');
// Estado pessoal: os 5 lugares e o "sair da conta".
ok(/\n  vidPos:lsGet\('vidPos'\)\|\|\{\},/.test(html), 'init: DB.vidPos vem do aparelho');
ok(/lsSet\('vidPos',DB\.vidPos\);/.test(corpo('persist')), 'persist guarda DB.vidPos no aparelho');
ok(/podOuvidos:DB\.podOuvidos,vidPos:DB\.vidPos,/.test(corpo('userStatePayload')), 'userStatePayload leva DB.vidPos ao servidor');
ok(/var PERSONAL_STATE_KEYS=\[[^\]]*'vidPos'[^\]]*\];/.test(html), '🧨 vidPos é chave PESSOAL (nunca conteúdo global)');
ok(/DB\.vidPos=vidsPosMescla\(payload\.vidPos,DB\.vidPos\)/.test(corpo('applyStatePayload')), 'applyStatePayload mescla pelo `at` (vidsPosMescla)');
ok(/lsSet\('vidPos',null\);DB\.vidPos=\{\};/.test(corpo('clearLocalUserData')), 'trocar de conta no mesmo navegador não herda o "continuar assistindo"');
// CSS: só variáveis de tema, e o celular empilha.
const iCss = html.indexOf('/* ── VIDEOAULAS DOS CAPÍTULOS (13/12/2026)');
const fCss = html.indexOf('/* ── PAINEL · ABA VIDEOAULAS DO CAPÍTULO', iCss);
const css = html.slice(iCss, fCss);
ok(iCss > 0 && fCss > iCss, 'achei o CSS de Videoaulas');
ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), '🧨 CSS de Videoaulas só com variáveis de tema (claro e escuro)');
ok(/@media \(max-width:700px\)\{[\s\S]*\.vids-grade,\.vids-areas\{grid-template-columns:minmax\(0,1fr\)\}/.test(css), 'no celular a lista e as áreas viram uma coluna');

// ── 2. A tela, rodando de verdade (jsdom) ─────────────────────────────────────────────────────────
const iB = html.indexOf('// ── VIDEOAULAS DOS CAPÍTULOS NUM LUGAR SÓ (13/12/2026)');
const fB = html.indexOf('\n// O atalho "Videoaulas dos capítulos" no alto da grade de Áreas saiu');
ok(iB > 0 && fB > iB, 'achei o bloco de Videoaulas');
const bloco = html.slice(iB, fB + 1);
const auxiliares = ['esc', 'safeHttpUrl', 'ytId', 'vimeoId', 'dirVideosDe', 'dirVideoDur', 'dirVideoPlayerHTML', 'dirVideoCabHTML',
  'dirVideoLiberado', 'dirTipoOf', 'dirIsRascunho', 'dirTemaOf', 'estSubDe', 'capsNormaliza', 'aulaCaps', 'capsFmt', 'aulaCapsHTML',
  'dirVideoCapsHTML', 'podSelHTML', 'acervoEhNovo', 'tituloSentenca', 'rotuloSubesp', 'dirSubIcon', 'podeVerCapitulos', 'hasScope',
  'isDegustacao', 'isAdminUser', 'currentPlanKey', 'rerenderRef', 'refAbaSet', 'refComAba', 'dirTemaList', 'dirIsVisible', 'dirSoNosResumos'].map(corpo).join('\n');
const vars = ['SUBESP_ROTULO', 'DIR_SUBS', 'TIT_PROPRIOS', 'ACERVO_NOVO_DIAS'].map(variavel).join('\n');

const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body><div id="panel-vids" class="panel on"><div id="vids-body"></div></div><div id="resu-body"></div></body>', { runScripts: 'outside-only', virtualConsole: vc, url: 'https://www.endodirect.com.br/' });
const w = dom.window;
// O jsdom não toca vídeo: currentTime, duration, paused, readyState, play e pause controlados aqui.
const MP = w.HTMLMediaElement.prototype;
Object.defineProperty(MP, 'currentTime', { configurable: true, get() { return this._t || 0; }, set(v) { this._t = v; } });
Object.defineProperty(MP, 'duration', { configurable: true, get() { return this._d || NaN; } });
Object.defineProperty(MP, 'paused', { configurable: true, get() { return this._paused !== false; } });
Object.defineProperty(MP, 'readyState', { configurable: true, get() { return this._rs || 0; } });
MP.play = function () { this._paused = false; this._tocou = (this._tocou || 0) + 1; return Promise.resolve(); };
MP.pause = function () { this._paused = true; this.dispatchEvent(new w.Event('pause')); };
MP.load = function () {};
w.eval(vars + '\n' + auxiliares + `
var currentUser=null,userAcessos=[],diretrizes=[],dirVideosAmostra=[],DB={},remoteStateLoaded=true,dirTemasExtra=[];
var refAba='diretriz',refPrivadoMode=false,refTipoSel='capitulo',refSubSel='',refTemaSel='',refFormat='resumo',refVideoAberto='';
var LS={},salvos=[],abriu=[],upsell=0,avisos=[],telaTrancada={};
function lsGet(k){return LS[k]===undefined?null:JSON.parse(LS[k]);}
function lsSet(k,v){LS[k]=JSON.stringify(v);}
function queueRemoteStateSave(ja){salvos.push(!!ja);return null;}
function canSeePanel(id){return !telaTrancada[id];}
function montarVideosHls(){}
function admIco(n){return '<svg data-ico="'+n+'"></svg>';}
function ldHTML(t){return '<span class="ld">'+t+'</span>';}
function notify(m){avisos.push(m);}
function showAssineScreen(){upsell++;}
function goPanel(id){abriu.push(id);}
function renderAdmSec(sec){abriu.push('adm:'+sec);}
var admCurrentSec='vids',ligou=0;
function bindAdmSec(sec){ligou++;}
// O editor de vídeos de Áreas (admRefVideoHTML) fica fora do bloco: aqui, o mínimo que mostra o capítulo e os vídeos.
function admRefVideoHTML(d,i){return '<div class="dir-card" data-ed="'+i+'">'+dirVideosDe(d).map(function(v,j){return '<button data-advid-save="'+i+'-'+j+'">'+esc(v.titulo)+'</button>';}).join('')+'<button data-advid-add="'+i+'">Adicionar</button></div>';}
function areasBody(){return document.getElementById('resu-body');}
function renderDiretrizesInto(el){el.setAttribute('data-aberto',refAba+'|'+refSubSel+'|'+refTemaSel+'|'+refFormat);}
` + bloco);
const E = (s) => w.eval(s);

const SRC = (id) => 'https://vz-4fb917fa-a7a.b-cdn.net/' + id + '/playlist.m3u8';
const DIA = 86400000, agora = Date.now();
const caps = (l) => l.map((t, i) => ({ t: i * 120, titulo: t }));
const V = (id, titulo, deg, extra) => Object.assign({ titulo, src: SRC(id), dur: 700, at: agora - 60 * DIA, caps: caps(['Abertura', 'Mecanismo', 'Conduta', 'Resumo']) }, deg ? { degustacao: true } : {}, extra || {});
const CAP = (sub, tema, videos, extra) => Object.assign({ sub, tema, titulo: tema, privado: true, tipo: 'capitulo', videos }, extra || {});
function acervo() {
  return [
    CAP('Obesidade', 'Tratamento farmacológico', [V('glp1', 'Agonistas do GLP-1', false, { caps: caps(['Mecanismo', 'Escalonamento de dose', 'Efeitos adversos']) }), V('tirze', 'Tirzepatida', false, { at: agora - 2 * DIA, caps: caps(['Agonismo duplo', 'SURMOUNT-1', 'Tirzepatida: escalonamento', 'Resumo']) })]),
    CAP('Obesidade', 'Avaliação e diagnóstico', [V('clin', 'Obesidade clínica x pré-clínica', true)]),
    CAP('Tireoide', 'Nódulo tireoidiano', [V('tirads', 'Ultrassonografia e TI-RADS'), V('paaf', 'Punção e Bethesda', true)]),
    CAP('Adrenal', 'Hiperaldosteronismo primário', [V('hap', 'Rastreio do hiperaldosteronismo', true)]),
    CAP('Adrenal', 'Rascunho com vídeo', [V('rasc', 'Não pode aparecer')], { rascunho: true }),
    CAP('Adrenal', 'Estudo X', [V('art', 'Vídeo de artigo')], { tipo: 'artigo' }),
    { sub: 'Tireoide', tema: 'Diretriz pública', privado: false, videos: [V('pub', 'Vídeo de diretriz pública')] },
  ];
}
function conta(tipo) {
  const lista = acervo();
  let dirs = lista, amostra = [];
  if (tipo === 'standard') dirs = lista.map((d) => d.privado && d.videos ? Object.assign({}, d, { videos: d.videos.filter((v) => v.degustacao), videos_total: d.videos.length }) : d);
  if (tipo === 'deg') {
    const vistos = {}; dirs = [];
    lista.forEach((d) => {
      if (!d.privado || d.rascunho || d.tipo === 'artigo') { if (!d.privado) dirs.push(d); return; }
      const lib = d.videos.filter((v) => v.degustacao);
      if (!vistos[d.sub]) { vistos[d.sub] = 1; dirs.push(Object.assign({}, d, { videos: lib, videos_total: d.videos.length })); return; }
      if (lib.length) amostra.push({ sub: d.sub, tema: d.tema, titulo: d.tema, tipo: 'capitulo', privado: true, so_video: true, videos: lib });
    });
  }
  w.document.getElementById('vids-body').innerHTML = ''; // cada conta começa sem vídeo aberto na tela
  const acessos = { gold: ['plano', 'plano:gold'], standard: ['plano', 'plano:standard'], deg: [], curso: ['curso:emc'], admin: [] }[tipo];
  w.__dados = { dirs, amostra, acessos, role: tipo === 'admin' ? 'admin' : 'aluno' };
  E(`diretrizes=__dados.dirs;dirVideosAmostra=__dados.amostra;userAcessos=__dados.acessos;currentUser={role:__dados.role,email:'aluno@exemplo.com'};
     DB={vidPos:{}};LS={};salvos=[];abriu=[];upsell=0;avisos=[];telaTrancada={};vidsBusca='';vidsArea='';vidsAberto='';vidsAbrirEm=0;vidsPosSujo=false;_vidsPosUlt={};`);
}
const body = () => w.document.getElementById('vids-body');
const abreSrcs = () => [...body().querySelectorAll('#vids-lista [data-vids-abre]')].map((b) => b.getAttribute('data-vids-abre').split('/')[3]);
const render = () => { E('renderVids()'); return body().innerHTML; };
// A tela abre só com as áreas (13/12/2026). `percorre` toca cada área como o aluno, junta as aulas e volta.
const areas = () => [...body().querySelectorAll('#vids-lista [data-vids-area]')].map((b) => b.getAttribute('data-vids-area'));
const entra = (a) => body().querySelector('[data-vids-area="' + a + '"]').click();
const percorre = () => {
  const srcs = [], htmls = [];
  areas().forEach((a) => { entra(a); srcs.push(...abreSrcs()); htmls.push(body().innerHTML); body().querySelector('[data-vids-areas]').click(); });
  return { srcs: srcs.join(','), html: htmls.join('\n') };
};

// Gold: todas, sem cadeado; rascunho, artigo e diretriz pública ficam de fora.
conta('gold');
let h = render();
ok(areas().join(',') === 'Tireoide,Adrenal,Obesidade' && !body().querySelector('#vids-lista [data-vids-abre]'), '🧨 a tela abre só com as áreas, na ordem da taxonomia, sem aula aberta: ' + areas());
const tObes = body().querySelector('[data-vids-area="Obesidade"]').textContent;
ok(/3 videoaulas/.test(tObes) && /1 nova/.test(tObes) && /2 videoaulas/.test(body().querySelector('[data-vids-area="Tireoide"]').textContent), 'cada área diz quantas aulas tem e quantas são novas: ' + tObes);
entra('Obesidade');
ok(abreSrcs().join(',') === 'glp1,tirze,clin' && body().querySelector('[data-vids-areas]') && /placeholder="Buscar em Obesidade"/.test(body().innerHTML), 'tocar a área abre as aulas dela, com "← Todas as áreas" e a busca na área');
ok(!body().querySelector('#vids-lista [data-vids-area]'), 'dentro da área, as outras áreas não aparecem');
body().querySelector('[data-vids-areas]').click();
ok(areas().length === 3 && !body().querySelector('#vids-lista [data-vids-abre]'), '"← Todas as áreas" volta às áreas');
let P = percorre();
ok(P.srcs === 'tirads,paaf,hap,glp1,tirze,clin', 'Gold: as 6 videoaulas dos capítulos, por área na ordem da taxonomia: ' + P.srcs);
ok(!/rasc|\/art\/|\/pub\//.test(h), '🧨 rascunho, artigo e diretriz pública nunca entram');
ok(!/data-vids-upsell/.test(h) && !/dir-deg-note/.test(h), 'Gold: sem cadeado e sem aviso de plano');
ok(/6 videoaulas dos resumos dos capítulos, de 3 áreas\./.test(h), 'Gold: subtítulo com o total: ' + (h.match(/<p>[^<]*<\/p>/) || [])[0]);
ok(/class="novo-selo">Novo</.test(P.html) && (P.html.match(/class="novo-selo">Novo</g) || []).length === 1, 'selo "Novo" só na videoaula recente');
ok(!/class="vids-cont/.test(h), 'sem nada visto: sem "Continuar assistindo"');

// Standard: só a liberada de cada capítulo, com "Mais N … No plano Gold" exato.
conta('standard');
h = render();
ok(/mais 1 no Gold/.test(body().querySelector('[data-vids-area="Tireoide"]').textContent) && !/no Gold/.test(body().querySelector('[data-vids-area="Adrenal"]').textContent), 'Standard: a área já diz quantas faltam no Gold');
ok(/No plano Standard você assiste à videoaula liberada de cada capítulo/.test(h) && /Conhecer o Gold/.test(h), 'Standard: aviso e convite para o Gold');
P = percorre();
ok(P.srcs === 'paaf,hap,clin', 'Standard: só as liberadas: ' + P.srcs);
ok(/Mais 1 videoaula de Tireoide/.test(P.html) && /Mais 2 videoaulas de Obesidade/.test(P.html) && /No plano Gold/.test(P.html) && !/Mais \d+ videoaulas? de Adrenal/.test(P.html), 'Standard: o que falta, por área, no plano Gold');
entra('Tireoide');
body().querySelector('.vids-lk').click();
ok(E('upsell') === 1 && /plano Gold/.test(E('avisos.join("|")')), 'Standard: o cadeado abre o convite do Gold');

// Degustação: uma por área (capítulo-amostra ou item só de vídeo), sem número de bloqueadas.
conta('deg');
h = render();
P = percorre();
ok(P.srcs === 'paaf,hap,clin', 'degustação: a liberada de cada área (inclusive a que veio só de vídeo): ' + P.srcs);
ok(!/data-vids-upsell[^>]*><span class="vids-play"/.test(P.html) && !/Mais \d/.test(P.html) && !/no Gold/.test(h), '🧨 degustação: sem "Mais N" (o servidor não manda o total dos outros capítulos)');
ok(/Na degustação você assiste a uma videoaula de cada área/.test(h) && /Ver planos/.test(h), 'degustação: aviso e "Ver planos"');
ok(/3 videoaulas liberadas para você, de 3 áreas\./.test(h), 'degustação: subtítulo diz que são as liberadas');
const capAbre = (area, id) => { entra(area); body().querySelector('[data-vids-abre$="/' + id + '/playlist.m3u8"]').click(); const r = !!body().querySelector('[data-vids-cap]'); body().querySelector('[data-vids-volta]').click(); body().querySelector('[data-vids-areas]').click(); return r; };
ok(capAbre('Tireoide', 'paaf') === true, 'degustação: o 1º capítulo da área abre ("Ler o resumo do capítulo")');
ok(capAbre('Obesidade', 'clin') === false, '🧨 degustação: o item que veio só com o vídeo não oferece o capítulo');
ok(E('vidsCapAbre({d:{so_video:true,privado:true},sub:"Tireoide",tema:"Nódulo tireoidiano"})') === false, '🧨 item só de vídeo nunca abre capítulo, mesmo com o nome do capítulo-amostra');

// Segunda barreira: conta Standard com a lista inteira no aparelho (cópia antiga, ou o servidor errou) continua
// vendo só a liberada.
conta('gold'); E("userAcessos=['plano','plano:standard'];");
render();
ok(percorre().srcs === 'paaf,hap,clin', '🧨 Standard com a lista inteira no aparelho: ainda só as liberadas');
conta('gold'); E("userAcessos=[];");
render();
ok(percorre().srcs === 'paaf,hap,clin', '🧨 degustação com a lista inteira no aparelho: ainda só as liberadas');

// Quem só tem um curso avulso (sem pacote) vê o convite.
conta('curso');
h = render();
ok(/fazem parte dos pacotes/.test(h) && !/data-vids-abre/.test(h), 'sem pacote: convite, nenhuma videoaula');

// ── 4. Busca que acha no tópico e abre no minuto ───────────────────────────────────────────────────
conta('gold');
render();
const bu = body().querySelector('#vids-busca');
bu.value = 'escalonamento'; bu.dispatchEvent(new w.Event('input'));
ok(abreSrcs().join(',') === 'glp1,tirze', 'busca "escalonamento" acha pelos tópicos: ' + abreSrcs());
ok(body().querySelector('#vids-busca') === bu, 'a busca redesenha só a lista (o campo não perde o foco)');
const achado = body().querySelector('[data-vids-abre$="/tirze/playlist.m3u8"]');
ok(achado && achado.getAttribute('data-vids-t') === '240' && /No tópico “Tirzepatida: escalonamento” · 04:00/.test(achado.innerHTML), 'o item mostra o tópico achado e o minuto');
bu.value = 'TIRADS'; bu.dispatchEvent(new w.Event('input'));
ok(abreSrcs().join(',') === '', 'busca sem acento/hífen exatos não inventa resultado');
bu.value = 'nodulo'; bu.dispatchEvent(new w.Event('input'));
ok(abreSrcs().join(',') === 'tirads,paaf', 'busca sem acento acha pelo capítulo ("nodulo" → Nódulo tireoidiano): ' + abreSrcs());
bu.value = ''; bu.dispatchEvent(new w.Event('input'));
ok(areas().length === 3 && !body().querySelector('#vids-lista [data-vids-abre]'), 'busca apagada: voltam as áreas');
entra('Obesidade');
const bu2 = body().querySelector('#vids-busca');
bu2.value = 'nodulo'; bu2.dispatchEvent(new w.Event('input'));
ok(abreSrcs().join(',') === '', 'dentro da área, a busca procura só nela');
bu2.value = 'tirzepatida'; bu2.dispatchEvent(new w.Event('input'));
ok(abreSrcs().join(',') === 'tirze', 'dentro da área, a busca acha a aula dela');
body().querySelector('[data-vids-abre$="/tirze/playlist.m3u8"]').click();
ok(/← Videoaulas de Obesidade/.test(body().innerHTML), 'o vídeo aberto pela área volta para a área');
body().querySelector('[data-vids-volta]').click();
ok(/placeholder="Buscar em Obesidade"/.test(body().innerHTML) && abreSrcs().join(',') === 'tirze', 'e volta com a busca de antes');
body().querySelector('[data-vids-areas]').click();
const bu3 = body().querySelector('#vids-busca');
bu3.value = 'escalonamento'; bu3.dispatchEvent(new w.Event('input'));
body().querySelector('[data-vids-abre$="/tirze/playlist.m3u8"]').click();
let v = body().querySelector('.dir-video video');
ok(v && v.getAttribute('data-hls') === SRC('tirze') && /data-vids-retoma="240"/.test(body().innerHTML) && /Abrindo no tópico, em 04:00/.test(body().innerHTML), 'abre o vídeo do tópico, avisando o minuto');
v._rs = 1; v.dispatchEvent(new w.Event('loadedmetadata'));
ok(v.currentTime === 240 && v._tocou === 1, '🧨 no loadedmetadata salta para 04:00 e já toca (um toque basta): t=' + v.currentTime + ' tocou=' + v._tocou);
ok(/class="aula-caps"/.test(body().innerHTML) && body().querySelector('.dir-video[data-vsrc]'), '"Nesta aula" dentro do cartão do vídeo (o clique global salta o vídeo do mesmo cartão)');
ok(/Mais deste capítulo/.test(body().innerHTML) && /Ler o resumo do capítulo/.test(body().innerHTML), 'ao lado: o capítulo de origem e as outras do capítulo');
body().querySelector('[data-vids-cap]').click();
ok(E('abriu.join()') === 'resu' && w.document.getElementById('resu-body').getAttribute('data-aberto') === 'capitulo|Obesidade|Tratamento farmacológico|resumo', '"Ler o resumo do capítulo" abre Áreas › Capítulos › o capítulo, no texto');

// ── 5. Continuar assistindo: lido e gravado ────────────────────────────────────────────────────────
conta('gold');
E(`DB.vidPos[${JSON.stringify(SRC('tirads'))}]={t:372,d:905,at:Date.now()-3600e3,fim:false};
   DB.vidPos[${JSON.stringify(SRC('glp1'))}]={t:233,d:842,at:Date.now()-2*864e5,fim:false};
   DB.vidPos[${JSON.stringify(SRC('clin'))}]={t:700,d:700,at:Date.now(),fim:true};`);
h = render();
const cont = body().querySelector('.vids-cont');
ok(cont && cont.getAttribute('data-vids-abre') === SRC('tirads') && /Ultrassonografia e TI-RADS/.test(cont.innerHTML) && /parou em 06:12 de 15:05/.test(cont.innerHTML), '"Continuar assistindo": o mais recente pela metade (o assistido até o fim não conta)');
ok(/1 assistida/.test(body().querySelector('[data-vids-area="Obesidade"]').textContent), 'a área conta as assistidas');
P = percorre();
ok(/parou em 03:53/.test(P.html) && /✓ Assistida/.test(P.html) && /class="vids-barra"/.test(P.html), 'na lista: "parou em", barrinha e "✓ Assistida"');
entra('Obesidade');
ok(!body().querySelector('.vids-cont'), '"Continuar assistindo" fica na tela das áreas');
body().querySelector('[data-vids-areas]').click();
body().querySelector('.vids-cont').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' }));
v = body().querySelector('.dir-video video');
ok(/Continuando de onde você parou, em 06:12/.test(body().innerHTML), 'o cartão (também pelo teclado) abre o vídeo onde parou');
v._rs = 1; v.dispatchEvent(new w.Event('loadedmetadata'));
ok(v.currentTime === 372, 'retoma em 06:12');
body().querySelector('[data-vids-inicio]').click();
ok(v.currentTime === 0 && !body().querySelector('[data-vids-retoma]'), '"Começar do início" volta ao zero');
// Gravação: no aparelho a cada 5 s; ao servidor só na pausa e no fim.
E('salvos=[];vidsPosSujo=false;_vidsPosUlt={};');
v._paused = false; v._t = 100; v._d = 905;
v.dispatchEvent(new w.Event('timeupdate'));
let p = E(`DB.vidPos[${JSON.stringify(SRC('tirads'))}]`);
ok(p && p.t === 100 && p.d === 905 && !p.fim && JSON.parse(E('LS.vidPos'))[SRC('tirads')].t === 100, 'timeupdate grava no aparelho (DB.vidPos e localStorage)');
ok(E('salvos.length') === 0, '🧨 timeupdate NÃO manda ao servidor');
v._t = 104; v.dispatchEvent(new w.Event('timeupdate'));
ok(E(`DB.vidPos[${JSON.stringify(SRC('tirads'))}].t`) === 100, 'no aparelho, no máximo uma gravação a cada 5 s');
v.pause();
ok(E(`DB.vidPos[${JSON.stringify(SRC('tirads'))}].t`) === 104 && E('salvos.length') === 1, 'a pausa grava e manda ao servidor');
v._t = 905; v.dispatchEvent(new w.Event('ended'));
p = E(`DB.vidPos[${JSON.stringify(SRC('tirads'))}]`);
ok(p.fim === true && p.t === 905 && E('salvos.length') === 2, 'o fim do vídeo marca assistida e manda ao servidor');
v._t = 1; v.dispatchEvent(new w.Event('pause'));
ok(E('salvos.length') === 2, 'abriu e fechou (menos de 3 s): não vira "continuar"');
// Sair da página com algo só no aparelho: manda já.
E('_vidsPosUlt={};'); v._t = 50; v.dispatchEvent(new w.Event('timeupdate'));
Object.defineProperty(w.document, 'hidden', { configurable: true, get: () => true });
w.document.dispatchEvent(new w.Event('visibilitychange'));
ok(E('salvos.join()') === 'false,false,true', 'página escondida: manda já o que ficou só no aparelho: ' + E('salvos.join()'));
w.document.dispatchEvent(new w.Event('visibilitychange'));
ok(E('salvos.length') === 3, 'nada novo, nada enviado de novo');
// Sair da tela (goPanel) chama vidsPosEnviar; voltar à lista com o vídeo tocando guarda a posição.
E('_vidsPosUlt={};'); v._t = 60; v.dispatchEvent(new w.Event('timeupdate'));
E('vidsPosEnviar()');
ok(E('salvos.length') === 4, 'vidsPosEnviar (chamado no goPanel) manda o que estava pendente');
v._paused = false; v._t = 77;
body().querySelector('[data-vids-volta]').click();
ok(E(`DB.vidPos[${JSON.stringify(SRC('tirads'))}].t`) === 77 && E('salvos.length') === 5, 'voltar à lista com o vídeo tocando guarda a posição (um <video> tirado da página não avisa a pausa)');
// O professor assistindo no painel dele não grava nada.
conta('admin');
const fake = w.document.createElement('div'); fake.className = 'dir-video'; fake.innerHTML = '<video data-hls="' + SRC('x') + '"></video>';
w.document.body.appendChild(fake);
const vx = fake.querySelector('video'); vx._t = 200; vx._d = 600;
vx.dispatchEvent(new w.Event('pause'));
ok(Object.keys(E('DB.vidPos')).length === 0 && E('salvos.length') === 0, 'o professor no painel não vira "continuar assistindo"');
fake.remove();
// Só as 30 mais recentes; servidor × aparelho pelo `at`.
conta('gold');
E('for(var i=0;i<40;i++){DB.vidPos["s"+i]={t:10,d:100,at:1000+i,fim:false};}vidsPosCorta(DB.vidPos);');
const ks = Object.keys(E('DB.vidPos'));
ok(ks.length === 30 && ks.indexOf('s39') >= 0 && ks.indexOf('s9') < 0 && ks.indexOf('s10') >= 0, 'guarda só as 30 mais recentes');
const m = E('vidsPosMescla({a:{t:50,d:100,at:2000},b:{t:10,d:100,at:1000},c:"lixo"},{a:{t:20,d:100,at:1000},b:{t:80,d:100,at:3000},d:{t:5,d:100,at:500}})');
ok(m.a.t === 50 && m.b.t === 80 && m.d.t === 5 && !m.c, 'servidor × aparelho: por vídeo, vale o mais recente (e entrada estragada sai)');

// ── 6. A mesma tela no painel do professor (13/12/2026) ───────────────────────────────────────────
const iAdm = html.indexOf('<div class="adm-sb-lista">');
const sbAdm = html.slice(iAdm, html.indexOf('<div class="adm-sb-pe">', iAdm));
const secsAdm = [...sbAdm.matchAll(/data-asec="([a-z]+)"/g)].map((x) => x[1]);
ok(secsAdm.indexOf('vids') === secsAdm.indexOf('areas') + 1, '🧨 painel do professor: Videoaulas logo abaixo de Áreas: ' + secsAdm.join(','));
ok(/data-asec="vids"><svg class="sb-ic"[^>]*>[\s\S]*?<\/svg><span class="sb-tx">Videoaulas<\/span>/.test(sbAdm), 'item com ícone de traço');
const ras = corpo('renderAdmSec');
ok(/if\(sec==='vids'\)\{m\.innerHTML='<div class="adm-pc" id="adm-vids-body"><\/div>';renderVids\(\);return;\}/.test(ras), '🧨 renderAdmSec desenha a seção no #adm-vids-body, e quem liga o editor é o renderVids (ligar duas vezes duplicaria cada ação)');
ok(/if\(sec==='vids'&&admCurrentSec==='vids'&&document\.getElementById\('adm-vids-body'\)&&\(vidsAberto\|\|vidsAdmOcupado\(\)\)\)return;/.test(ras), '🧨 vídeo aberto, digitação ou envio no editor: o estado que chega do servidor não redesenha');
const bas = corpo('bindAdmSec');
ok(/^function bindAdmSec\(sec\)\{\n  var main=document\.getElementById\('adm-main'\);\n[^\n]*\n  if\(sec==='areas'\|\|sec==='vids'\)\{/.test(bas) && /montarVideosHls\(main\);\n    if\(sec==='vids'\)return;/.test(bas), 'os ouvintes do editor de vídeos servem a Áreas e a Videoaulas');
ok((bas.match(/admRefVideoAcao\('caps',b\.dataset\.advidCaps\)/g) || []).length === 1, 'e só uma vez (sem ligar duplicado em Áreas)');
ok(/function rerenderRef\(\)\{if\(vidsEditandoNoPainel\(\)\)\{vidsAdmRedesenha\(\);return;\}renderAdmSec\('areas'\);\}/.test(html), 'salvar no editor dentro de Videoaulas redesenha ali mesmo (não leva para Áreas)');
ok(/vids:'Videoaulas'/.test(ras) && /'provas','vids'/.test(corpo('admRestoreSec')), 'título da seção e volta à seção depois de recarregar');
ok(/if\(b\.dataset\.asec==='vids'\)\{vidsAberto='';vidsAbrirEm=0;vidsBusca='';vidsArea='';\}renderAdmSec\(b\.dataset\.asec\)/.test(html), 'o item do menu do professor sempre abre nas áreas');
conta('admin');
w.document.body.insertAdjacentHTML('beforeend', '<div id="adm-main"><div class="adm-pc" id="adm-vids-body"></div></div>');
const admB = () => w.document.getElementById('adm-vids-body');
// Um capítulo de Tireoide sem vídeo: no painel ele aparece (para subir o primeiro).
E("diretrizes.push({sub:'Tireoide',tema:'Hipotireoidismo',titulo:'Hipotireoidismo',privado:true,tipo:'capitulo'});");
E('renderVids()');
ok(E('vidsHost().id') === 'adm-vids-body' && !body().innerHTML && admB().querySelectorAll('[data-vids-area]').length === 3, 'professor: a tela vai para o painel dele, abrindo pelas áreas');
ok(/6 videoaulas dos resumos dos capítulos, de 3 áreas\./.test(admB().innerHTML) && /incluir ou editar/.test(admB().innerHTML) && !/data-vids-upsell/.test(admB().innerHTML), 'professor: vê todas, sem convite de plano, e sabe que edita por ali');
ok(/2 videoaulas/.test(admB().querySelector('[data-vids-area="Adrenal"]').textContent) && !/capítulo/.test(admB().querySelector('[data-vids-area="Adrenal"]').textContent), 'professor: a área diz só quantas videoaulas tem (com o rascunho, sem artigo; sem contar capítulos): ' + admB().querySelector('[data-vids-area="Adrenal"]').textContent);
ok(E('ligou') >= 1, 'professor: o editor é ligado (bindAdmSec)');
admB().querySelector('[data-vids-area="Tireoide"]').click();
const capsAdm = () => [...admB().querySelectorAll('[data-vids-adm-cap]')];
ok(capsAdm().length === 2 && !capsAdm()[0].open && !capsAdm()[1].open && !admB().querySelector('[data-ed]'), '🧨 professor: a área lista os capítulos, todos recolhidos');
ok(!/Abra um capítulo para subir/.test(admB().textContent) && !admB().querySelector('.vids-adm-dica'), 'professor: sem a frase de instrução abaixo do título da área ("Retirar essa frase.")');
ok(/sem videoaula/.test(capsAdm()[1].textContent) && capsAdm()[0].classList.contains('vids-adm-tem') && !capsAdm()[1].classList.contains('vids-adm-tem')
  && capsAdm()[0].querySelector('.vids-adm-cap-v') && /2 videoaulas/.test(capsAdm()[0].querySelector('.vids-adm-cap-v').textContent), 'o capítulo com videoaula ganha destaque ("2 videoaulas" em negrito)');
E("vidsAdmAbertos[" + capsAdm()[1].getAttribute('data-vids-adm-cap') + "]=true;vidsAdmRedesenha();");
ok(capsAdm()[1].open && capsAdm()[1].querySelector('[data-advid-add]'), 'o capítulo vazio aberto mostra o envio da primeira videoaula');
E('rerenderRef()');
ok(capsAdm().length === 2 && capsAdm()[1].open && E('abriu.join()').indexOf('adm:areas') < 0, '🧨 salvar no editor redesenha a área ali mesmo, sem fechar o capítulo aberto e sem levar para Áreas');
admB().querySelector('[data-vids-areas]').click();
admB().querySelector('[data-vids-area="Adrenal"]').click();
ok(/Rascunho/.test(admB().innerHTML), 'capítulo em rascunho aparece marcado');
admB().querySelector('[data-vids-areas]').click();
const buA = admB().querySelector('#vids-busca');
buA.value = 'agonistas'; buA.dispatchEvent(new w.Event('input'));
admB().querySelector('[data-vids-abre$="/glp1/playlist.m3u8"]').click();
ok(admB().querySelector('.dir-video video') && !admB().querySelector('[data-vids-cap]'), 'professor: pela busca, o vídeo abre, sem o botão do capítulo do aluno');
admB().querySelector('[data-vids-volta]').click();
E("vidsBusca='';vidsArea='';renderVids();");
admB().querySelector('[data-vids-cursos]').click();
ok(E('abriu.join()') === 'adm:cursos', 'professor: "Cursos" abre a seção Cursos do painel dele');
w.document.getElementById('adm-main').remove();

if (falhas.length) { console.log('test-videoaulas-atalho: ' + falhas.length + ' falha(s)'); falhas.forEach((f) => console.log(' - ' + f)); process.exit(1); }
console.log('test-videoaulas-atalho: ok');
