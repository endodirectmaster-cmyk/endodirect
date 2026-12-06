// O ALUNO NÃO APERTA "SALVAR" NO MAPA MENTAL.
//
// Pedido do professor (06/12/2026): *"não precisa esse botão salvar, porque automaticamente,
// quando o aluno editar, terminar de editar, automaticamente já pode salvar. Então, esse botão
// salvar não precisaria mais existir."* Terminar a edição ("✓ Concluir"), ou fechar o mapa com a
// edição aberta, guarda sozinho.
//
// 🧨 O MESMO BOTÃO FAZ TRÊS COISAS, e só uma é "salvar meu mapa". No painel do professor,
// `saveMM` PUBLICA o mapa para todos os alunos (`mmAdminEdit` → sharedMM) ou grava no capítulo
// (`mmCapAdmin` → d.mapa). Tirar o botão de lá, ou fazê-lo disparar a cada edição, publicaria
// rascunho para a plataforma inteira. Por isso o botão continua existindo no painel, e o
// salvamento automático NÃO roda lá.
//
// 🧨 E A ORDEM ENGANA: quem abre o mapa no painel liga `mmAdminEdit`/`mmCapAdmin` DEPOIS de
// `mmAbreNoPainel` retornar — e é lá dentro que o botão é redesenhado. Perguntar por aqueles dois
// naquele instante responde "é aluno", e o Salvar do professor sumiria na abertura. Daí
// `mmNoPainel`, ligado dentro de `mmAbreNoPainel`, antes do redesenho.
//
// Nada disto quebra com erro: o mapa do aluno simplesmente não é guardado, ou o professor perde
// o "publicar para os alunos".
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (m, c) => { if (!c) falhas.push(m); };

function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let j = html.indexOf('{', i), n = 0;
  for (; j < html.length; j++) { if (html[j] === '{') n++; else if (html[j] === '}') { n--; if (!n) break; } }
  return html.slice(i, j + 1);
}

