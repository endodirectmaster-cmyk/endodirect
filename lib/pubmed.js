// Endodirect — Grounding por PubMed para a geração de conteúdo por IA.
// =====================================================================
// Dado um tema, busca os artigos recentes mais relevantes (revisões,
// diretrizes, metanálises, ensaios clínicos) e devolve
// {pmid, title, journal, year, abstract} para api/ai.js injetar como FONTES
// verificáveis no prompt de geração (questões, etc.). Assim a IA cita PMIDs
// REAIS em vez de inventar referências.
//
// Reaproveita o padrão de pacing/retry/api-key do lib/radar.js. Falha "para o
// lado seguro": QUALQUER erro devolve [] e a geração segue sem grounding —
// ainda ancorada nas diretrizes nomeadas pelo system prompt (CLINICAL_AUTHORING).
//
// VARIÁVEIS DE AMBIENTE (Vercel, todas opcionais):
//   NCBI_API_KEY   sobe o limite de req/s do PubMed (pacing 380ms -> 130ms)
//   NCBI_TOOL      identificação na NCBI (padrão 'endodirect')
//   NCBI_EMAIL     contato na NCBI (padrão contato@endodirect.com.br)
// =====================================================================
const PUBMED_BASE_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const NCBI_TOOL = process.env.NCBI_TOOL || 'endodirect';
const NCBI_EMAIL = process.env.NCBI_EMAIL || 'contato@endodirect.com.br';
const NCBI_API_KEY = process.env.NCBI_API_KEY || '';
const MIN_INTERVAL_MS = NCBI_API_KEY ? 130 : 380;

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// Pacer global: respeita o limite de req/s da NCBI entre chamadas sequenciais.
let _last = 0;
async function pace() {
  const wait = _last + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  _last = Date.now();
}

function buildUrl(path, params) {
  const u = new URL(PUBMED_BASE_URL + '/' + path);
  Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); });
  u.searchParams.set('tool', NCBI_TOOL);
  u.searchParams.set('email', NCBI_EMAIL);
  if (NCBI_API_KEY) u.searchParams.set('api_key', NCBI_API_KEY);
  return u.toString();
}

// fetch com pacing + retry/backoff em 429/5xx/erro de rede.
async function pfetch(u, opts) {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    await pace();
    try {
      const r = await fetch(u, opts);
      if (r.ok) return r;
      if (r.status === 429 || r.status >= 500) { lastErr = new Error('PubMed HTTP ' + r.status); await sleep(600 * (i + 1)); continue; }
      throw new Error('PubMed HTTP ' + r.status);
    } catch (e) { lastErr = e; await sleep(400 * (i + 1)); }
  }
  throw lastErr || new Error('PubMed indisponível');
}

function clean(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    // 🧨 07/12/2026: o PubMed devolve a letra acentuada como entidade numérica (&#xe1;, &#x142;). Sem isto, o
    // primeiro autor do card virava "Marhefkov&#xe1;, et al".
    .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(Number(d)); })
    .replace(/\s+/g, ' ').trim();
}

function firstTag(entry, tag) {
  const m = entry.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>'));
  return m ? clean(m[1]) : '';
}

// Busca os IDs recentes mais relevantes para o tema, priorizando os tipos de
// estudo de maior nível de evidência e ordenando por relevância.
async function searchIds(query, opts) {
  const years = (opts && opts.years) || 5;
  const retmax = String((opts && opts.max) || 4);
  const term = '(' + query + ') AND (review[pt] OR guideline[pt] OR "practice guideline"[pt] OR meta-analysis[pt] OR "randomized controlled trial"[pt])'
    + ' AND English[lang] AND ("last ' + years + ' years"[PDat]) AND humans[MeSH Terms]';
  const u = buildUrl('esearch.fcgi', { db: 'pubmed', retmode: 'json', retmax: retmax, sort: 'relevance', term: term });
  const r = await pfetch(u, { headers: { Accept: 'application/json' } });
  const d = await r.json();
  return (d.esearchresult && d.esearchresult.idlist) || [];
}

