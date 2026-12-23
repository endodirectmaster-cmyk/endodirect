#!/usr/bin/env node
// Lacunas do critério de inclusão do Mural achadas na rodada da noite de 11/12/2026.
//
// Dos 39 artigos daquela rodada, 17 tinham de ficar fora do Mural e a regra automática apontava só 3: o resto saiu
// por decisão de quem escreveu o resumo. Três buracos eram de código, não de julgamento:
//
//   1. INCLUI_SEMPRE valia para o título E para o "tipo de estudo" do radar. Um rótulo errado do radar anulava todo
//      o critério: o estudo de macrófagos e β-hidroxibutirato veio com studyType "Ensaio clinico randomizado", o
//      regex casou "ensaio clinico" e foraDoCriterio devolvia '' antes de olhar qualquer exclusão. Agora a inclusão
//      olha só o título (de quem publicou); a exclusão continua olhando os dois.
//   2. "pré-clínico" conhecia roedor, peixe-zebra e drosófila, mas não animal de produção ("…in broilers…",
//      ciência avícola) nem o título in vitro que termina em "… cells" ("…in medullary thyroid carcinoma cells.").
//   3. "estudo genético" via randomização mendeliana e GWAS, mas não colocalização nem QTL.
//
// E uma trava contra o efeito colateral da correção 1: "fase I/III" é ensaio de fase 3 também e ENTRA (a análise
// post hoc do ROSALIA passou a sair como "fase 1" no instante em que a inclusão deixou de olhar o studyType).
//
// FORA desta correção, de propósito, porque é decisão do professor e não de código: a categoria "ciência básica" não
// tem padrão nenhum (locus DLK1-DIO3, revisão de osteoimunometabolismo, AGE epidérmicos saíram por julgamento); não
// existe categoria "outra área"; "genetic analysis" solto e "escore poligênico" ficam de fora para não levarem junto
// a coorte prospectiva com braço genético e o escore de rastreamento, que têm aplicação clínica.

const assert = require('assert');
const path = require('path');

const P = require(path.resolve(__dirname, '..', '.claude/skills/mural-claude-code/ponte.js'));

const fora = (titulo, studyType) => P.foraDoCriterio({ titulo, studyType: studyType || '' });
const oculto = (d) => { const r = P.tipoOculto(d); return r ? r.categoria : null; };

// ------------------------------------------------- 1. rótulo errado do radar não anula mais o critério
assert.strictEqual(
  fora('Radiotherapy-induced tumor beta-hydroxybutyrate reprograms macrophages for antitumor immunity in mice',
       'Ensaio clinico randomizado'),
  'pré-clínico',
  'studyType errado ("Ensaio clinico randomizado") não pode mais anular a exclusão do título');
assert.strictEqual(
  fora('Effect of semaglutide on gut permeability in broilers', 'Metanálise'),
  'pré-clínico',
  'nem um studyType "Metanálise" pode salvar um estudo em animal de produção');

// O título é que inclui: metanálise, ensaio randomizado, diretriz e consenso continuam entrando mesmo citando coorte
// ou camundongo (é para isso que INCLUI_SEMPRE existe).
assert.strictEqual(fora('Semaglutide and kidney outcomes: a meta-analysis of randomised controlled trials', 'Estudo de coorte'), '');
assert.strictEqual(fora('GLP-1 receptor agonists after a mouse model signal: a randomized controlled trial', 'Artigo cientifico'), '');
assert.strictEqual(fora('Diretriz brasileira de dislipidemia', 'Estudo transversal'), '');
assert.strictEqual(fora('Consenso ADA-EASD sobre diabetes tipo 1 no adulto', ''), '');

// ------------------------------------------------- 2. pré-clínico: animal de produção e in vitro sem "in vitro"
for (const t of [
  'Low dietary calcium and phosphorus increase gut permeability in broilers by altering tight junction proteins',
  'Poultry models of calcium metabolism',
  'Insulin signalling in piglets fed a high-fat diet',
  'Bovine somatotropin and milk yield',
  'Metabolismo de calcio em frangos de corte',
  'Filamin A positively regulates RET expression and signalling in medullary thyroid carcinoma cells.',
  'HIF-1a knockdown impairs insulin secretion',
  'siRNA silencing of DIO2 in thyrocytes',
]) assert.strictEqual(fora(t, 'Artigo cientifico'), 'pré-clínico', 'devia sair como pré-clínico: ' + t);

