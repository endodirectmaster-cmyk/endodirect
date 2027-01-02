// Tipos de estudo no Mural (professor, 02/12/2026).
//
//   "No mural de artigos, não precisa publicar relatos de casos, série de casos, etc, esses artigos de menor
//    evidência científica. Priorizar sempre artigo de revisão, revisão sistemática, meta-análise, um ensaio
//    clínico randomizado, fase 3, ou um fase 2 se for uma nova droga."
//   "Na verdade, pode até tirar esse estudo genético. E ensaio clínico pode ficar na mesma categoria de estudo
//    original, porque, por exemplo, um estudo da cagrisema, que é um estudo original, né, do inglês original
//    article, entra como ensaio clínico randomizado fase 3."
//
// Três coisas, e este teste tranca as três:
//  1. ESTUDO GENÉTICO sai do Mural (como relato/série de casos, desde 01 e 30/11) e o radar deixa de trazê-lo.
//  2. "Ensaio Clínico" DEIXA DE SER UM TIPO: vira "Estudo Original", no cliente e no radar.
//  3. 🧨 A HIERARQUIA NÃO PODE SE PERDER NA FUSÃO. Se o ensaio deixasse de ser reconhecido ao perder o rótulo,
//     o estudo da CagriSema cairia no fundo da ordenação. muralTypeRank lê o TEXTO (randomized, fase 3), não o
//     rótulo — e fase 3 fica à frente do ensaio sem fase declarada.
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const radar = fs.readFileSync(path.join(raiz, 'lib', 'radar.js'), 'utf8');
const P = require(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'ponte.js'));
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };

// Monta as funções reais do index.html numa caixa.
function fn(n) { const i = html.indexOf('function ' + n + '('); return html.slice(i, html.indexOf('\n}\n', i) + 2); }
const linha = (v) => html.slice(html.indexOf(v), html.indexOf('\n', html.indexOf(v)));
const caixa = {};
new Function([linha('var MURAL_TYPES=['), linha('var MURAL_TIPOS_RETIRADOS='), fn('muralPlain'),
  fn('normalizeMuralType'), fn('muralDisplayType'), fn('muralTipoRetirado'), fn('muralTypeRank')].join('\n')
  + '\nthis.T=MURAL_TYPES;this.R=MURAL_TIPOS_RETIRADOS;this.tipo=muralDisplayType;this.retirado=muralTipoRetirado;this.rank=muralTypeRank;')
  .call(caixa);

// ── 1. Tipos que não se publica mais ────────────────────────────────────────
['Perspectiva Clínica', 'Relato de Caso', 'Estudo Genético'].forEach((t) => {
  ok(caixa.R[t] === 1, '"' + t + '" está entre os tipos retirados');
  ok(caixa.retirado({ tipo: t, titulo: 'x' }) === true, '"' + t + '" não aparece no Mural para ninguém');
});
ok(caixa.retirado({ tipo: 'Estudo Original', titulo: 'Semaglutida em adolescentes' }) === false, 'Estudo Original continua aparecendo');
ok(caixa.retirado({ tipo: 'Metanálise', titulo: 'x' }) === false, 'Metanálise continua aparecendo');

// O radar deixa de TRAZER estudo genético (a regra da tarefa diária, com casos reais do banco).
[['Triglycerides and ovarian response in diminished ovarian reserve: a two-sample mendelian randomization study', ''],
  ['Genetically Proxied GIP-GIPR Pathway Perturbation and Fracture Risk', 'Randomização Mendeliana'],
  ['Hepatocyte-enriched LEAP2 and osteoporosis-related phenotypes', 'Estudo genético (randomização mendeliana e colocalização)'],
  ['Liver-eye axis in metabolic syndrome: integrated evidence from mendelian randomization', '']].forEach(([t, st]) => {
  const r = P.tipoOculto({ titulo: t, studyType: st });
  ok(r && r.categoria === 'estudo genético', 'radar oculta estudo genético: ' + t.slice(0, 52));
});
ok((P.tipoOculto({ titulo: 'x', studyType: '', tipoMural: 'Estudo Genético' }) || {}).categoria === 'estudo genético',
  'radar oculta quando quem escreve classifica como Estudo Genético');
