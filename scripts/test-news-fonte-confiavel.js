// Allowlist de fontes do Breaking News — quem pode virar card de "Comunicado".
//
// ⚠️ O DEFEITO QUE ESTE TESTE EXISTE PARA PEGAR (03/08/2026): o professor
// perguntou "essas notícias estão corretas?". Dois cards de **aprovação do FDA**
// tinham entrado no mural com token aleatório no meio do título — "View
// cyRXhxjjE", "*G8NgoFLbt*" — e o publicador, no sufixo que o Google News anexa,
// era **FC Bayern**. Um site de futebol anunciando aprovação de medicamento.
//
// A causa era uma linha:
//
//     TRUSTED_SOURCE_NAMES.some((n) => name.indexOf(n) >= 0)
//
// A lista tem `'bayer'` (a farmacêutica). E `'fc bayern'.indexOf('bayer') === 3`.
// O clube casou com a Bayer e **a allowlist inteira virou decoração** — bastava o
// nome do veículo conter, em qualquer posição, o nome de uma fonte confiável.
//
// O mesmo valia para domínio: `url.indexOf('gov.br')` aceitaria
// `naogov.br.spam.com`, e `url.indexOf('fda.gov')` aceitaria `fda.gov.evil.com`.
//
// ⚠️ POR QUE ISTO É PIOR QUE UM CARD FEIO: o card diz "Fonte: FDA" e afirma que
// um medicamento foi aprovado. Um aluno pode mudar conduta com base nisso. Fonte
// errada aqui não é ruído de curadoria, é informação clínica sem procedência.
'use strict';
const fs = require('fs');
const path = require('path');
const { isBreakingTrusted } = require('../lib/news');

let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

// ---- 1. ⚠️ O CASO REAL: o clube de futebol NÃO é a farmacêutica -------------
{
  ok('⚠️ "FC Bayern" NÃO é fonte confiável', isBreakingTrusted({ sourceName: 'FC Bayern' }) === false,
     "'fc bayern'.indexOf('bayer') === 3 — era assim que entrava");
  ok('⚠️ "FC Bayern München" também não', isBreakingTrusted({ sourceName: 'FC Bayern München' }) === false);
  // O título real que o professor viu, com a origem só no sufixo.
  ok('⚠️ e nem pelo sufixo do título',
     isBreakingTrusted({ titulo: 'FDA Approves Wegovy Weight Loss Pill - View cyRXhxjjE - FC Bayern' }) === false,
     'é o caminho dos itens antigos, sem origem gravada');
  // Desde 30/11/2026 NOME de veículo sozinho não abre a porta (só domínio): nem o de uma farmacêutica da lista.
  ok('nome sozinho não basta, nem de farmacêutica ("Novo Nordisk A/S" sem domínio)', isBreakingTrusted({ sourceName: 'Novo Nordisk A/S' }) === false);
  ok('a Novo Nordisk pelo DOMÍNIO dela passa', isBreakingTrusted({ sourceName: 'Novo Nordisk A/S', sourceUrl: 'https://www.novonordisk.com' }) === true);
}

// ---- 2. ⚠️ DOMÍNIO É HOSTNAME, NÃO SUBSTRING --------------------------------
{
  ok('anvisa.gov.br passa', isBreakingTrusted({ sourceUrl: 'https://www.anvisa.gov.br/noticia' }) === true);
  ok('fda.gov passa', isBreakingTrusted({ sourceUrl: 'https://www.fda.gov/news-events/x' }) === true);
  ok('⚠️ fda.gov.evil.com NÃO passa', isBreakingTrusted({ sourceUrl: 'https://fda.gov.evil.com/x' }) === false,
     'o substring aceitava: o domínio confiável aparecia no meio do host');
  ok('⚠️ naogov.br.spam.com NÃO passa', isBreakingTrusted({ sourceUrl: 'https://naogov.br.spam.com/x' }) === false);
  ok('⚠️ nem quando o domínio confiável está só no CAMINHO',
     isBreakingTrusted({ sourceUrl: 'https://spam.com/redir?u=fda.gov' }) === false);
  ok('subdomínio de fonte confiável passa', isBreakingTrusted({ sourceUrl: 'https://investor.lilly.com/x' }) === true);
}

