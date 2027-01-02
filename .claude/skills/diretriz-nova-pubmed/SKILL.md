---
name: diretriz-nova-pubmed
description: Varredura mensal de diretrizes novas de endocrinologia no PubMed. Acha diretriz, consenso ou posicionamento novo de sociedade reconhecida, confere se a plataforma já tem, escreve o item completo da aba Diretrizes (resumo, pontos-chave, flashcards, mapa e fluxogramas) a partir do texto completo, com redator e revisor independente, e grava com backup e guarda. Use na tarefa agendada mensal, ou quando o professor pedir para procurar ou inserir uma diretriz nova.
---

# Diretrizes novas do PubMed (varredura mensal)

Pedido do professor (30/11/2026): *"Deixe programado uma automação para fazer uma varredura se há alguma
diretriz nova uma vez por mês no PubMed. E, por exemplo, se tiver uma diretriz nova, vamos dar um exemplo de
hiperaldosteronismo primário. Automaticamente já fazer a inserção da nova na nossa plataforma."*

A inserção é automática: a diretriz entra na aba **Diretrizes** (pública, `privado` falso) sem esperar o
"pode". O que exige o "pode" do professor continua exigindo: o núcleo `CLINICAL_GUIDELINES` da IA, as questões
do Banco, os Resumos (capítulos) e o Mural.

## 0. Janela e registro

O registro fica em `cofre/Diretrizes novas (varredura mensal).md`: data da última varredura e os PMIDs já
vistos (inseridos, descartados com o motivo, à espera do PDF, na fila). Leia antes de buscar.

- Janela: da data da última varredura menos 5 dias até hoje, por **data de entrada no PubMed** (`datetype`
  "edat"). Sem registro, 35 dias.
- PMID que já está no registro não é visto de novo, salvo "à espera do PDF" (tente o texto de novo) e "na fila".

## 1. Buscar (PubMed `search_articles`, `datetype` "edat", `sort` "pub_date", até 100 por busca)

O conector recusa mais de 20 operadores: divida a busca (a) em três, com 9 revistas cada. Complete pela E-utilities (`esearch.fcgi`, `datetype=edat`) com os temas no título, as sociedades em `[tiab]` e
`Delphi[ti]`: em 02/01/2027, parte dos documentos úteis só apareceu ali (a declaração SBRA/ABESO/FEBRASGO, por exemplo). Comentário sobre um consenso novo leva ao original: procure-o pelo nome.

Rode as três e junte sem repetir:

a) Título de documento de recomendação nas revistas da área:
`(guideline[ti] OR guidelines[ti] OR consensus[ti] OR "position statement"[ti] OR "position paper"[ti] OR recommendations[ti] OR "standards of care"[ti] OR statement[ti]) AND ("J Clin Endocrinol Metab"[ta] OR "Eur J Endocrinol"[ta] OR "Endocr Rev"[ta] OR "Thyroid"[ta] OR "Eur Thyroid J"[ta] OR "Diabetes Care"[ta] OR "Diabetologia"[ta] OR "Lancet Diabetes Endocrinol"[ta] OR "Endocr Pract"[ta] OR "Arch Endocrinol Metab"[ta] OR "Diabetol Metab Syndr"[ta] OR "Pituitary"[ta] OR "Nat Rev Endocrinol"[ta] OR "Clin Endocrinol (Oxf)"[ta] OR "J Bone Miner Res"[ta] OR "Osteoporos Int"[ta] OR "J Clin Lipidol"[ta] OR "Atherosclerosis"[ta] OR "Obes Rev"[ta] OR "Obesity (Silver Spring)"[ta] OR "Pediatr Diabetes"[ta] OR "Horm Res Paediatr"[ta] OR "Hum Reprod"[ta] OR "Menopause"[ta] OR "Andrology"[ta] OR "Endocrine"[ta] OR "J Endocrinol Invest"[ta])`
b) Tipo de publicação, nos temas da área:
`(Practice Guideline[pt] OR Guideline[pt] OR Consensus[pt]) AND (endocrine OR diabetes OR thyroid OR adrenal OR pituitary OR obesity OR osteoporosis OR dyslipidemia OR hypogonadism OR parathyroid)`
c) Nome da sociedade no título:
`("Endocrine Society"[ti] OR "American Diabetes Association"[ti] OR "European Society of Endocrinology"[ti] OR "American Thyroid Association"[ti] OR "European Thyroid Association"[ti] OR "Pituitary Society"[ti] OR "AACE"[ti] OR "KDIGO"[ti] OR "ISPAD"[ti] OR "EASD"[ti] OR "Sociedade Brasileira"[ti] OR "Brazilian Society"[ti])`