// ── 1. O botão: some para o aluno, fica para o professor ───────────────────
const botao = corpo('mmBotaoEditar');
ok('🧨 o "💾 Salvar" só aparece para o professor', /btn-mm-save'\);\s*if\(sv\)sv\.style\.display=mmProfessorEditando\(\)\?''\:'none'/.test(botao));
ok('o botão "Salvar" continua no HTML (o professor publica por ele)', /id="btn-mm-save"/.test(html));

const prof = corpo('mmProfessorEditando');
ok('🧨 "é o professor?" cobre os três caminhos do painel (mmNoPainel, mmAdminEdit, mmCapAdmin)',
  /mmNoPainel/.test(prof) && /mmAdminEdit/.test(prof) && /mmCapAdmin!=='undefined'&&mmCapAdmin>=0/.test(prof));

// 🧨 A ordem dentro de mmAbreNoPainel é o teste: o sinal tem de estar ligado ANTES do redesenho
// do botão (mmNovaAbertura → mmBotaoEditar).
const abre = corpo('mmAbreNoPainel');
ok('🧨 mmNoPainel é ligado ANTES de mmNovaAbertura (que redesenha o botão)',
  abre.indexOf('mmNoPainel=true') > 0 && abre.indexOf('mmNoPainel=true') < abre.indexOf('mmNovaAbertura()'));
ok('sair do painel desliga o sinal', /mmNoPainel=false/.test(corpo('restoreMMLive')));

// ── 2. Quando o salvamento automático dispara ─────────────────────────────
const edicao = corpo('mmModoEdicao');
ok('🧨 entrar na edição guarda o retrato do mapa (para saber depois se algo mudou)',
  /mmAntesDaEdicao=JSON\.stringify\(normalizeMMData\(curMM\.data\)\)/.test(edicao));
ok('🧨 terminar a edição ("✓ Concluir") guarda sozinho', /if\(saindo\)mmGuardaSozinho\(\)/.test(edicao));
ok('fechar o mapa com a edição aberta também guarda',
  /getElementById\('btn-mm-close'\)\.addEventListener\('click',function\(\)\{[\s\S]{0,400}?if\(mmEditando\)mmGuardaSozinho\(\)/.test(html));
// 🧨 O retrato é de UM mapa: abrir outro sem zerar compararia mapas diferentes.
ok('🧨 abrir outro mapa zera o retrato e a marca de mapa novo',
  /mmAntesDaEdicao=null;mmMapaNovo=false;/.test(corpo('mmNovaAbertura')));

// ── 3. O comportamento, rodando o código de verdade ───────────────────────
// Extrai as duas funções do index.html e roda-as aqui com dublês. Assim o teste falha se a
// LÓGICA mudar, não só o texto.
const decl = (html.match(/var mmAntesDaEdicao=null,mmMapaNovo=false;/) || [''])[0];
ok('achei a declaração do retrato no index.html', !!decl);
const motor = new Function('cfg', `
  ${decl}
  ${prof}
  ${corpo('mmGuardaSozinho')}
  var mmNoPainel=!!cfg.noPainel, mmAdminEdit=!!cfg.adminEdit;
  var mmCapAdmin=(cfg.capAdmin===undefined?-1:cfg.capAdmin);
  var curMM=cfg.curMM;
  var salvou=0;
  function saveMM(){salvou++;}
  function normalizeMMData(d){return d;}
  function syncMMFromDOM(){if(cfg.mexeu)curMM.data=cfg.mexeu;}
  mmAntesDaEdicao=(cfg.retrato===undefined?null:cfg.retrato);
  mmMapaNovo=!!cfg.mapaNovo;
  for(var v=0;v<(cfg.vezes||1);v++)mmGuardaSozinho();
  return {salvou:salvou,retrato:mmAntesDaEdicao,mapaNovo:mmMapaNovo};
`);
const mapa = { root: 'Hipotireoidismo', branches: [{ label: 'Diagnóstico', leaves: ['TSH'] }] };
const retratoDe = (d) => JSON.stringify(d);
const cena = (c) => motor(Object.assign({ curMM: { id: 1, data: JSON.parse(JSON.stringify(mapa)) } }, c));

ok('aluno que abriu a edição e não mexeu em nada: nada é guardado (não cria cópia)',
  cena({ retrato: retratoDe(mapa) }).salvou === 0);
ok('🧨 aluno que mexeu: guardado uma vez', (() => {
  const r = cena({ retrato: retratoDe(mapa), mexeu: { root: 'Hipotireoidismo', branches: [{ label: 'Diagnóstico', leaves: ['TSH', 'T4 livre'] }] } });
  return r.salvou === 1 && r.retrato === JSON.stringify({ root: 'Hipotireoidismo', branches: [{ label: 'Diagnóstico', leaves: ['TSH', 'T4 livre'] }] });
})());
ok('mexeu uma vez e concluiu duas: não guarda de novo sem mudança nova',
  cena({ retrato: retratoDe(mapa), mexeu: { root: 'X', branches: [] }, vezes: 2 }).salvou === 1);
ok('🧨 mapa novo, feito à mão: guardado mesmo sem uma letra digitada (senão o aluno perde o mapa)',
  cena({ retrato: retratoDe(mapa), mapaNovo: true }).salvou === 1);
ok('mapa novo guardado deixa de ser "novo" (não guarda duas vezes)',
  cena({ retrato: retratoDe(mapa), mapaNovo: true, vezes: 2 }).salvou === 1);
ok('edição nunca aberta (sem retrato) e mapa não novo: nada é guardado',
  cena({ mexeu: { root: 'X', branches: [] } }).salvou === 0);
ok('🧨 professor publicando na ferramenta: o automático NÃO dispara (publicaria rascunho a todos)',
  cena({ adminEdit: true, retrato: retratoDe(mapa), mexeu: { root: 'X', branches: [] } }).salvou === 0);
ok('🧨 professor no mapa de um capítulo: o automático NÃO dispara',
  cena({ capAdmin: 3, retrato: retratoDe(mapa), mexeu: { root: 'X', branches: [] } }).salvou === 0);
ok('🧨 mapa aberto no painel (antes de mmAdminEdit/mmCapAdmin existirem): o automático NÃO dispara',
  cena({ noPainel: true, retrato: retratoDe(mapa), mexeu: { root: 'X', branches: [] } }).salvou === 0);
ok('sem mapa aberto, não quebra', motor({ curMM: null, retrato: retratoDe(mapa), mexeu: { root: 'X' } }).salvou === 0);

if (falhas.length) { console.error('✗ ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - ')); process.exit(1); }
console.log('✓ mapa mental: o aluno não aperta Salvar (guarda ao concluir e ao fechar), e o painel do professor segue com o botão');
