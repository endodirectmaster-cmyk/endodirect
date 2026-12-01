// ALUNO ESTRANGEIRO, SEM CPF, CONSEGUE PAGAR — E A VAGA RESERVADA DE SÓCIO-FUNDADOR (01/12/2026).
//
// Em 30/11/2026 uma aluna estrangeira tentou entrar como Sócio-fundador e parou no checkout:
// o formulário e o servidor exigiam CPF, CEP e UF brasileiros. O professor garantiu a vaga
// dela (tabela endodirect_fundador_reservas) e pediu que estrangeiro sem CPF consiga pagar.
//
// 🧨 O QUE ESTE TESTE PRENDE, chamando os handlers DE VERDADE com fetch falso (sem rede):
// (1) BRASILEIRO: os pedidos ao pagar.me (cliente, cartão, pedido, assinatura) são BYTE A BYTE
//     os de antes da mudança — gabarito capturado do código de 30/11 (cartão, Pix, boleto, mensal),
//     também com `estrangeiro:false` e com `estrangeiro:"true"` (texto não liga o modo);
// (2) ESTRANGEIRO no cartão: cliente com `document_type:'PASSPORT'`, o passaporte no `document`,
//     `type:'individual'`, endereço com o `country` ISO-2 e o telefone com o `country_code` do país;
//     anual (order.js) e mensal (subscribe.js);
// (3) ESTRANGEIRO no Pix ou boleto: 400 `estrangeiro_so_cartao`, e nem pagar.me nem banco são chamados;
//     dados faltando (passaporte, país, telefone, endereço) = 400 sem cobrar;
// (4) RESERVA: fora do prazo da oferta, o e-mail reservado (dentro do `valida_ate`) paga o preço de
//     fundador; o não reservado recebe `fundador_encerrado`; reserva vencida, de outro e-mail (o "_"
//     curinga do ilike) ou banco fora do ar NÃO liberam;
// (5) /api/checkout/config: `founderReservado` só com a sessão (Bearer) e só sobre o e-mail dela;
//     sem sessão, a resposta é a de sempre;
// (6) NAVEGADOR (index.html, funções de verdade numa vm): desmarcado, o corpo enviado é o de antes;
//     marcado, sai com estrangeiro/passaporte/país/telefone internacional e Pix/boleto não saem.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { EventEmitter } = require('events');

const RAIZ = path.join(__dirname, '..');
const consoleOriginal = { log: console.log, error: console.error };
console.log = function () {}; console.error = function () {};
process.env.PAGARME_SECRET_KEY = 'sk_test_teste';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv_teste';
process.env.SUPABASE_URL = 'https://sb.teste';
// Oferta de Sócio-fundador já encerrada (um minuto atrás), qualquer que seja o relógio da máquina.
process.env.FOUNDER_ATE = new Date(Date.now() - 60000).toISOString(); delete process.env.FOUNDER_ENABLED;
const ORDER = require(path.join(RAIZ, 'api', 'checkout', 'order.js'));
const SUB = require(path.join(RAIZ, 'api', 'checkout', 'subscribe.js'));
const CONFIG = require(path.join(RAIZ, 'api', 'checkout', 'config.js'));
const FOUNDER = require(path.join(RAIZ, 'lib', 'founder.js'));
const HTML = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');

const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
let terminou = false;
process.on('exit', (code) => { if (!terminou && code === 0) { consoleOriginal.error('test-estrangeiro-sem-cpf: o teste parou no meio'); process.exitCode = 1; } });
const DIA = 86400000;