// O que a regra antiga já pegava continua saindo.
assert.strictEqual(fora('Impact of aging on the muscle-tendon-bone functional unit in mouse models of osteogenesis imperfecta', 'Artigo cientifico'), 'pré-clínico');
assert.strictEqual(fora('Efeito do GLP-1 em camundongos obesos', 'Artigo cientifico'), 'pré-clínico');

// ⚠️ Fronteira: "cells" só exclui no FIM do título (assinatura do estudo in vitro). No meio da frase, não.
assert.strictEqual(fora('Beta cells and insulin secretion in adults with type 2 diabetes', 'Estudo de coorte'), '',
  '"cells" no meio do título não é estudo in vitro');
assert.strictEqual(fora('CAR T cell therapy in autoimmune diabetes: a phase 3 trial', 'Ensaio clinico randomizado'), '');

// ------------------------------------------------- 3. estudo genético: colocalização e QTL
for (const t of [
  'Integrative genetic and transcriptomic analysis reveals HLA-DPA1-associated immune remodeling in Hashimoto thyroiditis',
  'Plasma proteins and type 2 diabetes: a cis-MR and colocalization study',
  'eQTL mapping of thyroid tissue identifies new loci',
]) assert.strictEqual(oculto({ titulo: t, studyType: 'Artigo cientifico' }), 'estudo genético', 'devia sair como estudo genético: ' + t);

// O que já saía continua saindo.
assert.strictEqual(oculto({ titulo: 'Mendelian randomization of vitamin D and fracture risk', studyType: '' }), 'estudo genético');
assert.strictEqual(oculto({ titulo: 'A genome-wide association study of obesity', studyType: '' }), 'estudo genético');

// ⚠️ Fora de propósito (decisão do professor, não de código): escore poligênico e "genetic analysis" solto.
assert.strictEqual(oculto({ titulo: 'Polygenic Risk Scores for Islet Autoantibody Positive Early-Stage Type 1 Diabetes Pre-Screening', studyType: 'Estudo de coorte' }), null,
  'escore poligênico fica visível até o professor decidir');
assert.strictEqual(oculto({ titulo: 'Hippuric acid, fibre intake and type 2 diabetes: a prospective cohort study and genetic analysis', studyType: 'Estudo de coorte prospectivo' }), null,
  '"genetic analysis" solto não pode levar junto a coorte prospectiva');

// ------------------------------------------------- 4. fase I/III é fase 3 também: ENTRA
assert.strictEqual(
  fora('Response to denosumab evaluated by the concept of expected change: Results from the ROSALIA study.',
       'Análise post hoc de ensaio clínico randomizado de equivalência (fase I/III)'),
  '', 'ensaio de fase I/III é de fase 3 também e entra no Mural');
assert.strictEqual(fora('A phase 1/3 study of an oral GLP-1 agonist', 'Artigo cientifico'), '');
assert.strictEqual(fora('Estudo de fase II/III de tirzepatida', 'Artigo cientifico'), '');

// Fase 1 de verdade continua fora.
assert.strictEqual(fora('A phase 1 study of a novel GIP antagonist in healthy volunteers', 'Artigo cientifico'), 'fase 1');
assert.strictEqual(fora('First-in-human trial of an oral amylin agonist', 'Artigo cientifico'), 'fase 1');
assert.strictEqual(fora('Estudo de fase 1 com retatrutida', 'Artigo cientifico'), 'fase 1');

// ------------------------------------------------- 5. a coorte liberada em 09/12 continua entrando
assert.strictEqual(fora('Metabolic dysfunction-associated steatotic liver disease and risk of rheumatoid arthritis: a prospective cohort study', 'Estudo de coorte'), '');
assert.strictEqual(fora('Rising levothyroxine use and potential overuse: a Belgian nationwide 2003-2020 cohort analysis', 'Estudo de coorte'), '');
// E o que continua fora dela.
assert.strictEqual(fora('Carotid intima-media thickness in children with type 1 diabetes: a case-control study', 'Caso-controle'), 'observacional');
assert.strictEqual(fora('Insulin resistance indices for MASLD: a cross-sectional study', 'Estudo transversal'), 'observacional');

