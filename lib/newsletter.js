// Endodirect — Newsletter diária por e-mail (Resend).
// Envia os 3 artigos mais relevantes do dia (calculados pelo radar) para todos
// os membros. Acionada SÓ pelo cron diário (não pelo refresh manual do admin),
// com trava de idempotência (1 envio por dia) gravada em endodirect_global_state.
//
// Descadastro: link único por destinatário (token HMAC) + cabeçalhos
// List-Unsubscribe (botão nativo do Gmail/Outlook). Opt-outs ficam em
// payload.newsletter_unsub e são filtrados no envio.
//
// Variáveis de ambiente para o envio:
//   RESEND_API_KEY        — chave da API do Resend (sem ela, o envio é pulado)
//   NEWSLETTER_FROM       — remetente verificado, ex.: "Endodirect <newsletter@endodirect.com.br>"
//   NEWSLETTER_REPLYTO    — (opcional) e-mail de resposta
//   PUBLIC_BASE_URL       — (opcional) base do site, ex.: https://www.endodirect.com.br
//   NEWSLETTER_SECRET     — (opcional) segredo p/ assinar links; cai no service key se ausente
//   SUPABASE_SERVICE_ROLE_KEY — ler membros, gravar trava e opt-outs

const crypto = require('crypto');
const { formatPubDateBR } = require('./radar'); // data de publicação em dd/mm/aaaa
const { sendToAll, isConfigured } = require('./push');
const { pushQotd } = require('./push-qotd');
const { payloadDaResposta, confereParaGravar } = require('./estado-global');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';

function serviceKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY || '';
}
function serviceHeaders(key) {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' };
}
function publicBase() {
  return (process.env.PUBLIC_BASE_URL || 'https://www.endodirect.com.br').replace(/\/+$/, '');
}
function unsubSecret() {
  return process.env.NEWSLETTER_SECRET || serviceKey() || 'endodirect-newsletter';
}
function unsubToken(email) {
  return crypto.createHmac('sha256', unsubSecret()).update(String(email || '').trim().toLowerCase()).digest('hex').slice(0, 32);
}
function unsubUrl(email) {
  const e = encodeURIComponent(String(email || '').trim().toLowerCase());
  return `${publicBase()}/api/newsletter/unsubscribe?e=${e}&t=${unsubToken(email)}`;
}

