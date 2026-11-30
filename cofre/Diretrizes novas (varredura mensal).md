---
tags: [cofre, diretrizes, automacao]
atualizado: 2026-11-30
---

# Diretrizes novas (varredura mensal)

Registro da tarefa agendada "Diretrizes novas do PubMed: varredura mensal", pedida pelo professor em 30/11/2026
(*"Deixe programado uma automação para fazer uma varredura se há alguma diretriz nova uma vez por mês no PubMed
[...] Automaticamente já fazer a inserção da nova na nossa plataforma"*). O método está na skill
`.claude/skills/diretriz-nova-pubmed/SKILL.md`.

- **Quando roda:** todo dia 1º, às 22h43 (horário de Brasília), nesta mesma sessão.
- **Última varredura:** nenhuma ainda. A 1ª (01/12/2026) olha os 35 dias anteriores (desde 26/10/2026).
- **Limite:** até 3 diretrizes escritas por mês; as outras ficam na fila.

## Teste da busca (30/11/2026)

A busca só por tipo de publicação (Practice Guideline/Guideline) nos últimos 33 dias trouxe 13 itens, quase
todos fora do escopo (tuberculose geriátrica na Índia, doença de Gaucher na Polônia, suporte respiratório
pediátrico, volume de cirurgia bariátrica). Por isso a skill junta três buscas (título nas revistas da área, tipo
de publicação e nome da sociedade) e faz a triagem por sociedade e tema antes de qualquer escrita. Do teste,
candidatos para a 1ª varredura julgar: AFU 2026–2028 (incidentaloma e câncer adrenal, Fr J Urol), consenso
espanhol de CGM no DM2 em insulina basal (Endocrinol Diabetes Nutr) e a declaração da Sociedade Europeia de
Ginecologia sobre tratamento não hormonal dos sintomas da menopausa.

## PMIDs vistos

| PMID | Documento | Destino | Data |
| --- | --- | --- | --- |
