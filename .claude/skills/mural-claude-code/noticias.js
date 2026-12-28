#!/usr/bin/env node
// NOTÍCIAS (Breaking News): o runNews do servidor só junta as candidatas e devolve [] desde 30/11/2026 (NEWS_PELA_API
// desligado). Aqui o Claude Code decide e o item é montado pelas próprias funções de lib/news.js (classifyNews com a
// "API" simulada + buildBreakingItem). Fontes: só FDA, Anvisa e sites oficiais das farmacêuticas (lib/news.js,
// fonteOficial). Aprovação/registro/indicação nova pela FDA ou Anvisa → Breaking News, com `pushPendente:true`. O push
// sai NA HORA (professor, 11/12/2026: "Deve sair concomitantemente a hora que for publicado no mural"): depois do
// gravar.sql, POST em /api/publico?rota=push-breaking (1 por dia, evento de até 7 dias; a rodada do radar fica de
// reserva, para o que a rota não mandou). Lançamento comercial no site da empresa →
// Comunicado comum, sem destaque e sem push. Professor, 30/11/2026: "Breaking News mesmo, apenas aprovação das
// medicações. Esses outros temas como lançamento comercial entram como um comunicado."
//
//   node noticias.js sql-chaves                  → SQL das chaves que já estão no Mural (salve o JSON em chaves.json)
//   node noticias.js candidatas <chaves.json | -> <pasta>   ("-" = sem as chaves do banco: só para ver se há candidata)
//        → lê os feeds (rede), aplica os filtros do servidor (fonte confiável, palavras, data, duplicata) e escreve
//          <pasta>/candidatas.json, <pasta>/lote.md (o pedido de cada uma) e <pasta>/saude.json (feeds que falharam)
//   node noticias.js validar <pasta>
//        → lê <pasta>/respostas.json ({"itens":[{"id":"news:…","categoria":"aprovacao|lancamento|restricao|fora","droga":"…","data_evento":"AAAA-MM-DD",
//          "resumo":"…","orgao":"…"}]}) e escreve <pasta>/gravar.sql (insere no topo do radar_avisos, item a item, e
//          registra cada decisão 'fora' em endodirect_tarefa_cc_bkp, etapa 'news_fora', para a candidata não voltar)
'use strict';
const path = require('path');
const P = require('./ponte');

function sqlChaves() {
  return `-- Notícias: chaves do Mural que a busca de Breaking News precisa evitar. É o existingMuralKeys do radar, só com o que
-- pode repetir notícia (o resto não casa com item de feed): sourceId e título dos itens breaking/Comunicado/news do radar,
-- sourceId e título de todos os avisos do professor (link só dos que são notícia), os news: do radar_hidden e as candidatas
-- já decididas 'fora' (etapa 'news_fora' de endodirect_tarefa_cc_bkp, 90 dias: a chave news:…, o título e o link).
with g as materialized (select payload from public.endodirect_global_state where id = 'main'),
k as (
  select unnest(array[x->>'sourceId', x->>'titulo']) as k
    from g, jsonb_array_elements(g.payload->'radar_avisos') x
   where x->>'breaking' = 'true' or x->>'tipo' in ('Comunicado', 'Breaking News') or x->>'sourceId' like 'news:%'
  union all
  select unnest(array[x->>'sourceId', x->>'titulo', case when x->>'tipo' in ('Comunicado', 'Breaking News') or x->>'breaking' = 'true' then x->>'link' end])
    from g, jsonb_array_elements(coalesce(g.payload->'adm_avisos', '[]'::jsonb)) x
  union all
  select h #>> '{}' from g, jsonb_array_elements(coalesce(g.payload->'radar_hidden', '[]'::jsonb)) h where h #>> '{}' like 'news:%'
  union all
  select unnest(array[b.chave, b.antes->>'titulo', b.antes->>'link']) from public.endodirect_tarefa_cc_bkp b
   where b.etapa = 'news_fora' and b.em > now() - interval '90 days'
)
select coalesce(jsonb_agg(distinct k) filter (where k is not null and k <> ''), '[]'::jsonb) as chaves from k;
`;
}