function dateBR(d) {
  const dt = d || new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(dt.getUTCDate())}/${p(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`;
}
function todayISO() { return new Date().toISOString().slice(0, 10); }
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function chunk(arr, size) { const o = []; for (let i = 0; i < arr.length; i += size) o.push(arr.slice(i, i + size)); return o; }

// ── Priorização editorial da newsletter ───────────────────────────────────
// Prioridade (pedido do Rodolpho, 2026-07: "os artigos estão fracos; a prioridade
// é revisão, diretriz, consenso, metanálise"). Ordem:
// 1º) TIPO de estudo (força editorial) — revisão/diretriz/consenso > metanálise/
//     revisão sistemática > original/ensaio/coorte > relato de caso/experimental;
// 2º) FRESCOR (desempate dentro do mesmo tipo — o mais recente lidera);
// 3º) revista: NEJM → Lancet → Nature Reviews Endocrinology → JCEM → demais;
// 4º) data exata (mais novo primeiro).
// O anti-repetição (newsletter_recent, ~14 dias) evita que a MESMA revisão forte
// lidere todos os dias — a cada dia entra a melhor ainda não enviada.
function articleTypeTier(tipo) {
  // de-acentua p/ pegar "metanálise"/"revisão"/"sistemática" corretamente.
  const t = String(tipo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (t.indexOf('diretriz') >= 0 || t.indexOf('consenso') >= 0 || t.indexOf('revis') >= 0) return 0; // revisão (inclui sistemática) / diretriz / consenso
  if (t.indexOf('metanal') >= 0 || t.indexOf('meta-anal') >= 0 || t.indexOf('sistemat') >= 0 || t.indexOf('pooled') >= 0) return 1; // metanálise / rev. sistemática pura
  if (t.indexOf('relato de caso') >= 0 || t.indexOf('anima') >= 0 || t.indexOf('modelo') >= 0 || t.indexOf('pre-clinic') >= 0 || t.indexOf('in vitro') >= 0 || t.indexOf('murino') >= 0 || t.indexOf('suino') >= 0 || t.indexOf('ex vivo') >= 0 || t.indexOf('mecanistic') >= 0) return 3; // fracos p/ a newsletter (relato de caso / pré-clínico / animal)
  return 2; // demais primários (ensaio/coorte/transversal/observacional/farmacovigilância/...)
}
// Desempate por PERIÓDICO: NEJM > Lancet > Nature Reviews Endocrinology > JCEM > demais.
function journalRank(fonte) {
  const f = String(fonte || '').toLowerCase();
  if (f.indexOf('new england') >= 0 || f.indexOf('n engl j med') >= 0 || f.indexOf('nejm') >= 0) return 0;
  if (f.indexOf('lancet') >= 0) return 1;
  if (f.indexOf('nature reviews endocrin') >= 0 || f.indexOf('nat rev endocrinol') >= 0) return 2;
  if (f.indexOf('j clin endocrinol') >= 0 || f.indexOf('clinical endocrinology') >= 0 || f.indexOf('jcem') >= 0) return 3;
  return 4; // demais revistas de impacto
}
// Data de publicação do artigo em ms (epoch). Cobre os formatos que aparecem no
// radar/mural: "dd/mm/aaaa", "aaaa Mon dd", "Mon aaaa", "mm/aaaa", "aaaa". Sem
// data válida, cai para o instante em que o item entrou no mural (campo `at`).
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function artDateMs(a) {
  const s = String((a && (a.data || a.publicationDate)) || '').trim();
  let m;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
  if ((m = s.match(/^(\d{1,2})\/(\d{4})$/))) return Date.UTC(+m[2], +m[1] - 1, 1);
  if ((m = s.match(/^(\d{4})\s+([A-Za-z]{3})(?:\s+(\d{1,2}))?/))) { const mo = MONTHS[m[2].toLowerCase()]; if (mo != null) return Date.UTC(+m[1], mo, m[3] ? +m[3] : 1); }
  if ((m = s.match(/^([A-Za-z]{3})\s+(\d{4})$/))) { const mo = MONTHS[m[1].toLowerCase()]; if (mo != null) return Date.UTC(+m[2], mo, 1); }
  if ((m = s.match(/^(\d{4})$/))) return Date.UTC(+m[1], 0, 1);
  const t = Date.parse(s); if (Number.isFinite(t) && t) return t;
  return Number(a && a.at) || 0;
}
// Faixa de frescor (menor = mais novo) — critério PRINCIPAL da newsletter "do dia".
// Garante que o destaque seja recente, sem deixar uma diretriz/revisão de semanas
// atrás (que sempre teria tier de tipo melhor) liderar o e-mail todos os dias.
function freshnessBucket(a) {
  const ms = artDateMs(a); if (!ms) return 5;
  const days = Math.floor((Date.now() - ms) / 86400000);
  if (days < 0) return 1;   // data de issue adiantada (ex.: "07/2026"): recente, mas não acima do que saiu HOJE
  if (days <= 2) return 0;
  if (days <= 4) return 1;
  if (days <= 9) return 2;
  if (days <= 20) return 3;
  return 4;
}
function rankArticles(items) {
  return (Array.isArray(items) ? items : []).map((a, i) => ({ a, i })).sort((x, y) => {
    const ta = articleTypeTier(x.a.tipo), tb = articleTypeTier(y.a.tipo);
    if (ta !== tb) return ta - tb;                 // 1º) TIPO: revisão/diretriz/consenso > metanálise > original > fracos
    const fa = freshnessBucket(x.a), fb = freshnessBucket(y.a);
    if (fa !== fb) return fa - fb;                 // 2º) mais recente (desempate dentro do mesmo tipo)
    const ja = journalRank(x.a.fonte), jb = journalRank(y.a.fonte);
    if (ja !== jb) return ja - jb;                 // 3º) NEJM → Lancet → Nat Rev Endo → JCEM → demais
    const da = artDateMs(x.a), db = artDateMs(y.a);
    if (da !== db) return db - da;                 // 4º) data exata, mais novo primeiro
    return x.i - y.i;                              // estável
  }).map((o) => o.a);
}

async function loadPayload(key) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_global_state?id=eq.main&select=payload`, { headers: serviceHeaders(key) });
  return payloadDaResposta(r); // leitura que falhou LANÇA: nunca vira {} (incidente de 19/11/2026)
}
// Reserva/solta o dia da newsletter. Devolve true (reservei), false (outro já
// tinha) ou null (não deu para saber — RPC ausente ou rede fora).
async function callNewsletterLock(key, fn, dia) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { ...serviceHeaders(key), 'Content-Type': 'application/json' },
      body: JSON.stringify({ dia })
    });
    if (!r.ok) return null;
    const v = await r.json().catch(() => null);
    return v === true || v === false ? v : null;
  } catch (e) { return null; }
}
const claimNewsletterDay = (key, dia) => callNewsletterLock(key, 'endodirect_newsletter_claim', dia);
const releaseNewsletterDay = (key, dia) => callNewsletterLock(key, 'endodirect_newsletter_release', dia);
async function savePayload(key, payload) {
  confereParaGravar(payload);
  await fetch(`${SUPABASE_URL}/rest/v1/endodirect_global_state?on_conflict=id`, {
    method: 'POST',
    headers: { ...serviceHeaders(key), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: 'main', payload, updated_by: null, updated_at: new Date().toISOString() })
  });
}

