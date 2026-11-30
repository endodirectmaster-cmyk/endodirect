---
name: mural-claude-code
description: Tarefa diária do Claude Code que faz o trabalho de IA que o servidor deixou de fazer em 30/11/2026 (v555): resumo dos artigos novos do radar (aiSummary false), Breaking News, página + card-infográfico do Mural e discussões automáticas, sem a API cobrada à parte, com backup e conferência por md5. Use na tarefa agendada diária, quando o professor pedir para "rodar o Mural/radar/notícias/discussões", ou quando houver item do radar com resumo pendente, artigo na fila do Mural ou discussão na fila.
---

# Mural, radar, notícias e discussões pelo Claude Code (tarefa diária)

Professor, 30/11/2026: *"nunca utilizar execução de API sendo cobrada à parte"*. Desde a v555, quatro automações do
servidor não chamam mais a API da Anthropic (`RADAR_PELA_API`, `NEWS_PELA_API`, `ARTIGO_PELA_API`,
`DISCUSSAO_PELA_API` = false). O servidor continua buscando artigos e notícias; o TEXTO que a API escrevia é escrito
aqui, dentro do limite semanal do professor. Ver `cofre/Decisões.md` (30/11/2026, v555).

**Como as ferramentas garantem que o item sai igual ao do servidor.** Você escreve o texto; a ferramenta entrega esse
texto às próprias funções do lib (`buildMuralItem`, `classifyNews`/`buildBreakingItem`, `gerarArtigo`,
`gerarDiscussao`) no lugar da resposta da API, com um `fetch` simulado que recusa qualquer rede. Valem as mesmas regras
do servidor: rótulos canônicos, fármacos em DCB (`farmacosPt`), conferência de números (`conferirNumeros`,
`MAX_NUMEROS_FORA`), card-infográfico completo (`normCardV2`), tabelas do artigo (`inserirTabelas`), mínimo de 800
caracteres. A ferramenta gera o `.sql` com backup, guarda e conferência por md5; você roda o SQL no conector.
**Nunca chame api.anthropic.com** (a API cobrada à parte); nenhuma ferramenta daqui chama.

## 0. Preparação

- Pasta de trabalho FORA do repositório: a pasta de rascunho (scratchpad) que o sistema indicar, ou `/tmp/mural-cc-AAAAMMDD`.
  Chamo de `$T`. Texto de artigo tem direito autoral e o repositório é público: nada desta tarefa vai para commit.
- Ferramentas (rode da raiz do repositório): `F=.claude/skills/mural-claude-code`.
- Banco: só pelo conector. `ToolSearch` com `select:mcp__Supabase__execute_sql`; `project_id` `eutizblmrcypzyqzczgq`.
- Resultado de SQL → ferramenta: copie o JSON da coluna para um arquivo com Write. Quando o conector salvar a saída num
  arquivo (resultado grande), passe o caminho desse arquivo direto: as ferramentas leem os dois formatos.
- SQL gerado (`gravar.sql`): rode o arquivo INTEIRO numa única chamada do `execute_sql`. Cada chamada é uma transação
  (testado: erro no meio desfaz tudo); o último `select` é a conferência, e é o que o conector mostra. Não edite o SQL à
  mão: corrija a resposta e rode `validar` de novo. O conector recusa a palavra DELETE (as ferramentas usam `jsonb_set`,
  `jsonb_insert` e `||`). Junto sai `ensaio.sql`: o mesmo SQL, mas a conferência vira um erro proposital ("ENSAIO (nada
  gravado): …") e a transação é desfeita. Use na primeira rodada ou na dúvida; depois rode o `gravar.sql`.
- Backup: toda gravação guarda antes o estado anterior de cada item em `endodirect_tarefa_cc_bkp` (etapa, chave, antes,
  md5_antes, motivo; `antes` nulo = não existia). A tabela existe desde 30/11; se sumir, recrie com
  `supabase/tarefa-claude-code-bkp.sql`. Nunca regrave o payload inteiro de fora: o radar_avisos é alterado item a item,
  dentro do banco, com o payload travado (`FOR UPDATE`).
- Rede: as ferramentas que leem PubMed/PMC/Europe PMC/feeds se relançam com `NODE_USE_ENV_PROXY=1` (o fetch do Node só
  passa pelo proxy assim). Nunca desligue a verificação de TLS. Host recusado pelo proxy (403) = anote no relatório.
