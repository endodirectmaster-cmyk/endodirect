// Endodirect — folga no vencimento das assinaturas mensais e conferência diária com o pagar.me.
// =====================================================================
// ⚠️ POR QUE EXISTE (17/12/2026). Uma assinante do Standard mensal ficou sem acesso desde 30/11: o pagar.me cobrou a
// renovação (comprovante do cartão: R$ 69,00, "PG *ENDODIRECT", 30/11 às 00h43 de Brasília), mas o aviso do pagamento
// (webhook) não chegou ao site, e a linha de endodirect_acessos ficou com o vencimento de 30/11. Ninguém viu: o site só
// sabe da renovação pelo webhook, e o webhook que não chega não deixa rastro. Ela escreveu ao suporte 17 dias depois.
// Professor (17/12/2026): "Pode fazer a folga e resolver isso automaticamente".
//
// Duas peças:
//  1. FOLGA: o vencimento gravado passa a ser a próxima cobrança + RENOVACAO_FOLGA_DIAS. Antes era a próxima cobrança
//     (00:00 UTC do dia), e o pagar.me cobra por volta das 03h40 UTC: todo mês o assinante ficava umas 3 h e meia sem
//     acesso até o webhook chegar. Vale no webhook (computePeriodEnd), no checkout mensal e aqui.
//  2. CONFERÊNCIA DIÁRIA (cron do radar, antes de tudo): para cada assinatura mensal que vence até amanhã (ou venceu há
//     até 40 dias), pergunta ao pagar.me. Assinatura ativa com a ÚLTIMA cobrança paga → vencimento = próxima cobrança +
//     folga. Última cobrança recusada, pendente ou assinatura cancelada → não mexe (o acesso acaba no vencimento, como
//     antes). Quando religa um acesso que já tinha vencido ou estava past_due, avisa o professor por e-mail: é sinal de
//     webhook que não chegou.
// Só código do servidor (service role e chave do pagar.me nas variáveis da Vercel). Nada de e-mail de aluno no log.
// =====================================================================
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;
const PAGARME_API = 'https://api.pagar.me/core/v5';
const SECRET_KEY = process.env.PAGARME_SECRET_KEY || '';

const RENOVACAO_FOLGA_DIAS = 2;
const DIA_MS = 86400000;
const MENSAL_MAX_DIAS = 40;   // ciclo mensal: a cobrança paga do ciclo vem até 40 dias antes da próxima
const JANELA_PASSADO_DIAS = 40; // confere também quem venceu há até 40 dias (webhook perdido de um ciclo inteiro)
const MAX_POR_RODADA = 25;
const TIMEOUT_MS = 8000;

// Próxima cobrança (ISO) → vencimento gravado (ISO), com a folga. Data ilegível → null.
function comFolga(iso) {
  const t = Date.parse(iso || '');
  if (isNaN(t)) return null;
  return new Date(t + RENOVACAO_FOLGA_DIAS * DIA_MS).toISOString();
}

// A cobrança mais recente da lista (pela data de criação; o pagar.me já lista da mais nova, mas não confiamos nisso).
function cobrancaMaisRecente(lista) {
  const arr = Array.isArray(lista) ? lista.filter(Boolean) : [];
  let melhor = null, tMelhor = -Infinity;
  arr.forEach((c) => {
    const t = Date.parse(c.created_at || c.updated_at || '');
    const tt = isNaN(t) ? -Infinity : t;
    if (!melhor || tt > tMelhor) { melhor = c; tMelhor = tt; }
  });
  return melhor;
}

// Decisão pura (testada): a linha do banco, a assinatura e a cobrança mais recente do pagar.me.
// Devolve { novoFim, religou } para gravar, ou { pula: motivo }.
function decidir(row, sub, cobranca, agoraMs) {
  const agora = typeof agoraMs === 'number' ? agoraMs : Date.now();
  if (!row || !row.id) return { pula: 'linha_invalida' };
  if (!sub || !sub.id) return { pula: 'assinatura_nao_achada' };
  const st = String(sub.status || '').toLowerCase();
  if (st !== 'active') return { pula: 'assinatura_' + (st || 'sem_status') };
  if (!cobranca) return { pula: 'sem_cobranca' };
  const cst = String(cobranca.status || '').toLowerCase();
  if (cst !== 'paid') return { pula: 'ultima_cobranca_' + (cst || 'sem_status') };
  const prox = Date.parse(sub.next_billing_at || '');
  if (isNaN(prox)) return { pula: 'sem_proxima_cobranca' };
  const pagoEm = Date.parse(cobranca.paid_at || cobranca.created_at || '');
  // A cobrança paga tem de ser do ciclo que termina na próxima cobrança (não uma de meses atrás).
  if (isNaN(pagoEm) || pagoEm < prox - MENSAL_MAX_DIAS * DIA_MS) return { pula: 'cobranca_antiga' };
  const novoFim = prox + RENOVACAO_FOLGA_DIAS * DIA_MS;
  if (novoFim <= agora) return { pula: 'fim_no_passado' };
  if (novoFim > agora + (MENSAL_MAX_DIAS + RENOVACAO_FOLGA_DIAS) * DIA_MS) return { pula: 'fim_longe_demais' };
  const atual = row.expires_at ? Date.parse(row.expires_at) : NaN;
  const ativa = String(row.status || '') === 'active';
  if (ativa && !isNaN(atual) && atual >= novoFim) return { pula: 'ja_em_dia' };
  // "Religou" = o aluno estava (ou estaria agora) sem acesso: past_due, ou vencimento já passado.
  const religou = !ativa || isNaN(atual) || atual <= agora;
  return { novoFim: new Date(novoFim).toISOString(), religou };
}