ok(P.CATEGORIAS_OCULTAS.indexOf('estudo genético') >= 0, '"estudo genético" é categoria válida de ocultação');
// 🧨 O ensaio RANDOMIZADO não pode ser confundido com o genético: "Randomização Mendeliana" começa por
// "randomizacao", e casar pela primeira palavra do studyType levaria junto todo ensaio clínico.
[['Effects of testosterone-augmented multimodal exercise: a randomized controlled trial', 'Ensaio clínico randomizado controlado duplo-cego'],
  ['Efficacy and Safety of Crisugabalin: A Randomized, Active-Controlled, Phase 2 Trial', 'Ensaio clínico randomizado fase 2'],
  ['Gastroparesis: A Review', 'Revisão narrativa'],
  ['Effect of CagriSema on glycaemic outcomes', 'Ensaio clínico randomizado fase 3']].forEach(([t, st]) => {
  ok(!P.tipoOculto({ titulo: t, studyType: st }), 'radar NÃO oculta: ' + t.slice(0, 52));
});

// ── 2. "Ensaio Clínico" deixou de ser um tipo ───────────────────────────────
ok(caixa.T.indexOf('Ensaio Clínico') < 0, 'MURAL_TYPES sem "Ensaio Clínico"');
ok(caixa.T.indexOf('Estudo Original') >= 0 && caixa.T.indexOf('Metanálise') >= 0, 'Estudo Original e Metanálise seguem na lista');
ok(caixa.tipo({ tipo: 'Ensaio Clínico', titulo: 'Semaglutida em adolescentes' }) === 'Estudo Original',
  'o rótulo antigo guardado nos 139 artigos vira "Estudo Original" na leitura');
ok(!/'Ensaio Clínico'/.test(radar.slice(radar.indexOf('const MURAL_TYPE_NAMES'), radar.indexOf('const MURAL_TYPE_NAMES') + 300)),
  'radar não oferece mais "Ensaio Clínico" à classificação');
ok(/MURAL_TYPE_LEGADO = \{ 'ensaio clinico': 'Estudo Original' \}/.test(radar),
  'radar converte "ensaio clinico" caso a IA ainda responda o nome antigo');

// ── 2a. "Metanálise" só com cálculo que combina estudos (professor, 07/12/2026) ────────────
// Em 02/01/2027 o filtro "Metanálise" trazia 28 revisões sistemáticas ou de escopo sem cálculo nenhum: a instrução do radar mandava
// chamar assim toda revisão sistemática, e o aplicativo fazia o mesmo com o item sem rótulo.
const T = (titulo, texto) => caixa.tipo({ tipo: '', titulo: titulo, texto: texto || '' });
ok(T('GLP-1 receptor agonists in MASLD: a systematic review') === 'Artigo de Revisão', 'revisão sistemática sem metanálise é Artigo de Revisão');
ok(T('Osteoporosis after distal radius fracture: a scoping review') === 'Artigo de Revisão', 'revisão de escopo é Artigo de Revisão');
ok(T('Levothyroxine in older adults: a systematic review and meta-analysis') === 'Metanálise', 'revisão sistemática com metanálise é Metanálise');
ok(T('SGLT2 inhibitors: a network meta-analysis') === 'Metanálise', 'metanálise em rede é Metanálise');
ok(T('Metformina na gestação: revisão sistemática', 'síntese narrativa, sem metanálise') === 'Artigo de Revisão', '"sem metanálise" no texto não vira Metanálise');
ok(T('Systematic review supporting the 2026 guidelines') === 'Artigo de Revisão', 'a revisão que apoia a diretriz não é a diretriz');
ok(caixa.tipo({ tipo: 'Metanálise', titulo: 'x: a systematic review' }) === 'Metanálise', 'o rótulo escolhido à mão é respeitado');
ok(/Metanalise \(so quando o artigo combina estudos/.test(radar) && !/metanalise ou revisao sistematica/.test(radar), 'instrução do radar: Metanálise só com cálculo');
const inferir = new Function(radar.slice(radar.indexOf('function inferStudyType'), radar.indexOf('\n}\n', radar.indexOf('function inferStudyType')) + 2) + '\nreturn inferStudyType;')();
const I = (title, abstract, pt) => inferir({ title, abstract: abstract || '', publicationTypes: pt || [] });
ok(I('X: a systematic review') === 'Revisao sistematica', 'palpite do radar: revisão sistemática');
ok(I('X', 'We did a systematic review and meta-analysis of cohort studies') === 'Metanalise', 'palpite do radar: systematic review and meta-analysis');
ok(I('X', '', ['Meta-Analysis']) === 'Metanalise', 'palpite do radar: tipo de publicação Meta-Analysis');
ok(I('X: a systematic review', 'Previous meta-analyses were inconclusive') === 'Revisao sistematica', 'metanálise citada no resumo não muda o desenho');
const F = require(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'radar.js'));
ok(F.metanaliseSemCalculo({ titulo: 'X: a systematic review', abstract: 'synthesized narratively' }, { tipoMural: 'Metanálise', tipo: 'Revisão sistemática' }) === true, 'a ferramenta recusa Metanálise sem cálculo');
ok(F.metanaliseSemCalculo({ titulo: 'X', abstract: 'no meta-analysis was performed' }, { tipoMural: 'Metanálise', tipo: 'Revisão sistemática' }) === true, 'a ferramenta recusa quando o resumo diz que não houve metanálise');
ok(F.metanaliseSemCalculo({ titulo: 'X', abstract: 'the pooled odds ratio was 0.8' }, { tipoMural: 'Metanálise', tipo: 'Metanálise' }) === false, 'a ferramenta aceita a estimativa combinada');