- **Janelas do radar:** às 10:30 e às 20:00 UTC o radar regrava o payload. O SQL do radar e das notícias recusa sozinho
  gravar entre 10:20–10:50 e 19:50–20:20 UTC (erro "janela do radar"). Se cair na janela, faça o Mural e as discussões
  (não tocam o payload) e volte depois.

## 1. Limite (antes de tudo)

`mcp__Claude_Code_Remote__get_session` (sem argumento) → `external_metadata.rate_limit_info` =
`{status: allowed | allowed_warning | rejected, rateLimitType: five_hour | seven_day, resetsAt, utilization?}`.

- `status: rejected` → pare já; relatório de uma linha ("limite esgotado; nada feito").
- Semana perto do fim (`rateLimitType: seven_day` com `allowed_warning`, ou `utilization` ≥ 0,85) → **modo essencial**:
  só as etapas 2 (radar) e 3 (notícias), e pare. O relatório diz o que ficou para o dia seguinte.
- Consulte de novo antes de lançar subagentes (etapas 4 e 5).

## 2. Radar: resumo dos artigos com `aiSummary:false`

Itens do PubMed (`pubmed:`), de RSS de revista (`journalrss:`) e de sociedade (`society:`) que entraram sem resumo.
Os de PubMed/RSS ficam OCULTOS para o aluno até ganharem o resumo (`muralResumoPendente` no index.html).

1. SQL dos pendentes (`node $F/radar.js sql-pendentes 60` imprime o mesmo):

   ```sql
   select coalesce(jsonb_agg(jsonb_build_object('sourceId', x->>'sourceId', 'titulo', x->>'titulo', 'fonte', x->>'fonte',
     'link', x->>'link', 'pmid', x->>'pmid', 'studyType', x->>'studyType', 'subespecialidade', x->>'subespecialidade',
     'publicationDate', x->>'publicationDate',
     'texto', case when x->>'sourceId' like 'society:%' then x->>'texto' end,
     'resumo', case when x->>'sourceId' like 'journalrss:%' then x->>'resumo' end) order by q desc), '[]'::jsonb) as pendentes
   from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
         from public.endodirect_global_state g, jsonb_array_elements(g.payload->'radar_avisos') x
         where g.id = 'main' and x->>'aiSummary' = 'false'
           and split_part(x->>'sourceId', ':', 1) in ('pubmed', 'journalrss', 'society')
         order by q desc limit 60) s;
   ```
   `[]` → pule a etapa. Senão, salve em `$T/radar/pendentes.json`.
2. `node $F/radar.js ler $T/radar/pendentes.json $T/radar` → busca o resumo de cada artigo (PubMed; RSS de revista
   pelo DOI no Europe PMC, senão o resumo do RSS gravado; sociedade: o texto gravado) e escreve `itens.json` e
   `lote.md` (o sistema e as instruções do `summarizeWithAI` de lib/radar.js uma vez e os dados de cada item,
   exatamente como a API os receberia). Até 15 itens, na própria `$T/radar`; com mais, uma subpasta `lote-N/` por 15.
   Artigo do PubMed cujo resumo não veio (falha de rede) fica fora do lote e volta amanhã, nunca como `semAbstract`.
3. Escreva, para cada item, o JSON pedido no `lote.md` e grave em `respostas.json` na pasta do lote:
   `{"itens":[{"id":"<sourceId>","semAbstract":false,"tituloPt":"…","tipo":"…","subespecialidade":"…","tipoMural":"…","resumo":"…","porque":"…","cautela":"…"}]}`
   (comunicado de sociedade: só `tituloPt` e `resumo`, prosa formal de 4 a 8 linhas, sem tópicos nem emojis).
   - `subespecialidade`: exatamente um de Diabetes, Obesidade, Tireoide, Adrenal, Neuroendocrinologia, Osteometabolismo,
     Lípides, Endocrinologia Feminina, Endocrinologia Masculina, Endocrinologia Pediátrica (`SUB_NAMES`).
   - `tipoMural`: exatamente um de Diretriz, Metanálise, Artigo de Revisão, Ensaio Clínico, Estudo Genético,
     Perspectiva Clínica, Estudo Original (`MURAL_TYPE_NAMES`).
   - `tipo`: o desenho em português ("Ensaio clínico randomizado", "Coorte retrospectiva", "Relato de caso"…).
   - `semAbstract: true` só quando não há conteúdo científico (só título, errata, aviso de copyright). O item vai para o
     `radar_hidden` (some do Mural e não volta), como o servidor fazia ao descartá-lo. No RSS de revista com resumo de
     mais de 200 caracteres, o servidor não descartava, e a ferramenta também não.
   - Com 2 ou mais lotes, um subagente por lote (no máximo 3 ao mesmo tempo), pelo protocolo da seção 7.
