// Cron diario do radar de endocrinologia.
// A logica fica em lib/radar.js (compartilhada com /api/admin/refresh-radar).
// Auth: a Vercel envia Authorization: Bearer $CRON_SECRET (defina essa env).
const { runRadar } = require('../../lib/radar');
const { sendDailyNewsletter } = require('../../lib/newsletter');
const { sendTrialEmails, sendWinbackNovidades, sendReengajamento, sendRenovacao, REENG_CEDO_DIAS, REENG_CEDO_COOLDOWN, REENG_CEDO_CHAVE } = require('../../lib/trial-emails');
const { sendIgDailyNotice, autoPostDailyQotd } = require('../../lib/instagram');
const { sendAvisoAoVivo } = require('../../lib/aovivo');
const { sendLembreteEnquete } = require('../../lib/enquete-lembrete');
// Dá a partida na cadeia de discussões: uma requisição ao próprio backend, que
// gera um artigo por invocação e chama a próxima. Não espera a resposta — o que
// importa é a primeira invocação ter começado.
const { dispararCadeia, dispararArtigos } = require('../../lib/discussao-kick');
const { sendAlert, alertarFeedsMudos } = require('../../lib/alert');
const { conferirAssinaturas } = require('../../lib/assinaturas-reconcilia');

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { ok: false, error: 'Metodo nao permitido.' });
  }
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || req.headers.authorization !== `Bearer ${cronSecret}`) {
    return json(res, 401, { ok: false, error: 'Nao autorizado.' });
  }
  const t0 = Date.now(); // marca o início: o orçamento da etapa lenta sai daqui
  // ASSINATURAS MENSAIS (17/12/2026): confere no pagar.me quem vence até amanhã e religa quem pagou e cujo webhook não
  // chegou. Vem ANTES do radar (o acesso do aluno não pode esperar a etapa lenta) e nunca derruba o cron. Religar um
  // acesso vencido avisa o professor: é webhook perdido.
  let assinaturas = { conferidas: 0, reason: 'skipped' };
  try {
    assinaturas = await conferirAssinaturas();
    if (assinaturas.religadas && assinaturas.religadas.length) {
      try {
        await sendAlert('Assinatura religada pela conferência diária', [
          assinaturas.religadas.length + ' assinatura(s) mensal(is) estava(m) paga(s) no pagar.me e sem acesso no site: o aviso de pagamento (webhook) não chegou. O acesso foi religado automaticamente.',
          'Assinaturas: ' + assinaturas.religadas.map((x) => x.assinatura + ' (' + x.scope + ', até ' + String(x.ate).slice(0, 10) + ')').join('; '),
          'Vale conferir no painel do pagar.me (Configurações → Webhooks) se os envios do aviso estão falhando.'
        ]);
      } catch (_) {}
    }
  } catch (e) { console.error('[cron-radar] assinaturas erro:', (e && e.stack) || e); assinaturas = { conferidas: 0, reason: 'error' }; }
  try {
    const result = await runRadar();
    // Publica a Questão do Dia ANTES da newsletter, para que o e-mail do dia traga a
    // MESMA questão que vai ao ar na plataforma (sincronizadas). Idempotente por dia
    // (qotd_autopost_date) — o cron healthcheck (10h BRT) só confirma, sem repostar.
    // Fail-safe: nunca derruba o cron.
    // ⚠️ FEED OFICIAL MUDO. Em 28/08/2026 o professor mostrou a aprovação
    // cardiovascular do Mounjaro e perguntou por que o mural não pegou. A medida
    // no acervo: ZERO item da Lilly em 1.019, com o feed oficial na lista desde
    // sempre. O radar é fail-safe por desenho — feed fora do ar não derruba o
    // mural — e por isso o defeito durou o acervo inteiro em silêncio. Agora o
    // silêncio vira alerta: fail-safe é para não derrubar, não para não contar.
    // 07/09/2026: o aviso passou a ser por MUDANÇA, não por dia — o professor
    // recebia o mesmo e-mail toda manhã. `alertarFeedsMudos` guarda a assinatura
    // do conjunto mudo e só volta a escrever quando ela muda, quando os feeds
    // voltam, ou uma vez por mês. Chamada SEM o `.length`: conjunto vazio é o
    // que dispara o aviso de recuperação.
    if (result && Array.isArray(result.feedsMudos)) {
      try { await alertarFeedsMudos(result.feedsMudos); } catch (_) {}
    }
    let qotd = { posted: false, reason: 'skipped' };
    try { qotd = await autoPostDailyQotd(); }
    catch (e) { console.error('[cron-radar] auto-post QdD erro:', (e && e.stack) || e); qotd = { posted: false, reason: 'error' }; }
    // Newsletter diária (só no cron): envia os 3 mais relevantes do dia.
    // Fail-safe: nunca derruba o cron do radar se o envio falhar.
    let newsletter = { sent: false, reason: 'skipped' };
    try { newsletter = await sendDailyNewsletter(result.topArticles); }
    catch (e) {
      console.error('[cron-radar] newsletter erro:', (e && e.stack) || e); newsletter = { sent: false, reason: 'error' };
      try { await sendAlert('Newsletter diária falhou', ['O radar atualizou o mural, mas o envio da newsletter do dia falhou.', 'Erro: ' + ((e && e.message) || e)]); } catch (_) {}
    }
    // Atualização automática dos podcasts a partir do feed RSS. Fica acoplada
    // ao cron do radar (em vez de um cron próprio) porque o plano limita o
    // número de cron jobs; roda diariamente e só grava episódios novos (dedup).
    // Fail-safe: nunca derruba o cron do radar se a importação falhar.
    // ⛔ DESLIGADA EM 21/12/2026 (professor: "no Spotify vai uma versão incompleta do episódio, a versão completa vai
    // ficar só na nossa plataforma [...] não vai dar mais certo a gente importar o episódio do podcast do Spotify").
    // O episódio novo entra pelo botão "Adicionar podcast" do painel, com o arquivo de áudio completo; importar o
    // feed traria a versão incompleta para a lista. refreshPodcastsFromFeed segue em lib/podcasts.js, sem chamada.
    const podcasts = { added: 0, reason: 'desligado' };
    // E-mails do ciclo de degustação: aviso ~48h antes do fim + win-back para quem
    // já terminou. Acoplado ao cron do radar (plano limita o nº de crons).
    // Fail-safe: nunca derruba o cron se o envio falhar.
    let trialEmails = { sent: false, reason: 'skipped' };
    try { trialEmails = await sendTrialEmails(); }
    catch (e) { console.error('[cron-radar] trial-emails erro:', (e && e.stack) || e); trialEmails = { sent: false, reason: 'error' }; }
    // Campanha de recuperação "o que mudou desde a sua degustação". Idempotente
    // pela chave da campanha no ledger: roda todo dia e só manda para quem ainda
    // não recebeu — quando a lista zera, vira no-op silencioso.
    // Fail-safe: nunca derruba o cron se o envio falhar.
    let novidades = { sent: false, reason: 'skipped' };
    try { novidades = await sendWinbackNovidades(); }
    catch (e) { console.error('[cron-radar] novidades erro:', (e && e.stack) || e); novidades = { sent: false, reason: 'error' }; }
    // Reengajamento do ASSINANTE parado há 14+ dias, com os títulos que entraram
    // no mural. Quem decide é a RPC endodirect_reengajamento_alvos (inclusive o
    // cooldown de 30 dias — sem ele o mesmo grupo receberia isto todo dia).
    // Fail-safe: nunca derruba o cron se o envio falhar.
    let reengajamento = { sent: false, reason: 'skipped' };
    try { reengajamento = await sendReengajamento(); }
    catch (e) { console.error('[cron-radar] reengajamento erro:', (e && e.stack) || e); reengajamento = { sent: false, reason: 'error' }; }

    // ⚠️ TOQUE CEDO (3 dias), acrescentado em 19/08/2026. O de 14 dias fica —
    // ele pega quem sumiu de vez. Este pega quem ACABOU de sumir, que e onde a
    // medicao mostrou a perda: 27 dos 54 que estudaram um dia nunca voltaram.
    // Chave de ledger propria, cooldown proprio, e a RPC ja garante que quem
    // recebeu o de 14 dias ha pouco NAO recebe este junto.
    let reengCedo = { sent: false, reason: 'skipped' };
    try {
      reengCedo = await sendReengajamento({
        dias: REENG_CEDO_DIAS, cooldown: REENG_CEDO_COOLDOWN, chave: REENG_CEDO_CHAVE
      });
    } catch (e) { console.error('[cron-radar] reengajamento cedo erro:', (e && e.stack) || e); reengCedo = { sent: false, reason: 'erro' }; }

    // ⚠️ AVISO DE RENOVACAO (30/7/1 dias antes). Medido em 19/08/2026: 31 das 36
    // assinaturas ativas sao ANUAIS AVULSAS e venciam EM SILENCIO - nao cobram
    // sozinhas e nao havia nenhum e-mail avisando. A onda cai em jun-ago/2027.
    // Recorrente e excluido pela propria RPC: ele cobra sozinho.
    let renovacao = { sent: false, reason: 'skipped' };
    try { renovacao = await sendRenovacao(); }
    catch (e) { console.error('[cron-radar] renovacao erro:', (e && e.stack) || e); renovacao = { sent: false, reason: 'erro' }; }
    // Aviso da AULA AO VIVO do dia (e-mail + push). Pega carona aqui porque o
    // plano limita os cron jobs e a Vercel está em 12/12 funções serverless.
    // Idempotente por aula (ledger em payload.aovivo_sent). Fail-safe.
    let aovivo = { ok: true, skipped: 'nao rodou' };
    try { aovivo = await sendAvisoAoVivo(); }
    catch (e) { console.error('[cron-radar] aula ao vivo erro:', (e && e.stack) || e); aovivo = { ok: false, error: 'error' }; }
    // Lembrete da ENQUETE de Educação Médica Continuada aos Gold que ainda não
    // votaram (04/11/2026, pedido do professor). Uma vez por campanha (ledger em
    // payload.enquete_lembrete_sent). Fail-safe.
    let enqueteLembrete = { ok: true, skipped: 'nao rodou' };
    try { enqueteLembrete = await sendLembreteEnquete(); }
    catch (e) { console.error('[cron-radar] lembrete da enquete erro:', (e && e.stack) || e); enqueteLembrete = { ok: false, error: 'error' }; }
    // Lembrete diário do Story "Questão do Dia" (Instagram). Acoplado ao cron do
    // radar (plano limita o nº de crons). Fail-safe: nunca derruba o cron.
    let igStory = { sent: false, reason: 'skipped' };
    try { igStory = await sendIgDailyNotice(); }
    catch (e) { console.error('[cron-radar] instagram erro:', (e && e.stack) || e); igStory = { sent: false, reason: 'error' }; }
    // Discussão completa dos artigos abertos que RENDEM (metanálise, diretriz,
    // consenso, ensaio clínico) — ver lib/discussao-auto.js para por que não é
    // "todos os abertos". Vai POR ÚLTIMO de propósito: é a etapa lenta (dezenas
    // de segundos por artigo) e não pode roubar tempo da Questão do Dia nem da
    // newsletter, que são as que têm hora marcada. Recebe o tempo que sobrou,
    // com folga, e o que não couber hoje sai amanhã.
    // Fail-safe: nunca derruba o cron.
    // Discussão completa dos tipos que rendem: o cron apenas DÁ A PARTIDA na
    // cadeia — não gera nada aqui dentro.
    //
    // ⚠️ Gerar aqui é impossível e já custou caro (29/07): uma discussão leva
    // ~40s e o teto real do plano é 60s, que radar, Questão do Dia, newsletter,
    // podcasts e e-mails já consumiram. A etapa "cabia" no papel, a função
    // morria antes e a discussão sumia sem erro nenhum. Cada artigo precisa da
    // SUA invocação — é o que `discussao_cadeia` faz, encadeando sozinho até a
    // fila esvaziar.
    // Fail-safe: nunca derruba o cron.
    let discussoes = { partida: false };
    try { discussoes = { partida: await dispararCadeia() }; }
    catch (e) { console.error('[cron-radar] cadeia discussoes erro:', (e && e.stack) || e); discussoes = { partida: false }; }
    // Formato novo do Mural (card + página do artigo, 30/11/2026): mesma partida, outra cadeia.
    let artigos = { partida: false };
    try { artigos = { partida: await dispararArtigos() }; }
    catch (e) { console.error('[cron-radar] cadeia artigos erro:', (e && e.stack) || e); }
    return json(res, 200, { ok: true, ...result, assinaturas, qotd, newsletter, podcasts, trialEmails, novidades, reengajamento, aovivo, enqueteLembrete, igStory, discussoes, artigos });
  } catch (error) {
    console.error('[cron-radar] erro:', (error && error.stack) || error);
    try { await sendAlert('Radar diário falhou', ['O cron endocrine-radar lançou erro e NÃO atualizou o mural hoje.', 'Erro: ' + ((error && error.message) || error)]); } catch (_) {}
    return json(res, 500, { ok: false, error: (error && error.message) || 'Falha ao atualizar o radar.' });
  }
};

module.exports.config = { maxDuration: 300 };
