#!/usr/bin/env node
// Literal jsonb do lote: um item por linha (11/12/2026).
//
// O gravar.sql de um lote de 5 artigos do Mural vinha numa LINHA ÚNICA de ~65 kB (o card e a página de cada artigo
// no mesmo literal jsonb). Uma linha dessas não cabe numa chamada do conector do Supabase nem numa leitura, e a
// rodada tinha de cair nos arquivos <slug>.gravar.sql, um por artigo. P.jbLinhas quebra o literal entre os itens do
// array JSON — espaço em branco que o JSON aceita ali —, então o jsonb gravado, e o md5 dele, não mudam.
//
// Este teste trava três coisas:
//   1. jbLinhas e jb descrevem o MESMO JSON (só a formatação muda);
//   2. o literal tem uma linha por item, e a aspa simples continua escapada;
//   3. o gravar.sql de um lote de 5 artigos não tem linha gigante (o que o bug produzia).

const assert = require('assert');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const P = require(path.join(RAIZ, '.claude/skills/mural-claude-code/ponte.js'));
const artigo = require(path.join(RAIZ, '.claude/skills/mural-claude-code/artigo.js'));

// O literal SQL de volta ao JSON: tira 'x'::jsonb e desfaz o escape da aspa simples.
function doLiteral(sql) {
  const m = /^'([\s\S]*)'::jsonb$/.exec(String(sql).trim());
  assert.ok(m, 'o literal devia ser \'…\'::jsonb, veio: ' + String(sql).slice(0, 60));
  return JSON.parse(m[1].replace(/''/g, "'"));
}

// ---------------------------------------------------------------- 1. mesmo JSON
const lote = [
  { sid: 'pubmed:1', texto: 'a'.repeat(4000), nota: "com aspa ' no meio" },
  { sid: 'pubmed:2', texto: 'b'.repeat(4000), nota: 'sem aspa' },
  { sid: 'pubmed:3', texto: 'c'.repeat(4000), nota: "duas '' aspas" },
];
const umaLinha = P.jb(lote);
const varias = P.jbLinhas(lote);
assert.deepStrictEqual(doLiteral(varias), lote, 'jbLinhas mudou o conteúdo do array');
assert.deepStrictEqual(doLiteral(varias), doLiteral(umaLinha), 'jbLinhas e jb descrevem JSON diferente');

// ---------------------------------------------------------------- 2. uma linha por item
assert.strictEqual(varias.split('\n').length, lote.length, 'o literal devia ter uma linha por item do lote');
assert.strictEqual(umaLinha.split('\n').length, 1, 'jb continua numa linha só (é o literal curto)');
assert.ok(/'' no meio/.test(varias), 'a aspa simples precisa continuar escapada como duas aspas');
assert.ok(!/\n'/.test(varias.slice(1)) , 'nenhuma linha pode começar com aspa solta (literal quebrado)');

// Array de 1 item e valor que não é array caem no jb de sempre: literal curto, uma linha.
assert.strictEqual(P.jbLinhas([lote[0]]).split('\n').length, 1, 'lote de 1 item não precisa quebrar');
assert.strictEqual(P.jbLinhas({ a: 1 }), P.jb({ a: 1 }), 'objeto que não é array vai pelo jb');
assert.strictEqual(P.jbLinhas([]), P.jb([]), 'array vazio vai pelo jb');

// ---------------------------------------------------------------- 3. gravar.sql do lote sem linha gigante
const LIMITE = 20000; // uma linha acima disto não cabe numa chamada do conector
const ok = [];
for (let i = 1; i <= 5; i++) {
  const card = { objetivo: 'o'.repeat(600), resultado: 'r'.repeat(900), acoes: ['a'.repeat(300), 'b'.repeat(300)] };
  const pagina = { titulo: 't'.repeat(120), corpo: 'p'.repeat(9000) };
  ok.push({ sid: 'pubmed:4300000' + i, arq: '/tmp/x' + i + '.fonte.json', card, pagina, base: 'full text',
    meta: { modelo: 'claude-code', origem: 'fila', numeros_fora: [] },
    md5_card: P.md5(P.jsonbTexto(card)), md5_pagina: P.md5(P.jsonbTexto(pagina)), numeros_fora: [] });
}
const sql = artigo.sqlGravar(ok, [], false);
const maior = sql.split('\n').reduce((m, l) => Math.max(m, l.length), 0);
assert.ok(sql.length > LIMITE, 'o lote de teste precisa ser grande o bastante para o teste valer (' + sql.length + ' B)');
assert.ok(maior <= LIMITE, 'o gravar.sql do lote voltou a ter linha gigante: ' + maior + ' caracteres (teto ' + LIMITE + ')');

// E o literal do SQL continua descrevendo os 5 artigos, na ordem.
const mLit = /jsonb_to_recordset\('([\s\S]*?)'::jsonb\)/.exec(sql);
assert.ok(mLit, 'o gravar.sql devia ter o literal do lote em jsonb_to_recordset');
const lido = JSON.parse(mLit[1].replace(/''/g, "'"));
assert.strictEqual(lido.length, 5, 'o literal devia ter os 5 artigos');
assert.deepStrictEqual(lido.map((x) => x.sid), ok.map((x) => x.sid), 'a ordem dos artigos mudou');
assert.deepStrictEqual(lido[0].card, ok[0].card, 'o card do 1º artigo mudou ao quebrar o literal');

console.log('ok: literal jsonb do lote com uma linha por item (maior linha do gravar.sql: ' + maior + ' B)');
