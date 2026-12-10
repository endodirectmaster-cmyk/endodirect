#!/usr/bin/env node
// OFERTA DO LEMBRETE NO FIM DA QUESTÃO DO DIA (09/12/2026).
//
// Professor, perguntando se valia gamificação: mostrei que a ofensiva e a meta que já existem são
// usadas por 5 alunos de 185, que o lembrete diário do Perfil foi ligado por 1, e que quem responde
// a Questão do Dia 7 vezes ou mais fica ativo em 76% dos casos contra 15% de quem nunca respondeu.
// Ele decidiu: *"Pedir o push no momento certo"* → "ok".
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - a oferta aparecer ANTES de o aluno responder (rouba a atenção da questão);
//  - voltar a aparecer para quem já ligou o lembrete, ou para quem disse "agora não" ontem;
//  - aparecer em aparelho sem push, onde o botão não tem o que fazer;
//  - gravar a meta errada ou perder o fuso, que é o que o servidor lê para saber a hora.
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

// ── 1. A oferta só entra depois da resposta ───────────────────────────────────────────────────
ok('🧨 a oferta só é montada quando há resposta (nunca antes de o aluno responder)',
  /body\.innerHTML=qotdCardHTML\(q,ans\)\+\(ans\?qotdLembreteHTML\(\):''\)\+footer;/.test(html));
ok('🧨 os botões só são ligados quando há resposta',
  /if\(ans\)\{try\{qotdLembreteLigar\(\);\}catch\(e\)\{\}\}/.test(html));

// ── 2. Quem não deve ver, não vê ──────────────────────────────────────────────────────────────
const cx = { lembretePref: () => ({ on: false, h: 19, q: 10 }), pushSupported: () => true, lsGet: () => 0, Date };
vm.createContext(cx);
vm.runInContext([corpo('qotdLembreteHora'), corpo('qotdLembreteCabe'), corpo('qotdLembreteHTML'),
  ';this.__cabe=qotdLembreteCabe;this.__html=qotdLembreteHTML;'].join('\n'), cx);

ok('quem ainda não ligou o lembrete vê a oferta', cx.__cabe() === true);
cx.lembretePref = () => ({ on: true, h: 7, q: 10 });
ok('🧨 quem JÁ ligou o lembrete não vê nada', cx.__cabe() === false && cx.__html() === '');
cx.lembretePref = () => ({ on: false, h: 19, q: 10 });
cx.pushSupported = () => false;
ok('🧨 aparelho sem push não vê a oferta (o botão não teria o que fazer)', cx.__cabe() === false);
cx.pushSupported = () => true;
cx.lsGet = () => Date.now() + 5 * 86400000;
ok('🧨 quem disse "agora não" não é perguntado de novo enquanto o prazo corre', cx.__cabe() === false);
cx.lsGet = () => Date.now() - 1000;
ok('passado o prazo, a oferta volta', cx.__cabe() === true);

// ── 3. A hora proposta é a de agora, a hora em que ele estuda ─────────────────────────────────
const h = new Date().getHours();
const esperada = (h >= 5 && h <= 23) ? h : 19;
ok('a hora proposta é a de agora (ou 19h de madrugada)', cx.__html().indexOf('>' + (esperada < 10 ? '0' : '') + esperada + 'h<') >= 0, cx.__html().slice(0, 120));
ok('a oferta traz os dois botões', /id="qotd-lb-sim"/.test(cx.__html()) && /id="qotd-lb-nao"/.test(cx.__html()));

// ── 4. O que é gravado é o que o servidor lê ──────────────────────────────────────────────────
const lig = corpo('qotdLembreteLigar');
ok('🧨 grava on, hora, meta e FUSO (lib/lembrete-estudo.js lê o tz para achar a hora local)',
  /prof\.lembrete=\{on:true,h:h,q:\(lembretePref\(\)\.q\|\|10\),tz:lembreteFuso\(\)\}/.test(lig));
ok('sincroniza com o perfil e manda para o servidor', /lsSet\('user_profile',prof\)/.test(lig) && /queueRemoteStateSave\(\)/.test(lig));
ok('🧨 "agora não" guarda o prazo no aparelho, não no perfil do aluno',
  /lsSet\('qotd_lb_adiado',Date\.now\(\)\+QOTD_LB_ADIAR\)/.test(lig) && !/qotd_lb_adiado[\s\S]{0,80}queueRemoteStateSave/.test(lig));
ok('pede a permissão de notificação antes de gravar, e só grava se vier', /pushEnable\(\)\.then\(grava,/.test(lig));
ok('aparelho que já tem push ativo não é perguntado de novo', /pushAtivoAgora\(\)\)\{grava\(\);return;\}/.test(lig));

if (bad) { console.error('test-lembrete-qotd: ' + bad + ' falha(s)'); process.exit(1); }
console.log('test-lembrete-qotd: ok (oferta só depois da resposta, uma vez a cada 30 dias, grava o fuso que o servidor lê)');
