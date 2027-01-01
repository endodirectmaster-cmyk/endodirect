#!/usr/bin/env node
/* Validação de CI do Endodirect (sem dependências externas).
 * Automatiza as checagens que antes eram manuais (ver cofre/Convenções):
 *   1. `node --check` em todos os .js de api/ e lib/ (sintaxe do servidor).
 *   2. Cada <script> inline do index.html roda em `new Function` (sintaxe do cliente).
 *   3. api/ NÃO pode passar de 12 funções serverless (limite do plano Vercel Hobby).
 *      Esse estouro já derrubou produção (deploy ERROR em #311/#313); aqui é pego
 *      ANTES do merge.
 * Sai com código 1 se qualquer checagem falhar. */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

let errors = 0;
const fail = (msg) => { console.error('✗ ' + msg); errors++; };
const ok = (msg) => { console.log('✓ ' + msg); };

function walk(dir, out) {
  out = out || [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

// 1. Sintaxe dos módulos de servidor (CommonJS) via `node --check`.
const serverFiles = [].concat(walk('api'), walk('lib'));
let syntaxOk = 0;
for (const f of serverFiles) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); syntaxOk++; }
  catch (e) { fail('node --check falhou em ' + f + '\n' + (e.stderr ? e.stderr.toString() : e.message)); }
}
if (syntaxOk === serverFiles.length) ok(`node --check: ${syntaxOk} arquivo(s) de api/ e lib/ OK`);

// 2. Scripts inline do index.html (apenas sintaxe; não executa nada do browser).
const html = fs.readFileSync('index.html', 'utf8');
const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
let m, inlineN = 0, inlineErr = 0;
while ((m = re.exec(html))) {
  const attrs = m[1] || '';
  if (/\ssrc\s*=/.test(attrs)) continue;                                  // externo (src)
  if (/type\s*=\s*["'](?!text\/javascript|module)/i.test(attrs)) continue; // não-JS (ex.: json)
  inlineN++;
  try { new Function(m[2]); }
  catch (e) { inlineErr++; fail(`<script> inline #${inlineN} do index.html: ${e.message}`); }
}
if (inlineErr === 0) ok(`index.html: ${inlineN} script(s) inline OK`);

// 3. Limite de funções serverless da Vercel (plano Hobby = 12). Cada .js em api/ conta.
const MAX_FUNCS = 12;
const apiFuncs = walk('api');
if (apiFuncs.length > MAX_FUNCS) {
  fail(`api/ tem ${apiFuncs.length} funções serverless (limite ${MAX_FUNCS} do plano Vercel). ` +
       `Mova lógica para lib/ (módulos não contam) ou remova um endpoint antes de mergear.`);
} else {
  ok(`api/: ${apiFuncs.length}/${MAX_FUNCS} funções serverless`);
}

// 4. Regressão do caminho de geração de IA: o `system` não pode truncar as
//    diretrizes nem perder o formato JSON (foi a causa do bug #422 em produção),
//    e o sentinela do prompt-cache tem de bater entre index.html e api/ai.js.
//    Roda em subprocesso porque o handler de api/ai.js é assíncrono.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ai-system.js')], { stdio: 'pipe' });
  ok('regressão IA/system: geração não trunca diretrizes nem perde o formato JSON');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão IA/system falhou (verifique api/ai.js + index.html/authoringSys):\n' + out);
}

// 5. Regressão da CAIXA DE SUPORTE (lib/support.js + lib/admin-auth.js): store do
//    ticket, listagem, gate de admin e envio da resposta ao aluno (fetch mockado).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-support-inbox.js')], { stdio: 'pipe' });
  ok('regressão suporte: store + listagem + gate de admin + responder ao aluno');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da caixa de suporte falhou (verifique lib/support.js + lib/admin-auth.js):\n' + out);
}

// 6. Seleção da DISCUSSÃO AUTOMÁTICA do Mural (lib/discussao-auto.js): quais
//    artigos abertos qualificam, o reconhecimento de consenso pelo TÍTULO (o
//    classificador do radar não emite esse rótulo) e o modelo fixado em Opus 4.8.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-discussao-auto.js')], { stdio: 'pipe' });
  ok('regressão discussão automática: tipos que rendem + consenso por título + Opus 4.8');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da discussão automática falhou (verifique lib/discussao-auto.js + lib/discussao.js):\n' + out);
}

// 6b. Formato novo do Mural (lib/mural-artigo.js, 30/11/2026): card-infográfico + página do
//     artigo. Números conferidos com o texto do artigo, linguagem do professor ("mimetizar",
//     sem frase de efeito, sem modelo estatístico), JSON limpo e a porta estreita do aluno
//     (só a ação sob demanda) no endpoint do professor.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-artigo.js')], { stdio: 'pipe' });
  ok('regressão formato novo do Mural: números conferidos, linguagem, JSON limpo, porta do aluno');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do formato novo do Mural falhou (verifique lib/mural-artigo.js + api/admin/refresh-radar.js):\n' + out);
}

// 6d. Podcasts em cards lado a lado (index.html, 30/11/2026; proposta A aprovada pelo professor).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcasts-cards.js')], { stdio: 'pipe' });
  ok('regressão Podcasts em cards: ordem, card completo, player próprio, filtros e grade 3/2/1');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos Podcasts em cards falhou (index.html):\n' + out);
}

// 6c. Interface do formato novo do Mural (index.html, 30/11/2026).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-formato-novo.js')], { stdio: 'pipe' });
  ok('regressão interface do Mural novo: cinco tópicos, metodologia compacta, justificado, filtros do celular');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da interface do Mural novo falhou (index.html, bloco MURAL NO FORMATO NOVO):\n' + out);
}

// 6d. Mural (30/11/2026): faixa de Comunicados no painel do aluno, artigo do formato novo só com o infográfico pronto
//     (aluno e professor) e card-infográfico recolhido que abre no lugar. Roda o código do index.html no jsdom.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-faixa-e-card-pronto.js')], { stdio: 'pipe' });
  ok('regressão Mural: faixa de Comunicados, só artigo com infográfico pronto e card recolhido');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da faixa de Comunicados / infográfico pronto / card recolhido falhou (index.html):\n' + out);
}

// 7. Renderização do corpo do card do Mural: régua horizontal (`---`, usada pela
//    discussão completa entre seções) sem quebrar tabela nem lista.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-render.js')], { stdio: 'pipe' });
  ok('regressão mural: régua horizontal + tabela e lista intactas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do render do mural falhou (verifique muralTextHTML no index.html):\n' + out);
}

// 8. FAVORITOS: chave estável por tipo (nem todo item tem id confiável), a
//    alternância e a presença da estrela nos 5 cards.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-favoritos.js')], { stdio: 'pipe' });
  ok('regressão favoritos: chave nos 5 tipos + estrela nos 5 cards');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos favoritos falhou (verifique favKey/favStarHTML no index.html):\n' + out);
}

// 9. CADEIA de discussões: a próxima invocação tem de ser disparada ANTES da
//    geração (senão o teto de 60s mata a cadeia em silêncio) e a partida tem de
//    continuar pendurada no /api/checkout/config, que o pacote antigo do
//    navegador também chama.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-discussao-cadeia.js')], { stdio: 'pipe' });
  ok('regressão cadeia de discussões: disparo antes da geração + carona no config + estrangulamento');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da cadeia de discussões falhou (verifique lib/discussao-kick.js + api/admin/refresh-radar.js):\n' + out);
}

// 10. PROMPT da discussão: figuras e tabelas são anexadas ANTES do corte (iam
//     no fim e o truncamento as descartava inteiras), e nada de rodapé de
//     procedência nem selo de contagem no card.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-discussao-prompt.js')], { stdio: 'pipe' });
  ok('regressão prompt da discussão: tabelas sobrevivem ao corte + sem rodapé/selo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do prompt da discussão falhou (verifique lib/fulltext.js + lib/discussao.js):\n' + out);
}

// 6e-bis. A TABELA DO ARTIGO CHEGA ALINHADA (14/10/2026). O `tableToMarkdown`
//     ignorava o rowspan (a linha de baixo deslizava uma coluna para a esquerda,
//     com o dado na coluna errada) e usava como cabeçalho a linha de cima de um
//     `<thead>` de duas linhas, um rótulo de uma célula só que o mural mostrava
//     como texto cru. Visto no vídeo do Eduardo, numa revisão de disruptores
//     tireoidianos.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tabela-do-artigo-alinhada.js')], { stdio: 'pipe' });
  ok('tabela do artigo: rowspan reserva a coluna, e o rótulo do thead desce para o corpo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da tabela do artigo alinhada falhou (verifique lib/fulltext.js):\n' + out);
}

// 11. %PEP pós-bariátrica: o denominador é o peso de IMC 25, e quem já operou
//     abaixo disso não tem excesso de peso — a calculadora tem de recusar em vez
//     de devolver número. Valores conferidos à mão no teste.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-calc-pep.js')], { stdio: 'pipe' });
  ok('regressão %PEP: denominador em IMC 25 + recusa sem excesso de peso');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail("regressão do %PEP falhou (verifique a entrada id:'pep' de CALCS no index.html):\n" + out);
}

// 12. SOPHIA: as árvores foram transcritas de FIGURAS do apêndice do artigo, e
//     transcrição de figura erra trocando o lado de um ramo ou o valor de uma
//     folha — nenhum dos dois aparece como erro de execução. O teste confere as
//     22 folhas, o fechamento dos n com a raiz (948, 755, 578) e os SEIS valores
//     da tabela de valores da ferramenta oficial. Também barra a volta de M1/M3,
//     que não constam do artigo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-calc-sophia.js')], { stdio: 'pipe' });
  ok('regressão SOPHIA: 22 folhas + n fechando + 10 valores da tabela oficial + M1/M3 por proporção');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do SOPHIA falhou (verifique sophiaM24/sophiaM60 no index.html):\n' + out);
}

// 13. Acréscimos ao painel do professor: Favoritos (container com id PRÓPRIO,
//     senão a lista do aluno escondida é que seria alvo do getElementById),
//     calculadoras agrupadas por área (títulos precisam de grid-column:1/-1) e o
//     perfil profissional no Analytics (percentual sobre quem INFORMOU).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-painel-professor.js')], { stdio: 'pipe' });
  ok('regressão painel do professor: favoritos + calculadoras por área + perfil profissional');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do painel do professor falhou (verifique renderFavoritos/initCalc/admAnalyticsHTML no index.html):\n' + out);
}

// 14. REPESCAGEM DE ACESSO ABERTO: o PMC de um artigo aparece dias DEPOIS da
//     publicação e o radar pega o artigo no primeiro dia — a resposta "não tem
//     PMC" era calculada uma vez e valia para sempre, deixando o artigo fora da
//     discussão completa. O teste cobre a cadeia (repescar → `qualifica()` passa
//     a dizer sim), a guarda do link editado à mão e a ordem dentro do runRadar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pmc-repescagem.js')], { stdio: 'pipe' });
  ok('regressão repescagem de acesso aberto: destrava a discussão + não sobrescreve link manual');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da repescagem de acesso aberto falhou (verifique lib/pmc-repescagem.js + runRadar em lib/radar.js):\n' + out);
}

// 15. CARD "sem acesso há 14+ dias" no Analytics. O defeito que o teste pega é a
//     escolha do campo de data: `last_sign_in_at` não muda em sessão persistente,
//     então a lista de "sumidos" montada sobre ele apontaria os alunos ATIVOS — e
//     o professor manda mensagem para os nomes dessa lista. Também cobre a
//     exclusão de cortesia e degustação.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-analytics-sumidos.js')], { stdio: 'pipe' });
  ok('regressão card de sumidos: último USO (não último login) + só pagante');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do card de sumidos falhou (verifique admSumidosCardHTML/admDiasSemUso no index.html):\n' + out);
}

// 16. LIBERAR EM LOTE nos Resumos. O lote não pode alcançar item fora do recorte
//     que a grade mostra (outra sub, outro modo, outro tipo) — o professor
//     publicaria sem saber o quê — e a gravação tem de ser UMA, fora do laço:
//     o payload tem ~8,5 MB e uma escrita por item seriam N uploads inteiros.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-liberar-lote.js')], { stdio: 'pipe' });
  ok('regressão liberar em lote: recorte da grade + uma gravação só');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da liberação em lote falhou (verifique _admRascunhosDaSub/btn-ref-liberar-lote no index.html):\n' + out);
}

// 17. CURADORIA da Questão do Dia: toda subespecialidade de DIR_SUBS precisa ter
//     UM curador. "Endocrinologia Básica" estava sem nenhum — questão gerada com
//     esse rótulo caía em "(sem responsável)" e não entrava na fila de professor
//     algum, sem erro e sem log. Cobre também sub com dois donos e item solto no
//     seletor do gerador (foi assim que "Transgeneridade" saía duplicada).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-curadoria-qotd.js')], { stdio: 'pipe' });
  ok('regressão curadoria QdD: nenhuma sub órfã nem com dois donos + seletor sem duplicata');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da curadoria da Questão do Dia falhou (verifique QOTD_CURATORS/DIR_SUBS/loteSubs no index.html):\n' + out);
}

// 17a-quater. CONTADOR REGRESSIVO DO SÓCIO-FUNDADOR (24/11/2026): formato, os 5 lugares da oferta
//     e o desligamento sozinho no fim do prazo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-contador-fundador.js')], { stdio: 'pipe' });
  ok('contador do Sócio-fundador: formato certo, nos 5 lugares da oferta e some sozinho no fim');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('contador do Sócio-fundador falhou (fundadorContagem no index.html):\n' + out);
}

// 17a-ter. BREAKING NEWS DO PROFESSOR NOTIFICA SOZINHA (24/11/2026): uma vez por card, pelo
//     servidor; o painel só dispara a rota depois de salvar e não manda push duplicado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-push-breaking-professor.js')], { stdio: 'pipe' });
  ok('Breaking News do professor: notifica sozinha, uma vez por card, sem push duplicado do painel');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('Breaking News automática falhou (lib/push-breaking.js, api/publico.js, breakingAutoPush no index.html):\n' + out);
}

// 17a-bis. PENDÊNCIAS COM LUGAR MARCADO (23/11/2026): o lote "Temas de revisão" foi distribuído
//     aos professores, planejado intercalado com a fila. Aprovar não pode mandar para o fim.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pendencias-lugar.js')], { stdio: 'pipe' });
  ok('pendências: aprovada entra no dia planejado da fila (filaAntes/filaApos) e o aviso cita o lote');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('pendências com lugar marcado na fila falhou (veja igPosAprovada/pendApprove no index.html):\n' + out);
}

// 17b. ARQUIVO da Questão do Dia na tela do ALUNO: a de HOJE tem de ser a 1ª
//      linha. O arquivo do aluno renderizava na ordem crua do array (mais ANTIGA
//      primeiro) e, com 52 publicadas, a do dia era a 52ª — enquanto o arquivo do
//      PROFESSOR já ordenava por data, o que tornava o defeito invisível da tela
//      dele. Reclamação real de 15/08/2026: "questões diárias não estão mais
//      aparecendo desde o dia 5 de agosto". A publicação nunca falhou um dia.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-arquivo-aluno.js')], { stdio: 'pipe' });
  ok('arquivo da QdD do aluno: a de hoje é a 1ª linha, marcada e aberta — e as duas telas ordenam igual');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do arquivo da Questão do Dia (aluno) falhou:\n' + out);
}

// 17b2. A Questão do Dia CHEGA ao aluno logado e o link do e-mail abre NELA.
//      Desde 07/08 o member_content não devolvia `ig_stories` (reescrita sem a
//      chave) e o botão do e-mail levava à raiz do site, que o app abria no painel
//      de sempre; a rota pública, por sua vez, entregava a fila com o gabarito das
//      não postadas. Relato real de 06/10/2026: "no sistema não tem questão do dia
//      disponível" e o link "não cai nela ao clicar".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-link-direto.js')], { stdio: 'pipe' });
  ok('Questão do Dia: chega ao aluno por RPC própria, o link /#qotd/<id> abre na questão e a fila não vaza');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do link direto / entrega da Questão do Dia falhou:\n' + out);
}

// 17b2b. A Questão do Dia na PRANCHETA e a aba "Como o aluno vê" do professor
//      (17/10/2026). Pedido do professor: ver a questão como o aluno vê, numa aba
//      ao lado de "Postados", e um visual mais didático (prancheta com o caso e a
//      pergunta em destaque). A resposta do professor ali é de TESTE: não pode ir a
//      DB.qotd nem às estatísticas. Em 11/11/2026 a prancheta SAIU ("ficou muito
//      apertado o enunciado"): cartão simples, texto no tema, caixas claras com tinta fixa.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-prancheta.js')], { stdio: 'pipe' });
  ok('Questão do Dia: cartão simples (a prancheta saiu em 11/11/2026), pergunta em destaque e a aba "Como o aluno vê" do professor, que não grava');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('cartão da Questão do Dia / aba do professor falhou:\n' + out);
}

// 17b3. TÍTULOS DO MURAL EM PORTUGUÊS (11/10/2026). O radar grava a tradução em
//      `titulo_pt` e o card a exibe; o original continua sendo a chave de dedup,
//      radar_hidden, favoritos e newsletter, por isso nunca é substituído.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-titulo-pt.js')], { stdio: 'pipe' });
  ok('mural: título em português exibido, original preservado como chave, radar/newsletter/push alinhados');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos títulos do mural em português falhou:\n' + out);
}

// 17c. ENQUETE do programa de Educação Médica Continuada: é benefício EXCLUSIVO
//      do plano Gold — se vazar para Standard ou degustação, a exclusividade que
//      o plano vende deixa de existir, e isso não dá erro nenhum: some da tela do
//      professor e só o cliente enxerga. Cobre também o teto de 3 escolhas e a
//      trava de não gravar seleção parcial (defeito real da 1ª versão: o clique
//      no chip escrevia em DB e qualquer persist() do app mandava meio voto).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-enquete-cme.js')], { stdio: 'pipe' });
  ok('enquete EMC: só Gold enxerga, teto de 3, e seleção parcial não vira voto');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da enquete de Educação Médica Continuada falhou:\n' + out);
}

// 17d. ATIVAÇÃO DA PRIMEIRA SESSÃO + META ESCOLHIDA. Medido em 19/08/2026: de
//      112 cadastrados, 58 nunca responderam nada — e 53 DELES fizeram login.
//      E dos 91 com meta gravada, todos os 91 tinham exatamente 50, o valor com
//      que o DB nasce: nenhum aluno jamais tocou no seletor.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ativacao.js')], { stdio: 'pipe' });
  ok('ativação: card não-dispensável nas duas entradas, responder conta como estudo, meta escolhida');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da ativação da primeira sessão falhou:\n' + out);
}

// 17d-bis. OFERTA DO LEMBRETE NO FIM DA QUESTÃO DO DIA (09/12/2026). Medido: a ofensiva e a
//      meta que já existem foram usadas por 5 alunos de 185, e o lembrete do Perfil por 1. Quem
//      responde a Questão do Dia 7 vezes ou mais segue ativo em 76% dos casos, contra 15% de quem
//      nunca respondeu — então o pedido de notificação vai para onde o aluno já está.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-lembrete-qotd.js')], { stdio: 'pipe' });
  ok('lembrete na Questão do Dia: oferta só depois da resposta, uma vez a cada 30 dias, grava o fuso que o servidor lê');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da oferta do lembrete falhou:\n' + out);
}

// 17d-ter. O TERCEIRO GRUPO DE RISCO (10/12/2026). Dos 66 pagantes com plano ativo, 19 estudaram na
//      última semana. O painel já pegava os 11 que nunca estudaram e os 17 que pararam no 1º ou 2º dia;
//      faltavam os 9 que estudaram três dias ou mais e sumiram por mais de três semanas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pagantes-pararam.js')], { stdio: 'pipe' });
  ok('risco do pagante: terceiro cartão "Estudavam e pararam", com nomes e grade de 4');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do terceiro grupo de risco falhou:\n' + out);
}

// 17e. JANELAS DE ENTRADA (30/08/2026). O professor pediu a enquete da EMC
//      "aparecendo na janela assim que o aluno abre a plataforma — depois que
//      responder, não abrir novamente" e a primeira questão logo depois da
//      janela inicial de perfil. ⚠️ A JANELA NÃO SUBSTITUI O CARD: o card
//      não-dispensável do item 17d continua no Mural, senão volta o defeito
//      que ele foi criado para consertar (modal que some com um clique e nunca
//      mais volta na sessão). A fila é EXECUTADA no teste — conferir texto
//      provaria que a linha existe, não que ela escolhe certo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-janelas-de-entrada.js')], { stdio: 'pipe' });
  ok('janelas de entrada: primeira questão depois do perfil, enquete só do Gold e só até o voto, uma de cada vez');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das janelas de entrada do aluno falhou:\n' + out);
}

// 17f. DASHBOARD DO ALUNO (30/08/2026). Trilho lateral com acervo e progresso,
//      Dashboard como tela de início, "Mural de artigos"/"Banco de questões" e a
//      saída da geração por IA. ⚠️ A varredura de REFERÊNCIAS ÓRFÃS mora aqui e
//      é geral: `getElementById('x').algo` sobre elemento removido lança, e um
//      throw na fiação mata todos os listeners depois dele — o apagão que o
//      cofre registra duas vezes. Vale para qualquer remoção futura.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-dashboard-aluno.js')], { stdio: 'pipe' });
  ok('dashboard do aluno: trilho batendo com as abas, Dashboard de entrada, nomes novos e nenhuma referência órfã');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do dashboard do aluno falhou:\n' + out);
}

// 17g. VITRINE COMO CONTA REAL (31/08/2026). `alunopro` tinha a senha em texto
//      puro no index.html — arquivo servido a qualquer um — e nenhuma sessão no
//      servidor. ⚠️ Sem sessão, NENHUM gate conseguia distinguir a vitrine de um
//      visitante: foi o que deixou `endodirect_showcase_resumos` aberta a `anon`
//      com 161 itens privados de assinante. Este teste guarda a senha fora do
//      bundle, a rota especial fora do cliente, e o login caindo no Supabase —
//      sem quebrar as contas locais restantes, que dividem o mesmo fluxo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-vitrine-conta-real.js')], { stdio: 'pipe' });
  ok('vitrine: conta real, senha fora do bundle, rota aberta desligada e login do admin intacto');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da vitrine como conta real falhou:\n' + out);
}

