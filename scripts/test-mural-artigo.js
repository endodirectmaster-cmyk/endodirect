// Formato novo do Mural (30/11/2026): card-infográfico + página do artigo.
//
// O que este teste existe para pegar:
//  1. número que não está no texto do artigo chegando ao aluno (regra do projeto: nunca
//     escrever número que o texto não traz) — `conferirNumeros` precisa aceitar a mesma
//     grandeza escrita em português ("4.000 g", "1,95") e barrar o inventado;
//  2. a linguagem que o professor vetou: "imitar" (é "mimetizar"), fármaco em inglês;
//  3. saída da IA fora do formato (JSON com preâmbulo, campos faltando, HTML) chegando à tela;
//  4. a porta do aluno no endpoint do professor abrindo mais do que a ação sob demanda.
'use strict';
const fs = require('fs');
const path = require('path');
const M = require('../lib/mural-artigo');

let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };

// ---- texto-fonte de exemplo (fatos numéricos de uma coorte de DMG) -------------------------
const FONTE = [
  'A retrospective cohort of 700 women (351 normoglycaemic, 349 with GDM: GDM-1 n=176, GDM-2 n=134, GDM-3 n=39).',
  'GDM was diagnosed when FPG >=5.1 mmol/L, 1-h >=10.0 mmol/L or 2-h >=8.5 mmol/L at 24-28 weeks.',
  'The primary composite occurred in 9.4%, 18.2%, 18.7% and 41.0%. Adjusted OR 1.95 (1.15-3.33), 1.87 (1.04-3.35) and 5.42 (2.50-11.71).',
  'Macrosomia was defined as birth weight >=4000 g. Deliveries from January 2024 to December 2025.'
].join(' ');

const SAIDA = {
  card: {
    frase: 'Excesso de risco concentrado no DMG com **3 pontos alterados** (OR ajustada 5,42); com 1 ponto, OR 1,95.',
    visual: { tipo: 'barras', rotulo: 'Desfecho primário composto', itens: [
      { rotulo: 'Normoglicemia', valor: 9.4, texto: '9,4%', destaque: false },
      { rotulo: 'DMG, 1 ponto', valor: 18.2, texto: '18,2%', destaque: false },
      { rotulo: 'DMG, 3 pontos', valor: 41.0, texto: '41,0%', destaque: true }] },
    nota: 'Desfecho primário composto: prematuridade, macrossomia, hipoglicemia e asfixia neonatais',
    nota_tipo: 'desfecho',
    pe: 'Coorte retrospectiva · 700 gestantes'
  },
  pagina: {
    destaques: [{ valor: '700', rotulo: 'gestantes' }, { valor: '5,42', rotulo: 'OR ajustada, DMG com 3 pontos' }],
    introducao: 'Pelo critério da IADPSG, o DMG é diagnosticado quando um dos três valores do TOTG atinge o corte: jejum ≥ 5,1 mmol/L (92 mg/dL). Adenomas podem imitar o quadro <b>clínico</b>.',
    metodologia: [
      { rotulo: 'Desenho', texto: 'Coorte retrospectiva, partos de janeiro de 2024 a dezembro de 2025.' },
      { rotulo: 'Amostra', texto: '700 gestantes: 351 com normoglicemia e 349 com DMG (176, 134 e 39).' },
      { rotulo: 'Desfecho primário', texto: 'Composto; macrossomia ≥ 4.000 g.' },
      { rotulo: 'Destaque', itens: ['Uso de semaglutide não avaliado.'] }
    ],
    resultados: { tabelas: [{ titulo: 'Desfecho primário', colunas: ['Grupo', 'n', 'Taxa', 'OR ajustada (IC 95%)'],
      linhas: [['DMG-1', '176', '18,2%', '1,95 (1,15–3,33)'], ['DMG-3', '39', '41,0%', '5,42 (2,50–11,71)']], nota: '' }],
      itens: ['DMG-2: OR 1,87 (1,04–3,35).'] },
    discussao: ['O excesso de risco se concentrou no DMG-3.'],
    limitacoes: ['Retrospectivo, de um centro.'],
    conclusao: 'O DMG com os três pontos alterados associou-se a risco maior.'
  }
};

// ---- 1. JSON com preâmbulo e cerca de código --------------------------------------------
ok('extrai JSON com cerca ```json', !!M.extrairJson('```json\n' + JSON.stringify(SAIDA) + '\n```'));
ok('extrai JSON com preâmbulo', !!M.extrairJson('Segue o JSON:\n' + JSON.stringify(SAIDA)));
ok('texto sem JSON → null', M.extrairJson('não consegui') === null);

