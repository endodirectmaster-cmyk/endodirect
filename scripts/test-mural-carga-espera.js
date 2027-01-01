#!/usr/bin/env node
// Gravação do Mural e das discussões pela tabela de espera (01/01/2027).
//
// O gravar.sql leva o texto inteiro das páginas, e quem o roda reescreve tudo na chamada do conector. Pela espera, os
// textos sobem por HTTP direto do arquivo (casos-osce/envia.js, tipo `linhas`) e o SQL só lê o lote. Este teste trava:
//   1. o SQL curto não leva o texto, lê o lote certo e mantém backup, guarda e conferência por md5 do SQL comprido;
//   2. as chaves do arquivo da espera passam na regra da função (minúsculas, números e hífen, até 90) e não se repetem;
//   3. a linha da espera só perde o texto depois de comparada com a tabela final;
//   4. `validar` sem nada a gravar apaga o par de arquivos da rodada anterior.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const F = path.join(RAIZ, '.claude/skills/mural-claude-code');
const P = require(path.join(F, 'ponte.js'));
const artigo = require(path.join(F, 'artigo.js'));
const discussao = require(path.join(F, 'discussao.js'));

const LOTE = 'mural-20270101204500';
const cards = [1, 2, 3].map((i) => {
  const card = { resultado: { subtitulo: 'TEXTO-DO-CARD-' + i }, conclusao: 'c'.repeat(900) };
  const pagina = { introducao: 'TEXTO-DA-PAGINA-' + i + 'p'.repeat(6000) };
  return { sid: 'pubmed:4300000' + i, card, pagina, base: 'texto_integral', meta: { modelo: 'claude-code' },
    md5_card: P.md5(P.jsonbTexto(card)), md5_pagina: P.md5(P.jsonbTexto(pagina)) };
});
const falha = { sid: 'pubmed:43000009', meta: { motivo: 'sem_texto', por: 'claude-code' } };

// 1. artigo.js
const curto = artigo.sqlGravar(cards, [falha], false, LOTE), comprido = artigo.sqlGravar(cards, [falha], false);
assert.ok(/TEXTO-DA-PAGINA-1/.test(comprido) && !/endodirect_carga_espera/.test(comprido), 'sem lote, o gravar.sql continua como era');
assert.ok(!/TEXTO-D/.test(curto), 'o SQL da espera não pode levar o texto do card nem da página');
assert.ok(curto.length < 4500, 'o SQL da espera devia ser curto, veio com ' + curto.length + ' caracteres');
assert.ok(curto.includes("from public.endodirect_carga_espera e") && curto.includes("e.lote = '" + LOTE + "'"), 'lê o lote certo');
['insert into public.endodirect_tarefa_cc_bkp', "where a.status <> 'ok'", 'on conflict (source_id) do update', '-- Conferência'].forEach((x) =>
  assert.ok(curto.includes(x) && comprido.includes(x), 'falta no SQL: ' + x));
cards.forEach((c) => assert.ok(curto.includes(c.md5_card) && curto.includes(c.md5_pagina), 'a conferência por md5 tem de trazer ' + c.sid));
assert.ok(!/\bdelete\b/i.test(curto), 'o conector recusa a palavra; a espera é esvaziada por update');

// 3. só esvazia o que já está igual na tabela final, e antes da conferência
const iEsvazia = curto.indexOf('update public.endodirect_carga_espera'), iConf = curto.indexOf('-- Conferência');
assert.ok(iEsvazia > curto.indexOf('on conflict') && iEsvazia < iConf, 'esvazia depois de gravar e antes da conferência (a última consulta é a que o conector mostra)');
assert.ok(/a\.card is not distinct from/.test(curto) && /a\.pagina is not distinct from/.test(curto), 'compara card e página antes de esvaziar');

// 1. discussao.js
const d = [{ sid: 'pubmed:43000001', markdown: 'TEXTO-DA-DISCUSSAO ' + 'm'.repeat(9000), meta: { modelo: 'claude-code' }, md5: 'f'.repeat(32) }];
const dc = discussao.sqlGravar(d, [], false, 'discussao-20270101204500');
assert.ok(!/TEXTO-DA-DISCUSSAO/.test(dc) && dc.includes("e.lote = 'discussao-20270101204500'") && dc.includes('f'.repeat(32)), 'discussão pela espera: sem o texto, com o lote e o md5');
assert.ok(/a\.markdown = e\.dado->>'markdown'/.test(dc) && dc.indexOf('update public.endodirect_carga_espera') < dc.indexOf('-- Conferência'), 'discussão: esvazia só o igual, antes da conferência');

// 2 e 4. arquivos
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'espera-'));
const sids = ['pubmed:43000001', 'journalrss:EJE:https://academic.oup.com/ejendo/advance-article/doi/10.1093/ejendo/lvag244/9289638?rss=1', 'journalrss:EJE:https://academic.oup.com/ejendo/advance-article/doi/10.1093/ejendo/lvag245/9289639?rss=1'];
const alvo = P.gravarEspera(pasta, sids.map((sid) => ({ sid, status: 'ok' })), 'select 1;');
const arq = JSON.parse(fs.readFileSync(path.join(pasta, 'espera.json'), 'utf8'));
assert.strictEqual(path.basename(alvo), 'gravar-espera.sql');
assert.deepStrictEqual(arq.map((x) => x.dado.sid), sids, 'o arquivo leva as linhas inteiras, na ordem');
arq.forEach((x) => assert.ok(/^[a-z0-9-]{1,90}$/.test(x.chave), 'chave fora da regra da função: ' + x.chave));
assert.strictEqual(new Set(arq.map((x) => x.chave)).size, sids.length, 'chaves repetidas');
assert.ok(/^[a-z0-9-]{3,60}$/.test(P.loteEspera('mural')), 'nome do lote fora da regra da função');
assert.strictEqual(P.gravarEspera(pasta, [], ''), '');
assert.deepStrictEqual(fs.readdirSync(pasta), [], 'sem nada a gravar, o par de arquivos da rodada anterior sai');
fs.rmdirSync(pasta);
// A função do servidor continua com as mesmas regras de nome.
const fn = fs.readFileSync(path.join(RAIZ, '.claude/skills/casos-osce/index-carga.ts'), 'utf8');
assert.ok(fn.includes('/^[a-z0-9-]{3,60}$/.test(String(b.lote))') && fn.includes('/^[a-z0-9-]{1,90}$/.test(String(b.chave))'), 'a regra de nome mudou na função: rever chaveEspera e loteEspera');
console.log('ok: Mural e discussões pela tabela de espera (SQL de ' + curto.length + ' caracteres no lugar de ' + comprido.length + ')');
