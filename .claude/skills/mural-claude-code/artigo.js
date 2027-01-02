#!/usr/bin/env node
// MURAL: página + card-infográfico de cada artigo novo (fila = RPC endodirect_mural_artigos_fila(30, …)), feitos pelo
// Claude Code desde que ARTIGO_PELA_API foi desligado (30/11/2026). A resposta passa pela MESMA gerarArtigo do servidor
// (lib/mural-artigo.js) com a "API" simulada: normalizar, card-infográfico (normCardV2), conferirNumeros com o texto
// enviado e o teto MAX_NUMEROS_FORA. A linha gravada é a do `gravar` do lib (status, card, pagina, base, meta, tentativas).
//
//   node artigo.js sql-fila [limite]          → SQL da fila com os campos do item (salve o JSON em fila.json)
//   node artigo.js sql-esgotados [limite]     → esgotados pelo servidor (falhou 2x, 30 dias) que o Claude Code refaz
//   node artigo.js sql-journalrss [limite]    → artigos de RSS de revista (journalrss:) dos 30 dias sem PMID nem PMC, sem
//        página pronta: o servidor não os gera (a fila exige PMID ou PMC), e desde a v556 o Mural só os mostra com card
//   node artigo.js texto <fila.json> [<esgotados.json>] [<journalrss.json>] <pasta> [--teto N]
//        → texto de cada artigo (PMC integral ou resumo do PubMed; journalrss: o resumo publicado, pelo DOI/título no
//          Europe PMC ou no PubMed; rede) e os lotes <pasta>/lote-N/lote.md; cada artigo tem <slug>.fonte.json. Quem
//          escreve grava <slug>.resposta.json. Teto da rodada: 25 artigos com texto, na ordem das listas (o resto fica
//          para amanhã). Carta, resposta a carta, editorial, comentário, Perspective e errata (regra do professor,
//          30/11/2026) não viram lote: vão para <pasta>/ocultar.sql (radar_hidden)
//   node artigo.js validar <pasta> [--falhas] → confere cada resposta e escreve <pasta>/gravar.sql (o lote inteiro) e,
//        ao lado de cada artigo, <slug>.gravar.sql (só ele: SQL menor). Com --falhas, a resposta recusada vira linha
//        'falhou' (como o servidor marcava); sem, fica de fora para ser corrigida. Resposta {"ocultar":"carta|…"} → ocultar.sql
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./ponte');

const LIMITE_PADRAO = 25;
const TETO_RODADA = 25;          // artigos com texto por rodada (fila + esgotados + journalrss, nesta ordem)
const LOTE_ARTIGOS = 5;
const LOTE_CHARS = 80000;
const RETENTAR_SEM_RESUMO_DIAS = 3; // journalrss sem resumo publicado: o PubMed/Europe PMC indexa dias depois do RSS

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

