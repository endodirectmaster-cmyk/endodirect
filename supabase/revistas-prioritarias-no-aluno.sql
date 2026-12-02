-- As revistas de maior fator de impacto SEMPRE chegam ao aluno (02/12/2026).
--
-- O PROBLEMA, achado a partir de um print do professor: o card "Destaques: NEJM e
-- Lancet" do Dashboard mostrava 2 artigos, um deles de 09/07/2026, enquanto o banco
-- tinha 39 artigos visíveis de NEJM/Lancet, o mais novo de 26/11.
--
-- A CAUSA. O card monta a lista a partir do que está NO APARELHO (`admAvisos`), e a
-- entrega ao aluno é janelada nos 200 artigos mais recentes (ver
-- supabase/member-content-mais-leve.sql; o resto vem pelo botão "Carregar artigos
-- mais antigos", endodirect_mural_radar_more). Medido em 02/12: esses 200 cobrem só
-- os ÚLTIMOS 10 DIAS, porque o radar traz muito volume de poucas revistas — só a
-- Frontiers in Endocrinology responde por 706 dos 2.066 artigos, e a Diabetes,
-- Obesity and Metabolism por 333. NEJM, Lancet, JAMA e Nature publicam pouca
-- endocrinologia: APENAS 1 dos 200 era de NEJM/Lancet. Os outros itens do card
-- vinham dos avisos manuais, que não têm janela — daí o artigo de julho.
--
-- 🧨 A JANELA POR DATA PIORA SOZINHA. Quanto mais artigos por dia o radar traz, mais
-- curta fica a janela de 200 (hoje 10 dias; em 24/09 eram 9 dias com 1.622 artigos) e
-- menos revista de alto impacto sobra dentro dela. Aumentar a janela só adia o
-- problema e custa no celular: a resposta hoje tem 1,64 MB e o index.html registra
-- que a rede de celular já derruba resposta perto de ~1,8 MB com frequência (por isso
-- as 3 tentativas), muito antes do limite de ~5,3 MB em que ela deixa de chegar.
-- A seleção POR REVISTA não envelhece: independe do volume das outras.
--
-- A CORREÇÃO. Além dos 200 mais recentes, a resposta leva os 5 artigos mais novos
-- DE CADA REVISTA PRIORITÁRIA, fora da janela. Pedido do professor em 02/12/2026:
-- "Devemos sempre priorizar as seguintes revistas: New England Journal of Medicine,
-- Journal of Clinical Endocrinology and Metabolism, The Lancet, JAMA, Nature Reviews
-- in Endocrinology, Nature Reviews, Nature Medicine, Obesity, Endocrine Reviews,
-- Diabetes Care, etc. Essas de maior fator de impacto."
--
-- 🧨 POR QUE 5 POR REVISTA, E NÃO OS N MAIS NOVOS DO CONJUNTO. Medido em 02/12: dos
-- 60 artigos mais novos do conjunto prioritário, só 2 eram de NEJM/Lancet — a JCEM
-- (88 artigos), a Metabolism (57), a Diabetologia (43) e a Diabetes Care (39) comem
-- as vagas pelo mesmo motivo que a Frontiers come a janela de 200. Uma cota POR
-- REVISTA é o único corte que não depende do volume das vizinhas: com 5 por revista
-- são 11 de NEJM/Lancet, sempre.
--
-- CUSTO MEDIDO, não estimado (02/12/2026): 43 itens extras = 127 KB, já descontados
-- os que a janela de 200 traria de qualquer jeito (o `and ord < corte`, que evita
-- mandar duplicata; sem ele seriam 72 itens e 198 KB). A resposta vai de 1,64 MB
-- para 1,76 MB — +7%, ainda abaixo dos ~1,8 MB em que a queda fica frequente.
-- 464 dos 2.066 artigos são de revista prioritária.
--
-- POR QUE ENTRA NA CHAVE `adm_avisos`. É onde os 200 do radar já chegam hoje; o
-- cliente junta adm_avisos + radar_avisos em `mergeRadarAvisos` e deduplica. E a
-- GRAVAÇÃO do professor não é contaminada: `globalStatePayload` grava
-- `adm_avisos: admAvisos.filter(a => !isRadarAuto(a))` — item de radar (sourceId
-- pubmed:/journalrss:/news:) nunca volta para adm_avisos no banco.
--
-- A LISTA DE REVISTAS ESPELHA `muralJournalRank` (index.html). As duas precisam andar
-- juntas, e scripts/test-revistas-prioritarias.js falha se divergirem.
--
-- 🧨 CORPO COMPLETO, lido do prosrc em produção antes de reescrever (a lição de
-- member-content-mais-leve.sql: `create or replace` a partir de um corpo parcial já
-- apagou a janela uma vez, em 23/07, e ninguém percebeu).


-- ── A LISTA DE REVISTAS PRIORITÁRIAS ────────────────────────────────────────────
-- Devolve o nome canônico da revista quando ela é prioritária, senão NULL (e o nome
-- serve de chave do `partition by` da cota de 5). Espelha `muralJournalRank`
-- (index.html); scripts/test-revistas-prioritarias.js falha se as duas divergirem.
-- Casamento por trecho do nome, porque a mesma revista chega com grafias diferentes
-- (o PubMed usa o nome da Biblioteca Nacional de Medicina, o RSS usa o da editora).
-- ⚠️ A ORDEM DOS `when` IMPORTA: 'Lancet Diabetes & Endocrinology' tem de ser testada
-- antes de 'lancet', e 'Diabetes Care'/'Diabetes, Obesity and Metabolism' antes do
-- 'diabetes' exato, senão uma revista cai na cota da outra.
create or replace function public.endodirect_revista_prioritaria(fonte text)
returns text
language sql
immutable
as $function$
  select case
    when f like '%new england%' or f like '%n engl j med%' or f like '%nejm%' then 'NEJM'
    when f like '%lancet%' and f like '%diabetes%'                            then 'Lancet Diabetes & Endocrinology'
    when f like '%lancet%'                                                    then 'The Lancet'
    when f like '%jama%'                                                      then 'JAMA'
    when f like '%nature medicine%' or f like '%nat med%'                     then 'Nature Medicine'
    when f like '%nature review%' or f like '%nat rev%'                       then 'Nature Reviews Endocrinology'
    when f like '%cell metab%'                                                then 'Cell Metabolism'
    when f like '%endocrine review%' or f like '%endocr rev%'                 then 'Endocrine Reviews'
    when f like '%diabetes care%'                                             then 'Diabetes Care'
    when f like '%clinical endocrinology & metabolism%'
      or f like '%clinical endocrinology and metabolism%'
      or f like '%j clin endocrinol%' or f like '%jcem%'                      then 'Journal of Clinical Endocrinology & Metabolism'
    when f like 'metabolism%'                                                 then 'Metabolism: Clinical and Experimental'
    when f = 'diabetologia'                                                   then 'Diabetologia'
    when f like 'thyroid%'                                                    then 'Thyroid'
    when f = 'diabetes'                                                       then 'Diabetes'
    when f like 'obesity%'                                                    then 'Obesity'
    else null end
  from (select lower(trim(coalesce(fonte, ''))) as f) z;
$function$;

create or replace function public.endodirect_member_content_sem_provas()
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  with a as (select public.endodirect_acessos_ativos() as scopes),
       g as (select payload from public.endodirect_global_state where id = 'main'),
       h as (select coalesce((select payload->'radar_hidden' from g), '[]'::jsonb) as hidden),
       -- `at` do 200º artigo: corte da janela. A cota por revista só manda o que está
       -- ABAIXO dele — o que já vem na janela não é mandado duas vezes.
       w as (select min(ord) as corte from (
               select (case when v->>'at' ~ '^[0-9]+$' then (v->>'at')::bigint else 0 end) as ord
               from jsonb_array_elements(coalesce((select payload->'radar_avisos' from g), '[]'::jsonb)) v
               order by 1 desc limit 200) z)
  select jsonb_build_object(
    'acervo_totais', public.endodirect_acervo_totais(),
    'member',  coalesce(array_length((select scopes from a), 1), 0) > 0,
    'acessos', to_jsonb((select scopes from a)),
    'cursos',  coalesce((select jsonb_agg(jsonb_build_object(
                  'slug', slug, 'nome', nome, 'descricao', descricao, 'capa', capa,
                  'preco_avulso_cents', preco_avulso_cents, 'tier', tier,
                  'incluso_no_plano', incluso_no_plano, 'ativo', ativo, 'ordem', ordem
                ) order by ordem, nome) from public.endodirect_cursos where ativo), '[]'::jsonb),
    -- Mural: avisos do professor + radar JANELADO nos 200 mais recentes (o resto
    -- vem por endodirect_mural_radar_more, "Carregar artigos mais antigos") + os 5
    -- mais novos DE CADA REVISTA PRIORITÁRIA fora da janela (02/12/2026, ver o
    -- cabeçalho), todos sem o que o professor apagou (radar_hidden).
    -- 24/09/2026: a janela de 23/07 e o filtro de 03/08 tinham sido perdidos pela
    -- reescrita member_content_capa_do_curso (07/08). Corpo completo versionado em
    -- supabase/revistas-prioritarias-no-aluno.sql — antes de reescrever, ler o prosrc.
    'adm_avisos', coalesce((select jsonb_agg(v) from jsonb_array_elements(coalesce((select payload->'adm_avisos' from g), '[]'::jsonb)) v
                     where not ((select hidden from h) ? coalesce(v->>'sourceId', v->>'link', v->>'titulo',''))), '[]'::jsonb)
                  || coalesce((select jsonb_agg(s.v order by s.ord desc) from (
                      select v, (case when v->>'at' ~ '^[0-9]+$' then (v->>'at')::bigint else 0 end) as ord
                      from jsonb_array_elements(coalesce((select payload->'radar_avisos' from g), '[]'::jsonb)) v
                      where not ((select hidden from h) ? coalesce(v->>'sourceId', v->>'link', v->>'titulo',''))
                      order by (case when v->>'at' ~ '^[0-9]+$' then (v->>'at')::bigint else 0 end) desc
                      limit 200) s), '[]'::jsonb)
                  || coalesce((select jsonb_agg(s.v order by s.ord desc) from (
                      select t.v, t.ord from (
                        select v,
                               (case when v->>'at' ~ '^[0-9]+$' then (v->>'at')::bigint else 0 end) as ord,
                               row_number() over (
                                 partition by public.endodirect_revista_prioritaria(v->>'fonte')
                                 order by (case when v->>'at' ~ '^[0-9]+$' then (v->>'at')::bigint else 0 end) desc
                               ) as rn
                        from jsonb_array_elements(coalesce((select payload->'radar_avisos' from g), '[]'::jsonb)) v
                        where public.endodirect_revista_prioritaria(v->>'fonte') is not null
                          and not ((select hidden from h) ? coalesce(v->>'sourceId', v->>'link', v->>'titulo',''))
                      ) t
                      where t.rn <= 5 and t.ord < (select corte from w)) s), '[]'::jsonb),
    -- Entregue ao cliente para ele limpar a PRÓPRIA cópia em cache (igual ao public_content).
    'radar_hidden', (select hidden from h),
    -- Diretrizes e Resumos NÃO vêm mais daqui: o cliente busca em
    -- endodirect_member_resumos (RPC própria, 3 tentativas, tela de erro).
    -- Questões também NÃO (12/10/2026): vêm em páginas de
    -- endodirect_member_provas_pagina, em paralelo, cada uma com 3 tentativas.
    -- Podcasts: liberados para TODOS (professor, 31/08/2026).
    'podcasts',   coalesce((select payload->'podcasts' from g), '[]'::jsonb),
    -- Avisos do professor para o Dashboard (edital, prova, aviso geral): para TODOS
    -- (13/11/2026). Ver supabase/avisos-aos-alunos.sql.
    'avisos_alunos', coalesce((select payload->'avisos_alunos' from g), '[]'::jsonb),
    -- Mapas mentais: com plano, tudo; sem plano, amostra espalhada de 10.
    'mm_shared',  case
                     when (select scopes from a) @> array['plano']
                       then coalesce((select payload->'mm_shared' from g), '[]'::jsonb)
                     when coalesce(array_length((select scopes from a), 1), 0) = 0
                       then public.endodirect_amostra_espalhada(coalesce((select payload->'mm_shared' from g), '[]'::jsonb), 10)
                     else '[]'::jsonb end,
    -- Flashcards publicados pelo professor: igual mm_shared (amostra de 10%).
    'fc_shared',  case
                     when (select scopes from a) @> array['plano']
                       then coalesce((select payload->'fc_shared' from g), '[]'::jsonb)
                     when coalesce(array_length((select scopes from a), 1), 0) = 0
                       then public.endodirect_amostra_espalhada(
                              coalesce((select payload->'fc_shared' from g), '[]'::jsonb),
                              greatest(1, (jsonb_array_length(coalesce((select payload->'fc_shared' from g), '[]'::jsonb)) / 10)))
                     else '[]'::jsonb end,
    'adm_cursos', (
                    -- aulas marcadas como amostra gratis (free=true) vao para qualquer
                    -- usuario (inclusive degustacao); membros recebem tambem as aulas
                    -- do(s) curso(s) que possuem (e aulas sem curso definido).
                    select coalesce(jsonb_agg(v), '[]'::jsonb)
                    from jsonb_array_elements(coalesce((select payload->'adm_cursos' from g), '[]'::jsonb)) v
                    where coalesce(v->>'free','') = 'true'
                       or (coalesce(array_length((select scopes from a), 1), 0) > 0
                           and (coalesce(v->>'curso', '') = ''
                                or (select scopes from a) @> array['curso:' || (v->>'curso')]))
                  )
  );
$function$;
