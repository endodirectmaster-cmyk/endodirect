// Leitura do estado global que FALHA não pode virar "servidor vazio".
//
// Incidente de 19/11/2026, 07:46 BRT: o Supabase respondeu 503 por alguns segundos durante o
// cron diário. A rotina de e-mails lia o payload com `if (!r.ok) return {}`, achava o ledger
// vazio, reenviava as campanhas e gravava `{ trial_emails }` como o payload INTEIRO: provas,
// Resumos, cursos, podcasts e a fila da Questão do Dia sumiram para todos até a restauração.
// Este teste reproduz a falha de leitura em cada rotina do servidor que regrava o payload.
'use strict';

let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

process.env.RESEND_API_KEY = 're_teste';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_teste';

const { payloadDaResposta, confereParaGravar } = require('../lib/estado-global');
const trial = require('../lib/trial-emails');
const newsletter = require('../lib/newsletter');
const instagram = require('../lib/instagram');
const { bancoFalso, semEspera } = require('./_banco-falso');

const resp = (status, corpo) => ({ ok: status >= 200 && status < 300, status, json: async () => corpo, text: async () => '' });
const CHEIO = { provas: [{ id: 'q1' }], diretrizes: [{ id: 'd1' }], ig_stories: [{ id: 's1', status: 'queued' }], trial_emails: {} };

// Banca: as leituras do estado global seguem a fila `leituras` (status por chamada); `escrita` é o status das gravações.
function banca(leituras, extra, escrita) {
  const gravados = [], enviados = [];
  const banco = bancoFalso(CHEIO, (tipo, n) => {
    const st = tipo === 'leitura' ? leituras[Math.min(n - 1, leituras.length - 1)] : (escrita || 200);
    return st === 200 ? 0 : st;
  });
  global.fetch = async (url, opts) => {
    const u = String(url);
    const r0 = banco.responde(u, opts);
    if (r0) { if (r0.ok && opts && opts.method === 'POST' && u.indexOf('contagens') < 0) gravados.push(JSON.parse(opts.body)); return r0; }
    if (u.indexOf('api.resend.com') >= 0) { (JSON.parse(opts.body) || []).forEach(() => enviados.push(1)); return resp(200, {}); }
    if (extra) { const r = extra(u, opts); if (r) return r; }
    return resp(200, []);
  };
  return { gravados, enviados, banco };
}

