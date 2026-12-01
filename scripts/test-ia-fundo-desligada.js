// AS QUATRO AUTOMAÇÕES DE FUNDO NÃO CHAMAM MAIS A API DA ANTHROPIC (30/11/2026).
//
// Professor: "nunca utilizar execução de API sendo cobrada à parte" (30/11/2026); o trabalho é da tarefa diária do
// Claude Code. Desligadas: página + card do Mural (ARTIGO_PELA_API), discussão completa (DISCUSSAO_PELA_API), resumo do
// radar (RADAR_PELA_API) e classificação das Breaking News (NEWS_PELA_API). As ferramentas do aluno (api/ai.js: Chat IA,
// Resumidor) CONTINUAM na API.
//
// 🧨 O QUE ESTE TESTE PRENDE:
//  1. as quatro constantes em false, cada uma com a frase do professor;
//  2. cada ação pausada responde SEM tocar rede nenhuma (nem Supabase, nem a API, nem a cadeia): o retorno sai ANTES de
//     filaDeArtigos/filaDeDiscussoes e de gerarEGravar, que marcaria o artigo "em andamento"/"falhou" e o tiraria da fila;
//  3. o sob demanda do aluno responde o motivo 'limite' (a tela diz "será preparada mais tarde"), depois das validações;
//  4. o runRadar passa chave vazia SÓ ao resumo (PubMed, sociedades, revistas): item novo entra com aiSummary:false;
//  5. o runNews ainda lê os feeds e registra a saúde (o alerta de feed oficial mudo depende disso) e devolve [];
//  6. a newsletter só usa artigo com resumo pronto e não manda para o próprio domínio (@endodirect.com.br);
//  7. a notícia que a tarefa do Claude Code grava com pushPendente:true recebe o push da regra de sempre e perde o flag;
//  8. o aluno não vê artigo com o resumo pendente (critério estreito); o professor vê tudo; sw.js com cache novo;
//  9. api/ai.js continua na API.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Readable } = require('stream');

const RAIZ = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
const FRASE = 'nunca utilizar execução de API sendo cobrada à parte';

const RR = ler('api/admin/refresh-radar.js');
const RADAR = ler('lib/radar.js');
const NEWS = ler('lib/news.js');
const NL = ler('lib/newsletter.js');
const HTML = ler('index.html');

// Corpo de uma função de nível zero (até a próxima declaração no nível zero).
function corpo(src, cabeca) {
  const i = src.indexOf(cabeca);
  if (i < 0) return '';
  const j = src.slice(i + 1).search(/\n(?:async function |function |const |let |var |module\.exports)/);
  return j < 0 ? src.slice(i) : src.slice(i, i + 1 + j);
}
// Bloco de uma ação do handler: do `if (payload && payload.action === 'x')` até a próxima ação.
function acao(nome) {
  const i = RR.indexOf("if (payload && payload.action === '" + nome + "')");
  if (i < 0) return '';
  const j = RR.indexOf('if (payload && payload.action ===', i + 10);
  return RR.slice(i, j < 0 ? undefined : j);
}