Os metadados vêm grandes: busque `get_article_metadata` em lotes de até 10 PMIDs e leia título, revista,
tipo e resumo pelo `jq`/`python` no arquivo salvo.

## 2. Triagem (precisa de tudo)

- **É documento de recomendação** (diretriz, consenso, posicionamento, standards) de sociedade reconhecida:
  Endocrine Society, ADA, EASD, AACE, ESE, ATA, ETA, LATS, Pituitary Society, ENSAT, IOF, ASBMR, NAMS (The
  Menopause Society), ESHRE, ISPAD, ESPE, KDIGO, ESC/EAS, NLA, EASO, ASMBS/IFSO, IWGDF, SBEM, SBD, ABESO, SBC
  (lípides), ou consenso internacional multissociedade.
- **Tema de uma das 14 subespecialidades** da plataforma (`DIR_SUBS`) e com valor para a formação e a prova
  do endocrinologista.
- **Não é:** revisão narrativa, protocolo de diretriz, comentário ou editorial sobre diretriz, errata, tradução
  ou resumo de diretriz que a plataforma já tem, documento de atenção primária de outro país, nem tema fora da
  endocrinologia (tuberculose, cardiologia aeronáutica…).
- Na dúvida, **não insere**: entra no relato como "possível", com uma linha do porquê.

## 3. A plataforma já tem?

Liste as diretrizes públicas (`privado` falso) com `sub`, `tema`, `fonte`, `ano` e `url`:

- mesma sociedade, mesmo tema e ano igual ou mais novo, ou o mesmo DOI na `url`: **já temos** (descarta);
- mesmo tema com versão mais antiga (de qualquer sociedade, se a nova a substitui na prática): **atualização**
  do item daquele tema;
- tema que não existe: **nova**.

## 4. Texto completo (nunca escrever pelo resumo)

**🧨 ARTIGO ABERTO NÃO QUER DIZER ALCANÇÁVEL.** Em 02/12/2026 a ETA 2026 estava em acesso aberto e mesmo assim
não baixou: o host da revista não estava liberado na rede da sessão (o `curl` devolve 000, que é DNS, não paywall).
O professor perguntou, com razão, por que não deu. Antes de concluir "paywall", **teste o host** (`curl -s -o
/dev/null -w '%{http_code}'`): 403 ou 303 para login é paywall; **000 é rede da sessão**, e aí se pede a liberação
do host com `update_environment` (`doi.org` e `etj.bioscientifica.com` entraram naquele dia).

1. `get_full_text_article` do PubMed (PMC).
2. Sem PMC: a página ou o PDF de acesso aberto da editora pelo DOI (agente `web-fetch`).
3. **A PASTA COMUM DO DRIVE: "Endodirect – Artigos para a IA"** (conector do Google Drive; ache pelo NOME com
   `search_files`, nunca pelo id — o repositório é público, como já vale para o arquivo do Metricool). Combinada
   pelo professor em 02/12/2026: *"eu quero deixar uma pasta comum para que você e a conversa do chat do Claude
   tenham acesso a essa mesma pasta, para que eu não precise enviar os mesmos artigos 2 vezes"*. O que ele deixa
   lá serve às duas conversas. Procure pelo DOI, pelo PMID e por palavras do título; leia o PDF com
   `download_file_content` ou `read_file_content`.
4. As outras pastas do Drive (diretrizes antigas e `livros/`).
Baixou o PDF por 1, 2 ou 4? **Suba à pasta comum** (skill `artigos-do-drive`, "Os dois sentidos"), com o nome
   no padrão de lá (professor, 21/12/2026: *"quando baixar um artigo novo, inserir também no drive"*).
5. Sem texto completo: **não escreve**. Registra "à espera do PDF" e pede no relato — dizendo o DOI, para ele
   deixar o arquivo na pasta comum.

**Até 3 diretrizes por mês**, as de maior impacto primeiro (sociedade internacional grande, tema de prova,
atualização de item antigo). As outras ficam "na fila" no registro e vão primeiro no mês seguinte.

## 5. Escrever (redator), conferir (revisor independente) e pente fino

**Roteiro pronto (02/01/2027).** `REDATOR.md`, `REVISOR.md` e `PENTE.md` desta pasta dizem o que cada leitor faz; `confere.py` confere a forma dos seis arquivos, `ver.js` desenha o item com o código do
aplicativo e `anvisa.py` diz se o fármaco tem registro ativo no Brasil. Monte a pasta (`fonte.txt`, `paginas/`, `exemplo/`, `plataforma/`) e passe a cada agente só os caminhos. Texto completo aberto: o PDF, as
figuras e o suplemento vêm de `pmc-oa-opendata.s3.amazonaws.com/PMC<id>.1/`.

Três leitores diferentes, sempre (professor, 23/12/2026; skill `tres-leituras`).

