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

**Quem orquestra.** A rodada é ORQUESTRADA pela sessão principal (a que tem a ferramenta `Agent`): ela roda os SQL de
leitura, as ferramentas `ler`/`candidatas`/`texto`, decide os lotes e lança **um subagente por lote, no máximo 3 ao mesmo
tempo** (seção 7). Subagente não lança subagente.

**Três leituras antes de gravar (professor, 23/12/2026):** *"tudo que for escrito novo na plataforma [...] pode seguir esse
modelo proposto, de escrever, passar por um revisor independente e depois ter um pente fino"*. Vale para o resumo do radar, a
notícia, a página com o card e a discussão. Quem escreve valida, mas **não roda** o `gravar.sql`; quem roda é o leitor do pente
fino, com `VEREDITO: PUBLICAR`. Papéis e método na skill `tres-leituras`; como isso entra aqui, na seção 7.

**Regras do professor de 30/11/2026 que mandam item para o `radar_hidden` (nunca para o Mural):**
- **Carta, resposta a carta** ("Reply to", "Response to …:", "Letter", "Comment on", "Correspondence"), **editorial,
  comentário, Perspective e errata** ("Correction to:", "Erratum", retratação): SEMPRE, mesmo com resumo; nunca página
  nem card. As ferramentas acham pelo tipo de publicação do PubMed/Europe PMC, pelo DOI do NEJM (NEJMp/NEJMpv =
  Perspective, NEJMe = editorial, NEJMc = correspondência, NEJMx = errata), pela página "L" da Oxford (carta), pelo título
  e pelo "tipo de estudo" que o radar escreveu ("Carta…", "Errata…", "Perspectiva…", "Comentário…") (`tipoOculto` em
  ponte.js). O que escapar, quem escreve oculta: `{"id":…,"ocultar":"carta|resposta a carta|editorial|comentário|perspectiva|errata"}`.
