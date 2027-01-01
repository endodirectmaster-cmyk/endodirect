#!/usr/bin/env node
// DISCUSSÕES AUTOMÁTICAS do Mural: a fila do servidor (lib/discussao-auto.js: `selecionar`/`qualifica` = texto integral
// aberto no PMC + metanálise, diretriz, consenso, ensaio ou revisão, ainda sem linha em endodirect_mural_discussoes),
// escritas pelo Claude Code desde que DISCUSSAO_PELA_API foi desligado (30/11/2026). A resposta passa pela MESMA
// gerarDiscussao do servidor (lib/discussao.js) com a "API" simulada: nomes de fármacos em português, mínimo de 800
// caracteres ANTES da colagem das tabelas, marcador [[TABELA:n]] trocado pela tabela do artigo e o meta do servidor.
//
//   node discussao.js sql-candidatos             → SQL dos candidatos (salve o JSON em candidatos.json)
//   node discussao.js texto <candidatos.json> <pasta> [limite=5]
//        → aplica `selecionar`, baixa o texto integral (PMC; rede) e escreve <pasta>/<slug>.pedido.md (o pedido, como a
//          API o receberia) e <pasta>/<slug>.fonte.json. Quem escreve grava <pasta>/<slug>.md (só o markdown)
//   node discussao.js validar <pasta> [--refazer]
//        → confere cada <slug>.md e escreve <pasta>/gravar.sql (sem --refazer, discussão que já existe não é tocada)
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./ponte');

function sqlCandidatos() {
  return `-- Discussões: artigos abertos (PMC) do tipo que rende e ainda sem discussão. O filtro final é o selecionar() do servidor.
-- Artigo que falhou (sem texto integral) nos últimos 14 dias fica de fora (registro em endodirect_tarefa_cc_bkp).
with st as materialized (select payload from public.endodirect_global_state where id = 'main')
select coalesce(jsonb_agg(jsonb_build_object('sourceId', x->>'sourceId', 'titulo', x->>'titulo', 'fonte', x->>'fonte',
  'tipo', x->>'tipo', 'studyType', x->>'studyType', 'link', x->>'link', 'at', x->'at') order by q desc), '[]'::jsonb) as candidatos
from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
      from st, jsonb_array_elements(st.payload->'radar_avisos') x
      where coalesce(x->>'link', '') ~* '/pmc/articles/PMC[0-9]+' and coalesce(x->>'sourceId', '') <> ''
        -- Tipo RETIRADO do Mural (MURAL_TIPOS_RETIRADOS no index.html) não rende discussão: o artigo não
        -- aparece para o aluno, então a discussão ficaria órfã. 02/12/2026: entrou 'Estudo Genético' e, na
        -- rodada daquele dia, 4 dos 18 candidatos eram randomização mendeliana — entravam pelo RAMO DO TEXTO,
        -- porque o padrão 'randomi[sz]' casa com "mendelian randomization". Por isso o corte é por TIPO, antes.
        and coalesce(x->>'tipo', '') not in ('Estudo Genético', 'Relato de Caso', 'Perspectiva Clínica')
        and (x->>'tipo' in ('Metanálise', 'Diretriz', 'Consenso', 'Ensaio Clínico', 'Artigo de Revisão')
             or (coalesce(x->>'titulo', '') || ' ' || coalesce(x->>'studyType', '')) ~* '(consens|guideline|guidance|diretriz|position statement|practice recommendation|standards of|randomi[sz]|placebo|double-blind|duplo-cego|clinical trial|ensaio cl)')
        and not exists (select 1 from public.endodirect_mural_discussoes d where d.source_id = x->>'sourceId')
        and not exists (select 1 from public.endodirect_tarefa_cc_bkp b where b.etapa = 'discussao_falhou'
                          and b.chave = x->>'sourceId' and b.em > now() - interval '14 days')
      order by q desc limit 40) s;
`;
}

