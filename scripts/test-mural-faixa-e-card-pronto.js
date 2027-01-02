#!/usr/bin/env node
// MURAL: FAIXA DE COMUNICADOS, INFOGRÁFICO PRONTO ANTES DE SUBIR E CARD RECOLHIDO (30/11/2026).
//
// Três pedidos do professor no mesmo dia, rodando o código de verdade do index.html (jsdom):
//  1. "Faixa própria acima dos artigos — os comunicados saem da grade dos artigos e ficam numa faixa estreita, com os
//     3 mais recentes lado a lado e um link para ver todos. A grade fica só com artigos." (painel do aluno)
//  2. "antes de subir para o site, já produz os infográficos e só permite subir para o site aqueles que já estão
//     prontos" + "No painel do professor também, só aparecer quando o infográfico estiver pronto."
//  3. "para despoluir um pouco cada página, tem como deixar apenas uma parte do card aparecendo? E aí, se o aluno
//     clicar, aparece todo o card."
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - comunicado voltar para a grade (ou a faixa sumir) sem ninguém pedir o filtro Tipo = Comunicado;
//  - o número do "Ver todos os comunicados (N)" não bater com o que a grade mostra depois do clique;
//  - a faixa aparecer no painel do professor, ou a Breaking News mudar de lugar;
//  - artigo do formato novo sem card aparecer (vazio ou com "Infográfico em preparo") em qualquer dos painéis, ou
//    contar no "N com estes filtros", na paginação ou nas opções de filtro;
//  - a grade desenhar antes de a rpc dos cards responder e depois pular (ou ficar carregando para sempre se a rpc falha);
//  - a rpc ser chamada com mais de 60 ids (o teto dela) e os excedentes nunca chegarem;
//  - o card recolhido abrir a página do artigo no 1º clique, perder o estado aberto no redesenho, ou o artigo antigo
//    e o comunicado ganharem o botão de recolher.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
let bad = 0;
const ok = (n, c, extra) => { if (!c) { bad++; console.log('  ✗ ' + n + (extra ? ' — ' + extra : '')); } };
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
function linhaVar(nome) { const i = html.indexOf('\nvar ' + nome + '='); if (i < 0) throw new Error('var ' + nome); return html.slice(i, html.indexOf(';\n', i) + 1); }
function blocoVar(nome) { const i = html.indexOf('\nvar ' + nome + '=['); if (i < 0) throw new Error('var ' + nome); return html.slice(i, html.indexOf('];', i) + 2); }

const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<body><div id="mural-pc"></div><span id="mural-updated"></span><div id="adm-pc"></div></body>', { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc, pretendToBeVisual: true });
const ctx = vm.createContext(dom.getInternalVMContext());
const run = (c) => vm.runInContext(c, ctx);
const doc = dom.window.document;
const D = 86400000, HOJE = Date.UTC(2026, 10, 30, 15);
// Relógio do app preso em HOJE (19/12/2026). O destaque do topo só aceita comunicado dos últimos 21 dias
// (muralDestaqueItem usa Date.now()), e os dados daqui são relativos a HOJE: com o relógio real, o comunicado de 27/11
// saiu da janela em 18/12 e o teste passou a falhar sozinho, sem mudança no código.
run(`(function(){var dif=Date.now()-${HOJE},real=Date.now;Date.now=function(){return real()-dif;};})();`);

// Ambiente mínimo do app (o que o bloco do Mural usa de fora).
run(`
  var admAvisos=[],muralFilter='',muralTipoFilter='',muralPeriodicoFilter='',muralSort='novos',muralPage=0;
  var admMuralFilter='',admMuralTipoFilter='',admMuralPeriodicoFilter='',admMuralSort='novos',admMuralPage=0;
  var MURAL_PER_PAGE=10,muralInlineEdit=null,acervoTotais=null,currentUser={id:'u1'},admCurrentSec='mural',muralHasMore=false,muralLoadingMore=false,MURAL_RADAR_WINDOW=200;
  var muralDiscIds={},muralDiscPrev={},rpcLog=[],rpcModo='ok',BANCO={},rpcPend=[];
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function safeHttpUrl(u){return /^https?:/.test(String(u||''))?u:'';}
  function isAdminUser(){return false;}
  function muralBodyText(a){return (a&&a.texto)||'';}
  function muralTextHTML(t){return '<p>'+esc(t)+'</p>';}
  function muralDiscussaoHTML(){return '';}
  function muralInlineEditHTML(){return '';}
  function ldHTML(t){return t;}
  function notify(){}
  function ensureLightbox(){}
  function dedupeMuralList(l){return l;}
  function normalizeMuralAviso(a){return a;}
  function defaultMuralMap(){return {};}
  function muralPushCtaHTML(){return '';}
  function bindMuralPushCta(){}
  function admMuralSecHTML(){return '<div class="adm-pc"><section class="mural-filter-card"></section></div>';}
  function admCabHTML(){return '';}
  function renderAdmSec(){}
  function bindAdmSec(){}
  // rpc dos cards simulada: devolve só os ids que têm card no "banco"; 'falha' = erro de rede; 'segura' = só responde
  // quando o teste mandar (para ver a grade esperando).
  function getSupabaseClient(){return {rpc:function(nome,args){
    rpcLog.push({nome:nome,ids:(args&&args.p_ids)||[]});
    if(nome!=='endodirect_mural_artigos_cards')return Promise.resolve({data:null});
    if(rpcModo==='falha')return Promise.reject(new Error('rede'));
    var d={};(args.p_ids||[]).forEach(function(id){if(BANCO[id])d[id]=BANCO[id];});
    if(rpcModo==='segura')return new Promise(function(res){rpcPend.push(function(){res({data:d});});});
    return Promise.resolve({data:d});
  }};}
`);
run((html.match(/\nvar SUBESP_ROTULO=\{[\s\S]*?\n\};/) || [''])[0] + '\n'
  + ['rotuloSubesp', 'muralPlain', 'normalizeMuralSource', 'normalizeMuralType', 'inferMuralSubspecialty', 'muralSubspecialty', 'muralDisplayType',
  'muralTypeRank', 'muralDayKey', 'muralSortList', 'muralSubMeta', 'avisoKeyStr', 'isRadarAuto', 'muralResumoPendente', 'muralVisivelAoAluno',
  'muralTitulo', 'muralFilterOptions', 'muralPeriodicoDisplay', 'muralPeriodicoFp', 'muralPeriodicoKey', 'muralPeriodicoOptions',
  'muralPagerHTML'].map(corpo).join('\n') + '\n' + blocoVar('MURAL_TYPES') + '\n' + blocoVar('MURAL_SUBSPECIALTY_FILTERS') + '\n'
  + blocoVar('MURAL_PERIODICO_FILTERS') + '\n' + linhaVar('MURAL_RESUMO_PENDENTE_DESDE'));
// O bloco inteiro do Mural novo (cards, card recolhido, grade, faixa, cliques), como está no index.html.
const i0 = html.indexOf('var muralCards={},muralCardsTs={},muralPaginas={};'), i1 = html.indexOf('var __bindAdmSecMuralNovo=bindAdmSec;');
ok('bloco do Mural novo encontrado', i0 > 0 && i1 > i0);
run(html.slice(i0, i1));
run('MURAL_PER_PAGE=50;'); // tudo numa página nos testes de conteúdo; a paginação (9) é conferida à parte

