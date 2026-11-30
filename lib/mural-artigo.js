// FORMATO NOVO DO MURAL: card-infográfico + página do artigo (30/11/2026).
//
// Pedido do professor, com as prévias aprovadas no mesmo dia: cada artigo do Mural vira um
// card em formato de infográfico (frase técnica + barras ou números) e, ao clicar, abre a
// página do artigo em cinco tópicos técnicos — Introdução, Metodologia, Resultados,
// Discussão e Conclusão. Na Metodologia, "bem objetiva": amostra, critérios de inclusão e
// de exclusão, desfechos primário e secundários e um ponto de destaque; SEM modelos
// estatísticos. Linguagem sóbria: "mimetizar" (nunca "imitar"), sem frases de efeito.
// Vale para os artigos dos ÚLTIMOS 30 DIAS (opção A); os mais antigos ganham a página
// quando alguém a abre (ação `artigo_sob_demanda`).
//
// FONTE DO TEXTO: o texto integral quando o artigo está no PMC (acesso aberto); senão, o
// resumo publicado no PubMed — e a página diz isso ao aluno (`base`). Nunca se escreve a
// página só pelo título: sem PMID nem PMC, o artigo fica com o card simples.
//
// ⚠️ NÚMEROS: a regra do projeto é nunca escrever número que não esteja no texto. O prompt
// pede; `conferirNumeros` confere depois, comparando cada número da saída com os do texto
// enviado. Mais de 2 números "de fora" = a geração é recusada (status 'falhou') e a fila
// tenta uma segunda vez numa próxima partida; na segunda falha, o artigo fica com o card
// simples. Os de fora (até 2) ficam registrados em `meta.numeros_fora` para conferência.
'use strict';

const { fetchFullText, fullTextForPrompt, pmcIdFromLink } = require('./fulltext');
const { fetchArticles } = require('./pubmed');
const { normModelo, montarCorpo, cabecalhos, lerResposta } = require('./modelos-ia');
const { farmacosPt, REGRA_PROMPT: REGRA_FARMACOS } = require('./farmacos-pt');

// Opus 5.5, como os demais geradores de texto do Mural (lib/discussao.js); env própria para
// trocar sem deploy, normalizada (env inválida cai no padrão em vez de quebrar).
const MODELO = normModelo(process.env.MURAL_ARTIGO_MODEL) || 'claude-opus-5-5';
const ESFORCO = 'low';
const AI_TIMEOUT_MS = 100000;   // a função tem 120 s (vercel.json); sobra para ler o texto e gravar
const TETO_TEXTO = 45000;       // caracteres do texto integral no prompt (tabelas entram inteiras)
const MAX_NUMEROS_FORA = 2;

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY || '';

const SISTEMA = [
  'Você é endocrinologista e escreve, em português do Brasil, o card e a página de um artigo científico para o Mural do Endodirect, lidos por médicos.',
  'Registro técnico e sóbrio. Frase curta, dado antes do adjetivo.',
  // Professor, 30/11/2026: "Evitar ao máximo essas expressões de ar, essas frases de efeito".
  'PROIBIDO: frase de efeito, metáfora, superlativo vago ("robusto", "impressionante", "notável", "extremamente"), a fórmula "não é apenas X, é Y" e o verbo "imitar" (use "mimetizar").',
  'Nunca "diabético(a)" ou "obeso(a)" para a pessoa: "pessoa com diabetes", "pessoa com obesidade".',
  'Não use as palavras "freio", "desmame", "desmamar" nem "justamente".',
  'Escreva "T4 livre" e "T3 livre", nunca "FT4"/"FT3".',
  'Nunca escreva um número que não esteja no texto fornecido. Não calcule diferenças, razões, porcentagens ou médias que o texto não traz.',
  'Única exceção: glicemia em mmol/L ganha o valor em mg/dL entre parênteses (multiplicado por 18, arredondado).',
  // Professor, 30/11/2026: "métodos, modelos estatísticos, isso não precisa introduzir".
  'Não descreva modelos estatísticos, testes, métodos de ajuste ou de imputação.',
  REGRA_FARMACOS
].join(' ');

// As etapas do card (professor, 30/11/2026: "Objetivo do estudo, embaixo, desfecho primário, e aí coloca
// resultados [...] E aí embaixo, conclusão, tudo em formato de infográfico"). Valem para o artigo novo (montarPrompt)
// e para o preenchimento dos cards já prontos (promptEtapas).
const REGRAS_ETAPAS = [
  '- objetivo: até 90 caracteres, começando por verbo no infinitivo ("Avaliar se...", "Comparar...", "Descrever..."). Sem número.',
  '- desfecho_rotulo: "Desfecho primário" (ensaio clínico, coorte, caso-controle, transversal, metanálise), "Foco" (revisão narrativa, diretriz, consenso), "Proposta" (perspectiva, hipótese) ou "Caso" (relato ou série de casos).',
  '- desfecho: até 90 caracteres: o que foi medido (ou o foco, a proposta, o caso). Ex.: "Composto: prematuridade, macrossomia, hipoglicemia ou asfixia neonatal".',
  '- conclusao: até 100 caracteres: a mensagem prática dos autores, com o número principal se ajudar. Ex.: "Risco concentrado no DMG com os 3 pontos alterados (OR ajustada 5,42)".'
].join('\n');
const ROTULOS_DESFECHO = ['Desfecho primário', 'Foco', 'Proposta', 'Caso'];
function normEtapas(o) {
  const r = String((o && o.desfecho_rotulo) || '').trim();
  return {
    objetivo: limpar(o && o.objetivo, 110),
    desfecho_rotulo: ROTULOS_DESFECHO.indexOf(r) >= 0 ? r : 'Desfecho primário',
    desfecho: limpar(o && o.desfecho, 110),
    conclusao: limpar(o && o.conclusao, 130)
  };
}

