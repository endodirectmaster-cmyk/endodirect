#!/usr/bin/env node
// FOLGA NO VENCIMENTO DO MENSAL E CONFERÊNCIA DIÁRIA COM O PAGAR.ME (17/12/2026).
// O caso: a renovação de 30/11 de uma assinante do Standard mensal foi paga (comprovante do cartão) e o webhook não
// chegou; o acesso venceu em 30/11 e ninguém viu por 17 dias. Professor: "Pode fazer a folga e resolver isso
// automaticamente".
// 🧨 Os modos de quebrar isto em silêncio:
//  - o vencimento voltar a ser a própria data da cobrança (00:00 UTC, antes da cobrança das 03h40): horas sem acesso
//    todo mês, e sem acesso de vez quando o webhook se perde;
//  - a conferência religar quem teve a ÚLTIMA cobrança recusada, ou assinatura cancelada (acesso de graça);
//  - a conferência usar uma cobrança paga de meses atrás;
//  - a conferência sobrescrever o que o webhook gravou no meio (sem a guarda do vencimento lido);
//  - a trava de nova compra contar a folga: quem teve a renovação recusada ouviria "já tem o plano" por 2 dias;
//  - o webhook e o checkout mensal deixarem de somar a folga.
'use strict';
const path = require('path');
const fs = require('fs');
const RAIZ = path.join(__dirname, '..');
const consoleOriginal = { log: console.log, error: console.error, warn: console.warn };
console.log = function () {}; console.error = function () {}; console.warn = function () {};
process.env.SUPABASE_URL = 'https://sb.teste';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv_teste';
process.env.PAGARME_SECRET_KEY = 'sk_teste';
const R = require(path.join(RAIZ, 'lib', 'assinaturas-reconcilia.js'));
const V = require(path.join(RAIZ, 'lib', 'acesso-vigente.js'));

const falhas = [];
const ok = (c, m, det) => { if (!c) falhas.push(m + (det !== undefined ? ' [' + det + ']' : '')); };
const DIA = 86400000;
const AGORA = Date.parse('2026-12-29T10:30:00Z');

// ---- 1. Folga ----
ok(R.RENOVACAO_FOLGA_DIAS === 2, 'folga de 2 dias');
ok(R.comFolga('2026-12-30T00:00:00Z') === '2027-01-01T00:00:00.000Z', '🧨 próxima cobrança + 2 dias', R.comFolga('2026-12-30T00:00:00Z'));
ok(R.comFolga('') === null && R.comFolga('lixo') === null, 'data ilegível → null');