// ── A PÁGINA INICIAL DA ANVISA, LIDA DIRETO (28/12/2026) ─────────────────────────────────────────────────────────────
// A Anvisa não tem feed, e o Google Notícias atrasa: o registro da insulina semanal saiu às 11h54, a busca ainda vinha
// vazia às 16h45, e um administrador publicou o aviso pelo painel com link de imprensa. As manchetes da página inicial
// já trazem título, subtítulo e o endereço oficial. A listagem de notícias e a pasta do ano continuam sem os títulos.
const ANVISA = 'https://www.gov.br/anvisa/pt-br';
const PEDIDO = () => ({ headers: { 'User-Agent': 'EndodirectRadar/1.0', Accept: 'text/html' }, signal: AbortSignal.timeout(20000) });
const ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ccedil: 'ç', Ccedil: 'Ç', atilde: 'ã', Atilde: 'Ã', otilde: 'õ', Otilde: 'Õ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à' };
function textoHtml(html) {
  return String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).replace(/&([a-z]+);/gi, (m, n) => (n in ENTIDADES ? ENTIDADES[n] : m)).replace(/\s+/g, ' ').trim();
}
function manchetesAnvisa(html) {
  const vistos = new Set(), out = [];
  const re = /<a\b[^>]*\bhref="((?:https:\/\/www\.gov\.br)?\/anvisa\/pt-br\/assuntos\/noticias-anvisa\/\d{4}\/[a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    const link = m[1].indexOf('https://') === 0 ? m[1] : 'https://www.gov.br' + m[1];
    const title = textoHtml((m[2].match(/<h\d\b[^>]*>([\s\S]*?)<\/h\d>/i) || [])[1]);
    if (!title || vistos.has(link)) continue;
    vistos.add(link);
    out.push({ fonte: 'Anvisa', title, link, desc: textoHtml((m[2].match(/<p\b[^>]*>([\s\S]*?)<\/p>/i) || [])[1]), at: 0, sourceUrl: '', sourceName: '', official: true });
  }
  return out;
}
// Data de publicação (horário de Brasília) e texto da página da notícia, até o rodapé.
function paginaAnvisa(html) {
  const t = textoHtml(html);
  const m = t.match(/Publicado em\s*(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (!m) return { at: 0, desc: '' };
  const depois = t.slice(m.index + m[0].length).replace(/^\s*Modificado (?:em \d{2}\/\d{2}\/\d{4}(?: \d{2}:\d{2})?|há \d+ \S+)/, '').replace(/^\s*Compartilhe\s*:?\s*(?:Foto: \S+\s)?/, '');
  const fim = depois.search(/\s(?:Categorias|Links de compartilhamento)\s/);
  return { at: Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 12) + 3, Number(m[5] || 0)), desc: (fim >= 0 ? depois.slice(0, fim) : depois).trim().slice(0, 1800) };
}
// "Publicado em 28 de dezembro de 2026.": a trava de notícia velha (lib/news.js, dataDoEvento) vale pela data mais recente
// escrita por extenso no texto. Sem esta, a página que só cita a aprovação antiga de outro país sairia como velha.
function porExtenso(at) { return at ? 'Publicado em ' + new Date(at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }) + '.' : ''; }
async function lerAnvisa(news) {
  try {
    const r = await fetch(ANVISA, PEDIDO());
    if (!r.ok) return { ok: false, status: r.status, items: [] };
    const items = manchetesAnvisa(await r.text());
    // A manchete não traz a data: abre a página só das que podem interessar. Página que falhou fica sem data, e quem decide confere.
    for (const it of items.filter(news.isRelevant)) {
      try { const p = await fetch(it.link, PEDIDO()); if (p.ok) { const d = paginaAnvisa(await p.text()); it.at = d.at; it.desc = [it.desc, porExtenso(d.at), d.desc].filter(Boolean).join(' '); } } catch (e) { /* segue sem a data */ }
    }
    return { ok: true, status: r.status, items };
  } catch (e) { return { ok: false, status: 0, error: (e && e.message) || 'fetch error', items: [] }; }
}

