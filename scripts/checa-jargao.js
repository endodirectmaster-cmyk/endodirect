#!/usr/bin/env node
// LEITOR DE JARGÃO — roda em TODO texto que vai para a plataforma antes de publicar.
//
// ⚠️ POR QUE EXISTE (02/09/2026). O professor: *"evite jargão de IA. Você está
// sempre escrevendo com jargão. Deixe sempre conteúdo estritamente técnico e
// formal."* A correção não foi sobre uma frase: foi sobre um hábito. O resumo
// da primeira aula de EMC saiu com "POR QUE O TEMA IMPORTA", "Leitura Prática",
// "a balança sozinha não responde à pergunta" e "a proteína precisa vir
// primeiro no prato" — registro de blog num material clínico.
//
// Uso:  node scripts/checa-jargao.js <arquivo>...   (ou por stdin)
// Sai com código 1 se achar marca de registro não-técnico.
'use strict';
const fs = require('fs');

// Cada marca é um HÁBITO observado, não uma proibição de vocabulário.
const MARCAS = [
  [/\bna prática\b/i,            'moldura de blog'],
  [/\bvale (lembrar|notar|dizer)\b/i, 'moldura de blog'],
  [/\bem resumo\b/i,             'moldura de blog'],
  [/\bo segredo\b/i,             'moldura de blog'],
  [/\bleitura prática\b/i,       'moldura de blog'],
  [/\bpor que .{0,30}importa\b/i,'título retórico'],
  [/\ba ordem importa\b/i,       'intensificador retórico'],
  [/\bnão é sinônimo de\b/i,     'título por negação'],
  [/\b(quem|o que) (merece|precisa de) \w+/i, 'título conversacional'],
  [/\bmergulh(ar|e|o)\b/i,       'metáfora'],
  [/\b(crucial|essencial|fundamental|poderoso|robusto|revolucionário)\b/i, 'adjetivo de ênfase vazia'],
  [/\bvocê\b/i,                  'segunda pessoa (exceto em enunciado de questão)'],
  [/\bnão responde à pergunta\b/i, 'retórica'],
  [/\b(no prato|na balança|custa músculo)\b/i, 'metáfora'],
  [/\bé importante (que|ressaltar|notar)\b/i, 'preenchimento'],
  // 17/10/2026, comentário da Questão do Dia da sarcoidose: "Remover esses jargões de IA"
  // ("Bisfosfonato isolado não ataca o mecanismo", "1-alfa-hidroxilase … não freada").
  [/\batac(a|am|ar)\b/i,          'verbo coloquial (atua sobre, age em)'],
  [/\b(freada|freado|freia|freiam|frear)\b/i, 'metáfora (inibida, suprimida)'],
  // 24/11/2026, figura dos Resumos "Freio dopaminérgico da prolactina…": "'freio dopaminérgico' é
  // expressão vulgar de IA". Vale para o substantivo e o composto (autofreio).
  [/\b(auto)?freios?\b/i,         'metáfora (inibição, inibição tônica, retroalimentação negativa)'],
  [/\bcorta a (dopamina|insulina|secreção)\b/i, 'verbo coloquial (reduz, interrompe)'],
  // 24/11/2026, professor: "Evite o termo também 'desmamar'. Redução de glicocorticoide, tudo bem, mas
  // desmamar fica feio." (desmame no sentido de lactação, em estudo animal, não entra no material clínico).
  [/\bdesmam(e|es|ar|a|ando|ado|ada)\b/i, 'termo coloquial (redução gradual, reduzir gradualmente)'],
  [/\ba chave (é|do|da)\b/i,      'moldura retórica'],
  [/\b(pulo do gato|pegadinha|armadilha)\b/i, 'moldura retórica'],
  [/\btornando (a|o|as|os) .{1,40}errad[ao]s?\b/i, 'julgamento coloquial (não está indicada)'],
  // 01/01/2027, varredura da segunda que ficou para depois: 31 textos com "derruba a glicemia", "derruba a alternativa C".
  [/\bderrub(a|am|ar|ou|aram|ando)\b/i, 'verbo coloquial (reduz, compromete; "invalida a alternativa")'],
  [/\bgargalos?\b/i,              'metáfora (obstáculo, etapa limitante)'],
  [/\b(cai|caem) em prova\b/i,     'bordão (fora dos blocos de prova que o professor manteve)'],
  [/\bque (realmente )?importa\b(?! ao?s? )/i, 'aposto avaliativo (diga o dado)'],
  [/(^|[^\wÀ-ÿ])é que faz parte\b/i, 'construção coloquial'], // \b não vale antes de "é" (não é letra ASCII)
];
// Sigla e convenção do banco de questões do professor não são ênfase.
const SIGLAS = new Set(['DXA','GLP','GIP','ESPEN','EASO','IMC','BIA','SURMOUNT','CORRETA','INCORRETA',
  'HDL','LDL','TSH','ACTH','GnRH','TOTG','DRC','SUS','ANVISA','FDA','EMA','ADA','SBD','SBEM','PCR','TC','RM','US',
  'OSCE', // OSCE: sigla do simulador de casos (item do menu), não ênfase
  // siglas endócrinas comuns nos comentários e nas ilustrações (17/10/2026)
  'PTH','TRH','CRH','GHRH','IGF','SHBG','TBG','CBG','DBP','TTR','DHEA','DHEAS','SDHEA','POMC','MSH','ADH','ANP','BNP',
  'TPO','NIS','MIT','DIT','HSP','HRE','RXR','JAK','STAT','SOCS','GLUT','IRS','MAPK','AKT','RAS','PKA','PKC','PIP','DAG',
  'GTP','GDP','RNA','DNA','MEN','VHL','SOP','SOMP','PMOS','DPP','SGLT','RAC','IECA','BRA','CAD','EHH','PAAF','USG','HbA']);