function montarPrompt(item, fonte) {
  const integral = fonte.base === 'texto_integral';
  return `Monte o CARD e a PÁGINA do artigo abaixo para o Mural do Endodirect. Responda APENAS com um objeto JSON válido, sem texto antes ou depois (dentro dos textos, NUNCA use aspas duplas: use aspas simples), neste formato:

{"card":{"objetivo":"...","desfecho_rotulo":"Desfecho primário","desfecho":"...","visual":{...},"conclusao":"...","frase":"...","nota":"...","nota_tipo":"desfecho" ou "limitacao","pe":"..."},
 "pagina":{"destaques":[{"valor":"...","rotulo":"..."}],"introducao":"...","metodologia":[{"rotulo":"Desenho","texto":"..."},{"rotulo":"Destaque","itens":["..."]}],
 "resultados":{"tabelas":[{"titulo":"...","colunas":["..."],"linhas":[["..."]],"nota":"..."}],"itens":["..."]},
 "discussao":["..."],"limitacoes":["..."],"conclusao":"..."}}

REGRAS DO CARD (é um infográfico em etapas, lido de cima para baixo: Objetivo → Desfecho → Resultados (o visual) → Conclusão; nada de parágrafo)
${REGRAS_ETAPAS}
- frase: UMA frase técnica, até 170 caracteres, com o achado principal e o número que o sustenta. Marque com **negrito** no máximo 2 trechos curtos. Tom: "Excesso de risco concentrado no DMG com **3 pontos alterados** (OR ajustada 5,42); com 1 ponto, OR 1,95."
- visual: OBRIGATÓRIO — todo card tem um infográfico. Escolha UM:
  a) {"tipo":"barras","rotulo":"o que as barras medem (até 60 caracteres)","itens":[{"rotulo":"grupo autoexplicativo (até 28 caracteres; ex.: 'DMG com 1 ponto alterado', nunca sigla solta como 'DMG-1')","valor":9.4,"texto":"9,4%","destaque":false}]} — de 2 a 5 grupos comparáveis na MESMA medida (taxa de um desfecho, perda de peso, HbA1c final). "valor" é número com ponto decimal (comprimento da barra); "texto" é como aparece, em português (vírgula decimal e unidade). "destaque": true só no grupo de maior efeito.
  b) {"tipo":"numeros","itens":[{"valor":"16","rotulo":"casos, todos em mulheres"}]} — 2 ou 3 números-chave (valor até 8 caracteres; rótulo até 50) quando não há grupos comparáveis (série de casos, revisão, transversal).
  c) {"tipo":"esquema","titulo":"o que o esquema mostra (até 50 caracteres)","itens":[{"rotulo":"ideia-chave (até 24 caracteres)","texto":"explicação curta (até 80 caracteres)"}]} — quando o texto não traz números úteis (revisão narrativa, perspectiva, diretriz, hipótese): de 3 a 4 blocos com o raciocínio central do artigo, na ordem lógica (conceitos, etapas, mecanismos ou recomendações). Use só o que está no texto; nenhum número que não esteja nele.
- nota: até 120 caracteres. Com nota_tipo "desfecho", diga o que foi medido (ex.: "Desfecho primário composto: prematuridade, macrossomia, hipoglicemia e asfixia neonatais"). Com nota_tipo "limitacao", a principal limitação, sem rótulo (ex.: "16 relatos e séries de casos, com dados incompletos").
- pe: até 50 caracteres: desenho · tamanho (ex.: "Coorte retrospectiva · 700 gestantes", "ECR · 12 semanas", "Revisão narrativa").

REGRAS DA PÁGINA (tópicos técnicos: Introdução, Metodologia, Resultados, Discussão, Conclusão)
- destaques: 2 ou 3 números-chave para o topo da página (valor até 8 caracteres; rótulo até 60).
- introducao: um parágrafo de 60 a 120 palavras: o contexto e a pergunta do estudo.
- metodologia: tabela OBJETIVA, uma linha por item, até 300 caracteres por linha. Use, nesta ordem, as linhas que se aplicam ao desenho:
  * ensaio clínico, coorte, caso-controle, transversal: "Desenho", "Amostra" (tamanho e grupos com n), "Inclusão", "Exclusão", "Intervenção" ou "Exposição" (se houver), "Desfecho primário", "Desfechos secundários", "Seguimento" (se houver), "Destaque".
  * revisão sistemática / metanálise: "Desenho", "Busca" (bases e período), "Estudos incluídos" (nº de estudos e de participantes), "Inclusão", "Desfecho primário", "Desfechos secundários", "Destaque".
  * diretriz / consenso: "Desenho" (quem elaborou e como graduou a evidência), "Escopo", "Público-alvo", "Destaque".
  * revisão narrativa / perspectiva: "Desenho" (revisão narrativa, sem busca sistemática), "Escopo", "Destaque".
  * relato ou série de casos: "Desenho", "Casos", "Destaque".
  Se o texto não informar um item que se aplica (ex.: critérios de exclusão), escreva "${integral ? 'Não informado no artigo.' : 'Não informado no resumo.'}".
  A linha "Destaque" leva "itens" (1 a 3 frases) em vez de "texto": um ponto do método que muda a leitura do resultado (tratamento igual entre os grupos, escolha do desfecho composto, população selecionada). NUNCA descreva modelo estatístico, teste ou método de ajuste.
- resultados: "tabelas": de 0 a 2 tabelas pequenas com os números principais (até 6 colunas, até 8 linhas, células curtas; ex.: colunas ["Grupo","n","Desfecho primário","OR ajustada (IC 95%)"]); "itens": de 3 a 6 frases com os demais resultados e seus números (efeito com IC 95% e p quando o texto der).
- discussao: 2 ou 3 parágrafos (até 110 palavras cada): como os autores interpretam, o mecanismo proposto, a comparação com outros estudos e a implicação prática que os AUTORES propõem.
- limitacoes: 2 a 4 frases curtas.
- conclusao: um parágrafo de até 80 palavras, fiel à conclusão dos autores.
- Português do Brasil, vírgula decimal, fármacos pela DCB. Siglas consagradas (DMG, HbA1c, IMC, OR, IC 95%, TOTG) podem ser usadas; abra as menos comuns na primeira vez.
${integral ? '' : '- Só há o RESUMO publicado: seja conservador. A página fica menor; não invente o que o resumo não diz.\n'}
ARTIGO
Título original: ${item.titulo || ''}
Título em português: ${item.titulo_pt || item.titulo || ''}
Revista: ${item.fonte || ''}
Data: ${item.publicationDate || ''}
Tipo (classificação do Mural): ${item.tipo || ''}${item.studyType ? ' / ' + item.studyType : ''}
Fonte do texto abaixo: ${integral ? 'TEXTO INTEGRAL (acesso aberto)' : 'RESUMO PUBLICADO (o texto integral não está aberto)'}

TEXTO:
${fonte.texto}`;
}