// ---- 2b. ⚠️ SÓ FDA, ANVISA E SITE OFICIAL DE FARMACÊUTICA (30/11/2026) ------
// Professor: "Deixa somente a FDA e a Anvisa, das agências regulatórias. Lembrando de evitar sites não oficiais." e
// "Pode incluir também a busca nesses sites das empresas, Novo Nordisk, Lilly, por exemplo. Mas nunca em sites de
// imprensa, fofocas, etc." A regra vale para o LINK do item ou, no Google News, para a origem informada.
{
  const { fonteOficial } = require('../lib/news');
  const gn = (sourceUrl, sourceName, title) => ({ link: 'https://news.google.com/rss/articles/abc', sourceUrl, sourceName, title: title || 'X aprova Y' });
  ok('fda.gov (www e subdomínio) é FDA', fonteOficial({ link: 'http://www.fda.gov/news/x' }) === 'FDA' && fonteOficial({ link: 'https://www.accessdata.fda.gov/x' }) === 'FDA');
  ok('anvisa.gov.br é Anvisa', fonteOficial({ link: 'https://www.anvisa.gov.br/x' }) === 'Anvisa');
  ok('gov.br/anvisa é Anvisa', fonteOficial({ link: 'https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2026/x' }) === 'Anvisa');
  ok('⚠️ gov.br fora da Anvisa (Ministério da Saúde) NÃO passa', fonteOficial({ link: 'https://www.gov.br/saude/pt-br/x' }) === '');
  ok('Google News com origem gov.br e veículo Anvisa passa', fonteOficial(gn('https://www.gov.br', 'Agência Nacional de Vigilância Sanitária - Anvisa')) === 'Anvisa');
  ok('⚠️ Google News com origem gov.br sem sinal de Anvisa NÃO passa', fonteOficial(gn('https://www.gov.br', 'Ministério da Saúde', 'Saúde amplia vacinação')) === '');
  ok('site oficial de farmacêutica passa (Lilly, Novo Nordisk Brasil, AstraZeneca, Boehringer, Sanofi)',
    ['https://investor.lilly.com/x', 'https://www.novonordisk.com.br/x', 'https://www.astrazeneca.com/x', 'https://www.boehringer-ingelheim.com/x', 'https://www.sanofi.com/x']
      .every((u) => fonteOficial({ link: u }) === 'empresa'));
  ok('Google News com origem no site da empresa passa', fonteOficial(gn('https://www.novonordisk.com', 'Novo Nordisk')) === 'empresa');
  ok('⚠️ imprensa NÃO passa (G1, Metrópoles, Reuters, Fierce Pharma)',
    ['https://g1.globo.com/x', 'https://www.metropoles.com/x', 'https://www.reuters.com/x', 'https://www.fiercepharma.com/x'].every((u) => fonteOficial({ link: u }) === '' && fonteOficial(gn(u, 'Veículo')) === ''));
  ok('⚠️ Google News sem origem conhecida NÃO passa (o link é só o redirecionamento)', fonteOficial({ link: 'https://news.google.com/rss/articles/abc' }) === '');
  ok('⚠️ EMA e OMS também não (só FDA e Anvisa como agência)', fonteOficial({ link: 'https://www.ema.europa.eu/x' }) === '' && fonteOficial({ link: 'https://www.who.int/x' }) === '');
  ok('⚠️ farmacêutica fora da lista não passa (Bayer)', fonteOficial({ link: 'https://www.bayer.com/x' }) === '');
}

// ---- 3. o resto da política continua de pé ----------------------------------
{
  ok('feed oficial passa sem checar origem', isBreakingTrusted({ official: true }) === true);
  ok('sem origem e sem sufixo: NÃO passa', isBreakingTrusted({ titulo: 'FDA aprova alguma coisa' }) === false,
     'a política é "só oficiais" quando não dá para saber a procedência');
  ok('veículo desconhecido não passa', isBreakingTrusted({ sourceName: 'Blog do Zé' }) === false);
  ok('item nulo não quebra', isBreakingTrusted(null) === false && isBreakingTrusted(undefined) === false);
  ok('campos vazios não passam', isBreakingTrusted({ sourceName: '', sourceUrl: '' }) === false);
}