// Artigos de RSS de revista (journalrss:) dos últimos 30 dias sem PMID nem link do PMC: a fila do servidor não os pega,
// e desde a v556 o Mural só mostra artigo do formato novo com card-infográfico. Professor (30/11/2026), opção escolhida:
// também ganham página + card, a partir do RESUMO publicado (pelo DOI/título no Europe PMC ou no PubMed). Ficam de
// fora: resumo do radar ainda pendente (aiSummary false: a etapa 2 decide antes), página pronta, falha do Claude Code
// com meta.pular, "sem_resumo" há menos de RETENTAR_SEM_RESUMO_DIAS dias e o que o professor ocultou.
function sqlJournalRss(limite) {
  const n = Math.max(1, Math.min(200, Number(limite) || LIMITE_PADRAO));
  return `-- Mural: artigos de RSS de revista dos 30 dias sem PMID nem PMC e sem página pronta, mais novos primeiro. Salve o JSON da coluna "fila".
with st as materialized (select payload from public.endodirect_global_state where id = 'main'),
oc as materialized (select coalesce(payload->'radar_hidden', '[]'::jsonb) as hs from st)
select coalesce(jsonb_agg(jsonb_build_object('source_id', s.x->>'sourceId', 'titulo', s.x->>'titulo', 'titulo_pt', s.x->>'titulo_pt',
    'fonte', s.x->>'fonte', 'publicationDate', s.x->>'publicationDate', 'tipo', s.x->>'tipo', 'studyType', s.x->>'studyType',
    'link', s.x->>'link', 'pmid', s.x->>'pmid') order by s.q desc), '[]'::jsonb) as fila
from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
      from st, oc, jsonb_array_elements(st.payload->'radar_avisos') x
      where x->>'sourceId' like 'journalrss:%' and coalesce(x->>'aiSummary', '') <> 'false'
        and (case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end) >= (extract(epoch from now()) - 30 * 86400) * 1000
        and coalesce(x->>'tipo', '') not in ('Comunicado', 'Breaking News', 'Discussão Clínica')
        and coalesce(x->>'pmid', '') !~ '^[0-9]+$' and coalesce(x->>'link', '') !~* 'pmc'
        and not (oc.hs ? (x->>'sourceId'))
        and not exists (select 1 from public.endodirect_mural_artigos a where a.source_id = x->>'sourceId'
                          and (a.status = 'ok' or a.meta ? 'pular'
                               or (a.meta->>'motivo' = 'sem_resumo' and a.updated_at > now() - interval '${RETENTAR_SEM_RESUMO_DIAS} days')))
      order by 2 desc limit ${n}) s;
`;
}

