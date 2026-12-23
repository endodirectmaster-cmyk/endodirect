#!/usr/bin/env node
// TAMANHO DO TEXTO (19/12/2026). Um aluno escreveu ao suporte: no celular, lendo questões, artigos e resumos, falta a
// opção de aumentar a letra. No Perfil (aluno e professor) o card "🎨 Aparência" ganhou "Tamanho do texto": Normal
// (100%), Grande (112,5%) e Maior (125%). A escolha fica só no aparelho (localStorage 'endodirect_fonte'), como o tema,
// e é aplicada ANTES de pintar no font-size do <html>; tudo o que está em rem acompanha.
// 🧨 Os modos de quebrar isto em silêncio:
//  - o script sair do <head> (ou ganhar src/defer) e a página pintar no tamanho normal e pular depois;
//  - um valor estranho no aparelho ('__proto__', 'toString', texto qualquer) virar font-size inválido;
//  - localStorage bloqueado (aba privada, app) derrubar o script do tema junto;
//  - os botões existirem no card e não estarem ligados (ou ligados duas vezes ao reabrir o Perfil);
//  - uma regra nova `html{font-size:..px}` no CSS anular a escolha.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(cond, msg, det) { if (!cond) falhas.push(msg + (det !== undefined ? ' [' + det + ']' : '')); }
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}