// ---- 2. normalização --------------------------------------------------------------------
const n = M.normalizar(JSON.parse(JSON.stringify(SAIDA)));
ok('normaliza a saída completa', !!n);
ok('tira HTML', n && n.pagina.introducao.indexOf('<b>') < 0);
ok('"imitar" vira "mimetizar"', n && /mimetizar/.test(n.pagina.introducao) && !/\bimitar\b/.test(n.pagina.introducao), n && n.pagina.introducao);
ok('fármaco em DCB (semaglutida)', n && /semaglutida/.test(JSON.stringify(n.pagina.metodologia)));
ok('Destaque mantém itens', n && n.pagina.metodologia.some((m) => m.rotulo === 'Destaque' && Array.isArray(m.itens) && m.itens.length === 1));
ok('mantém o negrito da frase (markdown)', n && /\*\*3 pontos alterados\*\*/.test(n.card.frase));
ok('barras com 1 item só → sem visual', M.normVisual({ tipo: 'barras', itens: [{ rotulo: 'a', valor: 1, texto: '1' }] }) === null);
ok('números com 1 item só → sem visual', M.normVisual({ tipo: 'numeros', itens: [{ valor: '1', rotulo: 'a' }] }) === null);
// 30/11/2026 (professor: "todo card fique preenchido, de preferência com algum esquema, algum infográfico"):
// artigo sem números ganha o esquema (blocos do raciocínio), e o visual passou a ser obrigatório no prompt.
const esq = M.normVisual({ tipo: 'esquema', titulo: 'Três dimensões', itens: [{ rotulo: 'Fenótipo metabólico', texto: 'Muda com dieta e jejum' }, { rotulo: 'Bioquímico', texto: 'Marcadores' }, { rotulo: 'Clínico', texto: 'Sinais' }] });
ok('🧨 esquema com 3 blocos é aceito (título, rótulo e texto)', esq && esq.tipo === 'esquema' && esq.itens.length === 3 && esq.titulo === 'Três dimensões' && esq.itens[0].texto === 'Muda com dieta e jejum');
ok('esquema com 1 bloco só → sem visual', M.normVisual({ tipo: 'esquema', itens: [{ rotulo: 'a', texto: 'b' }] }) === null);
const pr = M.montarPrompt({ titulo: 'x' }, { base: 'resumo', texto: 'y' });
ok('🧨 prompt: visual obrigatório, com o esquema para artigo sem números (sem a saída "null")', /visual: OBRIGATÓRIO/.test(pr) && /"tipo":"esquema"/.test(pr) && !/c\) null/.test(pr) && !/"visual":\{\.\.\.\} ou null/.test(pr));
const semConclusao = JSON.parse(JSON.stringify(SAIDA)); delete semConclusao.pagina.conclusao;
ok('sem conclusão → inválido', M.normalizar(semConclusao) === null);
const semDiscussao = JSON.parse(JSON.stringify(SAIDA)); semDiscussao.pagina.discussao = []; semDiscussao.pagina.resultados = { tabelas: [], itens: [] };
ok('sem discussão e sem resultados (resumo, revisão narrativa) → aceito', !!M.normalizar(semDiscussao));
ok('vírgula sobrando e aspas tipográficas → reparo', !!M.extrairJson('{"card":{"frase":“x”,},"pagina":{}}'));
// 30/11/2026: 10 artigos em 'json_invalido' (ex.: "Imunossupressão como hipotético eixo..."): aspas sem escape e
// quebra de linha crua DENTRO de um texto.
{ const r = M.extrairJson('{"card":{"frase":"Modelo do "eixo" central, com **3 camadas**","nota":"linha 1\nlinha 2"}}');
  ok('aspas sem escape e quebra de linha dentro do texto → reparo', !!r && r.card.frase === 'Modelo do "eixo" central, com **3 camadas**' && r.card.nota === 'linha 1 linha 2'); }