// Registra um opt-out (chamado pelo endpoint /api/newsletter/unsubscribe).
async function addUnsubscribe(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e || e.indexOf('@') < 1) return false;
  const key = serviceKey();
  if (!key) return false;
  const payload = await loadPayload(key);
  const list = Array.isArray(payload.newsletter_unsub) ? payload.newsletter_unsub.slice() : [];
  if (list.indexOf(e) < 0) {
    list.push(e);
    payload.newsletter_unsub = list;
    await savePayload(key, payload);
  }
  return true;
}

// Contas que NÃO devem receber a newsletter de aluno (conta-mestre do dono que só
// administra). Override por NEWSLETTER_EXCLUDE (lista por vírgula).
const NEWSLETTER_EXCLUDE = new Set(
  (process.env.NEWSLETTER_EXCLUDE || 'endodirectmaster@gmail.com')
    .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
);
// Contas do PRÓPRIO domínio (aluno@, novonordisk@, memed.teste@ etc.) são internas ou de teste e não recebem a edição:
// saíam como "suppressed" no Resend. Pedido do professor (30/11/2026). Vale sempre, com ou sem NEWSLETTER_EXCLUDE.
const DOMINIO_INTERNO = '@endodirect.com.br';
function dominioInterno(email) { return String(email || '').trim().toLowerCase().endsWith(DOMINIO_INTERNO); }
// Lista os e-mails de todos os membros via Admin API do Supabase (paginado).
async function getMemberEmails(key) {
  const out = new Set();
  for (let page = 1; page <= 50; page++) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers: serviceHeaders(key) });
    if (!r.ok) break;
    const data = await r.json().catch(() => ({}));
    const users = Array.isArray(data.users) ? data.users : (Array.isArray(data) ? data : []);
    users.forEach((u) => { const e = (u && u.email || '').trim().toLowerCase(); if (e && e.indexOf('@') > 0 && !NEWSLETTER_EXCLUDE.has(e) && !dominioInterno(e)) out.add(e); });
    if (users.length < 200) break;
  }
  return [...out];
}

