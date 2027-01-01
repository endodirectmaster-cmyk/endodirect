---
tags: [cofre, processo]
atualizado: 2027-01-01
---

# Convenções de Trabalho

## 📏 CORTE DE TAMANHO DO NÓDULO ADRENAL: "4 CM OU MAIS" (24/12/2026)

Critério composto escrito por extenso e igual em toda a plataforma: **cirurgia direta, em geral, na lesão de 4 cm ou mais que também é heterogênea ou
tem mais de 20 UH** (ESE/ENSAT 2023, R.2.5; o resumo do artigo diz "> 4 cm", mas a recomendação diz "≥ 4 cm"). O tamanho isolado não indica cirurgia.
Metanefrinas dispensáveis só na lesão homogênea com até 10 UH **e sem sintomas** de excesso de catecolaminas.

## 🃏 CARTÃO: A VERSÃO QUE VALE É A DA COLEÇÃO (24/12/2026, v689)

O texto do cartão que o aluno vê vem da coleção publicada (`fc_shared`); o embutido no aplicativo (`FC_SEED`, `FC_MEMBER`) só serve de reserva para quem
ainda não carregou a coleção. **Corrigir um cartão é mudar os dois lugares**, e a comparação tem de dar 0 diferenças. Desde a v689 a correção chega
também a quem já tem o cartão, sem mexer nas revisões, nos cartões do aluno nem nos apagados (`scripts/test-cartoes-corrigidos.js`).

## 🔎 TODO TEXTO NOVO PASSA POR TRÊS LEITURAS (23/12/2026)

Professor: *"eu acho que tudo que for escrito novo na plataforma, seja algum capítulo, diretriz, flashcard, mapa mental, pode
seguir esse modelo proposto, de escrever, passar por um revisor independente e depois ter um pente fino."*

- **Redator, revisor independente e pente fino: três leitores diferentes**, antes de gravar no banco. O terceiro lê como o aluno,
  às cegas onde houver resposta a dar, e decide: `VEREDITO: PUBLICAR` ou `NÃO PUBLICAR`. Sem o primeiro, nada vai ao ar.
- **Onde mora:** skill `tres-leituras` (o que cada leitor faz em cada tipo de conteúdo, o que fica fora, pedido pronto). As skills
  de diretriz, aula, Drive, OSCE e Mural apontam para ela.
- **Fora da regra:** correção pontual num texto que já existe (fonte aberta e releitura do parágrafo), título de tópico de vídeo,
  rótulo de tela, o que o professor publica pelo painel e o que a IA da plataforma gera na hora para o aluno (ninguém lê antes).
- **É regra de qualidade, não de autorização.** Capítulo, Banco, núcleo da IA, avisos, e-mails e tela continuam dependendo do
  "pode" dele; aba Diretrizes, OSCE, trilha das aulas e Mural continuam sem depender.
- **Custo:** a rotina diária do Mural ganha duas leituras. Com o limite de uso curto, publica-se menos, nunca com menos leituras.

## 🖼️ LEGENDA DE FIGURA NA TELA: SÓ A REFERÊNCIA CURTA (23/12/2026)

Terceiro pedido no mesmo sentido (Questão do Dia em 06/12, Mural em 14/12, OSCE em 23/12). Em tela nova com figura, já nasce assim: sem
título, sem nome de repositório, sem PMID e sem "CC BY". No OSCE, autor, ano e "adaptado"; na Questão do Dia, autor, revista e ano. A
referência completa, com revista e licença, fica gravada no banco, e o corte é feito no desenho. Se a figura precisa de explicação para
ser lida (lado, antes e depois, A e B), ela vai no texto, não na legenda.

## 📥 ARTIGO QUE EU BAIXO TAMBÉM VAI PARA A PASTA DO DRIVE (21/12/2026)

Professor, sobre o ADA 2027: *"você é quem faz isso, lembra? Olhe na sua skill"* e *"quando baixar um artigo novo,
inserir também no drive"*. Eu mesmo busco o texto completo (PMC, página aberta da editora, pasta comum), sem pedir o
PDF a ele; e todo PDF novo que eu baixo sobe para a pasta comum "Endodirect – Artigos para a IA", com o nome no padrão
da skill `artigos-do-drive` e conferindo antes se já não está lá. Os textos que o Mural lê do PMC todo dia não são
"baixar artigo" neste sentido (não há PDF).

## 🩺 "COM HIPERTENSÃO", NUNCA "HIPERTENSO(A)"; NOME COMERCIAL COM ® (21/12/2026)

Professor, vendo a Questão do Dia de 21/12 ("hipertensa controlada com losartana", "orforglipron (Foundayo)"):
*"Sempre trocar na plataforma hipertensa por portadora de hipertensão ou com hipertensão. Esse termo hipertensa é um
termo vago também, que hoje em dia não se usa mais. Entra na mesma linha de obeso. E a outra coisa, se tiver o nome da
medicação, colocar [...] o símbolo de marca registrada."*

- **Hipertenso(a):** vale para todo texto que o aluno lê, como "diabético" e "obeso" (28/11/2026). Escreva "com
  hipertensão" ("mulher de 29 anos, com hipertensão controlada por losartana", "em pessoas com hipertensão", "sem
  hipertensão"). Ficam: crise hipertensiva, anti-hipertensivo, modelo animal (ratos espontaneamente hipertensos, SHR).
  "Normotenso" não entrou no pedido.
