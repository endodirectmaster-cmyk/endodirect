// TAREFA DIÁRIA DO CLAUDE CODE: radar, notícias, Mural e discussões sem a API cobrada à parte (30/11/2026).
//
// Professor: "nunca utilizar execução de API sendo cobrada à parte". O texto que a API escrevia (resumo do radar,
// Breaking News, página + card do Mural, discussão) passa a ser escrito pelo Claude Code, e as ferramentas de
// .claude/skills/mural-claude-code/ (radar.js, noticias.js, artigo.js, discussao.js, ponte.js) montam o item com as
// MESMAS funções do servidor, entregando a elas a resposta escrita no lugar da resposta da API (fetch simulado).
//
// 🧨 O QUE ESTE TESTE PRENDE (sem rede):
//  1. ponte: jsonb::text igual ao do Postgres (md5 conferido no banco em 30/11), leitura da saída do conector, e o fetch
//     simulado que RECUSA qualquer endereço e devolve o fetch original no fim;
//  2. radar: item do PubMed, de RSS de revista e de sociedade saem como o servidor gravaria (texto "📝 Resumo / 💡 Na
//     prática / ⚠️ Cautela", rótulos canônicos, fármaco em DCB, aiSummary:true); semAbstract → radar_hidden; palavra
//     vetada → recusa; o SQL trava o payload, faz backup por item, só mexe em item ainda pendente e respeita a janela;
//  3. notícias: Breaking News oficial com pushPendente, data de evento velha descartada (a trava do classifyNews), SQL
//     com guarda de duplicata e jsonb_insert;
//  4. Mural: página + card-infográfico conferidos (números do texto, inclusive o ponto médio da Lancet e a entidade
//     "&#xb7;" do PubMed), número inventado/palavra vetada/card incompleto recusados, sem texto → falha como o servidor;
//  5. discussões: tabela do artigo colada pelo marcador, mínimo de 800 caracteres, meta do servidor com modelo
//     claude-code, discussão existente não sobrescrita sem --refazer;
//  6. nenhuma ferramenta toca a rede na validação e nenhuma chama api.anthropic.com de verdade; nada de DELETE no SQL;
//  7. as correções do lib que a tarefa revelou: <body id="…"> do JATS da Wiley e números da Lancet/entidades;
//  8. a SKILL.md com os passos que o professor pediu.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PASTA = path.join(RAIZ, '.claude', 'skills', 'mural-claude-code');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
const tmp = (n) => fs.mkdtempSync(path.join(os.tmpdir(), 'tarefa-cc-' + n + '-'));
const grava = (p, o) => fs.writeFileSync(p, typeof o === 'string' ? o : JSON.stringify(o));

// Qualquer fetch de verdade durante a validação é falha do teste.
const chamadas = [];
global.fetch = async (url) => { chamadas.push(String(url)); throw new Error('rede proibida no teste: ' + url); };
const FETCH_DO_TESTE = global.fetch;

const P = require(path.join(PASTA, 'ponte.js'));
const radar = require(path.join(PASTA, 'radar.js'));
const noticias = require(path.join(PASTA, 'noticias.js'));
const artigo = require(path.join(PASTA, 'artigo.js'));
const discussao = require(path.join(PASTA, 'discussao.js'));
const M = require(path.join(RAIZ, 'lib', 'mural-artigo.js'));
const FT = require(path.join(RAIZ, 'lib', 'fulltext.js'));

const semDelete = (sql) => !/\bdelete\b/i.test(sql);