async function texto(cands, pasta, limite) {
  const { selecionar } = P.lib('discussao-auto.js');
  const { fetchFullText } = P.lib('fulltext.js');
  const D = P.lib('discussao.js');
  const fila = selecionar(Array.isArray(cands) ? cands : [], new Set(), Math.max(1, Number(limite) || 5));
  const prontos = [], falhas = [];
  for (const it of fila) {
    const ft = await fetchFullText(it.link).catch(() => null);
    const s = P.slug(it.sourceId);
    if (!ft) { falhas.push(it.sourceId); P.gravar(path.join(pasta, s + '.fonte.json'), { item: it, ft: null }); continue; }
    // Uma subpasta por artigo: um subagente escreve, valida e grava a sua discussão sem tocar nas outras.
    const dir = path.join(pasta, s);
    P.gravar(path.join(dir, s + '.fonte.json'), { item: it, ft });
    P.gravar(path.join(dir, s + '.pedido.md'), '# Discussão: ' + it.sourceId + ' → grave só o markdown em ' + path.join(dir, s + '.md')
      + '\nDepois: node .claude/skills/mural-claude-code/discussao.js validar ' + dir + ' e rode o gravar.sql dessa pasta.'
      + '\n\n## Sistema\n' + D.SISTEMA + '\n\n## Pedido\n' + D.montarPrompt(it, ft, P.TETO_LEITURA) + '\n');
    prontos.push(s + ' (' + ft.palavras + ' palavras, ' + ft.tabelas.length + ' tabela(s), licença ' + (ft.licenca.cc || 'não declarada') + ')');
    await P.dormir(400);
  }
  return { fila: fila.map((x) => x.sourceId), prontos, sem_texto_integral: falhas };
}

async function validar(pasta, opts) {
  const D = P.lib('discussao.js');
  const M = P.lib('mural-artigo.js');
  const { fullTextForPrompt } = P.lib('fulltext.js');
  const refazer = !!(opts && opts.refazer);
  const arqs = P.arquivosFonte(pasta);
  const ok = [], falhas = [], recusas = [], semResposta = [];
  for (const f of arqs) {
    const { item, ft } = P.lerJson(f);
    if (!ft) { falhas.push({ sid: item.sourceId, motivo: 'sem_texto_integral' }); continue; }
    const arqMd = f.replace(/\.fonte\.json$/, '.md');
    if (!fs.existsSync(arqMd)) { semResposta.push(item.sourceId); continue; }
    const md = fs.readFileSync(arqMd, 'utf8').replace(/^\s*```(?:markdown|md)?\s*\n/i, '').replace(/\n```\s*$/, '');
    const out = await P.comIA(() => md, () => D.gerarDiscussao('claude-code', item, { fullText: ft }));
    if (!out.ok) { recusas.push([item.sourceId, out.motivo + (out.motivo === 'resposta_curta' ? ' (mínimo de 800 caracteres antes das tabelas)' : '')]); continue; }
    const vet = P.vetadaEm(out.markdown);
    if (vet) { recusas.push([item.sourceId, 'palavra vetada (ou FT4/FT3) em: ' + vet]); continue; }
    // Números do texto da discussão (antes das tabelas do artigo) que não estão no texto enviado: aviso, não bloqueio.
    const fora = M.conferirNumeros([md.replace(/^[ \t]*\[\[TABELA:\d+\]\][ \t]*$/gm, '')], fullTextForPrompt(ft, P.TETO_LEITURA));
    const meta = Object.assign({}, out.meta, { modelo: 'claude-code' });
    ok.push({ sid: item.sourceId, markdown: out.markdown, meta, md5: P.md5(out.markdown), fora });
  }
  const sql = ok.length || falhas.length ? sqlGravar(ok, falhas, refazer) : '';
  P.gravarSql(pasta, sql);
  const lote = P.loteEspera('discussao');
  const sqlEspera = P.gravarEspera(pasta, linhasSql(ok), sqlGravar(ok, falhas, refazer, lote));
  return { ok: ok.map((x) => x.sid + ' (' + x.markdown.length + ' caracteres; tabelas ' + JSON.stringify(x.meta.tabelas_inseridas) + (x.fora.length ? '; números a conferir: ' + x.fora.join(' ') : '') + ')'),
    falhas: falhas.map((x) => x.sid + ': ' + x.motivo), recusas, sem_resposta: semResposta, sql: sql ? path.join(pasta, 'gravar.sql') : '',
    lote_espera: sqlEspera ? lote : '', sql_espera: sqlEspera };
}

