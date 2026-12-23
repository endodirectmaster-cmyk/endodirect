-- Novidades do dia para o assistente do WhatsApp do professor (Muse, da Meta) (23/12/2026). Professor: "eu quero que o
-- Muse [...] tenha acesso à questão do dia [...] comunicado, breaking news, etc."; cada aluno conecta o próprio Muse, que
-- lhe manda a mensagem do dia. A página /novidades
-- (lib/publico-novidades.js) lê daqui. Só sai o que já é divulgação:
--  - Questão do Dia: enunciado e alternativas, SEM a letra certa e sem o comentário;
--  - Mural: Breaking News e Comunicado, com título, trecho e link da fonte;
--  - videoaulas, aulas da Educação Médica Continuada e podcasts: só título e subespecialidade.
-- Os avisos do Dashboard (avisos_alunos) entram só quando o professor marca "Divulgar também na mensagem do dia" (divulgarAt)
-- e nunca quando têm destinatário escolhido (uids). Nenhum dado de aluno.
-- 🧨 O payload tem dezenas de MB: cada `p->'chave'` o descompacta inteiro. A 1ª versão repetia isso por linha do Mural e
-- passou de 60 s. Aqui cada coleção sai UMA vez (CTE materializada) e o resto lê só as coleções.
create or replace function public.endodirect_publico_novidades()
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
 set statement_timeout to '8s'
as $function$
  with c as materialized (
    select r.* from public.endodirect_global_state g,
      jsonb_to_record(g.payload) as r(ig_stories jsonb, adm_avisos jsonb, radar_avisos jsonb, radar_hidden jsonb,
                                      avisos_alunos jsonb, adm_cursos jsonb, diretrizes jsonb, podcasts jsonb)
    where g.id = 'main'),
  lim as materialized (select (extract(epoch from now()) * 1000)::numeric - 7 * 86400000 t),
  apagados as materialized (select h #>> '{}' k from c, jsonb_array_elements(coalesce(c.radar_hidden, '[]'::jsonb)) h),
  mural as materialized (
    select x, coalesce(case when x->>'pushAutoAt' ~ '^\d{10,16}$' then (x->>'pushAutoAt')::numeric end,
                       case when x->>'inseridoEm' ~ '^\d{10,16}$' then (x->>'inseridoEm')::numeric end,
                       case when x->>'at' ~ '^\d{10,16}$' then (x->>'at')::numeric end) em
    from (select x from c, jsonb_array_elements(coalesce(c.adm_avisos, '[]'::jsonb)) x
          union all select x from c, jsonb_array_elements(coalesce(c.radar_avisos, '[]'::jsonb)) x) y
    where (x->>'tipo' in ('Comunicado', 'Breaking News') or x->>'breaking' = 'true')
      -- item que o professor apagou do Mural não sai
      and not exists (select 1 from apagados a where a.k = x->>'sourceId'))
  select jsonb_build_object(
    'qotd', (select jsonb_build_object('id', v->>'id', 'sub', v->>'sub', 'stem', v->>'stem', 'options', v->'options',
                                       'imagem', coalesce(v->>'img', '') <> '',
                                       -- figura guardada no próprio item: só o tipo ("data:webp"); os bytes saem pela função abaixo
                                       'img', case when v->>'img' like 'data:image/%' then 'data:' || substring(v->>'img' from '^data:image/([a-z]+)') else left(v->>'img', 500) end,
                                       'imgRef', v->>'imgRef', 'at', (v->>'postedAt')::numeric)
             from c, jsonb_array_elements(coalesce(c.ig_stories, '[]'::jsonb)) v
             where v->>'status' = 'posted' and v->>'postedAt' ~ '^\d{10,16}$'
             order by (v->>'postedAt')::numeric desc limit 1),
    'mural', (select coalesce(jsonb_agg(z order by (z->>'at')::numeric desc), '[]'::jsonb) from (
               select distinct on (coalesce(nullif(x->>'titulo_pt', ''), x->>'titulo'))
                 jsonb_build_object('id', coalesce(x->>'sourceId', x->>'id'), 'breaking', x->>'breaking' = 'true' or x->>'tipo' = 'Breaking News', 'titulo', coalesce(nullif(x->>'titulo_pt', ''), x->>'titulo'),
                                    'texto', left(x->>'texto', 1500), 'fonte', x->>'fonte', 'link', x->>'link', 'at', em) z
               from mural, lim where em > lim.t order by coalesce(nullif(x->>'titulo_pt', ''), x->>'titulo'), em) q),
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'titulo', x->>'titulo', 'texto', left(x->>'texto', 600), 'link', x->>'link', 'at', (x->>'divulgarAt')::numeric)), '[]'::jsonb)
               from c, lim, jsonb_array_elements(coalesce(c.avisos_alunos, '[]'::jsonb)) x
               where x->>'divulgarAt' ~ '^\d{10,16}$' and (x->>'divulgarAt')::numeric > lim.t
                 and not (x ? 'uids' and x->'uids' <> '[]'::jsonb and x->'uids' <> 'null'::jsonb)),
    'aulas', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'titulo', x->>'title', 'sub', x->>'modulo', 'at', (x->>'at')::numeric)), '[]'::jsonb)
              from c, lim, jsonb_array_elements(coalesce(c.adm_cursos, '[]'::jsonb)) x
              where x->>'curso' = 'emc' and x->>'at' ~ '^\d{10,16}$' and (x->>'at')::numeric > lim.t),
    'videos', (select coalesce(jsonb_agg(jsonb_build_object('titulo', v->>'titulo', 'sub', d->>'sub', 'at', (v->>'at')::numeric)), '[]'::jsonb)
               from c, lim, jsonb_array_elements(coalesce(c.diretrizes, '[]'::jsonb)) d, jsonb_array_elements(coalesce(d->'videos', '[]'::jsonb)) v
               where coalesce(d->>'rascunho', '') <> 'true' and v->>'at' ~ '^\d{10,16}$' and (v->>'at')::numeric > lim.t),
    'podcasts', (select coalesce(jsonb_agg(jsonb_build_object('title', x->>'title', 'area', x->>'area', 'at', (x->>'at')::numeric)), '[]'::jsonb)
                 from c, lim, jsonb_array_elements(coalesce(c.podcasts, '[]'::jsonb)) x
                 where x->>'at' ~ '^\d{10,16}$' and (x->>'at')::numeric > lim.t)
  );
$function$;
revoke all on function public.endodirect_publico_novidades() from public, anon, authenticated;
grant execute on function public.endodirect_publico_novidades() to service_role;

-- Imagem da Questão do Dia, para o assistente anexar à conversa (23/12/2026). 🧨 Só questão JÁ PUBLICADA: a da fila mostraria
-- a questão antes da hora.
create or replace function public.endodirect_publico_qotd_imagem(p_id text)
 returns text
 language sql
 stable security definer
 set search_path to 'public'
 set statement_timeout to '8s'
as $function$
  with c as materialized (select payload->'ig_stories' a from public.endodirect_global_state where id = 'main')
  select x->>'img' from c, jsonb_array_elements(coalesce(c.a, '[]'::jsonb)) x
  where x->>'id' = p_id and x->>'status' = 'posted' and x->>'img' like 'data:image/%'
  limit 1;
$function$;
revoke all on function public.endodirect_publico_qotd_imagem(text) from public, anon, authenticated;
grant execute on function public.endodirect_publico_qotd_imagem(text) to service_role;
