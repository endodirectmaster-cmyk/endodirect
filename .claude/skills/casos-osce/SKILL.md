---
name: casos-osce
description: Escreve, revisa e publica casos clínicos do banco do OSCE do Endodirect (tabela osce_casos): redator, revisor independente e pente fino às cegas antes de ir ao ar. Use ao criar casos para temas que ainda não têm, ao corrigir um caso no ar, ou quando o professor pedir mais casos de OSCE.
---

# Casos do OSCE (banco de casos)

Professor, 22/12/2026: *"ao invés de gerar o OSCE por IA, eu acho que a gente já poderia deixar um banco gigantesco [...]
conforme fosse escolhendo, ia puxando do nosso banco"*. Meta: um caso para cada tema clínico dos Resumos (114, sem
Endocrinologia Básica). Tema sem caso continua gerado por IA na tela do aluno, até ganhar o seu.

**Completo desde 25/12/2026 (114 de 114).** Daqui em diante: capítulo clínico novo nos Resumos precisa de caso novo, e mudança de
conduta em capítulo exige reler o caso do mesmo tema.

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
`cego/` e avise só que o arquivo é outro. Os pontos que o revisor deixou para ele vão em `pedidos/depois/<id>.md`, um arquivo por caso, com a ordem de
abrir só depois da leitura às cegas daquele caso (num arquivo único, em 23/12, o leitor viu os três de uma vez).

No máximo três agentes ao mesmo tempo. Cada um grava caso por caso, para nada se perder se o limite de uso acabar.

O texto comum de cada pedido está pronto: `PEDIDO_REDATOR.md`, `PEDIDO_REVISOR.md` e `PEDIDO_PENTE.md`. O prompt do agente diz a
pasta, manda ler o pedido e traz só o que muda: a lista de casos (`sub` e `tema` exatos, nome do arquivo), as sugestões de arco,
os pontos incertos que o redator declarou.

## Pasta de trabalho

Fora do repositório (o repositório é público e o caso é conteúdo pago): `<scratchpad>/osce/` com `bruto/`, `final/`, `rev/`,
`cego/`, `pente/`, `imagens/`, `fontes/` e uma cópia dos arquivos desta skill. `python3 -I faz_cego.py <id>…` gera
`cego/<id>.json` (o que o aluno vê, sem gabarito, sem o tema e sem a legenda da figura); gere de novo se a pergunta mudar.
`python3 -I indice.py` refaz `fontes/INDICE.md`, a lista dos artigos já baixados, para o agente seguinte não baixar de novo.

O que falta, pela lista que a tela do aluno usa:
`with a as materialized (select public.endodirect_acervo_totais() as t), l as (select k.key as sub, x.tema from a, jsonb_each(a.t->'temas') k, jsonb_array_elements_text(k.value) x(tema)) select sub, tema from l where sub<>'Endocrinologia Básica' and not exists (select 1 from public.osce_casos o where o.sub=l.sub and o.tema=l.tema and o.status='aprovado');`

**Comparar os casos entre si** (`coerencia/` dentro da pasta de trabalho): `tabela.py` lista, regra a regra, todas as frases dos casos que trazem uma dose, um
corte ou uma conduta (`--grupos` grava as tabelas; ou uma regex solta), e `confere_banco.py` compara cada `final/<id>.json` com o que está no ar, por md5.

## Publicar

1. `python3 -I confere.py final/<id>.json` tem de dar OK, e `pente/<id>.md` tem de trazer `VEREDITO: PUBLICAR`.
2. **Carga em duas partes (desde 23/12/2026).** Copie `index-carga.ts`, `chave.js` e `envia.js` para `<scratchpad>/carga/`. `node chave.js 40` gera a chave
   (arquivo 0600, nunca impressa) e mostra `TOKEN_SHA` e `PRAZO`; publique a função `gravar-diretriz` com o `index-carga.ts` e esses dois valores
   (`verify_jwt` false). `node envia.js <lote> osce <id> …` sobe as imagens a `endodirect-assets/osce/` e deixa cada caso, sem `apoio` nem `contas`, na
   tabela de espera `endodirect_carga_espera`. A função não toca em `osce_casos`. O mesmo cliente manda trocas de capítulo (`trocas`) e diretriz nova
   (`diretriz`).
3. SQL, só com os ids liberados pelo pente fino (caso novo; `sub` e `tema` têm de existir nos Resumos, senão a linha não entra):
   ```sql
   insert into public.osce_casos (id, sub, tema, titulo, caso, status, aprovado_em)
   select e.chave, e.dado->>'sub', e.dado->>'tema', e.dado->>'titulo', e.dado, 'aprovado', now()
   from public.endodirect_carga_espera e where e.lote = '<lote>' and jsonb_typeof(e.dado) = 'object'
     and exists (select 1 from endodirect_global_state g, jsonb_array_elements(g.payload->'diretrizes') d
                 where g.id = 'main' and d->>'privado' = 'true' and d->>'sub' = e.dado->>'sub' and d->>'tema' = e.dado->>'tema')
   on conflict (id) do nothing returning id, status, jsonb_array_length(caso->'etapas');
   ```
   Troca de caso no ar: antes, cópia em `endodirect_tarefa_cc_bkp` (etapa `osce_caso`); depois, `update` com o md5 do caso antigo como guarda.
4. A função volta ao 410 (`Deno.serve(() => new Response("gone", { status: 410 }));`), a chave é apagada e cada imagem é conferida pelo sha256 no endereço público.
5. Correção das dissertativas com o modelo de verdade: `select public.endodirect_osce_testar('<id>', <etapa a partir de 0>,
   '<resposta>')` e, numa consulta separada, `net._http_response`. Teste uma resposta boa em estilo telegráfico e uma perigosa.
   Custa cerca de US$ 0,01 cada; é a API da plataforma, aprovada pelo professor para esta correção.

Corrigir um caso no ar: mudança de conteúdo clínico passa pelo pente fino de novo antes de voltar.

**Leitura às cegas comprometida** (o leitor viu a letra certa ou um achado antes de responder): outro agente resolve o caso só com o
`cego/` e as figuras, sem corrigir nada. Em 24/12 isso achou uma questão discutível num caso já com `PUBLICAR`. Quem fez a leitura pode
corrigir, e as mudanças são conferidas por um leitor que não as escreveu.

## Coerência entre os casos (26/12/2026)

Dois casos com a mesma pergunta têm de aceitar a mesma resposta. Antes do pente fino de um caso novo, compare critérios, erros perigosos e doses com os casos
vizinhos (`tabela.py`), como em `COERENCIA.md`, que traz também a varredura do banco inteiro.

## Depois

Achado em capítulo da plataforma não se corrige daqui: entra na lista para o professor, com o trecho atual, a correção e a fonte.
