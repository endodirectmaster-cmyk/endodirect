#!/usr/bin/env node
// RADAR: resumo dos artigos que entraram com `aiSummary:false` (RADAR_PELA_API desligado em 30/11/2026), feito pelo
// Claude Code. O item sai igual ao do servidor: as respostas passam pelas próprias funções de lib/radar.js
// (buildMuralItem, buildJournalRssItem, summarizeSocietyWithAI) com a "API" simulada (ver ponte.js).
//
//   node radar.js sql-pendentes [limite]   → SQL que lista os pendentes (rode no conector e salve o JSON em pendentes.json)
//   node radar.js ler <pendentes.json> <pasta>
//        → busca o resumo de cada artigo (PubMed; RSS de revista pelo DOI no Europe PMC; sociedade: o texto gravado) e
//          escreve <pasta>/itens.json e <pasta>/lote.md (o pedido, como a API o receberia)
//   node radar.js validar <pasta>
//        → lê <pasta>/respostas.json ({"itens":[{"id":"<sourceId>", ...JSON pedido...}]}), monta cada item como o
//          servidor e escreve <pasta>/gravar.sql (backup por item + jsonb_set por item + conferência por md5)
'use strict';
const path = require('path');
const P = require('./ponte');

const LIMITE_PADRAO = 60;
const LOTE_ITENS = 15;
const CAMPOS_ARTIGO = ['titulo_pt', 'tipo', 'studyType', 'subespecialidade', 'texto', 'resumo', 'porque', 'aiSummary'];

