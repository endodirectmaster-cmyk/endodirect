// Banco de mentira para os testes das rotinas do servidor: guarda um acervo em memória e responde como o PostgREST às
// chamadas de lib/estado-global.js (leitura inteira, leitura de partes e as funções do robô). As funções do banco estão
// em supabase/robo-da-manha.sql; as regras repetidas aqui (chaves do robô, questão que já está no Banco, marca nula)
// são as de lá.
'use strict';

const CHAVES_DO_ROBO = [
  'radar_avisos', 'radar_feeds_aviso',
  'newsletter', 'newsletter_sent', 'newsletter_recent', 'newsletter_qotd_id', 'newsletter_unsub',
  'aovivo_sent', 'enquete_lembrete_sent',
  'ig_stories', 'ig_story_auto', 'ig_notice_sent', 'qotd_autopost_date'
];
const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const resposta = (status, corpo) => ({
  ok: status >= 200 && status < 300, status, json: async () => copia(corpo), text: async () => JSON.stringify(corpo),
  headers: { get: () => null }
});

// `falhas(tipo, n)` devolve o status da n-ésima chamada daquele tipo ('leitura', 'gravar', 'marcar', 'contagens') ou
// nada, para seguir normalmente.
function bancoFalso(acervo, falhas) {
  const b = { acervo: copia(acervo), leituras: [], gravacoes: [], marcacoes: [], inteiras: 0, conta: {} };
  b.responde = (url, opts) => {
    const u = String(url), metodo = (opts && opts.method) || 'GET';
    const tipo = u.indexOf('/rpc/endodirect_robo_gravar') >= 0 ? 'gravar'
      : u.indexOf('/rpc/endodirect_robo_marcar') >= 0 ? 'marcar'
      : u.indexOf('/rpc/endodirect_robo_contagens') >= 0 ? 'contagens'
      : u.indexOf('/rest/v1/endodirect_global_state') >= 0 ? (metodo === 'GET' ? 'leitura' : 'inteira') : '';
    if (!tipo) return null;
    b.conta[tipo] = (b.conta[tipo] || 0) + 1;
    const status = falhas && falhas(tipo, b.conta[tipo]);
    if (status) return resposta(status, { message: 'falha de teste' });

    if (tipo === 'leitura') {
      const sel = decodeURIComponent((/[?&]select=([^&]+)/.exec(u) || [])[1] || '');
      b.leituras.push(sel);
      if (sel === 'payload') return resposta(200, [{ payload: b.acervo }]);
      const linha = {};
      sel.split(',').forEach((c) => {
        const m = /^([a-z0-9_]+):payload->([a-z0-9_]+)$/.exec(c);
        if (!m || m[1] !== m[2]) throw new Error('campo inesperado na leitura: ' + c);
        linha[m[1]] = b.acervo[m[2]] === undefined ? null : b.acervo[m[2]];
      });
      return resposta(200, [linha]);
    }
    if (tipo === 'inteira') { b.inteiras++; return resposta(200, {}); }
    const corpo = JSON.parse(opts.body);
    if (tipo === 'gravar') {
      const fora = Object.keys(corpo.p_partes).filter((k) => CHAVES_DO_ROBO.indexOf(k) < 0);
      if (fora.length) return resposta(400, { message: 'chave que não é do robô: ' + fora.join(', ') });
      b.gravacoes.push(corpo);
      Object.assign(b.acervo, copia(corpo.p_partes));
      (corpo.p_provas_novas || []).forEach((q) => {
        if (q && q.sourceId && !b.acervo.provas.some((p) => p && p.sourceId === q.sourceId)) b.acervo.provas.push(copia(q));
      });
      return resposta(200, true);
    }
    if (tipo === 'marcar') {
      b.marcacoes.push(corpo.p_marcas);
      const livro = b.acervo.trial_emails || (b.acervo.trial_emails = {});
      Object.keys(corpo.p_marcas).forEach((e) => {
        const pessoa = Object.assign({}, livro[e], corpo.p_marcas[e]);
        Object.keys(pessoa).forEach((k) => { if (pessoa[k] === null) delete pessoa[k]; });
        livro[e] = pessoa;
      });
      return resposta(200, Object.keys(corpo.p_marcas).length);
    }
    const vivos = (b.acervo.diretrizes || []).filter((d) => d && String(d.rascunho) !== 'true');
    return resposta(200, {
      artigos: vivos.filter((d) => String(d.tipo) === 'artigo').length,
      capitulos: vivos.filter((d) => String(d.tipo || 'capitulo') !== 'artigo').length
    });
  };
  return b;
}

// As esperas entre tentativas somam 47 s; nos testes elas passam na hora.
function semEspera() {
  const real = global.setTimeout;
  global.setTimeout = (f, ms, ...r) => real(f, ms > 50 ? 0 : ms, ...r);
  return () => { global.setTimeout = real; };
}

module.exports = { bancoFalso, resposta, semEspera, CHAVES_DO_ROBO };