// ---- 2. Decisão ----
const linha = (o) => Object.assign({ id: 'a1', status: 'active', tipo: 'recorrente', expires_at: '2026-12-30T00:00:00Z' }, o || {});
const sub = (o) => Object.assign({ id: 'sub_1', status: 'active', next_billing_at: '2026-12-30T00:00:00Z' }, o || {});
const paga = (o) => Object.assign({ id: 'ch_1', status: 'paid', paid_at: '2026-11-30T03:43:00Z', created_at: '2026-11-30T03:43:00Z' }, o || {});
let d = R.decidir(linha(), sub(), paga(), AGORA);
ok(d.novoFim === '2027-01-01T00:00:00.000Z' && d.religou === false, 'véspera da renovação: ganha a folga sem "religar"', JSON.stringify(d));
d = R.decidir(linha({ expires_at: '2026-11-30T00:00:00Z' }), sub(), paga(), AGORA);
ok(d.novoFim === '2027-01-01T00:00:00.000Z' && d.religou === true, '🧨 o caso real: venceu em 30/11, pago no pagar.me → religa', JSON.stringify(d));
d = R.decidir(linha({ status: 'past_due', expires_at: '2026-12-28T00:00:00Z' }), sub(), paga(), AGORA);
ok(d.novoFim && d.religou === true, 'past_due com a cobrança paga depois → religa');
ok(R.decidir(linha(), sub(), paga({ status: 'failed' }), AGORA).pula === 'ultima_cobranca_failed', '🧨 última cobrança recusada → não mexe');
ok(R.decidir(linha(), sub(), paga({ status: 'pending' }), AGORA).pula === 'ultima_cobranca_pending', 'última cobrança pendente → não mexe');
ok(R.decidir(linha(), sub({ status: 'canceled' }), paga(), AGORA).pula === 'assinatura_canceled', '🧨 assinatura cancelada → não mexe');
ok(R.decidir(linha(), null, paga(), AGORA).pula === 'assinatura_nao_achada', 'assinatura não achada → não mexe');
ok(R.decidir(linha(), sub(), null, AGORA).pula === 'sem_cobranca', 'sem cobrança → não mexe');
ok(R.decidir(linha(), sub(), paga({ paid_at: '2026-09-30T03:43:00Z', created_at: '2026-09-30T03:43:00Z' }), AGORA).pula === 'cobranca_antiga', '🧨 cobrança paga de meses atrás não vale');
ok(R.decidir(linha(), sub({ next_billing_at: '2026-12-20T00:00:00Z' }), paga({ paid_at: '2026-11-20T03:00:00Z' }), AGORA).pula === 'fim_no_passado', 'próxima cobrança vencida + folga no passado → não mexe');
ok(R.decidir(linha(), sub({ next_billing_at: '2027-12-30T00:00:00Z' }), paga({ paid_at: '2027-12-01T00:00:00Z' }), AGORA).pula === 'fim_longe_demais', 'vencimento longe demais (não é mensal) → não mexe');
ok(R.decidir(linha({ expires_at: '2027-01-01T00:00:00Z' }), sub(), paga(), AGORA).pula === 'ja_em_dia', 'já com a folga → não grava de novo');
ok(R.cobrancaMaisRecente([paga({ id: 'velha', created_at: '2026-10-30T03:40:00Z' }), paga({ id: 'nova', status: 'failed', created_at: '2026-11-30T03:43:00Z' })]).id === 'nova', '🧨 a cobrança mais recente é a de data mais nova, não a primeira da lista');

// ---- 3. Trava de nova compra: olha a próxima cobrança, sem a folga ----
const rec = (fimIso) => ({ status: 'active', tipo: 'recorrente', expires_at: fimIso });
ok(V.vigenteBloqueia(rec(new Date(AGORA + 3 * DIA).toISOString()), AGORA) === true, 'mensal em dia continua travando nova compra');
ok(V.vigenteBloqueia(rec(new Date(AGORA + 1 * DIA).toISOString()), AGORA) === false, '🧨 dentro da folga (renovação recusada), pode assinar de novo');
ok(V.vigenteBloqueia({ status: 'active', tipo: 'avulso', expires_at: new Date(AGORA + 60 * DIA).toISOString() }, AGORA) === true, 'anual com mais de 30 dias segue travando (sem mudança)');