// ---------------------------------------------------------------------------
// Texto do artigo: integral (PMC) ou resumo (PubMed).
// ---------------------------------------------------------------------------
async function obterTexto(item, deps) {
  const d = deps || {};
  const ft = pmcIdFromLink(item && item.link) ? await (d.fetchFullText || fetchFullText)(item.link).catch(() => null) : null;
  if (ft && Array.isArray(ft.secoes) && ft.secoes.length && (ft.palavras || 0) >= 600) {
    return {
      base: 'texto_integral',
      texto: fullTextForPrompt(ft, TETO_TEXTO),
      meta: { pmcid: ft.pmcid || '', licenca: (ft.licenca && ft.licenca.cc) || '(não declarada)', palavras: ft.palavras || 0 }
    };
  }
  const pmid = String((item && item.pmid) || '').trim();
  if (/^\d+$/.test(pmid)) {
    const arts = await (d.fetchArticles || fetchArticles)([pmid]).catch(() => []);
    const ab = String((arts && arts[0] && arts[0].abstract) || '').trim();
    if (ab.length >= 200) return { base: 'resumo', texto: ab, meta: { pmid } };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Saída da IA → objeto limpo. Tudo que chega à tela passa por aqui.
// ---------------------------------------------------------------------------
function extrairJson(txt) {
  const s = String(txt || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  const r = extrairJsonDe(s.slice(a, b + 1));
  if (r) return r;
  // 30/11/2026: 7 dos 10 artigos seguiram em 'json_invalido' depois do reparo das aspas, todos de ciência básica
  // (genes, linhagens celulares). Suspeita: a API refaz o pedido em outro modelo (fallbacks: 'default') e o texto
  // chega com o começo da 1ª tentativa, cortado, seguido da resposta inteira. Tenta a partir de cada '{"card"',
  // da última para a primeira.
  const inicios = [];
  const re = /\{\s*"card"\s*:/g; let m;
  while ((m = re.exec(s))) inicios.push(m.index);
  for (let k = inicios.length - 1; k >= 0; k--) {
    if (inicios[k] === a) continue;
    const r2 = extrairJsonDe(s.slice(inicios[k], b + 1));
    if (r2) return r2;
  }
  return null;
}

function extrairJsonDe(bruto) {
  try { return JSON.parse(bruto); } catch (e) { /* tenta o reparo abaixo */ }
  // Reparo mínimo dos dois defeitos mais comuns de JSON escrito por modelo: vírgula sobrando
  // antes de } ou ] e aspas tipográficas usadas como delimitador.
  try { return JSON.parse(bruto.replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, '"')); } catch (e) { /* segue */ }
  // 3º reparo (30/11/2026): 10 artigos caíram em 'json_invalido' duas vezes (ex.: "Imunossupressão como hipotético
  // eixo..."), com o começo da resposta correto. Os defeitos que sobram são aspas sem escape DENTRO de um texto
  // (o "chamado "eixo" central") e quebra de linha crua dentro de um texto. Reescreve o JSON caractere a caractere.
  try { return JSON.parse(repararJson(bruto.replace(/[“”]/g, '"')).replace(/,\s*([}\]])/g, '$1')); } catch (e) { return null; }
}

// Onde o JSON quebrou (para o registro da linha 'falhou'): erro do parser com o trecho em volta, tamanho do texto,
// quantos '{"card"' vieram e se a API refez o pedido em outro modelo.
function diagnosticoJson(lido) {
  const t = String((lido && lido.texto) || '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  let msg = 'sem_chaves', trecho = t.slice(0, 120);
  if (a >= 0 && b > a) {
    const bruto = repararJson(t.slice(a, b + 1).replace(/[“”]/g, '"'));
    try { JSON.parse(bruto); msg = 'ok_apos_reparo'; } catch (e) {
      msg = String(e && e.message || e).slice(0, 120);
      const pm = msg.match(/position (\d+)/);
      if (pm) { const p = Number(pm[1]); trecho = bruto.slice(Math.max(0, p - 90), p + 60); }
    }
  }
  const cards = (t.match(/\{\s*"card"\s*:/g) || []).length;
  return ('len ' + t.length + ' · cards ' + cards + ' · fallback ' + (lido && lido.fallback ? 'sim' : 'não') + ' · pos ' + String((lido && lido.posFallback) || '').length + ' · ' + msg + ' · …' + trecho).slice(0, 480);
}

// Percorre o JSON escrito pelo modelo: dentro de um texto, aspas que não fecham o texto (o próximo caractere
// visível não é , : } ]) viram \", e quebra de linha/tabulação crua vira espaço.
function repararJson(s) {
  let out = '', dentro = false, esc = false;
  const pilha = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!dentro) {
      out += ch;
      if (ch === '"') dentro = true;
      else if (ch === '{') pilha.push('}');
      else if (ch === '[') pilha.push(']');
      else if ((ch === '}' || ch === ']') && pilha.length) pilha.pop();
      continue;
    }
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') {
      // Barra invertida que não é escape válido de JSON (ex.: "p \< 0,05") vira barra literal.
      if (/["\\/bfnrtu]/.test(s[i + 1] || '')) { out += ch; esc = true; } else out += '\\\\';
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < s.length && /\s/.test(s[j])) j++;
      const prox = s[j];
      if (prox === undefined || prox === ',' || prox === ':' || prox === '}' || prox === ']') { out += ch; dentro = false; }
      else out += '\\"';
      continue;
    }
    if (ch === '\n' || ch === '\r' || ch === '\t') { out += ' '; continue; }
    out += ch;
  }
  // 30/11/2026 (diagnóstico gravado): com fallback da API, o texto chega completo mas SEM a última chave
  // ("…ensaios estratificados.\"}}" em vez de "}}}"). Fecha o que ficou aberto, na ordem certa.
  if (dentro) out += '"';
  while (pilha.length) out += pilha.pop();
  return out;
}

// Texto limpo: sem HTML, espaços normalizados, fármacos em DCB e teto de tamanho (corte na
// última palavra inteira). O único realce aceito é **negrito**, que a tela converte.
function limpar(v, max) {
  let s = farmacosPt(String(v == null ? '' : v).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
  s = s.replace(/\bimit(a|am|ar|ando|ou|aram|e|em)\b/gi, function (m, suf) {
    const mapa = { a: 'mimetiza', am: 'mimetizam', ar: 'mimetizar', ando: 'mimetizando', ou: 'mimetizou', aram: 'mimetizaram', e: 'mimetize', em: 'mimetizem' };
    const out = mapa[suf.toLowerCase()] || m;
    return m[0] === m[0].toUpperCase() ? out[0].toUpperCase() + out.slice(1) : out;
  });
  if (max && s.length > max) s = s.slice(0, max).replace(/\s+\S*$/, '') + '…';
  return s;
}
const lista = (v) => (Array.isArray(v) ? v : []);

function normVisual(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.tipo === 'barras') {
    const itens = lista(v.itens).map((x) => ({
      rotulo: limpar(x && x.rotulo, 32),
      valor: Number(x && x.valor),
      texto: limpar(x && x.texto, 18),
      destaque: !!(x && x.destaque)
    })).filter((x) => x.rotulo && x.texto && Number.isFinite(x.valor)).slice(0, 5);
    if (itens.length < 2) return null;
    return { tipo: 'barras', rotulo: limpar(v.rotulo, 70), itens };
  }
  if (v.tipo === 'esquema') {
    const itens = lista(v.itens).map((x) => ({ rotulo: limpar(x && x.rotulo, 30), texto: limpar(x && x.texto, 100) }))
      .filter((x) => x.rotulo).slice(0, 5);
    return itens.length >= 2 ? { tipo: 'esquema', titulo: limpar(v.titulo, 60), itens } : null;
  }
  if (v.tipo === 'numeros') {
    const itens = lista(v.itens).map((x) => ({ valor: limpar(x && x.valor, 10), rotulo: limpar(x && x.rotulo, 60) }))
      .filter((x) => x.valor && x.rotulo).slice(0, 3);
    return itens.length >= 2 ? { tipo: 'numeros', itens } : null;
  }
  return null;
}

// Seções da página fora do lugar (30/11/2026): quando a IA esquece de fechar um objeto do meio (ex.: "resultados"),
// as seções seguintes ficam DENTRO dele e o reparo do fim do texto não as devolve ao nível da página ("campos_faltando:
// conclusao" em 2 artigos). Sobe cada seção que faltar e estiver um nível abaixo.
const SECOES_PAGINA = ['destaques', 'introducao', 'metodologia', 'resultados', 'discussao', 'limitacoes', 'conclusao'];
function icarSecoes(p) {
  const out = Object.assign({}, p);
  SECOES_PAGINA.forEach((k) => {
    if (out[k] != null && out[k] !== '') return;
    const filhos = Object.keys(p).map((x) => p[x]).filter((v) => v && typeof v === 'object' && !Array.isArray(v));
    for (const v of filhos) { if (v[k] != null && v[k] !== '') { out[k] = v[k]; break; } }
  });
  return out;
}

function normalizar(obj) {
  const c = obj && obj.card;
  let p = obj && (obj.pagina || (c && c.pagina));
  if (!c || !p) return null;
  p = icarSecoes(p);
  const card = {
    frase: limpar(c.frase, 200),
    visual: normVisual(c.visual),
    nota: limpar(c.nota, 140),
    nota_tipo: c.nota_tipo === 'limitacao' ? 'limitacao' : 'desfecho',
    pe: limpar(c.pe, 60)
  };
  Object.assign(card, normEtapas(c));
  const metodologia = lista(p.metodologia).map((m) => {
    const rotulo = limpar(m && m.rotulo, 40);
    const itens = lista(m && m.itens).map((t) => limpar(t, 320)).filter(Boolean).slice(0, 3);
    const texto = limpar(m && m.texto, 360);
    return itens.length ? { rotulo, itens } : { rotulo, texto };
  }).filter((m) => m.rotulo && (m.texto || (m.itens && m.itens.length))).slice(0, 10);
  const tabelas = lista(p.resultados && p.resultados.tabelas).map((t) => {
    const colunas = lista(t && t.colunas).map((x) => limpar(x, 50)).slice(0, 6);
    const linhas = lista(t && t.linhas).map((l) => lista(l).map((x) => limpar(x, 60)).slice(0, colunas.length))
      .filter((l) => l.length === colunas.length && l.some(Boolean)).slice(0, 8);
    return { titulo: limpar(t && t.titulo, 90), colunas, linhas, nota: limpar(t && t.nota, 200) };
  }).filter((t) => t.colunas.length >= 2 && t.linhas.length >= 1).slice(0, 2);
  const pagina = {
    destaques: lista(p.destaques).map((x) => ({ valor: limpar(x && x.valor, 10), rotulo: limpar(x && x.rotulo, 70) }))
      .filter((x) => x.valor && x.rotulo).slice(0, 3),
    introducao: limpar(p.introducao, 1100),
    metodologia,
    resultados: { tabelas, itens: lista(p.resultados && p.resultados.itens).map((t) => limpar(t, 420)).filter(Boolean).slice(0, 6) },
    discussao: lista(p.discussao).map((t) => limpar(t, 950)).filter(Boolean).slice(0, 3),
    limitacoes: lista(p.limitacoes).map((t) => limpar(t, 260)).filter(Boolean).slice(0, 4),
    conclusao: limpar(p.conclusao, 700)
  };
  // Obrigatórios: frase do card, introdução, metodologia (≥ 2 linhas) e conclusão. Resultados e
  // discussão podem faltar: revisão narrativa não tem resultado numérico, e o resumo publicado
  // muitas vezes não traz discussão (medido nas primeiras gerações, 30/11/2026).
  const faltou = [];
  if (!card.frase) faltou.push('frase');
  if (!pagina.introducao) faltou.push('introducao');
  if (pagina.metodologia.length < 2) faltou.push('metodologia');
  if (!pagina.conclusao) faltou.push('conclusao');
  if (faltou.length) { normalizar.ultimoFaltou = faltou; return null; }
  return { card, pagina };
}

// ---------------------------------------------------------------------------
// Conferência dos números: cada número da saída precisa existir no texto enviado.
// ---------------------------------------------------------------------------
// Interpretações numéricas de um token ("4.000" pode ser 4000 em português ou 4,0 em
// inglês; "1,95" é 1.95; "4,000" pode ser 4000 em inglês).
function leituras(tok) {
  const t = String(tok).replace(/[.,]+$/, '');
  const out = new Set();
  const temP = t.indexOf('.') >= 0, temV = t.indexOf(',') >= 0;
  if (temP && temV) {
    out.add(Number(t.replace(/\./g, '').replace(',', '.')));
    out.add(Number(t.replace(/,/g, '')));
  } else if (temV) {
    out.add(Number(t.replace(',', '.')));
    if (/^\d{1,3}(,\d{3})+$/.test(t)) out.add(Number(t.replace(/,/g, '')));
  } else if (temP) {
    out.add(Number(t));
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) out.add(Number(t.replace(/\./g, '')));
  } else out.add(Number(t));
  return [...out].filter((n) => Number.isFinite(n));
}
const RE_NUM = /\d[\d.,]*\d|\d/g;
function numerosDe(texto) { return (String(texto || '').match(RE_NUM) || []); }