4. `node $F/radar.js validar <pasta do lote>` (ou `$T/radar`, que junta os lotes num SQL só) → monta cada item com `buildMuralItem`/`buildJournalRssItem`/
   `summarizeSocietyWithAI` (texto no formato `📅 Data de publicação / 🔬 Tipo de estudo / 📝 Resumo: / 💡 Na prática: /
   ⚠️ Cautela/limitação:`), preenche `titulo_pt`, `tipo`, `studyType`, `subespecialidade`, `texto`, `resumo`, `porque`
   e `aiSummary:true`, e escreve `$T/radar/gravar.sql`. Recusa (palavra vetada, resposta sem resumo) → corrija e valide de novo.
5. Rode `gravar.sql` (fora das janelas). Confira: toda linha com `confere = true` (e `oculto` true nos ocultados).

## 3. Notícias (Breaking News)

O `runNews` do servidor só junta as candidatas e devolve `[]`. Aqui se decide o que entra.

**Fontes (professor, 30/11/2026):** *"Deixa somente a FDA e a Anvisa, das agências regulatórias. Lembrando de evitar
sites não oficiais"* e *"Pode incluir também a busca nesses sites das empresas, Novo Nordisk, Lilly, por exemplo. Mas
nunca em sites de imprensa, fofocas, etc."* Só passa candidata cujo link (ou a origem que o Google News informa) é de
fda.gov, anvisa.gov.br / gov.br/anvisa ou do site oficial de uma farmacêutica (novonordisk.com e .com.br, lilly.com,
astrazeneca.com, boehringer-ingelheim.com, sanofi.com): `fonteOficial` em lib/news.js. Imprensa, agregador, blog,
EMA/OMS e Google News com outra origem não chegam à lista.

