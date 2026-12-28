// Endodirect — E-mails do ciclo de degustação (Resend).
// (1) WARN: aviso ~48h antes do término da degustação (7 dias; 14 pelo link de embaixador).
// (2) WINBACK: para quem já terminou a degustação — incentivo à assinatura.
//
// Acionado pelo cron diário (pega carona no endocrine-radar, pois o plano
// limita o número de cron jobs). Os destinatários vêm da RPC
// endodirect_trial_email_targets() (SECURITY DEFINER, só service role) — que já
// exclui admins e quem tem assinatura/acesso ativo. Idempotente: registra os
// envios em endodirect_global_state.payload.trial_emails ({emailLower:{warn,winback}}),
// então cada pessoa recebe cada e-mail no máximo uma vez. Respeita os opt-outs da
// newsletter (payload.newsletter_unsub) e manda List-Unsubscribe (1-clique).
//
// Envs: RESEND_API_KEY (sem ela, pula), SUPABASE_SERVICE_ROLE_KEY,
//   TRIAL_FROM/NEWSLETTER_FROM (remetente), PUBLIC_BASE_URL, NEWSLETTER_SECRET.

const crypto = require('crypto');
const { buscaPartes, marcaEnvios, chamaFuncao } = require('./estado-global');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';
const MAX_PER_RUN = 300; // trava de segurança contra disparo em massa

