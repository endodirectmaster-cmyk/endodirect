#!/usr/bin/env node
// RADAR: resumo dos artigos que entraram com `aiSummary:false` (RADAR_PELA_API desligado em 30/11/2026), feito pelo
// Claude Code. O item sai igual ao do servidor: as respostas passam pelas próprias funções de lib/radar.js
// (buildMuralItem, buildJournalRssItem, summarizeSocietyWithAI) com a "API" simulada (ver ponte.js).
//
//   node radar.js sql-pendentes [limite]   → SQL que lista os pendentes (rode no conector e salve o JSON em pendentes.json)
//   node radar.js ler <pendentes.json> <pasta>
//        → busca o resumo de cada artigo (PubMed; RSS de revista pelo DOI no Europe PMC; sociedade: o texto gravado) e
//          escreve <pasta>/itens.json e <pasta>/lote.md (o pedido, como a API o receberia)
//   node radar.js validar <pasta>
//        → lê <pasta>/respostas.json ({"itens":[{"id":"<sourceId>", ...JSON pedido...}]}), monta cada item como o
//          servidor e escreve <pasta>/gravar.sql (backup por item + jsonb_set por item + conferência por md5)
//
// REGRAS DO PROFESSOR que mandam item para o radar_hidden em vez do resumo:
//  - relato de caso, série de casos e estudo genético (02/12/2026: "não precisa publicar relatos de casos, série de
//    casos, etc, esses artigos de menor evidência científica" / "pode até tirar esse estudo genético"). Os dois
//    primeiros já valiam desde 30/11 pelo título e pelo tipo de publicação; o genético entrou em 02/12
//    (ponte.tipoOculto: randomização mendeliana / GWAS no título ou no "tipo de estudo", e "tipoMural":"Estudo Genético").
//  (30/11/2026):
//  - carta, resposta a carta, editorial, comentário, Perspective e errata: SEMPRE (ponte.tipoOculto: tipo de publicação
//    do PubMed/Europe PMC, DOI do NEJM, página "L" da Oxford, título e "tipo de estudo"; quem escreve também pode
//    responder {"id":…,"ocultar":"carta|resposta a carta|editorial|comentário|perspectiva|errata"});
//  - comunicado de sociedade: só TEEM, posicionamento/alerta/nota técnica/consenso/diretriz de sociedade e decisão
//    regulatória ou de política de saúde (Anvisa, Conitec/SUS, Ministério da Saúde). Evento, data comemorativa,
//    campanha, notícia de departamento ou liga, "fato ou fake", texto educativo de blog, eleição/assembleia: fora.
//    `criterioComunicado` tira pelo título só o que é claramente fora; o resto quem escreve decide ("ocultar":"comunicado").
'use strict';
const path = require('path');
const P = require('./ponte');

const LIMITE_PADRAO = 60;
const LOTE_ITENS = 15;