// Inscritos pelo formulário PÚBLICO das páginas de resumo — gente que nunca criou
// conta. É a razão de existir da newsletter como produto próprio: metade de quem
// se cadastra nunca abre o app, e quem chega pelo Google raramente quer criar
// conta na primeira visita. Falha aqui não derruba a edição: a lista de membros
// continua valendo.
async function getOptinEmails(key) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_newsletter_optin?select=email`, { headers: serviceHeaders(key) });
    if (!r.ok) { console.error('[newsletter] optin HTTP', r.status); return []; }
    const rows = await r.json().catch(() => []);
    return (Array.isArray(rows) ? rows : [])
      .map((x) => String((x && x.email) || '').trim().toLowerCase())
      .filter((e) => e.indexOf('@') > 0);
  } catch (e) { console.error('[newsletter] optin erro:', e && e.message); return []; }
}

// A "Questão do Dia" atual = a ÚLTIMA já postada (igual ao qotdTodays do app).
// null se nenhuma foi postada.
function currentQotd(payload) {
  const arr = Array.isArray(payload && payload.ig_stories) ? payload.ig_stories : [];
  const valid = arr.filter((x) => x && x.stem && x.options && (x.options.A || x.options.B) && x.answer);
  // A "do dia" = a ÚLTIMA já postada (igual ao app). Questões ainda na fila NÃO
  // vão para o aluno (nem no e-mail) antes de serem postadas.
  const posted = valid.filter((x) => x.status === 'posted');
  return posted.length ? posted[posted.length - 1] : null;
}
// Bloco da Questão do Dia no TOPO do e-mail: enunciado + alternativas (SEM gabarito)
// + botão para conferir a resposta na plataforma (funil → app).
// ⚠️ O botão leva a /#qotd/<id>: o app abre o arquivo da Questão do Dia já nesta
// questão (ver guardarLinkPainel no index.html). Até 10/10/2026 o botão levava à
// raiz do site, e o app abria no painel de sempre — relato de assinante em 06/10:
// "quando entra no link para ver a resposta na plataforma não cai nela".
function renderQotdBlock(q) {
  if (!q || !q.stem || !q.options) return '';
  const stem = (q.teem ? String(q.teem).trim() + ' ' : '') + String(q.stem || '').trim();
  const opts = ['A', 'B', 'C', 'D'].filter((L) => q.options[L]).map((L) =>
    `<div style="font-size:16px;color:#1f2937;line-height:1.55;padding:11px 14px;border:1px solid #e5e7eb;border-radius:10px;margin-bottom:8px"><b style="color:#2563eb;margin-right:6px">${L}</b>${esc(q.options[L])}</div>`
  ).join('');
  const id = /^[A-Za-z0-9_-]{1,80}$/.test(String(q.id || '')) ? String(q.id) : '';
  const cta = publicBase() + '/#qotd' + (id ? '/' + id : '');
  return `<tr><td class="pad" style="padding:8px 0 20px">
      <div style="font-size:13px;color:#b45309;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin-bottom:12px">🧠 Questão do Dia</div>
      <div class="art-body" style="font-size:17px;color:#1f2937;line-height:1.72;text-align:justify;margin-bottom:16px">${esc(stem)}</div>
      ${opts}
      <div style="margin-top:18px"><a href="${esc(cta)}" style="display:inline-block;background:#13294b;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px">Conferir a resposta na plataforma →</a></div>
    </td></tr>`;
}
function renderEmail(items, replyTo, unsub, qotd) {
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const n = items.length;
  const blocos = items.map((a, i) => {
    const isReview = articleTypeTier(a.tipo) === 0;
    const tipoBadge = a.tipo ? `<span style="display:inline-block;background:${isReview ? '#e6f6ef' : '#eef2ff'};color:${isReview ? '#0f7a52' : '#3730a3'};border-radius:999px;padding:5px 12px;font-size:13px;font-weight:700;margin:0 8px 8px 0">${esc(a.tipo)}</span>` : '';
    const subBadge = a.subespecialidade ? `<span style="display:inline-block;background:#f1f3f8;color:#475569;border-radius:999px;padding:5px 12px;font-size:13px;font-weight:600;margin:0 8px 8px 0">${esc(a.subespecialidade)}</span>` : '';
    return `<tr><td class="pad" style="padding:24px 0;border-top:2px solid #eef1f6">
      <div style="font-size:13px;color:#8a93a6;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:12px">Artigo ${i + 1} de ${n}${a.data ? ' · ' + esc(formatPubDateBR(a.data)) : ''}</div>
      <div style="margin-bottom:10px">${tipoBadge}${subBadge}</div>
      <a class="art-title" href="${esc(a.link)}" style="font-size:23px;font-weight:800;color:#13294b;text-decoration:none;line-height:1.4;display:block">${esc(a.titulo_pt || a.titulo)}</a>
      ${a.titulo_pt && a.titulo_pt !== a.titulo ? `<div style="font-size:14px;color:#8a93a6;line-height:1.45;margin-top:4px">${esc(a.titulo)}</div>` : ''}
      <div style="font-size:15px;color:#2563eb;font-weight:700;margin:8px 0 14px">${esc(a.fonte)}</div>
      <div class="art-body" style="font-size:17px;color:#1f2937;line-height:1.72;text-align:justify">${esc(a.resumo)}</div>
      ${a.porque ? `<div class="art-body" style="margin-top:16px;background:#f4f7fc;border-left:4px solid #2563eb;border-radius:10px;padding:14px 16px;font-size:16px;color:#374151;line-height:1.65;text-align:justify"><b style="color:#13294b">Na prática:</b> ${esc(a.porque)}</div>` : ''}
      <div style="margin-top:18px"><a href="${esc(a.link)}" style="display:inline-block;background:#2563eb;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px">Ler o artigo →</a></div>
    </td></tr>`;
  }).join('');
  const logo = publicBase() + '/Icone%20-%20MD%202.png';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    body{margin:0;padding:0;background:#ffffff;}
    img{border:0;}
    a{text-decoration:none;}
    @media only screen and (max-width:600px){
      .pad{padding-left:18px !important;padding-right:18px !important;}
      .hpad{padding-left:18px !important;padding-right:18px !important;}
      .art-title{font-size:21px !important;}
      .art-body{font-size:16px !important;}
      .brand{font-size:23px !important;}
    }
  </style></head>
  <body style="margin:0;padding:0;background:#ffffff;font-family:${FONT}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#ffffff">
    <tr><td class="hpad" style="background:#13294b;padding:26px 36px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle;padding-right:14px"><img src="${logo}" width="44" height="44" alt="Endodirect" style="display:block;width:44px;height:44px"></td>
        <td style="vertical-align:middle">
          <div class="brand" style="color:#ffffff;font-size:27px;font-weight:800;letter-spacing:.2px;font-family:${FONT}">Endodirect</div>
          <div style="color:#b9c6dc;font-size:15px;margin-top:4px;font-family:${FONT}">${qotd ? 'Questão do Dia + os 3 artigos mais relevantes' : 'Os artigos mais relevantes do dia'} · ${dateBR()}</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td class="pad" style="padding:6px 36px 28px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${qotd ? renderQotdBlock(qotd) : ''}${blocos}</table>
    </td></tr>
    <tr><td class="pad" style="padding:22px 36px;background:#f7f9fc;border-top:1px solid #e5e7eb">
      <div style="font-size:14px;color:#6b7280;line-height:1.65;font-family:${FONT}">Seleção do radar Endodirect entre as principais revistas de endocrinologia. Conteúdo educacional — confira sempre a fonte original.</div>
      <div style="font-size:13px;color:#9ca3af;margin-top:10px;font-family:${FONT}">Você recebe este e-mail por ser membro do Endodirect. <a href="${esc(unsub)}" style="color:#6b7280;text-decoration:underline">Cancelar inscrição</a>.</div>
    </td></tr>
  </table></body></html>`;
}

