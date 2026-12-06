// A LEGENDA DA IMAGEM MOSTRA A REFERÊNCIA, NÃO A FICHA TÉCNICA.
//
// Pedido do professor (06/12/2026), com print da Questão do Dia e a cauda marcada: "essa parte
// selecionada não precisa aparecer na legenda da imagem". A legenda trazia
// "Thewjitcharoen Y et al. · Pan Afr Med J · 2023 · Open-i · PMID 37193106 · CC BY"; fica só
// "Thewjitcharoen Y et al. · Pan Afr Med J · 2023".
//
// ⚠️ O CORTE É SÓ NO DESENHO. `igFormatImgRef` continua gravando a referência inteira, com o
// repositório, o PMID e a licença; `igShortRef` é que encurta na hora de mostrar. Por isso a
// procedência não se perde e nenhuma questão precisou ser regravada — e é também por isso que este
// teste existe: se alguém "simplificar" movendo o corte para a gravação, o dado some do banco e não
// volta mais.
'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  return html.slice(i, html.indexOf('\n}', i) + 2);
}
const igShortRef = new Function(corpo('igShortRef') + '\nreturn igShortRef;')();

// ── 1. A cauda técnica sai ─────────────────────────────────────────────────
[['Thewjitcharoen Y et al. · Pan Afr Med J · 2023 · Open-i · PMID 37193106 · CC BY', 'Thewjitcharoen Y et al. · Pan Afr Med J · 2023'],
  ['Silva J et al. · JCEM · 2025 · Open-i · PMC12345', 'Silva J et al. · JCEM · 2025'],
  ['Autor C · Thyroid · 2024 · Open-i', 'Autor C · Thyroid · 2024']].forEach(([entra, sai]) => {
  ok('cauda sai: "' + entra.slice(-32) + '"', igShortRef(entra) === sai, 'deu "' + igShortRef(entra) + '"');
});

// ── 2. O que o aluno usa para achar o trabalho FICA ────────────────────────
['Thewjitcharoen Y et al. · Pan Afr Med J · 2023', 'Autor B et al. · Lancet · 2026',
  'Figura cedida pelo professor', ''].forEach((x) => {
  ok('referência sem cauda não é tocada: "' + x + '"', igShortRef(x) === x, 'deu "' + igShortRef(x) + '"');
});
// 🧨 Idempotente: a função roda em TODO render, e rodar duas vezes não pode comer mais nada.
{
  const uma = igShortRef('Thewjitcharoen Y et al. · Pan Afr Med J · 2023 · Open-i · PMID 37193106 · CC BY');
  ok('rodar de novo não tira mais nada', igShortRef(uma) === uma, 'deu "' + igShortRef(uma) + '"');
}

// ── 3. 🧨 O DADO CONTINUA SENDO GRAVADO ────────────────────────────────────
// Se o corte migrar para `igFormatImgRef`, o PMID e a licença somem do banco — e aí não há como
// voltar atrás nem conferir a procedência de uma figura.
{
  const f = corpo('igFormatImgRef');
  ok('igFormatImgRef ainda grava o repositório', /'Open-i'/.test(f), 'a montagem perdeu o Open-i');
  ok('igFormatImgRef ainda grava o identificador', /PMID/.test(f) && /pmcid/.test(f));
  ok('o corte NÃO está na montagem, só na exibição', !/replace\([^)]*Open-i[^)]*,\s*''\)/.test(f));
}

// ── 4. As duas telas que mostram figura usam a função encurtadora ──────────
ok('a figura da questão passa por igShortRef', /igShortRef\(q\.imgRef\)/.test(corpo('qFigHTML')));
ok('a figura do comentário passa por igShortRef', /igShortRef\(q\.expImgRef\)/.test(corpo('qExpFigHTML')));

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Legenda da imagem: autor, revista e ano aparecem; repositório, PMID e licença ficam só no banco.');
