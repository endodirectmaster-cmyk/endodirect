// Hierarquia de títulos no markdown da plataforma (02/12/2026).
//
// 🧨 Até hoje, mdToHtml transformava TODO título (# a ####) em <h3>: seção e subseção
// saíam idênticas na tela, e a divisão em capítulos dos 55 itens grandes do acervo
// desaparecia. Pior: htmlToMd devolvia '## ' para qualquer h1..h6, então editar um
// Resumo no painel REBAIXAVA todo '###' para '##' — perda de dado silenciosa, não só
// defeito visual.
//
// Este teste trava as duas pontas e o CSS que faz a hierarquia aparecer.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const erro = (m) => falhas.push(m);

// ---------- 1. mdToHtml: o nível segue o número de # ----------
const fn = (nome) => {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  return html.slice(i, i + 9000);
};

const md = fn('mdToHtml');
if (!md) erro('mdToHtml não foi achada no index.html');
if (/out\.push\('<h3'\+_als\+'>'\+mdInline\(line\.replace\(\/\^#\{1,4\}/.test(md)) {
  erro('mdToHtml voltou a emitir <h3> para qualquer título: a hierarquia some na tela');
}
for (const trecho of [
  "_hm[1].length<=2?'h2'",            // # e ## → h2
  "_hm[1].length===3?'h3'",           // ### → h3
]) {
  if (md.indexOf(trecho) < 0) erro('mdToHtml perdeu o mapa de nível de título: falta ' + trecho);
}

// ---------- 2. htmlToMd: a volta usa o MESMO mapa ----------
const hm = fn('htmlToMd');
if (!hm) erro('htmlToMd não foi achada no index.html');
if (/\$\{?\}?\/\^h\[1-6\]\$\/\.test\(tag\)\)\{pushLine\(wysAlignMark\(node\)\+'## '/.test(hm)) {
  erro('htmlToMd voltou a devolver "## " para qualquer h1..h6: editar um Resumo rebaixa os subtítulos');
}
if (hm.indexOf("_n<=2?'## '") < 0 || hm.indexOf("_n===3?'### '") < 0) {
  erro('htmlToMd perdeu o mapa de volta (h3 tem de voltar como "### ", não "## ")');
}

// ---------- 3. ida e volta preserva o nível (simulação do mapa) ----------
// Não executa o DOM: confere que os dois mapas são inversos um do outro.
const paraTag = (n) => (n <= 2 ? 'h2' : n === 3 ? 'h3' : 'h4');
const paraMarca = (tag) => { const n = +tag.slice(1); return n <= 2 ? '##' : n === 3 ? '###' : '####'; };
for (const [entrada, esperado] of [['#', '##'], ['##', '##'], ['###', '###'], ['####', '####']]) {
  const volta = paraMarca(paraTag(entrada.length));
  if (volta !== esperado) {
    erro('ida e volta não preserva o nível: "' + entrada + '" volta como "' + volta + '", esperado "' + esperado + '"');
  }
}

// ---------- 4. CSS: o corpo do ALUNO precisa das regras ----------
// A tela do aluno usa `<div class="dir-texto">` sozinha (o editor é `wys-edit dir-texto`),
// então regra que só existe em .wys-edit não alcança o aluno.
if (html.indexOf('<div class="dir-texto">') < 0) {
  erro('o corpo da diretriz no modo leitura deixou de ser .dir-texto: reveja as regras de CSS deste teste');
}
const precisa = [
  ['.dir-card .dir-texto h2', 'título de seção no corpo da diretriz (aluno)'],
  ['.dir-card .dir-texto h4', 'subtítulo de 4º nível no corpo da diretriz (aluno)'],
  ['.dir-texto hr{', 'separador no corpo da diretriz (aluno)'],
  ['.dir-texto blockquote{', 'citação no corpo da diretriz (aluno)'],
  ['.wys-edit h2', 'título de seção no editor do professor'],
  ['.wys-edit h4', 'subtítulo de 4º nível no editor do professor'],
  ['.ai-md h2{', 'título de seção na resposta da IA'],
  ['.ai-report h2{', 'título de seção no relatório da IA'],
];
for (const [sel, oque] of precisa) {
  if (html.indexOf(sel) < 0) erro('falta CSS para ' + sel + ' (' + oque + ')');
}

// h2 tem de ser MAIOR que h3, senão a hierarquia não aparece
const tam = (sel) => {
  const i = html.indexOf(sel);
  if (i < 0) return null;
  const m = /font-size:([\d.]+)rem/.exec(html.slice(i, i + 400));
  return m ? parseFloat(m[1]) : null;
};
const h2dir = tam('.dir-card .dir-texto h2,.wys-edit h2');
const h3dir = tam('.dir-card h3{');
if (h2dir && h3dir && !(h2dir > h3dir)) {
  erro('h2 (' + h2dir + 'rem) não é maior que h3 (' + h3dir + 'rem): seção e subseção continuam iguais');
}

if (falhas.length) {
  console.error('✗ hierarquia de títulos:');
  for (const f of falhas) console.error('  - ' + f);
  process.exit(1);
}
console.log('✓ hierarquia de títulos: ## → h2, ### → h3, #### → h4, ida e volta do editor preserva o nível, e o corpo do aluno tem o CSS');