async function texto(fila, pasta, opts) {
  const M = P.lib('mural-artigo.js');
  const R = require('./radar');
  const teto = Math.max(1, Number(opts && opts.teto) || TETO_RODADA);
  // Aceita a lista pura, {fila:[…]} ou a linha do SQL [{total, fila:[…]}].
  const bruta = Array.isArray(fila) && fila.length === 1 && fila[0] && Array.isArray(fila[0].fila) ? fila[0].fila
    : Array.isArray(fila) ? fila : (fila && fila.fila) || [];
  const lista = bruta.filter((x) => x && x.source_id);
  // Tipo de publicação do PubMed (Letter, Editorial, Comment, Published Erratum) dos que têm PMID: uma chamada por 50.
  const pts = {};
  // Primeiro autor do PubMed, na mesma chamada: a linha da revista do card leva "Zeng L, et al" (07/12/2026).
  const aut = {};
  // Revista ABREVIADA (ISOAbbreviation), na mesma chamada: o cabeçalho do card leva "Metabolism", não o nome inteiro.
  const rev = {};
  const pmids = lista.map((x) => String(x.pmid || '')).filter((x) => /^\d+$/.test(x));
  if (pmids.length) {
    const { fetchArticles } = P.lib('pubmed.js');
    for (let i = 0; i < pmids.length; i += 50) ((await fetchArticles(pmids.slice(i, i + 50)).catch(() => [])) || []).forEach((a) => { pts[a.pmid] = a.publicationTypes || []; aut[a.pmid] = a.autor || ''; rev[a.pmid] = a.journal || ''; });
  }
  const prontos = [], semTexto = [], semResumo = [], ocultar = [], depois = [];
  const oculta = (it, r) => ocultar.push({ sid: it.source_id, motivo: 'regra do professor (30/11): ' + r.categoria + ' (' + r.por + ')', titulo: String(it.titulo || '').slice(0, 140) });
  for (const it of lista) {
    // Regra do professor (30/11/2026): carta, resposta a carta, editorial, comentário, Perspective e errata nunca viram
    // página nem card; vão para o radar_hidden.
    const regra = P.tipoOculto({ titulo: it.titulo, link: it.link, studyType: it.studyType, pubTypes: pts[String(it.pmid || '')] });
    if (regra) { oculta(it, regra); continue; }
    if (aut[String(it.pmid || '')] && !it.autor) it.autor = aut[String(it.pmid || '')];
    if (rev[String(it.pmid || '')] && !it.revista_abrev) it.revista_abrev = rev[String(it.pmid || '')];
    if (prontos.length >= teto) { depois.push(it.source_id); continue; }
    // 🧨 O teto de 45.000 caracteres do lib existe pelo preço da API. Aqui quem lê é um agente, e o corte tirava do artigo
    // longo o fim da discussão, a segurança e as limitações (01/01/2027: 6 dos 21 textos; num deles, metade do artigo).
    let fonte = await M.obterTexto(it, { teto: P.TETO_LEITURA }).catch(() => null);
    let motivo = 'sem_texto';
    if (!fonte && /^journalrss:/.test(it.source_id)) {
      // RSS de revista sem PMID/PMC: o resumo publicado, como o radar.js faz para o resumo do radar.
      const r = await R.buscarResumo({ titulo: it.titulo, link: it.link }).catch(() => null);
      const rp = r && P.tipoOculto({ pubTypes: r.pubTypes });
      if (rp) { oculta(it, rp); await P.dormir(350); continue; }
      if (r && r.abstract && r.abstract.length >= 200) {
        fonte = { base: 'resumo', texto: r.abstract, meta: Object.assign({ doi: r.doi || '', resumo_de: r.origem }, /^\d+$/.test(r.pmid) ? { pmid: r.pmid } : {}) };
      } else motivo = 'sem_resumo';
    }
    if (fonte) fonte.texto = P.entidades(fonte.texto);
    const s = P.slug(it.source_id);
    if (!fonte) {
      (motivo === 'sem_resumo' ? semResumo : semTexto).push(it.source_id);
      P.gravar(path.join(pasta, s + '.fonte.json'), { item: it, fonte: null, motivo });
      await P.dormir(350);
      continue;
    }
    prontos.push({ it, fonte, s });
    await P.dormir(350);
  }
  // Ocultados: ocultar.json (lista) e ocultar.sql (radar_hidden com backup; mexe no payload: fora das janelas do radar).
  P.gravar(path.join(pasta, 'ocultar.json'), ocultar);
  P.gravar(path.join(pasta, 'ocultar.sql'), P.sqlOcultar(ocultar, 'Mural (artigo.js texto)'));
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
      'Regra do professor (30/11/2026): carta, resposta a carta, editorial, comentário, Perspective e errata nunca viram',
      'página nem card. Se o texto mostrar que o artigo é um desses, grave no .resposta.json só {"ocultar":"carta|resposta a',
      'carta|editorial|comentário|perspectiva|errata"} (vai para o radar_hidden pelo ocultar.sql da pasta).',
      'Critério de inclusão (07/12/2026, revisto em 12/12): o estudo pré-clínico, a ciência básica sem aplicação clínica e o',
      'artigo de outra área (fora da endocrinologia) também não viram página: {"ocultar":"pré-clínico|ciência básica|outra área"}.',
      'Depois: node .claude/skills/mural-claude-code/artigo.js validar ' + dir + ' e rode o gravar.sql dessa pasta (ou, um a',
      'um, o <arquivo>.gravar.sql de cada artigo; e o ocultar.sql, se houver, fora das janelas do radar).', '',
      '## Sistema', M.SISTEMA, '', '## Pedido (vale para todos os artigos deste lote)', l.regras, ''];
    l.itens.forEach((x) => {
      md.push('## Artigo ' + x.id + ' → ' + x.s + '.resposta.json', x.artigo, '');
      const pr = prontos.find((y) => y.s === x.s);
      P.gravar(path.join(dir, x.s + '.fonte.json'), { item: pr.it, fonte: pr.fonte });
    });
    P.gravar(path.join(dir, 'lote.md'), md.join('\n'));
  });
  return { artigos: lista.length, com_texto: prontos.length, integral: prontos.filter((x) => x.fonte.base === 'texto_integral').length,
    journalrss_com_resumo: prontos.filter((x) => /^journalrss:/.test(x.it.source_id)).length,
    sem_texto: semTexto, sem_resumo: semResumo, ocultar: ocultar.map((x) => x.sid + ' — ' + x.motivo), ocultar_sql: ocultar.length ? path.join(pasta, 'ocultar.sql') : '',
    ficam_para_amanha: depois, lotes: lotes.map((l, i) => 'lote-' + (i + 1) + '/lote.md: ' + l.itens.map((x) => x.s).join(', ')) };
}

