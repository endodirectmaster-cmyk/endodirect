// Endodirect — "Breaking News" de lançamento/aprovação de medicações em
// endocrinologia. Lê feeds RSS/Atom de fontes regulatórias e de farmacêuticas,
// filtra por droga + termo de aprovação/lançamento, classifica/resume com IA e
// devolve itens para o mural com a etiqueta "Breaking News".
//
// 100% à prova de falhas: feed que falhar é ignorado (nunca derruba o radar).

// Mesma normalização do api/ai.js e do radar (ver lib/modelos-ia.js; geração 5.5 desde
// 09/11/2026): env com id retirado cai no padrão em vez de calar a curadoria.
const { normModelo, montarCorpo, cabecalhos, lerResposta } = require('./modelos-ia');
const { farmacosPt, REGRA_PROMPT: REGRA_FARMACOS } = require('./farmacos-pt');
const ANTHROPIC_MODEL = normModelo(process.env.ANTHROPIC_MODEL) || 'claude-sonnet-5-5';
const NEWS_AI_TIMEOUT_MS = 18000;
const NEWS_RECENT_DAYS = 30;
const MAX_NEWS_PER_RUN = 6;
// Classificação das notícias pela API da Anthropic (classifyNews): DESLIGADA. Professor:
// "nunca utilizar execução de API sendo cobrada à parte" (30/11/2026); o trabalho é da tarefa diária do Claude Code.
// O runNews continua lendo os feeds e registrando a saúde deles (o alerta de feed oficial mudo depende disso) e devolve
// lista vazia. Não se passa chave vazia em vez disto: sem chave, classifyNews aceita tudo pelo filtro de palavras.
const NEWS_PELA_API = false;

