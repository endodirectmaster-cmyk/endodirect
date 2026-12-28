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

// ── LER E GRAVAR SÓ A PARTE QUE INTERESSA (25/12/2026) ──────────────────────────────────────────
//
// ⚠️🐛 O BANCO CAIU POR 30 A 45 S EM 22, 23 E 24/12/2026, SEMPRE COM O ROBÔ DA MANHÃ RODANDO. Cada etapa
// lia o acervo inteiro (21 MB) e, para marcar um e-mail enviado, regravava o acervo inteiro: 13 leituras
// e 6 gravações em 80 s, num servidor de 2 GB. A marca se perdia junto com a queda, e a mesma pessoa
// recebeu o mesmo e-mail três dias seguidos.
//
// Regra, para todo código de servidor:
//  1. `buscaPartes` traz só as chaves de que a etapa precisa.
//  2. `gravaPartes` manda só as chaves que mudaram; o banco junta com o resto (endodirect_robo_gravar),
//     e recusa chave que não é do robô. Nenhuma etapa regrava o acervo inteiro.
//  3. `marcaEnvios` anota em `trial_emails` quem recebe o quê (endodirect_robo_marcar).
// As três funções do banco estão em supabase/robo-da-manha.sql.
//
// A gravação de uma PARTE pode ser repetida: põe o mesmo valor na mesma chave. É a gravação do acervo
// inteiro que não se repete (regra acima). A espera é mais longa que a da leitura porque uma queda do
// banco dura até 45 s, e aqui já saiu e-mail.
const ESPERA_GRAVACAO_MS = [1000, 4000, 12000, 30000];   // 5 tentativas, 47 s no pior caso
const NOME_DE_CHAVE = /^[a-z][a-z0-9_]*$/;

function espera(ms) { return new Promise((segue) => setTimeout(segue, ms)); }

async function insiste(oQue, chamar, esperas) {
  let ultimoErro = null;
  for (let i = 0; i <= esperas.length; i++) {
    let r = null;
    try { r = await chamar(); } catch (e) { ultimoErro = e; }      // rede fora: também é passageiro
    if (r && r.ok) return r;
    if (r) {
      ultimoErro = new Error('estado global: ' + oQue + ' falhou (HTTP ' + r.status + ')');
      if (STATUS_PASSAGEIRO.indexOf(r.status) < 0) throw ultimoErro;
    }
    if (i < esperas.length) await espera(esperas[i]);
  }
  throw ultimoErro || new Error('estado global: ' + oQue + ' falhou');
}

// Devolve um objeto só com as chaves pedidas (nulo = a chave não existe no acervo). Leitura que falhou lança.
async function buscaPartes(base, headers, chaves, opcoes) {
  if (!Array.isArray(chaves) || !chaves.length || !chaves.every((k) => NOME_DE_CHAVE.test(k))) {
    throw new Error('estado global: lista de chaves inválida');
  }
  const campos = chaves.map((k) => k + ':payload->' + k).join(',');
  const url = base + '/rest/v1/endodirect_global_state?id=eq.main&select=' + encodeURIComponent(campos);
  const r = await insiste('leitura', () => fetch(url, { headers: headers }), (opcoes && opcoes.esperas) || ESPERA_MS);
  let linhas;
  try { linhas = await r.json(); } catch (e) { throw new Error('estado global: resposta ilegível na leitura'); }
  const partes = Array.isArray(linhas) && linhas[0];
  if (!partes || typeof partes !== 'object') throw new Error('estado global: linha main ausente');
  return partes;
}

async function chamaFuncao(base, headers, nome, corpo, opcoes) {
  const r = await insiste(nome, () => fetch(base + '/rest/v1/rpc/' + nome, {
    method: 'POST', headers: Object.assign({}, headers, { 'Content-Type': 'application/json' }), body: JSON.stringify(corpo)
  }), (opcoes && opcoes.esperas) || ESPERA_GRAVACAO_MS);
  return r.json().catch(() => null);
}

// `provasNovas`: questões a somar no fim do Banco. O banco ignora a que já estiver lá (mesmo sourceId).
async function gravaPartes(base, headers, partes, provasNovas, opcoes) {
  const novas = Array.isArray(provasNovas) ? provasNovas : [];
  if (!Object.keys(partes || {}).length && !novas.length) return false;
  const v = await chamaFuncao(base, headers, 'endodirect_robo_gravar', { p_partes: partes || {}, p_provas_novas: novas }, opcoes);
  if (v !== true) throw new Error('estado global: gravação sem confirmação');
  return true;
}

// `marcas`: { 'pessoa@x.com': { warn: '2026-12-25' } }. Valor nulo tira a marca.
async function marcaEnvios(base, headers, marcas, opcoes) {
  const n = Object.keys(marcas || {}).length;
  if (!n) return 0;
  const v = await chamaFuncao(base, headers, 'endodirect_robo_marcar', { p_marcas: marcas }, opcoes);
  if (v !== n) throw new Error('estado global: marca de envio sem confirmação');
  return v;
}

module.exports = {
  payloadDaResposta, confereParaGravar, buscaPayload, STATUS_PASSAGEIRO,
  buscaPartes, gravaPartes, marcaEnvios, chamaFuncao, ESPERA_GRAVACAO_MS
};