// ── (1) Aplicado antes de pintar: script inline, síncrono, no <head>, junto do tema ──────────────────────────
const fimHead = html.indexOf('</head>');
const scripts = [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)];
const sc = scripts.find((m) => m[2].indexOf("localStorage.getItem('endodirect_fonte')") >= 0 && m[2].indexOf('function setFonteTexto(') >= 0);
ok(!!sc, 'achei o script do tamanho do texto');
const cabeca = sc ? sc[2] : '';
ok(sc && sc.index < fimHead && sc.index < html.indexOf('<body'), '🧨 o script fica no <head>, antes do <body> (aplica antes de pintar)');
ok(sc && !/\s(src|defer|async|type)\s*=?/.test(sc[1] || ''), '🧨 script inline e síncrono (sem src, defer, async ou type)');
ok(/setAttribute\('data-theme'/.test(cabeca) && /function setTheme\(/.test(cabeca), 'no mesmo script do tema');
ok(/var FONTE_TEXTO=\{normal:'100%',grande:'112\.5%',maior:'125%'\};/.test(cabeca), 'três tamanhos: 100%, 112,5% e 125%');

// ── (2) O script do <head> rodando de verdade (jsdom), com cada valor guardado ───────────────────────────────
function cabecaCom(valor, opts) {
  opts = opts || {};
  const vc = new VirtualConsole(); vc.on('jsdomError', function () {});
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://www.endodirect.com.br/', runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  if (opts.bloqueado) Object.defineProperty(w, 'localStorage', { configurable: true, get() { throw new Error('bloqueado'); } });
  else if (valor !== null) w.localStorage.setItem('endodirect_fonte', valor);
  let erro = null;
  try { w.eval(cabeca); } catch (e) { erro = e; }
  return { w, erro, fs: w.document.documentElement.style.fontSize, attr: w.document.documentElement.getAttribute('data-fonte'), tema: w.document.documentElement.getAttribute('data-theme') };
}
const casos = [[null, '100%', 'normal'], ['normal', '100%', 'normal'], ['grande', '112.5%', 'grande'], ['maior', '125%', 'maior'],
  ['enorme', '100%', 'normal'], ['', '100%', 'normal'], ['__proto__', '100%', 'normal'], ['toString', '100%', 'normal'], ['MAIOR', '100%', 'normal']];
for (const [v, pct, nome] of casos) {
  const r = cabecaCom(v);
  ok(!r.erro, 'o script não quebra com ' + JSON.stringify(v), r.erro && r.erro.message);
  ok(r.fs === pct && r.attr === nome, '🧨 guardado ' + JSON.stringify(v) + ' → html ' + pct + ' (' + nome + ')', r.fs + ' / ' + r.attr);
  ok(r.erro || r.w.currentFonteTexto() === nome, 'currentFonteTexto() com ' + JSON.stringify(v) + ' = ' + nome);
}
{
  const r = cabecaCom(null, { bloqueado: true });
  ok(!r.erro, '🧨 localStorage bloqueado não derruba o script', r.erro && r.erro.message);
  ok(r.fs === '100%' && r.attr === 'normal' && r.tema === 'dark', 'localStorage bloqueado: tamanho normal e o tema segue no padrão', r.fs + ' / ' + r.tema);
  let e2 = null; try { r.w.setFonteTexto('maior'); } catch (e) { e2 = e; }
  ok(!e2 && r.w.document.documentElement.style.fontSize === '125%', 'setFonteTexto aplica mesmo sem poder guardar');
  ok(r.w.currentFonteTexto() === 'normal', 'currentFonteTexto sem localStorage = normal');
}
{
  const r = cabecaCom(null);
  r.w.setFonteTexto('grande');
  ok(r.w.localStorage.getItem('endodirect_fonte') === 'grande' && r.w.document.documentElement.style.fontSize === '112.5%', 'setFonteTexto(grande) guarda e aplica');
  r.w.setFonteTexto('qualquer');
  ok(r.w.localStorage.getItem('endodirect_fonte') === 'normal' && r.w.document.documentElement.style.fontSize === '100%', '🧨 setFonteTexto(valor inválido) volta ao normal');
  ok(r.w.localStorage.getItem('endodirect_theme') === null, 'o tamanho não mexe no tema guardado');
}

// ── (3) O card do Perfil: título, três botões no estilo dos de tema, o atual marcado ─────────────────────────
const card = corpo('themeCardHTML');
ok(/card-title">🎨 Aparência</.test(card), 'card "🎨 Aparência"');
ok(/>Tamanho do texto</.test(card) && /role="group" aria-label="Tamanho do texto"/.test(card), 'grupo "Tamanho do texto"');
ok(/data-theme-opt="light"/.test(card) && /data-theme-opt="dark"/.test(card), 'o tema continua no mesmo card');
const botoes = [...card.matchAll(/<button type="button" data-fonte-opt="([a-z]+)" class="pf-theme-opt pf-fonte-opt" aria-pressed="false"><span class="pf-fonte-a pf-fonte-a(\d)" aria-hidden="true">A<\/span>([A-Za-z]+)<\/button>/g)];
ok(botoes.map((b) => b[1]).join(',') === 'normal,grande,maior', '🧨 três botões: normal, grande, maior', botoes.map((b) => b[1]).join(','));
ok(botoes.map((b) => b[3]).join(',') === 'Normal,Grande,Maior' && botoes.map((b) => b[2]).join('') === '123', '"A Normal", "A Grande", "A Maior" com o A em tamanhos crescentes');
const tamA = ['1', '2', '3'].map((n) => { const m = html.match(new RegExp('\\.pf-fonte-a' + n + '\\{font-size:([\\d.]+)em\\}')); return m ? parseFloat(m[1]) : NaN; });
ok(tamA[0] < tamA[1] && tamA[1] < tamA[2], 'CSS: o "A" cresce de um botão para o outro', tamA.join(' < '));
ok(!/\b(virou|entregar|entrega|justamente|basta|na prática|capturar|gargalo)\b/i.test(card), 'texto do card sem as palavras vetadas');

// Os dois Perfis desenham o card e ligam os botões.
ok(/\+themeCardHTML\(\)\n  \+'<div id="adm-perfil-faceid"/.test(corpo('admPerfilHTML')), 'Perfil do professor desenha o card');
ok(/pfItem\('aparencia','🎨','Aparência',themeCardHTML\(\)\+ajPerfilHTML\(\)\)\+'<div id="perfil-faceid"/.test(corpo('renderPerfil')), 'Perfil do aluno desenha o card');
ok(/try\{wireThemeToggle\(\);\}catch\(e\)\{\}/.test(corpo('wirePerfil')), 'Perfil do aluno liga o card (wirePerfil → wireThemeToggle)');
ok(/if\(sec==='perfil'\)\{\n    try\{wireThemeToggle\(\);\}catch\(e\)\{\}/.test(html), 'Perfil do professor liga o card');
ok(/\n  wireFonteTexto\(\);\n\}/.test(corpo('wireThemeToggle')), '🧨 wireThemeToggle liga também o tamanho do texto');

// ── (4) Ligação no DOM: marca o atual, clique aplica e guarda, sem ligar duas vezes ─────────────────────────
{
  const r = cabecaCom('grande');
  const w = r.w;
  w.eval(card + '\n' + corpo('wireThemeToggle') + '\n' + corpo('wireFonteTexto'));
  w.document.body.innerHTML = w.themeCardHTML();
  w.wireThemeToggle();
  const on = () => [...w.document.querySelectorAll('[data-fonte-opt].on')].map((b) => b.dataset.fonteOpt).join(',');
  const pressed = () => [...w.document.querySelectorAll('[data-fonte-opt]')].map((b) => b.getAttribute('aria-pressed')).join(',');
  ok(on() === 'grande' && pressed() === 'false,true,false', 'ao abrir o Perfil, o tamanho guardado vem marcado (.on e aria-pressed)', on() + ' / ' + pressed());
  ok([...w.document.querySelectorAll('[data-theme-opt].on')].map((b) => b.dataset.themeOpt).join(',') === 'dark', 'o tema atual segue marcado');
  w.document.querySelector('[data-fonte-opt="maior"]').click();
  ok(w.document.documentElement.style.fontSize === '125%' && w.localStorage.getItem('endodirect_fonte') === 'maior', '🧨 clique em "Maior": html 125% e guardado no aparelho');
  ok(on() === 'maior' && pressed() === 'false,false,true', 'clique em "Maior": só ele marcado', on());
  w.document.querySelector('[data-fonte-opt="normal"]').click();
  ok(w.document.documentElement.style.fontSize === '100%' && w.localStorage.getItem('endodirect_fonte') === 'normal' && on() === 'normal', 'clique em "Normal" volta a 100%');
  // Reabrir o Perfil liga de novo: o mesmo botão não pode ganhar dois ouvintes.
  w.wireThemeToggle(); w.wireThemeToggle();
  let n = 0; const orig = w.setFonteTexto; w.setFonteTexto = function (v) { n++; return orig(v); };
  w.document.querySelector('[data-fonte-opt="grande"]').click();
  ok(n === 1 && w.document.documentElement.style.fontSize === '112.5%', 'um clique = uma troca, mesmo com o Perfil reaberto', n);
}

// ── (5) CSS: nada fixa o font-size do <html> em px; o menu do computador acompanha o texto ────────────────────
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
ok(!/(^|[}\s,])(html|:root)\s*\{[^}]*font-size\s*:/m.test(css), '🧨 nenhuma regra de CSS fixa o font-size do <html> (anularia a escolha)');
ok(/@media \(min-width:821px\)\{\n  :root\{--sb-w:248px\}[\s\S]{0,400}html\[data-fonte="grande"\]\{--sb-w:280px\}\n  html\[data-fonte="maior"\]\{--sb-w:310px\}\n  body\.sb-recolhido\{--sb-w:68px\}/.test(html),
  'computador: o menu lateral alarga em Grande e Maior, e o recolhido continua com 68 px');
ok(/\.pf-theme-grid\{display:flex;gap:\.5rem;flex-wrap:wrap\}/.test(css), 'os botões quebram linha na tela estreita (flex-wrap)');

if (falhas.length) {
  console.error('✗ tamanho do texto: ' + falhas.length + ' falha(s):\n  - ' + falhas.join('\n  - '));
  process.exit(1);
}
console.log('✓ tamanho do texto: aplicado antes de pintar, valores e porcentagens, valor inválido = normal, botões no Perfil ligados');
