// TAREFA DIÁRIA DO CLAUDE CODE — o que a 1ª rodada (30/11/2026) e as regras novas do professor mudaram.
//
// 🧨 O QUE ESTE TESTE PRENDE (sem rede: o fetch é um simulado que só responde ao Europe PMC e ao efetch do PubMed):
//  1a. radar: semAbstract:true SEM "resumo" não é mais recusado com "aiSummary não ficou true" (resumo provisório só
//      para o lib decidir o descarte; nunca chega ao banco); no RSS com resumo > 200 caracteres, recusa com o motivo;
//  1b. notícias: cada decisão 'fora' (e a velha que a trava de data descarta) é registrada em endodirect_tarefa_cc_bkp
//      (etapa 'news_fora') e o SQL das chaves a exclui, para não voltar a cada checagem;
//  1d. carta, resposta a carta, editorial, comentário, Perspective e errata → radar_hidden SEMPRE (tipo de publicação,
//      DOI do NEJM, página "L" da Oxford, título, tipo de estudo; ou "ocultar" escrito por quem resume), no radar e no
//      Mural; comunicado de sociedade fora do critério do professor (TEEM, posicionamento, regulatório) também;
//  2.  journalrss sem PMID/PMC: o artigo.js busca o resumo publicado (Europe PMC pelo DOI/título; PubMed pelo PMID),
//      pula o sem resumo com motivo ('sem_resumo', volta em 3 dias), oculta carta/editorial e grava com origem
//      'journalrss'; SQL da lista; o front pede e mostra o card de journalrss pelo source_id;
//  1c. teto de 25 por rodada no `texto` e um gravar.sql por artigo além do do lote;
//  +   RE_VETADAS: "não diabética" passa (o \b do JS separava "ã" de "o"); "pessoas diabéticas" continua barrado.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PASTA = path.join(RAIZ, '.claude', 'skills', 'mural-claude-code');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
const tmp = (n) => fs.mkdtempSync(path.join(os.tmpdir(), 'tarefa-cc-regras-' + n + '-'));
const grava = (p, o) => fs.writeFileSync(p, typeof o === 'string' ? o : JSON.stringify(o));
const semDelete = (sql) => !/\bdelete\b/i.test(sql);

// ---- rede simulada ---------------------------------------------------------------------------------------------------
const RESUMO_DOM = 'Aims: To evaluate orforglipron and blood pressure in adults with obesity. Methods: Post hoc analysis of 3 randomised trials with 3127 participants. Results: Systolic blood pressure fell by 7.4 mmHg with orforglipron versus 1.1 mmHg with placebo at week 72. Conclusions: Orforglipron lowered blood pressure.';
const EPMC = {
  'DOI:"10.1111/dom.71543"': [{ doi: '10.1111/dom.71543', title: 'Association Between Orforglipron and Blood Pressure', abstractText: RESUMO_DOM, pubTypeList: { pubType: ['Journal Article'] } }],
  'TITLE:"On the interpretation of weight loss"': [{ title: 'On the interpretation of weight loss', pmid: '900', abstractText: 'x'.repeat(250), pubTypeList: { pubType: ['Letter', 'Comment'] } }],
  'TITLE:"Brain serotonin circuit reverses decline"': [{ title: 'Brain serotonin circuit reverses decline', pmid: '901', pubTypeList: { pubType: ['Journal Article'] } }]
};
const EFETCH = {
  '901': { title: 'Brain serotonin circuit reverses decline', abstract: 'Background: '.repeat(20) + 'Serotonin neurons in 24 mice restored activity by 35%.', tipos: ['Journal Article'] },
  '777': { title: 'Erratum to semaglutide paper', abstract: 'Correction.', tipos: ['Published Erratum'] },
  '778': { title: 'Tirzepatide trial', abstract: 'Methods: '.repeat(30) + 'HbA1c fell by 2.1%.', tipos: ['Journal Article', 'Randomized Controlled Trial'] }
};
const chamadas = [];
global.fetch = async (url) => {
  const u = String(url);
  chamadas.push(u);
  const resp = (corpo, json) => ({ ok: true, status: 200, json: async () => corpo, text: async () => (json ? JSON.stringify(corpo) : corpo) });
  if (u.indexOf('ebi.ac.uk/europepmc') >= 0) {
    const q = new URL(u).searchParams.get('query');
    return resp({ resultList: { result: EPMC[q] || [] } }, true);
  }
  if (u.indexOf('eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch') >= 0) {
    const ids = new URL(u).searchParams.get('id').split(',');
    return resp('<PubmedArticleSet>' + ids.filter((id) => EFETCH[id]).map((id) => '<PubmedArticle><PMID Version="1">' + id + '</PMID><ArticleTitle>' + EFETCH[id].title
      + '</ArticleTitle><Abstract><AbstractText>' + EFETCH[id].abstract + '</AbstractText></Abstract><PublicationTypeList>'
      + EFETCH[id].tipos.map((t) => '<PublicationType UI="D0">' + t + '</PublicationType>').join('') + '</PublicationTypeList></PubmedArticle>').join('') + '</PubmedArticleSet>');
  }
  throw new Error('rede proibida no teste: ' + u);
};

const P = require(path.join(PASTA, 'ponte.js'));
const radar = require(path.join(PASTA, 'radar.js'));
const noticias = require(path.join(PASTA, 'noticias.js'));
const artigo = require(path.join(PASTA, 'artigo.js'));
const M = require(path.join(RAIZ, 'lib', 'mural-artigo.js'));
const news = require(path.join(RAIZ, 'lib', 'news.js'));

