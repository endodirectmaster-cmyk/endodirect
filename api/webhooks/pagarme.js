// Endodirect — Webhook do pagar.me (Fase 2 — ESQUELETO)
// =====================================================================
// O que faz: recebe os eventos de pagamento do pagar.me e libera/revoga
// o acesso do aluno automaticamente, gravando em public.endodirect_acessos
// (Etapa 1) com o ESCOPO correto: 'plano' (assinatura) ou 'curso:<slug>'
// (curso avulso). No pagamento confirmado, cria a conta do aluno
// (Supabase Auth, ja confirmada), ativa o acesso e dispara o e-mail
// para o aluno definir a senha.
//
// ESCOPO (importante): para cursos avulsos, configure metadata.scope no
// link/produto do pagar.me, ex.: { "scope": "curso:endoteem" }. Assinaturas
// sao detectadas automaticamente como 'plano'. Sem metadata.scope, ha uma
// heuristica pelo nome do item; se nada casar, o evento e ignorado (nao
// libera acesso errado).
//
// Endpoint (apos deploy): https://SEU-DOMINIO/api/webhooks/pagarme
//
// VARIAVEIS DE AMBIENTE (configurar na Vercel quando for ativar):
//   SUPABASE_URL                  (ja existe)
//   SUPABASE_SERVICE_ROLE_KEY     (ja existe — usado pelo cron)
//   PAGARME_WEBHOOK_BASIC_USER    (recomendado) usuario do Basic Auth da URL do webhook
//   PAGARME_WEBHOOK_BASIC_PASS    (recomendado) senha do Basic Auth da URL do webhook
//   PAGARME_WEBHOOK_SECRET        (alternativa) segredo p/ validar assinatura HMAC
//   ENDODIRECT_AVULSO_DIAS        (opcional, padrao 365) dias de acesso no pagamento avulso
//
// SETUP no painel do pagar.me (Fase 2):
//   1. Crie os planos (assinatura mensal/anual) e/ou produto avulso.
//   2. Configure o webhook apontando para /api/webhooks/pagarme, de
//      preferencia com Basic Auth (usuario:senha) — os mesmos valores das
//      variaveis acima — para que so o pagar.me consiga chamar o endpoint.
//   3. Inscreva os eventos: order.paid, charge.paid, subscription.charged,
//      charge.refunded, charge.chargedback, subscription.canceled,
//      charge.payment_failed.
//
// IMPORTANTE: os nomes exatos de alguns campos do payload do pagar.me (v5)
// devem ser conferidos na documentacao oficial — os pontos marcados com
// "TODO(pagarme)" abaixo concentram isso. O esqueleto ja extrai os campos
// mais comuns de forma defensiva.
// =====================================================================

const crypto = require('crypto');

// Oferta de Sócio-fundador: usamos o código do cupom + o plano-alvo para
// marcar ":fundador" no acesso liberado por PIX/boleto (o cartão já marca em
// api/checkout/order.js). Sem isso, lib/founder.js não contaria essas vagas.
const { FOUNDER_COUPON, FOUNDER_PLAN } = require('../../lib/founder');
// Cupom de parceiro: a venda paga (inclusive PIX/boleto) entra na conta da
// comissão; estorno/contestação tira. Ver lib/cupom-parceiro.js.
const CUPOM = require('../../lib/cupom-parceiro');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;
const WEBHOOK_SECRET = process.env.PAGARME_WEBHOOK_SECRET || '';
const BASIC_USER = (process.env.PAGARME_WEBHOOK_BASIC_USER || '').trim();
const BASIC_PASS = (process.env.PAGARME_WEBHOOK_BASIC_PASS || '').trim();
const AVULSO_DIAS = Number(process.env.ENDODIRECT_AVULSO_DIAS || 365);

