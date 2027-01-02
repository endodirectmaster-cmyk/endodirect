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
// 🧨 07/12/2026: o 1º grupo do ensaio clínico é a DIFERENÇA entre os grupos e leva "rotulo_topo" + "destaque"
// (fundo navy, número amarelo, muralGruposHTML no index.html). A normalização descartava os dois campos, e o
// realce nunca chegava ao banco.
{ const j = JSON.parse(JSON.stringify(SAIDA));
  j.card.grupos = [{ rotulo_topo: 'Diferença', valor: '−16,2%', rotulo: 'no IMC, semaglutida × placebo', destaque: true },
    { valor: '9,4%', rotulo: 'desfecho secundário' }, { valor: '2,1%', rotulo: 'eventos graves' }];
  const g = (M.normalizar(j) || {}).card;
  ok('🧨 grupos: "rotulo_topo" e "destaque" do 1º grupo sobrevivem à normalização',
    !!g && g.grupos && g.grupos.length === 3 && g.grupos[0].rotulo_topo === 'Diferença' && g.grupos[0].destaque === true
    && !g.grupos[1].rotulo_topo && !g.grupos[1].destaque, g && JSON.stringify(g.grupos));
  ok('grupos: "rotulo_topo" cortado em 20 caracteres e "destaque" só booleano',
    (function(){ const k = JSON.parse(JSON.stringify(SAIDA));
      k.card.grupos = [{ rotulo_topo: 'Diferença entre os grupos no fim do estudo', valor: '1', rotulo: 'a', destaque: 'sim' }, { valor: '2', rotulo: 'b' }];
      const q = (M.normalizar(k) || {}).card;
      return !!q && q.grupos[0].rotulo_topo.length <= 20 && q.grupos[0].destaque === true; })()); }