async function candidatas(chaves, pasta) {
  const news = P.lib('news.js');
  const exclude = new Set((Array.isArray(chaves) ? chaves : []).map(String));
  const anvisa = await lerAnvisa(news);
  const lista = await news.candidatasNews(exclude, [anvisa]);
  const saude = [{ nome: 'Anvisa (página inicial)', url: ANVISA, official: true, ok: anvisa.ok, status: anvisa.status, itens: anvisa.items.length, erro: anvisa.error || '' }].concat(news.saudeDosFeeds());
  const cands = lista.map((it) => Object.assign({ id: news.newsKey(it) }, it));
  let sistema = '', instr = '';
  const blocos = [];
  for (const c of cands) {
    const ped = await P.capturarPedido(() => news.classifyNews('claude-code', c));
    const corte = ped.mensagem.indexOf('\n\nHoje e ');
    sistema = ped.sistema;
    if (corte > 0) instr = ped.mensagem.slice(corte + 2);
    blocos.push('#### id: ' + c.id + '\n' + (corte > 0 ? ped.mensagem.slice(0, corte) : ped.mensagem)
      + '\nData do feed: ' + (c.at ? new Date(c.at).toISOString().slice(0, 10) : '(sem data)') + ' · oficial: ' + (c.official ? 'sim' : 'não')
      + (c.sourceName ? ' · origem: ' + c.sourceName : '') + '\nLink: ' + (c.link || ''));
  }
  P.gravar(path.join(pasta, 'candidatas.json'), cands);
  P.gravar(path.join(pasta, 'saude.json'), saude);
  const md = ['# Notícias: ' + cands.length + ' candidata(s)', '',
    'Para CADA candidata, decida a categoria e grave tudo em `' + path.join(pasta, 'respostas.json') + '` assim:',
    '{"itens":[{"id":"<id exato>","categoria":"aprovacao|lancamento|restricao|resultado|fora","titulo":"…","droga":"…","data_evento":"AAAA-MM-DD ou vazio","resumo":"…","orgao":"…"}]}.',
    '- "titulo": o título da notícia em português do Brasil, fiel ao original e sem o nome do site no fim (professor,',
    '  12/12/2026: "a notícia toda e até o título, deixa tudo em português"). A fonte continua sendo a FDA, a Anvisa ou a empresa.',
    '- "aprovacao" (vira Breaking News): APROVAÇÃO, REGISTRO ou INDICAÇÃO NOVA de medicamento de endocrinologia/metabolismo',
    '  pela FDA ou pela Anvisa, no site da agência ou no comunicado oficial da empresa, com o evento nos últimos 30 dias.',
    '- "restricao" (vira Comunicado, sem destaque nem push): PROIBIÇÃO, SUSPENSÃO, RECOLHIMENTO ou ALERTA DE SEGURANÇA sobre',
    '  medicamento de endocrinologia/metabolismo, pela Anvisa ou pela FDA, no site da própria agência. Exemplo do professor',
    '  (02/12/2026): "Anvisa proíbe tirzepatida, retatrutida e GHK-CU sem registro". Vem da AGÊNCIA, não da empresa.',
    '- "lancamento" (vira Comunicado, sem destaque nem push): LANÇAMENTO COMERCIAL de medicamento de endocrinologia (chegada',
    '  ao mercado no Brasil ou nos EUA), só no site oficial da empresa.',
    '- "resultado" (vira Comunicado, sem destaque nem push): RESULTADO PRINCIPAL de ensaio clínico de fase 3 de medicamento',
    '  de endocrinologia/metabolismo, divulgado no site oficial da empresa e ainda SEM artigo publicado. Pedido do professor',
    '  (07/12/2026), sobre o TRIUMPH-5 da Lilly: "ainda não é um artigo oficial [...] sair como comunicado". O resumo tem de',
    '  dizer o desenho, os números principais e que o dado é preliminar, da empresa, sem publicação nem registro.',
    '- "fora": todo o resto (resultado financeiro, estudo de fase 1 ou 2, parceria, evento, outra área, notícia velha). Na dúvida, "fora";',
    '  com "fora" basta {"id":"…","categoria":"fora"}.', '',
    '## Sistema', sistema, '', '## Instruções', instr, '', '## Candidatas', ''].concat(blocos).join('\n');
  P.gravar(path.join(pasta, 'lote.md'), md);
  return { candidatas: cands.length, feeds_com_falha: saude.filter((f) => !f.ok).map((f) => f.nome + (f.erro ? ' (' + f.erro + ')' : ' (HTTP ' + f.status + ')')) };
}

