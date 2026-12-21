// Regressão: telas do painel do professor no formato novo (29/11/2026; o professor aprovou as prévias: "Aprovo todas
// as pendencias"). Analytics: "Para agir hoje" com os três cartões lado a lado e a lista completa embaixo em "Ver
// nomes". Provas & Questões: o Banco é a tela principal, com busca por código ou trecho do enunciado, tabela (mais
// novas primeiro) e a questão escolhida aberta ao lado. Banco: rótulos antigos de subespecialidade canonizados.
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

// Estrutura
const an = corpo('admAnalyticsHTML');
ok(/html\+=admAgirHTML\(\);/.test(an) && an.indexOf('admAgirHTML()') < an.indexOf("'Desempenho por subespecialidade'".slice(1, -1)), '🧨 "Para agir hoje" logo abaixo dos números, antes do desempenho');
ok(/id="adm-analytics-atualizar"/.test(an) && /loadAdmOverview\(true\);\}catch\(er\)\{\}try\{loadAdmEstudantes\(true\);/.test(corpo('admAgirIniciar')), 'botão "Atualizar" recarrega os números e a lista de alunos');
ok(html.includes('try{admAgirIniciar();}catch(e){}'), 'admAgirIniciar é chamado na carga');
ok(/var admCurrentSec='analytics',admProvaSubtab='banco',/.test(html), '🧨 Provas & Questões abre no Banco');
ok(!/class="adm-subtabs"/.test(corpo('admProvasSecHTML')) && /data-psub="importar"/.test(corpo('admProvasSecHTML')) && /data-psub="manual"/.test(corpo('admProvasSecHTML')), 'Importar PDF e Nova questão viram botões no topo (sem as três abas)');
ok(/bindBancoSel\(\);\n  \}\n\n  if\(sec==='flashcards'\)/.test(html), 'tocar numa linha do Banco abre a questão ao lado');
ok(!/#161f38/.test(corpo('admProvaCardHTML')), 'alternativas da questão legíveis no tema claro (sem fundo escuro fixo)');
ok(/var AREA_CANON=\{'Andrologia':'Endocrinologia Masculina','Básica':'Endocrinologia Básica','Dislipidemia e Aterosclerose':'Lípides'\};/.test(html), '🧨 rótulos antigos de subespecialidade canonizados ao carregar (banco unificado em 29/11/2026)');

// Comportamento: Analytics
const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
const dom = new JSDOM('<!doctype html><body><div id="adm-main"></div></body>', { runScripts: 'outside-only', virtualConsole: vc });
const w = dom.window;
w.eval(`
  var ADM_VENCE_EM_DIAS=7,ADM_SUMIDO_DIAS=14,admListasAbertas={},admEstErr='',admEstData=null,renders=0;
  var VENC=[],SUM=[];function admVencidasLista(){return VENC;}function admSumidosLista(){return SUM;}
  function admConvIsPaying(e){return e&&e.pago;}
  function admVencidasCardHTML(){return '<div class="card">LISTA-VENCIDAS '+(admListasAbertas.vencendo?'aberta':'fechada')+'</div>';}
  function admSumidosCardHTML(){return '<div class="card">LISTA-SUMIDOS</div>';}
  function admConversionCardHTML(){return '<div class="card">CONVERSAO</div>';}
  function renderAdmSec(s){renders++;document.getElementById('adm-main').innerHTML=admAgirHTML();}
  function loadAdmOverview(){}function loadAdmEstudantes(){}
`);
w.eval(html.match(/var ADM_ICONES=\{[\s\S]*?\n\};/)[0]);
['admIco', 'admConvNumeros', 'admAgirCard', 'admAgirHTML', 'admAgirIniciar'].forEach((n) => w.eval(corpo(n)));
w.eval(html.match(/var admAgirAberto='',admAgirLigado=false;/)[0]);
const doc = w.document;
ok(/…/.test(w.eval('admAgirHTML()')), 'enquanto a lista de alunos carrega, os cartões mostram "…"');
w.eval(`admEstData={students:[{pago:1},{pago:1},{pago:0},{pago:0}],este_mes:3};VENC=[{v:{dias:-2}},{v:{dias:0}},{v:{dias:5}}];SUM=[{dias:16},{dias:40},{dias:null}];`);
let h = w.eval('admAgirHTML()');
doc.getElementById('adm-main').innerHTML = h;
const cards = [...doc.querySelectorAll('.adm-agir-card')];
ok(cards.length === 3, 'três cartões lado a lado (' + cards.length + ')');
ok(cards[0].querySelector('.adm-agir-n').textContent === '3' && /Já vencidas\s*2/.test(cards[0].textContent.replace(/\s+/g, ' ')) && /Vencem em até 7 dias\s*1/.test(cards[0].textContent.replace(/\s+/g, ' ')), '🧨 vencidas: 3 no total, 2 já vencidas e 1 vencendo');
ok(cards[1].querySelector('.adm-agir-n').textContent === '3' && /14 a 29 dias\s*1/.test(cards[1].textContent.replace(/\s+/g, ' ')) && /30 dias ou mais \(ou nunca\)\s*2/.test(cards[1].textContent.replace(/\s+/g, ' ')), 'sem acesso: 3, sendo 1 de 14 a 29 dias e 2 de 30+ ou nunca');
ok(cards[2].querySelector('.adm-agir-n').textContent === '50%' && /2 · 2/.test(cards[2].textContent), 'conversão: 50% (2 assinantes, 2 em degustação)');
ok(!doc.getElementById('adm-agir-det'), 'fechado, a lista completa não aparece');
w.eval('admAgirIniciar()');
doc.querySelector('[data-adm-agir="vencidas"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(w.eval('admAgirAberto') === 'vencidas' && /LISTA-VENCIDAS aberta/.test(doc.getElementById('adm-agir-det').textContent), '🧨 "Ver nomes" abre a lista completa embaixo, já aberta');
ok(doc.querySelector('[data-adm-agir="vencidas"]').textContent === 'Fechar' && doc.querySelector('.adm-agir-card.on'), 'o cartão aberto fica marcado e o botão vira "Fechar"');
doc.querySelector('[data-adm-agir="vencidas"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(w.eval('admAgirAberto') === '' && !doc.getElementById('adm-agir-det'), '"Fechar" recolhe');
w.eval("admEstErr='x'");
ok(/—/.test(w.eval('admAgirHTML()')), 'falha ao carregar alunos: "—" nos cartões, sem quebrar');

// Comportamento: Banco em tabela
const d2 = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', virtualConsole: vc });
const b = d2.window;
b.eval(`
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function canonSub(s){return s;}function rotuloSubesp(s){return s;}function qbTemaDe(){return '';}
  function admProvaCardHTML(q,i){return '<div class="card" data-card="'+i+'">'+esc(q.code)+'</div>';}
  var admBancoArea='',admBancoTema='',admBancoCode='',admBancoAno='',admBancoInst='',admBancoPage=0,admBancoEditIdx=null;
  var provasDB=[];for(var k=0;k<60;k++)provasDB.push({code:'Q-'+k,stem:k===7?'Paciente com doença de Paget e claudicação':'Enunciado '+k,area:'Diabetes',inst:k%2?'TEEM':'Endodirect',ano:'2026',options:{A:'a',B:'b'},answer:k===3?'':'A',explanation:k===4?'':'ok',type:k===5?'disc':undefined,img:k===6?'x.png':''});
`);
b.eval(html.match(/var ADM_ICONES=\{[\s\S]*?\n\};/)[0]);
b.eval(corpo('admIco'));
b.eval(html.match(/function admBancoActiveFilter\(\)\{[^\n]*/)[0]);
['admProvasFilter', 'admBancoCount', 'admBqSituacao', 'admProvasListHTML'].forEach((n) => b.eval(corpo(n)));
b.eval(html.match(/var admBancoSel=null,ADM_BANCO_LINHAS=25;/)[0]);
const bd = b.document;
bd.body.innerHTML = b.eval('admProvasListHTML()');
const linhas = [...bd.querySelectorAll('tr[data-adm-bq-sel]')];
ok(linhas.length === 25, '🧨 sem filtro, a tabela já mostra o banco (25 por página): ' + linhas.length);
ok(linhas[0].getAttribute('data-adm-bq-sel') === '59' && linhas[0].classList.contains('on') && bd.querySelector('[data-card="59"]'), '🧨 mais novas primeiro, e a primeira linha já abre ao lado');
ok(/1–25 de 60/.test(bd.body.textContent) && bd.getElementById('adm-bq-next'), 'rodapé com a contagem e as setas de página');
const sit = (i) => b.eval('admBqSituacao(provasDB[' + i + '])');
ok(/anulada/.test(sit(3)) && /sem comentário/.test(sit(4)) && /caso discursivo/.test(sit(5)) && /imagem/.test(sit(6)) && /completa/.test(sit(8)), 'situação: anulada, sem comentário, caso discursivo, imagem, completa');
b.eval("admBancoCode='paget';admBancoPage=0");
bd.body.innerHTML = b.eval('admProvasListHTML()');
ok(bd.querySelectorAll('tr[data-adm-bq-sel]').length === 1 && bd.querySelector('[data-card="7"]'), '🧨 a busca acha também por trecho do enunciado');
b.eval("admBancoCode='q-1';admBancoSel=12");
bd.body.innerHTML = b.eval('admProvasListHTML()');
ok(bd.querySelector('tr.on').getAttribute('data-adm-bq-sel') === '12' && bd.querySelector('[data-card="12"]'), 'a questão escolhida continua aberta ao lado');
b.eval("admBancoCode='nada-disso'");
ok(/Nenhuma questão encontrada/.test(b.eval('admProvasListHTML()')), 'busca sem resultado avisa');

// Questão do Dia (29/11/2026)
const st = corpo('admStoriesHTML');
ok(/var admStoriesView='fila';/.test(html), '🧨 a Questão do Dia abre na Fila');
// 04/12/2026: a aba virou "Pedir lote de questões" quando a geração saiu da API cobrada
// à parte e passou a ser um pedido ao Claude Code. O que o teste protege é o trio de botões
// no topo, na ordem; o nome do terceiro acompanha o que ele faz.
// 21/12/2026: no celular o terceiro diz só "Pedir lote" (5º argumento), com o nome inteiro no aria-label.
ok(/acao\('aluno','eye','Como o aluno vê'\)\+acao\('manual','edit','Nova questão'\)\+acao\('lote','spark','Pedir lote de questões',true,'Pedir lote'\)/.test(st), 'Como o aluno vê, Nova questão e Pedir lote de questões no topo');
ok(/aba\('fila','Fila',q\.length\)\+aba\('postados','Postadas',nPosted\)/.test(st), 'abas Fila e Postadas, com as contagens');
ok(/<div class="ig-fila-card ig-fila-linha" data-ig-idx="'\+idx\+'">/.test(st) && /<span class="ig-drag" data-ig-drag="'\+idx\+'"/.test(st), '🧨 a linha da fila mantém o que o arrastar usa (.ig-fila-card, data-ig-idx, .ig-drag)');
['data-ig-load', 'data-ig-dlq', 'data-ig-toggle', 'data-ig-del'].forEach((k) => ok(new RegExp('class="ig-ic-btn[^"]*" ' + k + '="\'\\+idx\\+\'" title="[^"]+" aria-label="[^"]+"').test(st), 'botão de ícone com nome acessível: ' + k));
// 21/12/2026 (professor: "não precisa aparecer de cara a visualização da questão do dia como o aluno vê"): o destaque
// deixou de mostrar a arte do story e passou a mostrar a próxima da fila por inteiro (scripts/test-qotd-painel-texto.js).
ok(/\+igProxQuestaoHTML\(prox\)/.test(st) && !/storyArte\.url/.test(st), 'o destaque mostra a próxima da fila por inteiro, sem a arte do story');
const d3 = new JSDOM('<!doctype html><body><button class="adm-seg-it on" data-stview="fila"></button><button class="adm-seg-it" data-stview="postados"></button><button class="btn btn-primary adm-st-acao" data-stview="lote" aria-pressed="false"></button>'
  + ['lote', 'manual', 'fila', 'postados', 'aluno', 'promo'].map((v) => '<div id="stview-' + v + '"></div>').join('') + '</body>', { runScripts: 'outside-only', virtualConsole: vc });
d3.window.eval('var admStoriesView="fila";function renderAdmQotdAluno(){}');
d3.window.eval(corpo('stShowView'));
d3.window.eval('stShowView("lote")');
const dd = d3.window.document;
ok(dd.getElementById('stview-lote').style.display === 'block' && dd.getElementById('stview-fila').style.display === 'none', 'Gerar lote troca o conteúdo');
ok(!dd.querySelector('.adm-seg-it.on') && dd.querySelector('.adm-st-acao').getAttribute('aria-pressed') === 'true' && dd.querySelector('.adm-st-acao').classList.contains('btn-primary'), 'o botão do topo fica marcado sem perder a cor; nenhuma aba acesa');
d3.window.eval('stShowView("postados")');
ok(dd.querySelector('[data-stview="postados"]').classList.contains('on') && dd.querySelector('.adm-st-acao').getAttribute('aria-pressed') === 'false', 'tocar em Postadas acende a aba');

// Diretrizes e Resumos (29/11/2026)
const rf = corpo('admRefSecHTML');
// 08/12/2026: o caminho virou "Áreas › <área> › <aba>", igual ao do aluno.
ok(/'<div class="adm-crumb"><button type="button" data-admref-back>Áreas<\/button>'\+_ch\+'<button type="button" data-admref-tback>'\+esc\(rotuloSubesp\(admRefSub\)\)/.test(rf), '🧨 o caminho no topo volta para a lista (data-admref-back) e para os temas (data-admref-tback)');
ok(!/<button class="dir-back" data-admref-tback>/.test(rf), 'o botão "← voltar" antigo saiu (só um data-admref-tback na tela: o bind usa querySelector)');
ok(/var fmts=\[\['resumo','Resumo','doc'\],\['flash','Flashcards','cards',_nFc\],\['mapa','Mapa mental','map'\]\];/.test(rf) && /class="adm-seg-it'\+\(fmtAtivo===f\[0\]\?' on':''\)\+'" data-admref-fmt="'/.test(rf), 'abas sem emoji, com ícone e contagem, e o mesmo data-admref-fmt');
ok(/if\(list\.length===1&&fmtAtivo==='resumo'&&admRefInline===null\)\{/.test(rf), 'a coluna ao lado só entra com um capítulo, em texto e fora do editor');
const d4 = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', virtualConsole: vc });
d4.window.eval(corpo('admRefTitulos'));
ok(JSON.stringify(d4.window.eval('admRefTitulos("## Um\\ntexto\\n### Dois **forte**\\n#### fora\\n# Título\\n## Três")')) === JSON.stringify(['Um', 'Dois forte', 'Três']), 'o sumário lista os títulos ## e ### (sem marcação), na ordem');
ok(/data-admref-tema="'\+esc\(ant\)\+'"/.test(corpo('admRefRailHTML')) && /data-admref-tema="'\+esc\(prox\)\+'"/.test(corpo('admRefRailHTML')), 'capítulo anterior e seguinte abrem pelo mesmo data-admref-tema da grade');
ok(/main\.querySelectorAll\('\[data-adm-toc\]'\)/.test(html) && /\.adm-ref-main \.dir-texto h2, \.adm-ref-main \.dir-texto h3/.test(html), 'tocar no sumário rola até o título');

// Desempenho por subespecialidade: rótulos antigos do `perf` somados no nome atual (30/11/2026: "Básica" e
// "Endocrinologia Básica" apareciam em duas linhas); rótulo sem subespecialidade vira nota, não barra.
const d5 = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', virtualConsole: vc });
d5.window.eval(html.match(/var AREA_CANON=\{[^}]*\};/)[0] + html.match(/var DIR_SUBS=\[[^\]]*\];/)[0] + corpo('canonSub') + corpo('admPerfCanon'));
const pj = d5.window.eval('JSON.stringify(admPerfCanon([{area:"Básica",total:17,correct:9},{area:"Endocrinologia Básica",total:15,correct:11},{area:"Endocrinologia",total:16,correct:14},{area:"Endocrinologia Esportiva",total:4,correct:2},{area:"Diabetes",total:10,correct:7}]))');
ok(pj === JSON.stringify({ lista: [{ area: 'Endocrinologia Básica', total: 32, correct: 20 }, { area: 'Endocrinologia do Esporte', total: 4, correct: 2 }, { area: 'Diabetes', total: 10, correct: 7 }], fora: 16 }), '🧨 desempenho: "Básica" soma em Endocrinologia Básica e "Endocrinologia" (sem subespecialidade) sai das barras: ' + pj);
ok(/var perfJunto=admPerfCanon\(/.test(corpo('admAnalyticsHTML')) && /perfJunto\.fora\?/.test(corpo('admAnalyticsHTML')), 'o Analytics usa a soma canonizada e avisa das respostas fora das barras');

// 2ª leva (30/11/2026; professor: "Melhorar layout, deixar mais bonito, moderno e funcional"): Estudantes, Enquete,
// Podcasts, Cursos, Mapas mentais e Mural no formato novo.
const est = corpo('admEstudantesHTML') + corpo('admEstRowsHTML') + corpo('admAcompanharHTML') + corpo('admEstCardHTML');
ok(/var ADM_EST_POR=10;/.test(html), 'Estudantes: 10 por página (professor, 12/12/2026)');
ok(/admCabHTML\('Gestão','Estudantes'/.test(est) && /data-adm-est-f="'\+a\[0\]\+'"/.test(est) && /ADM_EST_POR/.test(est) && /data-adm-est-pag="1"/.test(est), '🧨 Estudantes: cabeçalho novo, abas que filtram e 25 por página');
ok(/'<div class="adm-pc" id="adm-acomp">'\+admAcompanharHTML\(\)\+'<\/div>'/.test(html) && /data-adm-est-ver="'\+k\+'"/.test(est) && /admContaRevisaoHTML\(\)/.test(est), '🧨 alertas no FIM da tela (pedido de 24/08), em três cartões com "Ver nomes", e a conta de revisão recolhida');
const d6 = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', virtualConsole: vc });
d6.window.eval(corpo('admEstGrupos') + corpo('admQuandoTxt'));
const gr = d6.window.eval('JSON.stringify((function(g){return [g.todos.length,g.assin.length,g.deg.length,g.sem.length,g.cort.length];})(admEstGrupos([{plano:"Gold",last_sign_in_at:"x"},{plano:"Standard"},{plano:"Cortesia",last_sign_in_at:"x"},{plano:"Degustação",last_sign_in_at:"x"}])))');
ok(gr === '[4,2,1,1,1]', 'abas: assinantes = Gold e Standard; cortesia à parte; sem 1º acesso = sem login: ' + gr);
ok(d6.window.eval('admQuandoTxt(new Date().toISOString())') === 'hoje' && d6.window.eval('admQuandoTxt(new Date(Date.now()-864e5).toISOString())') === 'ontem', 'último acesso em palavras');
const cme = corpo('admCmeHTML');
ok(/O que gravar a seguir/.test(cme) && /a\.curso===EMC_SLUG/.test(cme) && /adm-cme-n/.test(cme), '🧨 Enquete: ranking numerado e "O que gravar a seguir" (sem aula na EMC)');
const pod = corpo('admConteudoHTML');
// 30/11/2026 (tarde; professor: "Deixe esse layout do podcast também igual no painel do professor"): os cards do aluno.
ok(/id="adm-pod-busca"/.test(pod) && /'Sem subespecialidade \('\+semSub\+'\)'/.test(pod) && /podCardHTML\(p,true\)/.test(pod) && /var POR=admPodPor/.test(pod), '🧨 Podcasts: busca, "Sem subespecialidade" na caixa, os cards do aluno e 6/12/24 por página');
ok(/if\(abre&&pl&&!pl\.innerHTML&&p\)\{pl\.innerHTML=podcastPlayerHTML\(p\);/.test(html) && /pr\.catch\(function\(\)\{\}\)/.test(html), 'o player só é montado ao abrir o episódio (e a recusa de tocar sozinho não vira erro)');
// 08/12/2026: o mapa de rótulos saiu da função e virou a tabela SUBESP_ROTULO, única em toda a
// plataforma (Áreas, Flashcards, Mapas mentais, Questões, Mural e Analytics).
ok(/'Dislipidemia':'Lípides'/.test(html) && /'Endocrinologia Pediátrica':'Endocrinologia pediátrica'/.test(html)
  && /return SUBESP_ROTULO\[v\]\|\|v;/.test(corpo('rotuloSubesp')), '"Dislipidemia" aparece como Lípides, numa tabela só');
const cur = corpo('admCursosHTML');
ok(/class="card adm-curso-card"/.test(cur) && /data-adm-curso-add="'\+esc\(cc\.slug\)\+'"/.test(cur) && /Sem aulas ainda/.test(cur) && /verHTML=_cursosNums\+verHTML;/.test(cur), '🧨 Cursos: cartões com pacote, ativo, capítulos e resumo; "+ Aula"; "Sem aulas ainda"');
ok(/'<div class="dir-sub-grid resu-grade">'\+_ms\.map/.test(corpo('admMapasHTML')), 'Mapas mentais do professor na grade dos Resumos');
// 3 desde 30/11/2026: a página do artigo (formato novo do Mural) usa o mesmo cabeçalho.
ok((html.match(/admCabHTML\('','Mural de artigos'/g) || []).length >= 2 && !/admCabHTML\('Comunicação'/.test(html), 'Mural: cabeçalho novo nas duas definições, sem o rótulo "Comunicação" (professor, 13/12/2026)');
ok(/\(crumb\?'<div class="adm-crumb">'\+crumb\+'<\/div>':''\)/.test(html), 'cabeçalho sem rótulo não deixa a linha vazia');

if (falhas.length) {
  console.error('test-painel-telas-novas: ' + falhas.length + ' falha(s)');
  falhas.forEach((f) => console.error(' - ' + f));
  process.exit(1);
}
console.log('test-painel-telas-novas: ok');