const linhasSql = (ok) => ok.map((o) => ({ sid: o.sid, markdown: o.markdown, meta: o.meta }));
// `lote`: lê as linhas da tabela de espera em vez de as levar escritas no SQL.
function sqlGravar(ok, falhas, refazer, lote) {
  const COLS = 'x(sid text, markdown text, meta jsonb)';
  const fonteV = lote ? `select x.* from public.endodirect_carga_espera e cross join lateral jsonb_to_record(e.dado) as ${COLS} where e.lote = ${P.q(lote)} and e.dado ? 'sid'`
    : `select * from jsonb_to_recordset(${P.jbLinhas(linhasSql(ok))}) as ${COLS}`;
  const partes = [`-- Discussões: ${ok.length} do Claude Code e ${falhas.length} falha(s) registrada(s) (discussao.js validar, ${new Date().toISOString()}).
-- Uma transação: backup da linha anterior (ou null) em endodirect_tarefa_cc_bkp e upsert em endodirect_mural_discussoes
-- (source_id, markdown, meta, updated_at), como o servidor gravava. ${refazer ? 'REFAZER: sobrescreve a que existir.' : 'Discussão que já existe não é tocada.'}`];
  if (falhas.length) {
    partes.push(`insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
select 'discussao_falhou', x, null, null, 'falhou: sem_texto_integral (o PMC não devolveu o texto integral)'
from unnest(array[${falhas.map((f) => P.q(f.sid)).join(', ')}]) x;`);
  }
  if (ok.length) {
    partes.push(`with v as (${fonteV}),
bkp as (
  insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
  select 'discussao', v.sid, case when d.source_id is null then null else to_jsonb(d) end, case when d.source_id is null then null else md5(to_jsonb(d)::text) end, 'antes da discussão do Claude Code'
  from v left join public.endodirect_mural_discussoes d on d.source_id = v.sid
  ${refazer ? '' : 'where d.source_id is null'}
  returning 1
)
insert into public.endodirect_mural_discussoes as d (source_id, markdown, meta, updated_at)
select v.sid, v.markdown, v.meta, now() from v
on conflict (source_id) do ${refazer ? 'update set markdown = excluded.markdown, meta = excluded.meta, updated_at = now()' : 'nothing'}
returning d.source_id, length(d.markdown) as caracteres, (select count(*) from bkp) as backups;`);
    if (lote) partes.push(P.sqlEsvaziaEspera(lote, 'public.endodirect_mural_discussoes', "a.markdown = e.dado->>'markdown'").trim());
    partes.push(`-- Conferência (mesma transação; é o resultado que o conector mostra): o markdown gravado é o que a ferramenta montou.
select v.sid, d.meta->>'modelo' as modelo, md5(d.markdown) = v.md5 as confere
from (values ${ok.map((o) => '(' + P.q(o.sid) + ', ' + P.q(o.md5) + ')').join(',\n  ')}) v(sid, md5)
left join public.endodirect_mural_discussoes d on d.source_id = v.sid;`);
  } else {
    partes.push("select 'falhas registradas' as resultado;");
  }
  return partes.join('\n') + '\n';
}

module.exports = { sqlCandidatos, texto, validar, sqlGravar };

if (require.main === module) {
  const [cmd, a, b, c] = process.argv.slice(2);
  (async () => {
    if (cmd === 'sql-candidatos') return console.log(sqlCandidatos());
    if (cmd === 'texto' && a && b) { P.garantirProxy(); return console.log(JSON.stringify(await texto(P.lerJsonSql(a), b, c), null, 1)); }
    if (cmd === 'validar' && a) return console.log(JSON.stringify(await validar(a, { refazer: process.argv.includes('--refazer') }), null, 1));
    console.error('uso: discussao.js sql-candidatos | texto <candidatos.json> <pasta> [limite] | validar <pasta> [--refazer]');
    process.exit(2);
  })().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
}
