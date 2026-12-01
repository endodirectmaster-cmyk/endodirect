// Endodirect — Checkout de PLANO ANUAL (pagamento único) via pagar.me v5.
// =====================================================================
// Suporta: cartão de crédito (parcelado), PIX e boleto.
// O acesso vale 1 ano (avulso). O mensal recorrente continua em /subscribe.
//
// Cartão tokenizado no navegador (POST /core/v5/tokens?appId=PUBLIC_KEY).
// Front -> POST /api/checkout/order { plan, method, email, name, document, phone,
//   address:{zip,line1,city,state}, card_token, installments }
// Aluno sem CPF (01/12/2026): { estrangeiro:true, passaporte, pais, phone_country,
//   phone, address:{zip,line1,city,state,country} } — só cartão; ver lib/estrangeiro.js.
//
// Cartão aprovado: libera o acesso na hora (expira em ~365 dias).
// PIX/boleto: devolve QR/linha digitável; o acesso é liberado pelo WEBHOOK
// (order.paid/charge.paid) quando o pagamento é confirmado.
//
// VARIÁVEIS DE AMBIENTE (Vercel):
//   PAGARME_SECRET_KEY
//   PAGARME_ANNUAL_STANDARD_AMOUNT  (centavos, padrão 50000 = R$500)
//   PAGARME_ANNUAL_GOLD_AMOUNT      (centavos, padrão 70000 = R$700)
//   PAGARME_ANNUAL_PREMIUM_AMOUNT   (centavos, padrão 90000 = R$900)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (já existem)
// =====================================================================

const PAGARME_API = 'https://api.pagar.me/core/v5';
const SECRET_KEY = process.env.PAGARME_SECRET_KEY || '';

const ANNUAL = {
  standard: { amount: Number(process.env.PAGARME_ANNUAL_STANDARD_AMOUNT || 54000), label: 'Plano Standard (anual)', scope: 'plano:standard' },
  gold:     { amount: Number(process.env.PAGARME_ANNUAL_GOLD_AMOUNT     || 82800), label: 'Plano Gold (anual)',     scope: 'plano:gold' }
};
const ANNUAL_DIAS = 365;

// Oferta de Sócio-fundador: cupom que libera o Gold anual por um valor
// promocional (padrão R$540 = "Gold pelo preço do Standard"). As regras +
// o limite de vagas (auto-desativa ao esgotar) ficam em lib/founder.js.
const { FOUNDER_COUPON, FOUNDER_AMOUNT, FOUNDER_ENABLED_ENV, FOUNDER_LIMIT, FOUNDER_PLAN, founderNoPrazo, ehFundador, fundadorReservado, countFounderAccesses } = require('../../lib/founder');
// Cupons de PARCEIRO (desconto no anual + venda registrada para a comissão): lib/cupom-parceiro.js.
const CUPOM = require('../../lib/cupom-parceiro');
// Quem já tem o plano ativo não é cobrado de novo — ver lib/acesso-vigente.js.
const { acessoVigente, mensagemJaAtivo } = require('../../lib/acesso-vigente');
// Aluno estrangeiro, sem CPF: passaporte + endereço/telefone de outro país, só cartão.
const { ehEstrangeiro, lerEstrangeiro, MSG_SO_CARTAO } = require('../../lib/estrangeiro');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;

function json(res, status, body) { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(body)); }
function readRawBody(req) { return new Promise(function (resolve, reject) { var c = []; req.on('data', function (x) { c.push(x); }); req.on('end', function () { resolve(Buffer.concat(c)); }); req.on('error', reject); }); }
function onlyDigits(s) { return String(s || '').replace(/\D+/g, ''); }

