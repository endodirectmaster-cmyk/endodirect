#!/usr/bin/env node
// SIMULADO SÓ DO BANCO DE QUESTÕES, COM OBJETIVAS, DISCURSIVAS OU AMBAS (01/12/2026).
//
// Professor: "vamos retirar esses botões de fonte de IA, provas e misto, porque o simulado agora vai ser só baseado
// no banco de questões da plataforma. E aí vamos inserir um novo filtro, que é de questões objetivas, discursivas ou
// ambos."
// E (01/12/2026): "esse filtro do tempo ele pode ser excluído. A instituição e o ano ficar ao lado dos campos anteriores.
// Com relação ao tempo, a gente já pode fazer uma programação automática. Deixar, por exemplo, aproximadamente 4 minutos
// para cada questão objetiva e programar um tempo também de resolução da questão discursiva." E, em seguida: "na prova do
// TEEM, 100 questões de múltipla escolha [...] 5 horas de prova. E no dia que são as questões discursivas, que são 10
// questões discursivas [...] 4 horas de prova." Daí 3 min por objetiva e 24 por discursiva. E: "não vale deixar tempo
// de prova quebrado [...] Sempre arredondar para mais": o total sobe para a meia hora cheia. Por fim: "Tira 'ambas'.
// Deixa apenas objetiva ou discursiva. Da quantidade, deixa a quantidade que daria no máximo 4 horas de prova".
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - a Fonte (IA/Provas/Misto) ou a geração por IA voltarem ao Simulado (genSFQuestions, callAI);
//  - o simulado sair de outro lugar que não provasPool()/filterProvas (furando a visibilidade do Banco: amostra da
//    degustação, cópia ENDODIRECT de questão do TEEM, o TEEM só com o EndoTEEM);
//  - voltar o pool.slice(0,qty): sempre as mesmas questões, na mesma ordem;
//  - o campo Tempo voltar, ou o tempo da prova deixar de sair das questões sorteadas (3 min por objetiva, 24 por
//    discursiva, o ritmo do TEEM), ou o cronômetro de 4 horas aparecer como "240:00";
//  - "Objetivas" trazer discursiva (ou o contrário), ou "Ambas" voltar; uma quantidade passar de 4 horas de prova;
//  - pedido maior que o banco virar erro, ou banco vazio abrir uma prova vazia (e gastar a cota da degustação);
//  - a discursiva aparecer na prova sem caixa de texto, ou a resposta digitada se perder ao navegar;
//  - no relatório, a discursiva sem a resposta do aluno, sem a esperada ou sem a autoavaliação;
//  - a autoavaliação não mudar a nota, ou "Acertei em parte" valer outra coisa que meio ponto;
//  - 🧨🧨 sf_results[].correct deixar de ser INTEIRO: o endodirect_admin_overview faz (r->>'correct')::int, e um
//    "12.5" derruba o painel do professor inteiro. A nota com meio ponto vai em `pts`.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
let bad = 0;
const ok = (n, c) => { if (!c) { bad++; console.log('  ✗ ' + n); } };
// Funções de primeiro nível do index.html terminam no primeiro "\n}" depois do nome.
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) { ok('achei function ' + nome, false); return ''; }
  return html.slice(i + 1, html.indexOf('\n}', i) + 2);
}
function linha(re) { const m = html.match(re); if (!m) ok('achei ' + re, false); return m ? m[0] : ''; }

