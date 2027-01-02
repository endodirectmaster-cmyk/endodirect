#!/usr/bin/env node
// MURAL NO FORMATO DOS PROTÓTIPOS APROVADOS (professor, 06/12/2026): "Refaça o card do MURAL DE ARTIGOS da
// plataforma (estado recolhido e completo)" e "Refaça também a PÁGINA DO ARTIGO do mural (a tela que abre ao
// clicar no card), seguindo o protótipo aprovado pelo Rodolpho".
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - um dos ~2.000 artigos JÁ PRONTOS (sem tipo_estudo, mecanismo, grupos, na_pratica) ficar sem etiqueta, sem
//    bolinhas ou com a página vazia — tudo que é novo tem de ter reserva no que já existe;
//  - a data voltar a ser a hora em que o radar viu o artigo, e não a publicação no PubMed;
//  - o texto da página voltar a ser justificado com hifenização ("de-gradação");
//  - no celular, a Ficha rápida subir para ANTES do título (foi o que aconteceu com `order:-1` na coluna inteira);
//  - "Relacionado na plataforma" mostrar link para o que não existe;
//  - a IA passar a ser obrigada a mandar os campos novos (todo artigo cairia em 'falhou').
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const lib = fs.readFileSync(path.join(raiz, 'lib', 'mural-artigo.js'), 'utf8');
let bad = 0;
const ok = (n, c, extra) => { if (!c) { bad++; console.log('  ✗ ' + n + (extra ? ' — ' + extra : '')); } };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) { ok('achei function ' + nome, false); return ''; }
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  return '';
}