function sqlPendentes(limite) {
  const n = Math.max(1, Math.min(200, Number(limite) || LIMITE_PADRAO));
  return `-- Radar: itens com o resumo pendente (aiSummary:false), mais novos primeiro. Salve o JSON da coluna "pendentes".
select coalesce(jsonb_agg(jsonb_build_object('sourceId', x->>'sourceId', 'titulo', x->>'titulo', 'fonte', x->>'fonte',
  'link', x->>'link', 'pmid', x->>'pmid', 'studyType', x->>'studyType', 'subespecialidade', x->>'subespecialidade',
  'publicationDate', x->>'publicationDate',
  'texto', case when x->>'sourceId' like 'society:%' then x->>'texto' end,
  'resumo', case when x->>'sourceId' like 'journalrss:%' then x->>'resumo' end) order by q desc), '[]'::jsonb) as pendentes
from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
      from public.endodirect_global_state g, jsonb_array_elements(g.payload->'radar_avisos') x
      where g.id = 'main' and x->>'aiSummary' = 'false'
        and split_part(x->>'sourceId', ':', 1) in ('pubmed', 'journalrss', 'society')
      order by q desc limit ${n}) s;
`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Leitura do resumo (rede)
// ---------------------------------------------------------------------------------------------------------------------
function semTags(s) {
  return P.entidades(String(s || '')).replace(/<h\d[^>]*>([\s\S]*?)<\/h\d>/gi, ' $1: ').replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0*39;/g, "'")
    .replace(/\s+:\s/g, ': ').replace(/\s+/g, ' ').trim();
}
function doiDe(link) {
  const m = String(link || '').match(/10\.\d{4,9}\/[^\s?#&"<>]+/);
  return m ? m[0].replace(/[.,;)]+$/, '') : '';
}
const normTit = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function europePmc(consulta) {
  const url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=3&query=' + encodeURIComponent(consulta);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) return [];
    const d = await r.json().catch(() => ({}));
    return (d && d.resultList && d.resultList.result) || [];
  } catch (e) { return []; } finally { clearTimeout(t); }
}
// Resumo de um item de RSS de revista: pelo DOI do link no Europe PMC (que já traz o PMID quando o PubMed indexou), ou
// pelo título exato; sem nada, o resumo do próprio RSS que ficou gravado.
async function resumoDoRss(it) {
  const doi = doiDe(it.link);
  let rs = doi ? await europePmc('DOI:"' + doi + '"') : [];
  if (!rs.length && it.titulo) rs = (await europePmc('TITLE:"' + String(it.titulo).replace(/"/g, ' ') + '"')).filter((x) => normTit(x.title) === normTit(it.titulo));
  const achado = rs.find((x) => x && x.abstractText && x.abstractText.length >= 200);
  if (achado) return { abstract: semTags(achado.abstractText), origem: 'europepmc' + (achado.pmid ? ' (PMID ' + achado.pmid + ')' : '') };
  const rss = semTags(it.resumo);
  return { abstract: rss, origem: rss ? 'rss gravado' : 'nada' };
}

async function ler(pendentes, pasta) {
  const { fetchArticles } = P.lib('pubmed.js');
  const lista = (Array.isArray(pendentes) ? pendentes : []).filter((x) => x && x.sourceId);
  const pmids = lista.filter((x) => /^pubmed:\d+$/.test(x.sourceId)).map((x) => x.sourceId.split(':')[1]);
  const abstracts = {};
  for (let i = 0; i < pmids.length; i += 50) {
    const arts = await fetchArticles(pmids.slice(i, i + 50)).catch(() => []);
    arts.forEach((a) => { abstracts[a.pmid] = P.entidades(a.abstract || ''); });
  }
  let itens = [];
  for (const it of lista) {
    const tipo = it.sourceId.split(':')[0];
    const base = { id: it.sourceId, tipo, titulo: it.titulo || '', fonte: it.fonte || '', link: it.link || '', publicationDate: it.publicationDate || '' };
    if (tipo === 'pubmed') {
      const pmid = it.sourceId.split(':')[1];
      itens.push(Object.assign(base, { pmid, studyType: it.studyType || '', subespecialidade: it.subespecialidade || '', abstract: abstracts[pmid] || '', origem: abstracts[pmid] ? 'pubmed' : 'nada' }));
    } else if (tipo === 'journalrss') {
      const r = await resumoDoRss(it);
      itens.push(Object.assign(base, { sigla: it.sourceId.split(':')[1] || '', abstract: r.abstract, origem: r.origem }));
      await P.dormir(300);
    } else if (tipo === 'society') {
      const texto = String(it.texto || '');
      const corte = texto.indexOf('\n\n');
      itens.push(Object.assign(base, { sigla: it.sourceId.split(':')[1] || '', cabecalho: corte > 0 ? texto.slice(0, corte) : '', abstract: corte > 0 ? texto.slice(corte + 2) : texto, origem: 'texto gravado' }));
    }
  }
  // Artigo do PubMed sem resumo lido é falha de rede (o radar só aceita artigo com resumo de 200+ caracteres): fica fora
  // do lote e tenta de novo amanhã, em vez de virar semAbstract e sumir do Mural.
  const semLeitura = itens.filter((x) => x.tipo === 'pubmed' && !x.abstract).map((x) => x.id);
  itens = itens.filter((x) => semLeitura.indexOf(x.id) < 0);
  // Lotes de até LOTE_ITENS: com um lote só, tudo na própria pasta; com mais, uma subpasta lote-N/ por lote (um subagente
  // escreve, valida e grava o seu lote; o SQL grande não passa pela conversa principal).
  const lotes = [];
  for (let i = 0; i < itens.length; i += LOTE_ITENS) lotes.push(itens.slice(i, i + LOTE_ITENS));
  const pastas = [];
  for (let k = 0; k < lotes.length; k++) {
    const dir = lotes.length === 1 ? pasta : path.join(pasta, 'lote-' + (k + 1));
    await escreverLote(dir, lotes[k], k + 1, lotes.length);
    pastas.push(dir);
  }
  return { itens: itens.length, lotes: pastas, sem_leitura_fica_para_amanha: semLeitura, sem_texto: itens.filter((x) => !x.abstract).map((x) => x.id), origem: itens.map((x) => x.id + ' ← ' + x.origem) };
}

// O pedido de cada item, exatamente como o lib o mandaria à API: sistema e instruções uma vez, os dados de cada item.
async function escreverLote(dir, itens, k, total) {
  const radar = P.lib('radar.js');
  const grupos = {};
  for (const it of itens) {
    let ped;
    if (it.tipo === 'society') ped = await P.capturarPedido(() => radar.summarizeSocietyWithAI('claude-code', { title: it.titulo, summary: it.abstract }, it.sigla));
    else ped = await P.capturarPedido(() => radar.summarizeWithAI('claude-code', artigoDe(it)));
    const corte = ped.mensagem.indexOf('\n\nResponda SOMENTE com JSON');
    const g = it.tipo === 'society' ? 'comunicado de sociedade' : 'artigo';
    grupos[g] = grupos[g] || { sistema: ped.sistema, instrucoes: corte > 0 ? ped.mensagem.slice(corte + 2) : '', itens: [] };
    grupos[g].itens.push({ id: it.id, dados: corte > 0 ? ped.mensagem.slice(0, corte) : ped.mensagem });
  }
  P.gravar(path.join(dir, 'itens.json'), itens);
  const partes = ['# Radar: lote ' + k + ' de ' + total + ' (' + itens.length + ' item(ns)) para o Mural', '',
    'Para CADA item, escreva o JSON pedido nas instruções do grupo dele, usando SÓ o texto do item. Grave tudo em',
    '`' + path.join(dir, 'respostas.json') + '` assim: {"itens":[{"id":"<id exato>", ...campos do JSON pedido...}]}.',
    'Depois: node .claude/skills/mural-claude-code/radar.js validar ' + dir + ' e rode o gravar.sql dessa pasta (fora das janelas do radar).',
    'Português do Brasil; fármacos pela DCB; nunca "diabético(a)"/"obeso(a)" para a pessoa; sem "freio", "desmame/desmamar", "justamente".', ''];
  Object.keys(grupos).forEach((g) => {
    const G = grupos[g];
    partes.push('## Grupo: ' + g, '', '### Sistema', G.sistema, '', '### Instruções', G.instrucoes, '', '### Itens', '');
    G.itens.forEach((x) => partes.push('#### id: ' + x.id, x.dados, ''));
  });
  P.gravar(path.join(dir, 'lote.md'), partes.join('\n'));
}

// O "article" que o radar tinha nas mãos quando chamou summarizeWithAI/buildMuralItem.
function artigoDe(it) {
  if (it.tipo === 'pubmed') {
    return { pmid: it.pmid, title: it.titulo, journal: it.fonte, publicationDate: it.publicationDate, abstract: it.abstract,
      link: it.link, studyType: it.studyType, subespecialidade: it.subespecialidade };
  }
  return { title: it.titulo, journal: it.fonte, studyType: '', subespecialidade: '', abstract: it.abstract || '' };
}

// ---------------------------------------------------------------------------------------------------------------------
// Validação + SQL
// ---------------------------------------------------------------------------------------------------------------------
function escolher(o, campos) { const r = {}; campos.forEach((k) => { if (o[k] !== undefined) r[k] = o[k]; }); return r; }

async function montar(it, resp) {
  const radar = P.lib('radar.js');
  const txt = JSON.stringify(Object.assign({}, resp, { id: undefined }));
  const sem = resp && resp.semAbstract === true;
  if (!resp || typeof resp !== 'object' || !resp.resumo && !sem) return { recusa: 'resposta sem "resumo"' };
  if (it.tipo === 'pubmed') {
    if (sem && !it.abstract) return { recusa: 'semAbstract sem resumo lido (falha de leitura, não de conteúdo): não ocultar' };
    const b = await P.comIA(() => txt, () => radar.buildMuralItem(artigoDe(it), 'claude-code'));
    if (!b) return sem ? { ocultar: true } : { recusa: 'o radar descartou a resposta' };
    return { patch: escolher(b, CAMPOS_ARTIGO) };
  }
  if (it.tipo === 'journalrss') {
    const entry = { title: it.titulo, link: it.link, pubDate: '', summary: it.abstract || '' };
    const b = await P.comIA(() => txt, () => radar.buildJournalRssItem(entry, { sigla: it.sigla, journal: it.fonte }, 'claude-code'));
    if (!b) return sem ? { ocultar: true } : { recusa: 'o radar descartou a resposta' };
    // A data vem do <pubDate> do feed no servidor; aqui, da que já está gravada no item (mesmo texto).
    if (it.publicationDate) b.texto = '📅 Data de publicação: ' + it.publicationDate + '\n' + b.texto;
    return { patch: escolher(b, CAMPOS_ARTIGO) };
  }
  if (it.tipo === 'society') {
    if (sem) return { recusa: 'comunicado de sociedade não tem semAbstract (o servidor não descartava)' };
    const ai = await P.comIA(() => txt, () => radar.summarizeSocietyWithAI('claude-code', { title: it.titulo, summary: it.abstract }, it.sigla));
    if (!ai || !ai.resumo) return { recusa: 'resposta sem "resumo"' };
    const porque = ai.porque || '';
    return { patch: { titulo_pt: radar.tituloPtDe(ai, it.titulo), texto: (it.cabecalho ? it.cabecalho + '\n\n' : '') + ai.resumo + (porque ? '\n\n' + porque : ''), resumo: ai.resumo, porque, aiSummary: true } };
  }
  return { recusa: 'tipo desconhecido' };
}

async function validar(pasta) {
  // A pasta de um lote (itens.json) ou a pasta de cima, com as subpastas lote-N/: tudo num SQL só.
  const fs = require('fs');
  const dirs = fs.existsSync(path.join(pasta, 'itens.json')) ? [pasta]
    : fs.readdirSync(pasta).filter((d) => /^lote-\d+$/.test(d) && fs.existsSync(path.join(pasta, d, 'itens.json'))).map((d) => path.join(pasta, d));
  const pares = [];
  dirs.forEach((d) => { const porId = P.lerRespostas(d); P.lerJson(path.join(d, 'itens.json')).forEach((it) => pares.push([it, porId[it.id]])); });
  const patches = [], ocultar = [], recusas = [], semResposta = [];
  for (const [it, r] of pares) {
    if (!r) { semResposta.push(it.id); continue; }
    const m = await montar(it, r);
    if (m.recusa) { recusas.push([it.id, m.recusa]); continue; }
    if (m.ocultar) { ocultar.push({ sid: it.id, chave: it.id }); continue; }
    const vet = P.vetadaEm(m.patch);
    if (vet) { recusas.push([it.id, 'palavra vetada (ou FT4/FT3) em: ' + vet]); continue; }
    if (m.patch.aiSummary !== true) { recusas.push([it.id, 'aiSummary não ficou true']); continue; }
    patches.push({ sid: it.id, patch: m.patch, md5: P.md5(P.jsonbTexto(m.patch)), chaves: Object.keys(m.patch).join(',') });
  }
  const sql = patches.length || ocultar.length ? sqlGravar(patches, ocultar) : '';
  P.gravarSql(pasta, sql);
  return { resumos: patches.length, ocultar: ocultar.map((x) => x.sid), recusas, sem_resposta: semResposta, sql: sql ? path.join(pasta, 'gravar.sql') : '' };
}

function sqlGravar(patches, ocultar) {
  if (JSON.stringify([patches, ocultar]).indexOf('$radar_cc$') >= 0) throw new Error('o texto contém a etiqueta $radar_cc$ do bloco SQL');
  const lp = patches.map((p) => ({ sid: p.sid, patch: p.patch }));
  const conf = patches.map((p) => '(' + [P.q(p.sid), P.q(p.md5), P.q(p.chaves)].join(', ') + ')');
  return `-- Radar: ${patches.length} resumo(s) e ${ocultar.length} ocultado(s) pelo Claude Code (radar.js validar, ${new Date().toISOString()}).
-- Uma transação: payload travado (FOR UPDATE), backup de cada item em endodirect_tarefa_cc_bkp, jsonb_set POR ITEM
-- (só em item que ainda está com aiSummary=false) e uma gravação no fim. Recusa nas janelas do radar (10:30/20:00 UTC).
do $radar_cc$
declare p jsonb; pos int; n int := 0; r record;
begin
  if ${P.JANELA_RADAR_SQL} then
    raise exception 'janela do radar (10:20-10:50 e 19:50-20:20 UTC): rode de novo fora dela';
  end if;
  select payload into p from public.endodirect_global_state where id = 'main' for update;
  for r in select * from jsonb_to_recordset(${P.jb(lp)}) as x(sid text, patch jsonb) loop
    pos := null;
    select (e.i - 1)::int into pos from jsonb_array_elements(p->'radar_avisos') with ordinality e(v, i)
      where e.v->>'sourceId' = r.sid and e.v->>'aiSummary' = 'false' limit 1;
    continue when pos is null;
    insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
      values ('radar', r.sid, p->'radar_avisos'->pos, md5((p->'radar_avisos'->pos)::text), 'antes do resumo do Claude Code');
    p := jsonb_set(p, array['radar_avisos', pos::text], (p->'radar_avisos'->pos) || r.patch);
    n := n + 1;
  end loop;
  for r in select * from jsonb_to_recordset(${P.jb(ocultar)}) as x(sid text, chave text) loop
    continue when coalesce(p->'radar_hidden', '[]'::jsonb) ? r.chave;
    continue when not exists (select 1 from jsonb_array_elements(p->'radar_avisos') v where v->>'sourceId' = r.sid and v->>'aiSummary' = 'false');
    insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
      select 'radar_oculto', r.sid, v, md5(v::text), 'sem resumo científico (semAbstract): oculto via radar_hidden'
      from jsonb_array_elements(p->'radar_avisos') v where v->>'sourceId' = r.sid limit 1;
    p := jsonb_set(p, '{radar_hidden}', coalesce(p->'radar_hidden', '[]'::jsonb) || to_jsonb(r.chave));
    n := n + 1;
  end loop;
  if n > 0 then
    update public.endodirect_global_state set payload = p where id = 'main';
  end if;
end $radar_cc$;
-- Conferência: cada resumo gravado bate com o md5 calculado na ferramenta; cada ocultado está no radar_hidden.
select v.sid, x->>'aiSummary' as ai_summary,
  md5((select jsonb_object_agg(k, x->k) from unnest(string_to_array(v.chaves, ',')) k)::text) = v.md5 as confere
from (values ${conf.length ? conf.join(',\n  ') : "(null::text, null::text, null::text)"}) v(sid, md5, chaves)
left join lateral (select x from public.endodirect_global_state g, jsonb_array_elements(g.payload->'radar_avisos') x
                   where g.id = 'main' and x->>'sourceId' = v.sid limit 1) y on true
where v.sid is not null
union all
select h.sid, 'oculto', coalesce((select payload->'radar_hidden' ? h.sid from public.endodirect_global_state where id = 'main'), false)
from (values ${ocultar.length ? ocultar.map((o) => '(' + P.q(o.sid) + ')').join(', ') : '(null::text)'}) h(sid) where h.sid is not null;
`;
}

module.exports = { sqlPendentes, ler, validar, montar, sqlGravar, doiDe, semTags };

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  (async () => {
    if (cmd === 'sql-pendentes') return console.log(sqlPendentes(a));
    if (cmd === 'ler' && a && b) { P.garantirProxy(); return console.log(JSON.stringify(await ler(P.lerJsonSql(a), b), null, 1)); }
    if (cmd === 'validar' && a) return console.log(JSON.stringify(await validar(a), null, 1));
    console.error('uso: radar.js sql-pendentes [limite] | ler <pendentes.json> <pasta> | validar <pasta>');
    process.exit(2);
  })().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
}