// ── Servidor falso: pagar.me + Supabase ─────────────────────────────────────
// `reservas`: linhas da tabela endodirect_fundador_reservas; o filtro (ilike do e-mail +
// valida_ate > agora) é aplicado como o PostgREST faria. `reservasCru`: devolve as linhas
// sem filtrar (prova a conferência exata do lado do servidor).
function ilikeCasa(padrao, valor) {
  const re = new RegExp('^' + padrao.split('').map((ch) => (ch === '%' || ch === '*') ? '.*' : (ch === '_' ? '.' : ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$', 'i');
  return re.test(valor);
}
function cenario(op) {
  op = op || {};
  const st = { pagarme: [], supabase: [], reservasUrl: [] };
  const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, headers: { get: () => '' }, json: async () => body, text: async () => JSON.stringify(body) });
  global.fetch = async function (url, init) {
    url = String(url); const metodo = (init && init.method) || 'GET';
    if (url.startsWith('https://api.pagar.me/')) {
      const rota = url.replace('https://api.pagar.me/core/v5', '');
      st.pagarme.push([metodo + ' ' + rota, init && init.body ? JSON.parse(init.body) : null]);
      if (rota === '/customers' && metodo === 'POST') return resp(200, { id: 'cus_1' });
      if (rota === '/customers/cus_1') return resp(200, { id: 'cus_1' });
      if (rota === '/customers/cus_1/cards') return resp(200, { id: 'card_1' });
      if (rota === '/orders') return resp(200, { id: 'or_1', status: 'paid', charges: [{ status: 'paid', last_transaction: {} }] });
      if (rota === '/subscriptions') return resp(200, { id: 'sub_1', status: 'active' });
      return resp(404, {});
    }
    if (url.startsWith('https://sb.teste/')) {
      st.supabase.push(metodo + ' ' + url.replace('https://sb.teste', ''));
      if (url.indexOf('/rest/v1/endodirect_fundador_reservas?') >= 0) {
        st.reservasUrl.push(url);
        if (op.reservaCai) return resp(500, { message: 'down' });
        if (op.reservasCru) return resp(200, op.reservasCru);
        const q = new URL(url).searchParams;
        const em = String(q.get('email') || '').replace(/^ilike\./, '');
        const gt = Date.parse(String(q.get('valida_ate') || '').replace(/^gt\./, ''));
        return resp(200, (op.reservas || []).filter((r) => ilikeCasa(em, r.email) && Date.parse(r.valida_ate) > gt));
      }
      if (url.indexOf('/auth/v1/user') >= 0) {
        const tok = String((init && init.headers && init.headers.Authorization) || '');
        const quem = (op.sessoes || {})[tok.replace(/^Bearer /, '')];
        return quem ? resp(200, { id: 'U9', email: quem }) : resp(401, { message: 'invalid JWT' });
      }
      // ehFundador (notas "fundador") e a contagem de vagas
      if (url.indexOf('/rest/v1/endodirect_acessos') >= 0 && url.indexOf('notes=') >= 0) return resp(200, []);
      // "já tem o plano?"
      if (url.indexOf('/rest/v1/endodirect_acessos?email=') >= 0 && metodo === 'GET') return resp(200, []);
      if (url.indexOf('/auth/v1/admin/users') >= 0) return metodo === 'POST' ? resp(200, { id: 'U1' }) : resp(200, { users: [] });
      return resp(201, []);
    }
    // carona do config (discussões/Mural): qualquer outra coisa responde vazio
    return resp(200, {});
  };
  return st;
}
async function chama(handler, corpo, headers) {
  const req = new EventEmitter();
  req.method = corpo === undefined ? 'GET' : 'POST';
  req.headers = Object.assign({ origin: 'https://www.endodirect.com.br' }, headers || {});
  if (corpo !== undefined) setImmediate(() => { req.emit('data', Buffer.from(JSON.stringify(corpo))); req.emit('end'); });
  let fim; const pronto = new Promise((r) => { fim = r; });
  const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; fim(); } };
  await handler(req, res); await pronto;
  let dados = {}; try { dados = JSON.parse(res.body || '{}'); } catch (e) {}
  return { status: res.statusCode, dados, bruto: res.body };
}
const sem = (st) => st.pagarme.map((x) => x[0]);
const normal = (lista) => JSON.stringify(lista).replace(/"due_at":"\d{4}-\d{2}-\d{2}"/g, '"due_at":"DATA"');

// ── Gabarito do brasileiro: capturado do código de 30/11/2026 (antes desta mudança) ──
const BASE_BR = { plan: 'gold', email: 'aluno@exemplo.com', name: 'Aluno Teste', document: '123.456.789-01', phone: '(11) 99999-8888', address: { zip: '01001-000', line1: 'Praça da Sé, Sé, 1', city: 'São Paulo', state: 'SP' } };
const END_BR = { line_1: 'Praça da Sé, Sé, 1', zip_code: '01001000', city: 'São Paulo', state: 'SP', country: 'BR' };
const CLI_BR = { name: 'Aluno Teste', email: 'aluno@exemplo.com', type: 'individual', document: '12345678901', document_type: 'CPF', phones: { mobile_phone: { country_code: '55', area_code: '11', number: '999998888' } } };
const CLI_BR_END = Object.assign({}, CLI_BR, { address: END_BR });
const META = { scope: 'plano:gold', plan: 'gold', cycle: 'anual', coupon: '', valor_cheio: '82800' };
const ITEM_ANUAL = [{ code: 'endo-gold-anual', amount: 82800, description: 'Endodirect — Plano Gold (anual)', quantity: 1 }];
const GABARITO = {
  cartao: [['POST /customers', CLI_BR_END], ['PUT /customers/cus_1', CLI_BR_END], ['POST /customers/cus_1/cards', { token: 'tok_1', billing_address: END_BR }],
    ['POST /orders', { customer_id: 'cus_1', items: ITEM_ANUAL, payments: [{ payment_method: 'credit_card', credit_card: { operation_type: 'auth_and_capture', installments: 12, statement_descriptor: 'ENDODIRECT', card_id: 'card_1' } }], metadata: META }]],
  pix: [['POST /customers', CLI_BR], ['PUT /customers/cus_1', CLI_BR],
    ['POST /orders', { customer_id: 'cus_1', items: ITEM_ANUAL, payments: [{ payment_method: 'pix', pix: { expires_in: 3600 } }], metadata: META }]],
  boleto: [['POST /customers', CLI_BR_END], ['PUT /customers/cus_1', CLI_BR_END],
    ['POST /orders', { customer_id: 'cus_1', items: ITEM_ANUAL, payments: [{ payment_method: 'boleto', boleto: { instructions: 'Pagar ate o vencimento.', due_at: 'DATA' } }], metadata: META }]],
  mensal: [['POST /customers', CLI_BR], ['PUT /customers/cus_1', CLI_BR], ['POST /customers/cus_1/cards', { token: 'tok_1', billing_address: END_BR }],
    ['POST /subscriptions', { customer_id: 'cus_1', payment_method: 'credit_card', interval: 'month', interval_count: 1, billing_type: 'prepaid', installments: 1, items: [{ code: 'endo-gold-mensal', description: 'Endodirect — Pacote Gold', quantity: 1, pricing_scheme: { scheme_type: 'unit', price: 9900 } }], card_id: 'card_1' }]]
};
const PEDIDOS_BR = {
  cartao: [ORDER, Object.assign({}, BASE_BR, { method: 'credit_card', installments: 12, card_token: 'tok_1', coupon: '' })],
  pix: [ORDER, Object.assign({}, BASE_BR, { method: 'pix', address: undefined })],
  boleto: [ORDER, Object.assign({}, BASE_BR, { method: 'boleto' })],
  mensal: [SUB, Object.assign({}, BASE_BR, { card_token: 'tok_1' })]
};

