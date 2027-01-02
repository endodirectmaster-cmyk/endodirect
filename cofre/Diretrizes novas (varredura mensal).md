---
tags: [cofre, diretrizes, automacao]
atualizado: 2027-01-02
---

# Diretrizes novas (varredura mensal)

Registro da tarefa agendada "Diretrizes novas do PubMed: varredura mensal", pedida pelo professor em 30/11/2026
(*"Deixe programado uma automação para fazer uma varredura se há alguma diretriz nova uma vez por mês no PubMed
[...] Automaticamente já fazer a inserção da nova na nossa plataforma"*). O método está na skill
`.claude/skills/diretriz-nova-pubmed/SKILL.md`.

- **Quando roda:** todo dia 1º, às 22h43 (horário de Brasília), nesta mesma sessão.
- **Última varredura:** 02/01/2027 (01h43 UTC; 01/01 às 22h43 de Brasília), janela de 17/12/2026 a 02/01/2027 por data de entrada no PubMed. A anterior foi em
  22/12/2026, antecipada a pedido do professor. A próxima é a de 01/02/2027.
- **22/12/2026 (varredura):** nenhuma inserção, porque os três aprovados estavam sem texto completo alcançável.
- **22/12/2026 (noite, a pedido do professor):** 4 gravações e 1 à espera do PDF (seção "Inserções de 22/12/2026", abaixo).
  O professor aprovou os cinco e mandou os PDFs de três; como a cota de dezembro já estava esgotada, as quatro gravações
  ficam registradas como pedido dele, acima da cota. A cota de janeiro segue inteira (0 de 3).
- **Inseridas em 02/12/2026:** 2 (ETA 2026 calcitonina, posição 344; consenso PAIO 2026, posição 345). Restam 1 de cota em dezembro.
- **Inserida em 14/12/2026, a pedido do professor (fora da varredura):** Febrasgo Position Statement nº 22/2026 (Febrasgo + SBEM), hipotireoidismo na gestação, posição 347, a partir do PDF que ele enviou. Conta na cota de dezembro: a cota do mês está esgotada (3 de 3).
- **Inserida em 23/12/2026, aprovada pelo professor (item 12 dos 24; fora da varredura e da cota):** protocolo do Ministério da Saúde para o
  carcinoma diferenciado de tireoide (Portaria Conjunta SAES/SCTIE nº 92, de 20/10/2026), posição 353, Tireoide, "Carcinoma diferenciado de
  tireoide no SUS (protocolo do Ministério da Saúde)". Primeira diretriz com as três leituras: revisão com 6 graves, pente fino com mais 3.
  - **Os PCDT não aparecem no PubMed.** Foi achado por acaso, na revisão de um caso do OSCE. Endereço: `gov.br/saude/pt-br/assuntos/pcdt/<letra>/…`,
    arquivo em `/@@download/file`. A página diz "Portaria Atualizada em …": confira se o arquivo é o mesmo pelo sha256.
  - **Protocolo do Ministério se contradiz por dentro** (texto velho da ATA 2015 com quadro novo da ATA 2025). A divergência que muda conduta fica
    junto da conduta, com as duas versões e a página; a de edição sai.
- **Limite:** até 3 diretrizes escritas por mês; as outras ficam na fila.

## Teste da busca (30/11/2026)

A busca só por tipo de publicação (Practice Guideline/Guideline) nos últimos 33 dias trouxe 13 itens, quase
todos fora do escopo (tuberculose geriátrica na Índia, doença de Gaucher na Polônia, suporte respiratório
pediátrico, volume de cirurgia bariátrica). Por isso a skill junta três buscas (título nas revistas da área, tipo
de publicação e nome da sociedade) e faz a triagem por sociedade e tema antes de qualquer escrita. Do teste,
candidatos para a 1ª varredura julgar: AFU 2026–2028 (incidentaloma e câncer adrenal, Fr J Urol), consenso
espanhol de CGM no DM2 em insulina basal (Endocrinol Diabetes Nutr) e a declaração da Sociedade Europeia de
Ginecologia sobre tratamento não hormonal dos sintomas da menopausa.

## 1ª varredura (02/12/2026)

48 candidatos nas três buscas; 5 passaram na triagem (um deles co-publicação do mesmo consenso), 9 ficaram como
"possível" e 34 saíram (tuberculose em idosos, Parkinson, suporte respiratório pediátrico, vários estudos de coorte
sobre a ATA 2025 — que são estudo original, não diretriz — e uma errata).

**🧨 A BUSCA (a) ESTOURA O LIMITE DO PUBMED.** A busca por título nas revistas da área tem 34 operadores booleanos e o
servidor recusa acima de 20 ("Query too complex"). Dividida em três, com 6 a 8 revistas cada e 5 ou 6 termos de
título. A skill ainda traz a versão longa; quem rodar de novo já sabe dividir.

**🧨 NENHUMA DAS APROVADAS TEM TEXTO NO PMC, E A REDE DA SESSÃO NÃO ALCANÇA AS EDITORAS.** Conferido com curl:
`doi.org` e `etj.bioscientifica.com` não resolvem (HTTP 000); `www.nature.com` resolve (está na lista de hosts
permitidos) mas o artigo redireciona para o login (HTTP 303 → idp.nature.com). Sem texto completo não se escreve —
as duas melhores ficaram "à espera do PDF". **Isto vai se repetir todo mês**, e cada mês cai numa editora diferente:
ou o professor sobe o PDF no Drive, ou se libera `doi.org` (e o host da editora) na rede da sessão.

| PMID | Documento | Destino |
| --- | --- | --- |
| 43023873 | ETA 2026, calcitonina no nódulo tireoidiano e rastreio do carcinoma medular (Eur Thyroid J, 10.1530/ETJ-26-0319) | **INSERIDA 02/12/2026** — Tireoide, "Calcitonina no nódulo tireoidiano", posição 344 |
| 43045815 | Consenso internacional (PAIO) 2026, imagem e seleção para adrenalectomia no hiperaldosteronismo primário (Nat Rev Endocrinol, 10.1038/s41574-026-01325-x) | **INSERIDA 02/12/2026** — Adrenal, "Imagem e lateralização no hiperaldosteronismo primário", posição 345 |
| 43072764 | Consenso coreano-japonês 2026, doença de Cushing (Endocr J) | na fila — não substitui o consenso da Pituitary Society 2021 que a plataforma já tem |
| 43069611 | O mesmo consenso acima, co-publicado em Endocrinol Metab (Seoul) | duplicata do 43072764 |
| 42962688 | IFSO 2026, quem deve prescrever farmacoterapia da obesidade (Lancet Diabetes Endocrinol) | na fila — é escopo de atuação, não conduta; pouco valor para o TEEM |

**Possíveis (ficaram de fora, com o motivo):** 43049482 (menopausa não hormonal, European Society of Gynecology —
sociedade fora da lista), 43064604 (MCG no DM2 em insulina basal, sociedades espanholas), 43002254 (fratura vertebral
por fragilidade, Fragility Fracture Network), 43051632/43051712 (incidentaloma e câncer adrenal, AFU — urologia
francesa), 42929023 (autofluorescência em cirurgia de tireoide, ESES), 43074614 (obesidade infantil da OMS — é o
artigo-resumo, não o documento original), 43076382 e 43042547 (menopausa, sem chancela formal da sociedade), 42935834
(ADA "Employment and Diabetes", conteúdo jurídico-trabalhista dos EUA).

## As duas primeiras inserções (02/12/2026)

O professor mandou os dois PDFs pela conversa, depois de a varredura ter travado por falta de texto completo. Os dois
foram escritos com redator e revisor independente, e subiram para a pasta comum do Drive no caminho.

| | ETA 2026 (calcitonina) | PAIO 2026 (imagem no HAP) |
| --- | --- | --- |
| Aba e tema | Tireoide · "Calcitonina no nódulo tireoidiano" | Adrenal · "Imagem e lateralização no hiperaldosteronismo primário" |
| Resumo | 34.891 caracteres, 5 tabelas | 34.984 caracteres, 4 tabelas |
| Recomendações | 10, com 5 e 8 desdobradas em A e B (grau único repetido) | 23 (R1 a R23); a R16 não tem grau no documento |
| Revisão | 1 grave, 14 menores — todos aplicados | 0 graves, 22 menores — 21 aplicados |
| Posição | 344 | 345 |

**Decisão de triagem:** nenhum dos dois substituiu item existente. A ETA 2026 trata da interpretação da calcitonina
no nódulo, e o item do acervo ("Carcinoma medular de tireoide", ATA 2015) trata do manejo; o PAIO trata só de imagem
e lateralização, e o item do acervo ("Hiperaldosteronismo primário", Endocrine Society 2025) cobre a doença inteira.
Entraram como temas novos, e o núcleo `CLINICAL_GUIDELINES` não foi tocado.

**Limitações da fonte que ficaram escritas no texto, em vez de completadas de memória:** a ETA não dá protocolo do
teste de estímulo (sem dose, via, velocidade de infusão ou tempos de coleta) e não discute pentagastrina no corpo do
texto; o PAIO não gradua força de recomendação (só qualidade de evidência, nenhuma acima de "baixa"), não dá
protocolo de cateterismo de veias adrenais nem taxa de insucesso, e **não traz o quadro de "key summary points" que o
próprio resumo do artigo promete** (conferido nas 18 páginas em imagem).

## Inserções de 22/12/2026 (aprovadas pelo professor)

Professor, ao rever o relatório da varredura antecipada: *"Pode lançar essas também"* (transição ISPAD/EASD/ADA e
ACC/AHA 2026) e, para os três "à espera do PDF", *"manda o DOI que baixo"*, com os três PDFs enviados na mesma noite.
Um item de cada vez, pelo método da skill. Redator e revisor independente foram subagentes abertos pela conversa
principal (o agente que gravou não tinha ferramenta de subagente); a gravação no banco foi só dele, sequencial.

| Documento | Destino | Revisão | Posição |
| --- | --- | --- | --- |
| Consenso ISPAD/EASD/ADA 2026, transição do jovem com diabetes para o cuidado adulto (Diabetologia; PMID 42734653, PMC13714030) | **INSERIDO** · Diabetes · "Transição do jovem com diabetes para o cuidado adulto" | 3 graves, 24 menores | 348 |
| ACC/AHA e mais 7 sociedades, 2026, prevenção primária cardiovascular (JACC, PMID 43170459; Circulation, PMID 43165698; PDF do professor em 22/12) | **INSERIDO** · Lípides · "Prevenção primária da doença cardiovascular" | 5 graves (omissões), 31 menores | 352 |
| FD/MAS 2027, recomendações internacionais (J Bone Miner Res; PMID 43221984) | **ATUALIZADO** · Endocrinopatias · "Síndrome de McCune-Albright" (no lugar do consórcio de 2019) | 3 graves, 19 menores | 63 |
| ISPAD 2026, CAD e EHH na criança e no adolescente (Horm Res Paediatr; PMID 43131056) | **INSERIDO** · Diabetes · "Cetoacidose diabética e estado hiperosmolar na criança e no adolescente" | 2 graves, 6 menores | 349 |
| IFSO 2026, cirurgia metabólica e bariátrica na obesidade com MASLD (Br J Surg; PMID 43182126) | **INSERIDO** · Obesidade · "Cirurgia metabólica e bariátrica na MASLD" | 1 grave, 14 menores | 350 |

- **Gravação:** `gravar-diretriz` com dois modos (acrescentar e substituir), token e prazo de 40 min novos a cada item,
  ensaio com md5 zerado, gravação, função de volta ao 410 e token apagado (v70/71, v72/73, v74/75, v76/77). Backups
  `main-antes-diretriz-nova-2026-12-22-<rótulo>` (transicao-ispad-easd-ada, fdmas-2027-pos63, ispad-2026-cad-ehh,
  ifso-2026-masld). Conferência por fora da função: md5 do resumo e dos pts lidos no banco iguais aos dos arquivos
  locais, itens anteriores e resto do payload iguais, e os itens gravados antes continuaram intactos a cada gravação.
- **Atualização da 63:** `sub`, `tema` e `fonte` ficaram como estavam, porque são a chave de mescla do painel
  (`fonte|tema|sub`); mudaram `ano` (2027), `url`, o conteúdo e `atEdit`; `at` e `atAprox` ficaram. O backup guarda o
  item de 2019 inteiro.
- **Transição:** a questão da fila da Questão do Dia sobre o consenso (gabarito D, preparo a partir de 12 a 24 meses
  antes) foi conferida contra o item, sem contradição. O resumo compara com o ADA Standards of Care 2027 (14.84 a
  14.86, nível C: sem idade de corte; preparo o mais tardar 1 ano antes).
- **ISPAD:** o resumo traz as diferenças em relação ao consenso de adultos da posição 45.
- **IFSO:** recomendação condicional com evidência de baixa qualidade, marcada em todos os campos; sem fluxograma,
  porque o documento não traz algoritmo.
- **FD/MAS:** 5 fluxogramas montados a partir dos Quadros e do texto (o documento não tem algoritmo; os fluxogramas A
  a J estão no suplementar 3, que não vem no PDF), e o campo `fonte` de cada um diz isso.

**🧨 PMC COM DESAFIO ANTI-ROBÔ: O PDF VEM DO ACERVO ABERTO DO PMC NA AWS.** Em 22/12 a página do PMC e a da Springer
responderam com desafio de JavaScript ao `curl`. O texto em XML veio do `efetch` (E-utilities), e o PDF, as figuras e o
suplemento vieram do bucket público oficial `pmc-oa-opendata.s3.amazonaws.com/PMC<id>.<versão>/`, que só tem artigo de
acesso aberto; o JSON do mesmo endereço traz o md5 de cada arquivo, conferido. Contornar o desafio com navegador
automático foi barrado e não se tenta.

**🧨 ACC/AHA: HOST LIBERADO, MAS COM DESAFIO DO CLOUDFLARE.** `www.ahajournals.org` foi liberado no ambiente em 22/12
(cartão aprovado pelo professor). O site responde 403 com `cf-mitigated: challenge`, que é bloqueio anti-robô do
próprio site e não da rede: não se troca User-Agent nem caminho de rede para passar. JACC e ScienceDirect estão fora da
rede da sessão. A conversa principal pediu o PDF ao professor; quando vier, entra pelo mesmo método (sociedades fora da
lista da skill, aceitas por ele; onde divergir da SBC 2025 em lípides ou da SBD e do ADA 2027 em diabetes, o item diz
isso ao lado).

**🧨 LIMITE DE 10 MB DO CONECTOR DO DRIVE.** O PDF do ISPAD (8,7 MB) não subiu à pasta comum: a chamada passa de 10 MB
depois da codificação e é recusada inteira. Subiram os outros três (transição, FD/MAS e IFSO), registrados na etapa
`drive_artigo` para a checagem diária não tratá-los como novos.

**Lint de estilo:** o vetor de "diabético(a)" da ferramenta local barrava também "cetoacidose diabética". Corrigido: a
regra vale para a pessoa; cetoacidose, pé, retinopatia, neuropatia e nefropatia diabética são termo técnico.

## 2ª varredura (22/12/2026, antecipada)

Pedido do professor em 22/12/2026, ao rever a lista de trabalhos de fim de ano: *"Diretrizes novas antes da rotina
mensal [...] Acho que falta isso, confere?"*. Janela de 27/11 a 22/12/2026, por data de entrada no PubMed.

**Busca.** A (a) em quatro partes, de 6 ou 7 revistas cada, com os 8 termos de título (14 operadores por busca, abaixo
do limite de 20). A (b) e a (c) como na skill. 🧨 **O conector do PubMed não aplica três termos da skill**
(`Consensus[pt]`, `"Consensus Development Conference"[pt]` e `"European Society of Endocrinology"[ti]`). O aviso só
aparece no campo `hint` da resposta, e a busca roda sem eles. Para cobrir a falta, rodei
`"European Society of Endocrinology"[tiab] OR Delphi[ti]` nos temas da (b) e `"Consensus Statement"[pt]` pela
E-utilities (`esearch.fcgi`, que reconhece o tipo). Foi esta última que trouxe o posicionamento da IFSO. Os metadados
saíram do `esummary.fcgi` em JSON, mais leve que o `get_article_metadata` (que também esbarra no limite de chamadas).

**Resultado.** 75 PMIDs únicos: 20 são as seções do ADA Standards of Care 2027 (43182995 a 43183014, já tratadas em
21/12), 3 passaram na triagem, 10 ficaram como "possível" e 42 saíram.

| PMID | Documento | Na plataforma | Destino |
| --- | --- | --- | --- |
| 43221984 | International FD/MAS Alliance e especialistas de 11 países (Delphi em três rodadas), 2027 International Clinical Practice Recommendations for FD/MAS (J Bone Miner Res, em nome da ASBMR; 10.1093/jbmr/zjag185; online em 21/12) | **atualização** da posição 63, "Síndrome de McCune-Albright" (consórcio FD/MAS, 2019). O resumo declara que atualiza as recomendações de 2019: denosumabe, burosumabe, fenotipagem da dor, "máculas cutâneas hiperpigmentadas" e o mixoma intramuscular como manifestação extraesquelética | **ATUALIZADO 22/12/2026** (PDF do professor), posição 63 |
| 43131056 | ISPAD Clinical Practice Consensus Guidelines 2026, cetoacidose diabética e estado hiperglicêmico hiperosmolar (Horm Res Paediatr; 10.1159/hrp/adaag078) | **nova**: a posição 45 é o consenso adulto ADA/EASD/JBDS/AACE/DTS 2024, e não há item de CAD na criança e no adolescente | **INSERIDO 22/12/2026** (PDF do professor), posição 349 |
| 43182126 | IFSO, posicionamento com GRADE, cirurgia metabólica e bariátrica na obesidade com MASLD (Br J Surg; 10.1093/bjs/znag124) | **nova**: a posição 26 (MASLD/MASH, AASLD e nomenclatura multissociedade) não trata da cirurgia | **INSERIDO 22/12/2026** (PDF do professor), posição 350 (recomendação condicional, evidência baixa) |

**Texto completo, conferido nos quatro caminhos da skill:**
- **PMC:** nenhum dos três tem PMCID (`idconv` e `esummary`). O FD/MAS tem dois autores do NIH, e a política de acesso
  público do NIH exige o depósito do manuscrito no PMC sem embargo; vale olhar de novo em 01/01.
- **Editora:** os três estão na Oxford Academic. A Horm Res Paediatr saiu da Karger, e o DOI redireciona para
  `academic.oup.com`. O `academic.oup.com` responde 403 ao curl e ao WebFetch, e o 403 vem do próprio site (checagem
  anti-robô): o proxy da sessão deixa o host passar e não registra recusa, então pedir liberação de rede não resolve.
  O Europe PMC marca o ISPAD e o IFSO como "Subscription required"; o FD/MAS ainda não está indexado lá. O
  `api.openalex.org` está fora da rede da sessão.
- **Pasta comum "Endodirect – Artigos para a IA":** nenhum dos três (busca `in ancestors` por DOI, código e palavras
  do título).
- **Resto do Drive:** só PDFs antigos de CAD (2022) e um de McCune-Albright (2021); nenhum destes documentos.
- Nenhum PDF foi baixado, então nada subiu à pasta comum. Pela orientação de 22/12, o PDF não foi solicitado ao professor.

**Possíveis (ficaram de fora, com o motivo):** 43170459 (ACC/AHA e mais 7 sociedades dos EUA, 2026, prevenção primária
cardiovascular: sociedades fora da lista e documento de cardiologia; em lípides a plataforma segue a SBC 2025, e o ADA
2027 já trouxe o PREVENT; **aprovado pelo professor em 22/12, à espera do PDF**), 43165989 (NCCN Guidelines Insights, tumores neuroendócrinos e adrenais, v2.2026: NCCN fora da
lista, e o texto é resumo de atualização), 43148692 (diabetes gestacional, CNGOF e Sociedade Francesa de Diabetologia:
sociedades nacionais fora da lista), 43204969 (menopausa e saúde hepática, consenso de especialistas na Maturitas, sem
sociedade da lista), 43150151 (fratura por fragilidade na criança e no adolescente, ISPED, sociedade pediátrica
italiana), 43147456 (obesidade hipotalâmica adquirida, Delphi nacional espanhol), 43189880 (SOMP, posicionamento do
grupo italiano EGOI; a posição 11 já cobre o tema pela diretriz internacional de 2023), 43167894 (osteogênese imperfeita
grave no adulto, Brittle Bone Society), 43120615 (MCG no hiperinsulinismo congênito, white paper da rede CHI), 43191533
(técnica de injeção de insulina em jovens, painel FITTER, sem sociedade).

**Saíram (42):** estudo original, carta, errata, editorial, anúncio, anais ou revisão (43182710, 43146430, 43109544,
43193183, 43137764, 43171296, 43146067, 43217956, 43211465, 43153267, 43175545, 43143530, 43139166, 43137051, 43172745,
43164924, 43214381, 43182244, 43184771); tema fora da endocrinologia (43186360, 43139164, 43111471, 43194623, 43125575,
43132478, 43212639, 43197149, 43206698, 43168467, 43132069, 43130357, 43119416, 43112898, 43112873); documento nacional
fora da lista ou de atenção primária (43160942, 43163619, que é o ADA sobre tecnologia em diabetes na atenção primária
dos EUA, 43151420, 43116302, 43138081, 43138088, 43150586, 43105721).

**Fora das duas janelas, para registro:** o consenso ISPAD/EASD/ADA sobre a transição do jovem com diabetes para o
cuidado adulto (42734244 em Diabetes Care, 42734653 em Diabetologia, 42784528 em Horm Res Paediatr) entrou no PubMed em
setembro, antes da 1ª varredura. O professor quis: **inserido em 22/12/2026**, posição 348.

**Fila de 02/12:** 43072764 (consenso coreano-japonês de doença de Cushing) e 42962688 (IFSO, quem prescreve a
farmacoterapia da obesidade) seguem na fila pelos mesmos motivos daquele dia.

**Entrou na fila em 24/12:** 42684865, consenso WSOPRAS/ITEDS 2026 de doença ocular tireoidiana (Ophthalmic Plast Reconstr Surg,
10.1097/IOP.0000000000003277), achado na revisão dos capítulos. Texto completo aberto no PMC (PMC13730303, CC BY-NC-ND: figura não se
reproduz). Conferir em janeiro contra a ATA/ETA 2022, que a plataforma já tem: pulso com até 7,5 g por ciclo, prednisona com radioiodo conforme o
risco e evidência insuficiente para o micofenolato, que o capítulo de Oftalmopatia e a aula 94 citam pela EUGOGO 2021.

**Entrou na fila em 26/12:** 42179051, consenso da European Atherosclerosis Society 2026 sobre a hipercolesterolemia familiar na criança e no
adolescente (Eur Heart J, 10.1093/eurheartj/ehag382), achado na revisão dos capítulos. Texto completo aberto no PMC (PMC13337236, CC BY-NC: figura
não se reproduz). Diverge da SBC 2025, que a plataforma segue: estatina na primeira década de vida, idealmente a partir dos 6 anos (SBC: 8 a
10 anos); meta de 135 mg/dL dos 6 aos 9 anos e de 115 a partir dos 10 ou, com outro agravante, desde os 6 (SBC: 130). O item novo diz as duas; se os capítulos também contam as duas, quem decide é o professor.

## 3ª varredura (02/01/2027)

**Busca.** A (a) em três partes, a (b) e a (c) pelo conector (18 PMIDs), mais quatro buscas pela E-utilities com os temas no título e as sociedades em `[tiab]`: 55 PMIDs únicos, 49 novos. Nada estava "à espera do PDF" de dezembro.
Dois comentários levaram a consensos que tinham entrado antes da janela (Pituitary Society e International Atherosclerosis Society).

**Inseridos (cota de janeiro: 2 de 3), os dois da fila, com texto completo aberto no PMC:**

| PMID | Documento | Na plataforma | Destino |
| --- | --- | --- | --- |
| 42179051 | EAS 2026, hipercolesterolemia familiar na criança e no adolescente (Eur Heart J, PMC13337236) | **nova**: a posição 55 é a da SBC e trata sobretudo do adulto | **inserido**, posição 354, 02/01/2027, 03:40 UTC |
| 42684865 | WSOPRAS e ITEDS 2026, doença ocular da tireoide (Ophthalmic Plast Reconstr Surg, PMC13730303) | **nova**: fica ao lado da posição 25 (ATA/ETA 2022), que continua valendo; o consenso é só de cirurgiões orbitários | **inserido**, posição 355, 02/01/2027, 05:15 UTC |

**À espera do PDF (quatro, todos temas que a aba não tem); a terceira vaga de janeiro é do primeiro que chegar:**

| PMID | Documento | Por que interessa | Texto completo |
| --- | --- | --- | --- |
| 43243773 | ESPE com outras dez sociedades, 2026, investigação endócrina na obesidade infantil (Obes Rev, 10.1111/obr.70273) | valores de referência próprios da obesidade para tireoide, eixo GH e IGF-1 e cortisol, e indicação de teste genético; a posição 41 (ESE 2020) é de adultos | Wiley, fora da rede da sessão; sem PMC |
| 43230871 | SBRA, ABESO e FEBRASGO, 2026, tratamento farmacológico da obesidade na mulher em reprodução assistida (JBRA Assist Reprod, 10.5935/1518-0557.20260126) | posicionamento brasileiro; suspensão do agonista do GLP-1 antes da coleta de óvulos e da transferência | revista aberta, mas `www.jbra.com.br` está fora da rede da sessão; sem PMC ainda |
| 43245037 | The Menopause Society e ISSWSH, 2027, síndrome geniturinária da menopausa na mulher com câncer de mama ou alto risco (Menopause, 10.1097/GME.0000000000002974) | atualização do consenso de 2018 | LWW, fora da rede da sessão |
| 42642458 | Pituitary Society, 2026, teste genético nos adenomas hipofisários (Nat Rev Endocrinol, 10.1038/s41574-026-01291-4) | quem testar e que genes; achado pelo comentário 43254680 | Nature, só para assinantes |

**Possíveis (ficaram de fora, com o motivo):** 43020860 (International Atherosclerosis Society 2026, hipertrigliceridemia, Nat Rev Cardiol: sociedade fora da lista, mas pode atualizar a posição 54), 42878500 (ACOG 2026, sintomas
vasomotores, sono e humor na menopausa: fora da lista; o tema está na posição 29), 42709002 (AACE 2026, tecnologia em diabetes no adulto, Endocr Pract: o ADA 2027 cobre o tema), 43203123 e 43205863 (obesidade e insuficiência cardíaca, sociedades
de cardiologia), 43237490 (diabetes pancreatogênico, sociedade chinesa), 43228175 (edema de medula óssea e osteoporose transitória, Delphi sem sociedade).

**Saíram:** sociedades nacionais fora da lista (43242877, Itália; 43249428, Oriente Médio, África e Ásia; 43252221, Turquia; 43259260, China; 43261099, Polônia); tema fora da endocrinologia (43225316, 43240895, 43263840, 43229907, 43224147, 43225709,
43256574, 43256575, 43256577, 43256588, 43265293, 43265305); estudo original, revisão, carta, errata, relato ou notícia (43200551, 43201344, 43202385, 43219010, 43228892, 43228942, 43231567, 43234040, 43239351, 43241201, 43242160, 43244228, 43244730,
43247054, 43247996, 43252883, 43253757, 43254631, 43254680, 43257833, 43259530, 43260303, 43260600, 43260654, 43264527).

**Fila de 02/12:** 43072764 (Cushing, Coreia e Japão) e 42962688 (IFSO, quem prescreve) seguem na fila, pelos motivos daquele dia.

## PMIDs vistos

| PMID | Documento | Destino | Data |
| --- | --- | --- | --- |
| 42684865 | WSOPRAS e ITEDS 2026, doença ocular da tireoide (Ophthalmic Plast Reconstr Surg) | **inserido**, posição 355 | 02/01/2027 |
| 42179051 | EAS 2026, hipercolesterolemia familiar na criança e no adolescente (Eur Heart J) | **inserido**, posição 354 | 02/01/2027 |
| sem PMID | PCDT do Ministério da Saúde 2026, diabetes tipo 2 (Portaria SCTIE/MS nº 13, de 21/02/2026; Conitec) | **inserido**, posição 351 | 22/12/2026 |
| 43221984 | FD/MAS 2027, recomendações internacionais (J Bone Miner Res) | **atualizado**, posição 63 | 22/12/2026 |
| 43131056 | ISPAD 2026, CAD e EHH na criança e no adolescente (Horm Res Paediatr) | **inserido**, posição 349 | 22/12/2026 |
| 43182126 | IFSO 2026, cirurgia metabólica e bariátrica na MASLD (Br J Surg) | **inserido**, posição 350 | 22/12/2026 |
| 42734653 | Consenso ISPAD/EASD/ADA 2026, transição para o cuidado adulto (Diabetologia; co-publicações 42734244 e 42784528) | **inserido**, posição 348 | 22/12/2026 |
| 43170459 | ACC/AHA 2026, prevenção primária cardiovascular (JACC; co-publicação 43165698 na Circulation) | **inserido**, posição 352 | 22/12/2026 |
