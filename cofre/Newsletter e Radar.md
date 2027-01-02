---
tags: [cofre, newsletter, radar]
atualizado: 2027-01-02
---

# Newsletter e Radar

## 🔢 NÚMERO GRANDE DO CARD: O QUE A TELA MOSTRA (2027-01-02)

Desde 07/12 (professor: sem rótulo solto dentro da caixa) a tela desenha só `valor`, `rotulo` e `nota`; o `rotulo_topo` ficou no dado e não aparece.
Quem escrevia continuava pondo nele o grupo, a dose ou o prazo: dez cards no ar tinham números iguais sem dizer a dose, ou porcentagem sem dizer de quem.
Corrigidos em 02/01 (28 campos, cópia na etapa `mural`). Outros nove tinham frase cortada pelo limite de tamanho, com reticências no fim; também corrigidos.

- **Escrita:** o que o número é, o grupo ou a dose, o prazo e o comparador vão inteiros em `rotulo` (34 caracteres) e `nota` (42). Está na instrução de `lib/mural-artigo.js`.
- **Conferência:** `artigo.js validar` devolve `avisos` quando o `rotulo_topo` traz algo que não está em nenhum campo visível, quando dois números têm rótulo e nota iguais e
  quando um texto termina em "…". Aviso não recusa: quem revisa resolve. Teste em `scripts/test-mural-artigo.js`.
- Nas páginas antigas ainda há células de `resultados.tabelas` cortadas (61 artigos), mas essa parte não é desenhada quando a página tem `resultados.grupos`, e todas têm.

## 🕳️ AS LACUNAS DO CRITÉRIO DE INCLUSÃO (2026-12-11)

Na rodada da noite de 11/12, 17 de 39 artigos tinham de ficar fora e a regra apontava 3. Corrigido: a inclusão
(`INCLUI_SEMPRE`) passou a olhar **só o título**, porque o `studyType` do radar é palpite e um rótulo errado anulava
todo o critério; `pré-clínico` ganhou animal de produção e o título in vitro terminado em "… cells" (só no fim do
título); `estudo genético` ganhou colocalização e QTL. "Fase I/III" é fase 3 e entra. Medido nos 1.111 artigos
visíveis antes de publicar: 0 falso positivo novo. Continua decisão do professor: padrão para `ciência básica`,
categoria "outra área", e o fato de o filtro nunca ler o resumo.

## 🧾 O SQL DO LOTE SAI COM UM ARTIGO POR LINHA (2026-12-11)

O `gravar.sql` de um lote de 5 artigos vinha numa linha única de ~65 kB e não cabia numa chamada do conector do
Supabase: a rodada tinha de rodar os `<slug>.gravar.sql`, um por artigo. `P.jbLinhas` (ponte.js) quebra o literal
jsonb entre os itens do array, onde o JSON aceita espaço em branco, e o jsonb gravado e o md5 dele ficam iguais.
Vale para radar, notícias, Mural e discussões. Teto travado em teste: 20 kB por linha
(`scripts/test-mural-sql-linhas.js`).

## 🏷️ CRITÉRIO DE INCLUSÃO DO MURAL (2026-12-07)

Professor: *"O mural é para artigos com aplicação clínica."* **Entram** ensaio clínico de fase 2 a 4, metanálise,
artigo de revisão com foco clínico, diretriz, consenso, discussão clínica, comunicado e Breaking News.
**Não entram** relato e série de casos, estudo pré-clínico ou experimental, estudo observacional (coorte,
caso-controle, transversal, qualitativo), fase 1, revisão de mecanismo sem aplicação clínica e síntese de
estudos qualitativos.

- O radar diário aplica o critério na importação: `foraDoCriterio()` em `.claude/skills/mural-claude-code/ponte.js`,
  que olha `INCLUI_SEMPRE` (metanálise, revisão sistemática, randomizado, diretriz, consenso) ANTES de barrar, e
  depois o título + o `studyType`. O que fica de fora vai para `radar_hidden`, com backup em
  `endodirect_tarefa_cc_bkp` (etapa `radar_oculto`). Arquivar, nunca apagar.
- **Acervo antigo:** o professor limitou o pente-fino aos artigos dos ÚLTIMOS 2 DIAS. Para os mais antigos, listar
  no Doc SYNC quantos seriam e esperar a aprovação dele. Em 07/12/2026 ficaram listados 843 itens antigos fora do
  critério (só 20 com card, que é o que aparece na grade).
- **Guarda desde 02/01/2027:** o SQL de ocultar pula o item que o aluno já vê, a menos que receba `pode: true` (aprovação do professor ou duplicata). Oito itens de outubro tinham saído sem a aprovação dele e voltaram no mesmo dia.
- **"Metanálise" é só cálculo que combina estudos** (07/12): revisão sistemática ou de escopo sem metanálise é "Artigo de Revisão". Vale na etiqueta do card, no filtro e na instrução do radar (v701).
- "Abordagem ao paciente" e revisão clínica com casos são "Artigo de Revisão"; recomendações de painel de especialistas são "Diretriz". "Perspectiva Clínica" fica escondida do aluno: só para o texto que se declara perspectiva, hipótese ou debate.
- 🧨 Revisão narrativa com aplicação clínica ENTRA: o pente-fino de 07/12 tirou por engano a revisão de selênio e
  diabetes tipo 2, e ela teve de voltar. "Ciência básica" é mecanismo sem conduta, não qualquer revisão.


## 🏷️ APROVAÇÃO DE MEDICAÇÃO PASSA A SE CHAMAR "BREAKING NEWS" (2026-12-05)

Professor: *"pode transferir para Breaking News tudo que for relacionado à aprovação de medicação"*. Substitui a
decisão de 20/07/2026, que mandava rotular tudo de `buildBreakingItem` como "Comunicado".

- **O que mudou é só o RÓTULO.** Por dentro, a aprovação já carregava a flag `breaking` desde sempre: ia ao topo
  do Mural e disparava o push automático. O aluno é que lia "Comunicado".
- `lib/news.js`, `buildBreakingItem`: `tipo: 'Breaking News'`.
- `.claude/skills/mural-claude-code/noticias.js`: o ramo de **lançamento comercial** e de **restrição/alerta**, que
  já tirava a flag `breaking`, agora também devolve `item.tipo = 'Comunicado'`. Sem essa linha, proibição da Anvisa
  apareceria ao aluno como Breaking News — o contrário do pedido de 02/12.
- **Acervo:** as 6 aprovações já gravadas em `radar_avisos` com `breaking:true` foram do rótulo "Comunicado" para
  "Breaking News" (backup `main-antes-rotulo-aprovacao-20261205`). Os 3 Comunicados sem a flag ficaram como estavam.
- Testes atualizados: `test-tarefa-claude-code.js`, `test-radar-feed-mudo.js`, `test-radar-anvisa.js` e
  `test-noticia-restricao.js` (este ganhou duas asserções novas, uma de cada lado da regra).

🧨 **Aviso digitado à mão não é aviso do robô.** No mesmo dia, o professor estranhou que a aprovação do GLP-1 oral
(04/11) tivesse entrado como Comunicado e sem push. Ela não veio da automação: foi digitada no painel (sem `auto`,
sem `sourceId`), e o disparo automático de Breaking News ao salvar só existe desde **24/11**. Ao investigar um
aviso, olhe `auto` e `sourceId` antes de culpar a classificação.

## 🧨 A REGRA DA FIGURA DE 04/12 DEIXA ARTIGO SEM `destaques` — E ISSO ESTÁ CERTO (2026-12-05)

A regra que proíbe número do próprio trabalho dos autores no `pagina.destaques` e arcabouço dos autores como
figura (pedido do professor de 04/12) teve o primeiro dia inteiro de uso: **6 dos 25 artigos da noite saíram com
`destaques` vazio** e 3 com menos de 3. São os que não têm número clínico nenhum no resumo — pré-clínico
(miR-335-3p na pancreatite, NNAT-SERCA2 na MASLD, folículos de suíno in vitro), revisão de mecanismo (ac4C no
esqueleto) e revisão sem desfecho numérico (saúde digital no diabetes tipo 1 pediátrico, harmonização das
classificações de obesidade).

**Não há buraco na página.** Em `muralPaginaHTML`, com `destaques` vazio o herói continua renderizando a figura
(`mv-hero` sem `mv-hero2`); o que desaparece é só a fileira de números. A alternativa — preencher com "4 níveis
qualitativos de evidência" ou "145 referências incluídas" — é o que o professor mandou tirar. Então, em artigo sem
número clínico, `destaques` vazio é o resultado correto, e não sinal de lote mal escrito.

## 🤖 ROTINA DIÁRIA DO CLAUDE CODE NO LUGAR DA API (2026-11-30)
Desde a v555 o radar, as Breaking News, a página + card do Mural e as discussões automáticas não chamam mais a API
cobrada à parte. O texto sai da tarefa diária do Claude Code, pela skill `.claude/skills/mural-claude-code/SKILL.md`:
- **Ordem:** limite (`get_session`) → radar (`aiSummary:false` → resumo, `aiSummary:true`; `semAbstract` → `radar_hidden`)
  → notícias (`candidatasNews` só com fonte oficial: FDA, Anvisa e sites das farmacêuticas; aprovação → Breaking News
  com `pushPendente:true`, o radar manda o push na rodada seguinte; lançamento comercial da empresa → Comunicado)
  → Mural (fila `endodirect_mural_artigos_fila(30, 25)` e, depois, os esgotados do servidor: `falhou` 2x nos 30 dias)
  → discussões (`selecionar`, até 5). Semana perto do fim: só radar e notícias.
- **Ferramentas** `radar.js`, `noticias.js`, `artigo.js`, `discussao.js` (+ `ponte.js`): o Claude Code escreve; a
  ferramenta entrega o texto às funções do servidor com um fetch simulado (sem rede) e gera o SQL com backup por item em
  `endodirect_tarefa_cc_bkp`, guarda e conferência por md5. O radar_avisos é alterado item a item dentro do banco, com o
  payload travado; o SQL recusa as janelas do radar (10:20–10:50 e 19:50–20:20 UTC). Teste: `scripts/test-tarefa-claude-code.js`.
- **Rede deste ambiente (30/11):** NCBI, PMC, Europe PMC e os feeds da FDA respondem; `news.google.com` e
  `investor.lilly.com` são recusados pelo proxy (403), então as notícias só veem a FDA até esses hosts serem liberados.
- **Achados ao montar a rotina:** o leitor do JATS ignorava `<body id="…">` (Wiley: Obesity, DOM), e 11 artigos abertos da
  fila de discussões nunca tinham texto; e `conferirNumeros` recusava a Lancet ("8·7") e o resumo do PubMed com entidade
  crua ("5&#xb7;9"), causa de 10 dos 24 artigos esgotados do Mural. Os dois corrigidos no lib.
- **Prompt da rodada completa** (madrugada; sessão nova por dia, com o repositório e o conector Supabase):
  > Rotina diária do Endodirect: radar, notícias, Mural e discussões sem a API cobrada à parte. Siga a skill
  > mural-claude-code (.claude/skills/mural-claude-code/SKILL.md), na ordem: limite (get_session), radar, notícias, Mural
  > (até 25) e discussões (até 5). Banco só pelo conector Supabase (execute_sql, projeto eutizblmrcypzyqzczgq). Nunca
  > chame api.anthropic.com. Arquivos de trabalho fora do repositório; nada desta rotina vai para commit. Relatório curto
  > no fim; silêncio se não havia nada pendente.
- **Prompt da checagem só de notícias** (09h43 e 16h43 de Brasília; pedido do professor em 30/11):
  > Checagem de notícias regulatórias do Endodirect. Siga só a seção "Modo só notícias" da skill mural-claude-code:
  > aprovação, registro ou indicação nova de medicamento de endocrinologia pela Anvisa ou FDA vira Breaking News;
  > lançamento comercial no site oficial da empresa vira Comunicado; só fontes oficiais (FDA, Anvisa, sites das
  > farmacêuticas), nunca imprensa; sem duplicar o que já está no Mural. Não faça radar, páginas nem discussões. Banco só
  > pelo conector Supabase. Nunca chame api.anthropic.com. Sem nada novo, termine em silêncio.
- A checagem das 16h43 (19h43 UTC) fica a 7 minutos da janela do radar: o SQL recusa entre 19:50 e 20:20 UTC, e aí se
  roda de novo às 20h21 UTC. Sem `news.google.com` e `investor.lilly.com` liberados, a Anvisa e as empresas não chegam
  (só a FDA).

## 📄 REDEFINE 9: DISCUSSÃO A PARTIR DO PDF DE ARTIGO FECHADO (2026-11-16)
O professor mandou o PDF do REDEFINE 9 (Lancet Diabetes & Endocrinology, © Elsevier, todos os direitos reservados),
o do comentário que o acompanha e dois comunicados da Novo Nordisk, e pediu: "Inserir no mural de artigos".
- **Artigo fechado também ganha discussão à mão**, como os abertos fora do PMC: o texto entra com redação própria e os
  números como fato. Nenhuma tabela nem figura reproduzida, só citadas em palavras (`meta.nota_licenca`).
- **Conferência número a número contra o PDF** antes de gravar. A única figura calculada, e não impressa, era "36%" de
  interrupção no placebo (37 de 102); trocada pela contagem. Na discussão as RPCs devolvem vazio para quem não tem
  login (`auth.uid()`): para conferir daqui, simular o usuário com `set_config('request.jwt.claims', …, true)`.
- **Comunicado de empresa no mural:** tipo Comunicado, `fonte: Novo Nordisk`, em `adm_avisos`, com a cautela de que é
  comunicação da fabricante e com o que não é revisado por pares; números que só existem no apêndice ficam marcados
  como não conferidos.

## 🧨 O MESMO ARTIGO DUAS VEZES NO MURAL: PUBMED DE MANHÃ, RSS DA REVISTA À NOITE (2026-11-16)