async function validar(pasta) {
  const news = P.lib('news.js');
  const cands = P.lerJson(path.join(pasta, 'candidatas.json'));
  const porId = P.lerRespostas(pasta);
  const itens = [], recusas = [], descartadas = [], semResposta = [], fora = [];
  // A decisão 'fora' (e a notícia velha que a trava de data do classifyNews descarta) fica registrada: sem isso, a mesma
  // candidata voltava a cada checagem (09h43, 16h43 e a rodada diária) e pedia nova decisão.
  const registrarFora = (c, motivo) => { descartadas.push(c.id); fora.push({ sid: c.id, motivo, antes: { titulo: c.title || '', link: c.link || '', fonte: c.fonte || '', data: c.at ? new Date(c.at).toISOString().slice(0, 10) : '' } }); };
  for (const c of cands) {
    const r = porId[c.id];
    if (!r) { semResposta.push(c.id); continue; }
    if (itens.length >= news.MAX_NEWS_PER_RUN) { recusas.push([c.id, 'teto de ' + news.MAX_NEWS_PER_RUN + ' por rodada']); continue; }
    // Professor, 30/11/2026: "Breaking News mesmo, apenas aprovação das medicações. Esses outros temas como lançamento
    // comercial entram como um comunicado." categoria: aprovacao → Breaking News; lancamento → Comunicado; fora → nada.
    // 02/12/2026: entra 'restricao' — proibição, suspensão, recolhimento ou alerta de segurança da Anvisa/FDA, também
    // como Comunicado. O professor, sobre "Anvisa proíbe tirzepatida, retatrutida e GHK-CU sem registro": "Esse tipo de
    // notícia é interessante colocá-la como comunicado". Antes disso ela caía em 'fora', porque a regra só admitia
    // aprovação, registro e indicação nova.
    // 07/12/2026: entra 'resultado' — resultado principal de ensaio de fase 3 divulgado pela empresa, ainda sem artigo.
    const categoria = ['aprovacao', 'lancamento', 'restricao', 'resultado', 'fora'].indexOf(r.categoria) >= 0 ? r.categoria : (r.breaking === true ? 'aprovacao' : 'fora');
    if (categoria === 'fora') { registrarFora(c, 'fora: decisão do Claude Code'); continue; }
    if (categoria === 'lancamento' && news.fonteOficial(c) !== 'empresa') { recusas.push([c.id, 'lançamento comercial só entra do site oficial da empresa']); continue; }
    if (categoria === 'resultado' && news.fonteOficial(c) !== 'empresa') { recusas.push([c.id, 'resultado de ensaio só entra do site oficial da empresa']); continue; }
    // ⚠️ Restrição vem da AGÊNCIA: comunicado de empresa sobre o próprio produto não serve de fonte para isto.
    // fonteOficial devolve 'FDA', 'Anvisa', 'empresa' ou '' — não existe 'agencia'.
    if (categoria === 'restricao' && ['FDA', 'Anvisa'].indexOf(news.fonteOficial(c)) < 0) { recusas.push([c.id, 'restrição/alerta só entra do site da Anvisa ou da FDA']); continue; }
    const txt = JSON.stringify(Object.assign({}, r, { id: undefined, categoria: undefined, breaking: true }));
    // A mesma classifyNews do servidor: aplica a segunda trava de data (data_evento velha → descarta) e o DCB.
    const ai = await P.comIA(() => txt, () => news.classifyNews('claude-code', c));
    if (!ai || !ai.breaking) { registrarFora(c, 'fora: evento antigo (trava de data do classifyNews)'); continue; }
    if (!ai.resumo) { recusas.push([c.id, 'sem "resumo"']); continue; }
    if (!String(ai.titulo || '').trim()) { recusas.push([c.id, 'sem "titulo" em português']); continue; }
    const item = news.buildBreakingItem(c, ai);
    const vet = P.vetadaEm({ titulo: item.titulo_pt, resumo: ai.resumo, texto: item.texto });
    if (vet) { recusas.push([c.id, 'palavra vetada em: ' + vet]); continue; }
    if (categoria === 'lancamento' || categoria === 'restricao' || categoria === 'resultado') {
      // Comunicado comum do Mural: sem a flag breaking (não vai para o topo nem para o banner) e sem push.
      // Desde 05/12/2026 o buildBreakingItem rotula "Breaking News" (aprovação de medicação); aqui o rótulo
      // volta a "Comunicado", que é o que lançamento comercial e restrição/alerta são.
      delete item.breaking;
      item.tipo = 'Comunicado';
      item.texto = item.texto.replace(/^🏷️ Tipo: [^\n]*/, categoria === 'restricao'
        ? '🏷️ Tipo: Restrição ou alerta de medicamento'
        : categoria === 'resultado'
          ? '🏷️ Tipo: Resultado de ensaio clínico divulgado pela empresa, ainda sem artigo publicado'
          : '🏷️ Tipo: Lançamento comercial de medicamento');
    } else if (news.isBreakingTrusted(item)) item.pushPendente = true;
    itens.push(item);
  }
  const sql = itens.length || fora.length ? sqlGravar(itens, fora) : '';
  P.gravarSql(pasta, sql);
  return { inserir: itens.map((x) => x.sourceId + (x.breaking ? ' (Breaking News' + (x.pushPendente ? ', push: depois do gravar.sql, POST em /api/publico?rota=push-breaking)' : ')') : ' (Comunicado)')), descartadas, fora_registradas: fora.length, recusas, sem_resposta: semResposta, sql: sql ? path.join(pasta, 'gravar.sql') : '' };
}