- **Comunicado de sociedade** (`society:`; *"Dos comunicados, deixar apenas coisas mais importantes (edital do TEEM,
  posicionamento da SBD, SBEM etc.)"*): ver a etapa 2.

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
  md5_antes, motivo; `antes` nulo = não existia; na etapa `news_fora`, `antes` é a notícia candidata decidida 'fora'). A tabela existe desde 30/11; se sumir, recrie com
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
   with g as materialized (select payload->'radar_avisos' as av, coalesce(payload->'radar_hidden', '[]'::jsonb) as hid
       from public.endodirect_global_state where id = 'main'),
     a as materialized (select x, x->>'sourceId' as sid, g.hid ? (x->>'sourceId') as oculto,
         regexp_replace(lower(coalesce(x->>'titulo', '')), '[^a-z0-9]+', '', 'g') as t,
         case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q from g, jsonb_array_elements(g.av) x),
     b as materialized (select distinct on (chave) chave as sid, motivo,
         regexp_replace(lower(coalesce(antes->>'titulo', '')), '[^a-z0-9]+', '', 'g') as t
       from public.endodirect_tarefa_cc_bkp where etapa = 'radar_oculto' order by chave, em desc),
     s as (select * from a where x->>'aiSummary' = 'false' and split_part(sid, ':', 1) in ('pubmed', 'journalrss', 'society')
         and not oculto order by q desc limit 60)
   select coalesce(jsonb_agg(jsonb_build_object('sourceId', sid, 'titulo', x->>'titulo', 'fonte', x->>'fonte',
     'link', x->>'link', 'pmid', x->>'pmid', 'studyType', x->>'studyType', 'subespecialidade', x->>'subespecialidade',
     'publicationDate', x->>'publicationDate',
     'texto', case when sid like 'society:%' then x->>'texto' end,
     'resumo', case when sid like 'journalrss:%' then x->>'resumo' end,
     'gemeo', (select jsonb_build_object('sid', z.sid, 'motivo', z.motivo) from (
         select o.sid, case when o.x->>'aiSummary' = 'true' then 'já está no Mural' else 'entrou também pelo PubMed' end as motivo, 1 as ord
           from a o where o.t = s.t and o.sid <> s.sid and not o.oculto
             and (o.x->>'aiSummary' = 'true' or (o.sid like 'pubmed:%' and s.sid like 'journalrss:%'))
         union all select b.sid, b.motivo, 2 from b where b.t = s.t and b.sid <> s.sid and b.motivo not like '%semAbstract%'
         order by ord limit 1) z where length(s.t) >= 25 and s.sid not like 'society:%')) order by q desc), '[]'::jsonb) as pendentes
   from s;
   ```
   `[]` → pule a etapa. Senão, salve em `$T/radar/pendentes.json`.
   `gemeo` diz que o mesmo artigo já está no Mural ou já foi ocultado (a versão da revista chega dias depois da do PubMed, ou o
   contrário): a ferramenta o manda ao `radar_hidden` sem escrita. Se o primeiro foi ocultado só pela classificação automática do desenho
   ("critério de inclusão"), o segundo entra no lote com um aviso (⚠️), e você decide lendo o resumo. Título diferente para o mesmo estudo:
   `{"id":"…","ocultar":"duplicado"}`.
2. `node $F/radar.js ler $T/radar/pendentes.json $T/radar` → busca o resumo de cada artigo (PubMed; RSS de revista
   pelo DOI no Europe PMC, senão o resumo do RSS gravado; sociedade: o texto gravado) e escreve `itens.json` e
   `lote.md` (o sistema e as instruções do `summarizeWithAI` de lib/radar.js uma vez e os dados de cada item,
   exatamente como a API os receberia). Até 15 itens, na própria `$T/radar`; com mais, uma subpasta `lote-N/` por 15.
   Artigo do PubMed cujo resumo não veio (falha de rede) fica fora do lote e volta amanhã, nunca como `semAbstract`.
   **Ocultados pela regra** (carta, resposta a carta, editorial, comentário, Perspective, errata; comunicado claramente
   fora do critério pelo título) não entram no lote de escrita: vão marcados no `itens.json` do 1º lote (lista no fim do
   `lote.md`, "não escreva nada") e o `validar` os manda ao `radar_hidden` sem resposta (`ocultar_pela_regra` na saída).
3. Escreva, para cada item, o JSON pedido no `lote.md` e grave em `respostas.json` na pasta do lote:
   `{"itens":[{"id":"<sourceId>","semAbstract":false,"tituloPt":"…","tipo":"…","subespecialidade":"…","tipoMural":"…","resumo":"…","porque":"…","cautela":"…"}]}`
   (comunicado de sociedade: só `tituloPt` e `resumo`, prosa formal de 4 a 8 linhas, sem tópicos nem emojis).
   - `subespecialidade`: exatamente um de Diabetes, Obesidade, Tireoide, Adrenal, Neuroendocrinologia, Osteometabolismo,
     Lípides, Endocrinologia Feminina, Endocrinologia Masculina, Endocrinologia Pediátrica (`SUB_NAMES`).
   - `tipoMural`: exatamente um de Diretriz, Metanálise, Artigo de Revisão, Estudo Genético, Perspectiva Clínica, Estudo Original
     (`MURAL_TYPE_NAMES`; o ensaio clínico é Estudo Original desde 02/12/2026). É o rótulo do filtro e do formato antigo.
     **Metanálise só com cálculo que combina estudos** (07/12/2026), inclusive em rede ou por comparação indireta; revisão sistemática, de
     escopo ou guarda-chuva sem metanálise é Artigo de Revisão (em 02/01/2027 havia 28 com o rótulo errado; a ferramenta recusa).
     "Approach to the patient" e revisão clínica não são Perspectiva Clínica, que o Mural esconde; painel de especialistas é Diretriz.
   - `tipo`: o desenho em português ("Ensaio clínico randomizado", "Coorte retrospectiva", "Relato de caso"…), e só ele: a etiqueta do card sai daqui.
     Nada de "o tipo inferido não procede" nem de "abstract" em `tipo`, `resumo`, `porque` ou `cautela` (01/01/2027: 21 itens no ar; a ferramenta recusa).
     O que falta se escreve "o resumo publicado não informa…".
   - `semAbstract: true` só quando não há conteúdo científico (só título, aviso de copyright). Pode vir sem `resumo`: a
     ferramenta põe um resumo provisório só para o lib decidir o descarte (1ª rodada: o item era recusado com "aiSummary
     não ficou true"); o provisório nunca vai ao banco. O item vai para o `radar_hidden` (some do Mural e não volta),
     como o servidor fazia ao descartá-lo. No RSS de revista com resumo de mais de 200 caracteres, o servidor não
     descartava, e a ferramenta também não: aí ela recusa o `semAbstract` sem resumo (escreva o resumo, ou `ocultar`).
   - **Carta, resposta a carta, editorial, comentário, Perspective ou errata** (regra de 30/11) que a ferramenta não
     pegou: responda só `{"id":"…","ocultar":"carta"}` (ou `resposta a carta`, `editorial`, `comentário`,
     `perspectiva`, `errata`). `tipoMural` Perspectiva Clínica com `tipo` começando por "Perspectiva", "Comentário",
     "Carta", "Editorial" ou "Errata" também é ocultado; revisão narrativa é "Artigo de Revisão", relato de caso é
     "Estudo Original".
   - **Comunicado de sociedade: só o importante** (professor, 30/11/2026: *"Dos comunicados, deixar apenas coisas mais
     importantes (edital do TEEM, posicionamento da SBD, SBEM etc.)"*). ENTRAM só: TEEM (edital, inscrições, datas,
     lista de aprovados); posicionamento, alerta, nota técnica, consenso ou diretriz de sociedade (SBD, SBEM, ABESO e
     afins); decisão regulatória ou de política de saúde relevante (Anvisa, Conitec/incorporação ao SUS, Ministério da
     Saúde sobre medicamento). FICAM FORA (`{"id":"…","ocultar":"comunicado"}`): evento (corrida, caminhada, congresso
     social, "SBD faz ação na Bienal do Livro"), data comemorativa e campanha ("Outubro Rosa…", "Dia das Crianças…",
     "Dia Mundial do Coração…"), notícia de departamento ou de liga ("Departamento de Enfermagem promove mapeamento de
     Ligas Acadêmicas", "Enfermagem que Conecta"), "fato ou fake", texto educativo de blog ("Comprimido de semaglutida
     também ajuda a controlar o diabetes", "Educação permanente"), eleição ou assembleia da sociedade. Exemplo que
     ENTRA: "Departamento de Enfermagem da SBD elabora recomendações para o preparo e a aplicação segura de insulina"
     (recomendação da sociedade). `criterioComunicado` (radar.js) já tira pelo título o que é claramente fora (evento,
     data, campanha, departamento/liga, fato ou fake, dica/receita, eleição/assembleia, sem nada do que entra); o que
     tem "posicionamento", "edital", "TEEM", "recomendações", "Anvisa"… ou não se sabe, vem para você decidir.
   - Com 2 ou mais lotes, um subagente por lote (no máximo 3 ao mesmo tempo), pelo protocolo da seção 7.
4. `node $F/radar.js validar <pasta do lote>` (ou `$T/radar`, que junta os lotes num SQL só) → monta cada item com `buildMuralItem`/`buildJournalRssItem`/
   `summarizeSocietyWithAI` (texto no formato `📅 Data de publicação / 🔬 Tipo de estudo / 📝 Resumo: / 💡 Na prática: /
   ⚠️ Cautela/limitação:`), preenche `titulo_pt`, `tipo`, `studyType`, `subespecialidade`, `texto`, `resumo`, `porque`
   e `aiSummary:true`, e escreve `$T/radar/gravar.sql`. Recusa (palavra vetada, resposta sem resumo) → corrija e valide de novo.
5. Rode `gravar.sql` (fora das janelas). Confira: toda linha com `confere = true` (`situacao` 'oculto' nos ocultados).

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
- `restricao` → **Comunicado** comum do Mural (sem `breaking`, sem push): PROIBIÇÃO, SUSPENSÃO, RECOLHIMENTO ou ALERTA
  DE SEGURANÇA sobre medicamento de endocrinologia, pela Anvisa ou pela FDA, **no site da própria agência** (comunicado
  de empresa sobre o próprio produto não serve). Pedido do professor em 02/12/2026, sobre "Anvisa proíbe tirzepatida,
  retatrutida e GHK-CU sem registro": *"Esse tipo de notícia é interessante colocá-la como comunicado"* — até então ela
  caía em `fora`, porque a regra de 30/11 só admitia aprovação, registro e indicação nova.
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
     union all
     select unnest(array[b.chave, b.antes->>'titulo', b.antes->>'link']) from public.endodirect_tarefa_cc_bkp b
      where b.etapa = 'news_fora' and b.em > now() - interval '90 days'
   )
   select coalesce(jsonb_agg(distinct k) filter (where k is not null and k <> ''), '[]'::jsonb) as chaves from k;
   ```
   Salve em `$T/news/chaves.json`. As candidatas já decididas `fora` (etapa `news_fora`, abaixo) entram nas chaves e não
   voltam (1ª rodada: voltavam a cada checagem).