// itemsFor: função (email) => [artigos] — permite personalizar por destinatário
// (subespecialidades de interesse). Aceita também um array fixo (mesmos itens p/ todos).
async function sendViaResend(apiKey, from, replyTo, subject, recipients, itemsFor, qotd) {
  const resolve = (typeof itemsFor === 'function') ? itemsFor : (() => itemsFor || []);
  // Assunto e Questão do Dia podem variar por destinatário (filtro de subespecialidades do perfil, 19/11/2026).
  const assuntoDe = (typeof subject === 'function') ? subject : (() => subject);
  const qotdDe = (typeof qotd === 'function') ? qotd : (() => qotd);
  let sent = 0;
  for (const part of chunk(recipients, 100)) {
    const batch = part.map((to) => {
      const u = unsubUrl(to);
      const m = {
        from, to: [to], subject: assuntoDe(to),
        html: renderEmail(resolve(to), replyTo, u, qotdDe(to)),
        headers: {
          'List-Unsubscribe': `<${u}>` + (replyTo ? `, <mailto:${replyTo}?subject=unsubscribe>` : ''),
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
        }
      };
      if (replyTo) m.reply_to = replyTo;
      return m;
    });
    const r = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(batch)
    });
    if (r.ok) sent += part.length;
    else { const t = await r.text().catch(() => ''); console.error('[newsletter] Resend HTTP', r.status, t.slice(0, 300)); }
  }
  return sent;
}

// Envia a newsletter do dia. Fail-safe: qualquer pré-condição ausente => pula.
// Quem recebe a edição de hoje: membros (Supabase) + lista manual
// (payload.newsletter_extra) + inscritos pelo formulário público, deduplicados.
//
// ⚠️ O OPT-OUT É A ÚLTIMA PALAVRA, e vale para os três conjuntos. Quem se
// descadastrou não volta por ter aparecido numa lista nova — inclusive porque um
// campo público pode ser preenchido por qualquer um, com o endereço de qualquer um.
// Função separada e pura de propósito: é a regra que, se quebrar, manda e-mail
// para quem pediu para não receber, e isso não dá erro em lugar nenhum.
function destinatarios({ membros, extra, optin, unsub, excluir }) {
  const limpa = (a) => (Array.isArray(a) ? a : [])
    .map((e) => String(e || '').trim().toLowerCase())
    .filter((e) => e.indexOf('@') > 0);
  const fora = new Set(limpa(unsub));
  const bloq = excluir || NEWSLETTER_EXCLUDE;
  const todos = new Set([...limpa(membros), ...limpa(extra), ...limpa(optin)]);
  return [...todos].filter((e) => !fora.has(e) && !bloq.has(e) && !dominioInterno(e));
}