// ------------------------------------------------- 6. ciência básica automática (12/12/2026)
// Professor: "automatize" e "Ciência básica no filtro: não inserir". Lê SÓ o título.
for (const t of [
  'Subtype-associated alterations at the DLK1-DIO3 locus reveal a distinct expression pattern in GH-producing PitNETs.',
  'Metabolic reprogramming in osteoporosis: cell-specific control of bone remodeling and osteoimmune crosstalk.',
  'Radiotherapy-induced tumor beta-hydroxybutyrate reprograms macrophages for antitumor immunity',
  'Transcriptomics of thyroid cancer.',
  'Decoding Adrenal Cellular Heterogeneity in Primary Aldosteronism by Single-Cell Analysis.',
  'Ferroptosis in osteoporosis: core mechanisms, cell-specific effects in bone remodelling, and therapeutic perspectives',
  'Plasma small extracellular vesicles miRNAs in type 2 diabetes',
  'Vias de sinalização da insulina no tecido adiposo',
]) assert.strictEqual(fora(t, 'Revisão narrativa'), 'ciência básica', 'devia sair como ciência básica: ' + t);

// O título que promete aplicação clínica fica.
for (const t of [
  'The incretin-bone axis: molecular mechanisms and clinical implications.',
  'Omentin-1 and cardiovascular disease: a comprehensive review from molecular mechanisms to clinical translation',
  'Plasma Proteomic Signatures for Early Risk Stratification Across Cardiovascular-Kidney-Metabolic Stages 0-2.',
  'Permanent congenital hypothyroidism with GBP1 p.Leu187Pro: clinical follow-up data and epigenetic insights.',
]) assert.strictEqual(fora(t, 'Revisão narrativa'), '', 'título com aplicação clínica devia ficar: ' + t);

// Só o título conta: o "tipo de estudo" que nós escrevemos ("coorte com análise proteômica") não tira estudo clínico.
assert.strictEqual(fora('Sex-specific biological aging clocks across organs', 'Estudo original com componentes genéticos e proteômicos'), '',
  'ômica no "tipo de estudo" não basta para ciência básica');
// Metanálise e ensaio randomizado continuam vencendo pelo título.
assert.strictEqual(fora('MicroRNA biomarkers for diabetic kidney disease: a systematic review and meta-analysis', 'Metanálise'), '');
// Termos clínicos de propósito fora do padrão.
assert.strictEqual(fora('Serum metabolomics and a predictive model for pancreatic cancer in new-onset diabetes', 'Estudo de coorte'), '');
assert.strictEqual(fora('Gut microbiota modulation with metformin: a randomized trial', 'Ensaio clinico randomizado'), '');
assert.strictEqual(fora('Hormonal crosstalk in the adrenal gland: from biological principles to clinical implications.', 'Revisão narrativa'), '');

// ------------------------------------------------- 7. outra área (12/12/2026)
// Professor: "Categoria 'outra área': não inserir". Sem padrão automático: quem escreve responde "ocultar":"outra área".
assert.ok(P.CATEGORIAS_OCULTAS.indexOf('outra área') >= 0, '"outra área" tem de ser categoria de ocultar');
assert.strictEqual(P.categoriaOcultar('outra área'), 'outra área');
assert.strictEqual(P.categoriaOcultar('Outra Area'), 'outra área', 'a categoria vale sem acento e em maiúscula');
assert.strictEqual(P.categoriaOcultar('ciência básica'), 'ciência básica');

// ------------------------------------------------- 8. hífen tipográfico (23/12/2026)
// O RSS da Wiley manda U+2010 no lugar do hífen; o transversal "Repeated Cross‐Sectional Study" passou pela regra.
assert.strictEqual(fora('Use of Antihyperglycaemics in Long Term Care Residents: A 15\u2010Year Repeated Cross\u2010Sectional Study', 'Artigo'), 'observacional');
assert.strictEqual(fora('Glycaemic outcomes: a 12\u2010month prospective cohort study', 'Estudo de coorte'), '');

console.log('ok: lacunas do critério do Mural (rótulo do radar, animal de produção, in vitro, QTL, fase I/III, ciência básica, outra área)');