(async () => {
  // ---- 1. as quatro constantes ---------------------------------------------------------------------------------
  [['api/admin/refresh-radar.js', RR, 'ARTIGO_PELA_API'], ['api/admin/refresh-radar.js', RR, 'DISCUSSAO_PELA_API'],
   ['lib/radar.js', RADAR, 'RADAR_PELA_API'], ['lib/news.js', NEWS, 'NEWS_PELA_API']].forEach(([arq, src, nome]) => {
    const m = src.match(new RegExp('\\nconst ' + nome + ' = (\\w+);'));
    ok('🧨 ' + nome + ' = false em ' + arq, m && m[1] === 'false', m ? m[1] : 'constante ausente');
    const i = src.indexOf('const ' + nome + ' = ');
    const comentario = i > 0 ? src.slice(Math.max(0, i - 600), i) : '';
    ok(nome + ' tem o comentário com a frase do professor', comentario.indexOf(FRASE) >= 0 && /30\/11\/2026/.test(comentario) && /Claude Code/.test(comentario));
  });
  ok('a refação de cards continua desligada (CARD_V2_PELA_API)', /\nconst CARD_V2_PELA_API = false;/.test(RR));

  // ---- 2. onde ficam os retornos (estrutura) -------------------------------------------------------------------
  {
    const b = acao('artigo_cadeia');
    const g = b.indexOf('if (!ARTIGO_PELA_API) return json(res, 200, { ok: true, pausado: true });');
    ok('artigo_cadeia: retorno "pausado" ANTES de filaDeArtigos e de gerarEGravar',
      g > 0 && g < b.indexOf('filaDeArtigos(') && g < b.indexOf('gerarEGravar(') && g < b.indexOf('dispararArtigos('));
    const a = acao('artigo');
    const ga = a.indexOf('if (!ARTIGO_PELA_API)');
    ok('artigo (botão do professor): retorno antes de gerarEGravar', ga > 0 && ga < a.indexOf('gerarEGravar('));
    const d = acao('discussao_cadeia');
    const gd = d.indexOf('if (!DISCUSSAO_PELA_API) return json(res, 200, { ok: true, pausado: true });');
    ok('discussao_cadeia: retorno "pausado" ANTES de filaDeDiscussoes e de dispararCadeia',
      gd > 0 && gd < d.indexOf('filaDeDiscussoes()') && gd < d.indexOf('dispararCadeia(') && gd < d.indexOf('gerarDiscussaoDoMural('));
    const s = corpo(RR, 'async function artigoSobDemanda(');
    const gs = s.indexOf("if (!ARTIGO_PELA_API) return json(res, 200, { ok: false, motivo: 'limite'");
    ok('sob demanda: motivo "limite" depois das validações e antes do teto e do disparo',
      gs > s.indexOf("motivo: 'indisponivel'") && s.indexOf("motivo: 'indisponivel'") > 0 && gs < s.indexOf('sobDemandaNaHora()') && gs < s.indexOf('dispararArtigos('));
    const gm = corpo(RR, 'async function gerarDiscussaoDoMural(');
    ok('gerarDiscussaoDoMural: retorno antes de gerarDiscussao', gm.indexOf('if (!DISCUSSAO_PELA_API)') > 0 && gm.indexOf('if (!DISCUSSAO_PELA_API)') < gm.indexOf('gerarDiscussao('));
    ok('a guarda NÃO fica em gerarEGravar (marcaria falhou/tentativas)', corpo(ler('lib/mural-artigo.js'), 'async function gerarEGravar(').indexOf('PELA_API') < 0);
  }

  // ---- 3. as ações pausadas, de verdade, sem rede ------------------------------------------------------------------
  {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'servico-de-teste';
    process.env.CRON_SECRET = 'segredo-de-teste';
    const chamadas = [];
    let respostas = () => null;
    global.fetch = async (url, o) => {
      chamadas.push(String(url));
      const r = respostas(String(url), o);
      if (r) return r;
      return { ok: true, status: 200, json: async () => [], text: async () => '' };
    };
    delete require.cache[require.resolve(path.join(RAIZ, 'api', 'admin', 'refresh-radar.js'))];
    const handler = require(path.join(RAIZ, 'api', 'admin', 'refresh-radar.js'));
    async function chamar(corpoReq) {
      const req = Readable.from([Buffer.from(JSON.stringify(corpoReq))]);
      req.method = 'POST';
      req.headers = { authorization: 'Bearer segredo-de-teste' };
      const res = { statusCode: 0, cab: {}, setHeader(k, v) { this.cab[k] = v; }, end(b) { this.body = b; } };
      await handler(req, res);
      let body = null; try { body = JSON.parse(res.body); } catch (e) { body = null; }
      return { status: res.statusCode, body };
    }
    for (const c of [{ action: 'artigo_cadeia' }, { action: 'artigo_cadeia', sourceId: 'pubmed:1' }, { action: 'discussao_cadeia' }, { action: 'discussao_cadeia', sourceId: 'pubmed:1' }]) {
      chamadas.length = 0;
      const r = await chamar(c);
      ok('🧨 ' + JSON.stringify(c) + ' responde pausado sem tocar a rede',
        r.status === 200 && r.body && r.body.ok === true && r.body.pausado === true && chamadas.length === 0, JSON.stringify(r) + ' ' + chamadas.join(', '));
    }
    chamadas.length = 0;
    let r = await chamar({ action: 'artigo', sourceId: 'pubmed:1', refazer: true });
    ok('botão "Gerar a página": não gerado agora, com mensagem honesta, sem rede',
      r.body && r.body.ok === false && r.body.pausado === true && !r.body.motivo && /rotina diária do Claude Code/.test(r.body.error || '') && chamadas.length === 0, JSON.stringify(r));
    chamadas.length = 0;
    r = await chamar({ action: 'discussao', sourceId: 'pubmed:1' });
    ok('botão "Gerar discussão completa": não gerada, com mensagem honesta, sem rede',
      r.body && r.body.ok === false && r.body.pausado === true && /rotina diária do Claude Code/.test(r.body.error || '') && chamadas.length === 0, JSON.stringify(r));
    // Sob demanda: lê o item e a linha (validações) e para aí — sem teto por hora, sem disparo da cadeia, sem API.
    chamadas.length = 0;
    respostas = (url) => {
      if (url.indexOf('/rpc/endodirect_mural_artigo_item') >= 0) return { ok: true, status: 200, json: async () => ({ pmid: '123', tipo: 'Estudo Original', link: 'https://pubmed.ncbi.nlm.nih.gov/123/' }) };
      return null;
    };
    r = await chamar({ action: 'artigo_sob_demanda', sourceId: 'pubmed:123' });
    ok('🧨 sob demanda: { ok:false, motivo:"limite" } (a tela diz "será preparada mais tarde")', r.body && r.body.ok === false && r.body.motivo === 'limite', JSON.stringify(r));
    ok('sob demanda: nada além das duas leituras de validação',
      chamadas.length === 2 && !chamadas.some((u) => /sob_demanda_hora|refresh-radar|anthropic/.test(u)), chamadas.join(', '));
    respostas = () => null;
    ok('a tela do aluno trata "limite" como "será preparada mais tarde"', /p&&p\.motivo==='limite'\?'<div class="mv-nota">A página completa deste artigo será preparada mais tarde\.<\/div>'/.test(HTML));
    ok('a tela do professor mostra o error quando não vem motivo', /notify\('Não foi possível gerar a página: '\+\(\(res&&\(res\.motivo\|\|res\.error\)\)\|\|'erro'\)/.test(HTML));
  }

  // ---- 4. runRadar: chave vazia só para o resumo ----------------------------------------------------------------
  {
    const run = corpo(RADAR, 'async function runRadar(');
    ok('🧨 runRadar: chave do resumo vazia com RADAR_PELA_API desligado', /const chaveResumo = RADAR_PELA_API \? anthropicKey : '';/.test(run));
    ok('buildMuralItem recebe a chave do resumo', /buildMuralItem\(a, chaveResumo\)/.test(run));
    ok('fetchSocietyItems recebe a chave do resumo', /fetchSocietyItems\(excludeKeys, chaveResumo\)/.test(run));
    ok('fetchJournalRssItems recebe a chave do resumo', /fetchJournalRssItems\(excludeKeys, chaveResumo\)/.test(run));
    ok('nenhuma outra função do runRadar recebe a chave da API (runNews tem a trava própria)',
      (run.match(/anthropicKey/g) || []).length === 3 && /runNews\(excludeKeys, anthropicKey\)/.test(run), String((run.match(/anthropicKey/g) || []).length));
    ok('busca, repescagem PMC, ponte RSS→PubMed e gravação seguem no runRadar',
      /findRelevantArticles\(excludeKeys\)/.test(run) && /consultarPmcids\(/.test(run) && /resolverPmidsPorTitulo\(/.test(run) && /await saveGlobalPayload\(serviceKey, merged\.payload\)/.test(run));
    // Sem chave, o item do PubMed entra com o texto de reserva e a marca de pendente, sem chamar a API.
    const { buildMuralItem } = require(path.join(RAIZ, 'lib', 'radar.js'));
    const antes = global.fetch; let chamou = false;
    global.fetch = async () => { chamou = true; throw new Error('não devia chamar a rede'); };
    const it = await buildMuralItem({ title: 'T', journal: 'JCEM', pmid: '1', link: 'https://pubmed.ncbi.nlm.nih.gov/1/', studyType: 'Estudo Original', subespecialidade: 'Tireoide', abstract: 'x', publicationDate: '2026 Nov 30' }, '');
    global.fetch = antes;
    ok('🧨 item novo sem a IA: aiSummary:false (a marca de pendente da tarefa do Claude Code), sem chamar a API', it && it.aiSummary === false && !chamou, JSON.stringify(it && { aiSummary: it.aiSummary }));
    ok('o topArticles leva a marca para a newsletter', /aiSummary: !!p\.item\.aiSummary/.test(run));
  }

  // ---- 5. runNews: lê os feeds, registra a saúde, devolve [] -------------------------------------------------------
  {
    const rn = corpo(NEWS, 'async function runNews(');
    const iC = rn.indexOf('candidatasNews('), iG = rn.indexOf('if (!NEWS_PELA_API)'), iK = rn.indexOf('classificarNews(');
    ok('🧨 runNews: candidatas (feeds + saúde + filtros) → trava → classificação', iC > 0 && iG > iC && iK > iG, [iC, iG, iK].join(','));
    const cn = corpo(NEWS, 'async function candidatasNews(');
    ok('candidatasNews registra a saúde antes do filtro de palavras', cn.indexOf('registrarSaude(results)') > 0 && cn.indexOf('registrarSaude(results)') < cn.indexOf('isRelevant(') && cn.indexOf('classifyNews') < 0);
    const LILLY = 'https://investor.lilly.com/rss/news-releases.xml';
    const item = '<item><title>FDA approves Lilly\'s Mounjaro (tirzepatide) to reduce cardiovascular risk in adults with type 2 diabetes</title>'
      + '<link>https://investor.lilly.com/news-releases/x</link><description>GIP and GLP-1 receptor agonist</description><pubDate>' + new Date().toUTCString() + '</pubDate></item>';
    const urls = [];
    global.fetch = async (url) => {
      urls.push(String(url));
      if (/anthropic/.test(String(url))) throw new Error('não devia chamar a API');
      const body = String(url) === LILLY ? '<rss><channel>' + item + '</channel></rss>' : '<rss><channel></channel></rss>';
      return { ok: true, status: 200, text: async () => body, json: async () => ({}) };
    };
    delete require.cache[require.resolve(path.join(RAIZ, 'lib', 'news.js'))];
    const news = require(path.join(RAIZ, 'lib', 'news.js'));
    const logOriginal = console.log; console.log = () => {};
    let itens;
    try { itens = await news.runNews(new Set(), 'chave-falsa'); } finally { console.log = logOriginal; }
    ok('🧨 runNews devolve [] mesmo com chave e notícia que passaria no filtro', Array.isArray(itens) && itens.length === 0, JSON.stringify(itens));
    ok('runNews não chama a API', !urls.some((u) => /anthropic/.test(u)));
    const saude = news.saudeDosFeeds();
    ok('🧨 a saúde dos feeds continua registrada (alerta de feed oficial mudo)', saude.length === news.NEWS_FEEDS.length && saude.some((f) => f.url === LILLY && f.ok && f.itens === 1));
    ok('a candidata continua achável para a tarefa do Claude Code (candidatasNews)', (await news.candidatasNews(new Set())).some((c) => /Mounjaro/.test(c.title)));
    // Lista vazia de Breaking News não vira e-mail de "voltaram ao ar": o alerta olha só a saúde dos feeds.
    const alerta = corpo(ler('lib/alert.js'), 'async function alertarFeedsMudos(');
    ok('o alerta de feed mudo depende só da saúde dos feeds, não das notícias', /assinaturaMudos\(feedsMudos\)/.test(alerta) && !/breaking/i.test(alerta));
    ok('o runRadar tira os feeds mudos de saudeDosFeeds()', /feedsMudos = saudeDosFeeds\(\)\.filter/.test(RADAR));
  }

  // ---- 6. newsletter ----------------------------------------------------------------------------------------------
  {
    const N = require(path.join(RAIZ, 'lib', 'newsletter.js'));
    const itens = N.muralItems({ radar_avisos: [
      { titulo: 'Pronto', texto: '📝 Resumo: bom', aiSummary: true },
      { titulo: 'Pendente', texto: '📝 Resumo: Artigo recente sobre x', aiSummary: false },
      { titulo: 'Antigo sem marca', texto: '📝 Resumo: ok' }
    ] }).map((x) => x.titulo);
    ok('🧨 newsletter: artigo com aiSummary:false fica fora; sem a marca, entra', itens.join('|') === 'Pronto|Antigo sem marca', itens.join('|'));
    ok('newsletter: os 3 do dia também passam pelo filtro do resumo pronto', /topArticles\.filter\(\(a\) => a && a\.titulo && a\.resumo && a\.aiSummary !== false\)/.test(NL));
    ok('newsletter: não repete artigo já enviado (newsletter_recent segue)', /recentSent\.has\(itemKey\(a\)\)/.test(NL));
    const dest = N.destinatarios({ membros: ['aluno@endodirect.com.br', 'Novonordisk@Endodirect.com.br', 'ok@gmail.com'], extra: ['memed.teste@endodirect.com.br'], optin: ['x@endodirect.com.br.outro.com'], excluir: new Set() });
    ok('🧨 newsletter: nenhum endereço @endodirect.com.br recebe (membros, extra; com ou sem excluir)',
      dest.indexOf('ok@gmail.com') >= 0 && !dest.some((e) => e.endsWith('@endodirect.com.br')) && dest.indexOf('x@endodirect.com.br.outro.com') >= 0, JSON.stringify(dest));
    ok('newsletter: o padrão (NEWSLETTER_EXCLUDE) também tira o domínio', N.destinatarios({ membros: ['aluno@endodirect.com.br', 'a@b.com'] }).join() === 'a@b.com');
    ok('newsletter: getMemberEmails tira o domínio na origem', /!NEWSLETTER_EXCLUDE\.has\(e\) && !dominioInterno\(e\)\) out\.add\(e\)/.test(NL));
    ok('dominioInterno: só o domínio exato', N.dominioInterno('ALUNO@ENDODIRECT.COM.BR') && !N.dominioInterno('a@outroendodirect.com.br') && !N.dominioInterno('a@gmail.com'));
  }

  // ---- 7. pushPendente: a notícia gravada pela tarefa do Claude Code recebe o push de sempre -----------------------
  {
    const run = corpo(RADAR, 'async function runRadar(');
    const iPend = run.indexOf("const pendentesPush = (merged.payload.radar_avisos || []).filter((it) => it && it.pushPendente === true);");
    const iCall = run.indexOf('pushAuto = await pushBreakingOficial({');
    const iTira = run.indexOf('radar_avisos: merged.payload.radar_avisos.map(semPushPendente)');
    const iSave = run.indexOf('await saveGlobalPayload(serviceKey, merged.payload);');
    ok('🧨 pushPendente: lido da lista mesclada, somado aos candidatos, flag tirado ANTES do save (mesmo write)',
      iPend > 0 && iCall > iPend && iTira > iCall && iSave > iTira && /fresh: merged\.fresh\.concat\(pendentesPush\)/.test(run), [iPend, iCall, iTira, iSave].join(','));
    const ctx = vm.createContext({});
    vm.runInContext(corpo(RADAR, 'function semPushPendente('), ctx);
    const { pushBreakingOficial } = require(path.join(RAIZ, 'lib', 'push-breaking.js'));
    const agora = Date.now();
    const pend = { titulo: 'FDA aprova X', breaking: true, official: true, fonte: 'FDA', sourceId: 'news:fda:x', link: 'https://www.fda.gov/x', at: agora - 3600000, tipo: 'Comunicado', pushPendente: true };
    const outro = { titulo: 'Artigo', sourceId: 'pubmed:1', at: agora };
    const envios = [];
    const r = await pushBreakingOficial({ fresh: [].concat([pend]), avisos: [pend, outro], agora, enviar: async (m) => { envios.push(m); return { ok: true, sent: 3 }; }, configurado: () => true });
    ok('a notícia pendente recebe o push da regra de sempre', r.sent === true && envios.length === 1 && /Breaking News/.test(envios[0].title));
    const gravados = r.avisos.map(ctx.semPushPendente);
    ok('🧨 depois: pushAutoAt marcado e pushPendente removido; os outros itens intactos',
      gravados[0].pushAutoAt === agora && !('pushPendente' in gravados[0]) && gravados[1] === r.avisos[1]);
  }

  // ---- 8. o aluno não vê artigo com o resumo pendente ----------------------------------------------------------------
  {
    const ini = HTML.indexOf('var MURAL_RESUMO_PENDENTE_DESDE=');
    const fim = HTML.indexOf('\n', HTML.indexOf('function muralVisivelAoAluno('));
    const ctx = vm.createContext({ Date, Number, String, isAdminUser: () => false });
    vm.runInContext(HTML.slice(ini, fim), ctx);
    ok('corte em 30/11/2026', ctx.MURAL_RESUMO_PENDENTE_DESDE === Date.UTC(2026, 10, 30));
    const novo = Date.UTC(2026, 10, 30, 12), velho = Date.UTC(2026, 10, 11, 10);
    const P = (o) => ctx.muralResumoPendente(o);
    ok('🧨 PubMed novo sem resumo: pendente', P({ sourceId: 'pubmed:1', aiSummary: false, at: novo }));
    ok('RSS de revista novo sem resumo: pendente', P({ sourceId: 'journalrss:NEJM:x', aiSummary: false, at: novo }));
    ok('🧨 os itens antigos sem resumo (revista e SBEM) continuam visíveis', !P({ sourceId: 'journalrss:EJE:x', aiSummary: false, at: velho }) && !P({ sourceId: 'society:SBEM:x', aiSummary: false, at: velho }));
    ok('comunicado de sociedade e Breaking News nunca somem por isto', !P({ sourceId: 'society:SBD:x', aiSummary: false, at: novo }) && !P({ sourceId: 'news:x', breaking: true, aiSummary: false, at: novo }));
    ok('preenchido (aiSummary:true) ou sem a marca: aparece', !P({ sourceId: 'pubmed:1', aiSummary: true, at: novo }) && !P({ sourceId: 'pubmed:1', at: novo }));
    ok('o aluno não vê; o professor vê', !ctx.muralVisivelAoAluno({ sourceId: 'pubmed:1', aiSummary: false, at: novo }));
    const ctxAdm = vm.createContext({ Date, Number, String, isAdminUser: () => true });
    vm.runInContext(HTML.slice(ini, fim), ctxAdm);
    ok('professor/admin continua vendo', ctxAdm.muralVisivelAoAluno({ sourceId: 'pubmed:1', aiSummary: false, at: novo }));
    const grade = corpo(HTML, 'function muralGradeHTML(');
    ok('🧨 grade do Mural: painel do aluno usa a lista filtrada; o do professor, tudo',
      /var lista=\(admin\?admAvisos:admAvisos\.filter\(muralVisivelAoAluno\)\)\.filter\(/.test(grade) && /muralSortList\(lista,e\.s\)/.test(grade) && /muralDestaqueItem\(lista\)/.test(grade));
    ok('destaques NEJM/Lancet do dashboard também filtram', /!muralVisivelAoAluno\(a\)/.test(corpo(HTML, 'function destaquesLista(')));
    const cache = Number((ler('sw.js').match(/var CACHE = 'endodirect-v(\d+)';/) || [])[1]);
    ok('sw.js com o cache novo (index.html mudou)', cache >= 554, String(cache));
    ok('index.html sem "Clarity"', HTML.indexOf('Clarity') < 0);
  }

  // ---- 9. as ferramentas do aluno continuam na API -------------------------------------------------------------
  {
    const ai = ler('api/ai.js');
    ok('🧨 api/ai.js continua usando ANTHROPIC_API_KEY', /process\.env\.ANTHROPIC_API_KEY/.test(ai) && /api\.anthropic\.com\/v1\/messages/.test(ai));
    ok('api/ai.js sem trava de desligamento', !/_PELA_API/.test(ai));
  }

  console.log(bad ? '\nFALHOU: ' + bad : '✓ IA de fundo desligada: Mural, discussões, radar e notícias sem API cobrada à parte; ferramentas do aluno na API');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('  ✗ erro: ' + ((e && e.stack) || e)); process.exit(1); });