(async () => {
  // ---- 1. ponte ----------------------------------------------------------------------------------------------------
  {
    const o = { zeta: 1, a: 'ação "x" \\ \n', bb: [1.5, null, true, { y: 2, xx: 'é' }], 'é': 9.4, aa: -0.25, e: {} };
    // md5 do mesmo objeto calculado pelo Postgres em 30/11/2026: select md5('{…}'::jsonb::text)
    ok('jsonbTexto = jsonb::text do Postgres (chaves por tamanho, ", " e ": ")', P.md5(P.jsonbTexto(o)) === 'c44fb1110c5828ac5a0824e7a80456dc', P.jsonbTexto(o));
    const d = tmp('ponte');
    grava(path.join(d, 'a.json'), JSON.stringify({ result: 'Below is the result...\n\n<untrusted-data-abc-123>\n[{"pendentes":[{"sourceId":"pubmed:1"}]}]\n</untrusted-data-abc-123>\n\nUse this data' }));
    const lido = P.lerJsonSql(path.join(d, 'a.json'));
    ok('lerJsonSql lê o arquivo que o conector grava (uma coluna → o valor)', Array.isArray(lido) && lido[0].sourceId === 'pubmed:1', JSON.stringify(lido));
    grava(path.join(d, 'b.json'), '[{"total":3,"fila":[{"source_id":"x"}]}]');
    const b = P.lerJsonSql(path.join(d, 'b.json'));
    ok('lerJsonSql mantém a linha com várias colunas', Array.isArray(b) && b[0].total === 3);
    let recusou = false;
    await P.comIA(() => '{}', async () => { try { await fetch('https://eutils.ncbi.nlm.nih.gov/x'); } catch (e) { recusou = /rede bloqueada/.test(e.message); } });
    ok('o fetch simulado recusa qualquer endereço que não seja o da "API"', recusou);
    ok('e devolve o fetch original no fim', global.fetch === FETCH_DO_TESTE);
    const r = await P.comIA(() => 'texto', async () => (await (await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', body: '{}' })).json()));
    ok('a "API" simulada responde no formato da API com o modelo claude-code', r.model === 'claude-code' && r.content[0].text === 'texto');
    ok('entidades decodifica "&#xb7;" do PubMed', P.entidades('5&#xb7;9% &#183;') === '5·9% ·');
  }

  // ---- 2. radar ----------------------------------------------------------------------------------------------------
  {
    const d = tmp('radar');
    const itens = [
      { id: 'pubmed:111', tipo: 'pubmed', pmid: '111', titulo: 'Semaglutide in adolescents: a randomized trial', fonte: 'Diabetes Care', link: 'https://doi.org/10.1/x', publicationDate: '2026 Nov 3', studyType: 'Ensaio clinico randomizado', subespecialidade: 'Obesidade', abstract: 'Background. '.repeat(30) },
      { id: 'journalrss:DOM:https://dom-pubs.onlinelibrary.wiley.com/doi/10.1111/dom.1?af=R', tipo: 'journalrss', sigla: 'DOM', titulo: 'Orforglipron and blood pressure', fonte: 'Diabetes, Obesity and Metabolism', link: 'https://dom-pubs.onlinelibrary.wiley.com/doi/10.1111/dom.1?af=R', publicationDate: '11/11/2026', abstract: 'Aims. '.repeat(60) },
      { id: 'society:SBD:https://diabetes.org.br/x/', tipo: 'society', sigla: 'SBD', titulo: 'Outubro Rosa', fonte: 'SBD', link: 'https://diabetes.org.br/x/', publicationDate: '28/10/2026', cabecalho: 'Publicado em: 28/10/2026\nFonte: SBD (Sociedade Brasileira de Diabetes)', abstract: 'Texto do comunicado.' },
      { id: 'pubmed:222', tipo: 'pubmed', pmid: '222', titulo: 'Erratum', fonte: 'JAMA', link: 'https://pubmed.ncbi.nlm.nih.gov/222/', publicationDate: '', studyType: 'Artigo cientifico', subespecialidade: '', abstract: 'This article is protected by copyright. All rights reserved.' },
      { id: 'pubmed:444', tipo: 'pubmed', pmid: '444', titulo: 'Lido sem resumo', fonte: 'JAMA', link: 'https://pubmed.ncbi.nlm.nih.gov/444/', publicationDate: '', studyType: '', subespecialidade: '', abstract: '' },
      { id: 'pubmed:333', tipo: 'pubmed', pmid: '333', titulo: 'Weaning of insulin', fonte: 'Diabetes', link: 'https://pubmed.ncbi.nlm.nih.gov/333/', publicationDate: '', studyType: '', subespecialidade: 'Diabetes', abstract: 'x'.repeat(300) }
    ];
    const respostas = { itens: [
      { id: 'pubmed:111', semAbstract: false, tituloPt: 'Semaglutida em adolescentes: ensaio randomizado', tipo: 'Ensaio clínico randomizado', subespecialidade: 'obesidade', tipoMural: 'Ensaio Clinico', resumo: 'Adolescentes receberam semaglutide ou placebo.', porque: 'Opção para adolescentes.', cautela: 'Seguimento curto.' },
      { id: 'journalrss:DOM:https://dom-pubs.onlinelibrary.wiley.com/doi/10.1111/dom.1?af=R', semAbstract: false, tituloPt: 'Orforglipron e pressão arterial', tipo: 'Análise post hoc de ensaios', subespecialidade: 'Obesidade', tipoMural: 'Ensaio Clínico', resumo: 'Análise dos ensaios ATTAIN.', porque: 'Efeito na pressão.', cautela: 'Post hoc.' },
      { id: 'society:SBD:https://diabetes.org.br/x/', tituloPt: 'Outubro Rosa', resumo: 'A SBD discute alimentação e risco de câncer de mama.' },
      { id: 'pubmed:222', semAbstract: true, tituloPt: 'Errata', tipo: '', subespecialidade: '', tipoMural: '', resumo: '', porque: '', cautela: '' },
      { id: 'pubmed:444', semAbstract: true, tituloPt: '', tipo: '', subespecialidade: '', tipoMural: '', resumo: '', porque: '', cautela: '' },
      // Ensaio clínico desde 07/12/2026: com 'Coorte' o item sai antes pelo critério de inclusão e nunca chegava à palavra vetada.
      { id: 'pubmed:333', semAbstract: false, tituloPt: 'Retirada da insulina', tipo: 'Ensaio clínico randomizado', subespecialidade: 'Diabetes', tipoMural: 'Ensaio clínico', resumo: 'O desmame da insulina foi avaliado.', porque: 'x', cautela: 'y' }
    ] };
    grava(path.join(d, 'itens.json'), itens);
    grava(path.join(d, 'respostas.json'), respostas);
    const r = await radar.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('radar: 3 resumos, 1 ocultado, 2 recusados', r.resumos === 3 && r.ocultar.length === 1 && r.recusas.length === 2, JSON.stringify(r));
    ok('radar: semAbstract vai para o radar_hidden', r.ocultar[0] === 'pubmed:222');
    const recR = Object.fromEntries(r.recusas);
    ok('radar: palavra vetada (desmame) recusa o item', /vetada/.test(recR['pubmed:333'] || ''));
    ok('radar: semAbstract sem resumo lido (falha de rede) não oculta o artigo', /não ocultar/.test(recR['pubmed:444'] || ''));
    const patches = JSON.parse(sql.match(/jsonb_to_recordset\('(\[[\s\S]*?\])'::jsonb\) as x\(sid text, patch jsonb\)/)[1].replace(/''/g, "'"));
    const pm = patches.find((x) => x.sid === 'pubmed:111').patch;
    ok('radar/PubMed: aiSummary:true', pm.aiSummary === true);
    // 02/12/2026: a resposta diz "ensaio clinico" e o radar grava 'Estudo Original' — o tipo foi fundido
    // (MURAL_TYPE_LEGADO em lib/radar.js), e a fase/desenho continuam no texto e no studyType.
    ok('radar/PubMed: tipo canônico, com "ensaio clinico" convertido em Estudo Original', pm.tipo === 'Estudo Original' && pm.subespecialidade === 'Obesidade', pm.tipo + ' / ' + pm.subespecialidade);
    ok('radar/PubMed: texto no formato do radar', /^📅 Data de publicação: 03\/11\/2026\n🔬 Tipo de estudo: Ensaio clínico randomizado\n📝 Resumo: .+\n💡 Na prática: .+\n⚠️ Cautela\/limitação: .+$/.test(pm.texto), pm.texto);
    ok('radar/PubMed: fármaco em DCB (semaglutide → semaglutida)', /semaglutida/.test(pm.resumo) && !/semaglutide/.test(pm.texto));
    ok('radar/PubMed: titulo_pt, studyType, resumo e porque preenchidos', pm.titulo_pt === 'Semaglutida em adolescentes: ensaio randomizado' && pm.studyType === 'Ensaio clínico randomizado' && pm.porque === 'Opção para adolescentes.');
    ok('radar/PubMed: só os campos que o summarizeWithAI preenchia', Object.keys(pm).sort().join(',') === 'aiSummary,porque,resumo,studyType,subespecialidade,texto,tipo,titulo_pt', Object.keys(pm).join(','));
    const jr = patches.find((x) => /^journalrss:/.test(x.sid)).patch;
    ok('radar/RSS: data gravada + formato do buildJournalRssItem', /^📅 Data de publicação: 11\/11\/2026\n🔬 Tipo de estudo: Análise post hoc de ensaios\n📝 Resumo: /.test(jr.texto) && jr.tipo === 'Estudo Original', jr.texto);
    const so = patches.find((x) => /^society:/.test(x.sid)).patch;
    ok('radar/sociedade: cabeçalho mantido e texto formal', so.texto === 'Publicado em: 28/10/2026\nFonte: SBD (Sociedade Brasileira de Diabetes)\n\nA SBD discute alimentação e risco de câncer de mama.' && so.aiSummary === true && so.titulo_pt === '', so.texto);
    ok('radar/SQL: recusa nas janelas do radar (10:30 e 20:00 UTC)', sql.indexOf(P.JANELA_RADAR_SQL) > 0 && /raise exception 'janela do radar/.test(sql));
    ok('radar/SQL: payload travado e uma gravação no fim', /for update;/.test(sql) && (sql.match(/update public\.endodirect_global_state set payload = p/g) || []).length === 1);
    ok('radar/SQL: jsonb_set POR ITEM e só em item ainda pendente', /jsonb_set\(p, array\['radar_avisos', pos::text\]/.test(sql) && /e\.v->>'aiSummary' = 'false'/.test(sql));
    ok('radar/SQL: backup de cada item antes', /insert into public\.endodirect_tarefa_cc_bkp[\s\S]*'radar', r\.sid, p->'radar_avisos'->pos, md5/.test(sql));
    ok('radar/SQL: conferência por md5 dos campos gravados', sql.indexOf(P.md5(P.jsonbTexto(pm))) > 0);
    ok('radar/SQL: sem a palavra DELETE', semDelete(sql));
    // Lotes em subpastas (subagentes): validar na pasta de cima junta todos num SQL só.
    const cima = tmp('radar-lotes');
    [[0, 1], [1, 2]].forEach(([a, b], k) => {
      const dl = path.join(cima, 'lote-' + (k + 1)); fs.mkdirSync(dl);
      grava(path.join(dl, 'itens.json'), itens.slice(a, b));
      grava(path.join(dl, 'respostas.json'), { itens: respostas.itens.slice(a, b) });
    });
    const rl = await radar.validar(cima);
    ok('radar: validar na pasta de cima junta os lote-N/', rl.resumos === 2 && rl.recusas.length === 0, JSON.stringify(rl));
  }

  // ---- 3. notícias -------------------------------------------------------------------------------------------------
  {
    const news = require(path.join(RAIZ, 'lib', 'news.js'));
    const d = tmp('news');
    const agora = Date.now();
    const c1 = { fonte: 'FDA', title: 'FDA approves new oral GLP-1 for obesity', link: 'https://www.fda.gov/news/x', desc: 'The FDA approved...', at: agora - 86400000, sourceUrl: '', sourceName: '', official: true };
    const c2 = { fonte: 'FDA', title: 'FDA approves selpercatinib for thyroid cancer', link: 'https://www.fda.gov/news/y', desc: 'On June 12, 2024...', at: agora - 86400000, sourceUrl: '', sourceName: '', official: true };
    // Lançamento comercial no site oficial da empresa (vira Comunicado) e "lançamento" vindo da agência (não vale).
    const c3 = { fonte: 'Novo Nordisk', title: 'Novo Nordisk lança semaglutida oral no Brasil', link: 'https://news.google.com/rss/articles/x', desc: 'Chega às farmácias...', at: agora - 86400000, sourceUrl: 'https://www.novonordisk.com.br', sourceName: 'Novo Nordisk', official: false };
    const c4 = { fonte: 'FDA', title: 'FDA launches new drug portal', link: 'https://www.fda.gov/z', desc: '', at: agora - 86400000, sourceUrl: '', sourceName: '', official: true };
    const c5 = { fonte: 'Eli Lilly', title: 'Lilly reports third-quarter 2026 financial results', link: 'https://investor.lilly.com/q3', desc: '', at: agora - 86400000, sourceUrl: '', sourceName: '', official: true };
    const cands = [c1, c2, c3, c4, c5].map((c) => Object.assign({ id: news.newsKey(c) }, c));
    grava(path.join(d, 'candidatas.json'), cands);
    grava(path.join(d, 'respostas.json'), { itens: [
      { id: cands[0].id, categoria: 'aprovacao', titulo: 'FDA aprova o orforglipron', droga: 'orforglipron', data_evento: new Date(agora - 86400000).toISOString().slice(0, 10), resumo: 'A FDA aprovou o orforglipron (orforglipron) para obesidade.', orgao: 'FDA' },
      { id: cands[1].id, categoria: 'aprovacao', titulo: 'FDA aprova o selpercatinibe', droga: 'selpercatinibe', data_evento: '2024-06-12', resumo: 'Aprovação antiga republicada.', orgao: 'FDA' },
      { id: cands[2].id, categoria: 'lancamento', titulo: 'Novo Nordisk lança a semaglutida oral no Brasil', droga: 'semaglutida oral', data_evento: '', resumo: 'A Novo Nordisk iniciou a venda da semaglutide oral no Brasil.', orgao: 'Novo Nordisk' },
      { id: cands[3].id, categoria: 'lancamento', titulo: 'Portal', droga: '', data_evento: '', resumo: 'Portal.', orgao: 'FDA' },
      { id: cands[4].id, categoria: 'fora' }
    ] });
    const r = await noticias.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('notícias: a de evento antigo é descartada pela trava de data do classifyNews', r.descartadas.indexOf(cands[1].id) >= 0, JSON.stringify(r));
    ok('notícias: resultado financeiro de empresa ("fora") não entra', r.descartadas.indexOf(cands[4].id) >= 0);
    ok('notícias: "lançamento" que não vem do site oficial da empresa é recusado', r.recusas.some((x) => x[0] === cands[3].id && /site oficial da empresa/.test(x[1])), JSON.stringify(r.recusas));
    ok('notícias: entram 2 (a aprovação e o lançamento)', r.inserir.length === 2, JSON.stringify(r.inserir));
    const todos = JSON.parse(sql.match(/jsonb_array_elements\('(\[[\s\S]*?\])'::jsonb\)/)[1].replace(/''/g, "'"));
    const lanc = todos.find((x) => x.sourceId === cands[2].id);
    ok('notícias: lançamento comercial vira Comunicado comum (sem breaking, sem push, texto próprio, DCB)', lanc && lanc.tipo === 'Comunicado' && !('breaking' in lanc) && !('pushPendente' in lanc)
      && /^🏷️ Tipo: Lançamento comercial de medicamento\n📝 Resumo: A Novo Nordisk iniciou a venda da semaglutida oral/.test(lanc.texto), JSON.stringify(lanc));
    const it = todos.find((x) => x.sourceId === cands[0].id);
    ok('notícias: item do buildBreakingItem (breaking, Breaking News, texto "🏷️ Tipo")', it.breaking === true && it.tipo === 'Breaking News' && /^🏷️ Tipo: Lançamento\/Aprovação de medicamento\n📝 Resumo: A FDA aprovou/.test(it.texto) && it.aiSummary === true, it.texto);
    ok('notícias: fonte oficial → pushPendente:true (o radar manda o push na rodada seguinte)', it.pushPendente === true && it.official === true);
    ok('notícias/SQL: guarda de duplicata, jsonb_insert no topo, backup e janela', /jsonb_insert\(p, '\{radar_avisos,0\}', r\.it\)/.test(sql) && /v->>'sourceId' = r\.it->>'sourceId'/.test(sql) && /'noticia'/.test(sql) && sql.indexOf(P.JANELA_RADAR_SQL) > 0);
    ok('notícias/SQL: conferência por md5 do item inteiro', sql.indexOf(P.md5(P.jsonbTexto(it))) > 0);
    ok('notícias/SQL: sem a palavra DELETE', semDelete(sql));
    const ens = fs.readFileSync(path.join(d, 'ensaio.sql'), 'utf8');
    ok('ensaio.sql: o mesmo SQL com a conferência como erro proposital (tudo desfeito)', ens.indexOf(sql.slice(0, sql.lastIndexOf('\n-- Conferência'))) === 0 && /raise exception 'ENSAIO \(nada gravado\): %', r;\nend \$ensaio\$;\n$/.test(ens));
  }

  // ---- 3b. notícias: a página inicial da Anvisa, lida direto ---------------------------------------------------------
  // 28/12/2026: a Anvisa publicou o registro da insulina semanal às 11h54, o Google Notícias só o mostrou depois da
  // checagem das 16h43, e o aviso acabou saindo à mão com link de imprensa.
  {
    const news = require(path.join(RAIZ, 'lib', 'news.js'));
    const base = '/anvisa/pt-br/assuntos/noticias-anvisa/2026/';
    const manchete = (href, chapeu, titulo, sub) => '<a class="m" href="' + href + '"><div class="i"><img src="/x.jpeg" srcSet="/a 32w, /b 64w"/></div><div class="c"><div>' + chapeu
      + '</div><h2>' + titulo + '</h2>' + (sub ? '<p>' + sub + ' </p>' : '') + '</div></a>';
    const inicial = manchete(base + 'anvisa-aprova-registro-de-insulina-de-aplicacao-semanal', 'MEDICAMENTOS', 'Anvisa aprova registro de insulina de aplicação semanal', 'Produto é indicado para o tratamento de adultos com diabetes tipo 2')
      + manchete(base + 'anvisa-aprova-registro-de-medicamento-para-obesidade', 'MEDICAMENTOS', 'Anvisa aprova registro de medicamento para obesidade', '')
      + manchete(base + 'anvisa-proibe-dispositivos-medicos-irregulares', 'FISCALIZA&Ccedil;&Atilde;O', 'Anvisa proíbe dispositivos médicos irregulares', 'Entre os produtos est&atilde;o seringas de insulina')
      + manchete('https://outro.com' + base + 'anvisa-aprova-insulina', 'X', 'Anvisa aprova insulina de outro site', '') + manchete(base + 'sem-titulo', 'X', '', '');
    const ms = noticias.manchetesAnvisa(inicial);
    ok('Anvisa direta: lê título, subtítulo e link oficial de cada manchete, só do próprio site', ms.length === 3 && ms[0].title === 'Anvisa aprova registro de insulina de aplicação semanal'
      && ms[0].desc === 'Produto é indicado para o tratamento de adultos com diabetes tipo 2' && ms[0].link === 'https://www.gov.br' + base + 'anvisa-aprova-registro-de-insulina-de-aplicacao-semanal'
      && ms.every((m) => news.fonteOficial(m) === 'Anvisa' && m.official === true), JSON.stringify(ms));
    ok('Anvisa direta: manchetes com o mesmo começo têm chaves diferentes', new Set(ms.map(news.newsKey)).size === 3, ms.map(news.newsKey).join(' '));
    const pagina = '<html><head><script>var a="Publicado em 01/01/2020 10:00"</script></head><body><h1>Anvisa aprova registro de insulina de aplicação semanal</h1><div>Produto é indicado</div><div><span>Publicado em</span> <span>28/12/2026 11:54</span></div>'
      + '<div>Modificado há 6 horas</div><div>Compartilhe<!-- -->:</div><figcaption>Foto: Arquivo</figcaption><div id="content-core"><p>A Anvisa aprovou, nesta segunda-feira (28/12), o registro do medicamento Onswick (insulina alfaefsitora).</p></div><div>Categorias</div><p>rodapé</p></body></html>';
    const pg = noticias.paginaAnvisa(pagina);
    ok('Anvisa direta: a data vem da página da notícia, no horário de Brasília', pg.at === Date.UTC(2026, 11, 28, 14, 54), String(pg.at));
    ok('Anvisa direta: o texto da notícia vai para o lote, sem script nem rodapé', /registro do medicamento Onswick/.test(pg.desc) && pg.desc.indexOf('A Anvisa aprovou') === 0 && !/2020|rodapé|Categorias/.test(pg.desc), pg.desc);
    // Data relativa: notícia de mais de 30 dias sai pela trava, e este teste tem de valer em qualquer dia. A página cita uma
    // aprovação antiga por extenso, que sozinha faria a notícia de hoje parecer velha.
    const hoje = new Date(Date.now() - 86400000), dd = (n) => String(n).padStart(2, '0');
    const recente = pagina.replace('28/12/2026 11:54', dd(hoje.getUTCDate()) + '/' + dd(hoje.getUTCMonth() + 1) + '/' + hoje.getUTCFullYear() + ' 11:54')
      .replace('alfaefsitora).</p>', 'alfaefsitora).</p><p>Nos Estados Unidos, o produto foi aprovado em 15 de julho de 2024.</p>');
    const atRecente = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate(), 14, 54);
    const antes = global.fetch; let pedidos = [];
    global.fetch = async (u) => { u = String(u); pedidos.push(u);
      const corpo = u === 'https://www.gov.br/anvisa/pt-br' ? inicial : u.indexOf('insulina-de-aplicacao-semanal') > 0 ? recente
        : u.indexOf('news.google.com') > 0 ? '<rss><item><title>Anvisa aprova registro de insulina de aplicação semanal - Governo Federal</title><link>https://news.google.com/rss/articles/abc</link><pubDate>' + new Date().toUTCString() + '</pubDate><source url="https://www.gov.br">Governo Federal</source></item></rss>' : '<rss></rss>';
      return { ok: true, status: 200, text: async () => corpo }; };
    try {
      const d1 = tmp('anvisa'); const r1 = await noticias.candidatas([], d1);
      const c1 = JSON.parse(fs.readFileSync(path.join(d1, 'candidatas.json'), 'utf8'));
      const ins = c1.filter((c) => /insulina de aplicação semanal/.test(c.title));
      ok('Anvisa direta: a notícia entra uma vez só, com o link da Anvisa, e não com o do Google', ins.length === 1 && ins[0].link === ms[0].link && ins[0].at === atRecente && /Onswick/.test(ins[0].desc), JSON.stringify(c1.map((c) => [c.title, c.link])));
      ok('Anvisa direta: só abre a página das manchetes que podem interessar', pedidos.filter((u) => u.indexOf('noticias-anvisa/2026/') > 0).every((u) => u.indexOf('dispositivos') < 0), pedidos.join(' '));
      ok('Anvisa direta: a leitura da página aparece na saúde dos feeds', JSON.parse(fs.readFileSync(path.join(d1, 'saude.json'), 'utf8')).some((f) => /Anvisa \(página inicial\)/.test(f.nome) && f.ok && f.itens === 3) && r1.feeds_com_falha.length === 0);
      const d2 = tmp('anvisa2'); await noticias.candidatas([ms[0].link], d2);
      ok('Anvisa direta: aviso já lançado à mão com o link da Anvisa tira também a versão do Google', JSON.parse(fs.readFileSync(path.join(d2, 'candidatas.json'), 'utf8')).every((c) => !/insulina de aplicação semanal/.test(c.title)));
      global.fetch = async (u) => { if (String(u) === 'https://www.gov.br/anvisa/pt-br') throw new Error('sem rede'); return { ok: true, status: 200, text: async () => '<rss></rss>' }; };
      const d3 = tmp('anvisa3'); const r3 = await noticias.candidatas([], d3);
      ok('Anvisa direta: página fora do ar não derruba a checagem e aparece no relatório', r3.candidatas === 0 && r3.feeds_com_falha.some((f) => /Anvisa \(página inicial\) \(sem rede\)/.test(f)), JSON.stringify(r3));
    } finally { global.fetch = antes; }
  }

  // ---- 4. Mural ----------------------------------------------------------------------------------------------------
  {
    const d = tmp('mural');
    const texto = 'In this phase 3 trial, 238 participants were randomly assigned. At week 72, bodyweight change was -8·7% (95% CI -10·9 to -6·5) with orforglipron 12 mg vs -0&#xb7;6% with placebo (p<·0001 written as p=.0027 elsewhere). Nausea led to discontinuation in 8%.';
    const item = { source_id: 'pubmed:42962687', titulo: 'ATTAIN-J', titulo_pt: 'ATTAIN-J', fonte: 'The Lancet D&E', tipo: 'Ensaio Clínico', studyType: 'Ensaio clínico randomizado', pmid: '42962687', link: 'https://doi.org/10.1016/x', publicationDate: '30/10/2026' };
    const fonte = { base: 'resumo', texto, meta: { pmid: '42962687' } };
    const card = { titulo_card: 'Orforglipron reduz o peso?', objetivo_rotulo: 'Objetivo', objetivo: 'Avaliar orforglipron contra placebo', desfecho_rotulo: 'Desfecho primário', desfecho: 'Variação do peso na semana 72',
      resultado: { subtitulo: 'peso na semana 72', grafico: { tipo: 'barras', itens: [{ rotulo: 'Placebo', valor: 0.6, texto: '−0,6%' }, { rotulo: 'Orforglipron 12 mg', valor: 8.7, texto: '−8,7%', destaque: true }] }, numeros: [{ valor: '238', rotulo: 'participantes' }], fonte: 'ATTAIN-J' },
      pratica: [{ icone: 'medicamento', titulo: 'Opção oral', detalhe: '' }, { icone: 'alerta', titulo: 'Náusea', detalhe: '8% suspenderam' }],
      visual: { tipo: 'numeros', itens: [{ valor: '−8,7%', rotulo: 'peso com 12 mg' }, { valor: '238', rotulo: 'participantes' }] }, conclusao: 'Orforglipron reduziu o peso.', frase: 'Peso caiu **8,7%** com 12 mg (IC 95% −10,9 a −6,5); p = 0,0027.', nota: 'Desfecho: peso', nota_tipo: 'desfecho', pe: 'ECR · 238 participantes' };
    const pagina = { destaques: [{ valor: '−8,7%', rotulo: 'peso' }], introducao: 'Contexto do ensaio.', metodologia: [{ rotulo: 'Desenho', texto: 'Ensaio de fase 3.' }, { rotulo: 'Amostra', texto: '238 participantes.' }], resultados: { tabelas: [], itens: ['Peso −8,7% com 12 mg.'] }, discussao: ['Os autores concluem.'], limitacoes: ['Só o resumo.'], conclusao: 'Reduziu o peso.' };
    const caso = (nome, f, resp) => { grava(path.join(d, nome + '.fonte.json'), { item: Object.assign({}, item, { source_id: 'pubmed:' + nome }), fonte: f }); if (resp) grava(path.join(d, nome + '.resposta.json'), resp); };
    caso('1', fonte, { card, pagina });
    caso('2', fonte, { card: Object.assign({}, card, { frase: 'Peso caiu 9,4% com 12 mg, 12,3% em 72 semanas, 15,1% no total.' }), pagina });
    caso('3', fonte, { card, pagina: Object.assign({}, pagina, { conclusao: 'Depois do desmame da insulina, reduziu o peso.' }) });
    caso('4', fonte, { card: Object.assign({}, card, { resultado: null, pratica: [] }), pagina });
    caso('5', null, null);
    caso('6', fonte, null);
    const r = await artigo.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('Mural: página aceita com os números da Lancet (·), do PubMed (&#xb7;) e p sem zero', r.ok.length === 1 && /^pubmed:1 /.test(r.ok[0]), JSON.stringify(r));
    const rec = Object.fromEntries(r.recusas);
    ok('Mural: número inventado → recusa (numeros_fora_do_texto, teto MAX_NUMEROS_FORA)', /numeros_fora_do_texto/.test(rec['pubmed:2'] || '') && M.MAX_NUMEROS_FORA === 2, rec['pubmed:2']);
    ok('Mural: palavra vetada na página → recusa', /palavra_vetada/.test(rec['pubmed:3'] || ''), rec['pubmed:3']);
    ok('Mural: card sem o card-infográfico → recusa (o site espera "resultado")', /card_incompleto/.test(rec['pubmed:4'] || ''), rec['pubmed:4']);
    ok('Mural: sem texto → falha marcada como o servidor (sem_texto, tentativas 2)', r.falhas.some((x) => /^pubmed:5: sem_texto/.test(x)) && /case when v\.meta->>'motivo' = 'sem_texto' then 2 else 1 end/.test(sql));
    ok('Mural: sem resposta fica de fora', r.sem_resposta.indexOf('pubmed:6') >= 0);
    const linhas = JSON.parse(sql.match(/jsonb_to_recordset\('(\[[\s\S]*?\])'::jsonb\) as x\(sid text, status text/)[1].replace(/''/g, "'"));
    const l1 = linhas.find((x) => x.sid === 'pubmed:1');
    ok('Mural/SQL: linha do gravar() (status ok, base, meta com modelo claude-code, em, numeros_fora, origem)', l1.status === 'ok' && l1.base === 'resumo' && l1.meta.modelo === 'claude-code' && l1.meta.pmid === '42962687' && Number(l1.meta.em) > 0 && Array.isArray(l1.meta.numeros_fora) && l1.meta.origem === 'fila', JSON.stringify(l1.meta));
    ok('Mural/SQL: card com "resultado" e "pratica" (card-infográfico)', l1.card.resultado && l1.card.resultado.grafico && l1.card.pratica.length === 2);
    ok('Mural/SQL: página pronta (status ok) não é sobrescrita; backup antes', /where a\.status <> 'ok'\nreturning/.test(sql) && /insert into public\.endodirect_tarefa_cc_bkp/.test(sql));
    ok('Mural/SQL: conferência por md5 do card e da página', sql.indexOf(P.md5(P.jsonbTexto(l1.card))) > 0 && sql.indexOf(P.md5(P.jsonbTexto(l1.pagina))) > 0);
    ok('Mural/SQL: sem a palavra DELETE', semDelete(sql));
    const r2 = await artigo.validar(d, { falhas: true });
    ok('Mural --falhas: recusa vira linha "falhou" com o motivo e a marca do Claude Code', r2.falhas.some((x) => /^pubmed:2: numeros_fora_do_texto/.test(x)) && /"por":"claude-code","pular":true/.test(fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8')), JSON.stringify(r2.falhas));
    // Esgotados (23 em 30/11/2026): falhou 2x pelo servidor, 30 dias, sem "sem_texto", sem meta.pular, sem falha do próprio
    // Claude Code e fora do radar_hidden. Gravados por cima com a mesma guarda.
    const esg = artigo.sqlEsgotados(25);
    ok('Mural/esgotados: SQL pega falhou com tentativas ≥ 2 dos últimos 30 dias, menos sem texto, pular, Claude Code e ocultos',
      /a\.status = 'falhou' and a\.tentativas >= 2/.test(esg) && /<> 'sem_texto'/.test(esg) && /not \(a\.meta \? 'pular'\)/.test(esg)
      && /is distinct from 'claude-code'/.test(esg) && /not \(oc\.hs \? a\.source_id\)/.test(esg) && /30 \* 86400/.test(esg) && /limit 25\)/.test(esg));
  }

  // ---- 5. discussões -----------------------------------------------------------------------------------------------
  {
    const d = tmp('disc');
    const ft = { pmcid: 'PMC1', licenca: { cc: 'CC BY', redistribuivel: true }, palavras: 900, figuras: [{ rotulo: 'Figure 1', legenda: 'Flow' }],
      secoes: [{ titulo: 'Results', paragrafos: ['Body weight decreased by 2.7 kg (95% CI, -2.9 to -2.4) in 68 women.'] }],
      tabelas: [{ rotulo: 'TABLE 1', legenda: 'Baseline characteristics', markdown: '| A | B |\n|---|---|\n| 1 | 2 |', nota: '' }] };
    const item = { sourceId: 'pubmed:9', titulo: 'Trial', fonte: 'Obesity', tipo: 'Ensaio Clínico', studyType: 'Ensaio clínico randomizado', link: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1/', at: 1 };
    const corpo = '## Pergunta e contexto\n\n' + 'Texto técnico sobre o ensaio com semaglutide. '.repeat(25) + '\n\n## Achados\n\nO peso caiu 2,7 kg em 68 mulheres.\n\n[[TABELA:1]]\n\n## Limitações\n\nCurto.';
    const caso = (n, md) => { grava(path.join(d, n + '.fonte.json'), { item: Object.assign({}, item, { sourceId: 'pubmed:' + n }), ft }); if (md != null) grava(path.join(d, n + '.md'), md); };
    caso('9', corpo);
    caso('10', '## Curta\n\nPoucas linhas.\n\n[[TABELA:1]]');
    caso('11', corpo.replace('Curto.', 'Uso de freio farmacológico.'));
    grava(path.join(d, '12.fonte.json'), { item: Object.assign({}, item, { sourceId: 'pubmed:12' }), ft: null });
    const r = await discussao.validar(d);
    const sql = fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8');
    ok('discussões: 1 aceita, curta e vetada recusadas, sem texto integral registrada', r.ok.length === 1 && r.recusas.length === 2 && r.falhas.length === 1, JSON.stringify(r));
    ok('discussões: curta → resposta_curta (mínimo de 800 caracteres antes das tabelas)', r.recusas.some((x) => x[0] === 'pubmed:10' && /resposta_curta/.test(x[1])));
    const linhas = JSON.parse(sql.match(/jsonb_to_recordset\('(\[[\s\S]*?\])'::jsonb\) as x\(sid text, markdown text/)[1].replace(/''/g, "'"));
    const l = linhas[0];
    ok('discussões: marcador trocado pela tabela do artigo (legenda + markdown)', /\*\*TABLE 1\. Baseline characteristics\*\*\n\n\| A \| B \|/.test(l.markdown) && l.markdown.indexOf('[[TABELA') < 0);
    ok('discussões: fármaco em DCB no texto', /semaglutida/.test(l.markdown) && !/semaglutide/.test(l.markdown));
    ok('discussões: meta do servidor com modelo claude-code', l.meta.modelo === 'claude-code' && l.meta.pmcid === 'PMC1' && l.meta.licenca === 'CC BY' && l.meta.tabelas === 1 && l.meta.figuras === 1 && JSON.stringify(l.meta.tabelas_inseridas) === '[1]' && Number(l.meta.em) > 0, JSON.stringify(l.meta));
    ok('discussões/SQL: discussão existente não é tocada sem --refazer', /on conflict \(source_id\) do nothing/.test(sql));
    ok('discussões/SQL: falha registrada para não repetir no dia seguinte', /'discussao_falhou', x, null, null, 'falhou: sem_texto_integral/.test(sql));
    ok('discussões/SQL: conferência por md5 do markdown', sql.indexOf(P.md5(l.markdown)) > 0);
    ok('discussões/SQL: sem a palavra DELETE', semDelete(sql));
    await discussao.validar(d, { refazer: true });
    ok('discussões --refazer: sobrescreve', /do update set markdown = excluded\.markdown/.test(fs.readFileSync(path.join(d, 'gravar.sql'), 'utf8')));
  }

  // ---- 6. rede e API -----------------------------------------------------------------------------------------------
  ok('nenhuma validação tocou a rede', chamadas.length === 0, chamadas.join(', '));
  ['ponte.js', 'radar.js', 'noticias.js', 'artigo.js', 'discussao.js'].forEach((f) => {
    const src = fs.readFileSync(path.join(PASTA, f), 'utf8');
    ok(f + ': não chama a API de verdade (só o endereço do fetch simulado, na ponte)', f === 'ponte.js' ? (src.match(/api\.anthropic\.com/g) || []).length === 1 : src.indexOf('anthropic.com') < 0);
    ok(f + ': sem chave da API', !/ANTHROPIC_API_KEY|x-api-key/.test(src));
  });

  // ---- 7. correções do lib -----------------------------------------------------------------------------------------
  {
    const xml = '<article><body id="oby1-body"><sec><title>Intro</title><p>' + 'palavra '.repeat(700) + '</p></sec></body></article>';
    ok('fulltext: <body id="…"> (JATS da Wiley) é lido', FT.parseSecoes(xml).length === 1 && FT.parseJats(xml) && FT.parseJats(xml).palavras >= 600);
    ok('conferirNumeros: ponto médio da Lancet, p sem zero e entidade do PubMed', M.conferirNumeros({ a: 'perda de 8,7%, p = 0,0027 e 5,9%' }, 'loss 8·7% (p=.0027) and 5&#xb7;9%').length === 0);
    ok('conferirNumeros: número que não está no texto continua fora', M.conferirNumeros({ a: 'perda de 9,7%' }, 'loss 8·7%').join() === '9,7');
  }

  // ---- 8. SKILL.md -------------------------------------------------------------------------------------------------
  {
    const sk = fs.readFileSync(path.join(PASTA, 'SKILL.md'), 'utf8');
    ok('SKILL.md: cabeçalho com name e description', /^---\nname: mural-claude-code\ndescription: .+\n---\n/.test(sk));
    ['get_session', 'rate_limit_info', 'radar.js', 'noticias.js', 'artigo.js', 'discussao.js', 'card-v2.js', 'endodirect_tarefa_cc_bkp',
      'pushPendente', 'radar_hidden', 'DELETE', 'fonteOficial', 'lancamento', 'nunca em sites de imprensa', 'freio', 'desmame', 'justamente', 'DCB', 'subagentes', 'endodirect_mural_artigos_fila', 'aiSummary']
      .forEach((t) => ok('SKILL.md menciona ' + t, sk.indexOf(t) >= 0));
    ok('SKILL.md: nunca a API cobrada à parte', /api\.anthropic\.com/.test(sk) && /cobrada à parte/.test(sk));
    // Pedido do professor (30/11): checagem só de Breaking News regulatórias às 09h43 e 16h43, em silêncio quando não há nada.
    const modo = sk.slice(sk.indexOf('## 8. Modo só notícias'), sk.indexOf('## 9.')).replace(/\s+/g, ' ');
    ok('SKILL.md: modo só notícias às 09h43 e 16h43, sem radar/páginas/discussões, em silêncio sem nada',
      /09h43/.test(modo) && /16h43/.test(modo) && /não\*\* se faz radar, páginas do Mural nem discussões/.test(modo)
      && /termine em silêncio/.test(modo) && /candidatas - \$T\/news/.test(modo) && /pushPendente: true/.test(modo) && /radar_hidden/.test(modo));
    // Os SQL "prontos" da SKILL são os mesmos que as ferramentas imprimem (sem os comentários): nada de deriva.
    const so = (t) => t.split('\n').filter((l) => !/^\s*--/.test(l)).join(' ').replace(/\s+/g, ' ').trim();
    const skN = sk.replace(/\s+/g, ' ');
    [['radar.js sql-pendentes 60', radar.sqlPendentes(60)], ['noticias.js sql-chaves', noticias.sqlChaves()],
      ['artigo.js sql-fila 25', artigo.sqlFila(25)], ['artigo.js sql-esgotados 25', artigo.sqlEsgotados(25)], ['discussao.js sql-candidatos', discussao.sqlCandidatos()]]
      .forEach(([n, sql]) => ok('SKILL.md traz o SQL de ' + n + ' igual ao da ferramenta', skN.indexOf(so(sql)) >= 0));
  }

  console.log(bad ? '\nFALHOU: ' + bad : '\n✓ tarefa diária do Claude Code: radar, notícias, Mural e discussões saem como o servidor gravaria, sem rede na validação e sem a API');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