// ── 1. Tela de configuração ─────────────────────────────────────────────────────────────
const painel = (html.match(/<div class="panel" id="panel-simfull"[\s\S]*?<div id="sf-exam"/) || [''])[0];
ok('achei a tela do Simulado', painel.length > 200);
ok('🧨 sem o grupo "Fonte" (IA/Provas/Misto)', !/name="sf-fonte"/.test(html) && !/aria-label="Fonte das questões"/.test(html) && !/>Fonte</.test(painel) && !/🤖 IA|🔀 Misto|🏛️ Provas/.test(painel));
ok('🧨 "Tipo de questão": só Objetivas (padrão) e Discursivas, sem "Ambas"', /<label>Tipo de questão<\/label>\s*<div class="seg seg-comp" role="radiogroup" aria-label="Tipo de questão">\s*<label><input type="radio" name="sf-tipo" value="mc" checked> Objetivas<\/label>\s*<label><input type="radio" name="sf-tipo" value="disc"> Discursivas<\/label>\s*<\/div>/.test(painel) && !/value="ambas"|> Ambas</.test(html));
ok('a lista inicial de Questões é a das objetivas (até as 100 do TEEM)', /<select id="sf-qty"><option value="20">20<\/option><option value="40">40<\/option><option value="60" selected>60<\/option><option value="80">80<\/option><option value="100">100<\/option><\/select>/.test(painel));
ok('🧨 sem o campo Tempo', !/id="sf-time"/.test(html) && !/sf-time'/.test(html) && !/>Tempo<\/label>/.test(painel));
ok('🧨 Subespecialidade, Questões, Instituição e Ano numa linha só, nessa ordem', /<div class="g4 sf-campos">\s*<div class="fld2" style="margin:0"><label for="sf-area">Subespecialidade<\/label><select id="sf-area">[\s\S]*?<label for="sf-qty">Questões<\/label><select id="sf-qty">[\s\S]*?<label for="sf-inst">Instituição<\/label><select id="sf-inst">[\s\S]*?<label for="sf-ano-prova">Ano<\/label><select id="sf-ano-prova">/.test(painel) && !/sf-prova-filters|sf-filtros/.test(html));
ok('linha do tempo de prova, antes do botão de iniciar', /<div class="sf-tempo" id="sf-tempo" aria-live="polite"><\/div>\s*<button class="btn btn-primary" id="btn-sf-start">/.test(painel));
ok('linha da contagem do que há com os filtros', /<div class="sf-disp" id="sf-disp" aria-live="polite"><\/div>/.test(painel));
ok('a prova tem lugar para a figura da questão e o enunciado guarda as quebras de linha', /id="sf-q-stem"/.test(html) && /class="q-par" id="sf-q-stem"/.test(html) && /innerHTML=stemHTML\(q\.stem\)/.test(corpo('renderSFQuestion')) && /<div id="sf-q-img"><\/div>/.test(html));

// ── 2. Sem IA no Simulado ───────────────────────────────────────────────────────────────
const ini = corpo('startSimFull');
ok('🧨 genSFQuestions não existe mais', !/function genSFQuestions\(/.test(html) && !/genSFQuestions\(/.test(html.replace(/\/\/[^\n]*/g, '')));
ok('🧨 startSimFull não chama IA e sorteia do banco', !/callAI|groundSys|genSF/.test(ini) && /sfPools\(f\)/.test(ini) && /sfSorteia\(pools,qty,f\.tipo\)/.test(ini));
ok('🧨 as questões vêm de filterProvas (que usa provasPool)', /filterProvas\(f\.inst,f\.ano,f\.area,'mc'\)/.test(corpo('sfPools')) && /filterProvas\(f\.inst,f\.ano,f\.area,'disc'\)/.test(corpo('sfPools')) && /return provasPool\(\)\.filter\(/.test(corpo('filterProvas')));
ok('a cota da degustação só é gasta quando há questões', ini.indexOf("consumeTrial('simfull')") > ini.indexOf('if(!(pools.mc.length+pools.disc.length))'));
ok('nenhum caminho de IA nas funções do Simulado', ['launchSF', 'renderSFQuestion', 'submitSF', 'sfAutoav', 'sfSorteia', 'sfPools'].every((n) => !/callAI|groundSys/.test(corpo(n))));
ok('abrir a tela monta as listas e a contagem', /if\(id==='simfull'\)\{renderSFPrev\(\);sfSetupAtualiza\(\);\}/.test(html) && /populateArea\('sf-area',inst\)/.test(corpo('sfSetupAtualiza')));
ok('as questões chegando atualizam a tela aberta', /try\{if\(painelNaTela\('simfull'\)\)sfSetupAtualiza\(\);\}catch\(e\)\{\}/.test(corpo('refreshAfterRemoteState')));
ok('tipo (com a lista de quantidades), quantidade, instituição, ano e subespecialidade atualizam a contagem e o tempo', /querySelectorAll\('input\[name="sf-tipo"\]'\)\.forEach\(function\(r\)\{r\.addEventListener\('change',function\(\)\{sfQtdOpcoes\(\);sfDispAtualiza\(\);\}\);\}\);/.test(html) && /var sfQtyEl=document\.getElementById\('sf-qty'\);if\(sfQtyEl\)sfQtyEl\.addEventListener\('change',sfDispAtualiza\);/.test(html) && /\['sf-ano-prova','sf-area'\]\.forEach\(function\(id\)\{var e=document\.getElementById\(id\);if\(e\)e\.addEventListener\('change',sfDispAtualiza\);\}\);/.test(html));
ok('clique da autoavaliação ligado', /var sfav=c\('\[data-sf-autoav\]'\);if\(sfav\)\{sfAutoav\(parseInt\(sfav\.getAttribute\('data-sf-autoav'\),10\),sfav\.getAttribute\('data-av'\)\);return;\}/.test(html));

// ── 3. Ambiente para rodar as funções de verdade ────────────────────────────────────────
function elemento(id) {
  const cls = new Set();
  return {
    id, innerHTML: '', textContent: '', value: '', style: {}, hidden: false, outerHTML: '', ouvintes: {},
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, on) => { if (on === undefined ? !cls.has(c) : on) cls.add(c); else cls.delete(c); } },
    addEventListener(t, f) { (this.ouvintes[t] = this.ouvintes[t] || []).push(f); },
    setAttribute() {}, getAttribute() { return null; },
  };
}
function ambiente(provas, valores) {
  const els = {};
  const avisos = [];
  const lancados = [];
  const trials = [];
  const document = {
    getElementById: (id) => els[id] || (els[id] = Object.assign(elemento(id), { value: (valores && valores[id]) || '' })),
    querySelector: (sel) => (/input\[name="sf-tipo"\]:checked/.test(sel) ? { value: valores.tipo } : null),
    querySelectorAll: () => [],
  };
  const ctx = {
    Math, Date, String, Number, Object, Array, JSON, parseInt, isNaN, document,
    provasDB: provas, isDegustacao: () => false, acessosPendentes: () => false, bancoEstado: () => '',
    nBR: (n) => String(n), esc: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    setText: (id, t) => { document.getElementById(id).textContent = String(t); },
    notify: (m, t) => avisos.push([m, t]),
    consumeTrial: (id) => { trials.push(id); return true; },
    igShortRef: (s) => s, classifyTema: () => 'Geral', studyEvent: () => {}, persist: () => {}, refreshDash: () => {},
    fbPontualHTML: () => '', fbPontualLigar: () => {}, goPanel: () => {}, revisaBotaoHTML: (k) => '<button data-revisa="' + k + '">📖</button>',
    setTimeout: (f) => f(), clearInterval: () => {}, setInterval: () => 1,
    DB: { perf: {}, sf_results: [] }, comparou: null,
  };
  vm.createContext(ctx);
  const fontes = ['stemTexto', 'stemHTML', 'qLetras', 'qAcerta', 'qGabarito', 'canonSub', 'qChaveTeem', 'semCopiaTeem', 'provasPool', 'filterProvas',
    'sfEhDisc', 'sfPtsTxt', 'sfRespondida', 'sfQtd', 'sfTipoEscolhido', 'sfFiltros', 'sfPools', 'sfEmbaralha', 'sfComposicao', 'sfSorteia',
    'sfTempoMin', 'sfTempoProva', 'sfDuracaoTxt', 'sfTempoHTML', 'sfQtdEscolhida', 'sfQtdOpcoes', 'startSFTimer',
    'sfMsgVazia', 'sfDispAtualiza', 'renderSFPrev', 'startSimFull', 'buildSFNav', 'sfContaRespondidas', 'renderSFQuestion',
    'sfDiscDigita', 'sfSelectOpt', 'sfPlacar', 'sfRegistro', 'sfPlacarHTML', 'sfBarrasHTML', 'sfAreasHTML', 'sfDiscTagHTML',
    'sfAutoavBtsHTML', 'sfDiscCardHTML', 'sfDiscRevisa', 'sfAutoav', 'submitSF'];
  vm.runInContext([
    linha(/var teemCopiaCache=\{[^\n]*/), linha(/var SF_TIPOS=\{[^\n]*/), linha(/var SF_AUTOAV=\{[^\n]*/), linha(/var SF_MIN=\{[^\n]*/), linha(/var SF_QTDS=\{[^\n]*/), linha(/var SF_QTD_PADRAO=\{[^\n]*/), linha(/var SF_ARREDONDA=[^\n]*/), 'var sfState=null,sfTimer=null;',
    'function launchSF(qs,time,area,tipo){__lancados.push({qs:qs,time:time,area:area,tipo:tipo});}',
    'function simuladoComparar(p,t,s){comparou=[p,t,s];}',
  ].concat(fontes.map(corpo)).join('\n'), Object.assign(ctx, { __lancados: lancados }));
  return { ctx, els, avisos, lancados, trials, document };
}
const Q = (i, area, extra) => Object.assign({ code: 'Q' + i, inst: 'Endodirect', ano: 2024, area, stem: 'Enunciado ' + i, options: { A: 'a', B: 'b', C: 'c', D: 'd' }, answer: 'B', explanation: 'Comentário ' + i }, extra || {});
const D = (i, area, extra) => Object.assign({ code: 'D' + i, inst: 'TEEM', ano: 2020, area, type: 'disc', stem: 'Caso ' + i + '\n1) Pergunta?', expected: 'Esperado ' + i + '\nlinha 2' }, extra || {});
const banco = [];
for (let i = 0; i < 60; i++) banco.push(Q(i, i % 2 ? 'Adrenal' : 'Tireoide', i % 3 ? { type: 'mc' } : {}));
for (let i = 0; i < 6; i++) banco.push(D(i, i % 2 ? 'Adrenal' : 'Tireoide'));

// ── 4. Filtro de tipo ───────────────────────────────────────────────────────────────────
{
  const { ctx } = ambiente(banco, { tipo: 'mc' });
  const mc = ctx.sfPools({ tipo: 'mc', area: '', inst: '', ano: '' });
  const disc = ctx.sfPools({ tipo: 'disc', area: '', inst: '', ano: '' });
  const so = ctx.sfPools({ tipo: 'disc', area: 'Adrenal', inst: '', ano: '' });
  ok('🧨 Objetivas: só objetivas (type "mc" ou sem type), nenhuma discursiva', mc.mc.length === 60 && mc.disc.length === 0 && mc.mc.every((q) => q.type !== 'disc'));
  ok('🧨 Discursivas: só as de type "disc"', disc.disc.length === 6 && disc.mc.length === 0 && disc.disc.every((q) => q.type === 'disc'));
  ok('o filtro de subespecialidade vale para as discursivas', so.disc.length === 3 && so.mc.length === 0 && so.disc.every((q) => q.area === 'Adrenal'));
  ok('o tipo padrão (nada marcado) é Objetivas', ambiente(banco, { tipo: undefined }).ctx.sfTipoEscolhido() === 'mc');
  ok('🧨 um "ambas" que sobre (botão em cache antigo) vira Objetivas', ambiente(banco, { tipo: 'ambas' }).ctx.sfTipoEscolhido() === 'mc');
}

// ── 5. Sorteio ──────────────────────────────────────────────────────────────────────────
{
  const { ctx } = ambiente(banco, { tipo: 'mc' });
  const pools = { mc: banco.filter((q) => q.type !== 'disc'), disc: banco.filter((q) => q.type === 'disc') };
  const vistas = new Set();
  let iguaisAoComeco = 0;
  for (let k = 0; k < 25; k++) {
    const s = ctx.sfSorteia(pools, 20, 'mc');
    s.forEach((q) => vistas.add(q.code));
    if (s.map((q) => q.code).join() === pools.mc.slice(0, 20).map((q) => q.code).join()) iguaisAoComeco++;
    if (k === 0) ok('20 questões, sem repetir, todas objetivas', s.length === 20 && new Set(s).size === 20 && s.every((q) => q.type !== 'disc'));
  }
  ok('🧨 sorteio de verdade: não são sempre as 20 primeiras do banco', iguaisAoComeco === 0 && vistas.size > 40);
  const pouco = ctx.sfSorteia({ mc: pools.mc.slice(0, 7), disc: [] }, 20, 'mc');
  ok('pedido maior que o banco: usa o que houver', pouco.length === 7);
  ok('composição: só do tipo escolhido, até o pedido', JSON.stringify(ctx.sfComposicao(500, 80, 80, 'mc')) === JSON.stringify({ mc: 80, disc: 0 }) && JSON.stringify(ctx.sfComposicao(500, 80, 10, 'disc')) === JSON.stringify({ mc: 0, disc: 10 }) && JSON.stringify(ctx.sfComposicao(500, 4, 10, 'disc')) === JSON.stringify({ mc: 0, disc: 4 }));
  ok('Discursivas: só discursivas', ctx.sfSorteia(pools, 20, 'disc').every((q) => q.type === 'disc'));
  // Pela tela: banco menor que o pedido avisa e usa o que houver.
  const t = ambiente(banco, { tipo: 'disc', 'sf-qty': '20' });
  t.ctx.startSimFull();
  ok('🧨 menos questões que o pedido: avisa e lança com as que há', t.lancados.length === 1 && t.lancados[0].qs.length === 6 && t.lancados[0].tipo === 'disc' && t.avisos.some(([m, k]) => k === 'info' && /só há 6 questões discursivas: o simulado terá 6, e não 20/.test(m)));
}

// ── 6. Banco vazio: mensagem clara, nada de prova vazia nem de cota gasta ───────────────
{
  const t = ambiente(banco.filter((q) => q.type !== 'disc'), { tipo: 'disc', 'sf-qty': '20' });
  t.ctx.startSimFull();
  ok('🧨 sem discursivas: mensagem clara, sem lançar e sem gastar a cota', t.lancados.length === 0 && t.trials.length === 0 && t.avisos.some(([m, k]) => k === 'err' && m === 'Ainda não há questões discursivas no seu banco de questões.'));
  ok('o texto também aparece na tela, em destaque', t.els['sf-disp'].textContent === 'Ainda não há questões discursivas no seu banco de questões.' && t.els['sf-disp'].classList.contains('vazio'));
  const f = ambiente(banco, { tipo: 'disc', 'sf-area': 'Obesidade', 'sf-qty': '20' });
  f.ctx.startSimFull();
  ok('com filtros: diz que é com esses filtros', f.avisos.some(([m]) => m === 'Nenhuma questão discursiva com esses filtros. Troque a subespecialidade, a instituição ou o ano.'));
  const c = ambiente([], { tipo: 'mc' });
  c.ctx.bancoEstado = () => 'carregando';
  c.ctx.sfDispAtualiza();
  ok('banco ainda chegando: "carregando", sem vermelho', /ainda está carregando/.test(c.els['sf-disp'].textContent) && !c.els['sf-disp'].classList.contains('vazio'));
  const a = ambiente(banco, { tipo: 'disc' });
  a.ctx.sfDispAtualiza();
  ok('contagem das discursivas', a.els['sf-disp'].textContent === '6 questões discursivas com esses filtros.');
}

// ── 6b. Tempo da prova: sai das questões, no ritmo do TEEM (3 min por objetiva, 24 por discursiva) ──
{
  const { ctx } = ambiente(banco, { tipo: 'mc' });
  ok('🧨 o ritmo do TEEM: 100 objetivas = 5 horas; 10 discursivas = 4 horas', ctx.sfTempoMin(100, 0) === 300 && ctx.sfTempoMin(0, 10) === 240 && ctx.sfTempoMin(40, 4) === 216 && ctx.SF_MIN.mc === 3 && ctx.SF_MIN.disc === 24);
  ok('🧨 tempo nunca quebrado: arredonda para cima até a meia hora (57 min → 1h; 1h37 → 2h)', ctx.sfTempoProva(19, 0) === 60 && ctx.sfTempoMin(19, 0) === 57 && ctx.sfTempoProva(15, 2) === 120 && ctx.sfTempoMin(15, 2) === 93 && ctx.sfTempoProva(100, 0) === 300 && ctx.sfTempoProva(0, 10) === 240 && ctx.sfTempoProva(0, 0) === 0 && ctx.sfTempoProva(41, 0) === 150);
  ok('duração por extenso: 4h, 2h30, 1h04, 45 min', ctx.sfDuracaoTxt(240) === '4h' && ctx.sfDuracaoTxt(150) === '2h30' && ctx.sfDuracaoTxt(64) === '1h04' && ctx.sfDuracaoTxt(45) === '45 min');
  const lanca = (tipo, qty) => { const a = ambiente(banco, { tipo, 'sf-qty': String(qty) }); a.ctx.startSimFull(); return a.lancados[0]; };
  const o = lanca('mc', 40), d = lanca('disc', 5), d2 = lanca('disc', 2), falta = lanca('disc', 10);
  ok('🧨 o cronômetro recebe o tempo das questões sorteadas, arredondado para a meia hora', o.time === 120 && d.time === 120 && d2.time === 60 && falta.time === 150);
  const tela = (tipo, qty) => { const a = ambiente(banco, { tipo, 'sf-qty': qty == null ? '' : String(qty) }); a.ctx.sfDispAtualiza(); return a.els['sf-tempo'].innerHTML; };
  // 06/12/2026, pedido do professor com print da tela: a conta que explicava o tempo saiu. Fica o
  // total. 🧨 O que o teste guarda agora é que o NÚMERO continua certo — inclusive o arredondamento,
  // que deixou de ser escrito mas continua valendo no cronômetro (ver a verificação acima).
  ok('a tela mostra o tempo total antes de começar', /Tempo de prova: <b>3h<\/b>/.test(tela('mc', 60)));
  ok('a tela mostra o total já arredondado, sem explicar a conta', /Tempo de prova: <b>1h<\/b>/.test(tela('disc', 2)));
  ok('🧨 a conta por questão não aparece mais na tela',
    !/objetivas? ×/.test(tela('mc', 60)) && !/discursivas? ×/.test(tela('disc', 2))
    && !/arredondado/.test(tela('disc', 2)) && !/sf-tempo-conta/.test(tela('mc', 60)));
  ok('sem número escolhido, vale o padrão do tipo (Discursivas: 10; aqui há 6)', /Tempo de prova: <b>2h30<\/b>/.test(tela('disc', null)));
  ok('banco vazio: sem linha de tempo', ambiente([], { tipo: 'mc' }).ctx.sfDispAtualiza() === undefined && (() => { const a = ambiente([], { tipo: 'mc' }); a.ctx.sfDispAtualiza(); return a.els['sf-tempo'].innerHTML === ''; })());
  ok('🧨 quantidades: 1h/2h/3h/4h e, nas objetivas, as 100 do TEEM com 5h', JSON.stringify(ctx.SF_QTDS) === JSON.stringify({ mc: [20, 40, 60, 80, 100], disc: [2, 5, 7, 10] }) && JSON.stringify(ctx.SF_QTDS.disc.map((n) => ctx.sfTempoProva(0, n))) === '[60,120,180,240]' && JSON.stringify(ctx.SF_QTDS.mc.map((n) => ctx.sfTempoProva(n, 0))) === '[60,120,180,240,300]' && ctx.SF_QTDS.disc.every((n) => ctx.sfTempoProva(0, n) <= 240) && ctx.SF_QTDS.mc.indexOf(ctx.SF_QTD_PADRAO.mc) >= 0 && ctx.SF_QTDS.disc.indexOf(ctx.SF_QTD_PADRAO.disc) >= 0);
  ok('🧨 100 objetivas = as 5 horas do TEEM', ctx.sfTempoProva(100, 0) === 300 && /Tempo de prova: <b>5h<\/b>/.test((() => { const a = ambiente(banco, { tipo: 'mc', 'sf-qty': '100' }); a.ctx.provasDB = banco.concat(Array.from({ length: 120 }, (x, i) => Q(1000 + i, 'Tireoide', { type: 'mc' }))); a.ctx.sfDispAtualiza(); return a.els['sf-tempo'].innerHTML; })()));
  // Cronômetro: de 1 hora para cima, h:mm:ss.
  const relogio = (seg) => { const a = ambiente(banco, { tipo: 'mc' }); a.ctx.sfState = { timeLeft: seg }; a.ctx.startSFTimer(); return a.els['sf-timer'].textContent; };
  ok('🧨 cronômetro: 4h → "4:00:00", 2h30 → "2:30:00", 45 min → "45:00", 59 s → "00:59"', relogio(14400) === '4:00:00' && relogio(9000) === '2:30:00' && relogio(2700) === '45:00' && relogio(59) === '00:59');
}

// ── 7. Discursiva na prova: caixa de texto guardada no estado ───────────────────────────
const mista = [Q(1, 'Adrenal', { type: 'mc' }), Q(2, 'Adrenal'), D(3, 'Adrenal', { img: '/figuras/x.png' }), D(4, 'Tireoide'), D(5, 'Tireoide')];
const prova = ambiente(mista, { tipo: 'ambas' });
{
  const { ctx, els } = prova;
  ctx.sfState = { qs: mista, answers: {}, flags: {}, autoav: {}, idx: 2, total: 5, area: '', tipo: 'ambas', timeLeft: 600, startedAt: Date.now() - 125000 };
  ctx.renderSFQuestion();
  ok('🧨 discursiva: caixa de texto no lugar das alternativas', /<textarea id="sf-disc" class="sf-disc"/.test(els['sf-q-opts'].innerHTML) && !/data-sfopt/.test(els['sf-q-opts'].innerHTML));
  ok('a figura do enunciado aparece', /<img src="\/figuras\/x\.png"/.test(els['sf-q-img'].innerHTML));
  ok('o contador diz que é discursiva', /Questão 3 de 5 · Discursiva/.test(els['sf-q-counter'].textContent));
  const ta = els['sf-disc'];
  ta.value = 'Síndrome de Cushing ACTH-independente.';
  ta.ouvintes.input.forEach((f) => f());
  ok('🧨 o que o aluno digita fica no estado e conta como respondida', ctx.sfState.answers[2] === 'Síndrome de Cushing ACTH-independente.' && els['sf-answered'].textContent === '1/5');
  ctx.sfState.idx = 0; ctx.renderSFQuestion(); ctx.sfSelectOpt('B');
  ctx.sfState.idx = 2; ctx.renderSFQuestion();
  ok('🧨 voltar à discursiva traz a resposta escrita', els['sf-disc'].value === 'Síndrome de Cushing ACTH-independente.' && els['sf-answered'].textContent === '2/5');
  ok('a navegação marca a discursiva respondida', /class="sf-nav-btn ans"[^>]*data-sfnav="2" title="Discursiva"/.test(els['sf-nav'].innerHTML));
  ctx.sfState.idx = 0; ctx.renderSFQuestion();
  ok('objetiva continua com as alternativas', /data-sfopt="A"/.test(els['sf-q-opts'].innerHTML) && /class="sim-opt sel" data-sfopt="B"/.test(els['sf-q-opts'].innerHTML));
  ctx.sfState.answers[3] = 'Hipotireoidismo central';
  // a questão 1 (índice 1) fica em branco; a 4 (índice 4), discursiva, em branco.
}

// ── 8. Relatório: resposta, esperada, autoavaliação e nota ──────────────────────────────
{
  const { ctx, els } = prova;
  ctx.submitSF();
  const rel = els['sf-report-content'].innerHTML;
  ok('🧨 discursiva no relatório: a resposta do aluno e a esperada', /<div class="sf-bloco aluno"><b>Sua resposta<\/b>Síndrome de Cushing ACTH-independente\.<\/div>/.test(rel) && /<div class="sf-bloco esperada"><b>Resposta esperada<\/b>Esperado 3\nlinha 2<\/div>/.test(rel));
  ok('🧨 autoavaliação: Acertei / Acertei em parte / Errei', /data-sf-autoav="2" data-av="certo" aria-pressed="false">✓ Acertei</.test(rel) && /data-av="parcial" aria-pressed="false">½ Acertei em parte</.test(rel) && /data-av="errado" aria-pressed="false">✗ Errei</.test(rel));
  ok('discursiva em branco: sem botões, "não pontua"', /Em branco: não pontua\./.test(rel) && !/data-sf-autoav="4"/.test(rel));
  ok('discursiva respondida e não avaliada: marcada como pendente', /<span class="tag tag-pur" id="sf-rev-tag-2">3 ✍<\/span>/.test(rel));
  let placar = (rel.match(/<div id="sf-placar">([\s\S]*?)<\/div><div id="sf-comparar"/) || ['', ''])[1];
  ok('🧨 o placar separa o automático do autoavaliado', /Objetivas · correção automática<\/span><b>1\/2<\/b>/.test(placar) && /Discursivas · sua autoavaliação<\/span><b>0\/3<\/b>/.test(placar) && /2 discursivas esperam a sua autoavaliação/.test(placar));
  ok('nota até aqui: só a objetiva certa', /<div style="font-size:1\.4rem;font-weight:700;margin:\.3rem 0">1\/5 \(20%\)<\/div>/.test(placar));
  const reg = ctx.DB.sf_results[ctx.DB.sf_results.length - 1];
  ok('🧨 Simulados anteriores: registro com o tipo, correct inteiro e pontos', reg && reg.tipo === 'ambas' && reg.correct === 1 && reg.total === 5 && reg.pts === 1 && reg.disc.pend === 2 && reg.obj.c === 1 && reg.obj.t === 2);
  ok('comparação com os outros alunos só pelas objetivas', JSON.stringify(ctx.comparou) === JSON.stringify([50, 2, true]));
  ok('a discursiva não entra no aproveitamento (perf), como no Banco', ctx.DB.perf.Adrenal && ctx.DB.perf.Adrenal.total === 2 && ctx.DB.perf.Adrenal.correct === 1 && !ctx.DB.perf.Tireoide);

  ctx.sfAutoav(2, 'parcial');
  placar = String((els['sf-placar'] || {}).innerHTML);
  ok('🧨 "Acertei em parte" = meio ponto na nota', /1,5\/5 \(30%\)/.test(placar) && /Discursivas · sua autoavaliação<\/span><b>0,5\/3<\/b>/.test(placar) && /1 discursiva espera a sua autoavaliação/.test(placar));
  ok('🧨🧨 correct continua inteiro com meio ponto (o painel do professor faz ::int)', Number.isInteger(reg.correct) && reg.correct === 1 && reg.pts === 1.5);
  ok('a marcação muda o selo da questão', /id="sf-rev-tag-2">3 ½</.test(String((els['sf-rev-tag-2'] || {}).outerHTML)));
  ctx.sfAutoav(3, 'certo');
  ok('Acertei = 1 ponto; sem pendência, o aviso some', /2,5\/5 \(50%\)/.test(String((els['sf-placar'] || {}).innerHTML)) && !/esperam|espera a sua/.test(String((els['sf-placar'] || {}).innerHTML)) && reg.pts === 2.5 && reg.correct === 2 && reg.disc.pend === 0);
  ctx.sfAutoav(3, 'errado');
  ok('trocar a avaliação refaz a nota', reg.pts === 1.5 && /1,5\/5/.test(String((els['sf-placar'] || {}).innerHTML)));
  ctx.sfAutoav(4, 'certo');
  ok('em branco não se autoavalia', reg.pts === 1.5 && !ctx.sfState.autoav[4]);
  ctx.sfAutoav(0, 'certo');
  ok('objetiva não se autoavalia', !ctx.sfState.autoav[0]);
  ctx.renderSFPrev();
  const prev = els['sf-prev-results'].innerHTML;
  ok('🧨 Simulados anteriores mostram pontos e o tipo', /1,5\/5 pontos \(30%\)/.test(prev) && /Objetivas e discursivas/.test(prev));
  ctx.DB.sf_results.push({ correct: 12, total: 20, area: 'Tireoide', at: Date.now() });
  ctx.renderSFPrev();
  ok('registro antigo (sem tipo nem pontos) continua aparecendo', /12\/20 acertos \(60%\)/.test(els['sf-prev-results'].innerHTML));
  const so = ambiente(mista, { tipo: 'mc' });
  so.ctx.sfState = { qs: [mista[0], mista[1]], answers: { 0: 'B', 1: 'A' }, flags: {}, autoav: {}, idx: 0, total: 2, area: '', tipo: 'mc', timeLeft: 1, startedAt: Date.now() };
  so.ctx.submitSF();
  const r2 = so.ctx.DB.sf_results[0];
  ok('simulado só de objetivas: registro como antes (correct/total), sem pts', r2.correct === 1 && r2.total === 2 && r2.tipo === 'mc' && r2.pts === undefined && !/Discursivas · sua autoavaliação|sf-placar-linhas/.test(so.els['sf-report-content'].innerHTML) && /1\/2 \(50%\)/.test(so.els['sf-report-content'].innerHTML));
  so.ctx.submitSF();
  ok('entregar duas vezes (tempo esgotado + botão) não grava em dobro', so.ctx.DB.sf_results.length === 1);
}

// ── 9. Tema claro/escuro, celular, Clarity ──────────────────────────────────────────────
const css = (html.match(/\/\* SIMULADO SÓ DO BANCO \(01\/12\/2026\)[\s\S]*?@media \(hover:none\) and \(pointer:coarse\)\{\.sf-disc\{font-size:16px\}\}/) || [''])[0];
ok('estilos do Simulado novo presentes', css.length > 500);
ok('cores pelas variáveis do tema (claro e escuro)', !/#[0-9a-f]{3,6}/i.test(css.replace(/color:#0b1325/g, '')));
ok('no celular, 16 px na caixa da resposta (sem zoom do iPhone ao digitar) e os 4 campos em 2 colunas', /@media \(hover:none\) and \(pointer:coarse\)\{\.sf-disc\{font-size:16px\}\}/.test(css) && /\n  \.g2,\.g3,\.g4,\.calc-area-grid\{grid-template-columns:1fr\}\n  #sf-setup \.sf-campos\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/.test(html));
ok('🧨 prova no celular: navegação em faixa no alto e a questão com a largura toda (a coluna de 195 px deixava meia tela)', /@media \(max-width:820px\)\{\n  #sf-setup,#sf-report\{padding:\.85rem \.9rem!important\}\n[\s\S]{0,400}#sf-exam \.sf-corpo\{flex-direction:column\}\n  #sf-exam \.sf-navcol\{width:auto!important;[^\n]*\n  #sf-exam \.sf-navtit\{display:none\}\n  #sf-nav\{flex-wrap:nowrap!important;overflow-x:auto/.test(html) && /<div class="sf-corpo" style="display:flex;flex:1;overflow:hidden">\s*<div class="sf-navcol"/.test(html) && /<div class="sf-qcol" style="flex:1;min-width:0;/.test(html));
ok('index.html sem "Clarity"', html.indexOf('Clarity') < 0);

if (bad) { console.log(`\n${bad} verificação(ões) do Simulado só do banco falharam.`); process.exit(1); }
console.log('Simulado só do banco (objetivas ou discursivas, até 4 horas, sorteio, autoavaliação): ok');