async function validar(pasta, opts) {
  const M = P.lib('mural-artigo.js');
  const comFalhas = !!(opts && opts.falhas);
  const refazer = !!(opts && opts.refazer);     // grava por cima de página pronta: só quando a fonte melhorou
  const arqs = P.arquivosFonte(pasta);
  const ok = [], falhas = [], recusas = [], semResposta = [], avisos = [];
  // Ocultados: os que o `texto` já separou (ocultar.json desta pasta) + as respostas {"ocultar":"…"}.
  const arqOc = path.join(pasta, 'ocultar.json');
  const ocultar = fs.existsSync(arqOc) ? P.lerJson(arqOc).filter((x) => x && x.sid) : [];
  const porArq = {};
  for (const f of arqs) {
    const { item, fonte, motivo: motivoFonte } = P.lerJson(f);
    const sid = item.source_id;
    // journalrss sem resumo publicado ('sem_resumo'): tentativas +1 e volta em alguns dias (o PubMed indexa depois do RSS).
    const origem = /^journalrss:/.test(sid) ? 'journalrss' : 'fila';
    const arqR = f.replace(/\.fonte\.json$/, '.resposta.json');
    const txt = fs.existsSync(arqR) ? fs.readFileSync(arqR, 'utf8') : '';
    const j = txt ? P.jsonDaResposta(txt) : null;
    // A decisão de ocultar vale também para o artigo sem texto: em 26/12/2026, a metanálise MATCH voltava a cada 3 dias
    // pela revista, sem resumo, porque o RSS cola o subtítulo no título e o gêmeo do PubMed, já no Mural, não era achado.
    if (j && j.ocultar && !j.card) {
      const cat = P.categoriaOcultar(j.ocultar, ['duplicado']);
      if (!cat) { recusas.push([sid, '"ocultar" só aceita ' + P.CATEGORIAS_OCULTAS.join(', ') + ' ou duplicado']); continue; }
      const motivo = cat === 'duplicado' ? 'artigo repetido (decisão do Claude Code)' : 'regra do professor (30/11): ' + cat + ' (decisão do Claude Code)';
      if (!ocultar.some((x) => x.sid === sid)) ocultar.push({ sid, motivo, titulo: String(item.titulo || '').slice(0, 140) });
      continue;
    }
    if (!fonte) { falhas.push({ sid, arq: f, meta: { motivo: motivoFonte || 'sem_texto', detalhe: '', numeros_fora: [], origem, em: Date.now(), por: 'claude-code' } }); continue; }
    if (!txt) { semResposta.push(sid); continue; }
    const out = await P.comIA(() => txt, () => M.gerarArtigo('claude-code', item, { fonte, fetch: global.fetch }));
    let motivo = '';
    if (!out.ok) motivo = out.motivo + (out.detalhe ? ' (' + out.detalhe + ')' : '') + (out.numeros_fora ? ': ' + out.numeros_fora.join(' ') : '');
    else if (!out.card.resultado) motivo = 'card_incompleto (o card-infográfico não passou em normCardV2: falta objetivo, desfecho, resultado com gráfico ou números, ou 2 ações)';
    else { const v = P.vetadaEm({ card: out.card, pagina: out.pagina }); if (v) motivo = 'palavra_vetada: ' + v; }
    if (motivo) {
      recusas.push([sid, motivo]);
      if (comFalhas) falhas.push({ sid, arq: f, meta: { motivo: out.ok ? motivo.split(' ')[0].replace(/:$/, '') : out.motivo, detalhe: out.detalhe || '', numeros_fora: out.numeros_fora || [], origem, em: Date.now(), por: 'claude-code', pular: true } });
      continue;
    }
    // O autor vem do PubMed (item.autor), não da leitura do texto: o full text quase nunca traz a lista de autores.
    if (!out.card.autor && item.autor) out.card.autor = String(item.autor).slice(0, 70);
    // A revista abreviada também vem do PubMed (ISOAbbreviation), nunca da leitura do texto.
    if (!out.card.revista_abrev && item.revista_abrev) out.card.revista_abrev = String(item.revista_abrev).slice(0, 40);
    const meta = Object.assign({}, out.meta, { modelo: 'claude-code', origem });
    avisosCard(out.card, out.pagina).forEach((t) => avisos.push(sid + ': ' + t));
    ok.push({ sid, arq: f, card: out.card, pagina: out.pagina, base: out.base, meta,
      md5_card: P.md5(P.jsonbTexto(out.card)), md5_pagina: P.md5(P.jsonbTexto(out.pagina)), numeros_fora: out.meta.numeros_fora || [] });
  }
  const sql = ok.length || falhas.length ? sqlGravar(ok, falhas, refazer) : '';
  P.gravarSql(pasta, sql);
  // O caminho curto: textos pela tabela de espera, SQL pequeno (ver ponte.js, "CARGA PELA TABELA DE ESPERA").
  const lote = P.loteEspera('mural');
  const sqlEspera = P.gravarEspera(pasta, linhasSql(ok, falhas), sqlGravar(ok, falhas, refazer, lote));
  // Um SQL por artigo, ao lado do .fonte.json (o do lote leva o texto de até 5 páginas; este, de uma). Mesma guarda:
  // rodar os dois não grava duas vezes. O de um artigo que agora não passou é apagado do disco (não fica um velho).
  ok.forEach((o) => { porArq[o.arq] = sqlGravar([o], [], refazer); });
  falhas.forEach((x) => { porArq[x.arq] = sqlGravar([], [x], refazer); });
  arqs.forEach((f) => {
    const alvo = f.replace(/\.fonte\.json$/, '.gravar.sql');
    if (porArq[f]) P.gravar(alvo, porArq[f]);
    else if (fs.existsSync(alvo)) fs.unlinkSync(alvo);
  });
  P.gravar(path.join(pasta, 'ocultar.sql'), P.sqlOcultar(ocultar, 'Mural (artigo.js validar)'));
  if (ocultar.length) P.gravar(arqOc, ocultar);
  return { ok: ok.map((x) => x.sid + ' (' + x.base + (x.numeros_fora.length ? '; números a conferir: ' + x.numeros_fora.join(' ') : '') + ')'),
    avisos, falhas: falhas.map((x) => x.sid + ': ' + x.meta.motivo), ocultar: ocultar.map((x) => x.sid + ' — ' + x.motivo), recusas, sem_resposta: semResposta,
    sql: sql ? path.join(pasta, 'gravar.sql') : '', lote_espera: sqlEspera ? lote : '', sql_espera: sqlEspera, sql_por_artigo: Object.keys(porArq).length, ocultar_sql: ocultar.length ? path.join(pasta, 'ocultar.sql') : '' };
}

