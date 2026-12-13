// Interface do formato novo do Mural (30/11/2026; prévias v2–v4 aprovadas pelo professor).
// Confere no index.html o que o professor pediu e que é fácil perder numa refatoração:
// os cinco tópicos técnicos na ordem, a metodologia compacta com "ver completa" no celular,
// texto justificado, as 4 caixas de filtro no celular com select de 16px (sem zoom no iPhone),
// a página que nunca é pedida para comunicado e a leitura dos cards fora do payload.
'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };
const i = html.indexOf('MURAL NO FORMATO NOVO (30/11/2026)');
const js = html.slice(html.indexOf('var muralCards={}'), html.indexOf("var __bindAdmSecMuralNovo=bindAdmSec;"));
ok(i > 0 && js.length > 2000, 'bloco do formato novo presente');
const pos = ['Introdução', 'Metodologia', 'Resultados', 'Discussão', 'Conclusão'].map((t, k) => js.indexOf("muralSecHTML(" + (k + 1) + ",'" + t + "'"));
ok(pos.every((p) => p > 0) && pos.every((p, k) => k === 0 || p > pos[k - 1]), 'cinco tópicos técnicos, numerados e na ordem (Introdução → Conclusão)');
ok(!/Por que este estudo|Como foi feito|O que encontraram/.test(js), 'sem os tópicos antigos ("Por que este estudo"...)');
ok(/class="mv-met-box" data-mural-met/.test(js) && /Ver a metodologia completa/.test(js) && /function muralMetAbrir/.test(js), 'metodologia compacta + tela cheia no celular');
ok(/\.mv-met-box\{position:relative;max-height:17rem/.test(html), 'metodologia recolhida no celular');
ok(/\.mv-sec p,\.mv-sec li,\.mv-met dd,\.mv-frase,[^{]*\{text-align:justify/.test(html), 'texto justificado (computador e celular)');
ok(/\.mv-sel select\{[^}]*font-size:16px/.test(html) && /\.mv-chip-sel select\{[^}]*font-size:16px/.test(html), 'selects de filtro com 16px (iPhone não dá zoom)');
ok(/\.mv-busca input\{font-size:16px\}/.test(html), 'busca com 16px no celular');
ok(/muralSelCelHTML\('Área','f'/.test(js) && /muralSelCelHTML\('Tipo','t'/.test(js) && /muralSelCelHTML\('Periódico','p'/.test(js) && /muralSelCelHTML\('Ordenar','s'/.test(js), 'celular: 4 caixas (Área, Tipo, Periódico, Ordenar)');
// Professor, 30/11/2026 (print do Mural no computador): "deixa os filtros de modo semelhante como aparece no iPhone"
// e, na faixa do Comunicado/Breaking News, "a legenda embaixo não precisa aparecer ... só aparecer após clicar".
const grade = js.slice(js.indexOf('function muralGradeHTML('), js.indexOf('function muralGradeBind('));
ok(grade.length > 500 && !/class="mv-chip/.test(grade) && !/data-mv-sub=/.test(grade) && /'<div class="mv-filtros">'\+busca\+cel\+'<\/div>'/.test(grade), 'computador: as mesmas 4 caixas do celular (sem as pílulas Todos/Diabetes/.../Mais áreas)');
ok(/\n\.mv-filtros-cel\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/.test(html) && !/\n\.mv-filtros-cel\{display:none\}/.test(html), 'caixas visíveis no computador (4 colunas) e 2×2 no celular');
const faixa = grade.slice(grade.indexOf("faixa='<div class=\"mv-destaque\""), grade.indexOf('var filtrosAtivos'));
ok(faixa.length > 50 && /<b>'\+esc\(muralTitulo\(destaque\)/.test(faixa) && !/muralResumoCurto/.test(faixa) && /data-mural-abrir=/.test(faixa), 'faixa do Comunicado/Breaking News só com o título; o texto abre no clique');
// Total igual nos dois painéis (professor, 30/11/2026: "2.129 artigos" no dele × "247" no do aluno): o aluno usa o total
// do servidor (acervo_totais.mural, mesma conta do painel do professor), nunca só o que já chegou ao aparelho.
ok(/if\(!admin\)\{try\{var _mt=Number\(acervoTotais&&acervoTotais\.mural\)-semCard\.length;if\(isFinite\(_mt\)&&_mt>total\)total=_mt;\}catch\(e\)\{\}\}/.test(grade), 'aluno: total do Mural vem do servidor (o mesmo do painel do professor), sem os artigos ainda sem infográfico');
const sqlMural = require('fs').readFileSync(require('path').join(__dirname, '..', 'supabase', 'mural-total-no-acervo.sql'), 'utf8');
ok(/'mural',\s+coalesce\(\(select n from mural\), 0\)/.test(sqlMural) && /ocultos as materialized/.test(sqlMural) && !/where not \(coalesce\(g\.p->'radar_hidden'/.test(sqlMural), 'SQL: total do Mural com os ocultos lidos uma vez (a 1ª versão relia o payload por item e passou de 60 s)');
// 🧨 TERCEIRA VOLTA desta regra (07/12/2026, à tarde): a linha pareia de novo (`stretch`), mas agora com
// tetos no recolhido, e a sobra de altura fica ENTRE o conteúdo e a conclusão — nunca no meio do card.
// Em 30/11 era stretch com altura fixa no corpo; de manhã virou start (cada card com a sua altura).
ok(/\n\.mv-grade\{align-items:stretch\}/.test(html) && /\n\.mv-card>\.mv-pe\{margin-top:auto\}/.test(html)
  && /\.mv-card\.mv-fechado \.mv3>\.mv3-conc\{margin-top:auto\}/.test(html)
  && /\.mv3-card\{gap:\.6rem;align-self:stretch;display:flex;flex-direction:column\}/.test(html),
  '🧨 altura pareada na linha, conclusão e rodapé embaixo (professor, 07/12 à tarde)');
ok(/if\(v\.tipo==='esquema'\)return '<div class="mv-esq">'/.test(js) && /v\.tipo==='barras'\|\|v\.tipo==='esquema'/.test(js), 'esquema desenhado no card e no topo da página do artigo');
// Professor, 30/11/2026: "só permite subir para o site aqueles que já estão prontos" → sem o aviso "Infográfico em preparo";
// o aviso que ocupa o espaço fica só no artigo de antes do formato novo (ver test-mural-faixa-e-card-pronto.js).
ok(/<div class="mv-prep">/.test(js) && !/Infográfico em preparo/.test(js) && /\n\.mv-prep\{flex:1 1 auto/.test(html), 'card antigo sem infográfico não fica vazio (aviso que ocupa o espaço); nenhum "Infográfico em preparo"');
// Professor, 30/11/2026 (print): Breaking News só na faixa do topo; na grade, só com o filtro Tipo = Breaking News.
// 07/12/2026: o filtro passou a usar o NOME do tipo (o mesmo da etiqueta), não mais o tipo cru do aviso.
ok(/var soNews=e\.t==='Breaking News';/.test(grade) && /var tp=muralTipoNome\(a\);\s*return \(soNews\|\|tp!=='Breaking News'\)&&\(!comFaixa\|\|tp!=='Comunicado'\)&&\(admin\|\|e\.t\|\|a!==destaque\)&&/.test(grade), 'Breaking News fora da grade (só a mais recente na faixa); com o filtro Tipo = Breaking News, todas em cards');
// Professor, 30/11/2026 (prints das listas abertas): "Reduza um pouco mais a fonte" → 13px no computador; o celular segue com 16px.
ok(/\n@media \(hover:hover\) and \(pointer:fine\)\{\.mv-sel select\{font-size:13px\}\}/.test(html), 'lista aberta dos filtros com fonte menor no computador (13px)');
// Professor, 30/11/2026 (print): "A ideia é que todos eles têm o mesmo formato e o mesmo tamanho" → faixas de altura fixa.
ok(/\n\.mv-card h3\{display:-webkit-box;-webkit-line-clamp:3;[^}]*height:4\.05em/.test(html) && /\n\.mv-corpo\{height:24rem;/.test(html) && /\n\.mv-corpo>\.mv-frase\{[^}]*-webkit-line-clamp:4/.test(html) && /\n\.mv-vis\{flex:1 1 0!important/.test(html), 'card de tamanho fixo: título em 3 linhas, corpo de altura fixa, frase em 4 linhas, infográfico no espaço que sobra');
// 13/12/2026: no carrossel, o corpo leva o min-height da página aberta (guardado em muralCarPg) ao redesenhar.
ok(/<div class="mv-corpo'\+\(v3\?' mv-corpo3':''\)\+'"'\+\(idc\?' id="'\+esc\(idc\)\+'"':''\)\+\(\(carK&&carSt&&carSt\.h\)\?' style="min-height:'\+carSt\.h\+'px"':''\)\+'>'\+img\+corpo\+'<\/div>/.test(js) && /'<div class="mv-vis">'\+vis\+'<\/div>'/.test(js), 'card com corpo e quadro do infográfico');
// 04/12/2026: o esquema deixou de ser lista numerada e virou grade de blocos (o 1,2,3,4 não tem sentido num
// conjunto paralelo). O clamp passa para o texto do bloco; o que não pode voltar é a numeração.
ok(/\n\.mv-vis \.mv-esq-t span\{display:-webkit-box/.test(html) && !/mv-esq-n/.test(html) && !/mv-esq li/.test(html),
  'clamp do esquema no texto do bloco, e a grade sem numeração');
ok(/\n\.mv-card>\.mv-acoes\{display:grid;grid-template-columns:1fr 1fr\}/.test(html), 'botões do professor em 2×2 (mesma altura em todo card)');
// Professor, 30/11/2026: relato de caso aparecia como "Estudo Original"; "inserir filtro 'Relato de caso/Série de casos'".
ok(/'Relato de Caso','Evento','Breaking News'\]/.test(html) && /return'Relato de Caso';/.test(html) && /t==='Relato de Caso'\?'Relato de caso\/Série de casos':t/.test(js) && /tipo='Série de Casos'/.test(js), 'tipo Relato de Caso (título/"Tipo de estudo") e filtro "Relato de caso/Série de casos"');
// 07/12/2026: de 9 para 6, e a paginação numerada passou a ser a única (sem "Carregar artigos mais antigos").
ok(/MURAL_PER_PAGE=6;/.test(js), '6 artigos por página, só com paginação numerada');
ok(/admMuralSecHTML=function\(\)\{[\s\S]*?muralGradeHTML\(true\)/.test(js) && /initMural=function\(\)\{[\s\S]*?muralGradeHTML\(false\)/.test(js), 'a mesma grade no painel do aluno e no do professor');
ok(/function muralPodeGerar\(a\)\{return !!\(a&&a\.sourceId&&!muralEhComunicado\(a\)/.test(js), 'página completa nunca é pedida para comunicado/Breaking News');
ok(/rpc\('endodirect_mural_artigos_cards'/.test(js) && /rpc\('endodirect_mural_artigo'/.test(js), 'card e página vêm das RPCs (fora do payload)');
ok(/action:'artigo_sob_demanda'/.test(js) && /n>22/.test(js), 'artigo antigo: pedido sob demanda com espera limitada');
ok(/Página feita a partir do resumo publicado/.test(js) && /Página feita a partir do texto completo/.test(js), 'a página diz se veio do texto completo ou do resumo');
// Professor, 30/11/2026: "em cada card de artigo, a ideia é não ter nada descritivo [...] Os principais resultados [...] em
// formato de infográfico" — no card não entram frase, desenho do estudo, limitação nem conclusão; ficam na página.
ok(!/<b>Limitação:<\/b>/.test(js) && !/Cautela:/.test(js) && /<h3>Limitações<\/h3>/.test(js), 'card sem limitação (ela fica na página do artigo)');
{ const cardFn = js.slice(js.indexOf('muralNoticeCardHTML=function(a,admin){'), js.indexOf('// ---- página do artigo ----'));
  // 06/12/2026: o card passou ao protótipo. O card ANTIGO (sem `resultado`) segue nas etapas de 30/11; o card novo
  // tem etiqueta do tipo de estudo, data do PubMed e rodapé com as bolinhas do nível, e continua sem frase nem nota.
  ok(/bl\('obj','Objetivo'/.test(cardFn) && /bl\('desf',esc\(c\.desfecho_rotulo\|\|'Desfecho primário'\)/.test(cardFn) && /bl\('res',/.test(cardFn) && /bl\('conc','Conclusão'/.test(cardFn)
    && !/mv-cautela|c\.nota|c\.frase/.test(cardFn)
    && /var v3=muralCardV3\(c\),tm=v3\?muralTipoMeta\(a,c\):null;/.test(cardFn)
    && /etqTipo=v3\?\('<span class="tag mv-tipo '\+tm\.cls/.test(cardFn) && /dataTx=v3\?muralDataPub\(a\)/.test(cardFn)
    && /muralNivelHTML\(tm\.nivel,tm\.rot,tm\.cert\)/.test(cardFn)
    && /var badge=v3\?muralResultadoBadge\(c\):'';/.test(cardFn) && /estNome\?'<div class="mv-est">'/.test(cardFn),
    'card: etapas no formato anterior; no card novo, tipo de estudo colorido, data do PubMed e nível em bolinhas, sem frase nem limitação'); }
// CARD DO PROTÓTIPO (06/12/2026). O bloco visual muda com o tipo: fluxograma do mecanismo no estudo básico, três
// números grandes no clínico e, sem os campos novos (os ~2.000 artigos já prontos), o quadro de Resultado de antes.
{ const v3 = js.slice(js.indexOf('function muralVisualCardHTML(a,c0){'), js.indexOf('muralNoticeCardHTML=function(a,admin){'));
  ok(v3.length > 2000
    && /var mec=muralMecanismoHTML\(c\.mecanismo\),mini=muralMiniHTML\(c\.mini\);/.test(v3) && /if\(mec\)return/.test(v3)
    // 07/12/2026 (regras finais): com tabela ou forest plot, os números grandes não entram — o card não repete a tabela.
    // 07/12/2026 (2ª revisão): artigo de revisão não leva caixas de número — o dado entra na frase do ponto.
    && /var blocos=\[\],gr=revisao\?'':muralGruposHTML\(c\.grupos\);/.test(v3) && /if\(gr&&!fo&&!tb\)blocos\.push\(gr\);/.test(v3)
    && /var tb=muralTabelaCardHTML\(c\.tabela,4\);/.test(v3) && /muralCondutasHTML\(c\.condutas\)/.test(v3)
    && /function muralVisualCardHTML\(a,c0\)\{\s*var c=muralSemPObj\(c0\);/.test(v3)
    && /muralForestHTML\(c\.forest\)/.test(v3)
    && /muralEscadaHTML\(c\.escada,3\)/.test(v3) && /muralBarrasZeroHTML\(r\.grafico/.test(v3)
    && /muralPraticaNumHTML\(c\.levar\|\|c\.pratica,3,0,muralLevarRot\(a,c\)\)/.test(v3) && /muralNaoMostrouHTML\(c\.nao_mostrou\)/.test(v3)
    && /class="mv2-res"><small>Resultado/.test(v3)
    && /class="mv3-conc"><span class="mv3-conc-tx"><b>Conclusão:<\/b>/.test(v3)  // 07/12: o corte de 3 linhas foi para o <span>
    && /g\.tipo==='sequencia'/.test(js) && /g\.tipo==='proporcao'/.test(js) && /var MV_ICO=\{/.test(js)
    && /if\(muralCardV3\(c\)\)\{[\s\S]{0,320}?corpo=muralCardV3HTML\(a,c,carPgs,carK\);/.test(js)
    && /function muralCardV3\(c\)\{\s*return !!\(c&&\(c\.resultado\|\|c\.pratica\|\|c\.grupos\|\|c\.forest\|\|c\.tabela\|\|c\.escada\|\|c\.mecanismo\|\|c\.conclusao_frase\)\);/.test(js),
    'card do protótipo: mecanismo em 2 linhas (básico), 3 números grandes (clínico), quadro de Resultado como reserva e faixa de conclusão'); }
// 🧨 Sem o campo novo, nada pode sumir: o tipo de estudo e o nível de evidência são DERIVADOS do que já existe.
{ const t = js.slice(js.indexOf('function muralTipoEstudo(a,c){'), js.indexOf('function muralTipoMeta('));
  ok(/if\(MV_TIPOS\[t\]\)return t;/.test(t) && /muralDisplayType\(a\)/.test(t) && /a&&a\.studyType/.test(t) && /c&&c\.pe/.test(t)
    // 07/12/2026: a etiqueta passou a usar os nomes do filtro ("Ensaio clínico", "Artigo de revisão"), cada tipo
    // com a cor da faixa do topo (`f`), e o subtipo foi para o rodapé (`sub`).
    && /preclinico:\{nome:'Pré-clínico',cls:'mvt-amb',f:'pre',nivel:1/.test(js) && /ecr:\{nome:'Ensaio clínico',cls:'mvt-ver',f:'ecr',nivel:4/.test(js)
    && /metanalise:\{nome:'Metanálise',cls:'mvt-rox',f:'met',nivel:5/.test(js) && /observacional:\{nome:'Observacional',cls:'mvt-azu',f:'rev',nivel:3/.test(js)
    && /revisao:\{nome:'Artigo de revisão'[^}]*sub:'revisão narrativa'/.test(js) && /sistematica:\{nome:'Artigo de revisão'[^}]*sub:'revisão sistemática'/.test(js),
    '🧨 tipo de estudo e nível de evidência derivados: o artigo antigo ganha etiqueta e bolinhas sem ser refeito'); }
// Data do PubMed, e não a hora em que o radar viu o artigo (professor, 06/12/2026: "Data 05/12, mas a publicação
// no PubMed é de 04/12").
{ const d = js.slice(js.indexOf('function muralDataPub(a){'), js.indexOf('function muralAnoDe('));
  ok(/a&&a\.publicationDate/.test(d) && /muralDataBR\(a&&a\.at\)/.test(d),
    '🧨 a data do card é a da publicação no PubMed; a hora do radar só serve de reserva'); }
ok(/muralNoticeCardHTML=function\(a,admin\)/.test(js) && /data-adm-artigo=/.test(js), 'card do professor com Gerar/Refazer página');
console.log(bad ? '\nFALHOU: ' + bad : '\n✓ Mural formato novo: cinco tópicos, metodologia compacta, justificado, filtros do celular, RPCs');
process.exit(bad ? 1 : 0);
