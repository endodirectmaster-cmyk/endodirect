---
name: casos-osce
description: Escreve, revisa e publica casos clínicos do banco do OSCE do Endodirect (tabela osce_casos): redator, revisor independente e pente fino às cegas antes de ir ao ar. Use ao criar casos para temas que ainda não têm, ao corrigir um caso no ar, ou quando o professor pedir mais casos de OSCE.
---

# Casos do OSCE (banco de casos)

Professor, 22/12/2026: *"ao invés de gerar o OSCE por IA, eu acho que a gente já poderia deixar um banco gigantesco [...]
conforme fosse escolhendo, ia puxando do nosso banco"*. Meta: um caso para cada tema clínico dos Resumos (108, sem
Endocrinologia Básica). Tema sem caso continua gerado por IA na tela do aluno, até ganhar o seu.

## 🔎 A regra que manda nas outras (23/12/2026)

*"Eu não consigo olhar todos os casos para aprovar, então eu tenho que confiar em você. Nesse sentido, sempre passar um
pente fino antes de publicar um caso, para saber que ele está correto mesmo e não tem nenhuma falha grave."*

**Nenhum caso vai ao ar sem as três leituras, cada uma por um agente diferente** (desde 23/12/2026 a regra vale para todo texto
novo da plataforma: skill `tres-leituras`):

1. **Redator** (o modelo mais forte disponível, três casos por agente): `ORIENTACAO.md`, `MISTO.md` e `IMAGENS.md`.
2. **Revisor** (outro agente, os mesmos três): `REVISAO.md`. Corrige em `final/` e registra em `rev/`.
3. **Pente fino** (terceiro agente, quatro ou cinco casos): `PENTE_FINO.md`. Resolve às cegas em `cego/`, grava a resposta e só então abre o
   gabarito. Termina em `VEREDITO: PUBLICAR` ou `VEREDITO: NÃO PUBLICAR`. Grave sem solução segura fica fora do ar.

No primeiro lote (29 casos), depois de redator e revisor, o pente fino ainda achou falhas graves em quase metade dos casos,
quase todas nas dissertativas: critério que reprova conduta aceita por outra diretriz, item essencial que a pergunta não
solicita e conduta perigosa fora da lista de erros. O pente fino não é formalidade.

**A leitura às cegas é às cegas mesmo.** Quem coordena não conta ao terceiro leitor nenhum achado (nem de figura, nem de gabarito) antes de
ele gravar a resposta. Em 23/12, um recado meu sobre a troca de uma figura revelou o que ele tinha de descobrir. Se algo mudou no caso, refaça o
`cego/` e avise só que o arquivo é outro.

No máximo três agentes ao mesmo tempo. Cada um grava caso por caso, para nada se perder se o limite de uso acabar.

O texto comum de cada pedido está pronto: `PEDIDO_REDATOR.md`, `PEDIDO_REVISOR.md` e `PEDIDO_PENTE.md`. O prompt do agente diz a
pasta, manda ler o pedido e traz só o que muda: a lista de casos (`sub` e `tema` exatos, nome do arquivo), as sugestões de arco,
os pontos incertos que o redator declarou.

## Pasta de trabalho

Fora do repositório (o repositório é público e o caso é conteúdo pago): `<scratchpad>/osce/` com `bruto/`, `final/`, `rev/`,
`cego/`, `pente/`, `imagens/`, `fontes/` e uma cópia dos arquivos desta skill. `python3 -I faz_cego.py <id>…` gera
`cego/<id>.json` (o que o aluno vê, sem gabarito, sem o tema e sem a legenda da figura); gere de novo se a pergunta mudar.
`python3 -I indice.py` refaz `fontes/INDICE.md`, a lista dos artigos já baixados, para o agente seguinte não baixar de novo.

O que falta: `select id, sub, tema, status from public.osce_casos` contra os temas dos Resumos (`privado` true, sem os de
estudo com ano no nome e sem Endocrinologia Básica).

## Publicar

1. `python3 -I confere.py final/<id>.json` tem de dar OK, e `pente/<id>.md` tem de trazer `VEREDITO: PUBLICAR`.
2. Carga pela função `gravar-diretriz` com a fonte `gravar-caso.ts`: token novo e prazo curto trocados na hora do deploy
   (`TOKEN_SHA` e `PRAZO`; o token fica em arquivo 0600, nunca impresso). `carga.js --ensaio` primeiro; depois sem o ensaio, com
   os ids. As imagens vão para `endodirect-assets/osce/`. O caso entra **sempre como rascunho**, inclusive quando troca o
   conteúdo de um caso no ar (a versão anterior fica em `endodirect_tarefa_cc_bkp`, etapa `osce_caso`).
3. A função volta ao 410 e o token é apagado.
4. `update public.osce_casos set status='aprovado', aprovado_em=now() where id in (…)`, só com os ids liberados.
5. Correção das dissertativas com o modelo de verdade: `select public.endodirect_osce_testar('<id>', <etapa a partir de 0>,
   '<resposta>')` e, numa consulta separada, `net._http_response`. Teste uma resposta boa em estilo telegráfico e uma perigosa.
   Custa cerca de US$ 0,01 cada; é a API da plataforma, aprovada pelo professor para esta correção.

Corrigir um caso no ar: mudança de conteúdo clínico passa pelo pente fino de novo antes de voltar.

## Depois

Achado em capítulo da plataforma não se corrige daqui: entra na lista para o professor, com o trecho atual, a correção e a fonte.