// ---- dados (formato dos itens reais de radar_avisos / adm_avisos) ----
// `conclusao` entra em todo card gerado (normEtapas, em lib/mural-artigo.js) e é o que vira a faixa amarela do
// protótipo de 06/12/2026; `studyType` é o que o radar grava e de onde sai o tipo de estudo do artigo antigo.
const card = (titulo, grafico) => ({ titulo_card: titulo, objetivo: 'Objetivo do estudo', desfecho: 'Desfecho do estudo', pe: 'Coorte · 100 pacientes',
  conclusao: 'o risco caiu no grupo que recebeu a intervenção',
  resultado: { subtitulo: 'achado', grafico: grafico === null ? undefined : (grafico || { tipo: 'barras', itens: [{ rotulo: 'A', valor: 40, texto: '40%' }, { rotulo: 'B', valor: 20, texto: '20%' }] }), numeros: [{ valor: '40%', rotulo: 'no grupo A' }], fonte: 'Fonte' },
  pratica: [{ icone: 'check', titulo: 'Ação', detalhe: 'curta' }, { icone: 'alerta', titulo: 'Cuidado', detalhe: 'curto' }] });
const art = (id, dias, extra) => Object.assign({ sourceId: 'pubmed:' + id, pmid: String(id), auto: true, aiSummary: true, tipo: 'Estudo Original', studyType: 'Ensaio clínico randomizado', fonte: 'Diabetes', titulo: 'Article ' + id, titulo_pt: 'Artigo ' + id, texto: '📝 Resumo: resumo do artigo ' + id + '.', subespecialidade: 'Diabetes', at: HOJE - dias * D, link: 'https://doi.org/10/' + id }, extra || {});
const com = (n, dias, extra) => Object.assign({ sourceId: 'society:SBD:https://diabetes.org.br/c' + n, society: 'SBD', tipo: 'Comunicado', fonte: 'SBD', titulo: 'Comunicado número ' + n + ' da SBD', texto: 'Publicado em: 27/11/2026\nFonte: SBD (Sociedade Brasileira de Diabetes)\n\nTexto do comunicado ' + n + ' sobre enfermagem e diabetes.', at: HOJE - dias * D }, extra || {});
const bn = { tipo: 'Breaking News', fonte: 'Anvisa (gov.br)', titulo: 'Anvisa aprova semaglutida sintética', texto: 'Anvisa aprova semaglutida sintética. Em 30/11/2026...', at: HOJE - 0.2 * D, link: 'https://www.gov.br/anvisa/x' };
const BASE = [bn,
  com(1, 3), com(2, 3.01), com(3, 3.02), com(4, 14), com(5, 24),
  { tipo: 'Evento', fonte: 'SBEM', titulo: 'Congresso de endocrinologia', texto: 'Evento.', at: HOJE - 5 * D },
  art(101, 0.5, { subespecialidade: 'Obesidade', fonte: 'Obesity' }), art(102, 0.6, { subespecialidade: 'Tireoide', fonte: 'Thyroid' }),
  art(103, 0.7, { subespecialidade: 'Adrenal', tipo: 'Metanálise' }),           // formato novo SEM card
  art(104, 1, { subespecialidade: 'Osteometabolismo', fonte: 'Bone' }),
  Object.assign(art(105, 1.2, { subespecialidade: 'Neuroendocrinologia' }), { sourceId: 'journalrss:NEJM:x105', pmid: '' }), // RSS sem card
  art(106, 2, { subespecialidade: 'Endocrinologia Pediátrica' }),
  art(107, 2.5, { subespecialidade: 'Lípides', tipo: 'Discussão Clínica' }),    // discussão: fora da regra do card
  art(201, 45, { subespecialidade: 'Endocrinologia Feminina' }),                 // antes do formato novo, sem card
  art(202, 50, { subespecialidade: 'Endocrinologia Masculina', sourceId: 'pubmed:202', pmid: '' }) // antigo, sem PMID
];
function carregar(lista, banco) {
  ctx.__lista = lista; ctx.__banco = banco;
  run(`admAvisos=__lista.map(function(a){return Object.assign({},a);});BANCO=__banco;muralCards={};muralCardsTs={};muralCardsResp={};muralCardsAbertos={};
    muralFilter='';muralTipoFilter='';muralPeriodicoFilter='';muralSort='novos';muralPage=0;muralBusca='';muralDetalhe=null;
    admMuralFilter='';admMuralTipoFilter='';admMuralPeriodicoFilter='';admMuralPage=0;muralBuscaAdm='';rpcLog=[];rpcModo='ok';rpcPend=[];`);
}
const BANCO = { 'pubmed:101': card('Card 101'), 'pubmed:102': card('Card 102', { tipo: 'proporcao', itens: [{ rotulo: 'X', peso: 30, texto: '30%' }, { rotulo: 'Y', peso: 70 }] }),
  'pubmed:104': card('Card 104', { tipo: 'sequencia', itens: [{ rotulo: '1' }, { rotulo: '2', destaque: true }] }), 'pubmed:106': card('Card 106', null),
  'pubmed:107': card('Card 107') };
// Responde a rpc de todos os ids do recorte (como depois da 1ª chamada), sem passar pela rede.
function responderTudo() { run(`admAvisos.forEach(function(a){if(a.sourceId){if(BANCO[a.sourceId])muralCards[a.sourceId]=BANCO[a.sourceId];muralCardsResp[a.sourceId]=true;muralCardsTs[a.sourceId]=Date.now();}});`); }
const grade = (admin) => { const g = run('muralGradeHTML(' + (admin ? 'true' : 'false') + ')'); const d = doc.createElement('div'); d.innerHTML = g.html; d.__g = g; return d; };
const chaves = (el, sel) => [].map.call(el.querySelectorAll(sel), (x) => x.getAttribute('data-mural-abrir'));
const keyCom = (n) => 'society:SBD:https://diabetes.org.br/c' + n;
const flush = () => new Promise((r) => setTimeout(r, 0));