// Defeitos que a tela mostra e o texto não (02/01/2027: dez cards no ar com "11,7% · com placebo" e "1,21 vez", sem dizer do
// quê). O "rotulo_topo" NÃO aparece na tela (professor, 07/12/2026: "sem rótulo solto dentro da caixa"): o grupo, a dose, o
// prazo e a comparação têm de estar em "rotulo" ou "nota". Texto com "…" no fim passou do limite e foi cortado. Só avisa.
function avisosCard(card, pagina) {
  const av = [], gs = (card && card.grupos) || [], pl = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{4,}|\d+/g) || [];
  const geral = ['diferenca', 'amostra', 'desfecho', 'primario', 'seguranca', 'aumento', 'reducao', 'grupo', 'perda', 'para', 'mais', 'menos', 'com'];
  gs.forEach((g, i) => {
    const visto = pl([g.valor, g.rotulo, g.nota, card.titulo_card].join(' '));
    const falta = pl(g.rotulo_topo).filter((w) => !geral.includes(w) && !visto.some((v) => v.slice(0, 5) === w.slice(0, 5)));
    if (falta.length) av.push('rótulo de cima que a tela não mostra: "' + g.rotulo_topo + '" (ponha em rotulo ou nota de "' + g.valor + ' ' + g.rotulo + '")');
    if (gs.some((h, j) => j < i && h.rotulo === g.rotulo && (h.nota || '') === (g.nota || ''))) av.push('dois números com o mesmo texto: "' + g.rotulo + '"');
  });
  const corta = (o, onde) => { if (typeof o === 'string') { if (/…$/.test(o)) av.push('texto cortado em ' + onde + ': "' + o.slice(-60) + '"'); }
    else if (o && typeof o === 'object') Object.keys(o).forEach((k) => corta(o[k], onde + '.' + k)); };
  corta(card, 'card'); corta(pagina, 'pagina');
  return av;
}