// 30/11/2026: 7 seguiram em json_invalido. Texto com começo cortado de uma 1ª tentativa + a resposta inteira, e
// barra invertida fora de escape válido.
ok('começo cortado + resposta inteira → usa o último {"card"', M.extrairJson('{"card":{"frase":"Butirato elevou PAEP em **164' + JSON.stringify(SAIDA)).card.frase === SAIDA.card.frase);
ok('barra invertida inválida vira literal', M.extrairJson('{"a":"p \\< 0,05"}').a === 'p \\< 0,05');
{ const j = JSON.stringify(SAIDA); ok('texto completo sem a última chave (fallback da API) → fecha', M.extrairJson(j.slice(0, -1)).card.frase === SAIDA.card.frase); }
{ const j = JSON.parse(JSON.stringify(SAIDA)); const pg = j.pagina; const conc = pg.conclusao; delete pg.conclusao; pg.resultados = Object.assign({}, pg.resultados, { conclusao: conc });
  const r = M.normalizar(j); ok('seção fora do lugar (conclusão dentro de "resultados") sobe para a página', !!r && r.pagina.conclusao === M.limpar(conc, 700)); }
{ const L = require('../lib/modelos-ia');
  const r = L.lerResposta({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"card":{"frase":"como evidên' }, { type: 'fallback', model: 'x' }, { type: 'text', text: JSON.stringify(SAIDA) }] });
  ok('fallback: texto depois do bloco de fallback separado', r.posFallback === JSON.stringify(SAIDA) && r.texto.indexOf('evidên') > 0 && !!M.extrairJson(r.posFallback)); }
ok('diagnóstico do JSON quebrado diz onde quebrou', /len \d+ · cards 1 · fallback não · pos 0 · .*position/.test(M.diagnosticoJson({ texto: '{"card":{"frase":"a" b"}, x}' })));
ok('reparo não estraga aspas já escapadas', M.extrairJson('{"a":"x \\"y\\" z","b":["1","2"]}').a === 'x "y" z');
const longo = M.limpar('palavra '.repeat(80), 40);
ok('corta no teto, em palavra inteira, com reticências', longo.length <= 41 && /…$/.test(longo) && !/palavr…$/.test(longo), longo);
ok('"limitação" não vira nada', M.limpar('limitação e limitado') === 'limitação e limitado');

// ---- 3. conferência dos números ---------------------------------------------------------
ok('leitura de 4.000 inclui 4000', M.leituras('4.000').indexOf(4000) >= 0);
ok('leitura de 1,95 é 1.95', M.leituras('1,95').indexOf(1.95) >= 0);
const fora = M.conferirNumeros(n, FONTE);
ok('saída fiel ao texto: nenhum número de fora', fora.length === 0, fora.join(', '));
const inventado = JSON.parse(JSON.stringify(n));
inventado.pagina.resultados.itens.push('Redução de 7,77 pontos e NNT de 23.');
const fora2 = M.conferirNumeros(inventado, FONTE);
ok('número inventado é pego', fora2.indexOf('7,77') >= 0 && fora2.indexOf('23') >= 0, fora2.join(', '));
ok('mg/dL convertido de mmol/L é aceito', M.conferirNumeros({ a: 'jejum ≥ 92 mg/dL, 1 h ≥ 180 mg/dL, 2 h ≥ 153 mg/dL' }, FONTE).length === 0);

// ---- 4. geração com a IA simulada ----------------------------------------------------------
function respostaIA(texto, extra) {
  return async () => ({ ok: true, status: 200, json: async () => Object.assign({ stop_reason: 'end_turn', model: 'claude-opus-5-5', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: texto }] }, extra || {}) });
}
// Etapas do card (professor, 30/11/2026: Objetivo → Desfecho primário → Resultados → Conclusão, "tudo em formato de infográfico").
{ const pr = M.montarPrompt({ titulo: 'x' }, { base: 'resumo', texto: 't' });
  ok('prompt pede objetivo, desfecho (com rótulo) e conclusão curtos no card', /"objetivo":"\.\.\.","desfecho_rotulo":"Desfecho primário","desfecho":"\.\.\."/.test(pr) && /- objetivo: até 90 caracteres/.test(pr) && /- conclusao: até 100 caracteres/.test(pr) && /nunca sigla solta como 'DMG-1'/.test(pr));
  const j = JSON.parse(JSON.stringify(SAIDA)); Object.assign(j.card, { objetivo: 'Avaliar X', desfecho_rotulo: 'Inventado', desfecho: 'Composto Y', conclusao: 'Z' });
  const n = M.normalizar(j);
  ok('normalizar guarda as etapas; rótulo fora da lista vira "Desfecho primário"', n && n.card.objetivo === 'Avaliar X' && n.card.desfecho === 'Composto Y' && n.card.conclusao === 'Z' && n.card.desfecho_rotulo === 'Desfecho primário'); }
(async () => {
  const fonte = { base: 'texto_integral', texto: FONTE, meta: { pmcid: 'PMC1' } };
  const item = { titulo: 'Number of abnormal OGTT time-points', fonte: 'Front Endocrinol', tipo: 'Estudo Original', pmid: '1' };
  const r1 = await M.gerarArtigo('k', item, { fonte, fetch: respostaIA('Aqui está:\n' + JSON.stringify(SAIDA)) });
  ok('gera com a IA simulada', r1.ok === true, JSON.stringify(r1).slice(0, 200));
  ok('base = texto_integral', r1.base === 'texto_integral');
  ok('meta traz o modelo e a data', r1.meta && r1.meta.modelo && r1.meta.em);
  const ruim = JSON.parse(JSON.stringify(SAIDA)); ruim.pagina.resultados.itens = ['OR 3,33; 4,44; 5,55 e 6,66.'];
  const r2 = await M.gerarArtigo('k', item, { fonte, fetch: respostaIA(JSON.stringify(ruim)) });
  ok('mais de 2 números de fora → recusa', r2.ok === false && r2.motivo === 'numeros_fora_do_texto', JSON.stringify(r2));
  const r3 = await M.gerarArtigo('k', item, { fonte, fetch: respostaIA(JSON.stringify(SAIDA), { stop_reason: 'max_tokens' }) });
  ok('resposta truncada → recusa', r3.ok === false && r3.motivo === 'resposta_truncada');
  const r4 = await M.gerarArtigo('', item, { fonte });
  ok('sem chave → recusa', r4.ok === false && r4.motivo === 'sem_chave_ia');
  const r5 = await M.gerarArtigo('k', { titulo: 'x' }, { fetchFullText: async () => null, fetchArticles: async () => [] });
  ok('sem PMC e sem PMID → sem_texto (não escreve pelo título)', r5.ok === false && r5.motivo === 'sem_texto');
  const t1 = await M.obterTexto({ pmid: '123', link: 'https://doi.org/x' }, { fetchArticles: async () => [{ abstract: 'A'.repeat(300) }] });
  ok('sem PMC usa o resumo do PubMed', t1 && t1.base === 'resumo');

  // ---- 5. prompt e sistema: as regras do professor ----------------------------------------
  const pr = M.montarPrompt(item, { base: 'resumo', texto: 'abc' });
  ['Desenho', 'Amostra', 'Inclusão', 'Exclusão', 'Desfecho primário', 'Desfechos secundários', 'Destaque', 'Não informado no resumo.']
    .forEach((t) => ok('prompt pede "' + t + '"', pr.indexOf(t) >= 0));
  ok('prompt avisa que só há o resumo', /Só há o RESUMO/.test(pr));
  ok('sistema proíbe frase de efeito e "imitar"', /frase de efeito/.test(M.SISTEMA) && /mimetizar/.test(M.SISTEMA));
  ok('sistema proíbe modelo estatístico', /modelos estatísticos/.test(M.SISTEMA));
  ok('sistema proíbe número fora do texto', /Nunca escreva um número que não esteja no texto/.test(M.SISTEMA));

  // ---- 6. endpoint: a porta do aluno e o leque -----------------------------------------------
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', 'admin', 'refresh-radar.js'), 'utf8');
  const iAluno = src.indexOf("corpoAluno.action === 'artigo_sob_demanda'");
  const i403 = src.indexOf("Apenas administradores podem usar este recurso.");
  ok('aluno só chega à ação sob demanda, e antes do 403', iAluno > 0 && i403 > iAluno);
  ok('nenhuma outra ação liberada ao aluno', (src.match(/corpoAluno\.action === /g) || []).length === 1);
  ok('sob demanda tem teto por hora', /TETO_SOB_DEMANDA_HORA = \d+/.test(src) && /sobDemandaNaHora\(\)\) >= TETO_SOB_DEMANDA_HORA/.test(src));
  const lote = Number((src.match(/const LOTE_ARTIGOS = (\d+)/) || [])[1]);
  ok('lote de artigos com teto (≤ 10)', lote > 0 && lote <= 10, String(lote));
  const bloco = src.slice(src.indexOf("action === 'artigo_cadeia'"), src.indexOf("action === 'artigo')"));
  ok('dispara as folhas ANTES de gerar a sua', bloco.indexOf('dispararArtigos(') > 0 && bloco.indexOf('dispararArtigos(') < bloco.indexOf('gerarEGravar('));

  // ---- 7. a partida manda a action certa ------------------------------------------------------
  process.env.CRON_SECRET = 'x';
  const chamadas = [];
  global.fetch = async (u, o) => { chamadas.push({ u, body: JSON.parse((o && o.body) || '{}') }); return { ok: true, json: async () => [] }; };
  delete require.cache[require.resolve('../lib/discussao-kick')];
  const kick = require('../lib/discussao-kick');
  await kick.dispararArtigos({ sourceId: 'pubmed:9', action: 'outra' });
  ok('dispararArtigos manda artigo_cadeia com o sourceId', chamadas[0] && chamadas[0].body.action === 'artigo_cadeia' && chamadas[0].body.sourceId === 'pubmed:9', JSON.stringify(chamadas[0]));
  ok('janela própria e curta (≤ 10 min)', kick.JANELA_ARTIGOS_MS > 0 && kick.JANELA_ARTIGOS_MS <= 10 * 60 * 1000);
  ['api/cron/endocrine-radar.js', 'api/cron/healthcheck.js'].forEach((p) => {
    ok(p + ' dá a partida dos artigos', /dispararArtigos\(\)/.test(fs.readFileSync(path.join(__dirname, '..', p), 'utf8')));
  });
  ok('/api/checkout/config dá a partida dos artigos', /kickArtigosSeNecessario\(\)/.test(fs.readFileSync(path.join(__dirname, '..', 'api', 'checkout', 'config.js'), 'utf8')));

  // ---- 8. SQL: fila respeita apagados, 30 dias e as 2 tentativas; leitura exige sessão -------------
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'mural-artigos-formato-novo.sql'), 'utf8');
  ok('fila respeita radar_hidden', /radar_hidden/.test(sql) && /not \(oc\.hs \? it\.chave\)/.test(sql));
  ok('fila para depois de 2 tentativas', /a\.tentativas >= 2/.test(sql));
  ok('leitura do aluno exige sessão', (sql.match(/auth\.uid\(\) is null/g) || []).length >= 2);
  ok('fila e item só para o servidor', /grant execute on function public\.endodirect_mural_artigos_fila\(integer, integer\) to service_role/.test(sql)
    && /revoke all on function public\.endodirect_mural_artigos_fila\(integer, integer\) from public, anon, authenticated/.test(sql));

  { const linhas = [{ source_id: 'pubmed:1', card: { frase: 'OR 5,42' }, pagina: { introducao: 'Coorte com 700 gestantes.', conclusao: 'Risco maior com 3 pontos.' } },
                    { source_id: 'pubmed:2', card: { frase: 'x' }, pagina: { introducao: 'Revisão.', conclusao: 'y' } }];
    const resposta = { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ itens: [
      { id: 'pubmed:1', objetivo: 'Avaliar o TOTG no DMG', desfecho_rotulo: 'Desfecho primário', desfecho: 'Composto perinatal', conclusao: 'Risco maior com 3 pontos (OR 5,42)' },
      { id: 'pubmed:2', objetivo: 'Revisar Y', desfecho_rotulo: 'Foco', desfecho: 'Tema Z', conclusao: 'Efeito de 77%' }] }) }] };
    const map = await M.gerarEtapas('k', linhas, { fetch: async () => ({ ok: true, json: async () => resposta }) });
    ok('etapas dos cards prontos: lote lido por id; número que não está na página sai da etapa', map['pubmed:1'] && map['pubmed:1'].conclusao.indexOf('5,42') > 0
      && map['pubmed:2'] && map['pubmed:2'].desfecho_rotulo === 'Foco' && map['pubmed:2'].conclusao === ''); }
  { const rr = require('fs').readFileSync(require('path').join(__dirname, '..', 'api', 'admin', 'refresh-radar.js'), 'utf8');
    ok('cadeia: fila vazia passa a vez às etapas, que seguem enquanto houver card sem etapas', /payload\.action === 'artigo_etapas'/.test(rr) && /muralArtigo\.etapasLote\(18\)/.test(rr) && /dispararCadeia\(\{ action: 'artigo_etapas' \}\)/.test(rr)); }
  console.log(bad ? '\nFALHOU: ' + bad : '\n✓ formato novo do Mural: JSON limpo, números conferidos com o texto, linguagem do professor, porta do aluno estreita');
  process.exit(bad ? 1 : 0);
})();