function analisar(texto, origem) {
  const achados = [];
  const linhas = texto.split('\n');
  linhas.forEach((linha, i) => {
    MARCAS.forEach(([re, motivo]) => {
      const m = re.exec(linha);
      if (m) achados.push({ origem, linha: i + 1, trecho: m[0], motivo });
    });
    // Ênfase em CAIXA ALTA no meio da frase. Linha inteiramente maiúscula é
    // cabeçalho de seção (é assim que `resumoBlocksHTML` monta o <h3>).
    const letras = linha.replace(/[^A-Za-zÀ-ÿ]/g, '');
    if (letras && linha === linha.toUpperCase()) return;
    for (const m of linha.matchAll(/\b[A-ZÀ-Ý]{3,}\b/g)) {
      if (!SIGLAS.has(m[0])) achados.push({ origem, linha: i + 1, trecho: m[0], motivo: 'ênfase em caixa alta' });
    }
    // Pictogramas não entram em material clínico do aluno.
    for (const m of linha.matchAll(/\p{Extended_Pictographic}/gu)) {
      achados.push({ origem, linha: i + 1, trecho: m[0], motivo: 'pictograma' });
    }
  });
  return achados;
}
module.exports = { analisar, MARCAS };

if (require.main === module) {
  const alvos = process.argv.slice(2);
  let achados = [];
  if (alvos.length) alvos.forEach(f => { achados = achados.concat(analisar(fs.readFileSync(f, 'utf8'), f)); });
  else achados = analisar(fs.readFileSync(0, 'utf8'), '(stdin)');
  if (!achados.length) { console.log('✓ sem marcas de jargão (' + (alvos.join(', ') || 'stdin') + ')'); process.exit(0); }
  console.error('✗ ' + achados.length + ' marca(s) de registro não-técnico:');
  achados.forEach(a => console.error('  ' + a.origem + ':' + a.linha + '  ' + JSON.stringify(a.trecho) + '  — ' + a.motivo));
  process.exit(1);
}
