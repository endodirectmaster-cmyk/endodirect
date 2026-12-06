// COORDENADA DE GENÉTICA NÃO É DECIMAL SEM O ZERO.
//
// 🧨 ACHADO NA RODADA DIÁRIA DO MURAL (06/12/2026), num artigo de síndrome 3-M por CUL7. O redator
// copiou do resumo a variante `COL11A2 c.1189 G > A`, e a conferência de números acusou "1189" como
// número que não está no texto-fonte — o artigo o traz, em letras garrafais.
//
// A causa é o último passo de `fonteNormalizada`, que existe para "p<.001" virar "p<0.001":
//
//     .replace(/(^|[^\d.,])\.(\d)/g, (m, a, b) => a + '0.' + b)
//
// `[^\d.,]` aceita QUALQUER caractere que não seja dígito, ponto ou vírgula — inclusive letra. Então
// `c.1189` virava `c0.1189`, o 1189 saía do conjunto de números da fonte, e o 1189 do texto escrito
// passava a ser "número fora". Vale para toda a nomenclatura do HGVS: c., g., p., m., n., r.
//
// 🧨 POR QUE ISTO MERECE UM TESTE. O defeito não derruba nada: ele só INFLA `numeros_fora`. Com a
// tolerância de MAX_NUMEROS_FORA, o artigo passa e ninguém vê; acima dela, um artigo correto é
// recusado e volta à fila todo dia. Nos dois casos o sinal que deveria apontar invenção de número
// aponta para o lugar errado — e é esse sinal que protege o aluno.
'use strict';
const path = require('path');
const m = require(path.join(__dirname, '..', 'lib', 'mural-artigo.js'));
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

// ── 1. O que o passo existe para fazer continua acontecendo ────────────────
ok('p<.001 ganha o zero', /p<0\.001/.test(m.fonteNormalizada('p<.001')));
ok('decimal solto ganha o zero', /de 0\.5 kg/.test(m.fonteNormalizada('queda de .5 kg')));
ok('entre parênteses ganha o zero', /\(0\.25\)/.test(m.fonteNormalizada('(.25)')));
ok('depois de = ganha o zero', /=0\.04/.test(m.fonteNormalizada('p=.04')));

// ── 2. Letra antes do ponto: coordenada, não decimal ───────────────────────
[['c.1189', 'c.1189 G > A'], ['c.581-1', 'a c.581-1 G > T'], ['g.4521', 'na posição g.4521'],
  ['p.Arg1189Gln', 'p.Arg1189Gln'], ['n.76', 'n.76C>T'], ['m.3243', 'm.3243A>G']].forEach(([nome, txt]) => {
  const saiu = m.fonteNormalizada(txt);
  ok('coordenada ' + nome + ' fica inteira', saiu.indexOf('0.') < 0, 'virou "' + saiu + '"');
});

// ── 3. O caso real, ponta a ponta pela conferência de números ──────────────
// 🧨 É aqui que o defeito aparecia: o número está no artigo e mesmo assim era listado como fora.
{
  const fonte = 'Identificamos a variante COL11A2 c.1189 G > A em 7 participantes e a c.581-1 G > T em 2 (p<.001).';
  const saida = { texto: 'A variante c.1189 G > A foi a mais frequente na coorte (p<0,001).' };
  const fora = m.conferirNumeros(saida, fonte);
  ok('1189 vindo de c.1189 não é acusado de estar fora do texto', fora.indexOf('1189') < 0, JSON.stringify(fora));
  ok('nenhum número da saída fica fora', fora.length === 0, JSON.stringify(fora));
}
// E o que o teste protege do outro lado: número inventado CONTINUA sendo acusado.
{
  const fonte = 'A variante c.1189 G > A apareceu em 7 participantes.';
  const fora = m.conferirNumeros({ texto: 'Houve redução de 37,4% no desfecho.' }, fonte);
  ok('🧨 número que não está na fonte continua sendo acusado', fora.indexOf('37,4') >= 0 || fora.indexOf('37.4') >= 0, JSON.stringify(fora));
}

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Coordenada de genética (c./g./p./m./n.) sobrevive à normalização, e o decimal sem zero continua ganhando o zero.');