O REDEFINE 9 (Lancet Diabetes & Endocrinology) estava duas vezes no mural: `pubmed:43033821` às 10h31 UTC de
15/11, com resumo bom, e `journalrss:LancetDiabEndo:…` às 20h24, com o texto genérico ("o abstract disponível
contém apenas data de publicação, fonte e lista de autores"), no topo. Era esse o card do print do professor.

- **Por quê:** a dedup DENTRO da rodada já comparava título normalizado (PubMed × RSS novos juntos), mas a dedup
  ENTRE rodadas (`existingMuralKeys`) guardava o título exato. Os dois títulos diferem num travessão
  ("cagrilintide–semaglutide" × "cagrilintide-semaglutide") e no ponto final.
- **Conserto:** `chaveTitulo(t)` = `titulo:` + minúsculas sem acento, só letras e números, e só a partir de 30
  caracteres (título curto como "Editorial" casaria artigos diferentes). Entra em `existingMuralKeys` e é
  conferida em `findRelevantArticles` (PubMed) e `fetchJournalRssItems` (RSS das revistas). As sociedades não
  mudaram. Teste `scripts/test-radar-dedup-titulo.js`.
- **Ainda aberto, de propósito:** `buildJournalRssItem` aceita o card quando a IA diz `semAbstract` mas o resumo do
  RSS tem mais de 200 caracteres. No REDEFINE 9 esses 200+ eram só a lista de autores. Não mexi: é o mesmo
  critério que salva os RSS de resumo longo e IA desconfiada; anotado em [[Pendências]].

## 🧨 RESUMO DA IA CORTADO VIRAVA CARD GENÉRICO NO MURAL (2026-11-15)

Professor, com print do card do REDEFINE 9 (CagriSema) no Mural de artigos: *"Ficou muito generico esse
post aqui do mural"*. O card dizia só "Artigo recente sobre diabetes, tecnologia e controle metabólico,
publicado em ... e selecionado pelo radar Endodirect...".

- **Causa:** a troca para o Sonnet 5.5 (09/11). O mesmo JSON do resumo (`summarizeWithAI`) passou a sair
  com mais tokens e, em parte dos artigos, bateu nos **700 de `max_tokens`**: chegava cortado, sem a chave
  final, o parse falhava, a função devolvia `null` **sem log** e `buildMuralItem` publicava o texto de
  reserva. De 10/11 a 15/11 foram 25 artigos do PubMed, de 2 a 7 por dia; antes da troca, nenhum desde
  agosto. Sinal do corte: entre os que passaram, o maior resumo caiu de 1.097 para 898 caracteres.
- **Por que a bancada de 09/11 não pegou:** o radar foi medido uma vez só (4,2 s, JSON válido). O corte
  acontece em cerca de 1 a cada 4 artigos, os de abstract mais longo. **Lição: o teto de saída se mede
  pelo MAIOR caso real, não pela média de uma amostra.**
- **Correção (PR #1039):** `AI_MAX_TOKENS_ARTIGO = 1600` e `AI_MAX_TOKENS_SOCIEDADE = 1400` no radar,
  900 na Breaking News (só se paga o que é gerado). Toda saída sem resumo escreve
  `[radar] resumo da IA falhou (pmid N): <motivo>` no log da Vercel (HTTP, recusa, cortado no
  max_tokens, JSON inválido, tempo esgotado). Com a chave configurada, **artigo sem resumo não vai ao
  mural**: fica de fora da rodada e, como não é gravado, a busca seguinte o acha de novo. O texto de
  reserva só sobra para quem roda sem chave. Teste `test-radar-resumo-cortado.js` (ci 17c-undecies-at).
- **Os 26 cards genéricos já gravados** (25 de 10–15/11 e 1 de 20/08) foram refeitos a partir dos
  abstracts do PubMed, no formato do radar, com subespecialidade e tipo corrigidos (o texto de reserva
  herdava o balde da busca: aldosteronismo primário estava em "Obesidade", ferroptose no DMG em
  "Lípides"). Backup `main-antes-mural-resumos-refeitos-2026-11-15`; troca guardada por `sourceId` e
  pela presença do texto genérico; só os 26 mudaram. Marca `resumoRefeito: '2026-11-15'`.

## 🧨 BREAKING NEWS DE 2024 COMO NOTÍCIA DO DIA: A DATA DO FEED NÃO É A DO EVENTO (2026-11-10)

O professor, com o print do push das 07:45 ("🚨 Breaking News · FDA / Eli Lilly — FDA approves
selpercatinib for RET fusion-positive thyroid cancer") e da página da FDA: *"É de hoje mesmo?"*.
Não era: a aprovação é de **12/06/2024**.

- **Causa:** o feed oficial da FDA republicou em 09/11, com `<pubDate>` novo, duas páginas de
  2024 da seção Cancer Approvals (a do RET-fusão, de 12/06/2024, e a do carcinoma medular, de
  27/09/2024). `isRecent` só olhava o `<pubDate>`. A IA escreveu "Em 12 de junho de 2024" no
  resumo e marcou como breaking mesmo assim, porque o pedido não dizia que dia era hoje nem
  perguntava a data. O push automático conferia só `at`, que também era a data do feed.
- **Correção (`lib/news.js`, `lib/push-breaking.js`):**
  - a data do EVENTO é lida no texto: datas completas em inglês e português, valendo a mais
    recente citada;
  - a captação descarta o evento com mais de 30 dias;
  - a IA recebe a data de hoje, devolve `data_evento`, e página antiga republicada é `breaking: false`;
  - o item grava `dataEvento`, e o push automático exige evento de até 7 dias. Nos itens antigos,
    sem o campo, o push lê a data no próprio texto.
  - Teste: `scripts/test-breaking-data-evento.js` (ci 17c-undecies-x).
- **Limpeza:** os dois itens saíram do mural e as chaves foram para `radar_hidden` (backup em
  `endodirect_global_state_backup`, motivo "selpercatinibe"). O push já enviado não tem como ser
  desfeito.

## 🎓🔔 AULA NOVA DA EDUCAÇÃO MÉDICA CONTINUADA VAI PARA O CELULAR (2026-11-07)

Pedido do professor: *"Quando tiver uma aula nova de educação médica continuada, avisar os alunos
como post de notificação no celular."*

- **Quando sai:** ao clicar **"+ Adicionar aula"** em Cursos › Importar videoaula, com o curso
  **Educação Médica Continuada** (`emc`).
  - O formulário mostra a caixa "🔔 Avisar os alunos no celular quando a aula for salva",
    marcada por padrão; ela só aparece com esse curso e só para aula nova.
  - Editar aula não avisa.
  - A gravação da aula ao vivo entra pelo mesmo formulário, então também avisa.
- **Ordem:** primeiro grava no servidor (`queueRemoteStateSave(true)`), depois manda
  (`avisarAulaEmc`). Quem toca na notificação na hora já encontra a aula. Se o save falhar, o
  painel explica e aponta o botão de reenvio.
- **Canal:** o mesmo dos avisos do mural: `admSendPush` → `api/admin/refresh-radar`, action
  `push`, `sendToAll`. Vai para todos os celulares inscritos; em 07/11 eram 20 aparelhos:
  11 Gold, 2 professores e 5 sem plano.
- **Mensagem:** título "🎓 Nova aula · Educação Médica Continuada", corpo com o título da aula,
  link `/#cursos/emc-<at>`.
- **O link abre Cursos › EMC na subespecialidade da aula.**
  - `LINK_PAINEIS` ganhou `cursos`. O pedido fica em `cursoLinkPendente` até os acessos e as aulas
    chegarem (`aplicarCursoLinkPendente`, no começo de `renderCursosAluno`) e vale uma vez.
  - Quem não é Gold cai no curso com a aula-amostra e o convite para assinar.
  - O professor cai em Cursos do painel.
- **Botão no card:** toda aula da EMC no painel tem "🔔 Avisar no celular", que vira "🔔 Avisada
  em dd/mm" (`pushAt` na aula). Reenviar pede confirmação.
- **Prova:** `scripts/test-emc-aula-push.js` (17c-undecies-q no `ci-validate`).
- **Em aberto:** se o professor preferir que só o Gold receba, é preciso uma ação nova no
  `refresh-radar`, que filtre as inscrições pelos acessos.

## 📄 BOTÃO DO ARTIGO ORIGINAL NOS POSTS AUTOMÁTICOS DO MURAL (2026-10-16)

Pedido do professor: *"Colocar o link para o artigo original nos posts automáticos do
mural. Fica ruim de ter que procurar pelo artigo manualmente."* O link existia, mas
no NOME da revista, no pé do card ("Fonte: Frontiers in Endocrinology"), depois do
texto e da discussão: ninguém o lia como o artigo (A/B no Chromium, celular e
notebook: na versão publicada o card não tem nada que diga "artigo").

- **`muralLinkArtigoHTML(a)`**, logo abaixo da data no card vivo (`muralNoticeCardHTML`,
  o do aluno e o do professor): botão **"📄 Ler o artigo original ↗"**; **"Ler o texto
  completo (acesso aberto) ↗"** quando `oa === true` (link do PMC); **"Abrir o comunicado
  oficial ↗"** na breaking news (`news:`, `breaking`, `official`); **"Abrir a publicação
  original ↗"** nos posts de sociedade (`society:`). **"PubMed ↗"** ao lado quando há
  PMID (5 a 9 dígitos) e o link não é do PubMed. Aba nova, `noopener noreferrer`, alvo
  de toque de 34px.
- **Só posts do radar** (`auto === true`, booleano como no banco): o aviso escrito pelo
  professor segue com a fonte como ele a pôs.
- **`muralLinkLimpo`** tira `af` (marca do feed RSS da Wiley, `?af=R`) e `utm_*` do
  endereço; o artigo é o mesmo e o link fica limpo para compartilhar. Endereço que o
  `URL()` recusa volta cru e passa pelo `esc` (o teste cobre esse caminho: sem ele, a
  mutação que tira o `esc` sobrevivia, porque o `URL()` já codifica aspas e sinais).
- **No banco (16/10):** 2.175 posts do radar, todos com link (870 do PMC, 840 doi.org, 465
  de revista) e 1.712 com PMID. Nada a migrar: o botão sai do que já está gravado.
- **Prova:** `scripts/test-mural-link-artigo.js` (17c-undecies-i; 5 de 5 mutações mortas)
  e `scratchpad/mural-link-navegador/check.js` nos dois lados (celular 392px e notebook).
  `sw` v300.

## 🧑‍🏫 O LINK DA QUESTÃO DO DIA TAMBÉM VALE PARA O PROFESSOR (2026-10-16)

Vídeo do Eduardo (professor, Android, Gmail): *"ainda não está direcionando para a
resposta da questão"*. Ele toca "Conferir a resposta na plataforma" e o app abre o
painel do professor em **Analytics**. **Causa:** a entrada do professor (`startApp`,
ramo admin) DESCARTAVA o pedido de painel (`consumirLinkPainel()` com o comentário
"link de aluno não vale no painel do professor"), e o `hashchange` também saía cedo
para admin. Para aluno o link funcionava desde 10/10 (o harness confirma). Professor
também lê o e-mail e, desde 15/10, recebe a notificação da Questão do Dia.

- **`abrirLinkNoPainelDoProfessor(l)`**: `/#qotd/<id>` → seção **Questão do Dia**
  (`qotdarq`, o arquivo com gabarito em destaque e comentário) aberta NA questão, com o
  filtro de subespecialidade zerado; `/#mural` → seção Mural do painel; `/#aovivo` não
  tem seção no painel do professor e fica a de sempre. Vale na entrada e com o app
  aberto (`hashchange`). A rolagem até a questão (`admQotdArchRolar`) espera a lista
  chegar: a primeira pintura vem antes do hydrate, e o re-render do hydrate tenta de novo.
- **Dono da Questão do Dia** (que não vê o `qotdarq` no menu, só o gerador): o link abre
  o `qotdarq` mesmo assim; `renderAdmSec` não tem guarda para essa seção.
- **Prova:** `scripts/test-qotd-link-direto.js` ganhou o ramo do professor (comportamento
  em jsdom e a fiação no `startApp` e no `hashchange`; 4 de 4 mutações mortas) e
  `scratchpad/qotd-link-navegador/check.js` (login de professor simulado, celular): a main
  reproduz o vídeo (Analytics, nada aberto); a nova abre o arquivo na questão, com o
  comentário à vista, e a troca do "#" com o app aberto também leva à questão.

## 🧠🔔 A QUESTÃO DO DIA VAI POR NOTIFICAÇÃO NO CELULAR (2026-10-15)

Relato do professor, no iPhone: *"No e-mail, quando eu tentei responder a questão
e clico na resposta, ele joga para o Explorer. Não tem como direcionar diretamente
para o aplicativo?"*. Pelo link, não há como: o Mail abre todo link no navegador, e
a Apple só desvia link para aplicativo da App Store; app instalado pela tela
inicial fica de fora (no Android o link já abre no app instalado). O que abre
DENTRO do app instalado é a notificação: o toque dispara o `notificationclick` do
`sw.js`, que foca uma aba aberta (ou abre uma nova) na url da mensagem, e o app lê
`/#qotd/<id>` desde 10/10. Com o OK do professor (*"Pode fazer"*):

- **`lib/push-qotd.js`**: `mensagemPushQotd(q, base)` → título "🧠 Questão do Dia",
  corpo = enunciado cortado no fim de palavra (200 caracteres), url
  `base + '/#qotd/' + id` (id pelo mesmo filtro do botão do e-mail), tag própria
  `endodirect-qotd` (não substitui uma breaking news ainda não lida).
  `pushQotd({qotd, enviar, configurado, base})` nunca lança: sem questão, sem VAPID,
  sem função de envio ou envio falho → `sent:false` com motivo.
- **`lib/newsletter.js`**: depois de confirmar a entrega do e-mail (o ponto em que a
  reserva do dia já não volta) e antes de gravar `newsletter_qotd_id`, chama
  `pushQotd` **só quando a edição levou questão nova** (o mesmo `qotd` do e-mail).
  O retorno traz `pushQotd` e o cron o registra na resposta. **Nenhuma chave nova no
  payload**: `newsletter_qotd_id`, gravado no mesmo run e preservado pela lista de
  chaves do servidor no `index.html`, é a marca de "já avisada".
- **`api/admin/refresh-radar.js`**: ação `qotd-push` (token de admin): lê o estado pela
  service key, pega a última postada (`currentQotd`) e manda a mesma mensagem. 503 sem
  VAPID, 404 sem questão postada.
- **`index.html`**: a aba **Postados** do painel da Questão do Dia ganhou o cartão
  "🔔 Notificação no celular" com o botão **"Enviar a notificação agora"** (pede
  confirmação; `admSendPush({action:'qotd-push'})`: o `Object.assign({action:'push'},
  payload)` deixa o payload sobrescrever a ação). `sw.js` v299.
- **Prova:** `scripts/test-push-qotd.js` (17c-undecies-h no `ci-validate`): mensagem,
  envio fail-safe, posição do gancho na newsletter (entre a entrega confirmada e a
  gravação da marca), ação admin com guarda, botão do painel e `sw.js` abrindo a url.
  Harness de fumaça do app em Chromium verde.

**Quando sai:** no cron das 07:30 BRT, logo depois do e-mail; o auto-post da questão
vem antes da newsletter no mesmo cron, então a mensagem é a questão do dia. **Quem
recebe:** todas as inscrições de `endodirect_push_subs` (15/10: 21 aparelhos, 19
alunos, 9 iPhones). No iPhone é preciso ter o app na tela inicial e ter aceitado
notificações, que é o que o app já pede no mural.

**Limites, de propósito:** se a edição do dia não sair (menos de 3 artigos, sem
destinatários, Resend fora), a notificação não sai; o botão do painel resolve na
hora. Não há reenvio automático no run seguinte: a questão seria a mesma e o bloco
do e-mail é omitido. Responder pela própria mensagem segue em [[Pendências]].

**Conferir em 16/10:** a resposta do cron (`newsletter.pushQotd.sent` e `push.sent`)
nos logs da Vercel, e o relato do professor pelo botão.

## 📲 PUSH A PARTIR DO CARD DO MURAL (2026-08-28)

O professor pediu para disparar no push a aprovação do Mounjaro. **O caminho não
existia:** o push só saía ao PUBLICAR um aviso **manual**, pela caixinha do
formulário. Para avisar sobre notícia trazida pelo radar seria preciso
convertê-la em aviso — e a conversão **apaga `sourceId`, `breaking` e `auto`**,
o que quebra a dedup: a mesma notícia voltaria como item novo assim que o feed a
trouxesse.

Agora todo card do mural tem **📲 Notificar**. ⚠️ **Correção de 25/09/2026:** o
botão tinha sido posto no card da versão ANTIGA do painel (`admMuralSecHTML`
base), sobrescrita mais abaixo e nunca renderizada — o professor nunca o viu, e
só apareceu quando ele relatou "mudei para breaking news e não gerou push". O
botão está agora no card vivo (`muralNoticeCardHTML(a,true)`), e o editor do
card ganhou a caixa "📲 Notificar os alunos ao salvar", marcada sozinha quando o
tipo MUDA para Breaking News. **Desde 05/10/2026 o radar notifica sozinho as
Breaking News de fonte OFICIAL** (decisão do professor entre manual/oficial/todas;
ver a seção abaixo); as de fonte não oficial continuam dependendo do botão.
Regras que ficam:

- **Lê o card, não escreve nele.** É a razão de existir do botão; o teste proíbe
  `saveRemoteState`, `persistAdm` e qualquer escrita dentro do handler.
- **Confirma com o TÍTULO à vista.** Envio vai para todos os aparelhos inscritos
  e não tem desfazer; "tem certeza?" sem o texto não impede disparo errado.
- **O corpo da notificação é o título do item** — quem recebe precisa saber o que
  aconteceu, não que "há novidade".
- **O link leva ao mural**, não à fonte: mandar para o site da farmacêutica tira
  o aluno da plataforma.
- Botão trava durante o envio: dois cliques são duas notificações.

⚠️ **O push NÃO pode ser disparado de fora do painel.** O endpoint exige token de
sessão de admin (ou o `CRON_SECRET`), e a chave VAPID vive no servidor. Não há
como um agente disparar por conta própria, e isso é proteção, não limitação —
notificação em massa é irreversível.

## 🚨 PUSH AUTOMÁTICO DAS BREAKING NEWS OFICIAIS (2026-10-05)

Pergunta aberta em 25/09, respondida pelo professor em 05/10: *"oficial"* (entre
manual, oficial e todas). Medido antes: ~1 breaking por semana, 2 de fonte
oficial em 8 semanas. `lib/push-breaking.js`, chamado por `runRadar` logo
**antes** do `saveGlobalPayload`:

- **Quem:** item `breaking` que passe em `isBreakingTrusted` (feed oficial —
  FDA, ANVISA, EMA, fabricantes — ou origem na allowlist de `lib/news.js`).
- **Quando:** só no **primeiro aparecimento** (`merged.fresh`); o que já estava
  gravado nunca dispara. Item publicado há mais de 7 dias não dispara (feed
  voltando de pane traz coisa velha).
- **Quanto:** **um por dia** (dia civil de Brasília). A marca `pushAutoAt` fica
  no próprio item de `radar_avisos` — campo do servidor, preservado pelo save do
  painel e pela mescla do radar (o spread do item vem antes do replacement) —
  **sem chave nova no payload e sem tocar no gatilho** que preserva chaves (a
  lição de 07/09 e 24/09). Dois oficiais no mesmo run: vai o mais recente; o
  outro fica para o botão 📲.
- **Como:** o mesmo formato do botão — título "🚨 Breaking News · FDA", corpo =
  título do item, link `#mural`, tag `endodirect-aviso` — pelo `sendToAll`.
  Sem VAPID no servidor, não tenta. Envio falho ou recusado **não marca**.
- **Onde aparece:** `result.pushAuto` do `runRadar` (log do cron e resposta do
  "Atualizar radar agora").
- **Horário:** o dos runs (07:30 e 17:00 BRT) e o do botão do painel; sem regra
  de horário própria.
- **Caso raro anotado:** push enviado e gravação do payload falhando em seguida
  → o item volta como `fresh` no run seguinte e pode ser notificado de novo.

Prova: `scripts/test-push-breaking-oficial.js` (no `ci-validate`).

## 🧨 ANVISA SEM FEED PRÓPRIO: O GOV.BR VIROU REACT (2026-11-04)

O professor mandou o print de *"Anvisa aprova primeiro medicamento de GLP-1 oral para
obesidade"* (gov.br, 04/11, 05h06 BRT) e disse: *"Não capturou essa notícia. Tive que
implantar manualmente."* Ele lançou o card às 11h37 UTC (em `adm_avisos`).

**A causa:**
- O gov.br migrou para uma página React (Volto), sem RSS. O feed `.../assuntos/noticias/RSS`
  responde **404 desde 10/10**, e o `portal.anvisa.gov.br` nem resolve mais.
- O alerta de feed mudo funcionou: avisou em 10/10, assinatura
  `ANVISA oficial|http404;ANVISA portal|http403;Eli Lilly|http403`. Só que, desde então, a
  ANVISA tinha **uma rota só**, a busca "ANVISA aprova medicamento" no Google News, e ela não
  trouxe a notícia a tempo da rodada das 10h45 UTC.
- Daqui não dá para conferir o Google News: o host é bloqueado na sessão.

**Rotas oficiais testadas, nenhuma serve:**
- `++api++` devolve HTML (a busca responde "Estamos em manutenção");
- a pasta `noticias-anvisa/2026` traz só os 25 primeiros itens (de janeiro) e não pagina
  (`b_start` e `page` ignorados);
- o `sitemap.xml.gz` (13 partes, 24 s cada) não lista as notícias de 2026.

**O que mudou em `lib/news.js`:**
- Os dois feeds mortos saíram da lista.
- A ANVISA ganhou três buscas: "ANVISA aprova medicamento", "Anvisa aprova" e
  "Anvisa site:gov.br". Todas passam pela allowlist (domínio gov.br ou anvisa.gov.br, ou o
  nome "Anvisa").
- Novo `tituloComparavel()`: o título da busca vem com o sufixo
  " - Agência Nacional de Vigilância Sanitária - Anvisa", e por isso não batia com o card
  lançado à mão. Agora a comparação é feita sem o sufixo, sem acento e sem pontuação, contra
  todos os títulos do mural, e também entre as três buscas. Assim a notícia entra uma vez só
  e não repete a do professor.
- Teste `scripts/test-radar-anvisa.js` (no ci-validate); o `test-radar-cadencia.js` passou a
  exigir a busca presa ao gov.br no lugar do feed RSS.

**O que vai acontecer:**
- Na próxima rodada, a assinatura dos feeds mudos muda para só `Eli Lilly|http403`, e o
  alerta manda **um** e-mail.
- O feed oficial da Lilly segue com 403. A Lilly tem a busca como 2ª rota desde 28/08.

## 🧨 FEED OFICIAL MUDO: ZERO ITEM DA LILLY EM 1.019 (2026-08-28)

O professor mandou o print da aprovação do FDA para o **Mounjaro (tirzepatida)
reduzir risco cardiovascular no diabetes tipo 2** e disse: *"não pegou essa info
no mural"*. Estava certo, e a causa não era o filtro.

**O defeito era o SILÊNCIO.** `fetchFeed` nunca lança — de propósito, para que um
feed fora do ar não derrube o radar. Só que ele também **não avisa**. Medido no
acervo antes do conserto:

| medida | valor |
|---|---|
| itens no `radar_avisos` | 1.019 |
| itens que citam a Lilly | **0** |
| feed oficial da Lilly na lista | desde sempre |
| feed oficial do FDA | entregando (PCSK9 oral em julho) |

Um feed morto degradou em silêncio pelo acervo inteiro, e quem descobriu foi o
professor lendo a notícia na fonte. **Fail-safe é para NÃO DERRUBAR, não para não
contar.**

O que ficou:

- **`saudeDosFeeds()`** registra a última rodada por feed (ok, status, nº de itens,
  erro); `runRadar` devolve os **oficiais mudos** e o **cron alerta**.
- ⚠️ **Mudo inclui HTTP 200 com zero itens** — o modo de falha que passa por
  saudável para sempre. Contar resposta não basta; tem de contar **item**.
- **Só os oficiais entram no alerta.** Feed de busca vazio num dia é rotina, e
  alerta que dispara por rotina ensina a ignorar alerta.
- **A Lilly deixou de ter rota única:** ganhou uma busca (Google News), como a
  Novo Nordisk sempre teve. Ela era a única fabricante da lista com uma rota só —
  e era justamente a que não entregava. Confiável pelo domínio `lilly.com`, então
  a segunda rota não afrouxa a allowlist.
- O comunicado foi **inserido à mão** no mural com o mesmo `sourceId` que o radar
  geraria, para que a captação futura **deduplique em vez de repetir**.
- ⚠️ **O `probeNews` existia e nunca foi chamado por ninguém** — diagnóstico que
  ninguém roda não é rede de segurança. O que passou a valer é o alerta
  automático, não a ferramenta que espera alguém lembrar dela.

## Os e-mails que saem sozinhos (e o que trava cada um)
Todos pegam carona no cron diário do radar (10:30 UTC) — o plano limita o número de crons, então **nenhum e-mail tem função serverless própria**.

| e-mail | quem recebe | o que impede o disparo repetido |
|---|---|---|
| Newsletter do dia | inscritos | `newsletter_sent` (trava claim-first) |
| Degustação: aviso + win-back | quem está/esteve em degustação **e nunca pagou** (desde 08/11/2026) | chave por pessoa no ledger `trial_emails` |
| Campanha "o que entrou desde a sua degustação" | ex-degustação | chave única `novidades_2026_08` — dispara uma vez e acabou |
| **Reengajamento (14+ dias parado)** | **assinante pagante** | **cooldown de 30 dias na RPC** |
| Lembrete da enquete EMC (04/11/2026) | Gold ativo que ainda não votou (RPC `endodirect_enquete_cme_pendentes`, só service_role) | ledger `enquete_lembrete_sent[<campanha>]`, chave protegida pelo gatilho; janela da campanha (`CAMPANHAS` em `lib/enquete-lembrete.js`) |

**🧨 Ex-assinante recebia "sua degustação terminou" (corrigido em 08/11/2026).** Todo assinante entrou pela degustação, então todos têm `deg_trials.__start`. A RPC `endodirect_trial_email_targets()` excluía só quem tinha plano **ativo**: no dia em que o plano vencia ou a cobrança recorrente falhava, o assinante virava "aluno no dia 100+ da degustação" e recebia o win-back. Aconteceu com dois recorrentes em atraso (27/08 e 24/10/2026); 41 pagantes estavam na fila, a maioria das anuais vencendo entre 06 e 11/2027. Agora quem tem **qualquer** linha de acesso pago (`endodirect_acessos` com provedor que não seja `manual`/`interno`, em qualquer status) ou qualquer linha em `endodirect_assinaturas` sai do funil da degustação para sempre. Para essa pessoa existe o aviso de renovação, que fala do plano. Cortesia vencida continua não contando como compra. Arquivo: `supabase/degustacao-sem-ex-assinante.sql`; teste: `scripts/test-degustacao-alvos.js` (ci 17c-undecies-s).

**Como conferir que o aviso de degustação está saindo (08/11/2026):** (1) ledger `trial_emails`, contagem de `warn`/`winback` por dia, sem e-mail; (2) cruzar quem passou do dia 5 sem plano com quem tem `warn`; (3) Resend `list-logs`: todo `POST /emails/batch` do cron (~10:46 UTC) com 200; (4) Resend `list-emails` para o status `delivered` do dia. O ledger sozinho prova o alvo, não a entrega (ver abaixo).

**⚠️ O reengajamento é o único cuja condição NÃO expira sozinha.** Nos outros, a pessoa sai do público naturalmente (assinou, a degustação acabou, a campanha já foi). Aqui, quem está parado hoje continua parado amanhã: **sem o cooldown, o mesmo grupo receberia o mesmo e-mail todo dia** até marcar como spam — e aí o domínio de envio inteiro paga o preço. A regra e o cooldown vivem em `endodirect_reengajamento_alvos(p_dias, p_cooldown)`; o envio grava a data em `trial_emails[email].reengajamento`.

Detalhes que valem para os quatro: opt-out (`newsletter_unsub`) é conferido **na RPC e de novo antes de enviar**; `List-Unsubscribe` em todos; teto `MAX_PER_RUN` por execução; e **conteúdo contado na hora do envio** — número ou título chumbado em e-mail envelhece calado. No reengajamento os títulos saem do mural respeitando `radar_hidden`: o que o professor apaga não reaparece na caixa de ninguém.

### A fila de discussões não chega a zero — e isso é o limite, não defeito (2026-07-31)
Depois de retirar o botão, a cadeia drenou 3 pendentes e **parou em 1**: `pubmed:42475087` ("Cardiovascular Risk Reclassification With the 2026 Dyslipidemia Guidelines"). Ele tem link de PMC e entra na fila pelo **título** (o regex pega "Guidelines" mesmo com `tipo:'Estudo Original'`), mas nenhuma gravação sai.

**Causa mais provável, NÃO confirmada daqui** (o proxy bloqueia o PMC): o PMC tem só o **resumo depositado**, então `parseJats` devolve `null` pelo piso de **600 palavras** e `gerarDiscussao` volta `sem_texto_integral`. Confirmar é abrir `https://www.ncbi.nlm.nih.gov/pmc/articles/PMC…/` do item e ver se há corpo de texto.

- **Não há vazamento de custo:** `fetchFullText` roda **antes** da chamada de IA, então a retentativa custa um GET ao PMC e nada de tokens. O que fica é a fila permanentemente em 1.
- **O efeito colateral que importa:** como esse item nunca grava, a marca de "cadeia andando" (`deveKickar` olha a escrita mais recente em `endodirect_mural_discussoes`) nunca se renova por causa dele — cada carga de página ≥10 min dispara uma partida que tenta o mesmo artigo. Barato, mas eterno.
- **Se incomodar,** a saída é um teto de tentativas por `sourceId` (coluna de falhas ou lista de descartados), não afrouxar o piso de 600 palavras — discussão a partir de resumo é exatamente o erro de 28/07.

### ✅ Artigo aberto FORA do PMC: o professor manda o PDF e a discussão entra à mão (2026-07-31)
O caso previsto na pendência aconteceu no mesmo dia. `pubmed:42533758` ("Is Hypercortisolism Treatable?", Diabetes, Obesity and Metabolism) é **acesso aberto na editora e não está no PMC** — a repescagem não o alcança e nunca vai alcançar. O professor mandou o **PDF do texto integral** e pediu a revisão no mural.

- **Caminho usado:** extração do texto do PDF (16 páginas, 14.007 palavras) → discussão redigida no **mesmo formato das automáticas** (as 5 seções `## `, registro formal, sem jargão de IA) → `insert … on conflict (source_id) do update` em `endodirect_mural_discussoes`. Verificado pelas RPCs: aparece em `endodirect_mural_discussoes_ids()` e `endodirect_mural_discussao()` entrega 24.217 caracteres.
- **⚠️ Escrever nessa tabela por fora do app é SEGURO**, ao contrário de `endodirect_global_state.payload`: o cliente só a **lê** (por RPC), nunca a regrava inteira. Foi o payload que me clobberou duas vezes hoje; aqui não há corrida.
- **⚠️ LICENÇA CC BY-NC-ND — e por isso as 3 tabelas do artigo NÃO foram reproduzidas.** `NC` proíbe uso comercial e a plataforma é paga; `ND` proíbe derivado, e traduzir/reformatar uma tabela é derivado. A discussão cita os **números** (fato não é protegido) com redação própria. Registrado em `meta.nota_licenca`.
  - ⚠️ **Isto expõe uma lacuna do caminho automático:** `parseLicense` calcula `redistribuivel` (só CC BY/CC0) mas o `lib/fulltext.js` usa esse campo **só para figuras** — as tabelas do JATS são reproduzidas independentemente da licença. Num artigo CC BY-NC-ND vindo do PMC, hoje, a tabela seria colada. Ver [[Pendências]].
- **O que a discussão priorizou**, e vale como modelo: os números que separam **rastreio positivo de doença** (14,3% de DST anormal × 2,1% de Cushing confirmado), os **três passos que mudam conduta** (pedir o DST antes de somar droga; medir dexametasona sérica junto; desescalar insulina/anti-hipertensivo quando o cortisol cai) e o **conflito de interesse** — a edição temática foi financiada pela **Corcept**, que fabrica mifepristona e desenvolve relacorilante, as duas drogas com mais espaço no texto.

### 🎬 Tabela do artigo em texto cru e com linhas deslocadas — o vídeo do Eduardo (2026-10-14)
O Eduardo mandou ao professor um vídeo do celular (46 s, Android) rolando a discussão de uma revisão sistemática da Frontiers in Endocrinology sobre disruptores tireoidianos em roedores (`pubmed:42865381`, PMC13654789, CC BY). O áudio não pôde ser ouvido: os serviços de transcrição estão bloqueados no contêiner, e a leitura foi pelos quadros. **O que se via:** as Tabelas 4, 5 e 6 inteiras como texto cru (`| ↓T4 ↑TSH | | | | |`, `|---|---|…`, `| Arsenic | 3067 |…`) e, nas que abriam, linhas como `| 1081 | 7 w | 21 d | 10–300 ppm/d | |`.

**Duas causas, as duas no `tableToMarkdown` (`lib/fulltext.js`), que converte a tabela do JATS:**
1. **O rowspan era ignorado.** A célula mesclada na vertical ("Aroclor 1254" cobrindo três linhas) não reservava a coluna nas linhas de baixo, e cada célula deslizava uma posição para a esquerda: o número de referência caía na coluna do nome da substância, a duração na do número. **Dado na coluna errada, não só aparência.** Só nesse artigo eram 81 células com rowspan (56 na tabela de 193 linhas).
2. **O `<thead>` de duas linhas.** A de cima era um rótulo de largura total (`↓T4↑TSH`, colspan 5), e ela virava o cabeçalho, com uma célula preenchida e quatro vazias. O `muralTextHTML` exige duas células cheias para ABRIR tabela (a regra de 02/08 só afrouxou a CONTINUAÇÃO), e a tabela inteira ia para o parágrafo.

**Correção:**
- **Conversor:** a grade é montada como o navegador monta. O rowspan reserva a coluna e repete o texto, para cada linha ficar legível sozinha. A linha de rótulo do `<thead>` desce para o topo do corpo como linha de agrupamento, e os nomes das colunas viram o cabeçalho. Cabeçalho de várias linhas se junta coluna a coluna (`Homens · n`). Sem `<thead>`, e com cabeçalho de uma linha só, nada muda. Teste: `scripts/test-tabela-do-artigo-alinhada.js`, no CI, com tabelas sintéticas (10 de 10 mutações pegas).
- **Mural, como rede de proteção:** linha com forma de linha de tabela, seguida do separador, abre tabela mesmo com uma célula só preenchida. O separador continua sendo a guarda contra prosa. O rótulo sozinho vira `<th colspan>` da largura toda. Caso novo no `scripts/test-mural-render.js` (4 de 4 mutações pegas). sw v295 → v296.
- **A/B no Chromium** (`scratchpad/mural-navegador/check.js`, celular de 392 px, app inteiro com Supabase falso, tabelas reais do artigo fora do repositório):
  - A main reproduz o vídeo: 3 tabelas em texto cru, 3 de 6 abertas.
  - O app novo abre as 6, mas, com a tabela como está gravada, as linhas de continuação seguem deslocadas (`104 | 4 w | 15 d`).
  - Com a tabela reconvertida, nenhuma linha fica fora do número de colunas, e sai `Nonylphenol* | 104 | 4 w | 15 d`.
  - Por isso as tabelas JÁ GRAVADAS precisam ser reconvertidas (ver a seção da reconversão, abaixo).
- **O inglês das legendas e cabeçalhos ficou como está:** é o efeito colateral aceito pelo professor em 30/07 ("traduzir é reescrever"), descrito na seção da tabela do artigo.

**Reconversão das tabelas já gravadas: aplicada em 14/10, com o OK expresso do professor ("Aplicar nas 41").**
- **Onde roda:** no próprio Supabase, para o texto dos artigos não trafegar pela sessão. É uma função TEMPORÁRIA, `retabelar-discussoes`, que exige JWT e um token próprio (responde 403 sem ele). Ela baixa o JATS do PMC e converte cada tabela com o conversor de antes e com o de agora.
- **O que troca:** só o bloco de tabela idêntico, linha por linha, ao que o conversor de antes produziu. O texto, a legenda e a nota ficam intactos. A gravação é guardada pelo `updated_at` (se o professor regerar a discussão no meio, a linha não é tocada) e marca `meta.tabelas_reconvertidas`.
- **Conferência da função publicada:** o hash de cada tabela, antes e depois, saiu idêntico ao calculado localmente em 4 artigos (18 tabelas).
- **Auditoria sem gravar, nas 234 discussões:**
  - 149 com tabela inserida, nenhuma falha no PMC;
  - **41 discussões mudam, com 66 tabelas (67 ocorrências)**;
  - o conversor novo não descarta nenhuma tabela já publicada;
  - as 2 "ausências" são tabelas que nunca foram inseridas (fora de `tabelas_inseridas`).
- **Backup integral:** `bkp_mural_discussoes_20261014`, com RLS ligado sem política: 234 linhas na auditoria (assinatura `d597de00…`), mais as 6 discussões que a cadeia gerou entre o backup e a aplicação, já com o conversor novo (240 no total).
- ⚠️ A primeira tentativa de gravar foi barrada pela checagem de permissão do ambiente (dado de produção); a aplicação só saiu depois do OK expresso do professor, na mesma noite.
- **Aplicação (23h UTC):** 41 discussões, 66 tabelas, 67 ocorrências, todas gravadas, nenhuma recusada pela guarda de versão.
- **Conferido contra o backup, nas 240 linhas:** só as 41 marcadas mudaram; tirando as linhas de tabela, o texto é idêntico em todas; `updated_at` intacto (é ele que o estrangulamento da cadeia lê); `meta` só ganhou a marca `tabelas_reconvertidas`. 22 discussões ficaram com menos linhas de tabela (−34 no total): são as de cabeçalho em duas linhas, agora juntadas numa (`Homens · n`). A discussão do vídeo ficou com os 6 blocos exatamente iguais aos da conversão local (md5 a md5).
- **Caso residual, 1 discussão** (`pubmed:42676363`): tabela SEM `<thead>` cujo primeiro lugar é um rótulo de largura total (`| GLP-1 receptor agonists | | | | |`). O conversor não tem como saber que a 2ª linha é o cabeçalho, e o mural a mostra como tabela, com o rótulo ocupando a largura e os nomes das colunas na 1ª linha do corpo. Legível; fica assim.
- **Encerramento:** a função `retabelar-discussoes` foi substituída por uma que só responde 410 (a ferramenta do Supabase não apaga função), e o token foi apagado. O backup fica algumas semanas; a instrução de restauro por linha está em [[Pendências]].

### ⚠️ Tabela quebrava na LINHA DE AGRUPAMENTO e o resto virava markdown cru (2026-08-02)
O professor mandou o print de um card e disse *"ficou estranho"*: a tabela de características de base renderizava **as 4 primeiras linhas** e, dali em diante, **dezenas de linhas de `| a | b | c |`** apareciam como texto na tela do aluno.

**A linha que quebrava:** `| DM history and complication | | | | |` — uma **linha de agrupamento**, com uma célula preenchida e o resto vazio. É assim que o JATS separa seções dentro de uma tabela (`DM history and complication`, `Other medical history`, `Laboratory data`).

**A causa, em `muralTextHTML`:**
```js
function isRow(l){ … .split('|').filter(c => c.trim()).length >= 2; }
```
Ele **filtra as células vazias** e exige **duas com conteúdo**. A linha de agrupamento tem **uma**, então `isRow` dava falso, o laço do corpo da tabela **parava ali**, e todo o resto caía no renderizador de parágrafo.

- **Célula vazia é markdown válido** — o erro era exigir conteúdo onde a pergunta é de forma.
- **A correção separa as duas perguntas:** `isRow` (estrito) continua decidindo se uma tabela **começa** ali, e o novo `isRowCont` (estrutural: dois `|`) decide se ela **continua**. A guarda contra prosa não se perde, porque o início de tabela ainda exige o separador na linha seguinte.
- **⚠️ 3 discussões afetadas, 23 linhas** — inclusive a do coma mixedematoso, que eu tinha acabado de escrever com exatamente esse formato de agrupamento. Como o defeito era de **renderização**, corrigir o cliente conserta as três de uma vez: **nenhuma precisou ser regerada**.
- Teste em `scripts/test-mural-render.js` com a tabela real do artigo; cobertura provada devolvendo o `isRow` ao laço — a tabela volta a 2 linhas e o teste reprova.

### 📧 A caixa "Na prática" tinha SUMIDO do e-mail — e ninguém veria (2026-08-02)
O professor pediu para alinhar o rótulo na newsletter. O rótulo era o menor dos problemas.

**`muralItems` monta o `porque` só por regex sobre o `texto` do item**, e a regex conhecia apenas `💡 Por que importa…:`. Com a renomeação e a migração dos 376 itens, o `porque` passou a sair **vazio** — e o template monta a caixa dentro de um `${a.porque ? … : ''}`.

```
Medido, sobre os 395 artigos elegíveis:
  regra de ontem (só o rótulo antigo no texto) → caixa em    0
  regra nova (campo do radar + os dois rótulos) → caixa em  391
```

O e-mail de 02/08 saiu com a caixa em **1 de 3** artigos, sem erro em log nenhum.

- **A correção é a fonte, não o rótulo.** O `porque` vem **primeiro do campo estruturado** que o `runRadar` já grava no item (391 de 395 o têm) — sem rótulo dentro. A regex vira reserva e conhece **os dois** rótulos, pelo mesmo motivo da lista de rótulos cobertos no `index.html`.
- **⚠️ Dado que alimenta bloco OPCIONAL degrada sem sintoma.** Campo obrigatório vazio estoura; campo que só decide *renderiza ou não* some calado. A newsletter era o único módulo que mudei sem teste — e foi exatamente onde a perda passou. `scripts/test-newsletter-porque.js` no CI.
- **A edição de 02/08 NÃO foi reenviada** — decisão do professor no mesmo dia ("não precisa reenviar a newsletter hoje"). Um segundo e-mail com a mesma data custaria mais em incômodo do que a caixa faltante em dois artigos; a edição seguinte já sai correta.

### 📊 Tabela longa fica dobrada; 😀 e os emojis voltaram (2026-08-02)
Duas correções de render no mesmo dia, as duas apontadas pelo professor olhando a tela.

**A tabela dobra.** Consertar o vazamento acima fez a tabela do escore aparecer **inteira** — e aí ela ocupava **duas telas no meio da discussão**. Acima de `MURAL_TABELA_LINHAS_INLINE` (**9**) linhas de corpo, `muralTextHTML` embrulha a tabela num `<details class="mural-tab">` com `Ver a tabela (N linhas)`. **A legenda fica fora, à vista** — dobrar junto esconderia o que a tabela é. `<details>` é **dobra, não corte**: os 31 `<tr>` continuam lá dentro, e o teste conta.

**Os emojis voltaram, e o motivo é mais velho que o pedido.** `formalizeMuralText` (25/07) arrancava o símbolo inicial de cada linha nos tipos "formais". Isso comia **o emoji que o professor escolhe no seletor do editor**, nos tipos que ele mesmo escreve — silenciosamente, desde então. O que tornou o defeito visível foi a renomeação do rótulo: o strip conhecia `Por que importa…` e não `Na prática:`, e o card passou a mostrar **a lâmpada removida com o rótulo nu**. A função foi removida; o texto vai à tela como está gravado. **O banco nunca esteve errado** — 376 itens com `💡` e 376 com `⚠️`, conferidos antes de tocar em código. Detalhe e a lição do stub de teste em [[Decisões]].

### ✅ Discussão do consenso de coma mixedematoso, e a licença que MUDA o que se pode fazer (2026-08-02)
Segundo artigo entregue por PDF do professor: o consenso de coma mixedematoso (ETJ, `journalrss:ETJ:…`, 12.531 caracteres gravados, confirmado pelas RPCs — 36 discussões no total).

**⚠️ A diferença que importa em relação ao de 31/07 é a LICENÇA, e ela é lida no PDF, não presumida da revista.**

| | Hipercortisolismo (DOM, 31/07) | Coma mixedematoso (ETJ, 02/08) |
|---|---|---|
| Licença | **CC BY-NC-ND** | **CC BY 4.0** |
| Uso comercial | proibido | permitido |
| Derivado | proibido | permitido |
| Tabelas do artigo | **NÃO reproduzidas** | **Tabela 1 reproduzida** |
| Figuras do artigo | **NÃO reproduzidas** | **Figura 1 reproduzida** |

"Acesso aberto" não é um regime só. `NC` proíbe uso comercial e a plataforma é paga; `ND` proíbe derivado, e traduzir/reformatar tabela é derivado. Em CC BY, com atribuição, a reprodução é legítima — e o escore de Popoveniuc é justamente o tipo de material que o aluno quer ter à mão. **Conferir a licença no PDF é passo obrigatório, não formalidade:** as duas revistas são "abertas" e o que se pode fazer com elas é diferente.

- **A Figura 1 (algoritmo de tratamento) FOI reproduzida** — corrigido no mesmo dia, a pedido do professor ("colocar a figura 1 original do artigo"). **⚠️ Eu havia escrito aqui que ela não seria reproduzida "mesmo sob CC BY", invocando a regra de 28/07 de referenciar figura pela legenda. A regra estava sendo aplicada fora do contexto em que nasceu:** ela veio de artigo **NC/ND**, onde a imagem realmente não pode ser copiada. Sob **CC BY 4.0 a imagem é tão redistribuível quanto a tabela** — e eu tinha acabado de escrever, dois parágrafos acima, que "acesso aberto não é um regime só". Apliquei ao texto o raciocínio que não apliquei à figura.
  - **03/08, depois: a tabela em markdown SAIU** ("pode retirar a tabela") — com a ficha logo acima dizendo o mesmo, ela era repetição atrás de um clique. **⚠️ Junto com a tabela teve de sair a atribuição dela.** O parágrafo acima dizia "**Tabela 1 …** *Reproduzida do artigo (European Thyroid Journal, licença CC BY 4.0)*"; sem a tabela, essa frase passaria a ficar imediatamente acima de um infográfico **do Endodirect** e o creditaria ao ETJ. Virou "**O sistema de escore, adaptado de Popoveniuc e cols. (7)**" + legenda "*Ficha Endodirect. Os pontos e os cortes são os do consenso (…CC BY 4.0)*": **o crédito acompanha o DADO, não a imagem**. A atribuição da **Figura 1** continua, porque aquela imagem é de fato reproduzida do artigo. 13.299 → 12.253 caracteres, 3 imagens, 5 seções, zero linha de tabela.
  - **03/08: entraram também DOIS infográficos do professor** — "Quando suspeitar: principais elementos clínicos" e "Escore diagnóstico de Popoveniuc", material próprio do Endodirect (`figuras/etj-26-0044-quando-suspeitar.jpg` e `…-escore-popoveniuc.jpg`). O primeiro abre a seção "Quando suspeitar"; o segundo entra entre a legenda da Tabela 1 e a tabela recolhida — **imagem para ler, tabela para copiar**, já que texto em imagem não é selecionável. ⚠️ **O escore do infográfico foi conferido item a item contra a Tabela 1 antes de publicar** (0/10/20 · 0/10/15/20/30 · 5/10/15 · 0/10 · 0/10/20/30 · 10/10/15/20 · 5×10, cortes ≥60 / 45–59 / <45): tudo bate. Material de marca com número clínico errado é pior que material nenhum, e a conferência custa dois minutos.
  - **⚠️ Publicar o ARQUIVO antes de referenciá-lo no markdown.** `muralInlineHTML` põe `onerror="this.remove()"` na tag: imagem que não carrega **não deixa ícone quebrado nem erro em log — ela some**. Gravar a referência antes do deploy deixaria a discussão sem a figura no intervalo, sem nada indicando por quê. O teste passou a cobrir os **três** arquivos por esse mesmo motivo.
  - Extraída do PDF (`xref 65`, 998×1545), quantizada para 256 cores (**980 kB → 367 kB**, sem perda visível) e versionada em **`figuras/etj-26-0044-fig1.png`**. **Servida do próprio domínio**, não do Storage — o proxy do ambiente bloqueia `supabase.co` e o repo já serve `/figuras/` estático pela Vercel. Entra como `![…](https://endodirect.com.br/figuras/…)`; `muralInlineHTML` a converte em `<img class="mural-inline-img">`, e **é essa classe que o `ensureMuralLightbox` escuta** — sem ela a figura sairia em 336×520 sem ampliar, o que num algoritmo em letra miúda equivale a não ter figura. Legenda traduzida + atribuição CC BY ao lado.
- **O que a discussão priorizou:** os quatro pontos em que o reflexo comum está errado (aquecimento passivo — ativo periférico pode causar colapso; antibiótico profilático porque febre/taquicardia/leucocitose podem faltar; TSH não guia resposta; hidrocortisona em todos com desescalada precoce) e uma recomendação que se cumpre **antes** do paciente chegar: **conferir se o hospital tem levotiroxina IV**, que os autores levantam explicitamente.
- **Honestidade do documento registrada na discussão:** consenso sem Delphi e sem graduação de evidência, mortalidade de até 50% apoiada em séries de **oito** e **onze** casos, papel da liotironina declarado controverso com duas estratégias não comparadas. E, ao contrário do artigo de 31/07, **sem conflito de interesse e sem financiamento**.

### ⚠️ O RADAR TEM DOIS CAMINHOS, e a repescagem só cobria um (2026-08-01)
O professor apontou o consenso de **coma mixedematoso** (European Thyroid Journal, revista **inteiramente aberta**) sem discussão. O tipo estava certo — "Diretriz", e o título ainda casa o `RE_TITULO` por "consensus statement". O que faltava era, de novo, o PMC — mas por um motivo diferente do de 31/07.

**O item veio por RSS**, não pelo PubMed: `journalrss:ETJ:…`, com o **link da editora** e **`pmid: null`**. A repescagem que construí no dia anterior identifica candidato por `pmidDoAviso()`, que exige `pmid` ou `sourceId` no formato `pubmed:<n>` — então ela **nunca enxergou** nenhum item de RSS.

**A escala do ponto cego, medida em 01/08:**

| origem | itens | com PMC | com PMID | tipo que rende | travados |
|---|---|---|---|---|---|
| `pubmed` | 280 | 121 | 280 | 80 | 48 (reperguntados todo dia) |
| `journalrss` | **97** | **0** | **0** | **23** | **23 (para sempre)** |

Os 23 não estavam travados por falta de texto aberto — estavam por **falta de caminho até ele**. E o RSS traz justamente as revistas que o professor pediu por nome (NEJM, Endocrine Practice, EJE, ETJ, Metabolism, DOM).

**A ponte:** achar o **PMID pelo TÍTULO** (`esearch` + `esummary`) e gravá-lo no item. Dali em diante ele entra no mesmo caminho dos outros — e, quando o `esummary` já traz o PMC, o link é reescrito no mesmo run.

- **⚠️ A guarda de título é o coração disso.** Busca por título no PubMed devolve **parecidos**, e casar um parecido não deixa o card como está: **reescreve o link para OUTRO artigo**, e o aluno leria a discussão de um estudo diferente do que o card anuncia. Errar aqui é **pior que não fazer nada**. Por isso a exigência é **igualdade exata do título normalizado** (minúsculas, sem acento, sem pontuação). O teste cobre os três parecidos perigosos: outro artigo da mesma série ("thyroid storm"), título com sufixo a mais e título truncado — os três têm de **não** casar.
- **O `pmid` é GRAVADO no item** → custo de duas chamadas **uma vez por artigo**, não por dia.
- **Marca de tentativa (`pmidTent`), retestada só depois de 7 dias.** Sem ela, os 97 sem PMID seriam reperguntados todo dia para sempre; com ela, o artigo publicado hoje e indexado semana que vem ainda é alcançado.
- **`aplicarTitulos` roda ANTES de `aplicarPmc`**, porque é ele que grava o `pmid` que faz o item existir para a repescagem por id. Invertido, o artigo de RSS resolvido hoje só seria repescado amanhã. O teste reprova se a ordem trocar.
- **8 por execução**, em paralelo com a busca de artigos, com o `fetchJson` paceado do radar. Fail-safe: NCBI fora do ar devolve vazio e o radar grava normalmente.

⚠️ **O que continua sem garantia:** ETJ é aberta na editora, mas isso não implica depósito no PMC. Se o consenso não estiver lá, a ponte acha o PMID e o artigo segue sem discussão — por falta de texto integral, que é o limite legítimo do recurso. Daqui **não dá para verificar** (o proxy bloqueia a NCBI); quem responde é o primeiro run em produção.

### ⚠️ O PMC chega DEPOIS — e a pergunta só era feita uma vez (2026-07-31)
O professor apontou uma revisão de acesso aberto que não ganhou discussão sozinha: *"Artigo de revisão de revista open access e não gerou discussão automaticamente"* — **"Is Hypercortisolism Treatable?"** (Diabetes, Obesity and Metabolism, `pubmed:42533758`, entrou em 31/07 às 08h16).

**O tipo não era o problema.** "Artigo de Revisão" está em `TIPOS_QUE_RENDEM` desde 28/07. O item entrou com `link: https://doi.org/10.1111/dom.71163` e **`oa:false`**, e `qualifica()` (`lib/discussao-auto.js`) exige `pmcIdFromLink(item.link)`. Sem PMC não há texto integral, e sem texto integral não há discussão — isso é o limite que **define** o recurso.

**O que era defeito:** `articleLink()` calcula o link **uma vez**, na entrada do artigo, a partir dos `articleids` do esummary — e nunca mais. Só que a editora deposita no PMC **dias ou semanas depois** da publicação online, e o radar é diário: ele pega o artigo **no primeiro dia** em que aparece no PubMed, que é exatamente quando o PMC ainda não existe. O artigo virava acesso aberto no dia seguinte e **ninguém reperguntava**.

- **A escala, medida em 31/07:** dos **251** itens de PubMed no mural, **146** tinham link de DOI sem PMC — e **44 desses eram de um tipo que renderia discussão**. Não era um artigo; era um vazamento contínuo.
- **O sinal já estava no cofre e eu não tinha lido como sintoma:** o backfill manual de 01/07 registrou *"2 PMIDs muito novos deram erro/sem PMC = pulados"*. Aquilo não era ruído do backfill — era o defeito aparecendo pela primeira vez, e o backfill foi feito **à mão, uma vez só**.

**A correção — `lib/pmc-repescagem.js`:** todo run do radar repergunta ao conversor de ids da NCBI (`idconv`, PMID→PMCID) quais dos itens não-abertos ganharam PMC, e reescreve `link` + `oa` de quem ganhou. A partir daí o artigo entra na fila da discussão pelos gatilhos que já existem, sem nada novo.

- **Corre EM PARALELO com a busca de artigos**, não pendurada no fim. São 1–2 requisições contra um bloco de 30–45s: custo de relógio ~zero. Pendurar no fim é como a geração automática ficou dois dias sem rodar em 29/07 — o teto real do plano é 60s e etapa no fim não é alcançada.
- **Reusa o `fetchJson` paceado do radar.** O limite de req/s da NCBI é **por IP** e vale para o conversor também; solta em paralelo com o E-utilities, a dupla levaria 429.
- **`aplicar()` é pura e roda entre o merge e o save.** A consulta à rede acontece **antes** da releitura do estado — a janela do read-modify-write curto continua de milissegundos, que é o que impede um run concorrente de sumir com itens.
- **⚠️ Não sobrescreve link editado à mão.** Só troca o que o próprio `articleLink()` teria posto (`doi.org/…` ou `pubmed.ncbi.nlm.nih.gov/…`). Qualquer outro endereço foi o professor que digitou no card, e apagá-lo em silêncio seria pior que não repescar.
- **`live:"false"` do conversor é descartado** (artigo retirado do PMC) — senão o card ganharia um link quebrado.
- **Fail-safe:** NCBI fora do ar devolve mapa vazio e o radar do dia grava normalmente. Trocar um artigo antigo por nenhum artigo novo seria péssimo negócio.
- **Diz quanto fez:** `openAccessRepescados` volta no `runRadar` e aparece no aviso do botão "Atualizar radar" (*"· 3 viraram acesso livre 📖"*). Etapa silenciosa vira "o recurso está quebrado" — já aconteceu duas vezes neste mesmo recurso.
- **Teste:** `scripts/test-pmc-repescagem.js`, no CI. A asserção que importa é a **cadeia**: depois de repescar, `qualifica()` tem de passar a dizer **sim** para o mesmo artigo. Cobertura provada quebrando três coisas (guarda do link manual, `live:false`, aplicar no snapshot velho) — as três reprovam.

**⚠️ O que isto NÃO resolve, e é bom não confundir com o pedido do professor:** *aberto na editora* ≠ *depositado no PMC*. Uma revista pode publicar sob CC BY e nunca ir ao PMC; `lib/fulltext.js` só sabe ler JATS do PMC. Se `pubmed:42533758` for esse caso, ele continua sem discussão — por falta de texto integral, não por seleção. Daqui **não dá para verificar** (o proxy deste ambiente devolve 403 no CONNECT para `eutils.ncbi.nlm.nih.gov`, `www.ncbi.nlm.nih.gov` e `ebi.ac.uk`); quem responde é o primeiro run em produção. Suportar texto integral fora do PMC (Europe PMC, Unpaywall, JATS da editora) é outro recurso, não um ajuste deste. Ver [[Pendências]].

### ⚠️ `_itálico_` não era interpretado — e o aluno via `_D_` na tela (2026-07-30)
O professor mostrou uma league table de metanálise em rede cujo cabeçalho saía como `| _D_ | _A_ | _C_ | _B_ |`. O JATS traz os códigos dos tratamentos em itálico; a IA reproduziu com **underscore**, e essa era a única marca de ênfase que o renderizador do card não conhecia.

**O erro que quase cometi:** corrigi primeiro em `mdInline` e o teste continuou reprovando. O card do Mural tem renderizador **próprio** — `muralInlineHTML` (~l.14816) — e não passa por `mdInline`. O comentário no código já avisava; eu não li antes de editar.

- A regra vai **depois** de `__sublinhado__`: nesta plataforma a marca dupla é sublinhado (convenção do editor WYSIWYG), e a regra do underscore simples rodando antes comeria a dupla.
- Guardas de borda `(^|[^\w_])` e `(?![\w_])` para não transformar `user_profile` nem `SLC38A1_v2` em ênfase.
- **A mesma regra existe nos dois renderizadores, de propósito.** São dois por razões históricas, mas as marcas de ênfase têm de bater: marca que funciona num e não no outro é defeito que só aparece para o aluno.
- Teste em `scripts/test-mural-render.js`, incluindo a célula de tabela e a preservação de `__sublinhado__`.


### ⚠️ A tabela que o aluno vê é a DO ARTIGO, não a que a IA escreveu (2026-07-30)
Decisão do professor: *"reproduzir fiel ao artigo"*. Veio depois de ele ver uma **league table** de metanálise em rede sair deformada: a IA reescreveu a comparação par a par como tabela comum e **inventou um cabeçalho** (`| _D_ | _A_ | _C_ | _B_ |`) que o artigo não tem — ali o rótulo dos tratamentos vive na **diagonal**.

**A instrução antiga era a causa.** Ela mandava "reproduzir em markdown" e "traduzir os cabeçalhos" — ou seja, mandava o modelo **reescrever**, que é exatamente onde ele erra. Traduzir uma tabela é reescrevê-la.

**Mecanismo novo — marcador + substituição no servidor:**
1. `fullTextForPrompt` numera cada tabela no anexo: `[[TABELA:n]] — Table 8: …`.
2. O prompt manda escrever **só o marcador, sozinho numa linha**, no ponto em que a tabela entra. Proíbe copiar, traduzir e reescrever.
3. `inserirTabelas(md, tabelas)` (`lib/discussao.js`) troca cada marcador pelo markdown extraído do JATS, com **legenda e nota de rodapé originais**.

Troca uma instrução que o modelo pode desobedecer por uma substituição que ele não tem como errar.

- **A nota de rodapé resolve metade do problema relatado:** é ela que define A, B, C e D. Sem ela as letras da diagonal não significam nada.
- **Marcador inválido ou no meio de frase é apagado**, nunca chega à tela — mesma regra do `---` de 28/07 e do `_D_` de 30/07: marcação crua na tela é sempre defeito.
- **A colagem roda DEPOIS da checagem de tamanho mínimo:** a tabela do artigo não pode servir de enchimento para uma discussão que saiu curta.
- **Efeito colateral aceito pelo professor:** os cabeçalhos ficam **no idioma do artigo** (inglês, quase sempre). Foi dito antes da decisão e ele escolheu fidelidade.
- **Risco residual:** nada impede o modelo de colar uma tabela à mão em vez de usar o marcador. Não bloqueei isso — bloquear exigiria apagar tabelas do texto, e aí uma frase "a tabela abaixo mostra" ficaria órfã. `meta.tabelas_inseridas` registra quais marcadores foram de fato usados, que é por onde se detecta se o modelo está desobedecendo.


## ⚠️ Tabela de estudos incluídos não vai para o card (2026-07-30)
Pedido do professor a partir de uma metanálise de HIIT vs MICT: *"exclui essas tabelas assim dos estudos de metanálises"*. A discussão tinha reproduzido a tabela de **8 colunas × 20 estudos**, com o protocolo de cada braço por extenso — no card vira um bloco com rolagem horizontal que ninguém lê, e o aluno não tira dali nenhuma conduta.

Cortada em `tableToMarkdown` (`lib/fulltext.js`), na origem — mesmo lugar da coluna de referências, e pelo mesmo motivo: **se a IA nunca vê a tabela, não tem como reproduzi-la nem parafraseá-la**.

### O critério é ESTRUTURAL, e foi calibrado nas tabelas reais do banco
`ehTabelaDeEstudosIncluidos(cabecalhos, nLinhas)`: coluna de estudo/autor **na primeira posição**, **≥6 colunas** e **≥5 linhas de dados**.

| tabela gravada | forma | decisão |
|---|---|---|
| transportadores de aminoácidos | 7 col × 17 lin | sai |
| HIIT vs MICT (a do print) | 8 col × 20 lin | sai |
| microbioma e GLP-1 | 7 col × 7 lin | sai |
| definições de PTx | 5 col × 5 lin | **fica** — compacta e legível |

**A primeira versão que escrevi era por vocabulário** — exigia 3 cabeçalhos de uma lista ("sample size", "age", "duration"…) — e pegava **uma das quatro**. As outras diziam "População", "Nº de pacientes", "Metodologia": nenhuma lista de palavras prevê o vocabulário de todo autor. **Contar coluna e linha não depende de adivinhar.** A fronteira em 6 colunas cai exatamente entre a tabela compacta que vale a pena e as três que não.

- **O que continua passando:** efeito combinado, subgrupo, heterogeneidade — o que interessa de uma metanálise. Tabela de resultado *com* coluna de estudo (`Estudo | Efeito | IC 95% | Peso`) tem 4 colunas e sobrevive. Regra que cortasse "toda tabela com coluna Study" mataria justamente o ponto da discussão.
- **Sai junto a tabela de risco de viés por estudo** (mesma forma: um estudo por linha, 6+ domínios).
- **⚠️ A legenda decide o que a forma não resolve.** Duas tabelas reais de 5 colunas começam com "Estudo" e a contagem não as separa: `Estudo | Definição | PTx pré | PTx pós | Observações` traz **1/23 (4,3%), P = 0,36** — é desfecho por estudo, o dado da revisão, e **fica**; `Estudo | Perda de peso | Dieta | Metformina | Comentários` traz "sem ajuste formal" — é característica metodológica, e **sai**. Quem distingue é o `<caption>` do JATS, escrito pelo autor. Contar número nas células **não** funciona: a de resultado tem número, mas a de características também (n, idade, IMC). Daí `RE_LEGENDA_ESTUDOS` (characteristics / included studies / risk of bias / quality assessment / confounding) valer para tabelas de 5 colunas; de 6 em diante a forma basta.
- **As já gravadas foram corrigidas por RECORTE, não por regeneração.** Eu havia dito que recortar deixaria referência órfã; ao ler o texto integral das três, as frases que anunciam a tabela são localizadas e identificáveis ("A tabela abaixo resume o conjunto incluído…"), imediatamente antes dela. Removi frase + legenda + tabela, com trava por `md5` e conferência de que nenhuma referência sobrou. Preserva as tabelas de resultado da metanálise, que é o que interessa.

### ⚠️ A tabela gigante estava TRUNCANDO a discussão (descoberto em 30/07)
Ao conferir o resultado do recorte, dois dos textos **terminavam no meio de uma frase** e não tinham as seções "O que isto muda na prática" e "Limitações" — e **já estavam assim antes do recorte**. No banco: **3 de 29 discussões sem `## Limitações`, 4 de 29 terminando sem pontuação final**.

O teto de saída é **`max_tokens: 6000`** (`lib/discussao.js`). Tabela em markdown é cara em token (pipes, traços, números, siglas): a de HIIT tinha 4.961 caracteres e consumia perto de metade do orçamento, e a geração acabava antes do fim do texto. **Retirar a tabela devolve esse espaço** — é o efeito colateral mais valioso desta mudança.

**Não corrigido ainda (decisão do professor):** (1) as 4 discussões truncadas continuam truncadas — recorte não recria texto que nunca foi escrito, só regeneração resolve; (2) não há **guarda de truncamento** na gravação: hoje uma saída cortada no meio da frase é gravada como se estivesse pronta. A guarda óbvia (recusar e devolver à fila) precisa de teto de tentativas, senão um artigo que sempre trunca fica em laço.


## ⚠️ `radar_hidden` — o que o professor apaga do Mural (e o buraco de 03/08/2026)
`radar_hidden` guarda a **chave** (`sourceId || link || titulo`) de cada card que o professor excluiu. Ela precisa ser respeitada em **cinco** lugares, e até 03/08 três deles ignoravam:
- **cliente do professor** (`mergeRadarAvisos`, index.html) — filtra na leitura. ✅ sempre funcionou, e era exatamente por isso que o defeito não dava sintoma: na tela de quem apagava, o item sumia.
- **gatilho do banco** (`endodirect_global_preserve_server_keys`) — restaurava `radar_avisos` do valor antigo em **todo** save do professor, desfazendo a exclusão no mesmo UPDATE. ❌ → hoje preserva **menos** o que está em `radar_hidden`.
- **RPCs de conteúdo** (`endodirect_public_content` / `endodirect_member_content`) — juntavam `adm_avisos + radar_avisos` sem olhar `radar_hidden`, e entregavam o item apagado a todo aluno. ❌ → hoje filtram nas duas metades.
- **cron** (`mergeMuralItems`, lib/radar.js) — `existingMuralKeys` já impedia a **re-entrada**, mas o ramo `retained` **mantinha** vivo o que já estava gravado; e o cron grava como service_role, sem passar pelo gatilho. ❌ → hoje descarta oculto nos dois ramos.
- **⚠️ cópia no APARELHO do aluno** — o app semeia o mural com `lsGet('adm_avisos')` e essa semente só é filtrada por `radarHidden`. Duas falhas somadas: `radarHidden` era declarado **depois** de `admAvisos` (filtro rodava vazio) e **nenhuma RPC devolvia `radar_hidden`** — o filtro existia e nunca recebia a lista. Foi o que manteve os dois cards falsos na tela **com o banco já limpo**. ❌ → hoje as RPCs entregam `radar_hidden`, o app guarda com `lsSet` e a declaração vem antes da semente (some também offline).

**Se a regra da chave mudar em um lugar, tem de mudar nos três** (index.html, lib/radar.js, SQL) — senão o apagado volta por onde ficou. Registro da correção: `supabase/mural-apagado-vale-para-o-aluno.sql`; regressão: `scripts/test-mural-apagado.js`. Conferência que tem de dar **0**:
```sql
select count(*) from endodirect_global_state g, lateral jsonb_array_elements(g.payload->'radar_avisos') it
 where g.id='main' and (coalesce(g.payload->'radar_hidden','[]'::jsonb) ? coalesce(it->>'sourceId', it->>'link', it->>'titulo',''));
```

## Remoção das sociedades ATA e Endocrine Society (2026-07-23)
- **Pedido:** "tirar os comunicados da ATA e endocrine society". Removidas do `SOCIETY_SOURCES` (`lib/radar.js`) — o radar **não puxa mais** esses comunicados. Sobraram **SBEM** e **SBD**.
- **Limpeza dos já gravados:** 22 itens (11 ATA + 11 Endocrine Society) apagados de `radar_avisos` (199→177) e seus `sourceId` adicionados a `radar_hidden` (rede de segurança contra re-add pelo cron antigo até o deploy + o cliente esconde qualquer cópia em aba cacheada).
- **NÃO afeta:** as revistas científicas via PubMed (Thyroid, J Endocr Soc, Endocrine Reviews etc.) seguem no `JOURNALS`; e o texto do card **Diretrizes** (que resume ADA/ATA/Endocrine Society) é conteúdo de estudo, não "comunicado" — intocado. `sw` v121→v122.

## Retenção 90 dias + "Carregar mais" (2026-07-23)
- **`MAX_MURAL_ITEMS=3200`** e **`AUTO_ITEM_TTL_MS=90 dias`** (antes 160 / 45d). O radar traz ~35/dia, então o teto de 160 cortava em ~6 dias; agora guarda ~90 dias.
- **Entrega janelada:** `endodirect_public_content` e `endodirect_member_content` mesclam em `adm_avisos` só os **200 artigos de radar mais recentes** (não o `radar_avisos` inteiro — evita estourar o payload do aluno).
- **Paginação:** RPC `endodirect_mural_radar_more(p_before, p_limit)` + botão "Carregar artigos mais antigos" no `initMural`. O **admin** lê tudo direto (90 dias completos). Ver [[Decisões]].

## Discussão completa do artigo no Mural (2026-07-28)

Pedido do Rodolpho: *"ao invés de somente fazer um resumo como o atual, deixa uma discussão completa do artigo, incluindo as figuras/tabelas dentro da discussão"*.

### ⚠️ O limite que define o recurso: discussão exige TEXTO INTEGRAL
O radar trabalha com o **abstract** (~250 palavras, sem figura e sem tabela). Escrever uma "discussão completa" a partir dele **é inventar** — é literalmente o erro de 28/07 nos artigos de Obesidade, em que afirmações verdadeiras *para a classe* não eram o que o ensaio mediu. Por isso a discussão só existe onde há **PMC (acesso aberto)**: em 28/07, **76 dos 253 itens do mural (30%)**. Nos outros 177 o card segue com o resumo, e o botão nem aparece.

### Figuras e tabelas: tratamento diferente, de propósito
- **Tabelas** — reproduzidas do artigo, convertidas de JATS para **markdown**, que o `muralTextHTML` já renderiza (não precisou de nada novo no cliente). São elas que carregam os números que a discussão cita.
- **Figuras** — **referenciadas pela legenda, não reproduzidas**. Duas razões: estar no PMC não implica licença de redistribuição (boa parte é "free to read", não CC), e a imagem viria de servidor do NIH. O rodapé da discussão diz isso ao aluno, com a licença detectada.

### Onde o texto mora — e por que NÃO no payload
Tabela própria **`endodirect_mural_discussoes`** (migração `mural_discussao_fora_do_payload`), com `endodirect_mural_discussoes_ids()` (só os ids, viaja no carregamento) e `endodirect_mural_discussao(source_id)` (o texto, buscado ao **abrir** o bloco).
- **A conta que decidiu isso:** ~12 KB por discussão × os **200** artigos que as RPCs entregam = **~2,3 MB** somados a um payload já em **~4,6 MB**. O limite empírico deste projeto é **~5,3 MB** — acima dele a resposta **deixa de chegar** e a tela fica vazia. Foi exatamente o que obrigou a separar o `endodirect_member_resumos`. Guardar dentro de `radar_avisos` teria reproduzido a falha assim que o acervo de discussões crescesse.

### Fluxo
Botão **📄 Gerar discussão completa** no card do admin (só nos que têm PMC) → `POST /api/admin/refresh-radar` com `{action:'discussao', sourceId}` → `lib/fulltext.js` busca e faz o parse do JATS → `lib/discussao.js` gera → grava na tabela.
- **⚠️ O endpoint está DENTRO do refresh-radar** e não em arquivo próprio porque `api/` está em **12/12 funções serverless** — o teto que o `scripts/ci-validate.js` barra. Criar `api/admin/discussao.js` quebraria o build.
- O prompt proíbe explicitamente o **jargão de IA** (regra de 28/07), número fora do texto fornecido e citar figura/tabela que não exista na lista.

### O que ainda não foi validado
O parser de JATS foi exercitado contra **fixture** (`scratchpad/test_jats.js`), não contra artigo real: desta sessão o proxy bloqueia `eutils.ncbi.nlm.nih.gov` e `ebi.ac.uk` (403 no CONNECT). **A produção alcança** — é de lá que o radar puxa os abstracts todo dia. A primeira validação contra artigo de verdade é clicar o botão em produção e ler o resultado.

## Discussão completa: geração AUTOMÁTICA só nos tipos que rendem (2026-07-28)
O botão por card continua; o que mudou é que **metanálise, diretriz, consenso e ensaio clínico** de acesso aberto passam a ganhar a discussão sozinhos, no cron do radar (`lib/discussao-auto.js`, chamado por `api/cron/endocrine-radar.js`).

- **Por que não todos os abertos.** Medido em produção: uma discussão sai com **~5.000 palavras**. Dos **81 artigos abertos** do mural, **56 são "Estudo Original"** e 10 revisão narrativa — em observacional pequeno, o resumo de 4 linhas já diz o que há. Gerar os 81 seria ~400.000 palavras que ninguém leu indo ao aluno. **O custo em dólar é baixo** (~US$ 0,19 por artigo no Opus 4.8; ~US$ 15 pelos 81); o que não é baixo é o custo de revisão.
- **⚠️ "Consenso" precisa do reconhecimento por TÍTULO, senão o pedido não tem efeito.** O `MURAL_TYPE_NAMES` do `lib/radar.js` **não inclui Consenso** — o prompt manda classificar consenso como "Diretriz", e o rótulo "Consenso" (que existe em `MURAL_TYPES`) só aparece quando o professor escolhe à mão. Por isso a seleção também lê o título (`consensus|consenso|guideline|position statement|standards of care`), e o mesmo vale para ensaio randomizado escondido em "Estudo Original". **Filtrar só pelo campo `tipo` atenderia o pedido no papel e não no efeito.**
- **Volume real em 28/07:** 10 por tipo (todas metanálises) + 1 consenso por título + 2 ensaios por título = **13 dos 81**.
- **Ritmo:** 2 por execução do cron, com orçamento de tempo — a etapa roda **por último**, para não roubar tempo da Questão do Dia nem da newsletter, que têm hora marcada. O que não couber sai no dia seguinte.
- **Modelo: Opus 4.8**, fixo. A primeira versão lia `process.env.ANTHROPIC_MODEL` **cru** e mandou `claude-sonnet-4-6` — id retirado em 13/07 — reintroduzindo a armadilha que o cofre já documentava para o `api/ai.js`. Agora usa `DISCUSSAO_MODEL` (env própria, com allowlist) e cai em `claude-opus-4-8`.
- **Teste:** `scripts/test-discussao-auto.js`, no CI. Cobertura provada tirando "Consenso" da lista e quebrando o regex de título — os dois reprovam.
- **⚠️ Continua sem etapa de liberação:** a discussão vai ao aluno assim que grava, para assinante e degustação igualmente (as RPCs `endodirect_mural_discussoes_ids`/`endodirect_mural_discussao` não filtram plano nem rascunho). Diferente dos Artigos dos Resumos, que nascem `rascunho:true`. Levantado ao professor em 28/07; ele seguiu para o modelo e os tipos sem pedir a trava. Ver [[Pendências]].

### ⚠️ "Gerei a discussão e não deu certo" — tinha dado (2026-07-29)
O professor clicou em "Gerar discussão completa", esperou, e a tela não mudou: o bloco não apareceu e o botão continuou dizendo "Gerar discussão completa". **A discussão tinha sido gerada e gravada** (6.479 caracteres, Opus 4.8, HTTP 200, ~40 s). Um F5 mostraria.

- **A causa:** o texto **não vive no payload** — fica em `endodirect_mural_discussoes`. O cliente, depois de gerar, relia o `endodirect_global_state` e redesenhava; só que **quem decide se o bloco aparece é `muralDiscIds`**, e esse mapa só era populado no hydrate do login. Reler o payload não traz notícia nenhuma da tabela nova.
- **A lição, que é geral:** quando o dado sai do payload por um bom motivo (tamanho, clobber), **todo caminho que "atualiza a tela" precisa saber disso**. Reler a fonte antiga passa a ser um no-op silencioso — e silencioso é o pior, porque parece falha do recurso caro que acabou de rodar.
- **Correção:** `carregarMuralDiscIds(client)` antes de redesenhar, nos **dois** caminhos (botão da discussão e botão "Atualizar radar").
- **Gatilho manual da geração automática:** ela só rodava no cron das 7h30, sem nada sob o controle do professor. O botão **"Atualizar radar"** passa a gerar também as pendentes (2 por clique, com orçamento de tempo), e o aviso diz quantas saíram.
- **Dado útil:** a geração levou **~40 s** e passou no Opus 4.8 — o teto de 60 s do plano Hobby aguentou neste artigo. Continua sendo o limite a vigiar em artigo longo.

### ⚠️ A geração automática NUNCA rodou — e o motivo é o teto de 60s (2026-07-29)
Depois de ligar o recurso, o professor voltou: *"Não gerou a discussão do artigo automaticamente"*. Estava certo — e o motivo não era seleção, era **tempo**.

- **Evidência:** 20 artigos qualificados na fila, o cron das 7h30 rodou, o professor clicou duas vezes em "Atualizar radar" (13h05 e 13h11) — e a tabela continuava com **2 discussões**, ambas geradas à mão na véspera.
- **A conta que estava errada:** o handler calculava o orçamento a partir de `maxDuration: 300`, mas **no Hobby esse pedido não tem efeito** — o teto real é **60 s**. Uma discussão leva **~40 s**, e antes dela rodam radar, Questão do Dia, newsletter, podcasts, e-mails de degustação e aviso do Instagram. A etapa "cabia" no papel; na prática a função era morta antes de chegar nela. **Sumia sem erro, sem log e sem discussão** — o pior tipo de falha, porque o botão dizia "Radar atualizado" e parecia que o recurso não servia.
- **A correção estrutural: UMA INVOCAÇÃO POR DISCUSSÃO.** Encadear N gerações de 40 s dentro de uma função de 60 s é impossível por construção, e nenhum ajuste de orçamento conserta isso.
  - `action:'discussao_fila'` devolve só a lista de pendentes (rápida, sem IA).
  - O botão **"📄 Gerar discussões pendentes"** no Mural do admin percorre a fila **sequencialmente, um `fetch` por artigo** — cada um com os seus próprios 60 s — e mostra "Gerando 3/20…".
  - **Sequencial, não paralelo:** N requisições de 40 s em paralelo competiriam pelo mesmo limite de execução.
- **No cron ficou só a carona:** `limite: 1` e orçamento calculado sobre **60 s**, não sobre 300. Quase nunca vai sobrar tempo, e tudo bem — quem gera em volume é o botão.
- **A lição, que vale para qualquer etapa nova:** ao pendurar trabalho no fim de um handler que já faz muita coisa, o orçamento tem de sair do **teto real do plano**, não do `maxDuration` pedido. E etapa que "não roda" precisa **dizer** que não rodou — silêncio vira "o recurso está quebrado".

### ✅ A forma que finalmente é automática: CADEIA DE INVOCAÇÕES (2026-07-29)
Três tentativas até acertar, e as duas primeiras erraram pelo mesmo motivo — eu insistia em caber tudo numa invocação só.

1. **Pendurar no fim do cron** → nunca alcançada (o orçamento saía do `maxDuration:300`, que no Hobby não vale).
2. **Botão que percorre a fila pelo cliente** → funciona, mas **exige o professor clicar e manter a aba aberta**. Ele pediu automático três vezes; eu entreguei mecanismo manual duas.
3. **Cadeia de invocações** — a que presta. `action:'discussao_cadeia'` gera **UMA** discussão e, antes de responder, dispara a **próxima invocação** para o próximo da fila. Cada artigo tem os seus 60s; a cadeia anda até esvaziar, sem cliente e sem aba aberta.

- **Autenticação servidor-a-servidor:** o endpoint aceita `Bearer <CRON_SECRET>` além da sessão de admin. Esse segredo nunca chega ao navegador.
- **⚠️ Disparar ANTES de responder.** Depois do `res.end()` a Vercel pode congelar a função e a requisição nem sai. O disparo usa `AbortController` com 2s: a conexão abre, a invocação do outro lado começa, e o abort é esperado — não é erro.
- **Quem dá a partida:** os quatro gatilhos da seção seguinte. (Até 31/07 havia também um botão "📄 Gerar discussões pendentes"; foi retirado a pedido do professor — ver acima.)
- **Se um elo falhar, a cadeia para** — e o cron do dia seguinte recomeça. Aceitável, e melhor que travar tentando ser esperto.

### ✂️ O botão "Gerar discussões pendentes" foi RETIRADO (2026-07-31)
Pedido do professor: *"tira o botão de fazer as discussões pendentes"*. Era o último resquício manual de um recurso cujo pedido original sempre foi *"não quero clicar em nada"* — e, com os quatro gatilhos abaixo funcionando, ele não tinha mais função: a fila drena sozinha.

- **Nada da automação depende dele.** ⚠️ O gatilho 3 da lista abaixo é **abrir o Mural** (`kickDiscussaoCadeia()` em `goPanel('mural')`), **não** o botão — são coisas diferentes, e é por isso que retirar o botão não tira nenhum dos quatro. Conferido antes de apagar.
- **Saiu do `index.html`:** o `<button id="btn-adm-disc-fila">` (aparecia nas **duas** renderizações do cabeçalho do Mural) e o handler inteiro. Ficou comentário no lugar dizendo por que não existe mais — senão o próximo a ler o código acha que faltou ligar alguma coisa.
- **`action:'discussao_fila'` continua no `api/admin/refresh-radar.js`**, agora sem cliente. É leitura pura, autenticada de admin, e serve para inspecionar a fila quando ela parecer parada — o que já foi preciso duas vezes. `filaDeDiscussoes()` segue em uso pela `discussao_cadeia`.
- **Estado ao retirar:** 33 artigos qualificam, 30 já tinham discussão, **3 na fila** — drenados pela cadeia, sem clique.

### Quatro gatilhos, porque um só nunca bastou (2026-07-29)
O professor voltou **cinco vezes** dizendo que a discussão não saía sozinha. Cada resposta minha dependia de algo que ele não ia fazer: primeiro do cron (1x/dia), depois de um botão, depois de o navegador dele já ter o JavaScript novo. A leitura correta do pedido é *"não quero clicar em nada"*.

Quem dá a partida na cadeia, hoje (`lib/discussao-kick.js` é o **único** lugar que sabe como disparar):
1. **Cron do radar (07h30)** — a partida principal.
2. **Cron do healthcheck (10h)** — segunda chance no mesmo dia, cobre falha do primeiro.
3. **Abrir o Mural no painel do professor** — `kickDiscussaoCadeia()` em `goPanel('mural')`, estrangulado a 1x/hora por `localStorage`.
4. **⭐ Qualquer carga de página** — `kickSeNecessario()` pega carona no `/api/checkout/config`, rota que o `index.html` chama em toda abertura, no IIFE do topo. Estrangulado a **1 partida por 10 min**.

**Por que o gatilho 4 existe, e por que ele é o que importa.** Os três primeiros dependiam da hora do dia ou de o cliente estar atualizado. Na tarde em que a cadeia entrou, os logs mostraram que ela **nunca havia sido invocada**: os crons do dia já tinham passado e o service worker do professor ainda servia o pacote antigo, sem o gatilho 3. O `/api/checkout/config` é chamado **pelo pacote antigo também** — pendurar a partida ali tira o recurso da dependência de cache de navegador.

- **Estrangulamento em duas camadas** (`deveKickar`): uma variável de módulo evita consultar o banco a cada requisição; a decisão que vale é a **escrita mais recente** em `endodirect_mural_discussoes`. Enquanto uma cadeia anda, ela grava a cada ~40s — escrita recente significa "já tem cadeia rodando", e nenhuma partida nova sai.
- **Nunca é caminho crítico:** não bloqueia render nem resposta, corre em paralelo com o `founderStatus` e falha em silêncio.
- **A marca de horário é gravada ANTES do disparo** — falha não vira retentativa em laço.

### ⚠️ O disparo da próxima vem ANTES da geração (2026-07-29)
A primeira versão da cadeia gerava (~40s) e **só então** disparava o elo seguinte. Isso amarrava a continuidade da fila a esta invocação caber nos 60s do plano: se estourasse, a função morria com a próxima nunca disparada e a fila parava **sem erro, sem log e sem discussão** — o mesmo sintoma que o recurso já tinha tido por outro motivo.

Hoje o elo seguinte sai em ~2s, antes da geração, e **a lista do que falta vai no corpo da requisição** (`{action:'discussao_cadeia', ids:[...]}`). Passar a lista adiante não é detalhe: recalcular a fila na invocação seguinte a faria ver o estado **anterior** à gravação desta e escolher o **mesmo artigo**.

- Antes de gerar, confere se o artigo **já** tem discussão (`jaTemDiscussao`): duas partidas simultâneas custariam uma chamada de IA repetida.
- `scripts/test-discussao-cadeia.js` reprova se as duas linhas trocarem de lugar, se a carona no `/api/checkout/config` sumir ou se alguma rota voltar a ter cópia própria do disparo.

### ⚠️ Leque, não corrente — e isso foi MEDIDO (2026-07-29)
Primeira versão do disparo antecipado: cada invocação disparava **a seguinte**. Rodei ao vivo com `LOTE_CADEIA = 6` e o resultado foi inequívoco — **saíram 3 discussões e o 4º elo nunca foi invocado**. Sem erro, sem 5xx, sem requisição nenhuma nos logs; a tabela simplesmente parou de crescer.

Corrente de N saltos tem **N pontos de falha em série**, e qualquer um deles engole o resto da fila em silêncio. Hoje quem recebe a partida (`discussao_cadeia` **sem** `sourceId`) calcula o lote, dispara **todos os outros de uma vez** com `Promise.all` e só então gera o seu. Quem recebe `{sourceId}` é folha: gera e não dispara nada. Um ponto de falha só, e o que não subir volta na partida seguinte.

- **A espera do disparo subiu de 2s para 6s.** O lote inteiro sobe junto e quem chega por último pode pegar partida a frio; 2s não davam. Como os disparos saem em paralelo, os 6s são pagos **uma vez**, não por artigo.
- `LOTE_CADEIA = 6` é o teto de gerações simultâneas — cabe nos limites de taxa da IA e custa ~US$ 1,20 por partida.

### ⚠️ As tabelas nunca chegavam ao modelo — o corte do prompt comia justamente elas (2026-07-29)
O professor abriu uma discussão cujo cabeçalho anunciava **"4 tabelas · 2 figuras"** e cujo rodapé dizia **"4 tabela(s) reproduzida(s) do artigo"**. No texto não havia tabela nenhuma: só prosa do tipo *"A Tabela 1 (referida no artigo) sintetiza…"*. Ele resumiu em uma linha: *"Não gerou as tabelas e figuras"*.

**A causa não estava no prompt nem no modelo.** `fullTextForPrompt` montava corpo → figuras → tabelas e cortava o resultado em 60.000 caracteres. Como os anexos iam **por último**, num artigo de 8.100 palavras o bloco inteiro das tabelas ficava **fora** do prompt. O modelo via a menção "Table 1" no corpo do texto e nunca a tabela; a instrução mandava reproduzir um material que não tinha sido enviado. Hoje figuras e tabelas são montadas primeiro e **quem cede espaço é o corpo** (com piso de 20% do teto, para o caso de anexos gigantescos).

**Os dois rótulos saíram**, a pedido dele:
- O selo `mural-disc-meta` no cabeçalho do card. Ele contava o que o **artigo** tinha, não o que a **discussão** trouxe.
- O rodapé de procedência (`*Discussão elaborada sobre o texto integral (PMC …)*`). Removido da geração **e das 21 discussões já gravadas**, com `regexp_replace` ancorado no fim do texto — 21 de 21 atingidas, nenhuma sobrou terminando em régua solta. O `updated_at` ficou intacto de propósito: é ele que o estrangulamento do gatilho lê como "tem cadeia rodando".

A lição que vale além deste recurso: **rótulo que promete o que não está no texto é pior do que rótulo nenhum**. Os dois foram escritos por mim para dar procedência ao aluno e acabaram atestando conteúdo inexistente.

`scripts/test-discussao-prompt.js` reprova se os anexos voltarem para depois do corte (sabotagem verificada: restaurar o truncamento antigo derruba 6 asserções), se o rodapé voltar ou se o selo reaparecer.

**Confirmado em produção, regerando um artigo:** a mesma revisão que antes saía com 7.446 caracteres e zero tabela voltou com **11.730 caracteres, 170 barras e linha separadora de tabela markdown** — e sem nenhuma ocorrência de "(referida no artigo)".

**Duas regras a mais no prompt, escritas a partir dessa primeira regeneração:**
- **A tabela sai em português.** Ela veio com os cabeçalhos em inglês, copiados do artigo (`Study | Population | GLP-1 RA | …`), no meio de um texto em português. Traduzir rótulo e célula; **número, unidade, sigla, fármaco, táxon e nome de estudo ficam como estão**. Traduzir o rótulo não altera o dado.
- **"Reproduzir" é colar, não descrever.** Dito explicitamente: escrever "a Tabela 1 mostra…" sem a tabela em markdown logo em seguida não conta como reproduzir. Era exatamente por aí que o modelo escapava.

### Prévia da discussão no card, no lugar do resumo repetido (2026-07-29)
Com a discussão pronta, o professor colou **o card que quer**: as duas linhas de cabeçalho (`📅 Data de publicação`, `🔬 Tipo de estudo`), depois **"Pergunta e contexto"** e **"Métodos"** à vista, e *"o resto aparece quando clicar no maximizar"*.

O que ele **não** colou foi o resumo de quatro linhas do radar — e faz sentido: `📝 Resumo` diz em um parágrafo o que `## Pergunta e contexto` desenvolve, e `⚠️ Cautela/limitação` o que `## Limitações` detalha. Com a discussão presente, aquele resumo é releitura.

- **`muralTextSemRepetido`** corta do primeiro rótulo coberto em diante (`📝 Resumo:`, `💡 Por que importa na prática:`, `⚠️ Cautela/limitação:`). **Data e tipo de estudo ficam**: são identificação do artigo, não conteúdo, e a discussão não os traz.
- **Só corta onde há prévia para pôr no lugar.** Sem discussão, ou com a RPC da prévia falhando, o card fica exatamente como era — cortar deixaria duas linhas de cabeçalho e nada.
- Se o corte não deixar nada, devolve o texto original: card vazio é pior que card repetitivo.
- **A prévia fica FORA do `<details>`**, não dentro do `<summary>`: dentro, o navegador trataria os parágrafos como parte do controle de clique. Ao abrir, a prévia é escondida e o corpo mostra a discussão inteira — a prévia é recorte do mesmo texto.

**RPC nova `endodirect_mural_discussoes_previas()`** (migração `mural_discussoes_previas`), porque o cliente não tem o markdown na hora de renderizar. Devolve `{source_id: previa}`, onde a prévia são as duas primeiras seções:

```sql
array_to_string((string_to_array(ltrim(markdown, E'\n'), E'\n## '))[1:2], E'\n## ')
```

- **Limite de 200 linhas e corte em 2.000 caracteres** são o que impede esta RPC de virar o problema que ela evita. Hoje: 23 prévias, **44 KB**. Com o acervo em 200, teto de ~400 KB — se passar disso, trocar por busca só dos ids em tela.
- A RPC antiga `endodirect_mural_discussoes_ids()` **continua existindo** e o cliente cai nela se a nova falhar; sem isso um cliente em cache perderia a discussão inteira.

### A coluna de referências sai na origem (2026-07-29)
Com as tabelas finalmente aparecendo, o professor apontou a coluna **Referência** — `(122, 124, 126, 127, 129)`: são os números da bibliografia do artigo, e a discussão não publica a lista de referências. *"Essa coluna de referências pode sempre tirar dos artigos."*

**Cortada em `tableToMarkdown` (lib/fulltext.js), não no prompt.** Se a IA nunca vê a coluna, não tem como reproduzi-la nem copiar os números para outra célula. Instrução no prompt seria pedido; corte na conversão é garantia.

- `RE_COL_REFERENCIA` casa `Reference(s)`, `Referência(s)`, `Ref.`, `Refs`, `Ref No.`, `Citations`. **NÃO casa `Study`/`Estudo`**: ali o número `(37)` é o rótulo da linha, e sem ele a tabela perde a identificação.
- Se o descarte deixar **menos de 2 colunas**, a tabela não é enviada — o que sobra não é tabela.
- O separador `|---|---|` é montado depois do corte, com a largura nova.
- Coberto em `scripts/test-discussao-prompt.js`; desligar o corte derruba **9 asserções**.

**As discussões anteriores foram regeradas em massa** (o acervo inteiro), porque tinham sido escritas com o prompt sem as tabelas. Como a fila só considera artigo **sem** discussão, regerar = apagar a linha e deixar a cadeia refazer. A cópia de segurança ficou em `endodirect_mural_discussoes_bkp_20260729`.

### ⚠️ `module.exports.config = { maxDuration }` NÃO vale neste runtime
É convenção de Next.js; o runtime Node puro a ignora. Quem manda é a chave `functions` do **`vercel.json`** — `api/ai.js` está lá com 120s há tempos, e `api/admin/refresh-radar.js` entrou com 120s em 29/07. Foi acreditando no `300` declarado no código que eu calculei um orçamento de tempo inexistente e a geração automática morria antes de acontecer. **Conferir o `vercel.json`, não o topo do arquivo.**

### ✅ O feed da ANVISA funciona
No mesmo dia o professor perguntou por que o Mural não pegou a notícia *"Anvisa registra cinco novas canetas de semaglutida"*. **Pegou:** entrou em `adm_avisos` às 13h05, com fonte "Agência Nacional de Vigilância Sanitária (Anvisa)" e o link oficial do gov.br. O que ele tinha visto antes era o card **G1** da mesma notícia, criado à mão pelo "Gerar texto com IA" a partir de uma URL — G1 **não é fonte do radar** (a allowlist do Breaking News só tem regulador e farmacêutica). Card do G1 removido a pedido.

## Radar / Mural (automático)
- `lib/radar.js` + `lib/news.js`: lê feeds RSS de revistas, resume com IA (`summarizeWithAI`), monta itens do mural.
- Filtro de qualidade: descarta artigos com `abstract` curto (`length < 200`) → `buildMuralItem` retorna null; `runRadar` filtra nulos.
- **Breaking News**: linha de tipo "🏷️ Tipo: Lançamento/Aprovação de medicamento" (sem o parêntese de subespecialidade, removido).
- Cron diário `endocrine-radar` (`30 10 * * *`).
- Itens não-breaking ficam em `payload.radar_avisos`. Admin pode editar cada card (inclusive os automáticos).
- **Ordem do mural por importância de TIPO (2026-06-23, pedido do usuário):** o **default** do mural passou a ser `'relevantes'` (aluno `muralSort` e professor `admMuralSort`). A ordem é dada por **`muralStudyRank(a)`**: Artigo de Revisão > Revisão Sistemática > Metanálise > Ensaio Clínico > Coorte > Caso-controle > Transversal > demais (detecta os subtipos finos no tipo+título+texto). `muralRelevance` ficou **dominada pelo tipo** (revista = leve desempate; data por último). Avisos do professor (Urgente/Breaking/Aviso/Comunicado/Evento) no topo. **A newsletter NÃO mudou** (ordena por frescor primeiro). Ver [[Decisões]].

## Newsletter diária — `lib/newsletter.js`
- `sendDailyNewsletter`: idempotência por `payload.newsletter_sent === hoje`.
- Monta `items` a partir dos artigos do dia, com **fallback para o top-3 do mural** quando há menos de 3 artigos novos (garante envio consistente, #167).
- **Destinatários:** membros + `newsletter_extra` − `newsletter_unsub`. List-Unsubscribe por destinatário; envio em batch (Resend).
- **Personalização por subespecialidade:** `getMemberPrefs(key)` lê `app_state -> user_profile -> newsletterSubs` de cada aluno; `itemsFor(email)` filtra o pool do mural pelos temas escolhidos (fallback para destaques gerais). `sendViaResend(...)` aceita `itemsFor` (função por e-mail) ou lista fixa.
- `muralItems(payload)` = todos os artigos não-breaking mapeados; `topFromMural` = primeiros 3.

## Uma entrada por revista no filtro "Periódico" (2026-12-02)

Professor, com prints do filtro do Mural; decisão final: **"deixa padronizado mesmo, ao invés de excluir"**.
Nenhuma revista saiu do radar — some só o nome repetido.

**O filtro listava a mesma revista duas vezes** porque o artigo chega por dois caminhos e cada um grava a `fonte`
com um nome diferente: o **PubMed** grava o nome no padrão da Biblioteca Nacional de Medicina ("Lancet (London,
England)", "Thyroid : official journal of the American Thyroid Association") e o **RSS da editora** grava o rótulo
dela ("Metabolism", "Obesity Early View"). `muralPeriodicoFp` (index.html) colapsa só o que difere em
pontuação/maiúsculas/`&`-vs-`and` — por isso "Nature reviews. Endocrinology" e "The lancet. Diabetes &
endocrinology" já colapsavam sozinhas. **Nome realmente diferente precisa do mapa de `normalizeMuralSource`.**

Correção nas duas pontas:

- **Na entrada (`lib/radar.js`):** o feed RSS da Metabolism (ScienceDirect 00260495) passou a gravar
  `journal: 'Metabolism: Clinical and Experimental'`, o mesmo nome que o artigo do PubMed já traz. Artigo novo
  entra padronizado sem depender do mapa. Regra geral: **`journal` do feed = nome oficial da revista, nunca o
  rótulo curto do RSS.**
- **Na exibição (`index.html`):** o mapa de `normalizeMuralSource` cobre o que já está gravado —
  `'Metabolism'→'Metabolism: Clinical and Experimental'`, `'Lancet (London, England)'→'The Lancet'`,
  `'Obesity Early View'→'Obesity'`, `'Thyroid : official journal…'→'Thyroid'`. A lista-base
  `MURAL_PERIODICO_FILTERS` traz a Metabolism pelo nome oficial (o `'Metabolism'` solto duplicaria).

**Lição para a próxima revista que "parecer pouco conhecida":** olhar o fator de impacto e o motivo de o nome
parecer estranho **antes** de tirar. Aqui o nome esquisito era duplicata de rótulo, não revista fraca — a
Metabolism tem fator de impacto ~12,0, acima do JCEM. Com o número na mão o professor trocou "excluir" por
"padronizar". **Dar o número junto com a resposta mudou a decisão.**

Teste: `scripts/test-mural-filtro-periodico.js` (no ci-validate).

## Priorização editorial (#275, refinada 2026-06-15) e layout (#283)
- **Ordenação (`rankArticles`)**: 1º por **tipo** (`articleTypeTier`: **0 = revisão/diretriz/consenso**, **1 = metanálise/revisão sistemática**, **2 = original/ensaio/coorte**, 3 = demais), 2º por **periódico** (`journalRank`: **NEJM=0 > Lancet=1 > JCEM=2 > outros=3**), 3º **data desc**. Aplicada ao pool (`topArticles ∪ muralItems`), `topFromMural` e `pool` personalizado.
- **Anti-repetição (2026-06-15)**: `sendDailyNewsletter` mantém `payload.newsletter_recent` (links enviados nos últimos 14 dias, cap 60) e `pickFresh()` prefere artigos ainda não enviados (completa com já-enviados só se faltar p/ 3). Resolve "a newsletter de hoje veio igual à de ontem". `newsletter_recent` é chave de servidor: incluída no **trigger** `endodirect_global_preserve_server_keys` e nas listas de preservação do `index.html` (capture + read-modify-write do admin).
- **Fonte do periódico (radar)**: `journalMatches`/`jnorm` (lib/radar.js) normaliza `&`→`and` e remove `the `; substring só p/ identificadores multi-palavra — antes o nome genérico "Endocrinology" (1 palavra) capturava o JCEM (saía "Endocrinology" em vez de "Journal of Clinical Endocrinology & Metabolism"). Vale p/ artigos novos.
- **Limpeza dos cards antigos (2026-06-15, via SQL)**: a atualização do radar NÃO re-rotula itens já existentes (dedup por `sourceId`). Os cards antigos guardam só a `fonte` normalizada (não o nome cru), mas o **DOI no `link`** identifica a revista: `10.1210/clinem`→JCEM, `10.1515/jpem`→J. Pediatric Endocrinol. Metab., `10.1093/ejendo`→Eur. J. Endocrinol., `10.1038/s41574`→Nat. Rev. Endocrinol., `10.1038/s41591`→Nat. Med., `10.1210/endocr`→Endocrinology (legítimo). Re-rotulados ~50 itens; artigo "Digital biomarkers" (`pubmed:42129603`) removido do `radar_avisos` e adicionado ao `radar_hidden` (não volta).
- **Template (`renderEmail`)**: **largura total** (sem caixa centralizada com `max-width`), fontes maiores (título ~23px, corpo ~17px), **logo do Endodirect** no cabeçalho (`publicBase()+'/Icone%20-%20MD%202.png'`, hospedado — Gmail bloqueia `data:`), `@media max-width:600px` para mobile.

## Seed de avisos removido — "radar atualiza e volta pro antigo no F5" (2026-06-15)
`defaultMuralAvisos()` tinha 6 artigos hardcoded (seed legado de antes do radar) com **`at: Date.now()-X`** (data **relativa** = sempre "hoje"). O `mergeRadarAvisos` injetava esses 6 **crus** (sem normalizar o `at`) quando não estavam na lista. No render **pré-hydrate** (localStorage de `adm_avisos` vazio — sempre, já que avisos manuais=0), o mural mostrava só esses 6 datados de "hoje" (pareciam os artigos novos); **~2s depois**, o hydrate trazia os 128 reais do radar (mais novos 14/06) e os 6 sumiam do topo → sensação de "atualiza e volta pro antigo". Os 6 sourceIds já estavam no `radar_avisos` do servidor (com `at` real = 01/06), então removê-los do seed **não perde conteúdo** (a lista populada continua 128). Fix: `mergeRadarAvisos` só normaliza a lista real, **não injeta mais o seed**; `defaultMuralMap()` segue usado só para canonicalizar o texto dos itens que casam por `sourceId`. Pré-hydrate agora mostra vazio/carregando por ~1s (honesto) em vez de artigos falsos. (O fix anterior #312 `personalOnly` foi diagnóstico errado p/ este sintoma — mantido como hardening.)

## Tipo "Diretriz" e remoção de "Fontes consultadas" (2026-06-15)
- **Tipo "Diretriz"** adicionado ao classificador do mural (`normalizeMuralType`): detecta `guideline`/`diretriz`/`consensus`/`consenso` no **tipo ou título** (sinal preciso) → retorna `'Diretriz'`; antes um "clinical practice guideline" saía como "Estudo Original". Incluído no dropdown de tipo do admin (`MURAL_TYPES`/`tipoOpts`) e no peso de relevância (`muralRelevance`: `Diretriz`=5, acima de Metanálise=4). Alinhado ao `articleTypeTier` da newsletter (revisão/diretriz/consenso = tier 0).
- **Seed legado não re-clobbera edição na leitura (fix 2026-06-15):** `normalizeMuralAviso` casava o item por `sourceId` com `defaultMuralMap()` (os 6 artigos hardcoded de `defaultMuralAvisos()`) e fazia `Object.assign({}, item, original, …)` — o seed sobrescrevia o item a cada render. Para esses 6 cards-semente (vivos no `radar_avisos`), a edição do professor (subespecialidade/tipo/texto) revertia no F5 mesmo após #320 (que só conserta o *save*): a normalização na LEITURA desfazia. Invertido para `Object.assign({}, original, item, …)` — o item gravado vence; o seed só preenche campos ausentes. Cards não-semente (ex.: puberdade precoce) nunca foram afetados. Verificado por simulação Node do round-trip e pela consulta ao banco.
- **Edição manual de tipo é respeitada (fix 2026-06-15):** `normalizeMuralType` agora retorna **verbatim** qualquer rótulo de `MURAL_TYPES` escolhido pelo professor — não re-deriva pelo título/texto. Sem isto, marcar "Artigo de Revisão" voltava a "Diretriz"/"Metanálise" porque o título cita "guidelines" (a auto-classificação rodava antes e sobrescrevia, inclusive no save via `normalizeMuralAviso`). A auto-classificação só vale para itens do radar (`tipo:'Artigo'`/vazio) ou rótulos legados. Além disso, na auto-classificação, **metanálise/revisão sistemática é checada ANTES de diretriz** — "A systematic review supporting ... guidelines" é Metanálise, não a diretriz em si.
- **"Fontes consultadas" removido dos cards:** `lib/radar.js` (`buildMuralItem`) não gera mais a linha `🔗 Fontes consultadas: ...` (o link da fonte já aparece em "Fonte:" no rodapé do card). Itens já gravados foram limpos via SQL (regexp_replace no `texto` de cada `radar_avisos`) **e** o cliente faz strip defensivo em `normalizeMuralAviso` (cobre qualquer resíduo). Importante: a newsletter lê o `texto` direto do payload (não passa pelo cliente), por isso a limpeza no SQL é o que garante e-mails sem essa linha.

## Data de publicação em dd/mm/aaaa (2026-06-15)
O PubMed entrega a data como `2026 Jun 13` / `2026 May` / `2026` / `2026/06/13`. Padronizado para **dd/mm/aaaa** (ou mm/aaaa / aaaa quando faltam dia/mês). Helper `formatPubDateBR` em `lib/radar.js` (exportado) e `pubDateBR` no `index.html` (espelho). Aplicado em: (1) geração do radar — `buildMuralItem` formata a linha `📅 Data de publicacao:` e o campo `publicationDate`; (2) mural — `normalizeMuralAviso` reformata a linha do `texto` no render (cobre itens já gravados); (3) newsletter — `renderEmail` formata `a.data` no render (importa `formatPubDateBR` do radar; sem ciclo, pois o radar não importa o newsletter). Como mural e newsletter formatam no render, **não precisou de SQL** para os itens antigos. Idempotente (se já está dd/mm/aaaa, mantém).

## Aluno escolhe temas (Perfil)
- Card "📬 Newsletter — temas de interesse" em `renderPerfil()`, checkboxes de `MURAL_SUBSPECIALTY_FILTERS`, salvos em `user_profile.newsletterSubs` (cross-device via `queueRemoteStateSave`). Preservado ao editar o resto do perfil.

## Variáveis (nomes)
`RESEND_API_KEY`, `NEWSLETTER_FROM`, `NEWSLETTER_REPLYTO`, `CRON_SECRET`.

## Pendência
Confirmar entrega para Eduardo/Bruno (checar spam). O botão "✉️ Enviar teste da newsletter" no Mural do admin foi **removido** a pedido do usuário (2026-06-15). ⚠️ **O endpoint mudou de endereço em 19/08/2026:** `/api/newsletter/test` deixou de existir como função própria (a Vercel só aceita 12, e o projeto estava no teto) e virou uma ação de `/api/admin/refresh-radar`, com `POST {"action":"newsletter-teste","to":"..."}` e a mesma autenticação de antes (token de admin ou `CRON_SECRET`). Ver [[Páginas Públicas e SEO]] e [[Pendências]].

## A newsletter agora alcança quem NUNCA criou conta (2026-08-19)

Até aqui `getMemberEmails()` lia `auth.users`: a newsletter só chegava a quem já
tinha cadastro. Quem chegava pelo site e não queria criar conta ia embora sem
deixar nada — **e a newsletter é justamente o produto de quem não abre o app**
(dos 112 cadastrados, ~50 nunca responderam nada; a maioria deles logou).

- Formulário nas páginas públicas → `POST /api/publico?rota=inscrever`.
- Grava em **tabela própria** `endodirect_newsletter_optin` (email, criado_em,
  origem), **nunca** no `payload` do `endodirect_global_state`: aquela é UMA
  linha de 4,7 MB, e um formulário público que a reescrevesse a cada inscrição
  seria vetor de custo e de *lost update*.
- RLS ligada e **sem policy nenhuma**: `anon`/`authenticated` não leem nem
  escrevem. Quem grava é a função serverless com service role.
- A RPC `endodirect_newsletter_subscribe` valida o formato, tem trava de
  enxurrada (>60 inscrições em 5 min) e **responde igual para e-mail novo e para
  já inscrito** — um formulário que diferencia os dois vira consulta de "fulano
  assina?".

⚠️ **O OPT-OUT É A ÚLTIMA PALAVRA, e vale para as três listas** (membros, lista
manual, inscritos públicos). Quem se descadastrou **não volta** por ter aparecido
numa lista nova — inclusive porque um campo público pode ser preenchido por
qualquer um, com o endereço de qualquer um. A regra virou a função pura
`destinatarios()` justamente porque, se ela quebrar, a plataforma manda e-mail
para quem pediu para não receber **sem dar erro nenhum**, e a primeira notícia
disso seria uma denúncia de spam. Guarda: `scripts/test-newsletter-optin.js`.

## Aviso de renovação com "Seu ano no Endodirect" (2026-08-19)

O e-mail de vencimento (`renovacaoHtml`) passou a carregar o que a pessoa FEZ, e
não só a data: dias de estudo, questões respondidas, acerto e área mais estudada,
vindos de `endodirect_renovacao_alvos`.

- **Um só recorte de tempo**, e ele é a conta inteira ("desde que você entrou").
  Misturar "dias no período pago" com "acerto geral" produz números que não
  fecham entre si, e o assinante percebe.
- **Só mostra o que existe.** Célula com zero ("0 questões", "0% de acerto") em
  e-mail de renovação é argumento CONTRA renovar, escrito por nós mesmos. Quem
  nunca usou não vê o painel — vê o que a plataforma PRODUZIU no período.
- **Porcentagem só a partir de 5 questões.** "33% de acerto" para quem respondeu
  três é ruído apresentado como nota.
- **`act` não é a única prova de que estudou.** Sete contas têm questões em
  `perf` e `act` vazio: responderam entre 25/06 e 05/07/2026, **antes de
  `studyEvent()` existir** (25/07/2026, commit `e633bca`). Conferido pelos
  carimbos de `DB.qotd` — é dado legado, não defeito vivo. Olhando só para os
  dias, o e-mail diria "você não estudou" a quem respondeu 41 questões.
- A data de vencimento sai em **dd/mm/aaaa**: a RPC devolve `YYYY-MM-DD`, e
  "vence em 2027-06-17" numa frase em português lê-se como defeito.

## ⚠️ O ledger do reengajamento prova ALVO, não ENTREGA (2026-08-07)

Na autoverificação do primeiro disparo, contei 11 e-mails com a chave
`reengajamento` no `trial_emails` e quase relatei "11 enviados". **O ledger é
gravado para a lista inteira depois do `sendBatch`, sem olhar o retorno por
endereço** — é fail-closed de propósito (melhor não reenviar do que enviar duas
vezes), mas não é prova de entrega.

**O que o ledger PROVA, e não é pouco:** todas as saídas antecipadas de
`sendReengajamento` (`no_api_key`, `no_service_key`, `rpc_error`, `no_targets`,
`sem_novidades`) acontecem **antes** da gravação. Ledger escrito ⇒ havia
RESEND_API_KEY e service key, a RPC devolveu alvos e havia novidade no mural.
O único elo não provado é o aceite do Resend por endereço.

**Para provar entrega** seria preciso o log do cron (`[reengajamento] enviados
X/Y`) — mas a retenção de runtime log da Vercel é curta e ele já tinha sumido
~1h depois. Se isso importar, o caminho é gravar o `enviados` no próprio payload.