(async () => {
  // ── 1. Faixa de Comunicados (aluno) ──────────────────────────────────────────────────────────────────────────
  carregar(BASE, BANCO); responderTudo();
  let g = grade(false);
  const faixa = g.querySelector('section.mv-coms');
  ok('🧨 aluno: a faixa "Comunicados" aparece acima da grade', !!faixa && g.innerHTML.indexOf('mv-coms') < g.innerHTML.indexOf('mv-grade'));
  ok('faixa abaixo do destaque (Breaking News) do topo', g.innerHTML.indexOf('mv-destaque') >= 0 && g.innerHTML.indexOf('mv-destaque') < g.innerHTML.indexOf('mv-coms'));
  ok('🧨 os 3 mais recentes, do mais novo para o mais antigo', JSON.stringify(chaves(g, '.mv-com')) === JSON.stringify([keyCom(1), keyCom(2), keyCom(3)]), JSON.stringify(chaves(g, '.mv-com')));
  ok('🧨 link "Ver todos os comunicados (5)"', /Ver todos os comunicados \(5\)/.test((g.querySelector('[data-mv-coms-todos]') || {}).textContent || ''));
  const c1 = g.querySelector('.mv-com');
  ok('card compacto: fonte · data e só o título, sem o trecho do texto ("Colocar só o título mesmo")', c1 && /SBD/.test(c1.querySelector('.mv-com-meta').textContent) && /27\/11\/2026/.test(c1.querySelector('.mv-com-meta').textContent)
    && /Comunicado número 1/.test(c1.querySelector('h3').textContent) && !c1.querySelector('p') && !/Texto do comunicado 1/.test(c1.textContent) && !/Publicado em|Fonte:/.test(c1.textContent));
  ok('card da faixa abre pelo mesmo caminho (data-mural-abrir, role=button, tabindex)', c1 && c1.getAttribute('role') === 'button' && c1.getAttribute('tabindex') === '0');
  let naGrade = chaves(g, '.mv-grade [data-mural-abrir]');
  ok('🧨 grade sem nenhum Comunicado', !naGrade.some((k) => /society:SBD/.test(k)), JSON.stringify(naGrade));
  ok('Breaking News continua fora da grade (só no destaque)', !naGrade.some((k) => /Anvisa aprova/.test(k)));
  ok('Evento continua na grade (só o tipo Comunicado vai para a faixa)', naGrade.indexOf('Congresso de endocrinologia') >= 0);
  // Tipo = Comunicado: a faixa some e todos voltam à grade.
  run("muralTipoFilter='Comunicado';"); g = grade(false); naGrade = chaves(g, '.mv-grade [data-mural-abrir]');
  ok('🧨 Tipo = Comunicado: sem faixa e os 5 comunicados na grade (o número do link bate)', !g.querySelector('.mv-coms') && naGrade.filter((k) => /society:SBD/.test(k)).length === 5 && naGrade.length === 5, JSON.stringify(naGrade));
  // Outro tipo: a grade só com ele; a faixa segue (respeita área/periódico/busca, não o tipo).
  // 07/12/2026: "Estudo original" saiu do filtro; o filtro passou a usar o nome do tipo do estudo.
  // 07/12/2026 (regras finais): o filtro só tem os 8 nomes do professor, então o teste usa "Ensaio clínico".
  run("muralTipoFilter='Ensaio clínico';"); g = grade(false);
  ok('Tipo = Ensaio clínico: grade só com artigo, faixa continua', !!g.querySelector('.mv-coms') && chaves(g, '.mv-grade [data-mural-abrir]').every((k) => /pubmed:/.test(k)));
  run("muralTipoFilter='';muralBusca='comunicado número 4';"); g = grade(false);
  ok('busca: a faixa só com o comunicado que casa, e "(1)"', JSON.stringify(chaves(g, '.mv-com')) === JSON.stringify([keyCom(4)]) && /\(1\)/.test(g.querySelector('[data-mv-coms-todos]').textContent));
  run("muralBusca='';muralFilter='Diabetes';"); g = grade(false);
  ok('filtro de área: comunicado não tem área, a faixa some', !g.querySelector('.mv-coms'));
  run("muralFilter='';");
  // Comunicado como destaque do topo (sem Breaking News): não se repete na faixa, mas conta no "Ver todos".
  carregar(BASE.filter((a) => a !== bn), BANCO); responderTudo(); g = grade(false);
  ok('comunicado do destaque não se repete na faixa; "(5)" conta com ele', g.querySelector('.mv-destaque') && g.querySelector('.mv-destaque').getAttribute('data-mural-abrir') === keyCom(1)
    && JSON.stringify(chaves(g, '.mv-com')) === JSON.stringify([keyCom(2), keyCom(3), keyCom(4)]) && /\(5\)/.test(g.querySelector('[data-mv-coms-todos]').textContent));
  carregar(BASE.filter((a) => a.tipo !== 'Comunicado'), BANCO); responderTudo(); g = grade(false);
  ok('sem comunicado no recorte: sem faixa', !g.querySelector('.mv-coms'));
  // 08/12/2026: o professor viu o comunicado da Lilly no destaque do topo E de novo como card na grade
  // ("esse comunicado da Lilly não era para aparecer como card"). A exceção de 30/11 caiu: o painel dele
  // passa a ter a mesma faixa do aluno, e a grade fica só com artigos nos dois.
  carregar(BASE, BANCO); responderTudo(); g = grade(true);
  ok('🧨 painel do professor: faixa de Comunicados e NENHUM comunicado na grade',
    !!g.querySelector('.mv-coms') && !chaves(g, '.mv-grade [data-mural-abrir]').some((k) => /society:SBD/.test(k)));
  ok('painel do professor: Breaking News segue fora da grade', !chaves(g, '.mv-grade [data-mural-abrir]').some((k) => /Anvisa aprova/.test(k)));

  // ── 2. Na tela: "Ver todos" aplica o filtro; o card da faixa abre o detalhe ─────────────────────────────────
  carregar(BASE, BANCO); responderTudo(); run('initMural();');
  const pc = doc.getElementById('mural-pc');
  ok('initMural desenha a faixa', !!pc.querySelector('.mv-coms .mv-com'));
  pc.querySelector('[data-mv-coms-todos]').click();
  ok('🧨 "Ver todos os comunicados" aplica Tipo = Comunicado e a grade mostra os 5', run('muralTipoFilter') === 'Comunicado' && !pc.querySelector('.mv-coms')
    && pc.querySelectorAll('.mv-grade .mv-card-com').length === 5 && /Comunicado/.test(pc.querySelector('select[data-mv-f="t"]').value));
  run("muralTipoFilter='';initMural();");
  pc.querySelector('.mv-com').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  ok('🧨 clicar no card da faixa abre o detalhe do comunicado', run('muralDetalhe') === keyCom(1) && !!pc.querySelector('.mv-det'));
  run('muralDetalhe=null;');

  // ── 3. Infográfico pronto antes de subir ─────────────────────────────────────────────────────────────────────
  carregar(BASE, BANCO); responderTudo();
  for (const admin of [false, true]) {
    const p = admin ? 'professor' : 'aluno';
    g = grade(admin);
    const k = chaves(g, '.mv-grade [data-mural-abrir]');
    ok('🧨 ' + p + ': artigo do formato novo sem card fica de fora (PubMed e RSS de revista)', k.indexOf('pubmed:103') < 0 && k.indexOf('journalrss:NEJM:x105') < 0, JSON.stringify(k));
    ok(p + ': artigos com card entram', ['pubmed:101', 'pubmed:102', 'pubmed:104', 'pubmed:106'].every((x) => k.indexOf(x) >= 0));
    ok(p + ': discussão clínica e artigos de antes do formato novo seguem como antes', k.indexOf('pubmed:107') >= 0 && k.indexOf('pubmed:201') >= 0 && k.indexOf('pubmed:202') >= 0);
    ok('🧨 ' + p + ': nenhum "Infográfico em preparo" nem "Infográfico pendente"', !/Infográfico em preparo|Infográfico pendente/i.test(g.innerHTML));
    ok(p + ': Tipo "Metanálise" (só o artigo sem card) não vira opção de filtro', ![].some.call(g.querySelectorAll('select[data-mv-f="t"] option'), (o) => o.value === 'Metanálise'));
    ok(p + ': devolve os ids sem card para a rpc', JSON.stringify(g.__g.semCard.slice().sort()) === JSON.stringify(['journalrss:NEJM:x105', 'pubmed:103']));
  }
  ok('antigo sem card: o aviso que ocupa o espaço (página completa / resumo), nunca "em preparo"', /Página completa do artigo/.test(g.querySelector('[data-mural-abrir="pubmed:201"]').innerHTML) && /Resumo do artigo/.test(g.querySelector('[data-mural-abrir="pubmed:202"]').innerHTML));
  // Contagem e paginação só com o que aparece: 9 por página.
  const muitos = BASE.slice(); const bancoMuitos = Object.assign({}, BANCO);
  for (let i = 0; i < 12; i++) { muitos.push(art(300 + i, 3 + i * 0.1, { subespecialidade: 'Obesidade', fonte: 'Obesity' })); if (i < 5) bancoMuitos['pubmed:' + (300 + i)] = card('C' + i); }
  carregar(muitos, bancoMuitos); responderTudo(); run("MURAL_PER_PAGE=6;muralBusca='artigo 30';"); g = grade(false);
  // 07/12/2026: o professor passou para 6 por página, só com paginação numerada.
  // O botão "Carregar artigos mais antigos" saiu do painel do ALUNO; o do professor continua.
  ok('6 por página no Mural, e o aluno só com paginação numerada',
    /\nMURAL_PER_PAGE=6;/.test(html) && /Só paginação numerada \(professor, 07\/12\/2026/.test(html));
  ok('🧨 "N com estes filtros" conta só os 5 que têm card (dos 12)', /<b>5<\/b> com estes filtros/.test(g.innerHTML) && g.querySelectorAll('.mv-grade .mv-card').length === 5);
  run("muralBusca='';muralFilter='Obesidade';"); g = grade(false);
  ok('🧨 paginação conta só o que aparece (Obesidade: 6 com card → 1 página, sem paginador)', g.__g.pages === 1 && !g.querySelector('.mural-pager') && g.querySelectorAll('.mv-grade .mv-card').length === 6);
  run("acervoTotais={mural:2000};muralFilter='';"); g = grade(false);
  // 2.000 no servidor − 9 sem card no aparelho (103, o RSS 105 e 7 dos 12 novos).
  ok('total do servidor sem os artigos do aparelho que ainda não têm card', /^1\.991 artigos/.test(g.querySelector('.mv-sub').textContent), g.querySelector('.mv-sub').textContent);
  run('acervoTotais=null;MURAL_PER_PAGE=50;');
  // Enquanto a rpc não respondeu: carregando, sem card nenhum e sem paginador.
  carregar(BASE, BANCO); g = grade(false);
  ok('🧨 rpc ainda sem resposta: "Carregando os artigos…" no lugar da grade, sem cards e sem paginador', !!g.querySelector('.mv-grade .mv-carregando') && !g.querySelector('.mv-grade .mv-card') && !g.querySelector('.mural-pager') && g.__g.pageAvisos.length === 0);
  ok('faixa e destaque não esperam a rpc', !!g.querySelector('.mv-coms') && !!g.querySelector('.mv-destaque'));
  // De ponta a ponta: initMural pede, a rpc responde depois, a grade aparece já sem os itens sem card.
  carregar(BASE, BANCO); run("rpcModo='segura';initMural();");
  ok('initMural: 1º desenho é o carregando', !!pc.querySelector('.mv-carregando') && !pc.querySelector('.mv-grade .mv-card'));
  run('rpcPend.forEach(function(f){f();});'); await flush(); await flush();
  ok('🧨 initMural: quando a rpc responde, a grade sai pronta e só com card', !pc.querySelector('.mv-carregando') && !!pc.querySelector('[data-mural-abrir="pubmed:101"]') && !pc.querySelector('[data-mural-abrir="pubmed:103"]'));
  // rpc fora do ar: não fica carregando para sempre (e o artigo sem card não aparece).
  carregar(BASE, BANCO); run("rpcModo='falha';initMural();"); await flush(); await flush();
  ok('🧨 rpc com erro: a grade sai (sem os artigos que dependem do card), nada de carregar para sempre', !pc.querySelector('.mv-carregando') && !!pc.querySelector('[data-mural-abrir="pubmed:201"]') && !pc.querySelector('[data-mural-abrir="pubmed:101"]'));
  // Lotes de 60 e o intervalo de 5 min.
  carregar([], {}); ctx.__ids = Array.from({ length: 130 }, (_, i) => 'pubmed:' + (9000 + i)); run('BANCO={"pubmed:9000":{resultado:{}}};var __n=0;muralCarregarCardsIds(__ids,function(){__n++;});');
  await flush(); await flush();
  const lotes = run('rpcLog').map((x) => x.ids.length);
  ok('🧨 rpc em lotes de no máximo 60 ids (130 → 60+60+10)', JSON.stringify(lotes) === '[60,60,10]', JSON.stringify(lotes));
  ok('todos os ids marcados como respondidos; o card que veio fica guardado', run('__ids.every(function(id){return muralCardsResp[id];})') && run('!!muralCards["pubmed:9000"]'));
  run('rpcLog=[];muralCarregarCardsIds(__ids,null);');
  ok('id pedido há menos de 5 min não é pedido de novo', run('rpcLog.length') === 0);
  run('muralCardsTs["pubmed:9000"]=0;rpcLog=[];muralCarregarCardsIds(__ids,null);');
  ok('card refeito pelo professor (Ts = 0) é pedido de novo, mesmo já existindo', run('rpcLog.length') === 1 && run('rpcLog[0].ids.join()') === 'pubmed:9000');
  ok('Refazer página não apaga o card antigo da tela (pede de novo com Ts = 0)', /\.then\(function\(\)\{muralCardsTs\[sid\]=0;muralPaginas\[sid\]=null;muralRender\(true\);/.test(html) && !/delete muralCards\[sid\]/.test(html));
  ok('painel do professor pede os cards dos sem resposta também', /admMuralUltSemCard=g\.semCard;/.test(html) && /\.concat\(admMuralUltSemCard\)/.test(html));

  // ── 4. Card-infográfico recolhido ────────────────────────────────────────────────────────────────────────────
  // Desde 13/12/2026 o card abre em carrossel (seção 4b); "Ver card completo" segue como reserva atrás de
  // MURAL_CARROSSEL=false, e esta seção a testa assim.
  run('MURAL_CARROSSEL=false;');
  carregar(BASE, BANCO); responderTudo(); run('initMural();');
  const cardEl = () => pc.querySelector('[data-mural-abrir="pubmed:101"]');
  let c = cardEl(), b = c && c.querySelector('[data-mv-expandir]');
  ok('🧨 card-infográfico nasce recolhido, com "Ver card completo ▾" (aria-expanded=false, aria-controls do corpo)', c && c.classList.contains('mv-fechado') && b && b.getAttribute('aria-expanded') === 'false'
    && /Ver card completo/.test(b.textContent) && !!pc.querySelector('#' + b.getAttribute('aria-controls')));
  // 06/12/2026: o card passou ao formato do protótipo. Recolhido mostra o bloco visual e a faixa de conclusão; o
  // card completo (cabeçalho do artigo, desenho, resultados, limitações, na prática, botão do DOI) já vem no HTML
  // e a folha o esconde — assim abrir não refaz nada e o estado sobrevive ao redesenho da grade.
  // 07/12/2026: o card completo passou ao protótipo novo — tópicos no desenho e DOIS BOTÕES no fim
  // ("Página completa" e "Artigo original"), no lugar do link "Ler a análise completa".
  ok('o card recolhido já traz o card completo no HTML (desenho em tópicos, resultados e os dois botões)', c
    && c.querySelector('.mv3-mais') && c.querySelector('.mv3-top') && c.querySelector('.mv3-bts a.mv3-bt-doi')
    && /Página completa/.test(c.textContent) && /Artigo original/.test(c.textContent));
  // 🧨 O que o protótipo manda ver recolhido: etiqueta do tipo de estudo, título, bloco visual, faixa de conclusão
  // e as bolinhas do nível — e NADA de texto descritivo solto.
  ok('🧨 recolhido: tipo de estudo colorido, bloco visual, faixa de conclusão e nível em bolinhas', c
    && c.querySelector('.mv-tags .mv-tipo') && c.querySelector('.mv3-vis') && c.querySelector('.mv3-conc')
    && c.querySelectorAll('.mv3-pe .mv-niv-b i.on').length >= 1 && c.querySelectorAll('.mv3-pe .mv-niv-b i').length === 5,
    c ? [!!c.querySelector('.mv-tags .mv-tipo'), !!c.querySelector('.mv3-vis'), !!c.querySelector('.mv3-conc'), c.querySelectorAll('.mv3-pe .mv-niv-b i').length].join('/') : 'sem card');
  c.querySelector('h3').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  c = cardEl(); b = c.querySelector('[data-mv-expandir]');
  ok('🧨 1º clique no card recolhido abre o card inteiro no lugar (não vai para a página do artigo)', run('muralDetalhe') === null && c.classList.contains('mv-aberto') && !c.classList.contains('mv-fechado') && b.getAttribute('aria-expanded') === 'true' && /Recolher/.test(b.textContent));
  run('initMural();'); c = cardEl();
  ok('o card aberto continua aberto depois de redesenhar a grade', c.classList.contains('mv-aberto') && c.querySelector('[data-mv-expandir]').getAttribute('aria-expanded') === 'true');
  c.querySelector('[data-mv-expandir]').click(); c = cardEl();
  ok('"Recolher ▴" fecha', c.classList.contains('mv-fechado') && !run('muralCardsAbertos["pubmed:101"]'));
  c.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); c = cardEl();
  ok('Enter no card recolhido abre o card inteiro', c.classList.contains('mv-aberto') && run('muralDetalhe') === null);
  c.querySelector('.mv3-bt-pag').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  ok('🧨 com o card aberto, "Página completa" abre a página do artigo', run('muralDetalhe') === 'pubmed:101' && !!pc.querySelector('.mv-det'));
  run('muralDetalhe=null;initMural();');
  ok('card sem gráfico marca "mv-sem-graf" (os números ficam no recolhido para o card não sair vazio)', pc.querySelector('[data-mural-abrir="pubmed:106"]').classList.contains('mv-sem-graf'));
  ok('artigo antigo (sem card-infográfico) e comunicado não ganham o botão de recolher', !pc.querySelector('[data-mural-abrir="pubmed:201"] [data-mv-expandir]') && !pc.querySelector('[data-mural-abrir="Congresso de endocrinologia"] [data-mv-expandir]')
    && !pc.querySelector('[data-mural-abrir="pubmed:201"]').classList.contains('mv-fechado'));
  ctx.__vis = { tipo: 'numeros', itens: [{ valor: '1', rotulo: 'x' }] };
  run('BANCO["pubmed:201"]={titulo_card:"v1",objetivo:"o",visual:__vis};muralCards["pubmed:201"]=BANCO["pubmed:201"];initMural();');
  ok('card do formato anterior (etapas, sem resultado) fica como está, sem recolher', !pc.querySelector('[data-mural-abrir="pubmed:201"]').classList.contains('mv-rec') && !!pc.querySelector('[data-mural-abrir="pubmed:201"] .mv-info'));
  carregar(BASE, BANCO); responderTudo(); g = grade(true);
  ok('painel do professor: o mesmo card recolhido, com os botões do professor', !!g.querySelector('[data-mural-abrir="pubmed:101"].mv-fechado [data-mv-expandir]') && !!g.querySelector('[data-mural-abrir="pubmed:101"] [data-adm-editav]'));

  // ── 4b. Card em slides (13/12/2026), em DOIS slides desde 14/12/2026 (professor: "deixar só 2 slides por card [...]
  // no primeiro o desenho do estudo, no segundo os principais resultados, a conclusão e os botões"); o 3º só com a
  // figura original do artigo aberto. Slide 1 muda com o tipo de artigo. jsdom não mede: alturas simuladas.
  run('MURAL_CARROSSEL=true;muralCarPg={};muralCardsAbertos={};muralDetalhe=null;');
  carregar(BASE, BANCO); responderTudo();
  run(`BANCO["pubmed:101"]={titulo_card:"Card 101",tipo_estudo:"observacional",conclusao_frase:"o risco subiu no grupo exposto",
    pe:"Coorte prospectiva · 178.791 participantes",
    grupos:[{valor:"178.791",rotulo:"participantes"},{valor:"1,20 vez",rotulo:"risco"},{valor:"41,3%",rotulo:"mediado"}],
    contexto:["contexto um","contexto dois"],
    desenho:[{rotulo:"Tipo",texto:"Coorte prospectiva do UK Biobank"},{rotulo:"População",texto:"178.791 participantes"},
      {rotulo:"Intervenção × comparação",texto:"maior × menor consumo"},{rotulo:"Duração",texto:"Seguimento médio de 13,3 anos"},{rotulo:"Desfecho principal",texto:"doença do fígado"}],
    resultados:["Em 13,3 anos houve 2.763 casos de doença hepática.","Risco 1,20 vez maior de doença biliar."],
    levar:[{rotulo:"Ponto A",texto:"frase a"},{rotulo:"Ponto B",texto:"frase b"}],limitacoes:["só associação"]};
    muralCards["pubmed:101"]=BANCO["pubmed:101"];initMural();`);
  const carEl = () => pc.querySelector('[data-mural-abrir="pubmed:101"]');
  const ks = (el) => [].map.call(el.querySelectorAll('.mv-car-bl'), (b) => b.getAttribute('data-k'));
  let cc = carEl();
  ok('🧨 card em slides: lista de blocos, sem recolher/abrir e sem "Ver card completo"', cc && cc.classList.contains('mv-car') && !cc.classList.contains('mv-fechado')
    && !cc.querySelector('[data-mv-expandir]') && !/Ver card completo/.test(cc.textContent) && !!cc.querySelector('.mv-car-vp > .mv-car-fila'));
  ok('🧨 dois slides: desenho (1); resultados, conclusão e botões (2)', JSON.stringify(ks(cc)) === JSON.stringify(['ficha', 'res', 'fim'])
    && JSON.stringify([].map.call(cc.querySelectorAll('.mv-car-bl'), (b) => b.getAttribute('data-pg'))) === JSON.stringify(['1', '2', '2'])
    && JSON.stringify([].map.call(cc.querySelectorAll('.mv-car-bl[data-s1]'), (b) => b.getAttribute('data-k'))) === JSON.stringify(['ficha']), JSON.stringify(ks(cc)));
  const fi = cc.querySelector('.mv-car-bl[data-k="ficha"]'), semHifen = (el) => el.textContent.replace(/\u00ad/g, '');
  ok('estudo original: faixa com tipo, N em destaque e seguimento curto', fi && !!fi.querySelector('.mvd-orig .mvd-sts-3') && /Coorte prospectiva/.test(semHifen(fi.querySelector('.mvd-st')))
    && fi.querySelector('.mvd-st-n b').textContent === '178.791' && /participantes/i.test(semHifen(fi.querySelector('.mvd-st-n'))) && /Seguimento13,3 anos/.test(fi.querySelector('.mvd-sts').textContent), fi ? fi.textContent : '');
  ok('estudo original: desenho em fluxo P → E → D (coorte é Exposição, não Intervenção)', JSON.stringify([].map.call(fi.querySelectorAll('.mvd-flu i'), (x) => x.textContent)) === JSON.stringify(['P', 'E', 'D'])
    && /Exposição × comparação/.test(fi.textContent) && !/Intervenção/.test(fi.textContent) && /Coorte prospectiva do UK Biobank/.test(fi.querySelector('.mvd-sub').textContent));
  // 02/01/2027: "226 434 pacientes" (espaço de milhar da revista) mostrava "226" na caixa do N, e "· 5 anos" mostrava os anos como N.
  const pe = (t) => { const o = run(`muralDesPe({pe:${JSON.stringify(t)}})`); return [o.tipo, o.n, o.nRot, o.tempo].join('|'); }, h5 = run('muralDesOriginalHTML({},{pe:"Coorte pareada · 5 anos"},[],"observacional")');
  ok('🧨 caixa do N: o espaço de milhar não corta o número', pe('Coorte retrospectiva · 226 434 pacientes') === 'Coorte retrospectiva|226.434|pacientes|'
    && pe('Caso-controle · 1\u00a0325\u202f640 casos e 989 579 controles') === 'Caso-controle|1.325.640|casos e 989.579 controles|' && pe('Coorte · 445 e 574 adultos') === 'Coorte|445|e 574 adultos|'
    && pe('Coorte · em 2025 300 pessoas') === 'Coorte|||', pe('Coorte retrospectiva · 226 434 pacientes'));
  ok('🧨 caixa do N: tempo não é número de participantes, e o N depois dele vale', pe('Coorte pareada · 5 anos') === 'Coorte pareada|||5 anos' && pe('ECR · 12 semanas · 166 adultos') === 'ECR|166|adultos|12 semanas'
    && /Seguimento5 anos/.test(h5.replace(/<[^>]+>/g, '')) && !/mvd-st-n/.test(h5), h5);
  const hf = (t) => run(`muralHifen(${JSON.stringify(t)})`).replace(/\u00ad/g, '-');
  ok('🧨 palavra longa da caixa ganha hífen opcional na sílaba, sem mudar o texto', hf('Farmacovigilância') === 'Far-ma-co-vi-gi-lân-cia' && hf('Coorte retrospectiva') === 'Coorte retros-pec-tiva'
    && hf('endocrinologistas') === 'endo-cri-no-lo-gis-tas' && hf('sobreviventes') === 'sobre-vi-ven-tes' && hf('adultos') === 'adultos', hf('Farmacovigilância'));
  ok('período com dois trechos longos fica só com o primeiro na caixa; o curto fica inteiro', run('muralDesCurto("Notificações de 2004 a 2025; centro único de 2012 a 2025")') === 'Notificações de 2004 a 2025'
    && run('muralDesCurto("Seguimento médio de 13,3 anos")') === '13,3 anos' && run('muralDesCurto("Seguimento até 2024; mediana de 7 anos")') === 'Seguimento até 2024; mediana de 7 anos');
  const rs = cc.querySelector('.mv-car-bl[data-k="res"]');
  ok('🧨 resultados: os números-chave e só a frase que não repete um número deles', rs && rs.querySelectorAll('.mv-gr > div').length === 3 && /2\.763 casos/.test(rs.textContent) && !/1,20 vez maior/.test(rs.textContent));
  const fm = cc.querySelector('.mv-car-bl[data-k="fim"]');
  ok('conclusão e botões juntos, no fim do slide 2: Abrir artigo e Favoritar, sem Compartilhar', fm && !!fm.querySelector('.mv3-conc') && /o risco subiu/.test(fm.textContent)
    && !!fm.querySelector('.mv3-bt-pag') && !fm.querySelector('[data-mv-share]') && !/Compartilhar/.test(cc.textContent)
    && /data-fav-t="mural" data-fav-k="'\+esc\(fk\)\+'"[\s\S]{0,80}?data-fav-rot="1"/.test(html));  // favKey fica fora do bloco do Mural que o teste carrega
  ok('🧨 contexto, referência, limitações e "Na prática" ficam na página do artigo', !/contexto um|só associação/.test(cc.textContent) && !cc.querySelector('.mv3-cab,[data-k="ref"],[data-k="ctx"]'));
  ok('sem medidas (aba escondida, teste), o card fica como o slide 1, sem paginar', !cc.hasAttribute('data-mv-pag'));
  const ALT = `muralCarVisivel=function(){return true;};muralCarCap=function(){return 340;};
    muralCarAlt=function(el){var k=el.getAttribute&&el.getAttribute('data-k');if(k)return {ficha:200,res:150,fim:120,fig:220}[k]||60;
      if(el.classList&&el.classList.contains('mv-car-pg')){var t=0;[].forEach.call(el.children,function(b){t+=muralCarAlt(b);});return t+Math.max(0,el.children.length-1)*10;}return 0;};
    muralCarPaginarGrade(document.querySelector('#mural-pc .mv-grade'));`;
  run(ALT); cc = carEl();
  const pgs = () => [].map.call(carEl().querySelectorAll('.mv-car-pg'), (pg) => ks(pg).join(','));
  ok('🧨 paginação: dois slides, como marcados', cc.getAttribute('data-mv-pag') === '2' && JSON.stringify(pgs()) === JSON.stringify(['ficha', 'res,fim']), JSON.stringify(pgs()));
  ok('contador "1/2" e 2 bolinhas', cc.querySelector('.mv-car-ct').textContent === '1/2' && cc.querySelectorAll('.mv-car-d').length === 2);
  ok('a sobra pequena vai para os espaços entre os blocos (até 18 px a mais), nunca num buraco só', cc.querySelectorAll('.mv-car-pg')[1].style.gap === '28px');
  ok('no slide 1, a sobra vai para o espaço entre as linhas do desenho (até 14 px)', /14px/.test(cc.querySelector('.mvd-flu li').style.paddingTop));
  // Figura original (artigo aberto, licença CC): slide 3, só com o crédito (sem legenda, professor 14/12/2026).
  run(`(function(){var a=muralAchar("pubmed:101");a.img="https://cdn.ncbi.nlm.nih.gov/pmc/blobs/x/1/y/f1.webp";a.img_legenda="legenda que não aparece";a.img_credito="Figura 1 do artigo · Autor X, et al. Revista. 2026 · CC BY 4.0";})();initMural();`);
  run(ALT); cc = carEl();
  ok('🧨 com figura: 3 slides, a figura sozinha no 2º e a conclusão no 3º; sem rótulo, sem legenda e sem crédito na tela', cc.getAttribute('data-mv-pag') === '3' && JSON.stringify(pgs()) === JSON.stringify(['ficha', 'fig', 'res,fim'])
    && cc.querySelector('.mvd-fig').textContent.trim() === '' && !cc.querySelector('.mvd-fig figcaption') && !/Figura principal do artigo/.test(cc.textContent)
    && /CC BY 4\.0/.test(cc.querySelector('.mvd-fig img').getAttribute('alt')) && cc.querySelector('.mvd-fig img').getAttribute('referrerpolicy') === 'no-referrer', JSON.stringify(pgs()));
  ok('🧨 figura sozinha centralizada na altura do slide (a do slide mais alto do card)', (() => { const pg = cc.querySelector('.mvd-fig').closest('.mv-car-pg'); return pg.style.justifyContent === 'center' && pg.style.minHeight === '280px'; })(),
    (() => { const pg = cc.querySelector('.mvd-fig').closest('.mv-car-pg'); return pg.style.minHeight + ' ' + pg.style.justifyContent; })());
  ok('contador "1/3" no alto, 3 bolinhas, "anterior" desligado', cc.querySelector('.mv-car-ct').textContent === '1/3' && cc.querySelectorAll('.mv-car-d').length === 3
    && cc.querySelector('[data-mv-car="-1"]').disabled && !cc.querySelector('[data-mv-car="1"]').disabled && cc.querySelectorAll('.mv-car-d')[0].getAttribute('aria-current') === 'true');
  ok('🧨 setas no meio do card, junto à borda (fora do slide, que corta o que passa da borda); no rodapé só as bolinhas',
    [].every.call(cc.querySelectorAll('[data-mv-car]'), (x) => x.classList.contains('mv-car-sa') && x.parentNode === cc) && cc.querySelectorAll('[data-mv-car]').length === 2
    && !cc.querySelector('.mv-car-vp [data-mv-car]') && !cc.querySelector('.mv-car-nav [data-mv-car]') && cc.querySelector('.mv-car-nav .mv-car-dots'));
  ok('slides fora da tela escondidos para leitor de tela e teclado', [1, 2].every((i) => cc.querySelectorAll('.mv-car-pg')[i].hasAttribute('inert')) && !cc.querySelectorAll('.mv-car-pg')[0].hasAttribute('inert'));
  cc.querySelector('[data-mv-car="1"]').click(); cc = carEl();
  ok('🧨 "›" passa para o slide 2 sem abrir o artigo', cc.getAttribute('data-mv-pg') === '1' && run('muralDetalhe') === null && cc.querySelector('.mv-car-ct').textContent === '2/3'
    && /translateX\(-100%\)/.test(cc.querySelector('.mv-car-tr').style.transform) && cc.querySelectorAll('.mv-car-pg')[0].hasAttribute('inert') && !cc.querySelectorAll('.mv-car-pg')[1].hasAttribute('inert'));
  run('initMural();'); run(ALT); cc = carEl();
  ok('o slide aberto sobrevive ao redesenho da grade', cc.getAttribute('data-mv-pg') === '1' && cc.querySelector('.mv-car-ct').textContent === '2/3');
  cc.querySelectorAll('.mv-car-d')[2].click(); cc = carEl();
  ok('bolinha leva direto ao slide; no último, "próximo" desligado', cc.getAttribute('data-mv-pg') === '2' && cc.querySelector('[data-mv-car="1"]').disabled);
  cc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); cc = carEl();
  ok('seta ← do teclado volta um slide', cc.getAttribute('data-mv-pg') === '1');
  cc.querySelector('[data-mv-car="-1"]').click(); cc = carEl();
  ok('de volta ao slide 1, sem estado guardado', cc.getAttribute('data-mv-pg') === '0' && !run('muralCarPg["pubmed:101"]'));
  cc.querySelector('h3').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  ok('🧨 tocar no card abre a página do artigo', run('muralDetalhe') === 'pubmed:101' && !!pc.querySelector('.mv-det'));
  run('muralDetalhe=null;(function(){var a=muralAchar("pubmed:101");delete a.img;delete a.img_credito;delete a.img_legenda;})();');
  // Slide 1 e 2 por tipo: revisão (número de estudos, tema, etiquetas; pontos numerados) e diretriz (cabeçalho de
  // documento, quem elaborou; recomendações com visto).
  run(`BANCO["pubmed:101"]=Object.assign({},BANCO["pubmed:101"],{tipo_estudo:"sistematica",pe:"Revisão de escopo · 18 estudos",grupos:null,
    desenho:[{rotulo:"Tipo",texto:"Revisão de escopo sobre a transição"},{rotulo:"População",texto:"jovens"},{rotulo:"Desfecho principal",texto:"prontidão, programas e lacunas"}]});
    muralCards["pubmed:101"]=BANCO["pubmed:101"];initMural();`);
  cc = carEl();
  ok('revisão: número de estudos em destaque, o tema em citação e o que analisa em etiquetas', !!cc.querySelector('.mvd-rev') && cc.querySelector('.mvd-rev-n b').textContent === '18'
    && cc.querySelector('.mvd-tema').textContent === 'Transição' && JSON.stringify([].map.call(cc.querySelectorAll('.mvd-tags span'), (x) => x.textContent)) === JSON.stringify(['Prontidão', 'Programas', 'Lacunas']));
  run(`BANCO["pubmed:101"]=Object.assign({},BANCO["pubmed:101"],{pe:"Revisão narrativa",desenho:[{rotulo:"Tipo",texto:"Revisão narrativa"},{rotulo:"População",texto:"jovens"}]});
    muralCards["pubmed:101"]=BANCO["pubmed:101"];initMural();`);
  cc = carEl();
  ok('🧨 revisão: o tipo do desenho que só repete o do cabeçalho não aparece duas vezes', (cc.querySelector('.mvd-rev').textContent.match(/Revisão narrativa/g) || []).length === 1 && !cc.querySelector('.mvd-tema'));
  run(`BANCO["pubmed:101"]=Object.assign({},BANCO["pubmed:101"],{pe:"Revisão narrativa",desenho:[{rotulo:"Tipo",texto:"Revisão narrativa sobre agonistas do receptor de GLP-1 e metformina na osteoartrite metabólica"},{rotulo:"População",texto:"jovens"}]});
    muralCards["pubmed:101"]=BANCO["pubmed:101"];initMural();`);
  cc = carEl();
  ok('🧨 revisão: o tema em citação não começa repetindo o tipo do quadro de cima ("revisão narrativa [...] de novo")', (cc.querySelector('.mvd-rev').textContent.match(/Revisão narrativa/gi) || []).length === 1
    && cc.querySelector('.mvd-tema').textContent === 'Agonistas do receptor de GLP-1 e metformina na osteoartrite metabólica', cc.querySelector('.mvd-rev').textContent);
  ok('tema de outro tipo que o do quadro fica inteiro; sem tipo no quadro, nada é cortado', run('muralDesSemTipo("Revisão sistemática de ensaios","Revisão narrativa")') === 'Revisão sistemática de ensaios'
    && run('muralDesSemTipo("Revisão sistemática de ensaios","")') === 'Revisão sistemática de ensaios' && run('muralDesSemTipo("Revisão de escopo: a transição","Revisão de escopo")') === 'Transição');
  run(`BANCO["pubmed:101"]=Object.assign({},BANCO["pubmed:101"],{pe:"Revisão de escopo · 18 estudos",
    desenho:[{rotulo:"Tipo",texto:"Revisão de escopo sobre a transição"},{rotulo:"População",texto:"jovens"},{rotulo:"Desfecho principal",texto:"prontidão, programas e lacunas"}]});
    muralCards["pubmed:101"]=BANCO["pubmed:101"];initMural();`);
  cc = carEl();
  ok('revisão: pontos principais numerados no slide 2 (sem números-chave)', !!cc.querySelector('[data-k="res"] .mvd-pts') && !cc.querySelector('[data-k="res"] .mv-gr') && /Ponto A:/.test(cc.querySelector('[data-k="res"]').textContent));
  run(`BANCO["pubmed:101"]=Object.assign({},BANCO["pubmed:101"],{tipo_estudo:"diretriz",pe:"Diretriz · força-tarefa",levar:null,
    desenho:[{rotulo:"Tipo",texto:"Recomendações de prática clínica"},{rotulo:"Elaboração",texto:"Cardiologistas, nefrologistas e endocrinologistas"},{rotulo:"População",texto:"pessoas com diabetes"}],
    resultados:["recomendação um","recomendação dois"]});muralCards["pubmed:101"]=BANCO["pubmed:101"];initMural();`);
  cc = carEl();
  ok('diretriz: cabeçalho de documento, quem elaborou em etiquetas e para quem', !!cc.querySelector('.mvd-dir .mvd-dir-cab') && /Recomendações de prática clínica/.test(cc.querySelector('.mvd-dir-cab').textContent)
    && JSON.stringify([].map.call(cc.querySelectorAll('.mvd-tags span'), (x) => x.textContent)) === JSON.stringify(['Cardiologistas', 'Nefrologistas', 'Endocrinologistas']) && /Para quem/.test(cc.textContent));
  ok('🧨 diretriz: o slide 2 traz o que o documento recomenda (nunca uma caixa vazia de resultado)', !!cc.querySelector('[data-k="res"] .mvd-chk') && cc.querySelectorAll('[data-k="res"] .mvd-chk li').length === 2
    && /O que o documento recomenda/.test(cc.textContent) && !cc.querySelector('.mv2-res'));
  run('muralDetalhe=null;initMural();');
  // Empacotamento direto.
  ok('slide marcado que não cabe pede mais altura (a grade toda cresce junto)', run('muralCarEmpacotar([{k:"ficha",pg:"1",h:400},{k:"res",pg:"2",h:100}],340).falta') === 62);
  ok('slides marcados saem na ordem 1, 2, 3 (a figura no meio)', run('JSON.stringify(muralCarEmpacotar([{k:"ficha",pg:"1",h:100},{k:"fig",pg:"2",h:200},{k:"res",pg:"3",h:100},{k:"fim",pg:"3",h:60}],340).pags.map(function(p){return p.map(function(x){return x.k;}).join(",");}))') === '["ficha","fig","res,fim"]');
  ok('figura que não carregou (bloco removido): o slide vazio some e o card fica com 2', run('JSON.stringify(muralCarEmpacotar([{k:"ficha",pg:"1",h:100},{k:"res",pg:"3",h:100},{k:"fim",pg:"3",h:60}],340).pags.map(function(p){return p.map(function(x){return x.k;}).join(",");}))') === '["ficha","res,fim"]');
  ok('equilíbrio (cards sem slide marcado): o último slide não fica com um bloco só', run('JSON.stringify(muralCarEquilibrar([100,100,100,100,30].map(function(h){return {h:h};}),2,340).map(function(p){return p.length;}))') === '[2,3]');
  ok('artigo antigo e comunicado continuam sem slides', !pc.querySelector('[data-mural-abrir="pubmed:201"] .mv-car-nav') && !pc.querySelector('[data-mural-abrir="pubmed:201"]').classList.contains('mv-car'));
  carregar(BASE, BANCO); responderTudo(); g = grade(true);
  ok('painel do professor: o mesmo card em slides, com o menu ⋯', !!g.querySelector('[data-mural-abrir="pubmed:101"].mv-car .mv-car-nav') && !!g.querySelector('[data-mural-abrir="pubmed:101"] [data-adm-editav]'));
  ok('🧨 altura fixa e igual na grade do computador; automática no celular; título inteiro, em até 4 linhas', /@media\(min-width:701px\)\{\n  \.mv-grade>\.mv-card\.mv-car\{height:var\(--mv-car-h,540px\)\}/.test(html)
    && /\n\.mv-card\.mv-car h3\{display:-webkit-box;-webkit-line-clamp:4;/.test(html) && /MURAL_CAR_H=320,MURAL_CAR_CEL=520/.test(html));
  ok('slide fora da tela some ao fim do deslize (sem filete do vizinho)', /\n\.mv-car-pg\[aria-hidden="true"\]\{visibility:hidden;transition:visibility 0s \.32s\}/.test(html));
  ok('pagina sozinha: grade nova, largura que muda, fontes e imagem do card', /new MutationObserver\(function\(ms\)/.test(html) && /new ResizeObserver\(/.test(html) && /document\.fonts\.ready\.then\(todas\)/.test(html)
    && /document\.addEventListener\('load',img,true\);document\.addEventListener\('error',img,true\);/.test(html));
  ok('arrastar para o lado troca o slide', /_sw\.c\._mvSwipe=Date\.now\(\);muralCarIr\(_sw\.c,null,dx<0\?1:-1\)/.test(html));

  // ── 5. CSS (tema por variáveis, mesma altura recolhido, celular sem rolagem lateral da página) ─────────────────
  // 04/12/2026: o 1º bloco descritivo (Objetivo no ensaio, Foco na revisão) passa a aparecer também no card
  // recolhido, a pedido do professor; o corpo cresce o que ele ocupa. Só os blocos seguintes ficam escondidos.
  ok('recolhido: corpo de altura fixa, o 1º bloco descritivo e o quadro do Resultado', /\n\.mv-card\.mv-fechado \.mv-corpo\.mv-corpo2\{height:18\.3rem\}/.test(html)
    && /\n\.mv-card\.mv-fechado \.mv2-et-mais,\.mv-card\.mv-fechado \.mv2-pra,\.mv-card\.mv-fechado>\.mv-pe,\.mv-card\.mv-fechado \.mv-img,\.mv-card\.mv-fechado \.mv2-res>em\{display:none\}/.test(html)
    && !/\.mv-card\.mv-fechado \.mv2-et,/.test(html)
    && /\n\.mv-card\.mv-fechado:not\(\.mv-sem-graf\) \.mv2-nums\{display:none\}/.test(html));
  // 07/12/2026: no card v3 a linha pareia (professor: "ALTURA HOMOGÊNEA dos cards na mesma linha da grade"), então
  // a regra de não esticar vale só para o card anterior.
  ok('card recolhido anterior não estica com o vizinho aberto', /\n\.mv-card\.mv-fechado:not\(\.mv3-card\)\{align-self:start\}/.test(html));
  ok('faixa: 3 lado a lado no computador; no celular rola só dentro da faixa', /\n\.mv-coms-lista\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(html)
    && /@media\(max-width:700px\)\{\n  \.mv-coms-lista\{display:flex;overflow-x:auto;/.test(html) && /\n\.mv-coms\{margin:0 0 1\.1rem;min-width:0\}/.test(html));
  const css = html.slice(html.indexOf('/* COMUNICADOS NUMA FAIXA PRÓPRIA'), html.indexOf('</style>', html.indexOf('/* COMUNICADOS NUMA FAIXA PRÓPRIA')));
  ok('cores pelas variáveis do tema (claro e escuro), sem cor fixa', css.length > 500 && !/#[0-9a-f]{3,6}\b|rgba?\(/i.test(css.replace(/\/\*[\s\S]*?\*\//g, '')));
  const cache = Number((fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8').match(/var CACHE = 'endodirect-v(\d+)';/) || [])[1]);
  ok('sw.js com o cache novo (index.html mudou)', cache >= 556, String(cache));
  ok('index.html sem "Clarity"', html.indexOf('Clarity') < 0);
  // 01/12/2026: Perspectiva Clínica e Relato de caso/Série de casos saem do Mural (grade, filtro e destaques), para todos.
  // 02/12/2026: entra Estudo Genético ("artigos de menor evidência científica").
  ok('🧨 tipos retirados: Perspectiva Clínica, Relato de Caso e Estudo Genético', /var MURAL_TIPOS_RETIRADOS=\{'Perspectiva Clínica':1,'Relato de Caso':1,'Estudo Genético':1\};/.test(html)
    && /function muralVisivelAoAluno\(a\)\{if\(typeof muralTipoRetirado==='function'&&muralTipoRetirado\(a\)\)return false;/.test(html)
    && /var lista=\(admin\?admAvisos:admAvisos\.filter\(muralVisivelAoAluno\)\)\.filter\(function\(a\)\{return !\(typeof muralTipoRetirado==='function'&&muralTipoRetirado\(a\)\);\}\);/.test(html));

  console.log(bad ? '\nFALHOU: ' + bad : '✓ Mural: faixa de Comunicados no aluno, só artigo com infográfico pronto (aluno e professor) e card recolhido');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('  ✗ erro: ' + ((e && e.stack) || e)); process.exit(1); });