function pagarmeHeaders() { return { Authorization: 'Basic ' + Buffer.from(SECRET_KEY + ':').toString('base64'), 'Content-Type': 'application/json', Accept: 'application/json' }; }
async function pagarme(path, body, method) {
  const r = await fetch(PAGARME_API + path, { method: method || 'POST', headers: pagarmeHeaders(), body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(function () { return {}; });
  if (!r.ok) { const e = new Error((data && (data.message || (data.errors && JSON.stringify(data.errors)))) || ('HTTP ' + r.status)); e.status = r.status; e.detail = data; throw e; }
  return data;
}

function sbHeaders() { return { apikey: SERVICE_ROLE, Authorization: 'Bearer ' + SERVICE_ROLE, 'Content-Type': 'application/json', Accept: 'application/json' }; }
async function findUserByEmail(email) {
  email = String(email || '').toLowerCase();
  // Pagina e casa o e-mail EXATO; nunca cai em list[0] (provisionaria a conta errada
  // além de 50 usuários, pois o ?email do GoTrue admin não filtra de forma confiável).
  for (var page = 1; page <= 50; page++) {
    var r = await fetch(SUPABASE_URL + '/auth/v1/admin/users?page=' + page + '&per_page=200', { headers: sbHeaders() });
    if (!r.ok) return null;
    var d = await r.json().catch(function () { return {}; });
    var list = Array.isArray(d) ? d : (d.users || []);
    if (!list.length) break;
    var hit = list.find(function (u) { return String(u.email || '').toLowerCase() === email; });
    if (hit) return hit;
    if (list.length < 200) break;
  }
  return null;
}
async function ensureUser(email, name) {
  const r = await fetch(SUPABASE_URL + '/auth/v1/admin/users', { method: 'POST', headers: sbHeaders(), body: JSON.stringify({ email: email, email_confirm: true, user_metadata: name ? { nome: name } : {} }) });
  if (r.ok) return r.json(); const f = await findUserByEmail(email); if (f) return f; throw new Error('Falha ao criar/buscar usuario no Supabase.');
}
async function sendSetPasswordEmail(email) { try { await fetch(SUPABASE_URL + '/auth/v1/admin/generate_link', { method: 'POST', headers: sbHeaders(), body: JSON.stringify({ type: 'recovery', email: email }) }); } catch (e) {} }
async function upsertAcesso(row) {
  const q = SUPABASE_URL + '/rest/v1/endodirect_acessos?email=eq.' + encodeURIComponent(row.email) + '&scope=eq.' + encodeURIComponent(row.scope) + '&select=id';
  const find = await fetch(q, { headers: sbHeaders() }); const rows = find.ok ? await find.json().catch(function () { return []; }) : [];
  if (rows && rows[0]) { const up = await fetch(SUPABASE_URL + '/rest/v1/endodirect_acessos?id=eq.' + rows[0].id, { method: 'PATCH', headers: Object.assign({}, sbHeaders(), { Prefer: 'return=minimal' }), body: JSON.stringify(row) }); if (!up.ok) throw new Error('PATCH acesso ' + up.status); return; }
  const ins = await fetch(SUPABASE_URL + '/rest/v1/endodirect_acessos', { method: 'POST', headers: Object.assign({}, sbHeaders(), { Prefer: 'return=minimal' }), body: JSON.stringify(row) });
  if (!ins.ok && ins.status !== 409 && ins.status !== 422) throw new Error('POST acesso ' + ins.status);
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') return json(res, 200, { ok: true, service: 'endodirect-order', ready: !!(SECRET_KEY && SERVICE_ROLE), annual: { standard: ANNUAL.standard.amount, gold: ANNUAL.gold.amount } });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { ok: false, error: 'Metodo nao permitido.' }); }
  // Endpoint cria cobranças com a chave LIVE do pagar.me: exige origem do próprio
  // site (valida pelo HOSTNAME; header ausente passa p/ clientes não-browser).
  var okHost = function (h) { return h === 'endodirect.com.br' || h.endsWith('.endodirect.com.br') || /^endodirect[a-z0-9-]*\.vercel\.app$/.test(h); };
  var hostOf = function (s) { try { return new URL(String(s)).hostname.toLowerCase(); } catch (e) { return ''; } };
  var bad = function (s) { if (!s) return false; var h = hostOf(s); return !(h && okHost(h)); };
  if (bad(String(req.headers.origin || '')) || bad(String(req.headers.referer || ''))) return json(res, 403, { ok: false, error: 'Origem nao autorizada.' });
  if (!SECRET_KEY) return json(res, 500, { ok: false, error: 'PAGARME_SECRET_KEY ausente no servidor.' });
  if (!SERVICE_ROLE) return json(res, 500, { ok: false, error: 'Chave de servico do Supabase ausente.' });

  let body; try { body = JSON.parse((await readRawBody(req)).toString('utf8') || '{}'); } catch (e) { return json(res, 400, { ok: false, error: 'JSON invalido.' }); }

  const planKey = String(body.plan || '').toLowerCase();
  const cfg = ANNUAL[planKey];
  const method = String(body.method || 'credit_card').toLowerCase();
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim();
  const document = onlyDigits(body.document);
  const phone = onlyDigits(body.phone);
  const cardToken = String(body.card_token || '').trim();
  const installments = Math.max(1, Math.min(12, parseInt(body.installments, 10) || 1));
  const coupon = String(body.coupon || '').trim().toUpperCase();
  const addr = body.address || {};
  const zip = onlyDigits(addr.zip || addr.zip_code);
  const line1 = String(addr.line1 || addr.line_1 || '').trim();
  const city = String(addr.city || '').trim();
  const state = String(addr.state || addr.uf || '').trim().toUpperCase().slice(0, 2);

  if (!cfg || !(cfg.amount > 0)) return json(res, 400, { ok: false, error: 'Plano invalido ou preco anual nao configurado.' });
  // Sem CPF não há Pix nem boleto: recusa antes de qualquer consulta ou cobrança.
  const estrangeiro = ehEstrangeiro(body);
  if (estrangeiro && method !== 'credit_card') return json(res, 400, { ok: false, code: 'estrangeiro_so_cartao', error: MSG_SO_CARTAO });

  // Cupom Sócio-fundador: só vale para o Gold anual, e enquanto houver vaga.
  // Cupom de parceiro: desconto % cadastrado no painel (lib/cupom-parceiro.js).
  let amount = cfg.amount;
  let founderApplied = false;
  let parceiro = null;
  if (coupon) {
    if (coupon === FOUNDER_COUPON && planKey === FOUNDER_PLAN && FOUNDER_AMOUNT > 0) {
      // RENOVAÇÃO de quem já é fundador: "preço travado para sempre" vale fora do prazo, das
      // vagas e do desligamento da oferta (que são só para quem ainda não é fundador).
      // RESERVA (01/12/2026): o e-mail com vaga guardada em endodirect_fundador_reservas, dentro
      // do `valida_ate`, entra como quem renova (ver lib/founder.js fundadorReservado).
      const renova = (await ehFundador(email)) || (await fundadorReservado(email)) === true;
      if (!renova) {
        // Oferta encerrada no prazo (30/11/2026, Black Friday): aviso claro, sem cobrar.
        if (!FOUNDER_ENABLED_ENV || !founderNoPrazo()) {
          return json(res, 400, { ok: false, code: 'fundador_encerrado', error: 'A oferta de Sócio-fundador foi encerrada. Garanta o Gold no valor normal.' });
        }
        const used = await countFounderAccesses();
        if (used != null && used >= FOUNDER_LIMIT) {
          return json(res, 400, { ok: false, error: 'As vagas de Sócio-fundador se esgotaram. Garanta o Gold no valor normal.' });
        }
      }
      amount = FOUNDER_AMOUNT; founderApplied = true;
    } else if (coupon === FOUNDER_COUPON && !founderNoPrazo()) {
      return json(res, 400, { ok: false, code: 'fundador_encerrado', error: 'A oferta de Sócio-fundador foi encerrada. Garanta o Gold no valor normal.' });
    } else if (coupon !== FOUNDER_COUPON && CUPOM.codigoValido(coupon)) {
      const lido = await CUPOM.buscarCupom(coupon);
      // Banco fora: não cobra sem o desconto prometido; pede para tentar de novo.
      if (lido.erro) return json(res, 503, { ok: false, error: 'Não foi possível conferir o cupom agora. Tente de novo em instantes.' });
      if (!CUPOM.cupomVale(lido.cupom, planKey)) return json(res, 400, { ok: false, error: 'Cupom inválido, vencido ou não aplicável a este plano.' });
      // Só na PRIMEIRA compra (professor, 23/11/2026): quem já pagou a plataforma não usa cupom de parceiro, e a
      // renovação não vira comissão. Sem conseguir conferir, não cobra (nem com nem sem o desconto).
      const pagou = await CUPOM.jaPagou(email);
      if (pagou === null) return json(res, 503, { ok: false, error: 'Não foi possível conferir o cupom agora. Tente de novo em instantes.' });
      if (pagou) return json(res, 400, { ok: false, code: 'cupom_primeira_compra', error: 'Este cupom vale só para a primeira assinatura da plataforma.' });
      parceiro = lido.cupom;
      amount = CUPOM.precoComCupom(cfg.amount, parceiro.desconto_pct);
    } else {
      return json(res, 400, { ok: false, error: 'Cupom inválido ou não aplicável a este plano.' });
    }
  }
  if (!email || !/.+@.+\..+/.test(email)) return json(res, 400, { ok: false, error: 'E-mail invalido.' });
  // Estrangeiro: passaporte, país, telefone internacional e endereço livre (lib/estrangeiro.js).
  const ext = estrangeiro ? lerEstrangeiro(body, method) : null;
  if (ext && ext.erro) return json(res, 400, { ok: false, code: ext.code, error: ext.erro });
  if (!ext && (!document || document.length < 11)) return json(res, 400, { ok: false, error: 'CPF e obrigatorio.' });
  if (!ext && (!phone || phone.length < 10)) return json(res, 400, { ok: false, error: 'Telefone (celular com DDD) e obrigatorio.' });
  if (['credit_card', 'pix', 'boleto'].indexOf(method) < 0) return json(res, 400, { ok: false, error: 'Forma de pagamento invalida.' });
  if (method === 'credit_card' && !cardToken) return json(res, 400, { ok: false, error: 'Cartao nao tokenizado.' });
  const precisaEndereco = (method === 'credit_card' || method === 'boleto');
  if (!ext && precisaEndereco && (zip.length < 8 || !line1 || !city || state.length !== 2)) return json(res, 400, { ok: false, error: 'Endereco incompleto (CEP, endereco, cidade e UF).' });

  // ⚠️ ANTES DE QUALQUER CHAMADA AO PAGAR.ME (14/10/2026): um Gold anual foi cobrado
  // duas vezes no mesmo dia (29/06) porque a segunda tentativa cobrava de novo quem
  // já tinha o plano liberado pela primeira. Ver lib/acesso-vigente.js.
  const vigente = await acessoVigente(email, cfg.scope);
  if (vigente) return json(res, 409, { ok: false, code: 'ja_ativo', error: mensagemJaAtivo(vigente, cfg.label) });

  const docType = ext ? ext.docType : (document.length > 11 ? 'CNPJ' : 'CPF');
  const phones = ext ? ext.phones : { mobile_phone: { country_code: '55', area_code: phone.slice(0, 2), number: phone.slice(2) } };
  const enderecoPagarme = ext ? ext.endereco : (precisaEndereco ? { line_1: line1, zip_code: zip, city: city, state: state, country: 'BR' } : null);

  try {
    // 1) Cliente (com documento + telefone; endereco quando necessario).
    const custBody = { name: name || email.split('@')[0], email: email, type: 'individual', document: ext ? ext.documento : document, document_type: docType, phones: phones };
    if (enderecoPagarme) custBody.address = enderecoPagarme;
    const customer = await pagarme('/customers', custBody);
    try { await pagarme('/customers/' + customer.id, custBody, 'PUT'); } catch (e) { console.log('[order] update customer:', (e && e.message) || e); }

    // 2) Pagamento conforme o metodo.
    let payment;
    if (method === 'credit_card') {
      let cardId = null;
      try { const card = await pagarme('/customers/' + customer.id + '/cards', { token: cardToken, billing_address: enderecoPagarme }); cardId = (card && card.id) || null; } catch (e) { console.log('[order] criar cartao:', (e && e.message) || e); }
      const cc = { operation_type: 'auth_and_capture', installments: installments, statement_descriptor: 'ENDODIRECT' };
      if (cardId) cc.card_id = cardId; else cc.card_token = cardToken;
      payment = { payment_method: 'credit_card', credit_card: cc };
    } else if (method === 'pix') {
      payment = { payment_method: 'pix', pix: { expires_in: 3600 } };
    } else {
      const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      payment = { payment_method: 'boleto', boleto: { instructions: 'Pagar ate o vencimento.', due_at: due } };
    }

    // valor_cheio: o webhook registra a venda do cupom com o preço sem desconto.
    const metadata = { scope: cfg.scope, plan: planKey, cycle: 'anual', coupon: founderApplied ? FOUNDER_COUPON : (parceiro ? parceiro.codigo : ''), valor_cheio: String(cfg.amount) };
    if (ext) { metadata.estrangeiro = '1'; metadata.pais = ext.pais; }
    const order = await pagarme('/orders', {
      customer_id: customer.id,
      items: [{ code: 'endo-' + planKey + '-anual', amount: amount, description: 'Endodirect — ' + cfg.label + (founderApplied ? ' (Sócio-fundador)' : (parceiro ? ' (cupom ' + parceiro.codigo + ')' : '')), quantity: 1 }],
      payments: [payment],
      metadata: metadata
    });

    const charge = (Array.isArray(order.charges) && order.charges[0]) || {};
    const lt = charge.last_transaction || {};
    const status = String(order.status || charge.status || '').toLowerCase();
    console.log('[order] method=' + method + ' status=' + status + ' order=' + (order.id || ''));

    if (method === 'pix') {
      return json(res, 200, { ok: true, method: 'pix', status: status || 'pending', order_id: order.id,
        pix: { qr_code: lt.qr_code || '', qr_code_url: lt.qr_code_url || '', expires_at: lt.expires_at || '' } });
    }
    if (method === 'boleto') {
      return json(res, 200, { ok: true, method: 'boleto', status: status || 'pending', order_id: order.id,
        boleto: { url: lt.url || charge.payment_link || '', line: lt.line || '', pdf: lt.pdf || '', barcode: lt.barcode || '', due_at: lt.due_at || '' } });
    }

    // Cartao: precisa estar pago para liberar.
    const ok = ['paid', 'captured'].indexOf(status) >= 0 || ['paid', 'captured'].indexOf(String(charge.status || '').toLowerCase()) >= 0;
    if (!ok) {
      // Motivo da recusa: mensagem do gateway → mensagem do adquirente → código
      // de retorno (padrão ABECS a partir de 28/08/26). O último fallback garante
      // que, se o pagar.me remapear os códigos de retorno, ainda mostremos algo.
      let reason = (lt.gateway_response && Array.isArray(lt.gateway_response.errors) && lt.gateway_response.errors[0] && lt.gateway_response.errors[0].message) || lt.acquirer_message || lt.acquirer_return_code || '';
      return json(res, 200, { ok: false, method: 'credit_card', status: status || 'failed', error: 'Pagamento nao aprovado.' + (reason ? ' (' + reason + ')' : '') });
    }
    // ⚠️ DAQUI PARA BAIXO O CARTÃO JÁ FOI COBRADO. Nenhuma falha pode virar "tente
    // novamente" — o aluno pagaria duas vezes. Se gravar o acesso falhar, o webhook
    // (order.paid) libera, e o navegador espera o acesso aparecer.
    let acesso = 'liberado';
    try {
      const user = await ensureUser(email, name);
      await upsertAcesso({ user_id: user.id, email: email, scope: cfg.scope, status: 'active', tipo: 'avulso',
        expires_at: new Date(Date.now() + ANNUAL_DIAS * 86400000).toISOString(),
        provider: 'pagarme', provider_customer_id: customer.id || null, provider_order_id: order.id || null,
        notes: planKey + ':anual' + (founderApplied ? ':fundador' : '') + (parceiro ? ':cupom:' + parceiro.codigo : ''), updated_at: new Date().toISOString() });
    } catch (e) {
      acesso = 'pendente';
      console.error('[order] cobranca aprovada e acesso nao gravado (o webhook libera) order=' + (order.id || '') + ' erro=' + ((e && e.message) || e));
    }
    // Venda do cupom de parceiro (o webhook também grava; o pedido repetido é ignorado).
    if (parceiro) await CUPOM.registrarVenda({ codigo: parceiro.codigo, plano: planKey, metodo: 'credit_card', valor_cheio: cfg.amount, valor_pago: amount, order_id: order.id });
    try { await sendSetPasswordEmail(email); } catch (e) {}
    return json(res, 200, { ok: true, method: 'credit_card', status: 'paid', order_id: order.id, acesso: acesso });
  } catch (e) {
    var st = (e && e.status) || 500;
    // 5xx: o pedido ao pagar.me pode ter passado mesmo com a falha (tempo esgotado no
    // meio). Não convidar a pagar de novo: o navegador confere se o acesso chegou.
    if (st >= 500) { console.error('[order] erro', (e && e.message) || e); return json(res, 502, { ok: false, code: 'nao_confirmado', error: 'Não foi possível confirmar o pagamento agora. Não pague de novo: se o valor aparecer no seu cartão, o acesso é liberado em alguns minutos. Se não aparecer, tente de novo mais tarde.' }); }
    return json(res, st, { ok: false, error: (e && e.message) || 'Falha ao processar o pagamento.' });
  }
};
module.exports.config = { maxDuration: 30 };