// efetch -> [{pmid,title,journal,year,abstract,publicationTypes,autor}].
async function fetchArticles(ids) {
  if (!ids.length) return [];
  const u = buildUrl('efetch.fcgi', { db: 'pubmed', retmode: 'xml', id: ids.join(',') });
  const r = await pfetch(u, { headers: { Accept: 'application/xml,text/xml' } });
  const xml = await r.text();
  const entries = xml.match(/<PubmedArticle[\s\S]*?<\/PubmedArticle>/g) || [];
  return entries.map(function (e) {
    const pmid = (e.match(/<PMID[^>]*>(\d+)<\/PMID>/) || [])[1] || '';
    const title = firstTag(e, 'ArticleTitle');
    const journal = firstTag(e, 'ISOAbbreviation') || firstTag(e, 'Title');
    const year = (e.match(/<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/) || [])[1] || '';
    const abstract = [...e.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)]
      .map(function (m) { return clean(m[1]); }).join(' ');
    // Tipos de publicação (Letter, Editorial, Comment, Published Erratum…): a tarefa do Claude Code oculta carta,
    // editorial, comentário e errata (regra do professor de 30/11/2026). Campo a mais; quem não usa, ignora.
    const publicationTypes = [...e.matchAll(/<PublicationType\b[^>]*>([\s\S]*?)<\/PublicationType>/g)]
      .map(function (m) { return clean(m[1]); }).filter(Boolean);
    // Primeiro autor como a referência escreve: "Zeng L, et al" (professor, 07/12/2026: "PRIMEIRO AUTOR em todos os
    // cards, na linha da revista"). Vem daqui, do próprio PubMed, porque o texto do artigo quase nunca traz a lista.
    const autores = [...e.matchAll(/<Author\b[^>]*>([\s\S]*?)<\/Author>/g)].map(function (m) {
      const sobrenome = clean((m[1].match(/<LastName>([\s\S]*?)<\/LastName>/) || [])[1] || '');
      const iniciais = clean((m[1].match(/<Initials>([\s\S]*?)<\/Initials>/) || [])[1] || '');
      const coletivo = clean((m[1].match(/<CollectiveName>([\s\S]*?)<\/CollectiveName>/) || [])[1] || '');
      return sobrenome ? (sobrenome + (iniciais ? ' ' + iniciais : '')) : coletivo;
    }).filter(Boolean);
    const autor = autores.length ? autores[0] + (autores.length > 1 ? ', et al' : '') : '';
    return { pmid: pmid, title: title, journal: journal, year: year, abstract: abstract, publicationTypes: publicationTypes, autor: autor };
  }).filter(function (a) { return a.pmid && a.title; });
}

// API principal: tema -> artigos de fonte. Best-effort, NUNCA lança.
async function pubmedGround(query, opts) {
  query = String(query || '').trim();
  if (!query) return [];
  try {
    const ids = await searchIds(query, opts);
    if (!ids.length) return [];
    return await fetchArticles(ids.slice(0, (opts && opts.max) || 4));
  } catch (e) {
    return [];
  }
}

// Formata as fontes como bloco de texto para injetar no prompt de geração.
function formatSources(arts) {
  if (!arts || !arts.length) return '';
  const lines = arts.map(function (a) {
    const ab = a.abstract ? (' — ' + a.abstract.slice(0, 600)) : '';
    return '- [' + (a.year || 's/d') + '] ' + a.title + ' (' + a.journal + ')' + ab;
  });
  return 'FONTES (PubMed, recentes e verificadas — use para EMBASAR a resposta; ao citar, refira-se pela DIRETRIZ/SOCIEDADE + ano ou pelo periódico + ano, SEM exibir PMID, DOI ou links; se nenhuma servir, baseie-se nas diretrizes nomeadas; NUNCA invente referências):\n' + lines.join('\n');
}

// fetchArticles: usado também pelo formato novo do Mural (lib/mural-artigo.js), que precisa do
// resumo do artigo quando não há texto integral aberto.
module.exports = { pubmedGround, formatSources, fetchArticles };