**O que entra (professor: *"Breaking News mesmo, apenas aprovação das medicações. Esses outros temas como lançamento
comercial entram como um comunicado"*):**
- `aprovacao` → **Breaking News** (`breaking: true`, `pushPendente: true`): APROVAÇÃO, REGISTRO ou INDICAÇÃO NOVA de
  medicamento de endocrinologia/metabolismo pela FDA ou pela Anvisa, no site da agência ou no comunicado oficial da
  empresa, com o evento nos últimos 30 dias (a data no texto, não a do feed).
- `lancamento` → **Comunicado** comum do Mural (sem `breaking`, sem push, fora do banner do topo): LANÇAMENTO COMERCIAL
  de medicamento de endocrinologia (chegada ao mercado no Brasil ou nos EUA), só do site oficial da empresa.
- `fora` → nada: resultado financeiro, estudo, parceria, evento, outra área, página antiga republicada. Na dúvida, `fora`.

1. SQL das chaves que já estão no Mural (`node $F/noticias.js sql-chaves` imprime o mesmo):

   ```sql
   with g as materialized (select payload from public.endodirect_global_state where id = 'main'),
   k as (
     select unnest(array[x->>'sourceId', x->>'titulo']) as k
       from g, jsonb_array_elements(g.payload->'radar_avisos') x
      where x->>'breaking' = 'true' or x->>'tipo' in ('Comunicado', 'Breaking News') or x->>'sourceId' like 'news:%'
     union all
     select unnest(array[x->>'sourceId', x->>'titulo', case when x->>'tipo' in ('Comunicado', 'Breaking News') or x->>'breaking' = 'true' then x->>'link' end])
       from g, jsonb_array_elements(coalesce(g.payload->'adm_avisos', '[]'::jsonb)) x
     union all
     select h #>> '{}' from g, jsonb_array_elements(coalesce(g.payload->'radar_hidden', '[]'::jsonb)) h where h #>> '{}' like 'news:%'
   )
   select coalesce(jsonb_agg(distinct k) filter (where k is not null and k <> ''), '[]'::jsonb) as chaves from k;
   ```
   Salve em `$T/news/chaves.json`.
2. `node $F/noticias.js candidatas $T/news/chaves.json $T/news` → `candidatasNews` (feeds da FDA e da Lilly, buscas da
   ANVISA, da Novo Nordisk e da Lilly; fonte oficial, palavras de aprovação/lançamento, data, duplicata; comunicado de
   empresa só se fala de FDA/Anvisa ou de lançamento) e escreve `candidatas.json`, `lote.md` (o pedido do
   `classifyNews`, de lib/news.js ~:281-331) e `saude.json`. Zero candidatas → pule.
3. Para cada candidata, decida a categoria (acima) e grave `$T/news/respostas.json`:
   `{"itens":[{"id":"news:…","categoria":"aprovacao","droga":"…","data_evento":"AAAA-MM-DD","resumo":"2-3 linhas: o que foi aprovado (ou lançado), por qual órgão, para qual indicação","orgao":"…"}]}`.
   Com `fora` basta `{"id":"…","categoria":"fora"}`.
4. `node $F/noticias.js validar $T/news` → `classifyNews` (com a 2ª trava de data) + `buildBreakingItem`. Aprovação:
   `pushPendente: true` quando a fonte é oficial (`isBreakingTrusted`), e o radar manda o push na rodada seguinte
   (10:30 ou 20:00 UTC; um por dia, evento de até 7 dias). Lançamento: Comunicado sem `breaking` nem push, com
   "🏷️ Tipo: Lançamento comercial de medicamento"; "lançamento" que não vem do site da empresa é recusado. Escreve
   `gravar.sql`: guarda de duplicata e `jsonb_insert` no topo do `radar_avisos`, item a item.
5. Rode `gravar.sql` (fora das janelas). Confira `gravada` e `confere` true.

## 4. Mural: página + card-infográfico dos artigos novos

1. Fila (RPC do servidor; `node $F/artigo.js sql-fila 25` imprime o mesmo). Limite por rodada: 25.

   ```sql
   with st as materialized (select payload from public.endodirect_global_state where id = 'main'),
   f as (select value as sid, ordinality as o from jsonb_array_elements_text(public.endodirect_mural_artigos_fila(30, 25)) with ordinality)
   select (select jsonb_array_length(public.endodirect_mural_artigos_fila(30, 500))) as total,
     coalesce(jsonb_agg(jsonb_build_object('source_id', f.sid, 'titulo', x->>'titulo', 'titulo_pt', x->>'titulo_pt',
       'fonte', x->>'fonte', 'publicationDate', x->>'publicationDate', 'tipo', x->>'tipo', 'studyType', x->>'studyType',
       'link', x->>'link', 'pmid', x->>'pmid') order by f.o), '[]'::jsonb) as fila
   from f join lateral (select x from st, jsonb_array_elements(st.payload->'radar_avisos') x where x->>'sourceId' = f.sid limit 1) y on true;
   ```
   Salve a linha inteira em `$T/mural/fila.json`.
   **Esgotados (sempre, depois da fila):** artigo dos últimos 30 dias que o servidor marcou `falhou` duas vezes (números
   fora do texto, JSON inválido…; 23 em 30/11/2026). A RPC da fila os pula (tentativas ≥ 2) e o aluno veria
   "Infográfico em preparo" para sempre. Pegue até completar 25 na rodada (`node $F/artigo.js sql-esgotados <25 − fila>`;
   o SQL com 25 está abaixo) e salve em `$T/mural/esgotados.json`. Ficam de fora: sem texto, `meta.pular`, falha do
   próprio Claude Code (`meta.por = 'claude-code'`) e item oculto pelo professor. São refeitos como os da fila e
   gravados por cima com a mesma guarda (`status <> 'ok'`).

   ```sql
   with oc as materialized (select coalesce(payload->'radar_hidden', '[]'::jsonb) as hs from public.endodirect_global_state where id = 'main')
   select coalesce(jsonb_agg(jsonb_build_object('source_id', e.source_id, 'titulo', e.x->>'titulo', 'titulo_pt', e.x->>'titulo_pt',
       'fonte', e.x->>'fonte', 'publicationDate', e.x->>'publicationDate', 'tipo', e.x->>'tipo', 'studyType', e.x->>'studyType',
       'link', e.x->>'link', 'pmid', e.x->>'pmid') order by e.updated_at desc), '[]'::jsonb) as fila
   from (select a.source_id, a.updated_at, i.x
         from public.endodirect_mural_artigos a
         cross join lateral (select public.endodirect_mural_artigo_item(a.source_id) as x) i, oc
         where a.status = 'falhou' and a.tentativas >= 2 and coalesce(a.meta->>'motivo', '') <> 'sem_texto'
           and not (a.meta ? 'pular') and a.meta->>'por' is distinct from 'claude-code'
           and jsonb_typeof(i.x) = 'object' and not (oc.hs ? a.source_id)
           and (i.x->>'at') ~ '^[0-9]+$' and (i.x->>'at')::numeric >= (extract(epoch from now()) - 30 * 86400) * 1000
         order by a.updated_at desc limit 25) e;
   ```
   Fila e esgotados vazios → pule.
2. `node $F/artigo.js texto $T/mural/fila.json $T/mural/esgotados.json $T/mural` (as duas listas juntas, sem repetir) → `obterTexto` (texto integral do PMC; senão o resumo do
   PubMed) → uma subpasta `lote-N/` por lote (até 5 artigos da mesma base), com `lote.md` (o sistema e o pedido do
   `montarPrompt`, com as `REGRAS_CARD_V2` do card-infográfico, uma vez e o ARTIGO de cada um) e os `<slug>.fonte.json`.
   Artigo sem texto fica em `$T/mural/<slug>.fonte.json` (vira falha `sem_texto`, como no servidor).
3. Escrever: um subagente por lote, no máximo 3 ao mesmo tempo, pelo protocolo da seção 7 (com 1 ou 2 lotes, faça
   você). Para cada artigo, `<pasta do lote>/<slug>.resposta.json` = exatamente `{"card":{…},"pagina":{…}}`.
   - O card-infográfico é obrigatório: `titulo_card`, `objetivo`, `desfecho`, `resultado` com `grafico` ou `numeros`,
     e 2 a 4 `pratica`. Sem ele a ferramenta recusa (o site espera `card.resultado`).
   - Todo número tem de estar no texto, escrito com vírgula decimal ("8·7%" da Lancet = "8,7%"). Nada de calcular.
   - Dentro dos textos, nunca aspas duplas (use simples).
4. `node $F/artigo.js validar <pasta do lote>` (ou `$T/mural`, que junta tudo, inclusive os sem texto) → `gerarArtigo` do lib (normalizar, `conferirNumeros` até `MAX_NUMEROS_FORA`,
   `normCardV2`) + palavras vetadas em todo o texto. Recusado → corrija a resposta e valide de novo. Depois de 2
   tentativas sem passar, `node $F/artigo.js validar $T/mural --falhas` grava a falha como o servidor (status `falhou`,
   `meta.motivo`; sem texto = tentativas 2; com `meta.pular`, para não voltar todo dia). Escreve `gravar.sql`: linha como o `gravar` do lib (status ok, card, pagina,
   base, meta com `modelo: 'claude-code'`, `em`, `palavras`/`pmid`, `numeros_fora`, origem), sem sobrescrever página pronta.
5. Rode `gravar.sql`. Confira `status ok`, `card_confere`, `pagina_confere` e `card_infografico` true.

Refazer cards antigos no formato card-infográfico é outra ferramenta (`card-v2.js`, só a pedido do professor).

## 5. Discussões automáticas

1. Candidatos (`node $F/discussao.js sql-candidatos` imprime o mesmo):

   ```sql
   with st as materialized (select payload from public.endodirect_global_state where id = 'main')
   select coalesce(jsonb_agg(jsonb_build_object('sourceId', x->>'sourceId', 'titulo', x->>'titulo', 'fonte', x->>'fonte',
     'tipo', x->>'tipo', 'studyType', x->>'studyType', 'link', x->>'link', 'at', x->'at') order by q desc), '[]'::jsonb) as candidatos
   from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
         from st, jsonb_array_elements(st.payload->'radar_avisos') x
         where coalesce(x->>'link', '') ~* '/pmc/articles/PMC[0-9]+' and coalesce(x->>'sourceId', '') <> ''
           and (x->>'tipo' in ('Metanálise', 'Diretriz', 'Consenso', 'Ensaio Clínico', 'Artigo de Revisão')
                or (coalesce(x->>'titulo', '') || ' ' || coalesce(x->>'studyType', '')) ~* '(consens|guideline|guidance|diretriz|position statement|practice recommendation|standards of|randomi[sz]|placebo|double-blind|duplo-cego|clinical trial|ensaio cl)')
           and not exists (select 1 from public.endodirect_mural_discussoes d where d.source_id = x->>'sourceId')
           and not exists (select 1 from public.endodirect_tarefa_cc_bkp b where b.etapa = 'discussao_falhou'
                             and b.chave = x->>'sourceId' and b.em > now() - interval '14 days')
         order by q desc limit 40) s;
   ```
   Salve em `$T/disc/candidatos.json`.
2. `node $F/discussao.js texto $T/disc/candidatos.json $T/disc 5` → `selecionar` do servidor (até 5 por rodada),
   `fetchFullText` (PMC) e, para cada um, `<slug>.pedido.md` (o `SISTEMA` + `montarPrompt` de lib/discussao.js, com o
   texto integral e as tabelas) e `<slug>.fonte.json`, numa subpasta `$T/disc/<slug>/` por artigo. Sem texto integral →
   `$T/disc/<slug>.fonte.json`, registrado na validação (o artigo não volta à fila por 14 dias).
3. Escrever: um subagente por artigo, no máximo 3 ao mesmo tempo, pelo protocolo da seção 7. Lê o `<slug>.pedido.md` e
   grava só o markdown em `$T/disc/<slug>/<slug>.md`, com as seções do pedido.
   - Tabela: marcador `[[TABELA:n]]` sozinho na linha, só quando a licença permite (o pedido diz) E o cabeçalho da
     tabela casa com as colunas. O leitor do JATS às vezes desloca o cabeçalho de tabela com grupos (ex.: "16:8 ·
     LSM (SE)" sobre a coluna do total); tabela desalinhada não entra: cite os números no texto.
   - Figura só por referência ("A Figura 2 mostra…"); nenhum número que não esteja no texto.
4. `node $F/discussao.js validar $T/disc/<slug>` (ou `$T/disc`, que junta tudo e registra as falhas) → `gerarDiscussao` do lib (DCB, mínimo de 800 caracteres antes das tabelas,
   `inserirTabelas`) + palavras vetadas; "números a conferir" = números do texto que não aparecem no artigo: confira
   cada um. Escreve `gravar.sql` (upsert em `endodirect_mural_discussoes` com o meta do servidor: pmcid, licenca,
   palavras, figuras, tabelas, tabelas_inseridas, `modelo: 'claude-code'`, em). Discussão que já existe não é tocada
   (refazer só a pedido: `--refazer`).
5. Rode `gravar.sql`. Confira `confere` true.

## 6. Regras de escrita (todas as etapas)

- Português do Brasil, registro técnico e sóbrio; fármacos pela DCB (semaglutida, tirzepatida, levotiroxina…).
- Nunca "diabético(a)" ou "obeso(a)" para a pessoa ("pessoa com diabetes", "pessoa com obesidade"); "retinopatia
  diabética", "cetoacidose diabética" valem. Sem "freio", "desmame/desmamar", "justamente". "T4 livre", nunca "FT4".
  "Mimetizar", nunca "imitar". Sem frase de efeito nem superlativo vago. As ferramentas recusam o que escapar.
- Número só do texto do artigo; nada de calcular diferença, razão ou média.
- Privacidade: nada de dado de aluno no repositório nem no relatório; os arquivos de trabalho ficam fora do repositório.

## 7. Economia

- Ordem: radar → notícias → Mural → discussões (o essencial primeiro; o modo essencial para depois da etapa 3). O modo
  só notícias (seção 8) é outra coisa: duas checagens curtas por dia, só da etapa 3.
- Tetos por rodada: radar 60, notícias 6 (o do servidor), Mural 25, discussões 5.
- Lotes: o pedido comum vai uma vez por lote. Subagentes no máximo 3 por vez. **Protocolo do subagente:** recebe só o
  caminho da pasta do seu lote (nunca o texto colado no prompt) e esta instrução: "Leia o lote.md (ou <slug>.pedido.md)
  desta pasta, escreva as respostas nos arquivos que ele indica, rode `node .claude/skills/mural-claude-code/<ferramenta>
  validar <pasta>`, corrija as recusas e valide de novo, rode o `gravar.sql` da pasta inteiro numa chamada do
  `mcp__Supabase__execute_sql` (projeto eutizblmrcypzyqzczgq) e devolva uma linha: quantos gravados, quantos recusados e
  a conferência." Assim o SQL grande (o texto vai inteiro nele) não passa pela conversa principal. Sem o conector no
  subagente, ele devolve o caminho do `gravar.sql` e você roda.
- Pouco trabalho (até ~10 itens do radar, 1–2 lotes do Mural, 1 discussão): faça você mesmo; subagente custa a partida.
- Nunca leia o payload inteiro (~9,7 MB): use só os SQL acima. Não releia o que a ferramenta já conferiu.

## 8. Modo só notícias (checagem das 09h43 e das 16h43 de Brasília)

Pedido do professor (30/11/2026): além da rodada diária completa (madrugada), duas checagens por dia SÓ de notícias
regulatórias: aprovação de medicamento de endocrinologia pela Anvisa ou pela FDA (Breaking News) e, do site oficial da
empresa, lançamento comercial (Comunicado). Mesmas fontes e categorias da etapa 3. Nesse modo **não** se faz radar,
páginas do Mural nem discussões, e não se gasta mais que o necessário (sem `get_session`, sem subagente, sem ler a
SKILL inteira de novo: só esta seção e a etapa 3). 09h43 de Brasília = 12h43 UTC; 16h43 = 19h43 UTC, a 7 minutos da
janela do radar (19:50–20:20 UTC): se o SQL recusar por "janela do radar", espere até 20h21 UTC (17h21 de Brasília) e
rode o mesmo `gravar.sql` de novo.

1. `node $F/noticias.js candidatas - $T/news` (sem SQL: só os feeds). Zero candidatas → **termine em silêncio**, sem
   relatório ao professor. É o caso comum.
2. Com candidata: rode o SQL das chaves (etapa 3, passo 1), salve em `$T/news/chaves.json` e rode de novo
   `node $F/noticias.js candidatas $T/news/chaves.json $T/news` (tira o que já está em `radar_avisos`, nos avisos do
   professor ou no `radar_hidden`). Zero → silêncio.
3. Categoria de cada candidata: `aprovacao` só para APROVAÇÃO, REGISTRO ou INDICAÇÃO NOVA de medicamento de
   endocrinologia/metabolismo pela Anvisa ou pela FDA (site da agência ou comunicado oficial da empresa), com o evento
   nos últimos 30 dias (a data no texto, não a do feed); `lancamento` só para lançamento comercial no site oficial da
   empresa; ensaio, congresso, alerta de segurança, recolhimento, resultado financeiro e outra área = `fora`. Grave
   `$T/news/respostas.json`.
4. `node $F/noticias.js validar $T/news` → `gravar.sql` (aprovação sai como Breaking News com `pushPendente: true`
   quando a fonte é oficial: o push vai na próxima rodada do radar, 17h de Brasília; gravado depois disso, 7h30 do dia
   seguinte; um por dia. Lançamento sai como Comunicado, sem push). Nada a inserir → silêncio.
5. Rode `gravar.sql` e confira `gravada`/`confere`. Relatório: uma linha por item ("Breaking News: <título> (FDA),
   push na próxima rodada do radar" ou "Comunicado: <título> (Novo Nordisk)").

⚠️ A Anvisa e as buscas das empresas chegam pelo Google News (`news.google.com`; o gov.br não tem feed), e o feed da
Lilly por `investor.lilly.com`. Se o proxy recusar esses hosts (403, como neste ambiente em 30/11), só a FDA é vista:
diga isso numa linha só na primeira checagem do dia em que acontecer, não em toda checagem.

## 9. Relatório (curto)

Uma linha por etapa que teve trabalho, por exemplo: "Radar: 31 resumos (2 ocultos). Notícias: 1 Breaking News (push
na próxima rodada do radar). Mural: 22 páginas, 1 falha (sem texto). Discussões: 3." Inclua o que ficou para amanhã
(modo essencial, janela, recusa sem solução) e host recusado pelo proxy. Se nenhuma etapa tinha pendente, silêncio:
termine sem relatório.
