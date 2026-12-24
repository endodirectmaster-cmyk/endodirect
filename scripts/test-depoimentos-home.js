#!/usr/bin/env node
// DEPOIMENTOS DOS ALUNOS NA PÁGINA INICIAL (08/12/2026).
//
// O aluno convidado escreve na janela "Seu depoimento" (Dashboard), marca "Autorizo o Endodirect
// a publicar este depoimento, com o nome acima, na página inicial do site" e o texto chega ao
// Suporte do painel. O professor decide quais entram aqui.
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - publicar depoimento sem a frase de autorização continuar existindo na janela (aí o site
//    passaria a mostrar nome de aluno sem base nenhuma);
//  - a seção sumir da página inicial, ou sair de onde foi posta (entre "Quem ensina" e "Planos");
//  - o texto do depoimento deixar de ser justificado, ou voltar a quebrar palavra com hífen;
//  - o cartão perder o nome ou a instituição de quem assinou.
'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

// 1. A janela que colhe o depoimento continua pedindo a autorização, com o nome.
ok('🧨 a janela "Seu depoimento" continua pedindo autorização para publicar com o nome',
  /Autorizo o Endodirect a publicar este depoimento, com o nome acima, na página inicial do site\./.test(html));

// 2. A seção existe, está no lugar e tem título.
// 08/12/2026: o subtítulo ("Depoimentos de endocrinologistas que usam a plataforma no dia a dia,
// publicados com a autorização de cada um") saiu a pedido do professor. A autorização continua sendo
// pedida na janela do depoimento — o que o teste 1 guarda —, mas não se anuncia na página.
const i = html.indexOf('<section class="lp-section" id="depoimentos">');
ok('a seção de depoimentos existe na página inicial', i > 0);
const iQuem = html.indexOf('<section class="lp-section" id="quem">');
const iPlanos = html.indexOf('<section class="lp-section" id="planos">');
ok('🧨 fica entre "Quem ensina" e "Planos"', iQuem > 0 && iPlanos > 0 && iQuem < i && i < iPlanos);
const sec = html.slice(i, iPlanos);
ok('título da seção, sem subtítulo', /<h2 class="lp-sec-title">O que dizem os alunos<\/h2>/.test(sec) && !/lp-sec-sub/.test(sec));

// 3. Cada depoimento tem a citação e quem assina (nome + instituição).
const figs = sec.match(/<figure>[\s\S]*?<\/figure>/g) || [];
ok('pelo menos quatro depoimentos publicados (24/12/2026: entrou o quarto)', figs.length >= 4, 'achei ' + figs.length);
figs.forEach((f, k) => {
  const q = (f.match(/<blockquote>([\s\S]*?)<\/blockquote>/) || [, ''])[1].trim();
  const cap = (f.match(/<figcaption><b>([^<]+)<\/b>([^<]*)<\/figcaption>/) || []);
  // 14/12/2026: o terceiro depoimento é curto (58 caracteres) e foi autorizado assim; o piso de 60
  // barrava depoimento legítimo. O que se guarda é não publicar cartão vazio ou de uma palavra.
  ok('depoimento ' + (k + 1) + ': citação com conteúdo', q.length >= 30, q.slice(0, 40));
  // 24/12/2026: entrou o primeiro aluno que não é endocrinologista. O crédito diz o que a pessoa é, sem
  // "endocrinologista" para quem não tem o título, e sem citar pós-graduação: a regra do CFM exigiria
  // "NÃO ESPECIALISTA" ao lado.
  ok('🧨 depoimento ' + (k + 1) + ': assinado, com nome, profissão e instituição',
    !!cap[1] && /^(Endocrinologista|M[ée]dic[oa]( residente| generalista)?) · \S.{2,}/.test(cap[2] || ''), f.slice(0, 80));
  ok('🧨 depoimento ' + (k + 1) + ': sem citar pós-graduação no crédito', !/p[óo]s-?\s?gradua/i.test(cap[2] || ''), cap[2]);
});

// 4. O texto segue a regra da plataforma: justificado e sem palavra partida.
ok('🧨 a citação é justificada e não parte palavra com hífen',
  /\.lp-depo blockquote\{[^}]*text-align:justify[^}]*\}/.test(html)
  && /\.lp-depo blockquote\{[^}]*hyphens:none/.test(html));
ok('a grade se adapta ao celular e fica em duas colunas na tela larga (quatro cartões, sem um sozinho embaixo)',
  /\.lp-depo\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,340px\),1fr\)\)/.test(html));

if (bad) { console.error('test-depoimentos-home: ' + bad + ' falha(s)'); process.exit(1); }
console.log('test-depoimentos-home: ok (autorização na janela, seção entre Quem ensina e Planos, cada cartão assinado, texto justificado)');