// 17h. A LETRA DA PLATAFORMA (31/08/2026). O token era uma PILHA DE SISTEMA, e
//      por isso o Endodirect tinha uma cara diferente em cada aparelho. ⚠️ As
//      duas metades (token + carga da fonte) falham em SILÊNCIO quando
//      separadas: a tela continua legível, só que com a letra errada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-fonte-da-plataforma.js')], { stdio: 'pipe' });
  ok('fonte: Inter na frente do token, carregada com swap e reserva de sistema intacta');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da fonte da plataforma falhou:\n' + out);
}

// 17i. PROGRAMA DE EMC COMO BENEFÍCIO DO GOLD (31/08/2026). ⚠️ São DUAS listas
//      separadas: a landing tem os benefícios em MARKUP, e a tela de compra
//      monta a partir de `ENDO_TIERS`. Mexer numa e esquecer a outra dá a pior
//      forma de erro comercial — a propaganda promete o que a tela de pagamento
//      não lista, nada quebra e ninguém vê.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-emc-no-plano-gold.js')], { stdio: 'pipe' });
  ok('Programa de EMC: benefício do Gold na landing E na compra, destacado e fora do Standard');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Programa de EMC no plano Gold falhou:\n' + out);
}

// 17j. A VITRINE NÃO MENTE (31/08/2026). 🧨 Três vezes no mesmo dia um texto de
//      vitrine sobreviveu à mudança do produto: o banner da degustação, o FAQ
//      dos planos e o card "Questões por IA". É um defeito que NÃO QUEBRA NADA —
//      nenhum teste falha, nenhuma tela some, só o anúncio deixa de
//      corresponder. A guarda cobre recurso retirado ainda anunciado, instrução
//      que manda clicar em botão inexistente, e tamanho prometido acima do
//      acervo real.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-vitrine-nao-mente.js')], { stdio: 'pipe' });
  ok('vitrine: sem recurso retirado anunciado, instruções citam controles que existem, tamanho cabe no acervo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da vitrine falhou:\n' + out);
}

// 17c-bis. A VIDEOAULA TOCA. 104 das 106 aulas são HLS (.m3u8 do Bunny) e o
//      player mandava o .m3u8 direto para o `src` de um <video> — o que nenhum
//      navegador além do Safari reproduz. Ficava preto, sem mensagem. A guarda
//      exige o .m3u8 em `data-hls` com o hls.js montado nos dois players, e
//      cobre os capítulos (formato do Bunny, ordem, escape, campo do admin).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-aula-capitulos.js')], { stdio: 'pipe' });
  ok('videoaula: HLS montado nos dois players e capítulos clicáveis embaixo do vídeo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da videoaula falhou:\n' + out);
}

// 17c-ter. CAPA DO CURSO ENVIADA PELO PAINEL. O upload NÃO grava o catálogo:
//      ele só preenche o campo de link, e quem grava é o "Salvar catálogo". Se
//      o link não cair no input certo — ou se a URL do Storage não passar no
//      `capaUrlOk` — a capa some sem erro nenhum, depois do "Enviada ✓".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-capa-do-curso.js')], { stdio: 'pipe' });
  ok('capa do curso: envio cai no campo que o salvamento lê e a tela avisa que falta salvar');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da capa do curso falhou:\n' + out);
}

// 17c-quater. TODA TELA TEM PORTA. `admCursoSubtab==='catalogo'` era LIDO em
//      dois pontos e NUNCA escrito: a tela de Catálogo de cursos (nome, preço,
//      pacote, ordem, o interruptor Ativo e a capa) nunca teve botão que a
//      abrisse. Não quebrava nada — só era inalcançável. A varredura exige que
//      todo valor de aba lido possa ser escrito por um controle real.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-telas-com-porta.js')], { stdio: 'pipe' });
  ok('telas com porta: todo estado de aba lido é alcançável por um controle');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de tela sem porta falhou:\n' + out);
}

// 17c-quinquies. A AMOSTRA FAZ O PEDIDO. A Educação Médica Continuada existe
//      para converter: aula mensal do Gold, primeira aberta a qualquer
//      cadastrado. Mas a lista de aulas FILTRA por `aulaLiberada` — o que o
//      aluno não pode ver não existe na tela —, então depois da amostra não
//      havia frase nem botão. A guarda exige o convite ao plano certo, com a
//      contagem real de aulas presas, e ausente para quem já paga.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-amostra-converte.js')], { stdio: 'pipe' });
  ok('amostra converte: convite ao plano do catálogo, com as aulas presas contadas, e nunca para quem já tem');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da conversão pela amostra falhou:\n' + out);
}

// 17c-sexies. A TRILHA DIZ DE ONDE VÊM AS QUESTÕES. Sem `aulaQ`, a aba puxa do
//      BANCO por área (`modulo`) e embaralha — útil, porque a alternativa é
//      tela vazia em 105 das 106 aulas. O defeito era o rótulo: as duas telas
//      chamavam isso de "questões da trilha". A guarda exige anúncios
//      diferentes para questão própria e questão emprestada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-trilha-da-aula.js')], { stdio: 'pipe' });
  ok('trilha da aula: questão própria e questão emprestada do banco se anunciam diferente');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da trilha da aula falhou:\n' + out);
}

// 17c-septies. LEITOR DE JARGÃO. O professor corrigiu um HÁBITO, não uma
//      frase: "evite jargão de IA... deixe sempre conteúdo estritamente
//      técnico e formal". `scripts/checa-jargao.js` é o leitor que roda em todo
//      texto antes de publicar; este teste prova que ele pega os trechos que eu
//      publiquei errado e não acusa prosa clínica legítima.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-jargao.js')], { stdio: 'pipe' });
  ok('jargão: o leitor pega o que foi publicado errado e poupa a prosa clínica');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do leitor de jargão falhou:\n' + out);
}

// 17c-octies. NAVEGAÇÃO DE CURSOS DO ALUNO. A tela mostrava a grade de cursos
//      E as subespecialidades ao mesmo tempo; o painel do professor já era
//      hierárquico. Agora espelha: nível 0 só a grade, nível 1 as
//      subespecialidades do curso aberto, nível 2 as aulas. A guarda mede cada
//      degrau JUNTO COM A SUA VOLTA — esconder a grade sem caminho de retorno
//      prende o aluno dentro do curso, sem erro nenhum na tela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-navegacao-cursos.js')], { stdio: 'pipe' });
  ok('navegação de cursos: um degrau por vez, cada um com a sua volta');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da navegação de cursos falhou:\n' + out);
}

// 17c-nonies. O AVISO DE FEED MUDO NÃO É DIÁRIO — NEM MUDO. O alerta de 28/08
//      repetia o mesmo e-mail toda manhã; o professor mandou parar. Calar de
//      vez repetiria o defeito que ele existe para pegar (a Lilly fora de 1.019
//      itens). A guarda exige aviso por MUDANÇA: conjunto novo, recuperação, e
//      um lembrete por mês — executando a função de verdade contra um banco e
//      um Resend de mentira.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-aviso-feed-mudo-sem-spam.js')], { stdio: 'pipe' });
  ok('aviso de feed mudo: avisa na mudança e na recuperação, nunca todo dia');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do aviso de feed mudo falhou:\n' + out);
}

// 17c-decies. O ACERVO DIZ O QUE ENTROU. Uma assinante de 63 dias avaliou 3/5
//      dizendo que o conteúdo "precisa ser atualizado" enquanto os resumos iam
//      de 5 para 161 — a tela não mostrava nenhum sinal de entrada. Selo pela
//      data de ENTRADA (não pelo ano da diretriz), novo primeiro, contagem na
//      grade e "desde a sua última visita" no Dashboard. A guarda executa as
//      funções de verdade e mede a fiação de quem grava e de quem lê.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-acervo-novo.js')], { stdio: 'pipe' });
  ok('acervo novo: selo pela entrada, novo primeiro, contagem por área e linha do Dashboard');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do acervo novo falhou:\n' + out);
}

// 17c-undecies. O BANCO DE QUESTÕES NÃO FICA MUDO. Assinante Gold: "as questões
//      não aparecem para mim". A RPC devolvia as 2.085 questões dela; o que caía
//      era a resposta de 12 MB no celular, engolida num console.warn — e, como os
//      acessos vinham junto, a Gold virava "degustação". Agora: acessos em
//      chamada própria (com cache por usuário), conteúdo com 3 tentativas, três
//      estados visíveis no Banco, uma carga por vez, poll do checkout leve e o
//      .sql do member_content sem diretrizes e com o radar janelado.
//      12/10/2026: as questões saíram do member_content (5,43 MB no Gold, acima do
//      limite de ~5,3 MB) e vêm em páginas de 500, cada uma com 3 tentativas, sem
//      juntar páginas de versões diferentes e sem aplicar nada parcial.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-banco-nao-fica-mudo.js')], { stdio: 'pipe' });
  ok('banco de questões: questões em páginas com versão única, conteúdo e acessos à parte, estados visíveis e sql em composição');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do banco de questões falhou:\n' + out);
}

// 17c-undecies-c. O CHECKOUT NÃO COBRA DUAS VEZES A MESMA COMPRA. Um assinante
//      Gold viu na fatura duas compras do Gold anual no mesmo dia (29/06/2026):
//      a cobrança passava, algo falhava depois (ou a função passava dos 30 s), a
//      tela dizia "Pagamento não aprovado" e a nova tentativa cobrava de novo.
//      Agora: quem já tem o plano não é cobrado (order.js e subscribe.js), falha
//      depois da cobrança nunca vira "tente novamente", e o navegador trata a
//      resposta que não chega como "não confirmado" e confere o acesso sozinho.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-cobranca-unica.js')], { stdio: 'pipe' });
  ok('checkout: quem já tem o plano não é cobrado de novo, e "sem resposta" não vira "não aprovado"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da cobrança única falhou:\n' + out);
}

// 17c-undecies-d. ESTORNO VALE SÓ PARA O ACESSO DAQUELE PEDIDO. Com dois Gold
//      anuais pagos pelo mesmo e-mail numa linha só, o webhook revogava por
//      e-mail + escopo (ou todos os acessos do e-mail): estornar o pedido
//      duplicado cancelava o Gold pago pelo outro, uma tentativa recusada
//      deixava em atraso o plano pago, e a cortesia manual caía junto. Agora
//      estorno, contestação, cancelamento e falha mudam só a linha cujo pedido
//      ou assinatura é o do evento (14/10/2026).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-estorno-so-do-pedido.js')], { stdio: 'pipe' });
  ok('webhook: estorno do pedido duplicado não derruba o acesso pago, e só a linha do pedido/assinatura muda');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do estorno só do pedido falhou:\n' + out);
}

// 17c-undecies-b. O APARELHO NOVO NÃO É DERRUBADO NO PRÓPRIO LOGIN. O doLogin
//      navegava (checagem do limite de 2 aparelhos) antes de registrar o aparelho:
//      num aparelho novo a checagem chegava primeiro, respondia false e o aluno
//      caía logo após entrar (2 de ~12 logins em 24 h, 11–12/10/2026). Depois do
//      signOut, as páginas das questões ainda em voo saíam como anônimo e
//      gravavam a degustação no aparelho. Agora: registro antes da checagem, e
//      nenhuma resposta vale depois de uma derrubada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-aparelho-registra-antes.js')], { stdio: 'pipe' });
  ok('limite de aparelhos: registro antes da checagem, derrubada de verdade preservada e nada aplicado depois dela');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do limite de aparelhos falhou:\n' + out);
}

// 17c-duodecies. TEMA NO OSCE E NA PRESCRIÇÃO. Pedido do professor a partir da
//      sugestão de um assinante: além da subespecialidade, o aluno escolhe o
//      tema, com a mesma lista dos Resumos (servidor + local, na ordem, sem
//      repetição), e o tema entra no pedido à IA e no relatório.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tema-no-osce-e-prescricao.js')], { stdio: 'pipe' });
  ok('tema no OSCE/Prescrição: lista das duas fontes, selects nas duas ferramentas, tema no pedido e no relatório');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do tema no OSCE/Prescrição falhou:\n' + out);
}

// 17c-terdecies. O ASSINANTE NÃO É JULGADO ANTES DE A LISTA DE ACESSOS CHEGAR.
//      Gold de 46 dias: "toda vez que faço login aparece que meu período de
//      teste de 7 dias já foi encerrado". O painel inicial era escolhido antes
//      de `endodirect_acessos_ativos` responder; sem a cópia local, a lista
//      vazia era "degustação", e o início de junho dizia "encerrada". Agora,
//      enquanto a lista não vem, nada decide contra o aluno; quando vem, a tela
//      é reavaliada; a degustação vencida de verdade continua bloqueada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-acessos-pendentes.js')], { stdio: 'pipe' });
  ok('acessos pendentes: painéis abrem até a lista chegar, reavaliação ao chegar, degustação vencida segue bloqueada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos acessos pendentes falhou:\n' + out);
}

// 17c-quaterdecies. O BANCO LEMBRA O QUE O ALUNO RESPONDEU. Assinante Gold:
//      "as questões que eu já fiz voltam como se eu ainda não tivesse
//      realizado"; "as alternativas incorretas possuem alguma explicação?".
//      `DB.feitas` (pessoal, sincronizado, união pela data), selo no card,
//      "só as que ainda não respondi" e a explicação das outras
//      alternativas pela IA (registro técnico, pelo texto, com memória).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-banco-feitas.js')], { stdio: 'pipe' });
  ok('banco: respondidas persistidas, selo, filtro das não feitas e explicação das alternativas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das questões respondidas falhou:\n' + out);
}

// 17d. CADÊNCIA DO RADAR: o mural precisa de mais de uma varredura por dia. Com
//      uma só (07:30 BRT), notícia publicada depois dela só aparece no dia
//      seguinte — foi a queixa de 17/08/2026 (ANVISA aprovando canetas de
//      semaglutida às 11:02, 3h32 após a varredura). Nada estava quebrado: a
//      fonte funciona e o filtro deixaria passar; o defeito era a latência.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-radar-cadencia.js')], { stdio: 'pipe' });
  ok('cadência do radar: mais de uma varredura por dia e fontes regulatórias preservadas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da cadência do radar falhou:\n' + out);
}

// 17d-bis. O RADAR NOTIFICA SOZINHO AS BREAKING NEWS DE FONTE OFICIAL. Decisão do
//      professor (05/10/2026) entre manual/oficial/todas: "oficial". Só item
//      `breaking` confiável, só no primeiro aparecimento, um por dia (marca no
//      próprio item), formato do botão do painel, envio antes do save.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-push-breaking-oficial.js')], { stdio: 'pipe' });
  ok('push automático: só breaking oficial, só no primeiro aparecimento, um por dia, marca no item');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do push automático falhou:\n' + out);
}

// 18. ARTIGO é conteúdo só de Resumos, nunca da aba Diretrizes. O card do artigo
//     trazia "📢 Publicar", que move o item para as Diretrizes — leitura crítica
//     de um trial no meio das recomendações de sociedade, e para todo mundo.
//     Cobre as DUAS camadas: o botão sumiu para artigo e o filtro exclui artigo
//     da aba Diretrizes (aluno e professor, com e sem filtro de tipo).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-artigo-so-nos-resumos.js')], { stdio: 'pipe' });
  ok('regressão artigo só nos Resumos: fora das Diretrizes + sem botão Publicar');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de "artigo só nos Resumos" falhou (verifique dirSoNosResumos/dirIsVisible/toggleBtn no index.html):\n' + out);
}

// 19. PONTE RSS → PUBMED: item vindo de RSS de revista entra sem PMID e com o
//     link da editora, então a repescagem de acesso aberto nem o enxergava (97
//     itens, 23 de tipo que renderia discussão, travados). O teste cobre acima
//     de tudo a GUARDA DE TÍTULO: casar um "parecido" reescreve o link do card
//     para OUTRO artigo — errar aqui é pior que não fazer nada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ponte-rss-pubmed.js')], { stdio: 'pipe' });
  ok('regressão ponte RSS→PubMed: guarda de título exata + marca de tentativa + ordem no runRadar');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da ponte RSS→PubMed falhou (verifique lib/pmc-repescagem.js + runRadar):\n' + out);
}

// ⚠️ A caixa "Na prática" da newsletter — o dado que alimenta um bloco OPCIONAL.
//     Em 02/08/2026 o rótulo do mural mudou e `extractFromTexto` ficou só com o
//     antigo: `porque` virou string vazia e o template pula a caixa quando ela é
//     falsy. O e-mail do dia saiu com a caixa em 1 de 3 artigos, SEM erro em log
//     nenhum. Perder dado que alimenta bloco condicional é invisível em produção
//     — o teste é o único lugar onde "veio vazio" faz barulho.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-newsletter-porque.js')], { stdio: 'pipe' });
  ok('regressão newsletter: a caixa "Na prática" sobrevive aos dois rótulos + campo do radar primeiro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da caixa "Na prática" da newsletter falhou (verifique lib/newsletter.js):\n' + out);
}

// ⚠️ Allowlist de fontes do Breaking News. Em 03/08/2026 dois cards de
//     "aprovação do FDA" entraram no mural publicados por **FC Bayern** — um site
//     de futebol — porque a checagem era `nome.indexOf('bayer') >= 0` e
//     `'fc bayern'.indexOf('bayer') === 3`. O card afirma que um medicamento foi
//     aprovado e diz "Fonte: FDA": fonte errada aqui é informação clínica sem
//     procedência, não ruído de curadoria.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-news-fonte-confiavel.js')], { stdio: 'pipe' });
  ok('regressão fontes do Breaking News: nome por palavra inteira + domínio por hostname');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da allowlist de notícias falhou (verifique lib/news.js):\n' + out);
}

// ⚠️ Campanha de recuperação por e-mail. É o único caminho do repositório que
//     dispara mensagem para PESSOAS REAIS, e e-mail enviado não tem desfazer.
//     As guardas: idempotência por chave de campanha (o cron roda todo dia),
//     opt-out respeitado, números contados na hora do envio e aborto quando não
//     há conteúdo para anunciar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-winback-novidades.js')], { stdio: 'pipe' });
  ok('regressão campanha de recuperação: idempotente + opt-out + números contados na hora');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da campanha de recuperação falhou (verifique lib/trial-emails.js):\n' + out);
}

// ⚠️ Incidente de 19/11/2026: um 503 do Supabase no meio do cron virou payload `{}` na rotina
//     de e-mails, que reenviou campanhas e gravou só o ledger por cima de todo o conteúdo.
//     Leitura do estado global que falha LANÇA; payload sem provas nem diretrizes não grava.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-estado-global-leitura.js')], { stdio: 'pipe' });
  ok('estado global: leitura que falha não vira payload vazio (e-mails, newsletter, Questão do Dia)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do estado global falhou (verifique lib/estado-global.js e quem lê o payload):\n' + out);
}

// 🛰️ Sentry (20/11/2026): erros do site e do app vão ao Sentry SÓ como erro técnico — sem IP,
//     usuário, e-mail, token do login nem dado de paciente. A limpeza é a garantia de LGPD.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-sentry-lgpd.js')], { stdio: 'pipe' });
  ok('Sentry: só o erro técnico sai do aparelho (sem IP, e-mail, token nem dado de paciente)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('teste do Sentry falhou (verifique o bloco 🛰️ SENTRY no <head> do index.html):\n' + out);
}

// ⚠️ Hipogonadismo SBEM/SBU/ABEMSS 2026: dois erros de FATO estavam no bloco que
//     ancora toda a geração de IA ("repetir em 2 dias" e "Ht >54%" como
//     contraindicação), e metade dos geradores clínicos não recebia diretriz
//     nenhuma. Ver cofre/Diretrizes Clínicas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-hipogonadismo-2026.js')], { stdio: 'pipe' });
  ok('regressão hipogonadismo 2026: números do posicionamento + geradores clínicos ancorados');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do hipogonadismo 2026 falhou (verifique CLINICAL_GUIDELINES e groundSys no index.html):\n' + out);
}

// ⚠️ "Alunos com atividade" era ACUMULADO desde sempre e passava por indicador
//     de engajamento — um número que só cresce e nunca cai. Agora o KPI tem
//     janela de 30 dias, com o acumulado como linha de apoio.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ativos-janela.js')], { stdio: 'pipe' });
  ok('regressão ativos: o número grande é o da janela de 30 dias, não o acumulado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de ativos por janela falhou:\n' + out);
}

// ⚠️ Anual x mensal no painel. A distinção vem do `tipo` que o CHECKOUT grava —
//     deduzir por duração faz um mensal renovado 12 vezes virar 'anual'.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ciclo-cobranca.js')], { stdio: 'pipe' });
  ok('regressão ciclo de cobrança: anual x mensal sai do checkout, não de palpite por duração');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do ciclo de cobrança falhou:\n' + out);
}

// ⚠️ Reengajamento do assinante parado 14+ dias. Diferente das campanhas de
//     disparo único, a condição NÃO expira sozinha: sem o cooldown, as mesmas
//     pessoas receberiam o mesmo e-mail todo dia.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-reengajamento.js')], { stdio: 'pipe' });
  ok('regressão reengajamento: cooldown, opt-out, títulos reais do mural e sem repetição');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do reengajamento falhou (verifique lib/trial-emails.js e a RPC endodirect_reengajamento_alvos):\n' + out);
}

// ⚠️ O robô da manhã lê e grava só a parte que interessa, e marca quem recebe ANTES do e-mail. Em 22, 23 e
//     24/12/2026 ele derrubou o banco, e 4 pessoas receberam o mesmo e-mail três dias seguidos.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-robo-da-manha.js')], { stdio: 'pipe' });
  ok('regressão robô da manhã: sem regravar o acervo inteiro, e a marca vem antes do e-mail');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do robô da manhã falhou (lib/estado-global.js, lib/trial-emails.js, supabase/robo-da-manha.sql):\n' + out);
}

// ⚠️ Resumos nunca em branco + logo legível no celular. A tela de Resumos ficava
//     só com o cabeçalho quando a carga falhava (a semente local não tem nenhum
//     capítulo privado), e o erro morria num .catch mudo. O logo azul-marinho
//     era forçado no celular e sumia no tema escuro.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-resumos-e-logo.js')], { stdio: 'pipe' });
  ok('regressão Resumos/logo: falha de carga é visível e retentável; logo segue o tema');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de Resumos/logo falhou (verifique carregarResumos e o bloco .tb-logo do celular):\n' + out);
}

// ⚠️ Diretrizes e Resumos em páginas. A resposta única de endodirect_member_resumos
//     passaria de ~6 MB com as Diretrizes completas, acima do ponto em que deixa
//     de chegar ao celular. Páginas de 20, mesma versão em todas, nada parcial.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-resumos-em-paginas.js')], { stdio: 'pipe' });
  ok('regressão Resumos em páginas: mesma versão, ordem, 3 tentativas, recurso à chamada única');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de Resumos em páginas falhou (verifique carregarResumosPaginas e supabase/resumos-em-paginas.sql):\n' + out);
}