2. `node $F/noticias.js candidatas $T/news/chaves.json $T/news` → `candidatasNews` (feeds da FDA e da Lilly, buscas da
   ANVISA, da Novo Nordisk e da Lilly; fonte oficial, palavras de aprovação/lançamento, data, duplicata; comunicado de
   empresa só se fala de FDA/Anvisa ou de lançamento) e escreve `candidatas.json`, `lote.md` (o pedido do
   `classifyNews`, de lib/news.js ~:281-331) e `saude.json`. Zero candidatas → pule.
3. Para cada candidata, decida a categoria (acima) e grave `$T/news/respostas.json`:
   `{"itens":[{"id":"news:…","categoria":"aprovacao|lancamento|restricao|fora","titulo":"título em português","droga":"…","data_evento":"AAAA-MM-DD","resumo":"2-3 linhas: o que foi aprovado, lançado ou restringido, por qual órgão, para qual indicação","orgao":"…"}]}`.
   **Título em português, sempre** (professor, 12/12/2026: *"a notícia toda e até o título, deixa tudo em português"*):
   tradução fiel, sem o nome do site no fim ("- GOV.BR"). Vai para o `titulo_pt`, que é o que a tela, o push e a
   newsletter mostram; o `titulo` guarda o original, que a checagem usa para não repetir a notícia. A fonte continua
   sendo a FDA, a Anvisa ou a empresa. Sem `titulo`, o `validar` recusa.
   Com `fora` basta `{"id":"…","categoria":"fora"}`.
4. `node $F/noticias.js validar $T/news` → `classifyNews` (com a 2ª trava de data) + `buildBreakingItem`. Aprovação:
   `pushPendente: true` quando a fonte é oficial (`isBreakingTrusted`). **O push sai NA HORA** (professor, 11/12/2026:
   *"Deve sair concomitantemente a hora que for publicado no mural"*): logo depois do `gravar.sql`, chame
   `curl -s -X POST "https://www.endodirect.com.br/api/publico?rota=push-breaking"` e confira `enviados[].sent` (aparelhos). Um por dia e evento
   de até 7 dias continuam valendo (RPC `endodirect_breaking_pendentes`, supabase/push-breaking-radar-na-hora.sql);
   a reserva tira o `pushPendente` e grava o `pushAutoAt`, e a rodada do radar só manda o que a rota não mandou.
   Lançamento: Comunicado sem `breaking` nem push, com
   "🏷️ Tipo: Lançamento comercial de medicamento"; "lançamento" que não vem do site da empresa é recusado. Escreve
   `gravar.sql`: guarda de duplicata e `jsonb_insert` no topo do `radar_avisos`, item a item. Cada decisão `fora` (e a
   notícia velha que a trava de data do `classifyNews` descarta) é registrada em `endodirect_tarefa_cc_bkp`, etapa
   `news_fora`, chave = o id `news:…`, `antes` = a candidata vista (título, link, fonte, data): o SQL das chaves a exclui
   por 90 dias. Só decisões `fora` → o `gravar.sql` só registra (não toca o payload; vale também na janela do radar).
5. Depois das duas leituras (seção 7; na checagem só de notícias, seção 8, passo 5), rode `gravar.sql` (fora das janelas,
   quando há notícia a inserir). Confira `gravada` e `confere` true (`situacao` 'fora' nas decisões registradas).

## 4. Mural: página + card-infográfico dos artigos novos

**Teto da rodada: 25 artigos com texto**, somando, nesta ordem, a fila, os esgotados e os journalrss (o `texto` corta no
25º e devolve o resto em `ficam_para_amanha`; ocultado e sem texto não contam). Os três SQL abaixo podem ir com 25; o
corte é da ferramenta.

1. Fila (RPC do servidor; `node $F/artigo.js sql-fila 25` imprime o mesmo).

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
   "Infográfico em preparo" para sempre. `node $F/artigo.js sql-esgotados 25` imprime o SQL abaixo (o
   corte em 25 da rodada é do `texto`); salve em `$T/mural/esgotados.json`. Ficam de fora: sem texto, `meta.pular`, falha do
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
   **Journalrss (sempre, depois dos esgotados):** artigo de RSS de revista (`journalrss:…`: NEJM, Bone, Endocrine
   Practice, DOM, Cell Metabolism…) dos últimos 30 dias sem PMID nem link do PMC. A RPC da fila exige PMID ou PMC, e
   desde a v556 o Mural só mostra artigo do formato novo com card (`muralExigeCard` cobre `journalrss:`; a rpc
   `endodirect_mural_artigos_cards` devolve o card pelo `source_id`, sem filtro de prefixo): sem isto eles não
   aparecem. Professor (30/11/2026), opção escolhida: página + card a partir do RESUMO publicado. 94 em 30/11/2026.
   `node $F/artigo.js sql-journalrss 25` imprime o mesmo; salve em `$T/mural/journalrss.json`. Ficam de fora: resumo do
   radar ainda pendente (a etapa 2 decide antes), página pronta, `meta.pular`, `sem_resumo` há menos de 3 dias e oculto.

   ```sql
   with st as materialized (select payload from public.endodirect_global_state where id = 'main'),
   oc as materialized (select coalesce(payload->'radar_hidden', '[]'::jsonb) as hs from st)
   select coalesce(jsonb_agg(jsonb_build_object('source_id', s.x->>'sourceId', 'titulo', s.x->>'titulo', 'titulo_pt', s.x->>'titulo_pt',
       'fonte', s.x->>'fonte', 'publicationDate', s.x->>'publicationDate', 'tipo', s.x->>'tipo', 'studyType', s.x->>'studyType',
       'link', s.x->>'link', 'pmid', s.x->>'pmid') order by s.q desc), '[]'::jsonb) as fila
   from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
         from st, oc, jsonb_array_elements(st.payload->'radar_avisos') x
         where x->>'sourceId' like 'journalrss:%' and coalesce(x->>'aiSummary', '') <> 'false'
           and (case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end) >= (extract(epoch from now()) - 30 * 86400) * 1000
           and coalesce(x->>'tipo', '') not in ('Comunicado', 'Breaking News', 'Discussão Clínica')
           and coalesce(x->>'pmid', '') !~ '^[0-9]+$' and coalesce(x->>'link', '') !~* 'pmc'
           and not (oc.hs ? (x->>'sourceId'))
           and not exists (select 1 from public.endodirect_mural_artigos a where a.source_id = x->>'sourceId'
                             and (a.status = 'ok' or a.meta ? 'pular'
                                  or (a.meta->>'motivo' = 'sem_resumo' and a.updated_at > now() - interval '3 days')))
         order by 2 desc limit 25) s;
   ```
   Fila, esgotados e journalrss vazios → pule.
