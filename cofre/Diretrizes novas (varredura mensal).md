---
tags: [cofre, diretrizes, automacao]
atualizado: 2026-12-22
---

# Diretrizes novas (varredura mensal)

Registro da tarefa agendada "Diretrizes novas do PubMed: varredura mensal", pedida pelo professor em 30/11/2026
(*"Deixe programado uma automação para fazer uma varredura se há alguma diretriz nova uma vez por mês no PubMed
[...] Automaticamente já fazer a inserção da nova na nossa plataforma"*). O método está na skill
`.claude/skills/diretriz-nova-pubmed/SKILL.md`.

- **Quando roda:** todo dia 1º, às 22h43 (horário de Brasília), nesta mesma sessão.
- **Última varredura:** 22/12/2026, antecipada a pedido do professor (janela de 27/11 a 22/12, por data de entrada no
  PubMed). A de 01/01/2027 continua agendada e olha de 17/12 em diante; antes de buscar, tenta de novo o texto completo
  dos três que ficaram "à espera do PDF" em 22/12.
- **22/12/2026:** nenhuma inserção, porque os três aprovados estão sem texto completo alcançável. A cota de janeiro segue
  inteira (0 de 3).
- **Inseridas em 02/12/2026:** 2 (ETA 2026 calcitonina, posição 344; consenso PAIO 2026, posição 345). Restam 1 de cota em dezembro.
- **Inserida em 14/12/2026, a pedido do professor (fora da varredura):** Febrasgo Position Statement nº 22/2026 (Febrasgo + SBEM), hipotireoidismo na gestação, posição 347, a partir do PDF que ele enviou. Conta na cota de dezembro: a cota do mês está esgotada (3 de 3).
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
| 43221984 | International FD/MAS Alliance e especialistas de 11 países (Delphi em três rodadas), 2027 International Clinical Practice Recommendations for FD/MAS (J Bone Miner Res, em nome da ASBMR; 10.1093/jbmr/zjag185; online em 21/12) | **atualização** da posição 63, "Síndrome de McCune-Albright" (consórcio FD/MAS, 2019). O resumo declara que atualiza as recomendações de 2019: denosumabe, burosumabe, fenotipagem da dor, "máculas cutâneas hiperpigmentadas" e o mixoma intramuscular como manifestação extraesquelética | **à espera do PDF** (1º da fila) |
| 43131056 | ISPAD Clinical Practice Consensus Guidelines 2026, cetoacidose diabética e estado hiperglicêmico hiperosmolar (Horm Res Paediatr; 10.1159/hrp/adaag078) | **nova**: a posição 45 é o consenso adulto ADA/EASD/JBDS/AACE/DTS 2024, e não há item de CAD na criança e no adolescente | **à espera do PDF** (2º) |
| 43182126 | IFSO, posicionamento com GRADE, cirurgia metabólica e bariátrica na obesidade com MASLD (Br J Surg; 10.1093/bjs/znag124) | **nova**: a posição 26 (MASLD/MASH, AASLD e nomenclatura multissociedade) não trata da cirurgia | **à espera do PDF** (3º; recomendação condicional, evidência baixa) |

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
2027 já trouxe o PREVENT), 43165989 (NCCN Guidelines Insights, tumores neuroendócrinos e adrenais, v2.2026: NCCN fora da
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
setembro, antes da 1ª varredura. Não foi julgado; fica para o professor dizer se quer.

**Fila de 02/12:** 43072764 (consenso coreano-japonês de doença de Cushing) e 42962688 (IFSO, quem prescreve a
farmacoterapia da obesidade) seguem na fila pelos mesmos motivos daquele dia.

## PMIDs vistos

| PMID | Documento | Destino | Data |
| --- | --- | --- | --- |
| 43221984 | FD/MAS 2027, recomendações internacionais (J Bone Miner Res) | à espera do PDF; atualização da posição 63 | 22/12/2026 |
| 43131056 | ISPAD 2026, CAD e EHH na criança e no adolescente (Horm Res Paediatr) | à espera do PDF; tema novo em Diabetes | 22/12/2026 |
| 43182126 | IFSO 2026, cirurgia metabólica e bariátrica na MASLD (Br J Surg) | à espera do PDF; tema novo em Obesidade | 22/12/2026 |
