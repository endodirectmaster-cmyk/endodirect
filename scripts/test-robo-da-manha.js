// O robô da manhã lê e grava só a parte que interessa, e marca quem recebe ANTES de mandar o e-mail.
//
// 22, 23 e 24/12/2026: o banco caiu por 30 a 45 s com o robô rodando. Cada etapa lia o acervo inteiro (21 MB) e o
// regravava inteiro para marcar um e-mail. Em 23 e 24/12 a marca se perdeu na queda, sem erro no registro, e as mesmas
// 4 pessoas receberam o mesmo e-mail em três dias seguidos. Este teste reproduz os três dias.
'use strict';
const fs = require('fs');
const path = require('path');
const { bancoFalso, resposta, semEspera, CHAVES_DO_ROBO } = require('./_banco-falso');

let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
process.env.RESEND_API_KEY = 're_teste';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_teste';
delete process.env.METRICOOL_USER_TOKEN;

const estado = require('../lib/estado-global');
const trial = require('../lib/trial-emails');
const newsletter = require('../lib/newsletter');
const instagram = require('../lib/instagram');
const alerta = require('../lib/alert');
const RAIZ = path.join(__dirname, '..');
const BASE = 'https://banco.teste';
const lanca = async (f) => { try { await f(); return ''; } catch (e) { return (e && e.message) || 'erro'; } };
const calado = async (f) => {
  const e = console.error, l = console.log; console.error = () => {}; console.log = () => {};
  try { return await f(); } finally { console.error = e; console.log = l; }
};

// Liga o banco de mentira e o serviço de e-mail; `rpcs` responde às outras funções do banco. `ordem` guarda a sequência.
function liga(b, rpcs, email) {
  const enviados = [], ordem = [];
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (u.indexOf('api.resend.com') >= 0) {
      const st = email ? email(enviados.length) : 200;
      ordem.push('email');
      if (st !== 200) return resposta(st, {});
      const corpo = JSON.parse(opts.body);
      (Array.isArray(corpo) ? corpo : [corpo]).forEach((m) => enviados.push({ to: [].concat(m.to)[0], subject: m.subject, html: m.html }));
      return resposta(200, {});
    }
    if (u.indexOf('/rpc/endodirect_robo_marcar') >= 0) ordem.push('marca');
    const r = b.responde(u, opts);
    if (r) return r;
    for (const nome of Object.keys(rpcs || {})) if (u.indexOf('/rpc/' + nome) >= 0) return resposta(200, rpcs[nome](JSON.parse((opts && opts.body) || '{}')));
    if (u.indexOf('endodirect_mural_discussoes') >= 0) return Object.assign(resposta(200, []), { headers: { get: () => '0-0/12' } });
    return resposta(200, []);
  };
  return { enviados, ordem };
}
const agora = Date.now();
const ACERVO = {
  provas: [{ id: 'q1', code: 'ENDODIRECT-9', stem: 'antiga', sourceId: 'x' }],
  diretrizes: [{ tipo: 'artigo' }, { tipo: 'capitulo' }, { tipo: 'capitulo', rascunho: 'true' }],
  adm_cursos: [{ id: 'c1' }],
  radar_avisos: [{ titulo: 'Revisão de tireoide', tipo: 'Artigo de Revisão', fonte: 'Thyroid', at: agora - 864e5, sourceId: 'r1' }],
  adm_avisos: [], radar_hidden: [], newsletter_unsub: ['saiu@x.com'], trial_emails: { 'velho@x.com': { winback: '2026-08-02' } },
  ig_stories: [{ id: 's1', status: 'queued', stem: 'Questão nova?', options: { A: 'a', B: 'b' }, answer: 'A', sub: 'Tireoide' }]
};

