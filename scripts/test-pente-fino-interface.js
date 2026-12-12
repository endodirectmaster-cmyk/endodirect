#!/usr/bin/env node
// Pente fino de 12/12/2026 no texto da INTERFACE (index.html). Pedido do professor: "faça um pente fino completo para
// ver se ainda tem algum erro ortográfico ou expressão de IA na plataforma. Se sim, conserte tudo".
//
// No acervo (banco) a correção é de dado; aqui é o texto fixo da tela. O teste trava as trocas e impede a volta das
// expressões da lista do professor no texto que o aluno lê. Ficam fora, de propósito:
//   • o núcleo CLINICAL_GUIDELINES e as instruções para a IA, que citam as palavras proibidas para proibi-las;
//   • comentário de código;
//   • uso literal: "Entregar o simulado?", "é o que liga o seu acompanhamento" (ligar = acionar);
//   • o rótulo "Na prática" do card do Mural e do resumo do radar, que é decisão do professor (pendente).

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
const sw = fs.readFileSync(path.resolve(__dirname, '..', 'sw.js'), 'utf8');

// Trocas feitas (texto antigo fora, novo dentro).
const TROCAS = [
  ['— não basta estar acima dela.', 'persistirem <b>30 mg/dL ou mais acima da meta</b>. A redução'],
  ['<b>não basta manter — intensificar o tratamento</b>', '<b>intensificar o tratamento</b>, como na conduta acima.'],
  ['Liga o Banco de questões, o Caderno de erros', 'Reúne o Banco de questões, o Caderno de erros'],
  ["'Aderência diária é essencial'", "'Tomar todos os dias, sem pular doses'"],
  ['<b>O que muda na prática —</b>', '<b>Aplicação clínica —</b>'],
  ['estrita): basta <b>qualquer redução</b>', 'estrita): é suficiente <b>qualquer redução</b>'],
  ['ainda não está nela — basta qualquer redução', 'ainda não está nela — é suficiente qualquer redução'],
  ['As questões estão no servidor; basta tentar de novo.', 'As questões estão no servidor; tente de novo.'],
];
for (const [velho, novo] of TROCAS) {
  assert.ok(html.indexOf(velho) < 0, 'voltou à interface: «' + velho + '»');
  assert.ok(html.indexOf(novo) >= 0, 'sumiu da interface: «' + novo + '»');
}

// Varredura geral: nada de "basta" nem de "o que muda na prática" no texto de tela, fora do que é instrução para a
// IA (CLINICAL_GUIDELINES e prompts que listam as palavras proibidas) e fora de comentário.
const semComentario = html
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n').map((l) => l.replace(/(^|[^:'"\\])\/\/.*$/, '$1')).join('\n');
const ini = semComentario.indexOf('var CLINICAL_GUIDELINES=');
const fim = ini >= 0 ? semComentario.indexOf('\n', semComentario.indexOf("';\n", ini) + 1) : -1;
const tela = ini >= 0 && fim > ini ? semComentario.slice(0, ini) + semComentario.slice(fim) : semComentario;
const linhas = tela.split('\n').filter((l) => !/PROIBIDO|SEM LINGUAGEM DE IA|N[ÃA]O USE|Jarg[ãa]o PROIBIDO/i.test(l));
const ruins = linhas.filter((l) => /\bbasta\b/.test(l) && /['"]/.test(l) || /o que muda na pr[áa]tica/i.test(l));
assert.deepStrictEqual(ruins.map((l) => l.trim().slice(0, 120)), [], 'expressão da lista do professor no texto da tela');

// A versão do cache subiu junto (sem isso o aluno continua vendo o texto antigo).
const v = Number((sw.match(/endodirect-v(\d+)/) || [])[1]);
assert.ok(v >= 609, 'o CACHE do sw.js tem de subir para a versão nova (veio v' + v + ')');

console.log('ok: interface sem as expressões da lista do professor (' + TROCAS.length + ' trocas travadas)');
