// Peças comuns das ferramentas da tarefa diária do Claude Code (radar.js, noticias.js, artigo.js, discussao.js).
//
// A IDEIA: o servidor não chama mais a API da Anthropic (professor, 30/11/2026: "nunca utilizar execução de API sendo
// cobrada à parte"). Quem escreve o texto é o Claude Code. Para o item sair EXATAMENTE como o servidor gravaria, as
// ferramentas chamam as próprias funções do lib (summarizeWithAI, classifyNews, gerarArtigo, gerarDiscussao...) com o
// `fetch` trocado por um simulado que devolve, no formato da API, o texto que o Claude Code escreveu. Nada sai para a
// rede nesse momento: o simulado recusa qualquer endereço. Assim valem as mesmas regras de leitura do JSON, nomes de
// fármacos em português, conferência de números, rótulos canônicos e formato do texto do servidor.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RAIZ = path.join(__dirname, '..', '..', '..');
const lib = (nome) => require(path.join(RAIZ, 'lib', nome));

// ---------------------------------------------------------------------------------------------------------------------
// Rede: o fetch do Node só passa pelo proxy desta máquina com NODE_USE_ENV_PROXY=1 (Node ≥ 22.21). Os comandos que leem
// PubMed/PMC/feeds se relançam com ele. Nunca desligar a verificação de TLS.
// ---------------------------------------------------------------------------------------------------------------------
function garantirProxy() {
  const temProxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (!temProxy || process.env.NODE_USE_ENV_PROXY === '1') return;
  const r = require('child_process').spawnSync(process.execPath, process.argv.slice(1), {
    stdio: 'inherit', env: Object.assign({}, process.env, { NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' })
  });
  process.exit(r.status == null ? 1 : r.status);
}
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------------------------------
// O "fetch" simulado. `responder(corpo)` recebe o corpo do pedido que o lib montou e devolve o texto da resposta (ou
// null = a "API" falhou). Qualquer outro endereço é recusado: durante a validação nada vai para a rede.
// ---------------------------------------------------------------------------------------------------------------------
const URL_IA = 'api.anthropic.com';
async function comIA(responder, fn) {
  const original = global.fetch;
  const erro = console.error, log = console.log;
  global.fetch = async (url, opts) => {
    if (String(url).indexOf(URL_IA) < 0) throw new Error('rede bloqueada durante a validação: ' + String(url).slice(0, 80));
    let corpo = {};
    try { corpo = JSON.parse((opts && opts.body) || '{}'); } catch (e) { corpo = {}; }
    const texto = await responder(corpo);
    if (texto == null) return { ok: false, status: 599, json: async () => ({}), text: async () => '' };
    const data = { model: 'claude-code', stop_reason: 'end_turn', content: [{ type: 'text', text: String(texto) }] };
    return { ok: true, status: 200, json: async () => data, text: async () => JSON.stringify(data) };
  };
  console.error = () => {}; console.log = () => {};
  try { return await fn(); } finally { global.fetch = original; console.error = erro; console.log = log; }
}
// O pedido que o lib mandaria à API (sistema + mensagem), sem rede: serve de PROMPT para quem escreve.
async function capturarPedido(fn) {
  let pedido = null;
  await comIA((corpo) => { pedido = corpo; return null; }, fn);
  if (!pedido) return null;
  const msg = (pedido.messages && pedido.messages[0] && pedido.messages[0].content) || '';
  return { sistema: String(pedido.system || ''), mensagem: String(msg) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Saída do conector do Supabase → JSON. Aceita o JSON puro (o que o Claude salvou) ou o arquivo que o conector grava
// quando a resposta é grande ({"result":"...<untrusted-data-…>[...]</untrusted-data-…>..."}). Uma linha com uma única
// coluna jsonb/json vira o próprio valor.
// ---------------------------------------------------------------------------------------------------------------------
function lerJsonSql(arq) {
  let t = fs.readFileSync(arq, 'utf8').trim();
  let v;
  try { v = JSON.parse(t); } catch (e) { v = undefined; }
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.result === 'string') t = v.result, v = undefined;
  if (v === undefined) {
    const m = t.match(/<untrusted-data-[\w-]+>\s*([\s\S]*?)\s*<\/untrusted-data-[\w-]+>/);
    const corpo = m ? m[1] : t;
    v = JSON.parse(corpo.slice(corpo.search(/[[{]/)));
  }
  // [{"x": <valor>}] (uma coluna) → valor
  if (Array.isArray(v) && v.length === 1 && v[0] && typeof v[0] === 'object' && Object.keys(v[0]).length === 1) {
    const u = v[0][Object.keys(v[0])[0]];
    if (u && typeof u === 'object') return u;
  }
  return v;
}
function lerJson(arq) { return JSON.parse(fs.readFileSync(arq, 'utf8')); }
// Respostas de quem escreveu: <pasta>/respostas.json e, com subagentes, respostas-1.json, respostas-2.json…
// ({"itens":[{"id":…}]}); juntas por id (a última vence).
function lerRespostas(pasta) {
  const porId = {};
  fs.readdirSync(pasta).filter((f) => /^respostas.*\.json$/.test(f)).sort().forEach((f) => {
    const r = jsonDaResposta(fs.readFileSync(path.join(pasta, f), 'utf8'));
    ((r && r.itens) || []).forEach((x) => { if (x && x.id) porId[String(x.id).trim()] = x; });
  });
  return porId;
}
function gravar(arq, conteudo) {
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  fs.writeFileSync(arq, typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo, null, 1));
}
// Entidades HTML numéricas que o leitor do PubMed deixa cruas ("5&#xb7;9%" → "5·9%"), para quem escreve ler o número.
function entidades(t) {
  const cp = (m, n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m);
  return String(t || '').replace(/&#x([0-9a-f]{1,6});/gi, (m, h) => cp(m, parseInt(h, 16)))
    .replace(/&#(\d{1,7});/g, (m, d) => cp(m, Number(d))).replace(/&middot;/gi, '\u00b7').replace(/&nbsp;/gi, ' ');
}
// Os <slug>.fonte.json de uma pasta e das subpastas dela (um nível: lote-N/ do Mural, <slug>/ das discussões).
function arquivosFonte(pasta) {
  const out = [];
  fs.readdirSync(pasta, { withFileTypes: true }).forEach((e) => {
    if (e.isFile() && e.name.endsWith('.fonte.json')) out.push(path.join(pasta, e.name));
    else if (e.isDirectory()) fs.readdirSync(path.join(pasta, e.name)).filter((f) => f.endsWith('.fonte.json')).forEach((f) => out.push(path.join(pasta, e.name, f)));
  });
  return out.sort();
}
// Nome de arquivo a partir do sourceId (pubmed:123 → pubmed_123).
function slug(id) { return String(id || '').replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9.-]+/g, '_').slice(0, 90); }

// ---------------------------------------------------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------------------------------------------------
const q = (s) => "'" + String(s == null ? '' : s).replace(/'/g, "''") + "'";
// Texto do jsonb como o Postgres o escreve (jsonb::text): chaves por tamanho em bytes e depois por bytes, ", " e ": ".
// Serve para comparar md5(campo::text) gravado com o md5 calculado aqui.
function jsonbTexto(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') { if (!Number.isFinite(v)) return 'null'; return String(v); }
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map((x) => (x === undefined ? 'null' : jsonbTexto(x))).join(', ') + ']';
  const ks = Object.keys(v).filter((k) => v[k] !== undefined)
    .sort((a, b) => (Buffer.byteLength(a) - Buffer.byteLength(b)) || Buffer.compare(Buffer.from(a), Buffer.from(b)));
  return '{' + ks.map((k) => JSON.stringify(k) + ': ' + jsonbTexto(v[k])).join(', ') + '}';
}
const md5 = (s) => crypto.createHash('md5').update(String(s), 'utf8').digest('hex');
const jb = (o) => q(JSON.stringify(o)) + '::jsonb';
// O radar regrava o payload às 10:30 e às 20:00 UTC (crons endocrine-radar e healthcheck; ~1–2 min). Gravação no
// radar_avisos dentro destas janelas é recusada pelo próprio SQL (a do radar podia sobrescrever a nossa).
const JANELA_RADAR_SQL = "((now() at time zone 'utc')::time between '10:20' and '10:50' or (now() at time zone 'utc')::time between '19:50' and '20:20')";

// gravar.sql (o que vale) e ensaio.sql: o MESMO SQL, mas a conferência final vira um erro proposital com o resultado
// dela na mensagem; a transação inteira é desfeita. Serve para provar o SQL no banco sem gravar (primeira vez, dúvida).
function gravarSql(pasta, sql) {
  gravar(path.join(pasta, 'gravar.sql'), sql);
  if (!sql) { gravar(path.join(pasta, 'ensaio.sql'), ''); return; }
  const i = sql.lastIndexOf('\n-- Conferência');
  let ensaio;
  if (i < 0) ensaio = sql + "do $ensaio$ begin raise exception 'ENSAIO: nada foi gravado'; end $ensaio$;\n";
  else {
    const conf = sql.slice(i + 1).split('\n').filter((l) => !/^--/.test(l)).join('\n').trim().replace(/;\s*$/, '');
    ensaio = sql.slice(0, i + 1) + '-- ENSAIO: a conferência vira erro proposital; nada fica gravado.\n'
      + 'do $ensaio$ declare r text; begin\n  select string_agg(row_to_json(c)::text, \' | \') into r from (\n' + conf
      + '\n  ) c;\n  raise exception \'ENSAIO (nada gravado): %\', r;\nend $ensaio$;\n';
  }
  gravar(path.join(pasta, 'ensaio.sql'), ensaio);
}

// ---------------------------------------------------------------------------------------------------------------------
// Regras de escrita do professor (as mesmas de normCardV2/temVetada) aplicadas a todo texto que a ferramenta grava.
// ---------------------------------------------------------------------------------------------------------------------
function textos(o, acc) {
  const a = acc || [];
  if (o == null) return a;
  if (typeof o === 'string') a.push(o);
  else if (Array.isArray(o)) o.forEach((x) => textos(x, a));
  else if (typeof o === 'object') Object.keys(o).forEach((k) => textos(o[k], a));
  return a;
}
function vetadaEm(o) {
  const { temVetada } = lib('mural-artigo.js');
  const t = textos(o).find((s) => temVetada(s) || /\bF\s?T[34]\b/.test(s));
  return t ? t.slice(0, 100) : '';
}
// Bloco JSON de uma resposta escrita à mão (aceita cercas ```json).
function jsonDaResposta(txt) {
  const { extrairJson } = lib('mural-artigo.js');
  const s = String(txt || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(s); } catch (e) { /* tenta o leitor tolerante do Mural */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return extrairJson(s); }
}

module.exports = {
  RAIZ, lib, garantirProxy, dormir, comIA, capturarPedido, lerJsonSql, lerJson, lerRespostas, arquivosFonte, gravar, gravarSql, slug, entidades,
  q, jb, jsonbTexto, md5, JANELA_RADAR_SQL, textos, vetadaEm, jsonDaResposta
};
