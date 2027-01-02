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
// Nome de arquivo a partir do sourceId (pubmed:123 → pubmed_123). Id comprido (journalrss: com o link inteiro) fica com
// o começo, o fim e um pedaço do md5: cortar em 90 juntava os artigos da mesma revista do ScienceDirect
// ("…_pii_S1530891X2601…") num arquivo só.
function slug(id) {
  const s = String(id || '').replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9.-]+/g, '_');
  return s.length <= 90 ? s : s.slice(0, 40) + '_' + s.slice(-36) + '_' + crypto.createHash('md5').update(String(id), 'utf8').digest('hex').slice(0, 8);
}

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
// Array num literal jsonb: um item por linha. Sem isto, o gravar.sql de um lote de 5 artigos vira UMA linha de ~65 kB,
// que não cabe numa chamada do conector do Supabase nem numa leitura (11/12/2026). O \n fica dentro do literal SQL,
// entre os itens do array JSON, onde o JSON aceita espaço em branco: o jsonb gravado, e o md5 dele, não mudam.
const jbLinhas = (o) => {
  if (!Array.isArray(o) || o.length < 2) return jb(o);
  const itens = o.map((x) => JSON.stringify(x === undefined ? null : x).replace(/'/g, "''"));
  return "'[" + itens.join(',\n') + "]'::jsonb";
};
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

// CARGA PELA TABELA DE ESPERA (01/01/2027). O gravar.sql leva o texto inteiro das páginas, e quem o roda tem de reescrevê-lo
// na chamada do conector (uma página com card dá uns 25 kB). Pela espera, os textos sobem por HTTP, direto do arquivo
// (casos-osce/envia.js <lote> linhas <pasta>/espera.json), para endodirect_carga_espera (privada), e o gravar-espera.sql fica
// curto: lê o lote de lá, com o mesmo backup, a mesma guarda e a mesma conferência por md5. Depois de conferida, a linha da
// espera fica só com a data (o texto já está na tabela final).
const loteEspera = (pref) => pref + '-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const chaveEspera = (sid) => (/^pubmed:\d+$/.test(sid) ? sid.replace(':', '-') : String(sid).split(':')[0].toLowerCase().replace(/[^a-z0-9]/g, '') + '-' + md5(sid).slice(0, 16));
function gravarEspera(pasta, linhas, sql) {
  const arqs = [path.join(pasta, 'espera.json'), path.join(pasta, 'gravar-espera.sql')];
  if (!linhas.length) { arqs.forEach((a) => { if (fs.existsSync(a)) fs.unlinkSync(a); }); return ''; }
  gravar(arqs[0], linhas.map((x) => ({ chave: chaveEspera(x.sid), dado: x })));
  gravar(arqs[1], sql);
  return arqs[1];
}
// A linha da espera já gravada na tabela final perde o texto: `igual` é a condição que compara as duas.
const sqlEsvaziaEspera = (lote, tabela, igual) => `update public.endodirect_carga_espera e set dado = jsonb_build_object('gravado_em', now())
from ${tabela} a where e.lote = ${q(lote)} and a.source_id = e.dado->>'sid' and ${igual};
`;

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
// O aluno nunca lê sobre o material que quem escreve recebeu. Em 01/01/2027 havia 15 textos no ar com "o texto fornecido está
// truncado na seção…" (o artigo ia cortado, ver TETO_LEITURA). "Curva truncada em 5 anos" e "forma truncada" continuam valendo.
const TEXTO_RECEBIDO = /texto (integral )?(fornecido|recebido|enviado|disponível|disponibilizado)|(trecho|excerto) (fornecido|recebido|enviado|disponível|disponibilizado)|texto[^.]{0,40} truncado/i;
function vetadaEm(o) {
  const { temVetada, temVetadaCard } = lib('mural-artigo.js');
  // "FT4"/"FT3" (o professor quer "T4 livre") e "pede/pedem" no lugar de exigir, indicar ou recomendar (varredura de 01/01/2027:
  // 84 em páginas e discussões, quase todas "os autores pedem estudos"). Aqui não há paciente que pede: a palavra nunca cabe.
  const ft4 = (s) => /\bF\s?T[34]\b/.test(s) || /(^|[^\wÀ-ÿ])pedem?(?![\wÀ-ÿ])/i.test(s) || TEXTO_RECEBIDO.test(s);
  // O jargão de IA de 07/12/2026 vale no card (o que o professor lê); na página, a régua é a de sempre.
  const card = o && typeof o === 'object' && !Array.isArray(o) && o.card ? o.card : null;
  const resto = card ? Object.assign({}, o, { card: null }) : o;
  const t = (card ? textos(card).find((s) => temVetadaCard(s) || ft4(s)) : '')
    || textos(resto).find((s) => temVetada(s) || ft4(s));
  return t ? t.slice(0, 100) : '';
}
// ---------------------------------------------------------------------------------------------------------------------
// REGRA DO PROFESSOR (30/11/2026): carta, resposta a carta ("Reply to", "Letter", "Comment on", "Correspondence"),
// editorial, comentário, Perspective e errata → ocultar SEMPRE (radar_hidden), mesmo com resumo; nunca página nem card.
// `tipoOculto` olha, nesta ordem: o tipo de publicação do PubMed/Europe PMC, o DOI do NEJM (NEJMp/pv = Perspective,
// NEJMe = editorial, NEJMc = correspondência, NEJMx = errata) e a página "L" da Oxford (carta), o título e o "tipo de
// estudo" que o radar escreveu (só a 1ª palavra: "Carta…", "Errata…", "Perspectiva…"). Devolve {categoria, por} ou null.
// Na dúvida, não oculta: quem escreve decide ("ocultar" na resposta).
// ---------------------------------------------------------------------------------------------------------------------
// Perspectiva clínica e relato/série de casos entram na regra em 01/12/2026 (professor: "retirar os artigos de
// perspectiva clínica, este relato e série de casos, tanto do filtro como também do nosso radar diário").
// CRITÉRIO DE INCLUSÃO (professor, 07/12/2026): "O mural é para artigos com aplicação clínica. Entram apenas:
// ensaio clínico randomizado (fase 2, 3 ou 4); metanálise (de ensaios clínicos ou de estudos observacionais);
// artigo de revisão com foco clínico (diagnóstico, tratamento, conduta); diretriz e consenso; discussão clínica,
// comunicado e Breaking News. NÃO entram: estudo experimental/pré-clínico (células, animais), relato de caso,
// série de casos, estudo observacional (coorte, caso-controle, transversal, qualitativo), estudo de fase 1 e
// revisão de ciência básica sem aplicação clínica (mecanismo molecular, biomarcador ainda sem uso clínico)."
// As três novas categorias entram na mesma regra que já ocultava carta, editorial e errata.
// REVISÃO DE 09/12/2026: a coorte volta a entrar (professor: "coorte pode liberar"). Ver FORA_DO_CRITERIO.
// OUTRA ÁREA (professor, 12/12/2026: "Categoria 'outra área': não inserir"). O artigo fora da endocrinologia (câncer
// colorretal no Cell Metabolism, imunologia tumoral, cardiologia sem foco metabólico) saía rotulado de "ciência
// básica" por falta de nome melhor. Não tem padrão automático: quem escreve decide e responde
// {"ocultar":"outra área"}. O que a decide é o foco do artigo, não a revista.
const CATEGORIAS_OCULTAS = ['carta', 'resposta a carta', 'editorial', 'comentário', 'perspectiva', 'errata', 'relato de caso', 'série de casos', 'estudo genético', 'pré-clínico', 'observacional', 'fase 1', 'ciência básica', 'outra área'];
const PUBTYPE_OCULTO = [
  ['carta', /^(?:letter|correspondence)$/],
  ['resposta a carta', /^(?:reply|response|author'?s? reply)$/],
  ['comentário', /^(?:comment|commentary|article-commentary)$/],
  ['editorial', /^editorial$/],
  ['perspectiva', /^perspective$/],
  ['relato de caso', /^case reports?$/],
  ['errata', /^(?:published erratum|erratum|correction|corrected and republished article|retraction of publication|retraction|retraction notice|expression of concern)$/]
];
const LINK_OCULTO = [
  ['perspectiva', /10\.1056\/NEJMpv?\d/i, 'DOI do NEJM (Perspective)'],
  ['editorial', /10\.1056\/NEJMe\d/i, 'DOI do NEJM (Editorial)'],
  ['carta', /10\.1056\/NEJMc\d/i, 'DOI do NEJM (Correspondence)'],
  ['errata', /10\.1056\/NEJMx\d/i, 'DOI do NEJM (correção)'],
  ['carta', /academic\.oup\.com\/[^/?#]+\/article\/\d+\/\d+\/L\d+\//i, 'página "L" da Oxford (carta)']
];
const TITULO_OCULTO = [
  ['resposta a carta', /^(?:in\s+)?reply\b|^(?:the\s+)?authors?['’]?s?\s+(?:reply|response)\b|^response\s+to\s*:|^response\s+to\s+(?:the\s+)?(?:letter|comment|commentary|correspondence|editorial)\b|\b(?:reply|response)\s+to\s*:|^resposta\s+(?:dos\s+autores|[àa]\s+carta)/i],
  ['resposta a carta', /^Response\s+to\s+[A-Z][\w'’.-]+(?:\s+(?:and|&)\s+[A-Z][\w'’.-]+|\s+et\s+al\.?)?\s*:/],
  ['carta', /^(?:research\s+)?letters?\b|\bletter\s+to\s+the\s+editor\b|^re\s*:|^correspondence\b|^carta\s+(?:ao|aos)\s+editor/i],
  ['comentário', /^comment(?:ary)?\s*(?:on\b|:|–|—|-\s)|^(?:invited|expert|editorial)\s+comment(?:ary)?\b|\bcomment(?:ary)?\s+on\s*:|^coment[aá]rio\b/i],
  ['editorial', /^(?:guest\s+|invited\s+)?editorial\b|^(?:editor['’]s\s+note|from\s+the\s+editors?|note\s+from\s+the\s+editors?)\b/i],
  ['perspectiva', /^perspectives?\s*(?::|–|—|-\s)/i],
  ['relato de caso', /\bcase\s+report\b|\brelato\s+de\s+caso\b/i],
  ['série de casos', /\bcase\s+series\b|\bs[ée]rie\s+de\s+casos\b/i],
  // Estudo genético (professor, 02/12/2026: "pode até tirar esse estudo genético", junto com relato/série de casos —
  // "artigos de menor evidência científica"). Randomização mendeliana e GWAS não mudam conduta. O título pega a
  // maioria; o que não disser no título é pego pelo "tipoMural":"Estudo Genético" de quem escreve.
  // ⚠️ NÃO dá para usar ESTUDO_OCULTO aqui: ele casa a PRIMEIRA palavra de studyType, e "Randomização Mendeliana"
  // começa por "randomizacao" — levaria junto todo ensaio clínico randomizado.
  // 11/12/2026: a rodada da noite trouxe três desenhos genéticos que o padrão de 02/12 não via — colocalização e QTL
  // ("Integrative genetic and transcriptomic analysis…", eQTL/sQTL), e escore poligênico. Entram pelos mesmos termos.
  // ⚠️ Fora de propósito: "SMR" (razão de mortalidade padronizada usa a mesma sigla) e "genetic analysis" solto, que
  // levaria junto a coorte prospectiva com um braço genético.
  ['estudo genético', /\bmendelian\s+randomi[sz]ation\b|\brandomiza[cç][aã]o\s+mendeliana\b|\bgenome[-\s]?wide\s+association\b|\bGWAS\b|\bestudo\s+gen[ée]tico\b|\bgenetically\s+proxied\b/i],
  ['estudo genético', /\b[eps]QTLs?\b|\bcolocali[sz]ation\b|\bcoloca?liza[cç][aã]o\b/i],
  ['estudo genético', /\bcis-?MR\b|\btwo[-\s]sample\s+MR\b|\b(?:genetic|genomic)\s+and\s+transcriptomic\b/i],
  ['errata', /^(?:erratum|errata|corrigend(?:um|a))\b|^corrections?\s*(?::|–|—|-\s|to\b|$)|^(?:notice\s+of\s+)?retraction(?:\s+(?:note|notice|statement))?\s*(?::|–|—|-\s|to\b|$)|^expression\s+of\s+concern\b|\b(?:erratum|corrigendum)\b/i]
];
// O que SEMPRE entra, mesmo que o título cite coorte ou camundongo (a metanálise de observacionais entra; o ensaio
// clínico que cita o modelo animal na introdução também). Conferido ANTES das regras de exclusão.
// ⚠️ SÓ NO TÍTULO (11/12/2026). Enquanto valia para o título E o "tipo de estudo", um rótulo errado do radar anulava
// todo o critério: o estudo de macrófagos e β-hidroxibutirato veio com studyType "Ensaio clinico randomizado", o
// regex casou "ensaio clinico" e a função devolvia '' antes de olhar qualquer exclusão. O título é de quem publicou;
// o studyType é o palpite do radar, e era o palpite que estava abrindo a porta. As exclusões continuam lendo os dois.
const INCLUI_SEMPRE = /\bmeta-?anal|\bmetanalis|systematic review|revisao sistematica|randomi[sz]ed|randomizad|controlled trial|ensaio clinico|\brct\b|guideline|diretriz|consensus|consenso|position statement|posicionament/i;
// Exclusão que vale SÓ NO TÍTULO, porque depende do fim dele: o título do estudo in vitro termina em "… cells"
// ("Filamin A … in medullary thyroid carcinoma cells."). No meio da frase, "cells" é clínico ("beta cells and
// insulin secretion", "CAR T cell therapy"), e o alvo das outras regras leva o "tipo de estudo" colado atrás,
// o que apagaria a âncora de fim de texto.
const FORA_SO_TITULO = [
  ['pré-clínico', /\bcells\s*\.?\s*$/i]
];
// CIÊNCIA BÁSICA AUTOMÁTICA (professor, 12/12/2026: "automatize" e "Ciência básica no filtro: não inserir"). Até
// aqui a categoria existia em CATEGORIAS_OCULTAS sem padrão nenhum: o locus DLK1-DIO3 em adenoma hipofisário, a
// reprogramação metabólica na osteoporose e os macrófagos reprogramados pelo β-hidroxibutirato saíam por julgamento
// de quem escrevia. Lê SÓ O TÍTULO: o "tipo de estudo" que nós mesmos escrevemos diz "coorte com análise
// proteômica" num estudo clínico. E o título que promete aplicação clínica (RESGATE_CLINICO) fica. Medido contra os
// artigos já visíveis do Mural antes de entrar. ⚠️ FORA DE PROPÓSITO: "metabolômica" (modelo de predição clínica
// usa), "crosstalk" (revisão "from biological principles to clinical implications" usa), "microbiota" (há ensaio
// clínico de microbiota) e "biomarcador" (o biomarcador com uso clínico entra).
// ⚠️ É CONFERIDA POR ÚLTIMO, depois de pré-clínico, fase 1 e observacional: ela é a categoria de sobra. O estudo de
// macrófagos "…in mice" é pré-clínico antes de ser ciência básica.
const CIENCIA_BASICA_TITULO = [
  ['ciência básica', /\bsignal(?:l)?ing\s+pathways?\b|\bmolecular\s+mechanisms?\b|\bexpression\s+patterns?\b|\bmetabolic\s+reprogramming\b|\breprogram(?:s|med)?\s+(?:macrophages?|cells?|t\s+cells?)\b/i],
  ['ciência básica', /\bsingle[-\s]cell\b|\bsc\s?RNA[-\s]?seq\b|\bRNA[-\s]?seq(?:uencing)?\b|\btranscriptom(?:e|es|ic|ics)\b|\bproteom(?:e|es|ic|ics)\b|\bepigenetic\b|\bDNA\s+methylation\b/i],
  ['ciência básica', /\bmicro-?RNAs?\b|\bmiRNAs?\b|\blnc-?RNAs?\b|\bcirc-?RNAs?\b|\bexosom(?:e|es|al)\b|\bferroptosis\b|\bpyroptosis\b|\bmitophagy\b/i],
  ['ciência básica', /vias? de sinalizacao|mecanismos? moleculares?|padrao de expressao|reprogramacao metabolica|celula unica|transcriptomic|proteomic|epigenetic|metilacao do DNA|ferroptose|piroptose|mitofagia/i]
];
// Título de ciência básica que promete aplicação clínica fica no Mural (12/12/2026): "The incretin-bone axis:
// molecular mechanisms and clinical implications", "Omentin-1 … from molecular mechanisms to clinical translation",
// "Plasma proteomic signatures for early risk stratification", "… clinical follow-up data and epigenetic insights".
// ⚠️ "therapeutic perspectives/targets" NÃO resgata: é a fórmula da revisão de bancada.
const RESGATE_CLINICO = /\bclinical\s+(?:implications?|translation|practice|management|follow-?up|applications?|utility|outcomes?)\b|\brisk\s+stratification\b|implicacoes clinicas|aplicacao clinica|\bmanejo\b/i;
// Fase tardia escrita junto com a fase 1 ("fase I/III", "phase 1/3"): o estudo é de fase 3 também e ENTRA.
// 11/12/2026: a análise post hoc do ROSALIA (equivalência, fase I/III) saía como fase 1 assim que a inclusão
// passou a olhar só o título.
const FASE_TARDIA = /\b(?:phase|fase)s?\s*(?:[1-4ivx]{1,3}\s*[\/-]\s*)?(?:3|4|iii|iv)\b/i;
// Exclusão pelo TÍTULO ou pelo "tipo de estudo" do radar (nunca pelo resumo: lá a palavra aparece de passagem).
const FORA_DO_CRITERIO = [
  ['fase 1', /\bphase\s*(?:1|i)\b|\bfase\s*(?:1|i)\b|first[-\s]in[-\s]human/i],
  ['pré-clínico', /\bin\s+vitro\b|\bin\s+vivo\b|\bex\s+vivo\b|\bmice\b|\bmouse\b|\bmurine\b|\brats?\b|\brodent/i],
  ['pré-clínico', /\bzebrafish\b|\bdrosophila\b|\bcell\s+lines?\b|\bcultured\s+cells\b|\bknock(?:out|in)\b|\btransgenic\b|\borganoid/i],
  ['pré-clínico', /camundong|\bmurino\b|\bratos?\b|linhagem celular|cultura de celulas?|\bknockout\b|modelo animal|pre-?clinic|experimental com modelos/i],
  // 11/12/2026: animal de produção e de companhia. O radar da noite trouxe "…gut permeability in broilers…" (ciência
  // avícola) e a regra só conhecia roedor, peixe-zebra e drosófila.
  ['pré-clínico', /\bbroilers?\b|\bpoultry\b|\bchickens?\b|\bpigs?\b|\bpiglets?\b|\bswine\b|\bbovines?\b|\bcalves\b|\bheifers?\b|\blambs?\b|\bewes?\b|\brabbits?\b|\bcanine\b|\bfeline\b|\bmacaques?\b|non-?human\s+primates?/i],
  ['pré-clínico', /\bfrangos?\b|aves de corte|\bsuinos?\b|\bleitoes\b|\bbovinos?\b|\bnovilh|\bovinos?\b|\bcoelhos?\b|\bcaninos?\b|\bfelinos?\b/i],
  // 11/12/2026: in vitro sem a palavra "in vitro". O título básico mais comum termina em "… cells" ("Filamin A …
  // in medullary thyroid carcinoma cells."), e o silenciamento de gene não aparecia (só knockout/knockin).
  ['pré-clínico', /\bknock\s?down\b|\bsi\s?RNAs?\b|\bsh\s?RNAs?\b|gene\s+silencing|silenciamento\s+g[eê]nico/i],
  // COORTE LIBERADA (professor, 09/12/2026): *"coorte pode liberar"*. Ele viu o Mural magro e pediu a coorte de
  // volta. Saem da exclusão a coorte (prospectiva, retrospectiva) e o estudo de registro, que é coorte pelo desenho.
  // CONTINUAM FORA: caso-controle, transversal, qualitativo, ecológico, o "retrospective review/analysis" sem coorte
  // (revisão de prontuário, que é série de casos disfarçada) e o genérico "estudo observacional", que não diz o desenho.
  ['observacional', /\bcase[-\s]control\b|\bcross[-\s]sectional\b|\bchart\s+review\b|\bretrospective\s+(?!cohort\b)(?:\w+\s+){0,2}(?:study|analysis|review|evaluation)\b/i],
  ['observacional', /\bqualitative\s+(?:study|descriptive|analysis)\b|semi[-\s]?structured\s+interviews?|\bfocus\s+groups?\b|\bthematic\s+analysis\b/i],
  ['observacional', /caso-controle|\btransversal\b|estudo observacional|estudo qualitativo|entrevistas? semiestruturad|grupo focal|analise tematica|estudo ecologico/i]
];
// Devolve a categoria fora do critério, ou '' quando o item entra. `titulo` e `studyType` só; nunca o resumo.
function foraDoCriterio(d) {
  const o = d || {};
  // Hífen tipográfico (23/12/2026): o RSS da Wiley manda "Cross‐Sectional" com U+2010, e nenhuma regra com "-" casava.
  const hifen = (t) => String(t || '').replace(/[\u2010\u2011\u2012]/g, '-');
  const tit = hifen(o.titulo);
  const alvo = [tit, hifen(o.studyType)].join(' ');
  // A inclusão olha só o título (ver INCLUI_SEMPRE); a exclusão continua olhando título e "tipo de estudo".
  if (INCLUI_SEMPRE.test(tit) || INCLUI_SEMPRE.test(semAcento(tit))) return '';
  const semAc = semAcento(alvo);
  const titSem = semAcento(tit).trim();
  for (const [cat, re] of FORA_SO_TITULO) if (re.test(tit.trim()) || re.test(titSem)) return cat;
  for (const [cat, re] of FORA_DO_CRITERIO) {
    if (!re.test(alvo) && !re.test(semAc)) continue;
    if (cat === 'fase 1' && (FASE_TARDIA.test(alvo) || FASE_TARDIA.test(semAc))) continue;
    return cat;
  }
  // Ciência básica por último (categoria de sobra), só no título, e o título com aplicação clínica fica.
  if (!RESGATE_CLINICO.test(titSem)) {
    for (const [cat, re] of CIENCIA_BASICA_TITULO) if (re.test(tit) || re.test(titSem)) return cat;
  }
  return '';
}
const ESTUDO_OCULTO = { carta: 'carta', resposta: 'resposta a carta', errata: 'errata', editorial: 'editorial', comentario: 'comentário',
  perspectiva: 'perspectiva', correspondencia: 'carta', correcao: 'errata', relato: 'relato de caso', serie: 'série de casos' };
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
function tipoOculto(d) {
  const o = d || {};
  for (const pt of [].concat(o.pubTypes || [])) {
    const n = String(pt || '').trim().toLowerCase();
    const hit = PUBTYPE_OCULTO.find((x) => x[1].test(n));
    if (hit) return { categoria: hit[0], por: 'tipo de publicação: ' + pt };
  }
  const link = String(o.link || '');
  for (const [cat, re, por] of LINK_OCULTO) if (re.test(link)) return { categoria: cat, por };
  const tit = String(o.titulo || '').replace(/\s+/g, ' ').trim();
  for (const [cat, re] of TITULO_OCULTO) if (re.test(tit)) return { categoria: cat, por: 'título' };
  // "tipo de estudo" inteiro para a regra do estudo genético: "Randomização Mendeliana bidirecional",
  // "Estudo de randomização mendeliana com validação..." quase nunca aparecem no título.
  const gen = TITULO_OCULTO.find((x) => x[0] === 'estudo genético');
  if (gen && gen[1].test(String(o.studyType || ''))) return { categoria: 'estudo genético', por: 'tipo de estudo: ' + String(o.studyType).slice(0, 60) };
  if (String(o.tipoMural || '').trim() === 'Estudo Genético') return { categoria: 'estudo genético', por: 'tipoMural: Estudo Genético' };
  // Critério de inclusão de 07/12/2026, revisto em 09/12: pré-clínico, caso-controle, transversal, qualitativo e
  // fase 1 não entram no mural; a coorte entra.
  const fc = foraDoCriterio(o);
  if (fc) return { categoria: fc, por: 'critério de inclusão (07/12/2026): ' + fc };
  const m = semAcento(o.studyType).trim().toLowerCase().match(/^([a-z]+)/);
  if (m && ESTUDO_OCULTO[m[1]]) return { categoria: ESTUDO_OCULTO[m[1]], por: 'tipo de estudo: ' + String(o.studyType).slice(0, 60) };
  return null;
}
// "ocultar" escrito na resposta por quem escreve: só as categorias da regra (e "comunicado", no radar, para o comunicado
// de sociedade fora do critério). Devolve a categoria canônica ou ''.
function categoriaOcultar(v, extras) {
  const n = semAcento(v).trim().toLowerCase();
  if (!n) return '';
  const todas = CATEGORIAS_OCULTAS.concat(extras || []);
  return todas.find((c) => semAcento(c) === n || n.indexOf(semAcento(c)) === 0) || (n === 'resposta' ? 'resposta a carta' : '');
}

// Ocultar no radar_hidden (o mesmo caminho do "🗑 Excluir" do professor): backup do item em endodirect_tarefa_cc_bkp
// ('radar_oculto', com o motivo) e a chave = sourceId (avisoKeyStr do site). `regra: true` oculta mesmo com
// aiSummary:true (carta/editorial/errata/comunicado fora do critério); sem ela, só item ainda pendente (semAbstract).
// ⚠️ O QUE O ALUNO JÁ VÊ NÃO SAI SEM O "PODE" (professor, 07/12/2026: para o acervo antigo, listar e esperar a aprovação dele). Item com
// resumo e anterior a 31/10/2026 (formato antigo, sempre visível) ou com card pronto é pulado, e a conferência diz por quê. `pode: true`
// só com a aprovação dele, ou no artigo repetido que continua no Mural pela outra cópia. Em 02/01/2027 quatro artigos de outubro
// saíram do ar sem esta guarda; um deles, chamado de "ciência básica" pelo título, era um ensaio randomizado de cirurgia bariátrica.
// Trecho de PL/pgSQL para dentro de um DO que já tem `p` (o payload travado), `n` e `r`.
const MURAL_EXIGE_CARD_DESDE = 1793404800000; // 31/10/2026, o mesmo corte de muralExigeCard (index.html)
function sqlOcultarBloco(ocultar) {
  const lista = (ocultar || []).map((o) => ({ sid: o.sid, chave: o.chave || o.sid, motivo: o.motivo || 'oculto pelo Claude Code', regra: !!o.regra, pode: !!o.pode }));
  return `  for r in select * from jsonb_to_recordset(${jb(lista)}) as x(sid text, chave text, motivo text, regra boolean, pode boolean) loop
    continue when coalesce(p->'radar_hidden', '[]'::jsonb) ? r.chave;
    continue when not coalesce(r.pode, false) and exists (select 1 from jsonb_array_elements(p->'radar_avisos') v
      where v->>'sourceId' = r.sid and v->>'aiSummary' is distinct from 'false'
        and ((case when v->>'at' ~ '^[0-9]+$' then (v->>'at')::numeric else 0 end) < ${MURAL_EXIGE_CARD_DESDE}
          or exists (select 1 from public.endodirect_mural_artigos m where m.source_id = r.sid and m.status = 'ok' and m.card is not null)));
    continue when not exists (select 1 from jsonb_array_elements(p->'radar_avisos') v
      where v->>'sourceId' = r.sid and (coalesce(r.regra, false) or v->>'aiSummary' = 'false'));
    insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
      select 'radar_oculto', r.sid, v, md5(v::text), r.motivo
      from jsonb_array_elements(p->'radar_avisos') v where v->>'sourceId' = r.sid limit 1;
    p := jsonb_set(p, '{radar_hidden}', coalesce(p->'radar_hidden', '[]'::jsonb) || to_jsonb(r.chave));
    n := n + 1;
  end loop;
`;
}
function sqlOcultarConf(ocultar) {
  return `select h.sid, case when o.sim then 'oculto' else 'não ocultado: o aluno já vê este item; listar e esperar o "pode" do professor' end as situacao, o.sim as confere
from (values ${(ocultar || []).length ? ocultar.map((o) => '(' + q(o.chave || o.sid) + ')').join(', ') : '(null::text)'}) h(sid) cross join lateral (select coalesce((select payload->'radar_hidden' ? h.sid from public.endodirect_global_state where id = 'main'), false) as sim) o where h.sid is not null`;
}
// SQL inteiro só para ocultar (etapa do Mural: carta/editorial/errata achados na fila ou nos journalrss). Mexe no
// payload: trava (FOR UPDATE) e recusa nas janelas do radar, como o do radar.
function sqlOcultar(ocultar, origem) {
  if (!(ocultar || []).length) return '';
  if (JSON.stringify(ocultar).indexOf('$oculta_cc$') >= 0) throw new Error('o texto contém a etiqueta $oculta_cc$ do bloco SQL');
  return `-- ${origem || 'Claude Code'}: ${ocultar.length} item(ns) para o radar_hidden pela regra do professor (30/11/2026: carta, resposta a carta,
-- editorial, comentário, Perspective e errata nunca vão ao Mural) (${new Date().toISOString()}). Uma transação: payload
-- travado, backup de cada item ('radar_oculto') e a chave no radar_hidden. Recusa nas janelas do radar (10:30/20:00 UTC).
do $oculta_cc$
declare p jsonb; n int := 0; r record;
begin
  if ${JANELA_RADAR_SQL} then
    raise exception 'janela do radar (10:20-10:50 e 19:50-20:20 UTC): rode de novo fora dela';
  end if;
  select payload into p from public.endodirect_global_state where id = 'main' for update;
${sqlOcultarBloco(ocultar.map((o) => Object.assign({ regra: true }, o)))}  if n > 0 then
    update public.endodirect_global_state set payload = p where id = 'main';
  end if;
end $oculta_cc$;
-- Conferência: cada um está no radar_hidden.
${sqlOcultarConf(ocultar)};
`;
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

// Caracteres do artigo que vão para o lote: o texto inteiro (o maior visto tem 64 mil de corpo). Ver artigo.js, `texto`.
const TETO_LEITURA = 200000;
module.exports = { TETO_LEITURA,
  RAIZ, lib, garantirProxy, dormir, comIA, capturarPedido, lerJsonSql, lerJson, lerRespostas, arquivosFonte, gravar, gravarSql, slug, entidades,
  q, jb, jbLinhas, jsonbTexto, md5, loteEspera, chaveEspera, gravarEspera, sqlEsvaziaEspera, JANELA_RADAR_SQL, textos, vetadaEm, jsonDaResposta,
  CATEGORIAS_OCULTAS, tipoOculto, foraDoCriterio, categoriaOcultar, sqlOcultarBloco, sqlOcultarConf, sqlOcultar
};
