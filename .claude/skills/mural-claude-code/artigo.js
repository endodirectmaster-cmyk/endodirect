#!/usr/bin/env node
// MURAL: página + card-infográfico de cada artigo novo (fila = RPC endodirect_mural_artigos_fila(30, …)), feitos pelo
// Claude Code desde que ARTIGO_PELA_API foi desligado (30/11/2026). A resposta passa pela MESMA gerarArtigo do servidor
// (lib/mural-artigo.js) com a "API" simulada: normalizar, card-infográfico (normCardV2), conferirNumeros com o texto
// enviado e o teto MAX_NUMEROS_FORA. A linha gravada é a do `gravar` do lib (status, card, pagina, base, meta, tentativas).
//
//   node artigo.js sql-fila [limite]          → SQL da fila com os campos do item (salve o JSON em fila.json)
//   node artigo.js sql-esgotados [limite]     → esgotados pelo servidor (falhou 2x, 30 dias) que o Claude Code refaz
//   node artigo.js texto <fila.json> [<esgotados.json>] <pasta>  → texto de cada artigo (PMC integral ou resumo do PubMed; rede) e os lotes
//        de pedido <pasta>/lote-N.md; cada artigo tem <pasta>/<slug>.fonte.json. Quem escreve grava <slug>.resposta.json
//   node artigo.js validar <pasta> [--falhas] → confere cada resposta e escreve <pasta>/gravar.sql. Com --falhas, a
//        resposta recusada vira linha 'falhou' (como o servidor marcava); sem, fica de fora para ser corrigida.
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./ponte');

const LIMITE_PADRAO = 25;
const LOTE_ARTIGOS = 5;
const LOTE_CHARS = 80000;

function sqlFila(limite) {
  const n = Math.max(1, Math.min(100, Number(limite) || LIMITE_PADRAO));
  return `-- Mural: fila dos 30 dias (a mesma RPC do servidor) com o que o pedido precisa. Salve o JSON da coluna "fila".
with st as materialized (select payload from public.endodirect_global_state where id = 'main'),
f as (select value as sid, ordinality as o from jsonb_array_elements_text(public.endodirect_mural_artigos_fila(30, ${n})) with ordinality)
select (select jsonb_array_length(public.endodirect_mural_artigos_fila(30, 500))) as total,
  coalesce(jsonb_agg(jsonb_build_object('source_id', f.sid, 'titulo', x->>'titulo', 'titulo_pt', x->>'titulo_pt',
    'fonte', x->>'fonte', 'publicationDate', x->>'publicationDate', 'tipo', x->>'tipo', 'studyType', x->>'studyType',
    'link', x->>'link', 'pmid', x->>'pmid') order by f.o), '[]'::jsonb) as fila
from f join lateral (select x from st, jsonb_array_elements(st.payload->'radar_avisos') x where x->>'sourceId' = f.sid limit 1) y on true;
`;
}