// Fontes. ANVISA/Novo Nordisk não expõem RSS direto utilizável, então usamos
// Google News RSS (confiável) com consultas alvo; FDA e Eli Lilly têm RSS proprio.
// Editável: adicionar/remover é só mexer aqui.
function gnews(q, pt) {
  const base = 'https://news.google.com/rss/search?q=' + encodeURIComponent(q);
  return pt ? (base + '&hl=pt-BR&gl=BR&ceid=BR:pt') : (base + '&hl=en-US&gl=US&ceid=US:en');
}
// `official: true` → o feed inteiro já é uma fonte oficial (RSS proprio do
// fabricante/agencia), aceito sem checar a origem. Feeds do Google News
// (`official` ausente) agregam multiplos veiculos, entao so aceitamos o item
// se a ORIGEM real (tag <source>) estiver na allowlist TRUSTED_SOURCES abaixo.
// ⚠️ SÓ FONTE OFICIAL (30/11/2026). Professor: "Deixa somente a FDA e a Anvisa, das agências regulatórias. Lembrando
// de evitar sites não oficiais." e, no mesmo dia: "Pode incluir também a busca nesses sites das empresas, Novo Nordisk,
// Lilly, por exemplo. Mas nunca em sites de imprensa, fofocas, etc." Saíram as duas buscas genéricas ("Regulatório BR",
// "FDA Endócrino"), que traziam imprensa. As buscas que ficam (ANVISA, Novo Nordisk, Lilly) só aproveitam item cuja
// origem seja o site da própria agência ou empresa (fonteOficial, abaixo).
const NEWS_FEEDS = [
  // ⚠️ A ANVISA NÃO TEM MAIS FEED PRÓPRIO (conferido em 04/11/2026). O site do
  // gov.br virou uma página React (Volto) sem RSS: `.../assuntos/noticias/RSS`
  // responde 404 desde 10/10 e o portal antigo (portal.anvisa.gov.br) nem resolve
  // mais. O `++api++`, a paginação da pasta e o sitemap também não trazem as
  // notícias novas. Os dois feeds mortos saíram daqui; a ANVISA chega pelo Google
  // News, em TRÊS buscas, e só passa item cuja origem seja gov.br/anvisa.gov.br ou
  // o nome "Anvisa" (allowlist abaixo). Caso que motivou: "Anvisa aprova primeiro
  // medicamento de GLP-1 oral para obesidade" (04/11), que o mural não pegou e o
  // professor lançou à mão.
  { nome: 'ANVISA', url: gnews('ANVISA aprova medicamento', true), lang: 'pt' },
  { nome: 'ANVISA (aprova)', url: gnews('Anvisa aprova', true), lang: 'pt' },
  { nome: 'ANVISA (gov.br)', url: gnews('Anvisa site:gov.br', true), lang: 'pt' },
  { nome: 'Novo Nordisk', url: gnews('Novo Nordisk (approval OR launch OR aprovação OR lançamento)', true), lang: 'pt' },
  { nome: 'FDA', url: 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml', lang: 'en', official: true },
  // FDA "What's New Related to Drugs" (inclui aprovações de fármacos). Oficial →
  // aceito sem checar origem; o filtro de aprovação/lançamento endócrino-metabólico
  // recorta o que interessa (ex.: aprovação de iPCSK9 oral). Entra como breaking news.
  { nome: 'FDA Drugs', url: 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/drugs/rss.xml', lang: 'en', official: true },
  { nome: 'Eli Lilly', url: 'https://investor.lilly.com/rss/news-releases.xml', lang: 'en', official: true },
  // ⚠️ SEGUNDO CAMINHO PARA A LILLY (28/08/2026). Ela era o único fabricante da
  // lista com UMA rota só — a Novo Nordisk sempre teve a busca. E a rota única
  // não estava entregando: medido no acervo, ZERO item da Lilly em 1.019, contra
  // itens do FDA vindos pelo feed oficial. A aprovação cardiovascular do Mounjaro
  // (28/08) passou batido e o professor viu antes do mural. Fonte confiável pelo
  // domínio `lilly.com`, então a busca não afrouxa nada.
  // 07/12/2026: a busca também traz RESULTADO DE ENSAIO DE FASE 3 ("Phase 3", topline, head-to-head). O TRIUMPH-5
  // (retatrutida × tirzepatida, 07/12) não tinha "approval" nem "launch" no título e passou batido — o professor viu
  // antes do Mural e pediu o link. O feed próprio da Lilly continua recusado pelo proxy (HTTP 403).
  { nome: 'Eli Lilly (busca)', url: gnews('Eli Lilly (approval OR launch OR aprovação OR lançamento OR "Phase 3" OR topline OR "head-to-head" OR "fase 3")', true), lang: 'pt' },
  { nome: 'Novo Nordisk (busca fase 3)', url: gnews('Novo Nordisk ("Phase 3" OR topline OR "head-to-head" OR "fase 3")', true), lang: 'pt' }
];

// Allowlist de fontes (30/11/2026, decisão do professor acima): as agências FDA e Anvisa e os sites OFICIAIS das
// farmacêuticas. Comparação por HOSTNAME (igual ou subdomínio), nunca por substring (ver o FC Bayern abaixo).
// Imprensa, agregadores, blogs, EMA/OMS e o resto do gov.br não entram.
const AGENCIAS = { 'fda.gov': 'FDA', 'anvisa.gov.br': 'Anvisa' };
const EMPRESAS = [
  'novonordisk.com', 'novonordisk.com.br', 'novonordisk.us', 'lilly.com', 'lilly.com.br',
  'astrazeneca.com', 'astrazeneca.com.br', 'boehringer-ingelheim.com', 'sanofi.com', 'sanofi.com.br'
];
const TRUSTED_SOURCE_DOMAINS = Object.keys(AGENCIAS).concat(EMPRESAS);
// Nome só serve de prova para o gov.br (ver govBrDaAnvisa): sozinho, nome de veículo não abre a porta.
const TRUSTED_SOURCE_NAMES = ['anvisa'];
// ⚠️ CASAMENTO POR SUBSTRING DEIXOU UM CLUBE DE FUTEBOL ENTRAR COMO FARMACÊUTICA.
//
// 03/08/2026, o professor perguntando "essas notícias estão corretas?": dois
// cards de "aprovação do FDA" no mural, com token aleatório no título
// ("View cyRXhxjjE", "*G8NgoFLbt*") e publicador **FC Bayern**. O teste era
// `nome.indexOf('bayer') >= 0` — e `'fc bayern'.indexOf('bayer') === 3`. O
// clube casou com a Bayer e a allowlist inteira virou decoração.
//
// O mesmo valia para domínio: `url.indexOf('gov.br')` casaria
// `naogov.br.spam.com`. Domínio agora é comparado por HOSTNAME (igual ou
// subdomínio) e nome por PALAVRA INTEIRA.
function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function hostDe(url) {
  const u = String(url || '').trim().toLowerCase();
  if (!u) return '';
  try { return new URL(u.indexOf('//') >= 0 ? u : 'https://' + u).hostname; } catch (e) { return ''; }
}
function dominioConfiavel(url) {
  const host = hostDe(url);
  if (!host) return false;
  return TRUSTED_SOURCE_DOMAINS.some((d) => host === d || host.endsWith('.' + d));
}
function nomeConfiavel(nome) {
  const n = String(nome || '').toLowerCase().trim();
  if (!n) return false;
  // Palavra inteira: "bayer" casa "Bayer" e "Bayer AG", mas não "FC Bayern".
  return TRUSTED_SOURCE_NAMES.some((t) => new RegExp('(^|[^a-z0-9])' + escRe(t) + '([^a-z0-9]|$)').test(n));
}
function dominioDe(url) {
  const host = hostDe(url);
  return host ? (TRUSTED_SOURCE_DOMAINS.find((d) => host === d || host.endsWith('.' + d)) || '') : '';
}
// O gov.br hospeda o governo federal inteiro: só vale a Anvisa. Com o caminho, /anvisa; quando o Google News dá só o
// domínio da origem (<source url="https://www.gov.br">), o veículo ou o título tem de ser a própria Anvisa.
function govBrDaAnvisa(url, item) {
  const host = hostDe(url);
  if (host !== 'gov.br' && host !== 'www.gov.br') return false;
  let caminho = '';
  try { const u = String(url).trim(); caminho = new URL(u.indexOf('//') >= 0 ? u : 'https://' + u).pathname || ''; } catch (e) { return false; }
  if (/^\/anvisa(\/|$)/i.test(caminho)) return true;
  if (caminho && caminho !== '/') return false;
  return nomeConfiavel(item && item.sourceName) || /(^|[^a-z0-9])anvisa([^a-z0-9]|$)/i.test(String((item && (item.title || item.titulo)) || ''));
}
// Quem publicou: 'FDA', 'Anvisa', 'empresa' (site oficial de farmacêutica) ou '' (fonte não aceita). Vale o link do
// item ou, no Google News (o link é um redirecionamento), a origem que ele informa em <source url>.
function fonteOficial(item) {
  if (!item) return '';
  for (const u of [item.link, item.sourceUrl]) {
    if (!u) continue;
    const d = dominioDe(u);
    if (d) return AGENCIAS[d] || 'empresa';
    if (govBrDaAnvisa(u, item)) return 'Anvisa';
  }
  return '';
}
function isTrustedSource(item) {
  return !!fonteOficial(item);
}
// Comunicado de empresa só interessa quando é sobre aprovação, registro ou indicação nova pela FDA ou pela Anvisa, ou
// sobre o LANÇAMENTO COMERCIAL do medicamento (chegada ao mercado no Brasil ou nos EUA; professor, 30/11/2026).
// Resultado financeiro, estudo, parceria e evento ficam de fora. Filtro grosso: quem decide é a classificação.
const RE_AGENCIA = /(^|[^a-z0-9])(fda|food and drug administration|anvisa|ag[eê]ncia nacional de vigil[aâ]ncia sanit[aá]ria)([^a-z0-9]|$)/i;
const RE_LANCAMENTO = /(launch|now available|commercially available|lan[çc]a|chega (ao|às|as) (mercado|farm[aá]cias)|dispon[ií]vel (no brasil|nas farm[aá]cias))/i;
// Veiculo a partir do titulo do Google News (sufixo " - Nome do veiculo").
function publisherFromTitle(title) {
  const m = String(title || '').match(/\s[-–—]\s([^-–—]{2,60})\s*$/);
  return m ? m[1].trim() : '';
}
// Avalia confianca de um item Breaking News — NOVO ou ja ARMAZENADO no mural.
// Usado tanto na captacao quanto para purgar itens retidos de fontes nao oficiais.
function isBreakingTrusted(item) {
  if (!item) return false;
  if (item.official) return true;                          // feed oficial direto (FDA e Lilly)
  if (isTrustedSource(item)) return true;                  // link ou origem num domínio da allowlist
  if (item.sourceUrl || item.sourceName) return false;
  // Itens antigos sem origem gravada: deduz o veiculo pelo sufixo do titulo. Só domínio da allowlist; nome de
  // veículo sozinho, não (era aqui que "FC Bayern" entrava também, pelo sufixo do título).
  const pub = publisherFromTitle(item.titulo || item.title).toLowerCase();
  if (!pub) return false;                                  // politica: so oficiais
  return dominioConfiavel(pub);
}

// Drogas endócrinas/metabólicas (marcas e princípios ativos).
const DRUG_TERMS = [
  'semaglutid', 'tirzepatid', 'retatrutid', 'orforglipron', 'survodutid', 'cagrilintid', 'cagrisema',
  'dulaglutid', 'liraglutid', 'exenatid', 'lixisenatid', 'ozempic', 'wegovy', 'rybelsus', 'mounjaro',
  'zepbound', 'saxenda', 'victoza', 'trulicity', 'mango', 'glp-1', 'gip', 'sglt2', 'dapagliflozin',
  'empagliflozin', 'canagliflozin', 'insulin', 'insulina', 'tresiba', 'toujeo', 'tirosint', 'levotiroxin',
  'levothyroxin', 'setmelanotid', 'imcivree', 'bimagrumab', 'osilodrostat', 'isturisa', 'mifepristone',
  'pasireotid', 'lanreotid', 'octreotid', 'somatropin', 'somapacitan', 'sogroya', 'lonapegsomatropin',
  'skytrofa', 'vosoritid', 'burosumab', 'crysvita', 'romosozumab', 'evenity', 'denosumab', 'teriparatid',
  'abaloparatid', 'palopegteriparatide', 'yorvipath', 'finerenon', 'bexagliflozin', 'teplizumab', 'tzield',
  'metformin', 'metformina', 'estradiol', 'testosteron', 'inclisiran', 'leqvio', 'bempedoic', 'evolocumab',
  'alirocumab', 'lomitapid', 'volanesorsen', 'pegozafermin', 'efruxifermin', 'resmetirom', 'rezdiffra'
];
const APPROVAL_TERMS = [
  'approv', 'authoriz', 'authorise', 'clearance', 'green light', 'fda accepts', 'fda grant', 'indication',
  'launch', 'now available', 'first patient',
  'aprov', 'registro', 'registrad', 'autoriz', 'lancament', 'lançament', 'liberad', 'disponível', 'disponivel',
  // Lançamento comercial no site da empresa (30/11/2026): "Novo Nordisk lança…", "chega às farmácias". Com espaço antes,
  // para "balança" não casar.
  ' lança', ' lanca ', 'chega ao mercado', 'chega às farmácias', 'chega as farmacias'
];

function cleanText(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    // Só tag de verdade: `<` seguido de letra. /<[^>]*>/g comia 'HbA1c <7% ... TSH >10' inteiro
    // (ver a nota em lib/mural-artigo.js, limpar) — e aqui o estrago é no TEXTO-FONTE que se lê para escrever.
// 🧨 SÓ TAG COM NOME DE TAG. O padrão anterior (`<` + qualquer letra … `>`) ainda apagava texto clínico em
// silêncio: "peso ao nascer (<P3, P3–<P10, P10–P90, >P90–P97 e >P97)" virava "(P90–P97 e >P97)", porque `<P3,`
// começa com letra e o `>` de ">P90" fecha o suposto marcador (achado em 06/12/2026, ao refazer os artigos).
// Agora a limpeza só tira o que tem NOME DE TAG de verdade (HTML e o XML JATS do PMC): `<P3` e `<Q1` ficam.
    .replace(/<\/?(?:a|abbr|address|area|article|aside|audio|b|base|bdi|bdo|big|blockquote|body|br|button|canvas|caption|center|cite|code|col|colgroup|data|datalist|dd|del|details|dfn|dialog|div|dl|dt|em|embed|fieldset|figcaption|figure|font|footer|form|h1|h2|h3|h4|h5|h6|head|header|hgroup|hr|html|i|iframe|img|input|ins|kbd|label|legend|li|link|main|map|mark|menu|meta|meter|nav|nobr|noscript|object|ol|optgroup|option|output|p|param|picture|pre|progress|q|rp|rt|ruby|s|samp|script|section|select|small|source|span|strike|strong|style|sub|summary|sup|svg|table|tbody|td|template|textarea|tfoot|th|thead|time|title|tr|track|tt|u|ul|var|video|wbr|abstract|alt-text|alternatives|array|attrib|award-id|bold|boxed-text|break|caption|chem-struct|contrib|corresp|def|def-item|def-list|disp-formula|disp-quote|ext-link|fig|fn|funding-source|given-names|graphic|inline-formula|inline-graphic|italic|list|list-item|media|monospace|named-content|private-char|roman|sans-serif|sc|sec|statement|styled-content|supplementary-material|tex-math|table-wrap|term|underline|uri|verse-group|xref|mml:[a-z]+|m:[a-z]+)(?:\s[^<>]*)?\/?>/gi, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ').trim();
}
function pick(block, tag) {
  const m = block.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
  return m ? cleanText(m[1]) : '';
}
function pickLink(block) {
  // RSS: <link>url</link>; Atom: <link href="url"/>
  const rss = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
  if (rss && cleanText(rss[1])) return cleanText(rss[1]);
  const atom = block.match(/<link[^>]*href=["']([^"']+)["']/i);
  return atom ? atom[1] : '';
}
// Google News RSS traz a origem real do item em <source url="...">Nome</source>.
function pickSource(block) {
  const withUrl = block.match(/<source[^>]*url=["']([^"']+)["'][^>]*>([\s\S]*?)<\/source>/i);
  if (withUrl) return { url: withUrl[1], name: cleanText(withUrl[2]) };
  const nameOnly = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
  return { url: '', name: nameOnly ? cleanText(nameOnly[1]) : '' };
}

// Lê um feed e devolve itens normalizados. Nunca lança (devolve [] em erro).
async function fetchFeed(feed) {
  try {
    const r = await fetch(feed.url, { headers: { 'User-Agent': 'EndodirectRadar/1.0', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
    if (!r.ok) return { ok: false, status: r.status, items: [] };
    const xml = await r.text();
    const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
    const items = blocks.map((b) => {
      const title = pick(b, 'title');
      const link = pickLink(b);
      const desc = pick(b, 'description') || pick(b, 'summary') || pick(b, 'content');
      const dateStr = pick(b, 'pubDate') || pick(b, 'updated') || pick(b, 'published') || pick(b, 'dc:date');
      let at = Date.parse(dateStr);
      if (isNaN(at)) at = 0;
      const src = pickSource(b);
      // Origem real (publisher). Feeds oficiais nao tem <source>: usam o proprio nome.
      const fonte = src.name || feed.nome;
      return { fonte: fonte, title: title, link: link, desc: (desc || '').slice(0, 600), at: at, sourceUrl: src.url, sourceName: src.name, official: !!feed.official };
    }).filter((it) => it.title);
    return { ok: true, status: r.status, items: items };
  } catch (e) {
    return { ok: false, status: 0, error: (e && e.message) || 'fetch error', items: [] };
  }
}

function hasAny(text, list) {
  const t = String(text || '').toLowerCase();
  return list.some((w) => t.indexOf(w) >= 0);
}
// Áreas endócrino-metabólicas (para captar "aprova remédio para obesidade" sem
// citar a droga). A IA depois confirma se é mesmo lançamento/aprovação.
const AREA_TERMS = [
  'diabet', 'obesid', 'obesity', 'overweight', 'thyroid', 'tireoid', 'adrenal', 'pituit', 'hipofis',
  'osteopor', 'bone mineral', 'lipid', 'dislipid', 'cholesterol', 'colesterol', 'endocrin', 'metabol',
  'puberty', 'puberdade', 'growth hormone', 'hormonio de crescimento', 'menopaus', 'hypogonad', 'hipogonad', 'weight loss'
];
function isRelevant(item) {
  const text = (item.title + ' ' + (item.desc || '')).toLowerCase();
  return hasAny(text, APPROVAL_TERMS) && (hasAny(text, DRUG_TERMS) || hasAny(text, AREA_TERMS));
}
function isRecent(item) {
  if (!item.at) return true; // sem data: deixa a IA decidir
  return (Date.now() - item.at) < NEWS_RECENT_DAYS * 86400000;
}

// ⚠️ A DATA DO FEED NÃO É A DATA DA APROVAÇÃO (10/11/2026). O feed oficial da FDA
// republicou em 09/11, com data nova, duas páginas de 2024 ("FDA approves
// selpercatinib for RET fusion-positive thyroid cancer", de 12/06/2024, e a do
// carcinoma medular, de 27/09/2024). `isRecent` só olhava o <pubDate>; a IA chegou a
// escrever "Em 12 de junho de 2024" no resumo e mesmo assim marcou como breaking,
// porque ninguém perguntou a ela a data. O item entrou no mural e virou o push
// automático das 07:45, que o professor recebeu como notícia do dia.
// Agora a data do EVENTO vem do próprio texto (as páginas de aprovação da FDA
// começam por "On June 12, 2024, the Food and Drug Administration…"). Vale a MAIS
// RECENTE das datas completas citadas: uma notícia nova que mencione a aprovação
// anterior ("accelerated approval in 2020") continua nova, porque traz a data de hoje.
const MESES = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7,
  september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
  janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5, julho: 6, agosto: 7,
  setembro: 8, outubro: 9, novembro: 10, dezembro: 11
};
const MES_RE = Object.keys(MESES).sort((x, y) => y.length - x.length).join('|');
function dataUTC(ano, mes, dia) {
  const a = Number(ano), d = Number(dia);
  if (!(a >= 1990 && a <= 2100) || !(d >= 1 && d <= 31) || mes == null) return 0;
  return Date.UTC(a, mes, d);
}
// Todas as datas completas (dia, mês por extenso e ano) citadas no texto, em ms.
function datasNoTexto(texto) {
  const t = String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const out = [];
  let m;
  const mdy = new RegExp('\\b(' + MES_RE + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b', 'g');
  while ((m = mdy.exec(t))) out.push(dataUTC(m[3], MESES[m[1]], m[2]));
  const dmy = new RegExp('\\b(\\d{1,2})(?:o|º)?\\s+(?:de\\s+)?(' + MES_RE + ')\\.?,?\\s+(?:de\\s+)?(\\d{4})\\b', 'g');
  while ((m = dmy.exec(t))) out.push(dataUTC(m[3], MESES[m[2]], m[1]));
  return out.filter((x) => x > 0);
}
// Data do EVENTO (aprovação/lançamento) lida no texto; 0 se o texto não traz data.
function dataDoEvento(item) {
  const datas = datasNoTexto(String((item && (item.title || item.titulo)) || '') + ' ' + String((item && (item.desc || item.texto)) || ''));
  return datas.length ? Math.max.apply(null, datas) : 0;
}
// O evento é antigo quando a data mais recente citada passou da janela. Sem data no
// texto, não decide (fica com o <pubDate> e com a IA).
function eventoAntigo(item, agora, dias) {
  const d = dataDoEvento(item);
  return d > 0 && (Number(agora) || Date.now()) - d > dias * 86400000;
}
// Título para comparar com o que já está no mural: sem o sufixo " - Veículo" que o
// Google News acrescenta, sem acento, sem pontuação e em minúsculas. Sem isso, a
// notícia que o professor lançou à mão (título limpo) e a mesma notícia vinda da
// busca ("… - Agência Nacional de Vigilância Sanitária - Anvisa") viravam dois cards.
function tituloComparavel(titulo, comSufixo) {
  let t = String(titulo || '');
  if (comSufixo) { for (let i = 0; i < 3; i++) { const u = t.replace(/\s[-–—]\s[^-–—]{2,60}\s*$/, ''); if (u === t) break; t = u; } }
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function newsKey(item) {
  // Link direto da Anvisa: os 60 primeiros caracteres são iguais em toda notícia ("…noticias-anvisa/2026/anvisa-aprova"),
  // e a segunda aprovação do ano passaria por repetida. Vale o fim do endereço (28/12/2026).
  const anvisa = String(item.link || '').match(/\/noticias-anvisa\/(\d{4})\/([a-z0-9-]+)/i);
  if (anvisa) return 'news:anvisa' + (anvisa[1] + anvisa[2]).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 120);
  const base = (item.link || item.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 60);
  return 'news:' + base;
}

async function classifyNews(apiKey, item) {
  if (!apiKey) {
    // Sem IA: aceita pelo filtro de palavras e gera um resumo simples.
    return { breaking: true, resumo: cleanText(item.desc).slice(0, 400) || item.title, droga: '', orgao: item.fonte };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NEWS_AI_TIMEOUT_MS);
  const system = 'Voce e um endocrinologista que curadoria noticias regulatorias/farmaceuticas para outros medicos, em portugues do Brasil. ' + REGRA_FARMACOS + ' Responda APENAS JSON valido. Nao invente dados.';
  const prompt = `Noticia (fonte: ${item.fonte}):
Titulo: ${item.title}
Resumo: ${item.desc || '(sem resumo)'}

Hoje e ${new Date().toISOString().slice(0, 10)}.
Esta noticia anuncia APROVACAO ou LANCAMENTO de um MEDICAMENTO relevante para ENDOCRINOLOGIA/METABOLISMO (diabetes, obesidade, tireoide, adrenal, hipofise, osso, lipides, reproducao), ocorrido nos ultimos ${NEWS_RECENT_DAYS} dias?
Responda SOMENTE com JSON:
{"breaking": true|false, "titulo":"<titulo da noticia traduzido para o portugues do Brasil, fiel, sem o nome do site no fim>", "droga":"<nome do medicamento>", "data_evento":"<AAAA-MM-DD da aprovacao/lancamento, se o texto disser; senao vazio>", "resumo":"<2-3 linhas em portugues: o que foi aprovado/lancado, por qual orgao e para qual indicacao>", "orgao":"<orgao/empresa>"}
Se NAO for aprovacao/lancamento de medicamento endocrino-metabolico, ou se a aprovacao/lancamento for de mais de ${NEWS_RECENT_DAYS} dias atras (pagina antiga republicada, aniversario, retrospectiva), retorne {"breaking": false}.`;
  // max_tokens 500 → 900 (15/11/2026): o Sonnet 5.5 cortava o JSON do resumo do radar
  // em 700; aqui o JSON é menor, mas a folga não custa (paga-se só o que é gerado).
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: controller.signal,
      headers: cabecalhos(apiKey, ANTHROPIC_MODEL),
      body: JSON.stringify(montarCorpo({ max_tokens: 900, system, messages: [{ role: 'user', content: prompt }] }, ANTHROPIC_MODEL, 'low'))
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return null;
    const txt = lerResposta(data).texto;
    const m = txt.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const obj = JSON.parse(m[0]);
    if (!obj || !obj.breaking) return { breaking: false };
    // Segunda trava: a data que a IA leu no texto, se houver, também passa pela janela.
    const dIa = Date.parse(String(obj.data_evento || '').slice(0, 10));
    if (dIa > 0 && Date.now() - dIa > NEWS_RECENT_DAYS * 86400000) return { breaking: false };
    // Nome de fármaco em português no texto do card (27/11/2026). O campo `droga` fica como veio.
    if (typeof obj.resumo === 'string') obj.resumo = farmacosPt(obj.resumo);
    if (typeof obj.titulo === 'string') obj.titulo = farmacosPt(obj.titulo.trim());
    return obj;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildBreakingItem(item, ai) {
  const resumo = (ai && ai.resumo) || cleanText(item.desc).slice(0, 400) || item.title;
  const orgao = (ai && ai.orgao) || item.fonte;
  const texto =
`🏷️ Tipo: Lançamento/Aprovação de medicamento
📝 Resumo: ${resumo}
🔗 Fonte: ${orgao}${item.link ? ' (' + item.link + ')' : ''}`;
  // Título em português (professor, 12/12/2026, sobre a aprovação do orforglipron pela FDA: "a notícia toda e até o
  // título, deixa tudo em português"). O `titulo` guarda o original, que a checagem usa para não repetir a notícia;
  // a tela, o push e a newsletter mostram o `titulo_pt`, e na notícia o original não aparece embaixo.
  const tituloPt = String((ai && ai.titulo) || '').trim();
  return {
    titulo: item.title,
    titulo_pt: tituloPt && tituloPt !== item.title ? tituloPt : '',
    // APROVAÇÃO DE MEDICAÇÃO = "Breaking News" no rótulo (professor, 05/12/2026: "pode transferir para Breaking
    // News tudo que for relacionado à aprovação de medicação"). Substitui a decisão de 20/07/2026, que mandava
    // rotular tudo como "Comunicado" — por dentro a flag `breaking` já marcava a aprovação, então ela ia ao topo
    // e disparava push, mas o aluno lia "Comunicado". Lançamento comercial e restrição/alerta continuam
    // "Comunicado": quem tira a flag `breaking` também troca o rótulo (noticias.js da skill do Mural).
    tipo: 'Breaking News',
    fonte: orgao,
    link: item.link || '',
    texto: texto,
    at: item.at || Date.now(),
    inseridoEm: Date.now(), // quando entrou no Mural: a mensagem do dia (/novidades) usa esta data, não a do feed
    auto: true,
    breaking: true,
    sourceId: newsKey(item),
    subespecialidade: '',
    aiSummary: !!(ai && ai.resumo),
    // Data do evento lida no texto (ou pela IA): o push automático confere por ela,
    // não pela data do feed. 0 = o texto não trouxe data.
    dataEvento: dataDoEvento(item) || (Date.parse(String((ai && ai.data_evento) || '').slice(0, 10)) || 0),
    // Origem gravada p/ permitir re-checagem de confianca em runs futuras.
    official: !!item.official,
    sourceUrl: item.sourceUrl || '',
    sourceName: item.sourceName || ''
  };
}

// ⚠️ FEED MORTO MORRE EM SILÊNCIO — e essa era a falha real de 28/08/2026.
// `fetchFeed` nunca lança, de propósito: um feed fora do ar não pode derrubar o
// radar. O preço é que ele também não AVISA. O feed oficial da Lilly produziu
// ZERO item em 1.019 do acervo, e ninguém soube até o professor ver a aprovação
// do Mounjaro na fonte e perguntar por que o mural não pegou.
//
// A saúde da última rodada fica aqui, o `runRadar` a leva no resultado e o cron
// alerta. Guardar aqui em vez de mudar o retorno de `runNews` mantém a assinatura
// que os chamadores já usam — o que quebraria não é o feed, seria a integração.
let ULTIMA_SAUDE = [];
function saudeDosFeeds() { return ULTIMA_SAUDE.slice(); }
function registrarSaude(results) {
  ULTIMA_SAUDE = results.map((res, i) => ({
    nome: NEWS_FEEDS[i].nome,
    url: NEWS_FEEDS[i].url,
    official: !!NEWS_FEEDS[i].official,
    ok: !!res.ok,
    status: res.status || 0,
    itens: (res.items || []).length,
    erro: res.error || ''
  }));
}

// Candidatas a Breaking News, SEM IA: lê os feeds, registra a saúde deles e aplica os filtros (fonte confiável,
// palavras, data, duplicata contra o mural). A tarefa do Claude Code também pode usá-la para refazer o runNews.
// `extras`: leituras feitas fora daqui, no formato do fetchFeed (a página inicial da Anvisa, que a rotina do Claude Code
// lê direto; ver noticias.js). Vêm antes das buscas: a mesma notícia fica com o link oficial, e não com o do Google.
async function candidatasNews(excludeKeys, extras) {
  const exclude = excludeKeys instanceof Set ? excludeKeys : new Set();
  // Os títulos do mural (radar + avisos do professor) entram em `exclude` crus;
  // aqui viram comparáveis, para casar com o título da busca, que vem com sufixo.
  const titulosNoMural = new Set();
  exclude.forEach((k) => { const t = tituloComparavel(k, false); if (t.length >= 25) titulosNoMural.add(t); });
  const results = await Promise.all(NEWS_FEEDS.map(fetchFeed));
  registrarSaude(results);
  const candidates = [];
  const seen = new Set();
  (extras || []).concat(results).forEach((res) => {
    (res.items || []).forEach((it) => {
      // Fonte oficial (30/11/2026): o link, ou a origem que o Google News informa, tem de ser da FDA, da Anvisa ou do
      // site oficial de uma farmacêutica; vale também para os feeds oficiais. Comunicado de empresa: aprovação pela
      // FDA/Anvisa ou lançamento comercial.
      const fonte = fonteOficial(it);
      if (!fonte) return;
      const txt = it.title + ' ' + (it.desc || '');
      if (fonte === 'empresa' && !RE_AGENCIA.test(txt) && !RE_LANCAMENTO.test(txt)) return;
      if (!isRelevant(it) || !isRecent(it) || eventoAntigo(it, Date.now(), NEWS_RECENT_DAYS)) return;
      const k = newsKey(it);
      // A mesma notícia por outra rota (outra busca, ou já lançada à mão).
      const tc = tituloComparavel(it.title, !it.official);
      if (seen.has(k) || exclude.has(k) || exclude.has(it.link) || exclude.has(it.title)) {
        if (tc.length >= 25) seen.add('t:' + tc);   // já no Mural com outro título: a versão da outra busca também sai
        return;
      }
      if (tc.length >= 25 && (titulosNoMural.has(tc) || seen.has('t:' + tc))) return;
      seen.add(k);
      if (tc.length >= 25) seen.add('t:' + tc);
      candidates.push(it);
    });
  });
  candidates.sort((a, b) => (b.at || 0) - (a.at || 0));
  return candidates.slice(0, MAX_NEWS_PER_RUN * 2);
}

// Classifica as candidatas (IA; sem chave, aceita pelo filtro de palavras) e monta os itens do mural.
async function classificarNews(top, apiKey) {
  const out = [];
  for (const it of top) {
    if (out.length >= MAX_NEWS_PER_RUN) break;
    const ai = await classifyNews(apiKey, it);
    if (ai && ai.breaking) out.push(buildBreakingItem(it, ai));
  }
  return out;
}

// Retorna itens "Breaking News" novos (deduplicados contra excludeKeys).
async function runNews(excludeKeys, apiKey) {
  const top = await candidatasNews(excludeKeys); // registra a saúde dos feeds ANTES de qualquer saída
  if (!NEWS_PELA_API) {
    if (top.length) console.log('[news] ' + top.length + ' candidata(s) a Breaking News ficam para a tarefa diária do Claude Code (API desligada).');
    return [];
  }
  return classificarNews(top, apiKey);
}

// Diagnóstico (sem IA, sem gravar): mostra status por feed e itens que passariam no filtro.
async function probeNews() {
  const results = await Promise.all(NEWS_FEEDS.map(fetchFeed));
  return results.map((res, i) => {
    const official = !!NEWS_FEEDS[i].official;
    const trusted = (res.items || []).filter((it) => official || isTrustedSource(it));
    const aceitos = trusted.filter(isRelevant);
    return {
      fonte: NEWS_FEEDS[i].nome,
      url: NEWS_FEEDS[i].url,
      ok: res.ok, status: res.status, error: res.error || null,
      total: (res.items || []).length,
      confiaveis: trusted.length,
      relevantes: aceitos.length,
      amostra: (res.items || []).slice(0, 3).map((it) => it.fonte + ': ' + it.title),
      amostraAceita: aceitos.slice(0, 3).map((it) => it.fonte + ': ' + it.title)
    };
  });
}

module.exports = { runNews, candidatasNews, isRelevant, classificarNews, classifyNews, buildBreakingItem, newsKey, probeNews, saudeDosFeeds, isBreakingTrusted, fonteOficial, NEWS_FEEDS, MAX_NEWS_PER_RUN, tituloComparavel, datasNoTexto, dataDoEvento, eventoAntigo };