const PAID_EVENTS = ['order.paid', 'charge.paid', 'subscription.charged', 'invoice.paid'];
// 🧨 CANCELAR A ASSINATURA NÃO CORTA O PERÍODO JÁ PAGO (07/12/2026). Uma aluna pediu o cancelamento da mensal três
// dias depois da cobrança do ciclo. O cancelamento da assinatura estava junto do estorno em REVOKE_EVENTS: o acesso
// virava 'canceled' na hora e ela perderia o plano 28 dias antes do fim do período que já tinha pago — o contrário
// do que a plataforma promete nas perguntas frequentes ("a assinatura mensal pode ser cancelada a qualquer momento;
// o acesso vale até o fim do período já pago, sem renovação no ciclo seguinte") e no cartão da conta. Agora o
// cancelamento da assinatura desliga na hora só o acesso SEM data de fim ou com a data já vencida; com data no
// futuro a linha continua ativa e expira sozinha (endodirect_acessos_ativos() exige expires_at > now()), e a
// renovação não acontece porque quem cobra é o pagar.me. Estorno e contestação seguem cortando na hora: ali o
// dinheiro voltou — e só ali a venda sai da comissão do cupom.
const CANCEL_ASSINATURA_EVENTS = ['subscription.canceled', 'subscription.cancelled'];
const REVOKE_EVENTS = ['charge.refunded', 'charge.chargedback'];
const PASTDUE_EVENTS = ['charge.payment_failed', 'invoice.payment_failed'];

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a.length || a.length !== b.length) return false;
  try { return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch (e) { return false; }
}

// Normaliza credenciais do Basic Auth: mantém SÓ caracteres ASCII visíveis
// (0x21 '!' a 0x7E '~') e descarta QUALQUER outra coisa — espaço, tab, quebra,
// no-break space, zero-width, BOM e qualquer variante de espaço/char invisível
// Unicode, esteja onde estiver. O painel do pagar.me às vezes guarda um char
// invisível "grudado" na senha (vindo de copiar/colar) que nunca aparece na
// tela e derrubava o Basic Auth com 401. Como o usuário/senha do webhook são
// ASCII puro, isso resolve sem afetar o segredo de verdade.
function normCred(s) {
  return String(s || '').replace(/[^!-~]/g, '');
}

// Retorna true (ok), false (invalido) ou null (nenhuma credencial configurada = modo esqueleto)
function verifyAuth(req, raw) {
  if (BASIC_USER || BASIC_PASS) {
    const got = req.headers.authorization || '';
    let recvUser = '', recvPass = '';
    try {
      const dec = Buffer.from(String(got).replace(/^Basic\s+/i, ''), 'base64').toString('utf8');
      const i = dec.indexOf(':');
      recvUser = normCred(i >= 0 ? dec.slice(0, i) : dec);
      recvPass = normCred(i >= 0 ? dec.slice(i + 1) : '');
    } catch (e) {}
    const expUser = normCred(BASIC_USER), expPass = normCred(BASIC_PASS);
    return !!got && safeEqual(recvUser, expUser) && safeEqual(recvPass, expPass);
  }
  if (WEBHOOK_SECRET) {
    const sig = req.headers['x-hub-signature'] || req.headers['x-pagarme-signature'] || req.headers['x-signature'] || '';
    const hex = crypto.createHmac('sha256', WEBHOOK_SECRET).update(raw).digest('hex');
    return safeEqual(sig, hex) || safeEqual(sig, 'sha256=' + hex);
  }
  return null;
}

// ---- Supabase (service role — ignora RLS) ----
function sbHeaders() {
  return { apikey: SERVICE_ROLE, Authorization: 'Bearer ' + SERVICE_ROLE, 'Content-Type': 'application/json', Accept: 'application/json' };
}