// Esgotados: artigo dos últimos 30 dias que o SERVIDOR marcou 'falhou' duas vezes (números fora do texto, JSON
// inválido…; 23 em 30/11/2026). A fila da RPC os pula (tentativas >= 2) e o aluno veria "Infográfico em preparo" para
// sempre: a etapa do Mural os refaz, depois da fila, até completar o teto da rodada. Fica de fora: sem texto (não há o que
// refazer), meta.pular, falha do próprio Claude Code (meta.por = 'claude-code') e item oculto pelo professor.
function sqlEsgotados(limite) {
  const n = Math.max(1, Math.min(50, Number(limite) || LIMITE_PADRAO));
  return `-- Mural: esgotados pelo servidor nos últimos 30 dias, mais novos primeiro. Salve o JSON da coluna "fila".
with oc as materialized (select coalesce(payload->'radar_hidden', '[]'::jsonb) as hs from public.endodirect_global_state where id = 'main')
select coalesce(jsonb_agg(jsonb_build_object('source_id', e.source_id, 'titulo', e.x->>'titulo', 'titulo_pt', e.x->>'titulo_pt',
    'fonte', e.x->>'fonte', 'publicationDate', e.x->>'publicationDate', 'tipo', e.x->>'tipo', 'studyType', e.x->>'studyType',
    'link', e.x->>'link', 'pmid', e.x->>'pmid') order by e.updated_at desc), '[]'::jsonb) as fila
from (select a.source_id, a.updated_at, i.x
      from public.endodirect_mural_artigos a
      cross join lateral (select public.endodirect_mural_artigo_item(a.source_id) as x) i, oc
      where a.status = 'falhou' and a.tentativas >= 2 and coalesce(a.meta->>'motivo', '') <> 'sem_texto'
        and not (a.meta ? 'pular') and a.meta->>'por' is distinct from 'claude-code'
        and jsonb_typeof(i.x) = 'object' and not (oc.hs ? a.source_id)
        and (i.x->>'at') ~ '^[0-9]+$' and (i.x->>'at')::numeric >= (extract(epoch from now()) - 30 * 86400) * 1000
      order by a.updated_at desc limit ${n}) e;
`;
}

async function texto(fila, pasta) {
  const M = P.lib('mural-artigo.js');
  // Aceita a lista pura, {fila:[…]} ou a linha do SQL [{total, fila:[…]}].
  const bruta = Array.isArray(fila) && fila.length === 1 && fila[0] && Array.isArray(fila[0].fila) ? fila[0].fila
    : Array.isArray(fila) ? fila : (fila && fila.fila) || [];
  const lista = bruta.filter((x) => x && x.source_id);
  const prontos = [], semTexto = [];
  for (const it of lista) {
    const fonte = await M.obterTexto(it).catch(() => null);
    if (fonte) fonte.texto = P.entidades(fonte.texto);
    const s = P.slug(it.source_id);
    if (!fonte) { semTexto.push(it.source_id); P.gravar(path.join(pasta, s + '.fonte.json'), { item: it, fonte: null }); continue; }
    prontos.push({ it, fonte, s });
    await P.dormir(350);
  }
  // Lotes por base (texto integral × resumo: as regras mudam um pouco), até LOTE_ARTIGOS artigos ou LOTE_CHARS.
  const lotes = [];
  ['texto_integral', 'resumo'].forEach((base) => {
    let atual = null;
    prontos.filter((x) => x.fonte.base === base).forEach((x) => {
      const p = M.montarPrompt(x.it, x.fonte);
      const corte = p.indexOf('\nARTIGO\nTítulo original:');
      const regras = corte > 0 ? p.slice(0, corte) : '';
      const artigo = corte > 0 ? p.slice(corte + 1) : p;
      if (!atual || atual.itens.length >= LOTE_ARTIGOS || atual.chars + artigo.length > LOTE_CHARS) { atual = { base, regras, itens: [], chars: 0 }; lotes.push(atual); }
      atual.itens.push({ s: x.s, id: x.it.source_id, artigo });
      atual.chars += artigo.length;
    });
  });
  // Cada lote numa subpasta própria (lote-N/: lote.md + <slug>.fonte.json): um subagente escreve, valida e grava o seu
  // lote sem tocar nos outros, e o SQL grande não passa pela conversa principal.
  lotes.forEach((l, i) => {
    const dir = path.join(pasta, 'lote-' + (i + 1));
    const md = ['# Mural: lote ' + (i + 1) + ' de ' + lotes.length + ' (' + l.itens.length + ' artigo(s); base: ' + l.base + ')', '',
      'Para CADA artigo abaixo, monte o JSON pedido ({"card":…,"pagina":…}) só com o texto dele e grave em',
      '`' + dir + '/<arquivo>.resposta.json` (o nome está no título de cada artigo).',
      'Depois: node .claude/skills/mural-claude-code/artigo.js validar ' + dir + ' e rode o gravar.sql dessa pasta.', '',
      '## Sistema', M.SISTEMA, '', '## Pedido (vale para todos os artigos deste lote)', l.regras, ''];
    l.itens.forEach((x) => {
      md.push('## Artigo ' + x.id + ' → ' + x.s + '.resposta.json', x.artigo, '');
      const pr = prontos.find((y) => y.s === x.s);
      P.gravar(path.join(dir, x.s + '.fonte.json'), { item: pr.it, fonte: pr.fonte });
    });
    P.gravar(path.join(dir, 'lote.md'), md.join('\n'));
  });
  return { artigos: lista.length, com_texto: prontos.length, integral: prontos.filter((x) => x.fonte.base === 'texto_integral').length,
    sem_texto: semTexto, lotes: lotes.map((l, i) => 'lote-' + (i + 1) + '/lote.md: ' + l.itens.map((x) => x.s).join(', ')) };
}