// ⚠️ Andrologia = Endocrinologia Masculina. O Analytics mostrava as duas como
//     linhas separadas (84 questões contra 3). A área NÃO entra na chave de
//     merge de `provas`, então uma aba antiga reescreveria o rótulo de volta.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-area-canonica.js')], { stdio: 'pipe' });
  ok('regressão área canônica: Andrologia não volta a se separar de Endocrinologia Masculina');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da área canônica falhou (verifique canonProvaArea no index.html):\n' + out);
}

// ⚠️ "Apaguei do mural" tem de valer para o ALUNO. O item apagado sumia da tela
//     do professor e continuava publicado: o gatilho do banco restaurava
//     radar_avisos e as RPCs de conteúdo ignoravam radar_hidden. Ficaram 4 itens
//     apagados no ar, entre eles duas notícias falsas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-apagado.js')], { stdio: 'pipe' });
  ok('regressão mural apagado: o cron não mantém nem recolhe o que o professor excluiu');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do mural apagado falhou (verifique lib/radar.js e supabase/mural-apagado-vale-para-o-aluno.sql):\n' + out);
}

// ⚠️ Aula ao vivo. A regra do professor é que a aula é aberta a quem SE CADASTRA
//     (é a porta de entrada) e a gravação é só de assinante. Se o link do stream
//     vazasse para o visitante, a funcionalidade perderia o propósito inteiro —
//     por isso o corte é na RPC, e este teste falha se voltar a ser só de tela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-aula-ao-vivo.js')], { stdio: 'pipe' });
  ok('regressão aula ao vivo: link só para quem tem conta; gravação só p/ assinante; aviso não repete');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da aula ao vivo falhou (verifique supabase/aula-ao-vivo.sql, lib/aovivo.js e aoVivo* no index.html):\n' + out);
}

// ⚠️ TETO do bloco clínico. `api/ai.js` corta o prefixo cacheável num teto fixo e
//     o que se perde é o FIM do bloco — sem erro, sem log, sem nada quebrar na
//     tela: a IA simplesmente passa a gerar sem aquela diretriz. Em 07/08 o núcleo
//     estava a 341 caracteres do corte.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-teto-diretrizes.js')], { stdio: 'pipe' });
  ok('teto do bloco clínico: núcleo dentro do limite + camada profunda por subespecialidade ligada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('teto do bloco clínico falhou (verifique CLINICAL_GUIDELINES, lib/clinical-deep.js e api/ai.js):\n' + out);
}

// ⚠️ TEXTO DE ARTIGO NO REPOSITÓRIO PÚBLICO. Medido em 08/08/2026: 72% de um
//     artigo Elsevier por assinatura estava reconstituível verbatim aqui, somando
//     as citações de um extrato. Cada citação isolada é legítima; a SOMA não era.
//     O extrato passou a guardar offset+hash; este teste impede que o texto volte.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-citacao-nao-publicada.js')], { stdio: 'pipe' });
  ok('citações: extratos versionados guardam referência, não o texto do artigo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('texto literal de artigo prestes a ser publicado:\n' + out);
}

// ⚠️ A peneira de citação truncada reprovava DIRETRIZ BRASILEIRA GRADUADA (21/08/2026).
//     "Classe I / Nível A" fecha a recomendação da SBD, e o "A" final casava com o
//     "a" preposição de CAUDA_RUIM: 8 de 16, 9 de 30 e 5 de 17 citações reprovadas
//     nas três diretrizes SBD 2026, nenhuma truncada de verdade. Este teste trava as
//     duas pontas — grau passa, cauda cortada de verdade continua reprovando.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-cauda-graduacao.js')], { stdio: 'pipe' });
  ok('cauda truncada: grau de diretriz passa, frase cortada de verdade segue reprovando');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('peneira de citação truncada com comportamento errado:\n' + out);
}

// ── POPULAÇÃO na guarda de âncora ambígua: "gravidade" não é "grávida" ───────
// Mesma família de defeito do CAUDA_RUIM acima: um radical curto casando palavra
// que não tem nada a ver. `gravid` marcava como DE RISCO 80 afirmações do acervo
// que falam de GRAVIDADE do quadro, e — pior — NÃO casava "grávida" acentuada,
// deixando passar exatamente o caso que a guarda existe para pegar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-gravidade-nao-e-gestacao.js')], { stdio: 'pipe' });
  ok('âncora ambígua: gravidade do quadro não vira gestante, e grávida acentuada não escapa');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regex de população da confere-ancoragem com comportamento errado:\n' + out);
}

// ── QUEBRA RÍGIDA no markdown do resumo ──────────────────────────────────────
// O professor mandou print (21/08) de "Retinopatia, Neuropatia e Pé Diabético"
// com `**` cru na tela e bullet fora do lugar: o `mdToHtml` lia LINHA A LINHA e
// dava `trim()`, apagando o recuo que marcava a continuação. Medido no acervo:
// 19 capítulos com negrito partido, 334 linhas. Depois da correção, ZERO.
// O mesmo defeito comia o `>` de `>130` (glicemia maior que 130) lendo-o como
// citação — um sinal de maior sumindo de uma regra de dose.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-quebra-rigida-no-resumo.js')], { stdio: 'pipe' });
  ok('quebra rígida no resumo: negrito atravessa a quebra, `>130` não vira citação, e lista/tabela/linha deliberada ficam de pé');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('desdobramento da quebra rígida com comportamento errado:\n' + out);
}

// ── PORTÃO DE ACESSO aos cursos de pacote ────────────────────────────────────
// O portão do Gold era um `if` com o slug no código. Ao criar a "Educação Médica
// Continuada" (24/08) ele passou a ler o `tier` do catálogo — a mesma regra do
// servidor. Isto separa quem pagou de quem não pagou: as duas pontas do erro
// custam caro, então as duas são testadas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-curso-tier-gold.js')], { stdio: 'pipe' });
  ok('curso por tier: Gold entra, standard e degustação não, e a amostra grátis abre só a aula liberada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('portão de acesso aos cursos com comportamento errado:\n' + out);
}

// ⚠️ IMPORTAR PDF. Em 25/08/2026 o professor gravou a tela importando a diretriz
// SBD 2026 de DM2 e recebendo "PDF muito grande para leitura por imagem". O
// tamanho era consequência: a extração de texto tinha falhado antes, e o `catch`
// que a precedia apagava a causa. Pior, PDF digitalizado é grande PORQUE é
// imagem — o único caso que precisava do fallback era exatamente o que ele
// recusava. Agora as páginas são renderizadas no navegador; este teste guarda a
// decisão, o orçamento de corpo e a honestidade da mensagem.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-import-pdf-digitalizado.js')], { stdio: 'pipe' });
  ok('importar PDF: digitalizado grande vai pelas páginas renderizadas e o erro diz a causa real');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('importador de PDF das diretrizes com comportamento errado:\n' + out);
}

// ⚠️ A BASE PUBLICADA NÃO PODE REPRODUZIR A FONTE (29/08/2026). As citações já
// viajavam protegidas (offset+hash), mas a `afirmacao` vai INTEIRA para o
// clinical-deep-data.js, que é versionado e servido. Ao assimilar uma apostila
// cujo autor escreve "NÃO AUTORIZO A REPLICAÇÃO", a varredura achou SEIS trechos
// em que a minha paráfrase reproduzia a frase dele — reescrever devagar uma frase
// boa devolve a frase boa. Fato pode coincidir; a frase que o organiza, não.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-nao-reproduz-fonte.js')], { stdio: 'pipe' });
  ok('base publicada não reproduz período do texto-fonte (pula, dizendo, se os textos não estiverem no clone)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('a base clínica publicada reproduz texto da fonte:\n' + out);
}

// ⚠️ PUSH A PARTIR DO CARD (28/08/2026). O professor pediu para disparar no push
// a aprovação do Mounjaro, e o caminho não existia: o push só saía ao PUBLICAR um
// aviso MANUAL. Notificar sobre notícia do radar exigiria convertê-la em aviso —
// e a conversão apaga `sourceId`, `breaking` e `auto`, quebrando a dedup da
// captação seguinte. O botão lê o card e não o altera; e confirma antes, porque
// vai para todos os aparelhos e não tem desfazer.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-push-do-mural.js')], { stdio: 'pipe' });
  ok('push do mural: botão em todo card, confirma com o texto à vista e não escreve no item');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('botão de notificar do mural com comportamento errado:\n' + out);
}

// ⚠️ FEED OFICIAL MUDO (28/08/2026). O professor mostrou a aprovação
// cardiovascular do Mounjaro e disse "não pegou essa info no mural". O defeito
// não era o filtro — era o silêncio: `fetchFeed` nunca lança (para não derrubar
// o radar) e também não avisa. Medido: ZERO item da Lilly em 1.019 do acervo,
// com o feed oficial na lista desde sempre. Fail-safe é para não derrubar, não
// para não contar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-radar-feed-mudo.js')], { stdio: 'pipe' });
  ok('radar: a notícia atravessa o pipeline e feed oficial mudo vira alerta');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('radar de notícias com comportamento errado:\n' + out);
}

// ⚠️ ANVISA SEM FEED PRÓPRIO (04/11/2026). "Anvisa aprova primeiro medicamento de
// GLP-1 oral para obesidade" não entrou no mural: o gov.br virou página React sem
// RSS (404 desde 10/10). A ANVISA chega por três buscas presas à allowlist, e o
// título da busca (com o sufixo do veículo) é comparado com o do mural, para que a
// notícia lançada à mão pelo professor não volte como card repetido.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-radar-anvisa.js')], { stdio: 'pipe' });
  ok('radar: ANVISA por buscas presas à allowlist, uma vez só, e sem repetir o card lançado à mão');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('radar da ANVISA com comportamento errado:\n' + out);
}

// LEMBRETE DA ENQUETE EMC (04/11/2026). "Acho que vale a pena uma nova cobrança" —
// e quem já respondeu "não precisa responder novamente". Lista decidida no banco
// (RPC só do service_role), uma vez por campanha (ledger protegido pelo gatilho).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-enquete-lembrete.js')], { stdio: 'pipe' });
  ok('lembrete da enquete: só pendentes Gold, só na janela da campanha, uma vez, com descadastro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('lembrete da enquete com comportamento errado:\n' + out);
}

// ⚠️ META DE LDL NO PREVENT (27/08/2026). A Diretriz Brasileira de Dislipidemias
// 2025 elege o PREVENT como ferramenta preferencial, então a meta entra na tela
// do escore. A armadilha: o escore dá o PISO da categoria, não a categoria —
// diabetes, LDL-c e agravantes SOBEM de faixa e nada desce. Escore de 2% com
// LDL-c 195 é ALTO risco, e ler só a faixa entregaria meta < 115 a quem precisa
// de < 70. Este teste guarda a escada, os números da tabela e a fiação.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-meta-ldl-prevent.js')], { stdio: 'pipe' });
  ok('meta de LDL no PREVENT: faixa sobe por diabetes/LDL-c, metas da tabela da SBC e gatilho de 30 mg/dL');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('meta de LDL-c da calculadora PREVENT com comportamento errado:\n' + out);
}

// 17c-undecies-e. CONDUTA TERAPÊUTICA NO PREVENT (14/10/2026). Pedido do
//      professor: "insira também a conduta terapêutica (dose de estatina,
//      ezetimiba, etc)". Esquema inicial por categoria pela tabela de
//      recomendações da SBC 2025, coluna TERAPIA INICIAL no quadro, redução
//      que falta mapeada pelas reduções médias da diretriz (e somando fármaco
//      em quem já usa estatina), e a tabela de doses.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-conduta-lipidica.js')], { stdio: 'pipe' });
  ok('conduta lipídica no PREVENT: esquema por categoria, redução que falta → esquema, doses e posologia');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da conduta lipídica falhou:\n' + out);
}

// 17c-undecies-l. RISCO CV E METAS — SBC 2025 (24/10/2026). Pedido do professor:
//      calculadora de risco cardiovascular pela Diretriz Brasileira de
//      Dislipidemias 2025, com o motivo da categoria. Um motor só
//      (`sbcEstratifica`) para ela e para o bloco de metas do PREVENT; o PREVENT
//      com DAC e AVC e a errata de 14/10/2026 nos modelos com HbA1c, conferido
//      contra a Tabela S12 e o preventr 0.12.1 (±0,05 p.p.); os casos-ouro F1–F27;
//      "não sei" que nunca rebaixa a categoria; alvo de LDL-c com meta e redução
//      mínima juntas; estratégias da Figura 7.2; cartões com fonte.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-risco-cv-sbc.js')], { stdio: 'pipe' });
  ok('risco CV SBC 2025: motor único nos casos-ouro, PREVENT com DAC/AVC e errata, metas, estratégias e cartões');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da calculadora de risco CV (SBC 2025) falhou:\n' + out);
}

// 17c-undecies-n. SEMAGLUTIDA EM CLIQUES (02/11/2026). Pedido do professor. Canetas da bula
//      brasileira do Wegovy e do RCM do Ozempic; cliques pelo VOLUME da dose da bula (0,37/0,74/
//      0,75 mL; depois 37/74 cliques), seletor que para na dose marcada, rendimento das 4 doses,
//      outra caneta e tabela imprimível. Sem quadro de aviso e sem campo de cliques (pedidos do
//      professor); a ressalva de estimativa fica na nota.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-calc-cliques.js')], { stdio: 'pipe' });
  ok('semaglutida em cliques: canetas da bula, 37/74 cliques, máximo por caneta, outra caneta, tabela imprimível, sem aviso nem campo de cliques');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da calculadora de cliques da semaglutida falhou:\n' + out);
}

// 17c-undecies-o. VIDEOAULAS NOS RESUMOS (02/11/2026). Pedido do professor: botão "Videoaulas" ao
//      lado de "Mapas mentais", com vídeos curtos (até 30 min desde 12/11/2026; antes 15). Campo `videos` do item; para o aluno
//      a aba só aparece nos capítulos dos Resumos que têm vídeo; no painel, em todos, com upload
//      retomável (resumos/videos) ou link (Bunny .m3u8, YouTube, Vimeo).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-videoaulas.js')], { stdio: 'pipe' });
  ok('videoaulas: player (Storage, HLS, YouTube, Vimeo) com escape, aba só com vídeo para o aluno, editor no painel, upload retomável e confirmação acima de 30 min');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das videoaulas falhou:\n' + out);
}

// 17c-undecies-p. VIDEOAULAS NA DEGUSTAÇÃO (07/11/2026). Pedido do professor: o Gold vê todas; a
//      degustação, UMA por subespecialidade, escolhida no painel (🎁 Liberar na degustação). O
//      servidor só entrega à degustação o vídeo liberado (supabase/videoaulas-degustacao.sql).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-videoaulas-degustacao.js')], { stdio: 'pipe' });
  ok('videoaulas na degustação: só o vídeo liberado, um por subespecialidade, item só de vídeo fora da lista de capítulos, painel desmarca o anterior da área, .sql sem conteúdo no item só de vídeo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das videoaulas na degustação falhou:\n' + out);
}

// 17c-undecies-p2. LAYOUT DA ABA VIDEOAULAS NO PAINEL (01/12/2026). Pedido do professor, com o
//      print da aba aberta: "Deixar esse layout mais moderno, bonito. E eficaz." O redesenho de
//      admRefVideoHTML é só marcação e CSS — e é aí que mora o defeito silencioso: o botão
//      continua na tela e para de funcionar porque o atributo que bindAdmSec lê mudou de nome,
//      de formato de índice ou saiu do elemento certo. Esta guarda prende cada data-advid-*,
//      cada id, a barra do envio no formato que o JS espera, os dois estados (vazio e com
//      vídeos) e cor só por variável do tema (tem de servir ao tema claro e ao escuro).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-videoaulas-painel.js')], { stdio: 'pipe' });
  ok('aba Videoaulas do painel: data-advid-* e ids intactos, barra do envio no formato do JS, estado vazio como área de envio, cartão compacto e cor só por variável do tema');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do layout da aba Videoaulas no painel falhou:\n' + out);
}

// 17c-undecies-q. AULA NOVA DA EDUCAÇÃO MÉDICA CONTINUADA → CELULAR (07/11/2026). Pedido do
//      professor: "Quando tiver uma aula nova de educação médica continuada, avisar os alunos
//      como post de notificação no celular." Mesmo canal dos avisos do mural, depois do save.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-emc-aula-push.js')], { stdio: 'pipe' });
  ok('aula nova da EMC: notificação no celular depois do save, só aula nova da EMC com a caixa marcada, botão de reenvio e link que abre o curso na aula');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do aviso de aula nova da EMC falhou:\n' + out);
}

// 17c-undecies-r. RESUMO AUTOMÁTICO DA AULA DA EMC (07/11/2026). Pedido do professor: "Sempre que
//      for inserida uma nova aula no curso de Educação Médica Continuada, já introduz
//      automaticamente um resumo conforme modelo aula anterior". Modelo = 1ª aula; base =
//      transcrição do Bunny ou título/descrição/capítulos; grounding do PubMed; número só com fonte.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-emc-resumo-auto.js')], { stdio: 'pipe' });
  ok('resumo automático da EMC: modelo da 1ª aula, transcrição do Bunny quando houver, PubMed, formato conferido, nunca sobrescreve, refazer seguro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do resumo automático da EMC falhou:\n' + out);
}

// 17c-undecies-z. ENTRAR COM A APPLE NO APP DO IPHONE (10/11/2026). Exigido pela diretriz 4.8
//      (o app oferece Google). Nativo: plugin Swift do próprio app → identityToken → Supabase
//      signInWithIdToken com nonce. Só aparece no iPhone; nomes JS/Swift, registro do plugin e
//      entitlement conferidos.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-login-apple-app-ios.js')], { stdio: 'pipe' });
  ok('Entrar com a Apple no app do iPhone: só no iPhone, nonce certo, plugin registrado, entitlement no projeto');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Entrar com a Apple (index.html, app-ios/ios/App) falhou:\n' + out);
}

// 17c-undecies-y. APP DO IPHONE PELO GITHUB ACTIONS (10/11/2026). O Mac do professor (Intel,
//      2019) não roda o Xcode 26; ele escolheu compilar e enviar ao TestFlight num Mac do GitHub.
//      Repositório e logs são públicos: só disparo manual, actions oficiais fixadas por commit,
//      segredos só no modo testflight e a chave .p8 apagada no fim.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-workflow.js')], { stdio: 'pipe' });
  ok('app iOS pelo GitHub Actions: só manual, actions fixadas, segredos só no envio, esquema compartilhado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da rotina do app iOS (.github/workflows/app-ios.yml) falhou:\n' + out);
}

// 17c-undecies-aa. ÁREA SEGURA DO IPHONE NO APP (11/11/2026). No 1º teste pelo TestFlight o ☰
//      do painel ficava atrás do relógio do iPhone e não respondia ao toque. As barras do topo,
//      as laterais e a Questão do Dia descem pelo recuo; uma faixa escura pinta o fundo do relógio.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-area-segura.js')], { stdio: 'pipe' });
  ok('área segura do iPhone: barras do topo e laterais abaixo do relógio, faixa escura, relógio claro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da área segura do iPhone (index.html, app-ios) falhou:\n' + out);
}

// 17c-undecies-ab. APP DO IPHONE PARA A REVISÃO DA APPLE (11/11/2026). Diretriz 1.4.2: as
//      três calculadoras de dose (semaglutida em cliques, LT4 por peso, corticoides) somem só
//      no app do iPhone. Diretriz 5.1.2(i): aviso de consentimento antes da 1ª chamada de IA,
//      só no app do iPhone; nada sai antes do "Concordo".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-revisao-apple.js')], { stdio: 'pipe' });
  ok('app do iPhone para a revisão da Apple: sem calculadora de dose e com consentimento antes da IA');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do app do iPhone para a revisão da Apple (index.html) falhou:\n' + out);
}

// 17c-undecies-ac. REVOGAÇÃO NA APPLE AO EXCLUIR A CONTA (11/11/2026). A App Store exige revogar,
//      pela API da Apple, o acesso de quem entrou com a Apple e excluiu a conta. O app do iPhone
//      manda um código novo da folha da Apple; o servidor troca e revoga na hora, sem guardar
//      token, conferindo que o código é da Apple desta conta. Falha da Apple não trava a exclusão.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-apple-revogar.js')], { stdio: 'pipe' });
  ok('revogação na Apple ao excluir a conta: client_secret ES256, conta conferida, exclusão nunca travada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da revogação na Apple (lib/apple-revogar.js, lib/excluir-conta.js, index.html) falhou:\n' + out);
}

// 17c-undecies-ad. FILTROS EM CAIXA (11/11/2026, pedido do professor). Calculadoras, Flashcards
//      e Mapas Mentais (aluno e professor) trocaram a fileira de botões de filtro por uma caixa
//      de seleção com rótulo; um ouvinte de 'change' trata as cinco.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-filtro-caixa.js')], { stdio: 'pipe' });
  ok('filtros em caixa: Calculadoras, Flashcards e Mapas Mentais sem fileira de botões');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos filtros em caixa (index.html) falhou:\n' + out);
}

// 17c-undecies-ae. AVANÇAR/VOLTAR DESLIZANDO (11/11/2026, pedido do professor com vídeo).
//      Simulado, Flashcards (estudo e Diretrizes), Caderno de erros e as abas do Banco e da
//      Prescrição: o conteúdo sai para um lado e o novo entra pelo outro; respeita "reduzir
//      movimento"; a cópia que sai é inerte, sem id/name, e nunca sobra na tela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-deslizar.js')], { stdio: 'pipe' });
  ok('avançar/voltar deslizando: direção certa, sem sobra, respeita reduzir movimento');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do avançar/voltar deslizando (index.html) falhou:\n' + out);
}

// 17c-undecies-af. OSCE: ALTERNATIVAS E LEITOR (11/11/2026). Medido no estudo do OSCE em duas
//      partes (fechado sem merge; o professor manteve a chamada única, pelo rigor): a correta
//      era a mais longa em 39/40 passos (regra nova no pedido) e 3/20 respostas fechavam mal
//      as alternativas, o que fazia o gerador pedir tudo de novo (parseJ agora acerta).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-osce-alternativas.js')], { stdio: 'pipe' });
  ok('OSCE: chamada única, alternativas sem pista de tamanho, leitor que acerta a pontuação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do OSCE (alternativas/leitor) falhou:\n' + out);
}

// 17c-undecies-ah. SESSÃO: 12 HORAS SEM USO (12/11/2026; 6 h em 11/11, antes 30 min). Pedido do
//      professor; depois abre a janela "Deseja permanecer conectado?".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-sessao-inativa.js')], { stdio: 'pipe' });
  ok('sessão: 12 h sem uso e então a janela "Permanecer conectado"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da sessão por inatividade falhou:\n' + out);
}

