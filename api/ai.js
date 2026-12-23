// MODELOS: quais ids valem, o remapeamento dos antigos e o que cada modelo precisa no
// corpo da requisição moram em lib/modelos-ia.js (um lugar só para api/ai.js, a discussão,
// o radar e as notícias). Histórico que continua valendo:
//  - 2026-07-13: `claude-sonnet-4-6` parou de responder e, por ser o padrão, derrubou
//    todos os geradores. Por isso o id que vem do cliente E o da env passam pela mesma
//    normalização: id inválido cai no padrão em vez de quebrar.
//  - 2026-07-25: o professor pôs todos os geradores no Opus ("deixa os geradores de IA com
//    modelo opus 4.8").
//  - 2026-11-09: geração 5.5. O padrão passa a ser o Opus 5.5 (mais barato que o 4.8) e os
//    ids antigos são remapeados para os novos (o index.html em cache ainda manda
//    `claude-opus-4-8`).
const { normModelo, montarCorpo, cabecalhos, lerResposta, mensagemRecusa } = require('../lib/modelos-ia');
// ⚠️ O padrão dos geradores NÃO segue mais a env ANTHROPIC_MODEL (09/11/2026). Ela é do radar
// e das notícias (Sonnet), e o cofre registrou em 28/07 que estava com um Sonnet: usada aqui,
// todo gerador que não pede modelo (flashcards, mapas, OSCE, chat…) rodava em Sonnet, contra a
// decisão do professor de pôr TODOS os geradores no Opus. Env própria, se um dia precisar.
const DEFAULT_MODEL = normModelo(process.env.AI_GERADORES_MODEL) || 'claude-opus-5-5';
// Esforço dos geradores no Opus 5.5 (o raciocínio não desliga mais; ver lib/modelos-ia.js).
// MEDIDO em 09/11/2026 na prévia, com os pedidos reais (2ª rodada, cache quente):
//   questão do dia 10 s (4.8: 15 s) · OSCE 26 s (4.8: 26 s) · flashcards 20 s (4.8: 25 s)
//   chat 20 s, resposta COMPLETA (o 4.8 cortava em 1.200 tokens) · prescrição 34 s.
// Em `medium` o OSCE levou 46–61 s e estoura o teto de 59 s do cliente. Ver cofre/Decisões.md.
const ESFORCO_GERADORES = 'low';
// Grounding opcional por PubMed (módulo — não conta como função serverless).
const { pubmedGround, formatSources } = require('../lib/pubmed');
// Busca server-side de um link p/ resumo (módulo lib/ — não conta como função).
const { fetchArticleText } = require('../lib/fetch-article');
// Formulário/caixa de suporte do app (e-mail via Resend + tickets no Supabase;
// módulos lib/ — não contam como função serverless).
const { sendSupportEmail, storeSupportTicket, listSupportTickets, listMyTickets, replySupportTicket } = require('../lib/support');
const { sendToEmail } = require('../lib/push');
const { adminFromReq, userFromReq } = require('../lib/admin-auth');
const { licencaOpeni, baixarImagemOpeni } = require('../lib/openi-imagem');
// Exclusão de conta pelo aluno e conta de revisão das lojas (módulos lib/).
const { excluirConta } = require('../lib/excluir-conta');
const { contaRevisao } = require('../lib/conta-revisao');
const { testarChaveApple } = require('../lib/apple-revogar');
// Bunny Stream: envio das aulas novas e limpeza dos MP4, com a chave de cada biblioteca na Vercel.
const { bunnyAcao, tarefaValida } = require('../lib/bunny');
// OSCE com banco de casos: confere a resposta dissertativa contra a lista fixa do caso.
const { corrigirOsce } = require('../lib/osce-correcao');
function pickModel(requested) {
  return normModelo(requested) || DEFAULT_MODEL;
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function clampTokens(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return 1500;
  // Teto de 8000: material rico de estudo (resumo + bullets + flashcards + mapa
  // mental de 3 níveis, ex.: importação de diretriz em PDF) chega a ~4–5k tokens
  // de saída — com o teto antigo de 4000 o JSON TRUNCAVA e a importação falhava
  // ("A IA não retornou um JSON válido"). Nenhum gerador pede mais que isto.
  return Math.max(200, Math.min(parsed, 8000));
}

// Busca de imagem de exame complementar no Open-i (NLM/NIH) — figuras do PubMed
// Central p/ ilustrar as Questões do Dia. Server-side (evita CORS na busca do JSON)
// e best-effort: qualquer falha devolve lista vazia (a questão fica sem imagem).
// Tipos de imagem do Open-i que interessam a uma questão clínica:
// x = radiografia/medicina nuclear, c = TC, m = RM, u = ultrassom, p = PET.
// ⚠️ Ficam DE FORA de propósito: `g` (gráficos) e `mc` (microscopia). Sem este
// filtro, `g` é de longe o maior balde (19.542 x 1.826 do ultrassom numa busca por
// "thyroid") e entrega curva ROC e gráfico de barras como se fosse exame — foi o
// que o professor viu em 06/08. `mc` entrega lâmina de citologia no lugar do US.
const OPENI_TIPOS = 'x,c,m,u,p';
// Fotografia clínica (`ph`), pedida à parte (tipo 'foto'): sinal visível no exame
// físico — acantose, estrias, exoftalmia, mixedema pré-tibial (pedido do professor,
// 18/10: casos clínicos com imagem). Nunca entra no balde de exames: o cliente só
// pede foto para sinal da lista IG_IMG_SINAIS e confere a legenda (igImgRelevante).
const OPENI_TIPOS_FOTO = 'ph';
// `livres` (31/10/2026): só devolve figura de licença livre (CC BY, CC0 ou domínio
// público), a única que pode entrar no produto. Como o filtro descarta muitas, pede
// mais candidatas ao Open-i e corta em `n` depois. A licença vem de `ccLicense` e
// `licenseURL` (lib/openi-imagem.js); `license`/`Rights` o Open-i não manda.
async function openiSearch(query, n, tipo, livres) {
  const OPENI = 'https://openi.nlm.nih.gov';
  const nPedido = Math.max(1, Math.min(n || 4, 8));
  const qs = new URLSearchParams({ query: String(query || '').slice(0, 300), m: '1', n: String(livres ? Math.min(nPedido * 4, 30) : nPedido), it: tipo === 'foto' ? OPENI_TIPOS_FOTO : OPENI_TIPOS });
  const abs = function (p) { p = String(p || ''); return p && p.charAt(0) === '/' ? OPENI + p : p; };
  const r = await fetch(OPENI + '/api/search?' + qs.toString(), { headers: { Accept: 'application/json' } });
  if (!r.ok) return [];
  const d = await r.json().catch(() => null);
  const list = d && Array.isArray(d.list) ? d.list : [];
  const itens = list.map(function (it) {
    const lic = licencaOpeni(it);
    return {
      img: abs(it.imgLarge || it.imgGrid150 || it.imgThumb || ''),
      thumb: abs(it.imgThumb || it.imgGrid150 || it.imgLarge || ''),
      title: String(it.title || '').slice(0, 400),
      authors: String(it.authors || '').slice(0, 300),
      journal: String(it.journal_title || '').slice(0, 200),
      date: String(it.journal_date || it.pubDate || '').slice(0, 40),
      pmid: String(it.pmid || '').slice(0, 20),
      pmcid: String(it.pmcid || '').slice(0, 30),
      articleUrl: String(it.article_URL || '').slice(0, 500),
      license: lic.licenca,
      livre: lic.livre,
      caption: String((it.image && it.image.caption) || '').slice(0, 600)
    };
  }).filter(function (x) { return x.img && (!livres || x.livre); });
  return livres ? itens.slice(0, nPedido) : itens;
}

// Base clínica PROFUNDA por subespecialidade (lib/ → não conta como função
// serverless). Ver o cabeçalho de lib/clinical-deep.js para por que ela mora no
// servidor e não no index.html.
const { deepFor, TETO_PROFUNDO, TETO_COM_ANEXO } = require('./../lib/clinical-deep');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return json(res, 405, { error: 'Metodo nao permitido.' });
  }

  // Proteção contra abuso direto do endpoint (gasta crédito Anthropic): exige
  // que a chamada venha do próprio site. O navegador envia Origin/Referer
  // automaticamente, então o app same-origin passa; chamadas externas de
  // navegador são barradas. (Camada leve; autenticação por sessão é o próximo
  // reforço — ver pendências.)
  // Valida pelo HOSTNAME (não por substring do header, que permitiria
  // "endodirect.com.br.evil.com"). Header ausente passa (clientes não-browser).
  const okHost = function (h) {
    return h === 'endodirect.com.br' || h.endsWith('.endodirect.com.br') || /^endodirect[a-z0-9-]*\.vercel\.app$/.test(h);
  };
  const hostOf = function (s) { try { return new URL(String(s)).hostname.toLowerCase(); } catch (e) { return ''; } };
  const bad = function (s) { if (!s) return false; const h = hostOf(s); return !(h && okHost(h)); };
  if (bad(String(req.headers.origin || '')) || bad(String(req.headers.referer || ''))) {
    return json(res, 403, { error: 'Origem nao autorizada.' });
  }

  // Suporte: mesma proteção same-origin deste endpoint, mas usa Resend/Supabase
  // (não Anthropic) → tratado ANTES da checagem de ANTHROPIC_API_KEY. Reuso de
  // endpoint via "kind" p/ respeitar o teto de 12 funções serverless do plano.
  {
    const sbody = parseBody(req);
    // (a) Aluno envia o formulário: salva o ticket (Supabase) E notifica por e-mail.
    if (sbody && sbody.kind === 'support') {
      const stored = await storeSupportTicket(sbody);
      const r = await sendSupportEmail(sbody);
      // Push para o professor responsável (só dúvidas roteadas). Best-effort: nunca derruba a resposta.
      try {
        if (stored && stored.assigned_email) {
          await sendToEmail(stored.assigned_email, {
            title: '🩺 Nova dúvida de aluno',
            body: (stored.subspecialty ? stored.subspecialty + ' · ' : '') + (stored.name || 'Aluno'),
            url: 'https://www.endodirect.com.br/',
            tag: 'endodirect-duvida'
          });
        }
      } catch (e) { console.error('[support] push falha:', (e && e.message) || e); }
      const ok = (stored && stored.stored) || r.sent;
      return json(res, ok ? 200 : (r.code || 400), ok ? { ok: true } : { ok: false, error: r.error });
    }
    // (b)/(c) Ações do PROFESSOR (caixa de suporte no painel) — exigem admin
    // (Bearer token de sessão Supabase + e-mail em endodirect_admins).
    if (sbody && (sbody.kind === 'support_list' || sbody.kind === 'support_reply')) {
      const admin = await adminFromReq(req);
      if (!admin) return json(res, 401, { ok: false, error: 'Apenas administradores.' });
      if (sbody.kind === 'support_list') {
        const tickets = await listSupportTickets(admin.email);
        return json(res, 200, { ok: true, tickets });
      }
      const rr = await replySupportTicket({ id: sbody.id, reply: sbody.reply, adminEmail: admin.email });
      return json(res, rr.ok ? 200 : (rr.code || 400), rr.ok ? { ok: true, ticket: rr.ticket } : { ok: false, error: rr.error });
    }
    // (d) ALUNO logado vê as PRÓPRIAS mensagens + respostas dentro do app. A
    // identidade vem do token de sessão (server resolve o e-mail) — nunca de um
    // e-mail no corpo → cada um só enxerga o que é seu. Sem sessão (demo/visitante)
    // responde authed:false (o app mostra "entre para acompanhar"), não é erro.
    if (sbody && sbody.kind === 'support_mine') {
      const user = await userFromReq(req);
      if (!user) return json(res, 200, { ok: true, authed: false, tickets: [] });
      const tickets = await listMyTickets(user.email);
      return json(res, 200, { ok: true, authed: true, tickets });
    }
    // (d2) ALUNO exclui a própria conta (o Google Play e a App Store exigem a
    // exclusão dentro do app). Identidade SÓ pelo token de sessão: o corpo apenas
    // confirma, e ninguém exclui a conta de outro. Ver lib/excluir-conta.js.
    if (sbody && sbody.kind === 'excluir_conta') {
      const user = await userFromReq(req);
      if (!user || !user.id) return json(res, 401, { ok: false, error: 'Entre na sua conta para excluí-la.' });
      if (String(sbody.confirmar || '').trim().toUpperCase() !== 'EXCLUIR') {
        return json(res, 400, { ok: false, error: 'Para confirmar, digite EXCLUIR.' });
      }
      // `apple_code`: código novo da folha da Apple, mandado pelo app do iPhone por
      // quem entrou com a Apple; serve só para revogar o acesso na Apple.
      const appleCode = typeof sbody.apple_code === 'string' ? sbody.apple_code.slice(0, 2000) : '';
      const r = await excluirConta(user, { appleCode });
      return json(res, r.ok ? 200 : (r.code || 400), r.ok ? { ok: true } : { ok: false, error: r.error });
    }
    // (d3) PROFESSOR cria ou renova a conta de revisão das lojas e recebe a senha
    // nova, que só existe nesta resposta (sem cache). Ver lib/conta-revisao.js.
    if (sbody && sbody.kind === 'conta_revisao') {
      const admin = await adminFromReq(req);
      if (!admin) return json(res, 401, { ok: false, error: 'Apenas administradores.' });
      const r = await contaRevisao();
      res.setHeader('Cache-Control', 'no-store');
      return json(res, r.ok ? 200 : (r.code || 400), r.ok ? { ok: true, email: r.email, senha: r.senha, criada: r.criada } : { ok: false, error: r.error });
    }
    // (d4) PROFESSOR testa a chave "Sign in with Apple" (envs da Vercel) com um código
    // inválido de propósito. Ver lib/apple-revogar.js (testarChaveApple).
    if (sbody && sbody.kind === 'apple_chave_teste') {
      const admin = await adminFromReq(req);
      if (!admin) return json(res, 401, { ok: false, error: 'Apenas administradores.' });
      const r = await testarChaveApple();
      res.setHeader('Cache-Control', 'no-store');
      return json(res, 200, r);
    }
    // (d5) Bunny Stream (25/11/2026): manda ao Bunny da biblioteca do curso a aula que o
    // professor subiu ao Storage, consulta o processamento e apaga as cópias MP4 de download
    // (só o streaming fica). Professor logado no painel OU a checagem diária com o código curto
    // do banco. A chave de cada biblioteca fica na Vercel. Ver lib/bunny.js.
    if (sbody && sbody.kind === 'bunny') {
      const admin = await adminFromReq(req);
      if (!admin && !(await tarefaValida(sbody.tarefa))) return json(res, 401, { ok: false, error: 'Apenas administradores.' });
      const r = await bunnyAcao(sbody);
      res.setHeader('Cache-Control', 'no-store');
      return json(res, r.ok ? 200 : (r.code || 400), r);
    }
    // (e) Busca de imagem de exame no Open-i (PubMed Central) p/ ilustrar a Questão
    // do Dia. Não usa Anthropic → tratado aqui. Best-effort: falha vira lista vazia.
    if (sbody && sbody.kind === 'openi') {
      const q = String(sbody.query || '').trim().slice(0, 300);
      if (!q) return json(res, 400, { ok: false, error: 'query vazia' });
      try {
        const items = await openiSearch(q, sbody.n, sbody.tipo === 'foto' ? 'foto' : 'exame', sbody.livres === true);
        return json(res, 200, { ok: true, items });
      } catch (e) {
        return json(res, 200, { ok: true, items: [] });
      }
    }
    // (e2) PROFESSOR copia uma figura do Open-i para o nosso bucket: o servidor baixa
    // (o navegador não alcança o Open-i, por CORS) e devolve em base64; o navegador
    // sobe com a sessão do professor. Ver lib/openi-imagem.js.
    if (sbody && sbody.kind === 'openi_imagem') {
      const admin = await adminFromReq(req);
      if (!admin) return json(res, 401, { ok: false, error: 'Apenas administradores.' });
      const r = await baixarImagemOpeni(sbody.url);
      res.setHeader('Cache-Control', 'no-store');
      return json(res, r.ok ? 200 : (r.code || 400), r.ok ? { ok: true, tipo: r.tipo, base64: r.base64 } : { ok: false, error: r.error });
    }
  }

  // ⚠️ DAQUI PARA BAIXO É A CHAMADA GENÉRICA À ANTHROPIC — EXIGE SESSÃO.
  //
  // Até 01/08/2026 a única proteção era a checagem de Origin/Referer acima, que
  // por desenho DEIXA PASSAR quando o header está AUSENTE ("clientes
  // não-browser"). Navegador sempre manda; `curl` não manda. Ou seja: qualquer
  // um rodava um script contra este endpoint e gastava o crédito Anthropic do
  // professor, com `system` até 60k chars, `prompt` até 200k e PDF/imagem em
  // base64. A auditoria de 01/08 chamou isso de proxy aberto e estava certa.
  //
  // O gate é ESTAR LOGADO, não ter plano: os geradores de IA são usados por
  // aluno de degustação, assinante e professor, e apertar para `plano` aqui
  // seria mudança de produto, não de segurança. A checagem de origem continua
  // como primeira camada (barra o navegador de outro site).
  const aiUser = await userFromReq(req);
  // Teste da correção do OSCE com o modelo de verdade: sem conta, só com o código curto que nasce dentro do banco
  // (endodirect_osce_testar), e só para este pedido.
  const pedidoOsce = parseBody(req);
  const testeOsce = !aiUser && pedidoOsce.kind === 'osce_corrige' && await tarefaValida(pedidoOsce.tarefa);
  if (!aiUser && !testeOsce) {
    return json(res, 401, { error: 'Entre na sua conta para usar os recursos de IA.' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return json(res, 500, {
      error: 'IA nao configurada no servidor. Defina ANTHROPIC_API_KEY nas variaveis de ambiente do Vercel.'
    });
  }

  const body = parseBody(req);
  // OSCE com banco de casos (23/12/2026): o app manda só o id do caso, a etapa e a resposta do aluno; a lista do que se
  // espera sai do banco. Caso fora do ar: só o professor (e o teste). Ver lib/osce-correcao.js.
  if (body.kind === 'osce_corrige') {
    const admin = testeOsce ? null : await adminFromReq(req);
    const r = await corrigirOsce(body, { apiKey, podeRascunho: testeOsce || !!admin });
    res.setHeader('Cache-Control', 'no-store');
    return json(res, r.ok ? 200 : (r.code || 400), r.ok ? { text: JSON.stringify({ itens: r.itens, erros: r.erros }), usage: r.usage } : { error: r.error });
  }
  // Prompt caching (GA) das DIRETRIZES CLÍNICAS (~10,7k tokens) que vão em TODO
  // gerador de IA. Antes o system era cortado em 8000 chars — descartava quase
  // todas as diretrizes. Agora mandamos o bloco inteiro e o marcamos como prefixo
  // cacheável (cache_control ephemeral): a 1ª chamada grava (1,25x) e as seguintes
  // leem a ~0,1x. O cliente (authoringSys) separa as diretrizes ESTÁVEIS do
  // formato/persona VARIÁVEL com um sentinela; system longo e fixo sem sentinela é
  // cacheado inteiro. Tem de ser STRING ou ARRAY de blocos 'text'.
  // ⚠️ Chat, OSCE e Prescrição usavam o ramo sem sentinela até 10/11/2026 e perdiam o
  // fim das diretrizes (corte em 60 mil) e todo o aprofundamento; hoje vão por groundSys.
  const SYS_SPLIT = '__ENDODIRECT_SYS_SPLIT_b1f7__'; // sentinela IDENTICA a de authoringSys (index.html)
  const rawSystem = String(body.system || '');
  // ⚠️ TETO DO NÚCLEO. Ultrapassá-lo CORTA EM SILÊNCIO o FIM do bloco — a IA
  // perde diretriz sem erro, sem log e sem nada quebrar na tela. Em 07/08/2026 o
  // núcleo estava a 341 caracteres deste teto; scripts/test-teto-diretrizes.js
  // trava no CI antes do prejuízo.
  //
  // 60000 → 80000 em 07/08/2026. A varredura do acervo CORRIGE o núcleo, não só
  // acrescenta profundidade: o consenso de prolactinoma da Pituitary Society
  // mostrou que a 1ª linha se decide pelo grau de Knosp, e o núcleo dizia
  // "agonista mesmo em macroadenoma". Corrigir isso sozinho já estourava o teto.
  // Com 233 artigos ainda na fila, espremer o texto a cada correção transformaria
  // o teto em pressão para escrever pior — exatamente ao contrário do objetivo.
  // O custo é pequeno: o núcleo é o prefixo CACHEADO e idêntico em toda geração,
  // então a 1ª chamada grava e as seguintes leem a ~0,1x. O que NÃO se pode é
  // deixar crescer sem teto: sem ele o corte volta a ser silencioso.
  // 80000 → 82000 em 06/10/2026, pelo mesmo motivo: as correções da auditoria do
  // acervo (calciúria do 5º Workshop no hiperparatireoidismo, registro do
  // teplizumabe na ANVISA e Resolução CFM nº 2.427/2025 no cuidado de pessoas
  // trans) levaram o núcleo a 80.300 caracteres. No uso normal o profundo segue
  // com os 400.000 inteiros: o orçamento de contexto abaixo só morde com prompt
  // ou anexo grandes.
  // 82000 → 92000 em 21/12/2026: atualização pelo ADA Standards of Care 2027,
  // aprovada pelo professor ("Aplicar tudo", inclusive o núcleo). Os 18 tópicos
  // do ADA (metformina que vira 3ª linha, meta hospitalar 100–180 fora da UTI,
  // hiperglicemia por antineoplásico, metas de LDL pelo PREVENT etc.) levaram o
  // núcleo a 90.185 caracteres. O orçamento abaixo desconta este teto, então o
  // profundo encolhe sozinho só quando o pedido é grande.
  const TETO_NUCLEO = 92000;
  // O bloco PROFUNDO da subespecialidade entra no MESMO prefixo cacheável: o
  // prefixo passa a ser `núcleo + profundo(área)`, estável por área, então cada
  // subespecialidade reaproveita a própria entrada de cache.
  // ⚠️ O VALOR MORA EM lib/clinical-deep.js e é importado no topo — era 120000
  // repetido aqui, no montador e nos testes, amarrados só por comentário. Em
  // 09/08/2026 subiu para 360000 (decisão do professor) e a cópia local viraria
  // deriva silenciosa: os testes mediriam um teto que a produção não usa.
  // ⚠️ 120 → 600 caracteres em 07/08/2026, quando o CHAT passou a mandar a
  // pergunta como `grounding`. Nos geradores o campo é um rótulo curto ("Tireoide
  // nódulo") e 120 sobrava; numa pergunta clínica de verdade o termo que decide o
  // roteamento vem DEPOIS da vinheta — "mulher de 62 anos, fratura de punho após
  // queda da própria altura, DXA com T-score −2,7, fosfatase alcalina 22…" passa
  // de 120 antes de dizer "fosfatase alcalina". Cortar aqui é cortar em silêncio.
  // Este texto só alimenta o ROTEAMENTO (canonArea + pontuação por tema); ele não
  // vai para o modelo, então crescer não custa token nem vaza nada.
  const areaPedida = String(body.area || body.grounding || '').slice(0, 600);
  let profundo = '';
  // O 3º argumento é o TEMA: a seleção dentro da área é por relevância, porque a
  // extração é exaustiva (um artigo de craniofaringioma tem 249 fatos) e mandar a
  // área inteira não cabe nem faz sentido — questão de cetoacidose não precisa da
  // tabela de doses da hipofosfatasia. Ver lib/clinical-deep.js.
  // ⚠️⚠️ COM ANEXO, O TETO É OUTRO — e isto é o que torna seguro subir de 120k
  // para 400k (09/08/2026). O PDF (`documentBase64`) e o texto de artigo baixado
  // por URL (`fetch-article`, até 120k chars) viajam NO MESMO pedido. Somando
  // 400k de base profunda a um PDF de diretriz, o contexto estoura e a
  // importação falha INTEIRA — o usuário perde o trabalho, não perde qualidade.
  // E ali a base profunda é apoio, não fundamento: a fonte daquele pedido é o
  // documento que ele acabou de mandar. Então o anexo manda, e o profundo recua
  // para o teto antigo, que conviveu com anexo o tempo todo sem incidente.
  // ⚠️ PÁGINAS RENDERIZADAS contam como anexo — e contam por página. Um PDF
  // digitalizado chega aqui como N imagens (index.html renderiza quando o PDF não
  // tem texto selecionável). Cada página de ~1400x1980 custa ~3,7k tokens à API
  // de visão: 12 páginas são ~44k tokens, mais que os 120k chars que o anexo
  // fixo reservava. Cobrar por página é o que impede o contexto de estourar e a
  // importação de falhar INTEIRA — que é o modo de falha que se quer evitar aqui.
  const imagensPedidas = Array.isArray(body.imagesBase64)
    ? body.imagesBase64.map((x) => String(x || '')).filter(Boolean).slice(0, 24)
    : [];
  const temAnexo = !!(body.documentBase64 || body.url || imagensPedidas.length);
  // ⚠️⚠️ E O ANEXO NÃO ERA O ÚNICO JEITO DE ESTOURAR — o `prompt` sozinho basta.
  // Medido em 09/08/2026, DEPOIS de eu subir o teto: `prompt` é cortado em
  // 200.000 caracteres (abaixo), o núcleo ocupa até 80.000 (82.000 desde 06/10/2026; 92.000 desde 21/12/2026) e o profundo até
  // 400.000. A 3,2 chars/token — que é o realista para português clínico com
  // acento, não os 3,6 otimistas — isso dá **217k tokens contra um contexto de
  // 200k**: o pedido falha INTEIRO. Antes de eu subir o teto eram 129k, e por
  // isso ninguém tinha visto. A trava do anexo não pegava este caso, porque
  // prompt grande não é anexo.
  // O conserto é orçamento, não mais um caso especial: o profundo fica com o que
  // sobra depois do núcleo, do prompt e do anexo. Em uso normal (prompt de
  // alguns milhares de caracteres) a conta não morde — o profundo continua
  // recebendo os 400.000 inteiros.
  const CHARS_POR_TOKEN = 3.2;                 // conservador de propósito
  const RESERVA_SAIDA = 8000;                  // teto de `clampTokens`
  const ORCAMENTO_CHARS = Math.floor((200000 - RESERVA_SAIDA) * CHARS_POR_TOKEN);
  const CUSTO_POR_PAGINA = 12000;              // ~3,7k tokens x 3,2 chars/token
  const custoAnexo = imagensPedidas.length
    ? Math.max(120000, imagensPedidas.length * CUSTO_POR_PAGINA)
    : (temAnexo ? 120000 : 0);                 // MAX_CHARS de lib/fetch-article
  // 200000 é o mesmo corte que o `prompt` sofre logo abaixo — medir o bruto
  // encolheria o profundo por causa de texto que nem chega a ser enviado.
  const custoPrompt = Math.min(String(body.prompt || '').length, 200000);
  const sobra = ORCAMENTO_CHARS - TETO_NUCLEO - custoPrompt - custoAnexo;
  // TETO POR PEDIDO (10/11/2026): `profundoMax` só ABAIXA o teto, nunca sobe. Chat,
  // OSCE e prescrição são ferramentas de aluno, interativas, e no chat o
  // aprofundamento muda a cada pergunta: o cache de 5 min quase nunca acerta e cada
  // mensagem grava o bloco de novo. Medido na prévia (Opus 5.5, 10/11/2026): o
  // português sai a ~2,1 caracteres por token, então 400 mil caracteres são ~180 mil
  // tokens, ~US$ 0,90 por mensagem fria; com o teto das ferramentas (60 mil) são
  // ~27 mil tokens, ~US$ 0,18, e o tempo de resposta não muda. Ver cofre/Decisões.md.
  const tetoPedido = Number(body.profundoMax) > 0 ? Math.floor(Number(body.profundoMax)) : 0;
  let tetoBase = temAnexo ? TETO_COM_ANEXO : TETO_PROFUNDO;
  if (tetoPedido) tetoBase = Math.min(tetoBase, tetoPedido);
  const tetoDestePedido = Math.max(2000, Math.min(tetoBase, sobra));
  try { profundo = deepFor(areaPedida, tetoDestePedido, areaPedida); } catch (e) { profundo = ''; }
  let system;
  if (rawSystem.indexOf(SYS_SPLIT) !== -1) {
    const parts = rawSystem.split(SYS_SPLIT);
    const nucleoHead = parts[0].slice(0, TETO_NUCLEO);      // núcleo = prefixo cacheável estável
    const head = nucleoHead + profundo;                      // (mantido para o teste de tamanho)
    const tail = parts.slice(1).join('').slice(0, 8000); // formato JSON/persona variável (não cacheia)
    system = [];
    // ⚠️ DOIS pontos de cache, não um. O NÚCLEO é idêntico em toda geração da
    // plataforma e tem a melhor taxa de acerto possível; o APROFUNDAMENTO varia
    // com o tema. Se fossem um bloco só, cada tema novo invalidaria também o
    // núcleo e a economia do cache evaporaria.
    if (nucleoHead) system.push({ type: 'text', text: nucleoHead, cache_control: { type: 'ephemeral' } });
    if (profundo) system.push({ type: 'text', text: profundo, cache_control: { type: 'ephemeral' } });
    if (tail) system.push({ type: 'text', text: tail });
    if (!system.length) system = '';
  } else {
    const s = rawSystem.slice(0, 60000);
    // ⚠️ Sem sentinela NÃO há aprofundamento e o corte é em 60 mil caracteres: quem
    // manda as diretrizes (80 mil+) tem de usar groundSys/authoringSys no cliente.
    // System longo e FIXO entre chamadas (diretrizes embutidas, ~39k chars) vira
    // prefixo cacheável; curtos seguem como string simples. O limiar garante estar
    // bem acima do mínimo cacheável (4096 tokens no Opus) — abaixo seria no-op.
    system = s.length >= 20000 ? [{ type: 'text', text: s, cache_control: { type: 'ephemeral' } }] : s;
  }
  const prompt = String(body.prompt || '').slice(0, 200000);
  const maxTokens = clampTokens(body.maxTokens);
  const documentBase64 = body.documentBase64 ? String(body.documentBase64) : '';
  const ALLOWED_MEDIA = { 'application/pdf': 1, 'image/jpeg': 1, 'image/png': 1, 'image/gif': 1, 'image/webp': 1 };
  const reqMedia = String(body.mediaType || 'application/pdf');
  const mediaType = ALLOWED_MEDIA[reqMedia] ? reqMedia : 'application/pdf';
  const url = body.url ? String(body.url).slice(0, 2000) : '';

  if (!prompt && !documentBase64 && !url) {
    return json(res, 400, { error: 'Envie uma pergunta ou documento para a IA.' });
  }

  // Grounding opcional por PubMed: injeta FONTES verificáveis (PMID/ano) no topo
  // do prompt para a IA citar artigos REAIS. Best-effort — qualquer falha segue
  // sem grounding (a geração continua ancorada nas diretrizes nomeadas).
  let groundQuery = '';
  if (body.grounding) groundQuery = (typeof body.grounding === 'string' ? body.grounding : String(body.grounding.query || '')).trim().slice(0, 300);
  let groundedPrompt = prompt;
  if (groundQuery) {
    try {
      const block = formatSources(await pubmedGround(groundQuery, { max: 4 }));
      if (block) groundedPrompt = block + '\n\n' + prompt;
    } catch (e) { /* best-effort: segue sem grounding */ }
  }

  // Conteúdo de um link (opcional): busca server-side com guarda anti-SSRF e
  // injeta o texto extraído no topo do prompt p/ a IA resumir SÓ o material real.
  if (url) {
    let art;
    try { art = await fetchArticleText(url); }
    catch (e) { return json(res, 400, { error: 'Nao consegui ler o link: ' + (e && e.message ? e.message : 'falha') }); }
    if (!art || !art.text) return json(res, 400, { error: 'O link nao retornou texto utilizavel. Cole o resumo ou anexe um arquivo.' });
    const head = '=== CONTEUDO DO LINK (' + url + ') ===\n' + (art.title ? ('Titulo: ' + art.title + '\n') : '') + art.text + '\n\n';
    groundedPrompt = (head + groundedPrompt).slice(0, 200000);
  }

  // Imagens vão como bloco 'image'; PDF/texto como 'document'. (Antes era sempre
  // 'document', o que a Anthropic rejeita para media_type de imagem.)
  const isImage = /^image\//.test(mediaType);
  // Páginas de um PDF digitalizado: uma lista de blocos 'image' na ordem das
  // páginas, seguida do pedido. `mediaType` vale para todas (o cliente manda JPEG).
  const conteudoPaginas = imagensPedidas.length
    ? imagensPedidas
        .map((data) => ({ type: 'image', source: { type: 'base64', media_type: isImage ? mediaType : 'image/jpeg', data } }))
        .concat([{ type: 'text', text: groundedPrompt || 'Analise estas paginas.' }])
    : null;
  const content = conteudoPaginas || (documentBase64
    ? [
        {
          type: isImage ? 'image' : 'document',
          source: {
            type: 'base64',
            media_type: mediaType,
            data: documentBase64
          }
        },
        { type: 'text', text: groundedPrompt || 'Analise este documento.' }
      ]
    : groundedPrompt);

  try {
    const model = pickModel(body.model);
    // Opus 5.5: sem `thinking` (o raciocínio não desliga), esforço explícito, folga no
    // max_tokens para o raciocínio não truncar o JSON, e fallback no servidor se um
    // classificador recusar. Ver lib/modelos-ia.js.
    const upstreamBody = montarCorpo({ max_tokens: maxTokens, system, messages: [{ role: 'user', content }] }, model, ESFORCO_GERADORES);
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: cabecalhos(apiKey, model),
      body: JSON.stringify(upstreamBody)
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = data && data.error && data.error.message ? data.error.message : `Erro HTTP ${upstream.status}`;
      return json(res, upstream.status, { error: message });
    }
    const lido = lerResposta(data);
    // Recusa do classificador de segurança (HTTP 200 da Anthropic, conteúdo vazio): o
    // aluno recebe uma mensagem, não um JSON vazio que o gerador leria como defeito.
    if (lido.recusa) return json(res, 422, { error: mensagemRecusa() });

    // usage inclui cache_creation_input_tokens / cache_read_input_tokens —
    // permite conferir o cache de prompt no devtools (Network) sem ler logs.
    return json(res, 200, { text: lido.texto, usage: (data && data.usage) || null });
  } catch (error) {
    return json(res, 500, { error: error && error.message ? error.message : 'Falha ao chamar a IA.' });
  }
};
// Tempo p/ gerar casos clínicos ricos (OSCE/prescrição em Sonnet/Opus) e
// importar PDF de diretriz/artigo LONGO (resumo+bullets+flashcards+mapa 3
// níveis) sem truncar/expirar + passo opcional de grounding (PubMed). 120s
// (plano Pro permite até 300s). Reforçado em vercel.json, fonte autoritativa.
module.exports.config = { maxDuration: 120 };
