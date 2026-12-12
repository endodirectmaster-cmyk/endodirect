#!/usr/bin/env node
/* Dois pedidos do professor de 12/12/2026, com prints do Mural:
   1. "Esse card, quando está recolhido, está fora de configuração [...] Ele aberto fica normal" (DCRM 3.0). O quadro
      Resultado do card de formato novo encolhia até sobrar só o rótulo: a regra antiga do recolhido
      (`.mv2-res{flex:1 1 0}`, do card de formato anterior) vencia o `.mv3-vis>*{flex:0 0 auto}` por vir depois.
   2. "todas essas notícias, como da FDA, deixa todas elas em português [...] a notícia toda e até o título".
      A notícia ganha `titulo_pt`; o original fica em `titulo` (a checagem usa para não repetir) e não aparece na tela. */
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const newsSrc = fs.readFileSync(path.join(raiz, 'lib', 'news.js'), 'utf8');
const ferramenta = fs.readFileSync(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'noticias.js'), 'utf8');
let bad = 0;
function ok(nome, cond, extra) {
  if (cond) { console.log('✓ ' + nome); return; }
  bad++; console.log('✗ ' + nome + (extra ? '\n  ' + String(extra).slice(0, 300) : ''));
}

// ── 1. CARD RECOLHIDO ────────────────────────────────────────────────────────
ok('a regra antiga do quadro Resultado vale só fora do card de formato novo',
  html.indexOf('.mv-card.mv-fechado:not(.mv3-card) .mv2-res{flex:1 1 0}') >= 0);
ok('nenhuma regra solta manda o quadro Resultado do recolhido encolher até zero',
  !/\.mv-card\.mv-fechado \.mv2-res\{flex:1 1 0\}/.test(html));
ok('no card de formato novo, os blocos do recolhido ficam do tamanho do conteúdo',
  html.indexOf('.mv-card.mv-fechado .mv3-vis>*{flex:0 0 auto}') >= 0);

// ── 2. NOTÍCIA EM PORTUGUÊS ─────────────────────────────────────────────────
const news = require(path.join(raiz, 'lib', 'news.js'));
const cand = { title: 'FDA Approves New Oral GLP-1 Treatment for Type 2 Diabetes Mellitus', link: 'https://www.fda.gov/x', fonte: 'FDA', desc: '' };
const com = news.buildBreakingItem(cand, { resumo: 'A FDA aprovou.', orgao: 'FDA', titulo: 'FDA aprova novo tratamento oral para o diabetes tipo 2' });
ok('a notícia grava o título em português em titulo_pt', com.titulo_pt === 'FDA aprova novo tratamento oral para o diabetes tipo 2', com.titulo_pt);
ok('o título original continua em titulo (a checagem não repete a notícia)', com.titulo === cand.title);
const sem = news.buildBreakingItem(cand, { resumo: 'A FDA aprovou.', orgao: 'FDA' });
ok('sem tradução, titulo_pt fica vazio (a tela mostra o titulo)', sem.titulo_pt === '');
ok('o pedido da checagem de notícias pede o título traduzido', /"titulo":"<titulo da noticia traduzido para o portugues do Brasil/.test(newsSrc));
ok('o título traduzido passa pela troca de nomes de fármaco para a DCB', /obj\.titulo = farmacosPt\(/.test(newsSrc));
ok('a ferramenta da tarefa diária recusa notícia sem título em português', /sem "titulo" em português/.test(ferramenta));
ok('a palavra vetada também é procurada no título', /vetadaEm\(\{ titulo: item\.titulo_pt/.test(ferramenta));

// A tela: a notícia não mostra o original em inglês embaixo do título traduzido.
ok('no card, o título original não aparece em Breaking News nem em Comunicado',
  /function muralTituloOriginalHTML\(a\)\{[^}]*muralEhComunicado\(a\)\)return '';/.test(html));
const orig = html.match(/\+\(\([^()]*pt&&orig&&pt!==orig\)\?'<p class="mv-orig">/g) || [];
ok('nas páginas de detalhe, o original só aparece fora das notícias (2 lugares)',
  orig.length === 2 && orig.every((m) => m.indexOf('!com&&') >= 0), orig.join(' | '));
ok('o card, a faixa e o destaque usam muralTitulo (titulo_pt primeiro)',
  /function muralTitulo\(a\)\{var pt=String\(\(a&&a\.titulo_pt\)\|\|''\)\.trim\(\);return pt\|\|/.test(html)
  && /<b>'\+esc\(muralTitulo\(destaque\)/.test(html) && /var tit=muralTitulo\(a\)\|\|'Comunicado'/.test(html));

if (bad) { console.log('\n' + bad + ' falha(s)'); process.exit(1); }
console.log('\nTodos os testes passaram.');