// 17c-undecies-ao. QUESTÃO DO DIA → BANCO DE QUESTÕES (13/11/2026). Pedido do professor: as
//      questões do dia, ao serem postadas, entram sozinhas no Banco (e as já postadas também).
//      A regra mora no painel (botão "Postada") e no robô das 10h (lib/instagram.js): cópias
//      idênticas, sem duplicar, sem TEEM, reaberta sai, apagada pelo professor não volta.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-no-banco.js')], { stdio: 'pipe' });
  ok('questão do dia no banco: postou, entrou (painel e robô, mesma regra); sem duplicar; filtro oferece a área');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da questão do dia no banco falhou:\n' + out);
}

// 17c-undecies-az. APP DO IPHONE 1.2 (16/11/2026). Professor: "Pode fazer". Face ID (porta antes da
//      sessão guardada; "Sair" trava em vez de encerrar), links do site que abrem no app (AASA só na
//      página principal, sem /#planos), pedido de avaliação com regras, Google na folha da Apple.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-12.js')], { stdio: 'pipe' });
  ok('app do iPhone 1.2: Face ID, links que abrem no app, avaliação e Google na folha da Apple');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do app do iPhone 1.2 falhou:\n' + out);
}

// 17c-undecies-ba. TELA PELA METADE DEPOIS DE ENTRAR NO IPHONE (16/11/2026). Professor, com print: saiu de
//      uma conta e entrou noutra; o topo do painel ficou em branco até fechar e abrir o app. startApp volta
//      ao topo e redesenha a tela (no quadro seguinte e depois do zoom); a sombra do menu fechado não vaza.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-tela-apos-login.js')], { stdio: 'pipe' });
  ok('tela depois de entrar no iPhone: topo e redesenho; sombra do menu fechado fora da tela');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da tela depois de entrar no iPhone falhou:\n' + out);
}

// 17c-undecies-bb. IMAGEM DOS STORIES NO APP DO IPHONE (16/11/2026). Professor: "Quando eu clico em imagem,
//      não está aparecendo a imagem para conseguir anexar nos stories do Instagram." O WKWebView ignora
//      <a download>; no app a arte abre numa tela com "📤 Compartilhar" (folha do iPhone, só no toque) e a
//      dica de tocar e segurar; o site baixa como sempre. Info.plist ganha a permissão de salvar na galeria.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ig-imagem-no-app.js')], { stdio: 'pipe' });
  ok('imagem dos Stories no app: tela com Compartilhar; site baixa; permissão da galeria');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da imagem dos Stories no app falhou:\n' + out);
}

// 17c-undecies-bc. STORY DA QUESTÃO DO DIA NO METRICOOL (16/11/2026). Professor: mandar a questão do dia
//      "diretamente para o Metricool, para ele postar diariamente nos stories" (automático, 18h, sem
//      sticker). O painel guarda a arte das próximas 30 da fila no bucket (hash igual ao do servidor); o
//      robô agenda o story da questão do dia uma vez, só com arte certa, com a chave e a partir de 18/11.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-stories-metricool.js')], { stdio: 'pipe' });
  ok('stories no Metricool: arte no bucket, agendamento único às 18h, marca preservada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos stories no Metricool falhou:\n' + out);
}

// 17c-undecies-bd. PERFIL DO ALUNO SEM BURACO E "ASSINATURA E CONTA" NUM CARTÃO SÓ (16/11/2026). Professor: "Ficou
//      um buraco... Não dá para condensar os dois numa coisa só?". Sem blocos .pc soltos no alto, sem "Seu plano"
//      duplicado; cancelar assinatura e "Excluir minha conta" (à vista, exigência das lojas) no mesmo cartão.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-perfil-aluno-conta.js')], { stdio: 'pipe' });
  ok('perfil do aluno: sem buraco; assinatura e exclusão da conta num cartão, exclusão à vista');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do perfil do aluno falhou:\n' + out);
}

// 17c-undecies-be. DASHBOARD COMPACTO NO CELULAR (proposta 1 da revisão de formatação, "Pode ser", 16/11/2026):
//      acervo em 2×3, trio Flashcards/Revisar/Mapas numa linha, Cronograma/Revisão/Notas num cartão.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-dash-compacto.js')], { stdio: 'pipe' });
  ok('dashboard compacto: acervo 2×3, trio numa linha, atalhos num cartão');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do dashboard compacto falhou:\n' + out);
}

// 17c-undecies-bf. LISTAS POR SUBESPECIALIDADE COMPACTAS (proposta 2 da revisão de formatação, 16/11/2026): em
//      linha no celular, mesma ordem em todas as abas, sem área vazia e sem o "1 capítulo" repetido.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-listas-subesp.js')], { stdio: 'pipe' });
  ok('listas por subespecialidade: em linha, mesma ordem, sem área vazia nem contagem repetida');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das listas por subespecialidade falhou:\n' + out);
}

// 17c-undecies-bg. MURAL DE ARTIGOS NO CELULAR (proposta 3 da revisão de formatação, 17/11/2026): título à
//      esquerda, filtros atrás de "Filtros" e texto longo com "Ler mais". No computador, como antes.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-celular.js')], { stdio: 'pipe' });
  ok('Mural no celular: título à esquerda, filtros recolhidos, "Ler mais" no texto longo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Mural no celular falhou:\n' + out);
}

// 17c-undecies-bh. NOTAS NO CELULAR (proposta 4 da revisão de formatação, 17/11/2026): uma coluna; a nota abre em
//      tela própria com "← Notas" (salva o que mudou antes de voltar). No computador, as duas colunas de sempre.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-notas-celular.js')], { stdio: 'pipe' });
  ok('Notas no celular: uma coluna, nota em tela própria, voltar salva o que mudou');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das Notas no celular falhou:\n' + out);
}

// 17c-undecies-bi. PAGINAÇÃO 10/30/50 EM PODCASTS E REVISÃO (proposta 5 da revisão de formatação, 17/11/2026):
//      mesmas opções e navegação da Questão do Dia; escolha guardada no aparelho; filtro volta à página 1.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-paginacao-listas.js')], { stdio: 'pipe' });
  ok('paginação de Podcasts e Revisão: 10/30/50, filtro volta à página 1, nada some na emenda');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da paginação de Podcasts e Revisão falhou:\n' + out);
}

// 17c-undecies-bj. DESEMPENHO NO APP DO IPHONE (17/11/2026; professor: "depois de uns 2, 3, 4 segundos aparece o
//      restante"): questões e Resumos fora do localStorage (cota de 5 MB do WebKit), Mural ordena sem recalcular o
//      tipo no comparador, Mural e Podcasts escondidos não redesenham na carga. O save do professor sem mudança
//      global (impressão digital) está em test-save-painel.js.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-desempenho-app.js')], { stdio: 'pipe' });
  ok('desempenho do app: conteúdo grande fora do localStorage, Mural sem recálculo, telas escondidas sem redesenho');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do desempenho do app falhou:\n' + out);
}

// 17c-undecies-bk. PROPOSTAS 11, 12 E 17 DA REVISÃO DE FORMATAÇÃO (17/11/2026): Podcasts compactos no celular,
//      "quando revisar" em palavras na Revisão e no Caderno de erros, textos do Banco e dos novos.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcasts-revisao-textos.js')], { stdio: 'pipe' });
  ok('Podcasts compactos, Revisão sem jargão e textos do Banco/novos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de Podcasts/Revisão/textos falhou:\n' + out);
}

// 17c-undecies-bl. PROPOSTAS 13, 14 E 16 DA REVISÃO DE FORMATAÇÃO (17/11/2026): Chat com a caixa embaixo no
//      celular, escolhas em botões grandes (44 px), Feedback fora do topo (menu lateral e Perfil).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-chat-escolhas-feedback.js')], { stdio: 'pipe' });
  ok('Chat com a caixa embaixo, escolhas em botões grandes, Feedback no menu e no Perfil');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de Chat/escolhas/Feedback falhou:\n' + out);
}

// 17c-undecies-bl3. FOLGA NO VENCIMENTO DO MENSAL E CONFERÊNCIA DIÁRIA COM O PAGAR.ME (17/12/2026; professor: "Pode
//      fazer a folga e resolver isso automaticamente"). Renovação paga com webhook perdido é religada pelo cron;
//      cobrança recusada ou assinatura cancelada não.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-assinatura-folga.js')], { stdio: 'pipe' });
  ok('Folga do mensal e conferência diária das assinaturas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da folga/conferência das assinaturas falhou:\n' + out);
}

// 17c-undecies-bl2. HISTÓRICO DO CHAT (17/12/2026; professor: "Deixar a opção do histórico"). Conversas só no
//      aparelho, por conta; reabrir, continuar, apagar; a resposta entra na conversa certa mesmo trocando no meio.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-chat-historico.js')], { stdio: 'pipe' });
  ok('Histórico do chat (no aparelho, por conta)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do histórico do chat falhou:\n' + out);
}

// 17c-undecies-bm. PROPOSTAS 6, 8 E 15 DA REVISÃO DE FORMATAÇÃO (17/11/2026): Questão do Dia do aluno no formato
//      do professor, contadores numa linha no celular, Calculadoras compactas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-contadores-calc-qotd.js')], { stdio: 'pipe' });
  ok('contadores numa linha, Calculadoras compactas, Questão do Dia do aluno no formato novo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de contadores/Calculadoras/Questão do Dia falhou:\n' + out);
}

// 17c-undecies-bn. PROPOSTAS 9 E 10 DA REVISÃO DE FORMATAÇÃO + PEDIDO PONTUAL DE FEEDBACK (17/11/2026): abas e
//      capas do painel do professor no celular, títulos alinhados, "Endocrinologia do Esporte" na tela (valor
//      guardado igual), "Este simulado ajudou? 👍 👎" no fim do simulado (1×/7 dias, pelo Suporte).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-prof-acertos-feedback.js')], { stdio: 'pipe' });
  ok('painel do professor no celular, acertos finos e feedback pontual no fim do simulado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do painel do professor/acertos/feedback pontual falhou:\n' + out);
}

// 17c-undecies-bo. TEXTO SEMPRE JUSTIFICADO NOS RESUMOS, DIRETRIZES E MURAL (17/11/2026): parágrafos, itens de
//      lista e faixas da ficha do artigo, em toda largura; títulos e tabelas à esquerda.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-texto-justificado.js')], { stdio: 'pipe' });
  ok('texto justificado nos Resumos, Diretrizes e Mural');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do texto justificado falhou:\n' + out);
}

// 17c-undecies-bp. ESTUDOS-CHAVE NO CAPÍTULO E REVISÃO RÁPIDA (17/11/2026): bloco de estudos canônicos no fim de
//      cada capítulo dos Resumos (tabela ESTUDOS_CHAVE + campo `capitulos`), volta ao capítulo, capítulos
//      relacionados na ficha do artigo e cartões com os pontos-chave de cada estudo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-estudos-chave.js')], { stdio: 'pipe' });
  ok('estudos-chave no capítulo e revisão rápida dos estudos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos estudos-chave/revisão rápida falhou:\n' + out);
}

// 17c-undecies-bq. CONTINUAR DE ONDE PAROU E GRIFOS (17/11/2026): último capítulo e posição (cartão no Dashboard),
//      trechos grifados com nota nos Resumos (reencontrados pelo texto), reunidos na aba Notas; pessoais e sincronizados.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-leitura-grifos.js')], { stdio: 'pipe' });
  ok('continuar de onde parou e grifos nos Resumos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de continuar de onde parou/grifos falhou:\n' + out);
}

// 17c-undecies-br. BUSCA ÚNICA (17/11/2026): botão 🔍 no topo; procura em capítulos, artigos, Diretrizes,
//      flashcards e questões, sem acento e sem rascunho; abre no ponto do termo; questão e flashcard abrem ali.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-busca-unica.js')], { stdio: 'pipe' });
  ok('busca única em todo o conteúdo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da busca única falhou:\n' + out);
}

// 17c-undecies-bs. RESUMOS SEM INTERNET (17/11/2026): baixar a área (texto + figuras no IndexedDB), ler sem
//      rede (inclusive com o token vencido), "Sair" apaga; app do iPhone 1.3: plugin Filesystem, manifesto
//      de privacidade e a tela "Sem conexão" (erro.html) lendo Caches/offline.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-offline-resumos.js')], { stdio: 'pipe' });
  ok('Resumos sem internet (site e app 1.3)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos Resumos sem internet falhou:\n' + out);
}

// 17c-undecies-bt. MARCA D'ÁGUA DO ALUNO (17/11/2026). Nome e e-mail do aluno sobre os Resumos, a figura
//      ampliada e todo vídeo (num canto, trocando a cada 60 s sem deslizar), para que um print ou gravação
//      repassada mostre de quem é. Tela cheia do vídeo é a do quadro (com a marca).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-marca-dagua.js')], { stdio: 'pipe' });
  ok("Marca d'água do aluno (Resumos, figura ampliada e vídeos)");
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail("regressão da marca d'água do aluno falhou:\n" + out);
}

// 17c-undecies-bu. APARELHOS CADASTRADOS (18/11/2026). Contra conta compartilhada em revezamento: até 2
//      aparelhos cadastrados; o 3º não entra (o aluno remove um, até 2 trocas a cada 30 dias); painel de
//      contas suspeitas para o professor. Regras em supabase/aparelhos-cadastrados.sql.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-aparelhos-cadastrados.js')], { stdio: 'pipe' });
  ok('Aparelhos cadastrados (2 por conta, troca até 2/mês, painel de contas suspeitas)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos aparelhos cadastrados falhou:\n' + out);
}

// 17c-undecies-bv. USO DAS FERRAMENTAS (18/11/2026). Cada tela, aba de capítulo, vídeo e busca contam no
//      servidor (1 a cada 10 min por item); o professor vê em Analytics. supabase/uso-ferramentas.sql.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-uso-ferramentas.js')], { stdio: 'pipe' });
  ok('Uso das ferramentas (contagem por tela e Analytics)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do uso das ferramentas falhou:\n' + out);
}

// 17c-undecies-bw. DESTAQUES NEJM E LANCET NO DASHBOARD (18/11/2026). Os 5 artigos mais recentes do Mural
//      vindos do NEJM e do Lancet; tocar abre o artigo no Mural já filtrado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-destaques-nejm-lancet.js')], { stdio: 'pipe' });
  ok('Destaques NEJM e Lancet no Dashboard');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos destaques NEJM e Lancet falhou:\n' + out);
}

// 17c-undecies-bx. TRAJETÓRIA DO PESO NO TRATAMENTO (18/11/2026). Calculadora de Obesidade: pesos (data e kg),
//      altura e medicações com dose e período; curva de peso/IMC/% com uma faixa por medicação, perda desde o
//      início de cada uma, resposta aos 3 meses (≥ 5%), menor peso e reganho. Dados só no aparelho, por conta.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-trajetoria-peso.js')], { stdio: 'pipe' });
  ok('Trajetória do peso no tratamento (calculadora)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da calculadora de trajetória do peso falhou:\n' + out);
}

// 17c-undecies-ay. NOTIFICAÇÕES NATIVAS NO APP DO IPHONE, VERSÃO 1.1 (16/11/2026). O WKWebView não tem
//      web push: o app 1.1 traz o plugin PushNotifications; os mesmos botões do site gravam o token
//      como "apns:<token>" em endodirect_push_subs, e lib/push.js manda esses pela Apple (HTTP/2,
//      JWT ES256 da chave "Endodirect Push"). Tokens mortos saem; o toque só abre o próprio site.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-push-apns.js')], { stdio: 'pipe', timeout: 120000 });
  ok('notificações nativas do app do iPhone: token "apns:" gravado pelo app, enviado pela Apple, mortos removidos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das notificações nativas do app do iPhone falhou:\n' + out);
}

// 17c-undecies-ax. TECLADO NUMÉRICO NA CALCULADORA DA MAYO, NO APP DO IPHONE (16/11/2026). Professor:
//      "Deixar teclado numérico". O site dos autores (outro domínio, num quadro) usa type="number" sem
//      inputmode; o app injeta um script em todos os quadros, só nesse site: inteiros com teclado de
//      algarismos, peso e altura com teclado decimal e a vírgula virando ponto antes de o site ler.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-teclado-calculadora.js')], { stdio: 'pipe' });
  ok('teclado numérico da calculadora no app do iPhone: só no site da Mayo, vírgula vira ponto, estilo mantido');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do teclado numérico da calculadora no app do iPhone falhou:\n' + out);
}

// 17c-undecies-aw. RADAR: O MESMO ARTIGO PELO PUBMED E PELO RSS DA REVISTA (16/11/2026). O
//      REDEFINE 9 entrou duas vezes no mural (PubMed às 10h31, RSS da Lancet D&E às 20h24): a
//      dedup entre rodadas usava o título exato, e os títulos diferem num travessão e no ponto.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-radar-dedup-titulo.js')], { stdio: 'pipe' });
  ok('radar: o mesmo artigo pelo PubMed e pelo RSS da revista não entra duas vezes (título normalizado)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da dedup por título do radar falhou:\n' + out);
}

// 17c-undecies-aw2. RADAR: O ARTIGO JÁ OCULTADO QUE VOLTA PELA OUTRA PORTA (25/12/2026). O ocultado sai de radar_avisos, e a
//      dedup do servidor não o vê: a versão da revista chegava dias depois como nova.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-radar-gemeo.js')], { stdio: 'pipe' });
  ok('radar: o artigo já no Mural ou já ocultado não volta pela revista nem pelo PubMed (gêmeo por título)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do artigo repetido no radar falhou:\n' + out);
}

// 17c-undecies-aw3. MURAL: O MESMO ARTIGO DUAS VEZES NA TELA (25/12/2026). 81 artigos de 28/09 a 11/11 tinham a cópia do PubMed e a
//      da revista; o site comparava o título com a pontuação.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-repetido.js')], { stdio: 'pipe' });
  ok('Mural: o mesmo artigo pelo PubMed e pela revista aparece uma vez só');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do artigo repetido no Mural falhou:\n' + out);
}

// 17c-undecies-av. MAPAS MENTAIS DO PAINEL DO PROFESSOR NO MODO DO ALUNO (16/11/2026). Professor:
//      "Deixar de modo semelhante ao painel do aluno, com o botão de editar e em cima do card, abrir
//      apenas quando clicar em cima" e as Diretrizes "com a mesma configuração" da ferramenta.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-painel-professor.js')], { stdio: 'pipe' });
  ok('mapas do painel do professor: modo do aluno, Editar em cima, Diretrizes e Resumos no mesmo visualizador');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos mapas do painel do professor falhou:\n' + out);
}

// 17c-undecies-au. CALCULADORA DE REGANHO PÓS-GLP-1 (MAYO CLINIC), PILOTO SÓ PARA PROFESSORES
//      (15/11/2026). Professor: "Vamos fazer uma versão piloto dessa calculadora, apenas para os
//      professores". Cartão externo (modelo ainda não publicado), escondido de quem não é admin.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-calc-reganho-glp1.js')], { stdio: 'pipe' });
  ok('calculadora de reganho pós-GLP-1: ferramenta dos autores dentro do cartão, guia em português, alunos no site e no app do iPhone');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da calculadora de reganho pós-GLP-1 falhou:\n' + out);
}

// 17c-undecies-at. MURAL: RESUMO DO RADAR CORTADO VIRAVA CARD GENÉRICO (15/11/2026). Print do
//      professor (REDEFINE 9): "Ficou muito genérico esse post aqui do mural". Com o Sonnet 5.5 o
//      JSON passava dos 700 tokens e chegava cortado; o radar publicava o texto de reserva.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-radar-resumo-cortado.js')], { stdio: 'pipe' });
  ok('radar: resumo cortado/recusado não vira card genérico (tenta na rodada seguinte), folga de saída e motivo no log');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do resumo cortado do radar falhou:\n' + out);
}

// 17c-undecies-as. IPHONE: ZOOM PRESO DEPOIS DO LOGIN (14/11/2026). Print do professor no app de
//      testes: tela ampliada e cortada logo após entrar; fechar e abrir normalizava. Login a 16 px
//      e zoom desfeito ao sair do campo e ao entrar no app, sem travar a pinça das figuras.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ios-zoom-login.js')], { stdio: 'pipe' });
  ok('iPhone: login a 16 px e o zoom de digitação desfeito ao sair do campo e ao entrar no app');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do zoom do iPhone falhou:\n' + out);
}

// 17c-undecies-ar. MAPA MENTAL DO CAPÍTULO = VISUALIZADOR DA FERRAMENTA (14/11/2026). Print do
//      professor (Resumos › Diagnóstico e Classificação do Diabetes): "Deixe no mesmo formato da
//      ferramenta dos mapas mentais que você já consertou e ficou muito bom."
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-capitulo.js')], { stdio: 'pipe' });
  ok('mapa mental do capítulo: abre no visualizador da ferramenta e o Voltar devolve ao capítulo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do mapa mental do capítulo falhou:\n' + out);
}

// 17c-undecies-aq. QUESTÃO DO DIA SÓ NO DASHBOARD (14/11/2026). Print do professor com a
//      janela aberta sobre o Mural de artigos: "Deixa ela somente no dashboard [...] Não é
//      para aparecer no mural de artigos." Roda a linha real de goPanel com DOM falso.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-so-no-dashboard.js')], { stdio: 'pipe' });
  ok('Questão do Dia: janela só no Dashboard (tela de entrada), nunca no Mural de artigos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da janela da Questão do Dia falhou:\n' + out);
}

// 17c-undecies-ap. PODCASTS: DESCRIÇÃO EM PARÁGRAFOS E JUSTIFICADA (14/11/2026). Print do
//      professor: "Deixar em modo justificado. As frases ficaram todas juntas. Separar em
//      parágrafos." A importação do feed guarda as quebras; a tela justifica e separa.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcasts-descricao.js')], { stdio: 'pipe' });
  ok('podcasts: descrição do feed em parágrafos, justificada, e a já gravada consertada sem tocar na editada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da descrição dos podcasts falhou:\n' + out);
}

// 17c-undecies-an. MURAL DE AVISOS NO DASHBOARD (13/11/2026). Pedido do professor: avisos de
//      videoaula nova, aula nova da EMC, edital e prova no Dashboard. A função do aluno
//      (member_content_sem_provas) entrega `avisos_alunos`; o painel do professor escreve.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-avisos.js')], { stdio: 'pipe' });
  ok('mural de avisos: chega ao aluno, só o que vale, abre o que anuncia, e o professor escreve no painel');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do mural de avisos falhou:\n' + out);
}

