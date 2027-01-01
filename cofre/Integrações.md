---
tags: [cofre, integracoes]
atualizado: 2026-11-23
---

# Integrações

## Google Drive — entrada de diretrizes/artigos (conector MCP)
- **Pasta oficial:** **"Plataforma ED"** — `folderId = 1wmtsV-RLkVo11ANSaOzOfPEaNSe3c8fZ` (My Drive, dono `endodirectmaster@gmail.com`). O Rodolpho passou a **jogar os PDFs de diretrizes/artigos aí** em vez de subir cada um no chat (2026-07-01).
- **Permissão:** o Rodolpho deu **permissão TOTAL e permanente** ao Google Drive (reforçado 2026-07-02: *"permissão total no google drive, não precisa ficar pedindo permissão"*) — ler/buscar/incorporar **sem pedir** a cada vez.
- **Organização (2026-07-02):** o Rodolpho passou a estruturar a "Plataforma ED" em **subpastas subespecialidade → tema**. Ex.: **Adrenal/** (`folderId 1ya1Ea6QmKD2hZQ8_G6HrYKFUmhOhE6ts`) com 10 subtemas (Carcinoma de Adrenal, Feo/Paraganglioma, Hiperaldosteronismo, HAC congênita, HAC macronodular, Hirsutismo, Incidentaloma, Insuficiência Adrenal, Cushing, SOP), cada uma com os PDFs de guideline/review. Fluxo por subtema: comparar com a diretriz do painel → **incorporar as lacunas** (os PDFs costumam ser guidelines-base 2015–2022; a plataforma já pode estar mais nova).
- **Fluxo:** `search_files` (`parentId = '1wmtsV-RLkVo11ANSaOzOfPEaNSe3c8fZ'`) → `read_file_content` (aceita `application/pdf`) → extrair cortes/condutas → atualizar **diretriz do painel** (dado), **`CLINICAL_GUIDELINES`** (IA, index.html) e a **biblioteca [[Diretrizes Clínicas/README]]**, e rodar a **varredura** do conteúdo antigo. ⚠️ Não misturar **provas oficiais** (TEEM) com diretrizes; só incorporar quando o Rodolpho pedir ("incorpora o X") — mudanças na plataforma pedem aviso.

## Resend (e-mail)
Newsletter diária + relatório do health check. Envio em batch, List-Unsubscribe. Env: `RESEND_API_KEY`, `NEWSLETTER_FROM`, `NEWSLETTER_REPLYTO`. Ver [[Newsletter e Radar]].

### 💳 Plano PAGO desde 2026-08-03 (~US$ 20/mês, 50 mil e-mails/mês)
O professor recebeu do Resend um aviso de **"80% da cota diária"** e estranhou — ele não usa o Resend. **Não era ele: era a plataforma.**

| origem | e-mails/dia (medido em 03/08) |
|---|---|
| Newsletter diária | **87** |
| E-mails de degustação | 0 (os 44 alvos já constavam no ledger) |
| Suporte | 0 |

**⚠️ UM DESTINATÁRIO = UM E-MAIL.** O conteúdo é personalizado por subespecialidade (`itemsFor(email)` em `lib/newsletter.js`), então o `/emails/batch` é só transporte: a cota conta 87. No plano gratuito (100/dia), **uma edição consumia ~87%**.

**⚠️ O RISCO NÃO ERA A NEWSLETTER PARAR — ERA O CADASTRO.** Os e-mails de auth do Supabase saem pelo **mesmo Resend** (Custom SMTP, seção abaixo). Com 87 de 100 gastos às 8h, sobravam ~13 para o dia inteiro: numa manhã com algumas inscrições e alguns "esqueci a senha", **a confirmação de cadastro falharia em silêncio** — o aluno se inscreve e nunca recebe o e-mail, sem erro em tela nenhuma.

**Verificado que NÃO havia envio duplicado:** `newsletter_recent` registra os 3 artigos num único carimbo por edição — 03/08 às 08:23:33 (um só) e 02/08 às 08:08:54. A trava claim-first do mesmo dia não teve efeito nisso (o retorno antecipado por `newsletter_sent === today` acontece antes dela).

**Composição da lista na época:** 87 destinatários = **34 com acesso ativo** + **53 com acesso vencido** (61% do envio ia para não-assinantes). Ficou como está: é justamente o público de recuperação.

**Folga agora:** 87/dia ≈ 2.600/mês contra 50.000 — sobra de ~19×. **A separação entre e-mail transacional (auth) e de marketing (newsletter) deixou de ser urgente, mas continua sendo o certo estruturalmente**; com o teto atual não há pressa. Ver [[Pendências]].

### E-mails de autenticação (Supabase) via Resend
Os e-mails de auth (confirmação de cadastro, redefinir senha) devem sair do Endodirect, não do remetente padrão `noreply@mail.app.supabase.io`. Solução: **Custom SMTP no Supabase apontando para o Resend** (`smtp.resend.com:465`, user `resend`, senha = API key do Resend, sender `nao-responda@endodirect.com.br`) + **templates branded em PT** versionados em `supabase/email-templates/` (`confirm-signup.html`, `reset-password.html`). Aplicação é manual no painel (Authentication → Emails). Ver [[Pendências]].

## Suporte (formulário do app → caixa no painel do professor)
- **Fluxo:** o aluno usa o formulário em `panel-support` → `submitSupport` faz `POST /api/ai {kind:'support',...}` → `lib/support.js`: **(a)** salva um **ticket** na tabela `endodirect_support` (Supabase) e **(b)** notifica o suporte por e-mail (Resend, de `Endodirect Suporte <suporte@endodirect.com.br>`, `reply_to`=e-mail do aluno; destino `SUPPORT_TO`→`contato@endodirect.com.br`).
- **Caixa no painel (professor):** painel → **Suporte** lista os tickets (mais novos primeiro) com **badge "(N)"** das não respondidas. Responder ali envia a resposta ao aluno (de `suporte@`, citando a mensagem original) e marca o ticket como respondido. Endpoints via `kind` no `api/ai.js`: `support_list` e `support_reply` (exigem **admin** — `lib/admin-auth.js` valida Bearer token de sessão Supabase contra a tabela `endodirect_admins`).
- **💬 O FEEDBACK DO APP CAI NESTA MESMA CAIXA (desde 03/08).** O modal de Feedback (⭐ + categoria + tipo + texto) manda pelo **mesmo** `kind:'support'`, com `category` = **`Feedback · <categoria>`** e a nota no corpo da mensagem (`⭐⭐⭐⭐ 4/5 · Flashcards · Problema`). O `context` diz se foi **espontâneo** (botão da topbar) ou **pedido no app** (convite automático a quem assina há mais de 30 dias — ver `endodirect_meu_feedback()` em [[Dados e Supabase]]) e há quantos dias a pessoa assina. Não roteia por subespecialidade (só `Dúvida` roteia), então **fica com o supervisor**. ⚠️ Até 03/08 esse modal **descartava** o que o aluno escrevia — ver [[Decisões]].
- **Tabela `endodirect_support`:** `id, created_at, name, email, category, context, message, status('new'|'answered'), reply, answered_at, answered_by`. **RLS ON sem policies** → só `service_role` acessa; a PII do aluno **não** é exposta a clientes (não fica no `endodirect_global_state`).
- **Env:** `RESEND_API_KEY`, `SUPPORT_FROM` (opcional), `SUPPORT_TO` (opcional), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- **Limitação v1:** a resposta do aluno por e-mail chega na caixa de e-mail do suporte, não no painel; thread completa in-app = v2 (precisa webhook de e-mail de entrada → +1 função, barrado pelo teto 12/12). Ver [[Decisões]] (2026-06-24).

## Anthropic (IA)
Chat IA, simulador de casos, prescrição (treino) e o radar (`summarizeWithAI`). Env: `ANTHROPIC_API_KEY`. (Chave foi rotacionada pelo usuário após exposição anterior.) No sandbox de desenvolvimento, `api.anthropic.com` é dos poucos hosts liberados.

**Modelos (geração 5.5 desde 09/11/2026):** tudo passa por `lib/modelos-ia.js`.
- Geradores, chat e discussão de artigo: **Opus 5.5** em esforço `low`.
- Radar e notícias: **Sonnet 5.5** com `thinking: between_tools`.
- A busca do PubMed do resumo da EMC: **Haiku 5.5**.
- Ids antigos (`claude-opus-4-8`, `claude-sonnet-5`, `claude-sonnet-4-6`, `claude-haiku-4-5`) são remapeados, inclusive o que vem da env `ANTHROPIC_MODEL` ou de um index.html em cache.
- **A env `ANTHROPIC_MODEL` é só do radar e das notícias.** O padrão dos geradores em `api/ai.js` não a segue desde 09/11/2026 (env própria: `AI_GERADORES_MODEL`). O cofre registrou em 28/07 que ela estava com um Sonnet; usada como padrão, ela punha em Sonnet todo gerador que não pede modelo, contra a decisão de todos no Opus.
- **Não mande `thinking: {type:'disabled'}` ao Opus 5.5 nem ao Sonnet 5.5 (erro 400).** O raciocínio do Opus 5.5 conta no `max_tokens`, e por isso há uma folga de 4.000 tokens.
- Recusa do classificador (`stop_reason: 'refusal'`): `fallbacks: 'default'` no Opus e no Sonnet; ao aluno vai uma mensagem (422).
- Medições: ver Decisões, 09/11/2026.
- **Diretrizes e aprofundamento (10/11/2026):** todo system com `CLINICAL_GUIDELINES` vai pelo sentinela (`groundSys`/`authoringSys`); sem ele o servidor corta em 60 mil caracteres e não manda o aprofundamento. Chat, OSCE e prescrição limitam o aprofundamento a `FERRAMENTA_PROFUNDO` (60 mil caracteres) com `profundoMax`, que o servidor só aceita para baixo; `area` roteia o bloco sem disparar o PubMed. No Opus 5.5 o português sai a ~2,1 caracteres por token.

## Memed (Assistente de Prescrição)
- **STATUS (2026-06-19): EM PRODUÇÃO e funcionando** — chaves de produção configuradas (`configured:true`), `MEMED_ALLOW=rodolphomend@gmail.com` (gating: só o médico vê o Consultório), e o módulo de prescrição **renderiza em produção** (confirmado pelo médico). Ver [[Decisões]] #392 (fix do SDK) e #393 (estética + paciente obrigatório).
- Decisão: usar a **API da Memed** para o Assistente de Prescrição (substitui o builder próprio). Recurso fica **gated**; perfil ganhou `crm`/`uf`.
- **Onboarding** (primeiro login) coleta **CRM + UF obrigatórios** para todos os perfis → salvos em `user_profile.crm`/`.uf` (sincronizados). É o que `/api/memed/token` (exige `crm` e `uf`) e o Assistente de Prescrição (`prof.crm`/`prof.uf`) consomem. Endpoint `api/memed/token.js` já existe (gating: responde `configured:false` sem chave).
- ~~**Pendente:** assinatura do contrato + configurar `MEMED_API_KEY`/`MEMED_SECRET`~~ **RESOLVIDO (2026-06-19):** chaves de **produção** configuradas na Vercel e integração **no ar** (`configured:true`). Usuários que onboardaram antes da exigência preenchem CRM na tela do Assistente de Prescrição.
- **⚠️ Ambiente: API e SDK do front-end TÊM QUE CASAR (homologação × produção).** Um token de produção só renderiza no SDK de produção e vice-versa — usar o SDK errado faz o módulo "abrir" mas **travar a tela** (iframe não autentica; ver [[Decisões]] 2026-06-19). As 4 variáveis da Memed: `API Key`, `Secret Key`, **API Domain** e **Front-end Domain**.
  - **API Domain** (`MEMED_API_BASE`): homologação `https://integrations.api.memed.com.br` · produção `https://api.memed.com.br`.
  - **Front-end Domain / SDK** (`MEMED_SCRIPT`): homologação `https://integrations.memed.com.br/modulos/plataforma.sinapse-prescricao/build/sinapse-prescricao.min.js` · **produção `https://partners.memed.com.br/integration.js`** (formato totalmente diferente!).
  - No código: `api/memed/token.js` **deriva** o SDK do ambiente do `MEMED_API_BASE` (se não for `integrations.api.memed`, usa o de produção), então **não precisa** setar `MEMED_SCRIPT` na Vercel — mas ele sobrescreve se definido. O loader de produção (`integration.js`) injeta o `MdSinapsePrescricao` de forma **assíncrona** (o front faz poll por ele).
- **Dados/LGPD (#394):** dados do **paciente** (CPF/e‑mail/telefone) vão **direto p/ a Memed** (client-side `setPaciente`) — não passam pelo nosso backend nem ficam no banco. O `presc_emitidas` (histórico de emissões, sincronizado por usuário com RLS) guarda **só `{ts, rxId}`** (sem PII do paciente; `prescScrubLog` limpa legados no boot). `privacidade.html` cita a Memed como operador e descreve esse fluxo. **Pendência: DPA com a Memed** (lado do usuário). Ver [[Decisões]].
- Doc: https://doc.memed.com.br/docs/primeiros-passos · URLs por ambiente: doc.memed.com.br → Front-end → Configurações → URLs
- **Nome do prescritor (23/11/2026, v476):** em produção o POST de um prescritor já cadastrado falha ("já
  cadastrado") e o backend só buscava o token pelo GET. Um nome corrigido depois do 1º cadastro nunca chegava à
  Memed, e é ele que sai impresso na receita (caso real: o nome do Google de um aluno veio escrito errado). Agora
  `api/memed/token.js` compara o nome do GET com o enviado e, se mudou, manda **PATCH** `/v1/sinapse-prescricao/
  usuarios/<external_id>` só com `nome`/`sobrenome` (CPF e CRM: ver o item seguinte). Falha no PATCH não
  impede abrir a prescrição; o log `[memed-patch]` leva só status e título do erro. O formato do PATCH saiu do
  padrão JSON:API da Memed (a doc não abre daqui: o DNS de doc.memed.com.br é bloqueado), então **confira nos logs
  da Vercel** o primeiro `[memed-patch] status=` em produção. No front, o nome entra na assinatura do token
  pré-aquecido (`prescSig`), senão o nome corrigido reaproveitava o token antigo. Teste:
  `scripts/test-memed-prescritor-nome.js`.
- **CPF e CRM do prescritor (01/01/2027, v694; professor: "Ok, acato"):** corrigidos no formulário do Consultório, também vão à Memed, e só o que mudou.
  - **Documentação** ("Usuário Prescritor", lida pela busca, porque o site não abre da sessão): o PATCH leva em `data.attributes` só os campos a trocar, e o exemplo de lá é o do CPF. O GET
    devolve `cpf`, `crm` e `uf`. O registro vai como no cadastro, no objeto `board`; a página de atualização **não diz** que ele é aceito ali. O `external_id` repetido no corpo dá "já
    cadastrado", então nunca vai. O token pode ser renovado quando o cadastro muda: depois de um PATCH aceito, o backend lê o token de novo (antes devolvia o antigo, também na troca de nome).
  - **Dois pedidos:** um para o nome e outro para CPF e CRM, para a recusa de um não perder o outro. Sem o valor atual na resposta (ou com ele mascarado), nada vai.
  - **Aviso ao médico:** se a Memed ainda mostra o CPF ou o CRM antigo (recusou ou vai validar no CFM), a linha embaixo do botão diz que a correção não foi confirmada e que ele confira a
    receita antes de assinar. A prescrição abre do mesmo jeito.
  - **Conferir em produção:** o primeiro `[memed-patch] campos=cpf` e o primeiro `campos=board` nos logs da Vercel. Se `campos=board` vier recusado, a troca do CRM só sai pela conta do médico
    na Memed ou pelo suporte dela (um CRM já usado em outra conta também é recusado). Teste: `scripts/test-memed-prescritor-registro.js`.
- **Protocolos da conta Memed do próprio médico (23/11/2026):** o prescritor que a plataforma cadastra é outro
  usuário Memed (external_id = id do Supabase), então os protocolos da conta Memed pessoal não aparecem sozinhos.
  Segundo a central de ajuda da Memed ("Posso sincronizar a minha conta Memed ao prontuário?"), o médico sincroniza
  pelo **ícone da Memed no cabeçalho do módulo de prescrição**, entrando com o e-mail e a senha da conta Memed dele:
  passam **protocolos e posologias**; não passam histórico de receitas, personalização do receituário nem pacientes.
  Não conferido na tela (o módulo não abre daqui); se o ícone não aparecer, o caminho é o suporte da Memed.

## Podcasts (Anchor / Spotify for Podcasters)
- **Feed RSS do podcast:** `https://anchor.fm/s/6e257fc4/podcast/rss` (show "EndoDirect — Endocrinologia e Metabologia"). Áudio servido pelo Anchor/CloudFront. O campo "Feed RSS" no painel já vem pré-preenchido com ele (#310).
- **Atualização automática (diária):** roda **dentro do cron do radar** (`/api/cron/endocrine-radar`, 10:30 UTC) em vez de um cron/endpoint próprio. Motivo: o plano da Vercel (Hobby) limita o projeto a **12 serverless functions** e o projeto já está **no teto (12)** — criar `api/cron/podcast-refresh.js` virava a 13ª função e fazia o **deploy falhar** (build conclui, ERROR em "Deploying outputs"); o limite de **2 cron jobs** reforça a decisão. A lógica fica em `lib/podcasts.js` (`refreshPodcastsFromFeed`) — um **módulo** (não conta como função), chamado de forma fail-safe (nunca derruba o radar) e compartilhado com o endpoint de importação manual `/api/podcast-feed` (que usa `fetchFeed`). Dedup por URL do áudio/título; só grava se houver episódio novo (read-modify-write curto). Usa `payload.pod_rss_feed` se existir, senão o feed padrão acima. **Atenção (cofre):** não recriar `api/cron/podcast-refresh.js` nem outra função em `api/` sem remover outra — estourar 12 funções derruba TODO o deploy. Ver [[Decisões]].
- **Como adicionar episódios manualmente (ainda disponível):** Painel do professor → Podcasts → **🔄 Atualizar episódios (RSS)** com esse feed. Traz os episódios novos no **modelo de áudio nativo** (`tipo:'rss'`, `<audio>`) e **no topo** da lista (#308). Útil para forçar a atualização fora da janela semanal.
- **Modelo dos itens:** os episódios usam `{title, area, desc, audio, tipo:'rss', at}`. O player embute Spotify só quando `tipo:'spotify'` + `src` `open.spotify.com` válido; `spotify.link`/embed que falha cai em link "Abrir no Spotify". Por isso, **preferir RSS** (player nativo confiável). `at` controla a ordem (mais-novo-primeiro).
- Anchor bloqueia bots (403) em fetch direto/WebFetch — para ler o feed fora do app, usar o endpoint `/api/podcast-feed?url=` da própria plataforma (tem User-Agent + guarda anti-SSRF).

## Sentry (erros do site e do app) — 2026-11-20

- **Por quê:** o professor perguntou que conector enriqueceria a plataforma. Até aqui, só sabíamos de um
  erro quando ele ou um aluno avisava. O Sentry recolhe os erros de JavaScript do navegador e do app do
  iPhone (o app abre o próprio site, então um projeto só cobre os dois) e manda alerta por e-mail.
- **Conta:** organização `endodirect` (id 4512461440024576), criada pelo professor com o login do GitHub, **região UE**
  (`https://de.sentry.io`; não muda depois). Projeto **`endodirect-site`** (plataforma Browser JavaScript),
  equipe `endodirect`. O conector do Sentry está ligado no claude.ai: leio os erros por ele
  (`search_issues`, `get_issue_details`, `find_dsns`).
- **O SDK:** pacote mínimo próprio em `vendor/sentry-<versão>.min.js` (≈93 KB, 32 KB gzip; só erros:
  init, captureException, captureMessage, setTag, withScope), gerado por `scripts/gerar-sentry.sh <versão>`
  com esbuild a partir do npm. É servido do nosso domínio: nenhum script de terceiro a mais, e o CDN do
  Sentry nem abre neste ambiente. Carrega com `defer`; o erro que acontece antes entra numa fila de até
  20 e sai no init. Para trocar de versão: gerar o novo arquivo, mudar o `<script src>` e apagar o antigo.
- **LGPD (bloco 🛰️ SENTRY no `<head>` do index.html; teste `scripts/test-sentry-lgpd.js` no CI):**
  - `dataCollection.userInfo:false` → `infer_ip:"never"`: sem IP e sem usuário. Sem cookies e sem corpo
    de requisição; dos cabeçalhos, só o User-Agent.
  - Endereço sem `?consulta` e sem `#fragmento`, inclusive nos quadros da pilha e na trilha de
    navegação/rede: o retorno do login traz `code`/`access_token` ali.
  - E-mail no texto do erro vira `[e-mail]`; a trilha não leva o console; o clique leva só
    tag/id/classe, sem valor de atributo (um `title` poderia ter nome de paciente).
  - `enhanceFetchErrorMessages:'report-only'`: a mensagem real do erro de rede não muda (o código
    compara textos como "Failed to fetch").
  - Teto de 25 envios por carregamento de página; só inicia com DSN e em endodirect.com.br ou
    *.vercel.app (`environment` producao/previa; tag `plataforma` app-ios/web).
  - Política de Privacidade (item 5, operadores) cita o Sentry desde 20/11/2026.
- **DSN** (público, fica no index.html): projeto 4512461505167440. **Teste de ponta a ponta:** abrir
  `https://www.endodirect.com.br/?sentry-teste=1` → a mensagem "Teste do Sentry: navegador" (ou "app do
  iPhone") aparece em Issues. Daqui o envio não sai: a rede do ambiente bloqueia os domínios do Sentry.
- **Conferido no Chromium** com DSN de teste: erros provocados com e-mail, `?code=` e `#access_token=`
  na URL, nome de paciente no console e num `title` → nenhum vazamento no envelope; sem DSN, nada sai.
- **Conferido em produção (20/11/2026, ENDODIRECT-SITE-1, "Teste do Sentry: navegador"):** `ipAddress`
  nulo, usuário vazio (coluna Users = 0), endereço sem consulta, tag `plataforma` e ambiente `producao`.
  O Sentry ainda deriva **cidade e país aproximados** da conexão (ex.: São Paulo, BR) sem guardar o IP.
  Segunda trava opcional, na mão do professor: Project Settings → Security & Privacy → "Prevent Storing
  of IP Addresses". Alerta por e-mail ativo: "Send a notification for high priority issues".
- **O que ficou de fora:** tracing (desempenho), replay de sessão e as rotinas do servidor (`api/`): os
  erros do servidor seguem nos logs da Vercel e na checagem diária.

## Vídeo
Hoje Vimeo/YouTube. Avaliados como alternativas (advisory): **Bunny Stream** (custo-benefício), Mevo, Panda Video. Sem mudança implementada.

## pagar.me
Ver [[Pagamentos pagar.me]].
