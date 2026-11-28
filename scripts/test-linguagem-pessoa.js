// Regressão: linguagem centrada na pessoa no texto que o aluno vê. Professor, 28/11/2026: "Troque todos os termos
// diabético para paciente com diabetes. [...] Entra no mesmo sentido de paciente obeso, que é errado, e trocar para
// paciente com obesidade." Termos técnicos (pé diabético, retinopatia diabética, cetoacidose diabética...) continuam.
// Fora da checagem: comentários de código e o núcleo CLINICAL_GUIDELINES (texto de referência da IA, que não se edita
// aqui); a regra 6 do CLINICAL_AUTHORING cita os termos de propósito, para proibi-los.
const fs = require('fs');
const path = require('path');
let html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const i = html.indexOf('var CLINICAL_GUIDELINES=');
if (i < 0) throw new Error('CLINICAL_GUIDELINES ausente');
const j = html.indexOf("';\n", html.indexOf('\n', i + 1) + 1);
html = html.slice(0, i) + html.slice(j);
const TEC = /(pé|macular|nefropatia|cetoacidose|retinopatia|neuropatia|doença renal|úlcera|cardiomiopatia|gastroparesia|dermopatia|amiotrofia|descompensação|ICFEp) +$/i;
const achados = [];
html.split('\n').forEach((l, n) => {
  if (/^\s*\/\//.test(l) || /LINGUAGEM CENTRADA NA PESSOA/.test(l)) return;
  const sem = l.replace(/\/\/.*$/, (m) => (/['"`]/.test(m) ? m : ''));
  const re = /(^|[^a-zà-ú])(diabétic[oa]s?|obes[oa]s?)(?![a-zà-ú])/gi;
  let m;
  while ((m = re.exec(sem))) {
    const antes = sem.slice(Math.max(0, m.index - 40), m.index + m[1].length);
    if (!TEC.test(antes)) achados.push((n + 1) + ': …' + sem.slice(Math.max(0, m.index - 40), m.index + 40) + '…');
  }
});
// Base de referência da IA (lib/clinical-deep-data.js), trocada com o "pode" do professor em 28/11/2026. Ficam os
// termos técnicos, os modelos animais, a faixa glicêmica "pré-diabética" e os trechos que citam o termo entre aspas
// como palavra a evitar.
const deep = fs.readFileSync(path.join(__dirname, '..', 'lib', 'clinical-deep-data.js'), 'utf8');
const TEC2 = /(pé|macular|nefropatia|cetoacidose|CAD|retinopatia|neuropatia|polineuropatia|periférica|doença renal|úlcera|cardiomiopatia|gastroparesia|dislipidemia|camundongos|ratos|genes|faixa pré-) *$/i;
const re2 = /(^|[^a-zà-ú\-])(diabétic[oa]s?|obes[oa]s?)(?![a-zà-ú])/gi;
let m2;
while ((m2 = re2.exec(deep))) {
  const antes = deep.slice(Math.max(0, m2.index - 40), m2.index + m2[1].length);
  if (TEC2.test(antes) || /\\"$/.test(antes) || /faixa pré-$/i.test(deep.slice(Math.max(0, m2.index - 20), m2.index + m2[1].length))) continue;
  achados.push('lib/clinical-deep-data.js: …' + deep.slice(Math.max(0, m2.index - 50), m2.index + 40) + '…');
}
if (achados.length) {
  console.error('test-linguagem-pessoa: ' + achados.length + ' ocorrência(s) de "diabético"/"obeso" para a pessoa:\n - ' + achados.join('\n - '));
  process.exit(1);
}
console.log('test-linguagem-pessoa: ok (sem "diabético"/"obeso" para a pessoa no texto das telas e na base de referência da IA)');