async function sendDailyNewsletter(topArticles) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.log('[newsletter] RESEND_API_KEY ausente — envio pulado.'); return { sent: false, reason: 'no_api_key' }; }
  const key = serviceKey();
  if (!key) { console.log('[newsletter] service key ausente — pulado.'); return { sent: false, reason: 'no_service_key' }; }

  const payload = await loadPayload(key);
  const today = todayISO();
  if (payload.newsletter_sent === today) { console.log('[newsletter] já enviada hoje — pulado.'); return { sent: false, reason: 'already_sent' }; }

  // ⚠️ RESERVA O DIA ANTES DE ENVIAR (claim-first).
  //
  // A checagem acima sozinha não protege: ela lê a trava no INÍCIO e o código só
  // a gravava DEPOIS do envio, que leva vários segundos (um POST à Resend por
  // destinatário). Dois disparos concorrentes — cron atrasado + reprocesso, ou
  // dois runs do mesmo cron — liam ambos "ainda não enviada" e mandavam a edição
  // DUAS VEZES para a lista inteira.
  //
  // A RPC faz `update … where newsletter_sent <> dia` numa instrução: em READ
  // COMMITTED a segunda transação bloqueia, reavalia o predicado sobre a versão
  // nova e casa zero linhas. Exatamente um chamador recebe `true`.
  const claim = await claimNewsletterDay(key, today);
  if (claim === false) { console.log('[newsletter] outro processo reservou o dia — pulado.'); return { sent: false, reason: 'already_sent' }; }
  // `null` = RPC indisponível (deploy anterior à migração, rede fora). Segue com
  // a checagem antiga: entre não enviar e correr um risco raro de duplicata, o
  // comportamento de antes é o menos ruim.
  if (claim === null) console.log('[newsletter] claim indisponível — seguindo com a trava antiga.');

  // Candidatos: os 3 do radar (do dia) + o pool recente do mural, deduplicados.
  // Em seguida ordenamos pela priorização editorial (revisões → ensaios/originais;
  // NEJM → Lancet → demais) e pegamos os 3 primeiros — assim uma revisão de alto
  // impacto pode ser destacada mesmo que não esteja entre os 3 de maior score.
  // Só artigo com resumo pronto: com o resumo pela API desligado (RADAR_PELA_API, 30/11/2026) o item do dia entra com o
  // texto de reserva ("Artigo recente sobre…") e `aiSummary: false` até a tarefa do Claude Code o preencher; ele vai
  // numa edição seguinte, pela ordem de sempre (tipo, frescor, revista); o newsletter_recent impede repetir.
  let items = Array.isArray(topArticles) ? topArticles.filter((a) => a && a.titulo && a.resumo && a.aiSummary !== false) : [];
  const seenCand = new Set(items.map((a) => a.link || a.titulo));
  muralItems(payload).forEach((a) => { if (a && a.titulo && a.resumo) { const k = a.link || a.titulo; if (!seenCand.has(k)) { seenCand.add(k); items.push(a); } } });
  items = rankArticles(items);
  if (items.length < 3) { console.log('[newsletter] menos de 3 artigos disponíveis — pulado.'); return { sent: false, reason: 'few_articles' }; }

  // Evita repetir a newsletter de ontem: prefere artigos que NÃO foram enviados
  // nos últimos ~14 dias. Se sobrar menos de 3 "frescos", completa com os já
  // enviados (melhor repetir do que mandar menos de 3).
  const RECENT_DAYS = 14;
  const recentCut = Date.now() - RECENT_DAYS * 86400000;
  const recentSent = new Set(
    (Array.isArray(payload.newsletter_recent) ? payload.newsletter_recent : [])
      .filter((x) => x && (Number(x.at) || 0) >= recentCut)
      .map((x) => x.link || x.titulo).filter(Boolean)
  );
  const itemKey = (a) => a.link || a.titulo;
  function pickFresh(ranked, n) {
    const fresh = ranked.filter((a) => !recentSent.has(itemKey(a)));
    const rest = ranked.filter((a) => recentSent.has(itemKey(a)));
    return fresh.concat(rest).slice(0, n);
  }

  const recipients = destinatarios({
    membros: await getMemberEmails(key),
    extra: payload.newsletter_extra,
    optin: await getOptinEmails(key),
    unsub: payload.newsletter_unsub,
  });
  if (!recipients.length) { console.log('[newsletter] sem destinatários (após opt-outs) — pulado.'); return { sent: false, reason: 'no_recipients' }; }

  const from = process.env.NEWSLETTER_FROM || 'Endodirect <newsletter@endodirect.com.br>';
  const replyTo = process.env.NEWSLETTER_REPLYTO || '';
  const top3 = pickFresh(items, 3);
  let qotd = currentQotd(payload);
  // Não repetir a MESMA Questão do Dia da newsletter anterior. Ex.: a questão de hoje
  // ainda não foi postada → currentQotd devolve a de ontem (a última postada). Se for a
  // mesma já destacada, omite o bloco (melhor não ter QdD do que repetir a de ontem).
  if (qotd && qotd.id && qotd.id === payload.newsletter_qotd_id) { console.log('[newsletter] QdD igual à da última edição — bloco omitido p/ não repetir.'); qotd = null; }
  // Filtro do aluno (perfil → "Questão do Dia: subespecialidades", 19/11/2026): quem desmarcou a subespecialidade da
  // questão de hoje recebe o e-mail só com os artigos, e a notificação não vai para os aparelhos dele.
  const qfora = qotd ? await getQotdFora(key) : { porEmail: {}, porUsuario: {} };
  const querQotd = (email) => !!qotd && !qotdExcluida(qfora.porEmail[String(email || '').toLowerCase()], qotd);
  const subject = (email) => querQotd(email) ? `Endodirect — Questão do Dia + 3 artigos (${dateBR()})` : `Endodirect — 3 artigos do dia (${dateBR()})`;

  // Personalização por subespecialidade: cada aluno recebe os 3 artigos dos seus
  // temas de interesse (se não escolheu nenhum, recebe os 3 gerais do dia).
  const pool = rankArticles(muralItems(payload).filter((a) => a && a.titulo && a.resumo));
  const prefs = await getMemberPrefs(key);
  function itemsFor(email) {
    const subs = prefs[email];
    if (!Array.isArray(subs) || !subs.length) return top3;
    const want = new Set(subs);
    let sel = pickFresh(pool.filter((a) => want.has(a.subespecialidade)), 3);
    if (sel.length < 3) {
      const seen = new Set(sel.map(itemKey));
      sel = sel.concat(pickFresh(pool.filter((a) => !seen.has(itemKey(a))), 3 - sel.length));
    }
    return sel.length ? sel : top3;
  }
  const sent = await sendViaResend(apiKey, from, replyTo, subject, recipients, itemsFor, (email) => (querQotd(email) ? qotd : null));

  // ⚠️ SOLTA A RESERVA SE NÃO SAIU NADA. Reservar antes evita a duplicata, mas
  // criaria um risco novo: uma indisponibilidade da Resend queimaria o dia — a
  // trava ficaria gravada e a edição não sairia nem no reprocesso. Zero entregues
  // é o único caso em que soltar é seguro (se um único e-mail saiu, reenviar a
  // edição inteira duplicaria para esse destinatário).
  if (claim === true && sent === 0) {
    await releaseNewsletterDay(key, today);
    console.error('[newsletter] nenhum destinatário recebeu — reserva do dia devolvida.');
    return { sent: false, reason: 'delivery_failed', recipients: recipients.length, delivered: 0 };
  }

  // Questão do Dia também no CELULAR (15/10/2026): o toque na notificação abre o
  // app instalado já na questão — no iPhone, o botão do e-mail abre no Safari, e
  // a Apple só desvia link para aplicativo da App Store. Sai só quando o e-mail do
  // dia levou questão nova; o `newsletter_qotd_id` gravado abaixo vale como "já
  // avisada" (nenhuma chave nova no payload). Falha aqui não derruba a edição.
  let pushQdd = { sent: false, motivo: 'sem questão nova no e-mail' };
  if (qotd) {
    const excluirUsuarios = usuariosSemQotd(qfora, qotd);
    try { pushQdd = await pushQotd({ qotd, enviar: (m) => sendToAll(m, { excluirUsuarios }), configurado: isConfigured, base: publicBase() }); }
    catch (e) { pushQdd = { sent: false, motivo: 'erro: ' + ((e && e.message) || e) }; }
    console.log('[newsletter] push da Questão do Dia: ' + (pushQdd.sent ? 'enviado a ' + ((pushQdd.push && pushQdd.push.sent) || 0) + ' aparelho(s)' : 'não enviado (' + pushQdd.motivo + ')'));
  }

  // Relê o estado MAIS RECENTE antes de gravar a trava de idempotência. O envio
  // acima leva vários segundos; nesse intervalo o radar (cron/refresh) ou o
  // admin podem ter gravado. Como savePayload reescreve o payload INTEIRO, usar
  // o snapshot antigo (lido lá em cima) reverteria radar_avisos/adm_avisos. Aqui
  // só tocamos as duas chaves de newsletter sobre o estado fresco.
  let toSave = payload;
  try { toSave = await loadPayload(key); } catch (e) { toSave = payload; }
  toSave.newsletter_sent = today;
  toSave.newsletter = { date: today, items: top3 };
  if (qotd && qotd.id) toSave.newsletter_qotd_id = qotd.id; // lembra a QdD destacada → não repete na próxima
  // Histórico p/ não repetir nos próximos dias (mantém últimos ~14 dias, cap 60).
  const nowMs = Date.now();
  const keepRecent = (Array.isArray(toSave.newsletter_recent) ? toSave.newsletter_recent : []).filter((x) => x && (Number(x.at) || 0) >= recentCut);
  top3.forEach((a) => keepRecent.push({ link: a.link || a.titulo, titulo: a.titulo, at: nowMs }));
  toSave.newsletter_recent = keepRecent.slice(-60);
  try { await savePayload(key, toSave); } catch (e) { console.error('[newsletter] falha ao gravar trava', e && e.message); }
  console.log(`[newsletter] enviada para ${sent}/${recipients.length} destinatários.`);
  return { sent: true, recipients: recipients.length, delivered: sent, pushQotd: pushQdd };
}

