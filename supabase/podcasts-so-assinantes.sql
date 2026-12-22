-- EPISÓDIO COMPLETO DE PODCAST SÓ PARA ASSINANTES (22/12/2026).
--
-- Professor, sobre fechar o acesso ao áudio que fica no nosso servidor: "pode ser"; e, à pergunta "Quem pode ouvir os
-- episódios completos?": "Só assinantes".
--
-- Até aqui o arquivo subia para o bucket público `endodirect-assets`: quem tivesse o endereço ouvia, com ou sem conta.
-- Agora:
--   1. o áudio fica no bucket PRIVADO `assinantes` (pasta podcasts/); não existe endereço público para ele;
--   2. o assinante lê o arquivo por um endereço assinado, que expira (createSignedUrl, no cliente). Quem decide é a
--      política do Storage, com a MESMA regra do resto da plataforma: escopo `plano` em endodirect_acessos_ativos()
--      (Gold, Standard, assinatura ativa ou admin);
--   3. visitante e degustação continuam vendo o episódio na lista, mas SEM o caminho do arquivo e com a marca
--      `soAssinante` (o cliente desenha o cadeado). Os episódios do feed (tipo 'rss') seguem abertos a todos, como desde
--      31/08/2026 ("Podcast liberado pra todo mundo").
--
-- As duas funções de conteúdo mudam só na linha de 'podcasts'. A troca é feita sobre o corpo que está no ar, e o bloco
-- falha (sem gravar nada) se a linha esperada não aparecer exatamente uma vez.

insert into storage.buckets (id, name, public, file_size_limit)
values ('assinantes', 'assinantes', false, 1073741824)
on conflict (id) do nothing;

create or replace function public.endodirect_e_assinante()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select public.endodirect_acessos_ativos() @> array['plano']::text[];
$function$;
revoke all on function public.endodirect_e_assinante() from public, anon;
grant execute on function public.endodirect_e_assinante() to authenticated, service_role;

create or replace function public.endodirect_podcasts_visiveis(p_lista jsonb, p_assinante boolean)
 returns jsonb
 language sql
 immutable
 set search_path to 'public'
as $function$
  select coalesce(jsonb_agg(
           case when v->>'tipo' = 'arquivo' and not coalesce(p_assinante, false)
                then (v - array['audio','path','bucket','src','link']::text[]) || '{"soAssinante": true}'::jsonb
                else v end
           order by o), '[]'::jsonb)
  from jsonb_array_elements(case when jsonb_typeof(p_lista) = 'array' then p_lista else '[]'::jsonb end)
       with ordinality t(v, o);
$function$;
revoke all on function public.endodirect_podcasts_visiveis(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.endodirect_podcasts_visiveis(jsonb, boolean) to service_role;

-- Storage: o professor grava e lê; o assinante só lê.
create policy endodirect_assinantes_admin on storage.objects
  for all to authenticated
  using (bucket_id = 'assinantes' and (select public.endodirect_is_admin()))
  with check (bucket_id = 'assinantes' and (select public.endodirect_is_admin()));

create policy endodirect_assinantes_leitura on storage.objects
  for select to authenticated
  using (bucket_id = 'assinantes' and (select public.endodirect_e_assinante()));

do $migra$
declare
  d text;
  de text;
  n int;
begin
  d := pg_get_functiondef('public.endodirect_public_content()'::regprocedure);
  de := $t$    -- Podcast e beneficio de plano: sem escopo, nenhum.
    'podcasts', coalesce(p->'podcasts', '[]'::jsonb),$t$;
  n := (length(d) - length(replace(d, de, ''))) / length(de);
  if n <> 1 then raise exception 'endodirect_public_content: linha de podcasts achada % vez(es)', n; end if;
  execute replace(d, de, $t$    -- Podcast: feed aberto a todos; o episodio completo (tipo arquivo) vai sem o caminho para quem nao assina.
    'podcasts', public.endodirect_podcasts_visiveis(p->'podcasts', public.endodirect_e_assinante()),$t$);

  d := pg_get_functiondef('public.endodirect_member_content_sem_provas()'::regprocedure);
  de := $t$    'podcasts',   coalesce((select payload->'podcasts' from g), '[]'::jsonb),$t$;
  n := (length(d) - length(replace(d, de, ''))) / length(de);
  if n <> 1 then raise exception 'endodirect_member_content_sem_provas: linha de podcasts achada % vez(es)', n; end if;
  execute replace(d, de, $t$    'podcasts',   public.endodirect_podcasts_visiveis((select payload->'podcasts' from g), (select scopes from a) @> array['plano']),$t$);
end
$migra$;