// ---- 4. Webhook e checkout somam a folga ----
const WH = fs.readFileSync(path.join(RAIZ, 'api', 'webhooks', 'pagarme.js'), 'utf8');
const SB = fs.readFileSync(path.join(RAIZ, 'api', 'checkout', 'subscribe.js'), 'utf8');
const CRON = fs.readFileSync(path.join(RAIZ, 'api', 'cron', 'endocrine-radar.js'), 'utf8');
ok(/if \(info\.nextBilling\) \{\s*const fim = comFolga\(info\.nextBilling\);\s*if \(fim\) return fim;/.test(WH), '🧨 webhook: próxima cobrança + folga');
ok(/expires_at: nextBilling \? comFolga\(nextBilling\) : null/.test(SB), '🧨 checkout mensal: próxima cobrança + folga');
ok(/console\.error\('\[webhook\] erro tipo='/.test(WH) && /console\.log\('\[webhook\] ' \+ type \+ ' ativado assinatura='/.test(WH), 'webhook deixa rastro do pagamento e do erro (sem e-mail)');
ok(!/console\.(log|error)\([^)]*info\.email/.test(WH.slice(WH.indexOf('ativado assinatura=') - 200)), 'rastro do webhook sem e-mail');
const iConf = CRON.indexOf('assinaturas = await conferirAssinaturas()'), iRadar = CRON.indexOf('const result = await runRadar()');
ok(iConf > 0 && iRadar > iConf, '🧨 a conferência roda no cron diário, antes do radar');
ok(/religadas\.length\) \{\s*try \{\s*await sendAlert\(/.test(CRON), 'religar avisa o professor');

// ---- 5. Rodada com banco e pagar.me falsos ----
let tabela, patches, pagarme;
function resposta(status, corpo) { return { ok: status >= 200 && status < 300, status, json: async () => corpo, text: async () => JSON.stringify(corpo) }; }
global.fetch = async function (url, opts) {
  url = String(url); opts = opts || {};
  const m = (opts.method || 'GET').toUpperCase();
  if (url.indexOf('https://sb.teste/rest/v1/endodirect_acessos?') === 0) {
    if (m === 'GET') {
      ok(/provider_subscription_id=not\.is\.null/.test(url) && /status=in\.\(active,past_due\)/.test(url) && /expires_at=lt\./.test(url) && /expires_at=gt\./.test(url), 'consulta só mensais ativas/past_due perto do vencimento');
      return resposta(200, tabela.map((r) => Object.assign({}, r)));
    }
    if (m === 'PATCH') {
      const q = url.split('?')[1];
      const id = decodeURIComponent((q.match(/id=eq\.([^&]+)/) || [])[1] || '');
      const exp = decodeURIComponent((q.match(/expires_at=eq\.([^&]+)/) || [])[1] || '');
      const corpo = JSON.parse(opts.body);
      patches.push({ id, exp, corpo });
      const r = tabela.find((x) => x.id === id && x.expires_at === exp);
      if (!r) return resposta(200, []);
      Object.assign(r, corpo);
      return resposta(200, [r]);
    }
  }
  if (url.indexOf('https://api.pagar.me/core/v5/subscriptions/') === 0) {
    ok(/^Basic /.test(opts.headers.Authorization), 'pagar.me com a chave do servidor');
    const id = decodeURIComponent(url.split('/subscriptions/')[1]);
    return pagarme.subs[id] ? resposta(200, pagarme.subs[id]) : resposta(404, { message: 'not found' });
  }
  if (url.indexOf('https://api.pagar.me/core/v5/charges?subscription_id=') === 0) {
    const id = decodeURIComponent(url.split('subscription_id=')[1].split('&')[0]);
    return resposta(200, { data: pagarme.charges[id] || [] });
  }
  return resposta(500, { message: 'inesperado ' + url });
};

(async () => {
  tabela = [
    { id: 'L1', status: 'active', tipo: 'recorrente', scope: 'plano:standard', expires_at: '2026-11-30T00:00:00Z', notes: 'standard', provider_subscription_id: 'sub_pago' },
    { id: 'L2', status: 'active', tipo: 'recorrente', scope: 'plano:gold', expires_at: '2026-12-29T00:00:00Z', notes: 'gold', provider_subscription_id: 'sub_recusado' },
    { id: 'L3', status: 'active', tipo: 'recorrente', scope: 'plano:gold', expires_at: '2026-12-30T00:00:00Z', notes: 'gold', provider_subscription_id: 'sub_vespera' },
    { id: 'L4', status: 'active', tipo: 'recorrente', scope: 'plano:gold', expires_at: '2026-12-30T00:00:00Z', notes: 'gold', provider_subscription_id: 'sub_corrida' }
  ];
  patches = [];
  pagarme = {
    subs: {
      sub_pago: { id: 'sub_pago', status: 'active', next_billing_at: '2026-12-30T00:00:00Z' },
      sub_recusado: { id: 'sub_recusado', status: 'active', next_billing_at: '2027-01-29T00:00:00Z' },
      sub_vespera: { id: 'sub_vespera', status: 'active', next_billing_at: '2026-12-30T00:00:00Z' },
      sub_corrida: { id: 'sub_corrida', status: 'active', next_billing_at: '2026-12-30T00:00:00Z' }
    },
    charges: {
      sub_pago: [paga({ created_at: '2026-10-30T03:38:00Z', paid_at: '2026-10-30T03:38:00Z' }), paga()],
      sub_recusado: [paga({ created_at: '2026-11-29T03:40:00Z', paid_at: '2026-11-29T03:40:00Z' }), { id: 'ch_f', status: 'failed', created_at: '2026-12-29T03:40:00Z' }],
      sub_vespera: [paga({ created_at: '2026-11-30T03:40:00Z', paid_at: '2026-11-30T03:40:00Z' })],
      sub_corrida: [paga({ created_at: '2026-11-30T03:40:00Z', paid_at: '2026-11-30T03:40:00Z' })]
    }
  };
  // O webhook "chega no meio" para L4: o vencimento muda antes da gravação (a guarda tem de segurar).
  tabela[3].expires_at_lido = tabela[3].expires_at;
  const fetchOrig = global.fetch;
  global.fetch = async function (url, opts) {
    if (String(url).indexOf('subscription_id=sub_corrida') > 0) tabela[3].expires_at = '2027-01-31T00:00:00.000Z';
    return fetchOrig(url, opts);
  };
  const r = await R.conferirAssinaturas({ agoraMs: AGORA });
  ok(r.conferidas === 4 && r.erros === 0, 'confere as quatro', JSON.stringify(r));
  ok(tabela[0].expires_at === '2027-01-01T00:00:00.000Z' && tabela[0].status === 'active' && /renovação conferida no pagar\.me em 2026-12-29/.test(tabela[0].notes), '🧨 o caso real é religado, com nota', JSON.stringify(tabela[0]));
  ok(r.religadas.length === 1 && r.religadas[0].assinatura === 'sub_pago', 'a religada entra no aviso ao professor', JSON.stringify(r.religadas));
  ok(tabela[1].expires_at === '2026-12-29T00:00:00Z' && !patches.some((p) => p.id === 'L2'), '🧨 renovação recusada: nada muda');
  ok(tabela[2].expires_at === '2027-01-01T00:00:00.000Z' && tabela[2].notes === 'gold' && r.estendidas === 1, 'véspera: ganha a folga, sem nota');
  ok(tabela[3].expires_at === '2027-01-31T00:00:00.000Z' && r.pulos.mudou_no_meio === 1, '🧨 o que o webhook gravou no meio não é sobrescrito', JSON.stringify(r.pulos));

  // Sem chave do pagar.me: não faz nada
  global.fetch = async () => { falhas.push('chamou rede sem chave'); return resposta(500, {}); };
  delete require.cache[require.resolve(path.join(RAIZ, 'lib', 'assinaturas-reconcilia.js'))];
  process.env.PAGARME_SECRET_KEY = '';
  const R2 = require(path.join(RAIZ, 'lib', 'assinaturas-reconcilia.js'));
  const r2 = await R2.conferirAssinaturas({ agoraMs: AGORA });
  ok(r2.motivo === 'sem_chave', 'sem chave: não roda');

  console.log = consoleOriginal.log;
  if (falhas.length) { console.log('✗ Folga e conferência das assinaturas: ' + falhas.length + ' falha(s)\n  - ' + falhas.join('\n  - ')); process.exit(1); }
  console.log('✓ Folga de 2 dias no mensal e conferência diária com o pagar.me (religa só quem pagou)');
})().catch((e) => { console.log = consoleOriginal.log; console.log('✗ erro: ' + (e && e.stack || e)); process.exit(1); });