async function findUserByEmail(email) {
  email = String(email || '').toLowerCase();
  // GoTrue admin não filtra por ?email de forma confiável (costuma devolver a 1ª
  // página de TODOS os usuários). Paginamos e casamos o e-mail EXATO; NUNCA caímos
  // em list[0] — isso provisionaria/recuperaria a conta ERRADA além de 50 usuários.
  for (let page = 1; page <= 50; page++) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers: sbHeaders() });
    if (!r.ok) return null;
    const d = await r.json().catch(() => ({}));
    const list = Array.isArray(d) ? d : (d.users || []);
    if (!list.length) break;
    const hit = list.find((u) => String(u.email || '').toLowerCase() === email);
    if (hit) return hit;
    if (list.length < 200) break;
  }
  return null;
}

async function ensureUser(email, name) {
  // Cria a conta ja confirmada (pay-first). Se ja existir, busca.
  const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: sbHeaders(),
    body: JSON.stringify({ email: email, email_confirm: true, user_metadata: name ? { nome: name } : {} })
  });
  if (r.ok) return r.json();
  const found = await findUserByEmail(email);
  if (found) return found;
  const detail = await r.text().catch(() => '');
  throw new Error(`Falha ao criar/buscar usuario (${r.status})${detail ? ': ' + detail.slice(0, 200) : ''}`);
}

async function sendSetPasswordEmail(email) {
  // Gera link de definicao de senha; o e-mail so e enviado se houver SMTP configurado no Supabase.
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
      method: 'POST', headers: sbHeaders(),
      body: JSON.stringify({ type: 'recovery', email: email })
    });
  } catch (e) { /* best-effort */ }
}

async function patchById(id, row) {
  const up = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_acessos?id=eq.${id}`, {
    method: 'PATCH', headers: { ...sbHeaders(), Prefer: 'return=minimal' }, body: JSON.stringify(row)
  });
  if (!up.ok) throw new Error(`PATCH acesso ${up.status}: ${(await up.text().catch(() => '')).slice(0, 200)}`);
}

async function findAcessoId(email, scope) {
  const q = `${SUPABASE_URL}/rest/v1/endodirect_acessos?email=eq.${encodeURIComponent(email)}&scope=eq.${encodeURIComponent(scope)}&select=id`;
  const r = await fetch(q, { headers: sbHeaders() });
  const rows = r.ok ? await r.json().catch(() => []) : [];
  return rows && rows[0] ? rows[0].id : null;
}

async function upsertAcesso(row) {
  // Idempotente e a prova de corrida: order.paid e charge.paid chegam quase juntos.
  const existingId = await findAcessoId(row.email, row.scope);
  if (existingId) return patchById(existingId, row);
  const ins = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_acessos`, {
    method: 'POST', headers: { ...sbHeaders(), Prefer: 'return=minimal' }, body: JSON.stringify(row)
  });
  if (ins.ok) return;
  // Conflito (a outra requisicao inseriu primeiro): busca de novo e atualiza.
  if (ins.status === 409 || ins.status === 422) {
    const again = await findAcessoId(row.email, row.scope);
    if (again) return patchById(again, row);
  }
  throw new Error(`POST acesso ${ins.status}: ${(await ins.text().catch(() => '')).slice(0, 200)}`);
}

