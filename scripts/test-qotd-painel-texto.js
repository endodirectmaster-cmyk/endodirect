// Regressão: tela "Questão do Dia" do PAINEL DO PROFESSOR (21/12/2026). Professor, olhando a tela no iPhone: "Primeiro,
// deixar os botões de como o aluno vê, nova questão e pedir lote de questões um do lado do outro. Segundo, no painel do
// professor não precisa aparecer de cara a visualização da questão do dia como o aluno vê. Apenas a questão descrita por
// inteiro, porque atualmente só aparece uma parte da questão do dia. Então deixa ela por inteiro. E aí, se for preciso
// editar, clica no botão editar."
//  - os três botões do topo num contêiner só (.adm-ph-acts.adm-st-acoes), em três colunas iguais no celular;
//  - no destaque, a próxima da fila POR INTEIRO (igProxQuestaoHTML): enunciado sem corte, figura, A–D com o gabarito
//    marcado e o comentário com a figura; a arte do story (e o desenho de reserva) saiu do destaque;
//  - "Editar" abre o MESMO formulário de sempre (data-ig-load → #ig-form-card em modo de edição), não um editor novo;
//  - "Como o aluno vê" continua abrindo a aba do aluno, e o toque leva até ela.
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
function trecho(ini, fim) {
  const i = html.indexOf(ini);
  if (i < 0) throw new Error('trecho não encontrado: ' + ini.slice(0, 40));
  return html.slice(i, html.indexOf(fim, i) + fim.length);
}
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const iMed = html.indexOf('@media(max-width:760px){\n  /* Os três botões do topo numa linha só');
ok(iMed > 0, '🧨 bloco do celular (760 px) com os três botões numa linha só');
const med = iMed > 0 ? html.slice(iMed, html.indexOf('\n}\n', iMed)) : '';
ok(med.includes('.adm-ph-acts.adm-st-acoes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));'), '🧨 no celular, três colunas iguais (os três botões lado a lado, também a 320 px)');
// `.adm-ph-acts .btn{white-space:nowrap}` vem DEPOIS na folha: a regra dos três botões precisa de mais classes para
// ganhar, senão o rótulo não quebra e vaza do botão a 320 px (aconteceu na primeira prévia).
const rBtn = (med.match(/\n {2}(\.adm-ph-acts\.adm-st-acoes \.adm-st-acao)\{([^}]*)\}/) || []);
ok(!!rBtn[1], '🧨 a regra do botão usa .adm-ph-acts.adm-st-acoes .adm-st-acao (vence .adm-ph-acts .btn{white-space:nowrap})');
ok(/white-space:normal/.test(rBtn[2] || '') && /min-width:0/.test(rBtn[2] || ''), 'o rótulo quebra em duas linhas dentro do botão e o botão encolhe até a coluna');
ok(html.indexOf('.adm-ph-acts .btn{white-space:nowrap}') > iMed, '(a regra do nowrap segue depois do bloco: por isso a especificidade maior)');
ok(med.includes('.adm-st-acoes .adm-st-resto{display:none}'), 'no celular o terceiro diz só "Pedir lote"');
ok(!/ig-hero-prev|ig-hero-arte|ig-hero-story|ig-hs-[a-z]/.test(html), '🧨 nada da arte do story no destaque: nem marcação, nem CSS (ig-hero-prev/-arte/-story, ig-hs-*)');
const rHero = (html.match(/\n\.ig-hero\{([^}]*)\}/) || [])[1] || '';
ok(rHero && !/grid-template-columns/.test(rHero), 'o destaque é uma coluna só (saiu a coluna de 230 px da arte)');
// Texto justificado (professor, 21/12/2026: "lembrando de colocar todo o texto em modo justificado"), no padrão da
// plataforma (justify com a última linha à esquerda): enunciado, pergunta, alternativas e comentário.
['ig-prox-caso', 'ig-prox-perg', 'ig-prox-ot', 'ig-prox-com-tx'].forEach(function (c) {
  const r = html.match(new RegExp('\\n\\.' + c + '\\{([^}]*)\\}'));
  ok(r && /text-align:justify/.test(r[1]) && /text-align-last:left/.test(r[1]), '🧨 .' + c + ' justificado (text-align:justify; text-align-last:left)');
});
ok(/\n\.ig-prox-op\.certa\{/.test(html) && /\nhtml\[data-theme="light"\] \.ig-prox-gab\{/.test(html), 'a alternativa correta tem destaque próprio, nos dois temas');

// ── Montagem num DOM simulado ──────────────────────────────────────────────────────────────────────────────────────
const vc = new VirtualConsole();
const dom = new JSDOM('<!doctype html><body><div id="adm-main"></div></body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window, doc = w.document;
w.eval('var IG_FILA_OPCOES=[5,10,20],IG_FILA_PADRAO=5,igFilaPag=0;function lsGet(){return null;}function lsSet(){}function igFilaPorPag(){return 5;}var igStories=[],admStoriesView="fila",igEditId=null,igDraftImg="",igDraftImgRef="",igDraftExpImg="",igDraftExpImgRef="",igDraftExpImgTema="",igDraftExpImgOrigem="",igDraftExpMotivo="";'
  + 'var chamadas={aluno:0,lote:0,lightbox:0,avisos:[]},rolou=[];'
  + 'function igAutoStatusHTML(){return "status do robô";}function admPostadosHTML(){return "<div class=\\"card\\">postadas</div>";}function admPendByProfHTML(){return "";}'
  + 'function renderAdmQotdAluno(){chamadas.aluno++;}function renderIgLote(){chamadas.lote++;}function bindIgFilaDrag(){}function ensureLightbox(){chamadas.lightbox++;}'
  + 'function notify(m){chamadas.avisos.push(m);}function admSendPush(){return Promise.resolve({});}'
  + 'Element.prototype.scrollIntoView=function(){rolou.push(this.id);};');
w.eval(trecho('var DIR_SUBS=[', '];'));
w.eval(trecho('var IG_TOOLS=[', '\n];'));
w.eval(trecho('var ADM_ICONES={', '\n};'));
['esc', 'safeImgSrc', 'igShortRef', 'qFigHTML', 'qExpFigHTML', 'igExpCampos', 'qotdPartes', 'igLbl', 'admIco', 'igArteHash', 'igArteOk',
  'igProxQuestaoHTML', 'admStoriesHTML', 'admQotdAlunoHTML', 'stShowView', 'igLoteTemas', 'igSetV', 'igFillForm', 'igDraftExpLimpa',
  'igRenderImgPrev', 'igRenderExpImgPrev', 'bindAdmStories'].forEach((n) => w.eval(corpo(n)));

// Questão de exemplo com enunciado longo (bem além dos 320 caracteres em que o destaque cortava), atribuição do TEEM,
// figura no enunciado, alternativas longas (o desenho do story cortava em 70), gabarito C e comentário com figura.
const PROX = {
  id: 'ex-prox', sub: 'Neuroendocrinologia', status: 'queued', teem: '(TEEM 2026)',
  stem: 'Mulher de 46 anos procura atendimento por cefaleia frontal há 2 anos e aumento do número do calçado, além de alargamento das mãos, '
    + 'que os familiares notaram ao comparar fotografias antigas. Refere sudorese excessiva, roncos noturnos e dor nos joelhos. Ao exame: '
    + 'PA 148/92 mmHg, prognatismo, macroglossia e espaçamento entre os incisivos. Exames: IGF-1 de 3,1 vezes o limite superior para a '
    + 'idade, GH nadir de 2,4 ng/mL no teste oral de tolerância à glicose e glicemia de jejum de 118 mg/dL. A ressonância da sela mostra '
    + 'macroadenoma de 14 mm, com extensão para o seio cavernoso direito (Knosp 3), sem compressão do quiasma; campimetria normal. '
    + 'Qual é a conduta inicial mais adequada?',
  img: 'https://exemplo.org/figura-sela.png', imgRef: 'Autor A, Autor B. Revista Exemplo. 2024.',
  options: {
    A: 'Análogo da somatostatina de primeira geração como tratamento primário, deixando a cirurgia para a falha do tratamento clínico',
    B: 'Radioterapia estereotáxica como primeira opção, pela baixa chance de cura cirúrgica do macroadenoma invasivo',
    C: 'Cirurgia transesfenoidal com neurocirurgião experiente em hipófise, mesmo com a invasão do seio cavernoso direito',
    D: 'Pegvisomanto isolado, por normalizar o IGF-1 na maioria dos pacientes sem precisar de nenhuma outra medida'
  },
  answer: 'C',
  explanation: 'A cirurgia transesfenoidal é o tratamento de primeira linha da acromegalia, inclusive no macroadenoma invasivo: mesmo quando '
    + 'a cura é pouco provável, a retirada da maior parte do tumor melhora a resposta ao tratamento clínico. O análogo como tratamento '
    + 'primário fica para quem tem contraindicação à cirurgia; a radioterapia é terceira linha; o pegvisomanto não reduz o tumor. '
    + 'FIM-DO-COMENTÁRIO',
  expImg: 'https://exemplo.org/esquema-acromegalia.svg', expImgOrigem: 'resumo', expImgTema: 'Acromegalia', expImgRef: 'Esquema do capítulo.'
};
const POSTADA = { id: 'ex-post', sub: 'Tireoide', status: 'posted', postedAt: 1, stem: 'Questão já publicada?', options: { A: 'a', B: 'b', C: 'c', D: 'd' }, answer: 'A', explanation: 'x' };
const OUTRA = { id: 'ex-2', sub: 'Adrenal', status: 'queued', stem: 'Outra questão da fila, a segunda?', options: { A: 'a', B: 'b', C: 'c', D: 'd' }, answer: 'B', explanation: 'y' };
w.__dados = { PROX, POSTADA, OUTRA };
// A postada vem antes: o índice do destaque tem de ser o de igStories (1), não o da fila (0).
w.eval('igStories=[__dados.POSTADA,__dados.PROX,__dados.OUTRA];__dados.PROX.storyArte={url:"https://exemplo.org/arte-do-story.png",hash:igArteHash(__dados.PROX)};');
ok(w.eval('igArteOk(igStories[1])') === true, '(a questão de exemplo tem a arte do story pronta)');
const main = doc.getElementById('adm-main');
main.innerHTML = w.eval('admStoriesHTML()');

// ── 1. Os três botões lado a lado ──
const linhas = main.querySelectorAll('.adm-ph-acts.adm-st-acoes');
ok(linhas.length === 1, '🧨 um contêiner de linha só para os botões do topo');
const bts = linhas.length ? [...linhas[0].children] : [];
ok(bts.map((b) => b.dataset.stview).join(',') === 'aluno,manual,lote', '🧨 Como o aluno vê, Nova questão e Pedir lote, nesta ordem, filhos diretos do mesmo contêiner: ' + bts.map((b) => b.dataset.stview).join(','));
ok(bts.length === 3 && bts.every((b) => b.tagName === 'BUTTON' && b.classList.contains('adm-st-acao') && b.querySelector('svg.adm-ic')), 'os três com o mesmo estilo de hoje (.adm-st-acao, com ícone)');
ok(main.querySelectorAll('.adm-st-acao').length === 3, 'nenhum botão do topo fora da linha');
const lote = bts[2];
ok(lote && norm(lote.textContent) === 'Pedir lote de questões' && lote.getAttribute('aria-label') === 'Pedir lote de questões'
  && lote.querySelector('.adm-st-resto') && lote.querySelector('.adm-st-resto').textContent === ' de questões', '"Pedir lote" no celular, com o nome inteiro no aria-label e no computador');
ok(lote && lote.classList.contains('btn-primary') && bts[0].classList.contains('btn-outline') && bts[1].classList.contains('btn-outline'), 'cores de hoje: só o Pedir lote em destaque');
ok(bts[0] && !bts[0].hasAttribute('aria-label') && norm(bts[0].textContent) === 'Como o aluno vê' && norm(bts[1].textContent) === 'Nova questão', 'os dois primeiros com o nome inteiro');

// ── 2. A próxima da fila por inteiro ──
const heroes = main.querySelectorAll('.ig-hero');
ok(heroes.length === 1 && heroes[0].id === 'ig-prox', 'um destaque só (#ig-prox)');
const hero = heroes[0] || doc.createElement('div');
const tx = norm(hero.textContent);
ok(/Próxima publicação/.test(tx) && /Questão do Dia e Story das 18h/.test(tx) && !/do app/.test(hero.querySelector('.ig-hero-tit').textContent), 'mantém "Próxima publicação"; título na ordem pedida em 22/12/2026');
ok(hero.querySelector('.ig-hero-meta .adm-chip') && hero.querySelector('.ig-hero-meta .adm-chip').textContent === 'Neuroendocrinologia', 'chip da subespecialidade');
ok(hero.querySelector('.ig-hero-meta').textContent.trim() === 'Neuroendocrinologia', '🧨 sem "1ª da fila · N na fila · arte pronta" (professor, 22/12/2026: "não precisa aparecer isso")');
const caso = hero.querySelector('.ig-prox-caso'), perg = hero.querySelector('.ig-prox-perg');
ok(caso && perg && norm(caso.textContent + ' ' + perg.textContent) === norm(PROX.teem + ' ' + PROX.stem), '🧨 o enunciado inteiro, sem corte (com a atribuição do TEEM)');
ok(!/…/.test(hero.textContent), '🧨 nenhuma reticência de corte no destaque');
ok(perg && perg.textContent === 'Qual é a conduta inicial mais adequada?', 'a pergunta em destaque, como no cartão do aluno');
const fig = hero.querySelector('.qp-fig img');
ok(fig && fig.getAttribute('src') === PROX.img && hero.querySelector('.qp-fig figcaption'), 'a figura do enunciado, com a legenda');
ok(fig && caso && perg && (caso.compareDocumentPosition(fig) & w.Node.DOCUMENT_POSITION_FOLLOWING) && (fig.compareDocumentPosition(perg) & w.Node.DOCUMENT_POSITION_FOLLOWING), 'a figura entre o caso e a pergunta, na ordem do app');
const ops = [...hero.querySelectorAll('.ig-prox-op')];
ok(ops.map((o) => o.querySelector('.ig-prox-l').textContent).join('') === 'ABCD', '🧨 as quatro alternativas');
['A', 'B', 'C', 'D'].forEach((L, i) => ok(ops[i] && ops[i].querySelector('.ig-prox-ot').firstChild.textContent === PROX.options[L], '🧨 alternativa ' + L + ' inteira'));
ok(ops.filter((o) => o.classList.contains('certa')).map((o) => o.dataset.letra).join('') === 'C', '🧨 só a correta (C) marcada');
ok(ops[2] && /✓ Gabarito/.test(ops[2].textContent) && hero.querySelectorAll('.ig-prox-gab').length === 1, 'a correta diz "Gabarito"');
const com = hero.querySelector('.ig-prox-com');
ok(com && com.querySelector('.ig-prox-com-tx') && com.querySelector('.ig-prox-com-tx').textContent === PROX.explanation, '🧨 o comentário inteiro');
ok(com && com.querySelector('.qp-expfig img') && com.querySelector('.qp-expfig img').getAttribute('src') === PROX.expImg && /Resumos · Acromegalia/.test(com.textContent), 'a figura do comentário, com a origem');
ok(!hero.querySelector('textarea,input,select'), 'o destaque é só leitura (editar é no formulário)');

// ── 3. "Editar" ligado ao formulário de sempre ──
const eds = [...hero.querySelectorAll('[data-ig-load]')];
ok(eds.length === 1 && eds[0].tagName === 'BUTTON' && norm(eds[0].textContent) === 'Editar', '🧨 um botão "Editar" no destaque');
ok(eds[0] && eds[0].dataset.igLoad === '1', '🧨 o Editar aponta para o índice da questão em igStories (1), não para a posição na fila');
ok(eds[0] && eds[0].closest('.ig-prox-cab'), 'o Editar fica no canto do cartão, à vista sem rolar a questão');
ok(hero.querySelector('[data-ig-dlq="1"]') && hero.querySelector('[data-ig-toggle="1"]'), 'Baixar imagem (a arte do story) e Marcar como postada continuam no destaque');

// ── 4. A arte do story não aparece de cara ──
ok(!main.querySelector('img[alt="Arte do story"]') && !main.querySelector('img[src="https://exemplo.org/arte-do-story.png"]'), '🧨 a arte do story não está na tela');
ok(!/arte ainda não gerada|QUESTÃO DO DIA/.test(main.textContent), '🧨 nem o desenho de reserva do story');
ok(doc.getElementById('stview-aluno') && doc.getElementById('stview-aluno').style.display === 'none', 'a aba "Como o aluno vê" abre fechada');
ok(doc.getElementById('stview-fila').style.display === '', 'a tela abre na Fila, como antes');

// Questão sem figuras, sem comentário e com a D vazia: nada sobra.
const min = new JSDOM('<!doctype html><body>' + w.eval('igProxQuestaoHTML({stem:"Paciente com <b>marca</b> no texto, sem pergunta no fim.",options:{A:"um",B:"dois",C:"três",D:""},answer:"B"})') + '</body>').window.document;
ok(!min.querySelector('.qp-fig') && !min.querySelector('.qp-expfig') && !min.querySelector('.ig-prox-com'), 'sem figura e sem comentário, nenhum bloco vazio');
ok(min.querySelectorAll('.ig-prox-op').length === 3 && min.querySelector('.ig-prox-op.certa').dataset.letra === 'B', 'alternativa vazia não aparece');
ok(!min.querySelector('b') && /<b>marca<\/b>/.test(min.querySelector('.ig-prox-caso').textContent) && !min.querySelector('.ig-prox-perg'), 'o texto é escapado; sem pergunta separada, o enunciado inteiro fica no caso');

// ── 5. Comportamento: bindAdmStories, Editar e Como o aluno vê ──
w.eval('bindAdmStories()');
ok(w.eval('chamadas.lightbox') >= 1, 'as figuras do destaque ampliam ao toque (ensureLightbox)');
eds[0] && eds[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(w.eval('igEditId') === 'ex-prox', '🧨 Editar põe a questão da fila em edição (igEditId)');
ok(w.eval('admStoriesView') === 'manual' && doc.getElementById('stview-manual').style.display === 'block' && doc.getElementById('stview-fila').style.display === 'none', '🧨 Editar abre a aba do formulário');
const form = doc.getElementById('ig-form-card');
ok(doc.querySelectorAll('#ig-form-card').length === 1 && doc.querySelectorAll('textarea#ig-stem').length === 1, '🧨 o formulário é o de sempre (um #ig-form-card, um #ig-stem): nenhum editor novo');
ok(form && form.classList.contains('ig-editando') && doc.getElementById('ig-save'), 'o formulário entra em modo de edição, com "Salvar alterações"');
ok(doc.getElementById('ig-stem').value === PROX.stem && doc.getElementById('ig-teem').value === PROX.teem, '🧨 o formulário vem com o enunciado inteiro');
ok(['a', 'b', 'c', 'd'].every((l) => doc.getElementById('ig-' + l).value === PROX.options[l.toUpperCase()]) && doc.getElementById('ig-ans').value === 'C', 'alternativas e gabarito no formulário');
ok(doc.getElementById('ig-exp').value === PROX.explanation && doc.getElementById('ig-sub').value === 'Neuroendocrinologia', 'comentário e subespecialidade no formulário');
ok(w.eval('rolou').includes('ig-stem'), 'a página rola até o enunciado do formulário');
w.eval('rolou.length=0');
bts[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(w.eval('admStoriesView') === 'aluno' && doc.getElementById('stview-aluno').style.display === 'block' && doc.getElementById('stview-manual').style.display === 'none', '🧨 "Como o aluno vê" continua abrindo a aba do aluno');
ok(w.eval('chamadas.aluno') >= 1 && bts[0].getAttribute('aria-pressed') === 'true', 'desenha a lista do aluno e marca o botão');
ok(w.eval('rolou')[0] === 'stview-aluno', '🧨 o toque leva até a aba aberta (com a questão inteira no meio, ela ficava fora da vista)');
w.eval('rolou.length=0');
doc.querySelector('.adm-seg-it[data-stview="postados"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(w.eval('admStoriesView') === 'postados' && w.eval('rolou').length === 0, 'as abas Fila e Postadas ficam como estavam (não rolam a página)');

// ── 6. Ganchos no código ──
const st = corpo('admStoriesHTML');
ok(/\+igProxQuestaoHTML\(prox\)/.test(st) && !/slice\(0,(170|320)\)/.test(st), '🧨 o destaque não corta o enunciado (saíram os slice(0,170) e slice(0,320))');
ok(/'<button type="button" class="btn btn-outline btn-sm adm-btn-ic" data-ig-load="'\+pi\+'">'\+admIco\('edit'\)\+'Editar<\/button>/.test(st), 'o Editar do destaque usa data-ig-load (o mesmo do ícone da fila)');
ok(/igEditId=it\.id;stShowView\('manual'\);igFillForm\(it\);/.test(corpo('bindAdmStories')), 'o data-ig-load continua abrindo o formulário com igFillForm');

if (falhas.length) {
  console.error('Questão do Dia no painel do professor: ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - '));
  process.exit(1);
}
console.log('ok: Questão do Dia no painel do professor (botões numa linha, a próxima por inteiro, Editar no formulário de sempre)');
