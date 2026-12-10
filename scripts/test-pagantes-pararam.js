#!/usr/bin/env node
// O TERCEIRO GRUPO DE RISCO: "ESTUDAVAM E PARARAM" (10/12/2026).
//
// Professor, sobre retenção: *"Precisamos, de alguma forma, otimizar o acesso desses alunos, aumentar a
// retenção deles"*. Medido no dia: dos 66 pagantes com plano ativo, 19 estudaram na última semana. O painel
// já mostrava 11 que nunca estudaram e 17 que pararam no 1º ou 2º dia — e deixava de fora 9 que estudaram
// TRÊS DIAS OU MAIS e depois sumiram por mais de três semanas.
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - o cartão novo aparecer mas a lista de nomes não abrir (o botão "Ver nomes" passa pelo admEstVer);
//  - o bloco de nomes sumir quando só existe o terceiro grupo (a mensagem verde de "nenhum sem uso"
//    tapava a lista se os dois primeiros estivessem vazios);
//  - a grade de cartões continuar presa em 3 colunas e jogar o quarto sozinho para a linha de baixo.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) { ok('achei function ' + nome, false); return ''; }
  let j = html.indexOf('{', i), d = 0;
  for (; j < html.length; j++) { if (html[j] === '{') d++; else if (html[j] === '}') { d--; if (!d) break; } }
  return html.slice(i, j + 1);
}
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pess = (n, e, d, u) => ({ nome: n, email: e, dias_estudados: d, ultimo_estudo: u });

function render(risco, ver) {
  const cx = { esc, admRiscoData: risco, admRiscoErr: '', admRiscoAberto: {}, admAparData: [], admAparErr: '',
    admEstVer: ver || '', admRevisaoAberta: false, admIco: () => '', admAparelhosHTML: () => '',
    admContaRevisaoHTML: () => '', Number, Array };
  vm.createContext(cx);
  vm.runInContext([corpo('admRiscoHTML'), corpo('admEstCardHTML'), corpo('admAcompanharHTML'),
    ';this.__ac=admAcompanharHTML;this.__ri=admRiscoHTML;'].join('\n'), cx);
  return { acomp: cx.__ac(), risco: cx.__ri() };
}

// ── 1. O cartão novo existe e traz o número ───────────────────────────────────────────────────
const cheio = { total_pagantes: 66, pagantes_ativos_7d: 19,
  sem_uso_nenhum: [pess('A', 'a@x', 0, null)],
  parou_cedo: [pess('B', 'b@x', 1, '2026-10-02')],
  estudava_e_parou: [pess('C', 'c@x', 14, '2026-10-18'), pess('D', 'd@x', 4, '2026-11-14')] };
let r = render(cheio, 'parou');
ok('🧨 o cartão "Estudavam e pararam" aparece', /Estudavam e pararam/.test(r.acomp));
ok('o cartão separa quem estudou 3 a 6 dias de quem estudou 7 ou mais', /Estudaram 3 a 6 dias/.test(r.acomp) && /7 dias ou mais/.test(r.acomp));
ok('🧨 "Ver nomes" do cartão novo abre a lista (admEstVer aceita a chave)', /data-adm-est-ver="parou"/.test(r.acomp) && r.acomp.indexOf('c@x') >= 0);
ok('a lista traz dias estudados e quando parou', /14 dias estudados · parou em 2026-10-18/.test(r.acomp));

// ── 2. O grupo novo sozinho não some atrás da mensagem verde ──────────────────────────────────
const soNovo = { total_pagantes: 66, pagantes_ativos_7d: 19, sem_uso_nenhum: [], parou_cedo: [],
  estudava_e_parou: [pess('C', 'c@x', 9, '2026-11-11')] };
r = render(soNovo, 'parou');
ok('🧨 com os dois primeiros grupos vazios, o terceiro ainda aparece', /Estudavam e pararam/.test(r.risco) && r.risco.indexOf('c@x') >= 0);
ok('a mensagem de "nenhum pagante sem uso" não tapa o terceiro grupo', !/Nenhum assinante pagante sem uso/.test(r.risco));

// ── 3. Sem ninguém em risco, a tela diz que está tudo bem ─────────────────────────────────────
r = render({ total_pagantes: 66, pagantes_ativos_7d: 60, sem_uso_nenhum: [], parou_cedo: [], estudava_e_parou: [] }, '');
ok('sem ninguém em risco, volta a mensagem verde', /Nenhum assinante pagante sem uso/.test(r.risco));

// ── 4. A grade acomoda os quatro cartões ──────────────────────────────────────────────────────
ok('🧨 a grade dos cartões não está presa em 3 colunas (o 4º cairia sozinho)',
  /\.adm-agir\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(\d+px,1fr\)\)/.test(html));

// ── 5. A RPC é quem decide o recorte; o cliente só lê ─────────────────────────────────────────
ok('o cliente lê estudava_e_parou da RPC, sem varrer app_state por conta própria',
  /Array\.isArray\(d\.estudava_e_parou\)\?d\.estudava_e_parou:\[\]/.test(html)
  && /Array\.isArray\(r\.estudava_e_parou\)\?r\.estudava_e_parou:\[\]/.test(html));

if (bad) { console.error('test-pagantes-pararam: ' + bad + ' falha(s)'); process.exit(1); }
console.log('test-pagantes-pararam: ok (terceiro cartão, lista de nomes, grade de 4 e leitura pela RPC)');