(async () => {
  const volta = semEspera();
  const H = { apikey: 'k' };

  // 1. Leitura de partes
  {
    const b = bancoFalso(ACERVO, (t, n) => (t === 'leitura' && n === 1 ? 520 : 0)); liga(b);
    const p = await estado.buscaPartes(BASE, H, ['trial_emails', 'newsletter_unsub', 'aovivo']);
    ok('leitura de partes: traz só o que foi pedido, com nulo no que não existe', Object.keys(p).sort().join() === 'aovivo,newsletter_unsub,trial_emails' && p.aovivo === null, JSON.stringify(p));
    ok('leitura de partes: insiste no 520 passageiro', b.conta.leitura === 2, String(b.conta.leitura));
    const b2 = bancoFalso(ACERVO, () => 401); liga(b2);
    ok('leitura de partes: 401 lança na hora', /401/.test(await lanca(() => estado.buscaPartes(BASE, H, ['trial_emails']))) && b2.conta.leitura === 1);
    global.fetch = async () => resposta(200, []);
    ok('leitura de partes: linha ausente lança, nunca vira vazio', /ausente/.test(await lanca(() => estado.buscaPartes(BASE, H, ['trial_emails']))));
    ok('leitura de partes: nome de chave estranho é recusado', !!(await lanca(() => estado.buscaPartes(BASE, H, ['a,payload']))));
  }
  // 2. Gravação de partes
  {
    const b = bancoFalso(ACERVO, (t, n) => (t === 'gravar' && n <= 3 ? 521 : 0)); liga(b);
    await estado.gravaPartes(BASE, H, { newsletter_sent: '2026-12-26' });
    ok('gravação de partes: atravessa a queda do banco (521 três vezes)', b.acervo.newsletter_sent === '2026-12-26' && b.conta.gravar === 4, String(b.conta.gravar));
    ok('gravação de partes: o resto do acervo fica como estava', b.acervo.diretrizes.length === 3 && b.acervo.provas.length === 1);
    ok('gravação de partes: chave editorial é recusada', /400/.test(await lanca(() => estado.gravaPartes(BASE, H, { diretrizes: [] }))) && b.acervo.diretrizes.length === 3);
    ok('gravação de partes: nada a gravar = nenhuma chamada', (await estado.gravaPartes(BASE, H, {})) === false && b.conta.gravar === 5);
    global.fetch = async () => resposta(200, false);
    ok('gravação de partes: resposta sem confirmação lança', /confirma/.test(await lanca(() => estado.gravaPartes(BASE, H, { newsletter_sent: 'x' }))));
    ok('as esperas cobrem uma queda de 45 s', estado.ESPERA_GRAVACAO_MS.reduce((a, x) => a + x, 0) >= 45000);
  }

  // 3. 🧨 Os três dias: banco fora do ar na hora da marca em 23 e 24, de pé em 25.
  {
    const alvos = () => ['a', 'b', 'c', 'd'].map((x) => ({ email: x + '@x.com' }));
    const recebidos = [];
    let acervo = ACERVO;
    for (const fora of [true, true, false, false]) {
      const b = bancoFalso(acervo, (t) => (t === 'marcar' && fora ? 520 : 0));
      const l = liga(b, { endodirect_winback_targets: alvos });
      const r = await calado(() => trial.sendWinbackNovidades());
      l.enviados.forEach((e) => recebidos.push(e.to));
      if (fora) ok('banco fora do ar na hora da marca: nenhum e-mail sai', l.enviados.length === 0 && r.sent === false && r.reason === 'marca_nao_gravada', JSON.stringify(r));
      acervo = b.acervo;
    }
    ok('🧨 em quatro rodadas, cada pessoa recebe a campanha UMA vez', recebidos.length === 4 && new Set(recebidos).size === 4, recebidos.join(','));
  }
  // 4. A marca vem antes do e-mail, em todas as etapas
  {
    const casos = [
      ['degustação', () => trial.sendTrialEmails(), { endodirect_trial_email_targets: () => [{ email: 'a@x.com', kind: 'warn', days_left: 2 }, { email: 'velho@x.com', kind: 'winback' }, { email: 'c@x.com', kind: 'winback' }] }, 2],
      ['novidades', () => trial.sendWinbackNovidades(), { endodirect_winback_targets: () => [{ email: 'a@x.com' }] }, 1],
      ['reengajamento de 14 dias', () => trial.sendReengajamento(), { endodirect_reengajamento_alvos: () => [{ email: 'a@x.com', nome: 'Ana' }, { email: 'saiu@x.com' }] }, 1],
      ['reengajamento de 3 dias', () => trial.sendReengajamento({ dias: 3, cooldown: 21, chave: trial.REENG_CEDO_CHAVE }), { endodirect_reengajamento_alvos: () => [{ email: 'a@x.com' }] }, 1],
      ['renovação', () => trial.sendRenovacao(), { endodirect_renovacao_alvos: (c) => (c.p_janela === 7 ? [{ email: 'a@x.com', chave: 'renov_7_2027-01-01', dias_para_vencer: 7, vence_em: '2027-01-01' }] : []) }, 1]
    ];
    for (const [nome, roda, rpcs, quantos] of casos) {
      const b = bancoFalso(ACERVO), l = liga(b, rpcs);
      await calado(roda);
      ok(nome + ': envia', l.enviados.length === quantos, l.enviados.length + ' de ' + quantos);
      ok(nome + ': a marca vem antes do e-mail', l.ordem[0] === 'marca' && l.ordem.indexOf('email') > 0, l.ordem.join(' > '));
      ok(nome + ': quem pediu para sair não recebe', l.enviados.every((e) => e.to !== 'saiu@x.com'));
      ok(nome + ': não lê nem regrava o acervo inteiro', b.leituras.every((s) => s !== 'payload') && b.inteiras === 0, b.leituras.join(' | '));
      ok(nome + ': o histórico de quem já tinha marca continua', b.acervo.trial_emails['velho@x.com'].winback === '2026-08-02');
      // Serviço de e-mail recusou tudo: a marca sai, e a pessoa recebe na rodada seguinte.
      const b2 = bancoFalso(ACERVO); liga(b2, rpcs, () => 500);
      await calado(roda);
      const limpo = JSON.stringify(b2.acervo.trial_emails['a@x.com'] || {}) === '{}';
      ok(nome + ': e-mail recusado devolve a marca', limpo, JSON.stringify(b2.acervo.trial_emails));
      const l3 = liga(b2, rpcs);
      await calado(roda);
      ok(nome + ': e a pessoa recebe na rodada seguinte', l3.enviados.some((e) => e.to === 'a@x.com'));
    }
  }
  // 5. Ninguém a quem mandar: nenhuma gravação (até 25/12 o robô regravava 21 MB com zero e-mails)
  {
    const b = bancoFalso(ACERVO); liga(b, { endodirect_trial_email_targets: () => [{ email: 'velho@x.com', kind: 'winback' }] });
    const r = await calado(() => trial.sendTrialEmails());
    ok('todos já receberam: nada é gravado', r.warn === 0 && r.winback === 0 && !b.conta.marcar && !b.conta.gravar && !b.inteiras, JSON.stringify(b.conta));
  }
  // 6. Os números do e-mail vêm da contagem do banco; contagem que falha não anuncia zero
  {
    const b = bancoFalso(ACERVO), l = liga(b, { endodirect_winback_targets: () => [{ email: 'a@x.com' }] });
    await calado(() => trial.sendWinbackNovidades());
    ok('conta 1 estudo e 1 capítulo (rascunho fora)', /1 estudos/.test(l.enviados[0].html) && /1 capítulos/.test(l.enviados[0].html));
  }
  // 7. Questão do Dia: grava a fila e soma a questão ao Banco, sem mandar o Banco inteiro
  {
    const b = bancoFalso(ACERVO); liga(b);
    const r = await instagram.autoPostDailyQotd(new Date('2026-12-26T10:31:00Z'));
    const g = b.gravacoes[0] || { p_partes: {}, p_provas_novas: [] };
    ok('Questão do Dia: publica e grava uma vez', r.posted === true && b.gravacoes.length === 1, JSON.stringify(r));
    ok('Questão do Dia: a questão entra no Banco no mesmo save, com o número seguinte', b.acervo.provas.length === 2 && b.acervo.provas[1].code === 'ENDODIRECT-10' && g.p_provas_novas.length === 1);
    ok('Questão do Dia: o Banco inteiro não vai na gravação', !('provas' in g.p_partes) && Object.keys(g.p_partes).sort().join() === 'ig_stories,qotd_autopost_date');
    const b2 = bancoFalso(ACERVO, (t) => (t === 'gravar' ? 520 : 0)); liga(b2);
    const r2 = await calado(() => instagram.autoPostDailyQotd(new Date('2026-12-26T10:31:00Z')));
    ok('Questão do Dia: gravação que falhou não conta como publicada', r2.posted === false, JSON.stringify(r2));
    const b3 = bancoFalso({ trial_emails: {} }); liga(b3);
    const r3 = await calado(() => instagram.autoPostDailyQotd(new Date('2026-12-26T10:31:00Z')));
    ok('Questão do Dia: sem Banco e sem fila na leitura, não grava', r3.posted === false && !b3.conta.gravar);
  }
  // 8. Descadastro e aviso de feed mudo
  {
    const b = bancoFalso(ACERVO); liga(b);
    ok('descadastro entra na lista', (await newsletter.addUnsubscribe('Novo@X.com')) === true && b.acervo.newsletter_unsub.join() === 'saiu@x.com,novo@x.com');
    await newsletter.addUnsubscribe('novo@x.com');
    ok('descadastro repetido não grava de novo', b.conta.gravar === 1);
    const b2 = bancoFalso(ACERVO); liga(b2);
    await calado(() => alerta.alertarFeedsMudos([{ nome: 'FDA', ok: false, status: 500 }]));
    ok('aviso de feed mudo grava só a própria chave', b2.gravacoes.length === 1 && Object.keys(b2.gravacoes[0].p_partes).join() === 'radar_feeds_aviso' && !!b2.acervo.radar_feeds_aviso);
    await calado(() => alerta.alertarFeedsMudos([]));
    ok('feed de volta limpa o aviso', !b2.acervo.radar_feeds_aviso);
  }

  // 9. Nenhuma rotina ligada ao robô volta a regravar o acervo inteiro
  {
    const fora = [];
    fs.readdirSync(path.join(RAIZ, 'lib')).filter((f) => f.endsWith('.js') && f !== 'podcasts.js').forEach((f) => {   // podcasts: desligado em 21/12/2026
      const src = fs.readFileSync(path.join(RAIZ, 'lib', f), 'utf8');
      if (/endodirect_global_state\?(on_conflict=id|id=eq\.main`,\s*\{\s*method)/.test(src)) fora.push(f);
    });
    ok('🧨 nenhum arquivo de lib/ regrava o acervo inteiro', fora.length === 0, fora.join(', '));
  }
  // 10. As funções do banco
  {
    const sql = fs.readFileSync(path.join(RAIZ, 'supabase', 'robo-da-manha.sql'), 'utf8');
    const lista = ((/permitidas constant text\[\] := array\[([\s\S]*?)\]/.exec(sql) || [])[1] || '').match(/'[a-z_]+'/g) || [];
    ok('as chaves do robô são as mesmas aqui e no banco', lista.map((s) => s.slice(1, -1)).sort().join() === CHAVES_DO_ROBO.slice().sort().join());
    ['provas', 'diretrizes', 'adm_cursos', 'fc_shared', 'mm_shared', 'adm_avisos', 'trial_emails'].forEach((k) => ok('a chave ' + k + ' não é do robô', lista.indexOf("'" + k + "'") < 0));
    ['endodirect_robo_gravar', 'endodirect_robo_marcar', 'endodirect_robo_contagens', 'endodirect_reengajamento_alvos'].forEach((f) => {
      ok(f + ': fechada para visitante e aluno', new RegExp('revoke all on function public\\.' + f + '\\([^)]*\\) from public, anon, authenticated').test(sql));
      ok(f + ': aberta só para o servidor', new RegExp('grant execute on function public\\.' + f + '\\([^)]*\\) to service_role').test(sql));
    });
    ok('🧨 a busca dos assinantes parados lê o livro de envios uma vez só', /with ledger as materialized \(/.test(sql));
  }
  volta();
  if (bad) { console.error('\n' + bad + ' verificação(ões) do robô da manhã falharam.'); process.exit(1); }
  console.log('Robô da manhã: OK (lê e grava só a parte que interessa; a marca vem antes do e-mail)');
})().catch((e) => { console.error(e); process.exit(1); });
