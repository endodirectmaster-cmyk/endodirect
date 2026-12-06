-- FLASHCARDS NO TOTAL DO ACERVO (06/12/2026)
--
-- O professor viu a contradição: "fala que tem 935 flashcards, mas além de page fala mais de 2.000".
-- Os flashcards moram em DOIS lugares — o baralho compartilhado (`payload.fc_shared`, 935) e dentro de
-- cada capítulo (`diretrizes[*].flashcards`, 2.139) — e o card do Dashboard contava só o primeiro,
-- enquanto a landing soma os dois. Total real em 06/12/2026: 3.074.
--
-- `endodirect_acervo_totais()` nunca devolveu `flashcards`: o cliente caía na conta local, feita com o
-- que aquele aparelho tinha carregado. Agora o número vem do servidor, igual para todo mundo, e a conta
-- local fica só de reserva enquanto a carga não termina.
--
-- 🧨 Só ACRESCENTA uma chave. Nenhuma das outras muda de nome, de conta ou de ordem: as duas rotas que
-- chamam esta função (`endodirect_member_content` e `endodirect_public_content`) seguem recebendo o que
-- já recebiam. Os rascunhos ficam de fora, como em todas as outras contagens daqui.
--
-- Conferência depois de aplicar:
--   select public.endodirect_acervo_totais()->'flashcards';   -- 3074 em 06/12/2026
create or replace function public.endodirect_acervo_totais()
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with g as (select payload as p from public.endodirect_global_state where id = 'main'),
       d as (select v from g, jsonb_array_elements(coalesce(g.p->'diretrizes','[]'::jsonb)) v),
       pub as (select v from d where coalesce(v->>'rascunho','') not in ('true','t','1')),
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
    'flashcards', coalesce((select jsonb_array_length(coalesce(p->'fc_shared','[]'::jsonb)) from g), 0)
                  + coalesce((select sum(jsonb_array_length(coalesce(v->'flashcards','[]'::jsonb))) from pub), 0),
    'podcasts',   coalesce((select jsonb_array_length(coalesce(p->'podcasts','[]'::jsonb)) from g), 0),
    'mural',      coalesce((select n from mural), 0),
    'temas',      coalesce((select jsonb_object_agg(sub, lista) from temas), '{}'::jsonb)
  );
$function$;

revoke all on function public.endodirect_acervo_totais() from public, anon, authenticated;
