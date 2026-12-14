---
tags: [cofre, diretrizes, automacao]
atualizado: 2026-12-14
---

# Diretrizes novas (varredura mensal)

Registro da tarefa agendada "Diretrizes novas do PubMed: varredura mensal", pedida pelo professor em 30/11/2026
(*"Deixe programado uma automação para fazer uma varredura se há alguma diretriz nova uma vez por mês no PubMed
[...] Automaticamente já fazer a inserção da nova na nossa plataforma"*). O método está na skill
`.claude/skills/diretriz-nova-pubmed/SKILL.md`.

- **Quando roda:** todo dia 1º, às 22h43 (horário de Brasília), nesta mesma sessão.
- **Última varredura:** 02/12/2026 (janela de 26/10 a 02/12, por data de entrada no PubMed). A próxima olha de 27/11 em diante.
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

## PMIDs vistos

| PMID | Documento | Destino | Data |
| --- | --- | --- | --- |