// 🧨 07/12/2026, o professor revendo os prints: "Notas cinza abaixo dos números: no máximo 1 linha, só para explicar
// sigla que aparece no card." A legenda era cortada em 260 caracteres (três linhas de cinza no card estreito).
{ const j = JSON.parse(JSON.stringify(SAIDA));
  j.card.legenda = 'SF-36: questionário geral de qualidade de vida. ' + 'x'.repeat(200);
  const g = (M.normalizar(j) || {}).card;
  ok('legenda cortada em 120 caracteres (1 linha)', !!g && g.legenda && g.legenda.length <= 120, g && String(g.legenda || '').length); }
{ const prompt = String(M.PROMPT || M.prompt || require('fs').readFileSync(require('path').join(__dirname, '..', 'lib', 'mural-artigo.js'), 'utf8'));
  ok('o contrato da legenda proíbe descrever os números e o gráfico',
    /NUNCA diga o que os números grandes são/.test(prompt) && /as barras mostram/.test(prompt) && /até 120 caracteres/.test(prompt)); }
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
// Card-infográfico (professor, 30/11/2026: modelo trazido de outro chat, "Pode").
{ const pr = M.montarPrompt({ titulo: 'x' }, { base: 'resumo', texto: 't' });
  ok('prompt pede o card-infográfico (título curto, Objetivo/Caso, Desfecho, Resultado, Conclusão na prática)', /"titulo_card":"\.\.\.","objetivo_rotulo":"Objetivo"/.test(pr) && /"resultado":\{"subtitulo"/.test(pr) && /"pratica":\[\{"icone"/.test(pr)
    && /"tipo":"sequencia"/.test(pr) && /"tipo":"proporcao"/.test(pr) && /nunca \\?'DMG-1\\?'/.test(pr) && /a parte que sobra fica sem número/.test(pr));
  const V2 = { titulo_card: 'EHH pode inaugurar Cushing?', objetivo_rotulo: 'Caso', objetivo: 'Homem de 54 anos com EHH', desfecho_rotulo: 'Desfecho', desfecho: 'Investigação',
    resultado: { subtitulo: 'sequência diagnóstica', grafico: { tipo: 'sequencia', itens: [{ rotulo: 'EHH', texto: 'a', destaque: true }, { rotulo: 'CLU', texto: 'b' }, { rotulo: 'RM', texto: 'c' }] }, numeros: [{ valor: 'x', rotulo: 'y' }] },
    pratica: [{ icone: 'rastrear', titulo: 'Investigar' }, { icone: 'inventado', titulo: 'Seguir' }] };
  const j = JSON.parse(JSON.stringify(SAIDA)); Object.assign(j.card, V2);
  const n = M.normalizar(j);
  ok('normalizar guarda o card-infográfico completo (ícone fora da lista vira "check")', n && n.card.objetivo_rotulo === 'Caso' && n.card.resultado.grafico.tipo === 'sequencia' && n.card.pratica.length === 2 && n.card.pratica[1].icone === 'check' && n.card.titulo_card === V2.titulo_card);
  const j2 = JSON.parse(JSON.stringify(SAIDA)); Object.assign(j2.card, V2, { pratica: [{ titulo: 'só uma' }] });
  ok('card-infográfico incompleto (1 ação só) não entra', !M.normalizar(j2).card.resultado);
  const j3 = JSON.parse(JSON.stringify(SAIDA)); Object.assign(j3.card, V2, { objetivo: 'Avaliar probiótico pós-desmame' });
  ok('card-infográfico com palavra vetada ("desmame", "diabético"...) não entra', !M.normalizar(j3).card.resultado && M.temVetada('pessoa diabética') && M.temVetada('os obesos') && !M.temVetada('pessoa com diabetes') && !M.temVetada('retinopatia diabética e cetoacidose diabética'));
  // 08/12/2026. Professor, vendo "A resistência à insulina liga autismo e puberdade precoce central?":
  // *"Esse termo liga também ficou ruim, expressão de IA."* Barra o VERBO de associação; o infinitivo
  // "ligar" e o substantivo "liga" continuam passando — "ligar a bomba de insulina", "liga acadêmica".
  ok('🧨 "liga"/"ligam" de associação é barrado, sem pegar "ligar a bomba" nem "a liga acadêmica"',
    M.temVetadaCard('A resistência à insulina liga autismo e puberdade precoce central?')
    && M.temVetadaCard('Dois estudos ligam o GLP-1 à perda óssea')
    && M.temVetadaCard('O achado ligaria a obesidade ao sono curto')
    && !M.temVetadaCard('A resistência à insulina explica a puberdade precoce no autismo?')
    && !M.temVetadaCard('Orientar a pessoa a ligar a bomba de insulina antes da refeição')
    && !M.temVetadaCard('A liga acadêmica de endocrinologia')); }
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

  { const pag = { introducao: 'Coorte com 700 gestantes.', metodologia: [{ rotulo: 'Desfecho primário', texto: 'composto' }], resultados: { itens: ['41,0% com 3 pontos; OR 5,42'] }, conclusao: 'Risco maior com 3 pontos.' };
    const linhas = [{ source_id: 'pubmed:1', card: { frase: 'x' }, pagina: pag }, { source_id: 'pubmed:2', card: { frase: 'x' }, pagina: pag }];
    const base = { objetivo: 'Avaliar o TOTG no DMG', desfecho: 'Composto perinatal', pratica: [{ icone: 'alerta', titulo: '3 pontos', detalhe: 'concentram o risco' }, { icone: 'check', titulo: 'Estratificar' }] };
    const resposta = { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ itens: [
      Object.assign({ id: 'pubmed:1', resultado: { subtitulo: 'desfecho', grafico: null, numeros: [{ valor: '41,0%', rotulo: 'com 3 pontos' }, { valor: '5,42', rotulo: 'OR ajustada' }] } }, base),
      Object.assign({ id: 'pubmed:2', resultado: { subtitulo: 'desfecho', numeros: [{ valor: '77%', rotulo: 'inventado' }] } }, base)] }) }] };
    const map = await M.gerarCardV2('k', linhas, { fetch: async () => ({ ok: true, json: async () => resposta }) });
    ok('cards prontos no formato novo: lote lido por id; card com número que não está na página não entra', map['pubmed:1'] && map['pubmed:1'].resultado.numeros.length === 2 && !map['pubmed:2']); }
  { const rr = require('fs').readFileSync(require('path').join(__dirname, '..', 'api', 'admin', 'refresh-radar.js'), 'utf8');
    ok('cadeia: fila curta/vazia passa a vez aos cards prontos no formato novo, que seguem sozinhos', /payload\.action === 'artigo_card_v2'/.test(rr) && /muralArtigo\.cardV2Lote\(18\)/.test(rr) && /dispararCadeia\(\{ action: 'artigo_card_v2' \}\)/.test(rr) && /ids\.length < LOTE_ARTIGOS/.test(rr));
    // 30/11/2026: refação pela API desligada (o professor quer o limite semanal do Claude Code, sem gasto extra).
    ok('🧨 refação dos cards antigos pela API desligada: a ação responde "pausado" e a cadeia não a dispara',
      /const CARD_V2_PELA_API = false;/.test(rr) && /if \(!CARD_V2_PELA_API\) return json\(res, 200, \{ ok: true, pausado: true/.test(rr)
      && (rr.match(/dispararCadeia\(\{ action: 'artigo_card_v2' \}\)/g) || []).length === (rr.match(/CARD_V2_PELA_API\b[^\n]*dispararCadeia\(\{ action: 'artigo_card_v2' \}\)|out\.processados >= 18\) \{ try \{ continuou = await dispararCadeia\(\{ action: 'artigo_card_v2' \}\)/g) || []).length); }
  // 02/01/2027: dez cards no ar com o número sem dizer do quê, porque o "rotulo_topo" não aparece na tela.
  { const { avisosCard } = require(path.join(__dirname, '..', '.claude', 'skills', 'mural-claude-code', 'artigo.js'));
    const a1 = avisosCard({ titulo_card: 'O orforglipron reduz o peso?', grupos: [{ rotulo_topo: 'Perda de 5% ou mais', valor: '11,7%', rotulo: 'com placebo', nota: '' },
      { rotulo_topo: 'Diferença', valor: '−13,3%', rotulo: 'no peso, 36 mg × placebo', nota: 'em 72 semanas' }] }, {});
    const a2 = avisosCard({ grupos: [{ valor: '1,21 vez', rotulo: 'a chance de visão ruim', nota: 'sem significância' }, { valor: '1,14 vez', rotulo: 'a chance de visão ruim', nota: 'sem significância' }] }, { contexto: ['Frase que passou do limite e foi…'] });
    const a3 = avisosCard({ grupos: [{ rotulo_topo: 'Semana 96', valor: '82,1%', rotulo: 'com IGF-1 até o limite superior', nota: 'na semana 96' }] }, { contexto: ['Frase inteira.'] });
    ok('🧨 validador avisa: rótulo que a tela não mostra, dois números iguais e texto cortado; card completo não gera aviso',
      a1.length === 1 && /Perda de 5%/.test(a1[0]) && a2.length === 2 && /mesmo texto/.test(a2[0]) && /cortado em pagina\.contexto/.test(a2[1]) && a3.length === 0, JSON.stringify([a1, a2, a3])); }
  console.log(bad ? '\nFALHOU: ' + bad : '\n✓ formato novo do Mural: JSON limpo, números conferidos com o texto, linguagem do professor, porta do aluno estreita');
  process.exit(bad ? 1 : 0);
})();