function sbHeaders(extra) {
  return Object.assign({ apikey: SERVICE_ROLE, Authorization: 'Bearer ' + SERVICE_ROLE, 'Content-Type': 'application/json' }, extra || {});
}
function pagarmeHeaders() {
  return { Authorization: 'Basic ' + Buffer.from(SECRET_KEY + ':').toString('base64'), Accept: 'application/json' };
}
async function getJson(url, headers) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers, signal: ac.signal });
    const data = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    return data;
  } finally { clearTimeout(t); }
}

// Linhas mensais que vencem até amanhã ou venceram há até 40 dias, ativas ou past_due.
async function linhasParaConferir(agoraMs) {
  const agora = typeof agoraMs === 'number' ? agoraMs : Date.now();
  const ate = new Date(agora + DIA_MS).toISOString();
  const desde = new Date(agora - JANELA_PASSADO_DIAS * DIA_MS).toISOString();
  const q = 'select=id,scope,status,tipo,expires_at,notes,provider_subscription_id'
    + '&provider=eq.pagarme&provider_subscription_id=not.is.null&status=in.(active,past_due)'
    + '&expires_at=lt.' + encodeURIComponent(ate) + '&expires_at=gt.' + encodeURIComponent(desde)
    + '&order=expires_at.asc&limit=' + MAX_POR_RODADA;
  const data = await getJson(`${SUPABASE_URL}/rest/v1/endodirect_acessos?${q}`, sbHeaders());
  return Array.isArray(data) ? data : [];
}

async function gravar(row, novoFim, religou, agoraMs) {
  const hoje = new Date(typeof agoraMs === 'number' ? agoraMs : Date.now()).toISOString().slice(0, 10);
  const corpo = { status: 'active', expires_at: novoFim, updated_at: new Date().toISOString() };
  if (religou) corpo.notes = (row.notes ? String(row.notes) + ' · ' : '') + 'renovação conferida no pagar.me em ' + hoje;
  // Guarda: só grava se o vencimento ainda é o que foi lido (nada mudou no meio, nem o webhook chegou agora).
  const filtro = 'id=eq.' + encodeURIComponent(row.id) + '&expires_at=eq.' + encodeURIComponent(row.expires_at);
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_acessos?${filtro}`, {
    method: 'PATCH', headers: sbHeaders({ Prefer: 'return=representation' }), body: JSON.stringify(corpo)
  });
  if (!r.ok) throw new Error('PATCH HTTP ' + r.status);
  const out = await r.json().catch(() => []);
  return Array.isArray(out) && out.length === 1;
}

// Rodada diária. Nunca lança: devolve o resumo.
async function conferirAssinaturas(opts) {
  const o = opts || {};
  const agora = typeof o.agoraMs === 'number' ? o.agoraMs : Date.now();
  const resumo = { conferidas: 0, estendidas: 0, religadas: [], pulos: {}, erros: 0 };
  if (!SERVICE_ROLE || !SECRET_KEY) { resumo.motivo = 'sem_chave'; return resumo; }
  let linhas;
  try { linhas = await linhasParaConferir(agora); }
  catch (e) { console.error('[assinaturas] leitura do banco falhou:', (e && e.message) || e); resumo.erros++; return resumo; }
  for (const row of linhas) {
    const subId = String(row.provider_subscription_id || '');
    resumo.conferidas++;
    try {
      const sub = await getJson(`${PAGARME_API}/subscriptions/${encodeURIComponent(subId)}`, pagarmeHeaders());
      const cob = await getJson(`${PAGARME_API}/charges?subscription_id=${encodeURIComponent(subId)}&size=5`, pagarmeHeaders());
      const d = decidir(row, sub, cobrancaMaisRecente(cob && cob.data), agora);
      if (d.pula) { resumo.pulos[d.pula] = (resumo.pulos[d.pula] || 0) + 1; continue; }
      const ok = await gravar(row, d.novoFim, d.religou, agora);
      if (!ok) { resumo.pulos.mudou_no_meio = (resumo.pulos.mudou_no_meio || 0) + 1; continue; }
      if (d.religou) resumo.religadas.push({ assinatura: subId, scope: row.scope, ate: d.novoFim });
      else resumo.estendidas++;
      console.log('[assinaturas] ' + (d.religou ? 'religada' : 'folga') + ' assinatura=' + subId + ' ate=' + d.novoFim);
    } catch (e) {
      resumo.erros++;
      console.error('[assinaturas] assinatura=' + subId + ' erro:', (e && e.message) || e);
    }
  }
  return resumo;
}

module.exports = { conferirAssinaturas, decidir, comFolga, cobrancaMaisRecente, RENOVACAO_FOLGA_DIAS, MENSAL_MAX_DIAS };