function serviceKey() { return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY || ''; }
function serviceHeaders(key) { return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' }; }
function publicBase() { return (process.env.PUBLIC_BASE_URL || 'https://www.endodirect.com.br').replace(/\/+$/, ''); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function todayISO() { return new Date().toISOString().slice(0, 10); }
function chunk(a, n) { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }
function unsubSecret() { return process.env.NEWSLETTER_SECRET || serviceKey() || 'endodirect-newsletter'; }
function unsubToken(email) { return crypto.createHmac('sha256', unsubSecret()).update(String(email || '').trim().toLowerCase()).digest('hex').slice(0, 32); }
function unsubUrl(email) { const e = encodeURIComponent(String(email || '').trim().toLowerCase()); return `${publicBase()}/api/newsletter/unsubscribe?e=${e}&t=${unsubToken(email)}`; }

// Cada etapa traz só as chaves de que precisa (o acervo inteiro tem 21 MB; ver lib/estado-global.js).
// Leitura que falhou LANÇA depois de 3 tentativas: 520/503 passageiro não derruba a rodada.
function lerChaves(key, chaves) { return buscaPartes(SUPABASE_URL, serviceHeaders(key), chaves); }
function livroDe(estado) { return (estado.trial_emails && typeof estado.trial_emails === 'object') ? estado.trial_emails : {}; }
function optOutDe(estado) {
  return new Set((Array.isArray(estado.newsletter_unsub) ? estado.newsletter_unsub : []).map((e) => String(e).toLowerCase()));
}
const CHAVES_DO_MURAL = ['radar_avisos', 'adm_avisos', 'radar_hidden'];

// ⚠️ A MARCA VEM ANTES DO E-MAIL (25/12/2026). Até aqui o envio saía primeiro e a marca era gravada depois, sem
// conferir a resposta: em 23 e 24/12 o banco caiu nesse intervalo, a marca se perdeu e as mesmas 4 pessoas receberam
// o mesmo e-mail três dias seguidos. Sem marca, não há envio: quem ficou de fora hoje é alvo amanhã.
async function reserva(key, rotulo, marcas) {
  try { await marcaEnvios(SUPABASE_URL, serviceHeaders(key), marcas); return true; } catch (e) {
    console.error(`[${rotulo}] marca não gravada, envio adiado:`, e && e.message);
    return false;
  }
}
// Ninguém recebeu (o serviço de e-mail recusou tudo): tira a marca, senão a pessoa nunca receberia.
async function devolve(key, rotulo, marcas) {
  const limpa = {};
  Object.keys(marcas).forEach((e) => { limpa[e] = {}; Object.keys(marcas[e]).forEach((k) => { limpa[e][k] = null; }); });
  try { await marcaEnvios(SUPABASE_URL, serviceHeaders(key), limpa); } catch (e) {
    console.error(`[${rotulo}] envio recusado e marca não devolvida:`, e && e.message);
  }
}
function marcasPara(emails, chave, dia) {
  const m = {};
  emails.forEach((e) => { m[e] = { [chave]: dia }; });
  return m;
}
async function fetchTargets(key) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/endodirect_trial_email_targets`, { method: 'POST', headers: serviceHeaders(key), body: '{}' });
  if (!r.ok) { console.error('[trial-emails] RPC HTTP', r.status); return []; }
  const rows = await r.json().catch(() => []);
  return Array.isArray(rows) ? rows : [];
}

function shell(inner) {
  // ⚠️ O CAMINHO ERA `/icon-192.png` E NÃO EXISTE — o arquivo está em `/icons/`.
  // Todo e-mail de degustação já enviado (warn e winback) saiu com o logo
  // quebrado no topo. Imagem quebrada em e-mail de marca não gera erro em lugar
  // nenhum: só chega feia na caixa de quem a gente está tentando reconquistar.
  const logo = publicBase() + '/icons/icon-192.png';
  return `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">`
    + `<div style="max-width:600px;margin:0 auto;padding:24px">`
    + `<div style="text-align:center;margin-bottom:18px"><img src="${logo}" width="44" height="44" alt="Endodirect" style="display:inline-block;width:44px;height:44px"></div>`
    + `<div style="background:#fff;border-radius:16px;padding:30px 28px;box-shadow:0 1px 4px rgba(0,0,0,.06)">${inner}</div>`
    + `<div style="text-align:center;color:#8a93a6;font-size:12px;margin-top:18px">Endodirect — Educação Médica em Endocrinologia</div>`
    + `</div></body></html>`;
}
function btn(href, label) {
  return `<div style="margin:24px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#2563eb;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:13px 26px;border-radius:10px">${esc(label)}</a></div>`;
}
function warnHtml(daysLeft) {
  const dl = Math.max(1, daysLeft | 0);
  const cta = publicBase() + '/#planos';
  return shell(
    `<h1 style="font-size:22px;color:#13294b;margin:0 0 10px">Sua degustação termina em ${dl} dia${dl > 1 ? 's' : ''} ⏳</h1>`
    + `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 14px">Você está aproveitando a <b>degustação gratuita</b> do Endodirect — faltam <b>${dl} dia${dl > 1 ? 's' : ''}</b> para o acesso encerrar.</p>`
    + `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 6px">Assine um plano e continue com:</p>`
    + `<ul style="font-size:15px;color:#39435a;line-height:1.7;margin:0 0 6px;padding-left:20px">`
    + `<li>Flashcards e mapas mentais por subespecialidade</li>`
    + `<li>Banco de questões de provas</li>`
    + `<li>Ferramentas de IA (casos, simulado, prescrição e chat)</li>`
    + `<li>Mural de atualizações e novidades</li></ul>`
    + btn(cta, 'Assinar e manter o acesso')
    + `<p style="font-size:12px;color:#8a93a6;margin:16px 0 0">Se você já assinou, pode ignorar este aviso.</p>`
  );
}
function winbackHtml() {
  const cta = publicBase() + '/#planos';
  return shell(
    `<h1 style="font-size:22px;color:#13294b;margin:0 0 10px">Sentimos sua falta 👋</h1>`
    + `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 14px">Sua <b>degustação gratuita</b> do Endodirect terminou. Para voltar a estudar com tudo o que a plataforma oferece, escolha um plano:</p>`
    + `<ul style="font-size:15px;color:#39435a;line-height:1.7;margin:0 0 6px;padding-left:20px">`
    + `<li>Flashcards e mapas mentais sempre atualizados</li>`
    + `<li>Banco de questões e ferramentas de IA</li>`
    + `<li>Conteúdo das principais diretrizes (ADA, ATA, Endocrine Society…)</li></ul>`
    + btn(cta, 'Ver planos e assinar')
  );
}

async function sendBatch(apiKey, from, subject, recips, htmlFor) {
  let sent = 0;
  for (const part of chunk(recips, 100)) {
    const batch = part.map((to) => {
      const u = unsubUrl(to);
      return { from, to: [to], subject, html: htmlFor(to), headers: { 'List-Unsubscribe': `<${u}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
    });
    const r = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(batch)
    });
    if (r.ok) sent += part.length;
    else { const t = await r.text().catch(() => ''); console.error('[trial-emails] Resend HTTP', r.status, t.slice(0, 300)); }
  }
  return sent;
}

// Envia os e-mails do ciclo de degustação. Fail-safe: qualquer pré-condição
// ausente => pula sem lançar.
async function sendTrialEmails() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.log('[trial-emails] RESEND_API_KEY ausente — pulado.'); return { sent: false, reason: 'no_api_key' }; }
  const key = serviceKey();
  if (!key) { console.log('[trial-emails] service key ausente — pulado.'); return { sent: false, reason: 'no_service_key' }; }

  const targets = await fetchTargets(key);
  if (!targets.length) { console.log('[trial-emails] sem alvos hoje.'); return { sent: true, warn: 0, winback: 0, reason: 'no_targets' }; }

  const estado = await lerChaves(key, ['trial_emails', 'newsletter_unsub']);
  const ledger = livroDe(estado);
  const unsub = optOutDe(estado);
  const today = todayISO();

  const warnMap = {}; // email -> days_left
  const winMap = {};  // email -> 1
  let count = 0;
  for (const t of targets) {
    const email = String(t.email || '').trim().toLowerCase();
    if (!email || email.indexOf('@') < 1 || unsub.has(email)) continue;
    const kind = (t.kind === 'winback') ? 'winback' : 'warn';
    if (ledger[email] && ledger[email][kind]) continue; // já enviado
    if (count >= MAX_PER_RUN) break;
    if (kind === 'warn') { if (!(email in warnMap)) { warnMap[email] = Math.max(1, (t.days_left | 0) || 2); count++; } }
    else { if (!(email in winMap)) { winMap[email] = 1; count++; } }
  }

  const from = process.env.TRIAL_FROM || process.env.NEWSLETTER_FROM || 'Endodirect <newsletter@endodirect.com.br>';
  const warnList = Object.keys(warnMap), winList = Object.keys(winMap);
  if (!warnList.length && !winList.length) { console.log('[trial-emails] todos já receberam.'); return { sent: true, warn: 0, winback: 0, reason: 'ja_enviados' }; }
  const marcasWarn = marcasPara(warnList, 'warn', today), marcasWin = marcasPara(winList, 'winback', today);
  const todas = Object.assign({}, marcasWarn);
  winList.forEach((e) => { todas[e] = Object.assign({}, todas[e], marcasWin[e]); });
  if (!(await reserva(key, 'trial-emails', todas))) return { sent: false, reason: 'marca_nao_gravada' };

  let warnSent = 0, winSent = 0;
  if (warnList.length) {
    warnSent = await sendBatch(apiKey, from, 'Sua degustação Endodirect está terminando ⏳', warnList, (to) => warnHtml(warnMap[to]));
    if (!warnSent) await devolve(key, 'trial-emails', marcasWarn);
  }
  if (winList.length) {
    winSent = await sendBatch(apiKey, from, 'Sua degustação terminou — volte com um plano', winList, () => winbackHtml());
    if (!winSent) await devolve(key, 'trial-emails', marcasWin);
  }

  console.log(`[trial-emails] warn=${warnSent}/${warnList.length} winback=${winSent}/${winList.length}`);
  return { sent: true, warn: warnSent, winback: winSent };
}

// ─────────────────────────────────────────────────────────────────────────────
// CAMPANHA DE RECUPERAÇÃO — "o que mudou desde a sua degustação" (2026-08-03)
//
// Pedido do professor: convidar de volta quem parou. ⚠️ Não é um segundo
// `winbackHtml`: 40 dos 41 do público JÁ receberam aquele e-mail ("sentimos sua
// falta / assine"), o mais recente na véspera. Repetir o mesmo apelo a quem já
// o ignorou é insistência, não convite. Este traz o que NÃO existia quando essa
// pessoa saiu — é o único motivo honesto para escrever de novo.
//
// ⚠️ OS NÚMEROS SÃO CONTADOS NA HORA DO ENVIO, nunca escritos à mão. Número
// chumbado em texto de e-mail envelhece calado, e aqui ele iria para dezenas de
// médicos com a marca da plataforma em cima.
const CAMPANHA = 'novidades_2026_08';   // chave no ledger: cada campanha manda UMA vez

async function contarDiscussoes(key) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_discussoes?select=source_id&limit=1`,
      { headers: { ...serviceHeaders(key), Prefer: 'count=exact' } });
    const cr = r.headers.get('content-range') || '';        // formato "0-0/38"
    const n = parseInt(cr.split('/')[1], 10);
    return Number.isFinite(n) ? n : 0;
  } catch (e) { return 0; }
}
// Estudos e capítulos no ar, contados pelo banco (rascunho não conta). Falhou = zero, e quem envia decide.
async function contarAcervo(key) {
  try {
    const n = await chamaFuncao(SUPABASE_URL, serviceHeaders(key), 'endodirect_robo_contagens', {}, { esperas: [400, 1200] });
    return { artigos: Number(n && n.artigos) || 0, capitulos: Number(n && n.capitulos) || 0 };
  } catch (e) { console.error('[trial-emails] contagem do acervo falhou:', e && e.message); return { artigos: 0, capitulos: 0 }; }
}
function novidadesHtml(n) {
  const cta = publicBase() + '/#planos';
  const item = (titulo, corpo) =>
    `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 14px">`
    + `<b style="color:#13294b">${esc(titulo)}</b> ${corpo}</p>`;
  return shell(
    `<h1 style="font-size:22px;color:#13294b;margin:0 0 14px">O que entrou no Endodirect desde a sua degustação</h1>`
    + `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 18px">Você testou a plataforma e não seguiu. Escrevo porque ela mudou bastante desde então, e vale um minuto saber o quê.</p>`
    + item('Fichas visuais dos ensaios pivotais.',
        `${n.artigos} estudos — UKPDS 33, EMPA-REG, LEADER, SURMOUNT, SELECT, FOURIER, FIT, FREEDOM, entre outros — cada um com desenho, população, desfecho primário e limitações numa página só.`)
    + item('Discussão completa dos artigos de acesso aberto.',
        `${n.discussoes} artigos lidos no <b>texto integral</b>, não no resumo: o que o estudo mediu de fato, o que os autores admitem como limitação e o que muda na conduta.`)
    + item(`${n.capitulos} capítulos de diretriz`,
        `por subespecialidade, com pontos-chave, flashcards e mapas mentais.`)
    + `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 4px">Além da Questão do Dia, simulado por banca, calculadoras e o consultório com prescrição.</p>`
    + btn(cta, 'Ver os planos')
    + `<p style="font-size:13px;color:#8a93a6;margin:18px 0 0">Equipe Endodirect</p>`
  );
}

// Dispara a campanha. Idempotente pela chave CAMPANHA no ledger: rodar o cron de
// novo não reenvia para ninguém.
async function sendWinbackNovidades() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.log('[novidades] RESEND_API_KEY ausente — pulado.'); return { sent: false, reason: 'no_api_key' }; }
  const key = serviceKey();
  if (!key) { console.log('[novidades] service key ausente — pulado.'); return { sent: false, reason: 'no_service_key' }; }

  let alvos = [];
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/endodirect_winback_targets`, {
      method: 'POST', headers: serviceHeaders(key), body: JSON.stringify({ p_dias: 7 })
    });
    if (!r.ok) { console.error('[novidades] RPC HTTP', r.status); return { sent: false, reason: 'rpc_error' }; }
    alvos = await r.json().catch(() => []);
  } catch (e) { console.error('[novidades] RPC erro:', e && e.message); return { sent: false, reason: 'rpc_error' }; }
  if (!Array.isArray(alvos) || !alvos.length) { console.log('[novidades] sem alvos.'); return { sent: true, enviados: 0, reason: 'no_targets' }; }

  const estado = await lerChaves(key, ['trial_emails', 'newsletter_unsub']);
  const ledger = livroDe(estado);
  const unsub = optOutDe(estado);

  const lista = [];
  for (const t of alvos) {
    const email = String(t.email || '').trim().toLowerCase();
    if (!email || email.indexOf('@') < 1 || unsub.has(email)) continue;
    if (ledger[email] && ledger[email][CAMPANHA]) continue;      // já recebeu esta campanha
    if (lista.length >= MAX_PER_RUN) break;
    if (lista.indexOf(email) < 0) lista.push(email);
  }
  if (!lista.length) { console.log('[novidades] todos já receberam.'); return { sent: true, enviados: 0, reason: 'ja_enviados' }; }

  const n = Object.assign({ discussoes: await contarDiscussoes(key) }, await contarAcervo(key));
  // ⚠️ Sem conteúdo para anunciar, não há e-mail: melhor não escrever do que
  // escrever "0 estudos". Só acontece se a contagem falhar ou o acervo vier vazio.
  if (!n.artigos && !n.capitulos && !n.discussoes) {
    console.error('[novidades] contagens zeradas — envio abortado.');
    return { sent: false, reason: 'sem_conteudo' };
  }

  const from = process.env.TRIAL_FROM || process.env.NEWSLETTER_FROM || 'Endodirect <newsletter@endodirect.com.br>';
  const marcas = marcasPara(lista, CAMPANHA, todayISO());
  if (!(await reserva(key, 'novidades', marcas))) return { sent: false, reason: 'marca_nao_gravada' };
  const enviados = await sendBatch(apiKey, from, 'O que entrou no Endodirect desde a sua degustação', lista, () => novidadesHtml(n));
  if (!enviados) await devolve(key, 'novidades', marcas);

  console.log(`[novidades] enviados ${enviados}/${lista.length} (artigos=${n.artigos} capitulos=${n.capitulos} discussoes=${n.discussoes})`);
  return { sent: true, enviados, alvos: lista.length, conteudo: n };
}

// ─────────────────────────────────────────────────────────────────────────────
// REENGAJAMENTO — assinante PAGANTE parado há 14+ dias (pedido do professor,
// 05/08/2026, a partir do card do Analytics "Assinantes sem acesso há 14+ dias").
//
// ⚠️ DIFERENÇA CRÍTICA PARA AS CAMPANHAS ACIMA: aquelas são de disparo único
// (chave no ledger => nunca repete). Esta é PERMANENTE e a condição não expira
// sozinha — quem está parado hoje continua parado amanhã. Sem cooldown, as
// mesmas pessoas receberiam o mesmo e-mail todo dia até cancelarem. Quem
// segura isso é a RPC (p_cooldown, 30 dias), e o ledger guarda a data do
// último envio em trial_emails[email].reengajamento.
//
// ⚠️ TÍTULOS E NÚMEROS SÃO LIDOS NA HORA DO ENVIO. É um e-mail que diz "olha o
// que você perdeu": título chumbado em código envelhece calado e vira mentira
// na caixa de quem paga.
const REENG_DIAS = 14;         // ausência que dispara
// ⚠️ NÍVEL CEDO, criado em 19/08/2026 depois de medir o funil. O toque de 14
// dias dispara certo e é inócuo: de 20 pessoas que o receberam, 1 voltou a
// estudar (5%). O motivo é o prazo — a perda acontece entre o DIA 1 e o DIA 2,
// então o e-mail chega duas semanas depois da desistência.
// Chave de ledger PRÓPRIA (`reengajamento_cedo`), senão os dois níveis dividem o
// cooldown de 30 dias e um cala o outro sem erro nenhum.
const REENG_CEDO_DIAS = 3;
const REENG_CEDO_COOLDOWN = 21;
const REENG_CEDO_CHAVE = 'reengajamento_cedo';
const REENG_COOLDOWN = 30;     // dias mínimos entre dois e-mails para a mesma pessoa
const REENG_JANELA_MS = 30 * 24 * 60 * 60 * 1000;  // "novidades" = últimos 30 dias

// Títulos novos do mural, por tipo. Lê radar_avisos + adm_avisos (o mural do
// aluno é a soma dos dois) e devolve os mais recentes de cada tipo pedido.
function novidadesDoMural(payload, tipos, limite, agoraMs) {
  const agora = agoraMs || Date.now();
  const todos = []
    .concat(Array.isArray(payload.radar_avisos) ? payload.radar_avisos : [])
    .concat(Array.isArray(payload.adm_avisos) ? payload.adm_avisos : []);
  // O que o professor apagou não pode reaparecer num e-mail (ver radar_hidden).
  const ocultos = new Set((Array.isArray(payload.radar_hidden) ? payload.radar_hidden : []).map(String));
  const chave = (it) => String((it && (it.sourceId || it.link || it.titulo)) || '');
  const vistos = new Set();
  return todos
    .filter((it) => it && it.titulo && tipos.indexOf(String(it.tipo || '')) >= 0)
    .filter((it) => !ocultos.has(chave(it)))
    .filter((it) => (Number(it.at) || 0) > agora - REENG_JANELA_MS)
    .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
    // ⚠️ Dedup TOLERANTE a pontuação. O radar colhe a mesma revisão por dois
    // caminhos (RSS e PubMed) e um deles traz o ponto final no título: com
    // comparação literal, "…neuroendocrine neoplasms" e "…neoplasms." passavam
    // como dois itens e o e-mail sairia repetindo a mesma linha. Achado nos
    // títulos REAIS do mural, não em teste inventado.
    .filter((it) => {
      const t = String(it.titulo).toLowerCase().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
      if (!t || vistos.has(t)) return false;
      vistos.add(t); return true;
    })
    .slice(0, limite)
    .map((it) => ({ titulo: String(it.titulo).trim(), fonte: String(it.fonte || it.sourceName || '').trim() }));
}

function reengajamentoHtml(dados, nome, emailTo) {
  const cta = publicBase() + '/';
  const primeiro = String(nome || '').trim().split(/\s+/)[0] || '';
  const ola = primeiro ? `Oi, ${esc(primeiro)} 👋` : 'Oi 👋';
  const lista = (itens) => `<ul style="font-size:14px;color:#39435a;line-height:1.6;margin:0 0 16px;padding-left:20px">`
    + itens.map((i) => `<li style="margin-bottom:7px"><b style="color:#13294b">${esc(i.titulo)}</b>${i.fonte ? ` <span style="color:#8a93a6">— ${esc(i.fonte)}</span>` : ''}</li>`).join('')
    + `</ul>`;
  const bloco = (titulo, itens) => itens.length
    ? `<p style="font-size:15px;color:#13294b;font-weight:700;margin:0 0 8px">${titulo}</p>` + lista(itens)
    : '';
  const n = dados.conteudo || {};
  const ferramentas = [];
  if (n.artigos) ferramentas.push(`<li><b>Fichas dos ensaios pivotais</b> — ${n.artigos} estudos com desenho, população, desfecho e limitações numa página só.</li>`);
  if (n.discussoes) ferramentas.push(`<li><b>Discussão completa de artigos de acesso aberto</b> — ${n.discussoes} artigos lidos no texto integral, não no resumo.</li>`);
  if (n.capitulos) ferramentas.push(`<li><b>Resumos por subespecialidade</b> — ${n.capitulos} capítulos com pontos-chave, flashcards e mapas mentais.</li>`);
  return shell(
    `<h1 style="font-size:22px;color:#13294b;margin:0 0 12px">${ola}</h1>`
    + `<p style="font-size:15px;color:#39435a;line-height:1.65;margin:0 0 18px">Faz um tempo que você não abre o Endodirect, e entrou coisa nova no mural nesse meio-tempo. Um resumo do que você perdeu:</p>`
    + bloco('🔬 Artigos de revisão', dados.revisoes)
    + bloco('📋 Diretrizes e consensos', dados.diretrizes)
    + (ferramentas.length
      ? `<p style="font-size:15px;color:#13294b;font-weight:700;margin:18px 0 8px">E no estudo</p>`
        + `<ul style="font-size:14px;color:#39435a;line-height:1.7;margin:0 0 6px;padding-left:20px">${ferramentas.join('')}</ul>`
      : '')
    + btn(cta, 'Abrir a plataforma')
    + `<p style="font-size:12px;color:#8a93a6;margin:18px 0 0">Seu acesso está ativo — é só entrar.`
    + (emailTo ? ` Se preferir não receber estes avisos, <a href="${esc(unsubUrl(emailTo))}" style="color:#8a93a6">descadastre-se aqui</a>.` : '')
    + `</p>`
  );
}

// Corpo do toque CEDO (3 dias). Não é "olha o que entrou" — é UMA questão, a
// mesma que está publicada na plataforma. O objetivo é ser respondido, não lido:
// a alternativa leva ao app, e responder lá conta como estudo (studyEvent).
//
// ⚠️ Sem gabarito no e-mail, de propósito. Se a resposta viesse aqui, o aluno
// resolveria mentalmente e não abriria o app — e é a abertura que tira ele do
// balde "nunca estudou".
function cedoHtml(payload, nome, emailTo) {
  const fila = Array.isArray(payload.ig_stories) ? payload.ig_stories : [];
  const postadas = fila.filter((x) => x && x.status === 'posted' && x.stem && x.options && x.answer);
  const q = postadas.length ? postadas[postadas.length - 1] : null;
  const cta = 'https://www.endodirect.com.br/';
  const ola = nome ? `Olá, ${esc(String(nome).split(' ')[0])}.` : 'Olá.';
  const alts = q
    ? ['A', 'B', 'C', 'D'].filter((L) => q.options[L]).map((L) =>
        `<tr><td style="padding:7px 10px;border:1px solid #e4e8f0;border-radius:8px;font-size:14px;color:#39435a;line-height:1.5">`
        + `<b style="color:#2c5fc4">${L}</b> &nbsp;${esc(q.options[L])}</td></tr><tr><td style="height:6px"></td></tr>`).join('')
    : '';
  return shell(
    `<p style="font-size:15px;color:#13294b;margin:0 0 10px">${ola}</p>`
    + `<p style="font-size:14px;color:#39435a;line-height:1.7;margin:0 0 16px">`
    + `Separei uma questão para você — leva menos de um minuto.</p>`
    + (q
      ? `<div style="background:#f8f9fc;border:1px solid #e4e8f0;border-radius:12px;padding:14px 16px;margin:0 0 18px">`
        + `<p style="font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8a93a6;margin:0 0 8px">Questão do dia`
        + (q.sub ? ` · ${esc(q.sub)}` : '') + `</p>`
        + `<p style="font-size:14px;color:#13294b;line-height:1.65;margin:0 0 12px">${esc(String(q.stem).slice(0, 460))}</p>`
        + `<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${alts}</table>`
        + `</div>`
      : '')
    + btn(cta, q ? 'Responder no app' : 'Abrir a plataforma')
    + `<p style="font-size:13px;color:#5a6a8a;line-height:1.65;margin:18px 0 0">`
    + `Ao responder, o app começa a acompanhar seu desempenho por área e guarda o que você errar para revisão.</p>`
    + `<p style="font-size:12px;color:#8a93a6;margin:16px 0 0">Seu acesso está ativo — é só entrar.`
    + (emailTo ? ` Se preferir não receber estes avisos, <a href="${esc(unsubUrl(emailTo))}" style="color:#8a93a6">descadastre-se aqui</a>.` : '')
    + `</p>`
  );
}

// ═══ AVISO DE RENOVAÇÃO ════════════════════════════════════════════════════
// MEDIDO EM 19/08/2026: 31 das 36 assinaturas ativas são ANUAIS AVULSAS — não
// recorrem, não cobram sozinhas, exigem DECISÃO ATIVA de pagar de novo, e vencem
// entre 17/06 e 16/08/2027. Até aqui venciam EM SILÊNCIO: o único e-mail de
// vencimento que existia era o da DEGUSTAÇÃO (`warnHtml`).
//
// ⚠️ O RECORRENTE NÃO RECEBE ISTO (a RPC o exclui): ele cobra sozinho, e avisar
// quem não precisa decidir nada só ensina o assinante a ignorar o remetente.
const RENOV_MARCOS = [
  { janela: 30, min: 8 },   // um mês antes: tempo de decidir
  { janela: 7,  min: 2 },   // uma semana antes
  { janela: 1,  min: 0 },   // véspera
];
// Data ISO -> dd/mm/aaaa. A RPC devolve 'YYYY-MM-DD' e o e-mail é em português:
// "vence em 2027-06-23" dentro de uma frase em português lê-se como defeito.
function dataBR(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
}

// ═══ "SEU ANO NO ENDODIRECT" ═══════════════════════════════════════════════
// O painel que vai DENTRO do aviso de renovação. Quem decide pagar de novo
// decide olhando para o que já tirou dali — e até aqui o e-mail de vencimento
// não existia, quanto mais com número.
//
// ⚠️ UM SÓ RECORTE DE TEMPO, e ele é a conta inteira ("desde que você entrou").
// Misturar "dias no período pago" com "acerto geral" produz números que não
// fecham entre si, e o assinante percebe.
//
// ⚠️ SÓ MOSTRA O QUE EXISTE. Célula com zero ("0 questões", "0% de acerto") em
// e-mail de renovação é argumento CONTRA renovar, escrito por nós mesmos.
function retrospectivaHtml(alvo) {
  const dias = Math.max(0, Number(alvo.dias_estudados) || 0);
  const resp = Math.max(0, Number(alvo.respondidas) || 0);
  const acertos = Math.max(0, Number(alvo.acertos) || 0);
  if (!dias && !resp) return '';
  const pct = resp ? Math.round((acertos / resp) * 100) : null;
  const celulas = [];
  if (dias) celulas.push([String(dias), dias === 1 ? 'dia de estudo' : 'dias de estudo']);
  if (resp) celulas.push([String(resp), resp === 1 ? 'questão respondida' : 'questões respondidas']);
  if (pct != null && resp >= 5) celulas.push([pct + '%', 'de acerto']);
  const largura = Math.round(100 / celulas.length);
  const numeros = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>`
    + celulas.map(([n, r]) => `<td width="${largura}%" style="text-align:center;padding:6px 4px">`
      + `<div style="font-size:26px;font-weight:800;color:#13294b;line-height:1.2">${esc(n)}</div>`
      + `<div style="font-size:12px;color:#8a93a6;line-height:1.4">${esc(r)}</div></td>`).join('')
    + `</tr></table>`;
  const desde = alvo.primeiro_dia ? ` Desde <b>${esc(dataBR(alvo.primeiro_dia))}</b>:` : '';
  const area = alvo.area_top
    ? `<p style="font-size:13px;color:#5a6a8a;line-height:1.6;margin:10px 0 0">A área que você mais estudou foi <b>${esc(String(alvo.area_top))}</b>.</p>`
    : '';
  return `<div style="background:#f8f9fc;border:1px solid #e4e8f0;border-radius:12px;padding:16px 18px;margin:18px 0">`
    + `<p style="font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8a93a6;margin:0 0 4px">Seu ano no Endodirect</p>`
    + `<p style="font-size:13px;color:#5a6a8a;line-height:1.6;margin:0 0 8px">O que você fez por aqui.${desde}</p>`
    + numeros + area + `</div>`;
}

function renovacaoHtml(alvo, dados) {
  const nome = alvo.nome ? String(alvo.nome).split(' ')[0] : '';
  const ola = nome ? `Olá, ${esc(nome)}.` : 'Olá.';
  const d = Math.max(0, Number(alvo.dias_para_vencer) || 0);
  const quando = d === 0 ? 'hoje' : (d === 1 ? 'amanhã' : `em ${d} dias`);
  const cta = publicBase() + '/#planos';
  const lista = (arr, titulo) => (arr && arr.length)
    ? `<p style="font-size:15px;color:#13294b;font-weight:700;margin:18px 0 8px">${titulo}</p>`
      + `<ul style="font-size:14px;color:#39435a;line-height:1.7;margin:0 0 6px;padding-left:20px">`
      + arr.map((it) => `<li>${esc(it.titulo)}</li>`).join('') + `</ul>`
    : '';
  // ⚠️ Para quem NUNCA usou, um resumo de "o que você fez" seria vazio e soaria
  // como cobrança. A esses mostra-se o que a plataforma PRODUZIU no período —
  // que é o que ele pagou para ter, tendo aberto ou não.
  //
  // ⚠️ E "usou" NÃO é só `act`. Sete contas respondem questões e têm `act` vazio:
  // responderam entre 25/06 e 05/07/2026, antes de `studyEvent` existir (25/07).
  // Olhando só para os dias, o e-mail diria "você não estudou" a quem respondeu
  // 41 questões.
  const usou = Number(alvo.dias_estudados) > 0 || Number(alvo.respondidas) > 0;
  return shell(
    `<h1 style="font-size:21px;color:#13294b;margin:0 0 10px">Seu acesso ao Endodirect vence ${quando}</h1>`
    + `<p style="font-size:15px;color:#13294b;margin:0 0 12px">${ola}</p>`
    + `<p style="font-size:14px;color:#39435a;line-height:1.7;margin:0 0 8px">`
    + `Sua assinatura <b>anual</b> termina em <b>${esc(dataBR(alvo.vence_em))}</b>. `
    + `Ela <b>não renova sozinha</b> — se quiser continuar, é preciso renovar.</p>`
    + (usou ? retrospectivaHtml(alvo) : '')
    + lista(dados && dados.diretrizes, 'Diretrizes e consensos que entraram no seu período')
    + lista(dados && dados.revisoes, 'Revisões que entraram')
    + btn(cta, 'Renovar meu acesso')
    // ⚠️ ITEM 2 DA ESTRATÉGIA, e o lugar certo dele é aqui: a hora de oferecer
    // recorrência é quando a pessoa está decidindo renovar. Hoje são 5
    // recorrentes contra 31 avulsas — inverter isso retém mais que qualquer
    // funcionalidade nova, porque o padrão passa a ser CONTINUAR.
    + `<div style="background:#f8f9fc;border:1px solid #e4e8f0;border-radius:12px;padding:14px 16px;margin:20px 0 0">`
    + `<p style="font-size:14px;color:#13294b;font-weight:700;margin:0 0 6px">Quer não precisar lembrar disso de novo?</p>`
    + `<p style="font-size:13px;color:#5a6a8a;line-height:1.65;margin:0">`
    + `Na renovação você pode escolher o <b>plano mensal recorrente</b>: a cobrança segue sozinha e você cancela quando quiser, `
    + `sem correr o risco de perder o acesso por esquecimento.</p></div>`
    + `<p style="font-size:12px;color:#8a93a6;margin:18px 0 0">`
    + (alvo.email ? `Se preferir não receber estes avisos, <a href="${esc(unsubUrl(alvo.email))}" style="color:#8a93a6">descadastre-se aqui</a>.` : '')
    + `</p>`
  );
}

// Dispara os avisos de renovação nos três marcos. Fail-safe: nunca lança.
async function sendRenovacao() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.log('[renovacao] RESEND_API_KEY ausente — pulado.'); return { sent: false, reason: 'no_api_key' }; }
  const key = serviceKey();
  if (!key) { console.log('[renovacao] service key ausente — pulado.'); return { sent: false, reason: 'no_service_key' }; }
  const from = process.env.TRIAL_FROM || process.env.NEWSLETTER_FROM || 'Endodirect <newsletter@endodirect.com.br>';
  let total = 0, estado = null; const porMarco = {};
  for (const marco of RENOV_MARCOS) {
    let alvos = [];
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/endodirect_renovacao_alvos`, {
        method: 'POST', headers: serviceHeaders(key),
        body: JSON.stringify({ p_janela: marco.janela, p_min: marco.min })
      });
      if (!r.ok) { console.error('[renovacao] RPC HTTP', r.status, 'marco', marco.janela); continue; }
      alvos = await r.json().catch(() => []);
    } catch (e) { console.error('[renovacao] RPC erro:', e && e.message); continue; }
    if (!Array.isArray(alvos) || !alvos.length) { porMarco[marco.janela] = 0; continue; }

    if (!estado) estado = await lerChaves(key, ['newsletter_unsub'].concat(CHAVES_DO_MURAL));   // uma leitura para os três marcos
    const unsub = optOutDe(estado);
    const validos = alvos.filter((a) => a && a.email && !unsub.has(String(a.email).toLowerCase())).slice(0, MAX_PER_RUN);
    if (!validos.length) { porMarco[marco.janela] = 0; continue; }

    // O que entrou no período que ele pagou — é isto que justifica a renovação.
    const dados = {
      diretrizes: novidadesDoMural(estado, ['Diretriz', 'Consenso'], 5),
      revisoes: novidadesDoMural(estado, ['Artigo de Revisão'], 5),
    };
    const porEmail = {}; validos.forEach((a) => { porEmail[String(a.email).toLowerCase()] = a; });
    const assunto = marco.janela === 1
      ? 'Seu acesso ao Endodirect vence amanhã'
      : `Seu acesso ao Endodirect vence em ${marco.janela} dias`;
    // ⚠️ A chave vem da RPC e carrega a DATA DE VENCIMENTO: sem ela, quem
    // renovasse nunca mais receberia aviso — 'renov_30' ficaria marcado para
    // sempre e o ciclo seguinte passaria em branco.
    const marcas = {}, hoje = todayISO();
    validos.forEach((a) => { marcas[String(a.email).toLowerCase()] = { [a.chave]: hoje }; });
    if (!(await reserva(key, 'renovacao', marcas))) { porMarco[marco.janela] = 0; continue; }
    const enviados = await sendBatch(apiKey, from, assunto, validos.map((a) => a.email),
      (to) => renovacaoHtml(porEmail[String(to).toLowerCase()] || {}, dados));
    if (!enviados) await devolve(key, 'renovacao', marcas);
    porMarco[marco.janela] = enviados;
    total += enviados;
  }
  console.log('[renovacao] enviados por marco:', JSON.stringify(porMarco));
  return { sent: true, enviados: total, porMarco };
}

// Dispara o reengajamento. Fail-safe: qualquer pré-condição ausente => pula.
async function sendReengajamento(opts) {
  const dias = (opts && opts.dias) || REENG_DIAS;
  const cooldown = (opts && opts.cooldown) || REENG_COOLDOWN;
  const chave = (opts && opts.chave) || 'reengajamento';
  const cedo = chave === REENG_CEDO_CHAVE;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.log('[reengajamento] RESEND_API_KEY ausente — pulado.'); return { sent: false, reason: 'no_api_key' }; }
  const key = serviceKey();
  if (!key) { console.log('[reengajamento] service key ausente — pulado.'); return { sent: false, reason: 'no_service_key' }; }

  let alvos = [];
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/endodirect_reengajamento_alvos`, {
      method: 'POST', headers: serviceHeaders(key),
      body: JSON.stringify({ p_dias: dias, p_cooldown: cooldown, p_chave: chave })
    });
    if (!r.ok) { console.error('[reengajamento] RPC HTTP', r.status); return { sent: false, reason: 'rpc_error' }; }
    alvos = await r.json().catch(() => []);
  } catch (e) { console.error('[reengajamento] RPC erro:', e && e.message); return { sent: false, reason: 'rpc_error' }; }
  if (!Array.isArray(alvos) || !alvos.length) { console.log('[reengajamento] ninguém parado hoje.'); return { sent: true, enviados: 0, reason: 'no_targets' }; }

  // O toque de 14 dias leva os títulos do mural; o de 3 dias, a Questão do Dia.
  const estado = await lerChaves(key, ['newsletter_unsub'].concat(cedo ? ['ig_stories'] : CHAVES_DO_MURAL));
  // A RPC já filtra o opt-out; repetido aqui porque a lista pode ter mudado
  // entre a consulta e o envio, e mandar para quem descadastrou é imperdoável.
  const unsub = optOutDe(estado);
  const nomePorEmail = {};
  const lista = [];
  for (const t of alvos) {
    const email = String(t.email || '').trim().toLowerCase();
    if (!email || email.indexOf('@') < 1 || unsub.has(email)) continue;
    if (lista.length >= MAX_PER_RUN) break;
    if (lista.indexOf(email) < 0) { lista.push(email); nomePorEmail[email] = t.nome || ''; }
  }
  if (!lista.length) { console.log('[reengajamento] nada a enviar.'); return { sent: true, enviados: 0, reason: 'no_targets' }; }

  const revisoes = novidadesDoMural(estado, ['Artigo de Revisão'], 6);
  const diretrizes = novidadesDoMural(estado, ['Diretriz', 'Consenso'], 4);
  // ⚠️ Sem novidade no mural, NÃO manda. O e-mail inteiro é "olha o que entrou";
  // sem título nenhum ele vira spam de "volte, por favor".
  // ⚠️ O gate de "sem novidade, não manda" vale para o toque de 14 dias, que é
  // um "olha o que entrou". O toque CEDO é outra coisa: leva UMA QUESTÃO. Ele
  // não depende de o mural ter novidade, e travá-lo aqui o mataria em silêncio.
  if (!cedo && !revisoes.length && !diretrizes.length) {
    console.log('[reengajamento] nenhuma novidade no mural na janela — envio pulado.');
    return { sent: true, enviados: 0, reason: 'sem_novidades' };
  }
  const conteudo = cedo ? {} : Object.assign({ discussoes: await contarDiscussoes(key) }, await contarAcervo(key));
  const dados = { revisoes, diretrizes, conteudo };

  const from = process.env.TRIAL_FROM || process.env.NEWSLETTER_FROM || 'Endodirect <newsletter@endodirect.com.br>';
  const assunto = cedo
    ? 'Uma questão de endocrinologia para hoje'
    : 'O que entrou no Endodirect enquanto você esteve fora';
  // A marca usa `chave`, para cada nível ter a sua própria memória; é a data gravada que o intervalo mínimo lê.
  const marcas = marcasPara(lista, chave, todayISO());
  if (!(await reserva(key, 'reengajamento', marcas))) return { sent: false, reason: 'marca_nao_gravada' };
  const enviados = await sendBatch(apiKey, from, assunto, lista,
    (to) => (cedo ? cedoHtml(estado, nomePorEmail[to], to) : reengajamentoHtml(dados, nomePorEmail[to], to)));
  if (!enviados) await devolve(key, 'reengajamento', marcas);

  console.log(`[reengajamento] enviados ${enviados}/${lista.length} (revisões=${revisoes.length} diretrizes=${diretrizes.length})`);
  return { sent: true, enviados, alvos: lista.length, revisoes: revisoes.length, diretrizes: diretrizes.length };
}

module.exports = {
  sendTrialEmails, sendWinbackNovidades, sendReengajamento,
  warnHtml, winbackHtml, novidadesHtml, reengajamentoHtml, novidadesDoMural,
  sendRenovacao, renovacaoHtml, retrospectivaHtml, dataBR, RENOV_MARCOS, cedoHtml,
  CAMPANHA, REENG_DIAS, REENG_COOLDOWN, REENG_CEDO_DIAS, REENG_CEDO_COOLDOWN, REENG_CEDO_CHAVE
};