Siga o formato e a profundidade do piloto aprovado em 24/10/2026 (ver `cofre/Pendências.md`, "Piloto"), e as
diretrizes completas atuais (ex.: "Tireoide e gestação", ATA 2026). Máximo de 3 agentes ao mesmo tempo.

**🧨 O FLUXOGRAMA ERRA ONDE A PROSA ACERTA (02/12/2026).** Nos dois primeiros itens escritos por esta skill, o
resumo em prosa estava certo e **o fluxograma endurecia ou esticava a recomendação**:
- na ETA 2026, o ramo "voltou à faixa de referência" dava **alta** a quem o consenso manda **seguir** (a dispensa
  vale só para calcitonina *inicialmente* normal);
- no PAIO 2026, um ramo acrescentava "encaminhar para cateterismo ou imagem molecular" a uma recomendação que só
  manda **relatar**, e outro confinava a dispensa do cateterismo ao cenário em que o exame não existe.

Por que acontece: o fluxograma **comprime** a recomendação em um rótulo de ramo, e o qualificador ("inicialmente",
"pode ser considerado", "quando houver disponibilidade") é a primeira coisa que cai. E é o pior lugar para o erro
estar, porque fluxograma é o que o aluno olha com pressa, na véspera da prova.

Portanto, no passo 5:
- o **revisor confere o fluxograma nó por nó e ramo por ramo**, contra a recomendação citada, como item próprio —
  não por amostragem, e não confiando em que o resumo já foi conferido;
- achado em fluxograma **se procura nos outros quatro arquivos** (`pts`, `flashcards`, `mapa`, `resumo`): em 02/12
  o engano da ETA tinha gêmeo atenuado no `mapa`, e o da contagem de evidências do PAIO tinha gêmeo no `mapa` e no
  `resumo`. Varra o termo, não só o trecho citado;
- o campo `fonte` de cada fluxograma diz **de onde o fluxo saiu** (figura de algoritmo, quadro de estratificação ou
  texto corrido) e, quando a conduta de um ramo vem de outra parte do documento, **qual parte** — foi assim que o
  ramo do PAIO ficou honesto: relatar é da recomendação, encaminhar é das Conclusões.

**Régua de tamanho: caracteres, não bytes.** `wc -c` conta bytes, e cada acento em UTF-8 ocupa dois: um resumo de
35 mil caracteres dá ~36 mil bytes. Os dois revisores de 02/12 acusaram "estouro" por isso. Meça com
`python3 -c "print(len(open('resumo.md',encoding='utf-8').read()))"`.

**Redator** (subagente; recebe o caminho do texto completo salvo no scratchpad):
- `resumo` em markdown, ~25–35 mil caracteres, seguindo as seções do documento: abre com "## Guia de leitura"
  (como a sociedade gradua força e evidência), traz **todas** as recomendações com força e qualidade da
  evidência, tabelas refeitas em palavras próprias e, na atualização, a seção "## Mudanças em relação à versão
  anterior".