// ── Teste: envia uma prévia só para um endereço, usando os artigos atuais do
// mural (sem rodar o radar, sem trava de idempotência). Para validar formato,
// remetente e link de descadastro antes do envio em massa.
// ⚠️ A REGEX DO `porque` CONHECE OS DOIS RÓTULOS, e isto não é zelo excessivo:
// em 02/08/2026 o rótulo virou "Na prática:" (lib/radar.js) e esta função ficou
// conhecendo só o antigo. A caixa azul "Por que importa" saiu do e-mail SEM
// ERRO NENHUM — `porque` virava string vazia e o template pula o bloco quando
// ela é falsy. A newsletter daquele dia foi enviada com a caixa em 1 de 3
// artigos, e só apareceu porque o professor perguntou de outra coisa.
// Item que escape de uma migração futura continua com o texto antigo para
// sempre; conhecer os dois não custa nada. Mesma decisão de
// MURAL_ROTULOS_COBERTOS_PELA_DISCUSSAO no index.html.
const RE_PORQUE = /💡\s*(?:Na prática|Por que importa[^:]*)\s*:\s*([\s\S]*?)(?:\n\s*[⚠🔗]|$)/;
function extractFromTexto(texto) {
  const t = String(texto || '');
  const grab = (re) => { const m = t.match(re); return m ? m[1].trim() : ''; };
  return {
    resumo: grab(/📝\s*Resumo:\s*([\s\S]*?)(?:\n\s*[💡⚠🔗]|$)/),
    porque: grab(RE_PORQUE)
  };
}
// Todos os artigos do mural (não-breaking) mapeados para o formato do e-mail.
function muralItems(payload) {
  const list = Array.isArray(payload.radar_avisos) ? payload.radar_avisos : [];
  // `aiSummary: false` = texto de reserva, sem resumo pronto (ver sendDailyNewsletter): fica fora do e-mail.
  return list.filter((a) => a && a.breaking !== true && a.titulo && a.aiSummary !== false).map((a) => {
    const ex = extractFromTexto(a.texto);
    return {
      titulo: a.titulo,
      // Título em português gerado pelo radar (11/10/2026); vazio nos itens antigos.
      titulo_pt: String(a.titulo_pt || '').trim(),
      resumo: ex.resumo || String(a.texto || '').replace(/\n/g, ' ').slice(0, 300),
      // ⚠️ O CAMPO ESTRUTURADO VEM PRIMEIRO. `runRadar` grava `porque` no item
      // (lib/radar.js) além de montar o `texto` — e o campo não tem rótulo
      // nenhum dentro. Ler dele tira a newsletter da dependência de como o
      // rótulo está escrito no dia, que é exatamente o que a quebrou em 02/08.
      // A regex vira reserva, para item antigo anterior ao campo.
      porque: String(a.porque || '').trim() || ex.porque,
      fonte: a.fonte || '',
      tipo: a.studyType || '',
      subespecialidade: a.subespecialidade || '',
      data: a.publicationDate || '',
      link: a.link || ''
    };
  });
}
function topFromMural(payload) { return rankArticles(muralItems(payload)).slice(0, 3); }