// Comunicado de sociedade (professor, 30/11/2026: "Dos comunicados, deixar apenas coisas mais importantes (edital do
// TEEM, posicionamento da SBD, SBEM etc.)"). 'fora' só quando o título é claramente de evento, data comemorativa,
// campanha, departamento/liga, "fato ou fake", dica/receita ou eleição/assembleia E não traz nada do que entra; o que
// entra ('entra') ou não se sabe ('duvida') vai para quem escreve, que oculta com "ocultar":"comunicado".
const COMUNICADO_ENTRA = /\bTEEM\b|t[ií]tulo de especialista|\bedita(?:l|is)\b|inscri[cç](?:[aã]o|[oõ]es)|\baprovad[oa]s\b|posicionamento|\bnota\s+(?:t[eé]cnica|oficial|de\s+esclarecimento|conjunta|de\s+alerta)|\balerta\b|consenso|diretriz|recomenda[cç](?:[aã]o|[oõ]es)|\bparecer\b|\banvisa\b|conitec|incorpora[cç][aã]o|\bSUS\b|minist[eé]rio\s+da\s+sa[uú]de|pol[ií]tica\s+(?:nacional|p[uú]blica)|\baprova(?:[cç][aã]o|da|do)?\b/i;
const COMUNICADO_FORA = /\b(?:corrida|caminhada|maratona|bienal|feira|festa|confraterniza[cç][aã]o|happy\s+hour)\b|\bfaz\s+a[cç][aã]o\b|(?:^|[:–—-]\s*)dia\s+(?:mundial\s+|nacional\s+|internacional\s+)?d[aeo]s?\s|\bdia\s+(?:mundial|nacional|internacional)\s+d[aeo]s?\s|\b(?:janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+(?:rosa|azul|amarelo|verde|roxo|laranja|branco|vermelho|dourado|lil[aá]s)\b|\bcampanha\b|fato\s+ou\s+fake|\bfake\s+news\b|\bmitos?\s+e\s+verdades?\b|voc[eê]\s+sabia|\bdicas?\b|\breceitas?\b|\belei[cç](?:[aã]o|[oõ]es)\b|\bassembleia\b|\bchapas?\b|\bposse\b|\benfermagem\b|\bligas?\s+acad[eê]micas?\b/i;
function criterioComunicado(titulo) {
  const t = String(titulo || '');
  if (COMUNICADO_ENTRA.test(t)) return 'entra';
  return COMUNICADO_FORA.test(t) ? 'fora' : 'duvida';
}
const CRITERIO_COMUNICADO = 'Critério do professor (30/11/2026: "Dos comunicados, deixar apenas coisas mais importantes (edital do TEEM, '
  + 'posicionamento da SBD, SBEM etc.)"). ENTRAM só: TEEM (edital, inscrições, datas, aprovados); posicionamento, alerta, nota '
  + 'técnica, consenso ou diretriz de sociedade (SBD, SBEM, ABESO e afins); decisão regulatória ou de política de saúde '
  + '(Anvisa, Conitec/incorporação ao SUS, Ministério da Saúde sobre medicamento). FICAM FORA: evento (corrida, congresso '
  + 'social, ação em feira), data comemorativa e campanha (Outubro Rosa, Dia das Crianças, Dia do Coração), notícia de '
  + 'departamento ou de liga, "fato ou fake", texto educativo de blog ("comprimido de X também ajuda…"), eleição ou '
  + 'assembleia da sociedade. Fora do critério: responda só {"id":"<id>","ocultar":"comunicado"} (vai para o radar_hidden).';
const CAMPOS_ARTIGO = ['titulo_pt', 'tipo', 'studyType', 'subespecialidade', 'texto', 'resumo', 'porque', 'aiSummary'];

// `gemeo` (25/12/2026): o MESMO artigo (título igual, só letras e números) que já está no Mural ou que já foi ocultado.
// O servidor compara o título com o que está em radar_avisos, mas o artigo ocultado sai de lá: a versão da revista (RSS)
// chegava dias depois da do PubMed como se fosse nova, e só o revisor a pegava. Gêmeo ocultado por falta de resumo
// (semAbstract) não conta: a outra versão pode ter o resumo. Gêmeo ocultado pela classificação AUTOMÁTICA do desenho não
// derruba o segundo, só avisa quem escreve (`gemeoDecide`): em 23/12 uma coorte saiu como "caso-controle" pelo PubMed.
function sqlPendentes(limite) {
  const n = Math.max(1, Math.min(200, Number(limite) || LIMITE_PADRAO));
  return `-- Radar: itens com o resumo pendente (aiSummary:false), mais novos primeiro. Salve o JSON da coluna "pendentes".
with g as materialized (select payload->'radar_avisos' as av, coalesce(payload->'radar_hidden', '[]'::jsonb) as hid
    from public.endodirect_global_state where id = 'main'),
  a as materialized (select x, x->>'sourceId' as sid, g.hid ? (x->>'sourceId') as oculto,
      regexp_replace(lower(coalesce(x->>'titulo', '')), '[^a-z0-9]+', '', 'g') as t,
      case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q from g, jsonb_array_elements(g.av) x),
  b as materialized (select distinct on (chave) chave as sid, motivo,
      regexp_replace(lower(coalesce(antes->>'titulo', '')), '[^a-z0-9]+', '', 'g') as t
    from public.endodirect_tarefa_cc_bkp where etapa = 'radar_oculto' order by chave, em desc),
  s as (select * from a where x->>'aiSummary' = 'false' and split_part(sid, ':', 1) in ('pubmed', 'journalrss', 'society')
      and not oculto order by q desc limit ${n})
select coalesce(jsonb_agg(jsonb_build_object('sourceId', sid, 'titulo', x->>'titulo', 'fonte', x->>'fonte',
  'link', x->>'link', 'pmid', x->>'pmid', 'studyType', x->>'studyType', 'subespecialidade', x->>'subespecialidade',
  'publicationDate', x->>'publicationDate',
  'texto', case when sid like 'society:%' then x->>'texto' end,
  'resumo', case when sid like 'journalrss:%' then x->>'resumo' end,
  'gemeo', (select jsonb_build_object('sid', z.sid, 'motivo', z.motivo) from (
      select o.sid, case when o.x->>'aiSummary' = 'true' then 'já está no Mural' else 'entrou também pelo PubMed' end as motivo, 1 as ord
        from a o where o.t = s.t and o.sid <> s.sid and not o.oculto
          and (o.x->>'aiSummary' = 'true' or (o.sid like 'pubmed:%' and s.sid like 'journalrss:%'))
      union all select b.sid, b.motivo, 2 from b where b.t = s.t and b.sid <> s.sid and b.motivo not like '%semAbstract%'
      order by ord limit 1) z where length(s.t) >= 25 and s.sid not like 'society:%')) order by q desc), '[]'::jsonb) as pendentes
from s;
`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Leitura do resumo (rede)
// ---------------------------------------------------------------------------------------------------------------------
// 🧨 O CORTE CLÍNICO SOME SE A LIMPEZA ACEITAR QUALQUER "<" (06/12/2026). Com `/<[^>]+>/g`, o
// resumo "suboptimal (%EWL < 66%) ... BMI < 25 kg/m2 and waist-to-height ratio (WHtR) < 0.5)" vira
// "suboptimal (%EWL 2 and waist-to-height ratio (WHtR) 2 )": tudo entre o primeiro "<" e o ">"
// seguinte é comido como se fosse etiqueta, e o aluno lê um ponto de corte sem o corte. O padrão
// certo é o que lib/mural-artigo.js e lib/news.js já usam desde a correção do professor: a etiqueta
// precisa começar com LETRA. Sem isso, nenhum teste quebra — só o número desaparece da página.
function semTags(s) {
// 🧨 SÓ TAG COM NOME DE TAG. O padrão anterior (`<` + qualquer letra … `>`) ainda apagava texto clínico em
// silêncio: "peso ao nascer (<P3, P3–<P10, P10–P90, >P90–P97 e >P97)" virava "(P90–P97 e >P97)", porque `<P3,`
// começa com letra e o `>` de ">P90" fecha o suposto marcador (achado em 06/12/2026, ao refazer os artigos).
// Agora a limpeza só tira o que tem NOME DE TAG de verdade (HTML e o XML JATS do PMC): `<P3` e `<Q1` ficam.
  return P.entidades(String(s || '')).replace(/<h\d[^>]*>([\s\S]*?)<\/h\d>/gi, ' $1: ').replace(/<\/?(?:a|abbr|address|area|article|aside|audio|b|base|bdi|bdo|big|blockquote|body|br|button|canvas|caption|center|cite|code|col|colgroup|data|datalist|dd|del|details|dfn|dialog|div|dl|dt|em|embed|fieldset|figcaption|figure|font|footer|form|h1|h2|h3|h4|h5|h6|head|header|hgroup|hr|html|i|iframe|img|input|ins|kbd|label|legend|li|link|main|map|mark|menu|meta|meter|nav|nobr|noscript|object|ol|optgroup|option|output|p|param|picture|pre|progress|q|rp|rt|ruby|s|samp|script|section|select|small|source|span|strike|strong|style|sub|summary|sup|svg|table|tbody|td|template|textarea|tfoot|th|thead|time|title|tr|track|tt|u|ul|var|video|wbr|abstract|alt-text|alternatives|array|attrib|award-id|bold|boxed-text|break|caption|chem-struct|contrib|corresp|def|def-item|def-list|disp-formula|disp-quote|ext-link|fig|fn|funding-source|given-names|graphic|inline-formula|inline-graphic|italic|list|list-item|media|monospace|named-content|private-char|roman|sans-serif|sc|sec|statement|styled-content|supplementary-material|tex-math|table-wrap|term|underline|uri|verse-group|xref|mml:[a-z]+|m:[a-z]+)(?:\s[^<>]*)?\/?>/gi, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0*39;/g, "'")
    .replace(/\s+:\s/g, ': ').replace(/\s+/g, ' ').trim();
}
function doiDe(link) {
  const m = String(link || '').match(/10\.\d{4,9}\/[^\s?#&"<>]+/);
  return m ? m[0].replace(/[.,;)]+$/, '') : '';
}
const normTit = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function europePmc(consulta) {
  const url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=3&query=' + encodeURIComponent(consulta);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) return [];
    const d = await r.json().catch(() => ({}));
    return (d && d.resultList && d.resultList.result) || [];
  } catch (e) { return []; } finally { clearTimeout(t); }
}
// Resumo publicado de um artigo de RSS de revista (sem PMID no item): pelo DOI do link no Europe PMC (que já traz o
// PMID quando o PubMed indexou) ou pelo título exato; com o PMID e sem o resumo no Europe PMC, o do PubMed. Traz também
// o tipo de publicação (Letter, Editorial, Comment…: regra do professor de 30/11). Usado aqui (radar) e no artigo.js
// (página + card dos journalrss). abstract '' = não achou.
async function buscarResumo(it) {
  const doi = doiDe(it.link);
  let rs = doi ? await europePmc('DOI:"' + doi + '"') : [];
  if (!rs.length && it.titulo) rs = (await europePmc('TITLE:"' + String(it.titulo).replace(/"/g, ' ') + '"')).filter((x) => normTit(x.title) === normTit(it.titulo));
  const achado = rs.find((x) => x && x.abstractText && x.abstractText.length >= 200);
  const ref = achado || rs[0] || null;
  const out = { abstract: '', origem: 'nada', doi: doi || (ref && ref.doi) || '', pmid: String((ref && ref.pmid) || ''), pmcid: String((ref && ref.pmcid) || ''),
    pubTypes: [].concat((ref && ref.pubTypeList && ref.pubTypeList.pubType) || []).map(String) };
  if (achado) return Object.assign(out, { abstract: semTags(achado.abstractText), origem: 'europepmc' + (out.pmid ? ' (PMID ' + out.pmid + ')' : '') });
  if (/^\d+$/.test(out.pmid)) {
    const { fetchArticles } = P.lib('pubmed.js');
    const a = ((await fetchArticles([out.pmid]).catch(() => [])) || [])[0];
    if (a) {
      out.pubTypes = out.pubTypes.concat(a.publicationTypes || []);
      const ab = P.entidades(a.abstract || '').trim();
      if (ab.length >= 200) return Object.assign(out, { abstract: ab, origem: 'pubmed (PMID ' + out.pmid + ')' });
    }
  }
  return out;
}
// No radar: sem o resumo publicado, o resumo do próprio RSS que ficou gravado.
async function resumoDoRss(it) {
  const r = await buscarResumo(it);
  if (r.abstract) return r;
  const rss = semTags(it.resumo);
  return Object.assign(r, { abstract: rss, origem: rss ? 'rss gravado' : 'nada' });
}

const textoGemeo = (g) => String(g.sid) + (g.motivo ? ', ' + String(g.motivo).slice(0, 140) : '');
// Repetido de verdade: já está no Mural, veio também pelo PubMed ou foi recusado por quem leu, pelo tipo de publicação, pelo
// DOI ou pelo título. Recusado pelo "tipo de estudo" que o servidor escreveu sem ler: não decide.
function gemeoDecide(g) { return !!(g && g.sid) && !/critério de inclusão|tipo de estudo:/i.test(String(g.motivo || '')); }

async function ler(pendentes, pasta) {
  const { fetchArticles } = P.lib('pubmed.js');
  const lista = (Array.isArray(pendentes) ? pendentes : []).filter((x) => x && x.sourceId);
  const pmids = lista.filter((x) => /^pubmed:\d+$/.test(x.sourceId)).map((x) => x.sourceId.split(':')[1]);
  const abstracts = {}, pubTypes = {};
  for (let i = 0; i < pmids.length; i += 50) {
    const arts = await fetchArticles(pmids.slice(i, i + 50)).catch(() => []);
    arts.forEach((a) => { abstracts[a.pmid] = P.entidades(a.abstract || ''); pubTypes[a.pmid] = a.publicationTypes || []; });
  }
  let itens = [];
  for (const it of lista) {
    const tipo = it.sourceId.split(':')[0];
    const gemeo = gemeoDecide(it.gemeo) ? { categoria: 'duplicado', por: 'mesmo artigo que ' + textoGemeo(it.gemeo) } : null;
    const base = { id: it.sourceId, tipo, titulo: it.titulo || '', fonte: it.fonte || '', link: it.link || '', publicationDate: it.publicationDate || '' };
    if (it.gemeo && it.gemeo.sid && !gemeo) base.aviso = 'O mesmo artigo já foi ocultado: ' + textoGemeo(it.gemeo) + '. A classificação foi automática: confira o desenho no resumo e decida.';
    if (tipo === 'pubmed') {
      const pmid = it.sourceId.split(':')[1];
      itens.push(Object.assign(base, { pmid, studyType: it.studyType || '', subespecialidade: it.subespecialidade || '', abstract: abstracts[pmid] || '', origem: abstracts[pmid] ? 'pubmed' : 'nada',
        regra: gemeo || P.tipoOculto({ titulo: it.titulo, link: it.link, studyType: it.studyType, pubTypes: pubTypes[pmid] }) }));
    } else if (tipo === 'journalrss') {
      // Carta/editorial/errata pelo título ou pelo link: oculta sem ir à rede.
      const pre = gemeo || P.tipoOculto({ titulo: it.titulo, link: it.link, studyType: it.studyType });
      const r = pre ? { abstract: '', origem: 'não buscado (regra)', pubTypes: [] } : await resumoDoRss(it);
      itens.push(Object.assign(base, { sigla: it.sourceId.split(':')[1] || '', abstract: r.abstract, origem: r.origem,
        regra: pre || P.tipoOculto({ titulo: it.titulo, link: it.link, pubTypes: r.pubTypes }) }));
      if (!pre) await P.dormir(300);
    } else if (tipo === 'society') {
      const texto = String(it.texto || '');
      const corte = texto.indexOf('\n\n');
      const crit = criterioComunicado(it.titulo);
      itens.push(Object.assign(base, { sigla: it.sourceId.split(':')[1] || '', cabecalho: corte > 0 ? texto.slice(0, corte) : '', abstract: corte > 0 ? texto.slice(corte + 2) : texto, origem: 'texto gravado',
        criterio: crit, regra: crit === 'fora' ? { categoria: 'comunicado', por: 'título fora do critério dos comunicados' } : null }));
    }
  }
  // Ocultados pela regra do professor: não vão ao lote de escrita (validar os manda ao radar_hidden sem resposta). Ficam
  // no itens.json do 1º lote, marcados com `regra`.
  const regra = itens.filter((x) => x.regra);
  itens = itens.filter((x) => !x.regra);
  // Artigo do PubMed sem resumo lido é falha de rede (o radar só aceita artigo com resumo de 200+ caracteres): fica fora
  // do lote e tenta de novo amanhã, em vez de virar semAbstract e sumir do Mural.
  const semLeitura = itens.filter((x) => x.tipo === 'pubmed' && !x.abstract).map((x) => x.id);
  itens = itens.filter((x) => semLeitura.indexOf(x.id) < 0);
  // Lotes de até LOTE_ITENS: com um lote só, tudo na própria pasta; com mais, uma subpasta lote-N/ por lote (um subagente
  // escreve, valida e grava o seu lote; o SQL grande não passa pela conversa principal).
  const lotes = [];
  for (let i = 0; i < itens.length; i += LOTE_ITENS) lotes.push(itens.slice(i, i + LOTE_ITENS));
  if (!lotes.length && regra.length) lotes.push([]);
  const pastas = [];
  for (let k = 0; k < lotes.length; k++) {
    const dir = lotes.length === 1 ? pasta : path.join(pasta, 'lote-' + (k + 1));
    await escreverLote(dir, lotes[k], k + 1, lotes.length, k === 0 ? regra : []);
    pastas.push(dir);
  }
  return { itens: itens.length, lotes: pastas, ocultar_pela_regra: regra.map((x) => x.id + ' (' + x.regra.categoria + ': ' + x.regra.por + ')'),
    sem_leitura_fica_para_amanha: semLeitura, sem_texto: itens.filter((x) => !x.abstract).map((x) => x.id), origem: itens.map((x) => x.id + ' ← ' + x.origem) };
}

// O pedido de cada item, exatamente como o lib o mandaria à API: sistema e instruções uma vez, os dados de cada item.
async function escreverLote(dir, itens, k, total, regra) {
  const radar = P.lib('radar.js');
  const grupos = {};
  for (const it of itens) {
    let ped;
    if (it.tipo === 'society') ped = await P.capturarPedido(() => radar.summarizeSocietyWithAI('claude-code', { title: it.titulo, summary: it.abstract }, it.sigla));
    else ped = await P.capturarPedido(() => radar.summarizeWithAI('claude-code', artigoDe(it)));
    const corte = ped.mensagem.indexOf('\n\nResponda SOMENTE com JSON');
    const g = it.tipo === 'society' ? 'comunicado de sociedade' : 'artigo';
    grupos[g] = grupos[g] || { sistema: ped.sistema, instrucoes: corte > 0 ? ped.mensagem.slice(corte + 2) : '', itens: [] };
    grupos[g].itens.push({ id: it.id, aviso: it.aviso || '', dados: corte > 0 ? ped.mensagem.slice(0, corte) : ped.mensagem });
  }
  P.gravar(path.join(dir, 'itens.json'), itens.concat(regra || []));
  const partes = ['# Radar: lote ' + k + ' de ' + total + ' (' + itens.length + ' item(ns)) para o Mural', '',
    'Para CADA item, escreva o JSON pedido nas instruções do grupo dele, usando SÓ o texto do item. Grave tudo em',
    '`' + path.join(dir, 'respostas.json') + '` assim: {"itens":[{"id":"<id exato>", ...campos do JSON pedido...}]}.',
    'Depois: node .claude/skills/mural-claude-code/radar.js validar ' + dir + ' e rode o gravar.sql dessa pasta (fora das janelas do radar).',
    'Português do Brasil; fármacos pela DCB (nome comercial, se citado, com ® logo depois: "Foundayo®"); nunca "diabético(a)"/"obeso(a)"/"hipertenso(a)" para a pessoa; sem "freio", "desmame/desmamar", "justamente".',
    'Regra do professor (30/11/2026): carta, resposta a carta, editorial, comentário, Perspective e errata NUNCA vão ao Mural,',
    'mesmo com resumo. Se o texto mostrar que o artigo é um desses, responda só {"id":"<id>","ocultar":"carta|resposta a carta|',
    'editorial|comentário|perspectiva|errata"} (vai para o radar_hidden). "tipoMural" Perspectiva Clínica com "tipo" começando por',
    'Perspectiva/Comentário/Carta/Editorial/Errata também é ocultado; revisão narrativa é "Artigo de Revisão".',
    'Regra do professor (02/12/2026): relato de caso, série de casos e ESTUDO GENÉTICO também NUNCA vão ao Mural — "esses',
    'artigos de menor evidência científica". Estudo genético = randomização mendeliana, GWAS, colocalização, escore',
    'poligênico: responda só {"id":"<id>","ocultar":"estudo genético"}. NÃO confunda com ensaio clínico RANDOMIZADO, que',
    'é dos que mais interessam. Prioridade do professor, de cima para baixo: artigo de revisão e revisão sistemática,',
    'metanálise, ensaio clínico randomizado (fase 3 à frente; fase 2 entra quando é droga nova), depois o resto.',
    '"Ensaio Clínico" DEIXOU DE SER UM TIPO (02/12): um ensaio é "Estudo Original" — o estudo da CagriSema é um',
    '"original article" que é fase 3. Diga a fase e o desenho no "tipo"/"studyType", que a hierarquia do Mural lê de lá.',
    '"Metanálise" só quando o artigo combina estudos por cálculo estatístico (07/12/2026): revisão sistemática, de escopo ou guarda-chuva',
    'sem metanálise é "Artigo de Revisão". "Approach to the patient" e revisão clínica também são "Artigo de Revisão", nunca "Perspectiva',
    'Clínica" (que o Mural esconde); recomendação de painel de especialistas é "Diretriz".',
    'Critério de inclusão (07/12/2026, revisto em 12/12): também NÃO vão ao Mural o estudo PRÉ-CLÍNICO (células, animais),',
    'a CIÊNCIA BÁSICA sem aplicação clínica (mecanismo molecular, via de sinalização, ômica, biomarcador ainda sem uso',
    'clínico) e o artigo de OUTRA ÁREA, fora da endocrinologia (oncologia não endócrina, imunologia tumoral, cardiologia sem',
    'foco metabólico): responda só {"id":"<id>","ocultar":"pré-clínico|ciência básica|outra área"}. O filtro já tira',
    'pelo título boa parte disso; o que escapar, quem escreve decide.',
    'O aluno lê o que você escreve: em "tipo" vai só o desenho do estudo ("Revisão narrativa"), sem comentar a classificação da busca;',
    'nunca "abstract", "tipo inferido" ou "texto fornecido". O que o resumo não traz se escreve "o resumo publicado não informa…".',
    'O mesmo artigo duas vezes (pela revista e pelo PubMed, ou já no Mural com outro título): responda só',
    '{"id":"<id>","ocultar":"duplicado"} no que chegou depois. O de título igual a ferramenta já tira sozinha.', ''];
  if (grupos['comunicado de sociedade']) partes.push('**Comunicados de sociedade.** ' + CRITERIO_COMUNICADO, '');
  Object.keys(grupos).forEach((g) => {
    const G = grupos[g];
    partes.push('## Grupo: ' + g, '', '### Sistema', G.sistema, '', '### Instruções', G.instrucoes, '', '### Itens', '');
    G.itens.forEach((x) => partes.push('#### id: ' + x.id, ...(x.aviso ? ['⚠️ ' + x.aviso] : []), x.dados, ''));
  });
  if ((regra || []).length) {
    partes.push('## Ocultados pela regra (NÃO escreva nada para estes: o validar os manda ao radar_hidden)', '');
    regra.forEach((x) => partes.push('- ' + x.id + ' — ' + x.regra.categoria + ' (' + x.regra.por + '): ' + String(x.titulo || '').slice(0, 120)));
    partes.push('');
  }
  P.gravar(path.join(dir, 'lote.md'), partes.join('\n'));
}

// O "article" que o radar tinha nas mãos quando chamou summarizeWithAI/buildMuralItem.
function artigoDe(it) {
  if (it.tipo === 'pubmed') {
    return { pmid: it.pmid, title: it.titulo, journal: it.fonte, publicationDate: it.publicationDate, abstract: it.abstract,
      link: it.link, studyType: it.studyType, subespecialidade: it.subespecialidade };
  }
  return { title: it.titulo, journal: it.fonte, studyType: '', subespecialidade: '', abstract: it.abstract || '' };
}

// ---------------------------------------------------------------------------------------------------------------------
// Validação + SQL
// ---------------------------------------------------------------------------------------------------------------------
function escolher(o, campos) { const r = {}; campos.forEach((k) => { if (o[k] !== undefined) r[k] = o[k]; }); return r; }

// Resumo provisório para a resposta com semAbstract:true sem "resumo" (1ª rodada, 30/11: o summarizeWithAI do lib
// devolvia null por "JSON sem resumo", o buildJournalRssItem caía no resumo do RSS e o item era recusado com "aiSummary
// não ficou true"). Com ele, o lib vê o semAbstract e decide o descarte como fazia; ele nunca chega ao banco.
const RESUMO_PROVISORIO = '(sem resumo: semAbstract)';
// O aluno lê "tipo", "resumo", "porque" e "cautela": nada ali fala do material de quem escreveu. 01/01/2027: 21 itens no ar diziam
// "o tipo inferido como ensaio clínico randomizado não procede", e o card dessas revisões saía com a etiqueta "Ensaio clínico".
function notaDeQuemEscreve(resp) {
  const t = ['tituloPt', 'tipo', 'resumo', 'porque', 'cautela'].map((k) => String((resp || {})[k] || '')).join(' | ');
  const m = t.match(/.{0,40}(?:\babstract\b|tipo inferid|classificação inferida|inferid[oa] (?:como|pela busca)|a busca inferiu|(?:texto|trecho|resumo) (?:fornecido|recebido|disponibilizado)).{0,40}/i);
  return m ? m[0].trim() : '';
}
// Metanálise só com cálculo que combina estudos (professor, 07/12/2026). Em 02/01/2027 havia 28 revisões sistemáticas ou de escopo,
// sem nenhum cálculo, com o rótulo "Metanálise" no filtro do Mural. O sinal tem de estar no título, no resumo ou no desenho escrito.
function metanaliseSemCalculo(it, resp) {
  if (String((resp || {}).tipoMural || '').trim() !== 'Metanálise') return false;
  const t = [it && it.titulo, it && it.abstract, (resp || {}).tipo].map((s) => String(s || '')).join(' ');
  if (/sem metan[áa]lise|without (?:a )?meta-?analy|no meta-?analy|meta-?analy\w* (?:was|were) not (?:performed|possible|feasible|conducted)/i.test(t)) return true;
  return !/metan[áa]lis|meta-?analy|meta-?regress|pooled|random-effects|fixed-effects?|indirect (?:treatment )?comparison|compara[çc][ãa]o indireta/i.test(t);
}
async function montar(it, resp) {
  const radar = P.lib('radar.js');
  // Regra do professor (30/11/2026): carta/editorial/errata/comentário/Perspective e comunicado fora do critério nunca
  // vão ao Mural, com ou sem resposta.
  if (it.regra) return { ocultar: true, regra: true, motivo: it.regra.categoria === 'duplicado' ? 'artigo repetido: ' + it.regra.por : 'regra do professor (30/11): ' + it.regra.categoria + ' (' + it.regra.por + ')' };
  if (resp && typeof resp === 'object' && resp.ocultar) {
    const cat = P.categoriaOcultar(resp.ocultar, it.tipo === 'society' ? ['comunicado'] : ['duplicado']);
    if (!cat) return { recusa: '"ocultar" só aceita ' + P.CATEGORIAS_OCULTAS.join(', ') + (it.tipo === 'society' ? ' ou comunicado' : ' ou duplicado') };
    if (cat === 'comunicado' && it.tipo !== 'society') return { recusa: '"ocultar":"comunicado" é só para comunicado de sociedade' };
    if (cat === 'duplicado') return { ocultar: true, regra: true, motivo: 'artigo repetido (decisão do Claude Code)' };
    return { ocultar: true, regra: true, motivo: 'regra do professor (30/11): ' + cat + ' (decisão do Claude Code)' };
  }
  const sem = resp && resp.semAbstract === true;
  if (!resp || typeof resp !== 'object' || !resp.resumo && !sem) return { recusa: 'resposta sem "resumo"' };
  const nota = sem ? '' : notaDeQuemEscreve(resp);
  if (nota) return { recusa: 'o texto fala ao aluno do material de quem escreveu ("' + nota + '"): em "tipo" vai só o desenho; o que falta se diz "o resumo publicado não informa…"' };
  if (!sem && metanaliseSemCalculo(it, resp)) return { recusa: '"tipoMural":"Metanálise" só quando o artigo combina estudos por cálculo estatístico (professor, 07/12/2026); revisão sistemática ou de escopo sem metanálise é "Artigo de Revisão"' };
  const provisorio = sem && !resp.resumo;
  const txt = JSON.stringify(Object.assign({}, resp, { id: undefined }, provisorio ? { resumo: RESUMO_PROVISORIO } : {}));
  // O que o radar escreveu como tipo também vale para a regra ("Carta ao editor", "Errata", "Perspectiva clínica…").
  const pelaRegra = (b) => { const r = P.tipoOculto({ titulo: it.titulo, studyType: b.studyType }); return r && { ocultar: true, regra: true, motivo: 'regra do professor (30/11): ' + r.categoria + ' (' + r.por + ')' }; };
  if (it.tipo === 'pubmed') {
    if (sem && !it.abstract) return { recusa: 'semAbstract sem resumo lido (falha de leitura, não de conteúdo): não ocultar' };
    const b = await P.comIA(() => txt, () => radar.buildMuralItem(artigoDe(it), 'claude-code'));
    if (!b) return sem ? { ocultar: true, motivo: 'sem resumo científico (semAbstract): oculto via radar_hidden' } : { recusa: 'o radar descartou a resposta' };
    if (provisorio) return { recusa: 'semAbstract sem "resumo" e o radar não descartou: escreva o resumo' };
    return pelaRegra(b) || { patch: escolher(b, CAMPOS_ARTIGO) };
  }
  if (it.tipo === 'journalrss') {
    const entry = { title: it.titulo, link: it.link, pubDate: '', summary: it.abstract || '' };
    const b = await P.comIA(() => txt, () => radar.buildJournalRssItem(entry, { sigla: it.sigla, journal: it.fonte }, 'claude-code'));
    if (!b) return sem ? { ocultar: true, motivo: 'sem resumo científico (semAbstract): oculto via radar_hidden' } : { recusa: 'o radar descartou a resposta' };
    // RSS com resumo de mais de 200 caracteres: o servidor não descartava (buildJournalRssItem), e o resumo provisório
    // não pode ir ao Mural.
    if (provisorio) return { recusa: 'semAbstract sem "resumo", mas o RSS tem mais de 200 caracteres (o servidor não descartava): escreva o resumo, ou "ocultar" se for carta/editorial/errata' };
    // A data vem do <pubDate> do feed no servidor; aqui, da que já está gravada no item (mesmo texto).
    if (it.publicationDate) b.texto = '📅 Data de publicação: ' + it.publicationDate + '\n' + b.texto;
    return pelaRegra(b) || { patch: escolher(b, CAMPOS_ARTIGO) };
  }
  if (it.tipo === 'society') {
    if (sem) return { recusa: 'comunicado de sociedade não tem semAbstract (o servidor não descartava); fora do critério: "ocultar":"comunicado"' };
    const ai = await P.comIA(() => txt, () => radar.summarizeSocietyWithAI('claude-code', { title: it.titulo, summary: it.abstract }, it.sigla));
    if (!ai || !ai.resumo) return { recusa: 'resposta sem "resumo"' };
    const porque = ai.porque || '';
    return { patch: { titulo_pt: radar.tituloPtDe(ai, it.titulo), texto: (it.cabecalho ? it.cabecalho + '\n\n' : '') + ai.resumo + (porque ? '\n\n' + porque : ''), resumo: ai.resumo, porque, aiSummary: true } };
  }
  return { recusa: 'tipo desconhecido' };
}

async function validar(pasta) {
  // A pasta de um lote (itens.json) ou a pasta de cima, com as subpastas lote-N/: tudo num SQL só.
  const fs = require('fs');
  const dirs = fs.existsSync(path.join(pasta, 'itens.json')) ? [pasta]
    : fs.readdirSync(pasta).filter((d) => /^lote-\d+$/.test(d) && fs.existsSync(path.join(pasta, d, 'itens.json'))).map((d) => path.join(pasta, d));
  const pares = [];
  dirs.forEach((d) => { const porId = P.lerRespostas(d); P.lerJson(path.join(d, 'itens.json')).forEach((it) => pares.push([it, porId[it.id]])); });
  const patches = [], ocultar = [], recusas = [], semResposta = [];
  for (const [it, r] of pares) {
    if (!r && !it.regra) { semResposta.push(it.id); continue; }
    const m = await montar(it, r);
    if (m.recusa) { recusas.push([it.id, m.recusa]); continue; }
    if (m.ocultar) { ocultar.push({ sid: it.id, chave: it.id, motivo: m.motivo, regra: !!m.regra }); continue; }
    const vet = P.vetadaEm(m.patch);
    if (vet) { recusas.push([it.id, 'palavra vetada (ou FT4/FT3) em: ' + vet]); continue; }
    if (m.patch.aiSummary !== true) { recusas.push([it.id, 'aiSummary não ficou true']); continue; }
    patches.push({ sid: it.id, patch: m.patch, md5: P.md5(P.jsonbTexto(m.patch)), chaves: Object.keys(m.patch).join(',') });
  }
  const sql = patches.length || ocultar.length ? sqlGravar(patches, ocultar) : '';
  P.gravarSql(pasta, sql);
  return { resumos: patches.length, ocultar: ocultar.map((x) => x.sid), ocultar_motivo: ocultar.map((x) => x.sid + ': ' + x.motivo), recusas, sem_resposta: semResposta, sql: sql ? path.join(pasta, 'gravar.sql') : '' };
}

function sqlGravar(patches, ocultar) {
  if (JSON.stringify([patches, ocultar]).indexOf('$radar_cc$') >= 0) throw new Error('o texto contém a etiqueta $radar_cc$ do bloco SQL');
  const lp = patches.map((p) => ({ sid: p.sid, patch: p.patch }));
  const conf = patches.map((p) => '(' + [P.q(p.sid), P.q(p.md5), P.q(p.chaves)].join(', ') + ')');
  return `-- Radar: ${patches.length} resumo(s) e ${ocultar.length} ocultado(s) pelo Claude Code (radar.js validar, ${new Date().toISOString()}).
-- Uma transação: payload travado (FOR UPDATE), backup de cada item em endodirect_tarefa_cc_bkp, jsonb_set POR ITEM
-- (só em item que ainda está com aiSummary=false) e uma gravação no fim. Recusa nas janelas do radar (10:30/20:00 UTC).
do $radar_cc$
declare p jsonb; pos int; n int := 0; r record;
begin
  if ${P.JANELA_RADAR_SQL} then
    raise exception 'janela do radar (10:20-10:50 e 19:50-20:20 UTC): rode de novo fora dela';
  end if;
  select payload into p from public.endodirect_global_state where id = 'main' for update;
  for r in select * from jsonb_to_recordset(${P.jbLinhas(lp)}) as x(sid text, patch jsonb) loop
    pos := null;
    select (e.i - 1)::int into pos from jsonb_array_elements(p->'radar_avisos') with ordinality e(v, i)
      where e.v->>'sourceId' = r.sid and e.v->>'aiSummary' = 'false' limit 1;
    continue when pos is null;
    insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
      values ('radar', r.sid, p->'radar_avisos'->pos, md5((p->'radar_avisos'->pos)::text), 'antes do resumo do Claude Code');
    p := jsonb_set(p, array['radar_avisos', pos::text], (p->'radar_avisos'->pos) || r.patch);
    n := n + 1;
  end loop;
${P.sqlOcultarBloco(ocultar)}  if n > 0 then
    update public.endodirect_global_state set payload = p where id = 'main';
  end if;
end $radar_cc$;
-- Conferência: cada resumo gravado bate com o md5 calculado na ferramenta; cada ocultado está no radar_hidden.
select v.sid, x->>'aiSummary' as situacao,
  md5((select jsonb_object_agg(k, x->k) from unnest(string_to_array(v.chaves, ',')) k)::text) = v.md5 as confere
from (values ${conf.length ? conf.join(',\n  ') : "(null::text, null::text, null::text)"}) v(sid, md5, chaves)
left join lateral (select x from public.endodirect_global_state g, jsonb_array_elements(g.payload->'radar_avisos') x
                   where g.id = 'main' and x->>'sourceId' = v.sid limit 1) y on true
where v.sid is not null
union all
${P.sqlOcultarConf(ocultar)};
`;
}

module.exports = { sqlPendentes, notaDeQuemEscreve, metanaliseSemCalculo, gemeoDecide, ler, validar, montar, sqlGravar, doiDe, semTags, buscarResumo, europePmc, criterioComunicado, CRITERIO_COMUNICADO, RESUMO_PROVISORIO };

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  (async () => {
    if (cmd === 'sql-pendentes') return console.log(sqlPendentes(a));
    if (cmd === 'ler' && a && b) { P.garantirProxy(); return console.log(JSON.stringify(await ler(P.lerJsonSql(a), b), null, 1)); }
    if (cmd === 'validar' && a) return console.log(JSON.stringify(await validar(a), null, 1));
    console.error('uso: radar.js sql-pendentes [limite] | ler <pendentes.json> <pasta> | validar <pasta>');
    process.exit(2);
  })().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
}