// 17c-undecies-am. FLASHCARDS EM PÁGINAS (13/11/2026). Pedido do professor: limitar quantos cards
//      aparecem por vez, o resto nas páginas seguintes, com a caixa "5, 10 ou 30 por página" (padrão 5).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-flashcards-paginacao.js')], { stdio: 'pipe' });
  ok('flashcards em páginas: 5/10/30 por página (padrão 5), navegação e volta à 1ª ao trocar o filtro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da paginação dos flashcards falhou:\n' + out);
}

// 17c-undecies-al. MAPA MENTAL: ABRE COM A RAIZ E OS RAMOS, E "EDITAR" NO TOPO (13/11/2026).
//      Vídeo do professor: o mapa "abre desfocado". Agora abre encaixado na tela, só com a raiz e
//      os ramos principais; tocar numa caixa abre os ramos dela; "✏️ Editar" ao lado de "Salvar"
//      liga a edição (sem botão em cada caixa).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-mental-abertura.js')], { stdio: 'pipe' });
  ok('mapa mental: abre com a raiz e os ramos, encaixado; tocar abre os seguintes; "Editar" no topo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da abertura do mapa mental falhou:\n' + out);
}

// 17c-undecies-ak. BANCO: "ESTUDAR" EM TELA CHEIA, UMA QUESTÃO POR VEZ (13/11/2026). Pedido do
//      professor: os filtros já mostram quantas questões há; "Estudar" (no lugar de "Buscar")
//      abre uma por vez, com Anterior/Próxima; voltar a uma respondida não conta de novo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-banco-estudar.js')], { stdio: 'pipe' });
  ok('Banco: contagem nos filtros e "Estudar" em tela cheia, uma questão por vez, sem contar duas vezes');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Estudar do Banco falhou:\n' + out);
}

// 17c-undecies-aj. MAPA MENTAL EM TELA CHEIA (13/11/2026). Pedido do professor: o mapa aberto
//      ocupa a tela toda, com "Voltar" no topo; nada do app por cima.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-mental-tela-cheia.js')], { stdio: 'pipe' });
  ok('mapa mental em tela cheia: abre ocupando a tela, Voltar no topo, sai certo e fica abaixo das janelas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do mapa mental em tela cheia falhou:\n' + out);
}

// 17c-undecies-ai. MAPA MENTAL: PINÇA EM VOLTA DOS DEDOS (13/11/2026). Vídeo do professor no
//      iPhone: "Quando aproxime, fica desconfigurado" — o zoom partia do canto e o trecho entre
//      os dedos fugia da tela; com zoom, as linhas eram redesenhadas fora do lugar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-mental-pinca.js')], { stdio: 'pipe' });
  ok('mapa mental: a pinça amplia em volta dos dedos, arrasta com dois dedos e as linhas seguem as caixas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da pinça do mapa mental falhou:\n' + out);
}

// 17c-undecies-ag. QUESTÃO DO DIA EM PÁGINAS (11/11/2026). Pedido do professor: o aluno escolhe
//      10, 30 ou 50 por página e o restante vai para a próxima; a de hoje (ou do link) abre na
//      página dela; a aba "Como o aluno vê" tem a mesma paginação.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-paginacao.js')], { stdio: 'pipe' });
  ok('Questão do Dia em páginas de 10/30/50: fatia certa, navegação, escolha lembrada, a de hoje na página dela');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da paginação da Questão do Dia falhou:\n' + out);
}

// 17c-undecies-ah. QUESTÃO DO DIA: FILTRO DE SUBESPECIALIDADES NO PERFIL (19/11/2026). Professor: o aluno escolhe
//      as subespecialidades em que quer receber a Questão do Dia; nos dias de uma desmarcada, nada aparece para ele
//      (janela, "Comece por aqui", selo "De hoje"), o e-mail sai só com os artigos e a notificação não vai.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-filtro-subs.js')], { stdio: 'pipe' });
  ok('Questão do Dia: filtro de subespecialidades do perfil vale na tela, no e-mail e na notificação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do filtro de subespecialidades da Questão do Dia falhou:\n' + out);
}

// 17c-undecies-x. BREAKING NEWS PELA DATA DO EVENTO (10/11/2026). O feed da FDA republicou
//      páginas de 2024 (selpercatinibe) com data nova; o item entrou no mural e virou o push
//      das 07:45. Agora a data da aprovação é lida no texto (e pela IA) e vale na captação e
//      no push automático.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-breaking-data-evento.js')], { stdio: 'pipe' });
  ok('breaking news: data do evento no texto, na IA e no push (página antiga republicada não entra)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da data do evento nas Breaking News falhou (lib/news.js, lib/push-breaking.js):\n' + out);
}

// 17c-undecies-w. CHAT, OSCE E PRESCRIÇÃO COM AS DIRETRIZES INTEIRAS (10/11/2026). Os seis
//      pontos concatenavam +CLINICAL_GUIDELINES sem o sentinela: o servidor cortava em 60 mil
//      caracteres (perdia o fim das diretrizes) e descartava o aprofundamento. Agora via
//      groundSys, com a área do caso e um teto por pedido que o servidor só aceita para baixo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ferramentas-profundo.js')], { stdio: 'pipe' });
  ok('chat, OSCE e prescrição: diretrizes inteiras, aprofundamento com teto, mesma área na geração e na avaliação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das ferramentas do aluno (diretrizes/aprofundamento) falhou:\n' + out);
}

// 17c-undecies-v. MODELOS DE IA — GERAÇÃO 5.5 (09/11/2026). Opus/Sonnet/Haiku 5.5 num módulo
//      só (lib/modelos-ia.js): nada de thinking disabled (é 400), folga no max_tokens para o
//      raciocínio, leitura pelo tipo do bloco, recusa tratada, fallback no servidor e nenhuma
//      bancada de testes no main.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-modelos-ia.js')], { stdio: 'pipe' });
  ok('modelos de IA (geração 5.5): ids remapeados, corpo certo por modelo, recusa tratada, sem bancada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos modelos de IA falhou (lib/modelos-ia.js, api/ai.js, lib/discussao.js, lib/radar.js, lib/news.js):\n' + out);
}

// 17c-undecies-x. FLASHCARDS DO DASHBOARD (06/12/2026). O professor viu o Dashboard dizer 935 e a
//      landing prometer mais de 2.000: os flashcards moram no baralho compartilhado E dentro dos
//      capítulos, e o card contava só o primeiro. Guarda a conta dos dois lugares, que volta sozinha
//      para a metade se alguém "simplificar" a expressão.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-dashboard-flashcards.js')], { stdio: 'pipe' });
  ok('Dashboard: o card de flashcards soma o baralho e os capítulos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da contagem de flashcards do Dashboard falhou:\n' + out);
}

// 17c-undecies-w. PREENCHIMENTO AUTOMÁTICO DA SENHA (06/12/2026). Pedido do professor: não ter de
//      digitar o login do perfil de teste toda vez. A senha fica no gerenciador do navegador, na
//      máquina de cada pessoa; o site só precisa deixar o par usuário/senha reconhecível. Guarda os
//      `autocomplete`, o `name` e o `type` dos três campos — sumir com eles não quebra nada na tela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-login-autofill.js')], { stdio: 'pipe' });
  ok('login: o navegador reconhece o par usuário/senha e pode preencher sozinho');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do preenchimento automático do login falhou:\n' + out);
}

// 17c-undecies-v. "VEJA POR DENTRO" DA LANDING (05/12/2026). Pedidos do professor: o mapa mental
//      trocado pela captura real dentro de um MacBook, e o título das videoaulas acima das imagens
//      e centralizado. Guarda o arquivo da imagem, a ordem do cabeçalho, a largura máxima do
//      MacBook (acima de 680 px o texto do mapa borra) e as colunas fixas da seção.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-landing-veja-por-dentro.js')], { stdio: 'pipe' });
  ok('"Veja por dentro": MacBook com a imagem real, cabeçalho acima e centralizado, colunas fixas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do "Veja por dentro" da landing falhou:\n' + out);
}

// 17c-undecies-u. BUSCA NO GOOGLE (09/11/2026). Pedido do professor: "ver como está o motor de
//      busca no google da nossa plataforma". A home ganhou título com "Endocrinologia", description,
//      canonical, Open Graph, JSON-LD e favicon quadrado; a description das páginas públicas deixou
//      de apagar o ">" do texto; o sitemap ficou só com <loc>.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-seo-home.js')], { stdio: 'pipe' });
  ok('busca no Google: home com título, description, canonical, Open Graph, JSON-LD e favicon quadrado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da busca no Google (home/páginas públicas) falhou:\n' + out);
}

// 17c-undecies-t. CAPÍTULOS NAS VIDEOAULAS DOS RESUMOS (09/11/2026). Pedido do professor:
//      "deixa do modo igual a da educação médica continuada, com a minutagem em tópicos (...)
//      Coloca isso como uma skill sua". "Nesta aula" em cada cartão de vídeo, salto no vídeo do
//      mesmo cartão, campo no painel e a skill .claude/skills/capitulos-videoaula.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-videoaulas-capitulos.js')], { stdio: 'pipe' });
  ok('capítulos das videoaulas dos Resumos: "Nesta aula" como na EMC, salto no vídeo do cartão, campo no painel, skill com o leitor de slides');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos capítulos das videoaulas dos Resumos falhou:\n' + out);
}

// 17c-undecies-s. E-MAIL DE DEGUSTAÇÃO SÓ PARA QUEM NUNCA PAGOU (08/11/2026). A RPC excluía
//      só plano ATIVO; assinante com plano vencido ou cobrança em atraso recebia "sua
//      degustação terminou". Agora quem já teve acesso pago sai do funil para sempre.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-degustacao-alvos.js')], { stdio: 'pipe' });
  ok('e-mail de degustação: ex-assinante fora (qualquer status), aviso dia 5–6, convite dia 7+, EXECUTE só do service role');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do público do e-mail de degustação falhou:\n' + out);
}

// 17c-undecies-m. LDL-c POR MARTIN/HOPKINS (24/10/2026). Decisão do professor: a
//      SBC 2025 recomenda Martin/Hopkins para todos, e a calculadora "LDL" deixou o
//      Friedewald. A tabela de 180 células conferida contra a fonte (LDLcalc 2.1,
//      EBMcalc/MSD e mais quatro implementações), as fronteiras das faixas, TG acima de
//      800 com o aviso do não-HDL-c, e o LDL-c estimado na calculadora de risco CV
//      quando o laudo não o traz (o do laudo vale).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ldl-martin-hopkins.js')], { stdio: 'pipe' });
  ok('LDL-c por Martin/Hopkins: 180 fatores da fonte, faixas, TG acima de 800 com aviso, calculadora sem Friedewald e estimativa na de risco CV');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do LDL-c por Martin/Hopkins falhou (verifique ldlMartinHopkins/MARTIN_FATOR, a entrada {id:\'ldl\'} e rcvDados no index.html):\n' + out);
}

// 17c-undecies-g. A GRADE DAS CALCULADORAS (14/10/2026): colunas por auto-fill,
//      cartão com unidade e "Abrir", busca por nome sem redesenhar, teclado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-calc-grade.js')], { stdio: 'pipe' });
  ok('grade das calculadoras: auto-fill, cartão com unidade, busca por nome e teclado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da grade das calculadoras falhou:\n' + out);
}


// 17c-undecies-i. LINK DO ARTIGO ORIGINAL NOS POSTS AUTOMÁTICOS DO MURAL (16/10/2026):
//      o card só linkava o nome da revista no pé; agora um botão logo abaixo da
//      data abre o artigo, com o PubMed ao lado quando há PMID.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-link-artigo.js')], { stdio: 'pipe' });
  ok('link do artigo original no mural: botão em todo post do radar, PubMed com PMID, sem marcas de feed');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do link do artigo no mural falhou:\n' + out);
}

// 17c-undecies-h. NOTIFICAÇÃO DA QUESTÃO DO DIA NO CELULAR (15/10/2026): no iPhone o
//      link do e-mail abre no Safari, não no app instalado; a notificação abre o
//      app na questão. Sai junto com a newsletter e pelo botão do painel.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-push-qotd.js')], { stdio: 'pipe' });
  ok('notificação da Questão do Dia: mensagem, envio fail-safe, gancho na newsletter, ação admin e botão');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da notificação da Questão do Dia falhou:\n' + out);
}

// 17c-undecies-f. PONTOS-CHAVE SEM MARCADOR DUPLICADO (14/10/2026). As sínteses
//      da SBD 2026 vinham com "• " dentro de cada ponto e a tela mostrava dois
//      marcadores; a linha "— Evidência e notas de aplicação —" saía como ponto.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pontos-chave-marcador.js')], { stdio: 'pipe' });
  ok('pontos-chave: marcador no texto não duplica o da lista, e a linha de título sai sem marcador');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos pontos-chave falhou:\n' + out);
}

// 17c-undecies-k. SOMP NO LUGAR DE SOP NOS BARALHOS (17/10/2026). O #876 trocou 8
//      textos fixos de flashcard e a semente, que casa pela frente, criou gêmeos: o
//      card SOP antigo e o SOMP novo no mesmo baralho. O seedFlashcards renomeia os
//      cards SEED antes da auto-cura; a lista de temas acompanha as regras.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-somp-flashcards.js')], { stdio: 'pipe' });
  ok('SOMP nos baralhos: troca com nomes antigos protegidos, gêmeos do #876 fundidos, deleção respeitada, temas alinhados');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do SOMP nos baralhos falhou:\n' + out);
}

// 17c-undecies-k2. A CORREÇÃO DO PROFESSOR CHEGA A QUEM JÁ TEM O CARTÃO (24/12/2026).
//      O verso corrigido no painel só valia para baralho novo; e o cartão embutido no
//      app, quando diferia da coleção, devolvia o texto antigo a cada carga.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-cartoes-corrigidos.js')], { stdio: 'pipe' });
  ok('cartões corrigidos: o verso novo chega a quem já tem o cartão, sem mexer na revisão nem no card do aluno');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos cartões corrigidos falhou:\n' + out);
}

// ⚠️ AS PÁGINAS NO SERVIDOR. O importador manda PDF digitalizado como N imagens
// de página, e até 26/08 a montagem desse pedido em `api/ai.js` era guardada só
// por conferência de TEXTO do fonte. Texto não vê bloco fora de ordem, `type`
// errado, pedido perdido nem teto que não recuou. Este chama o handler REAL e
// inspeciona o corpo que sairia para a Anthropic. Nove mutações verificadas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ai-paginas-servidor.js')], { stdio: 'pipe' });
  ok('páginas no servidor: blocos image na ordem certa, profundo recuando por página e caminhos antigos intactos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('montagem do pedido com páginas de PDF com comportamento errado:\n' + out);
}

// ⚠️ RESSALVAS × NÚCLEO. O campo `conflito` de um extrato é uma FOTOGRAFIA do
//     núcleo no dia da leitura, e a varredura do acervo CORRIGE o núcleo — é
//     metade do objetivo dela. Toda correção envelhece a ressalva do artigo que
//     a motivou. Medido em 07/08/2026: 6 das 13 ressalvas citavam texto já
//     substituído, e a do prolactinoma mandava sobrescrever uma entrada JÁ CERTA.
//     A trava é a mesma dos fatos: citação literal do núcleo, conferida.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-ressalvas.js')], { stdio: 'pipe' });
  ok('ressalvas da base profunda: direção declarada e citações do núcleo conferidas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('conferência das ressalvas falhou (o núcleo mudou e alguma ressalva ficou para trás):\n' + out);
}

// ⚠️ E UM NÍVEL ABAIXO: o FATO que restitui o núcleo dentro de `afirmacao`.
//     A trava acima confere `conflito` e `nucleo_citado`, que são campos DO
//     EXTRATO — e por isso ficou verde em 09/08/2026 enquanto 15 fatos, em 5
//     extratos, restituíam o núcleo por escrito dentro de `fatos[].afirmacao`,
//     onde nenhuma peneira olhava. Um deles dizia que "o núcleo manda
//     propiltiouracil no 1º trimestre e metimazol depois". Corrigi o núcleo (o
//     marco da ATA 2026 é 16 SEMANAS, e passado ele a escolha do antitireoidiano
//     é DECLARADA DESCONHECIDA) e o fato virou mentira: passou a mandar trocar a
//     gestante de volta para metimazol exatamente onde a diretriz se recusa a
//     recomendar. Ficou três dias assim, com o cabeçalho do extrato certo.
//     A regra é a do `cit_sha`: texto que copia outro texto carrega selo do que
//     copiou. Achado pela auditoria adversarial, não por teste — por isso virou
//     teste.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-nucleo-nos-fatos.js')], { stdio: 'pipe' });
  ok('núcleo restituído dentro dos fatos: selo confere com o núcleo de hoje');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('há fato que restitui o núcleo com selo velho — releia antes de selar:\n' + out);
}

// ⚠️ O PDF COME O SINAL DE MENOS, E O CORTE TROCA DE LADO. Achado pela auditoria
//     adversarial do Manual Brasileiro de Osteoporose (09/08/2026): um fato
//     publicava `escore T ≤ 2,5`, sem o menos — o que diagnostica osteoporose em
//     densidade NORMAL e manda tratar com antirreabsortivo. O extrator até
//     declarara ter retido DOIS outros escores T pelo mesmo motivo; cuidou de
//     dois e o terceiro passou. Cuidado manual não escala.
//     Esta guarda é estreita de propósito — só escore T e escore Z, onde a
//     direção é conhecida (OMS: osteoporose é T ≤ −2,5). Por isso ela pode ser
//     CI, enquanto a varredura de "cabeça perdida" ficou só no brief do auditor:
//     medida no mesmo dia, aquela dava ~85% de falso positivo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-sinal-de-corte.js')], { stdio: 'pipe' });
  ok('sinal dos cortes: nenhum escore T/Z publicado sem o menos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('corte de escore T/Z sem o sinal de menos — o PDF comeu o hífen:\n' + out);
}

// ⚠️ O QUE ESTÁ NO AR TEM DE SER O QUE FOI EXTRAÍDO. Buraco medido em
//     09/08/2026: um extrato chegou com `tipo` fora do vocabulário fechado, o
//     `monta-base-profunda.js` ABORTOU (corretamente, para não rebaixar em
//     silêncio uma revisão ao tier de relato de caso) — e este arquivo passou
//     VERDE assim mesmo, porque validava o `clinical-deep-data.js` já
//     construído, que seguia consistente e apenas VELHO. TRÊS artigos
//     extraídos, verificados e commitados podiam existir no repositório sem
//     chegar a médico nenhum, e nada acusava. É a versão estrutural de
//     "extração verificada não é entrega".
//     A guarda é a INVARIANTE, não uma peneira nova: remontar e exigir
//     igualdade byte a byte pega o extrato que aborta a montagem E o "esqueci de
//     rebuildar". Copiar só a checagem do `tipo` daria confiança falsa sobre as
//     outras condições de aborto.
try {
  execFileSync(process.execPath, [path.join('scripts', 'monta-base-profunda.js'), '--conferir'], { stdio: 'pipe' });
  ok('base profunda no ar: o `clinical-deep-data.js` é o que os extratos produzem hoje');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('a base profunda commitada não corresponde aos extratos:\n' + out);
}

// ⚠️ AVISO DE ESCOPO ESCONDIDO NUM `alinhado`. O montador NÃO entrega a ressalva
//     quando `conflito_direcao` é `alinhado` — e a razão é boa (registro de
//     auditoria; o núcleo já foi corrigido a partir daquela fonte). Mas o campo
//     `conflito` acumulou um segundo papel: declarar **o que a fonte não
//     responde**, que é aviso de SEGURANÇA. No feocromocitoma, 2.704 chars
//     declarados `alinhado` incluíam "não traz corte de metanefrina, não traz
//     condição de coleta e NÃO TRAZ CONDUTA DE CRISE HIPERTENSIVA" — descartado
//     em silêncio, e a auditoria confirmou que aquele aviso não chegava por
//     nenhuma outra via (nem núcleo, nem tema, nem os 93 fatos).
//     ⚠️ A primeira versão do padrão dava 3 falsos positivos em 4 (pegava "não
//     há mais o que sobrescrever" e "o NÚCLEO não tem entrada sobre X"). Apertado
//     para exigir o SUJEITO explícito ("a fonte não traz…"): 1 de 4, e era o real.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-escopo-alinhado.js')], { stdio: 'pipe' });
  ok('escopo em ressalva alinhada: nenhum aviso de segurança escondido em ressalva que não é entregue');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('ressalva de escopo dentro de um `alinhado` — ela não chega ao médico:\n' + out);
}

// ⚠️ O MESMO ARTIGO EXTRAÍDO DUAS VEZES. Achado em 09/08/2026 varrendo a fila:
//     **5 títulos têm DOIS fileId** no `fila-extracao.json`, e num deles — o
//     diabetes insipidus central — um id JÁ foi extraído (169 fatos) e o outro
//     seguia na fila marcado como pendente. Nada impedia a leva seguinte de
//     extraí-lo de novo. Duplicata não é só desperdício: dobra o peso do artigo
//     na seleção por tema, come teto de área em dobro, e faz a IA ver a mesma
//     afirmação duas vezes — o que soa como confirmação independente sem ser.
//     Medido ao entrar: 44 extratos, 44 títulos distintos, zero duplicados.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-artigo-duplicado.js')], { stdio: 'pipe' });
  ok('artigo duplicado: nenhum artigo extraído duas vezes sob ids diferentes');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('o mesmo artigo foi extraído mais de uma vez:\n' + out);
}

// ⚠️ PROVA COPIADA ENTRE FATOS. A auditoria do GIOP achou QUATRO fatos com a
//     MESMA citação byte a byte — mesmo offset, mesmo tamanho, mesmo `cit_sha`.
//     A fatia provava o primeiro; os outros três afirmavam preferência de
//     fármaco cuja frase ficava 100–400 chars adiante, na mesma célula da
//     tabela. E o `verifica-extracao.js` passou VERDE nos três: a peneira dele é
//     de NÚMEROS, e o único número daquelas afirmações era o "40" do cabeçalho
//     "adults ≥40 years", que a fatia continha. Prova fabricada com número
//     emprestado.
//     Escopo medido antes de virar guarda: "fármaco na afirmação e ausente da
//     citação" em QUALQUER fato dá 176 de 6.197 (2,8%, quase tudo legítimo — a
//     fonte escreve a classe, o fato nomeia o agente). Restrito a fatos com
//     citação IDÊNTICA à de outro, dá 2, e zero depois de aceitar a abreviatura
//     da própria diretriz (`rom`, `den`, `ral`). Citação repetida é a assinatura
//     do copia-e-cola: é onde falhar volta a significar alguma coisa.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-farmaco-na-citacao.js')], { stdio: 'pipe' });
  ok('fármaco na citação: nenhum agente afirmado sem lastro na fatia que o prova');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('fármaco nomeado na afirmação e ausente da citação dela:\n' + out);
}