(async () => {
  // ---- 1d. a regra (ponte.tipoOculto) -------------------------------------------------------------------------------
  {
    const cat = (o) => { const r = P.tipoOculto(o); return r ? r.categoria : ''; };
    const casos = [
      [{ titulo: 'Reply to: Accounting for pubertal maturation in the vitamin D–bone association' }, 'resposta a carta'],
      [{ titulo: 'Response to Magkos and Silva: Diet macronutrient content and metabolic function' }, 'resposta a carta'],
      [{ titulo: "Authors' reply" }, 'resposta a carta'],
      [{ titulo: 'Letter to the Editor: thyroid nodules' }, 'carta'],
      [{ titulo: 'Correspondence' }, 'carta'],
      [{ titulo: 'Comment on: GLP-1 and fractures' }, 'comentário'],
      [{ titulo: 'Editorial: the year in obesity' }, 'editorial'],
      [{ titulo: 'Perspective: what next for incretins?' }, 'perspectiva'],
      [{ titulo: 'Correction to: Machine learning quantifies within-subject facial change in acromegaly' }, 'errata'],
      [{ titulo: 'Erratum' }, 'errata'],
      [{ titulo: 'x', link: 'https://www.nejm.org/doi/full/10.1056/NEJMp2612255?rss=searchAndBrowse' }, 'perspectiva'],
      [{ titulo: 'x', link: 'https://www.nejm.org/doi/full/10.1056/NEJMpv2605959?rss=x' }, 'perspectiva'],
      [{ titulo: 'x', link: 'https://www.nejm.org/doi/full/10.1056/NEJMe2613108?rss=x' }, 'editorial'],
      [{ titulo: 'x', link: 'https://www.nejm.org/doi/full/10.1056/NEJMc2611265?rss=x' }, 'carta'],
      [{ titulo: 'x', link: 'https://academic.oup.com/ejendo/article/195/5/L9/9135912?rss=1' }, 'carta'],
      [{ titulo: 'x', pubTypes: ['Journal Article', 'Letter'] }, 'carta'],
      [{ titulo: 'x', pubTypes: ['Published Erratum'] }, 'errata'],
      [{ titulo: 'x', pubTypes: ['Editorial'] }, 'editorial'],
      [{ titulo: 'x', pubTypes: ['Comment'] }, 'comentário'],
      [{ titulo: 'x', studyType: 'Perspectiva clínica / comentário editorial' }, 'perspectiva'],
      [{ titulo: 'x', studyType: 'Carta/Comentário editorial' }, 'carta'],
      [{ titulo: 'x', studyType: 'Errata/correção editorial' }, 'errata'],
      // o que NÃO é da regra
      [{ titulo: 'Correction of vitamin D deficiency in older adults: a randomized trial' }, ''],
      [{ titulo: 'Response to semaglutide in adolescents with obesity' }, ''],
      [{ titulo: 'Perspectives on obesity pharmacotherapy' }, ''],
      [{ titulo: 'Case 32-2026: A 50-Year-Old Man', link: 'https://www.nejm.org/doi/full/10.1056/NEJMcpc2301034' }, ''],
      [{ titulo: 'ANGPTL4 Inhibition', link: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2612463' }, ''],
      [{ titulo: 'Sleep', link: 'https://academic.oup.com/ejendo/advance-article/doi/10.1093/ejendo/lvag226/9121354?rss=1' }, ''],
      [{ titulo: 'x', studyType: 'Não determinado (possivelmente artigo de perspectiva ou revisão)' }, ''],
      [{ titulo: 'x', studyType: 'Relato de caso clínico' }, 'relato de caso'], // desde 01/12/2026 o relato sai do Mural
      [{ titulo: 'x', pubTypes: ['Journal Article', 'Review'] }, '']
    ];
    casos.forEach(([o, esp]) => ok('tipoOculto ' + JSON.stringify(o).slice(0, 90) + ' → ' + (esp || 'fica'), cat(o) === esp, cat(o)));
    ok('categoriaOcultar aceita as categorias da regra (com ou sem acento) e recusa o resto',
      P.categoriaOcultar('Comentario') === 'comentário' && P.categoriaOcultar('resposta') === 'resposta a carta' && P.categoriaOcultar('outro') === ''
      && P.categoriaOcultar('comunicado') === '' && P.categoriaOcultar('comunicado', ['comunicado']) === 'comunicado');
    // Nada que fale do material de quem escreveu (01/01/2027)
    [[{ tipo: 'Revisão narrativa (o tipo inferido como ensaio clínico randomizado não procede)', resumo: 'x' }, true], [{ tipo: 'Coorte', resumo: 'O abstract não detalha os métodos.' }, true],
      [{ tipo: 'Coorte', resumo: 'x', cautela: 'O resumo fornecido não traz números.' }, true], [{ tipo: 'Coorte', resumo: 'O resumo publicado não informa o tamanho da amostra.' }, false],
      [{ tipo: 'Revisão narrativa', resumo: 'A vantagem é em parte inferida de dados farmacológicos.' }, false]]
      .forEach(([r, esp]) => ok('notaDeQuemEscreve ' + JSON.stringify(r).slice(0, 80) + ' → ' + (esp ? 'recusa' : 'passa'), !!radar.notaDeQuemEscreve(r) === esp, radar.notaDeQuemEscreve(r)));
    // Comunicado de sociedade (critério do professor, 30/11/2026)
    const crit = radar.criterioComunicado;
    [['4ª Corrida e Caminhada SBD', 'fora'], ['Dia das Crianças: celebrar também é cuidar!', 'fora'], ['Dia Mundial do Coração – Alimentação e Coração', 'fora'],
      ['Outubro Rosa: Alimentação, Resistência à Insulina e Câncer de Mama', 'fora'], ['Departamento de Enfermagem da SBD promove mapeamento nacional de Ligas Acadêmicas de Diabetes', 'fora'],
      ['Sociedade Brasileira de Diabetes faz ação na Bienal do Livro', 'fora'], ['Fato ou fake: insulina vicia?', 'fora'], ['Eleições SBEM 2027: chapas inscritas', 'fora'],
      ['Edital do TEEM 2027', 'entra'], ['Posicionamento da SBD sobre o uso de tirzepatida', 'entra'], ['Conitec recomenda incorporação da dapagliflozina ao SUS', 'entra'],
      ['Departamento de Enfermagem da SBD elabora recomendações para o preparo e a aplicação segura de insulina', 'entra'],
      ['Comprimido de Semaglutida também ajuda a controlar o diabetes', 'duvida'], ['EDUCAÇÃO PERMANENTE', 'duvida']]
      .forEach(([t, esp]) => ok('criterioComunicado "' + t.slice(0, 50) + '" → ' + esp, crit(t) === esp, crit(t)));
  }

  // ---- 1a + 1d no radar ---------------------------------------------------------------------------------------------
  {
    const d = tmp('radar');
    const rssCurto = { id: 'journalrss:Bone:https://www.sciencedirect.com/science/article/pii/S1?dgcid=rss_sd_all', tipo: 'journalrss', sigla: 'Bone', titulo: 'Bone health in adults', fonte: 'Bone', link: 'https://www.sciencedirect.com/science/article/pii/S1', publicationDate: '20/11/2026', abstract: 'Publication date: December 2026' };
    const rssLongo = Object.assign({}, rssCurto, { id: 'journalrss:Bone:https://x/S2', link: 'https://x/S2', abstract: 'Background. '.repeat(30) });
    const pm = { id: 'pubmed:501', tipo: 'pubmed', pmid: '501', titulo: 'A trial', fonte: 'JAMA', link: 'https://pubmed.ncbi.nlm.nih.gov/501/', publicationDate: '', studyType: '', subespecialidade: '', abstract: 'This article is protected by copyright. All rights reserved.' };
    const carta = { id: 'pubmed:502', tipo: 'pubmed', pmid: '502', titulo: 'Reply to: GLP-1 and the thyroid', fonte: 'Thyroid', link: 'https://pubmed.ncbi.nlm.nih.gov/502/', publicationDate: '', studyType: '', subespecialidade: '', abstract: 'x'.repeat(300),
      regra: { categoria: 'resposta a carta', por: 'título' } };
    const editorial = { id: 'pubmed:503', tipo: 'pubmed', pmid: '503', titulo: 'Incretins at a crossroads', fonte: 'Diabetes Care', link: 'https://pubmed.ncbi.nlm.nih.gov/503/', publicationDate: '', studyType: '', subespecialidade: 'Diabetes', abstract: 'x'.repeat(300) };
    const cartaPeloTipo = Object.assign({}, editorial, { id: 'pubmed:504', pmid: '504', titulo: 'On adiposity rebound' });
    const soc1 = { id: 'society:SBD:https://diabetes.org.br/a/', tipo: 'society', sigla: 'SBD', titulo: 'Comprimido de Semaglutida também ajuda a controlar o diabetes', fonte: 'SBD', link: 'https://diabetes.org.br/a/', publicationDate: '', cabecalho: '', abstract: 'Texto do blog.', criterio: 'duvida', regra: null };
    const soc2 = Object.assign({}, soc1, { id: 'society:SBD:https://diabetes.org.br/b/', titulo: '4ª Corrida e Caminhada SBD', criterio: 'fora', regra: { categoria: 'comunicado', por: 'título fora do critério dos comunicados' } });
    const soc3 = Object.assign({}, soc1, { id: 'society:SBD:https://diabetes.org.br/c/', titulo: 'Posicionamento da SBD', criterio: 'entra' });
    grava(path.join(d, 'itens.json'), [rssCurto, rssLongo, pm, carta, editorial, cartaPeloTipo, soc1, soc2, soc3]);
    grava(path.join(d, 'respostas.json'), { itens: [
      { id: rssCurto.id, semAbstract: true },
      { id: rssLongo.id, semAbstract: true },
      { id: pm.id, semAbstract: true },
      { id: editorial.id, ocultar: 'Editorial' },
      { id: cartaPeloTipo.id, semAbstract: false, tituloPt: 'Sobre o rebote de adiposidade', tipo: 'Carta ao editor', subespecialidade: 'Obesidade', tipoMural: 'Perspectiva Clínica', resumo: 'Os autores comentam.', porque: 'x', cautela: 'y' },
      { id: soc1.id, ocultar: 'comunicado' },
      { id: soc3.id, tituloPt: 'Posicionamento da SBD', resumo: 'A SBD publicou posicionamento sobre o tema.' }
    ] });
    const r = await radar.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    const rec = Object.fromEntries(r.recusas);
    ok('1a: semAbstract sem "resumo" no RSS curto → radar_hidden (não mais "aiSummary não ficou true")', r.ocultar.indexOf(rssCurto.id) >= 0, JSON.stringify(r));
    ok('1a: semAbstract sem "resumo" no PubMed → radar_hidden', r.ocultar.indexOf(pm.id) >= 0);
    ok('1a: RSS com resumo > 200 e semAbstract sem "resumo" → recusa com o motivo (o servidor não descartava)', /mais de 200 caracteres/.test(rec[rssLongo.id] || ''), rec[rssLongo.id]);
    ok('1a: o resumo provisório nunca vai ao banco', sql.indexOf(radar.RESUMO_PROVISORIO) < 0);
    ok('1d: item marcado pela regra no `ler` é ocultado sem resposta', r.ocultar.indexOf(carta.id) >= 0 && r.sem_resposta.indexOf(carta.id) < 0);
    ok('1d: "ocultar":"Editorial" escrito por quem resume → radar_hidden', r.ocultar.indexOf(editorial.id) >= 0);
    ok('1d: tipo escrito "Carta ao editor" → radar_hidden, mesmo com resumo', r.ocultar.indexOf(cartaPeloTipo.id) >= 0);
    ok('comunicado: "ocultar":"comunicado" e o fora do critério pelo título → radar_hidden; o posicionamento entra',
      r.ocultar.indexOf(soc1.id) >= 0 && r.ocultar.indexOf(soc2.id) >= 0 && r.resumos === 1, JSON.stringify(r));
    const oc = JSON.parse(sql.match(/jsonb_to_recordset\('(\[[^\n]*?\])'::jsonb\) as x\(sid text, chave text, motivo text, regra boolean, pode boolean\)/)[1].replace(/''/g, "'"));
    const por = (id) => oc.find((x) => x.sid === id) || {};
    ok('SQL: a regra oculta mesmo com aiSummary:true (regra: true); o semAbstract só o pendente', por(carta.id).regra === true && por(editorial.id).regra === true && por(soc2.id).regra === true && por(pm.id).regra === false);
    ok('SQL: a rotina nunca declara pode:true, então o item que o aluno já vê não sai (07/12/2026)', oc.every((x) => x.pode === false) && /continue when not coalesce\(r\.pode, false\) and exists/.test(sql));
    ok('SQL: o motivo de cada ocultação vai para o backup', /regra do professor \(30\/11\): resposta a carta/.test(por(carta.id).motivo) && /semAbstract/.test(por(pm.id).motivo)
      && /select 'radar_oculto', r\.sid, v, md5\(v::text\), r\.motivo/.test(sql));
    ok('SQL: guarda (coalesce(r.regra, false) or aiSummary false), janela, trava e sem DELETE',
      /coalesce\(r\.regra, false\) or v->>'aiSummary' = 'false'/.test(sql) && sql.indexOf(P.JANELA_RADAR_SQL) > 0 && /for update;/.test(sql) && semDelete(sql));
    // `ler` com a regra (sem rede para o PubMed de verdade: efetch simulado)
    const d2 = tmp('radar-ler');
    const pend = [
      { sourceId: 'pubmed:777', titulo: 'Erratum to semaglutide paper', fonte: 'X', link: '', pmid: '777' },
      { sourceId: 'pubmed:778', titulo: 'Tirzepatide trial', fonte: 'X', link: '', pmid: '778' },
      { sourceId: 'journalrss:NEJM:https://www.nejm.org/doi/full/10.1056/NEJMp2612982?rss=x', titulo: 'The Food Is Medicine Movement', fonte: 'NEJM', link: 'https://www.nejm.org/doi/full/10.1056/NEJMp2612982?rss=x' },
      { sourceId: 'society:SBD:https://diabetes.org.br/d/', titulo: 'Dia das Crianças: celebrar também é cuidar!', fonte: 'SBD', link: 'https://diabetes.org.br/d/', texto: 'Publicado em: 09/10/2026\nFonte: SBD\n\nTexto.' },
      { sourceId: 'society:SBD:https://diabetes.org.br/e/', titulo: 'Edital do TEEM 2027', fonte: 'SBD', link: 'https://diabetes.org.br/e/', texto: 'Publicado em: 09/10/2026\nFonte: SBD\n\nTexto do edital.' }
    ];
    const antes = chamadas.length;
    const rl = await radar.ler(pend, d2);
    const novas = chamadas.slice(antes);
    ok('ler: errata pelo tipo de publicação do PubMed, Perspective pelo DOI do NEJM e comunicado de data comemorativa vão para a regra',
      rl.ocultar_pela_regra.length === 3 && /pubmed:777 \(errata: tipo de publicação: Published Erratum\)/.test(rl.ocultar_pela_regra.join('|'))
      && /NEJMp2612982.*perspectiva/.test(rl.ocultar_pela_regra.join('|')) && /diabetes\.org\.br\/d\/ \(comunicado/.test(rl.ocultar_pela_regra.join('|')), JSON.stringify(rl.ocultar_pela_regra));
    ok('ler: o Perspective do NEJM nem vai à rede', !novas.some((u) => /NEJMp2612982/.test(decodeURIComponent(u))), novas.join(' '));
    const itens2 = JSON.parse(fs.readFileSync(path.join(d2, 'itens.json'), 'utf8'));
    const md = fs.readFileSync(path.join(d2, 'lote.md'), 'utf8');
    ok('ler: lote com o artigo e o edital do TEEM; ocultados marcados no itens.json e listados no fim do lote.md',
      rl.itens === 2 && itens2.filter((x) => x.regra).length === 3 && /## Ocultados pela regra/.test(md) && /Critério do professor/.test(md) && /"ocultar":"comunicado"/.test(md), JSON.stringify(rl));
    const rv = await radar.validar(d2);
    ok('validar (sem respostas): os 3 da regra viram SQL de ocultação; os 2 do lote ficam sem resposta', rv.ocultar.length === 3 && rv.sem_resposta.length === 2, JSON.stringify(rv));
  }

  // ---- 1b. notícias 'fora' ------------------------------------------------------------------------------------------
  {
    const d = tmp('news');
    const agora = Date.now();
    const c1 = { fonte: 'Eli Lilly', title: 'Lilly reports third-quarter 2026 financial results', link: 'https://investor.lilly.com/q3', desc: '', at: agora - 86400000, official: true };
    const c2 = { fonte: 'FDA', title: 'FDA approves selpercatinib for thyroid cancer', link: 'https://www.fda.gov/news/y', desc: 'On June 12, 2024...', at: agora - 86400000, official: true };
    const cands = [c1, c2].map((c) => Object.assign({ id: news.newsKey(c) }, c));
    grava(path.join(d, 'candidatas.json'), cands);
    grava(path.join(d, 'respostas.json'), { itens: [{ id: cands[0].id, categoria: 'fora' },
      { id: cands[1].id, categoria: 'aprovacao', titulo: 'FDA aprova o selpercatinibe', droga: 'selpercatinibe', data_evento: '2024-06-12', resumo: 'Aprovação antiga republicada.', orgao: 'FDA' }] });
    const r = await noticias.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('1b: só "fora" (e a velha da trava de data) → gravar.sql que só registra as decisões', r.inserir.length === 0 && r.fora_registradas === 2 && /etapa = 'news_fora'/.test(sql), JSON.stringify(r));
    ok('1b: registro em endodirect_tarefa_cc_bkp, etapa news_fora, uma vez por chave, com a candidata em `antes`',
      /insert into public\.endodirect_tarefa_cc_bkp \(etapa, chave, antes, md5_antes, motivo\)\nselect 'news_fora', f\.sid, f\.antes, md5\(f\.antes::text\), f\.motivo/.test(sql)
      && /where not exists \(select 1 from public\.endodirect_tarefa_cc_bkp b where b\.etapa = 'news_fora' and b\.chave = f\.sid\)/.test(sql)
      && sql.indexOf(cands[0].id) > 0 && sql.indexOf('Lilly reports third-quarter') > 0 && /evento antigo/.test(sql));
    ok('1b: sem notícia a inserir, o SQL não toca o payload (não precisa da janela)', !/endodirect_global_state set payload/.test(sql) && sql.indexOf(P.JANELA_RADAR_SQL) < 0 && semDelete(sql));
    ok('1b: conferência das decisões registradas', /-- Conferência[\s\S]*'fora' as situacao/.test(sql));
    const ens = fs.readFileSync(path.join(d, 'ensaio.sql'), 'utf8');
    ok('1b: ensaio.sql desfaz o registro (conferência vira erro proposital)', /raise exception 'ENSAIO \(nada gravado\): %'/.test(ens));
    // com uma notícia a inserir e uma "fora", as duas coisas no mesmo SQL
    const c3 = { fonte: 'FDA', title: 'FDA approves new oral GLP-1 for obesity', link: 'https://www.fda.gov/news/x', desc: 'The FDA approved...', at: agora - 86400000, official: true };
    const c3c = Object.assign({ id: news.newsKey(c3) }, c3);
    grava(path.join(d, 'candidatas.json'), cands.concat([c3c]));
    grava(path.join(d, 'respostas.json'), { itens: [{ id: cands[0].id, categoria: 'fora' },
      { id: c3c.id, categoria: 'aprovacao', titulo: 'FDA aprova o orforglipron', droga: 'orforglipron', data_evento: new Date(agora - 86400000).toISOString().slice(0, 10), resumo: 'A FDA aprovou o orforglipron.', orgao: 'FDA' }] });
    const r2 = await noticias.validar(d);
    const sql2 = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('1b: notícia + "fora" no mesmo SQL (jsonb_insert e registro; conferência com as duas)', r2.inserir.length === 1 && r2.fora_registradas === 1
      && /jsonb_insert/.test(sql2) && /'news_fora'/.test(sql2) && /union all\nselect f\.sid, 'fora'/.test(sql2), JSON.stringify(r2));
    const ch = noticias.sqlChaves();
    ok('1b: o SQL das chaves exclui as decisões "fora" (chave, título e link; 90 dias)',
      /select unnest\(array\[b\.chave, b\.antes->>'titulo', b\.antes->>'link'\]\) from public\.endodirect_tarefa_cc_bkp b\s+where b\.etapa = 'news_fora' and b\.em > now\(\) - interval '90 days'/.test(ch));
  }

  // ---- 2 + 1c. journalrss no artigo.js ------------------------------------------------------------------------------
  {
    const d = tmp('mural');
    // fixtures dentro do critério de inclusão de 07/12/2026 (antes 'Coorte', hoje oculto pelo critério)
    const it = (sigla, link, titulo, extra) => Object.assign({ source_id: 'journalrss:' + sigla + ':' + link, titulo, titulo_pt: titulo, fonte: sigla, publicationDate: '20/11/2026', tipo: 'Ensaio clínico', studyType: 'ECR', link, pmid: null }, extra || {});
    const dom = it('DOM', 'https://dom-pubs.onlinelibrary.wiley.com/doi/10.1111/dom.71543?af=R', 'Association Between Orforglipron and Blood Pressure');
    const cell = it('CellMetabolism', 'https://www.cell.com/cell-metabolism/fulltext/S1550-4131(26)00385-2?rss=yes', 'On the interpretation of weight loss');
    const metab = it('Metabolism', 'https://www.sciencedirect.com/science/article/pii/S0026049526003379?dgcid=rss_sd_all', 'Brain serotonin circuit reverses decline');
    const semNada = it('MolMetabolism', 'https://www.sciencedirect.com/science/article/pii/S2212877826001614?dgcid=rss_sd_all', 'Model-free dynamic PET quantifies renal glucose handling');
    const nejmP = it('NEJM', 'https://www.nejm.org/doi/full/10.1056/NEJMp2612255?rss=searchAndBrowse', 'Metabolic Liver Disease and Semaglutide Coverage');
    const errata = { source_id: 'pubmed:777', titulo: 'Erratum to semaglutide paper', fonte: 'X', tipo: 'Estudo Original', studyType: '', link: 'https://pubmed.ncbi.nlm.nih.gov/777/', pmid: '777' };
    const tirz = { source_id: 'pubmed:778', titulo: 'Tirzepatide trial', fonte: 'X', tipo: 'Ensaio Clínico', studyType: 'ECR', link: 'https://pubmed.ncbi.nlm.nih.gov/778/', pmid: '778' };
    const antes = chamadas.length;
    // ordem: fila (pubmed), depois journalrss; teto 3 = só 3 artigos com texto
    const r = await artigo.texto([errata, tirz, nejmP, dom, cell, semNada, metab, it('DOM', 'https://dom-pubs.onlinelibrary.wiley.com/doi/10.1111/dom.9?af=R', 'Fica para amanhã')], d, { teto: 3 });
    const novas = chamadas.slice(antes).map(decodeURIComponent);
    ok('journalrss: resumo pelo DOI no Europe PMC (DOM) e pelo título + PubMed (Metabolism); o PubMed da fila também', r.com_texto === 3 && r.journalrss_com_resumo === 2, JSON.stringify(r));
    ok('journalrss: sem resumo publicado → pulado com motivo sem_resumo', r.sem_resumo.length === 1 && r.sem_resumo[0] === semNada.source_id
      && JSON.parse(fs.readFileSync(path.join(d, P.slug(semNada.source_id) + '.fonte.json'), 'utf8')).motivo === 'sem_resumo');
    ok('1d no Mural: Perspective do NEJM (DOI), carta do Cell Metabolism (tipo no Europe PMC) e errata do PubMed (tipo de publicação) → ocultar',
      r.ocultar.length === 3 && /NEJMp2612255.*perspectiva/.test(r.ocultar.join('|')) && /00385-2.*carta/.test(r.ocultar.join('|')) && /pubmed:777.*errata/.test(r.ocultar.join('|')), JSON.stringify(r.ocultar));
    ok('1d no Mural: o Perspective do NEJM nem vai à rede', !novas.some((u) => /NEJMp2612255|Metabolic Liver Disease/.test(u)));
    ok('1c: teto da rodada (o resto fica para amanhã, sem ir à rede)', r.ficam_para_amanha.length === 1 && /dom\.9/.test(r.ficam_para_amanha[0]) && !novas.some((u) => /dom\.9|Fica para amanh/.test(u)), JSON.stringify(r.ficam_para_amanha));
    ok('artigo.js: TETO_RODADA = 25', artigo.TETO_RODADA === 25);
    const sd = (pii) => 'journalrss:EndocrinePractice:https://www.sciencedirect.com/science/article/pii/' + pii + '?dgcid=rss_sd_all';
    ok('slug: ids compridos da mesma revista não colidem (cortar em 90 juntava os do ScienceDirect) e o curto não muda',
      P.slug(sd('S1530891X26013388')) !== P.slug(sd('S1530891X2601339X')) && P.slug(sd('S1530891X26013388')).length <= 90
      && /S1530891X26013388/.test(P.slug(sd('S1530891X26013388'))) && P.slug('pubmed:123') === 'pubmed_123');
    const ocSql = fs.readFileSync(path.join(d, 'ocultar.sql'), 'utf8');
    ok('ocultar.sql: radar_hidden com backup radar_oculto, regra (oculta mesmo com aiSummary true), trava, janela e sem DELETE',
      /'radar_oculto', r\.sid, v, md5\(v::text\), r\.motivo/.test(ocSql) && /"regra":true/.test(ocSql) && /for update;/.test(ocSql) && ocSql.indexOf(P.JANELA_RADAR_SQL) > 0 && semDelete(ocSql)
      && /-- Conferência[\s\S]*payload->'radar_hidden' \? h\.sid/.test(ocSql));
    const loteDir = fs.readdirSync(d).filter((x) => /^lote-\d+$/.test(x)).map((x) => path.join(d, x));
    const fdom = loteDir.map((x) => path.join(x, P.slug(dom.source_id) + '.fonte.json')).find((f) => fs.existsSync(f));
    ok('journalrss: fonte do DOM no lote, base resumo, com o DOI e de onde veio o resumo', !!fdom && (() => { const f = JSON.parse(fs.readFileSync(fdom, 'utf8')).fonte; return f.base === 'resumo' && f.meta.doi === '10.1111/dom.71543' && /europepmc/.test(f.meta.resumo_de) && /7\.4 mmHg/.test(f.texto); })());
    const md = fs.readFileSync(path.join(loteDir[0], 'lote.md'), 'utf8');
    ok('lote.md: a regra das cartas/editoriais e o "ocultar"', /\{"ocultar":"carta\|resposta a/.test(md));
    // respostas: DOM ok, Metabolism ocultar (carta escapou), PubMed sem resposta; validar na pasta de cima
    const card = { titulo_card: 'Orforglipron e pressão', objetivo_rotulo: 'Objetivo', objetivo: 'Avaliar a pressão arterial com orforglipron', desfecho_rotulo: 'Desfecho primário', desfecho: 'Pressão sistólica na semana 72',
      resultado: { subtitulo: 'semana 72', grafico: { tipo: 'barras', itens: [{ rotulo: 'Placebo', valor: 1.1, texto: '−1,1 mmHg' }, { rotulo: 'Orforglipron', valor: 7.4, texto: '−7,4 mmHg', destaque: true }] }, numeros: [{ valor: '3127', rotulo: 'participantes' }], fonte: 'DOM' },
      pratica: [{ icone: 'medicamento', titulo: 'Efeito na pressão', detalhe: '' }, { icone: 'alerta', titulo: 'Análise post hoc', detalhe: '' }],
      visual: { tipo: 'numeros', itens: [{ valor: '−7,4', rotulo: 'mmHg' }, { valor: '3127', rotulo: 'participantes' }] }, conclusao: 'Reduziu a pressão.', frase: 'Pressão caiu **7,4 mmHg**.', nota: 'Post hoc', nota_tipo: 'limitacao', pe: 'Post hoc · 3127' };
    const pagina = { destaques: [{ valor: '−7,4', rotulo: 'mmHg' }], introducao: 'Contexto.', metodologia: [{ rotulo: 'Desenho', texto: 'Análise post hoc de 3 ensaios.' }, { rotulo: 'Amostra', texto: '3127 participantes.' }], resultados: { tabelas: [], itens: ['Queda de 7,4 mmHg.'] }, discussao: ['Os autores discutem.'], limitacoes: ['Post hoc.'], conclusao: 'Reduziu.' };
    grava(fdom.replace(/\.fonte\.json$/, '.resposta.json'), { card, pagina });
    const fmet = loteDir.map((x) => path.join(x, P.slug(metab.source_id) + '.fonte.json')).find((f) => fs.existsSync(f));
    grava(fmet.replace(/\.fonte\.json$/, '.resposta.json'), { ocultar: 'comentário' });
    const v = await artigo.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('validar: journalrss gravado com origem "journalrss" e base resumo', v.ok.length === 1 && /dom\.71543.*\(resumo/.test(v.ok[0]) && /"origem":"journalrss"/.test(sql) && /"modelo":"claude-code"/.test(sql), JSON.stringify(v));
    ok('validar: sem_resumo vira falha com tentativas +1 (volta em 3 dias), não 2 como o sem_texto', v.falhas.some((x) => /MolMetabolism.*sem_resumo/.test(x)) && /"motivo":"sem_resumo"/.test(sql)
      && /case when v\.meta->>'motivo' = 'sem_texto' then 2 else 1 end/.test(sql));
    ok('validar: {"ocultar":"comentário"} na resposta + os do `texto` → ocultar.sql da pasta', v.ocultar.length === 4 && /Metabolism.*comentário \(decisão do Claude Code\)/.test(v.ocultar.join('|')), JSON.stringify(v.ocultar));
    const porArtigo = fdom.replace(/\.fonte\.json$/, '.gravar.sql');
    ok('1c: um gravar.sql por artigo, com a mesma guarda e a conferência só dele', fs.existsSync(porArtigo) && v.sql_por_artigo === 2
      && (() => { const s1 = fs.readFileSync(porArtigo, 'utf8'); return /where a\.status <> 'ok'\nreturning/.test(s1) && /card_confere/.test(s1) && s1.indexOf('dom.71543') > 0 && s1.indexOf('S0026049526003379') < 0 && s1.length < sql.length; })());
    ok('Mural/SQL: sem DELETE', semDelete(sql));
    // A lista dos journalrss
    const jr = artigo.sqlJournalRss(25);
    ok('sql-journalrss: 30 dias, sem PMID nem PMC, sem página pronta, fora do radar_hidden, resumo do radar já feito, sem_resumo só depois de 3 dias',
      /x->>'sourceId' like 'journalrss:%'/.test(jr) && /aiSummary', ''\) <> 'false'/.test(jr) && /30 \* 86400/.test(jr) && /!~ '\^\[0-9\]\+\$'/.test(jr)
      && /!~\* 'pmc'/.test(jr) && /not \(oc\.hs \? \(x->>'sourceId'\)\)/.test(jr) && /a\.status = 'ok' or a\.meta \? 'pular'/.test(jr) && /'sem_resumo' and a\.updated_at > now\(\) - interval '3 days'/.test(jr) && /limit 25\) s;/.test(jr));
  }

  // ---- front: o card de journalrss é pedido e mostrado ---------------------------------------------------------------
  {
    const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
    const sqlRpc = fs.readFileSync(path.join(RAIZ, 'supabase', 'mural-artigos-formato-novo.sql'), 'utf8');
    const exige = (html.match(/function muralExigeCard\(a\)\{[\s\S]*?\n\}/) || [''])[0];
    ok('front: muralExigeCard cobre journalrss: (sem card não aparece; com card, sim)', /sid\.indexOf\('journalrss:'\)!==0/.test(exige) && /sid\.indexOf\('pubmed:'\)!==0/.test(exige));
    ok('front: a grade pede o card dos artigos sem card (semCard), que inclui os journalrss', /muralCarregarCardsIds\(g\.pageAvisos\.map\(function\(a\)\{return a\.sourceId;\}\)\.concat\(g\.semCard\)/.test(html));
    ok('front: a página abre pela rpc por source_id para qualquer artigo (não depende de muralPodeGerar)', /if\(a\.sourceId\)muralCarregarPagina\(a,admin\);/.test(html) && /if\(d&&d\.pagina\)\{muralPaginas\[sid\]=\{st:'ok',d:d\}/.test(html));
    const cards = (sqlRpc.match(/create or replace function public\.endodirect_mural_artigos_cards[\s\S]*?\$function\$;/) || [''])[0];
    ok('rpc endodirect_mural_artigos_cards: só status ok e o source_id pedido, sem filtro de prefixo', /a\.status = 'ok' and a\.card is not null/.test(cards) && /a\.source_id = any/.test(cards) && !/pubmed|journalrss|like/.test(cards));
  }

  // ---- artigo longo chega inteiro a quem escreve (01/01/2027) -------------------------------------------------------
  {
    const D = require('../lib/discussao.js');
    const ft = { licenca: { cc: 'CC BY', redistribuivel: true }, palavras: 9000, pmcid: 'PMC1', figuras: [], tabelas: [],
      secoes: [{ titulo: 'Corpo', paragrafos: ['palavra '.repeat(9000)] }, { titulo: 'Limitações', paragrafos: ['FIM DO ARTIGO'] }] };
    const it = { link: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1/', titulo: 'x' };
    const curto = await M.obterTexto(it, { fetchFullText: async () => ft }), longo = await M.obterTexto(it, { fetchFullText: async () => ft, teto: P.TETO_LEITURA });
    ok('o teto do lib continua para quem paga por token', /texto truncado/.test(curto.texto));
    ok('com o teto de leitura, o artigo chega inteiro', /FIM DO ARTIGO/.test(longo.texto) && !/texto truncado/.test(longo.texto));
    ok('a discussão também recebe o artigo inteiro', /FIM DO ARTIGO/.test(D.montarPrompt(it, ft, P.TETO_LEITURA)));
  }

  // ---- conflito de interesse e financiamento chegam a quem escreve (01/01/2027) -------------------------------------
  {
    const F = require('../lib/fulltext.js'), corpo = '<body><sec><title>Intro</title><p>' + 'palavra comum do texto '.repeat(200) + '</p></sec></body>';
    const xml = (b) => '<article><front><funding-group><funding-statement>This work was funded by Empresa X.</funding-statement></funding-group></front>' + corpo + '<back>' + b + '</back></article>';
    const a = F.parseJats(xml('<sec sec-type="COI-statement"><title>Conflict of interest</title><p>AB is an employee of Empresa X.</p></sec>'));
    const b = F.parseJats(xml('<fn-group><fn fn-type="conflict"><p>CD has received fees from Empresa Y.</p></fn></fn-group>'));
    const c = F.parseJats(xml('<sec><title>Competing interests</title><p>The authors declare no competing interests.</p></sec>'));
    ok('conflito em seção própria', /AB is an employee of Empresa X/.test(a.declaracoes.conflito) && !/^Conflict of interest/.test(a.declaracoes.conflito));
    ok('conflito em nota', /CD has received fees/.test(b.declaracoes.conflito)); ok('conflito pelo título', /no competing interests/.test(c.declaracoes.conflito));
    ok('financiamento', /funded by Empresa X/.test(a.declaracoes.financiamento));
    ok('vão no texto de quem escreve, mesmo com teto baixo', /Conflito de interesses e financiamento[\s\S]*employee of Empresa X/.test(F.fullTextForPrompt(a, 1200)));
    ok('sem declaração, nada entra', !/Conflito de interesses/.test(F.fullTextForPrompt({ figuras: [], tabelas: [], secoes: [] }, 1200)));
  }

  // ---- o aluno não lê sobre o texto que quem escreve recebeu (01/01/2027) ------------------------------------------
  ['O texto fornecido está truncado na seção de limitações.', 'Os resultados não constam do trecho disponível.', 'O texto integral fornecido está truncado.',
    'O texto está truncado antes dessa seção.'].forEach((s) => ok('recusa: ' + s, !!P.vetadaEm({ pagina: { limitacoes: [s] } })));
  ['A curva foi truncada em 5 anos.', 'A forma truncada da inibina não tem atividade.', 'O fármaco está disponível no Brasil.'].forEach((s) => ok('aceita: ' + s, !P.vetadaEm({ pagina: { limitacoes: [s] } })));

  // ---- "pede/pedem" (01/01/2027): os autores recomendam, o quadro exige ----------------------------------------------
  ok('"pedem" no card é recusado', !!P.vetadaEm({ card: { frase: 'Os autores pedem novos estudos.' } }));
  ok('"Pede" na página é recusado', !!P.vetadaEm({ pagina: { discussao: ['Pede cautela na interpretação.'] } }));
  ok('impede, pediatria e pedido passam', !P.vetadaEm({ pagina: { discussao: ['O efeito impede a conclusão; a pediatria e o pedido ficam, e os autores recomendam cautela.'] } }));

  // ---- RE_VETADAS com acento ----------------------------------------------------------------------------------------
  {
    [['pessoas diabéticas', true], ['os obesos', true], ['Pacientes diabéticos', true], ['em obesas', true], ['adultos obesos.', true],
      ['doença renal crônica não diabética', false], ['retinopatia diabética', false], ['cetoacidose diabética', false], ['não obesos', false], ['os obesogênicos', false]]
      .forEach(([t, esp]) => ok('temVetada("' + t + '") = ' + esp, M.temVetada(t) === esp));
  }

  // ---- CRITÉRIO DE INCLUSÃO (professor, 07/12/2026; coorte liberada em 09/12/2026) ---------------------------------
  // "O mural é para artigos com aplicação clínica": ensaio randomizado, metanálise, revisão clínica, diretriz e
  // consenso entram; pré-clínico, caso-controle, transversal, qualitativo e fase 1 não.
  // 🧨 Em 09/12/2026 o professor viu o Mural magro — 15 dos 17 artigos do dia ocultados, 10 deles por "observacional" —
  // e decidiu: *"coorte pode liberar"*. A coorte voltou; o resto do critério de 07/12 continua valendo. Quebrar isto em
  // silêncio é fácil: basta alguém reinstalar \bcohort\b na lista de exclusão e o Mural volta a perder metade do dia.
  {
    const P = require(path.join(PASTA, 'ponte.js'));
    const fc = (titulo, studyType) => P.foraDoCriterio({ titulo, studyType });
    [['Effects of semaglutide: a randomized trial', 'Ensaio clínico randomizado', ''],
     ['Meta-analysis of observational studies on vitamin D', 'Metanálise de estudos observacionais', ''],
     ['Management of hypothyroidism: a clinical review', 'Revisão narrativa', ''],
     ['2026 ESC guideline on diabetes', 'Diretriz', ''],
     ['Gut microbiota in mice fed a high-fat diet', 'Estudo experimental com modelos animais', 'pré-clínico'],
     ['Zebrafish models of osteogenesis imperfecta', '', 'pré-clínico'],
     ['Association of X with Y: a prospective cohort study', 'Estudo de coorte', ''],
     ['Cardiovascular safety of romosozumab: a nationwide registry-based cohort', 'Estudo de coorte', ''],
     ['Risco de fratura: estudo de coorte retrospectiva no TriNetX', 'Estudo de coorte', ''],
     ['Vitamin D and falls: a case-control study', 'Estudo caso-controle', 'observacional'],
     ['Prevalence of obesity in Brazil: a cross-sectional study', 'Estudo transversal', 'observacional'],
     ['Thyroid function in pregnancy: a retrospective chart review', 'Revisao retrospectiva', 'observacional'],
     ['Experiences of diabetes burnout: a qualitative descriptive study', 'Estudo qualitativo', 'observacional'],
     ['Phase 1 study of a novel GLP-1 agonist', 'Estudo de fase 1', 'fase 1']]
      .forEach(([t, st, esp]) => ok('critério: "' + t.slice(0, 44) + '" → ' + (esp || 'entra'), fc(t, st) === esp, fc(t, st)));
    // 🧨 A metanálise DE OBSERVACIONAIS entra: a regra de inclusão é conferida antes da de exclusão.
    ok('🧨 metanálise de coortes entra, apesar da palavra "cohort"', P.foraDoCriterio({ titulo: 'Meta-analysis of cohort studies of statins', studyType: 'Metanálise' }) === '');
    ok('as três categorias novas estão na lista de ocultos', ['pré-clínico', 'observacional', 'fase 1', 'ciência básica'].every((c) => P.CATEGORIAS_OCULTAS.indexOf(c) >= 0));
    ok('tipoOculto aplica o critério', (P.tipoOculto({ titulo: 'A cross-sectional study of fractures' }) || {}).categoria === 'observacional');
    // 🧨 09/12/2026: a coorte não pode voltar a ser ocultada por nenhum dos três caminhos (título, tipo de estudo, regex em português).
    ok('🧨 coorte entra pelo título', P.tipoOculto({ titulo: 'A prospective cohort study of fractures' }) === null);
    ok('🧨 coorte entra pelo tipo de estudo do radar', P.tipoOculto({ titulo: 'Fraturas e romosozumabe', studyType: 'Estudo de coorte' }) === null);
    ok('🧨 coorte retrospectiva entra', P.foraDoCriterio({ titulo: 'Fractures after denosumab: a retrospective cohort study', studyType: 'Estudo de coorte' }) === '');
    ok('estudo de registro entra (é coorte pelo desenho)', P.foraDoCriterio({ titulo: 'A registry-based study of hip fracture outcomes', studyType: '' }) === '');
    ok('relato de caso continua fora, mesmo com a coorte liberada', (P.tipoOculto({ titulo: 'Cushing syndrome: a case report' }) || {}).categoria === 'relato de caso');
  }

  // ---- SKILL.md -----------------------------------------------------------------------------------------------------
  {
    const sk = fs.readFileSync(path.join(PASTA, 'SKILL.md'), 'utf8');
    const skN = sk.replace(/\s+/g, ' ');
    const so = (t) => t.split('\n').filter((l) => !/^\s*--/.test(l)).join(' ').replace(/\s+/g, ' ').trim();
    ok('SKILL.md traz o SQL de artigo.js sql-journalrss 25 igual ao da ferramenta', skN.indexOf(so(artigo.sqlJournalRss(25))) >= 0);
    ['news_fora', 'journalrss', 'sem_resumo', 'ocultar.sql', '<slug>.gravar.sql', 'Reply to', 'Correspondence', 'Perspective', 'errata', 'TEEM',
      'posicionamento', 'Conitec', 'Outubro Rosa', 'fato ou fake', '"ocultar":"comunicado"', 'ORQUESTRADA', 'Agent', 'no máximo 3', 'resumo provisório', 'Mural 25']
      .forEach((t) => ok('SKILL.md menciona ' + t, sk.indexOf(t) >= 0));
  }

  ok('nenhum endereço fora do Europe PMC e do efetch do PubMed', chamadas.every((u) => /ebi\.ac\.uk\/europepmc|eutils\.ncbi\.nlm\.nih\.gov\/entrez\/eutils\/efetch/.test(u)), chamadas.join(' '));
  console.log(bad ? '\nFALHOU: ' + bad : '\n✓ tarefa do Claude Code: semAbstract sem resumo, notícias "fora" registradas, cartas/editoriais/errata e comunicados fora do critério ocultados, journalrss com página + card a partir do resumo');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