// Estorno, contestação, cancelamento e falha de pagamento valem SÓ para o
// acesso que veio deste pedido ou desta assinatura (14/10/2026). Antes, a
// mudança ia por e-mail + escopo (ou para todos os acessos do e-mail): com
// duas compras do mesmo plano numa linha só, estornar a duplicada cancelava o
// acesso pago pela outra; uma tentativa de compra recusada deixava em atraso
// um plano já pago; e cortesia manual caía junto. Acesso manual ou interno
// não tem pedido do pagar.me, então nunca é tocado. Evento sem pedido nem
// assinatura identificável não muda nada e fica no log para conferência: um
// estorno sem efeito no acesso se corrige à mão; um aluno pago sem acesso, não.
async function acessosDoEvento(info) {
  const filtros = [];
  if (info.orderId) filtros.push(`provider_order_id=eq.${encodeURIComponent(info.orderId)}`);
  if (info.subscriptionId) filtros.push(`provider_subscription_id=eq.${encodeURIComponent(info.subscriptionId)}`);
  const vistos = {};
  const linhas = [];
  for (const filtro of filtros) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_acessos?${filtro}&select=id,scope,status,expires_at,notes`, { headers: sbHeaders() });
    // Falha ao ler o banco vira 500: o pagar.me reenvia o evento depois.
    if (!r.ok) throw new Error(`GET acessos ${r.status}`);
    const rows = await r.json();
    if (!Array.isArray(rows)) throw new Error('GET acessos: resposta inesperada');
    for (const row of rows) {
      if (row && row.id && !vistos[row.id]) { vistos[row.id] = true; linhas.push(row); }
    }
  }
  return linhas;
}

// Marca na linha o dia em que a assinatura foi cancelada, sem repetir se o pagar.me reenviar o evento.
// A nota é informativa (o `notes` guarda o plano, e `lib/founder.js` procura ':fundador' nele).
function notaCancelamento(notes) {
  const atual = String(notes || '').trim();
  if (atual.indexOf('assinatura cancelada em ') >= 0) return atual;
  const marca = 'assinatura cancelada em ' + new Date().toISOString().slice(0, 10);
  return atual ? atual + ' · ' + marca : marca;
}

// Cancelamento da assinatura: quem já pagou o ciclo fica até o fim dele.
async function cancelarRenovacao(info, agoraMs) {
  const linhas = await acessosDoEvento(info);
  const agora = typeof agoraMs === 'number' ? agoraMs : Date.now();
  const mantidos = [], cortados = [];
  for (const row of linhas) {
    const fim = row.expires_at ? Date.parse(row.expires_at) : NaN;
    const quando = new Date().toISOString();
    if (row.expires_at && !isNaN(fim) && fim > agora) {
      await patchById(row.id, { notes: notaCancelamento(row.notes), updated_at: quando });
      mantidos.push(row);
    } else {
      await patchById(row.id, { status: 'canceled', notes: notaCancelamento(row.notes), updated_at: quando });
      cortados.push(row);
    }
  }
  if (!linhas.length) {
    console.warn('[webhook] nenhum acesso ligado ao cancelamento (assinatura=' + (info.subscriptionId || '-') + ')');
  }
  return { linhas, mantidos, cortados };
}

async function setStatusDoEvento(info, status) {
  const linhas = await acessosDoEvento(info);
  for (const row of linhas) await patchById(row.id, { status: status, updated_at: new Date().toISOString() });
  if (!linhas.length) {
    console.warn('[webhook] nenhum acesso ligado ao evento (status ' + status + ' não aplicado) pedido=' + (info.orderId || '-') + ' assinatura=' + (info.subscriptionId || '-'));
  }
  return linhas;
}

// ---- Extracao do payload do pagar.me (TODO(pagarme): confirmar campos na doc v5) ----
function extractInfo(body, type) {
  type = type || '';
  const d = (body && body.data) || body || {};
  const sub = d.subscription || (d.invoice && d.invoice.subscription) || (type.indexOf('subscription') >= 0 ? d : null);
  const inv = d.invoice || (type.indexOf('invoice') >= 0 ? d : null);
  const order = d.order || (type.indexOf('order') >= 0 ? d : null);
  const charge = (Array.isArray(d.charges) && d.charges[0]) || (type.indexOf('charge') >= 0 ? d : null);
  const customer = d.customer
    || (sub && sub.customer)
    || (inv && inv.customer)
    || (charge && charge.customer)
    || (order && order.customer)
    || {};
  const cycle = (sub && (sub.current_cycle || sub.cycle)) || d.current_cycle || d.cycle || (inv && inv.cycle) || null;
  // metadata pode vir em varios niveis (order/charge/subscription/raiz)
  const meta = Object.assign({},
    (sub && sub.metadata) || {},
    (order && order.metadata) || {},
    (charge && charge.metadata) || {},
    d.metadata || {},
    body.metadata || {}
  );
  // descricoes dos itens (fallback p/ inferir o curso quando nao ha metadata.scope)
  const items = (sub && sub.items) || (order && order.items) || d.items || [];
  const itemText = Array.isArray(items)
    ? items.map((it) => String((it && (it.description || it.name)) || '')).join(' | ')
    : '';
  return {
    email: String(customer.email || '').toLowerCase(),
    name: customer.name || '',
    customerId: customer.id || '',
    orderId: (order && order.id) || d.order_id || '',
    subscriptionId: (sub && sub.id) || d.subscription_id || (inv && inv.subscription_id) || '',
    nextBilling: (sub && sub.next_billing_at) || d.next_billing_at || d.current_period_end
      || (cycle && (cycle.end_at || cycle.billing_at)) || (inv && inv.due_at) || '',
    scopeHint: String(meta.scope || meta.escopo || meta.curso || '').toLowerCase().trim(),
    coupon: String(meta.coupon || meta.cupom || '').trim().toUpperCase(),
    // Para a venda do cupom de parceiro: valor pago (centavos), preço cheio e plano do pedido.
    amount: Number((order && order.amount) || (charge && (charge.paid_amount || charge.amount)) || d.amount || 0) || 0,
    valorCheio: Number(meta.valor_cheio || 0) || 0,
    plan: String(meta.plan || '').toLowerCase(),
    method: String((charge && charge.payment_method) || '').toLowerCase(),
    itemText: itemText.toLowerCase()
  };
}

// Escopos validos conhecidos (mantenha em sincronia com endodirect_cursos)
const CURSO_SLUGS = ['hiperglicemia', 'lipides', 'endoteem', 'endo_essencial'];
const TIERS = ['standard', 'gold'];

// Normaliza um token de escopo:
//   'gold' / 'plano:gold' -> 'plano:gold' (pacote)
//   'endoteem' / 'curso:endoteem' -> 'curso:endoteem' (curso avulso)
//   'plano' / 'assinatura' -> 'plano' (legado; conta como Gold no banco)
function normScope(s) {
  s = String(s || '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'plano' || s === 'assinatura') return 'plano';
  if (s.indexOf('plano:') === 0) return TIERS.indexOf(s.slice(6)) >= 0 ? s : '';
  if (TIERS.indexOf(s) >= 0) return 'plano:' + s;
  if (s.indexOf('curso:') === 0) return CURSO_SLUGS.indexOf(s.slice(6)) >= 0 ? s : '';
  if (CURSO_SLUGS.indexOf(s) >= 0) return 'curso:' + s;
  return '';
}

// Decide o(s) escopo(s) do acesso a partir do payload. Combos usam
// metadata.scope com lista separada por virgula, ex.: 'plano,curso:endoteem'.
// Prioridade: metadata.scope -> assinatura => 'plano' -> heuristica no nome do item.
function pickScopes(info) {
  const out = [];
  if (info.scopeHint) {
    info.scopeHint.split(/[,;]+/).forEach((tok) => {
      const n = normScope(tok);
      if (n && out.indexOf(n) < 0) out.push(n);
    });
  }
  if (out.length) return out;
  const t = info.itemText || '';
  if (/gold/.test(t)) return ['plano:gold'];
  if (/standard/.test(t)) return ['plano:standard'];
  if (/endoteem|teem/.test(t)) return ['curso:endoteem'];
  if (/hiperglicemia/.test(t)) return ['curso:hiperglicemia'];
  if (/essencial/.test(t)) return ['curso:endo_essencial'];
  if (/l[ií]pid/.test(t)) return ['curso:lipides'];
  if (info.subscriptionId || /plano|assinatura|recorr/.test(t)) return ['plano'];
  return []; // desconhecido -> nao provisiona (evita liberar errado)
}

// Folga no vencimento do mensal (17/12/2026): ver lib/assinaturas-reconcilia.js.
const { comFolga } = require('../../lib/assinaturas-reconcilia');

function computePeriodEnd(scope, info) {
  // Curso avulso, OU plano comprado avulso (combo/one-time, sem assinatura
  // recorrente): acesso fixo (padrao 365 dias).
  if ((scope && scope.indexOf('curso:') === 0) || !info.subscriptionId) {
    return new Date(Date.now() + AVULSO_DIAS * 86400000).toISOString();
  }
  // Plano recorrente: a proxima cobranca, se vier no payload, MAIS a folga (17/12/2026). O pagar.me cobra por volta
  // das 03h40 UTC do dia e o vencimento era 00:00 UTC: todo mes o assinante ficava horas sem acesso ate o webhook
  // chegar, e sem acesso de vez se ele nao chegasse. Com a folga, a conferencia diaria (cron) alcanca o webhook perdido.
  if (info.nextBilling) {
    const fim = comFolga(info.nextBilling);
    if (fim) return fim;
  }
  return null; // recorrente sem data informada => ativo ate cancelar
}

module.exports = async function handler(req, res) {
  // Health check simples (GET) para validar o deploy do endpoint.
  if (req.method === 'GET') {
    return json(res, 200, {
      ok: true,
      service: 'endodirect-pagarme-webhook',
      ready: !!SERVICE_ROLE,
      authConfigured: !!(BASIC_USER || BASIC_PASS || WEBHOOK_SECRET)
    });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { ok: false, error: 'Metodo nao permitido.' });
  }
  if (!SERVICE_ROLE) {
    return json(res, 500, { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY ausente nas variaveis de ambiente.' });
  }

  let raw;
  try { raw = await readRawBody(req); } catch (e) { return json(res, 400, { ok: false, error: 'Falha ao ler o corpo.' }); }
  if ((!raw || !raw.length) && req.body) { try { raw = Buffer.from(JSON.stringify(req.body)); } catch (e) {} }

  const auth = verifyAuth(req, raw);
  // Fail-closed: só processa com credencial VÁLIDA. auth===false (inválida) e
  // auth===null (NENHUMA credencial configurada no ambiente) são rejeitados —
  // sem isso, se as envs sumissem, qualquer um provisionaria acesso de graça.
  if (auth !== true) return json(res, 401, { ok: false, error: 'Webhook nao autenticado.' });

  let body;
  try { body = JSON.parse((raw && raw.toString('utf8')) || '{}'); } catch (e) { return json(res, 400, { ok: false, error: 'JSON invalido.' }); }

  const type = String(body.type || body.event || '').toLowerCase();
  const info = extractInfo(body, type);

  try {
    const scopes = pickScopes(info);

    if (PAID_EVENTS.indexOf(type) >= 0) {
      if (!info.email) return json(res, 200, { ok: true, skipped: 'payload sem e-mail do cliente', type });
      if (!scopes.length) return json(res, 200, { ok: true, skipped: 'escopo nao identificado (defina metadata.scope no link/produto)', type });
      const user = await ensureUser(info.email, info.name);
      for (const scope of scopes) {
        const tipo = (scope.indexOf('curso:') === 0 || !info.subscriptionId) ? 'avulso' : 'recorrente';
        const row = {
          user_id: user.id,
          email: info.email,
          scope: scope,
          status: 'active',
          tipo: tipo,
          expires_at: computePeriodEnd(scope, info),
          provider: 'pagarme',
          provider_customer_id: info.customerId || null,
          provider_subscription_id: info.subscriptionId || null,
          provider_order_id: info.orderId || null,
          updated_at: new Date().toISOString()
        };
        // Oferta de Sócio-fundador (PIX/boleto): marca ":fundador" no acesso
        // para que lib/founder.js conte a vaga e a oferta desative ao esgotar.
        // Mesmo formato do cartão em order.js (ex.: "gold:anual:fundador").
        if (info.coupon && info.coupon === FOUNDER_COUPON && scope === ('plano:' + FOUNDER_PLAN)) {
          row.notes = FOUNDER_PLAN + ':anual:fundador';
        }
        await upsertAcesso(row);
      }
      // Venda com cupom de parceiro (anual, com pedido): entra na conta da comissão.
      // Idempotente pelo pedido; falha aqui não muda a liberação acima.
      if (info.coupon && info.coupon !== FOUNDER_COUPON && info.orderId && !info.subscriptionId && CUPOM.codigoValido(info.coupon) && info.amount > 0) {
        await CUPOM.registrarVenda({ codigo: info.coupon, plano: info.plan || (scopes[0] || '').replace('plano:', ''), metodo: info.method || null,
          valor_cheio: info.valorCheio || info.amount, valor_pago: info.amount, order_id: info.orderId });
      }
      await sendSetPasswordEmail(info.email);
      // Rastro de cada pagamento que chegou (17/12/2026): sem ele, um webhook perdido era indistinguível de um que
      // nunca veio. Só ids do pagar.me, nunca e-mail.
      console.log('[webhook] ' + type + ' ativado assinatura=' + (info.subscriptionId || '-') + ' pedido=' + (info.orderId || '-') + ' escopos=' + scopes.join(','));
      return json(res, 200, { ok: true, action: 'activated', email: info.email, scopes: scopes, authConfigured: auth !== null });
    }

    if (CANCEL_ASSINATURA_EVENTS.indexOf(type) >= 0) {
      const { linhas, mantidos, cortados } = await cancelarRenovacao(info);
      return json(res, 200, {
        ok: true,
        action: linhas.length ? (mantidos.length ? 'renovacao_cancelada' : 'revoked') : 'nenhum_acesso_do_pedido',
        email: info.email, pedido: info.orderId || null, assinatura: info.subscriptionId || null,
        scopes: linhas.map((l) => l.scope),
        ate: mantidos.map((l) => l.expires_at),
        revogados: cortados.map((l) => l.scope),
        authConfigured: auth !== null
      });
    }

    if (REVOKE_EVENTS.indexOf(type) >= 0 || PASTDUE_EVENTS.indexOf(type) >= 0) {
      // Só o acesso deste pedido/assinatura (ver acessosDoEvento).
      const status = REVOKE_EVENTS.indexOf(type) >= 0 ? 'canceled' : 'past_due';
      const linhas = await setStatusDoEvento(info, status);
      // Estorno/contestação: a venda do cupom (se houver) sai da comissão.
      if (status === 'canceled' && info.orderId) await CUPOM.estornarVenda(info.orderId);
      return json(res, 200, {
        ok: true,
        action: linhas.length ? (status === 'canceled' ? 'revoked' : 'past_due') : 'nenhum_acesso_do_pedido',
        email: info.email, pedido: info.orderId || null, assinatura: info.subscriptionId || null,
        scopes: linhas.map((l) => l.scope), authConfigured: auth !== null
      });
    }

    return json(res, 200, { ok: true, ignored: type || '(sem type)', authConfigured: auth !== null });
  } catch (e) {
    // Antes este 500 não deixava linha nenhuma no log da Vercel (17/12/2026).
    console.error('[webhook] erro tipo=' + (type || '-') + ' assinatura=' + (info.subscriptionId || '-') + ' pedido=' + (info.orderId || '-') + ':', (e && e.message) || e);
    return json(res, 500, { ok: false, error: (e && e.message) || 'Falha ao processar o webhook.' });
  }
};

// pagar.me pode reenviar o evento; o handler e idempotente (upsert por user_id).
module.exports.config = { maxDuration: 30 };