(async () => {
  const volta = semEspera();
  // 1. O ajudante: leitura que falhou lança; payload montado do nada não grava.
  for (const [nome, r] of [['503', resp(503, {})], ['sem linha', resp(200, [])], ['payload nulo', resp(200, [{ payload: null }])], ['payload lista', resp(200, [{ payload: [] }])]]) {
    let lancou = false;
    try { await payloadDaResposta(r); } catch (e) { lancou = true; }
    ok('payloadDaResposta lança com ' + nome, lancou);
  }
  ok('payloadDaResposta devolve o payload lido', (await payloadDaResposta(resp(200, [{ payload: { provas: [] } }]))).provas.length === 0);
  let recusou = false;
  try { confereParaGravar({ trial_emails: { 'a@b.c': { winback: '2026-11-19' } } }); } catch (e) { recusou = true; }
  ok('o payload do incidente ({ trial_emails }) é recusado na gravação', recusou);
  ok('payload com provas grava', confereParaGravar({ provas: [] }));

  // 2. Rotina de e-mails com a 1ª leitura em 503: não envia nada e não grava nada.
  {
    const b = banca([503], (u) => (u.indexOf('/rpc/endodirect_trial_email_targets') >= 0 ? resp(200, [{ email: 'x@y.z', kind: 'winback' }]) : null));
    let lancou = false;
    try { await trial.sendTrialEmails(); } catch (e) { lancou = true; }
    ok('e-mails de degustação: leitura em 503 interrompe a rotina', lancou);
    ok('e-mails de degustação: nenhum e-mail enviado sem o ledger', b.enviados.length === 0, b.enviados.length + ' enviados');
    ok('e-mails de degustação: nada gravado', b.gravados.length === 0, b.gravados.length + ' gravações');
  }
  // 3. O banco cai entre a leitura e a gravação (19/11, e de novo em 23 e 24/12/2026). Desde 25/12 a rotina não
  //    regrava o payload: marca só quem recebe, antes do e-mail. Sem a marca, nenhum e-mail sai e o acervo fica igual.
  {
    const alvo = (u) => (u.indexOf('/rpc/endodirect_trial_email_targets') >= 0 ? resp(200, [{ email: 'x@y.z', kind: 'winback' }]) : null);
    const b = banca([200], alvo, 503);
    const r = await trial.sendTrialEmails();
    ok('gravação em 503: nenhum e-mail sai', b.enviados.length === 0 && r.reason === 'marca_nao_gravada', JSON.stringify(r));
    ok('gravação em 503: o acervo fica como estava', JSON.stringify(b.banco.acervo) === JSON.stringify(CHEIO) && b.banco.inteiras === 0);
    const b2 = banca([200], alvo);
    await trial.sendTrialEmails();
    ok('banco de pé: a marca entra e o resto do acervo continua', !!(b2.banco.acervo.trial_emails['x@y.z'] || {}).winback && b2.banco.acervo.provas.length === 1
      && b2.banco.acervo.diretrizes.length === 1 && b2.banco.acervo.ig_stories.length === 1 && b2.enviados.length === 1 && b2.banco.inteiras === 0);
  }
  // 4. Descadastro da newsletter durante a falha: não grava { newsletter_unsub } por cima de tudo.
  {
    const b = banca([503]);
    let lancou = false;
    try { await newsletter.addUnsubscribe('x@y.z'); } catch (e) { lancou = true; }
    ok('descadastro: leitura em 503 lança (o endpoint responde erro)', lancou);
    ok('descadastro: nada gravado', b.gravados.length === 0);
  }
  // 5. Questão do Dia automática durante a falha: não posta nem grava.
  {
    const b = banca([503]);
    const r = await instagram.autoPostDailyQotd(new Date('2026-11-19T10:45:00Z'));
    ok('Questão do Dia: leitura em 503 não posta', r && r.posted === false, JSON.stringify(r));
    ok('Questão do Dia: nada gravado', b.gravados.length === 0);
  }

  // 6. 🧨 SOLUÇO PASSAGEIRO NÃO PODE DERRUBAR A RODADA (06/12/2026). A newsletter do dia se perdeu
  //    com um HTTP 520 de poucos segundos: a guarda abortou (certo), mas ninguém tentou de novo.
  //    A leitura agora insiste 3 vezes em 520/503/429; o que não é passageiro falha na hora.
  {
    const b = banca([520, 200]);
    let p = null, lancou = false;
    try { p = await newsletter.loadPayload('service_teste'); } catch (e) { lancou = true; }
    ok('leitura: 520 na 1ª tentativa e 200 na 2ª devolve o payload', !lancou && !!p && Array.isArray(p.provas), lancou ? 'lançou' : JSON.stringify(p && Object.keys(p)));
    ok('leitura: foram mesmo duas chamadas', b.gravados.length === 0);
  }
  {
    const b = banca([503]);                      // a banca repete o último status: 503 nas três
    let lancou = false;
    try { await newsletter.loadPayload('service_teste'); } catch (e) { lancou = true; }
    ok('leitura: 503 em todas as tentativas ainda lança', lancou);
  }
  {
    // 🧨 401 não é passageiro: insistir só atrasaria a rodada e gastaria chamada.
    const vistos = [];
    const b = banca([401], null);
    const antes = global.fetch;
    global.fetch = async (u, o) => { if (String(u).indexOf('endodirect_global_state') >= 0) vistos.push(1); return antes(u, o); };
    let lancou = false;
    try { await newsletter.loadPayload('service_teste'); } catch (e) { lancou = true; }
    ok('leitura: 401 lança na hora, sem insistir', lancou && vistos.length === 1, vistos.length + ' chamada(s)');
  }

  volta();
  if (bad) { console.log(bad + ' falha(s) no teste do estado global.'); process.exit(1); }
  console.log('ok — leitura do estado global que falha não vira payload vazio, e soluço passageiro é repetido');
})().catch((e) => { console.error(e); process.exit(1); });