2. `node $F/artigo.js texto $T/mural/fila.json $T/mural/esgotados.json $T/mural/journalrss.json $T/mural` (as listas
   juntas, nesta ordem, sem repetir; `--teto N` muda o teto de 25 só a pedido) → `obterTexto` (texto integral do PMC;
   senão o resumo do PubMed; journalrss: o resumo publicado pelo DOI/título no Europe PMC, ou no PubMed pelo PMID que o
   Europe PMC achar) → uma subpasta `lote-N/` por lote (até 5 artigos da mesma base), com `lote.md` (o sistema e o
   pedido do `montarPrompt`, com as `REGRAS_CARD_V2`, as `REGRAS_CARD_V3` — campos do protótipo de 06/12/2026:
   tipo de estudo, mecanismo em 2 linhas, mini-cards, 3 números grandes, conclusão em uma frase, desenho,
   limitações, "Na prática" com veredito e referência curta — e as `REGRAS_CARD_V4` — modelos por tipo de
   estudo, de 07/12/2026: etiqueta de resultado e nome do ensaio, chips de desenho e de inclusão, base e
   certeza (GRADE) da metanálise, forest plot, tabela de condutas e por desfecho, escada de evidência, "o que
   levar para a prática", o que a metanálise não mostrou, legenda das escalas e os blocos do card completo —,
   uma vez e o ARTIGO de cada um) e os
   `<slug>.fonte.json`. Artigo sem texto fica em `$T/mural/<slug>.fonte.json` (vira falha `sem_texto`, como no
   servidor); journalrss sem resumo publicado, falha `sem_resumo` (tentativas +1; volta em 3 dias, porque o PubMed indexa
   depois do RSS).
   **O Mural também pula carta, resposta a carta, editorial, comentário, Perspective e errata** (regra de 30/11; tipo
   de publicação do PubMed ou do Europe PMC, DOI do NEJM, página "L" da Oxford, título, tipo de estudo): não viram lote;
   vão para `$T/mural/ocultar.json` e `$T/mural/ocultar.sql` (radar_hidden com backup, `radar_oculto`). Rode o
   `ocultar.sql` fora das janelas do radar (ele mexe no payload) e confira `confere` true.
   O texto vai **inteiro** (`TETO_LEITURA`; até 31/12/2026 ele era cortado em 45.000 caracteres e o redator não via o fim do
   artigo) e traz, depois do corpo, **o conflito de interesses e o financiamento** declarados. Estudo pago pelo fabricante ou com
   autor empregado dele: uma frase nas limitações, com o nome da empresa. O texto do aluno nunca fala do material recebido
   ("texto fornecido", "trecho disponível", "truncado"); a ferramenta recusa.