// Decisões 'fora' em endodirect_tarefa_cc_bkp (etapa 'news_fora'; `antes` = a candidata vista: título, link, fonte,
// data). Não toca o payload: não precisa de trava nem respeita janela. Uma vez por chave.
function sqlFora(fora) {
  return `insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
select 'news_fora', f.sid, f.antes, md5(f.antes::text), f.motivo
from jsonb_to_recordset(${P.jbLinhas(fora)}) as f(sid text, motivo text, antes jsonb)
where not exists (select 1 from public.endodirect_tarefa_cc_bkp b where b.etapa = 'news_fora' and b.chave = f.sid);
`;
}
const sqlForaConf = (fora) => `select f.sid, 'fora' as situacao, true as gravada, exists (select 1 from public.endodirect_tarefa_cc_bkp b where b.etapa = 'news_fora' and b.chave = f.sid) as confere, null::text as push_pendente
from (values ${fora.map((f) => '(' + P.q(f.sid) + ')').join(', ')}) f(sid)`;

function sqlGravar(itens, fora) {
  fora = fora || [];
  if (!itens.length) {
    return `-- Notícias: nenhuma a inserir; ${fora.length} decisão(ões) 'fora' registrada(s) (noticias.js validar, ${new Date().toISOString()}).
${sqlFora(fora)}-- Conferência: cada decisão 'fora' está registrada (etapa 'news_fora').
${sqlForaConf(fora)};
`;
  }
  if (JSON.stringify(itens).indexOf('$noticia_cc$') >= 0) throw new Error('o texto contém a etiqueta $noticia_cc$ do bloco SQL');
  const conf = itens.map((it) => '(' + P.q(it.sourceId) + ', ' + P.q(P.md5(P.jsonbTexto(it))) + ')');
  return `-- Notícias: ${itens.length} Breaking News do Claude Code e ${fora.length} decisão(ões) 'fora' (noticias.js validar, ${new Date().toISOString()}).
-- Uma transação: payload travado, guarda de duplicata (sourceId, link ou título já no radar_avisos), registro em
-- endodirect_tarefa_cc_bkp (antes = null: não existia) e jsonb_insert POR ITEM no topo. Recusa nas janelas do radar.
do $noticia_cc$
declare p jsonb; n int := 0; r record;
begin
  if ${P.JANELA_RADAR_SQL} then
    raise exception 'janela do radar (10:20-10:50 e 19:50-20:20 UTC): rode de novo fora dela';
  end if;
  select payload into p from public.endodirect_global_state where id = 'main' for update;
  for r in select value as it from jsonb_array_elements(${P.jbLinhas(itens)}) loop
    continue when exists (select 1 from jsonb_array_elements(p->'radar_avisos') v
      where v->>'sourceId' = r.it->>'sourceId' or (r.it->>'link' <> '' and v->>'link' = r.it->>'link') or v->>'titulo' = r.it->>'titulo');
    continue when coalesce(p->'radar_hidden', '[]'::jsonb) ? (r.it->>'sourceId');
    insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
      values ('noticia', r.it->>'sourceId', null, null, 'Breaking News inserida pelo Claude Code');
    p := jsonb_insert(p, '{radar_avisos,0}', r.it);
    n := n + 1;
  end loop;
  if n > 0 then
    update public.endodirect_global_state set payload = p where id = 'main';
  end if;
end $noticia_cc$;
${fora.length ? sqlFora(fora) : ''}-- Conferência: cada notícia está no radar_avisos e é idêntica à que a ferramenta montou (e cada 'fora' registrada).
select v.sid, 'noticia' as situacao, (y.x is not null) as gravada, md5(y.x::text) = v.md5 as confere, y.x->>'pushPendente' as push_pendente
from (values ${conf.join(',\n  ')}) v(sid, md5)
left join lateral (select x from public.endodirect_global_state g, jsonb_array_elements(g.payload->'radar_avisos') x
                   where g.id = 'main' and x->>'sourceId' = v.sid limit 1) y on true${fora.length ? '\nunion all\n' + sqlForaConf(fora) : ''};
`;
}

module.exports = { sqlChaves, candidatas, validar, sqlGravar, sqlFora, manchetesAnvisa, paginaAnvisa };

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  (async () => {
    if (cmd === 'sql-chaves') return console.log(sqlChaves());
    // chaves "-" = sem a lista do banco (o primeiro passo barato do modo só notícias: sem candidata, nem precisa do SQL)
    if (cmd === 'candidatas' && a && b) { P.garantirProxy(); return console.log(JSON.stringify(await candidatas(a === '-' ? [] : P.lerJsonSql(a), b), null, 1)); }
    if (cmd === 'validar' && a) return console.log(JSON.stringify(await validar(a), null, 1));
    console.error('uso: noticias.js sql-chaves | candidatas <chaves.json | -> <pasta> | validar <pasta>');
    process.exit(2);
  })().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
}