// `refazer`: grava POR CIMA de página que já está pronta (status ok). Existe desde 06/12/2026, quando
// o conserto do corte clínico mostrou que três páginas tinham sido escritas a partir de um resumo com
// os sinais de "menor que" apagados. Sem isto, a única saída seria editar o SQL à mão — que a skill
// proíbe, e com razão: é onde se perde a guarda e a conferência por md5.
// 🧨 Use só quando a FONTE melhorou (texto que chegou cortado, licença liberada). Refazer por gosto
// apaga a página que o professor já pode ter revisado.
const linhasSql = (ok, falhas) => ok.map((o) => ({ sid: o.sid, status: 'ok', card: o.card, pagina: o.pagina, base: o.base, meta: o.meta }))
  .concat(falhas.map((f) => ({ sid: f.sid, status: 'falhou', card: null, pagina: null, base: null, meta: f.meta })));
// `lote`: lê as linhas da tabela de espera em vez de as levar escritas no SQL.
function sqlGravar(ok, falhas, refazer, lote) {
  const COLS = 'x(sid text, status text, card jsonb, pagina jsonb, base text, meta jsonb)';
  const fonteV = lote ? `select x.* from public.endodirect_carga_espera e cross join lateral jsonb_to_record(e.dado) as ${COLS} where e.lote = ${P.q(lote)} and e.dado ? 'sid'`
    : `select * from jsonb_to_recordset(${P.jbLinhas(linhasSql(ok, falhas))}) as ${COLS}`;
  const conf = ok.map((o) => '(' + [P.q(o.sid), P.q(o.md5_card), P.q(o.md5_pagina)].join(', ') + ')');
  return `-- Mural: ${ok.length} página(s) e ${falhas.length} falha(s) do Claude Code (artigo.js validar, ${new Date().toISOString()}).
-- Uma transação: backup da linha anterior (ou null) em endodirect_tarefa_cc_bkp e upsert como o gravar() do lib. Guarda:
-- página já pronta (status ok) não é sobrescrita${refazer ? ', EXCETO neste SQL: --refazer está ligado' : ''}. tentativas: +1 (sem_texto = 2).
with v as (${fonteV}),
bkp as (
  insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
  select 'mural', v.sid, case when a.source_id is null then null else to_jsonb(a) end, case when a.source_id is null then null else md5(to_jsonb(a)::text) end, 'antes da gravação do Claude Code (linha nova: ' || v.status || ')'
  from v left join public.endodirect_mural_artigos a on a.source_id = v.sid
  where a.source_id is null or a.status <> 'ok'${refazer ? ' or a.source_id in (select sid from v)' : ''}
  returning 1
)
insert into public.endodirect_mural_artigos as a (source_id, status, card, pagina, base, meta, tentativas, updated_at)
select v.sid, v.status, v.card, v.pagina, v.base, v.meta, case when v.meta->>'motivo' = 'sem_texto' then 2 else 1 end, now() from v
on conflict (source_id) do update set status = excluded.status, card = excluded.card, pagina = excluded.pagina,
  base = excluded.base, meta = excluded.meta, updated_at = now(),
  tentativas = case when excluded.meta->>'motivo' = 'sem_texto' then 2 else a.tentativas + 1 end
where a.status <> 'ok'${refazer ? ' or true' : ''}
returning a.source_id, a.status, a.tentativas, (select count(*) from bkp) as backups;
${lote ? P.sqlEsvaziaEspera(lote, 'public.endodirect_mural_artigos', "a.status = e.dado->>'status' and a.card is not distinct from nullif(e.dado->'card', 'null'::jsonb) and a.pagina is not distinct from nullif(e.dado->'pagina', 'null'::jsonb)") : ''}${conf.length ? `-- Conferência (mesma transação; é o resultado que o conector mostra): card e página gravados = os que a ferramenta montou; card com 'resultado'.
select v.sid, a.status, a.base, a.meta->>'modelo' as modelo, md5(a.card::text) = v.mc as card_confere, md5(a.pagina::text) = v.mp as pagina_confere,
  a.card ? 'resultado' as card_infografico
from (values ${conf.join(',\n  ')}) v(sid, mc, mp) left join public.endodirect_mural_artigos a on a.source_id = v.sid;
` : ''}`;
}

