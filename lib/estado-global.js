// Leitura e gravação do estado global (endodirect_global_state, id = 'main') pelo servidor.
//
// ⚠️🐛 INCIDENTE DE 19/11/2026 (07:46 BRT). O Supabase respondeu 503 por alguns segundos durante
// o cron diário. O `loadPayload` da rotina de e-mails devolvia `{}` quando a leitura falhava, a
// rotina acrescentava só o seu ledger (`trial_emails`) e gravava esse objeto como o payload
// INTEIRO: provas, Resumos, cursos, podcasts e a fila da Questão do Dia sumiram para todos.
// As rotinas seguintes leram o estado já vazio, acharam o ledger zerado e reenviaram e-mails
// de campanha. Restaurado do backup no mesmo dia.
//
// Regra, para todo código de servidor que lê e regrava o payload:
//  1. Leitura que falhou (HTTP não 2xx, JSON ilegível, linha ausente, payload que não é
//     objeto) LANÇA ERRO. Nunca vira `{}`: "não consegui ler" não é "servidor vazio".
//  2. Antes de gravar o payload inteiro, `confereParaGravar` recusa o objeto que não traz nem
//     `provas` nem `diretrizes`: é a assinatura de um payload montado do nada.
// O mesmo princípio vale no painel desde o incidente de 19/10/2026 (ver queueRemoteStateSave).

async function payloadDaResposta(r) {
  if (!r || !r.ok) throw new Error('estado global: leitura falhou (HTTP ' + ((r && r.status) || '?') + ')');
  let rows;
  try { rows = await r.json(); } catch (e) { throw new Error('estado global: resposta ilegível na leitura'); }
  const p = Array.isArray(rows) && rows[0] ? rows[0].payload : null;
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('estado global: linha main sem payload');
  return p;
}

function confereParaGravar(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('estado global: payload inválido; gravação recusada');
  }
  if (!Array.isArray(payload.provas) && !Array.isArray(payload.diretrizes)) {
    throw new Error('estado global: payload sem provas nem diretrizes (leitura incompleta?); gravação recusada');
  }
  return payload;
}

// ⚠️🐛 NEWSLETTER PERDIDA EM 06/12/2026 (07:32 BRT). O radar atualizou o mural e, segundos depois,
// a leitura do estado global para a newsletter voltou HTTP 520. A guarda acima fez o certo — abortou
// em vez de gravar um payload montado do nada —, mas o envio do dia se perdeu por um soluço de
// poucos segundos. 520, 503 e 429 são PASSAGEIROS: a leitura passa a tentar de novo antes de
// desistir. Um status que não é passageiro (401, 403, 404) falha na hora, sem insistir.
//
// Só a LEITURA tem retentativa. Gravação não repete: repetir uma escrita que pode ter sido aplicada
// é como se perde dado, e o caminho seguro continua sendo abortar e deixar para a próxima rodada.
const STATUS_PASSAGEIRO = [408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524];
const ESPERA_MS = [400, 1200];                      // 3 tentativas no total; no pior caso, 1,6 s a mais

async function buscaPayload(url, headers, opcoes) {
  const tentativas = (opcoes && opcoes.tentativas) || 3;
  let ultimoErro = null;
  for (let i = 0; i < tentativas; i++) {
    let r = null;
    try {
      r = await fetch(url, { headers: headers });
    } catch (e) {
      ultimoErro = e;                               // rede fora: também é passageiro
    }
    // Resposta boa, ou erro que não adianta repetir: devolve/lança agora, com o status de verdade.
    if (r && (r.ok || STATUS_PASSAGEIRO.indexOf(r.status) < 0)) return payloadDaResposta(r);
    if (r) ultimoErro = new Error('estado global: leitura falhou (HTTP ' + r.status + ')');
    if (i < tentativas - 1) {
      await new Promise((segue) => setTimeout(segue, ESPERA_MS[Math.min(i, ESPERA_MS.length - 1)]));
    }
  }
  throw ultimoErro || new Error('estado global: leitura falhou');
}

module.exports = { payloadDaResposta, confereParaGravar, buscaPayload, STATUS_PASSAGEIRO };