function textosDe(o, acc) {
  const a = acc || [];
  if (o == null) return a;
  if (typeof o === 'string') a.push(o);
  else if (Array.isArray(o)) o.forEach((x) => textosDe(x, a));
  else if (typeof o === 'object') Object.keys(o).forEach((k) => { if (k !== 'valor' || typeof o[k] === 'string') textosDe(o[k], a); });
  return a;
}

function conferirNumeros(saida, fonteTexto) {
  const fonte = new Set();
  numerosDe(fonteTexto).forEach((tok) => leituras(tok).forEach((n) => fonte.add(Math.round(n * 1000) / 1000)));
  const temNaFonte = (n) => fonte.has(Math.round(n * 1000) / 1000);
  // mg/dL convertido de mmol/L (a exceção permitida): n/18 bate com algum valor da fonte, ±0,1.
  const fonteLista = [...fonte];
  const convertido = (n) => n >= 40 && n <= 600 && fonteLista.some((f) => f > 2 && f < 34 && Math.abs(f * 18 - n) <= 2);
  const fora = [];
  // "IC 95%" é rótulo, não dado: sai da conferência antes de extrair os números.
  textosDe(saida).forEach((s) => numerosDe(String(s).replace(/\bIC\s?9[05]\s?%/gi, 'IC')).forEach((tok) => {
    const ls = leituras(tok);
    if (!ls.length) return;
    // Inteiros pequenos são estruturais ("2 pontos", "1 h", "3 grupos"): fora da conferência.
    if (ls.every((n) => Number.isInteger(n) && n <= 10)) return;
    if (ls.some(temNaFonte) || ls.some(convertido)) return;
    if (fora.indexOf(tok) < 0) fora.push(tok);
  }));
  return fora;
}