module.exports = { sqlFila, sqlEsgotados, sqlJournalRss, texto, validar, sqlGravar, avisosCard, TETO_RODADA };

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  (async () => {
    if (cmd === 'sql-fila') return console.log(sqlFila(a));
    if (cmd === 'sql-esgotados') return console.log(sqlEsgotados(a));
    if (cmd === 'sql-journalrss') return console.log(sqlJournalRss(a));
    // texto <fila.json> [<esgotados.json>] [<journalrss.json>] <pasta> [--teto N]: as listas são juntadas (sem repetir),
    // nesta ordem, num conjunto de lotes só; o teto (25) conta só os artigos com texto.
    if (cmd === 'texto' && a && b) {
      P.garantirProxy();
      const args = process.argv.slice(3);
      let teto = TETO_RODADA;
      const iT = args.indexOf('--teto');
      if (iT >= 0) { teto = Number(args[iT + 1]) || TETO_RODADA; args.splice(iT, 2); }
      const pasta = args.pop(), vistos = new Set(), juntos = [];
      args.forEach((arq) => {
        const v = P.lerJsonSql(arq);
        const l = Array.isArray(v) && v.length === 1 && v[0] && Array.isArray(v[0].fila) ? v[0].fila : Array.isArray(v) ? v : (v && v.fila) || [];
        l.forEach((x) => { if (x && x.source_id && !vistos.has(x.source_id)) { vistos.add(x.source_id); juntos.push(x); } });
      });
      return console.log(JSON.stringify(await texto(juntos, pasta, { teto }), null, 1));
    }
    if (cmd === 'validar' && a) return console.log(JSON.stringify(await validar(a, { falhas: process.argv.includes('--falhas'), refazer: process.argv.includes('--refazer') }), null, 1));
    console.error('uso: artigo.js sql-fila [limite] | sql-esgotados [limite] | sql-journalrss [limite] | texto <fila.json> [<esgotados.json>] [<journalrss.json>] <pasta> [--teto N] | validar <pasta> [--falhas] [--refazer]');
    process.exit(2);
  })().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
}