// ⚠️ O CAMPO `auditoria` SIGNIFICA UMA COISA SÓ. Ele chegou a ter três formatos
//     convivendo — string do legado, objeto com `achado` (auditoria de verdade)
//     e objeto que o extrator usava como bloco de notas. Medido em 08/08/2026:
//     contando o bloco de notas como auditoria, a base parecia 100% auditada
//     quando estava em 93%. Erro na direção que ENCERRA o assunto, porque
//     ninguém revisita o que já está verde. Nota de extração vai em `extracao`.
try {
  execFileSync(process.execPath, [path.join('scripts', 'status-auditoria.js')], { stdio: 'pipe' });
  ok('campo `auditoria`: só auditoria adversarial, nota de extração em `extracao`');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('campo `auditoria` malformado — a contagem de cobertura vai errar em silêncio:\n' + out);
}

// ⚠️ CONDIÇÃO DE COLETA NO NÚCLEO. Regra do professor que estava no cofre sem
//     nenhuma guarda: um valor de exame sem a condição em que foi colhido é
//     OUTRO número — testosterona de 300 às 7 h em jejum não é 300 às 16 h. E o
//     núcleo vai em TODA chamada de IA, então a entrada que manda pedir um exame
//     sem dizer como colhê-lo ensina o erro em toda geração da plataforma.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-coleta-nucleo.js')], { stdio: 'pipe' });
  ok('condição de coleta: entrada de núcleo que pede exame diz como colhê-lo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('entrada de núcleo pede exame sem a condição de coleta:\n' + out);
}

// ⚠️ CAMINHO CLÍNICO. Extração verificada NÃO é entrega: o projeto já perdeu
//     artigos inteiros por roteamento, com o conteúdo certo na base e
//     inalcançável (a contraindicação de bisfosfonato devolvendo 0 caractere, os
//     154 fatos de hirsutismo arquivados em Adrenal, `CAD` devolvendo ""). E o
//     teste mede as DUAS pontas: cair na área certa e o bloco devolvido conter
//     mesmo o assunto — "EHH em idoso" roteava certo e voltava sem uma linha
//     sobre estado hiperosmolar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-caminho-clinico.js')], { stdio: 'pipe' });
  ok('caminho clínico: a pergunta do médico chega ao artigo que a responde');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('roteamento ou chegada do bloco clínico regrediu:\n' + out);
}

// ⚠️ ÂNCORA AMBÍGUA. A citação por offset prova que o TEXTO não foi adulterado —
//     nunca provou que ele veio do LUGAR certo. Onde o artigo repete um trecho
//     (tabela de adulto e de criança com linhas idênticas), `referenciar` ancora
//     na PRIMEIRA ocorrência e o `cit_sha` confere do mesmo jeito, porque as duas
//     resolvem para o mesmo texto. Medido em 08/08/2026: dois fatos PEDIÁTRICOS
//     citavam a tabela de ADULTO, com o verificador aprovando. Reprova só o caso
//     de risco (o fato fala de população E ancora na 1ª ocorrência); repetição
//     benigna — a recomendação impressa no resumo e de novo no corpo — só avisa.
try {
  execFileSync(process.execPath, [path.join('scripts', 'confere-ancoragem.js')], { stdio: 'pipe' });
  ok('âncora das citações: nenhum fato de população provado por trecho ambíguo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('citação ancorada em trecho que aparece em mais de um lugar do artigo:\n' + out);
}

// ⚠️ Endocrinologia PEDIÁTRICA no Analytics. O risco não é o número, é a leitura
//     dele: "0" sem a cobertura da pergunta faz parecer "não tenho nenhum
//     endocrinopediatra" quando a verdade é "ainda não perguntei" (0 de 53).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-endocrino-pediatrica.js')], { stdio: 'pipe' });
  ok('regressão endocrino pediátrica: conta só quem declarou + mostra a cobertura da pergunta');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de endocrinologia pediátrica falhou (verifique ATUACAO_* e admPedHTML no index.html):\n' + out);
}

// ⚠️ A figura da Questão do Dia precisa ter a ver com a questão. O app anexava o
//     PRIMEIRO resultado do Open-i sem conferir nada, e a busca do Open-i casa o
//     TEXTO DO ARTIGO — uma prancha de oncologia de 6 painéis ilustrou uma questão
//     de prolactina cujo enunciado dizia que a RM de sela era NORMAL.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-imagem-questao.js')], { stdio: 'pipe' });
  ok('regressão imagem da questão: figura conferida contra a busca; exame normal não é ilustrado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da imagem da questão falhou (verifique igImgRelevante/IG_IMAGEQUERY_RULE no index.html):\n' + out);
}

// ⚠️ A figura do COMENTÁRIO da Questão do Dia (21/10/2026). O professor pediu, "sempre
//     que possível", uma imagem no comentário para reforçar o texto, tirada dos Resumos
//     dos capítulos, do PubMed ou enviada por ele. Tem de sustentar a resposta (na
//     dúvida, nenhuma), aparecer só depois da resposta e não levar base64 ao aluno.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-imagem-comentario.js')], { stdio: 'pipe' });
  ok('figura do comentário da Questão do Dia: dos Resumos ou do PubMed, conferida, só depois da resposta e mantida até a publicação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da figura do comentário falhou (verifique igAttachExpImage/qExpFigHTML no index.html):\n' + out);
}
// O texto dos esquemas dos Resumos (figuras/resumos/textos.json), que a escolha da
// figura do comentário lê, tem de acompanhar os SVGs: esquema redesenhado sem refazer o
// índice seria escolhido (ou recusado) pelo texto antigo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'indice-figuras-resumos.js'), '--check'], { stdio: 'pipe' });
  ok('índice do texto dos esquemas dos Resumos em dia com os SVGs');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('figuras/resumos/textos.json desatualizado:\n' + out);
}

// ⚠️ O lote da Questão do Dia saía só com casos clínicos em texto. O professor
//     (18/10) pediu figura no enunciado, alternativas "três difíceis e uma um pouco
//     mais fácil" e questões diretas, sem caso clínico.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-questao-formato.js')], { stdio: 'pipe' });
  ok('lote da Questão do Dia: casos com figura, questões diretas e alternativas três difíceis e uma mais fácil');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do formato do lote falhou (verifique igPlanoLote/igSysQuestao/IG_ALTERNATIVAS_RULE no index.html):\n' + out);
}

// ⚠️ O save do painel apagava, em silêncio, edição feita direto no banco. Em
//     06/08 as tabelas do posicionamento de hipogonadismo foram gravadas às 12:30
//     e sumiram às 12:48 no save de uma aba aberta desde antes: mergeConcurrent só
//     acrescentava chave nova e descartava alteração em item já existente.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-merge-servidor.js')], { stdio: 'pipe' });
  ok('regressão merge com o servidor: edição server-side sobrevive ao save do painel');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do merge com o servidor falhou (verifique mergeConcurrent/itemSig no index.html):\n' + out);
}

// ⚠️ O merge acima acertava o 1º save e o 2º desfazia. Em 19/10 a troca do cap. 109
//     (gravada no banco às 13h11) voltou às 13h56: o merge adotava a edição só no
//     objeto enviado, a memória do painel seguia velha e o save seguinte, sem merge,
//     a regravava. E leitura do estado global que falhava (525/503) virava save às
//     cegas, com `{}` no lugar do servidor.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-save-painel.js')], { stdio: 'pipe' });
  ok('save do painel: o 2º save não desfaz o que o 1º adotou do servidor; leitura falha não grava às cegas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do save do painel falhou (verifique saveRemoteState/applyStatePayload no index.html):\n' + out);
}

// ⚠️ Imagem inserida NO CORPO do resumo (diferente da figura do capítulo) passava
//     pelo editor WYSIWYG e sumia no salvar: o `htmlToMd` só serializava <img> que
//     estivesse DENTRO de um parágrafo, e ao inserir no cursor o navegador põe a
//     imagem como filho direto do contenteditable. Do outro lado, o `mdInline`
//     exigia `https?://` e devolvia o data:URL como TEXTO CRU na tela do aluno.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-imagem-no-corpo.js')], { stdio: 'pipe' });
  ok('imagem no corpo do resumo: sobrevive ao salvar/reabrir, na posição certa');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da imagem no corpo falhou (verifique htmlToMd/mdInline no index.html):\n' + out);
}

// ⚠️ Assinatura que vence sem renovar era INVISÍVEL: a CTE `plano` da RPC filtra
//     acessos vencidos, então quem caducou sumia do painel. Uma mensal venceu e o
//     único sinal foi o contador cair de 34 para 33 — percebido por acaso (11/08).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-assinatura-vencida.js')], { stdio: 'pipe' });
  ok('assinatura vencida: renovação que não entrou aparece no painel, na ordem de urgência');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de assinatura vencida falhou (verifique admVencidasLista/admVencidasCardHTML):\n' + out);
}

// ⚠️ O botão "H" do editor DESTRUÍA conteúdo: `formatBlock` sobre uma seleção que
//     abrange mais de um bloco funde todos num só. Foi assim que os 4 itens da lista
//     do capítulo de Gestação viraram UM título gigante (11/08) — o capítulo saiu
//     todo em negrito e com as frases coladas. O htmlToMd não tem culpa: gravou
//     fielmente o <h3> único que o navegador criou.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-titulo-funde-blocos.js')], { stdio: 'pipe' });
  ok('título: recusa seleção multibloco (que fundia listas) e mantém o uso de uma linha');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do botão de título falhou (verifique wysSelecaoNumBlocoSo no index.html):\n' + out);
}

// ⚠️ O selo "🔒 Resumo privado" MENTIA e o "📢 Publicar" fazia o contrário do nome.
//     `privado` nunca significou escondido: significa "aba Resumos, dos assinantes",
//     e a RPC endodirect_member_resumos entrega esses itens a quem tem escopo `plano`.
//     O botão não publicava — MOVIA o capítulo para as Diretrizes, tirando-o de onde
//     o assinante o procura. O professor leu o cadeado, estranhou o botão e tinha
//     razão nas duas pontas (13/08). Artigo já tinha perdido o botão em 01/08.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-publicar-capitulo.js')], { stdio: 'pipe' });
  ok('resumos: sem botão de publicar capítulo, selo diz "no ar para assinantes" e as diretrizes reais seguem visíveis');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do botão Publicar/selo de resumo falhou:\n' + out);
}

// ⚠️ A FILA da Questão do Dia passou a reordenar por ARRASTE (as setas saíram).
//     `igStories` guarda postadas e não postadas no MESMO array: reordenar tem de
//     escrever só nas posições das não postadas, senão a postagem de ontem "anda"
//     no histórico. E o arraste usa Pointer Events com os ouvintes no document —
//     o drag nativo do HTML5 não funciona em toque, e `setPointerCapture` seria
//     liberado pelo `insertBefore`, cortando o arraste no meio.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-fila-arrastar.js')], { stdio: 'pipe' });
  ok('fila por arraste: reordena as não postadas e não move as postadas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do arraste da fila falhou (verifique igAplicarOrdemFila/bindIgFilaDrag):\n' + out);
}

// ⚠️ O gerador de questões repetia a MESMA questão dentro do tema: cada uma do lote
//     era gerada isolada, sem saber das outras nem do que já estava na fila, e todas
//     perguntavam o mesmo ("qual a melhor conduta?"). O limiar de semelhança foi
//     calibrado na base real — a duplicata verdadeira deu 0,400 e o par legítimo mais
//     parecido deu 0,238.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-questao-repetida.js')], { stdio: 'pipe' });
  ok('questão repetida: acusa a duplicata real e o lote sabe o que já existe');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de questão repetida falhou (verifique igGenOneUnica/FC_SUBTOPICS no index.html):\n' + out);
}

// ⚠️ Clicar na figura AMPLIA na leitura — e NUNCA no editor. O editor do resumo tem
//     `class="wys-edit dir-texto"`, as duas classes: uma condição por `.dir-texto`
//     sozinha o pegaria, e lá o clique na imagem é o que a SELECIONA para os botões
//     P/M/G e para o de legenda. Abrir o ampliador ali tira do professor o único
//     jeito de redimensionar a figura.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ampliar-figura.js')], { stdio: 'pipe' });
  ok('ampliar figura: amplia na leitura (resumo e mural) e nunca no editor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do ampliador de figura falhou (verifique ensureLightbox no index.html):\n' + out);
}

// ⚠️ O botão "Anexar" do painel de imagem guardava a foto como `data:image/...` e o
//     render validava com `safeHttpUrl`, que só aceita http(s): o professor anexava,
//     via "Imagem anexada 🖼️", a imagem ficava salva — e o capítulo não desenhava
//     nada. A correção NÃO pode ser afrouxar o `safeHttpUrl`, que também valida
//     `href` de link (ali `data:` abre `data:text/html`) — daí um validador só para
//     src de imagem, e este teste guarda as duas pontas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-figura-anexada.js')], { stdio: 'pipe' });
  ok('figura anexada: data: de imagem desenha, crédito abaixo, href segue recusando data:');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da figura anexada falhou (verifique safeImgSrc/dirFigurasHTML no index.html):\n' + out);
}

// ⚠️ Seis mapas mentais publicados estavam com o `data` gravado como STRING de
//     JSON e apareciam VAZIOS, com o título genérico "Tema" — 30 ramos e 107
//     folhas invisíveis no ar, sem erro e sem aviso, e ninguém tinha notado.
//     Perder conteúdo em silêncio é pior que quebrar: pelo menos quebrar avisa.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-mental-forma.js')], { stdio: 'pipe' });
  ok('mapa mental: `data` em string de JSON é lido, não vira mapa vazio');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da forma do mapa mental falhou (verifique normalizeMMData no index.html):\n' + out);
}

// ⚠️ O professor clicou num capítulo e ele NÃO ABRIU — sem erro na tela, sem
//     nada no F12, e recarregar não resolvia. Um script meu gravara `pts` como
//     STRING de JSON em 5 capítulos, e `if(d.pts && d.pts.length)` deixava passar
//     (string TAMBÉM tem `.length`): o `.map` seguinte estourava e levava o card
//     inteiro. Campo malformado pode custar a seção dele, nunca o resumo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-resumo-campo-malformado.js')], { stdio: 'pipe' });
  ok('campo malformado custa a seção, não o resumo inteiro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do campo malformado falhou (verifique os Array.isArray em dirCardHTML):\n' + out);
}

// FLUXOGRAMA COM PERGUNTA DENTRO DE RESPOSTA (24/12/2026). A tela desenhava um só nível de ramos: em seis
// capítulos o aluno lia a pergunta de dentro e não via as respostas dela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-fluxograma-ramos.js')], { stdio: 'pipe' });
  ok('fluxograma mostra as respostas da pergunta que está dentro de outra resposta');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos ramos do fluxograma falhou (verifique dfxRamosHTML no index.html):\n' + out);
}

// ⚠️ O gráfico de BARRAS tem uma armadilha própria: em português a vírgula separa
//     itens e TAMBÉM é o separador decimal. "Semaglutida 2,4 mg" partido na
//     vírgula vira dois itens, com o rótulo destruído e o número errado — por isso
//     o bloco aceita `;` quando o rótulo precisa de vírgula.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-barra-resumo.js')], { stdio: 'pipe' });
  ok('gráfico de barras: vírgula decimal no rótulo preservada e round-trip do editor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do gráfico de barras falhou (verifique barraHTML/grafItens no index.html):\n' + out);
}

// ⚠️ O gráfico de pizza do resumo é um bloco NÃO-markdown ({pizza: ...}) e o
//     editor do resumo é WYSIWYG: renderiza com mdToHtml e salva com htmlToMd.
//     Sem a marca `wys-pizza`/`data-pizza` que o htmlToMd sabe desfazer, a
//     PRIMEIRA edição do resumo come o gráfico — e some sem erro nenhum, que é
//     o mesmo motivo pelo qual as imagens já carregam `wys-img`.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pizza-resumo.js')], { stdio: 'pipe' });
  ok('gráfico de pizza: desenha e sobrevive ao round-trip do editor WYSIWYG');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do gráfico de pizza falhou (verifique pizzaSVG/mdToHtml/htmlToMd no index.html):\n' + out);
}

// ⚠️ Feedback do aluno. O botão "Enviar" ficou meses trocando a tela pelo
//     "Obrigado pelo feedback!" e DESCARTANDO o texto — sem erro em log nenhum.
//     Como a plataforma agora CONVIDA quem assina há mais de 30 dias, voltar
//     àquele comportamento seria pior do que não perguntar nada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-feedback.js')], { stdio: 'pipe' });
  ok('regressão feedback: envia de verdade + convite só para quem o banco autoriza');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do feedback falhou (verifique index.html):\n' + out);
}

// ⚠️ Capa dos cursos. O professor reprovou os ícones ("está muito feio esses
//     ícones") e o conserto se desfaz calado de dois jeitos: alguém volta ao
//     emoji (que cada sistema desenha do seu jeito) ou duas subespecialidades
//     passam a dividir o mesmo desenho — e os cards voltam a ser idênticos.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-capa-curso.js')], { stdio: 'pipe' });
  ok('regressão capa dos cursos: SVG por subespecialidade nos dois painéis, sem slug cru');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da capa dos cursos falhou (verifique cursoCapaHTML/CURSO_TEMAS no index.html):\n' + out);
}

// ⚠️ CORPO DE E-MAIL TEM DE RENDERIZAR, não só parsear. Escrevi `cedoHtml`
//     chamando `wrap(...)` — helper que não existe neste módulo (é `shell`).
//     `node --check` passava (erro de referência, não de sintaxe), o teste antigo
//     passava (conferia o texto-fonte), e em produção o try/catch do cron
//     engoliria o ReferenceError: o e-mail simplesmente não sairia, calado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-emails-renderizam.js')], { stdio: 'pipe' });
  ok('corpos de e-mail: renderizam de verdade, com data em pt-BR e a retrospectiva do assinante');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('algum corpo de e-mail não renderiza:\n' + out);
}

// ⚠️ PÁGINAS PÚBLICAS (SEO). Elas servem o MESMO conteúdo que o visitante anônimo
//     já recebe hoje (privado <> true, rascunho <> true) — só que num endereço por
//     capítulo, que o Google consegue indexar. Duas coisas quebram em silêncio:
//     (1) material de assinante (flashcards, mapa mental, fluxogramas, figuras)
//     escapar para a página aberta — não dá erro, e a exclusividade acaba sem
//     ninguém ver; (2) o texto do payload ser injetado sem escape na página.
//     Cobre também o 404 de verdade: soft-404 com status 200 faz o Google
//     indexar o aviso de "não achei" como se fosse conteúdo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-publico-seo.js')], { stdio: 'pipe' });
  ok('páginas públicas: escapam HTML, não vazam material de assinante, captam e-mail e roteiam 200/404');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das páginas públicas falhou (verifique lib/publico.js e api/publico.js):\n' + out);
}

// ⚠️ CAPTAÇÃO PÚBLICA DA NEWSLETTER. A invariante é o OPT-OUT: um campo público
//     pode ser preenchido por qualquer um, com o endereço de qualquer um. Se a
//     lista nova entrar por cima do descadastro, a plataforma manda e-mail para
//     quem pediu para não receber — sem erro, sem log, e a primeira notícia é
//     uma denúncia de spam. A rota também não pode responder diferente para
//     "novo" e "já inscrito", senão vira consulta de "fulano assina?".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-newsletter-optin.js')], { stdio: 'pipe' });
  ok('newsletter: opt-out vence toda lista nova, e a rota pública não enumera nem finge sucesso');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da captação da newsletter falhou:\n' + out);
}

// ⚠️ PAGANTES EM RISCO, MINIMIZADOS. O professor pediu "minimiza" ao ver 11 + 13
//     nomes empurrando o painel de Estudantes para baixo da dobra. Três coisas
//     quebram isso em silêncio: o bloco voltar a nascer aberto; a CONTAGEM sair
//     do cabeçalho (fechado e sem número, ele não informa nada); e o estado de
//     "aberto" passar a morar no DOM — como admRiscoHTML() é renderizado duas
//     vezes (uma com "Apurando…", outra quando a RPC responde), o que ele acabou
//     de abrir fecharia sozinho e pareceria que o clique não pegou.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-risco-minimizado.js')], { stdio: 'pipe' });
  ok('pagantes em risco: nascem fechados com a contagem à vista e sobrevivem ao re-render');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos blocos de risco minimizados falhou:\n' + out);
}

// ⚠️ O PRIMEIRO ARTIGO DE UMA SUBESPECIALIDADE VAZIA MEXE NO ROTEAMENTO DA BASE
//     INTEIRA. `deepFor` só desce para a segunda área classificada quando a
//     primeira está VAZIA — então uma vinheta podia estar chegando ao bloco certo
//     POR ACIDENTE, pela descida. Ao entrar o primeiro extrato de Endocrinologia
//     Pediátrica (19/08/2026), a descida parou e a menina com calcificação
//     suprasselar passou a receber obesidade pediátrica no lugar de
//     craniofaringioma. Este guarda cobre as duas pontas: a conduta pediátrica
//     CHEGA a quem pergunta por ela, e não ROUBA de quem tem a resposta.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pediatria-obesidade.js')], { stdio: 'pipe' });
  ok('obesidade pediátrica: chega pelas perguntas reais, não rouba do craniofaringioma, e o corte em dois blocos não perdeu fato');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da obesidade pediátrica na base profunda falhou:\n' + out);
}

// ⚠️ HIPOGLICEMIA VIROU SUBESPECIALIDADE, e criar uma área mexe no roteamento de
//     TODAS as outras. A palavra "hipoglicemia" aparece 88 vezes em Diabetes, 76
//     em Esporte, 49 em Obesidade e 13 em Adrenal — a área nova pode roubar de
//     quem responde melhor. Foi assim que a criação quebrou, em silêncio, a
//     promoção condicional do Esporte: a pergunta de exercício no DM1 passou a
//     casar três áreas e perdeu o consenso que é o assunto exato dela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-hipoglicemia.js')], { stdio: 'pipe' });
  ok('hipoglicemia: o compêndio da ADA chega a quem pergunta, não rouba de Esporte/Obesidade/Adrenal, e a ressalva do AID segue no núcleo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da subespecialidade Hipoglicemia falhou:\n' + out);
}