// ── 2c. O que o aluno já vê não sai do Mural sem o "pode" (professor, 07/12/2026) ─────────
// Em 02/01/2027 quatro artigos de outubro foram ocultados pelo critério, sem a aprovação dele, e voltaram ao ar 40 minutos depois.
const oc = P.sqlOcultar([{ sid: 'pubmed:1', motivo: 'regra do professor (07/12): ciência básica' }], 'teste');
ok(/continue when not coalesce\(r\.pode, false\) and exists/.test(oc) && oc.indexOf('1793404800000') > 0, 'item visível é pulado sem pode:true');
ok(/"pode":false/.test(oc) && /"pode":true/.test(P.sqlOcultar([{ sid: 'pubmed:1', pode: true }], 'teste')), 'pode:true só quando quem chama declara');
ok(/listar e esperar o "pode"/.test(oc), 'a conferência diz por que o item não saiu');
ok(html.indexOf('MURAL_CARD_OBRIGATORIO_DESDE') > 0, 'o corte do card obrigatório continua no aplicativo');

// ── 2b. Tipo retirado não entra na fila das discussões ──────────────────────
// 🧨 Achado na rodada de 02/12/2026: 4 dos 18 candidatos a discussão eram randomização mendeliana.
// Entravam pelo RAMO DO TEXTO do SQL, porque o padrão 'randomi[sz]' casa com "mendelian randomization" —
// e a discussão ficaria órfã, presa a um artigo que o aluno não vê mais. O corte é por TIPO, antes.
const disc = fs.readFileSync(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'discussao.js'), 'utf8');
ok(/not in \('Estudo Genético', 'Relato de Caso', 'Perspectiva Clínica'\)/.test(disc),
  'fila das discussões corta os tipos retirados do Mural');
ok(disc.indexOf("randomi[sz]") > 0, 'o ramo do texto continua pescando o ensaio randomizado');

// ── 3. A hierarquia sobrevive à fusão ───────────────────────────────────────
const r = (tipo, titulo, texto) => caixa.rank({ tipo: tipo, titulo: titulo || '', texto: texto || '', fonte: '' });
const revisao = r('Artigo de Revisão', 'Terapias anti-obesidade: uma revisão');
const meta = r('Estudo Original', 'Efeito do GLP-1: metanálise de 12 ensaios');
// 🧨 O caso que o professor deu: "original article" que é um fase 3. Perdeu o rótulo, mantém o posto.
const cagri = r('Estudo Original', 'Efeito da CagriSema 2,4 mg nos desfechos glicêmicos', 'Ensaio clínico randomizado fase 3, duplo-cego');
const fase2 = r('Estudo Original', 'Crisugabalina na dor neuropática diabética', 'Ensaio clínico randomizado fase 2');
const coorte = r('Estudo Original', 'Incidência de fratura', 'Estudo de coorte prospectivo');
const transversal = r('Estudo Original', 'Prevalência de deficiência de vitamina D', 'Estudo transversal');
const comum = r('Estudo Original', 'Associação entre marcadores', 'Análise de registro');
ok(cagri < fase2, 'ensaio fase 3 vem à frente do fase 2 (' + cagri + ' < ' + fase2 + ')');
ok(fase2 < coorte && coorte < transversal && transversal < comum, 'ensaio > coorte > transversal > resto');
ok(revisao < coorte && meta < coorte, 'revisão e metanálise à frente do observacional');
ok(r('Diretriz', 'Diretriz da ADA 2026') < revisao, 'diretriz à frente de tudo isso');
// Sem o rótulo, um ensaio sem pista nenhuma no texto cai no posto do estudo comum — é esperado,
// e por isso a instrução da tarefa diária manda dizer a fase e o desenho no studyType.
ok(r('Estudo Original', 'Um título sem desenho declarado') === comum, 'estudo sem desenho declarado fica no posto comum');

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Tipos do Mural: genético/relato fora, Ensaio Clínico fundido em Estudo Original, hierarquia intacta (fase 3 à frente).');