async function validar(pasta, opts) {
  const M = P.lib('mural-artigo.js');
  const comFalhas = !!(opts && opts.falhas);
  const arqs = P.arquivosFonte(pasta);
  const ok = [], falhas = [], recusas = [], semResposta = [];
  for (const f of arqs) {
    const { item, fonte } = P.lerJson(f);
    const sid = item.source_id;
    if (!fonte) { falhas.push({ sid, meta: { motivo: 'sem_texto', detalhe: '', numeros_fora: [], origem: 'fila', em: Date.now(), por: 'claude-code' } }); continue; }
    const arqR = f.replace(/\.fonte\.json$/, '.resposta.json');
    if (!fs.existsSync(arqR)) { semResposta.push(sid); continue; }
    const txt = fs.readFileSync(arqR, 'utf8');
    const out = await P.comIA(() => txt, () => M.gerarArtigo('claude-code', item, { fonte, fetch: global.fetch }));
    let motivo = '';
    if (!out.ok) motivo = out.motivo + (out.detalhe ? ' (' + out.detalhe + ')' : '') + (out.numeros_fora ? ': ' + out.numeros_fora.join(' ') : '');
    else if (!out.card.resultado) motivo = 'card_incompleto (o card-infográfico não passou em normCardV2: falta objetivo, desfecho, resultado com gráfico ou números, ou 2 ações)';
    else { const v = P.vetadaEm({ card: out.card, pagina: out.pagina }); if (v) motivo = 'palavra_vetada: ' + v; }
    if (motivo) {
      recusas.push([sid, motivo]);
      if (comFalhas) falhas.push({ sid, meta: { motivo: out.ok ? motivo.split(' ')[0].replace(/:$/, '') : out.motivo, detalhe: out.detalhe || '', numeros_fora: out.numeros_fora || [], origem: 'fila', em: Date.now(), por: 'claude-code', pular: true } });
      continue;
    }
    const meta = Object.assign({}, out.meta, { modelo: 'claude-code', origem: 'fila' });
    ok.push({ sid, card: out.card, pagina: out.pagina, base: out.base, meta,
      md5_card: P.md5(P.jsonbTexto(out.card)), md5_pagina: P.md5(P.jsonbTexto(out.pagina)), numeros_fora: out.meta.numeros_fora || [] });
  }
  const sql = ok.length || falhas.length ? sqlGravar(ok, falhas) : '';
  P.gravarSql(pasta, sql);
  return { ok: ok.map((x) => x.sid + ' (' + x.base + (x.numeros_fora.length ? '; números a conferir: ' + x.numeros_fora.join(' ') : '') + ')'),
    falhas: falhas.map((x) => x.sid + ': ' + x.meta.motivo), recusas, sem_resposta: semResposta, sql: sql ? path.join(pasta, 'gravar.sql') : '' };
}