// Subespecialidades em que cada aluno NÃO quer a Questão do Dia (perfil → user_profile.qotdSubsFora), por e-mail e
// por conta. Falha na leitura = ninguém de fora (melhor mandar a questão do que deixar todos sem ela).
async function getQotdFora(key) {
  const porEmail = {}, porUsuario = {};
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_app_state?select=user_id,email,fora:payload->user_profile->qotdSubsFora`, { headers: serviceHeaders(key) });
    if (r.ok) {
      const rows = await r.json().catch(() => []);
      (Array.isArray(rows) ? rows : []).forEach((row) => {
        const fora = row && Array.isArray(row.fora) ? row.fora.filter((s) => typeof s === 'string' && s) : [];
        if (!fora.length) return;
        const e = String((row && row.email) || '').trim().toLowerCase();
        if (e) porEmail[e] = fora;
        if (row.user_id) porUsuario[row.user_id] = fora;
      });
    }
  } catch (e) { /* sem filtro => todos recebem */ }
  return { porEmail, porUsuario };
}
// A questão fica de fora para quem desmarcou a subespecialidade dela. Questão sem subespecialidade vai para todos.
function qotdExcluida(fora, qotd) { return !!(qotd && qotd.sub && Array.isArray(fora) && fora.indexOf(qotd.sub) >= 0); }
function usuariosSemQotd(qfora, qotd) {
  const s = new Set();
  Object.keys((qfora && qfora.porUsuario) || {}).forEach((id) => { if (qotdExcluida(qfora.porUsuario[id], qotd)) s.add(id); });
  return s;
}
// Mapa email -> subespecialidades de interesse, lido do app_state de cada aluno.
async function getMemberPrefs(key) {
  const map = {};
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_app_state?select=email,subs:payload->user_profile->newsletterSubs`, { headers: serviceHeaders(key) });
    if (r.ok) {
      const rows = await r.json().catch(() => []);
      rows.forEach((row) => {
        const e = String((row && row.email) || '').trim().toLowerCase();
        const subs = row && row.subs;
        if (e && Array.isArray(subs) && subs.length) map[e] = subs;
      });
    }
  } catch (e) { /* sem prefs => todos recebem tudo */ }
  return map;
}
async function sendTestNewsletter(toEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false, reason: 'no_api_key' };
  const to = String(toEmail || '').trim().toLowerCase();
  if (!to || to.indexOf('@') < 1) return { sent: false, reason: 'bad_email' };
  const key = serviceKey();
  if (!key) return { sent: false, reason: 'no_service_key' };
  const payload = await loadPayload(key);
  const items = topFromMural(payload);
  if (!items.length) return { sent: false, reason: 'no_articles' };
  const from = process.env.NEWSLETTER_FROM || 'Endodirect <newsletter@endodirect.com.br>';
  const replyTo = process.env.NEWSLETTER_REPLYTO || '';
  const qotd = currentQotd(payload);
  const subject = `[TESTE] Endodirect — ${qotd ? 'Questão do Dia + 3 artigos' : '3 artigos do dia'} (${dateBR()})`;
  const sent = await sendViaResend(apiKey, from, replyTo, subject, [to], items.slice(0, 3), qotd);
  return { sent: sent > 0, to, articles: items.length };
}

module.exports = { sendDailyNewsletter, dominioInterno, addUnsubscribe, unsubToken, sendTestNewsletter, getOptinEmails, destinatarios, currentQotd, renderQotdBlock, renderEmail, muralItems, loadPayload, serviceKey, getQotdFora, qotdExcluida, usuariosSemQotd };