// 🧨 EXCLUSÃO DE CONTA (19/10/2026): exigência do Google Play e da App Store. A
//     ordem é a regra: nada sai antes de toda assinatura cancelar no pagar.me, e o
//     usuário só sai depois dos dados e da anonimização dos pagamentos. A
//     identidade vem do token, nunca do corpo. Junto, a conta de revisão das
//     lojas: só professor gera a senha, que volta sem cache.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-excluir-conta.js')], { stdio: 'pipe' });
  ok('exclusão de conta: assinatura cancelada antes de apagar, identidade só pelo token, e a conta de revisão só pelo professor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da exclusão de conta / conta de revisão falhou (lib/excluir-conta.js, lib/conta-revisao.js, api/ai.js):\n' + out);
}

// 🧨 OPEN-I: LICENÇA LIVRE E CÓPIA PRÓPRIA (31/10/2026). O Open-i saiu do ar de 25 a
//     31/10 e quebrou as figuras ligadas direto a ele; e a licença era lida de campos
//     que ele não manda (7 das 10 figuras das Questões do Dia eram NC/ND ou sem
//     licença). O "Usar" e a Questão do Dia só aceitam CC BY, CC0 ou domínio público,
//     e sempre em cópia no nosso bucket.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-openi-imagem.js')], { stdio: 'pipe' });
  ok('Open-i: só licença livre (CC BY/CC0/domínio público), download conferido, só professor, e cópia própria no "Usar" e na Questão do Dia');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Open-i (lib/openi-imagem.js, api/ai.js, admOpenImgUse/igFetchExamImage no index.html) falhou:\n' + out);
}

// 🧨 LOGIN COM GOOGLE NO APP DO IPHONE (30/10/2026). O Google recusa login na
//     janela embutida do app; no iPhone o login abre no navegador do sistema e
//     volta por br.com.endodirect.app://login-callback. O site e o Android
//     seguem no redirect de sempre, e o endereço de retorno, o Info.plist, a
//     config e os plugins de app-ios/ têm de concordar: uma divergência não dá
//     erro, o login só não volta para o app.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-login-google-app-ios.js')], { stdio: 'pipe' });
  ok('login com Google no app do iPhone: site e Android intactos, retorno lido uma vez, navegador fechado e app-ios/ coerente');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do login com Google no app do iPhone falhou (index.html, app-ios/):\n' + out);
}

// 🧨 NOME DO PRESCRITOR NA MEMED (23/11/2026). Em produção, o POST de um
//     prescritor já cadastrado falha e o backend só buscava o token: um nome
//     corrigido depois do 1º cadastro nunca chegava à Memed (e é ele que sai na
//     receita). Agora o backend manda PATCH de nome/sobrenome quando mudou.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-memed-prescritor-nome.js')], { stdio: 'pipe' });
  ok('Memed: nome do prescritor atualizado quando muda (PATCH só do nome, sem travar a prescrição, log sem dado do médico)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do nome do prescritor na Memed (api/memed/token.js, prescSig no index.html) falhou:\n' + out);
}

// 🧨 CPF E CRM DO PRESCRITOR NA MEMED (01/01/2027). O médico corrigia o CPF ou o CRM no
//     formulário e a receita seguia com o do 1º cadastro. Agora vai só o que mudou, o token
//     é lido de novo e a tela avisa quando a Memed ainda mostra o dado antigo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-memed-prescritor-registro.js')], { stdio: 'pipe' });
  ok('Memed: CPF e CRM corrigidos vão no PATCH, só o que mudou, token relido, aviso ao médico e log sem dado dele');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do CPF e do CRM do prescritor na Memed (api/memed/token.js, prescMemedOpen no index.html) falhou:\n' + out);
}

// 🧨 SÓCIO-FUNDADOR ENCERRA NA BLACK FRIDAY (30/11/2026 23h59). O cupom desliga sozinho
//     na hora (FOUNDER_ATE em lib/founder.js), recusa sem cobrar e as faixas do site somem.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-fundador-prazo.js')], { stdio: 'pipe' });
  ok('Sócio-fundador: encerra sozinho em 30/11 23h59, recusa sem cobrar, faixas com o prazo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do prazo do Sócio-fundador (lib/founder.js, api/checkout/order.js, index.html) falhou:\n' + out);
}

// 🧨 ALUNO ESTRANGEIRO SEM CPF + VAGA RESERVADA DE FUNDADOR (01/12/2026). Estrangeiro paga no
//     cartão com passaporte e país; Pix/boleto sem CPF = 400; brasileiro byte a byte igual ao
//     de antes; a reserva vale fora do prazo só para o e-mail reservado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-estrangeiro-sem-cpf.js')], { stdio: 'pipe' });
  ok('estrangeiro sem CPF: cartão com passaporte e país, Pix/boleto recusados, brasileiro igual; reserva de fundador fora do prazo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do pagamento sem CPF / reserva de fundador (lib/estrangeiro.js, lib/founder.js, order.js, subscribe.js, config.js, index.html) falhou:\n' + out);
}

// 🧨 CUPOM DE PARCEIRO (23/11/2026). Desconto no anual igual na tela e no servidor, venda
//     registrada sem dado de aluno, recusa sem cobrar, webhook/estorno e a conta da comissão.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-cupom-parceiro.js')], { stdio: 'pipe' });
  ok('cupom de parceiro: desconto igual na tela e no servidor, venda registrada, recusa sem cobrar, comissão com meta');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do cupom de parceiro (lib/cupom-parceiro.js, order.js, webhook, index.html) falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-embaixador.js')], { stdio: 'pipe' });
  ok('embaixador: degustação de 14 dias pelo link, congressos no mural, selo e item só para o embaixador');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do embaixador (index.html, lib/trial-emails.js) falhou:\n' + out);
}

// FALHAS NA TELA (25/11/2026). Professor aceitou mostrar na hora o que falhou: progresso que não salvou (aviso
//      claro e novas tentativas) e videoaula que não carrega (aviso por cima do vídeo, com "Tentar de novo").
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-falhas-na-tela.js')], { stdio: 'pipe' });
  ok('falhas na tela: progresso que não salvou e videoaula que não carrega avisam o aluno');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das falhas na tela (index.html) falhou:\n' + out);
}

// BUNNY EM TODAS AS BIBLIOTECAS (25/11/2026). Professor: "quero que você faça em todas as pastas o mesmo esquema
//      que você fez dos resumos" e "manter somente [o streaming]". Cada curso na sua biblioteca, chave só na Vercel,
//      só arquivo do nosso Storage vai ao Bunny, a limpeza apaga só os MP4, e o painel pede ao Bunny depois do envio.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-bunny-bibliotecas.js')], { stdio: 'pipe' });
  ok('Bunny nas bibliotecas: cada curso na sua, chave só na Vercel, só MP4 apagado, envio pelo painel');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Bunny nas bibliotecas (lib/bunny.js, api/ai.js, index.html) falhou:\n' + out);
}

// APP DO IPHONE 1.4 (25/11/2026). Professor: "Faz os 3": gravação de tela pausa a aula e vai ao painel de
//      contas suspeitas, áudio da aula com a tela bloqueada e widget da Questão do Dia (sem gabarito).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-app-ios-14.js')], { stdio: 'pipe' });
  ok('app do iPhone 1.4: gravação de tela, áudio com a tela bloqueada e widget da Questão do Dia');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do app do iPhone 1.4 (app-ios, index.html, api/publico.js) falhou:\n' + out);
}

// "📖 REVISAR NO RESUMO" AO ERRAR (27/11/2026). Professor: "Faz a 1, 5, 6 e 10" (sugestão 1): ao errar no
//      Banco ou no Simulado, botão para o capítulo dos Resumos da mesma subespecialidade que trata do assunto.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-revisar-resumo.js')], { stdio: 'pipe' });
  ok('revisar no Resumo: só no erro, capítulo certo da mesma área, só para quem vê os Resumos, abre no ponto');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do "Revisar no Resumo" (index.html) falhou:\n' + out);
}

// "VOCÊ FOI MELHOR QUE X% DOS ALUNOS" NO SIMULADO (27/11/2026). Professor: "Faz a 1, 5, 6 e 10" (a 6).
//      Comparação anônima com o aproveitamento de cada outro aluno; com menos de 15 alunos, nada.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-simulado-comparar.js')], { stdio: 'pipe' });
  ok('comparação do simulado: anônima, só logado, mínimo de 15 alunos, nada de "undefined%"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da comparação do Simulado (index.html, supabase/simulado-comparar.sql) falhou:\n' + out);
}

// E-MAIL DE APARELHO NOVO + LEMBRETE DIÁRIO DE ESTUDO (27/11/2026). Professor: "Faz a 1, 5, 6 e 10" (a 10 e a 5).
//      O banco enfileira o alerta no login e chama a rota pelo pg_net; o pg_cron chama de hora em hora (lembretes).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-aparelho-alerta-lembrete.js')], { stdio: 'pipe' });
  ok('alerta de aparelho novo e lembrete: token só do banco, sem envio em dobro, fuso do aluno, meta feita não incomoda');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do alerta de aparelho / lembrete de estudo (supabase, lib, api/admin/refresh-radar.js, index.html) falhou:\n' + out);
}

// RESUMOS: NOVA ORGANIZAÇÃO (27/11/2026). Professor aprovou a prévia (capítulos numerados, minutos e videoaulas no
//      cartão, 4 colunas, progresso do aluno), sem o tempo total de leitura.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-resumos-organizacao.js')], { stdio: 'pipe' });
  ok('Resumos: capítulos numerados, minutos/videoaulas, 4 colunas, % lido sincronizado (o maior), sem tempo total');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da nova organização dos Resumos (index.html) falhou:\n' + out);
}

// FÁRMACOS EM PORTUGUÊS NO MURAL (27/11/2026). Professor: "Saiu 'topiramate' ao invés de 'topiramato'". Regra no
//      prompt e conferência na saída da IA (radar, notícias, discussão), sem mexer em estudo nem trecho em inglês.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-farmacos-pt.js')], { stdio: 'pipe' });
  ok('nomes de fármacos em português no Mural (topiramato, semaglutida...), sem mexer em estudo nem trecho em inglês');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos nomes de fármacos em português (lib/farmacos-pt.js) falhou:\n' + out);
}

// PODCASTS: EPISÓDIO OUVIDO (27/11/2026). Sugestão de uma aluna, repassada pelo professor: marcar como concluído,
//      como nos cursos e nos Resumos. Botão no cartão, marca sozinho a partir de 80% do áudio, pessoal e sincronizado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcasts-ouvidos.js')], { stdio: 'pipe' });
  ok('Podcasts: "Marcar como ouvido", automático a partir de 80% do áudio, sincronizado, "Ocultar os já ouvidos"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos podcasts ouvidos (index.html) falhou:\n' + out);
}

// DIRETRIZES: GRAU EM SELOS (27/11/2026). Professor: "Essa sigla GPP, forte, não ficou bom". Só na leitura.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-diretriz-selos.js')], { stdio: 'pipe' });
  ok('Diretrizes: "GPP"/"Forte ⊕⊕◯◯"/"EBR ❖❖❖❖" em selos em português, só na leitura');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos selos de grau das Diretrizes (index.html) falhou:\n' + out);
}

// SAIR SÓ DESTE APARELHO (27/11/2026). Professor: "Está saindo do meu iPhone mesmo antes das 48h [...] saindo do
// meu painel em alguns desktops diferentes?". O signOut() sem escopo derrubava todos os aparelhos da conta.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-sair-so-deste-aparelho.js')], { stdio: 'pipe' });
  ok('"Sair" e a saída por inatividade encerram só a sessão deste aparelho (o iPhone não cai junto)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do "Sair" só deste aparelho (index.html) falhou:\n' + out);
}

// BANCO EMBARALHADO (28/11/2026). Professor: "as questões de cada uma delas estão vindo em sequência, ao invés de vir
// embaralhadas. Embaralhar também no aplicativo".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-banco-embaralhado.js')], { stdio: 'pipe' });
  ok('Banco de questões embaralhado a cada "Estudar" (site e app), sem mexer na ordem guardada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Banco embaralhado (index.html) falhou:\n' + out);
}

// LINGUAGEM CENTRADA NA PESSOA (28/11/2026). Professor: "Troque todos os termos diabético para paciente com diabetes"
// e "paciente obeso [...] trocar para paciente com obesidade".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-linguagem-pessoa.js')], { stdio: 'pipe' });
  ok('Linguagem: sem "diabético"/"obeso" para a pessoa no texto das telas e na base de referência da IA');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da linguagem centrada na pessoa (index.html) falhou:\n' + out);
}

// "COM HIPERTENSÃO" E ® NO NOME COMERCIAL (21/12/2026). Professor: "Sempre trocar na plataforma hipertensa por
// portadora de hipertensão ou com hipertensão [...] se tiver o nome da medicação, colocar [...] o símbolo de marca registrada."
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-hipertensao-marca.js')], { stdio: 'pipe' });
  ok('Linguagem: "com hipertensão" em vez de "hipertenso(a)" e ® no nome comercial (IA, Mural, radar, skills, pente-ia)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão de "hipertenso(a)" / marca registrada falhou:\n' + out);
}

// OSCE EM MÚLTIPLA ESCOLHA (29/11/2026). Professor: "não tem sentido esse pontos a melhorar, tendo em vista que foi formato
// de múltipla escolha" e, sobre "Faltou explicitar…" na Conduta, "o aluno não teve a opção de escrever e detalhar".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-osce-relatorio-mc.js')], { stdio: 'pipe' });
  ok('OSCE: relatório da múltipla escolha sem "Pontos a melhorar" nem "faltou explicitar"; "Onde errou" só com erro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do relatório do OSCE em múltipla escolha (index.html) falhou:\n' + out);
}
// BARRA DE BAIXO NO CELULAR (29/11/2026). Professor, aprovando a prévia: "Pode ser assim" (Início, Cursos, Resumos,
// Questões e Mais; some nas telas com botões embaixo, com teclado aberto e com vídeo tocando).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-barra-inferior.js')], { stdio: 'pipe' });
  ok('Barra de baixo no celular: 5 botões, só para o aluno logado, some no chat/OSCE/simulado/flashcards e com teclado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da barra de baixo do celular (index.html) falhou:\n' + out);
}
// BARRA DE BAIXO NO PAINEL DO PROFESSOR (21/12/2026). Professor, no iPhone: "deixar aqueles botões suspensos [...] que
// existe no painel do aluno [...] O de videoaulas, o painel analítico ou de estudantes [...] E algo que você sugira também".
// Painel, Estudantes, Videoaulas, Questão do Dia e Mais (menu do professor); a barra do aluno segue desligada ali.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tabbar-professor.js')], { stdio: 'pipe' });
  ok('Barra de baixo do professor no celular: Painel, Estudantes, Videoaulas, Questão do Dia e Mais (abre o menu), só no modo professor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da barra de baixo do painel do professor (index.html) falhou:\n' + out);
}
// ANIMAÇÃO NA TROCA ENTRE OS BOTÕES DAS BARRAS DE BAIXO (21/12/2026). Professor: "As trocas entre os botões dá para fazer
// em formato de animação?" e "essa animação sendo tanto no painel do professor como também do aluno". Destaque que
// desliza, ícone que cresce e volta, tela que entra esmaecendo; "reduzir movimento" deixa tudo instantâneo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tabbar-animacao.js')], { stdio: 'pipe' });
  ok('Animação das barras de baixo (aluno e professor): destaque desliza até o botão tocado, ícone cresce, tela esmaece; reduzir movimento zera');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da animação das barras de baixo do celular (index.html) falhou:\n' + out);
}
// MENU LATERAL NOVO (29/11/2026). Professor, entre duas prévias (escura e clara): "a clara". Ícones de traço, grupos que
// recolhem, um só item aceso, busca no topo (Ctrl K), faixa só de ícones, Chat IA em destaque e rodapé com Perfil/Suporte/Feedback.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-menu-lateral.js')], { stdio: 'pipe' });
  ok('Menu lateral novo: ícones de traço, grupos que recolhem, busca com Ctrl K, faixa recolhida e avisos de revisão/Questão do Dia');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do menu lateral novo (index.html) falhou:\n' + out);
}
// VIDEOAULAS NUM LUGAR SÓ (13/12/2026). Professor: "as videoaulas dos resumos tá muito escondido [...] talvez um botão
// de atalho da plataforma ou uma ferramenta"; prévia aprovada. Item no menu abaixo de Áreas, atalho em Áreas, busca nos
// tópicos e "Continuar assistindo", com o mesmo acesso da aba Videoaulas do capítulo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-videoaulas-atalho.js')], { stdio: 'pipe' });
  ok('Videoaulas num lugar só: item no menu, atalho em Áreas, acesso Gold/Standard/degustação, busca no tópico e continuar assistindo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da tela Videoaulas (index.html) falhou:\n' + out);
}
// DEPOIMENTOS DOS ALUNOS NA PÁGINA INICIAL (08/12/2026). Só entra o que o próprio aluno autorizou
// a publicar, com o nome que ele escreveu.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-depoimentos-home.js')], { stdio: 'pipe' });
  ok('Depoimentos na página inicial: autorização na janela, seção entre Quem ensina e Planos, cada cartão assinado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos depoimentos da página inicial (index.html) falhou:\n' + out);
}
// ÁREAS NO PAINEL DO PROFESSOR (08/12/2026). Professor: "as diretrizes e os resumos numa ferramenta
// só… que fique exatamente igual, tanto no painel do professor como no painel do aluno".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-areas-painel.js')], { stdio: 'pipe' });
  ok('Áreas no painel do professor: um item de menu, nomes antigos ainda abrem, aba = recorte do editor, telas iguais às do aluno');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das Áreas no painel do professor (index.html) falhou:\n' + out);
}
// MENU DO PROFESSOR NO FORMATO NOVO (29/11/2026). Professor: "A mudança do layout não entrou no painel do professor.
// Modifique aqui também." Mesmos grupos que recolhem, faixa só de ícones e rodapé com Perfil/Suporte/Sair.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-menu-professor.js')], { stdio: 'pipe' });
  ok('Menu do professor no formato novo: 4 grupos que recolhem, as 23 seções, faixa recolhida e rodapé com Sair');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do menu do professor (index.html) falhou:\n' + out);
}
// GRIFO NO PAINEL DO PROFESSOR (29/11/2026). Professor: "a parte de grifar só entrou no painel do aluno, deixe também
// no painel do professor". Resumos e Diretrizes do painel, "Meus grifos" em janela, editor nunca grifado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-grifo-professor.js')], { stdio: 'pipe' });
  ok('Grifo também no painel do professor (Resumos e Diretrizes), com "Meus grifos" em janela e sem grifar o editor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do grifo no painel do professor (index.html) falhou:\n' + out);
}
// TELAS DO PAINEL DO PROFESSOR NO FORMATO NOVO (29/11/2026). Professor, sobre as prévias: "Aprovo todas as pendencias".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-painel-telas-novas.js')], { stdio: 'pipe' });
  ok('Painel do professor: Analytics com "Para agir hoje" e Banco de questões em tabela (busca, mais novas primeiro, questão ao lado)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das telas novas do painel do professor (index.html) falhou:\n' + out);
}
// TELAS DO ALUNO NO FORMATO NOVO (30/11/2026). Professor: "Melhorar o layout dessas duas ferramentas no painel do
// aluno", "Melhorar o layout também desses dois" e "Layout dos podcasts também".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-telas-aluno-novas.js')], { stdio: 'pipe' });
  ok('Aluno: Diretrizes, Flashcards e Mapas na grade dos Resumos; Cursos com progresso e "Em breve"; Podcasts com o número em selo');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das telas novas do aluno (index.html) falhou:\n' + out);
}
// HLS NATIVO SÓ NA APPLE (30/11/2026). Aula da EMC "Não foi possível carregar a videoaula" no Chrome: o Chrome passou a
// dizer "maybe" para .m3u8 e o player nativo dele não abre as aulas da EndoTEEM. Fora da Apple, hls.js.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-hls-nativo-apple.js')], { stdio: 'pipe' });
  ok('Vídeo: HLS nativo só no Safari/iPhone; Chrome e os demais pelo hls.js');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do HLS nativo (index.html) falhou:\n' + out);
}
// TOPO DO CAPÍTULO (30/11/2026): só caminho e título no topo, o mesmo formato no aluno e tempo de leitura em todo
// capítulo e diretriz.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-cabecalho-capitulo.js')], { stdio: 'pipe' });
  ok('Capítulo: topo desafogado, aluno no formato do professor e tempo de leitura');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do topo do capítulo (index.html) falhou:\n' + out);
}
// DASHBOARD SEM "0 DE 4.000" DURANTE A CARGA (30/11/2026). Professor: "O banco de questões está aparecendo como 0
// questões e depois de uns 10 segundos ele atualiza para o normal".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-dashboard-carregando.js')], { stdio: 'pipe' });
  ok('Dashboard: enquanto as questões e os Resumos chegam, o card mostra só o total');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Dashboard durante a carga (index.html) falhou:\n' + out);
}
// MURAL: GERAR O TEXTO COM IA TAMBÉM AO EDITAR (30/11/2026). Professor: "Quando cliquei para editar, não apareceu a
// opção de jogar o link da url e gerar texto por IA".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-ia-editar.js')], { stdio: 'pipe' });
  ok('Mural: "Gerar texto com IA" (URL ou arquivo) também no editor do card');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da IA ao editar o mural (index.html) falhou:\n' + out);
}
// BREAKING NEWS PUBLICADA À MÃO COM LINK DE IMPRENSA (28/12/2026). Professor: "saiu de uma fonte não oficial". O painel
// avisa antes de publicar; quem publica pode seguir.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-breaking-fonte-oficial.js')], { stdio: 'pipe' });
  ok('Breaking News no painel: alerta quando o link não é de fonte oficial');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do alerta de fonte da Breaking News (index.html) falhou:\n' + out);
}
// CANTO DO TOPO NOVO (01/12/2026; o professor aprovou montar a prévia): perfil num bloco (avatar redondo com as iniciais
// e o anel do plano, "Gold · Médico(a) Residente" e o menu da conta), Chat IA discreto e o sininho de novidades com as
// mesmas fontes do Dashboard. O painel do professor tem o mesmo bloco, sem plano.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-cabecalho-perfil.js')], { stdio: 'pipe' });
  ok('Canto do topo: perfil com anel do plano e menu (Esc, clique fora), Chat IA discreto e sininho com as novidades do Dashboard');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do canto do topo (index.html) falhou:\n' + out);
}

// CÓPIA ENDODIRECT DE QUESTÃO DO TEEM (28/11/2026). Professor: "Pode deixar conforme você sugeriu" (para quem tem o
// EndoTEEM, a cópia sai do Banco quando a original TEEM está nele; nada é apagado).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-copia-teem.js')], { stdio: 'pipe' });
  ok('Banco: cópia ENDODIRECT de questão do TEEM some para quem tem o EndoTEEM');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da cópia do TEEM no Banco (index.html) falhou:\n' + out);
}