// ---- 4. ⚠️ A COMPARAÇÃO NÃO PODE VOLTAR A SER POR SUBSTRING -----------------
// A regra vive em duas funções pequenas; um "simplifica isso aqui" desfaz.
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'news.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  ok('nome é comparado por palavra inteira', /new RegExp\('\(\^\|\[\^a-z0-9\]\)'/.test(src), 'era indexOf');
  ok('domínio é comparado por hostname', /host === d \|\| host\.endsWith\('\.' \+ d\)/.test(src));
  ok('não sobrou indexOf na checagem de fonte',
     !/TRUSTED_SOURCE_(DOMAINS|NAMES)\.some\(\([^)]*\) => [a-z]+\.indexOf\(/.test(src),
     'o substring é exatamente o defeito');
}

// ---- 5. ⚠️ O PIPELINE: só fonte oficial vira candidata ----------------------
// Os feeds das buscas trazem de tudo; candidatasNews só deixa passar o que fonteOficial aceita, e de empresa só
// aprovação pela FDA/Anvisa ou lançamento comercial (resultado financeiro, estudo e evento ficam fora).
(async () => {
  const news = require('../lib/news');
  const recente = new Date(Date.now() - 2 * 3600 * 1000).toUTCString();
  const item = (titulo, link, srcUrl, srcNome, desc) => '<item><title>' + titulo + '</title><link>' + link + '</link><description>' + (desc || '') + '</description><pubDate>' + recente + '</pubDate>'
    + (srcUrl ? '<source url="' + srcUrl + '">' + srcNome + '</source>' : '') + '</item>';
  const porFeed = {};
  news.NEWS_FEEDS.forEach((f) => { porFeed[f.url] = ''; });
  const fda = news.NEWS_FEEDS.find((f) => f.nome === 'FDA');
  const nn = news.NEWS_FEEDS.find((f) => /novo nordisk/i.test(f.nome));
  const anv = news.NEWS_FEEDS.find((f) => /anvisa/i.test(f.nome));
  porFeed[fda.url] = item('FDA approves tirzepatide for obstructive sleep apnea in adults with obesity', 'http://www.fda.gov/news/tz');
  porFeed[nn.url] = item('Novo Nordisk recebe aprovação da Anvisa para semaglutida oral em obesidade', 'https://news.google.com/rss/articles/n1', 'https://www.novonordisk.com.br', 'Novo Nordisk')
    + item('Novo Nordisk lança semaglutida oral nas farmácias do Brasil', 'https://news.google.com/rss/articles/n2', 'https://www.novonordisk.com.br', 'Novo Nordisk')
    + item('Novo Nordisk divulga resultado do terceiro trimestre: vendas de semaglutida sobem e metas são aprovadas', 'https://news.google.com/rss/articles/n3', 'https://www.novonordisk.com.br', 'Novo Nordisk')
    + item('Semaglutida oral é aprovada pela Anvisa, diz jornal', 'https://news.google.com/rss/articles/n4', 'https://g1.globo.com', 'g1');
  porFeed[anv.url] = item('Anvisa aprova insulina semanal para diabetes - Metrópoles', 'https://news.google.com/rss/articles/a1', 'https://www.metropoles.com', 'Metrópoles');
  global.fetch = async (url) => ({ ok: true, status: 200, text: async () => '<rss><channel>' + (porFeed[String(url)] || '') + '</channel></rss>' });
  const cands = await news.candidatasNews(new Set());
  const t = cands.map((c) => c.title).join(' | ');
  ok('FDA (fda.gov) vira candidata', /tirzepatide for obstructive/.test(t), t);
  ok('aprovação no site oficial da empresa vira candidata', /recebe aprovação da Anvisa/.test(t), t);
  ok('lançamento comercial no site oficial da empresa vira candidata', /lança semaglutida oral nas farmácias/.test(t), t);
  ok('⚠️ resultado financeiro da empresa NÃO vira candidata', !/terceiro trimestre/.test(t), t);
  ok('⚠️ imprensa (g1, Metrópoles) NÃO vira candidata, nem pelas buscas da Anvisa/empresa', !/diz jornal|Metrópoles/.test(t), t);
  ok('e são só essas 3', cands.length === 3, t);
  if (bad) { console.error('\n' + bad + ' verificação(ões) da allowlist de notícias falharam.'); process.exit(1); }
  console.log('Fonte confiável do Breaking News: OK');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