- 🧨 **TÍTULO DE SEÇÃO É TERMO TÉCNICO, NÃO FRASE (08/12/2026).** Professor: *"Os capítulos estão cheios de
  frases de efeito de inteligência artificial [...] deixa os termos mais técnicos."* Nada de título em forma de
  pergunta ou de oração — "Indicações do ultrassom", não "Quando o ultrassom é indicado"; "Método de
  rastreamento", não "Como rastrear"; "Justificativa do consenso", não "Por que este consenso existe";
  "Aplicação clínica", não "O que muda na prática". A exceção são os blocos de prova, que ele pediu para manter
  como estão ("O que a prova cobra de…", "⚠️ Pegadinhas de prova"). O mesmo vale para o rótulo em negrito do
  tópico: substantivo descritivo, nunca frase de efeito ("Divergência na faixa dos 65 anos", não "A fronteira
  dos 65 anos é o ponto de tensão").
- **Nunca o caractere "|" em notação de evidência** (a Endocrine Society escreve "1|⊕⊕⊕◯"): o `mdToHtml`
  vira tabela qualquer linha com "|". Use "∣" (U+2223).
- **Palavras próprias**: nada de tradução literal das recomendações (o revisor procura).
- `pts`: 25 pontos-chave (string; força e evidência entre parênteses quando houver).
- `flashcards`: 25 `{q, a}`.
- `mapa`: `{nodes:[{label, children:[texto | {label, children}]}]}`, como nos itens atuais.
- `fluxogramas`: só dos algoritmos que existem no documento, `[{nos:[{tipo:"inicio"|"acao"|"decisao"|"fim",
  texto, ramos:[{tipo, texto, rotulo}]}]}]`. O redator vê a figura em imagem (`pdftoppm` da página), porque o
  texto extraído perde as setas.
- Linguagem: português do Brasil; fármacos pela DCB (nome comercial, se citado, com ® logo depois: "Foundayo®");
  nunca "diabético(a)", "obeso(a)" ou "hipertenso(a)" para a pessoa; evitar
  "freio", "desmame/desmamar" e "justamente".

**Revisor** (outro subagente, sem ver o raciocínio do redator): confere cada recomendação e cada número
(dose, corte, prazo, força, evidência) contra o texto completo, e as figuras em imagem. Classifica cada achado
em grave ou menor. Aplique todos. Com algum grave sem solução clara, a diretriz não entra: vai ao professor.

**Pente fino** (terceiro subagente, depois de aplicadas as correções): lê o item final como o aluno, sem abrir o registro da
revisão; responde os flashcards antes de ver a resposta; percorre cada fluxograma com três pacientes inventados; lê cada nó do
mapa como frase completa; procura contradição entre `resumo`, `pts`, `flashcards`, `mapa` e `fluxogramas`; só então confere na
fonte e corrige. Termina em `VEREDITO: PUBLICAR` ou `VEREDITO: NÃO PUBLICAR`. Sem o primeiro, nada se grava.

**Prévia**: renderize o `resumo` com o `mdToHtml` do app (prévia local do Playwright), no celular e no
computador, e confira que não sobra marcação crua nem tabela quebrada.

## 6. Gravar

Campos do item novo: `sub` (exatamente um de `DIR_SUBS`), `tema` (curto; na atualização, o **mesmo** tema do
item antigo), `titulo` "", `fonte` ("Sociedade (Revista)"), `ano`, `url` ("https://doi.org/…"), `resumo`, `pts`,
`flashcards`, `mapa`, `fluxogramas`, `at` (agora, em ms). Na atualização: o `at` do item antigo fica, e `atEdit`
recebe agora.

**Diretriz nova (desde 02/01/2027): `node .claude/skills/diretriz-nova-pubmed/grava.js <pasta> <rotulo>`** monta `espera.json` (a linha da tabela de
espera) e `gravar.sql` (backup, guarda, acréscimo ao fim da lista e conferência, para rodar inteiro numa chamada). Recusa a pasta cujo `pente.md` não
termina em `VEREDITO: PUBLICAR`. Os passos abaixo explicam o que ele faz e valem para a atualização de item, que ainda é feita à mão.

1. **Backup** antes: `insert into endodirect_global_state_backup (id, payload, backed_up_at, motivo) select
   'main-antes-diretriz-nova-<data>', payload, now(), '<motivo>' from endodirect_global_state where id='main';`
   (insert simples: a tabela não tem chave única).
2. O item tem ~55 KB: grave pela função **`gravar-diretriz`** (ver `cofre/Dados e Supabase.md`). Token e prazo
   **novos, gerados no minuto do deploy**; ensaio com o md5 "de hoje" zerado; gravação; a função volta ao 410 e
   o token é apagado.
   - **Nova:** acrescentar ao fim de `diretrizes`. Se a função não tiver o modo, acrescente à fonte dela no
     mesmo padrão de guarda (md5 do array atual e do item novo, lidos pelo Postgres).
   - **Atualização:** substituir o item da posição, com o tema como guarda (se a lista andou, nada é gravado).
3. **Conferir**: o item gravado tem o md5 esperado e o resto do payload ficou igual.
4. Nenhum item é apagado: a versão anterior fica no backup. Nunca a palavra DELETE no SQL (o conector recusa).
5. Se o professor estiver com o painel aberto, peça F5 antes de ele editar o mesmo tema.

## 7. O que NÃO se faz sozinho

- Núcleo `CLINICAL_GUIDELINES` da IA (há diretrizes dentro dele, como hiperaldosteronismo ES 2025 e incidentaloma
  adrenal ESE 2023): **não mexer**. Liste ao professor o que mudaria e peça o "pode".
- Questões do Banco, capítulos dos Resumos e flashcards da ferramenta ligados ao tema: **não mexer**; liste o que
  ficou divergente.
- Mural e avisos: não publicar; ofereça o texto se ele quiser.

## 8. Registrar e avisar

- Atualize o registro do cofre (data, PMIDs e o destino de cada um) e uma linha no `cofre/Decisões.md` quando
  algo foi inserido ou atualizado.
- Relato ao professor, em português, tratando-o por "o senhor", em poucas linhas:
  - inseridas (novas) e atualizadas: sociedade, ano, tema e link;
  - à espera do PDF;
  - possíveis que ficaram de fora, e por quê;
  - na fila para o mês seguinte;
  - o que mudaria no núcleo da IA, no Banco ou nos Resumos (pedindo o "pode").
- Nada novo: uma linha só ("Diretrizes: nada novo em <mês>").