// ---------------------------------------------------------------------------
// Geração.
// ---------------------------------------------------------------------------
async function gerarArtigo(apiKey, item, deps) {
  const d = deps || {};
  if (!apiKey) return { ok: false, motivo: 'sem_chave_ia' };
  const fonte = d.fonte || await obterTexto(item, d);
  if (!fonte) return { ok: false, motivo: 'sem_texto' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    const r = await (d.fetch || fetch)('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: cabecalhos(apiKey, MODELO),
      body: JSON.stringify(montarCorpo({
        max_tokens: 6000,
        system: SISTEMA,
        messages: [{ role: 'user', content: montarPrompt(item, fonte) }]
      }, MODELO, ESFORCO))
    });
    if (!r.ok) return { ok: false, motivo: 'ia_http_' + r.status };
    const lido = lerResposta(await r.json().catch(() => ({})));
    if (lido.recusa) return { ok: false, motivo: 'recusa_ia' };
    if (lido.truncado) return { ok: false, motivo: 'resposta_truncada' };
    let obj = extrairJson(lido.texto);
    if ((!obj || !normalizar(obj)) && lido.posFallback) obj = extrairJson(lido.posFallback) || obj;
    normalizar.ultimoFaltou = null;
    const limpo = normalizar(obj);
    if (!limpo) {
      // Diagnóstico para o registro (meta da linha 'falhou'): o que faltou ou o começo da resposta.
      return { ok: false, motivo: obj ? 'campos_faltando' : 'json_invalido',
        detalhe: obj ? (normalizar.ultimoFaltou || []).join(',') : diagnosticoJson(lido) };
    }
    const fora = conferirNumeros(limpo, fonte.texto);
    if (fora.length > MAX_NUMEROS_FORA) return { ok: false, motivo: 'numeros_fora_do_texto', numeros_fora: fora.slice(0, 12) };
    return {
      ok: true,
      card: limpo.card,
      pagina: limpo.pagina,
      base: fonte.base,
      meta: Object.assign({}, fonte.meta, { modelo: lido.modelo || MODELO, em: Date.now(), numeros_fora: fora })
    };
  } catch (e) {
    return { ok: false, motivo: 'erro_rede' };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Banco (só o servidor, chave de serviço).
// ---------------------------------------------------------------------------
function cabBanco(extra) {
  return Object.assign({ apikey: SERVICE_ROLE, Authorization: 'Bearer ' + SERVICE_ROLE, Accept: 'application/json' }, extra || {});
}
async function rpc(nome, corpo) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nome}`, {
    method: 'POST', headers: cabBanco({ 'Content-Type': 'application/json' }), body: JSON.stringify(corpo || {})
  });
  if (!r.ok) throw new Error('RPC ' + nome + ' HTTP ' + r.status);
  return r.json();
}
async function filaDeArtigos(limite, dias) { const f = await rpc('endodirect_mural_artigos_fila', { p_dias: dias || 30, p_limite: limite || 50 }); return Array.isArray(f) ? f : []; }
async function itemDoRadar(sourceId) { return rpc('endodirect_mural_artigo_item', { p_source_id: sourceId }); }
async function sobDemandaNaHora() { const n = await rpc('endodirect_mural_artigos_sob_demanda_hora', {}); return Number(n) || 0; }

async function linhaAtual(sourceId) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?source_id=eq.${encodeURIComponent(sourceId)}&select=status,tentativas,meta&limit=1`, { headers: cabBanco() });
  if (!r.ok) return null;
  const rows = await r.json().catch(() => []);
  return (Array.isArray(rows) && rows[0]) || null;
}