- **Marca registrada:** o nome comercial de medicamento, quando citado, leva ® logo depois do nome, sem espaço
  ("orforglipron (Foundayo®)", "Puran T4®"). A DCB vem antes e não leva símbolo; nome de estudo, de empresa e de
  dispositivo também não. Marca que já tem ™ fica com ™. **DDAVP fica sem ®** (professor, 21/12: "A do DDAVP pode
  deixar"), porque no texto é o nome do teste da desmopressina.
- **Texto de referência da IA:** o núcleo `CLINICAL_GUIDELINES` e `lib/clinical-deep-data.js` também foram trocados,
  com o OK dele (21/12); o teste confere os dois.
- **Onde a regra mora:** regra 6 e regra 11 do `CLINICAL_AUTHORING` (todos os geradores de IA, inclusive a Questão do
  Dia), o SISTEMA do Mural e o `temVetada` em `lib/mural-artigo.js`, o prompt do radar (`radar.js`), as skills
  (mural-claude-code, diretriz-nova-pubmed, trilha-aula-emc) e o `scripts/pente-ia.js`, que acusa os dois (lista
  `MARCAS_REGISTRADAS`: marca nova entra nela). Teste: `scripts/test-hipertensao-marca.js`.

## 🧹 PENTE FINO DE JARGÃO: VARREDURA SEMANAL, NÃO FERRAMENTA NO PAINEL (09/12/2026)

Eu propus uma tela "Revisão de texto" no painel. O professor recusou, com um argumento melhor:
*"não seria melhor eu pedir para você periodicamente fazer uma varredura na plataforma, buscando essas
expressões de jargão, frase de efeito?"*

🧨 **Por que ele está certo, e isto vale para a próxima vez que eu propuser uma ferramenta:** no pente fino,
**achar é fácil; julgar é que é o trabalho.** O leitor achou 86 trechos nos capítulos e a MAIORIA era falso
positivo ("HAS essencial", "aminoácido essencial", "benefício robusto", até o nome de um arquivo de imagem).
Uma tela no painel transferiria 86 julgamentos para ele, três botões cada. A varredura faz o contrário: eu
julgo e levo só o que sobrou. E custa uma tarefa agendada, não 400 linhas de código com teste e lista de
exceções sincronizada.

**A tarefa:** `trig_01D566jAiA3byvCHA7R9CNfK`, segundas às 03h41 de Brasília, nesta sessão. Varre capítulos,
diretrizes, artigos, cards e discussões do Mural, questões, aulas da EMC, flashcards e mapas.

**Autonomia que ele deu:** *"quando de fato for um jargão sem dúvida, já pode corrigir direto, sem perguntar
para mim. Só perguntar para mim os que forem ambíguos."* Sem nenhum achado, silêncio total.

### Exceções do pente fino de jargão

Lista viva: o que já foi julgado e NÃO volta a ser trazido. Cada entrada nova vem de uma decisão dele.

- **"essencial" como termo técnico:** HAS essencial (hipertensão essencial); aminoácido, ácido graxo e
  proteína essencial; testosterona intratesticular essencial; trombocitemia essencial.
- **"robusto"** em resultado de estudo ("benefício robusto", "ensaio robusto", "recrutamento mais robusto").
- **"verdadeiro/verdadeira" como qualificador diagnóstico** (09/12/2026, decisão dele): hiperprolactinemia
  verdadeira, verdadeiro negativo, puberdade precoce central (verdadeira), poliúria verdadeira, acromegalia
  verdadeira, hiponatremia verdadeira. 🧨 Ali não é ênfase: trocar mudaria o diagnóstico.
- **Linha que não é prosa:** endereço de imagem, linha de tabela, legenda de figura, bloco de código.
- **Blocos de prova**, que ele mandou manter como estão (09/12/2026): "O que a prova cobra de…",
  "⚠️ Pegadinhas de prova", "a conta que cai em prova" dentro desses blocos.
- **Citação literal da diretriz-fonte:** recomendação numerada com força e evidência entre parênteses
  ("II-6-1 (1B): controlar bem a dor é necessário"). Em 09/12 ele mandou trocar "é essencial" mesmo nesses
  casos, então a exceção vale para o RESTO do texto da recomendação, não para o adjetivo de ênfase.
- **Rótulos escolhidos por ele** (12/12/2026): "💡 Na prática:" do resumo do radar (02/08) e "Na prática" do card
  e da página do Mural (protótipo de 06/12). Não é bordão.
- **"liga/ligar" no sentido literal:** o hormônio se liga ao receptor, a proteína ligadora, "liga o acompanhamento"
  no sentido de acionar. Só sai o "liga" de associação ("X liga obesidade a câncer").
- **Termos técnicos que a varredura de 01/01/2027 acusou e ficam:** bócio mergulhante; anticorpo de captura, ensaio de captura, microdissecção por captura; "entrega" de
  insulina, de fármaco, de oxigênio, de colesterol ou de dose; "se liga" ao receptor, à proteína, ao DNA; "basta" em critério diagnóstico ("um valor alterado basta");
  "jornada" de trabalho e "mapeamento da jornada do paciente" (nome do método); "papel central" que os autores atribuem; "viram" do verbo ver.
- **"essencial" no sentido de necessidade biológica** (14/12/2026, decisão dele): "a vitamina D e seu receptor são
  essenciais para a homeostase do cálcio", "vias essenciais para o desenvolvimento dos neurônios de GnRH", "células
  satélites, essenciais para a regeneração muscular". Fica. Já "órgãos/tecidos essenciais (cérebro)" sai: vira
  "dependentes de glicose".
- **"papel central" atribuído pelos autores** (14/12/2026): no card que relata o que o artigo afirma ("os autores
  apontam papel central do hipercortisolismo…"), fica. Quando é a nossa descrição de mecanismo, sai: verbo direto
  ("STAT3 medeia essa contenção", "os macrófagos participam desse processo").
- **"na prática" no sentido de prática clínica, dentro do texto do card** (14/12/2026): também sai, vira "na rotina".
  O veto de card novo (07/12) passou a valer para os antigos. O RÓTULO "Na prática" do card continua.
- **Campo interno de código nunca entra no pente** (12/12/2026): `nota_tipo`, `veredito`, `icone`, `tipo_estudo`,
  `resultado_tipo`, `metanalise_base`, `certeza`, `origem` das questões, `tipo` dos fluxogramas. O valor sem
  acento é comparado no código ("extensao"): pôr acento apaga o bloco na tela sem erro nenhum.

## 📂 PASTA COMUM DO DRIVE PARA ARTIGOS (02/12/2026)

Professor: *"eu quero deixar uma pasta comum para que você e a conversa do chat do Claude tenham acesso a essa mesma
pasta, para que eu não precise enviar os mesmos artigos 2 vezes, tanto para você como para o Claude Chat."*

- **Pasta:** Google Drive, **"Endodirect – Artigos para a IA"**, na raiz do Drive dele. Ache pelo **nome**
  (`search_files`), nunca pelo id: o repositório é público, mesma regra do arquivo do Metricool.
- **Quem usa:** esta sessão (Claude Code) e a conversa do Claude Chat. O professor deixa o PDF lá uma vez só.
- **Onde já está ligada:** `.claude/skills/diretriz-nova-pubmed` (passo 4, antes das outras pastas do Drive).
- **O que o conector faz:** LER serve sempre. Alterar, mover ou apagar arquivo que não foi criado por ele o Drive
  costuma recusar — então nada de "organizar" a pasta: só ler.
- **Não vale para o Mural.** São até 25 artigos por noite; varrer o Drive para cada um sairia caro e lento. A pasta
  é para diretriz e para artigo que o professor queira coberto especificamente.
- **Rotina diária (02/12/2026):** tarefa agendada "Artigos novos na pasta do Drive", 02h38 de Brasília, nesta sessão.
  Procura arquivo novo, trata o que der e **não escreve nada quando não há nada novo** — pedido dele: *"não precisa
  ficar mandando diariamente aqui se houve artigo direto ou não"*. O registro do que já foi visto fica no banco
  (`endodirect_tarefa_cc_bkp`, etapa `drive_artigo`), não no repositório: nome de arquivo pode trazer nome de autor.
- **Os dois sentidos (02/12/2026):** *"sempre que eu mandar um artigo para você aqui, automaticamente insira também
  nessa pasta do Drive para que o Claude Chat tenha acesso."* Artigo que ele manda NESTA conversa sobe para a pasta
  na hora, sem perguntar (`create_file` com `base64Content: "sha256:<hash>:<caminho>"` e
  `disableConversionToGoogleType: true`). Nome: `<ano> <sociedade ou revista> - <tema> (<identificador>).pdf`, sem
  acento. Ele combinou o mesmo do outro lado, com o prompt que recebeu em 02/12 para colar no Claude Chat.
- **Skill:** `.claude/skills/artigos-do-drive`.

## ✍️ NADA DE EXPRESSÃO DE IA (04/12/2026)

Professor, ao ler o título **"O que o escore decide, e o que não decide"** no capítulo de apoplexia: *"Isso é termo
de IA, expressão genérica, frase de efeito de IA. Troque essa e outras expressões também. Faça um pente e coloque na
sua skill para nunca usar esses tipos de expressões. Fica muito na cara que foi uma leitura, uma expressão de IA."*

Vale para **todo texto que o aluno lê** — capítulo, página do Mural, discussão, questão, comentário, notícia,
e-mail, story. Três famílias:

1. **Antítese de efeito.** "X orienta; não decide", "não é X, e sim Y", "mais do que X, é Y", "não apenas X, mas
   também Y", "não se trata de X, mas de Y", "longe de ser", "vai além de". O contraste clínico honesto FICA
   ("calcule o PAS depois do glicocorticoide, não antes"); o que sai é o par simétrico usado como fecho de
   parágrafo ou como título.
2. **Título retórico.** "o que X e o que não X", "o que a evidência mostra", "o que isto muda", "afinal, …?",
   "a leitura correta", "o ponto é", "a chave está em". Título descreve o conteúdo: não pergunta, não promete
   revelação.
3. **Enchimento.** "vale lembrar/notar/registrar", "é importante destacar", "em última análise", "em suma",
   "desempenha um papel fundamental", "crucial", "robusto", "poderoso", "transformador", "panorama", "cenário
   atual", "jornada", "mergulho", "navegar por", "insight", "desvendar", "não por acaso", "o que realmente
   importa", "num mundo em que".

**O pente:** `node scripts/pente-ia.js <arquivo>`. Varre as três famílias e imprime cada trecho com o contexto; em
JSON varre todas as strings. Código 1 se achar algo. É peneira, não veredito.

## 🧹 O PENTE RODADO NOS RESUMOS (04/12/2026)

272 capítulos varridos (o acervo tem **273**, não ~100 como eu supunha). **252 limpos.** Depois de calibrar o pente
duas vezes na própria base, sobraram **28 trechos em 20 capítulos**; corrigi **22 trocas em 17 capítulos** e deixei
três de propósito, porque o pente errou:

- **Bases Laboratoriais** (2×): "a fração livre permanece **a leitura correta**" — "leitura" aqui é a do exame.
- **ESSENCI 2025**: "o que importa é a **diferença entre grupos**, não o número absoluto" — é a observação
  metodológica, e está certa.
- **Carcinoma medular**: "cuidados paliativos têm **papel central** desde o diagnóstico" — é como a LATS 2026 põe.

Quase tudo foi **corte**: `— o desfecho que realmente importa`, `É o achado que define em quem vale a pena`,
`O que se sabe e o que não se sabe:`, `Vale lembrar que`, `crucial` em "Diferencial crucial". Os títulos passaram a
nomear o conteúdo: `## Panorama` → `## Epidemiologia`; `## Fisiopatologia em resumo` → `## Fisiopatologia`;
`## Mecanismo, em uma frase` → `## Mecanismo`; `## Desenho — o detalhe que define o estudo` → `## Desenho`;
`## O desdobramento que importa` → `## O seguimento observacional (EDIC)`; `## Por que a fratura de quadril é o
desfecho que conta` → `## A fratura de quadril`; `## ⚠️ A lacuna que define este fármaco` → `## ⚠️ O estudo de
desfecho cardiovascular (LIGHT)`.

De quebra, o FIT tinha **"justamente"**, palavra vetada pelo professor desde sempre, que nenhuma varredura anterior
pegou. Vale somar as palavras vetadas ao pente numa próxima passada.

Gravação: backup `main-antes-pente-resumos-2026-12-04`, uma transação, um `update` por campo com guarda pelo md5 do
texto atual e pelo `tema`; **19 campos, 19 conferências true**, resto do payload idêntico, 347 diretrizes.

**O que foi trocado no capítulo de apoplexia (04/12):** o título da seção 7 virou "Pontos de corte propostos e
limitações do escore"; "O PAS orienta; não decide" virou "O PAS não decide a conduta sozinho"; "mais do que o
déficit visual, é ela que determina" perdeu a comparação; "Cirurgia ou conduta conservadora: o que a evidência
mostra" virou "…: a evidência disponível"; "O limite dessa literatura" virou "Limitações dessa literatura"; "A
leitura correta não é que a cirurgia não funciona, e sim que…" foi reescrito; mais um flashcard com o mesmo vício.

## 💸 SÓ O LIMITE SEMANAL DO CLAUDE CODE, NUNCA A API COBRADA À PARTE (30/11/2026)

Professor: *"nunca utilizar execução de API sendo cobrada à parte aqui no Claude Code. Todos os comandos que forem dados é
para usar única e exclusivamente os limites semanais."* Todo trabalho pedido por ele é feito pelo Claude Code (conversa,
subagentes, tarefas agendadas). Não criar nem estender automação do servidor que chame api.anthropic.com. Exceção
decidida por ele em 30/11: as ferramentas que o aluno usa na hora (Chat IA, Resumidor etc., api/ai.js) continuam na API.
Ver cofre/Decisões.md (30/11/2026).

**A geração de questões da Questão do Dia também entra no limite semanal (04/12/2026).** Professor, depois de eu
avisar que "Gerar lote com IA" cria questões novas e gastaria API: *"Deixa essa geração de questões no limite semanal
também. Nada de usar a API."* Ou seja, **questão nova da Questão do Dia se escreve aqui**, pelo Claude Code, com
redator e revisor independente, e se grava pelo conector do Supabase com backup, guarda e md5 — como os outros lotes.
Os dois botões do painel que ainda chamam `aiRequest` (api/ai.js, API cobrada) são:
- **"Gerar lote com IA"** → aba Gerar em lote, botão `ig-lote-gen` (index.html ~:26777);
- **"Gerar 1 com IA"** → aba Nova questão, botão `ig-gen` (index.html ~:27402).

Não são a exceção do aluno: quem aperta é o professor, no painel. Enquanto ele não decidir tirá-los, **não usá-los**.
A busca de figura (Open-i, NLM) e a arte da story não são API cobrada e seguem como estão.

## 🔁 METRICOOL: SINCRONIA COM A CONVERSA DO INSTAGRAM (COWORK) PELO ARQUIVO NO DRIVE (23/11/2026)

Professor, 22/11 à noite: "Combinado com a conversa do Instagram (Cowork): vamos nos comunicar por um arquivo no
Google Drive", sem ele repassar recados. Vale para TODA sessão que mexer no Metricool:
- **Arquivo:** Google Docs **"SYNC Metricool endodirect"**, na pasta "Endodirect – Instagram" do Drive do professor
  (o professor citou o .md "SYNC_Metricool_endodirect.md", mas na mesma noite a conversa do Instagram o trocou por
  esse Google Docs e mandou o .md para a lixeira). Ache pelo nome (Google Drive, search_files). O id não fica aqui
  (repositório público); está no texto da tarefa diária.
- **Regra 1:** ANTES de agendar, alterar ou excluir qualquer coisa no Metricool (inclusive na tarefa diária das 08h17,
  antes de agendar a Questão do Dia), ler esse arquivo e rodar getScheduledPosts.
- **Regra 2:** DEPOIS de qualquer mudança no Metricool, acrescentar uma linha no REGISTRO do arquivo (mais recente em
  cima): data/hora, "Claude Code", o que fez, id e uuid. O resto do arquivo fica como está.
- **Regra 3:** o Claude Code cuida SÓ do story da Questão do Dia às 18h. Nunca agendar nada às 9h, 13h e 19h05, nem
  no feed (carrosséis, Reels): isso é do Cowork.
- **Regra 4:** para pedir algo à conversa do Instagram, escrever no REGISTRO uma linha começando com
  "PEDIDO PARA O COWORK:".
- Substitui o "resumo em Markdown para o professor colar na outra conversa" (regra de 22/11), que só vale se o
  arquivo não puder ser usado.
- **Como escrever no REGISTRO:** o conector do Google Drive daqui só lê (não altera o conteúdo de arquivo que já
  existe); quem escreve é o conector do **Google Docs**. Passos: `read_doc` (o JSON é grande e vem salvo em arquivo);
  achar o primeiro parágrafo não vazio depois do que contém "REGISTRO (mais recente em cima)"; `update_doc` com
  `insertText` nesse `startIndex`, texto `"- DD/MM/AAAA HHhMM — Claude Code — <o que fez> (id ..., uuid ...)\n"` e
  `writeControl.requiredRevisionId` (a outra conversa pode estar escrevendo ao mesmo tempo). O comando python pronto
  está no texto da tarefa diária.
- **Tarefa diária (08h17):** lê o Docs e roda getScheduledPosts antes de agendar; registra depois. Conectores:
  Metricool, Supabase, Google Drive e Google Docs (os dois do Google o professor incluiu pelo claude.ai na noite de
  22/11). Lição: uma sessão daqui NÃO consegue acrescentar conectores a uma tarefa agendada (o parâmetro não existe
  para a organização, e uma tarefa criada daqui sai sem nenhum conector); isso se faz pelo claude.ai. A tentativa
  deixou uma tarefa desativada "(desativada: criada sem conectores)", que pode ser apagada.
- Na noite de 22/11 criei por engano um segundo Docs ("SYNC_Metricool_endodirect", com sublinhado) no mesmo minuto
  em que a outra conversa criou o dela; o meu foi para a lixeira e as linhas foram para o dela.

## 💳 VERCEL NO PLANO PRO DESDE 22/11/2026

Em 21/11 a Vercel avisou: o time gratuito (Hobby) tinha usado **90% das 4 h de Fluid Active CPU** do mês; passando
de 100%, o projeto seria **pausado** (site, app, crons). O professor fez o upgrade para o **Pro** (US$ 20/mês, com
US$ 20 de crédito de uso; o painel mostra teto de gasto extra de US$ 200 em Spend Management).
O que muda na prática:
- As travas que vinham do Hobby deixam de ser limite da Vercel: 12 funções em `api/`, cron no máximo 1×/dia,
  `maxDuration` cortado em 60 s (o `vercel.json` pede 120 s para `api/ai.js` e `refresh-radar`, e agora vale) e
  log de execução de só 1 hora (Pro guarda 1 dia).
- **As guardas do CI continuam** (`test-aula-ao-vivo.js` conta 12 funções; `test-radar-cadencia.js` reprova cron
  sub-diário). Só subir o teto delas quando houver uma necessidade real, e anotar aqui.
- Uso acima do crédito é cobrado: antes de algo que rode muito (cron frequente, função pesada), medir o custo.
  O painel de observabilidade da API ainda respondia 404 logo após a troca de plano.


## 🚀 DEPOIS DO MERGE: ESPERAR O DEPLOY DE PRODUÇÃO ANTES DE REALINHAR A BRANCH (2026-11-16)

Em 16/11 (PR #1055) a branch de trabalho foi realinhada ao `main` segundos depois do merge, no mesmo
commit. A Vercel criou um único deployment para aquele SHA, e ele saiu como **prévia da branch**: o site
de produção ficou na versão anterior (sw v409 em vez de v410). Regra: depois do merge, esperar o `sw.js`
de produção mostrar a versão nova (ou o deployment de produção aparecer) e só então dar o
`checkout -B … origin/main` + `push --force-with-lease`. Se acontecer de novo, um commit novo no `main`
(PR pequeno) dispara o deploy de produção.

## 🌐 REDE DO AMBIENTE: FONTES MÉDICAS LIBERADAS (2026-11-13)

**16/11/2026:** liberados também glp1regainrisk.com e www.glp1regainrisk.com (calculadora de reganho da Mayo,
embutida no painel do professor), com aprovação do professor no pedido de rede.

Com aprovação do professor (pedido de rede pelo `update_environment`), o ambiente Default passou a abrir
www.fda.gov, www.accessdata.fda.gov (Drugs@FDA e bulas em PDF), pmc.ncbi.nlm.nih.gov, www.ncbi.nlm.nih.gov,
europepmc.org, www.ebi.ac.uk (API do Europe PMC), diabetesjournals.org, academic.oup.com, link.springer.com,
www.nature.com e diretriz.diabetes.org.br. Na prática: FDA e PMC funcionam; diabetesjournals, OUP, Springer e Nature
respondem com desafio Cloudflare ou login (o texto só vem pelo PMC quando é aberto). nejm.org, thelancet.com,
jamanetwork.com, sagepub (Thyroid) e sites de empresas seguem fechados: usar o resumo do PubMed.

## 📚 CAPÍTULO × DIRETRIZ: QUANDO O RESUMO SEGUE A DIRETRIZ (2026-10-31)

Regra do professor, sobre as divergências entre os capítulos dos Resumos e as Diretrizes:
*"se a diretriz for inferior a 2025, pode deixar essa discrepância em relação ao resumo. Porém,
se a diretriz for de 2025, mas sobretudo 2026, atualizar o resumo baseado nas referências, nas
informações das diretrizes"*. Ou seja:
- **diretriz de 2025 ou 2026:** o capítulo passa a seguir a diretriz;
- **diretriz anterior a 2025:** a divergência fica; o capítulo pode estar mais atualizado que ela.

**Evidência mais nova vence a diretriz no capítulo.** Exemplo, no feocromocitoma (cap. 92): a JES
2025 não diz que < 10 UH exclui. O professor mandou deixar a Diretriz como o documento e pôr no
capítulo que densidade < 10 UH praticamente exclui. Base: Canu et al., JCEM 2019, e Buitenwerf
et al., EJE 2018.

## 🇧🇷 TUDO EM PORTUGUÊS COM O PROFESSOR (2026-10-17)

O professor, em 17/10: *"está tudo em inglês"*. As linhas curtas de andamento e uma
resposta inteira tinham saído em inglês. **Toda mensagem ao professor é em português:**
resposta final, linha de andamento durante o trabalho, legenda de arquivo e pergunta.

## 🖥️ CARTÃO DE CONFIRMAÇÃO DO SUPABASE SÓ APARECE NO COMPUTADOR (2026-11-12)

O conector do Supabase pede confirmação do professor para comandos destrutivos (DROP). O cartão
não aparece no app do celular, e o limite de espera é fixo (230 s, não configurável daqui): duas
tentativas expiraram em 12/11. Com a conversa aberta no computador (claude.ai ou app), passou na
hora. Antes de pedir um DROP, perguntar se o professor está no computador; se não estiver, deixar
para depois (a função temporária fica fechada e vence sozinha) ou passar a linha de SQL para ele
rodar no SQL Editor do Supabase.

## ⏸️ LIMITES ATUAIS (2026-11-12): 80% DA SEMANA, 90% DA JANELA DE 5 H

Professor, em 12/11/2026: *"80% do limite semanal e 90% do limite de 5 horas"*. Em trabalho longo
com agentes, parar ao atingir qualquer um dos dois. O percentual não chega à sessão: valem o
aviso do professor (painel de uso), o estado `rejected` no `get_session` e a mensagem de limite de
um agente. Parar = não lançar agente novo, gravar o que já foi revisado, registrar o que falta e
agendar a retomada para depois da renovação.

**Ritmo reduzido em vez de parada total (28/11/2026).** Professor: *"Dá só uma reduzida no ritmo... quando redefinir...
aí você retoma com força máxima"* e, sobre o banco de questões (Neuro e depois Adrenal): *"se por acaso atingirmos um
limite de 90% do limite de 5 horas... fazer o mesmo esquema de reduzir as atividades até reiniciar, zerar o limite das
5 horas"*. Na prática: perto de 90%, não lançar agente novo e interromper os que acabaram de começar; os que já estão
adiantados terminam; eu só confiro o que chega. `send_later` para 2 min depois da renovação, retomando com tudo.

**Ajuste do mesmo dia (28/11/2026, 23h45):** *"Ao invés de trabalharmos com 90% do limite de 5 horas, se ajuste para
trabalhar de forma que dê tempo e até sobre no limite de 5 horas para essa tarefa que estamos fazendo."* Para o banco de
questões (Neuro → Adrenal): planejar o trabalho para caber na janela com folga, em vez de correr até perto de 90%. No
máximo 3 agentes ao mesmo tempo; gravação, deduplicação e testes feitos por mim, sem agente; antes de cada leva de
agentes, estimar o custo (~350 mil tokens por redator ou revisor) contra o que resta da janela (ledger acima).

**Controle aproximado (12/11, o professor perguntou por que eu "sempre consegui fazer esse controle"):**
nunca vi o percentual; o controle sempre foi aproximação (teto de tokens + mensagem de limite) e já
errou (17/10). Agora: ledger dos tokens dos agentes por janela de 5 h (a janela renova no `resetsAt`
do `get_session`); nos registros a janela caiu entre ~7 e ~12 milhões de tokens totais; ao passar de
~6 milhões na janela, não lançar agente novo até a renovação (`send_later` para logo depois), salvo
"pode seguir" do professor olhando o painel. Semana: sem medida; vale o aviso dele. Primeira
aplicação: 12/11, janela até 01h10 BRT com ~6 M gastos; retomada agendada para 01h15.

## ⏸️ LIMITE DE USO: PAUSAR EM 90% E RETOMAR NO HORÁRIO DA RENOVAÇÃO (2026-10-06; 90% desde 2026-10-16)

**Regra em vigor (16/10/2026).** Pedido do professor: *"Programe sempre para
quando obter 90% do uso, suspender temporariamente e retomar quando reiniciar o
limite."* Substitui o teto de 95% de 06/10.

**O sinal que existe.** `get_session` (MCP claude-code-remote, sem argumento)
devolve `external_metadata.rate_limit_info` = `{status: allowed | allowed_warning |
rejected, rateLimitType: five_hour | seven_day | …, resetsAt: <epoch em segundos>,
utilization?: 0 a 1}`. O cliente do Claude Code lê da API o uso de cada janela
(cabeçalhos `anthropic-ratelimit-unified-5h/7d-utilization`) e o schema da linha de
status expõe `rate_limits.five_hour/seven_day.used_percentage`, mas nesta sessão
remota (stream-json, sem terminal) o percentual não chega até mim: em 16/10 o
`get_session` trouxe só estado, tipo e renovação. `allowed_warning` é o aviso de
"perto do limite" do próprio servidor, com limiar dele (pode ser abaixo de 90%).

**Procedimento:**
1. Consultar `get_session` antes de lançar agentes e sempre que um agente termina.
2. Pausar quando `utilization` vier e for ≥ 0,90, quando o estado for `rejected` ou
   quando o professor informar 90% no painel de uso: não lançar agente novo; parar os
   que rodam (`TaskStop`; o que eles gravaram em arquivo fica); commitar o que existe;
   agendar `send_later` para `resetsAt` + 5 minutos com a lista do que falta.
   ⚠️ **`allowed_warning` sozinho não pausa** (desde 17/10; ver o alarme falso abaixo).
3. Na retomada, consultar `get_session` de novo. Com `allowed`, relançar primeiro
   um agente sentinela (regra 10 abaixo) e, quando ele terminar, os demais, com
   `effort: 'high'` (regra 13). Sem `allowed`, reagendar e avisar o professor.
4. Agente derrubado pela mensagem de limite ("resets HH (UTC)"): mesma retomada,
   no horário da mensagem + 5 minutos.

**Primeira aplicação (16/10, 14h40 UTC):** janela semanal em `allowed_warning`,
renovação às 20h00 UTC. Os 7 agentes das figuras dos Resumos foram parados com 39
de 115 especificações prontas (as de 072, 095 e 217 estavam em edição e voltam
para conferência); retomada agendada para 20h05 UTC.

**Alarme falso (17/10, 18h47 UTC).** O `get_session` trouxe `allowed_warning` na
janela semanal (`seven_day`, renovação em 23/10), e parei a migração SOP → SOMP antes de
gravar. O painel de uso do professor mostrava outra coisa: semana em **26%** e sessão de
5 h em 83%, com renovação em 59 minutos. O professor: *"Não precisa pausar a migração
(...), pois o uso do limite semanal ainda está muito baixo, de apenas 26%. Pode
continuar."* O limiar do aviso do servidor fica bem abaixo de 90%, e por isso o aviso
deixou de ser gatilho (passo 2). Como o percentual não chega até mim:
- o trabalho segue em passos atômicos (instrução única no banco, PR inteiro);
- perto da renovação da janela de 5 h, fica agendado um `send_later` para logo depois
  dela, que retoma o trabalho se o corte vier.

### Histórico: a regra de 95% (06/10)


Pedido do professor: *"Programar pausa quando tiver em 95% da sessão e retornar
ao reiniciar após o horário estabelecido."* Contexto: a auditoria do acervo
(28 leitores + céticos) caiu no limite de uso da conta ("You've hit your
session limit · resets 11pm (UTC)") com 64 agentes perdidos de uma vez; só os
7 que já tinham terminado ficaram no cache.

**O que vale a partir de agora, em todo trabalho longo com workflow:**

1. **Teto de consumo no próprio script.** Antes de lançar cada agente, o
   script confere o consumo contra um teto (`args.teto`). Passado o teto,
   nenhum agente novo é lançado; os itens restantes ficam para a retomada. Não
   existe medidor de "95%" exposto à sessão, e o teto é a aproximação.
   ⚠️ **A unidade é token de SAÍDA.** `budget.spent()` soma os tokens de saída
   do turno, de todos os workflows juntos, e não os tokens totais que as
   notificações mostram. Medido em 06/10: a janela de 5 h caiu com cerca de
   1,1 milhão de tokens de saída, quando os agentes somavam 6,85 milhões de
   tokens totais. O teto de 2,4 milhões, calibrado na unidade errada, nunca
   disparou.
   ⚠️ **Mas nem em tokens de saída o contador acompanha a janela.** Na janela
   seguinte, o teto de 950 mil adiou as conferências às 16h00 UTC com a janela
   ainda aberta: o run já somava 2,6 milhões sem mensagem de limite, e a
   janela só caiu com cerca de 12,6 milhões de tokens totais. A janela das
   10h20 tinha caído antes porque o modelo anterior já a gastara em parte. O
   contador não mede a janela, e nenhum valor fixo de teto vale para todas.
   **Regra prática:** teto alto (6 milhões de saída) apenas como trava de
   segurança, agentes pequenos (regras 8 e 9) e a mensagem de limite como o
   sinal de pausa. A retomada fica agendada para 3 minutos depois do horário
   que a mensagem informa (regra 2). Com agentes pequenos, um corte perde
   pouco: às 16h12 UTC caíram 36 céticos de um item cada, e a retomada das
   20h23 os refez em 30 minutos.
2. **Retomada no horário da renovação.** Quando o limite interrompe (ou o teto
   para o run), agendar um lembrete (`send_later`) para 3 minutos depois do
   horário informado na mensagem de limite, com a instrução de retomar o mesmo
   run (`Workflow({scriptPath, resumeFromRunId})`): os agentes concluídos vêm
   do cache, só o que faltou roda.
3. **Nunca relançar do zero** um workflow interrompido: perde o cache.
4. ⚠️ **`budget.spent()` não mede a janela de 5 h: ele acumula o turno.**
   Duas medidas de 06/10 se contradisseram. Um relançamento nasceu com o
   contador em zero e caiu no limite em 10 minutos, com 102 agentes perdidos.
   Outro, já com a janela renovada, nasceu com 2,6 milhões e barrou todos os
   leitores em 118 ms. O valor depende de quando o turno começou, não da
   janela. Por isso o script acumula o consumo em passos desde o início do
   run: a cada conferência soma a diferença para a leitura anterior e, se o
   contador tiver voltado a zero num turno novo, soma a leitura inteira. O
   total entra no teto junto com `args.jaGasto`, quando a mesma janela já foi
   gasta em parte. E **parar um run que está indo
   bem para "proteger" o restante custa mais do que deixá-lo cair**.
5. **Há dois limites, com mensagens diferentes.** O da janela ("You've hit
   your session limit · resets 9am (UTC)") traz o horário da renovação, e vale
   a regra 2. O do modelo ("You've reached your … limit. Switch to another
   model") não traz horário: em 06/10 ele derrubou 108 agentes de uma vez, e o
   professor trocou o modelo da sessão para seguir. Nesse caso, avisar o
   professor do que ficou feito e do que falta, em vez de agendar retomada.
6. **Troca de modelo no meio do trabalho: run novo, não retomada.** Não há
   como confirmar que o cache do run sobrevive à troca. Em 06/10 a etapa 1 da
   auditoria foi salva a partir do resultado devolvido pelo workflow, os
   achados a conferir foram para arquivos no scratchpad (um por item) e a
   etapa final rodou como run novo que lê esses arquivos. Nada dependeu do
   cache.
7. **Neste ambiente, cada workflow roda só 2 agentes por vez** (4 CPUs). Para
   escalar, dividir o trabalho em runs paralelos com partes disjuntas: em 06/10
   foram 7 runs e 14 agentes simultâneos. O teto continua valendo para o
   consumo somado, porque o contador é compartilhado entre os runs.
8. **Agente de leitura com 2 a 3 itens, não 7.** Um corte por limite derruba
   o agente inteiro: em 06/10 seis leitores de 5 a 7 capítulos caíram depois
   de 17 minutos de trabalho, sem deixar nada no cache.
9. **Ao retomar um run com prompts alterados**, os agentes já concluídos
   precisam manter o texto original para voltar do cache. O script recebe a
   lista desses rótulos (`args.feitos`) e só acrescenta a orientação nova aos
   demais. ⚠️ **Nas retomadas seguintes, os args não mudam mais:** quem rodou
   depois da primeira retomada já rodou com a orientação nova, e incluí-lo em
   `feitos` mudaria o texto e perderia o cache. Só o teto pode subir.
10. **Há um terceiro limite, o semanal** ("You've hit your weekly limit ·
   resets Oct 9, 8pm (UTC)"), e ele para tudo por dias, não por horas. Em
   07/10 às 06h27 a retomada das correções do acervo caiu nele depois de 2
   minutos, e o trabalho só voltou em 09/10 às 21h40, quando o professor
   mandou *"voltar aos trabalhos"*. ⚠️ **Retomada em limite não renovado custa
   caro:** cada um dos 8 runs gastou ~140 mil tokens só para 19 agentes
   nascerem e morrerem na mensagem de limite (≈1,2 milhão no total, sem nada
   feito). Regra: ao retomar depois de um limite, lançar **um run só, como
   sentinela**, esperar o primeiro agente dele terminar e só então lançar os
   demais. Se o sentinela cair, a janela não renovou: reagendar e avisar o
   professor.
11. **`update` e `delete` pelo MCP do Supabase travam quando partem de um
   subagente** (60 s esperando uma confirmação que nunca chega); do laço
   principal, `update` passa e `delete` continua travando. O `insert … on
   conflict do update` passa dos dois lugares. Por isso, em 07/10, o revisor
   deixou de gravar a decisão (sete tentativas expiradas no item 90) e passou
   a devolvê-la no resultado; a coordenação grava as decisões em lote, de uma
   vez, do laço principal. Linha de teste a descartar vira `status =
   'rejeitado'`, nunca `delete`.
12. **Edição feita direto no banco nunca mexe em `fonte`, `tema` ou `sub`.** Os
   três formam a chave que o painel do professor usa para mesclar gravações
   concorrentes (`GLOBAL_MERGE_KEYS.diretrizes`), e `mergeConcurrent` parte do
   estado local: chave nova vinda do servidor é ACRESCENTADA, e chave local
   que sumiu do servidor não é removida. Um painel aberto desde antes da
   edição salvaria o item antigo (com o texto velho) ao lado do novo. Quem
   troca a fonte de um item é o professor, pelo painel; a edição no banco
   corrige o texto e, no máximo, o `ano`, que não entra na chave.
   **Exceção, só com autorização expressa do professor** (usada em 10/10,
   depois do "Pode corrigir", para as fontes de 15, 84, 96, 98 e 168–172):
   backup completo antes; tabela de registro com a chave antiga e a nova
   (`endodirect_correcoes_fontes`); aviso ao professor para recarregar o
   painel antes de salvar; e conferência de duplicatas de chave no dia
   seguinte, por rotina agendada.
13. **O que rende a janela é o esforço e o modelo, não o paralelismo.**
   Medido nas correções do acervo: em 09/10, 8 runs com 18 agentes
   simultâneos, no modelo da sessão de então e com o esforço herdado (máximo),
   gastaram a janela de 5 h em ~10 minutos (~3,8 milhões de tokens dos
   agentes) e perderam todos os revisores que estavam no meio do trabalho. Em
   10/10, com `effort: 'high'` nos agentes (`opts.effort` do `agent()`), o
   modelo da sessão e 4 runs com 8 agentes, 199 agentes (48 editores e 151
   revisores) terminaram em 35 minutos (~18,5 milhões de tokens) sem cair.
   Regras: (a) workflow longo usa `effort: 'high'` nos agentes, salvo pedido
   do professor; (b) paralelismo moderado (4 runs), porque o paralelismo não
   aumenta o que a janela comporta, só o que se perde no corte; (c) quando o
   segundo estágio depende do primeiro (editor → revisor), o run novo pula o
   que já está pronto em vez de retomar o run antigo: os resultados dos
   agentes concluídos ficam no `journal.jsonl` de cada run e são lidos de lá.
14. **Registrar a lista de itens de cada run LENDO o arquivo de args, nunca
   redigitando.** Em 10/10 lancei o R1 com uma lista digitada à mão que não
   era a partição calculada; o erro só não custou nada porque a lista
   digitada era válida, e as outras partes foram recalculadas sobre o que
   sobrou. O args vai para o `Workflow` copiado do arquivo, e o arquivo é
   conferido contra o que foi lançado antes de lançar os demais.

## 🧨 TESTE ASSÍNCRONO QUE PARA NO MEIO SAI COM CÓDIGO 0 (2026-10-12)

Na separação das questões do `member_content`, a mutação que tirava a guarda de carga
em voo **passou** no `test-banco-nao-fica-mudo.js`. O teste não estava cego: sem a
guarda, uma das cargas do caso ficou esperando uma resposta que o servidor falso nunca
deu, a promessa ficou pendente, o laço de eventos do Node esvaziou e o processo saiu
**com código 0, no meio do teste, sem imprimir nada** — nem "ok", nem falha. O
`ci-validate` e o executor de mutações só olham o código de saída.

**Regra:** teste com `(async () => { … })()` registra `process.on('exit')` com uma
bandeira `terminou`, ligada só depois da última asserção; saída com 0 antes dela
reprova ("o teste parou no meio"). E o caso de teste solta todas as respostas
pendentes, para a regressão aparecer como asserção com mensagem, não só como parada.
Os testes antigos com `await` e sem essa guarda estão listados em [[Pendências]].

## 🧨 NO LOG DE BORDA, O PRÉ-VOO (OPTIONS) NÃO É CHAMADA (2026-10-12)

Na conferência pós-deploy das questões em páginas, contei as linhas do log de borda
por rota e vi, no primeiro boot de cada aparelho, "duas cargas simultâneas" com 20 a
70 ms de diferença. Não existiam: cada RPC do navegador gera **duas** linhas com a
mesma rota — o pré-voo de CORS (`OPTIONS`) e o pedido (`POST`). **Regra:** ao contar
chamadas em `edge_logs`, filtrar `log_attributes['request.method'] = 'POST'` (ou
`GET` para tabelas). E, antes de concluir sobre um padrão, reconstruir uma sequência
inteira de um navegador (`cityHash64` do IP com o user-agent, sem expor nenhum dos
dois) — foi essa reconstrução que mostrou o defeito de verdade (o aparelho novo
derrubado no próprio login, ver [[Decisões]] 2026-10-12).

⚠️ **E o log de borda não é completo.** Em 13/10, na mesma janela, o
`pg_stat_statements` contou 70 páginas e 18 cargas de conteúdo vindas do PostgREST;
o `edge_logs` tinha 62 e 14 — todas com uma tentativa no gateway, então não eram
repetições: o log perdeu de 11% a 22% das entradas. Por isso apareciam cargas de
"3 páginas" ou sem a chamada de conteúdo. **Para totais, usar o
`pg_stat_statements`** (filtrando o texto gerado pelo PostgREST, `ilike '%pgrst%'`, e
anotando o `stats_reset`); o log de borda serve para ordem e padrão, nunca para
afirmar que uma carga veio incompleta.

## 🧨 FUNÇÃO REESCRITA A PARTIR DE CÓPIA VELHA PERDE O QUE VEIO ANTES (2026-09-24)

Segunda ocorrência da armadilha de 07/09 (trigger reescrito sem o `aovivo_sent`),
agora com custo medido: a migração `member_content_capa_do_curso` (07/08) reescreveu
o `endodirect_member_content` inteiro a partir de um corpo anterior a 23/07 e
derrubou, em silêncio, a janela do radar (`limit 200`, 23/07) e o filtro de
`radar_hidden` (03/08). Ninguém viu por sete semanas: todo Gold passou a baixar o
radar inteiro (4,77 MB) e o botão "Carregar artigos mais antigos" nunca mais
apareceu para assinante. Só veio à tona pelo feedback de uma aluna ("as questões
não aparecem").

**Regras:**

- **Antes de `create or replace`, ler o `prosrc` em produção** — nunca partir de
  um `.sql` do repositório nem da memória. O repositório tinha seis arquivos
  citando a função e nenhum com o corpo atual.
- **Versionar o corpo COMPLETO** no `supabase/*.sql` da mudança, não um patch
  por `replace()` de trecho: o patch parcial passa se o trecho existir e não diz
  nada sobre o que sumiu ao redor.
- **Depois de aplicar, conferir as marcas das migrações anteriores** no resultado
  (`select prosrc ... ilike '%limit 200%'`, `'%radar_hidden%'`), e medir o tamanho
  da resposta com o `user_id` de uma conta real.

## 🧨 ACESSO NÃO VIAJA JUNTO COM A CARGA PESADA (2026-09-24)

O plano do aluno (`acessos`) vinha dentro da resposta de 12 MB do
`member_content`. Quando ela caía — e no celular caía — `userAcessos` ficava
vazio e o app tratava uma Gold como degustação: faixa amarela, cadeados, "0 de 0
questões, assine um pacote". A mesma tela errada aparecia por alguns segundos a
CADA abertura, até os megabytes chegarem. Regra: **o que decide o que o aluno
pode ver chega por chamada própria e minúscula, com retentativa e cache local**;
o conteúdo vem depois, e a sua falha vira aviso na tela — nunca rebaixamento de
plano. E **retentativa que existe numa RPC (Resumos, desde 05/08) tem de existir
nas irmãs**: a assimetria durou sete semanas.

## 🧨 JARGÃO DE IA NO CONTEÚDO CLÍNICO (2026-09-02)

O professor, sobre o resumo da 1ª aula de EMC: *"evite jargão de IA. Você está
sempre escrevendo com jargão. Deixe sempre conteúdo estritamente técnico e
formal."*

⚠️ **A correção é sobre um HÁBITO, não sobre uma frase.** O que ele viu na tela:
`POR QUE O TEMA IMPORTA` como título de seção, `Leitura Prática`,
`Massa Magra Não É Sinônimo De Músculo`, "a ordem importa", "a balança sozinha
não responde à pergunta", "a proteína precisa vir primeiro no prato", "o cenário
que mais custa músculo", ênfase em CAIXA ALTA no meio da frase e ⚠️ dentro do
material do aluno. Registro de blog num texto que o médico usa para decidir
conduta.

**O que vale no conteúdo da plataforma:**

- **Cabeçalho nominal**, não pergunta nem exortação: `FUNDAMENTAÇÃO`,
  `EVIDÊNCIA CLÍNICA`, `ESTRATIFICAÇÃO DE RISCO`, `CONDUTA`, `PERSPECTIVAS`.
- **Terceira pessoa, impessoal.** Nada de "você", de metáfora ("no prato", "na
  balança") ou de verbo figurado ("o fármaco consome músculo").
- **Sem intensificador vazio**: crucial, fundamental, poderoso, robusto.
- **Sem ênfase em caixa alta** no meio da frase. `CORRETA`/`INCORRETA` no
  enunciado ficam — são a convenção do banco de questões do professor.
- **Sem pictograma** em material clínico do aluno. No cofre e em comentário de
  código, seguem valendo.
- **Comentário de questão não cita letra de alternativa** — `igShuffleMCQ`
  reordena as opções e a referência vira mentira.

**Regra de processo:** todo texto que vai para a plataforma passa por
`node scripts/checa-jargao.js <arquivo>` antes de publicar. O leitor está
guardado por `scripts/test-jargao.js`, que exige que ele pegue os nove trechos
reais publicados errados e não acuse nove trechos de prosa clínica legítima.

## 🧨 CÓDIGO ESCRITO NÃO É CÓDIGO ALCANÇÁVEL (2026-09-02)

A tela de **Catálogo de cursos** do painel — nome, preço, pacote, ordem, o
interruptor **Ativo** e a capa de cada curso — foi escrita inteira: render,
salvamento, validador de URL, até uma guarda para o caso de a coluna `capa` não
existir no banco. E **nunca teve um botão que a abrisse**:
`admCursoSubtab==='catalogo'` era lido em dois lugares e escrito em nenhum.

⚠️ **Não quebrava nada.** Nenhum erro, nenhum teste vermelho, nenhuma tela em
branco — só uma parte do painel que ninguém alcança. Ficou assim desde que foi
escrita, e só apareceu quando o professor precisou dela.

🧨 **E eu mandei ele clicar lá.** Escrevi "Painel → Cursos → Catálogo" numa
mensagem sem ter conferido o caminho. É a mesma regra de 31/08 — *instrução que
cita um botão tem de citar um botão que existe* —, dessa vez quebrada por mim
numa mensagem em vez de num FAQ. **A regra vale para o que eu digo, não só para
o que eu escrevo na tela.**

**Regras que ficam:**

- **Antes de mandar o professor clicar em algo, procurar o controle no fonte.**
  `grep` pelo rótulo ou pelo `data-`, não pela função que ele deveria abrir.
- **Estado lido tem de ser estado escrito.** Guardado em
  `scripts/test-telas-com-porta.js`, que varre todo `<var>Tab==='literal'` e
  exige um caminho real até ele.
- **Recorte de medida tem de parar onde a coisa acaba.** Duas mutações passaram
  cegas nesta guarda antes de a medida ser apertada: uma porque a fatia da barra
  de abas ia longe demais, outra porque a busca do valor varria o arquivo
  inteiro em vez da função que monta os botões.

## 🧨 BIBLIOTECA CARREGADA NÃO É BIBLIOTECA LIGADA (2026-09-01)

O `hls.js` estava no `<head>` do `index.html` desde sempre. A landing usava. A
aula ao vivo usava. E **o player da videoaula gravada não** — mandava o `.m3u8`
do Bunny direto para o `src` de um `<video>`, que **nenhum navegador além do
Safari reproduz**. Foram **104 das 106 aulas** sem tocar em Chrome, Edge,
Firefox e Android, por meses.

⚠️ **O que fez isto durar não foi a falta da biblioteca — foi o silêncio.** Um
`<video>` com fonte que ele não entende fica preto e **não avisa nada**: nem
erro no console do aluno, nem mensagem na tela, nem teste vermelho. Dois alunos
escreveram para o suporte em 07/08 ("vídeo da aula não abre") e o relato ficou
sem diagnóstico porque **do meu lado o sintoma não existe**: quem revisa em
Safari/iPhone vê a aula tocar.

**Regras que ficam:**

- **Estar no `<head>` não é estar em uso.** Antes de assumir que um recurso
  compartilhado (biblioteca, helper, polyfill) cobre uma tela nova, procurar
  **quem o chama** — `grep` pelo nome, não pelo `<script src>`.
- **Fonte de mídia é capacidade do navegador, não da página.** `.m3u8`, `.webm`,
  `.avif`: conferir com `canPlayType`/`canPlayType`-equivalente **num Chromium
  de verdade**, não pelo que funciona na máquina de quem escreve. Aqui,
  `canPlayType('application/vnd.apple.mpegurl')` devolve `''`.
- **Todo caminho que pode desistir tem de FALAR.** `montarAulaHls` tenta o
  nativo, tenta o `hls.js`, **espera 10 s** por ele (é `defer` de CDN) e, se
  desistir, escreve na tela com botão de recarregar. Guarda em
  `scripts/test-aula-capitulos.js`, que falha se a mensagem sumir.
- **Relato de aluno é medição.** Os dois feedbacks de 07/08 descreviam o defeito
  com precisão e ficaram parados. Quando o suporte disser "não abre", reproduzir
  **no navegador do aluno**, não no meu.

## 🧨 TEXTO DE VITRINE ENVELHECE JUNTO COM O PRODUTO (2026-08-31)

Três vezes no MESMO DIA um texto que descreve a plataforma sobreviveu à mudança
que ele descrevia:

1. o **banner da degustação** anunciava "flashcards, mapas mentais, 50 questões
   e mural" horas depois de os podcasts entrarem no pacote;
2. o **FAQ dos planos** dizia que o Gold "acrescenta a Prescrição Comentada"
   depois de ela passar para o Standard — e não mencionava o Programa de EMC,
   acrescentado na hora anterior;
3. a **landing** anunciava um card "Questões por IA" e o FAQ mandava clicar num
   botão "Gerar questões", um dia depois de o recurso sair do painel do aluno.

⚠️ **É um defeito que não quebra nada.** Nenhum teste falha, nenhuma tela some:
só o anúncio deixa de corresponder ao produto. Por isso passa. E o custo cai
inteiro sobre quem menos conhece a plataforma — o visitante decide por uma
promessa que não se cumpre, e o aluno procura um botão que não existe e conclui
que está quebrado.

**Regras que ficam:**

- **Toda remoção de recurso tem uma segunda metade**: procurar onde ele é
  ANUNCIADO. Código e vitrine saem juntos.
- **Instrução que cita um botão tem de citar um botão que existe.** Guardado em
  `scripts/test-vitrine-nao-mente.js`, que extrai todo `clique em "X"` da
  landing e do FAQ e exige que `X` exista como texto de controle no app.
- **A mesma informação em lista e em prosa diverge.** Os planos estavam em
  QUATRO lugares (card do Standard, card do Gold, `ENDO_TIERS` e a prosa do
  FAQ) — e ainda havia um quinto que decide de verdade, o `PANEL_MIN_TIER`.
  Card promete; portão entrega. Os cinco são cobrados juntos.
- ⚠️ **A guarda tem de saber se está guardando.** A varredura de rótulos exige
  achar pelo menos uma instrução: se a redação mudar e o padrão parar de casar,
  o teste passaria para sempre sem medir nada.

## 🔢 CONTAR DIZ QUE SUMIU, NÃO O QUÊ (2026-08-30)

O harness A/B reprovou a remoção da geração por IA com *"4 botões a menos no
branch"*. Estava certo em apitar e inútil no que disse: a mudança removia 4
botões **de propósito**. Contagem sozinha só deixa duas saídas, ambas ruins —
desligar a guarda ou aprender a ignorá-la.

O harness passou a comparar os **rótulos**, e a diferença virou legível:

    botoes que sumiram no branch: ["🤖 Geradas por IA","Múltipla escolha",
                                   "Discursiva","▶ Gerar questões", …]

E remoção intencional agora **se declara**: `REMOCOES_ESPERADAS="rótulo|rótulo"`.
Declarar é barato; sumir sem querer é o apagão. ⚠️ E a declaração que **não
corresponde a nada** também reprova — declaração velha, carregada de uma rodada
para a outra, esconderia justamente a próxima perda de vista.

Regra geral: **guarda que só sabe contar obriga a escolher entre desligá-la e
ignorá-la.** Faça-a nomear o que mudou, e deixe a exceção ser declarada, não
silenciada.

## 🧨 PARÁFRASE LENTA DEVOLVE A FRASE DO AUTOR (2026-08-29)

Assimilei uma apostila cujo autor escreve, no rodapé de todas as páginas, "NÃO
AUTORIZO A REPLICAÇÃO DESTE MATERIAL". As citações já viajavam protegidas —
offset e hash, nunca o texto. Achei que isso bastava.

Não bastava: a **`afirmacao` é redação minha e vai INTEIRA** para o
`clinical-deep-data.js`, que é versionado e servido. Varri a apostila contra o
arquivo publicado em janelas de 12 palavras e achei **seis trechos** em que a
minha paráfrase reproduzia a frase do autor. Não houve cópia deliberada — é o
efeito de reescrever devagar uma frase que já estava bem escrita: ela volta.

Regras que ficam:

- **Fato pode coincidir; a frase que o organiza, não.** Número, dose, nome de
  estudo e desenho são fatos — devem coincidir. O período é expressão.
- **Proteger a citação guarda metade.** A outra metade é a afirmação, e ela é a
  que sai publicada. Medir uma sem a outra dá falsa segurança.
- **A medida é janela de 12 palavras** com espaço normalizado. Abaixo disso pega
  coincidência inevitável do vocabulário clínico; acima, deixa passar período
  inteiro. Guarda em `scripts/test-nao-reproduz-fonte.js`.
- ⚠️ **Guarda vale onde a regra obriga.** Rodado no acervo inteiro, o teste acha
  ~556 trechos, quase todos de acesso aberto e diretrizes, onde reproduzir é
  licenciado. Reprovar tudo isso viraria ruído e o guarda seria desligado. Ele
  reprova só a fonte com **restrição declarada** (extrato com `nota_licenca`) e
  **imprime** o número das demais — dívida medida não é dívida esquecida.

## 🧨 A ASSERÇÃO PASSOU PORQUE O CENÁRIO NUNCA CHEGOU NO CÓDIGO (2026-08-26)

Ao promover a prova do lado servidor a teste permanente, reli a versão que eu
tinha rodado no dia anterior e ela **não media nada**. Eu afirmava "o bloco
profundo recuou" com `system.length < 400000`. Só que a chamada de teste mandava
um `system` **sem o sentinela `SYS_SPLIT`** — e sem sentinela o `api/ai.js`
calcula o profundo e depois o **descarta**. O `system` enviado tinha **13
caracteres**. A asserção passava por 13 < 400000, e não havia recuo nenhum
acontecendo para ser medido.

O furo não é o limiar; é o **cenário**. Uma asserção sobre um caminho que a
chamada de teste nunca percorre passa de graça, e passa **verde**, que é pior do
que falhar. Mutação também não pega: apagar o código sob teste não muda um
resultado que já vinha de outro lugar.

Duas regras que ficam:

- **Antes de afirmar sobre um efeito, provar que o efeito EXISTE no cenário.**
  Aqui virou uma asserção de controle: *sem* anexo o profundo tem de passar de
  120.000 — se não passar, a comparação seguinte não prova nada e o teste diz isso.
- **Medir por comparação, não contra número solto.** `com < sem` não tem como
  passar por acidente; `< 400000` tem. Todo limiar frouxo é um teste que espera
  para ficar cego.

## 🧨 O TESTE QUE EU ESCREVI PASSOU EM CINCO MUTAÇÕES (2026-08-25)

Escrevi um teste novo para o importador de PDF, rodei, verde. Depois mutei o
`index.html` **de verdade**, doze vezes, e **cinco mutações passaram** — o teste
estava cego justamente no que dizia vigiar. Os quatro furos, todos reaproveitáveis:

1. **`indexOf(a) < indexOf(b)` é VERDADEIRO quando `a` some.** Eu afirmava
   "o fundo branco é pintado antes do render" com `indexOf('fundo') < indexOf('render')`.
   Apagar o fundo dá `-1 < 0` → passa. **Ordem exige presença primeiro.**
2. **Texto no fonte prova que o código está ESCRITO, não que é ALCANÇADO.** Eu
   afirmava `/pdfPaginasJpeg\(pdf/`; desviar o fluxo antes da chamada deixava a
   linha escrita e o caminho morto. Afirmar o que o fluxo **devolve** pega.
3. **Proibir a grafia antiga do defeito não proíbe o defeito.** Eu proibia
   `.catch(function(){return null;})`; um `function(){return '';}` no lugar do
   handler faz o mesmo estrago com outra escrita. **Afirmar o mecanismo pela
   positiva** — "o handler GRAVA o motivo" — pega as duas.
4. **"Pelo menos N ocorrências" autoriza apagar uma.** Contando `>=3` num código
   com 4 chamadas, apagar de uma passava. A conta virou **exata e casada**:
   toda chamada à decisão carrega o motivo, `comMotivo === chamadas`.

E o quinto era meu: um mutante **mal construído**, que deixou no fonte a string
que o teste procurava. **Mutante que não remove o alvo não testa nada** — antes de
concluir "teste cego", conferir se a mutação de fato mudou o que o teste lê.

Regra que fica: **teste novo só conta depois de mutar o arquivo real**. Verde na
primeira rodada é a hipótese, não o resultado.

## 🧨 CONTAR BLOCO NÃO VÊ CONTEÚDO ENTRANDO NO BLOCO (2026-08-21)

Conferi uma mudança de renderizador contra os 227 capítulos reais medindo perda de
texto, perda de `<li>` e **contagem** de `<table>`/`<h3>`/`<hr>`. Passou limpo. E
tinha quebrado 141 capítulos: o `<h3>` estava absorvendo o parágrafo seguinte, e a
**contagem de `<h3>` não muda** quando isso acontece — 2117 antes e depois. Os
títulos continuavam lá, só que com o capítulo inteiro dentro.

Regra que fica: ao mexer em renderizador, medir **tamanho de bloco**, não só
quantidade. Um `<h3>` de 366 caracteres é um título que comeu o texto; um `<li>`
que triplica é um item que comeu o vizinho. Contagem estável com tamanho explodindo
é a assinatura de conteúdo migrando entre blocos — o defeito que a contagem esconde.

⚠️ **E ao decidir se uma linha continua a anterior, olhar as DUAS.** Eu testava só
a linha atual (`ela abre bloco?`) e esquecia a anterior (`ela FECHA na própria
linha?`). Título, `---`, figura e gráfico se fecham sozinhos e nunca absorvem.

## 🧨 RENDERIZADOR DE MARKDOWN LÊ PARÁGRAFO, NÃO LINHA (2026-08-21)

`mdToHtml` era linha a linha e começava com `trim()`. Isso apaga o recuo — o sinal
de continuação — e parte qualquer marcação que atravesse a quebra: `**negrito`
numa linha e `fechado**` na outra saem como asterisco cru, porque o `.` do JS não
atravessa `\n`. O acervo tinha 19 capítulos assim.

Regra que fica: **antes de ler blocos, desdobrar a quebra rígida.** E o sinal de
continuação, medido no acervo e não escolhido no olho, é a **pontuação**, em três
níveis de certeza: recuo → negrito aberto → frase não terminada. Linha que termina
em `.`/`:`/`;` acabou de propósito (47 pares do acervo são fatos distintos, um por
linha) e não se junta.

⚠️ **Marcador de bloco não é só o primeiro caractere.** `>` só abre citação
seguido de ESPAÇO: `>130` é glicemia maior que 130, e lê-lo como citação **comia o
sinal de maior de uma regra de dose**. Vale a mesma cautela para `-` (hífen de
palavra), `|` (tabela com célula vazia) e `*` (multiplicação).

⚠️ **Mudança em renderizador se confere contra o ACERVO INTEIRO**, medindo perda de
texto, perda de item de lista e contagem de blocos — e contra o invariante de
round-trip com o `htmlToMd`, que é como o professor salva pelo editor. Fixture
própria não teria achado nem o `>130` nem os 47 pares deliberados.

## 🧨 VERIFICADOR PRÓPRIO NUNCA PODE SER MAIS FROUXO QUE O DE VERDADE (2026-08-21)

Escrevi um construtor de extratos que conferia citação contra o texto-fonte e me deu
"✓ tudo certo" três vezes. O `verifica-extracao.js` reprovou os três extratos, e cada
rodada revelou uma régua que eu não tinha copiado:

1. **filtrei o rodapé do PDF** antes de casar a citação — o verificador lê o arquivo CRU,
   então citação que atravessa quebra de página só passa elidindo com ` […] `;
2. **juntei trechos independentes com espaço**, criando texto que não existe em lugar
   nenhum; o separador tem de ser a elisão que `lib/citacao.js` entende;
3. **ignorei a ordem** — o verificador resolve a elisão avançando um cursor, então trecho
   fora da ordem do fonte reprova;
4. **ignorei o `GAP_MAX = 400`** — elisão serve para respingo de coluna, não para costurar
   trechos distantes. Foi o que forçou **uma citação contígua por fato**, e por isso os
   três extratos saíram com **122 fatos em vez de 44**.

Regra que fica: **quando escrever verificação própria, espelhar a constante e a
normalização do verificador real, importando ou copiando com o número à vista.** Régua
própria mais generosa não acelera nada — só adia a reprovação e produz trabalho para
refazer. É a mesma lição de 06/08 (validei filtro com fixtures que eu mesmo escrevi).

## 📌 ÁREA NOVA DA BASE PROFUNDA SE REGISTRA EM DOIS MAPAS (2026-08-21)

`CANON` casa o **nome da subespecialidade**; `TERMOS` casa **o que o médico escreve**.
Registrei "Diabetes pós-transplante" só no `CANON` e as perguntas de teste continuaram
recebendo os 372k de Diabetes inteiros — porque ninguém digita o rótulo da área, digita
*"receptor de transplante renal em tacrolimo com hiperglicemia"*.

E antes de dividir, **medir se a palavra roteia**: `transplant` aparece 140× em Diabetes
contra no máximo 31 em qualquer outra área, então divide; `perioperat` está espalhado
(Neuro 35, Obesidade 27, Diabetes 25, Adrenal 11), então **não** divide. Dividir por
palavra que não discrimina rouba pergunta de outra área.

## 🧨 CAMPO QUE O AUTOR DECLARA NÃO PODE SER CARIMBADO PELO VALIDADOR (2026-08-21)

`checa.js` carimbava `dificuldade` na entrada e **apagava, na reescrita, os campos que ele
mesmo carimba**. Enquanto o lote inteiro era `avancado` isso era invisível. No lote SBD
2026, com a mistura **20% médio / 80% difícil pedida pelo professor**, o
`--reequilibrar` do gabarito **zerou os 13 `intermediario`** — sem erro, sem aviso.

É o **mesmo defeito do `lbl[d]||'M'` do `diffTag`, só que na entrada**: ausência de valor
vira padrão silencioso em vez de falha. Regra que fica:

- validador **deriva** `area`, `inst`, `ano` — pode carimbar e pode apagar;
- validador **não decide** `dificuldade` — só preenche quando o autor não declarou, e
  **nunca apaga**;
- toda vez que um campo passar de derivado para declarado, **conferir o `delete` da
  reescrita** antes de rodar qualquer passe que reescreva o arquivo.

## 📏 LOTE ANCORADO EM UM DOCUMENTO SÓ TEM TETO DE QUANTIDADE (2026-08-21)

Questões derivadas de uma única diretriz **batem no corte de dedup por construção** —
herdam o vocabulário obrigatório dela. No lote SBD 2026 a primeira redação deu **18
duplicatas internas na IC** (27 vinhetas) e **28 na doença renal**, onde *todos* os
enunciados abriam com o mesmo esqueleto.

A saída **não é afrouxar `IG_SIM_LIMITE`**. É:
1. **uma questão por decisão clínica distinta** — a IC virou 19 em vez de 27;
2. **variar o enquadramento**: quem pergunta (farmácia clínica, nutricionista, auditoria
   de prontuário, sala de hemodiálise) e **como o dado é expresso** (estágio 3b,
   creatinina, clearance — não sempre a TFGe em mL/min/1,73 m²).

⚠️ **Planejar pelo número de decisões clínicas do documento, não por uma meta redonda.**
Foi por isso que o lote pedido saiu com **62** questões.

## 📌 QUESTÃO NOVA NASCE ANCORADA EM DIRETRIZ DE 2026 (2026-08-21)

Regra do professor: *"priorizar questões sobretudo referentes a consensos/diretrizes
publicadas em 2026"*. Vale para **todo lote novo**, não só para o próximo.

A fonte não precisa ser caçada: são **107 diretrizes com `ano='2026'`** já no
`payload->'diretrizes'`, cobrindo 11 subespecialidades, várias já nomeando a
publicação no próprio tema (*Algoritmo AACE 2026*, *ADA 2026 / SBD*,
*SURMOUNT-MAINTAIN (2026)*, *Posicionamento SBEM/SBU/ABEMSS (2026)*). Começar pela
diretriz e derivar a vinheta dela — não escrever a vinheta e procurar respaldo depois.

⚠️ **As 500 do lote de 21/08 não seguem esta regra** e foi assim que ela nasceu:
medidas depois de prontas, tinham **0 sociedades nomeadas e 0 anos citados**. Foram
escritas sobre raciocínio consolidado, o que não as torna erradas — mas o critério
novo só se cumpre se entrar **antes** de escrever. Ver [[Banco de Questões]].

## ✍️ COMENTÁRIO DE QUESTÃO SEGUE A MESMA RÉGUA DE PROSA DOS CAPÍTULOS (2026-08-21)

Regra do professor: *"evitar sempre jargões de IA. Deixar sempre os comentários em
linguagem técnica"*. A régua **já existia** e estava escrita em `lib/discussao.js`
(`SISTEMA`) — só não estava sendo aplicada ao banco de questões:

- **metáfora de efeito** ("divisor de águas", "pedra angular");
- **superlativo vago** ("robusto", "impressiona", "extremamente", "drasticamente");
- **autoelogio de método** ("vale ressaltar", "é crucial", "cabe destacar");
- a fórmula **"não é apenas X, é Y"**;
- **`profundo/profunda` como reforço** de quadro clínico — permitido só quando a fonte
  diz (hipotermia profunda) ou é anatomia (reflexos profundos);
- **`FT4`/`FT3`** → escrever "T4 livre" / "T3 livre".

⚠️ **O jargão que aparece não é o jargão que se procura.** Nas 500, os marcadores
óbvios de IA deram **zero** ("desempenha um papel", "em suma", "mergulhar",
"holístico"). O que passou foram **9 superlativos vagos e reforços com "profundo"** —
que soam técnicos e por isso escapam da leitura. A troca certa não é apagar a palavra,
é **pôr o dado no lugar dela**: "reduz drasticamente a espermatogênese" virou "leva a
oligozoospermia ou azoospermia".

## 🧨 CRIAR UMA SUBESPECIALIDADE NOVA É MEXER NO ROTEAMENTO DE TODAS (2026-08-19)

Quando uma área da base profunda enche, a saída documentada é **dividir**. Só que
a área nova nasce com uma chave de roteamento, e **essa chave compete com todas as
outras** — inclusive com regras de desempate que ninguém lembra que existem.

Ao criar **Hipoglicemia**, a chave `hipoglicemia` (que aparece 88 vezes em
Diabetes, 76 em Esporte, 49 em Obesidade e 13 em Adrenal) **quebrou a promoção
condicional do Esporte**, que só dispara quando exatamente DUAS áreas casam e o
topo é Diabetes. A pergunta de exercício no DM1 passou a casar três áreas e perdeu
o consenso que é o assunto dela. Nada acusou — só a varredura diferencial.

**A convenção:** ao criar uma área nova, rodar a varredura diferencial **antes de
commitar**, com pelo menos:
1. **as perguntas que a área nova deve receber** — conferindo o CONTEÚDO entregue,
   não só o nome da área;
2. **as perguntas de outras áreas que contêm a palavra nova** — contadas no corpus
   primeiro, para saber de quem ela pode roubar;
3. **os contraexemplos das regras de desempate já existentes** — eles estão escritos
   nos comentários de `lib/clinical-deep.js` e são o que se quebra em silêncio.

⚠️ **E antes de escrever no comentário que "tal chave não existe", PROCURE.** Eu
afirmei que `bypass gastrico` não era chave; era, e estava num tier baixo de
propósito. Comentário errado no código é pior que comentário ausente — o próximo
a ler acredita.


## 📏 A BANDA DE TAMANHO DO CAPÍTULO É RÉGUA DE ESTILO, NÃO INVARIANTE (2026-08-19)

Capítulo da casa fica entre **4.845 e 7.234 caracteres** de resumo, com tabela
`## 📊`, ~10 pontos, ~5 flashcards e mapa de 3 níveis. Isso é **régua**, e régua
se excede quando há razão clínica escrita.

Primeiro caso registrado: *Tratamento da Obesidade na Infância e Adolescência*,
**9.774 caracteres**, mantido inteiro **por decisão do professor** — estilo de
vida, farmacoterapia, cirurgia e psicossocial formam um fluxo único de decisão, e
partir ao meio faria o aluno saltar de capítulo dentro do raciocínio.

⚠️ **Quem varrer tamanhos no futuro:** um capítulo fora da banda **com decisão
registrada** não é pendência. Antes de propor divisão, procurar a decisão em
[[Decisões]] — repropor o que já foi decidido gasta o tempo dele duas vezes.


## 🧨 ÁREA VAZIA DA BASE PROFUNDA É UM ACIDENTE AGENDADO (2026-08-19)

`deepFor` só desce para a segunda área classificada **quando a primeira está
vazia**. Isso significa que, hoje, algumas perguntas chegam ao bloco certo **por
acidente** — e o acidente termina no dia em que a subespecialidade vazia receber
o primeiro artigo.

Aconteceu com a **Endocrinologia Pediátrica**. A vinheta *"menina de 9 anos com
cefaleia, baixa estatura e calcificação suprasselar"* roteava para a pediatria e
chegava em Neuroendocrinologia pela descida. No instante em que a pediatria
ganhou o primeiro extrato, a descida parou e a menina passou a receber **53k de
obesidade pediátrica no lugar dos 295k de craniofaringioma**.

⚠️ **O `lib/clinical-deep.js` já tinha previsto isso, por escrito**, para outra
área: *"Só não dói porque a área masculina está vazia; no dia em que entrar o 1º
artigo de hipogonadismo, vira resposta errada."*

**A convenção, daqui em diante:** ao acrescentar o **primeiro** extrato de
qualquer subespecialidade, rodar a varredura diferencial **antes de commitar** —
comparar `deepFor` com a área vazia e com a área cheia, sobre perguntas
realistas, e olhar TODAS as que mudarem. Áreas ainda vazias hoje: Endocrinologia
Masculina, Transgeneridade, Endocrinologia Básica.

⚠️ **E o conserto se escolhe por medição.** Aqui, entre reclassificar
`baixa estatura` como achado (não resolvia e mexia em outra pergunta) e criar a
chave composta `calcificação suprasselar` (resolvia as duas vinhetas e não mexia
em mais nada), ficou a que mede.


## 🧨 LIMITE DE PLANO DA VERCEL DERRUBA O DEPLOY INTEIRO, E EM SILÊNCIO (2026-08-19)

**Custou 33 horas de produção congelada.** Em 17/08 18:43 troquei o agendamento
do radar para `30 10,20 * * *` — duas execuções na **mesma** entrada de cron —
para atender o pedido de duas varreduras por dia. O plano aceita 2 crons, mas
**cada um só pode disparar uma vez por dia**. A Vercel recusou o `vercel.json`
inteiro **antes de criar qualquer implantação**.

O que isso produziu, e por que ninguém viu:

- **nenhum deploy** entre 17/08 18:43 e 19/08 — cinco PRs mergeados que nunca
  chegaram ao aluno, incluindo a enquete na tela de entrada e o pacote de
  engajamento inteiro. Produção parada na `sw.js v242`;
- o `ci-validate` **passava**: nada no repositório acusa limite de plano;
- o status no GitHub dizia só **"Deployment failed"**, com um link `vercel.link`
  encurtado — e o sandbox não alcança esse domínio;
- a lista de implantações **não mostra a falha**: como o deploy nem é criado,
  o sintoma é a ausência de implantações novas, não uma implantação vermelha.

**Como eu descobri, e é o jeito de descobrir de novo:** comparar a data da
implantação mais recente com a data do último merge. Se a mais recente for
anterior ao último merge, os deploys estão falhando. Confirmar pelo que está no
ar: `sw.js` da produção traz a versão do cache.

**Conferido:** com o agendamento diário, a implantação voltou a sair — deu
`READY` em 11 s, a primeira desde 17/08 17:30, e a produção passou da v242 para
a v245. **Conferir o deploy antes de mergear virou parte do fluxo**, não só
`ci-validate` verde: o CI não sabe nada sobre limite de plano.

⚠️ **E a "prova" de que o projeto era Pro não provava nada.** Argumentei que
`maxDuration: 120` declarado no `vercel.json` só faria sentido no Pro, porque o
teto do Hobby é 60 s. **A Vercel corta em silêncio pelo limite do plano** —
declarar um valor acima do teto não falha nada, então declará-lo não é prova de
plano nenhum. Os sinais reais apontam para o plano restrito: o teto de 12 funções
e agora a recusa do cron sub-diário.

**A regra:** para rodar algo mais de uma vez por dia, ponha a execução extra
**dentro de outra entrada diária de cron** — é o que a varredura das 17h faz,
morando no `api/cron/healthcheck.js`. Guarda: `scripts/test-radar-cadencia.js`,
que agora reprova **qualquer** cron agendado acima de 1×/dia.

## 🧮 ANTES DE CRIAR ARQUIVO EM `api/`, CONTE OS QUE JÁ EXISTEM (2026-08-19)

A Vercel só aceita **12 funções serverless**, e **cada arquivo `.js` em `api/` é
uma função**. O projeto vive exatamente no teto. Criei duas rotas novas de uma
vez e fui para 14 — o que quebra **o deploy inteiro**, não só a novidade.

Quem pega isso é o `scripts/test-aula-ao-vivo.js` (conta os arquivos e reprova
acima de 12), e ele pegou. O conserto tem duas formas, nesta ordem:

1. **a rota nova pega carona** numa função que já existe (parâmetro `rota=`/
   `action=`), como a inscrição da newsletter dentro de `api/publico.js`;
2. **absorver uma função morta.** `api/newsletter/test.js` estava sem gatilho na
   UI desde 15/06/2026 e virou `action: 'newsletter-teste'` do
   `api/admin/refresh-radar.js` — mesma autenticação, ninguém perdeu nada.

Vale a mesma lógica dos crons: o plano limita, então **e-mail nenhum tem função
própria** — todos pegam carona no cron do radar.

## 🔤 NUNCA ESCREVER MARKDOWN COM CRASE DENTRO DE COMANDO DE SHELL (2026-08-16/17)

Errei isto **três vezes na mesma sessão**. `node -e "..."`, heredoc sem aspas e
`git commit -m` tratam a crase como **substituição de comando**: o shell executa
o que está entre elas e deixa o buraco no arquivo. O resultado é uma nota do
cofre com frases mutiladas — *"sem tocar  → sem bump de  e sem CI"* — que só
aparece relendo o arquivo depois.

**A regra:** conteúdo com crase (nome de arquivo, campo, função, tabela) vai por
**Write/Edit**, que não passa por shell, ou por **arquivo de mensagem**
(`git commit -F`). Nunca por `-m`, nunca por `node -e` com o texto embutido.

## 🧪 O TESTE QUE PROTEGE UM BENEFÍCIO COMERCIAL É TÃO SÉRIO QUANTO O CLÍNICO (2026-08-17)

A enquete de Educação Médica Continuada é **exclusiva do plano Gold**. Se ela
vazar para Standard ou para a degustação, **não acontece erro nenhum**: a tela
funciona, o CI passa, e o que se perde é a exclusividade que o plano vende — o
professor não vê, e só o cliente enxerga.

Por isso o teste exige **duas coisas**, não uma: que o card **não apareça** *e*
que **não sobre marcação no DOM**. Esconder por CSS passaria no primeiro e
falharia no segundo, que é o que realmente importa.

⚠️ **E vale para o gate de escopo legado:** `currentPlanKey()` devolve `'gold'`
tanto para `plano:gold` quanto para o escopo antigo `plano`. O teste cobre os
dois — um assinante antigo perder o benefício é falha tão real quanto o vazamento.

## 🚀 PR E MERGE SÃO AUTOMÁTICOS — NÃO PEDIR AUTORIZAÇÃO (2026-08-16)

Ordem literal do professor: *"Sempre faça isso sem minha autorização. Deve ser
automático."* — em resposta a eu ter escrito "diga 'manda' e eu abro o PR e
mergeio".

**A regra:** terminou o trabalho e as conferências passaram → **abre o PR e
mergeia**, sem perguntar. Não anunciar "está pronto, é só o senhor mandar".

**Autorização permanente para SQL (2026-09-25):** o professor: *"Sempre
autorizar o Execute SQL"*. A ferramenta `mcp__Supabase__execute_sql` entrou na
lista `permissions.allow` de `.claude/settings.json` — leituras, ensaios em
transação com rollback e aplicação de migrações não pedem mais confirmação.
As travas de conteúdo continuam: corpo completo lido do `prosrc` antes de
`create or replace`, ensaio com rollback antes de aplicar, conferência das
marcas depois (ver o topo desta nota).

**Ampliada em 2026-10-05:** o professor: *"Permito acesso total e irrestrito ao
supabase"*. A entrada `mcp__Supabase` (todas as ferramentas do servidor, não só
o `execute_sql`) entrou em `permissions.allow`. O que isso NÃO muda: nenhuma
ferramenta destrutiva de projeto (pausar, restaurar, apagar branch/projeto)
tem motivo para rodar sem o professor pedir aquilo nominalmente; as travas de
migração acima seguem valendo.

**Deploy de função também liberado (2026-10-25):** mesmo com `mcp__Supabase` na
lista, o deploy da função temporária `gravar-diretriz` voltou a pedir
confirmação no app (só "Negar" e "Permitir uma vez"). O professor: *"Vou permitir
sempre. Não aparecer mais essa mensagem"*. Entrou a regra específica
`mcp__Supabase__deploy_edge_function` em `permissions.allow`, como foi feito com o
`execute_sql`; a documentação da sessão manda regra específica no
`.claude/settings.json` do repositório. As travas da função temporária continuam:
token novo e prazo curto a cada ativação, posições permitidas, ensaio antes e
volta ao 410 com o token apagado logo depois.

⚠️ **O que NÃO mudou — as travas continuam obrigatórias antes do merge:**
`ci-validate` verde, harness A/B em Chromium, bump do `sw.js` a cada mudança de
`index.html`, e conferir na fonte toda acusação clínica grave. Automático é o
**merge**, não a **verificação**. Merge sem prova continua proibido.

**O custo de não ter isso antes, medido:** a correção do arquivo da Questão do
Dia ficou pronta e conferida no ramo enquanto o professor já havia respondido ao
aluno que estava resolvido. Produção seguia na v240, sem o conserto — o F5 que
ele pediu ao aluno não mudaria nada. Trabalho conferido e parado no ramo é
trabalho que não existe.

## 🧹 JARGÃO DE IA: a calibração é o capítulo aprovado, e o ⚠️ é medível (2026-08-16)

Pedido: *"Tá cheio de jargão de IA. Retire todos."* (apontando *Fisiopatologia da
Obesidade*, com o mouse sobre dois títulos: "Por que a conta fecha com tão pouco"
e "por que reganhar é a regra").

**Não reescreva por intuição de estilo — MEÇA contra o capítulo que ele já
aprovou.** *Ganho de Peso Induzido por Fármacos* (limpo em 13/08) é a régua:
títulos nominais ("Conceito central", "Regras de decisão"), conectivos formais
("impõe-se", "decorre de", "ao passo que", "Em comparação direta") e **ZERO ⚠️**.

⚠️ **O ⚠️ dá um proxy numérico do defeito, e ele tem endereço.** Densidade por mil
caracteres na área Obesidade: **Comorbidades e Gestação 2,25 · Fisiopatologia
1,76 · Avaliação Clínica 1,49**; todo o resto da base ≤0,97, a maioria em zero.
Os três primeiros são exatamente os três que a propagação do EndoTEEM 2026
engordou. **Não é o estilo da casa — é resíduo daquele lote.**

**Os tiques, além do ⚠️ na prosa:** título retórico ("Por que…", "…é a regra"),
subtítulo coloquial ("Gasta menos", "Come mais"), aforismo ("É o contrário do
senso comum", "não uma falha de disciplina", "fechando o círculo"), personificação
("alimentos *desligam* o apetite"), metáfora ("o braço protetor"), adjetivo
avaliativo ("a parcela mais controlável") e coloquialismo entre aspas
("cicladoras", "efeito sanfona").

**Como provar que só o estilo mudou:**
1. **Histograma numérico medido NO SERVIDOR** (não transcrito): 91 tokens antes,
   91 depois, 0 perdidos e 0 inventados. Transcrever o texto antigo para comparar
   localmente introduz o erro que se quer medir.
2. Seções, linhas de tabela e tabelas `📊` conservadas (21 / 31 / 3).
3. Lista de **frases proibidas** conferida no texto novo (24 padrões, 0 sobreviveram).
4. ⭐ **`md5` como prova final:** calcule o md5 do texto auditado localmente e exija
   que o `md5()` da linha no servidor bata. É o que garante que o que está no ar é
   byte a byte o que passou pelas guardas.
5. **Snapshot em `endodirect_backup_diretriz` ANTES do update**, sempre.

## 🔢 `privado` É BOOLEANO NO BANCO — eu escrevi "string" num brief e o agente me corrigiu (2026-08-14)

Ao mandar dividir *Complicações Crônicas*, escrevi no brief que todo capítulo novo
nasce com `privado: 'true'` **(string, como os existentes)**. O agente foi conferir
antes de obedecer e achou o contrário: **156 itens do payload usam `privado` como
booleano jsonb e ZERO usam string**. Ele herdou `item->'privado'` do original e
os capítulos novos saíram na convenção real.

⚠️ **Por que isso passou despercebido tanto tempo:** `d->>'privado'` devolve a
string `'true'` tanto para o booleano quanto para a string, então o filtro
`coalesce(d->>'privado','') = 'true'` — que eu usei a sessão inteira — funciona
nos dois casos. O erro só apareceria ao **criar** item novo.

**As regras:**
1. **Ao criar item, herde o campo do irmão** (`item->'privado'`), não redigite o
   literal. Herdar é imune ao tipo.
2. **Brief de agente é instrução, e instrução errada vira defeito.** Antes de
   afirmar o tipo de um campo num brief, `jsonb_typeof` nele.
3. **Agente que confere antes de obedecer está fazendo o trabalho certo.** Este
   conferiu e me corrigiu; aceitar a correção é mais barato que o defeito.


## 🧱 CORRIGIR O EXTRATO NÃO CORRIGE O QUE O MÉDICO LÊ (2026-08-14)

Auditei o extrato de endocrinopatia por checkpoint, achei o defeito grave — a
ordem *glicocorticoide antes da levotiroxina*, cuja inversa precipita crise
adrenal — estendi a citação, conferi o `cit_sha`, rodei sete verificadores,
commitei e **anunciei fechado**. Só que **`lib/clinical-deep-data.js` é gerado**,
e eu não remontei. A frase `"reposição de GLICOCORTICOIDE, se necessário, ANTES
de começar o hormônio tireoidiano, para não precipitar CRISE ADRENAL"` **não
estava** no arquivo que o HEAD entregaria. O conserto ficou dentro do JSON.

Quem viu foi o auditor seguinte, que relatou o `ci-validate` vermelho **antes**
do commit dele. **Eu duvidei — e é aí que mora a segunda lição.**

⚠️ **Minhas duas primeiras sondas deram FALSO "iguais":**
1. Rodei o montador num `git worktree` limpo. Mas `scratchpad/acervo/textos/` é
   **gitignored**: sem o corpus o montador **aborta e não escreve nada**, e o
   arquivo intocado do worktree é, claro, igual ao commitado. Eu tinha mandado o
   stderr para `/dev/null` e não vi o `exit=1`.
2. Comparei os **80 primeiros caracteres** da afirmação. A afirmação havia
   crescido **no fim** — o prefixo era idêntico.

A terceira sonda, pela **cauda**, fechou. E o controle que faltava desde o começo
era trivial: **o montador é determinístico?** (Duas montagens seguidas, byte a
byte. É.) Sem esse controle, "difere" não prova nada.

**As regras:**
1. **Mexeu em extrato, remonte.** Só a `afirmacao` chega ao modelo; corrigir o
   JSON sem `monta-base-profunda.js` é conserto que não sai do lugar.
2. **Nunca engula o stderr de uma sonda.** `2>/dev/null` transformou um `exit=1`
   em prova de que estava tudo bem.
3. **Sonda que compara prefixo não vê crescimento no fim.** Compare a cauda, ou
   a string inteira.
4. **Antes de dizer "difere", prove que a ferramenta é determinística.** E antes
   de dizer "igual", prove que ela rodou.
5. **Quando um agente acusa o estado anterior, teste — e aceite quando ele
   estiver certo.** Este estava.


## 🔒 O RÓTULO MENTIA E EU REPETI A MENTIRA A SESSÃO INTEIRA (2026-08-13)

O card do capítulo mostrava **"🔒 Resumo privado"**. Durante quatro capítulos
seguidos eu escrevi ao professor "está no ar" **sem nunca ter conferido o que
`privado` significa**. Ele é que perguntou: *"esses resumos já estão disponíveis
para os alunos, certo? Se sim, não tem sentido esse botão de publicar."*

Fui ao código e ao servidor. `privado` **nunca** quis dizer escondido: quer dizer
**"vive na aba Resumos, dos assinantes"**, e a RPC `endodirect_member_resumos`
entrega esses itens a quem tem o escopo `plano`. O capítulo **já estava no ar** —
minha frase era certa **por acidente**, apoiada numa suposição que eu não tinha
testado. E o botão "📢 Publicar" **não publicava**: MOVIA o capítulo para a aba
Diretrizes, tirando-o de onde o assinante o procura.

⚠️ **E o próprio `index.html` tinha um comentário ERRADO** dizendo "os alunos nunca
recebem itens privados" (em `admRefMode`), a ~3.000 linhas do comentário certo
(em `dirIsRascunho`), que avisa: *"não confundir com `privado` … um item privado JÁ
está no ar"*. Dois comentários contraditórios no mesmo arquivo; quem lesse o errado
primeiro concluiria o oposto.

**As regras:**
1. **Antes de afirmar "está no ar", prove.** Visibilidade se confere na fonte que
   decide — aqui, a RPC —, não no rótulo da interface nem em comentário.
2. **Rótulo é interface, e interface errada é defeito**, não cosmética. O cadeado
   fez o dono do produto acreditar que o conteúdo estava escondido.
3. **Comentário não é fonte de verdade.** Quando dois se contradizem, ambos são
   suspeitos até que o código ou o banco decida.

## 🩹 "REFAZER BASEADO NA AULA" NÃO É LICENÇA PARA APAGAR (2026-08-13)

O professor pede "refaz esse resumo baseado na minha aula". A leitura preguiçosa é
escrever o capítulo novo do zero a partir dos slides e substituir. Foi o que quase
fiz no capítulo de farmacológico — e **dois fatos do capítulo antigo não estavam na
aula**: que sob AR GLP-1 se perde **~3× mais massa gorda que magra**, e que **a perda
de peso não depende de ter náusea**. Ambos altíssimo rendimento, ambos prestes a
sumir sem uma linha de aviso.

**A regra:** antes de gravar o capítulo refeito, **compare os pontos do antigo com o
novo, um a um**. O que a aula não cobre e continua verdadeiro **volta**, em seção
própria. Refazer é somar a ênfase do professor ao que já existia, não trocar uma
coisa pela outra.

Mesma família da lição de que **perder conteúdo em silêncio é pior que quebrar**: aqui
o "silêncio" seria eu entregando um capítulo maior e melhor **e** mais pobre em dois
pontos, sem ninguém notar nunca.

## 🧪 MUTAÇÃO EM CONSTRUÇÃO DE VÁRIAS LINHAS TEM DE ATINGIR TODAS ELAS (2026-08-13)

Escrevi uma guarda para provar que a fórmula do PEP renderiza como citação
(`blockquote`). Para testá-la por mutação, tirei o `>` da **primeira** das duas
linhas. **Verde.** Não porque a guarda fosse fraca: a **segunda** linha ainda
começava com `>` e formava a citação sozinha.

**A regra:** quando o efeito nasce de um conjunto de linhas — citação, tabela,
lista, bloco de código —, derrubar **uma** linha não testa a guarda; testa a
tolerância do parser. A mutação tem de remover **todas as linhas que sustentam o
efeito**. Com as duas alteradas, a guarda reprovou na hora.

É a irmã da lição de que **guarda com folga embutida não guarda**: lá o teste
aceitava perder um item; aqui a *mutação* é que perdia força pela metade. Nos dois
casos o verde não significava o que eu queria que significasse.

## 📎 O DRIVE PELO MCP TEM TETO DE 10 MB — E O "SEM TEXTO" MENTE (2026-08-12)

O professor mandou a aula "8 - Sindrômica e Monogênica" no Drive. Três paredes
seguidas, cada uma com um sintoma diferente do mesmo problema:

1. **`read_file_content` devolveu `{"fileContent":""}`** para o arquivo. String vazia
   **não** quer dizer "arquivo vazio" nem "arquivo corrompido": quer dizer **não há
   camada de texto extraível**. No primeiro caso era um PNG (nunca teria). No
   segundo, um PDF de 171 MB — e aí o vazio foi do **tamanho**, não da ausência de
   texto. **O mesmo retorno para duas causas opostas.** Nunca conclua "o arquivo não
   tem conteúdo" a partir dele; confirme pelo `mimeType` e pelo `fileSize`.
2. **`download_file_content` tem teto rígido de 10 MB.** Acima disso devolve erro e
   manda usar a API padrão do Drive — que exige credencial que a sessão não tem.
   Não existe paginação, nem faixa de bytes: é tudo ou nada.
3. **O PNG de 78 KB era só a CAPA.** Uma busca no Drive inteiro (`title contains`)
   provou que não havia deck nenhum — só o slide de rosto. **Antes de abrir hipótese
   sobre o conteúdo, confira se o arquivo é o conteúdo.** 78 KB para uma aula
   inteira já era o número dizendo isso.

**A regra:** com anexo do Drive, meça primeiro (`fileSize`, `mimeType`), depois baixe.
E quando o arquivo passar de 10 MB, o caminho **não** é insistir na ferramenta — é
pedir exportação menor (no Canva, "PDF Padrão" em vez de "PDF para impressão") ou
autorizar o conector da origem.

**O desfecho, no mesmo dia:** o professor autorizou o **conector do Canva** e o
problema sumiu. `search-designs` acha a aula pelo título e `read-design` devolve o
texto dos slides **paginado** (`filter.page_indices`), sem exportação, sem teto de
tamanho e sem o ruído de imagem que inchava o PDF. **Para as aulas dele, o Canva é a
origem; o Drive é cópia.** Peça o conector antes de pedir reexportação — a exportação
resolve um arquivo, o conector resolve a classe inteira.

⚠️ **O texto vem com lixo de template:** cada slide arrasta "Orientações para
PROFESSORES/AUDIOVISUAL". Ignore. E as tabelas chegam **achatadas em linhas soltas**
(cabeçalho e células em sequência, sem separador) — dá para reconstruir pela ordem,
mas confira o número de colunas antes de confiar.

## 🔬 EU TINHA O DIFF O TEMPO TODO E FIQUEI CHUTANDO HIPÓTESE (2026-08-11)

Um capítulo saiu corrompido depois de uma edição. Levantei **duas** hipóteses sobre o
HTML que o navegador produz, testei as duas em Chromium, e as **duas foram
refutadas**. Só então fui fazer o que devia ter feito primeiro: **comparar a versão
boa com a estragada, linha a linha**. A resposta apareceu na hora — os quatro `- ` da
lista tinham virado uma única linha `## `. Era o botão "Título" aplicado sobre a
seleção inteira.

**Os dois backups estavam no banco desde o início.** Eu os usei para *restaurar* e não
para *diagnosticar*.

**A regra:** quando existe um "antes" e um "depois" do mesmo conteúdo, **o diff vem
antes de qualquer hipótese**. Hipótese testada e refutada custa uma rodada de
Chromium cada; o diff custa uma consulta e não depende de eu ter adivinhado o
mecanismo. Só depois de saber *o que* mudou é que vale perguntar *por quê*.

**E o corolário sobre culpa:** minha primeira suspeita foi do nosso serializador
(`htmlToMd`). Ele estava correto — gravou fielmente o que o navegador tinha feito com
o DOM. Quando o dado sai errado, o serializador é o suspeito óbvio e muitas vezes é só
a testemunha.

## 🧯 GUARDA COM FOLGA EMBUTIDA NÃO GUARDA (2026-08-11)

Escrevi `ok(comGenetica.length >= 8, ...)` para exigir tema de genética nas **9** áreas
em que a acrescentei. O mutante que **apagava** a genética de Endocrinologia Feminina
passou **verde** — sobraram 8, e 8 ≥ 8.

**A regra:** guarda que aceita "quase todos" aceita perder um. Quando a exigência é
*todos*, verificar **quais faltaram** e listá-los na mensagem, em vez de contar. O
`>=` com margem parece prudência e é, na prática, uma exceção silenciosa.

E de novo o mesmo par de erros na mesma rodada: **duas** mutações minhas não
representavam defeito nenhum (uma só declarava uma variável morta, outra renomeava um
tema — mutante equivalente). Só distingue mutação ruim de guarda ruim quem vai olhar
**o que a mutação de fato mudou** antes de culpar a guarda.

## 📝 UMA GUARDA TEXTUAL CASOU COM O COMENTÁRIO QUE DOCUMENTA A REGRA (2026-08-11)

Para impedir que alguma regex de classificação usasse `\bnem\b` (a conjunção "nem",
que casaria em texto clínico comum), escrevi uma guarda que procurava esse padrão no
fonte. Ela falhou de cara — casando com o **meu próprio comentário** explicando por
que não se deve usar `\bnem\b`. Texto **sobre** o código, não o código.

**A regra, terceira vez em dois dias:** procurar padrão no fonte prova que *existe uma
linha parecida em algum lugar*. Quando há função para executar — aqui,
`classifyTema('...não tem nem poliúria nem polidipsia...', 'Tireoide')` — executar é a
única verificação que distingue código de conversa sobre código.

## 🎯 O MUTANTE MORREU NA LINHA ERRADA: TROCAR "A PRIMEIRA OCORRÊNCIA" NÃO É TESTAR (2026-08-11)

Meu script de mutação faz `s.replace(a,b)` — **a primeira** ocorrência. Plantei um
mutante trocando `text-align:justify;text-align-last:left` e ele **sobreviveu**. Fui
conferir antes de mexer na guarda: a string aparece **3 vezes** no `index.html`, e a
primeira é `.mural-text`, não `.wys-cap`. **Eu quebrei outra regra e testei a minha.**
A guarda estava certa o tempo todo.

**A regra:** antes de concluir que um mutante sobreviveu, **confirmar que a mutação
caiu onde se queria** — `grep -c` no alvo. Se houver mais de uma ocorrência, ancorar o
trecho (aqui, incluir o `.wys-cap{` inteiro).

**É a segunda vez em dois dias que o teste de mutação me pegou um raciocínio errado** —
uma vez a guarda ruim (regex casando com outro ramo), outra a mutação ruim. As duas
falhas se parecem por fora: "verde onde eu esperava vermelho". Só distingue quem vai
olhar **qual linha** mudou.

## 🙋 "NÃO CONSEGUI FAZER X" É RELATO DE DEFEITO, NÃO DÚVIDA DE USO (2026-08-11)

O professor escreveu: *"Não consegui deixar modo justificado. Melhor deixar a legenda
mais centralizada."* Dava para ler como preferência e só mexer no alinhamento. Mas a
primeira metade da frase é a informação: **ele tentou e o produto não deixou.**

O motivo era estrutural — a legenda é guardada como **texto puro**
(`figcaption.textContent`), então qualquer formatação aplicada dentro dela é
**descartada no salvar**. Não era ele errando o botão.

**As duas regras:**

- **Investigar o "não consegui" antes de atender o "melhor deixar".** O que vem depois
  costuma ser o **contorno** que a pessoa encontrou, não o que ela queria.
- **Nem todo caminho que falta precisa ser construído.** Aqui a resposta certa não foi
  criar controle de alinhamento na legenda: foi **entregar de fábrica o resultado**
  (`justify` + última linha centralizada), que atende o pedido explícito *e* o
  implícito, sem mais um botão para ele lembrar de apertar.

**E medir antes de escolher:** renderizei a legenda REAL dele em quatro larguras e
alinhamentos e olhei os quatro. "Mais centralizada" é vago; **1.512 px de legenda para
302 px de figura** é um número que decide sozinho.

## 🧪 O PARSER CONSERTOU O MEU CASO DE TESTE E EU MEDI OUTRA COISA (2026-08-10)

A legenda saía centralizada para o aluno e **à esquerda no editor**. Levantei uma
hipótese e escrevi um probe para confirmá-la: montei `<p><figure>…</figure></p>` por
`innerHTML` e comparei o estilo computado. **Deu tudo igual** — e eu quase concluí
"não é CSS".

Era CSS. O `<figure>` é conteúdo de fluxo e **não pode** estar dentro de `<p>`: ao ler
aquele `innerHTML`, o parser do navegador **fecha o parágrafo antes** e põe a figura
fora dele. Meu caso "dentro do `<p>`" nunca existiu. Refeito montando por DOM (que é
como o código faz, e o DOM aceita o que o parser recusa), a causa apareceu na hora:
`text-align-last: left` **herdado** de `.wys-edit p` — e numa legenda de uma linha só,
essa linha *é* a última.

**A regra:** quando o HTML do caso é **inválido**, `innerHTML` não reproduz o estado —
o parser conserta a árvore e some justamente com o que se quer medir. **Estado que o
código cria por DOM, o teste tem de criar por DOM.**

**E o de sempre, de novo:** o probe passou nos três cenários e o "verde" era falso.
Guarda que não distingue os casos não é evidência — é a terceira vez neste dia que uma
verificação minha mediu algo diferente do que eu queria verificar.

## 🔔 O NÚMERO DENTRO DA MENSAGEM DE ERRO É A PORTA DE ENTRADA (2026-08-10)

O aviso dizia *"mantive a SUA versão de **4** item(ns) ... Provas & Questões"*. Em vez
de teorizar sobre concorrência, escrevi **uma consulta** que contava chaves de merge
repetidas em `provas`. Resultado: **4**. Não "provavelmente é isso" — o mesmo número,
na mesma coleção, na primeira tentativa.

**A regra:** quando a mensagem carrega uma **contagem**, reproduzir a contagem antes de
formular qualquer hipótese. Se o número bate, a causa está achada; se não bate, a
hipótese morreu barata. É o caminho mais curto e o único que não depende de eu ter
adivinhado certo.

**E o corolário, que é o defeito em si:** um alarme que **sempre** toca ensina a
ignorar o alarme. Este existe para avisar **perda de conteúdo de verdade** — foi a
falta dele que deixou as tabelas de hipogonadismo sumirem em silêncio (06/08). Falso
positivo em aviso de segurança **é defeito grave**, não incômodo de interface: gasta a
única atenção que o aviso real vai precisar.

## 🎯 A GUARDA PASSOU MEDINDO OUTRA LINHA: ASSERÇÃO TEXTUAL CASA COM O CÓDIGO ERRADO (2026-08-10)

Escrevi uma guarda de CI com regex sobre o `index.html`
(`/report\.conflicts\.push\(\{coll:[^}]*item:/`) para exigir que o conflito levasse o
item junto. **O mutante sobreviveu:** tirei o `item` do ramo que importava e a guarda
continuou verde — porque o regex casava com **outro** `push`, de um ramo diferente,
que também tinha `item:`.

**A regra:** asserção textual sobre o fonte prova que *existe uma linha parecida em
algum lugar*, não que **o caminho sob teste** faz a coisa certa. Onde dá para
**executar** a função e olhar o que ela devolve, executar — a versão comportamental
(`rep.conflicts[0].item.resumo === ...`) pega o mutante que o regex deixou passar.

**E o que revelou isso foi o teste de mutação, não a leitura.** Guarda nova sem mutante
morto é guarda não conferida — eu já tinha lido aquele regex e achado correto.

## 🧨 EU CONFERI O CONTEÚDO E INOCENTEI O CULPADO: OLHEI O VALOR, NUNCA O TIPO (2026-08-10)

Depois de trocar 27 termos no Supabase, um capítulo **parou de abrir**. Investiguei,
escrevi aqui que "o conteúdo estava inocente" e reapliquei a troca. **O professor
voltou dizendo que continuava sem abrir — eu estava errado.**

A causa era o conteúdo, num campo que eu não tinha olhado: um script meu gravou o
`pts` como **STRING de JSON** (`"[\"ponto um\", ...]"`) em vez de array, em 5
capítulos. O `dirCardHTML` testava `if(d.pts && d.pts.length)` — **string também
tem `.length`** —, entrava no ramo e estourava no `.map` seguinte
(`d.pts.map is not a function`), levando o **card inteiro**. Daí os sintomas que me
despistaram: sem erro na tela, nada no F12, clique morto, e outros resumos abrindo
(só 5 dos 12 itens alterados tinham o `pts` corrompido).

**O erro de método foi meu, e é o que fica:** eu comparei as duas versões com um
inventário de **tokens de markdown do campo `resumo`** e, como deu zero divergência,
declarei o conteúdo inocente. Mas eu tinha na tela, num passo anterior, que os
campos alterados eram `resumo`, **`pts`** e **`mapa`** — e conferi só o primeiro.
Uma peneira minuciosa aplicada ao campo errado **não é evidência**; é uma
sensação de rigor. Pior: eu a usei para encerrar a investigação.

**As regras:**

- **Comparar TIPO antes de comparar valor.** `jsonb_typeof` lado a lado com a versão
  boa acha em uma consulta o que nenhuma contagem de caracteres acharia. Foi assim
  que finalmente apareceu: `pts: array` → `pts: string`.
- **Cobrir TODOS os campos que a diferença aponta**, não o mais óbvio. Se o diff diz
  `resumo, pts, mapa`, conferir só `resumo` responde 1/3 da pergunta.
- **Sintoma que some com a restauração continua não sendo prova de qual mudança
  causou** — a restauração é um experimento com mais de uma variável. Mas isso corta
  para os dois lados: também não inocenta. O que resolve é **reproduzir**. Rodar o
  `dirCardHTML` real com o dado real levou dois minutos e devolveu a exceção exata.
- **Reproduza antes de escrever a conclusão no cofre.** Eu publiquei aqui uma
  conclusão que só tinha raciocínio por trás, e ela virou base para reaplicar a
  mudança que quebrou de novo.

⚠️ Varredura que ficou: procurar no payload inteiro campo que seja **string
parecendo JSON** (`(e->>k) ~ '^\s*[\[{]\s*["\[{]'`). Achou também o `flashcards` do
"Tireoide e Gestação", corrompido por mim horas antes e ainda não notado, e 6
`mm_shared.data` **pré-existentes** (presentes no backup mais antigo — não mexi).

## 🧩 BLOCO QUE NÃO É MARKDOWN PRECISA DE TESTE DE ROUND-TRIP, NÃO SÓ DE MARCA (2026-08-10)

O gráfico de pizza entrou com a marca `wys-pizza`/`data-pizza` para sobreviver ao
editor WYSIWYG (que renderiza com `mdToHtml` e salva com `htmlToMd`). A marca
estava certa — mas **nenhum teste a cobria**. Se alguém mexesse no `htmlToMd`, a
primeira edição do resumo comeria o gráfico **sem erro nenhum**: o professor salva
um ajuste de texto e o gráfico não volta.

`scripts/test-pizza-resumo.js` fecha isso, e vale a técnica: **o app inteiro vive
dentro de um `(function(){'use strict'; ... })()`**, então extrair uma função por
contagem de chaves falha (há chaves dentro de string e de regex — morre com
"Unexpected end of input"). O que funciona é **desembrulhar o IIFE e o `use strict`**
e rodar o bloco num contexto com DOM (jsdom): as declarações de função sobem para o
escopo do contexto já na instanciação, mesmo que o corpo estoure adiante por falta
das dependências de CDN. E o `htmlToMd` recebe um **nó**, não uma string.

⚠️ Teste novo só entra depois de **falhar de propósito**: mutei o `htmlToMd` para
ignorar a marca, o teste acusou as três asserções certas, e só então restaurei.

## 📦 `npm install` DENTRO DO REPOSITÓRIO APAGA O `node_modules` VERSIONADO (2026-08-10)

Precisei do `pptxgenjs` para gerar um deck e rodei `npm install pptxgenjs` dentro de
`scratchpad/aula-massa-magra/`. O npm **subiu até a raiz do repositório**, criou
`package.json` e `package-lock.json` do zero (com o pptxgenjs como única dependência)
e **removeu 40 pacotes** do `node_modules` — que **é versionado neste projeto**. O
`git status` mostrou dezenas de `D` em `node_modules/@asamuzakjp/…`, `tldts`,
`specificity`: a árvore do jsdom, de que os testes dependem.

**Não houve dano porque o `node_modules` está no git.** `git checkout -- node_modules`
restaurou tudo, apaguei o `package.json`/`package-lock.json` que o npm inventou e as
20 pastas que ele acrescentou, e o `ci-validate` voltou verde.

**A regra: nunca rodar `npm install` em nenhum diretório dentro do repositório.**
Sem `package.json` no diretório atual, o npm procura um acima e trata a raiz como o
projeto — inclusive podando o que não está no `package.json` que ele mesmo acabou de
criar. Instale numa pasta **fora** da árvore do repositório e aponte o `require` para
o caminho absoluto.

⚠️ E confira depois: `git status` limpo **e** `ci-validate` verde. O `package.json` não
aparece como modificado quando ele não existia antes — aparece como **não rastreado**,
que é fácil de ler como "arquivo meu, tudo bem".

⚠️ **DECLAREI O REPOSITÓRIO ÍNTEGRO CEDO DEMAIS, E ESTAVA ERRADO.** `git status` limpo
e `ci-validate` verde **não bastam**. A poda do npm levou junto o `playwright-core`,
que **nunca esteve versionado** — logo o `git checkout -- node_modules` não o trouxe de
volta, e o `ci-validate` não o exercita. Só apareceu horas depois, quando o harness A/B
falhou com `Cannot find module 'playwright-core'`.
**A conferência completa é: `git status` + `ci-validate` + o harness A/B.** O
`git checkout` restaura só o que está no índice; pacote não rastreado, uma vez podado,
tem de ser reinstalado — fora da árvore do repositório, com `NODE_PATH` apontando
para lá (`NODE_PATH=/tmp/pwlib/node_modules AB_DIR=/tmp/ab node scratchpad/boot-navegador/check.js`).

## 🔀 SÃO TRÊS CAMINHOS ATÉ O MÉDICO, E CORRIGIR UM NÃO CORRIGE OS OUTROS (2026-08-10)

O mesmo fato clínico chega ao médico por **três vias independentes**, e elas não
se atualizam sozinhas:

1. **O núcleo** (`CLINICAL_GUIDELINES` do `index.html`) — vai em toda chamada de IA.
2. **As notas de `cofre/Diretrizes Clínicas/`** — fonte de verdade declarada de
   flashcards, questões, newsletter, Mural e resumos de aula.
3. **O conteúdo da plataforma** (`endodirect_global_state.payload.diretrizes` no
   Supabase) — 215 itens, 1,7 milhão de caracteres, o que o médico LÊ nas abas
   Resumos e Diretrizes.

**Medido em 10/08/2026, e é por isso que esta nota existe:** quatro correções que
eu tinha feito no núcleo continuavam VIVAS COMO DEFEITO nas notas do cofre
(condição de coleta da copeptina, ordem de leitura da copeptina, marco de 16
semanas do PTU, ranking de risco por via do glicocorticoide), e três continuavam
vivas na plataforma (romosozumabe sem cautela cardiovascular, PTU→metimazol
inclusive num flashcard, régua pediátrica P95).

⚠️ **E a varredura tem de cobrir as GRAFIAS, não o termo (aprendido em 10/08/2026).**
Varri a plataforma por `percentil 95` e dei por encerrado. Um quinto item escrevia
`p95` e passou — a mesma régua pediátrica errada, atribuída à OMS, e foi o professor
quem esbarrou nela ao abrir o resumo. Cubra sigla e por extenso, com e sem acento,
com e sem hífen. E **trie o resultado por contexto antes de acusar**: das 11
ocorrências de percentil/escore-z, 10 eram densitometria ou Ferriman-Gallwey.

**A regra: toda correção de núcleo exige varredura das TRÊS vias pelo termo.**
A varredura do `index.html` sozinha está certa e é insuficiente. Para a
plataforma, a varredura é SQL sobre o `payload` — e vale rodar também a pergunta
inversa: *"os defeitos que já corrigi no núcleo existem aqui?"*, que foi como os
três da plataforma apareceram.

⚠️ **E o inverso também acontece:** em dois casos o NÚCLEO estava certo e a NOTA
errada (o ranking por via do glicocorticoide, o Na urinário na SIAD). Não
presuma que a nota é a fonte e o núcleo a cópia — as duas envelhecem.

## 🔴 GUARDA VERDE AQUI, VERMELHA NO CI: O CORPUS NÃO EXISTE LÁ (2026-08-09)

Abri o PR #729 com o `ci-validate` inteiro verde na minha máquina. **O check
`validate` do GitHub reprovou os 47 extratos de uma vez** — e não havia defeito
nenhum na base.

A guarda nova `monta-base-profunda.js --conferir` roda, antes de montar, as três
etapas de pré-requisito — e a primeira delas, o `verifica-extracao.js`, **lê
`scratchpad/acervo/textos/`**. Esse diretório está no `.gitignore` porque o
repositório é PÚBLICO e o texto integral dos artigos é protegido por direito
autoral. **No runner ele nunca vai existir.** A peneira não achou defeito: ela
não tinha o que ler.

**A regra que fica: antes de pôr uma peneira no `ci-validate`, pergunte de que
arquivos ela depende e se esses arquivos estão versionados.** Rodar verde na
máquina que tem o corpus não prova nada sobre o runner, que tem só o que está no
git. Peneira que só pode dar vermelho é pior que peneira ausente — vira paisagem
e ensina a ignorar o CI inteiro.

**O conserto, e por que ele não afrouxa nada:** a INVARIANTE que a guarda existe
para provar — "o `clinical-deep-data.js` commitado é o que os extratos produzem
hoje" — não depende do texto-fonte; a montagem lê só `extratos/*.json`. As três
etapas são pré-requisito de ESCRITA, e a escrita acontece onde o corpus está.
Então em `--conferir` sem corpus elas não rodam, e o script **diz isso em voz
alta** na primeira linha da saída.

⚠️ **Tudo ou nada, de propósito.** Um único `.txt` presente e as etapas rodam
inteiras — corpus PELA METADE tem de reprovar mesmo. Peneira cega devolve "✓" sem
ter olhado, e foi assim que a cobertura ficou cega na migração das citações: o
relatório veio limpo e limpo era o sintoma, não o resultado. Testado nos dois
sentidos: sem nenhum `.txt` passa e diz que não conferiu; com um só, reprova.

## ⏳ EU DECLAREI UM AGENTE MORTO E ELE ESTAVA VIVO (2026-08-09)

**Correção de um erro meu, e a versão anterior desta nota estava errada.**

Declarei a auditoria da HAC morta porque o transcrito dela estava parado às 15:27
e às 18:06 nada tinha mudado — quase três horas contra os ~25 minutos típicos dos
outros cinco agentes do dia. Cheguei a somar 250k ao medidor como estimativa do
gasto perdido.

**Ela não tinha morrido: terminou em 3h32min e relatou 227.307 tokens.** Auditoria
completa, sete defeitos achados, um deles grave. O `stat` do arquivo e o último
`"timestamp"` do transcrito **não são sinal confiável de vida** — o arquivo é
escrito por um caminho em que o `stat` mente (reportava 121 bytes num arquivo de
594 KB).

**O que fica, corrigido:**
- **Duração não é sinal de morte.** Um auditor sério pode levar 8× o tempo de um
  extrator. Só a notificação de término (ou a ausência do processo) decide.
- **A estimativa que somei ao medidor era ruído**, e tive de desfazê-la. Se for
  estimar mesmo assim, marque a estimativa como tal e reverta assim que o agente
  relatar.
- ⚠️ **O risco real que a nota anterior descrevia continua existindo** — o
  `orcamento-agentes.js` só conta o que o agente relata ao terminar, então um
  agente que morra de verdade fica fora do medidor e o freio erra para baixo.
  Mas o remédio não é declarar morte por relógio.
- **Não leia o `.output` inteiro** — 594 KB de JSONL estouram o contexto.

E o custo do meu erro: **segurei lançamentos por uma hora** achando que havia um
fantasma. A ironia é que havia um agente vivo, fazendo o melhor trabalho do dia.

## 🧪 CHAVE NOVA SÓ ENTRA DEPOIS DO CONTROLE INVERSO (2026-08-09)

Contar a dominância não basta. **Teste também a pergunta que NOMEIA a doença
concorrente** — é lá que a chave nova rouba.

O caso: `acne` mede 9 em Endocrinologia Feminina contra 4 em Adrenal (2,25:1) e
parecia aceitável. Com ela aplicada, *"acne grave em adolescente com HAC"* passou
a cair em **Feminina** — porque `acne` tem 4 letras (peso 3004) e `hac` tem 3
(3003), e o desempate DENTRO da categoria é por comprimento. **Uma pergunta que
nomeia a doença perdeu para um sinal, por uma letra.** É a segunda vez que o
desempate por comprimento morde (a primeira foi `cintilografia` 3013 ×
`paratireoide` 3012). Chave removida.

**O roteiro, então, é:** (1) contar alvo × resto; (2) rodar as perguntas que a
chave deve consertar; (3) **rodar as perguntas das áreas vizinhas que nomeiam a
doença delas**; (4) só então aplicar. E vale a regra do `perda auditiva`: domínio
não basta quando o termo pertence à clínica inteira — acne é da dermatologia, da
adrenal e da ginecologia.

⚠️ **Corolário do mesmo dia:** chave que a base já resolve é **peso escondido**.
`cortisol salivar` (21×0) e `cortisol livre urinario` (27×0) eram exclusivas e
foram recusadas: `cushing`, `cortisol` e `dexametasona` já levavam a Adrenal e o
bloco vencia sozinho. Chave desnecessária entra sem precisar e reaparece
desequilibrando outro empate depois.

## 📎 CITAÇÃO REPETIDA BYTE A BYTE É PROVA COPIADA (2026-08-09)

Achado pela auditoria do GIOP e **conferido por mim na fonte**: quatro fatos
(idx 26, 28, 29, 30) carregavam a MESMA citação — mesmo offset, mesmo tamanho,
mesmo `cit_sha`. A fatia provava o primeiro. Os outros três afirmavam
preferência de fármaco cuja frase ficava **100 a 400 caracteres adiante**, na
mesma célula da tabela.

⚠️ **E o `verifica-extracao.js` passou VERDE nos três.** A peneira dele é de
NÚMEROS, e o único número daquelas afirmações era `40` — que está na fatia,
porque ela começa no cabeçalho *"adults ≥40 years"*. **Prova fabricada com
número emprestado do cabeçalho.** É o limite do verificador escrito com todas as
letras: ele prova que a citação EXISTE no PDF, não que ela prova a afirmação.

Virou guarda de CI (`confere-farmaco-na-citacao.js`) depois de medir o escopo:

| escopo | candidatos em 6.197 fatos |
|---|---|
| fármaco na afirmação e ausente da citação, em qualquer fato | 176 (2,8%) |
| o mesmo, só onde a `cit` é IDÊNTICA à de outro fato | 2 |
| idem, aceitando a abreviatura da diretriz (`rom`, `den`, `ral`) | **0** |

Os 176 são quase todos legítimos: a fonte escreve a CLASSE (`GLP-1 RA`, `oral
BP`) e o fato nomeia o agente que o cabeçalho da tabela dava. **É a diferença
entre técnica e guarda de novo** — 2,8% vira paisagem, 0% significa alguma
coisa. Conferida nos dois sentidos: passa hoje e REPROVA na versão pré-auditoria
do GIOP.

## ⚖️ ESTENDER A CITAÇÃO PARA TRÁS ANESTESIA A PENEIRA DE NÚMEROS (2026-08-09)

A técnica que conserta população órfã — estender a citação até a frase que fixa
idade, doença ou cenário — **tem preço, e ele não estava escrito**. No GIOP as
citações estendidas chegaram a **1.902 caracteres** e passaram a conter
praticamente **todos os números da Tabela 1**. Dentro de uma fatia dessas, um
corte trocado entre linhas da mesma tabela passa verde: o número está lá, só que
provando outra linha.

**Não é motivo para não estender** — a população órfã é o defeito dominante da
base. É motivo para saber que, nesses fatos, a garantia deixou de ser mecânica e
passou a ser humana. O auditor do GIOP conferiu os 17 um a um e declarou isso no
relatório; é o que se espera de quem usar a técnica.

## 🏷️ O `tema` É A SUPERFÍCIE DE BUSCA — escreva a palavra do MÉDICO (2026-08-09)

O `deepFor` pontua `+3` por termo da pergunta achado no **tema** e `+1` no
corpo. Com todos os blocos da área cabendo no teto (é o caso de Endocrinopatias,
172k de 400k), **todos chegam** — o tema não decide QUEM chega, decide QUEM VEM
PRIMEIRO. E na hiponatremia isso decidiu errado nos dois sentidos:

- *"sódio 118 com convulsão, conduta agora"* → 1º era o **algoritmo
  diagnóstico**. O bloco de emergência empatava em 4 pontos e perdia no
  desempate por ordem de array, porque `sodio` estava no tema do algoritmo
  (*"sódio urinário"*) e não no dele — que dizia só "hiponatremia".
- *"sódio 120 sem sintomas, velocidade de correção"* → 1º era o bloco **agudo
  sintomático**, com bolus de salina hipertônica. O bloco crônico, dono do
  limite de velocidade, não dizia nem "sódio" nem "correção" no tema.

**Regra:** o tema tem de trazer o **analito**, o **cenário** e o **verbo que se
digita**. Não basta a palavra do artigo. ⚠️ E o radical do `deepFor` corta 2
letras, **não conjuga**: `convulsionando` não alcança `convulsão`, `correr` não
alcança `corrida`. Onde a forma importa, escreva as duas.

Corolário medido no mesmo dia, no roteamento de área: a lista do Esporte tinha
`corrida`, `natacao`, `musculacao` e **nenhum verbo** — e `correr`, `nadar`,
`pedalar` caíam em Diabetes.

## 🧾 EDITANDO EXTRATO POR SCRIPT, PRESERVE A INDENTAÇÃO (2026-08-09)

Mudei UM campo de `hipo-3.json` e o diff saiu com **2.360 linhas**: reescrevi com
`JSON.stringify(j, null, 2)` e o arquivo estava com indentação 1. O conteúdo
estava certo (conferi que os 97 fatos eram idênticos como JSON), mas um diff
desses **esconde a mudança real** e inutiliza o `git log -p` daquele arquivo.

A base tem os dois estilos (28 extratos com indentação 1, 12 com 2) — então não
há um número certo: **leia o do arquivo antes de reescrever**. Refeito com o
indent original, o diff voltou a ser 1 linha.

## 🧹 `git add -A` COM AGENTE RODANDO VARRE O TRABALHO DELE PELA METADE (2026-08-09)

Commitei um conserto meu enquanto o auditor do GIOP estava no ar. `git add -A`
pega **tudo**, inclusive um extrato salvo no meio da edição do agente — e o que
entra no commit é um JSON pela metade, com a validação passando porque o
verificador só roda depois.

Desta vez não pegou nada (conferi o `--stat`: só os meus dois arquivos), mas foi
**sorte de temporização**, não cuidado.

**Regra: com agente no ar, commit por CAMINHO EXPLÍCITO.** `git add lib/x.js
scripts/y.js`, nunca `-A`. O `-A` volta a ser seguro quando `git status` estiver
limpo e nenhum agente estiver rodando. E confira sempre o `git show --stat` do
que acabou de commitar — é a única prova barata de que só entrou o que você quis.

## 🏷️ O `tema` É PARA O BLOCO O QUE O `secao` É PARA O FATO (2026-08-09)

Extensão medida da regra abaixo, um nível acima. O `deepFor` emite cada bloco
como `• {tema} — {fonte}: {texto}` — então o `tema` **chega ao modelo**, ao
contrário do `secao`. Só que ele chega **uma vez, no cabeçalho de até 68 mil
caracteres de fatos**. Esperar que um "no ADULTO" no topo governe um fato que
está 40 mil caracteres abaixo é a mesma aposta que o `secao` já perdeu.

Medido em Obesidade: **3 dos 8 blocos não trazem marca de população no tema**
(diretriz CV da ABESO, efeito gastrintestinal de AR GLP-1, dumping) — todos são
de adulto. E a pergunta *"obesidade em criança de 8 anos, IMC no P97"* roteia
para **Obesidade** e recebe os 350 mil caracteres de conteúdo adulto, com o
cabeçalho mandando *"prefira-os a lembranças gerais"*.

O que segura hoje: a régua pediátrica entrou no **núcleo** (v216), e o núcleo vai
em toda chamada; e os blocos que carregam **dose** (farmacoterapia, bariátrica)
escrevem "no ADULTO" no tema.

**Não virou peneira de CI, pelo mesmo critério de sempre:** exigir marca de
população em todo tema acusaria blocos onde população não quer dizer nada
(hipercalcemia, dislipidemia) — falso positivo alto demais para um alarme que
precisa significar algo quando dispara. Vale como reforço da regra que já existe:
**a população mora na `afirmacao`**, não no cabeçalho que a carrega.

Áreas sem nenhum bloco (Pediátrica, Masculina, Transgeneridade) devolvem **vazio**
— conferido: não há queda silenciosa para a área vizinha quando só elas pontuam.

## 📄 O CAMPO `secao` NUNCA CHEGA AO MODELO — o fato tem de se bastar (2026-08-09)

Achado por auditoria adversarial e **conferido no código** por mim
(`monta-base-profunda.js`): o montador faz `atual.fatos.push(String(f.afirmacao))`
e mais nada. O `secao` só é usado no **sufixo do tema** das partes de um artigo
partido — no máximo 4 seções, cortadas em 150 caracteres. **Ele não acompanha o
fato.**

Consequência: um fato que se apoia no cabeçalho da seção para dizer de que
doença, cenário ou população fala **chega órfão** à tela do médico.

O caso que provou: dois critérios do Painel 1 do hiperparatireoidismo diziam só
*"PAINEL 1, CRITÉRIO 2a (ENVOLVIMENTO ESQUELÉTICO) — escore T < −2,5"* e
*"CRITÉRIO 4 (CALCIÚRIA): >400 mg/dia"*. A seção dizia "indicações de cirurgia";
o fato, não. Sozinhos, o primeiro lia-se como o corte **diagnóstico** de
osteoporose e o segundo como limiar de tratamento — e **>400 mg/dia é justamente
o teto de tratamento do HIPOparatireoidismo**, o extrato irmão da mesma área.

**Regra para todo extrator: escreva a doença, o cenário e a população DENTRO da
`afirmacao`.** `secao` é organização, não contexto entregue.

⚠️ **Tentei transformar isso em peneira e MEDI que não presta como guarda:**
procurar palavra de escopo presente na `secao` e ausente na `afirmacao` dá 59 de
6.182 fatos (1%), e dos **6 que amostrei, 6 eram falso positivo** — o contexto
agudo viaja por **via e tempo** ("intravenosa rápida", "1 L em 1 h", "até a
recuperação clínica"), não pela palavra "crise". A peneira acharia os dois casos
reais, mas afogados em ruído. Foi para o brief como técnica.

## 🪤 EU CAÍ NA ARMADILHA QUE POLICIO, E O VERIFICADOR ME PEGOU (2026-08-09)

Consertando um fato acusado pela auditoria, escrevi na afirmação que *"no
hiperparatireoidismo primário o núcleo manda manter **25OHD >30 ng/mL**"*. É
verdade, está verbatim no núcleo — **e não tem lastro na citação daquele
artigo**, que é sobre hipercalcemia PTH-INDEPENDENTE. O `verifica-extracao.js`
reprovou na hora: *"números na afirmação sem respaldo na citação: 25, 30"*.

**É exatamente o erro que eu escrevo em todo brief de agente.** Reescrevi sem o
número — "o núcleo manda MANTER a vitamina D reposta (o alvo numérico está na
entrada de hiperparatireoidismo primário do núcleo, onde é conferido verbatim)"
— e passou.

**A regra vale para mim igual:** quando o conserto precisa de um fato que vem de
OUTRA fonte, aponte para onde ele é provado; não o transcreva com número dentro
de uma afirmação cuja citação é de outro artigo. É a mesma disciplina do "(16
semanas)" que um auditor teve de desfazer.

⚠️ **E o que isso diz da peneira: ela pegou o revisor, não só o revisado.** Uma
guarda que só reprova trabalho de agente e nunca o meu não estaria medindo o
processo inteiro.

## 🔤 QUANDO A FONTE DE SÍMBOLOS DO PDF NÃO SOBREVIVE (2026-08-09)

O irmão mais grave do sinal de menos comido. No artigo de hipercalcemia
PTH-independente, o texto extraído tinha **zero `µ`, zero travessão, zero `−`,
zero `°`, zero letra grega**, mais `þ` no lugar de `+` e o padrão `2.20e2.55` no
lugar de faixas. O limite da EFSA para vitamina D saía impresso como
**"100 mg/day"** quando o real é 100 **µg** — **erro de 1000×**.

**O extrator conteve:** extraiu o fato **sem número e sem unidade**, com aviso de
conferir no original. Confirmei depois nos 139 fatos publicados: **zero `þ` e
zero faixa corrompida herdados**, e o único valor em mg é prednisolona 40 mg/dia,
verbatim e plausível. O `1-a-hydroxylase` da fonte virou `1-alfa-hidroxilase` —
restauração inequívoca, não invenção.

**Virou AVISO em `verifica-extracao.js`, não reprovação.** A detecção tem falso
positivo ~zero (`þ` não é caractere de português nem inglês; `2.20e2.55` não é
notação clínica), mas reprovar impediria de trabalhar com um PDF ruim — e este
extrato lidou bem. O aviso aparece para quem está conferindo, que é quem age.

⚠️ **A peneira INVERSA foi medida e recusada:** "fármaco dosado em µg escrito em
mg" deu **2 de 2 falsos positivos** na base inteira (fludrocortisona É em mg; o
"grão de 60 mg" é de tireoide dessecada). Ficou como pista no brief.

### ·  E o primo silencioso: o Lancet escreve decimal com PONTO MÉDIO

`0·25`, `–2·5`, `31·4`. O `norm` de `lib/citacao.js` **não** converte `·` em `.`,
então uma afirmação com `0,25` não é reconhecida dentro de `0·25`. Medido: **6
fontes da base** usam ponto médio entre dígitos (uma com 848 ocorrências) e **75
fatos já escrevem o número com `·`** — essa é a saída certa, **escrever como a
fonte escreve**.

⚠️ **Um extrator contornou modificando o arquivo em `textos/`.** A conversão era
correta e está declarada, mas `textos/` é gitignored: **um novo download quebra
todos os `cit_sha` daquele artigo**, e quem re-baixar tem de reaplicar a mesma
conversão. Escrever o número com `·` não tem esse problema.

## ➖ O PDF COME O SINAL DE MENOS, E O CORTE TROCA DE LADO (2026-08-09)

O defeito de maior consequência de prescrição que esta base já produziu, e ele
cabia em um caractere: um fato publicava **`escore T ≤ 2,5`**, sem o menos.
Recuperado sozinho, **diagnostica osteoporose em quem tem densidade NORMAL** e
manda tratar com antirreabsortivo. O hífen do `−2,5` se perdeu na conversão do
PDF, junto com metade da pontuação da tabela.

⚠️ **E o extrator SABIA do risco.** Ele declarou, em `extracao`, ter deixado de
publicar **dois outros** escores T do capítulo 8 exatamente porque tinham perdido
o sinal. Cuidou de dois; o terceiro passou. **Cuidado manual não escala** — é
por isso que virou peneira (`scripts/confere-sinal-de-corte.js`, no `ci-validate`).

### A regra que decide o que vira CI e o que vira técnica de auditor

No MESMO dia eu tinha uma segunda varredura candidata — a da "cabeça perdida"
(citação que começa no meio da frase e deixa o qualificador para trás). Medi as
duas antes de decidir, sobre as 6.625 citações da base:

| varredura | falso positivo | destino |
|---|---|---|
| sinal de escore T/Z | ~zero (corte com `≤` é negativo **por definição**) | **CI** |
| cabeça perdida | ~85%; o gatilho de limiar acertou **0 de 3** | **brief do auditor** |

**Peneira só vira guarda quando o falso positivo é baixo o bastante para que
reprovar signifique alguma coisa.** Alarme ruidoso vira paisagem, e aí não
protege mais nada — a mesma razão pela qual excluí `nucleotídeo` e o núcleo
paraventricular da peneira do selo.

⚠️ **E não generalize esta guarda para "todo número negativo".** Ela é estreita
de propósito: só sabe de escore T e Z, onde a direção é conhecida (OMS:
osteoporose é T ≤ −2,5). Verificador que tenta adivinhar o sinal de qualquer
número volta a ser ruído.

## 🚦 APRESENTAÇÃO ROTEIA, CRISE NÃO — e a linha se traça LENDO A ENTREGA (2026-08-09)

Faltava um critério para o caso em que a área está certa e o artigo é
**parcial**: ele responde a pergunta diagnóstica, mas não a de emergência.

Aconteceu no hipoparatireoidismo. A diretriz de 2022 é de manejo **crônico** —
conferido: ZERO ocorrência de tetany, Chvostek, Trousseau, cálcio intravenoso,
gluconato, infusão, ECG e emergency — e manda mirar a **metade inferior** da
faixa normal. Entregá-la a quem tem doente em tetania repete o acidente da
hiponatremia aguda, que recebia o bloco da correção lenta.

Minha primeira decisão foi excluir tudo: `tetania`, `chvostek`, `trousseau`,
`parestesia perioral`. **Estava larga demais.** *"Formigamento perioral e cãibras
após cirurgia de pescoço"* é a apresentação clássica do hipoparatireoidismo
pós-cirúrgico — pergunta **diagnóstica**, exatamente o que a diretriz responde
(como confirmar, PTH de 12-24 h, quando chamar de permanente). Recusá-la deixava
o médico sem nada numa complicação comum de tireoidectomia.

**O que decidiu não foi o argumento, foi ler o que CHEGA à IA.** Fui conferir e o
bloco entregue **declara sozinho** o que a fonte não cobre — "não responde",
"o que infundir" e "emergênc" aparecem no texto entregue, porque o `conflito` é
repetido no cabeçalho de cada pedaço. Com essa declaração viajando junto, a
apresentação pode rotear; sem ela, não poderia.

**A regra:** quando o artigo cobre parte do assunto, roteie a pergunta que ele
RESPONDE e recuse a que ele contradiz — e só confie nisso depois de **ler o
bloco entregue** e ver o limite declarado lá dentro. `tetania`, `chvostek` e
`trousseau` seguem fora, com sentinela no teste, até existir fonte de
hipocalcemia AGUDA.

## 🔐 TEXTO QUE COPIA OUTRO TEXTO PRECISA DE SELO DO QUE COPIOU (2026-08-09)

A regra do `cit_sha` — citação carrega o hash do que citou — valia para o
ARTIGO. Faltava para o **núcleo**, e o buraco custou uma prescrição invertida
entregue por três dias.

Corrigi o núcleo no marco do PTU da ATA 2026 (**16 semanas**, não o fim do 1º
trimestre; e passado o marco a diretriz declara **DESCONHECIDA** a escolha do
antitireoidiano). O `confere-ressalvas.js` seguiu verde — **e estava certo**:
ele confere `conflito` e `nucleo_citado`, que são campos **do extrato**.

Só que **15 fatos, em 5 extratos, restituem o núcleo por escrito dentro de
`fatos[].afirmacao`**, e ali nenhuma peneira olhava. Um deles dizia: *"prevalece
o núcleo: propiltiouracil no 1º trimestre e metimazol depois"*. Depois da
correção, virou mentira — mandava trocar a gestante de volta para metimazol
exatamente onde a diretriz se recusa a recomendar, e com o marco errado.
Cabeçalho do extrato certo, fato entregue errado.

**Achado por AUDITORIA ADVERSARIAL, não por teste — e por isso virou teste.**
`lib/nucleo.js` + `scripts/confere-nucleo-nos-fatos.js`: fato que menciona o
núcleo carrega `nucleo_sha`; mudou o núcleo, todos reprovam. A reprovação **é** o
pedido de releitura, e reler 15 fatos custa minutos.

⚠️ **Duas armadilhas na própria peneira, as duas achadas medindo:**
1. `/núcleo/` casa com **nucleo**tídeo — "polimorfismo de nucleotídeo único",
   "oligonucleotídeo antissenso". Sem fronteira de palavra, 36 achados em vez de
   17, quase metade de genética e lípides.
2. "núcleo" também é **anatomia** — o núcleo paraventricular hipotalâmico, na
   fisiopatologia do eutireoidiano doente. Sem excluí-lo, dois fatos reprovariam
   **para sempre**, a cada mudança do núcleo.

**Ruído que nunca resolve é o jeito mais rápido de um alarme virar paisagem.**
Peneira larga demais não protege mais — ensina a ignorar.

## 🚨 O HARNESS A/B APROVOU UM RETRATO DE TRÊS DIAS ATRÁS (2026-08-09)

O portão que existe para pegar apagão **passou verde sem medir o meu diff** — e
o portão é justamente o que não pode falhar em silêncio.

O `check.js` **não copia nada**: ele lê o que estiver em `$AB_DIR/main/` e
`$AB_DIR/branch/`. Como reusei `AB_DIR=/tmp/ab` de uma sessão anterior, ele
mediu um `index.html` de **6 de agosto**, imprimiu "OK — mesmos números da main,
nenhum pageerror" e eu quase entreguei em cima disso.

**O que me salvou foi conferir um número que eu já esperava ver mudar:** o
`maiorScript` do branch veio **idêntico** ao da rodada anterior, depois de eu ter
somado ~800 caracteres ao `index.html`. Número que não muda quando deveria mudar
é sinal tão forte quanto número errado.

**Consertado na raiz:** o harness agora compara `branch/index.html` byte a byte
com o `index.html` da árvore de trabalho e **recusa rodar** se diferirem,
imprimindo o comando para repopular. Testado nos dois sentidos — um único byte
a mais já reprova.

⚠️ **A lição que vale além deste script: ferramenta que LÊ de um diretório
externo tem de provar que leu o que você acha que ela leu.** Verde de ferramenta
desatualizada é pior que vermelho, porque encerra a investigação.

## 🔎 O ARTIGO SÓ RESPONDIA A QUEM JÁ SABIA O DIAGNÓSTICO (2026-08-09)

Passei o dia caçando **evicção** — artigo certo cortado pelo teto. Varrendo as
quatro áreas que **cabem** no teto (e que por isso não podem sofrer evicção)
achei o defeito que vem **antes** dela: a área nem é consultada.

A osteogênese imperfeita tem 30k de texto e era alcançável **só pelo próprio
nome**. Das 7 formas naturais de perguntar por ela, **6 caíam em NENHUMA área**:
o sinal (*"escleras azuladas"*), a classificação (*Sillence*), o gene
(*COL1A1*), o achado associado (*dentinogênese imperfeita*) e a apresentação
(*fragilidade óssea*). *"Criança com fraturas de repetição e escleras azuladas"*
— o quadro de livro-texto — não chegava a lugar nenhum.

**A assimetria é o ponto: quem já sabe o diagnóstico chega; quem está
DIAGNOSTICANDO, não.** E quem está diagnosticando é justamente quem precisa.
Vale para toda área pequena: ao varrer, pergunte pelo **quadro**, não pelo nome
da doença — perguntar pelo nome é a forma mais fácil de um teste passar sem
medir nada.

**Cada chave contada antes de entrar**, como manda a regra de dominância:
`esclera` 12 na área contra **1 em toda a base** (e `esclerose`/`esclerodermia`
não casam — divergem na 7ª letra), `col1a1` 11×0, `dentinogenese` 8×0,
`sillence` 4×0, `fragilidade ossea` 6×0, `antirreabsortivo` 5×0.

❌ **`perda auditiva` ficou de fora APESAR de dominar 7 a 1.** É sintoma
genérico, e chave genérica é como área é sequestrada (foi assim que "diabetes"
levou a de Esporte). **Dominância autoriza, mas não obriga: se o termo pertence
à clínica inteira, ele não é chave de área.** A guarda ficou no teste —
*"perda auditiva no hipotireoidismo"* tem de continuar caindo em Tireoide.

## ⚖️ REIVINDICAR NÃO É "O TEXTO MENCIONA?", É "O TEXTO DOMINA?" (2026-08-09)

A regra do tema como reivindicação (nota abaixo) dizia **quando não reivindicar**.
Faltava o outro lado: **quando reivindicar é obrigatório**. Dois casos no mesmo
dia, com desfechos opostos, fecham o critério.

**Caso NTIS — parei.** O artigo da síndrome do eutireoidiano doente perdia a
pergunta *"paciente em UTI com T3 baixo e TSH normal: é doença tireoidiana?"*.
Podia ter enfiado o painel laboratorial no tema, mas **outros artigos de tireoide
discutem T3 e TSH tanto quanto ele**. Reivindicar ali seria escrever para vencer
a sonda. Fica em 1%, registrado como limite.

**Caso hiponatremia aguda — enriqueci.** O bloco do tratamento de emergência
perdia a pergunta do paciente **convulsionando**, e quem chegava no lugar era o
bloco da hiponatremia **crônica**, que manda corrigir DEVAGAR. Aqui o tema
**tinha de** reivindicar: `bolus` aparece **40 vezes nele contra ≤3** em qualquer
vizinho, `salina hipertonica` 19 contra ≤4, `desmopressina` 22 contra ≤4.

**O critério é comparativo, não absoluto.** Antes de pôr um assunto no tema,
conte-o **nos outros blocos da mesma área**:
- o texto **domina** o assunto (ordem de grandeza acima dos vizinhos) → o tema
  **tem de** dizer, e calar é deixar a pergunta com quem responde pior;
- o texto **menciona** e um vizinho entrega mais → **é reivindicação falsa**,
  mesmo sendo verdade que o texto menciona.

⚠️ **E o dano da omissão não é simétrico ao da omissão comum.** Perder um artigo
costuma **omitir** informação; aqui **entregou a recomendação oposta** numa
emergência. Ao varrer uma área acima do teto, a pergunta não é só "chega o
artigo certo?" — é **"quem chega no lugar dele diz o CONTRÁRIO?"**.

## 🎯 A SONDA TAMBÉM TEM ÂNCORA, E ÂNCORA AMBÍGUA MEDE O ARTIGO ERRADO (2026-08-09)

Já sabia que **âncora ambígua** estraga citação. Descobri que estraga **teste**
— e o meu estava estragado.

A asserção de COMPLETUDE identifica o bloco-alvo por um trecho do `tema`. Usei
`tireotoxica` para "tempestade tireoidiana com Burch-Wartofsky 55" e o teste
reprovou acusando **3% de chegada**. Ia registrar como limite de teto. Fui medir
antes: o bloco da crise tireotóxica chegava **INTEIRO — 100%, 15 menções de
"burch"**. O que estava em 3% era o artigo da **GESTAÇÃO**: `tireotoxica` casa
com **7 dos 9 blocos** da área, e o `find` devolve o primeiro. A sonda mediu um
artigo pelo outro.

**O erro de uma sonda é pior que o erro que ela procura**, porque vem assinado
como medição. Uma reprovação falsa manda consertar o que não está quebrado — e
uma aprovação falsa é o que eu já tinha, dormindo em dois casos: `dumping` casa
com o artigo do dumping **e** com o da bariátrica, `prolactinoma` com dois
blocos. Passavam porque o `find` calhava de pegar o certo — **acerto emprestado
dentro do próprio teste**.

**Conserto estrutural, em três partes:**
1. **Âncora e palavra viraram campos separados.** Identificar o bloco e contar
   presença são trabalhos diferentes: a âncora precisa ser *única*, a palavra
   precisa ser *frequente*. Um campo só obrigava a mesma string a ser as duas
   coisas, e é isso que força o uso de termo genérico.
2. **Âncora que casa com dois artigos REPROVA por ambiguidade, antes de medir** —
   com a mensagem dizendo que é ambiguidade. Silenciosamente medir o primeiro é
   o que produziu os dois acertos emprestados.
3. **Artigo partido pelo montador não é ambiguidade.** `(parte 1/2)` e
   `(parte 2/2)` são o mesmo artigo: o sufixo sai antes de comparar, e mede-se o
   maior pedaço.

⚠️ **E confirmei que o aperto não afrouxou a sonda**, mutando as três: âncora
ambígua reprova com o diagnóstico certo; artigo partido não é falso-positivo; e
**evicção de verdade continua pega** — com teto de 60k em vez de 120k, o bloco
da crise despenca de 100% para 0%. Teste verde só vale depois de ficar vermelho
pelo motivo certo.

## 🏷️ O TEMA É UMA REIVINDICAÇÃO, E REIVINDICAÇÃO FALSA ROUBA O ARTIGO CERTO (2026-08-08)

O `tema` do extrato não é enfeite: é o índice pelo qual `deepFor` escolhe o
bloco, e cada assunto listado nele **compete** por toda pergunta daquele
assunto. Reivindicar o que o texto não entrega é tirar a pergunta de quem a
responde.

Medido: o tema do Posicionamento da ABESO prometia `síndrome de dumping`, e o
texto dela entrega **2 ocorrências** contra **78** do artigo dedicado. Empatavam
em 7 pontos — `dumping`(3, no tema) + `bypass`(3, no tema) + `tardio`(1) de um
lado; `dumping`(3) + `tardio`(3) + `bypass`(1) do outro — e **o desempate era a
ordem do montador**. Ou seja: o teste do dumping esteve certo o dia inteiro **por
acaso**, e virou errado no instante em que corrigi o campo `tipo` da ABESO e a
ordem mudou.

**O conserto é no DADO, não no peso.** Tirei `síndrome de dumping` do tema (21
caracteres) e o bloco voltou de **6% para 100%**, com 87 ocorrências entregues.
Nenhuma pergunta de nutrição se moveu.

**Regra: assunto entra no tema quando o TEXTO o entrega.** Antes de listar,
pergunte se outro bloco da mesma área entrega muito mais — se entrega, a
reivindicação é dele. E `tema` é campo de índice, não de citação: corrigi-lo não
mexe em prova nenhuma.

⚠️ Já tinha tentado resolver isto por HEURÍSTICA duas vezes — desempate por tema
mais curto e por menos assuntos reivindicados — e as duas erravam tanto quanto
acertavam (ver a nota do dumping mais abaixo). **O problema nunca foi o
desempate; era a reivindicação falsa.**

## 🧰 A ASSERÇÃO DE COMPLETUDE PEGOU UMA REGRESSÃO NO DIA EM QUE NASCEU (2026-08-08)

Escrevi o bloco COMPLETUDE de manhã, para medir o DANO (o artigo chega inteiro?)
em vez do proxy (qual bloco vem primeiro). Horas depois, ao processar a
auditoria da ABESO, ele reprovou: o bloco de dumping chegava a **6%**.

Era regressão de verdade e eu não a teria visto: a asserção antiga, de ordem,
teria passado — o bloco *aparecia* na entrega, só que truncado a 6%. **"Bloco
entregue" e "bloco entregue INTEIRO" são medidas diferentes, e a distância entre
elas é o artigo.**

## 📏 O QUE UM AUDITOR NÃO SABE, O BRIEF TEM DE DIZER (2026-08-08)

Duas auditorias no mesmo dia, e **as duas quebraram citações da mesma forma**:
para acrescentar conteúdo achado noutro lugar do PDF, costuraram peças distantes
numa elisão só. Uma pulava 6.161 caracteres; outra, **162.904**.

`verifica-extracao.js` barra isso (`GAP_MAX = 400`) e barrou. Mas os dois
auditores só souberam da regra **depois de reprovar**, porque o meu brief não a
mencionava. O defeito é meu, não deles.

**As três saídas legítimas, agora no brief:**
1. **Tornar contígua** — se o buraco é do mesmo assunto, estenda a peça única.
2. **Fato novo** — se a peça distante é outra passagem (célula de tabela, outro
   capítulo), ela não pertence à mesma citação: vira fato próprio com citação
   contígua e ponteiro recíproco.
3. **Encolher a afirmação** — se a peça distante sustentava só um acessório,
   tire-o e aponte onde está provado.

E o corolário que os dois casos ensinaram: **ao encolher a citação, encolha
também a afirmação.** O segundo auditor deixou "(16 semanas)" num ponteiro cujo
lastro tinha ido embora — e o verificador pegou.

## 🔎 CONFERÊNCIA PARCIAL NÃO É AUDITORIA, E NÃO PODE ENTRAR NO CAMPO (2026-08-08)

Com o orçamento em 75% e 0 agentes cabendo, usei a hora conferindo eu mesma a
fatia de MAIOR RISCO do extrato de MASLD/DHGNA (96 fatos): **os 25 fatos que
carregam número, corte ou dose**, um a um contra o texto-fonte.

**Resultado: zero erro.** Conferidos dígito a dígito — FIB-4 <1,3 com VPN ≥90%,
o corte 2,0 no ≥65 anos, >2,67, a zona 1,3–2,67; LSM <8,0 / 8,0–12,0 / >12,0
kPa; ELF 7,7–9,8 e >9,8; CAP 274/311/336 dB/m; os números dos três casos
clínicos; pioglitazona 15→30 mg/dia **com a ressalva de que a eficácia de 15
mg/dia na NASH "remains to be established"**; câncer de bexiga 1 caso adicional
por 899–6.380 tratados ≥3 anos com NNT 4–256 e 2–12; álcool >21 doses/semana
homens e >14 mulheres em 2 anos.

Dois sinais de qualidade que vale registrar: a ressalva de dose **não sumiu**
(é o tipo de hedge que já se perdeu nesta base), e o fato #82 declara uma
**contradição interna do próprio artigo** — a legenda da figura 3 dá cT1
633–794 ms e o texto do caso 2 dá ≤820 ms — em vez de escolher uma das duas.

### E a decisão que importa mais que o resultado

**Não escrevi isso no campo `auditoria`.** Conferi ~26% dos fatos, e só numa
dimensão. Marcar o extrato como auditado seria repetir literalmente o erro já
registrado neste cofre: *relatar "100% auditado" sobre 93%*.

O que a auditoria adversarial ainda tem de fazer e eu **não** fiz:
- os outros 71 fatos, que não têm número;
- se a **citação sustenta** a afirmação (citação íntegra que não prova o que o
  fato diz é defeito tão grave quanto citação errada);
- cabeça de frase encalhada, âncora ambígua, população apagada;
- conferir as **decisões de NÃO-extração** do extrator.

`status-auditoria.js` continua contando o extrato como PENDENTE, que é o certo.
O ganho é outro: quando o agente rodar, ele começa sabendo que a fatia numérica
já foi batida — e deve gastar o esforço no resto, conferindo-me por amostragem
em vez de refazer tudo.

**Regra: conferência parcial vira BRIEF do auditor, nunca campo `auditoria`.**

### O mesmo feito no extrato da ABESO (138 fatos), na mesma hora

- **Zero caractere de controle.** Importa: o `≥` virando U+0002 já transformou
  "IMC ≥30" em "IMC 30" em dois outros artigos da base. Aqui os símbolos vieram
  íntegros.
- **Cortes conferidos:** IMC 25,0–29,9 (sobrepeso) e ≥30,0 (obesidade); VLCD
  definida como **< 800 kcal/dia** com 70–100 g/dia de proteína ou 0,8–1,5 g/kg
  de peso **ideal**; metanálise de 6 RCTs com 16,1 ± 1,6% vs 9,7 ± 2,4% em 4
  meses; n = 6.163 nos estudos com seguimento ≥3 anos.
- **138/138 citações resolvem** com hash conferido, e as amostradas sustentam
  mesmo a afirmação — inclusive a **Classe IIa, Nível A** preservada no fato da
  recomendação formal contra VLCD como primeira opção.

**Um falso alarme meu, registrado porque quase virou acusação.** Vi `≤ 800kcal`
na fonte e o fato dizendo "MENOS de 800" — ia apontar divergência. O `≤ 800` é
critério de inclusão de uma revisão sistemática específica; a **definição** de
VLCD, noutra linha, é `< 800kcal`. O extrator não confundiu os dois contextos.
**Contexto de número é parte do número.**

⚠️ E duas vezes na mesma hora meu `grep` com janela de contexto devolveu ZERO
para números que estavam lá — a hifenização de quebra de linha do PDF (`proteí-
nas`) e o `.` do regex não casando `\n`. **Busca que não acha não prova
ausência**: conferi cada "sumiço" pelo número cru antes de concluir qualquer
coisa, e os três estavam no texto.

### Terceira dimensão medida: dose sem população — resultado NEGATIVO

Varri os 234 fatos dos dois extratos procurando a classe de dano da tabela
pediátrica da ADA: **fato com dose ou corte que não carrega a própria
população**. Saíram 6 candidatos, e ao ler os 6 **nenhum é defeito** — são
definições (o que É uma VLCD, o que É densidade energética, o que É a IDA) ou
afirmações autossuficientes.

O melhor exemplo de por que a peneira sozinha não decide: **efedrina (#81)**
tem dose (60–150 mg) e nenhum marcador de população — e está certo, porque
carrega o próprio dano na MESMA frase: benefício de menos de 1 kg contra
aumento de **2 a 3,5×** em eventos psiquiátricos, gastrintestinais e cardíacos,
**incluindo AVC**. Recuperado sozinho, ele desaconselha. E o fato #80 traz a
**Classe III** para o capítulo inteiro de suplementos.

**Risco que viaja junto da dose dispensa marcador de população.** A pergunta
certa nunca foi "tem a palavra adulto?", é *"o que este fato responde se for
recuperado sozinho?"*.

## 🏷️ UMA PALAVRA A MAIS NO CAMPO `tipo` REBAIXOU UMA DIRETRIZ INTEIRA (2026-08-08)

O professor perguntou se os 10% extraídos já estavam no ar e mandou a regra:
**manter sempre a versão mais atual do documento**. Fui auditar o acervo por
ano/versão e achei outra coisa, pior, no meio do caminho.

O Posicionamento Nutricional da ABESO — documento de sociedade, 138 fatos —
veio com:

```json
"tipo": "posicionamento de sociedade (diretriz)"
```

A string está **correta em português** e é descritiva. Ela só não é uma das nove
chaves de `PESO_TIPO`. O código fazia `PESO_TIPO[t] != null ? PESO_TIPO[t] : 6`
e atribuía **peso 6 — `outro`, o tier mais baixo, abaixo de relato de caso** — a
uma diretriz de sociedade.

O estrago é silencioso e cai exatamente onde dói: `_peso` é o **primeiro**
critério de ordenação do montador, e Obesidade tem 322k contra teto de 120k. O
artigo ficava em **último** na área mais espremida da base — primeiro a ser
cortado sempre que a relevância empatasse. Nenhum fato errado, nenhuma citação
falsa, nenhum aviso.

**Conserto do dado é metade. A outra metade é o silêncio:** o montador agora
**ABORTA** em tipo fora do vocabulário, com a lista do que é aceito. Mesma
decisão já tomada em `conflito_direcao` — **padrão silencioso em campo de
autoridade é o defeito, não a conveniência**. Quem escrever um tipo novo escolhe
conscientemente entre acrescentá-lo ao vocabulário ou usar uma chave existente.

### O efeito colateral que virou correção de MEDIDA

Corrigir o tipo mudou a ordem do montador (o bloco nutricional subiu de último
para 2º) e **reprovou o teste de ordem do dumping** — que eu tinha escrito
horas antes para guardar uma evicção real.

Fui medir antes de reagir: o bloco de dumping continuava chegando **100%
inteiro, com 85 menções**. A asserção reprovava uma mudança que era melhoria.

O defeito original nunca foi de ordem — era **evicção** (chegavam 6 menções em
vez de 85). "Qual bloco vem primeiro" pegava o defeito, mas mede uma coisa mais
estreita que o dano. Entrou o bloco **COMPLETUDE**: o artigo que responde chega
≥90% inteiro e com N ocorrências mínimas da palavra, independente de ordem.
Conferido por mutação — desfazer as palavras-cola reprova.

**Asserção de ordem é proxy; meça o dano quando puder.**

### E os dois desempates estruturais que MEDI e não enviei

Tentei os dois candidatos óbvios para "tema-lista vence tema-focado":

| desempate | resultado |
|---|---|
| tema mais **curto** | 5 perguntas melhores, **2 piores** |
| **menos assuntos** reivindicados no tema | erra nos mesmos lugares |

Os dois quebram no mesmo ponto: o bloco de eventos adversos dos AR GLP-1
reivindica **60 assuntos** e **é** a resposta certa para "náusea com
semaglutida"; e "hiponatremia de 118" troca o algoritmo pelo bloco do **idoso**,
estreitando a população sem que a idade tenha sido dita. **Tema-lista não é
sinal de irrelevância** — um posicionamento de 260 páginas cobre 90 assuntos
mesmo. Nenhum dos dois foi enviado.

## 🔢 CONTAR OCORRÊNCIA NÃO É MEDIR CONTEÚDO (2026-08-08)

A regra que venho aplicando o dia inteiro — **"onde está o conteúdo é"**, nascida
da correção da exenatida — quase me fez estragar uma decisão certa. Ela precisa
de uma ressalva, e a ressalva custou uma leitura.

Fiz a varredura ESPELHO da anterior: em vez de "que conteúdo não tem rota?",
perguntei **"que rota aponta para área que não tem o termo?"**. Saiu, entre
outros:

```
alca fechada  -> Diabetes   mas o conteúdo está em: Endocrinologia do Esporte:6
```

Seis ocorrências lá, ZERO no bloco que Diabetes entrega. Pela regra do conteúdo,
mudança óbvia — e o cofre ainda registra `alça fechada` como "o mais grave" dos
buracos consertados, o que tornava tentador achar que eu o tinha consertado para
o lado errado.

**Fui ler as seis ocorrências. Todas são cláusula de EXCLUSÃO:**

> "⚠️ LIMITE DE APLICAÇÃO: todas as recomendações de alvo glicêmico e de
> carboidrato deste consenso **NÃO se aplicam a sistemas híbridos de alça
> fechada**."

O artigo de exercício não ensina nada sobre alça fechada — ele repete cinco
vezes que as tabelas dele **não valem** para quem a usa. Mandar a pergunta para
lá entregaria um bloco que menciona o assunto só para dizer "isto não é para
você". Diabetes não tem a expressão, mas tem o conteúdo vizinho que serve (CSII,
incrementos de 0,025 U/h, bomba aumentada por sensor) e o núcleo carrega a
recomendação da ADA 2026. **A decisão antiga estava certa.**

**A ressalva, então:** frequência é uma PISTA de onde está o conteúdo, não uma
medida dele. Antes de mover uma chave por contagem, leia as ocorrências —
menção pode ser negação, ressalva, referência bibliográfica ou nome de estudo.
Guardei o raciocínio como comentário na própria linha da bateria, porque a
próxima varredura vai reencontrar exatamente esta contagem e sentir a mesma
tentação.

**Achado de acervo que saiu disso:** a base **não tem conteúdo substantivo de
alça fechada / AID em lugar nenhum**. O núcleo diz que é o método preferido no
DM1; a camada profunda tem CSII e bomba aumentada por sensor, que é uma geração
anterior. Falta artigo — é material do professor, não conserto de código.

### Dois outros "achados" da mesma varredura que NÃO eram achados

- **`hipogonadismo` → Endocrinologia Masculina devolve 0 caracteres**, com 20
  ocorrências em Neuroendocrinologia. É correto: aquelas 20 são hipogonadismo
  CENTRAL por prolactinoma/hipopituitarismo, e mandar "reponho testosterona?"
  para o artigo da hipófise é **trocar buraco por erro** — a mesma decisão já
  registrada para `células germinativas`. O núcleo tem o posicionamento
  SBEM-SBU-ABEMSS, então a pergunta é respondida de lá.
- **Chaves de nome de área, marca e grafia variante** (`osteometabolismo`,
  `mounjaro`, `craniofaringeoma` com "e") aparecem na lista por construção: elas
  existem justamente para casar o que o TEXTO não escreve. Ruído da medida, não
  defeito.

## 🔦 INVERTER A PERGUNTA DA VARREDURA — "que conteúdo NENHUMA pergunta alcança?" (2026-08-08)

Duas varreduras no mesmo dia, e a segunda rendeu dez vezes mais que a primeira
porque a pergunta era outra.

**A primeira** foi bloco a bloco: uma sonda escrita à mão por bloco, medindo se
ele chega. Custou caro em atenção e achou **um** defeito.

**A segunda** foi ao contrário e é mecânica: listar os termos **distintivos** de
cada área — os que concentram ≥85% das ocorrências numa área só, com frequência
mínima — e perguntar quais **não têm rota nenhuma**. Deu **137**, e nove eram
sérios, incluindo `macroprolactinoma`/`microprolactinoma` (84 ocorrências
mudas), `nao-HDL` (44) e `triglicerides` (65).

```js
// distintivo = ≥85% das ocorrências numa área; sem rota = canonArea() vazio
if (freq[k][dom] / tot < 0.85) continue;
if (D.canonArea(k)) continue;      // já alcançável
achados.push([freq[k][dom], dom, k]);
```

**Por que isto NÃO é a tautologia do `confere-alcance.js`.** Aquele script
derivava a sonda do próprio bloco e media se o bloco vencia a si mesmo — sempre
vencia. Este não mede vitória nenhuma: mede se **existe alguma pergunta capaz de
alcançar** um conteúdo que já está na base. Termo com conteúdo e sem rota é
inalcançável por definição, não por comparação.

### O padrão que os achados têm em comum

Quase todos são **a forma que o mapa tem × a forma que o médico digita**:

| no mapa | mudo | ocorrências |
|---|---|---|
| `prolactinoma` | `macroprolactinoma`, `microprolactinoma` | 84 |
| `hipertrigliceridemia` | `triglicerides` | 65 |
| `trulicity` (marca) | `dulaglutida` (genérico) | 10 |
| `anovulacao` | `ovulacao` | 29 |
| `letrozol` | `clomifeno` | 19 |
| `apneia obstrutiva do sono` | `apneia do sono` | 41 |
| `desmielinizacao osmotica` (consequência) | `supracorrecao` (o erro) | 38 |

**A regra: para cada chave do mapa, pergunte qual é a OUTRA palavra para a mesma
coisa** — a sigla, o genérico ao lado da marca, a forma curta ao lado da
extensa, o achado ao lado da doença, a causa ao lado da consequência. É onde os
buracos se escondem, porque quem escreveu a chave já sabia o que queria dizer.

### E uma exceção à regra do conteúdo, que precisou ser medida para existir

`cgm` tem 45 ocorrências em Esporte e 14 em Diabetes. Pela regra que vale desde
a correção da exenatida — **onde está o conteúdo é** — iria para Esporte. Pus,
medi e **voltei**: chave de Esporte não é só um peso, é **gatilho da promoção
condicional**. CGM é dispositivo, não esporte, e alargar o gatilho quebrou
*"tempo no alvo no CGM: qual a meta?"* e *"CGM no diabetes tipo 2 em insulina"*,
que foram parar em endocrinologia do esporte.

**"Onde está o conteúdo" decide o DESTINO, não o TIER.** Quando a chave também é
gatilho de regra, o gatilho manda.

## 🧹 A PALAVRA DE PERGUNTA VALIA 3 PONTOS, E EXPULSOU UM ARTIGO INTEIRO (2026-08-08)

Achado ao varrer, bloco a bloco, se algum conteúdo de Obesidade tinha sido
expulso pelo teto depois de a área ganhar 84k de nutrição. Um tinha, e era o
pior candidato possível: **o artigo de síndrome de dumping não chegava à
pergunta que diz "dumping"**.

```
"dumping tardio dois anos após bypass: como investigo?"
   bloco de DUMPING  (tema de   129 chars, 78 ocorrências da palavra) → 12 pts
   bloco de CIRURGIA (tema de 1.804 chars)                            → 13 pts  ← vencia
   bloco de NUTRIÇÃO (tema de 2.466 chars)                            → 13 pts  ← vencia
```

Chegavam **6** menções de dumping em vez de 85. A causa não é o teto: é que
`apos`, `anos` e `dois` caem dentro de um tema longo e lá valem **+3 cada**, a
mesma pontuação da palavra que descreve o assunto. **Tema longo é lista de
palavras-chave, e lista de palavras-chave casa quase toda pergunta da área.**

Conserto: as palavras de pergunta entraram em `VAZIAS`. `dumping` voltou de 6
para 85 ocorrências e o bloco certo vem em primeiro.

### E a metade que eu NÃO enviei, que é a lição de verdade

O conserto óbvio para "tema-lista vence tema-focado" é desempatar pelo tema
mais curto. Escrevi, passou na bateria, e **não fui em frente** — porque a
bateria não media aquilo (a mutação do desempate passava). Antes de manter,
rodei varredura diferencial em 25 perguntas realistas: **4 mudavam de bloco e
DUAS ficavam piores.**

- *"náusea com semaglutida"* perdia o artigo que **é** sobre eventos adversos
  gastrintestinais dos AR GLP-1 — cujo tema é longo — para o de farmacoterapia.
- *"hiponatremia de 118"* trocava o **algoritmo diagnóstico** pelo bloco do
  **idoso**, estreitando a população num caso em que a idade não foi dita. É
  exatamente o dano que a auditoria da tabela pediátrica já tinha achado.

Dois melhores e dois piores não é conserto, é cara-ou-coroa — e eu estaria
enviando um selo verde por cima. **Ficou o que mede; saiu o que empata.** Mesma
decisão de quando apaguei o `confere-alcance.js`: peneira que não distingue não
vira peneira só porque o número dela é bonito.

**Regra: mutação que passa é ordem de investigar, não permissão de enviar.** Se
a bateria não vê a mudança, ou eu acho o caso que a prova, ou ela não vai.

## 🧪 A PERGUNTA DE TESTE CARREGAVA A RESPOSTA NO BOLSO (2026-08-08)

Segunda cara do **acerto emprestado**, e esta é minha, de escrever teste. A
primeira (abaixo) era empate desfeito por ordem arbitrária. Esta é pior porque
parece rigor: eu tinha acabado de acrescentar 24 termos de nutrição ao roteador
e escrevi 15 perguntas novas para medi-los. Todas passaram. Rodei a mutação —
tirar o termo e exigir que a bateria reprove — e **seis passaram com o conserto
desfeito**.

O motivo é banal e por isso perigoso:

```
['jejum intermitente funciona para emagrecer?', 'Obesidade']   ← `emagrecer` já roteava
['dieta low carb na obesidade',                'Obesidade']   ← `obesidade` já roteava
['escore-Z do IMC na crianca',                 'Obesidade']   ← `imc` já roteava
['adocante aspartame faz mal?',                'Obesidade']   ← `adocante` cobria `aspartame`
```

A pergunta continha uma chave **antiga** que sozinha dava o destino certo. O
teste media o mapa de ontem e dizia "verde" sobre o de hoje. Note que a última
é a mais traiçoeira: `adocante` e `aspartame` eram **as duas novas**, e mesmo
assim a genérica escondia a nomeada — dentro do próprio lote recém-escrito.

**A regra que ficou: pergunta de teste de roteamento não pode conter nenhum
termo que já roteasse para o destino esperado.** A forma de conferir é
mecânica e leva 30 segundos — `git stash` no arquivo do roteador, rodar as
perguntas novas contra a árvore antiga, e toda que já devolver o destino certo
está emprestada:

```
git stash push lib/clinical-deep.js -q
node -e "…canonArea(p)…"   # quem já acerta aqui NÃO mede nada
git stash pop -q
```

Depois disso as perguntas viraram `posso indicar jejum intermitente?`,
`dieta low carb tem risco?`, `escore-Z de 2,5 na crianca`,
`aspartame causa cancer?` — todas devolviam `(vazio)` antes do conserto, e
todas reprovam quando a chave sai. **Doze mutações, uma chave por vez, doze
reprovações.**

Corolário que já vale para a próxima vez: **mutação em lote mente.** Mutei
`cetogenica` e `dieta cetogenica` juntas e a bateria reprovou, o que me deixaria
satisfeita — mas era a frase longa segurando tudo. Só ao mutar a curta sozinha
apareceu que ela não tinha nenhuma pergunta própria. É a mesma lição da fronteira
de palavra, logo abaixo: **mutação incompleta parece mutação.**

## 🔤 A SIGLA NUNCA PONTUAVA, E O BLOCO CERTO VINHA POR ACASO (2026-08-08)

Achado ao investigar uma regressão que eu mesma causei. `deepFor` filtra os
termos da pergunta por `length >= 4` — para tirar "com", "de", "em". Só que isso
derrubava junto **as siglas que decidem a pergunta**: `EHH`, `CAD`, `SOP`,
`PTH`, `GH`, `T4`.

Medido: *"EHH em idoso com glicemia 900"* pontuava só em `idoso` e `glicemia`.
**Quatro blocos empatavam em 4 pontos** e o desempate era a ordem de autoridade
do montador — o bloco certo vinha em primeiro **por acaso**, e parou de vir
assim que outro bloco entrou na frente dele na ordem.

Ou seja: o teste que eu tinha escrito para o EHH passava por coincidência, não
por acerto. **Empate desfeito por ordem arbitrária é acerto emprestado.**

### O conserto tem DUAS metades, e a segunda eu aprendi quebrando

1. **Token curto passa quando é termo clínico conhecido** (está em `TERMOS` ou
   `CANON`). Palavra que o mapa reconhece nunca é ruído, tenha o tamanho que
   tiver — e ruído genérico de 3 letras continua fora, porque não está no mapa.
2. **Sigla precisa de FRONTEIRA DE PALAVRA.** Ao deixar `CAD` pontuar, o
   casamento por substring passou a achar `cad` dentro de *"cadeia"*, *"década"*
   e *"aplicador"* — e *"paciente com CAD e pH 7,1"* devolveu o bloco de **DM1**
   em primeiro. Token de 3 letras num texto de 40 mil casa em quase tudo.

Conferido por mutação, uma de cada vez: desfazer (1) reprova; desfazer (2)
**sozinha não reprovava** — porque eu tinha mutado só a busca no texto e deixado
a fronteira no `tema`. Mutação incompleta é mutação que mente. Refeita nos dois
lugares, reprova.

## 🔀 UM EXTRATO PODE ALIMENTAR DUAS ÁREAS (2026-08-08)

A regra "o fármaco cede para a doença nomeada" está certa e é testada — mas
Obesidade guardava o **único** bloco da base sobre evento gastrintestinal de AR
GLP-1, e **7 das 9 linhas da tabela do artigo são de pacientes com DM2**. Medido:
*"DM2 em semaglutida com vômito, reduzo a dose?"* canoniza para Diabetes e o
bloco **não chegava**.

Dava para remendar com composto (`nausea com glp-1` → Obesidade), mas seria
mentira sobre a natureza do assunto: evento gastrintestinal de incretina
acontece nas duas populações. O campo `area` passou a aceitar **lista**.

⚠️ **Não é de graça:** o bloco entra inteiro nas duas áreas e ambas têm teto de
120k. Diabetes foi de 234k para 284k. Declare duas áreas só quando a pergunta
REAL chega pelas duas — e rode a bateria depois, porque foi exatamente essa
duplicação que expôs o defeito da sigla acima.

## 🔢 UM CAMPO, UM SIGNIFICADO — e o "100% auditado" que era 93% (2026-08-08)

O professor perguntou "% de extração?" e eu dei **três números seguidos, dois
errados**:

1. "Obesidade em 2/5 auditados" — errado: a cirurgia bariátrica **já** estava
   auditada e eu não contei;
2. "30/30, **100% auditados**" — errado ao contrário: contei como auditoria o
   que era **anotação do extrator**.

A causa: `auditoria` tinha **três formatos convivendo** — string do legado,
objeto com `achado` (auditoria de verdade) e objeto com `escopo`/`nao_extraido`,
que o extrator usava como bloco de notas. Cada contagem improvisada acertava um
formato e errava outro.

**O segundo erro é o perigoso**, e é a mesma família das peneiras cegas: um
"100% auditado" falso **encerra o assunto**. Ninguém volta a olhar o que já está
verde. Errar para menos custa uma conferência; errar para mais apaga o trabalho
que falta.

**Conserto em três camadas, porque contagem improvisada foi o que falhou:**

| camada | o que faz |
|---|---|
| origem | a nota do extrator mudou para o campo `extracao` |
| contagem | `scripts/status-auditoria.js`, único, com a definição num lugar só |
| trava | o mesmo script **reprova** `auditoria` malformada, e está no `ci-validate` |

**Regra do campo, daqui em diante:**
- `auditoria` → SÓ auditoria adversarial (string legada ou objeto com `achado`);
- `extracao` → decisões e limites de quem extraiu (o que ficou de fora, tabela
  pulada, discordância interna do artigo).

E a distinção que a trava faz de propósito: ela **exige o formato** e apenas
**informa a cobertura**. Exigir 100% de auditoria por CI só faria alguém marcar
o campo para o vermelho sumir — que é o oposto do que ele serve.

## 📉 O MEDIDOR DO FREIO SUBCONTAVA — agente que termina e não relata (2026-08-08)

O extrator da cirurgia bariátrica gravou o extrato **inteiro** (138 fatos, todos
com citação, `tema` escrito) e **morreu sem mandar a notificação**. `ListAgents`
não o via mais e o `subagent_tokens` dele nunca chegou.

**O medidor marcava 83%. A conta real era 96%.** Um agente inteiro — ~14% da
janela — sumia da soma, e eu teria lançado outro sobre capacidade inexistente.

É a mesma doença das peneiras cegas, e é pior num medidor de FREIO: ele erra na
direção que **libera**. Peneira cega dá selo verde; medidor que subconta dá sinal
verde.

**Conserto:** `--estimado`, que registra o gasto de quem não relatou **separado
do medido**. A calibração do TETO continua limpa (depende só de número real) e a
segurança usa a soma dos dois. O script mostra as duas linhas e diz que fração
do total é chute.

```
6 agente(s) relatado(s) · 1655k MEDIDO · 83%
+ 1 agente(s) que NÃO relataram · 270k ESTIMADO
= 1925k de ~2000k · 96% (14% disso é estimativa)
```

**Regra: ao ver `ListAgents` vazio com trabalho novo no disco, procure o agente
que não relatou e registre o gasto dele.** Extrato completo sem notificação
correspondente é o sintoma.

## 💊 A PALAVRA QUE SE DIGITA ≠ A PALAVRA QUE ESTÁ NO ARTIGO (2026-08-08)

Quinta ocorrência do mesmo padrão em um dia, e agora dá para nomear a família:

| o que o artigo escreve | o que o médico digita | devolvia |
|---|---|---|
| cetoacidose diabética | **CAD** | `""` |
| estado hiperglicêmico hiperosmolar | **EHH** | `""` |
| lipoproteína(a) | **Lp(a)** | `""` |
| craniofaringioma | **craniofaringeoma** | `""` |
| semaglutida, tirzepatida, liraglutida | **Ozempic, Mounjaro, Saxenda** | `""` |

Em todos, o conteúdo estava na base, verificado, e a palavra real não estava no
mapa. Os nomes comerciais são o caso mais gritante porque **o paciente também
escreve assim**: semaglutida tem 88 ocorrências em Obesidade, tirzepatida 29
(mais 26 no núcleo), e `ozempic`/`mounjaro` devolviam nada.

**O buraco é invisível para quem lê o código** — o mapa parece completo, porque
cada entrada dele está certa. Só medição com vocabulário humano acha, e é por
isso que `scripts/test-caminho-clinico.js` é escrito à mão (ver a nota sobre a
peneira de alcance que não pode existir).

**Ao extrair artigo novo, pergunte: como o paciente chama isso?** Sigla,
abreviação, nome comercial e grafia alternativa entram no mapa junto com o termo
técnico. Nomes comerciais entram com peso de FÁRMACO, então cedem para qualquer
doença nomeada na frase — "Ozempic em paciente com DM2 e DRC" continua indo para
Diabetes.

## 🕳️ O FATO QUE DECLARA A PRÓPRIA CEGUEIRA (2026-08-08)

O artigo de eventos gastrintestinais dos AR GLP-1 é de dez/2022 e **não trata**
de jejum pré-operatório, risco de aspiração nem gastroparesia estabelecida —
justamente a pergunta em que mais se erra hoje (a orientação da ASA é de
jun/2023, posterior).

O extrator fez duas coisas certas, e a segunda não estava no briefing:

1. **Não pôs esses termos no `tema`**, para o bloco não ser escolhido nessas
   perguntas;
2. **gravou um fato que declara o limite de escopo** — *"FORA desse escopo
   declarado … este documento não traz nenhuma recomendação, e não deve ser
   usado como…"*.

O (1) sozinho não bastaria: a pergunta chega a Obesidade por outras palavras, e
o bloco vem junto de qualquer jeito. Com o (2), a IA recebe **a declaração
explícita de que a fonte não sabe** — que é a única defesa contra confabular
quando o bloco é recuperado fora do escopo dele.

**Regra: quando um artigo é notoriamente omisso num ponto vizinho e perigoso,
grave um fato dizendo isso.** Silêncio parece cobertura; declaração de silêncio
é cobertura de verdade.

## 🆔 O fileId DO DRIVE TEM 33 CARACTERES — não corte ao montar briefing (2026-08-08)

Passei `1aTQRBGfXP56X1QlWEPb` (20 chars) no briefing de extração; o real é
`1aTQRBGfXP56X1QlWEPb8M5VFmD-ZTcrX`. O agente não conseguiu baixar do Drive,
achou o completo em `fila-extracao.json` e seguiu — mas gastou rodadas nisso, e
se tivesse "consertado" adivinhando teria baixado outro artigo.

`verifica-extracao.js` resolve o texto por `ext.fileId`, então o ID errado
quebraria a verificação depois. **Copie o ID de `fila-extracao.json` ou do
`manifest.json`, sempre inteiro.**

## 🛑 O GERADOR RECUSA EXTRATO VAZIO, E ISSO ME SALVOU (2026-08-08)

Rodei `monta-base-profunda.js` com um agente de extração ainda no meio do
trabalho. Ele tinha criado o arquivo do extrato com **0 fatos**, e o gerador
reprovou: *"extrato sem nenhum fato · A verificação REPROVOU — nada será
gerado."*

Sem essa recusa eu teria assado na base um artigo vazio e publicado o resultado
como se estivesse completo. **Regra: com agente de extração rodando, remontar a
base só depois da notificação de término** — arquivo que já existe no disco não
quer dizer trabalho terminado.

## 📏 CONDIÇÃO DE COLETA: A REGRA GANHOU GUARDA, E A GUARDA SÓ FICOU BOA NA 3ª TENTATIVA (2026-08-08)

A regra estava no cofre e não tinha nenhuma verificação:
`scripts/test-coleta-nucleo.js` agora a aplica no `ci-validate`.

**Três versões, e as duas primeiras mentiam:**

1. **Ruído.** Marcava 11 entradas, 7 eram lixo — casava "insulina" em
   *"prescrever glucagon para todos em insulina"* (fármaco, não exame) e "GH" em
   *"tratar com GH"*. Conserto: exigir **contexto de dosagem** antes do analito
   (dosar, colher, rastrear, "diagnóstico bioquímico por"…).
2. **Distância.** Procurava a condição em QUALQUER lugar da entrada — e entrada
   de núcleo tem até 2 000 caracteres. Apaguei *"pela manhã, sentado, SEM
   restringir sódio"* do hiperaldosteronismo para ver a peneira reprovar e **ela
   passou**: a palavra "sódio" reaparecia 900 caracteres adiante, em *"restrição
   de sódio (<5 g de sal/dia)"*, que é TRATAMENTO. Conserto: janela de 130
   caracteres em volta do analito.

**Condição de coleta que não está ao lado do exame não é condição de coleta, é
coincidência de vocabulário.**

E a peneira carrega **controle positivo**: as entradas de hiperaldosteronismo e
de incidentaloma adrenal declaram a coleta e não podem ser marcadas. Sem
controle positivo não dá para distinguir peneira limpa de peneira cega — que é o
defeito que já cegou três scripts deste repositório.

### A lacuna que ficou, e por que não a consertei

A entrada de **feocromocitoma** manda pedir metanefrinas plasmáticas livres e
**não diz em que posição colher** — e a posição é a causa clássica de
falso-positivo desse rastreio, que manda o paciente para tomografia e teste
genético à toa.

**Não há nenhum artigo de feocromocitoma no acervo** (conferido na base
profunda inteira). Escrever a condição de memória é exatamente o que este
projeto proíbe. Está registrada como `PENDENTES` dentro do próprio script — em
código, não em promessa —, e sai de lá quando entrar material.

## 🚫 A PENEIRA DE ALCANCE QUE EU TENTEI ESCREVER NÃO PODE EXISTIR (2026-08-08)

Quatro áreas passam do teto de 120k (Diabetes 234k, Endocrinopatias 170k,
Lípides 150k, Neuroendocrinologia 137k) e nelas **bloco não escolhido é bloco
que não existe**. Quis automatizar a conferência: para cada bloco, montar uma
pergunta e ver se ele volta.

**Escrevi duas versões e as duas passavam com teto de 20 000**, o que é
impossível se estivessem medindo alguma coisa.

O motivo é estrutural: `deepFor` dá **prioridade absoluta ao bloco mais
relevante** e o CORTA em vez de pulá-lo. Qualquer sonda que eu derive *do
próprio bloco* — do `tema` ou do vocabulário exclusivo do texto — torna aquele
bloco o mais relevante, e ele sempre volta. A medição é tautológica.

O caso real é o oposto: o EHH sumiu porque a pergunta usava uma sigla que **não
está no bloco**, e as palavras que ela tinha ("idoso", "glicemia") casavam
melhor com os irmãos. Detectar isso exige saber que médico escreve "EHH" para
"estado hiperglicêmico hiperosmolar" — **conhecimento de domínio, não extraível
do texto por máquina.**

**Apaguei o script em vez de versionar um selo verde que mede tautologia.** O
que protege de verdade é a bateria escrita à mão em
`scripts/test-caminho-clinico.js`, com a sigla e a grafia que o médico usa. Foi
ela que achou, na mesma sessão, `Lp(a)` sem rota com **45 ocorrências** na base
— `lipoproteina(a)` roteava, mas ninguém digita isso.

**Regra: automatize a peneira quando a máquina souber o que procurar. Quando o
sinal é vocabulário humano, a bateria é escrita à mão, e isso não é preguiça —
é a única coisa que funciona.**

## 📡 O RELATO DO AGENTE ERRA PARA OS DOIS LADOS (2026-08-08)

Já estava registrado que agente exagera achado. Hoje apareceu o **oposto**, que
é mais perigoso porque não levanta suspeita: o auditor do DM1 listou os termos
de roteamento faltantes e deu `glucagon nasal`, `lua de mel` e `remissão
parcial` como **"já roteiam corretamente"**.

Medi os três: **devolviam vazio**. Como eu estava conferindo a lista dele de
qualquer jeito, achei — mas se tivesse aceitado a parte "está tudo bem" do
relato sem medir, os três teriam ficado mudos indefinidamente.

**Conferir a acusação e conferir a absolvição custam o mesmo.** Ao processar
relato de agente, meça as duas colunas.

No total eram **nove** assuntos do Seminar de DM1 com conteúdo na base e
`canonArea` devolvendo `""` — incluindo `alça fechada`, que o núcleo chama de
método **preferido** no DM1 em todas as idades (ADA 2026).

## 🫥 O SÍMBOLO QUE VIROU BYTE INVISÍVEL (2026-08-08)

O extrator de PDF trocou `≥` por **U+0002** em oito lugares do artigo de
pré-diabetes. O efeito no extrato:

> "IMC de 25,0 a 29,9 para sobrepeso e **30** para obesidade"

quando a fonte diz **≥30**. O corte virou PONTO em vez de PISO — quem tem IMC 34
deixa de ter obesidade pela leitura do fato. O mesmo apagou o `≥` de
`≥150 min/semana` e dos três porteiros da metformina (`IMC ≥35`, `jejum ≥110`,
`HbA1c ≥6,0%`).

⚠️ **Nenhuma peneira pegava, e não é descuido delas:** `norm()` normaliza aspas,
travessões e espaços, mas não toca em caractere de controle. A citação resolve,
o hash confere, o verificador aprova — e o operador de comparação simplesmente
não está lá. É primo da âncora ambígua: **a prova está íntegra e mesmo assim diz
outra coisa.**

`scripts/confere-controle.js` mostra onde olhar, priorizando o que está colado
em número (que é o que muda conduta). **Ele avisa e não reprova de propósito**:
o conserto exige abrir o PDF e decidir qual símbolo era (`≥`, `≤`, `±`, `→`), e
isso é leitura humana.

Varrido o acervo inteiro: **1 artigo, 8 ocorrências, todas `≥`, todas já
corrigidas.** Rodar ao extrair artigo novo.

E o contraexemplo que impede o conserto automático burro: no mesmo artigo,
"TRIPOD … IMC 30" está **certo sem** o `≥` — o cabeçalho da tabela diz
`bmi at entry, mean (sd)`, então ali 30 é média, não corte.

## 🧪 MUTAÇÃO NO DEFEITO QUE VOCÊ ACABOU DE CONSERTAR (2026-08-08)

Consertei uma cegueira real do `deepFor`, escrevi `scripts/test-caminho-clinico.js`
com **46 medições**, reintroduzi o defeito por mutação para conferir a rede — e
**as 46 passaram alegremente.**

Peneira que não pega o defeito que acabou de ser consertado não é rede, é
enfeite. E o motivo era de FORMULAÇÃO: eu media "o bloco chega?" quando o que
discrimina é "**qual bloco vem primeiro?**". Diabetes tem 232k contra teto de
120k — o bloco existir não quer dizer nada; ele ser escolhido é tudo.

Com a cegueira, *"Pré-diabetes pode reverter sozinho?"* devolvia o bloco de
hiperglicemia por **corticoide** em primeiro, e o de pré-diabetes sumia inteiro.
Essa é a medição que virou teste.

**Regra: todo conserto ganha uma mutação, e a mutação tem de REPROVAR antes de o
conserto ser considerado feito.** Já falhou assim três vezes hoje (a M4 das
ressalvas, o teto do bloco clínico duas vezes).

## 🔎 A CEGUEIRA DO `deepFor`: o nome da área era removido como SUBSTRING (2026-08-08)

Achado pela auditoria do pré-diabetes. A linha era:

```js
const alvo = deacc(tema || area).replace(deacc(canon), ' ');
```

`String.replace` com padrão de TEXTO casa **substring** e troca só a **primeira**
ocorrência. Em Diabetes:

```
"pre-diabetes pode reverter sozinho?"  →  "pre-  pode reverter sozinho?"
```

e o que sobrava, `pre`, morria no filtro de 4 caracteres. A palavra mais
discriminante da pergunta valia **zero** na escolha do bloco. `canonArea`
acertava a área sempre — a cegueira era só na seleção do bloco, que é onde
ninguém olhava.

Conserto: tokenizar **preservando o hífen** e derrubar o nome da área só quando
ele é token inteiro. E emitir cada composto **também partido** (`basal-bolus` →
`basal-bolus`, `basal`, `bolus`), senão o conserto seria troca e não ganho: um
bloco que escreve "basal e bolus" deixaria de casar.

## 🔗 O HASH PROVA QUE O TEXTO NÃO MUDOU — NUNCA QUE ELE VEIO DO LUGAR CERTO (2026-08-08)

Dois fatos **pediátricos** citavam a tabela de **ADULTO**, com `cit_sha`
conferindo e `verifica-extracao.js` aprovando. Não era erro de digitação: as
duas tabelas repetem linhas inteiras, palavra por palavra.

**A causa é estrutural e vale para a base toda.** `lib/citacao.js › referenciar`
localiza a citação com `indexOf(alvo, 0)` — **ancora sempre na PRIMEIRA
ocorrência**. O extrator original tinha a trava certa (um marco de
desambiguação, com comentário explícito de que "as tabelas de adulto e de
criança repetem linhas inteiras") e **a migração para offset a desfez em
silêncio**. Como a tabela de adulto vem antes no artigo, todo texto repetido
migrou para ela.

E o hash não pega, por construção: as duas ocorrências resolvem para o mesmo
texto, logo para o mesmo hash.

`scripts/confere-ancoragem.js` mede isso, e está no `ci-validate`. Medido em
4.441 citações: **71 ambíguas, 0 de risco.**

**A triagem é o que torna a peneira usável.** Ambíguo não é errado:
- **benigno** (a maioria) — recomendação impressa no quadro-resumo e de novo no
  corpo. Texto igual, sentido igual, tanto faz onde ancora. Só avisa.
- **de risco** — o fato **fala de população** (criança/adulto/gestante) e ancora
  na 1ª ocorrência de um texto repetido. É o padrão exato do defeito. **Reprova.**

Saída para quem conserta: abrir as duas ocorrências e decidir. Âncora certa →
marcar o fato com `cit_ancora_ok: true`. Errada → reancorar e estender a citação
até um trecho **único**. A marca existe porque **peneira tem de convergir**:
sem ela, o fato já conferido seria acusado para sempre, e peneira que grita o
que já se sabe correto morre de ser ignorada.

### ⚠️ E a peneira nova quase mentiu na primeira versão

Ela contava ocorrências **pedaço a pedaço** e acusou um fato da diretriz de
obesidade cujo 1º pedaço é `é recomendada a redução sustentada de pelo menos` —
que aparece duas vezes, uma seguida de **5%** e outra de **10%**. Parecia o
achado perfeito. Mas a citação tem **dois** pedaços com elisão declarada, e o
segundo traz "5% do peso… risco DASCV moderado": **junta, ela identifica um
lugar só e prova o número.**

A ambiguidade é da **sequência inteira**, não do pedaço isolado. Contar pedaço
super-relata — e peneira que grita demais é ignorada tão depressa quanto peneira
cega. Corrigido, o total caiu de 91 para 71, e as de risco de 8 para 4 (as 4
restantes conferidas à mão e marcadas).

## 🕶️ PENEIRA CEGA É PIOR QUE PENEIRA AUSENTE — a terceira reincidência (2026-08-08)

A migração das citações para referência (`cit` + `cit_sha`) esvaziou o campo
`citacao`. **Três peneiras liam esse campo e passaram a medir o nada** —
`cobertura-extracao.js`, a sub-peneira `CABEÇA_SOLTA` dentro dela, e agora
`scripts/proporcao-citada.js`, achado pelo auditor do exercício no DM1.

O padrão é sempre o mesmo e é o que o torna perigoso: **a peneira não quebra,
ela ATESTA.** O `proporcao-citada.js` imprimia `✓ nenhum extrato acima de 55%`
somando zero de 27 extratos. Se tivesse dado erro, alguém teria consertado.

Regra que fica: **toda peneira precisa de uma trava que a impeça de dar selo
verde sobre medição vazia.** A do `proporcao-citada.js` é literal — se TODOS os
extratos medirem 0%, ele sai com código 1 dizendo que isso é cegueira, não
limpeza. Ao mudar o formato de um dado, procure quem o LÊ antes de comemorar o
relatório limpo.

## ⚖️ AO CONSERTAR UMA PENEIRA CEGA, NÃO TROQUE O ALARME FALSO PELO SILÊNCIO

Consertado, o `proporcao-citada.js` acusou seis extratos entre 57% e 72% e
gritou "citado verbatim num repositório PÚBLICO". **Era mentira, e na direção
que assusta.** Depois da migração o JSON versionado guarda `[[0,418,271]]` e um
hash: quem clona e não tem o artigo não reconstitui uma palavra.

São **dois números diferentes**, e confundi-los era o erro:

| | o que é | o que faz |
|---|---|---|
| **EXPOSTO** | citação gravada como TEXTO no JSON | risco real de direito autoral · **reprova** |
| **COBERTO** | união de tudo, inclusive só-referência | dependência do artigo · **informa** |

Hoje EXPOSTO é 0% em todos os 27. COBERTO chega a 72% e é sinal editorial
("o extrato virou quase uma tradução"), não jurídico. Antes de reescrever,
conferi os dois lados: `test-citacao-nao-publicada.js` passa, e o
`lib/clinical-deep-data.js` — que É versionado — é gerado só de `f.afirmacao`.

## 📐 A CONTA DE COBERTURA É DE UNIÃO, NUNCA DE SOMA

As auditorias estendem muitas citações a partir de outras, então sobreposição é
regra. Somar comprimentos conta o mesmo trecho duas vezes e passa de 100%. E
como um fato pode ancorar na base 0 ou na 1 (sem hífen de quebra), cujos offsets
não são comparáveis, tudo é resolvido para TEXTO e relocalizado numa régua só.

## 🎯 TESTE QUE PROCURA PALAVRA-CHAVE NUMA JANELA REPROVA O ACERTO (2026-08-08)

O `test-teto-diretrizes.js` reprovou **três vezes** com o bloco CERTO em
primeiro lugar: janela de 70 caracteres (os `tema` cresceram), `[^—]` (o `tema`
tem travessão), janela de 240 (uma frase nova caiu depois dela).

Não era o tamanho da janela — era a **formulação**. O teste quer afirmar "veio o
bloco certo", e isso se verifica por **IDENTIDADE** (comparar o cabeçalho
devolvido com o `tema` esperado), não caçando uma palavra num pedaço do
cabeçalho. Reformulado assim, e conferido por mutação: fazer o `deepFor` PULAR o
bloco que não cabe volta a reprovar, mostrando MODY no lugar da cetoacidose.

## 🚦 RELATO DE AGENTE É PISTA, NÃO PROVA — meça você mesmo

O auditor do corticoide entregou um pacote de roteamento medido: "base GIH 6/12
→ 11/12, Adrenal 15/15, dano zero". Montei **bateria própria**
(`scratchpad/bateria-caminho.js`) e a minha linha de base deu **3/12**, não
6/12. Não é contradição — são perguntas diferentes —, mas é a razão de o número
que vale ser o medido aqui. Já houve agente relatando "regressão passa" quando
não passava.

E a bateria própria pegou **dois danos que o relato não tinha**: promover
`glicemia`/`hiperglicemia` a peso de doença sequestrava "hiperglicemia na
acromegalia", e promover `insulina` sequestrava "obeso em insulina: indico
bariátrica?". Daí o quarto degrau de peso (abaixo).

**A bateria tem duas metades, e a segunda é a que importa:** alvos (resposta
certa conhecida) e **sentinelas**, medidas por MOVIMENTO contra um instantâneo —
a pergunta pode estar hoje numa área discutível, mas o pacote não pode ser o que
a muda.

## 🔋 FORÇA MÁXIMA COM FREIO EM 85% — e o medidor, porque eu não enxergo o painel (2026-08-08)

Regra do professor, válida **até o fim da extração/auditoria**: rodar a todo vapor
e **recuar aos 85% do consumo**, voltando à força máxima quando a janela resetar.

⚠️ **O percentual está no painel DELE, não na minha sessão.** Sem medir, "recuar
aos 85%" é palpite — e o palpite já falhou uma vez, custando 4 agentes mortos no
meio do trabalho. O que eu SEI medir é o `subagent_tokens` que cada agente relata
ao terminar. Daí o `scripts/orcamento-agentes.js`:

```
node scripts/orcamento-agentes.js                 # estado e veredito (saída 2 = freio)
node scripts/orcamento-agentes.js --soma 253751   # registra um agente que terminou
```

O teto de 2,0 M de tokens por janela é **calibrado, não oficial**: vem da única
observação real que existe — a janela estourou com 8 agentes rodando quando o
painel marcava 92%, somando ~2,0 M. Na conferência seguinte o script marcou 58%
com o painel em 57%. É grosseiro e deliberadamente conservador: **errar para baixo
custa uma pausa; errar para cima mata agente no meio e perde tudo o que gastou.**

O freio é o **passo zero** da rotina horária. Ao bater 85%: não lançar agente
novo, deixar terminar o que já roda, commitar e encerrar em silêncio.

E a lição de como isso deu errado na primeira tentativa: lancei **8 agentes de uma
vez**, o limite de 5 horas estourou no meio, e **4 morreram com o trabalho pela
metade**. Agente morto não devolve nada — os tokens que ele gastou viram zero.

**Lote grande demais não é força máxima, é desperdício máximo.** A força está no
trabalho CONCLUÍDO, e um lote só é bom se couber inteiro no orçamento restante.
Melhor 5 que terminam do que 8 que morrem aos 60%.

**O que salvou o que dava para salvar** foi a convenção da pasta isolada
`scratchpad/acervo/trabalho/<fileId>/`:

- os **9 textos-fonte já baixados** sobreviveram — e o download do Drive + extração
  do PDF é a parte cara e lenta;
- **2 extratos parciais** (118 e 116 fatos) sobreviveram **conferidos, 0
  reprovados**, e um agente novo pôde CONTINUAR em vez de recomeçar.

**Ao relançar depois de uma queda por limite:** antes de disparar, rode um
inventário das pastas de trabalho (texto presente? extrato parcial? quantos
fatos?) e mande o agente **continuar**, não recomeçar. O prompt tem de dizer, com
todas as letras, "NÃO apague o que está lá, ACRESCENTE" e "o texto já está
baixado, não vá ao Drive".

**Ordem de prioridade ao escolher o lote:** primeiro os que têm trabalho parcial
salvo (o token já gasto se aproveita), depois os que têm o texto baixado, e só
então os que começam do zero.

## 📚 A CITAÇÃO NÃO É MAIS PUBLICADA — e continua sendo a prova (2026-08-08)

Duas exigências certas, juntas, produziram uma terceira coisa que nenhuma das
duas pediu:

- extrair EXAUSTIVAMENTE (o professor pediu "100% das informações");
- exigir CITAÇÃO LITERAL para cada fato (a garantia anti-alucinação).

Somando as citações de um extrato, **72% de um artigo Elsevier por assinatura
estava reconstituível verbatim** neste repositório, que é PÚBLICO. Cinco extratos
passavam de 55%. Nenhum dos artigos é open access.

**A saída não podia ser encurtar a citação** — seria trocar risco jurídico por
risco clínico, e o clínico é pior. A saída foi separar PROVA de PUBLICAÇÃO:

```json
"cit":     [[0, 12045, 236]],        // base, offset, tamanho no texto-fonte
"cit_sha": "a3f9c2…"                 // hash do texto literal resolvido
```

O texto continua em `scratchpad/acervo/textos/`, que está no .gitignore. Quem tem
o artigo resolve e confere tudo o que se conferia antes; quem não tem, não ganha
o artigo de graça. **A prova ficou MAIS forte**: deslocar o offset em 1 caractere
agora reprova, o que o `includes` de antes não pegava.

**No fluxo de trabalho:** o agente extrator continua escrevendo `citacao` com o
texto — é o jeito natural, e o verificador aceita as duas formas. Antes de
commitar, rode:

```
node scripts/protege-citacoes.js     # troca texto por offset+hash
node scripts/mostra-citacao.js <extrato> [n|--busca "termo"]   # ler a prova localmente
```

`scripts/test-citacao-nao-publicada.js` (no `ci-validate`) reprova se um extrato
RASTREADO ainda tiver texto. Esquecer publica o artigo, e ninguém percebe.

**O que continua versionado, e por quê:** as citações dentro do campo `conflito`
(~383 caracteres por artigo, menos de 1% de cada um). Elas são o aviso de
segurança entregue à IA em tempo de execução — sem elas o bloco chega sem
ressalva.

## 🕶️ PENEIRA CEGA DEVOLVE "✓" SEM TER OLHADO (2026-08-08)

Ao migrar as citações, rodei `cobertura-extracao.js` e o relatório veio **limpo**.
Eu quase comemorei. As peneiras liam `f.citacao`, que tinha acabado de sumir do
JSON: elas não acharam nada porque não tinham o que ler.

**Limpo era o sintoma, não o resultado.** Quando um campo que uma verificação
consome muda de forma, a verificação não falha — ela emudece, e o silêncio se
parece com aprovação. Hoje `cobertura-extracao.js` reclama alto quando não
consegue resolver a citação, em vez de aprovar por omissão.

**A regra:** ao mudar o formato de um dado, procure TODO consumidor
(`grep -n "\.campo"`) e confira se o número de achados MUDOU no sentido esperado.
Verificação que passa a achar zero logo depois de uma migração está quebrada até
prova em contrário.

## 🚪 AUDITE O CAMINHO, NÃO SÓ O CONTEÚDO (2026-08-07)

A auditoria da hipofosfatasia devolveu 15,4% de erro semântico e **zero
inversões clínicas** — e mesmo assim concluiu que *"como está hoje, a base pode
levar alguém a dar bisfosfonato a quem não deve"*. Nenhum fato errado. Três
defeitos de **caminho**:

1. a pergunta do médico não canonizava para nenhuma área (`"osteoporose"` → `''`);
2. o chat não mandava a pergunta como `grounding`, então **nunca** recebia base
   profunda — em nenhum tema;
3. quando o bloco chegava, o cabeçalho da ressalva mandava preferir o núcleo,
   exatamente onde a fonte contraindica o que o núcleo recomenda.

**A regra:** extração verificada não é entrega. Depois de extrair, teste a
CADEIA com a pergunta que um médico faria de verdade — em português, com
vinheta, com o termo decisivo no meio da frase:

```
node -e "const d=require('./lib/clinical-deep');
const q='<a pergunta real>'; console.log(d.canonArea(q), d.deepFor(q,120000,q).length)"
```

Se der `'' 0`, o artigo não existe para quem pergunta. **Ao mandar auditar, peça
também:** *"que pergunta um médico faria para precisar deste artigo, e ela chega
até ele?"*

## 🕰️ A RESSALVA ENVELHECE — e quanto melhor a varredura, mais depressa (2026-08-07)

O campo `conflito` é uma **fotografia do núcleo no dia da leitura**. A varredura
CORRIGE o núcleo (é metade do objetivo dela), e no instante em que corrige, a
ressalva do artigo que motivou a correção passa a descrever um núcleo que não
existe mais. Medido: **6 das 13 ressalvas** citavam texto já substituído — a do
prolactinoma mandava sobrescrever uma entrada **já certa**.

**A trava é a mesma dos fatos: citação literal, conferida.** Ao escrever ou
mexer num `conflito`, preencher:

- `conflito_direcao` — **obrigatório, sem padrão**: `nucleo_prevalece` |
  `fonte_prevalece` | `lacuna` | `misto` | `alinhado`. O montador reprova sem ele.
- `nucleo_citado` — trechos que a ressalva atribui ao núcleo, **verbatim**. É o
  que quebra quando o núcleo muda.
- `nucleo_ausente` — para `lacuna`: se o termo passar a existir, a lacuna acabou.
- `nucleo_prevalece_porque` — exigido quando a ressalva contém proibição e a
  direção é `nucleo_prevalece`.

**Depois de corrigir o núcleo a partir de um artigo, volte no `conflito` daquele
artigo.** Rode `node scripts/confere-ressalvas.js` (está no `ci-validate`).

## 🧪 TESTE QUE CONFERE CONSISTÊNCIA NÃO CONFERE CORREÇÃO (2026-08-07)

Descoberto testando por mutação a própria correção acima. Troquei o
`conflito_direcao` da hipofosfatasia de volta para `nucleo_prevalece` — a
inversão original, a que entrega contraindicação sob ordem de ignorá-la — e
**todos os testes continuaram verdes**. Porque eles conferiam que o cabeçalho
entregue bate com o campo declarado, e o cabeçalho **muda junto com o campo**.

E não dava para consertar com mais asserção: a **mesma linguagem de proibição
aparece nas duas pontas**. Na hipofosfatasia é a fonte que proíbe e ela tem de
vencer; no PTDM de 2016 é a fonte que manda evitar iSGLT2 e ela tem de perder
para o ADA 2026 do núcleo. Nenhum teste distingue os dois — só julgamento clínico.

**A saída, quando o certo não é derivável:** não finja que é. Exija que o
julgamento fique **escrito** (`nucleo_prevalece_porque`) e falhe sem ele. Não
impede o erro; impede que seja cometido de passagem. E **diga no próprio teste o
que ele não prova** — asserção que não pode falhar é pior que asserção nenhuma,
porque compra confiança sem entregar nada.

## 🎣 RECUPERAÇÃO FALSA: o perigo não é o que o fato diz, é o que ele responde (2026-08-07)

Modo de falha descoberto na auditoria da tireoide, e que nenhuma das quatro
camadas anteriores mede.

Nenhum dos 218 fatos afirmava "dar iodo antes da tionamida" — três diziam
explicitamente o contrário. Mas:

- **um** fato continha a frase *"o iodo for administrado primeiro"* (correto: é
  a ordem entre iodo e **lítio**, terapia alternativa de uso incomum). Numa base
  indexada, é ele que volta para *"qual a ordem do iodo na tempestade?"*;
- **três** fatos de dose de iodo não tinham marcador de ordem nenhum — e a fonte
  **tinha** o marcador na mesma célula de tabela. O fato irmão do SSKI preservou;
  o do Lugol perdeu. Assimetria dentro do mesmo extrato.

**A regra:** num acervo atomizado, todo fato precisa sobreviver a ser lido
SOZINHO. Fato de dose de um fármaco cuja ORDEM importa tem de carregar a ordem.
Fato de posologia cuja indicação tem porteiro (diagnóstico, população, fase) tem
de carregar o porteiro — foi o mesmo defeito no NTIS, onde a posologia de
hormônio flutuava ao lado da mensagem "não trate o eutireoidiano doente".

**Ao mandar auditar, peça explicitamente:** *"o que este fato responde se for
recuperado sozinho, sem os vizinhos?"*

## ⏰ Rotina horária que mantém a sessão viva (2026-08-07)

*"mantenha sempre a sessão ativa"*. O contêiner é recuperado por inatividade, e
com ele param os agentes e se perde o estado de trabalho. Criada a rotina
**`Endodirect — varredura clínica`**, que dispara **de hora em hora nesta mesma
sessão** (não abre sessão nova — o contexto continua).

**A ordem de prioridade que ela segue**, sempre nesta ordem:
1. processar resultado de agente pendente (conferindo as acusações graves no
   texto-fonte antes de aceitar — auditor erra);
2. auditar os extratos que ainda não têm o campo `auditoria`, **priorizando por
   risco clínico do assunto, não por tamanho**;
3. só então extrair artigo novo, começando pelas áreas sem nenhum bloco.

**⚠️ LIMITAÇÃO REAL da rotina: ela roda SEM conectores MCP.** As sessões que ela
dispara não têm Google Drive nem GitHub. Consequências práticas:
- **não consegue baixar artigo novo do Drive** (a etapa 3 fica bloqueada);
- **não consegue abrir nem dar merge em PR** — ou seja, **não deploya**.

O que ela FAZ bem: auditoria (os agentes trabalham em arquivo local), correção de
extrato, verificação, remontagem da base, commit e push para o branch. O trabalho
se acumula no branch e vai para produção na próxima sessão viva.

Para a rotina ganhar conectores, ela precisa ser criada pela interface de
Routines do claude.ai, não por aqui.

## 🚀 Deploy AUTORIZADO em pé, sem perguntar (2026-08-07)

*"pode ir deployando sem falar comigo"* — dito depois de eu segurar em produção,
esperando aprovação, uma correção de conteúdo clínico que podia levar alguém a
corrigir sódio rápido demais. **A autorização é permanente e vale para o
trabalho normal.**

**O que NÃO muda:** deploy só depois de `ci-validate` + harness A/B em Chromium
(e, para mudança de aparência, print). A autorização remove a espera pela
aprovação, não a conferência.

**O que continua exigindo pergunta**, porque é decisão dele e não minha:
mudança de preço, de regra de acesso/liberação de curso, envio de e-mail em
massa, e qualquer coisa que apague dado de aluno.

**A lição por trás:** havia correção clínica pronta e testada parada no branch
enquanto a versão errada rodava em produção. Segurar por educação tem custo — e
naquele caso o custo era clínico.

## 🕳️ A QUARTA camada: erro de OMISSÃO não deixa rastro (2026-08-07)

A auditoria adversarial do consenso de prolactinoma achou 9 erros de sentido em
175 fatos (5,1%). **Nenhum deles foi o achado que importou.**

O artigo tem **151 recomendações graduadas**. O extrato cobria as primeiras e
**parou em "Aggressive prolactinomas"**. Gestação (15 recomendações),
criança/adolescente, doença psiquiátrica, menopausa, pessoa trans e doença renal
crônica ficaram **inteiramente de fora** — e o campo `tema` do extrato
**anunciava todos eles**.

**Por que nenhuma camada existente pegava isso:**

| camada | o que mede | por que passa |
|---|---|---|
| `verifica-extracao.js` | a citação existe no PDF? o número bate? | o que está lá está certo |
| autoconferência do agente | o mesmo | idem |
| auditoria adversarial | o sentido do que está lá | audita o que existe |

Um fato errado alguém contesta. **Uma seção ausente é invisível** — e quem
consome o extrato lê o `tema` e supõe cobertura completa.

`scripts/cobertura-extracao.js` é a peneira que faltava, e virou
**pré-requisito do montador** (como a etapa 3), não relatório opcional:

1. **COBERTURA** — recomendações graduadas no PDF × fatos que declaram força.
2. **PROMESSA** — cada tema anunciado no campo `tema` aparece em algum fato?
3. **CITAÇÃO TRUNCADA** — citação terminada em preposição, conjunção ou hífen.
   Ela passa no verificador e **não sustenta a afirmação**. Dois fatos tiveram de
   ser apagados por isso: o PDF de duas colunas parte a frase no meio, e o
   pedaço que sobra ("…in patients aged", "…and are of low concern for") vira
   lastro falso. 13 dos 19 extratos têm alguma citação assim.

**Regra:** ao mandar extrair, dizer explicitamente para não usar citação partida
e para preservar população e qualificadores ("men", "children",
"microprolactinoma", "rarely", "although", "potentially") — foi por perder esses
que 6 dos 9 erros de sentido entraram.

## 🩺 A terceira camada pagou: 2,3% de erro SEMÂNTICO num extrato aprovado (2026-08-07)

O extrato da Diretriz Internacional de SOP 2023 passou nas duas primeiras
camadas: verificador mecânico (256/256 citações existem no PDF, todo número da
afirmação aparece na citação) e autoconferência do extrator. A auditoria
adversarial auditou **os 256 fatos** e achou **6 não-OK — 2,3%; 3,3% no
subconjunto de alto risco**.

### O erro que justifica a camada inteira

Fato [232]: *"letrozol é 1ª linha; **clomifeno associado a metformina**,
gonadotrofinas ou cirurgia ovariana têm papel principalmente de **segunda
linha**"*. A fonte diz: *"Letrozole is the preferred first line pharmacological
infertility therapy, **with clomiphene in combination with metformin**;
gonadotrophins or ovarian surgery primarily having a role as second line
therapy."*

**O ponto e vírgula é o divisor.** Clomifeno+metformina é aposto da 1ª linha, não
da 2ª. A citação é literal e correta — a leitura é que inverteu. **Nenhuma
camada mecânica pega isso.**

E o dano seria clínico: o letrozol é off-label em vários países, então rebaixar
a via ORAL empurra o clínico direto para gonadotrofina ou cirurgia, removendo a
alternativa barata e segura — o oposto do que a diretriz quer.

### Onde os erros se concentraram

Os dois graves ([232] e o AMH sem "em adultas") vieram da **Discussion**, não das
tabelas de recomendação. Em texto corrido a qualificação mora na frase seguinte
ou depois de um ponto e vírgula. **Gate para as próximas levas:** fato originado
em Abstract/Discussion exige leitura do parágrafo inteiro e dois testes
explícitos — *"vale para adolescente?"* e *"esta frase atribui linha de
tratamento?"*.

### ⚠️ Minha própria instrução injetou uma premissa falsa

Mandei o auditor conferir "ultrassom não diagnostica dentro de 8 anos da
menarca". **Esse prazo não existe neste artigo** — é da diretriz de 2018. O
auditor não engoliu e me corrigiu. Lição: o prompt do auditor também é fonte de
erro, e um auditor que só confirma o que o chefe sugeriu não serve.

### Melhoria estrutural pendente

O extrato **não registra a categoria** da recomendação. A diretriz separa
evidência (EBR), consenso clínico (CR) e ponto de boa prática (PP, "evidence not
sought") — e o formato atual entrega os três iguais para a IA. Levar `tipo` e
GRADE como campos do fato.

## 🎨 Mudança de APARÊNCIA se confere com print, não com teste (2026-08-07)

O `ci-validate` e o harness A/B em Chromium provam que o app **sobe** e que o
bloco grande executa até a última linha. **Nenhum dos dois vê se ficou bonito** —
que foi exatamente a reclamação do professor sobre os ícones dos cursos.

Ao desenhar as capas, três glifos passaram em toda verificação e estavam errados
na tela: a tireoide virou dois círculos, o osso virou um halter de academia e a
adrenal virou outra gota, indistinguível da do diabetes. Só apareceu quando
montei uma bancada que renderiza os candidatos lado a lado, no tamanho real, e
tirei print.

**O procedimento:** extrair o CSS e o JS reais do `index.html` (nunca reescrevê-los
no harness — senão se testa outra coisa), renderizar em Chromium, tirar print
**nos dois temas** e **na largura de celular**, e olhar. Foi assim que apareceu
também que o card de 176 px fixos deixava **um por linha** no celular.

O harness fica em `scratchpad/capas/` (`render.js` = as telas reais;
`cand.js` = candidatos lado a lado para escolher um glifo).

## 🔬 Varredura do acervo clínico: ritmo escolhido é o SEGURO (2026-08-07)

Perguntado se preferia acelerar (6–8 agentes simultâneos) ou manter o ritmo, o
professor respondeu: *"Deixe do jeito mais seguro e preciso. Não vamos perder
qualidade."* **A decisão é essa, e vale para o resto da varredura.** Levas
pequenas, verificação completa, nada de paralelismo que atropele conferência.

### As três camadas de conferência, e o que cada uma NÃO pega

1. **`scripts/verifica-extracao.js`** — a citação existe no texto? o número da
   afirmação aparece na citação? ⚠️ **Não confere se a citação SUSTENTA a
   afirmação.** Um trecho verdadeiro embaixo de uma frase que diz outra coisa
   passa.
2. **Autoverificação do agente** — ele roda o script contra si mesmo até passar.
   Pega os próprios deslizes de fatiamento (foi assim que 53 fatos foram
   reescritos na 1ª leva), mas **é o mesmo autor conferindo o próprio trabalho**.
3. **Auditoria adversarial** (criada em 07/08) — um agente que tenta DERRUBAR
   extratos já aprovados, classificando cada fato em OK / EXAGERO / INVERSÃO /
   DESCONTEXTO / INCOMPLETO. Audita amostra + **todos** os fatos com dose, corte
   laboratorial, "contraindicado", "não deve", "primeira linha" ou percentual —
   os que causam dano se errados.

**A lição por trás:** as duas primeiras camadas medem FIDELIDADE LITERAL; nenhuma
mede FIDELIDADE DE SENTIDO. Antes de escalar a extração, medir a taxa de erro
semântica — escalar um processo cuja taxa de erro você não conhece é multiplicar
o desconhecido.


## 🌐 A rede do ambiente é CONFIGURÁVEL — e desde 06/08/2026 está aberta (2026-08-06)

Durante meses eu tratei "o proxy bloqueia" como fato da natureza e **construí
contornos**: o harness de Chromium local existe porque eu não alcançava o preview
da Vercel; recusei escrever conteúdo clínico porque não alcançava o site da
revista; validei o filtro de imagem com **fixtures inventadas por mim** porque não
alcançava o Open-i.

**Era configuração, não limite.** O ambiente roda com um nível de acesso de rede
(`None` / `Trusted` / `Full` / `Custom`). O padrão é **Trusted**, que libera só
uma lista fixa (npm, PyPI, GitHub, registries) — todo o resto leva **403 do
proxy**. Em `claude.ai/code` → ícone de nuvem acima da caixa de mensagem →
engrenagem do ambiente → **Network access: Custom** → **Allowed domains**, um por
linha. ⚠️ Marcar **"Also include default list of common package managers"**, senão
o Custom SUBSTITUI a lista padrão e o npm/PyPI somem.

O professor abriu em 06/08 e passou a valer **na sessão em curso**, não só nas
novas. Liberados: `openi.nlm.nih.gov`, `eutils.ncbi.nlm.nih.gov`,
`pubmed.ncbi.nlm.nih.gov`, `endodirect.com.br` (+ subdomínios), `*.supabase.co`,
`*.vercel.app`.

**O que isso mudou na mesma hora:** validei o filtro de imagem contra a busca real
e descobri que **3 das 6 figuras que meu filtro aprovava não eram exame** (curva
ROC, gráfico de barras, lâmina de citologia) — as fixtures davam 10/10. Ver
[[Decisões]].

**A lição, e ela é geral:** *fixture escrita por mim é otimista por construção — eu
escrevo a entrada que o meu código espera.* Antes de me contentar com teste
sintético, **perguntar se dá para bater na fonte de verdade** — e se um 403 estiver
no caminho, dizer qual host e pedir, em vez de contornar.

⚠️ **Não contornar a política por dentro:** cheguei a ver que o Postgres do
Supabase tem a extensão `http` disponível e daria para fazer o banco buscar por
mim. Não é o caminho — é furar a política de egresso por dentro da produção, e
abre SSRF a partir do banco. O `README` do proxy diz explicitamente para **relatar
o host bloqueado, não rotear em volta**.

## ⚠️ Branch depois de um squash-merge: rebase ANTES de abrir o próximo PR (2026-07-31)

Abri o PR #659 no mesmo branch que já tinha sido **squash-mergeado** duas vezes. Dois sintomas, os dois com cara de outra coisa:
- **O CI não disparava.** Nenhum run de `validate` aparecia — só o check da Vercel. Cheguei a suspeitar de Actions desligado e a inventar teoria sobre eventos de app.
- **O merge deu 405 "merge conflicts"**, sem conflito nenhum no `git merge-tree` local.

**A causa é a mesma:** o squash faz `main` ganhar UM commit novo que não é nenhum dos commits do branch. O branch fica divergido, o GitHub vê os patches já aplicados como conflito e o PR entra num estado em que o evento não gera run.

**A correção é uma linha,** e é a mesma dos dois casos: `git fetch origin main && git rebase origin/main` — o rebase **descarta sozinho** os patches já upstream (`dropping … -- patch contents already upstream`) — depois `push --force-with-lease`. Feito isso, o CI disparou e o merge passou na hora.

**Ficou também:** `workflow_dispatch` no `.github/workflows/ci.yml`, para dar como pedir a validação sem empurrar commit vazio.

### Resultado da 1ª auditoria adversarial (07/08/2026): 6,1%

**196 fatos auditados nos 3 extratos de maior risco. 12 achados.**
EXAGERO 8 · DESCONTEXTO 3 · INCOMPLETO 1 · **INVERSÃO 0**.
⚠️ **Nenhum número, dose ou corte estava trocado** — a fidelidade numérica que o
verificador garante estava de pé. O que se perdia era outra coisa.

**O padrão dominante, e virou guarda automática:** *"We suggest"* — recomendação
GRADE **condicional**, às vezes com certeza muito baixa — chegava à base como
**"não se deve"**, **"devem ser trocados"**, **"deve-se"**. Uma sugestão fraca
virava ordem. `forcaPerdida()` no verificador agora reprova isso; ela achou
**7 casos**, dois a mais do que a amostra da auditoria tinha visto.

**A guarda é ESTREITA de propósito:** só dispara com "we suggest" na citação (marcador
inequívoco) + imperativo em português + nenhuma ressalva. A primeira versão aceitava
a palavra **"pode"** solta como ressalva e deixou passar um caso — "pode" aparece por
mil motivos numa frase e não é sinal da força da recomendação.

**Achado sistêmico que nenhuma guarda pega:** no craniofaringioma, **56% (139/249)**
das citações terminam no meio da frase — o PDF de duas colunas foi extraído com as
colunas intercaladas. A citação existe e os números batem, mas ela não é prova
legível sozinha. Nos artigos que extraí **localmente com pdfjs** (hiponatremia) isso
cai para **5%**; nos vindos do texto do Google Drive, sobe. **Quando houver escolha,
extrair o texto localmente.**

**hipo-3 passou LIMPO** — 61 fatos, zero achados, com todos os limites de correção,
doses e "primeira linha" exatos. É a prova de que a taxa não é ruído de método.


## 🖥️ Mudança de JS no `index.html` — testar em NAVEGADOR REAL antes de mergear

O cofre já registrava a regra ([[Pendências]], item do OSCE lazy): **dois apagões**
em 2026-06 derrubaram toda a interatividade da plataforma com o `ci-validate`
(parse) **e** um sandbox `vm` **passando**. O ferramental de parse não detecta o
que quebra a execução desse `index.html` de 1,4 MB.

Desde 31/07 existe o harness: **`scratchpad/boot-navegador/check.js`** — sobe
Chromium de verdade (já vem no ambiente, `/opt/pw-browsers/chromium-1194/`) e roda
o **mesmo teste contra a `main` e contra o branch**. Diferença entre os dois é
culpa do diff. É o substituto do preview da Vercel quando o proxy não alcança
`vercel.app` (que é o caso deste ambiente).

**A sonda que presta:** a **última linha** do bloco grande liga um listener em
`#fb-submit`. Se ele existe (lido por CDP `DOMDebugger.getEventListeners`), as
13.398 linhas rodaram até o fim — que é exatamente o que o apagão quebrava.

### ⚠️ Duas armadilhas que me fizeram ler um falso apagão (31/07)
1. **Os `<script src>` de CDN são bloqueantes e o proxy os PENDURA** em vez de
   recusar. Sem interceptar, o parser trava no primeiro e **nenhum bloco inline
   executa** — os dois lados medem zero e parece que o app morreu.
2. **O app inteiro é uma IIFE** (`l.2552–15950`, `'use strict'`). As funções
   **não** viram propriedades de `window`: `typeof goPanel` é `'undefined'` com
   tudo funcionando. Minha primeira versão sondava `window[...]` e "reprovou" um
   branch que estava perfeito. **Sonda errada é pior que teste nenhum** — ela
   produz um veredito com cara de evidência.


## ⚠️ Ler o cofre ANTES de escrever código — não só depois, para registrar

Instrução direta do Rodolpho (2026-07-27): *"Sempre, sempre cheque o cofre para não dar bobeira."*

O cofre não é só o lugar onde eu **anoto** o que fiz; é onde descubro o que **já existe**. Buscar aqui pelos nomes que vou tocar (constante, função, campo, tabela) **antes** de editar leva segundos e evita reconstruir algo já resolvido de outro jeito.

- **Caso concreto (2026-07-27):** ia mergear o PR #539, que criava a constante `RESUMO_ONLY_SUBS`. Um `grep` no cofre mostrou que a `main` já tinha **`RESUMOS_ONLY_SUBS`** (com S), resolvendo o mesmo problema por outro mecanismo, desde 17/07. Sem essa checagem eu teria deixado **duas constantes quase homônimas** no mesmo arquivo — o tipo de coisa em que alguém edita uma e esquece a outra. Detalhe: `grep` no `index.html` pelo nome do #539 dava **zero**, porque o nome real diferia por uma letra. **Foi a prosa do cofre que pegou, não o código.**
- **Como buscar:** `grep -rn "<termo>" cofre/` com o **conceito** (ex.: "Endocrinologia Básica", "rascunho", "clobber"), não só com o identificador exato — o nome no código pode diferir do que estou prestes a escrever, e é justamente aí que mora o erro.
- **Vale em dobro para PR antigo:** um PR parado por dias pode ter sido resolvido por outro caminho enquanto isso. Antes de mergear, conferir no cofre **e** no código se o problema ainda existe.

### ⚠️ `git fetch origin main` também faz parte de "checar antes" (2026-07-28)
O professor pediu a discussão completa dos artigos do Mural. Eu li o cofre, li o `lib/radar.js`, medi 76/253 open-access, descobri que o `api/` estava em 12/12 e **propus construir a funcionalidade** — que **já estava pronta e em produção**, mergeada no **PR #626** minutos antes, com `lib/fulltext.js`, `lib/discussao.js` e o botão no card.

O detalhe que dói: cheguei sozinho exatamente ao mesmo desenho (abstract não sustenta discussão; só PMC tem texto integral; tabela sim, figura não; endpoint dentro de um handler existente por causa do teto de 12). Não foi análise perdida — foi **trabalho refeito**, e uma pergunta ao professor que não precisava existir.

- **A causa:** a branch estava em `c46558b`, e a `main` já tinha `c392dd8`. Ler o cofre não bastou porque **o cofre ainda não tinha sido atualizado** com o #626 — o registro chega junto com o merge, não antes dele.
- **A regra:** antes de propor ou escrever qualquer coisa nova, `git fetch origin main && git log --oneline origin/main -5` e, se o assunto tiver nome, `git log --oneline -S"<termo>" origin/main`. São dois comandos.
- **Sinal secundário que eu tinha na mão e ignorei:** o `get_deployment` da Vercel trazia a mensagem do commit de produção, e ela dizia *"Discussão completa do artigo no Mural"*. **Metadado de deploy é fonte sobre o que está no ar** — vale ler, não só olhar o `readyState`.

## Números de artigo: "conferido" só vale contra o PDF

**⚠️ LIÇÃO (2026-07-28).** O `check_numeros.js` prova que **todo número da ficha existe na prosa do resumo**. Isso pega inconsistência interna — mas **prosa e ficha são ambas escritas por mim**, então um número errado na origem passa nos dois lados sem alarme nenhum. Foi o que aconteceu no 3º lote: os quatro artigos passaram em todos os checadores e, quando o professor mandou os PDFs, **três afirmações caíram** (pressão arterial no SCOUT e no COR-I; convulsão e suicidalidade atribuídas ao COR-I).

- **Vocabulário honesto:** enquanto não houver conector de busca autorizado, dizer "conferido" só é legítimo para o que foi lido **no PDF**. Para o resto, a frase é "coerente internamente, **pendente de revisão**".
- **Onde o erro nasce:** não nos números de eficácia — esses eu costumo lembrar bem. Nasce na **segurança**, ao escrever o que "todo mundo sabe da classe" em vez do que aquele ensaio mediu. Efeito adverso de bula ≠ achado do estudo; os dois podem ser verdadeiros e **não são a mesma afirmação**.
- **Armadilha específica, que apareceu duas vezes no mesmo lote:** "o fármaco eleva a pressão". Em estudos de emagrecimento a pressão em geral **cai nos dois braços**, e o fármaco apenas **atenua a queda**. Antes de escrever que algo eleva a PA, procurar no artigo se a comparação é **contra o basal** ou **contra o placebo** — quase sempre é a segunda.
- **DECISÃO DO RODOLPHO (2026-07-28): pode escrever primeiro, sem esperar o PDF.** Eu havia proposto exigir a fonte antes de redigir qualquer artigo novo; ele preferiu manter a velocidade e conferir depois. **Consequência operacional, que fica valendo:** enquanto o artigo não passou por PDF, ele é **"coerente internamente, pendente de revisão"** — nunca "conferido" —, e isso vale tanto no que eu digo no chat quanto no que o cofre registra. O rótulo é o que sustenta a escolha dele: sem ele, a velocidade viraria confiança indevida.
- **Ao conferir um PDF, ir direto a:** n randomizado (≠ n incluído), desfecho primário com IC e p, componentes do composto, mortalidade separada, PA/FC com a base de comparação explícita, critérios de exclusão (eles explicam ausências de eventos) e % que completou o estudo.

## ⚠️ Falso positivo do stop-hook de assinatura DEPOIS de um merge

**Situação (2026-07-28, PR #625).** Terminado o merge, alinhei a branch local com a `main` (`git checkout -B <branch> origin/main`). O stop-hook de verificação de assinatura então acusou o commit do topo como "Unverified — committer email is not noreply@anthropic.com" e sugeriu `git commit --amend --no-edit --reset-author`.

**NÃO fazer isso.** O commit acusado era o **squash-merge criado pelo próprio GitHub** (`committer: GitHub <noreply@github.com>`, autor = o dono do repo), já presente em `origin/main` e **já em produção**. Amendá-lo reescreveria história publicada e exigiria **force-push na `main`** — quebrando o vínculo com o PR e a correlação com o deploy.

**Como distinguir em 10 segundos**, antes de obedecer ao hook:
```
git log -1 --format='autor: %an <%ae>  committer: %cn <%ce>' <sha>
git branch -r --contains <sha>     # se aparecer origin/main, é história publicada
```
- **Committer `GitHub <noreply@github.com>` + presente em `origin/main`** → é o merge do GitHub. **Não tocar.**
- **Committer meu, ainda não empurrado** → aí sim vale o `--amend --reset-author`.

**⚠️ A partir de 29/07 esse aviso passou a ser ESPERADO, e com frequência.** Desde que a branch é reiniciada da `main` logo após cada merge (ver Git / deploy), o topo dela fica sendo justamente o squash-merge do GitHub até eu fazer o próximo commit. Ou seja: **o hook vai acusar depois de todo deploy**. Não é sinal de nada — é o preço de manter a branch alinhada. Aconteceu duas vezes seguidas (#629 e #630) com a mesma resposta.

O falso positivo se resolve sozinho no commit seguinte da branch. E vale a regra geral: **hook é feedback, não ordem** — quando a correção sugerida for destrutiva ou irreversível, conferir o alvo antes.

## Git / deploy

### ✅ Deploy AUTORIZADO em pé — não perguntar (2026-07-28)

**⚠️ Reiniciar a branch LOGO APÓS o merge, não na próxima entrega.** Aconteceu duas vezes em 29/07 (#628 e #629): mergeei por squash, continuei commitando na branch antiga e o PR seguinte abriu com conflito. O squash cria um commit novo na `main` que não é ancestral da branch, então tudo que estava no PR anterior volta a aparecer como diferença.
```
# imediatamente depois de mergear:
git fetch origin main && git checkout -B <branch> origin/main
```
Se já houver commit novo em cima da branch velha, o conserto é `git checkout -B <branch> origin/main && git cherry-pick <sha do commit novo>` — barato, mas evitável.

Instrução direta do Rodolpho: *"Sempre pode gerar deploy sem perguntar."*

Vale para o fluxo normal do projeto: branch → PR → squash-merge na `main` → a Vercel publica. **Não** esperar aprovação a cada entrega; o que se espera é o **relato depois**, com o que foi ao ar e o estado do deploy.

O que a autorização **não** dispensa:
- **CI verde antes de mergear** (`node scripts/ci-validate.js`) — a autorização é para não perguntar, não para pular verificação.
- **Confirmar `state:READY` no `target:production`** depois do merge. Um PR mergeado pode ficar fora do ar (já aconteceu em #311/#313, deploy ERROR pelo teto de funções) e o professor veria o bug "corrigido" continuar.
- **Gravação em banco** e **ação irreversível** continuam fora deste escopo: aqui a autorização é de *publicar código*, não de apagar ou reescrever dado do professor.

- **⚠️ LIÇÃO (2026-07-28) — a regra do `tail` vale para o `git push` TAMBÉM, e eu a repeti:** meu laço de retry era `if git push ... 2>&1 | tail -1; then echo "PUSH OK"`. Num pipeline o **exit code é o do último comando** (`tail`), que sempre sai 0 — então um push **rejeitado** (non-fast-forward) imprimiu "PUSH OK". Só percebi porque a linha de `hint:` do git vazou na saída. **Padrão correto:** `git push ...; rc=$?` — nunca canalizar o push, e nunca decidir sucesso por texto. Mesma família da lição do `merge` abaixo: **truncar saída de git é como perder o exit code.**
- **⚠️ LIÇÃO (2026-07-27) — NÃO cortar a saída do `git merge` com `tail`:** ao resolver conflitos, rodei `git merge … 2>&1 | tail -4`. O `tail` **escondeu a linha do `index.html`**, que também havia conflitado — resolvi só os arquivos que apareceram e **commitei com marcadores `<<<<<<<` dentro do `index.html`**. Quem pegou foi o `scripts/ci-validate.js` (`Unexpected token '<<'`), não eu. **Correção obrigatória:** depois de QUALQUER merge, auditar o repositório inteiro antes de commitar — `grep -rln "^<<<<<<< \|^>>>>>>> " --include="*.js" --include="*.html" --include="*.md"` — e só então `git add`. Nunca confiar na lista de conflitos vista por uma saída truncada.
- **⚠️ LIÇÃO (2026-07-27, aconteceu DUAS vezes na mesma sessão) — conferir a branch ANTES de commitar:** depois de sincronizar com `git checkout main`, esqueci de voltar para a branch de desenvolvimento e commitei em `main`. Não houve dano porque não empurrei (o push é sempre `-u origin <branch>`, que falhou/avisou), mas a recuperação custa tempo: `git branch -f <branch> <sha> && git reset --hard origin/main && git checkout <branch>`. **Rodar `git branch --show-current` como primeiro passo de todo commit.**
- **⚠️ LIÇÃO (2026-07-27) — `git reset --hard` com trabalho NÃO commitado apaga tudo:** ver a entrada do amarelo da landing em [[Decisões]]. Commitar ou `git stash` antes de sincronizar.
- **⚠️ O gatilho de `pull_request` do CI é intermitente** (visto nos PRs #606, #608, #617 e #619): o check `validate` simplesmente não inicia, e **commit vazio não resolve**. O que destravou nas duas vezes foi **resolver a divergência de histórico com a `main`** (merge de `origin/main` na branch) e empurrar. O gatilho de `push` em `main` **sempre** funciona. **Ausência de check NÃO é aprovação** — confirmar que a execução EXISTE para o SHA (via `actions_list`/`get_workflow_run`) antes de mergear.

- **⚠️ LIÇÃO (2026-06-25) — NÃO empilhar 2 pushes em `main` em segundos:** dois commits enviados em sequência rápida (`672c2a7` filtros, depois `7935cc2` remove ✓) geraram builds concorrentes na Vercel e a **promoção saiu fora de ordem** — o deploy do commit **mais antigo** virou produção ~24s depois, e o site ficou servindo a versão SEM a última correção (o usuário via o ✓ que eu já havia removido). **Correção:** subir **um commit por vez** e, em caso de mudanças rápidas, **agrupar num único commit** ou confirmar via `list_deployments` que o deploy de produção aponta para o SHA mais novo antes de avisar o usuário. Hotfix usado: um commit novo (bump do cache do `sw.js` v4→v5) força um deploy limpo (mais recente, sem corrida) **e** busta o cache do service worker dos clientes. **Webhook GitHub→Vercel pode atrasar ~2–3 min** — não confiar em "deve estar pronto"; checar o estado real.
- **Branch de desenvolvimento:** `claude/funny-brahmagupta-9n8yT`.
- Fluxo: commitar na branch → abrir PR → **squash merge** em `main` → deploy automático na Vercel.
- **⚠️ REGRA ATUAL (reforçada pelo usuário 2026-06-18) — PREVIEW + APROVAÇÃO ANTES DO DEPLOY:** toda mudança que afeta **o app** (frontend `index.html`, prompts, backend `api/`/`lib/`) segue: branch → PR → **CI verde** → **enviar o link do PREVIEW da Vercel no chat** → **esperar o "ok"/"pode dar deploy" do usuário** → só então squash-merge na `main`. **NÃO mergear/deployar sem a aprovação explícita.** Isso **supersede** a antiga "merge automático" abaixo. Exceção: **docs do `cofre/`** (`.md`) não fazem deploy no app → podem ser commitadas/mergeadas direto (mantendo o campo `atualizado:` em dia).
- ~~**Merge + deploy AUTOMÁTICOS — autorização permanente do usuário (2026-06-16):**~~ (SUPERSEDIDO pela regra acima) depois do **CI ficar verde**, fazer **squash-merge na `main` e deixar a Vercel deployar**. Travas mantidas: (1) CI `validate` verde; (2) PR que mexe em **pagamento/acesso** → revisar o diff antes. Para acompanhar o CI sem `sleep`, usar `mcp__github__pull_request_read` (`get_check_runs`/`get_status`).
- **Cofre SEMPRE atualizado (lição 2026-06-18):** ao mexer numa nota do `cofre/`, **atualizar o campo `atualizado:` do frontmatter** (não só o conteúdo) — senão o Obsidian do usuário mostra data velha. O usuário precisa dar `git pull` no vault local p/ ver o que foi mergeado (eu trabalho no container na nuvem).
- ⚠️ Após cada merge, a `main` avança e a branch local fica defasada. Antes do próximo PR, **rebasear** sobre a `main` nova para evitar conflito:
  - `git fetch origin main`
  - `git rebase --onto origin/main <último-commit-já-mergeado>` (ou `git reset --hard origin/main` e reaplicar só o que falta).
- O container é efêmero e às vezes re-clona em commit antigo — **sempre** `git fetch origin main && git reset --hard origin/main` antes de começar.
- Identidade de commit: `Claude <noreply@anthropic.com>`. (O commit de squash-merge na `main` é gerado pelo GitHub e aparece como `committer: GitHub <noreply@github.com>` / "Unverified" — isso é **normal**, não reescrever.)
- O fluxo PR → squash → deploy está **pré-autorizado** (ver acima): criar PR, esperar o CI, mergear e deployar sem pedir ok a cada vez.

## Linguagem do conteúdo — formal e técnica, sem marcas de texto gerado (2026-07-28)

Instrução direta do Rodolpho: *"Evite termos genéricos de IA. Deixe linguagem sempre formal e técnica."* Vale para **todo texto que o aluno lê** — artigos, capítulos, fichas, Questão do Dia, newsletter, Mural.

- **Preferir o termo técnico à construção derivada.** O gatilho foi a pergunta do SUSTAIN-6: *"é cardiovascularmente segura?"* → **"é segura do ponto de vista cardiovascular?"**. Advérbio em `-mente` fabricado a partir do adjetivo soa a tradução automática; a forma preposicionada é a que se escreve em português médico.
- **O que evitar,** por serem tiques reconhecíveis de texto gerado: metáfora de efeito ("divisor de águas", "cemitério de estudos negativos", "mergulhar em"), superlativo vago ("robusto", "impressiona", "extremamente"), autoelogio de método ("com honestidade", "vale dizer em voz alta"), e a fórmula "não é apenas X, é Y".
- **O que manter:** o texto continua **didático e direto** — frase curta, dado antes do adjetivo, e a limitação dita por extenso. Formal não quer dizer empolado nem impessoal; quer dizer **preciso**.
- **⚠️ Eu havia reposto uma frase que o professor tinha apagado de propósito.** No comparativo do SURPASS faltavam 82 caracteres — *"Vencer placebo é uma coisa; medir-se contra um fármaco já cardioprotetor é outra"* — e eu tratei como perda por clobber, porque era o modo de falha documentado. Ele respondeu: *"eu tirei porque isso é jargão de IA"*. Frase removida de novo, no banco e na fonte.
  - **A lição não é "não repor".** É que **a hipótese de clobber não é a única** quando some texto: uma edição deliberada do professor produz o mesmo rastro. Antes de repor, olhar **o que** sumiu — se for exatamente o tipo de frase que ele vem cortando, o mais provável é que tenha sido ele.
- **⚠️ A regra vale para os CAPÍTULOS do banco, não só para os `trials*.js` (2026-08-13).** O professor apontou "Ganho de Peso Induzido por Fármacos" — *"Muita linguagem de IA. Deixar mais técnico e formal"*. A varredura de 07-28 tinha coberto só os arquivos de trial; os 218 capítulos em `global_state.payload->'diretrizes'` nunca foram varridos. **Ao escrever ou refazer capítulo, aplicar a regra na hora** — é mais barato que varrer depois.
  - **Os tiques que apareceram lá,** além dos já listados: **personificação do fármaco** ("o fármaco *ganha peso*" — quem ganha é o paciente; usar "associa-se a ganho ponderal"), **coloquialismo** ("é o campeão", "engana", "não resolve", "de verdade", "mexem menos na glicose"), **aforismo** ("só se reage ao que se mede", "a duração muda o sinal"), **adjetivo avaliativo** ("alternativa atraente", "o mais marcante", "caso clássico"), **`Numa` no lugar de `Em`** e **⚠️ dentro da prosa**.
  - **Como medir a extensão** (SQL, não `grep` — o conteúdo está no banco): contar capítulos que casam `ganha peso|engana|é o campeão|de verdade|não resolve|Numa comparação|vale (perguntar|dizer|notar)|só se reage|caso clássico|atraente|impressiona|robusto`. Em 13/08 deu **9 de 218** depois da correção deste. **A regex é proxy grosseiro** — o julgamento do professor é mais largo que ela; não tratar "0 casos" como "está limpo".
  - **O que NÃO tocar ao reescrever:** dado numérico, `{barra:...}`, títulos de seção (⚠️ "Armadilhas de prova" é seção padrão em 15 capítulos), flashcards, mapa e fluxograma. Conferir depois que **todo token numérico do texto antigo sobreviveu** — extrair os números do resumo antigo por SQL e casar contra o novo.
- **Varredura de 2026-07-28:** 16 ocorrências corrigidas em `trials.js`, `trials2.js`, `trials4.js` e `comparativos.js` — títulos de seção ("divisor de águas", "cemitério de estudos negativos", "O paradoxo que…", "A pergunta incômoda…"), autoelogio de método ("com honestidade", "vale dizer em voz alta") e ênfase vazia ("a magnitude impressiona" → a redução absoluta em pontos percentuais). Fonte local e banco em sincronia; 43/43 e 40/40 conferidos depois.
  - **Como reencontrar o resto,** quando aparecer mais: `grep -o -n "divisor de águas\|cemitério\|com honestidade\|em voz alta\|vale dizer\|incômoda\|paradoxo\|impressiona\|chave de tudo\|não pode ser omitida\|desconfortável" trials*.js info*.js comparativos.js`

## Conteúdo / marketing
- **Posts de feed do Instagram: SEMPRE com a logo do Endodirect (pedido do Rodolpho, 2026-06-29).** Usar a marca real **`logo.png.png`** (marca "ED" dourada, fundo transparente — fica bem sobre fundo escuro) no cabeçalho de toda arte. Gerar os slides com **HTML→PNG via Playwright** (1080×1350, identidade Endodirect: fundo navy `#0b1325`, azul `#3b6fd4`/`#5585e8`, verde `#34d399`, vermelho `#fb7185`; logo embutida em base64). **NÃO** reaproveitar como arte de carrossel as mesmas figuras que já estão no texto do post.
- **Textos de leitura SEMPRE justificados (pedido do Rodolpho, 2026-06-29):** newsletter (`lib/newsletter.js` — `text-align:justify` inline nos blocos `.art-body`) e cards do Mural (`.mural-text` → `text-align:justify;text-align-last:left`; o `text-align-last:left` evita esticar cabeçalhos/última linha de bullet com `white-space:pre-line`). Ao criar novos blocos de texto corrido, manter justificado.
- **Carrossel EDITÁVEL no Canva com o NOSSO design (técnica, 2026-06-29):** para levar o design exato (não a versão recriada pela IA) ao Canva editável: (1) montar o HTML dos slides anotando **cada slide com `data-document-role="page"`** (atributo opcional `data-label`), CSS inline e logo embutida em base64; (2) hospedar num **URL HTTPS público** — usei `raw.githubusercontent.com/<owner>/<repo>/<SHA>/arquivo.html` (por SHA = imutável e sem ambiguidade de branch com `/`); (3) `import-design-from-url` (Canva MCP) → vira design com **layout do HTML + texto editável**. ⚠️ Essa ferramenta **exige permissão no conector do Canva**: se voltar `MCP tool call requires approval`, pedir ao usuário para **reconectar o conector / dar permissão total**, depois repetir. Verificar a copy com `get-design-content` (não consigo renderizar a prévia — o proxy bloqueia o host de imagens do Canva). Alternativa rápida (sem permissão): `generate-design` (`instagram_post`) — mas a IA **condensa** a copy e usa layout próprio. Arquivo HTML de importação fica **só na branch** (nunca em `main`/produção); o URL por SHA continua válido mesmo após apagar o arquivo do tip.
- **⚠️ Onde o design importado vai parar + fidelidade (lição 2026-06-29):** o design criado por `import-design-from-url` **NÃO aparece sozinho na grade de "Projetos"** do Canva do usuário — ele entra na conta, mas só surge em **"Recentes"** depois de aberto pelo link, ou via **busca pelo nome exato**. Os links `/d/<code>` que `get-design`/`start-editing-transaction` retornam **são regenerados a cada chamada** (não são fixos/permanentes) → ao entregar, mandar **o link mais recente E o nome exato do design** pra o usuário poder buscar (o identificador estável é o `design_id`, ex.: `DAHN_PiV6vw`). **Fidelidade:** uma frase longa numa caixa de texto pode importar como **linha única que estoura a borda** — corrigir abrindo transação e inserindo `\n` via `find_and_replace_text` (ex.: quebrei a frase do "Atenção" em 2 linhas), conferir pelo thumbnail e `commit-editing-transaction`.

## Extrair a CURVA de um artigo (Kaplan-Meier) do PDF — técnica (2026-07-26)
Figura de NEJM/Lancet costuma ser **vetorial**: dá para recuperar os pontos reais da curva, em vez de projetar. Feito no SELECT (Figura 1A) e replicável nos outros trials.
1. `pdftotext -layout arquivo.pdf saida.txt` → achar em que página está a figura (procurar "Months since Randomization" / "No. at Risk") e conferir o **limite do eixo X** (o SELECT trunca em **48 meses**, que **não** é o seguimento médio de 39,8).
2. `pdftocairo -svg -f <pág> -l <pág> arquivo.pdf fig.svg`.
3. **O texto vira glifo** (`<use>`, sem `<text>`) → não dá para ler rótulo de eixo. **Calibrar pelas marcas de escala:** extrair os `<path>` de 2 pontos, aplicar o `transform="matrix(...)"` de cada um, separar os segmentos curtos horizontais (ticks do eixo Y) e verticais (eixo X) e agrupar por coluna/linha. Espaçamento regular = escala.
4. As curvas são os `<path>` longos (centenas de pontos), coloridos. **O `matrix` tem `d=-1`** (eixo Y invertido) e o traçado é desenhado **da direita para a esquerda** — a origem local é o **fim** da curva, então `ty` já é a coordenada de tela do valor final.
5. Converter cada ponto para (tempo, %) e reamostrar (usei passo de 1,5 mês, guardando o máximo acumulado — curva de degrau não desce).
6. **Validar com 3 âncoras independentes**, senão não confiar: (a) a curva começa em (0, 0); (b) o inset e o gráfico principal do mesmo painel têm de dar o mesmo valor final (deram 7,85/9,63 e 7,67/9,58); (c) o **HR implícito** `ln(1−p_int)/ln(1−p_ctl)` tem de bater com o publicado — deu **0,79 vs 0,80**.
7. **KM > proporção bruta.** No SELECT o texto diz 6,5% e 8,0% (eventos ÷ randomizados), mas a curva aos 48 meses dá **7,7% e 9,6%**. Não são incompatíveis — são coisas diferentes, e o card explica isso. Nunca rotular um como o outro.
- **Sem o PDF**, a ficha desenha uma curva **projetada** (risco constante, `λ = −ln(1−p)/T`) ancorada nas duas taxas publicadas, com aviso explícito de que não é a curva original. Aluno que vê curva assume que é o dado do estudo — o rótulo não é opcional.

## Referências clínicas (fontes de verdade médicas)
- **Toda produção de conteúdo médico** (flashcards, Mural/discussões, resumos de aula, questões, newsletter, posts) deve seguir as diretrizes em **`cofre/Diretrizes Clínicas/`** — os cortes, doses, alvos e critérios da diretriz citada mandam; citar a âncora (ex.: "ESE/ES 2024"). Em conflito com a memória, **a diretriz vence** (precisão > fluência, prioridade recorrente do Rodolpho).
- **Quando o Rodolpho mandar um PDF de diretriz e disser "incorpore":** ler o PDF inteiro (`Read` com `pages:`; ⚠️ se o PDF for grande/imagem ou o payload de imagens da sessão já estiver alto, o `Read` **deixa de renderizar** → extrair o texto com **`pdftotext`** [poppler, disponível no sandbox], ex.: `pdftotext -f 1 -l 3 arquivo.pdf -`), criar uma nota-resumo em `cofre/Diretrizes Clínicas/` (citação + DOI + escopo + recomendações + tabelas de doses/cortes/alvos), linkar no `README.md` da pasta e registrar em [[Decisões]]. **Acervo inicial (2026-06-30):** IA por glicocorticoides (ESE/ES 2024), Vitamina D (Endocrine Society 2024), Transgênero (Endocrine Society 2017) — e a biblioteca cresceu bastante depois (ver `cofre/Diretrizes Clínicas/README.md`).
- **⭐ Diagnóstico de DMG → diretriz da SBD (pedido do Rodolpho, 2026-06-30):** para **diabetes mellitus gestacional**, usar **preferencialmente os critérios da SBD** (em [[Diabetes na Gestação — Diagnóstico, Metas e Tratamento (SBD)]]), **não** ADA/IADPSG. Resumo: **1ª consulta** — jejum **≥92–125 = DMG**, **≥126 = DM overt**; **TOTG 75 g (24–28 sem)** — jejum **≥92** / 1 h **≥180** / 2 h **≥153** (≥1 valor). Metas: jejum <95, 1 h <140, 2 h <120 mg/dL; **insulina é 1ª linha**.

## Validação antes de commitar
- **Automatizado no CI (GitHub Actions `.github/workflows/ci.yml` → `scripts/ci-validate.js`):** roda em cada PR/push p/ `main` e faz as 3 checagens abaixo + **barra se `api/` passar de 12 funções** (limite Vercel que já travou prod). Localmente: `node scripts/ci-validate.js`.
- **Scripts inline do `index.html`:** extrair cada `<script>` sem `src` e rodar `new Function(corpo)` (deve dar 0 erros).
- **`lib/` e `api/`:** `node --check <arquivo>`.
- Calculadoras/IA: testar a lógica com valores de referência conhecidos quando possível.

### ⚠️ Verificador que sai com código 0 quando falha é pior que verificador nenhum
Achado em 2026-07-28: o `audit_resumos.js` imprimia **"DIVERGENTES: 1"** e ainda assim terminava com **exit 0**. Faltava o `process.exit`. Qualquer hook, CI ou `&&` na linha de comando olharia o código e daria tudo por certo. É a mesma família do `git push … | tail -1`, que na véspera imprimiu "PUSH OK" sobre um push rejeitado — **o código de saída da pipeline é o do `tail`**.
- **Regra:** todo verificador termina com `process.exit(falhas ? 1 : 0)`, e nunca se decide sucesso pelo **texto** da saída.
- **Como se prova que um verificador verifica:** sabotar um valor e exigir que ele acuse. Foi assim que se descobriu que o `check_info_db.js` passou meses imprimindo "16/16" sem nunca ter lido o 2º lote.

### O que os verificadores de artigo cobrem hoje (2026-07-28)
| Campo | Quem confere | Contra o quê |
|---|---|---|
| `resumo` | `audit_resumos.js` | md5 do banco vs fonte local (tolera normalização cosmética do editor) |
| `pts` | `audit_resumos.js` | md5 do banco vs fonte local — **entrou só em 28/07**; antes ninguém olhava |
| `info` (ficha) | `check_info_db.js` + `check_info_db.sql` | hash concat_ws espelhado nos dois lados, **incluindo `curva`** desde 28/07 |
| números da ficha | `check_numeros.js` | todo número da ficha existe na prosa — **coerência interna, não veracidade** |

- **O espelho SQL agora mora no repositório** (`scratchpad/artigos/check_info_db.sql`). Antes era reescrito de cabeça a cada lote, o que tornava a prova irreproduzível. **Ele se valida reproduzindo os hashes dos lotes anteriores byte a byte** — se um hash antigo mudar sem que o dado tenha mudado, o errado é o espelho.
- **Armadilha de número no espelho:** `->>` devolve a forma textual do jsonb, que preserva zero à direita (`8.0` continua `"8.0"`), enquanto `String(8.0)` em JS dá `"8"`. Os dois lados usam `::float8::text` / `String(Number(x))` para normalizar. Sem isso, um `2.0` digitado num INSERT diverge de um `2.0` escrito em JS **sem nenhuma diferença real**.

### Renderizar a ficha de um lote antes de gravar
`node scratchpad/artigos/render_fichas.js info4.js INFO4 trials4.js TODOS4 > fichas.html` monta a página usando **os renderizadores recortados do `index.html` de verdade** (não uma cópia — cópia diverge) e o CSS `.fx-*` do próprio arquivo. Depois, screenshot por ficha com o Chromium de `/opt/pw-browsers`. Foi assim que se decidiu tirar a `curva` do IMPROVE-IT: com 7 anos o eixo do tempo cai no passo de 6 e sairia com marcas só em 0 e 6.

## Sandbox / rede
- Egress restrito a uma allowlist. Confirmados acessíveis: `raw.githubusercontent.com`, `github.com`, `api.anthropic.com`. Bloqueados: `who.int`, `cdc.gov` (usar mirrors no GitHub).
- Não há ferramenta para gravar variáveis de ambiente na Vercel — isso é feito pelo usuário no painel.
- Verificação de produção (GET): `mcp web_fetch_vercel_url` em `https://www.endodirect.com.br/...` (não satisfaz auth de endpoints protegidos).

## GitHub
- Usar as ferramentas `mcp__github__*` (sem `gh` CLI). Escopo: `endodirectmaster-cmyk/endodirect`.
- Merge 401 transitório às vezes ocorre — apenas re-tentar `merge_pull_request`.

## Manutenção do cofre
Atualizar a nota relevante a cada mudança e registrar decisões em [[Decisões]]. Manter `atualizado:` no topo.
- **Hook SessionStart (2026-06-14, ampliado 2026-06-15):** `.claude/settings.json` injeta no início de toda sessão o lembrete de manter o cofre atualizado **e agora também o conteúdo de `cofre/Convenções de Trabalho.md` + `cofre/Decisões.md`** (via `jq --rawfile`, com fallback se faltar `jq`/arquivo), para começar já ciente de convenções, decisões e lições. Sincronizar o cofre faz parte de toda tarefa, não é opcional. (Há também um hook **Stop** que faz `git push origin HEAD`.)

## Lições operacionais (aprendidas em campo)
Hábitos que evitam retrabalho — ler antes de agir, especialmente em bugs e deploy:
- **Bug de estado/sync? Conferir o dado REAL antes de propor fix.** Usar `mcp execute_sql` no Supabase (`endodirect_global_state.payload`, `endodirect_app_state`, definições de RPC/trigger via `pg_get_functiondef`) para ver o estado de verdade. Lição cara (2026-06-15): empurrei o #312 (`applyStatePayload personalOnly`) como palpite para o "radar volta no F5" e estava errado; a causa real (seed `defaultMuralAvisos` com `at` relativo) só apareceu ao olhar o banco. Diagnóstico empírico > teoria; um fix especulativo custa um ciclo de deploy.
- **Depois de mergear, confirmar que o deploy de produção ficou READY.** Um PR mergeado pode estar **fora do ar**: usar `mcp list_deployments`/`get_deployment` (team `team_fufkQHFICWnQDbeIKmAKo6a8`, project `endodirect`) e checar `state:READY` no `target:production`. Lição (2026-06-15): #311/#312/#313 ficaram em **ERROR** (limite de 12 funções) e o último READY no ar era o #310 — o usuário via o bug "corrigido" persistir. Build pode concluir e ainda dar ERROR em "Deploying outputs" (limites de plano). Logs: `get_deployment_build_logs`.
- **Limites do plano Vercel (Hobby):** **12 serverless functions** em `api/` (projeto no teto) e **2 cron jobs**. Não criar função nova em `api/` sem remover outra; lógica reusável vai em `lib/` (módulo, não conta). Ver [[Decisões]] e [[Integrações]].

### Teto de 12 funções: por que NÃO subir de plano (2026-07-28)
Pergunta do Rodolpho: *"resolva pendência do vercel. qual a melhor recomendação?"*

**A contagem não é o gargalo, e já está resolvida por arquitetura.** A Vercel conta **arquivos** em `api/`, não rotas — então um handler que roteia por ação vale por muitos endpoints. O projeto já faz isso em dois lugares: `api/ai.js` roteia por `kind` (`support`, `support_list`, `support_reply`, `support_mine`, `openi`) e o `api/admin/refresh-radar.js` roteia por `action` (`discussao`, no #626). Endpoint novo entra assim; arquivo novo, não.

**Quando faltar espaço de verdade,** a folga mais barata é juntar os **dois crons num handler só** — dois agendamentos podem apontar para o mesmo caminho com query diferente (`?job=radar` / `?job=health`), o que devolve 1 slot sem tocar em `checkout/` nem no `newsletter/unsubscribe` (esse tem URL já enviada em e-mails; mudar o caminho quebra o List-Unsubscribe de quem já recebeu).
- **⚠️ Mas não fazer isso preventivamente:** é o cron do healthcheck que posta a **Questão do Dia** às 10h BRT. Ele falhou silenciosamente em 27/07. Operar nele para liberar um slot que ninguém está pedindo é risco sem retorno — fazer só quando o 13º endpoint existir.

**O Pro (US$ 20/mês) só se compra tempo, não contagem.** O Hobby limita a execução a **60s**; o `vercel.json` pede `maxDuration: 120` para o `api/ai.js` e **esse pedido não tem efeito no Hobby**. O candidato natural a estourar é a **discussão completa do Mural**, que manda o texto integral do artigo e pede ~12 KB de volta. **Como decidir sem chutar:** clicar o botão num artigo longo em produção; se der timeout, o Pro (300s) compra algo real — e antes disso ainda cabe cortar o texto enviado (só métodos, resultados, discussão e tabelas) e limitar o `max_tokens`.
- **Aviso "Unverified" do hook Stop é benigno:** ele acusa o commit de **squash-merge do próprio GitHub** (committer `noreply@github.com`) no tip da `main`. NÃO reescrever (é histórico já mergeado). Meus commits usam `Claude <noreply@anthropic.com>`.
- **Validar sempre antes de commitar** (scripts inline + `node --check`), conforme a seção acima — barato e evita deploy quebrado.
- **⚠️ O check `validate` pode simplesmente NÃO APARECER no PR — ausência não é aprovação.** No **#606 (2026-07-25)** o `pull_request` do `ci.yml` não gerou run nenhum: o `get_status` do PR trazia só o **Vercel**, e a lista de runs da branch parava no commit anterior. "Sem check vermelho" leu como verde e quase passou batido. **Conferir que o run existe**, não só que nada falhou — `actions_list` (`list_workflow_runs`, filtrando pela branch) e comparar o `head_sha` com o tip do PR. Rede de segurança que funcionou: rodar **`node scripts/ci-validate.js` localmente** (é exatamente o que o workflow executa) antes de mergear; o `push:` em `main` também dispara o mesmo workflow **depois** do merge (rodou e passou em `779d6575`) — mas aí já está em produção.
- **⚠️ LIÇÃO (2026-07-25) — INSERT grande de conteúdo: nunca confiar na transcrição; conferir por hash.** Ao inserir os 16 artigos no `payload.diretrizes`, colei o SQL em lotes de 4 e **truncei um item no meio** (FLOW 2024): ele perdeu o array `flashcards` **e** o flag `rascunho:true`. O JSON truncado continuou **sintaticamente válido** (cortou campos antes da chave de fechamento), então o Postgres aceitou sem erro — e o artigo incompleto ficou visível aos assinantes por alguns segundos até eu corrigir. Regras que ficam:
  1. **Lotes de no máximo 2 itens** por `execute_sql` (~9 KB). Truncagem escala com o tamanho do bloco.
  2. **Conferir por md5, não por olho.** Depois de inserir, comparar banco × fonte local campo a campo: `md5(v->>'resumo')`, `md5(string_agg)` dos `pts`/`flashcards`, `md5(concat_ws)` dos metadados — e diferenciar por script, não visualmente. Contagem de itens não pega nada: o item truncado **está lá**.
  3. **Se o lote carrega um flag de segurança** (`rascunho`, `privado`), reaplicá-lo em um `update` separado depois do insert — idempotente e imune à truncagem: `set payload = jsonb_set(..., jsonb_agg(case when v->>'tipo'='artigo' then v || '{"rascunho":true}'::jsonb else v end order by ord))`. Flag correto não pode depender de o insert ter saído inteiro.

## 🎯 FILTRAR POR `privado` SEMPRE, não só por `sub` e `tema` (2026-08-14)

Ao atualizar os capítulos pela pasta do EndoTEEM 2026, escrevi um `update` que
casava por `sub` **e** `tema` — e atingiu junto a **diretriz pública** de mesmo
nome. `Hipopituitarismo`, `Craniofaringioma`, `Acromegalia` e vários outros
**existem duas vezes** no `payload->'diretrizes'`: uma vez como capítulo da aba
Resumos (`privado: true`) e outra como diretriz pública. Casar só por `tema`
pega as duas.

O texto não se perdeu porque o `replace()` não achou a âncora de seção na versão
pública — mas os `pts` e a `fonte`, que eu concatenava **incondicionalmente**,
foram sobrescritos. E **a fonte original não era recuperável**: o payload é um
blob jsonb, sem histórico.

**As regras:**
1. **Todo `update` em `diretrizes` filtra por `coalesce(d->>'privado','')` também.**
   Capítulo e diretriz pública são coisas diferentes e têm dono diferente.
2. **O que é concatenado incondicionalmente (`|| pts`, `|| fonte`) escapa da
   proteção da âncora.** O `replace()` falha em silêncio; a concatenação, não.
   Se o alvo pode estar errado, a concatenação é que denuncia — tarde demais.
3. **Antes de rodar, LISTE quantas linhas o `case` vai casar.** Um `select` com o
   mesmo predicado custa um segundo e mostra a duplicata.
4. **Depois de rodar, audite o efeito colateral**, não só o efeito pretendido:
   procurei por diretrizes públicas com fonte do EndoTEEM e achei a única vítima.
