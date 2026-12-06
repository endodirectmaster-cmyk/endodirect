-- AVISO PARA ALUNOS ESCOLHIDOS, E O CONVITE DE DEPOIMENTO (06/12/2026).
--
-- Pedido do professor: "Pede dentro da plataforma. Pede para os 3 um feedback para postar na
-- landing page." O convite é um aviso do Mural do Dashboard (`avisos_alunos`) com
-- `tipo:'depoimento'` e a lista `uids` das contas convidadas.
--
-- 🧨 POR QUE O CORTE É AQUI, E NÃO SÓ NO CLIENTE. `avisos_alunos` ia inteiro para TODO aluno:
-- um pedido feito a três pessoas apareceria para a turma toda, e os uids das três viajariam
-- para o navegador de todos. Agora a função do aluno entrega o aviso com `uids` SÓ a quem está
-- na lista. Aviso sem `uids` (o caso de sempre: edital, prova, aviso geral) continua de todos.
-- Visitante e degustação não passam por aqui (`endodirect_public_content` não devolve avisos),
-- e com auth.uid() nulo o `?` dá nulo — o aviso de lista fica fora.
--
-- Única mudança em relação ao corpo lido do prosrc em 06/12/2026 (md5 30cf607dd927fdd0415bc0
-- 8325625ac2): a linha de 'avisos_alunos'. O resto é idêntico, letra por letra — inclusive a
-- cota por revista prioritária de 25/11 (supabase/revistas-prioritarias-no-aluno.sql).

create or replace function public.endodirect_member_content_sem_provas()
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with a as (select public.endodirect_acessos_ativos() as scopes),
       g as (select payload from public.endodirect_global_state where id = 'main'),
       h as (select coalesce((select payload->'radar_hidden' from g), '[]'::jsonb) as hidden),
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
    'radar_hidden', (select hidden from h),
    'podcasts',   coalesce((select payload->'podcasts' from g), '[]'::jsonb),
    -- Avisos do professor para o Dashboard. Sem `uids`, para todos (13/11/2026); com `uids`,
    -- só para as contas da lista (06/12/2026, ver o cabeçalho deste arquivo).
    'avisos_alunos', coalesce((select jsonb_agg(v)
                       from jsonb_array_elements(coalesce((select payload->'avisos_alunos' from g), '[]'::jsonb)) v
                       where jsonb_typeof(v->'uids') is distinct from 'array'
                          or jsonb_array_length(v->'uids') = 0
                          or (v->'uids') ? (auth.uid())::text), '[]'::jsonb),
    'mm_shared',  case
                     when (select scopes from a) @> array['plano']
                       then coalesce((select payload->'mm_shared' from g), '[]'::jsonb)
                     when coalesce(array_length((select scopes from a), 1), 0) = 0
                       then public.endodirect_amostra_espalhada(coalesce((select payload->'mm_shared' from g), '[]'::jsonb), 10)
                     else '[]'::jsonb end,
    'fc_shared',  case
                     when (select scopes from a) @> array['plano']
                       then coalesce((select payload->'fc_shared' from g), '[]'::jsonb)
                     when coalesce(array_length((select scopes from a), 1), 0) = 0
                       then public.endodirect_amostra_espalhada(
                              coalesce((select payload->'fc_shared' from g), '[]'::jsonb),
                              greatest(1, (jsonb_array_length(coalesce((select payload->'fc_shared' from g), '[]'::jsonb)) / 10)))
                     else '[]'::jsonb end,
    'adm_cursos', (
                    select coalesce(jsonb_agg(v), '[]'::jsonb)
                    from jsonb_array_elements(coalesce((select payload->'adm_cursos' from g), '[]'::jsonb)) v
                    where coalesce(v->>'free','') = 'true'
                       or (coalesce(array_length((select scopes from a), 1), 0) > 0
                           and (coalesce(v->>'curso', '') = ''
                                or (select scopes from a) @> array['curso:' || (v->>'curso')]))
                  )
  );
$function$;