// ── Estrangeiro (dados fictícios) ──
const EXT = { estrangeiro: true, passaporte: 'cb 123-456', pais: 'PT', phone_country: '+351', phone: '912 345 678', document: '', address: { zip: '1100-053', line1: 'Rua Augusta, 100', city: 'Lisboa', state: 'Lisboa', country: 'PT' } };
const END_PT = { line_1: 'Rua Augusta, 100', zip_code: '1100053', city: 'Lisboa', state: 'PT', country: 'PT', line_2: 'Lisboa' };
const FONE_PT = { mobile_phone: { country_code: '351', area_code: '91', number: '2345678' } };
const compraExt = (o) => Object.assign({ plan: 'gold', email: 'aluna@exemplo.com', name: 'Aluna Teste', method: 'credit_card', installments: 12, card_token: 'tok_1', coupon: '' }, EXT, o || {});

(async function () {
  // ── 1. Brasileiro: igual ao de antes ──────────────────────────────────────
  for (const k of Object.keys(PEDIDOS_BR)) {
    for (const variante of [{}, { estrangeiro: false }, { estrangeiro: 'true', passaporte: 'XX99999' }]) {
      const st = cenario();
      const corpo = Object.assign({}, PEDIDOS_BR[k][1], variante);
      const r = await chama(PEDIDOS_BR[k][0], corpo);
      ok(r.status === 200 && r.dados.ok === true, 'brasileiro ' + k + ' ' + JSON.stringify(variante) + ': passa (veio ' + r.status + ' ' + r.bruto + ')');
      ok(normal(st.pagarme) === normal(GABARITO[k]), 'brasileiro ' + k + ' ' + JSON.stringify(variante) + ': pedidos ao pagar.me iguais aos de antes\n  veio:     ' + normal(st.pagarme) + '\n  esperado: ' + normal(GABARITO[k]));
      ok(st.reservasUrl.length === 0, 'brasileiro ' + k + ': sem cupom, a reserva nem é consultada');
    }
  }

  // ── 2. Estrangeiro no cartão (anual) ────────────────────────────────────────
  {
    const st = cenario();
    const r = await chama(ORDER, compraExt());
    ok(r.status === 200 && r.dados.ok === true && r.dados.status === 'paid', 'estrangeiro anual: pago no cartão (veio ' + r.status + ' ' + r.bruto + ')');
    const cli = st.pagarme.find((x) => x[0] === 'POST /customers');
    const esperado = { name: 'Aluna Teste', email: 'aluna@exemplo.com', type: 'individual', document: 'CB123456', document_type: 'PASSPORT', phones: FONE_PT, address: END_PT };
    ok(cli && JSON.stringify(cli[1]) === JSON.stringify(esperado), 'estrangeiro anual: cliente com PASSPORT, país PT e telefone +351 (veio ' + JSON.stringify(cli && cli[1]) + ')');
    const put = st.pagarme.find((x) => x[0] === 'PUT /customers/cus_1');
    ok(put && JSON.stringify(put[1]) === JSON.stringify(esperado), 'estrangeiro anual: o PUT do cliente repete o passaporte (cliente já existente pelo e-mail)');
    const card = st.pagarme.find((x) => x[0] === 'POST /customers/cus_1/cards');
    ok(card && JSON.stringify(card[1].billing_address) === JSON.stringify(END_PT), 'estrangeiro anual: endereço de cobrança do cartão em Portugal, sem CEP/UF brasileiros');
    const ped = st.pagarme.find((x) => x[0] === 'POST /orders');
    ok(ped && ped[1].payments[0].payment_method === 'credit_card' && ped[1].items[0].amount === 82800 && ped[1].metadata.estrangeiro === '1' && ped[1].metadata.pais === 'PT' && ped[1].metadata.scope === 'plano:gold', 'estrangeiro anual: pedido no cartão, preço normal, metadata marca o país');
    ok(!/"CPF"|"country":"BR"|"country_code":"55"/.test(JSON.stringify(st.pagarme)), 'estrangeiro anual: nada de CPF, BR ou +55 nos pedidos');
  }
  {
    // região em sigla (ex.: Ontário, ON) vai no state; sem região, o state é a sigla do país
    let st = cenario();
    await chama(ORDER, compraExt({ pais: 'CA', phone_country: '1', phone: '4165550000', address: { zip: 'M5V 2T6', line1: 'King St W, 1', city: 'Toronto', state: 'on', country: 'CA' } }));
    let cli = st.pagarme.find((x) => x[0] === 'POST /customers');
    ok(cli && cli[1].address.state === 'ON' && cli[1].address.zip_code === 'M5V2T6' && cli[1].address.country === 'CA' && !('line_2' in cli[1].address) && cli[1].phones.mobile_phone.country_code === '1', 'estrangeiro: sigla da região no state, código postal alfanumérico, país CA (veio ' + JSON.stringify(cli && cli[1].address) + ')');
    st = cenario();
    await chama(ORDER, compraExt({ address: { zip: '1100-053', line1: 'Rua Augusta, 100', city: 'Lisboa', state: '', country: 'PT' } }));
    cli = st.pagarme.find((x) => x[0] === 'POST /customers');
    ok(cli && cli[1].address.state === 'PT' && !('line_2' in cli[1].address), 'estrangeiro: sem região, o state é a sigla do país e não há line_2');
  }

  // ── 2b. Estrangeiro no mensal (subscribe.js) ───────────────────────────────
  {
    const st = cenario();
    const corpo = Object.assign({ plan: 'gold', email: 'aluna@exemplo.com', name: 'Aluna Teste', card_token: 'tok_1' }, EXT);
    const r = await chama(SUB, corpo);
    ok(r.status === 200 && r.dados.ok === true, 'estrangeiro mensal: assinatura criada (veio ' + r.status + ' ' + r.bruto + ')');
    const cli = st.pagarme.find((x) => x[0] === 'POST /customers');
    ok(cli && cli[1].document === 'CB123456' && cli[1].document_type === 'PASSPORT' && cli[1].type === 'individual' && JSON.stringify(cli[1].phones) === JSON.stringify(FONE_PT), 'estrangeiro mensal: cliente com PASSPORT e telefone +351');
    const card = st.pagarme.find((x) => x[0] === 'POST /customers/cus_1/cards');
    ok(card && JSON.stringify(card[1].billing_address) === JSON.stringify(END_PT), 'estrangeiro mensal: endereço de cobrança em Portugal');
    ok(sem(st).indexOf('POST /subscriptions') >= 0, 'estrangeiro mensal: a assinatura sai no cartão');
  }

  // ── 3. Estrangeiro sem cartão, ou com dados faltando: 400 sem cobrar ───────
  for (const m of ['pix', 'boleto']) {
    const st = cenario({ reservas: [{ email: 'aluna@exemplo.com', valida_ate: new Date(Date.now() + 10 * DIA).toISOString() }] });
    const r = await chama(ORDER, compraExt({ method: m, card_token: '', coupon: 'FUNDADOR' }));
    ok(r.status === 400 && r.dados.code === 'estrangeiro_so_cartao' && /Pix e boleto exigem CPF/.test(r.dados.error || '') && /cartão de crédito/.test(r.dados.error || ''), 'estrangeiro + ' + m + ': 400 com mensagem clara (veio ' + r.status + ' ' + r.bruto + ')');
    ok(st.pagarme.length === 0 && st.supabase.length === 0, 'estrangeiro + ' + m + ': nem pagar.me nem banco são chamados');
  }
  {
    const st = cenario();
    const r = await chama(SUB, Object.assign({ plan: 'gold', email: 'aluna@exemplo.com', name: 'Aluna', card_token: 'tok_1', method: 'pix' }, EXT));
    ok(r.status === 400 && r.dados.code === 'estrangeiro_so_cartao' && st.pagarme.length === 0, 'estrangeiro mensal + pix: 400 sem cobrar');
  }
  const faltas = [
    ['sem passaporte', { passaporte: '' }, 'passaporte_invalido'],
    ['passaporte curto', { passaporte: 'AB12' }, 'passaporte_invalido'],
    ['passaporte longo', { passaporte: 'A'.repeat(21) }, 'passaporte_invalido'],
    ['sem país', { pais: '', address: Object.assign({}, EXT.address, { country: '' }) }, 'pais_invalido'],
    ['sem telefone', { phone: '' }, 'telefone_invalido'],
    ['sem código do país no telefone', { phone_country: '' }, 'telefone_invalido'],
    ['sem cidade', { address: Object.assign({}, EXT.address, { city: '' }) }, 'endereco_incompleto'],
    ['sem código postal', { address: Object.assign({}, EXT.address, { zip: '' }) }, 'endereco_incompleto']
  ];
  for (const [nome, o, code] of faltas) {
    const st = cenario();
    const r = await chama(ORDER, compraExt(o));
    ok(r.status === 400 && r.dados.code === code && st.pagarme.length === 0, 'estrangeiro ' + nome + ': 400 ' + code + ' sem cobrar (veio ' + r.status + ' ' + r.bruto + ')');
  }

  // ── 4. Reserva de Sócio-fundador, com a oferta já encerrada ────────────────
  ok(FOUNDER.founderNoPrazo() === false, 'cenário: a oferta de Sócio-fundador já está fora do prazo');
  const futuro = new Date(Date.now() + 14 * DIA).toISOString();
  const pedidoFundador = (email, o) => Object.assign({}, PEDIDOS_BR.cartao[1], { email: email, coupon: 'FUNDADOR' }, o || {});
  {
    const st = cenario({ reservas: [{ email: 'reservada@exemplo.com', valida_ate: futuro }] });
    const r = await chama(ORDER, pedidoFundador('Reservada@Exemplo.com'));
    const ped = st.pagarme.find((x) => x[0] === 'POST /orders');
    ok(r.status === 200 && r.dados.ok === true && ped && ped[1].items[0].amount === 54000 && ped[1].metadata.coupon === 'FUNDADOR', 'reservado fora do prazo: paga o preço de fundador, R$ 540 (veio ' + r.status + ' ' + r.bruto + ')');
    ok(st.reservasUrl.length === 1 && /email=ilike\.reservada%40exemplo\.com/.test(st.reservasUrl[0]) && /valida_ate=gt\./.test(st.reservasUrl[0]), 'reserva: consulta pelo e-mail do pedido e só a reserva dentro do prazo (' + st.reservasUrl[0] + ')');
  }
  {
    const st = cenario({ reservas: [{ email: 'reservada@exemplo.com', valida_ate: futuro }] });
    const r = await chama(ORDER, pedidoFundador('outro@exemplo.com'));
    ok(r.status === 400 && r.dados.code === 'fundador_encerrado' && st.pagarme.length === 0, 'não reservado fora do prazo: 400 fundador_encerrado, sem cobrar (veio ' + r.status + ' ' + r.bruto + ')');
  }
  {
    const st = cenario({ reservas: [{ email: 'reservada@exemplo.com', valida_ate: new Date(Date.now() - DIA).toISOString() }] });
    const r = await chama(ORDER, pedidoFundador('reservada@exemplo.com'));
    ok(r.status === 400 && r.dados.code === 'fundador_encerrado' && st.pagarme.length === 0, 'reserva vencida: não libera');
  }
  {
    // banco que devolve linhas sem filtrar: vencida e de outro e-mail não passam pela conferência em JS
    const st = cenario({ reservasCru: [{ email: 'reservada@exemplo.com', valida_ate: new Date(Date.now() - DIA).toISOString() }, { email: 'aXb@exemplo.com', valida_ate: futuro }] });
    const r1 = await chama(ORDER, pedidoFundador('reservada@exemplo.com'));
    const r2 = await chama(ORDER, pedidoFundador('a_b@exemplo.com'));
    ok(r1.status === 400 && r2.status === 400 && st.pagarme.length === 0, 'reserva: o "_" curinga do ilike não libera o e-mail de outra pessoa, e linha vencida não vale');
  }
  {
    const st = cenario({ reservaCai: true });
    const r = await chama(ORDER, pedidoFundador('reservada@exemplo.com'));
    ok(r.status === 400 && r.dados.code === 'fundador_encerrado' && st.pagarme.length === 0, 'reserva: banco fora do ar não libera o preço de fundador');
  }
  {
    // o caso real: estrangeira, sem CPF, com a vaga reservada, no cartão
    const st = cenario({ reservas: [{ email: 'aluna@exemplo.com', valida_ate: futuro }] });
    const r = await chama(ORDER, compraExt({ coupon: 'FUNDADOR' }));
    const cli = st.pagarme.find((x) => x[0] === 'POST /customers');
    const ped = st.pagarme.find((x) => x[0] === 'POST /orders');
    ok(r.status === 200 && r.dados.ok === true && ped && ped[1].items[0].amount === 54000 && cli && cli[1].document_type === 'PASSPORT', 'estrangeira com vaga reservada: Gold anual a R$ 540 no cartão, com passaporte (veio ' + r.status + ' ' + r.bruto + ')');
  }
  {
    // sem reserva e sem cupom, nada muda para quem compra o Gold normal
    const st = cenario({ reservas: [{ email: 'reservada@exemplo.com', valida_ate: futuro }] });
    const r = await chama(ORDER, pedidoFundador('reservada@exemplo.com', { coupon: '' }));
    const ped = st.pagarme.find((x) => x[0] === 'POST /orders');
    ok(r.status === 200 && ped && ped[1].items[0].amount === 82800 && st.reservasUrl.length === 0, 'reservado sem o cupom: preço normal, e a reserva nem é consultada');
  }

  // ── 5. /api/checkout/config ─────────────────────────────────────────────────
  {
    const op = { reservas: [{ email: 'reservada@exemplo.com', valida_ate: futuro }], sessoes: { tok_res: 'reservada@exemplo.com', tok_outra: 'outra@exemplo.com' } };
    let st = cenario(op);
    let r = await chama(CONFIG, undefined, {});
    ok(r.status === 200 && r.dados.ok === true && !('founderReservado' in r.dados) && st.reservasUrl.length === 0, 'config sem sessão: resposta de sempre, sem founderReservado e sem consultar reservas');
    st = cenario(op);
    r = await chama(CONFIG, undefined, { authorization: 'Bearer tok_res' });
    ok(r.dados.founderReservado === true && st.reservasUrl.length === 1 && /email=ilike\.reservada%40exemplo\.com/.test(st.reservasUrl[0]), 'config com a sessão da conta reservada: founderReservado true');
    ok(r.dados.founder && r.dados.founder.enabled === false, 'config: a oferta pública continua encerrada para todos');
    st = cenario(op);
    r = await chama(CONFIG, undefined, { authorization: 'Bearer tok_outra' });
    ok(r.dados.founderReservado === false && st.reservasUrl.every((u) => u.indexOf('reservada') < 0), 'config com outra sessão: false, e a consulta é só sobre o e-mail da sessão');
    st = cenario(op);
    r = await chama(CONFIG, undefined, { authorization: 'Bearer tok_falso' });
    ok(r.dados.founderReservado === false && st.reservasUrl.length === 0, 'config com sessão inválida: false, sem consultar reservas');
    ok(!/reservada@exemplo\.com/.test(r.bruto), 'config: nunca devolve e-mail de reserva');
  }

  // ── 6. Navegador: as funções do checkout de verdade, numa vm ───────────────
  {
    function corpo(nome) {
      const i = HTML.indexOf('function ' + nome + '(');
      if (i < 0) throw new Error('função ausente no index.html: ' + nome);
      let n = 0;
      for (let k = HTML.indexOf('{', i); k < HTML.length; k++) {
        if (HTML[k] === '{') n++;
        else if (HTML[k] === '}') { n--; if (!n) return HTML.slice(i, k + 1); }
      }
      throw new Error('chaves não fecham em ' + nome);
    }
    const decl = (nome) => { const i = HTML.indexOf('var ' + nome + '='); if (i < 0) throw new Error('declaração ausente: ' + nome); return HTML.slice(i, HTML.indexOf(';', i) + 1); };
    function navegador(campos, opc) {
      opc = opc || {};
      const els = {};
      const el = (id, v) => (els[id] = { id, value: v == null ? '' : v, checked: false, style: {}, disabled: false, textContent: '', placeholder: '', innerHTML: '', options: { length: 1 }, attrs: {}, setAttribute(k, x) { this.attrs[k] = x; }, getAttribute(k) { return this.attrs[k]; } });
      ['ck-pay', 'ck-err', 'ck-doc', 'ck-phone', 'ck-cep', 'ck-uf', 'ck-addr', 'ck-numero', 'ck-city', 'ck-name', 'ck-num', 'ck-exp', 'ck-cvv', 'ck-coupon', 'ck-estr', 'ck-pass', 'ck-ddi', 'ck-iphone', 'ck-pais', 'ck-czip', 'ck-reg', 'ck-doc-fld', 'ck-pass-fld', 'ck-phone-fld', 'ck-iphone-fld', 'ck-addr-br', 'ck-pais-fld', 'ck-addr-int', 'ck-estr-nota'].forEach((id) => el(id));
      el('ck-inst', '12');
      Object.keys(campos).forEach((k) => { if (k === 'ck-estr') els[k].checked = !!campos[k]; else els[k].value = campos[k]; });
      const botoes = ['credit_card', 'pix', 'boleto'].map((m) => ({ disabled: false, getAttribute: () => m }));
      els['ck-method-row'] = { querySelectorAll: () => botoes };
      const envios = [], salvo = {};
      const ctx = {
        document: { getElementById: (id) => els[id] || null },
        currentUser: { email: 'aluno@exemplo.com', name: 'Aluno Teste' },
        _ckPlan: 'gold', _ckCycle: opc.ciclo || 'anual', _ckMethod: opc.metodo || 'credit_card', _ckPaisLista: null,
        esc: (s) => String(s), lsGet: (k) => salvo[k] || null, lsSet: (k, v) => { salvo[k] = v; }, queueRemoteStateSave() {}, notify() {},
        loadPmConfig: (cb) => cb({ enabled: true, public_key: 'pk_test_x' }),
        ckNaoConfirmado() {}, ckGrantSuccess() {}, ckStartAutoVerify() {}, ckEscopoCompra: () => 'plano:gold', ckRenderPix() {}, ckRenderBoleto() {}, ckSeg() {},
        Intl, JSON, Promise, Number, String, Array, Object, Math, Date, parseInt,
        fetch: (url, init) => {
          if (/\/tokens\?/.test(url)) return Promise.resolve({ json: () => Promise.resolve({ id: 'tok_x' }) });
          envios.push([url, init && init.body]);
          return Promise.resolve({ json: () => Promise.resolve({ ok: true, acesso: 'liberado', pix: {}, boleto: {} }) });
        }
      };
      vm.createContext(ctx);
      vm.runInContext([decl('CK_PAISES'), corpo('ckErr'), corpo('ckCouponVal'), corpo('ckEstr'), corpo('ckPaisLista'), corpo('ckPaisDdi'), corpo('ckPaisesPreenche'), corpo('ckAplicaEstr'), corpo('ckLeEstr'), corpo('ckCorpoEstr'), corpo('ckPay')].join('\n'), ctx);
      return { ctx, els, envios, salvo, botoes };
    }
    const espera = () => new Promise((r) => setTimeout(r, 20));
    const CARTAO = { 'ck-name': 'ALUNO TESTE', 'ck-num': '4111 1111 1111 1111', 'ck-exp': '12/30', 'ck-cvv': '123' };
    const BR = Object.assign({ 'ck-doc': '123.456.789-01', 'ck-phone': '(11) 99999-8888', 'ck-cep': '01001-000', 'ck-uf': 'SP', 'ck-addr': 'Praça da Sé', 'ck-numero': '1', 'ck-city': 'São Paulo' }, CARTAO);
    // Gabarito do corpo enviado pelo navegador, capturado do index.html de 30/11/2026.
    const CORPO_BR = '{"plan":"gold","method":"credit_card","installments":12,"card_token":"tok_x","email":"aluno@exemplo.com","name":"ALUNO TESTE","document":"12345678901","phone":"11999998888","address":{"zip":"01001000","line1":"Praça da Sé, 1","city":"São Paulo","state":"SP"},"coupon":""}';
    const CORPO_BR_PIX = '{"plan":"gold","method":"pix","email":"aluno@exemplo.com","name":"Aluno Teste","document":"12345678901","phone":"11999998888","coupon":""}';
    const CORPO_BR_MENSAL = '{"plan":"gold","card_token":"tok_x","email":"aluno@exemplo.com","name":"ALUNO TESTE","document":"12345678901","phone":"11999998888","address":{"zip":"01001000","line1":"Praça da Sé, 1","city":"São Paulo","state":"SP"}}';
    let n = navegador(BR); n.ctx.ckPay(); await espera();
    ok(n.envios.length === 1 && n.envios[0][0] === '/api/checkout/order' && n.envios[0][1] === CORPO_BR, 'navegador, brasileiro anual: corpo igual ao de antes (veio ' + JSON.stringify(n.envios) + ')');
    ok(n.salvo.ck_billing && !('estr' in n.salvo.ck_billing) && JSON.stringify(Object.keys(n.salvo.ck_billing)) === '["name","doc","phone","cep","uf","addr","numero","city"]', 'navegador, brasileiro: ck_billing com os mesmos campos de antes');
    n = navegador(BR, { metodo: 'pix' }); n.ctx.ckPay(); await espera();
    ok(n.envios.length === 1 && n.envios[0][1] === CORPO_BR_PIX, 'navegador, brasileiro Pix: corpo igual ao de antes (veio ' + JSON.stringify(n.envios) + ')');
    n = navegador(BR, { ciclo: 'mensal' }); n.ctx.ckPay(); await espera();
    ok(n.envios.length === 1 && n.envios[0][0] === '/api/checkout/subscribe' && n.envios[0][1] === CORPO_BR_MENSAL, 'navegador, brasileiro mensal: corpo igual ao de antes (veio ' + JSON.stringify(n.envios) + ')');
    n = navegador(BR); n.ctx.ckAplicaEstr();
    ok(n.els['ck-doc-fld'].style.display === '' && n.els['ck-pass-fld'].style.display === 'none' && n.els['ck-addr-br'].style.display === 'flex' && n.els['ck-pais-fld'].style.display === 'none' && n.els['ck-addr-int'].style.display === 'none' && n.els['ck-estr-nota'].style.display === 'none' && n.botoes.every((b) => !b.disabled), 'navegador, desmarcado: CPF, CEP/UF e Pix/boleto como sempre');

    const EST = Object.assign({ 'ck-estr': true, 'ck-pass': 'cb123456', 'ck-pais': 'PT', 'ck-ddi': '+351', 'ck-iphone': '912 345 678', 'ck-addr': 'Rua Augusta', 'ck-numero': '100', 'ck-city': 'Lisboa', 'ck-czip': '1100-053', 'ck-reg': 'Lisboa' }, CARTAO);
    n = navegador(EST); n.ctx.ckAplicaEstr();
    ok(n.els['ck-doc-fld'].style.display === 'none' && n.els['ck-pass-fld'].style.display === '' && n.els['ck-phone-fld'].style.display === 'none' && n.els['ck-iphone-fld'].style.display === '' && n.els['ck-addr-br'].style.display === 'none' && n.els['ck-pais-fld'].style.display === '' && n.els['ck-addr-int'].style.display === 'flex' && n.els['ck-estr-nota'].style.display === '', 'navegador, marcado: passaporte, país, telefone internacional e o aviso de Pix/boleto');
    ok(n.botoes[0].disabled === false && n.botoes[1].disabled === true && n.botoes[2].disabled === true, 'navegador, marcado: Pix e boleto desabilitados, cartão não');
    n.ctx.ckPay(); await espera();
    const env = n.envios[0] && JSON.parse(n.envios[0][1]);
    ok(env && env.estrangeiro === true && env.passaporte === 'CB123456' && env.pais === 'PT' && env.phone_country === '351' && env.phone === '912345678' && env.document === '' && env.method === 'credit_card' && JSON.stringify(env.address) === '{"zip":"1100-053","line1":"Rua Augusta, 100","city":"Lisboa","state":"Lisboa","country":"PT"}', 'navegador, marcado: corpo com estrangeiro, passaporte, país e telefone internacional (veio ' + JSON.stringify(env) + ')');
    ok(n.salvo.ck_billing && n.salvo.ck_billing.estr === true && n.salvo.ck_billing.pass === 'cb123456' && n.salvo.ck_billing.pais === 'PT' && n.salvo.ck_billing.ddi === '+351' && n.salvo.ck_billing.czip === '1100-053', 'navegador, marcado: o ck_billing guarda o modo estrangeiro para a próxima compra');
    n = navegador(EST, { metodo: 'pix' }); n.ctx.ckPay(); await espera();
    ok(n.envios.length === 0 && /Pix e boleto exigem CPF/.test(n.els['ck-err'].textContent), 'navegador, marcado + Pix: não envia e explica');
    n = navegador(Object.assign({}, EST, { 'ck-pass': 'AB1' })); n.ctx.ckPay(); await espera();
    ok(n.envios.length === 0 && /passaporte/.test(n.els['ck-err'].textContent), 'navegador, marcado: passaporte curto é recusado antes de tokenizar');
    n = navegador(Object.assign({}, EST, { 'ck-pais': '' })); n.ctx.ckPay(); await espera();
    ok(n.envios.length === 0 && /país/.test(n.els['ck-err'].textContent), 'navegador, marcado: sem país não envia');
    // a lista de países
    const lista = n.ctx.ckPaisLista();
    const codigos = lista.map((p) => p.c);
    ok(lista.length > 190 && new Set(codigos).size === codigos.length && codigos.every((c) => /^[A-Z]{2}$/.test(c)) && lista.every((p) => /^\d{1,4}$/.test(p.d)), 'países: lista completa, ISO-2 sem repetição e com código telefônico');
    ok(n.ctx.ckPaisDdi('PT') === '351' && n.ctx.ckPaisDdi('BR') === '55' && n.ctx.ckPaisDdi('US') === '1' && n.ctx.ckPaisDdi('AO') === '244' && n.ctx.ckPaisDdi('MZ') === '258', 'países: códigos telefônicos de Portugal, Brasil, EUA, Angola e Moçambique');
    // marcas no HTML
    ok(/<input type="checkbox" id="ck-estr"> Sou estrangeiro\(a\) \/ não tenho CPF<\/label>/.test(HTML), 'checkout: a opção "Sou estrangeiro(a) / não tenho CPF" existe');
    ok(/function ckFounderAberto\(\)\{var f=ckFounder\(\);return !!\(f&&\(f\.enabled\|\|_ckSouFundador===true\|\|_ckReservado===true\)\);\}/.test(HTML) && /fetch\('\/api\/checkout\/config',\{headers:\{Authorization:'Bearer '\+tok\}\}\)/.test(HTML) && /_ckReservado=d\.founderReservado===true;/.test(HTML), 'checkout: a conta reservada vê a oferta de fundador depois do prazo (config com a sessão)');
    ok(/if\(f&&!f\.enabled&&_ckReservado===true\)\{/.test(HTML) && /VAGA RESERVADA/.test(HTML), 'tela de planos: faixa "vaga reservada" só para a conta reservada');
  }

  terminou = true;
  console.log = consoleOriginal.log; console.error = consoleOriginal.error;
  if (falhas.length) {
    console.error('test-estrangeiro-sem-cpf: ' + falhas.length + ' falha(s)');
    falhas.forEach((f) => console.error('  ✗ ' + f));
    process.exit(1);
  }
  console.log('test-estrangeiro-sem-cpf: ok (brasileiro igual ao de antes; estrangeiro paga no cartão com passaporte e país; Pix/boleto sem CPF recusados; reserva de fundador vale fora do prazo só para o e-mail reservado)');
})().catch((e) => { consoleOriginal.error(e); process.exit(1); });