async function gravar(linha) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?on_conflict=source_id`, {
    method: 'POST',
    headers: cabBanco({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(Object.assign({ updated_at: new Date().toISOString() }, linha))
  });
  if (!r.ok) throw new Error('gravar HTTP ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200));
}

// Gera e grava o artigo do Mural. `origem`: 'fila' (os 30 dias) ou 'sob_demanda' (aluno abriu
// um artigo mais antigo). Já pronto ('ok') não é refeito, salvo `refazer` (botão do professor).
async function gerarEGravar(sourceId, opts) {
  const o = opts || {};
  const atual = await linhaAtual(sourceId);
  if (atual && atual.status === 'ok' && !o.refazer) return { ok: true, sourceId, pulado: 'ja_existe' };
  const item = await itemDoRadar(sourceId);
  if (!item || typeof item !== 'object') return { ok: false, sourceId, motivo: 'nao_encontrado' };
  // Marca "em andamento" (meta.andamento) antes da IA: a partida seguinte da cadeia, que sai
  // quando esta termina a sua geração, não pega de novo um artigo que outra folha ainda está
  // gerando (a fila pula a marca de até 4 min). Sem página pronta, a marca não esconde nada.
  if (!(atual && atual.status === 'ok')) {
    await gravar({ source_id: sourceId, status: 'falhou', card: null, pagina: null, base: null,
      meta: { andamento: Date.now(), origem: o.origem || 'fila' }, tentativas: (atual && atual.tentativas) || 0 }).catch(() => {});
  }
  const out = await gerarArtigo(process.env.ANTHROPIC_API_KEY, item);
  const tentativas = ((atual && atual.tentativas) || 0) + 1;
  if (!out.ok) {
    // Sem texto não adianta tentar de novo: marca já como esgotado.
    await gravar({ source_id: sourceId, status: 'falhou', card: null, pagina: null, base: null,
      meta: { motivo: out.motivo, detalhe: out.detalhe || '', numeros_fora: out.numeros_fora || [], origem: o.origem || 'fila', em: Date.now() },
      tentativas: out.motivo === 'sem_texto' ? 2 : tentativas });
    return { ok: false, sourceId, motivo: out.motivo };
  }
  await gravar({ source_id: sourceId, status: 'ok', card: out.card, pagina: out.pagina, base: out.base,
    meta: Object.assign({}, out.meta, { origem: o.origem || 'fila' }), tentativas });
  return { ok: true, sourceId, base: out.base, numeros_fora: out.meta.numeros_fora };
}

// ---------------------------------------------------------------------------
// Etapas dos cards JÁ PRONTOS (30/11/2026, "pode" do professor): gera só objetivo, desfecho e conclusão a partir da
// página já gravada, sem refazer o resto. Lotes de 6 artigos por chamada; números conferidos com a página.
// ---------------------------------------------------------------------------
function textoParaEtapas(l) {
  const p = (l && l.pagina) || {}, c = (l && l.card) || {};
  const met = lista(p.metodologia).filter((m) => /desenho|desfecho prim|amostra|casos|escopo|estudos inclu/i.test((m && m.rotulo) || ''))
    .map((m) => m.rotulo + ': ' + (m.texto || lista(m.itens).join(' '))).join('\n');
  return ['Introdução: ' + (p.introducao || ''), met, 'Achado principal: ' + (c.frase || ''), 'Conclusão dos autores: ' + (p.conclusao || '')].join('\n');
}
function promptEtapas(linhas) {
  return 'Para cada artigo abaixo, escreva as etapas do card do Mural do Endodirect (infográfico lido de cima para baixo: '
    + 'Objetivo → Desfecho → Resultados → Conclusão). Responda APENAS com JSON válido, sem texto antes ou depois (dentro dos textos, '
    + 'NUNCA use aspas duplas), neste formato:\n{"itens":[{"id":"...","objetivo":"...","desfecho_rotulo":"Desfecho primário","desfecho":"...","conclusao":"..."}]}\n\n'
    + 'REGRAS\n' + REGRAS_ETAPAS + '\n- Use SÓ o texto de cada artigo; nenhum número que não esteja nele. Copie o "id" exatamente.\n\n'
    + linhas.map((l) => '### id: ' + l.source_id + '\n' + textoParaEtapas(l)).join('\n\n');
}
async function gerarEtapas(apiKey, linhas, deps) {
  const d = deps || {};
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    const r = await (d.fetch || fetch)('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctrl.signal, headers: cabecalhos(apiKey, MODELO),
      body: JSON.stringify(montarCorpo({ max_tokens: 2000, system: SISTEMA, messages: [{ role: 'user', content: promptEtapas(linhas) }] }, MODELO, ESFORCO))
    });
    if (!r.ok) return {};
    const lido = lerResposta(await r.json().catch(() => ({})));
    if (lido.recusa || lido.truncado) return {};
    let obj = extrairJson(lido.texto);
    if ((!obj || !Array.isArray(obj.itens)) && lido.posFallback) obj = extrairJson(lido.posFallback) || obj;
    const out = {};
    lista(obj && obj.itens).forEach((it) => {
      const l = linhas.find((x) => x.source_id === String((it && it.id) || '').trim());
      if (!l) return;
      const e = normEtapas(it);
      // Número que não está na página: a etapa sai (as outras ficam).
      const fonte = textosDe(l.pagina).concat(textosDe(l.card)).join(' ');
      ['objetivo', 'desfecho', 'conclusao'].forEach((k) => { if (e[k] && conferirNumeros({ t: e[k] }, fonte).length) e[k] = ''; });
      if (e.objetivo && e.desfecho) out[l.source_id] = e;
    });
    return out;
  } catch (e) { return {}; } finally { clearTimeout(timer); }
}
async function etapasLote(n) {
  const lim = n || 18;
  // Pula o que outra corrente pegou há menos de 3 min (meta.etapas_andamento, 13 dígitos: a comparação de texto
  // vale como numérica). Duas correntes podem coexistir (cada partida da fila curta abre uma); assim não pagam a
  // mesma geração duas vezes.
  const corte = Date.now() - 3 * 60 * 1000;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?status=eq.ok&card->>objetivo=is.null&meta->>etapas_falhou=is.null`
    + `&or=(meta->>etapas_andamento.is.null,meta->>etapas_andamento.lt.${corte})&select=source_id,card,pagina,meta&order=updated_at.desc&limit=${lim}`, { headers: cabBanco() });
  if (!r.ok) throw new Error('etapas: leitura HTTP ' + r.status);
  const rows = (await r.json().catch(() => [])).filter((x) => x && x.card && x.pagina);
  if (!rows.length) return { processados: 0, gravados: 0, falhas: 0 };
  const agora = Date.now();
  await Promise.all(rows.map((l) => {
    l.meta = Object.assign({}, l.meta || {}, { etapas_andamento: agora });
    return fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?source_id=eq.${encodeURIComponent(l.source_id)}&status=eq.ok`,
      { method: 'PATCH', headers: cabBanco({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify({ meta: l.meta }) }).catch(() => null);
  }));
  const grupos = [];
  for (let i = 0; i < rows.length; i += 6) grupos.push(rows.slice(i, i + 6));
  const res = await Promise.all(grupos.map((g) => gerarEtapas(process.env.ANTHROPIC_API_KEY, g)));
  let gravados = 0, falhas = 0;
  for (let gi = 0; gi < grupos.length; gi++) {
    for (const l of grupos[gi]) {
      const e = res[gi] && res[gi][l.source_id];
      // Guarda: só grava em card ok que ainda não tem as etapas.
      const url = `${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?source_id=eq.${encodeURIComponent(l.source_id)}&status=eq.ok&card->>objetivo=is.null`;
      const corpo = e ? { card: Object.assign({}, l.card, e) } : { meta: Object.assign({}, l.meta || {}, { etapas_falhou: Date.now() }) };
      const w = await fetch(url, { method: 'PATCH', headers: cabBanco({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify(corpo) }).catch(() => null);
      if (e && w && w.ok) gravados++; else falhas++;
    }
  }
  return { processados: rows.length, gravados, falhas };
}

module.exports = {
  REGRAS_ETAPAS, normEtapas, promptEtapas, gerarEtapas, etapasLote, textoParaEtapas,
  SISTEMA, MODELO, montarPrompt, obterTexto, extrairJson, repararJson, diagnosticoJson, icarSecoes, limpar, normalizar, normVisual,
  leituras, conferirNumeros, gerarArtigo, gerarEGravar, filaDeArtigos, itemDoRadar, sobDemandaNaHora, linhaAtual
};
