-- Link do episódio de podcast (23/12/2026). Professor: "mandando para o WhatsApp e os outros locais, o interessante
-- seria mandar o link do episódio". A página /podcast/<slug> (lib/publico-podcast.js) lê UM episódio por aqui.
-- O episódio passa por endodirect_podcasts_visiveis(..., false), o filtro do visitante anônimo: o episódio completo
-- (tipo "arquivo") sai sem áudio, caminho e bucket, com "soAssinante": true. Só a service role executa.
create or replace function public.endodirect_publico_podcast(p_slug text)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select x
  from public.endodirect_global_state g,
       jsonb_array_elements(public.endodirect_podcasts_visiveis(g.payload->'podcasts', false)) x
  where g.id = 'main'
    and lower(coalesce(p_slug, '')) = coalesce(
      lower(regexp_replace(substring(x->>'title' from '(?i)^\s*((?:FD|ED)\s*\d{1,4})\y'), '\s*0*(\d)', '-\1')),
      'e' || (x->>'at'))
  order by (x->>'at')::numeric desc
  limit 1;
$function$;
revoke all on function public.endodirect_publico_podcast(text) from public, anon, authenticated;
grant execute on function public.endodirect_publico_podcast(text) to service_role;
