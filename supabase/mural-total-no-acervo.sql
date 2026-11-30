-- TOTAL DO MURAL NO ACERVO (30/11/2026)
--
-- Professor, com prints dos dois painéis: "O número de artigos do painel do professor está discordante do número
-- apresentado do painel do aluno ... 2.129 artigos, enquanto que no [painel do aluno] está mostrando 247".
-- O aluno recebe só os ~200 artigos do radar mais recentes (+ os avisos do professor) e busca os antigos pelo
-- "Carregar artigos mais antigos"; a tela contava o que já tinha chegado. O professor tem tudo em mãos.
-- `acervo_totais.mural` passa a trazer a mesma conta do painel do professor: avisos do professor + radar, fora os
-- apagados (radar_hidden; chave sourceId || link || titulo, a do avisoKeyStr) e sem as duplicatas visuais (mesmo
-- título + mesma fonte, a regra do dedupeMuralList). Conferido em 30/11/2026: 2.129 nos dois, em ~0,6 s.
-- Migrações: acervo_totais_ganha_total_do_mural + acervo_totais_mural_le_ocultos_uma_vez.
create or replace function public.endodirect_acervo_totais()
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with g as (select payload as p from public.endodirect_global_state where id = 'main'),
       d as (select v from g, jsonb_array_elements(coalesce(g.p->'diretrizes','[]'::jsonb)) v),
       pub as (select v from d where coalesce(v->>'rascunho','') not in ('true','t','1')),
       -- Temas por subespecialidade: capítulos privados publicados, na ordem do
       -- array, mais os temas extras do professor; um nome só aparece uma vez.
       -- 25/09/2026 — corpo completo em supabase/temas-dos-resumos-no-acervo.sql.
       tema_src as (
         select coalesce(nullif(trim(v->>'sub'),''),'Geral') as sub,
                coalesce(nullif(trim(v->>'tema'),''), nullif(trim(v->>'titulo'),''), 'Geral') as tema,
                o as ord
         from g, jsonb_array_elements(coalesce(g.p->'diretrizes','[]'::jsonb)) with ordinality as t(v,o)
         where v->>'privado' = 'true'
           and coalesce(v->>'rascunho','') not in ('true','t','1')
           and coalesce(v->>'tipo','capitulo') = 'capitulo'
         union all
         select coalesce(nullif(trim(x->>'sub'),''),'Geral'),
                nullif(trim(x->>'tema'),''),
                1000000 + o
         from g, jsonb_array_elements(coalesce(g.p->'diretrizes_temas','[]'::jsonb)) with ordinality as e(x,o)
         where coalesce(x->>'tipo','capitulo') = 'capitulo'
           and nullif(trim(x->>'tema'),'') is not null
       ),
       tema_uniq as (
         select distinct on (sub, lower(tema)) sub, tema, ord from tema_src order by sub, lower(tema), ord
       ),
       temas as (
         select sub, jsonb_agg(tema order by ord) as lista from tema_uniq group by sub
       ),
       -- ⚠️ Os ocultos são lidos UMA vez (CTE materializada). Na 1ª versão, `g.p->'radar_hidden'` dentro do WHERE
       -- relia o payload de ~9,7 MB a cada um dos ~2.100 itens: a função passou de 60 s (e esta função vai em toda
       -- carga do aluno, com limite de 8 s). Assim: ~0,6 s.
       ocultos as materialized (
         select coalesce(array_agg(x), '{}'::text[]) as ks
         from g, jsonb_array_elements_text(coalesce(g.p->'radar_hidden','[]'::jsonb)) x
       ),
       itens as materialized (
         select v from g, jsonb_array_elements(coalesce(g.p->'adm_avisos','[]'::jsonb) || coalesce(g.p->'radar_avisos','[]'::jsonb)) v
       ),
       mural as (
         select count(distinct lower(trim(coalesce(v->>'titulo',''))) || '|' || lower(trim(coalesce(v->>'fonte','')))) as n
         from itens, ocultos
         where not (coalesce(nullif(v->>'sourceId',''), nullif(v->>'link',''), v->>'titulo') = any (ocultos.ks))
       )
  select jsonb_build_object(
    'provas',     coalesce((select jsonb_array_length(coalesce(p->'provas','[]'::jsonb)) from g), 0),
    'diretrizes', (select count(*) from pub where coalesce(v->>'privado','') <> 'true'
                                              and coalesce(v->>'tipo','capitulo') <> 'artigo'),
    'resumos',    (select count(*) from pub where v->>'privado' = 'true'
                                              and coalesce(v->>'tipo','capitulo') = 'capitulo'),
    'artigos',    (select count(*) from pub where v->>'privado' = 'true'
                                              and coalesce(v->>'tipo','capitulo') = 'artigo'),
    'mapas',      coalesce((select jsonb_array_length(coalesce(p->'mm_shared','[]'::jsonb)) from g), 0),
    'podcasts',   coalesce((select jsonb_array_length(coalesce(p->'podcasts','[]'::jsonb)) from g), 0),
    'mural',      coalesce((select n from mural), 0),
    'temas',      coalesce((select jsonb_object_agg(sub, lista) from temas), '{}'::jsonb)
  );
$function$;

revoke all on function public.endodirect_acervo_totais() from public, anon, authenticated;