// CÓDIGO DA QUESTÃO SÓ NO PAINEL DO PROFESSOR (28/11/2026). Professor: "Retirar o código da questão do painel dos
// alunos, deixar mostrando somente no painel do professor."
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-codigo-so-professor.js')], { stdio: 'pipe' });
  ok('Banco: aluno vê só a instituição; código e dificuldade só no painel do professor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do código da questão só no painel do professor (index.html) falhou:\n' + out);
}

// TEMA DENTRO DA SUBESPECIALIDADE NO BANCO (28/11/2026). Professor: "após ele escolher a subespecialidade, por exemplo,
// adrenal, deixar um filtro também para escolher ... hiperaldosteronismo ... Cushing ... incidentaloma adrenal".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-banco-tema.js')], { stdio: 'pipe' });
  ok('Banco: filtro de tema dentro da subespecialidade (aluno e painel do professor)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do filtro de tema do Banco (index.html) falhou:\n' + out);
}

// IA DE FUNDO SEM API COBRADA À PARTE (30/11/2026). Professor: "nunca utilizar execução de API sendo cobrada à parte";
// página/card do Mural, discussões, resumo do radar e Breaking News passam para a tarefa diária do Claude Code. As
// ferramentas do aluno (api/ai.js) seguem na API.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ia-fundo-desligada.js')], { stdio: 'pipe' });
  ok('IA de fundo desligada: Mural, discussões, radar e notícias sem API; newsletter só com resumo pronto e sem o próprio domínio');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da IA de fundo desligada (refresh-radar, lib/radar, lib/news, lib/newsletter, index.html) falhou:\n' + out);
}

// TAREFA DIÁRIA DO CLAUDE CODE (30/11/2026): as ferramentas de .claude/skills/mural-claude-code/ montam o resumo do radar,
// as Breaking News, a página + card do Mural e as discussões com as MESMAS funções do servidor, sem rede na validação e
// sem a API cobrada à parte; o SQL gerado faz backup por item, respeita as janelas do radar e confere por md5.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tarefa-claude-code.js')], { stdio: 'pipe' });
  ok('tarefa diária do Claude Code: radar, notícias, Mural e discussões como o servidor gravaria, sem API e sem rede na validação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da tarefa diária do Claude Code (.claude/skills/mural-claude-code, lib/mural-artigo, lib/fulltext) falhou:\n' + out);
}

// Regras da tarefa do Claude Code achadas na 1ª rodada e pedidas pelo professor em 30/11/2026: semAbstract sem resumo,
// notícias 'fora' registradas (news_fora), carta/resposta/editorial/comentário/Perspective/errata e comunicado fora do
// critério para o radar_hidden, journalrss sem PMID/PMC com página + card a partir do resumo publicado, teto de 25 e SQL
// por artigo no Mural, e o RE_VETADAS com fronteira de palavra acentuada ("não diabética" passa).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tarefa-claude-code-regras.js')], { stdio: 'pipe' });
  ok('tarefa do Claude Code: regras de 30/11 (cartas/editoriais, comunicados, notícias fora, journalrss, semAbstract)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das regras da tarefa do Claude Code (.claude/skills/mural-claude-code, lib/mural-artigo RE_VETADAS) falhou:\n' + out);
}

// Literal jsonb do lote com um item por linha (11/12/2026): o gravar.sql de 5 artigos vinha numa linha única de ~65 kB,
// que não cabe numa chamada do conector do Supabase. P.jbLinhas quebra entre os itens do array JSON, sem mudar o jsonb
// gravado nem o md5 dele.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-sql-linhas.js')], { stdio: 'pipe' });
  ok('tarefa do Claude Code: gravar.sql do lote com uma linha por artigo (sem linha gigante)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('o SQL do lote do Mural voltou a sair numa linha única (.claude/skills/mural-claude-code/ponte.js jbLinhas):\n' + out);
}

// Mural e discussões gravados pela tabela de espera (01/01/2027): o texto sobe do arquivo por HTTP e o SQL só lê o lote,
// com o mesmo backup, guarda e conferência por md5.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-carga-espera.js')], { stdio: 'pipe' });
  ok('tarefa do Claude Code: Mural e discussões pela tabela de espera (SQL curto, mesma conferência)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('a gravação do Mural pela tabela de espera quebrou (.claude/skills/mural-claude-code/ponte.js gravarEspera):\n' + out);
}

// Card do Mural de antes de 06/12/2026: o slide 2 mostra resultados e conclusão, nunca só os botões (01/01/2027)
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-card-antigo.js')], { stdio: 'pipe' });
  ok('Mural: o card antigo mostra resultados e conclusão no slide 2');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('o slide 2 do card antigo do Mural voltou a sair vazio (index.html muralCardAntigo):\n' + out);
}

// Ficha rápida do Mural: a amostra é o número de participantes, nunca um resultado (01/01/2027)
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-ficha-amostra.js')], { stdio: 'pipe' });
  ok('Mural: a ficha rápida mostra a amostra, nunca um resultado do ensaio');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('a linha "Amostra" da ficha do Mural voltou a mostrar resultado (index.html muralAmostra):\n' + out);
}

// Lacunas do critério de inclusão do Mural achadas na rodada da noite de 11/12/2026 (17 de 39 artigos tinham de ficar
// fora e a regra apontava só 3): INCLUI_SEMPRE valia também para o "tipo de estudo" do radar, e um rótulo errado dele
// anulava todo o critério; "pré-clínico" não conhecia animal de produção nem o título in vitro terminado em "… cells";
// "estudo genético" não via colocalização nem QTL. Com a trava do "fase I/III", que é fase 3 também e entra.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-criterio-mural-lacunas.js')], { stdio: 'pipe' });
  ok('critério do Mural: rótulo errado do radar não anula a exclusão, animal de produção e in vitro fora, fase I/III entra');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do critério de inclusão do Mural (.claude/skills/mural-claude-code/ponte.js foraDoCriterio):\n' + out);
}

// Cabeçalho da discussão do Mural (professor, 12/12/2026: "Aplicação clínica" — "melhor"): o molde deixou de pedir
// "## O que isto muda na prática", da família de título retórico que o pente de jargão proíbe. As 425 discussões
// gravadas foram trocadas no banco (etapa disc_titulo); este teste trava o molde das próximas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-discussao-titulo.js')], { stdio: 'pipe' });
  ok('discussão do Mural: molde com "## Aplicação clínica" e sem "O que isto muda na prática"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('o molde da discussão do Mural voltou ao cabeçalho antigo (lib/discussao.js montarPrompt):\n' + out);
}

// Breaking News oficial da checagem de notícias notifica NA HORA (professor, 11/12/2026: "Deve sair
// concomitantemente a hora que for publicado no mural"). Antes ela esperava a rodada seguinte do radar.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-push-breaking-radar.js')], { stdio: 'pipe' });
  ok('Breaking News da checagem de notícias: push na hora pela rota, um por dia, sem repetir na rodada do radar');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('o push da Breaking News da checagem de notícias voltou a esperar o radar (supabase/push-breaking-radar-na-hora.sql):\n' + out);
}

// Pente fino de 12/12/2026 no texto da interface ("faça um pente fino completo… Se sim, conserte tudo"): "basta",
// "não basta", "liga" (associação), "é essencial" e o rótulo "O que muda na prática" fora da tela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-pente-fino-interface.js')], { stdio: 'pipe' });
  ok('pente fino da interface: sem "basta", "liga" (associação), "é essencial" nem "O que muda na prática"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('expressão da lista do professor voltou ao texto da interface (index.html):\n' + out);
}

// Pedidos de 12/12/2026 (prints do Mural): card recolhido com o quadro Resultado espremido (DCRM 3.0) e notícias
// da FDA com título em inglês ("a notícia toda e até o título, deixa tudo em português").
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-recolhido-e-noticia-pt.js')], { stdio: 'pipe' });
  ok('card recolhido com o quadro Resultado inteiro e notícia com título em português');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('card recolhido ou título da notícia voltou ao defeito de 12/12/2026:\n' + out);
}

// Abas da área em barra (professor, 12/12/2026, opção B da prévia), nos painéis do aluno e do professor.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-area-abas-barra.js')], { stdio: 'pipe' });
  ok('abas da área em barra (Nesta área · Diretrizes · Capítulos · Artigos) no aluno e no professor');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('abas da área saíram da barra aprovada em 12/12/2026:\n' + out);
}

// Ajustes de 13/12/2026: sem "Comunicação" no Mural do professor, demonstração sem a faixa de avisos, nome dos estudos
// menor e Voltar dos flashcards igual ao dos mapas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-ajustes-13-12.js')], { stdio: 'pipe' });
  ok('ajustes de 13/12: cabeçalho do Mural, faixa de avisos na demonstração, nome dos estudos e Voltar dos flashcards');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('ajustes de 13/12/2026 desfeitos:\n' + out);
}

// Animações aprovadas em 12/12/2026: pílula das abas de formato (aluno e professor) e card do Mural que abre deslizando.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-animacoes-abas-card.js')], { stdio: 'pipe' });
  ok('animações: pílula das abas de formato e card do Mural que abre e fecha deslizando');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('animações das abas de formato ou do card do Mural saíram do aprovado em 12/12/2026:\n' + out);
}

// REVISÃO NO FORMATO NOVO (01/12/2026; professor: "vamos melhorar também o layout aqui das revisões, deixá-lo mais
// moderno, e mais funcional e bonito"): sessão de hoje com anel, números como atalhos, previsão de 7 dias pelas datas
// de vencimento, lista com busca e filtros, reset no menu ⋯ com confirmação. A agenda (srUpdate, fila, 20 novos/dia)
// tem impressão fixa no teste: a tela nova não pode mexer nela.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-revisao-layout.js')], { stdio: 'pipe' });
  ok('Revisão no formato novo: agenda intacta, sessão de hoje igual à fila, previsão pelas datas, filtros, reset com confirmação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da Revisão no formato novo (index.html, painel panel-sr) falhou:\n' + out);
}

// MURAL NOS PROTÓTIPOS APROVADOS (06/12/2026): card recolhido e completo, e a página do artigo em duas colunas.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-prototipo.js')], { stdio: 'pipe' });
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-card-altura.js')], { stdio: 'pipe' });
  ok('Mural nos protótipos: tipo de estudo colorido, mecanismo, nível em bolinhas, página em 2 colunas com ficha e "Na prática"');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Mural nos protótipos (index.html + lib/mural-artigo.js) falhou:\n' + out);
}

// TELAS DE "MEU ESTUDO" (06/12/2026; professor: "Diminua um pouco o tamanho dos botões aqui no cronograma semanal.
// Melhora também o layout aqui do caderno de erros e do plano de estudos" e, na Questão do Dia, "Deixa aparecendo
// apenas 5 por página e a figura sempre centralizada na questão").
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-telas-estudo-layout.js')], { stdio: 'pipe' });
  ok('Meu estudo: Cronograma compacto, Caderno de erros no formato da Revisão, Plano em duas colunas, figura da questão centralizada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das telas de Meu estudo (Cronograma, Caderno de erros, Plano de estudo, figura da Questão do Dia) falhou:\n' + out);
}

// SIMULADO SÓ DO BANCO DE QUESTÕES (01/12/2026). Professor: "vamos retirar esses botões de fonte de IA, provas e misto,
// porque o simulado agora vai ser só baseado no banco de questões da plataforma. E aí vamos inserir um novo filtro, que é
// de questões objetivas, discursivas ou ambos." Sorteio do provasPool, discursiva com caixa de texto e autoavaliação.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-simulado-banco.js')], { stdio: 'pipe' });
  ok('simulado só do banco: sem Fonte/IA, filtro de tipo, sorteio, discursiva com caixa de texto e autoavaliação, correct inteiro');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do Simulado só do banco (index.html) falhou:\n' + out);
}

// FILTRO "PERIÓDICO" DO MURAL SEM REVISTA REPETIDA (02/12/2026). Professor, com prints do filtro: a mesma revista
// aparecia duas vezes ("Metabolism" e "Metabolism: Clinical and Experimental", "The Lancet" e "Lancet (London,
// England)", "Obesity" e "Obesity Early View") — nome do PubMed × rótulo do RSS da editora. Decisão dele:
// "deixa padronizado mesmo, ao invés de excluir" — nenhuma revista sai do radar; some só o nome repetido.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-filtro-periodico.js')], { stdio: 'pipe' });
  ok('filtro Periódico do Mural: uma entrada por revista, nenhuma revista fora do radar');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do filtro Periódico do Mural (index.html + lib/radar.js) falhou:\n' + out);
}

// REVISTAS DE MAIOR FATOR DE IMPACTO SEMPRE CHEGAM AO ALUNO (02/12/2026). O card "Destaques: NEJM e Lancet"
// mostrava um artigo de julho porque a entrega ao aluno é janelada nos 200 mais recentes e esses 200 cobrem só
// 10 dias — 1 dos 200 era de NEJM/Lancet. Cota de 5 POR REVISTA fora da janela (supabase/
// revistas-prioritarias-no-aluno.sql) + muralJournalRank corrigido (os postos 3 e 4 nunca eram alcançados).
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-revistas-prioritarias.js')], { stdio: 'pipe' });
  ok('revistas prioritárias: cota por revista no servidor, postos corrigidos no cliente, listas espelhadas');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das revistas prioritárias (index.html + supabase/revistas-prioritarias-no-aluno.sql) falhou:\n' + out);
}

// TIPOS DE ESTUDO NO MURAL (02/12/2026). Professor: "não precisa publicar relatos de casos, série de casos, etc,
// esses artigos de menor evidência científica"; "pode até tirar esse estudo genético"; "ensaio clínico pode ficar na
// mesma categoria de estudo original ... um estudo da cagrisema ... entra como ensaio clínico randomizado fase 3".
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mural-tipos-de-estudo.js')], { stdio: 'pipe' });
  ok('tipos do Mural: genético/relato fora, Ensaio Clínico fundido em Estudo Original, hierarquia intacta (fase 3 à frente)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão dos tipos de estudo do Mural (index.html + lib/radar.js + skill mural-claude-code) falhou:\n' + out);
}

// CORTE CLÍNICO COM "<" E ">" NÃO É HTML (02/12/2026). Achado na rodada diária do Mural: /<[^>]*>/g apagava tudo
// entre um "<" e o ">" seguinte do mesmo campo — "HbA1c <7% nos que tinham TSH >10 mUI/L" virava "HbA1c 10 mUI/L",
// em silêncio e ANTES da conferência de números. Corrigido em lib/mural-artigo.js, lib/radar.js e lib/news.js.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-corte-clinico-nao-some.js')], { stdio: 'pipe' });
  ok('corte clínico (< e >) sobrevive à limpeza de HTML no texto escrito e no texto-fonte');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do corte clínico (lib/mural-artigo.js, lib/radar.js, lib/news.js) falhou:\n' + out);
}

// PROIBIÇÃO E ALERTA ENTRAM COMO COMUNICADO (02/12/2026). Professor, sobre "Anvisa proíbe tirzepatida, retatrutida e
// GHK-CU sem registro", que a rotina diária deixou de fora: "Esse tipo de notícia é interessante colocá-la como
// comunicado". A regra de 30/11 só admitia aprovação/registro/indicação nova e lançamento comercial.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-noticia-restricao.js')], { stdio: 'pipe' });
  ok('notícias: proibição e alerta da Anvisa/FDA entram como Comunicado; Breaking News segue só para aprovação');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da categoria de restrição (skill mural-claude-code, lib/news.js) falhou:\n' + out);
}

// HIERARQUIA DE TÍTULOS (02/12/2026). mdToHtml transformava TODO título (# a ####) em <h3>: seção e subseção saíam
// idênticas nos 55 itens grandes do acervo. E htmlToMd devolvia '## ' para qualquer h1..h6, então editar um Resumo no
// painel rebaixava todo '###' para '##' — perda de dado, não só defeito visual. O corpo do aluno é `.dir-texto`
// sozinha (o editor é `wys-edit dir-texto`), por isso o CSS novo nomeia os dois.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-hierarquia-de-titulos.js')], { stdio: 'pipe' });
  ok('títulos: ## → h2, ### → h3, #### → h4; a ida e volta do editor preserva o nível e o corpo do aluno tem o CSS');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da hierarquia de títulos (mdToHtml, htmlToMd e o CSS do corpo da diretriz) falhou:\n' + out);
}

// ESTUDAR FLASHCARDS EM TELA CHEIA (06/12/2026). Pedido do professor: "esse botão de estudar dos
// mapas mentais, acho que pode ficar igual, semelhante ao dos mapas mentais, que abre em tela
// cheia". O #fc-study vai para o <body> e tem de VOLTAR ao sair, abaixo do login e dos avisos.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-flashcards-tela-cheia.js')], { stdio: 'pipe' });
  ok('flashcards: estudar abre em tela cheia, volta ao lugar ao sair e fica abaixo do login e dos avisos');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do estudo de flashcards em tela cheia falhou:\n' + out);
}

// MAPA MENTAL SEM BOTÃO "SALVAR" PARA O ALUNO (06/12/2026). Pedido do professor: "não precisa esse
// botão salvar, porque automaticamente, quando o aluno editar, terminar de editar, automaticamente
// já pode salvar". 🧨 O mesmo saveMM PUBLICA para todos no painel do professor: o botão fica lá, e
// o automático não roda lá.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-mapa-mental-salva-sozinho.js')], { stdio: 'pipe' });
  ok('mapa mental: o aluno não aperta Salvar (guarda ao concluir e ao fechar); o painel do professor segue com o botão');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do salvamento automático do mapa mental falhou:\n' + out);
}

// COORDENADA DE GENÉTICA NA CONFERÊNCIA DE NÚMEROS (06/12/2026). "c.1189" virava "c0.1189" na
// normalização da fonte, e o 1189 que o redator copiou do artigo era acusado de estar fora do texto.
// O sinal que protege o aluno de número inventado apontava para o lugar errado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-coordenada-genetica.js')], { stdio: 'pipe' });
  ok('conferência de números: c./g./p. de genética sobrevive, e "p<.001" continua virando 0.001');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da normalização de números (lib/mural-artigo.js) falhou:\n' + out);
}

// LEGENDA DA IMAGEM SEM A FICHA TÉCNICA (06/12/2026). Pedido do professor com print da Questão do
// Dia: a cauda "Open-i · PMID … · CC BY" sai da legenda e fica só autor, revista e ano. 🧨 O corte é
// no DESENHO; a referência inteira continua gravada, e mover o corte para a gravação perde o dado.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-legenda-imagem.js')], { stdio: 'pipe' });
  ok('legenda da imagem: autor/revista/ano na tela, repositório e PMID só no banco');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da legenda da imagem (igShortRef/igFormatImgRef) falhou:\n' + out);
}

// TAMANHO DO TEXTO (19/12/2026). Um aluno pediu ao suporte para aumentar a letra ao ler no celular. Normal, Grande e
// Maior no card "Aparência" do Perfil, guardado só no aparelho e aplicado no <html> ANTES de pintar (tudo em rem
// acompanha). 🧨 Valor estranho no aparelho tem de virar "normal", não um font-size inválido.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-tamanho-texto.js')], { stdio: 'pipe' });
  ok('tamanho do texto: aplicado antes de pintar (100%, 112,5%, 125%), valor inválido = normal, botões no Perfil ligados');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do tamanho do texto (script do <head>, card Aparência do Perfil) falhou:\n' + out);
}

// QUESTÃO DO DIA NO PAINEL DO PROFESSOR (21/12/2026). Professor, no iPhone: os botões "Como o aluno vê", "Nova questão"
// e "Pedir lote de questões" lado a lado, e no lugar da arte do story a próxima da fila "descrita por inteiro"; "se for
// preciso editar, clica no botão editar". 🧨 O Editar abre o formulário de sempre, não um editor novo.
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-painel-texto.js')], { stdio: 'pipe' });
  ok('Questão do Dia (professor): três botões numa linha, a próxima da fila inteira com o gabarito, Editar no formulário de sempre, sem a arte do story de cara');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da Questão do Dia no painel do professor falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-qotd-fila-paginas.js')], { stdio: 'pipe' });
  ok('Questão do Dia (professor): fila em páginas (5, 10 ou 20; padrão 5) e figuras do cartão em tamanho contido');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da Questão do Dia no painel do professor falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-enunciado-paragrafos.js')], { stdio: 'pipe' });
  ok('Banco, simulado e busca: enunciado em parágrafos e sem a subespecialidade para o aluno');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do enunciado em parágrafos falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcast-arquivo.js')], { stdio: 'pipe' });
  ok('Podcasts: episódio pelo arquivo de áudio completo, sem importar o feed do Spotify');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do podcast pelo arquivo de áudio falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcast-assinantes.js')], { stdio: 'pipe' });
  ok('Podcasts: episódio completo só para assinantes (bucket privado, endereço assinado, cadeado)');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do podcast só para assinantes falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcast-tela.js')], { stdio: 'pipe' });
  ok('Podcasts: tela do episódio (áudio do card, capítulos, voltar) e Compartilhar nos dois painéis');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da tela do episódio falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-podcast-link.js')], { stdio: 'pipe' });
  ok('Podcasts: link do episódio (/podcast/<slug>), página pública e abertura na plataforma');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do link do episódio falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-publico-novidades.js')], { stdio: 'pipe' });
  execFileSync(process.execPath, [path.join('scripts', 'test-assistente-card.js')], { stdio: 'pipe' });
  ok('Mensagem do dia para o WhatsApp (/novidades): sem gabarito, janela fixa e só aviso marcado');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão da mensagem do dia falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-osce-banco.js')], { stdio: 'pipe' });
  ok('OSCE com banco de casos: correção das dissertativas, rascunho só para o professor, tabela fechada');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do banco de casos do OSCE falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-assistente-tito.js')], { stdio: 'pipe' });
  ok('Tito, o assistente do canto: aula, tema e tela sem IA; pergunta clínica ao Chat IA');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão do assistente Tito falhou:\n' + out);
}
try {
  execFileSync(process.execPath, [path.join('scripts', 'test-duas-letras.js')], { stdio: 'pipe' });
  ok('Banco, simulado, busca e caderno de erros: questão com duas letras aceitas pela banca');
} catch (e) {
  const out = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
  fail('regressão das duas letras aceitas falhou:\n' + out);
}

if (errors) { console.error(`\n${errors} verificação(ões) falharam.`); process.exit(1); }
console.log('\nTodas as verificações passaram.');