// ── 1. O contrato de geração: os campos novos são OPCIONAIS ──────────────────
{
  const m = require(path.join(raiz, 'lib', 'mural-artigo.js'));
  ok('lib/mural-artigo exporta o que o teste precisa', typeof m === 'object');
  ok('🧨 os campos do protótipo são opcionais no normalizador (o card vale pelos campos de sempre)',
    /Object\.assign\(card, normCardV3\(c\), normCardV4\(c\)\);/.test(lib) && /const o = c \|\| \{\}, out = \{\};[\s\S]{0,200}if \(TIPOS_ESTUDO\.indexOf\(t\) >= 0\) out\.tipo_estudo = t;/.test(lib)
    && !/faltou\.push\('(tipo_estudo|mecanismo|na_pratica|conclusao_frase)'\)/.test(lib));
  // 07/12/2026: o fluxograma pré-clínico ("mecanismo"/"mini") saiu do prompt com o critério de inclusão — estudo de
  // célula, animal ou bancada não entra mais no Mural. O normalizador segue aceitando os campos nos cards antigos.
  ok('o prompt pede tipo de estudo, grupos, conclusão em uma frase, desenho, na prática e referência, e não pede mais o fluxograma pré-clínico',
    ['tipo_estudo:', '- grupos (', 'conclusao_frase:', '- desenho:', 'na_pratica:', 'referencia:'].every((x) => lib.indexOf(x) > 0)
    && lib.indexOf('- mecanismo (') < 0 && lib.indexOf('- mini (') < 0);
  ok('a página pede contexto em tópicos, desenho em 3 cartões, detalhe de bancada recolhido e resultados agrupados',
    ['- contexto:', '- desenho: EXATAMENTE 3 cartões', '- desenho_mais:', '- resultados.grupos:'].every((x) => lib.indexOf(x) > 0));
  ok('🧨 nível de evidência: revisão narrativa 2, sistemática 3, ECR 4, metanálise 5 (a régua final de 07/12/2026)',
    /NIVEL_EVIDENCIA = \{ preclinico: 1, caso: 1, revisao: 2, observacional: 3, sistematica: 3, ecr: 4, metanalise: 5, diretriz: 5 \}/.test(lib));
  ok('veredito de "Na prática" só nos três valores combinados',
    /const VEREDITOS = \['muda', 'reforca', 'sem_aplicacao'\];/.test(lib));
  // 07/12/2026: os modelos por tipo de estudo. Também TODOS opcionais.
  ok('🧨 os campos dos modelos de 07/12 também são opcionais (nenhum entra na conta do card válido)',
    /function normCardV4\(c\) \{\s*const o = c \|\| \{\}, out = \{\};/.test(lib)
    && !/out\.ok = [^\n]*(forest|escada|tabela|resultado_tipo)/.test(lib));
  ok('listas fechadas: resultado do ensaio, base da metanálise, certeza (GRADE) e veredito da escada',
    /const RESULTADOS_ECR = \['beneficio', 'sem_beneficio', 'nao_inferior', 'dano', 'extensao'\];/.test(lib)
    && /const BASES_META = \['ecr', 'observacional', 'rede'\];/.test(lib)
    && /const CERTEZAS = \['alta', 'moderada', 'baixa', 'muito_baixa'\];/.test(lib)
    && /const VEREDITOS_ESCADA = \['associacao', 'sem_associacao', 'sem_associacao_clara', 'sinal_fraco', 'incerto', 'beneficio', 'sem_efeito', 'dano', 'risco'\];/.test(lib));
  ok('o prompt pede os modelos novos e as regras do professor',
    ['- resultado_tipo (SÓ quando', '- estudo_nome:', '- chips:', '- metanalise_base (SÓ quando', '- certeza (SÓ em',
     '- forest (metanálise que compara', '- tabela (comparação entre', '- escada (revisão que COMPARA',
     '- levar (revisão SEM escada)', '- nao_mostrou (metanálise)', '- legenda:', '- fonte_numeros e seguimento',
     '- outros_desfechos e seguranca', '- heterogeneidade (metanálise', '- estudos_citados (revisão'].every((x) => lib.indexOf(x) > 0));
  ok('🧨 nada de "pontos percentuais" e nada de I² no texto da heterogeneidade',
    /nunca "pontos percentuais" ou "pp"/.test(lib) && /NUNCA escreva I² no texto/.test(lib));
  // Regras de texto do protótipo que o prompt tem de carregar.
  ok('regras de texto do protótipo no prompt (sigla explicada, sem AUC/HR/OR, "solicitar")',
    /NADA de sigla sem explicação/.test(lib) && /AUC, HR, OR, NNT/.test(lib) && /"Solicitar", nunca "pedir"/.test(lib));
}

// ── 2. Classificação e nível derivados, rodando o código de verdade ──────────
const ctxc = {
  esc: (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
  muralPlain: (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(),
  muralDisplayType: (a) => a.__disp || 'Estudo Original',
  muralDataBR: (v) => (v ? '31/12/2025' : ''),
  muralFonteDe: (a) => String(a.fonte || '')
};
vm.createContext(ctxc);
vm.runInContext([
  (html.match(/\nvar MV_TIPOS=\{[\s\S]*?\n\};/) || [''])[0],
    (html.match(/\nvar MV_TIPOS_AVISO=\{[\s\S]*?\n\};/) || [''])[0],
  (html.match(/\nvar MV_CERTEZA=\{[\s\S]*?\n\};/) || [''])[0],
  (html.match(/\nvar MV_RESULTADO=\{[\s\S]*?\n\};/) || [''])[0],
  corpo('muralCertezaChip'), corpo('muralResultadoBadge'),
  corpo('muralTipoEstudo'), corpo('muralTipoPeloTexto'), corpo('muralTipoMeta'), corpo('muralNivelHTML'), corpo('muralDataPub'), corpo('muralAnoDe'), corpo('muralRefCurta')
].join('\n'), ctxc);
const tipo = (a, c) => vm.runInContext('muralTipoEstudo(' + JSON.stringify(a) + ',' + JSON.stringify(c || null) + ')', ctxc);
ok('tipo_estudo do gerador manda', tipo({}, { tipo_estudo: 'metanalise' }) === 'metanalise');
ok('🧨 artigo antigo de bancada vira pré-clínico pelo studyType', tipo({ studyType: 'Estudo experimental em camundongos' }) === 'preclinico');
ok('🧨 coorte vira observacional', tipo({ studyType: 'Estudo de coorte' }) === 'observacional');
ok('ensaio randomizado vira ECR', tipo({ studyType: 'Ensaio clínico randomizado cruzado' }) === 'ecr');
ok('metanálise antes de revisão sistemática', tipo({ studyType: 'Revisão sistemática e metanálise' }) === 'metanalise');
ok('revisão sistemática sem metanálise', tipo({ studyType: 'Revisão sistemática' }) === 'sistematica');
ok('diretriz pelo tipo do Mural', tipo({ __disp: 'Diretriz' }) === 'diretriz');
ok('relato de caso pelo tipo do Mural', tipo({ __disp: 'Relato de Caso' }) === 'caso');
ok('revisão narrativa', tipo({ studyType: 'Revisão narrativa' }) === 'revisao');
ok('🧨 nada casa: observacional (nunca fica sem etiqueta)', tipo({ studyType: '' }) === 'observacional');
// 01/01/2027: o desenho escrito decide antes do rótulo do Mural ("Metanálise" reúne ali toda revisão sistemática) e do título.
[['Metanálise', 'Revisão sistemática', 'Revisão sistemática · 9 estudos', 'sistematica'],
  ['Metanálise', 'Revisão de escopo com análise de dados individuais', 'Revisão de escopo · 136 estudos', 'sistematica'],
  ['Metanálise', 'Revisão sistemática com meta-regressão', 'Revisão · 16 ensaios', 'metanalise'],
  ['Metanálise', 'Revisão sistemática', 'Metanálise · 16 ECR', 'metanalise'],
  ['Metanálise', '', '', 'metanalise'],
  ['Estudo Original', 'Coorte retrospectiva com emulação de ensaio clínico alvo', 'Coorte retrospectiva', 'observacional'],
  ['Estudo Original', 'Estudo de coorte prospectivo, aninhado em um ensaio clínico randomizado', 'Coorte prospectiva', 'observacional'],
  ['Ensaio Clínico', 'Análise post hoc agrupada de ensaios clínicos fase III', 'Análise post hoc de 3 ECRs', 'ecr'],
  ['Artigo de Revisão', 'Revisão narrativa (o tipo inferido como ensaio clínico randomizado não procede)', 'Revisão narrativa', 'revisao'],
  ['Artigo de Revisão', 'Revisão narrativa de documentos de sociedades', 'Revisão narrativa · 8 posicionamentos', 'revisao'],
  ['Diretriz', 'Orientação clínica (documento de posicionamento/consenso)', 'Orientação clínica', 'diretriz'],
  ['Ensaio Clínico', '', '', 'ecr']
].forEach(([disp, st, pe, esp]) => ok('etiqueta: ' + disp + ' + "' + st.slice(0, 60) + '" → ' + esp, tipo({ __disp: disp, studyType: st }, { pe }) === esp, tipo({ __disp: disp, studyType: st }, { pe })));
ok('título com "consensus" não faz de um ensaio uma diretriz', tipo({ __disp: 'Ensaio Clínico', studyType: 'Análise secundária de ensaio clínico randomizado', titulo: 'Agreement with the consensus guideline' }) === 'ecr');
const niv = (t) => vm.runInContext('muralTipoMeta({},{tipo_estudo:"' + t + '"}).nivel', ctxc);
const meta = (c) => JSON.parse(vm.runInContext('JSON.stringify(muralTipoMeta({},' + JSON.stringify(c) + '))', ctxc));
// 07/12/2026 (regras finais): metanálise de ECR vale 4 e só chega a 5 com certeza alta (GRADE).
ok('bolinhas: 1 pré-clínico, 3 observacional, 4 ECR, 4 metanálise de ensaios (5 só com certeza alta)',
  niv('preclinico') === 1 && niv('observacional') === 3 && niv('ecr') === 4 && niv('metanalise') === 4
  && meta({ tipo_estudo: 'metanalise', certeza: 'alta' }).nivel === 5);
// 🧨 07/12/2026: a metanálise diz de QUE estudos é feita, e as bolinhas passam a ser a CERTEZA (GRADE) da
// própria metanálise — "metanálise com certeza baixa = 2 bolinhas", não 5.
ok('🧨 metanálise de observacionais vale 3, não 5',
  meta({ tipo_estudo: 'metanalise', metanalise_base: 'observacional' }).nivel === 3);
ok('🧨 metanálise de ECR com certeza baixa vale 2 e o rodapé escreve a certeza',
  meta({ tipo_estudo: 'metanalise', certeza: 'baixa' }).nivel === 2
  && meta({ tipo_estudo: 'metanalise', certeza: 'baixa' }).rot === 'metanálise de ECR · certeza baixa'  // 07/12: subtipo abreviado no rodapé
  && meta({ tipo_estudo: 'metanalise', certeza: 'baixa' }).cert === true);
ok('metanálise em rede tem rótulo próprio',  // 07/12/2026: a etiqueta é "Metanálise"; o subtipo vai no rodapé
  meta({ tipo_estudo: 'metanalise', metanalise_base: 'rede' }).rot === 'metanálise em rede de ECR'
  && meta({ tipo_estudo: 'metanalise', metanalise_base: 'rede' }).nome === 'Metanálise');
ok('🧨 diretriz não entra na escala de evidência (nível 0, sem bolinhas)',
  niv('diretriz') === 0 && !/<i/.test(vm.runInContext('muralNivelHTML(0,"Diretriz")', ctxc)));
const selo = (v) => vm.runInContext('muralResultadoBadge(' + JSON.stringify({ resultado_tipo: v }) + ')', ctxc);
ok('etiqueta de resultado do ensaio clínico, com a cor de cada caso',
  /mvr-ben/.test(selo('beneficio')) && /mvr-sem/.test(selo('sem_beneficio')) && /mvr-ni/.test(selo('nao_inferior'))
  && /mvr-dano/.test(selo('dano')) && selo('') === '');
const bolas = vm.runInContext('muralNivelHTML(4,"ECR")', ctxc);
ok('o HTML das bolinhas tem 5, com 4 acesas e o nível escrito para quem lê por leitor de tela',
  // 07/12/2026 (regras finais): o rodapé escreve "Evidência" (ou "Certeza"); o leitor de tela ouve a frase inteira.
  (bolas.match(/<i/g) || []).length === 5 && (bolas.match(/class="on"/g) || []).length === 4 && /Nível de evidência 4 de 5/.test(bolas) && /<em>Evidência<\/em>/.test(bolas));
const dp = (a) => vm.runInContext('muralDataPub(' + JSON.stringify(a) + ')', ctxc);
ok('🧨 a data é a da publicação no PubMed', dp({ publicationDate: '04/12/2026', at: 1 }) === '04/12/2026');
ok('só mês e ano também valem', dp({ publicationDate: '12/2026' }) === '12/2026' && dp({ publicationDate: '2026' }) === '2026');
ok('sem data de publicação, a hora do radar serve de reserva', dp({ at: 1 }) === '31/12/2025');

// ── 2b. OS MODELOS DE CARD POR TIPO DE ESTUDO (protótipos de 07/12/2026) ──────
// 🧨 Os modos de quebrar isto em silêncio:
//  - barra de valor negativo desenhada para o mesmo lado da positiva (o card diz o contrário do artigo);
//  - tabela de condutas ou forest plot espremidos em 1/3 da grade, quebrando a palavra ao meio;
//  - a certeza (GRADE) sumir e a metanálise de certeza baixa aparecer com 5 bolinhas;
//  - o card do modelo novo cair no aviso "Página completa do artigo" por depender de `resultado`.
{
  const ctxm = {
    esc: ctxc.esc, muralPlain: ctxc.muralPlain, Math, String, Number, Array, Object, JSON,
    MV_CERTEZA: null
  };
  vm.createContext(ctxm);
  vm.runInContext([
    (html.match(/\nvar MV_CERTEZA=\{[\s\S]*?\n\};/) || [''])[0],
    (html.match(/\nvar MV_VERED_ESC=\{[\s\S]*?\n\};/) || [''])[0],
    (html.match(/\nvar MV_HETER=\{[^\n]*\};/) || [''])[0],
    corpo('muralCertezaChip'), corpo('muralEscalaZero'), corpo('muralBarraEstilo'), corpo('muralBarrasZeroHTML'),
    corpo('muralForestHTML'), corpo('muralTbSig'), corpo('muralTabelaCardHTML'), corpo('muralEscadaHTML'), corpo('muralPraticaNumHTML'),
    corpo('muralNaoMostrouHTML'), corpo('muralChipsHTML'), corpo('muralHeterogHTML'), corpo('muralEstudosCitadosHTML'),
    corpo('muralCardV3')
  ].join('\n'), ctxm);
  const rodar = (expr) => vm.runInContext(expr, ctxm);
  // Eixo no zero: escala linear sobre [menor, maior], o zero onde ele está.
  const e1 = JSON.parse(rodar('JSON.stringify((function(){var e=muralEscalaZero([{valor:-13.5},{valor:2.7}]);return [e.zero,e.pos(-13.5),e.pos(2.7),e.neg];})())'));
  ok('🧨 eixo no zero na posição real do zero (−13,5% e +2,7% → zero a 83%)',
    Math.round(e1[0]) === 83 && Math.round(e1[1]) === 0 && Math.round(e1[2]) === 100 && e1[3] === true);
  const e2 = JSON.parse(rodar('JSON.stringify((function(){var e=muralEscalaZero([{valor:-92},{valor:-23}]);return [e.zero,e.pos(-92)];})())'));
  ok('tudo negativo: o zero vai para a direita e as barras crescem para a esquerda',
    Math.round(e2[0]) === 100 && Math.round(e2[1]) === 0);
  ok('tudo positivo não vira eixo (segue o gráfico de barras de sempre)',
    rodar('muralBarrasZeroHTML({itens:[{valor:5,rotulo:"a",texto:"5"},{valor:9,rotulo:"b",texto:"9"}]},"")') === '');
  const bz = rodar('muralBarrasZeroHTML({itens:[{valor:-13.5,rotulo:"Semaglutida",texto:"−13,5%",destaque:true},{valor:2.7,rotulo:"Placebo",texto:"+2,7%"}]},"Variação do IMC")');
  ok('🧨 a barra negativa fica à ESQUERDA do zero e a positiva à direita',
    /--mv-z:83/.test(bz) && /mv-bz-neg[^"]*" style="left:0%/.test(bz) && /mv-bz-pos" style="left:83/.test(bz)
    && /Variação do IMC/.test(bz) && /−13,5%/.test(bz));
  // Forest plot: uma linha por terapia, IC em traço e a certeza na ponta.
  const fo = rodar('muralForestHTML({coluna:"Terapia",rotulo:"Redução",itens:[{rotulo:"Olpasirana",valor:-92,texto:"−92%",ic:[-95,-88],certeza:"baixa"},{rotulo:"Alirocumabe",valor:-23,texto:"−23%",certeza:"muito_baixa"}],nota:"n"})');
  ok('forest plot: linha por terapia, valor ao lado, IC 95% em traço e a certeza colorida',
    (fo.match(/mv-for-l/g) || []).length === 2 && /<u style="left:/.test(fo) && /mvz-baixa/.test(fo) && /mvz-mb/.test(fo) && /Certeza/.test(fo));
  ok('sem GRADE no artigo, a coluna de certeza some',
    !/Certeza/.test(rodar('muralForestHTML({itens:[{rotulo:"a",valor:-1,texto:"−1%"}]})')));
  // Tabela de condutas e tabela por desfecho.
  const tb = rodar('muralTabelaCardHTML({tipo:"condutas",colunas:["","Ablação","Cirurgia"],linhas:[{rotulo:"Vantagem",celulas:["menos complicações","retira o tumor"]}],nota:"Baixo risco = até 1 cm"})');
  ok('tabela de condutas: uma coluna por conduta, linha com rótulo e a nota do estadiamento',
    /mv-tb-cond/.test(tb) && /<th scope="row">Vantagem<\/th>/.test(tb) && /menos complicações/.test(tb) && /Baixo risco = até 1 cm/.test(tb));
  const td = rodar('muralTabelaCardHTML({colunas:["Desfecho","Efeito","Melhor","Certeza"],linhas:[{celulas:["Resistência à insulina","−1",{texto:"aeróbico",destaque:true},{certeza:"moderada"}]}]})');
  ok('tabela por desfecho: a melhor modalidade em etiqueta escura e a certeza colorida',
    /mv-tb-d">aeróbico/.test(td) && /mvz-mod/.test(td));
  // Escada de evidência e "o que levar para a prática".
  const es = rodar('muralEscadaHTML([{nivel:"Roedores",achado:"Hiperplasia de células C",veredito:"associacao"},{nivel:"Coortes",achado:"Sem associação clara",veredito:"sem_associacao_clara"}])');
  ok('escada de evidência: nível, achado em frase completa e veredito colorido',
    /mve-incerto/.test(es) && /Hiperplasia de células C/.test(es) && /Sem associação clara/.test(es));
  // 🧨 A COR SEGUE O SENTIDO DO ACHADO (professor, 07/12/2026): vermelho só em risco ou dano; "sem associação"
  // e "sem efeito" são nulos (cinza); "associação", sozinha, não diz a direção, então fica em âmbar.
  { const sent = rodar('muralEscadaHTML([{nivel:"Ensaios",achado:"Menos eventos",veredito:"beneficio"},'
      + '{nivel:"Coortes",achado:"Nada",veredito:"sem_associacao"},{nivel:"Registro",achado:"Mais fraturas",veredito:"dano"}])');
    ok('🧨 veredito: verde no benefício, cinza no nulo, vermelho só no dano',
      /mve-bom">Benefício/.test(sent) && /mve-nulo">Sem associação/.test(sent) && /mve-risco">Dano/.test(sent)
      && !/mve-risco">Associação/.test(sent)); }
  // Vocabulário do ensaio clínico ao lado do observacional (mesma escada, palavras diferentes).
  ok('veredito do ensaio clínico fala em efeito, não em associação',
    /Sem efeito/.test(rodar('muralEscadaHTML([{nivel:"ECR",achado:"Nada",veredito:"sem_efeito"}])')));
  const pr = rodar('muralPraticaNumHTML([{rotulo:"Maior benefício",texto:"sensor contínuo de glicose."},{rotulo:"Barreiras",texto:"preparo da família."}])');
  // 07/12/2026: o professor trocou o rótulo por "Pontos principais".
  ok('"Pontos principais": itens numerados com rótulo em negrito e frase completa',
    /Pontos principais/.test(pr) && (pr.match(/<li>/g) || []).length === 2 && /<span>Maior benefício:<\/span> sensor/.test(pr));
  ok('faixa vermelha do que a metanálise não mostrou', /mv-nao/.test(rodar('muralNaoMostrouHTML("nenhum ensaio mostrou redução de eventos")'))
    && rodar('muralNaoMostrouHTML("")') === '');
  ok('régua da concordância entre os estudos, sem I² no texto',
    /mv-het-r/.test(rodar('muralHeterogHTML({nivel:"alta",texto:"resultados diferentes conforme a dose"})'))
    && !/I²|I2/.test(rodar('muralHeterogHTML({nivel:"alta",texto:"resultados diferentes conforme a dose"})')));
  // 🧨 O card do modelo novo não pode depender de `resultado`.
  ok('🧨 card novo reconhecido por QUALQUER bloco do protótipo (forest, tabela, escada, grupos)',
    rodar('[muralCardV3({forest:{}}),muralCardV3({tabela:{}}),muralCardV3({escada:[]}),muralCardV3({grupos:[]}),muralCardV3({}),muralCardV3(null)].join(",")')
    === 'true,true,true,true,false,false');
}

// ── 3. A página de verdade, no navegador ─────────────────────────────────────
{
  const vc = new VirtualConsole();
  const dom = new JSDOM('<!doctype html><html><body><div id="alvo"></div></body></html>', { virtualConsole: vc });
  const ctx = vm.createContext({
    window: dom.window, document: dom.window.document, Date, Math, JSON, String, Number, Array, Object, RegExp, console,
    esc: ctxc.esc, muralPlain: ctxc.muralPlain, muralDisplayType: () => 'Estudo Original',
    muralDataBR: ctxc.muralDataBR, muralFonteDe: ctxc.muralFonteDe,
    muralSubspecialty: (a) => a.subespecialidade || '', muralSubMeta: () => ({ tag: 'tag-sub-obesidade' }),
    muralTitulo: (a) => a.titulo_pt || a.titulo || '', safeHttpUrl: (u) => u,
    muralMdBold: (t) => String(t || ''), muralLista: (l) => (l && l.length ? '<ul>' + l.map((t) => '<li>' + t + '</li>').join('') + '</ul>' : ''),
    muralGraficoV2HTML: (g) => (g ? '<div class="mv-barras">grafico</div>' : ''),
    muralCards: {}, diretrizes: [], provasDB: []
  });
  vm.runInContext([
    (html.match(/\nvar MV_TIPOS=\{[\s\S]*?\n\};/) || [''])[0],
    (html.match(/\nvar MV_TIPOS_AVISO=\{[\s\S]*?\n\};/) || [''])[0],
    (html.match(/\nvar MV_CERTEZA=\{[\s\S]*?\n\};/) || [''])[0],
    (html.match(/\nvar MV_VEREDITO=\{[^\n]*\};/) || [''])[0],
    corpo('muralTipoEstudo'), corpo('muralTipoPeloTexto'), corpo('muralTipoMeta'), corpo('muralNivelHTML'), corpo('muralDataPub'), corpo('muralAnoDe'),
    corpo('muralRefCurta'), corpo('muralDoiDe'), corpo('muralNaPratica'), corpo('muralMecanismoHTML'), corpo('muralMiniHTML'),
    corpo('muralGruposHTML'), corpo('muralRelacionadosHTML'), corpo('muralAmostra'), corpo('muralGrafTitulo'), corpo('muralGrafTituloHTML'), corpo('muralFichaHTML'), corpo('muralPagina3HTML')
  ].join('\n'), ctx);
  const ART = { sourceId: 'pubmed:1', pmid: '1', fonte: 'Metabolism', subespecialidade: 'Obesidade',
    titulo: 'Original title', titulo_pt: 'Título em português', publicationDate: '04/12/2026', at: 1,
    link: 'https://doi.org/10.1016/j.metabol.2026.156866' };
  const CARD = { tipo_estudo: 'preclinico', titulo_card: 'Estabilizar a GPX4 protege o fígado?',
    mecanismo: { sem: { rotulo: 'Sem a intervenção', passos: ['etanol', '↓ GPX4', 'ferroptose'] }, com: { rotulo: 'Com o DP', passos: ['+ DP', 'GPX4 preservada', '↓ lesão'] } },
    mini: [{ rotulo: 'Modelo', texto: 'camundongos' }, { rotulo: 'Intervenção', texto: 'DP 20 mg/kg' }, { rotulo: 'Humanos', texto: 'sem dados' }],
    na_pratica: { veredito: 'sem_aplicacao', texto: 'Não muda a conduta hoje.' }, referencia: 'Wang Y, et al. Metabolism. 2026;165:156866.' };
  const PAG = { base: 'texto_integral', card: CARD, pagina: {
    contexto: ['contexto 1', 'contexto 2', 'a pergunta do estudo'],
    desenho: [{ rotulo: 'Modelo', texto: 'm' }, { rotulo: 'Intervenção × comparação', texto: 'i' }, { rotulo: 'Desfechos', texto: 'd' }],
    desenho_mais: ['detalhe de bancada'],
    resultados: { grupos: [{ subtitulo: 'Nos hepatócitos', itens: ['r1'] }, { subtitulo: 'Nos camundongos', itens: ['r2'] }], tabelas: [], itens: [] },
    limitacoes: ['só em camundongos'], conclusao: 'conclusão em uma frase' } };
  const alvo = dom.window.document.getElementById('alvo');
  ctx.muralCards['pubmed:1'] = CARD;
  alvo.innerHTML = vm.runInContext('muralPagina3HTML(' + JSON.stringify(ART) + ',' + JSON.stringify(PAG) + ')', ctx);
  const $ = (s) => alvo.querySelector(s), $$ = (s) => [...alvo.querySelectorAll(s)];
  ok('duas colunas: a principal e a lateral', !!$('.mv-pag > .mv-pag-main') && !!$('.mv-pag > .mv-lado'));
  ok('etiquetas: tipo de estudo colorido, área e revista · data do PubMed',
    $('.mv-tags .mv-tipo.mvt-amb') && /Pré-clínico/.test($('.mv-tags .mv-tipo').textContent) && /04\/12\/2026/.test($('.mv-meta').textContent));
  ok('título em pergunta clínica, com o original pequeno embaixo',
    /Estabilizar a GPX4/.test($('h1').textContent) && /Original title/.test($('.mv-orig').textContent));
  ok('🧨 as seções do protótipo, na ordem', $$('.mv-sec3 h2').map((e) => e.textContent).join('|')
    === 'Contexto|Desenho do estudo|Mecanismo|Principais resultados|Limitações|Conclusão',
    $$('.mv-sec3 h2').map((e) => e.textContent).join('|'));
  ok('chips de navegação, um por seção, cada um apontando para o id dela',
    $$('.mv-navchips button').length === 6 && $$('.mv-navchips button').every((b) => !!alvo.querySelector('#' + b.getAttribute('data-mv-ir'))));
  ok('contexto em tópicos, com a pergunta do estudo marcada no último', $$('.mv-top li').length === 3 && !!$('.mv-top .mv-top-q'));
  ok('desenho em três cartões e o detalhe de bancada atrás de um "ver mais"', $$('.mv-des3 > div').length === 3 && !!$('.mv-mais summary'));
  ok('mecanismo em 2 linhas (sem/com) e os 3 mini-cards', !!$('.mv-mec-sem') && !!$('.mv-mec-com') && $$('.mv-mini > div').length === 3);
  ok('resultados agrupados por subtítulo', $$('.mv-sec3 h3').map((e) => e.textContent).join('|') === 'Nos hepatócitos|Nos camundongos');
  ok('limitações em caixa âmbar e conclusão em faixa amarela', !!$('.mv-lim') && !!$('.mv3-conc-p'));
  ok('ficha rápida com tipo, modelo, dado humano, nível e revista', $$('.mv-ficha dt').length === 5 && /não/.test($('.mv-ficha-nao').textContent));
  ok('"Na prática" com o veredito e o botão do DOI', /AINDA SEM APLICAÇÃO|Ainda sem aplicação/i.test($('.mv-np-v').textContent) && !!$('.mv-lado-np a.mv3-doi'));
  ok('🧨 "Relacionado na plataforma" não aparece quando não há nada a ligar', !$('.mv-rel'));
  ok('referência curta e PMID no pé da coluna', /Wang Y, et al/.test($('.mv-lado-ref').textContent) && /PMID 1/.test($('.mv-lado-ref').textContent));

  // Artigo ANTIGO: só os campos de antes. Nada pode ficar vazio.
  const CARD_VELHO = { titulo_card: 'Título do card antigo', objetivo: 'o', desfecho: 'd', pe: 'Coorte · 100 pacientes',
    conclusao: 'conclusão do card antigo', resultado: { subtitulo: 's', grafico: { tipo: 'barras', itens: [] }, numeros: [], fonte: '' },
    pratica: [{ icone: 'check', titulo: 'a' }] };
  const PAG_VELHA = { base: 'resumo', card: CARD_VELHO, pagina: { introducao: 'introdução corrida',
    metodologia: [{ rotulo: 'Desenho', texto: 'coorte' }, { rotulo: 'Amostra', texto: '100' }],
    resultados: { tabelas: [], itens: ['resultado 1'] }, limitacoes: ['limitação'], conclusao: 'conclusão', discussao: ['d'] } };
  ctx.muralCards['pubmed:1'] = CARD_VELHO;
  alvo.innerHTML = vm.runInContext('muralPagina3HTML(' + JSON.stringify(ART) + ',' + JSON.stringify(PAG_VELHA) + ')', ctx);
  ok('🧨 artigo antigo: etiqueta e nível mesmo sem tipo_estudo', !!$('.mv-tags .mv-tipo') && $$('.mv-ficha .mv-niv-b i').length === 5);
  ok('🧨 artigo antigo: contexto cai na introdução, desenho cai na metodologia, resultados caem nos itens',
    /introdução corrida/.test(alvo.textContent) && !!$('.mv-met') && /resultado 1/.test(alvo.textContent));
  ok('🧨 artigo antigo: "Na prática" sem veredito mostra o que os autores concluem, sem carimbar nada',
    /conclusão do card antigo/.test($('.mv-lado-np').textContent) && !$('.mv-np-v'));
  ok('artigo sem texto completo é marcado como "Baseado no resumo"', /Baseado no resumo/.test(alvo.textContent));
  // Diretriz e consenso ficam fora da escala: a ficha saía com "Nível de evidência: 0 de 5" (22/12/2026).
  alvo.innerHTML = vm.runInContext('(function(){var t=muralTipoMeta;muralTipoMeta=function(){return {nome:"Consenso",cls:"x",nivel:0,rot:"Consenso ISPAD 2026",humanos:true};};var h=muralFichaHTML(' + JSON.stringify(ART) + ',{});muralTipoMeta=t;return h;})()', ctx);
  ok('🧨 diretriz e consenso: a ficha não mostra "0 de 5"', !/0 de 5|Nível de evidência/.test(alvo.textContent) && /Consenso/.test(alvo.textContent));
}

// ── 4. CSS: sem hifenização, coluna fixa e a ordem do celular ────────────────
// 07/12/2026: justificado, mas SEM hifenização — o que o professor recusou em 06/12 foi a palavra
// partida ("de-gradação"), não a justificação. A última linha fica à esquerda.
// 🧨 07/12/2026, à tarde: o CARD voltou a ser alinhado à esquerda ("em coluna estreita o justificado abre
// buracos entre palavras"). À NOITE ele pediu o justificado de volta, vendo o card no celular, onde a linha
// é larga ("ficou melhor, lembrar de deixar o texto no modo justificado"). A hifenização segue recusada
// (06/12), então a última linha fica à esquerda e o buraco entre palavras é o preço aceito.
ok('🧨 texto do CARD justificado, sem hifenização, última linha à esquerda (professor, 07/12/2026, à noite)',
  /\.mv3-card :is\(\.mv3-conc,\.mv-leg,\.mv-nao,\.mv-for-n,\.mv-tb-n,\.mv3-p,\.mv3-cab p,\.mv-het p\),\n\.mv3-card :is\(\.mv-esc-l>span,\.mv-lev li,\.mv3-top li,\.mv3-li li,\.mv3-np span,\.mv-mini span\)\n\{text-align:justify;text-align-last:left;-webkit-hyphens:none;hyphens:none\}/.test(html));
ok('🧨 texto da página justificado e sem hifenização, última linha à esquerda',
  /\.mv-pag :is\(p,li,dd,summary\)\{text-align:justify!important;text-align-last:left!important;-webkit-hyphens:none!important;hyphens:none!important\}/.test(html));
// 02/01/2027: o limite de 2 linhas do card recolhido vazava para a página do artigo e para a discussão. No celular,
// 76 das 114 páginas com sequência de passos terminavam em reticências ("detemir desde a 2…").
ok('🧨 página do artigo e discussão: sequência, chips e mini-cards sem texto cortado',
  /:is\(\.mvd-res,\.mv-pag\) :is\(\.mv2-seq li>b,\.mv2-seq li>em,\.mv2-chips b,\.mv2-chips em,\.mv-mini span\)\{display:block;-webkit-line-clamp:unset;white-space:normal;overflow:visible;text-overflow:clip\}/.test(html)
  && html.indexOf(':is(.mvd-res,.mv-pag) :is(.mv2-seq li>b') > html.indexOf('.mv-mini span{display:-webkit-box'));
ok('coluna da direita fixa ao rolar', /\.mv-lado\{[^}]*position:sticky/.test(html));
ok('🧨 no celular, Ficha rápida e "Na prática" vêm DEPOIS do título, não antes',
  /\.mv-pag-main,\.mv-lado\{display:contents\}/.test(html)
  && /\.mv-pag-main h1\{order:2\}/.test(html) && /\.mv-ficha\{order:5\}/.test(html) && /\.mv-lado-np\{order:6\}/.test(html)
  && /\.mv-sec3\{order:7/.test(html) && !/\.mv-lado\{position:static;order:-1/.test(html));
ok('parágrafo com largura de leitura (2 a 3 linhas por bloco)', /\.mv-sec3 p\{margin:0 0 \.55rem;max-width:66ch\}/.test(html));

// Card em slides (professor, 13/12/2026): o gerador manda as 3 caixas curtas do slide 1, sem repetir número.
ok('🧨 o prompt pede as 3 caixas do slide 1, curtas e sem repetir os números grandes',
  lib.indexOf("'- caixas: SEMPRE 3 caixas curtas que abrem o card (slide 1)") > 0 && /NUNCA repita nas caixas um número que já esteja nos números grandes/.test(lib)
  && /"caixas":\[\{"rotulo":"Exposição","texto":"\.\.\."\}/.test(lib));
ok('normalizador: até 3 caixas com rótulo e texto; com menos de 2, o card usa os chips',
  /const cxs = lista\(o\.caixas\)\.map\(\(x\) => \(\{ rotulo: limpar\(x && x\.rotulo, 24\), texto: limpar\(x && x\.texto, 52\) \}\)\)\s*\.filter\(\(x\) => x\.rotulo && x\.texto\)\.slice\(0, 3\);\s*if \(cxs\.length >= 2\) out\.caixas = cxs;/.test(lib));
if (bad) { console.log('\n' + bad + ' falha(s): Mural no formato dos protótipos'); process.exit(1); }
console.log('✓ Mural nos protótipos: card com tipo de estudo, mecanismo e nível em bolinhas; página em duas colunas com ficha, "Na prática" e relacionados');
