#!/usr/bin/env node
/* Ajustes pedidos pelo professor em 13/12/2026 (prints do Mural, das Áreas, da diretriz e dos flashcards):
   - sem o rótulo "Comunicação" acima de "Mural de artigos" no painel do professor;
   - a conta de demonstração "Aluno Premium" sem a faixa "Receba avisos e breaking news direto no seu celular";
   - nome dos estudos (aba Artigos da área) um pouco menor;
   - "← Voltar" dos flashcards em tela cheia igual ao dos mapas mentais (à esquerda e maior).
   O Voltar do mapa e o "Meus grifos" têm teste próprio (test-mapa-capitulo.js, test-leitura-grifos.js). */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
function ok(nome, cond) { if (cond) console.log('✓ ' + nome); else { bad++; console.log('✗ ' + nome); } }
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); } }
  return '';
}

ok('Mural do professor sem "Comunicação"', !/admCabHTML\('Comunicação'/.test(html) && (html.match(/admCabHTML\('','Mural de artigos'/g) || []).length === 3);
const cta = corpo('muralPushCtaHTML');
ok('Aluno Premium (demonstração) sem a faixa de avisos no celular', /if\(typeof isTestShowcase==='function'&&isTestShowcase\(\)\)return '';/.test(cta) && cta.indexOf('isTestShowcase') < cta.indexOf('mural-push-cta'));
ok('isTestShowcase é a conta de demonstração Gold', /function isTestShowcase\(\)\{return String\(\(currentUser&&currentUser\.email\)\|\|''\)\.toLowerCase\(\)==='alunopro@endodirect\.com\.br';\}/.test(html));
ok('estudos: cartão marcado e nome em .9rem', /\(_isArt\?' dir-card-art':''\)/.test(html) && /\.dir-sub-btn\.dir-card-art h3\{font-size:\.9rem\}/.test(html));
ok('flashcards: Voltar à esquerda e título no meio', /body\.fc-tela-cheia \.fc-study-head\{display:grid!important;grid-template-columns:1fr auto 1fr;align-items:center\}/.test(html)
  && /body\.fc-tela-cheia #fc-end-study\{grid-column:1;grid-row:1;justify-self:start;font-size:\.8rem;font-weight:600;padding:\.45rem \.8rem;min-height:36px/.test(html));
ok('flashcards: Voltar do tamanho do dos mapas no computador', /@media \(min-width:900px\)\{body\.fc-tela-cheia #fc-end-study\{font-size:\.88rem;padding:\.55rem 1\.05rem;min-height:40px\}\}/.test(html)
  && /@media \(min-width:900px\)\{body\.mm-tela-cheia #mm-live \.mm-live-head \.btn\{font-size:\.88rem;padding:\.55rem 1\.05rem;min-height:40px\}/.test(html));

if (bad) { console.log('\n' + bad + ' falha(s)'); process.exit(1); }
console.log('\nTodos os testes passaram.');