3. Escrever: um subagente por lote, no máximo 3 ao mesmo tempo, pelo protocolo da seção 7 (com 1 ou 2 lotes, escreva
   você; as duas leituras seguintes são sempre de outros agentes). Para cada artigo, `<pasta do lote>/<slug>.resposta.json` = exatamente `{"card":{…},"pagina":{…}}`.
   - O card-infográfico é obrigatório: `titulo_card`, `objetivo`, `desfecho`, `resultado` com `grafico` ou `numeros`,
     e 2 a 4 `pratica`. Sem ele a ferramenta recusa (o site espera `card.resultado`).
   - Todo número tem de estar no texto, escrito com vírgula decimal ("8·7%" da Lancet = "8,7%"). Nada de calcular.
   - Dentro dos textos, nunca aspas duplas (use simples).
   - **Fármaco citado no artigo: tem registro no Brasil?** (26/12/2026) O revisor e o leitor do pente fino consultam a base aberta da
     Anvisa e a lista da CMED. Sem registro, o card e a página dizem, com a data; o selo não pode ser "Reforça a conduta atual".
     Naquele dia, metirosina, fenoxibenzamina, efsitora alfa e a octreotida em cápsula passaram por redator e revisor sem o aviso.
   - O texto mostra que é carta, resposta a carta, editorial, comentário, Perspective ou errata: grave no
     `<slug>.resposta.json` só `{"ocultar":"carta"}` (ou a categoria certa); o `validar` o põe no `ocultar.sql` da pasta.
   - **Artigo da revista que falhou por `sem_resumo`:** procure o título no PubMed antes de deixá-lo voltar. O RSS às vezes cola o subtítulo no título, e o
     gêmeo do PubMed, já no Mural, não é achado (metanálise MATCH, 26/12/2026). Se já está no Mural, grave `{"ocultar":"duplicado"}` no
     `<slug>.resposta.json`, mesmo sem texto, e rode o `validar`.
   - **Estudo genético com uso diagnóstico direto fica** (professor, 12/12/2026, sobre o estudo funcional de variantes
     do HNF1B no diabetes monogênico, que eu tinha ocultado: *"Devolva esse estudo"*). A regra de 02/12 ("estudo
     genético sai") vale para randomização mendeliana, GWAS, colocalização e afins. Caracterização de variante que
     muda o diagnóstico (MODY, diabetes monogênico) é página normal.
4. `node $F/artigo.js validar <pasta do lote>` (ou `$T/mural`, que junta tudo, inclusive os sem texto) → `gerarArtigo` do lib (normalizar, `conferirNumeros` até `MAX_NUMEROS_FORA`,
   `normCardV2`) + palavras vetadas em todo o texto. Recusado → corrija a resposta e valide de novo. Depois de 2
   tentativas sem passar, `node $F/artigo.js validar $T/mural --falhas` grava a falha como o servidor (status `falhou`,
   `meta.motivo`; sem texto = tentativas 2; com `meta.pular`, para não voltar todo dia). Escreve `gravar.sql` (o lote
   inteiro) e, ao lado de cada artigo, `<slug>.gravar.sql` (só ele: SQL menor, para rodar um a um quando o do lote for
   grande demais para o conector; a mesma guarda impede gravar duas vezes): linha como o `gravar` do lib (status ok,
   card, pagina, base, meta com `modelo: 'claude-code'`, `em`, `palavras`/`pmid`, `numeros_fora`, origem `fila` ou
   `journalrss`), sem sobrescrever página pronta. Com `{"ocultar":…}` nas respostas, também `ocultar.sql`.
5. Rode `gravar.sql` (ou os `<slug>.gravar.sql`). Confira `status ok`, `card_confere`, `pagina_confere` e
   `card_infografico` true. Rode o `ocultar.sql`, se houver (fora das janelas do radar).

6. **Figura original do artigo de acesso aberto (slide 2 do card).** Professor, 14/12/2026: *"você não consegue deixar
   nos resultados a principal figura original do artigo?"*. A figura fica sozinha no slide 2, e resultados, conclusão
   e botões vão para o 3 (*"A figura principal do artigo deve vir no segundo slide [...] O terceiro slide deve ser o que
   já contém a conclusão"*). Na tela, sem rótulo, sem legenda e sem crédito; o `img_credito` (com a licença CC) vai no
   texto alternativo da imagem e fica no banco. Grave o `img_credito` sempre. Para cada artigo
   gravado nesta rodada com `link` do PMC (`pmc/articles/PMC…`; `oa` true):
   - `node $F/figura.js listar PMC… PMC… > $T/mural/figuras.json`: licença, figuras (rótulo e legenda em inglês, só
     para escolher) e o endereço de cada imagem em cdn.ncbi.nlm.nih.gov. A ferramenta já pausa entre os pedidos (o NCBI
     corta pedidos seguidos); `url` vazia = página do PMC não respondeu: tente de novo uma vez, depois deixe.
   - Só entra com `pode: true` (licença **CC BY ou CC0**, comparação exata). CC BY-NC, -ND e -SA ficam de fora: a
     plataforma é paga (regra de 16/07, 03/08 e 25/10/2026; a ferramenta aceitava qualquer CC até 24/12/2026, sem
     nenhuma figura dessas no ar). Sem licença, sem figura ou sem `url`, o card fica com 2 slides. Artigo aberto só no
     site da revista (fora do PMC) também não entra.
   - Escolha UMA figura: a que mostra o resultado principal (curva, barras, forest plot, gráfico de desfecho). Em
     revisão e diretriz, o esquema central. Evite fluxograma de seleção (CONSORT, PRISMA), tabela de características,
     foto de microscopia sem contexto e figura suplementar. Na dúvida entre duas, a de menor número.
     Figura com muitos painéis (6 ou mais) não se lê no celular: o card fica com 2 slides. Confira também se o número da
     figura bate com o texto (em 24/12/2026, uma área sob a curva saía 0,795 na figura e 0,848 no resumo).
   - Crédito: `Figura N do artigo · <autor do card>, et al. <revista abreviada>. <ano> · CC BY 4.0` (a licença
     exatamente como veio: CC BY 4.0, CC BY 3.0, CC0).
   - `$T/mural/figuras-escolhas.json` = `[{"sid":"pubmed:…","img":"<url>","credito":"…"}]` → `node $F/figura.js sql
     $T/mural/figuras-escolhas.json > $T/mural/figuras.sql` → rode fora das janelas do radar e confira `confere` true
     (backup do item em `endodirect_tarefa_cc_bkp`, etapa `mural_figura`; só grava item aberto e ainda sem figura).

Refazer cards antigos no formato card-infográfico é outra ferramenta (`card-v2.js`, só a pedido do professor).

## 5. Discussões automáticas

**Tipo retirado do Mural não rende discussão** (02/12/2026): o artigo não aparece para o aluno, então a discussão
ficaria órfã. O SQL corta `Estudo Genético`, `Relato de Caso` e `Perspectiva Clínica` POR TIPO, antes do resto —
4 dos 18 candidatos daquele dia eram randomização mendeliana e entravam pelo **ramo do texto**, porque o padrão
`randomi[sz]` casa com "mendelian randomization".

🧨 **O corte por `tipo` não fecha o buraco, e ele volta todo dia** (04/12/2026, 2ª vez): o `not in (…)` só pega o
item cujo `tipo` o radar classificou certo. O item mal classificado — `tipo` vazio, `Estudo Observacional`,
`Ensaio Clínico` num estudo que não é ensaio — passa pelo **ramo do texto** e chega à fila de discussão mesmo
sendo de um tipo que o Mural retira. Já aconteceu com randomização mendeliana (02/12) e com um estudo de
transcriptômica (04/12). **Confira o desenho de cada candidato à mão, um por um, antes de rodar o `texto`:** leia
`titulo` + `studyType` de cada linha de `candidatos.json` e tire o que, pelo desenho, o Mural não publicaria
(genético, transcriptômico/ômico, relato ou série de casos, carta, editorial, perspectiva). O `discussao.js
sql-candidatos` não faz isso por você. Ao final da rodada, confirme que **todo** candidato que virou discussão saiu
como `Artigo de Revisão`, `Metanálise`, `Diretriz`, `Consenso` ou `Ensaio Clínico` na página do Mural: se saiu
oculto, a discussão ficou órfã e precisa ser retirada.

1. Candidatos (`node $F/discussao.js sql-candidatos` imprime o mesmo):

   ```sql
   with st as materialized (select payload from public.endodirect_global_state where id = 'main')
   select coalesce(jsonb_agg(jsonb_build_object('sourceId', x->>'sourceId', 'titulo', x->>'titulo', 'fonte', x->>'fonte',
     'tipo', x->>'tipo', 'studyType', x->>'studyType', 'link', x->>'link', 'at', x->'at') order by q desc), '[]'::jsonb) as candidatos
   from (select x, case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as q
         from st, jsonb_array_elements(st.payload->'radar_avisos') x
         where coalesce(x->>'link', '') ~* '/pmc/articles/PMC[0-9]+' and coalesce(x->>'sourceId', '') <> ''
           and coalesce(x->>'tipo', '') not in ('Estudo Genético', 'Relato de Caso', 'Perspectiva Clínica')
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

   🧨 **O `gravar.sql` juntado de 5 discussões não cabe numa chamada** (04/12/2026): o literal das 5 vai numa
   **única linha** (136 KB no dia, 131 mil caracteres só na linha 4 de 24). Não é recusa do conector — é mais do que
   se emite num parâmetro de chamada de ferramenta, e tentar trunca no meio do literal. Com 3 discussões ou mais,
   vá direto aos `<slug>/gravar.sql` das subpastas, **um por chamada**. Antes, confira que as duas rotas são a mesma
   coisa: o md5 do markdown de cada slug tem de ser igual nos dois arquivos e igual ao md5 declarado no bloco de
   conferência. O `meta.em` difere entre eles (são momentos de validação distintos) e isso não importa; o que importa
   é `markdown`, `pmcid`, licença, contagens, `tabelas_inseridas` e `modelo`.

   O bloco de conferência traz o md5 esperado de cada markdown, então **transcrição errada aparece como
   `confere: false`** — é essa linha que decide se a gravação valeu, não o relato de quem rodou.

## 6. Regras de escrita (todas as etapas)

- Português do Brasil, registro técnico e sóbrio; fármacos pela DCB (semaglutida, tirzepatida, levotiroxina…).
- Nunca "diabético(a)", "obeso(a)" ou "hipertenso(a)" para a pessoa ("pessoa com diabetes", "pessoa com obesidade",
  "com hipertensão"; professor, 21/12/2026); "retinopatia diabética", "cetoacidose diabética", "crise hipertensiva" valem.
- Nome comercial de medicamento, quando citado, sempre com ® logo depois, sem espaço: "orforglipron (Foundayo®)"
  (professor, 21/12/2026). A DCB vem antes; estudo, empresa e dispositivo não levam ®. O `pente-ia.js` acusa os dois. Sem "freio", "desmame/desmamar", "justamente". "T4 livre", nunca "FT4".
  "Mimetizar", nunca "imitar". Sem frase de efeito nem superlativo vago. As ferramentas recusam o que escapar.
  Nunca "pede" ou "pedem" no lugar de exigir, indicar ou recomendar (01/01/2027: eram 84 no Mural, quase todas "os autores pedem
  estudos"): os autores recomendam, o quadro exige ou indica. A ferramenta recusa no card, na página, na discussão e no resumo.
- **🧨 NADA DE EXPRESSÃO DE IA (04/12/2026).** O professor, ao ler o título "O que o escore decide, e o que não
  decide" no capítulo de apoplexia: *"Isso é termo de IA, expressão genérica, frase de efeito de IA. Troque essa e
  outras expressões também. Faça um pente e coloque na sua skill para nunca usar esses tipos de expressões. Fica
  muito na cara que foi uma leitura, uma expressão de IA."* Três famílias, todas proibidas:
  1. **Antítese de efeito**: "X orienta; não decide", "não é X, e sim Y", "mais do que X, é Y", "não apenas X, mas
     também Y", "não se trata de X, mas de Y", "longe de ser", "vai além de". O contraste clínico honesto fica
     ("calcule o PAS depois do glicocorticoide, não antes"); o que sai é o par simétrico usado como fecho de
     parágrafo ou como título.
  2. **Título retórico**: "o que X e o que não X", "o que a evidência mostra", "o que isto muda", "afinal, …?",
     "a leitura correta", "o ponto é", "a chave está em". Título descreve o conteúdo — não pergunta nem promete
     revelação. "Pontos de corte propostos e limitações do escore" no lugar de "O que o escore decide, e o que não
     decide".
  3. **Enchimento**: "vale lembrar/notar/registrar", "é importante destacar", "em última análise", "em suma",
     "desempenha um papel fundamental", "papel crucial", "crucial", "robusto", "poderoso", "transformador",
     "panorama", "cenário atual", "jornada", "mergulho", "navegar por", "insight", "desvendar", "não por acaso",
     "o que realmente importa", "num mundo em que".

  4. **Aposto e título avaliativos** — a frase que não traz dado nenhum e só avisa o leitor de que o dado ao
     lado é importante: "— o desfecho que realmente importa", "É o achado que define", "## Por que a fratura de
     quadril é o desfecho que conta", "o sinal cardiovascular, que é a informação decisiva", "a parte que decide a
     ordem". Junto com ela, o aforismo de definição por oposição: "Densitometria é um marcador; fratura é a doença."

  🧨 **O conserto padrão é CORTAR, não reescrever** (04/12/2026, aprendido errando três vezes seguidas na frente do
  professor). Ao trocar "a leitura correta" por "o desfecho de maior peso clínico" eu só troquei de floreio: tirei
  as palavras e mantive o gesto — a frase que editorializa. **O número já diz que o dado é importante.** Então:
  apague o aposto, apague a frase de fecho, e no título ponha o que a seção contém ("## Fisiopatologia",
  "## O seguimento observacional (EDIC)", "## Epidemiologia"). Só reescreva quando a frase cortada levar junto um
  dado que não está em outro lugar — e aí escreva o dado, não o julgamento.

  🧨 **A armadilha de quem escreve o pente: lista de permissão em vez de lista de proibição** (04/12/2026). O padrão
  de "diabético/obeso como pessoa" exigia um substantivo de pessoa antes ("pacientes obesos", "crianças obesas") e
  por isso não via o uso **substantivado**, que é o mais comum na base: "em diabéticos", "controles obesos", "não
  obesos", "entre diabéticos", "grupo obeso". Eram 32 ocorrências invisíveis só no Mural, e o professor as veria
  antes de mim. A regra geral: quando o veto é sobre uma palavra, **acuse a palavra e abra exceção pelo que vem
  antes** — doença ("retinopatia diabética"), tecido ou estado ("ambiente diabético", "fenótipo obeso") e modelo
  animal ("camundongos obesos", "Zucker diabético", ob/ob) ficam de fora por lista; todo o resto é acusado. Depois
  de varrer, **inverta a conferência**: liste a palavra que vem antes de cada ocorrência que o pente NÃO acusou e
  leia essa lista — foi assim que apareceram "na PCOS/PMOS obesa", "doentes graves, obesos" e "população
  primariamente obesa", que nenhum padrão razoável pegaria.

  **O pente:** `node scripts/pente-ia.js <arquivo.json|.md|.txt>` varre as três famílias e imprime cada trecho com
  o contexto; em JSON varre todas as strings (resumo, pts, flashcards, mapa, fluxogramas). Sai com código 1 se achar
  algo. É peneira, não veredito: contraste clínico legítimo fica, floreio sai. **Rode antes de gravar qualquer texto
  que o aluno vá ler** — capítulo, página do Mural, discussão, questão, comentário, notícia.
- Número só do texto do artigo; nada de calcular diferença, razão ou média.
- Privacidade: nada de dado de aluno no repositório nem no relatório; os arquivos de trabalho ficam fora do repositório.

## 7. Economia

- Ordem: radar → notícias → Mural → discussões (o essencial primeiro; o modo essencial para depois da etapa 3). O modo
  só notícias (seção 8) é outra coisa: duas checagens curtas por dia, só da etapa 3.
- Tetos por rodada: radar 60, notícias 6 (o do servidor), Mural 25 (fila + esgotados + journalrss, juntos), discussões 5.
- **Orquestração (a sessão principal, que tem a ferramenta `Agent`):** prepara tudo (SQL de leitura e `ler`/`texto`) e
  lança os agentes, **no máximo 3 ao mesmo tempo** (o 4º só quando um dos 3 terminar). A principal não escreve resposta de
  lote que deu a um subagente e não junta os SQL dos lotes (o `validar` da pasta de cima é só para conferir ou registrar as
  falhas no fim). Lotes: o pedido comum vai uma vez por lote. Cada agente recebe só o caminho da pasta, nunca o texto
  colado no prompt.
- **As três leituras, por pasta de lote** (o revisor e o leitor do pente fino podem pegar vários lotes de uma vez; o dia
  inteiro cabe em um de cada quando o volume é o comum):
  1. **Redator:** "Leia o lote.md (ou <slug>.pedido.md) desta pasta, escreva as respostas nos arquivos que ele indica, rode
     `node .claude/skills/mural-claude-code/<ferramenta> validar <pasta>`, corrija as recusas e valide de novo. **Não rode
     nenhum `gravar.sql` nem `ocultar.sql`.** Devolva uma linha: quantos escritos, quantos a ocultar, quantos recusados."
  2. **Revisor (outro agente):** "Você não escreveu estes textos. Para cada item, abra a fonte (o texto do artigo no lote.md,
     no <slug>.pedido.md ou no <slug>.fonte.json) e confira desenho, população, número de participantes, desfecho, direção e
     tamanho do efeito, intervalo, unidade, nome de fármaco e de estudo, título e card. Corrija nos próprios arquivos de
     resposta, registre o que mudou em `rev.md` e rode o `validar` de novo. Não grave nada no banco."
  3. **Pente fino (terceiro agente):** "Leia primeiro só as respostas, como o aluno, e anote em `pente.md` o que parece
     errado, exagerado ou contraditório (título × texto × card). Depois abra a fonte e, por último, o `rev.md`. Corrija.
     Item com falha grave sem solução segura: tire a resposta do lote (renomeie <slug>.resposta.json para <slug>.segurada.json
     ou retire o item do respostas.json) e escreva o motivo; ele volta sozinho no dia seguinte. Rode o `validar` pela última
     vez e então o `gravar.sql` da pasta inteiro numa chamada do `mcp__Supabase__execute_sql` (projeto eutizblmrcypzyqzczgq;
     no Mural, se o conector recusar o tamanho, um `<slug>.gravar.sql` por chamada; e o `ocultar.sql`, se houver, fora das
     janelas do radar). Devolva uma linha: gravados, ocultados, recusados, segurados com o motivo, e a conferência."
  Assim o SQL grande (o texto vai inteiro nele) não passa pela conversa principal. Sem o conector no subagente, ele devolve
  o caminho do `gravar.sql` e a principal roda.
- **Radar com leitura enxuta (30/12/2026):** `python3 -I $F/leitura.py` tira o resultado do SQL da conversa para o arquivo (`extrai`), mostra só os
  abstracts escolhidos (`resumos`), monta `aluno.md` e `fonte.md` para os dois leitores (`monta`) e aplica as correções deles (`aplica`). Cada leitor recebe
  esses dois arquivos, e não o `lote.md` inteiro. O pente fino grava por lote (`validar <pasta>/lote-N` → `lote-N/gravar.sql`), porque o SQL junto não cabe
  bem numa chamada.
- Pouco trabalho (até ~10 itens do radar, 1–2 lotes do Mural, 1 discussão): a principal escreve; o revisor e o leitor do
  pente fino continuam sendo dois agentes diferentes, com todas as etapas do dia num pedido só.
- Limite de uso curto: publica-se menos, nunca com menos leituras. O que não couber fica para o dia seguinte.
- Nunca leia o payload inteiro (~9,7 MB): use só os SQL acima. Não releia o que a ferramenta já conferiu.

### Gravar pela tabela de espera (01/01/2027; o caminho para 2 páginas ou mais, e para as discussões)

O `gravar.sql` leva o texto inteiro, e quem o roda reescreve tudo na chamada do conector (uma página com card dá uns 25 kB; 25
páginas passavam de 600 kB). O `validar` escreve também, na pasta, `espera.json` (as linhas) e `gravar-espera.sql` (curto, com o
mesmo backup, guarda e conferência por md5), e diz o nome do lote em `lote_espera`. Com o `VEREDITO: PUBLICAR` de todos os lotes:

1. Copie `chave.js`, `envia.js` e `index-carga.ts` de `.claude/skills/casos-osce/` para `<scratchpad>/carga/`. Rode
   `node artigo.js validar $T/mural` (a pasta de cima junta os lotes num par de arquivos só).
2. `node chave.js 15` → `TOKEN_SHA` e `PRAZO`. Deploy da `gravar-diretriz` (`verify_jwt` false) com o `index-carga.ts` e os dois
   valores no lugar de `__TOKEN_SHA__` e `__PRAZO__`. O token fica em `.tok` (0600), nunca é impresso.
3. `node envia.js <lote_espera> linhas $T/mural/espera.json` → `linhas N`.
4. Rode o `gravar-espera.sql` numa chamada. Toda linha com `card_confere` e `pagina_confere` true (discussões: `confere`).
   `status` vazio = a linha não chegou à espera: envie de novo e repita o SQL (a guarda não grava duas vezes).
5. Deploy do `index-410.ts` e apague o `.tok`. Confira o 410 com um `curl`.

O pente fino, nesse caminho, termina no veredito; quem grava é a sessão principal.
Para gravar só os lotes já lidos, copie-os para uma pasta à parte e rode o `validar` nela (o da pasta de cima levaria também os outros).

### O que o aluno vê (01/01/2027)

- **Campos da página:** `contexto` (ou `introducao`), `desenho` e `desenho_mais`, os `grupos` e a figura do card, `resultados.grupos`, `limitacoes`,
  `conclusao` e `na_pratica`. Com `resultados.grupos`, a tela não mostra `resultados.itens` nem `resultados.tabelas`; `discussao` nunca aparece.
  Segurança, heterogeneidade ou ressalva escrita só nesses campos não chega ao aluno: diga isso a quem escreve, revisa e lê por último.
  `desenho_mais` só aparece ao abrir "Ver o detalhe técnico": ressalva importante vai em `resultados.grupos` ou `limitacoes`.
- **Gráfico de barras:** `resultado.subtitulo` (ou `grafico.rotulo`) é o título dele na página: diga o que as barras medem e a unidade. A
  `fonte`, embaixo, diz de onde vêm os números.
- **Foto antes de dar por pronto:** `node $F/foto.js <pasta>` mostra cada card em slides e cada página na largura do celular, com o código do
  aplicativo, e acusa texto cortado, sob a seta ou fora da tela. As imagens ficam em `<pasta>/fotos/`; abra algumas.

## 8. Modo só notícias (checagem das 09h43 e das 16h43 de Brasília)

Pedido do professor (30/11/2026): além da rodada diária completa (madrugada), duas checagens por dia SÓ de notícias
regulatórias: aprovação de medicamento de endocrinologia pela Anvisa ou pela FDA (Breaking News) e, do site oficial da
empresa, lançamento comercial (Comunicado). Mesmas fontes e categorias da etapa 3. Nesse modo **não** se faz radar,
páginas do Mural nem discussões, e não se gasta mais que o necessário (sem `get_session`, sem ler a SKILL inteira de novo: só
esta seção e a etapa 3; subagente só quando há notícia a publicar, para as duas leituras do passo 5). 09h43 de Brasília = 12h43 UTC; 16h43 = 19h43 UTC, a 7 minutos da
janela do radar (19:50–20:20 UTC): se o SQL recusar por "janela do radar", espere até 20h21 UTC (17h21 de Brasília) e
rode o mesmo `gravar.sql` de novo.

1. `node $F/noticias.js candidatas - $T/news` (sem SQL: só os feeds). Zero candidatas → **termine em silêncio**, sem
   relatório ao professor. É o caso comum.
2. Com candidata: rode o SQL das chaves (etapa 3, passo 1), salve em `$T/news/chaves.json` e rode de novo
   `node $F/noticias.js candidatas $T/news/chaves.json $T/news` (tira o que já está em `radar_avisos`, nos avisos do
   professor, no `radar_hidden` ou já decidido `fora` nas checagens anteriores). Zero → silêncio.
3. Categoria de cada candidata: `aprovacao` só para APROVAÇÃO, REGISTRO ou INDICAÇÃO NOVA de medicamento de
   endocrinologia/metabolismo pela Anvisa ou pela FDA (site da agência ou comunicado oficial da empresa), com o evento
   nos últimos 30 dias (a data no texto, não a do feed); `lancamento` só para lançamento comercial no site oficial da
   empresa; `restricao` para proibição, suspensão, recolhimento ou alerta de segurança **no site da Anvisa ou da FDA**
   (02/12/2026); ensaio, congresso, resultado financeiro e outra área = `fora`. Grave `$T/news/respostas.json`.
4. `node $F/noticias.js validar $T/news` → `gravar.sql` (aprovação sai como Breaking News com `pushPendente: true`
   quando a fonte é oficial; um por dia. Lançamento sai como Comunicado, sem push). Só `fora` → rode o `gravar.sql` assim mesmo (ele só
   registra as decisões `news_fora`, para não voltarem) e termine em silêncio.
5. Havendo aprovação, lançamento ou restrição a publicar: um revisor e, depois, um leitor do pente fino (dois agentes, pedido
   de poucas linhas, com o link da fonte oficial) conferem órgão, data, fármaco, indicação, população e o português do título.
   Só decisão `fora`: sem leitura extra. Com o veredito, rode `gravar.sql` e confira `gravada`/`confere`. **Com Breaking News, dispare o push na mesma hora:**
   `curl -s -X POST "https://www.endodirect.com.br/api/publico?rota=push-breaking"` (rota pública e idempotente: manda só o que o banco aponta, uma
   vez por notícia; chamar de novo não repete). Se a resposta não trouxer o item em `enviados`, diga por quê (teto
   diário, evento velho) e deixe: a rodada do radar manda o que sobrou. Relatório: uma linha por item ("Breaking News:
   <título> (FDA), push enviado a N aparelhos" ou "Comunicado: <título> (Novo Nordisk)").

**Anvisa, leitura direta (28/12/2026):** a ferramenta lê também as manchetes da página inicial da Anvisa
(`https://www.gov.br/anvisa/pt-br`), com o endereço oficial, a data e o texto da notícia no `lote.md`. O Google News atrasa: o registro
da insulina semanal saiu às 11h54 e a busca das 16h43 voltou vazia. Em `saude.json`, a linha é "Anvisa (página inicial)"; com
`itens: 0`, o desenho da página mudou, e a leitura precisa de conserto (`manchetesAnvisa`, em noticias.js).

⚠️ A Anvisa e as buscas das empresas chegam pelo Google News (`news.google.com`; o gov.br não tem feed), e o feed da
Lilly por `investor.lilly.com`. Se o proxy recusar esses hosts (403, como neste ambiente em 30/11), só a FDA é vista:
diga isso numa linha só na primeira checagem do dia em que acontecer, não em toda checagem.

## 9. Relatório (curto)

Uma linha por etapa que teve trabalho, por exemplo: "Radar: 31 resumos (2 ocultos sem resumo, 3 pela regra de cartas/
editoriais, 4 comunicados fora do critério). Notícias: 1 Breaking News (push enviado a 26 aparelhos). Mural: 22
páginas (5 de RSS de revista), 1 falha (sem texto), 2 ocultados (carta, Perspective). Discussões: 3." Inclua o que ficou para amanhã
(modo essencial, janela, recusa sem solução) e host recusado pelo proxy. Se nenhuma etapa tinha pendente, silêncio:
termine sem relatório.