function sqlGravar(ok, falhas) {
  const linhas = ok.map((o) => ({ sid: o.sid, status: 'ok', card: o.card, pagina: o.pagina, base: o.base, meta: o.meta }))
    .concat(falhas.map((f) => ({ sid: f.sid, status: 'falhou', card: null, pagina: null, base: null, meta: f.meta })));
  const conf = ok.map((o) => '(' + [P.q(o.sid), P.q(o.md5_card), P.q(o.md5_pagina)].join(', ') + ')');
  return `-- Mural: ${ok.length} página(s) e ${falhas.length} falha(s) do Claude Code (artigo.js validar, ${new Date().toISOString()}).
-- Uma transação: backup da linha anterior (ou null) em endodirect_tarefa_cc_bkp e upsert como o gravar() do lib. Guarda:
-- página já pronta (status ok) não é sobrescrita. tentativas: +1 (sem_texto = 2, como o servidor).
with v as (select * from jsonb_to_recordset(${P.jb(linhas)}) as x(sid text, status text, card jsonb, pagina jsonb, base text, meta jsonb)),
bkp as (
  insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
  select 'mural', v.sid, case when a.source_id is null then null else to_jsonb(a) end, case when a.source_id is null then null else md5(to_jsonb(a)::text) end, 'antes da gravação do Claude Code (linha nova: ' || v.status || ')'
  from v left join public.endodirect_mural_artigos a on a.source_id = v.sid
  where a.source_id is null or a.status <> 'ok'
  returning 1
)
insert into public.endodirect_mural_artigos as a (source_id, status, card, pagina, base, meta, tentativas, updated_at)
select v.sid, v.status, v.card, v.pagina, v.base, v.meta, case when v.meta->>'motivo' = 'sem_texto' then 2 else 1 end, now() from v
on conflict (source_id) do update set status = excluded.status, card = excluded.card, pagina = excluded.pagina,
  base = excluded.base, meta = excluded.meta, updated_at = now(),
  tentativas = case when excluded.meta->>'motivo' = 'sem_texto' then 2 else a.tentativas + 1 end
where a.status <> 'ok'
returning a.source_id, a.status, a.tentativas, (select count(*) from bkp) as backups;
${conf.length ? `-- Conferência (mesma transação; é o resultado que o conector mostra): card e página gravados = os que a ferramenta montou; card com 'resultado'.
select v.sid, a.status, a.base, a.meta->>'modelo' as modelo, md5(a.card::text) = v.mc as card_confere, md5(a.pagina::text) = v.mp as pagina_confere,
  a.card ? 'resultado' as card_infografico
from (values ${conf.join(',\n  ')}) v(sid, mc, mp) left join public.endodirect_mural_artigos a on a.source_id = v.sid;
` : ''}`;
}

module.exports = { sqlFila, sqlEsgotados, texto, validar, sqlGravar };

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  (async () => {
    if (cmd === 'sql-fila') return console.log(sqlFila(a));
    if (cmd === 'sql-esgotados') return console.log(sqlEsgotados(a));
    // texto <fila.json> [<esgotados.json> …] <pasta>: as listas são juntadas (sem repetir) num conjunto de lotes só.
    if (cmd === 'texto' && a && b) {
      P.garantirProxy();
      const args = process.argv.slice(3), pasta = args.pop(), vistos = new Set(), juntos = [];
      args.forEach((arq) => {
        const v = P.lerJsonSql(arq);
        const l = Array.isArray(v) && v.length === 1 && v[0] && Array.isArray(v[0].fila) ? v[0].fila : Array.isArray(v) ? v : (v && v.fila) || [];
        l.forEach((x) => { if (x && x.source_id && !vistos.has(x.source_id)) { vistos.add(x.source_id); juntos.push(x); } });
      });
      return console.log(JSON.stringify(await texto(juntos, pasta), null, 1));
    }
    if (cmd === 'validar' && a) return console.log(JSON.stringify(await validar(a, { falhas: process.argv.includes('--falhas') }), null, 1));
    console.error('uso: artigo.js sql-fila [limite] | sql-esgotados [limite] | texto <fila.json> [<esgotados.json>] <pasta> | validar <pasta> [--falhas]');
    process.exit(2);
  })().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
}
