-- Breaking News oficial gravada pela checagem de notícias notifica NA HORA (12/12/2026).
-- Aplicada como migração `push_breaking_radar_na_hora`. Substitui as duas funções de
-- supabase/push-breaking-automatico.sql (24/11/2026), que continuam valendo para o Mural do professor.
--
-- Professor, 11/12/2026, depois de não receber o push da aprovação do orforglipron pela FDA: *"Deve sair
-- concomitantemente a hora que for publicado no mural"*. Até aqui a notícia que a checagem de notícias grava no
-- radar_avisos levava `pushPendente: true` e só notificava na rodada SEGUINTE do radar (07h30 ou 17h de Brasília):
-- gravada às 17h50, a notícia esperava até as 07h30 do dia seguinte.
--
-- Agora ela entra no mesmo caminho da Breaking News do professor: a checagem chama a rota pública
-- api/publico?rota=push-breaking logo depois de gravar, e a rota manda o que esta função aponta.
--   • Mural do professor (adm_avisos): igual a antes.
--   • radar_avisos com `pushPendente` e `breaking`: entra também, com as regras do push automático do radar
--     (lib/push-breaking.js, decisão do professor de 05/10/2026): UM push automático por dia (dia civil de
--     Brasília, contado pelo `pushAutoAt` dos itens do radar), só o mais recente, e só até 7 dias da entrada.
--   • A reserva, para o item do radar, tira o `pushPendente` e grava o `pushAutoAt` no próprio item, na mesma
--     transação. Assim a rodada seguinte do radar não manda o mesmo push de novo, e o teto diário dela enxerga este.
--   • Se a chamada da rota falhar, nada muda: o `pushPendente` fica e a rodada do radar manda, como antes.

create or replace function public.endodirect_breaking_pendentes()
returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with g as (select payload as p from endodirect_global_state where id = 'main'),
  -- Teto diário do push automático do radar: já houve um hoje (Brasília)?
  ja_hoje as (
    select exists (
      select 1 from g, jsonb_array_elements(coalesce(g.p->'radar_avisos', '[]'::jsonb)) v
      where coalesce(v->>'pushAutoAt', '') ~ '^[0-9]+(\.[0-9]+)?$'
        and (v->>'pushAutoAt')::numeric > 0
        and to_char(to_timestamp((v->>'pushAutoAt')::numeric / 1000) at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')
          = to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')
    ) as sim
  ),
  -- Mural do professor (adm_avisos): a mesma regra de 24/11/2026.
  prof as (
    select coalesce(nullif(v->>'sourceId',''), case when coalesce(v->>'at','') <> '' then 'at:'||(v->>'at') end, nullif(v->>'link',''), v->>'titulo') as k,
           coalesce(nullif(v->>'titulo_pt',''), v->>'titulo') as t,
           coalesce(v->>'fonte','') as f,
           o::numeric as ord
    from g, jsonb_array_elements(coalesce(g.p->'adm_avisos','[]'::jsonb)) with ordinality e(v,o)
    where (v->>'tipo' ~* 'breaking' or v->>'breaking' = 'true')
      and coalesce(nullif(v->>'pushAutoAt',''),'0')::numeric = 0
  ),
  -- Radar (checagem de notícias): só o mais recente, só se ainda não houve push automático hoje.
  radar as (
    select v->>'sourceId' as k,
           coalesce(nullif(v->>'titulo_pt',''), v->>'titulo') as t,
           coalesce(v->>'fonte','') as f,
           1e15::numeric + (v->>'at')::numeric as ord
    from g, jsonb_array_elements(coalesce(g.p->'radar_avisos','[]'::jsonb)) v, ja_hoje
    where not ja_hoje.sim
      and v->>'pushPendente' = 'true'
      and v->>'breaking' = 'true'
      and coalesce(nullif(v->>'sourceId',''), '') <> ''
      and coalesce(v->>'pushAutoAt', '') !~ '^[1-9]'
      and coalesce(v->>'at', '') ~ '^[0-9]+$'
      and (v->>'at')::numeric > extract(epoch from now()) * 1000 - 7 * 86400000
      and not exists (select 1 from endodirect_push_breaking p where p.chave = v->>'sourceId')
    order by (v->>'at')::numeric desc
    limit 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('chave', x.k, 'titulo', x.t, 'fonte', x.f) order by x.ord desc), '[]'::jsonb)
  from (select * from prof union all select * from radar) x
  where x.k is not null and coalesce(x.t,'') <> ''
    and not exists (select 1 from endodirect_push_breaking p where p.chave = x.k);
$f$;

-- Reserva atômica antes do envio: true só para quem gravou a chave primeiro. Item do radar: a marca vai para ele.
create or replace function public.endodirect_breaking_reservar(p_chave text, p_titulo text)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
declare n int; pos int; agora numeric := floor(extract(epoch from clock_timestamp()) * 1000);
begin
  if coalesce(p_chave,'') = '' then return false; end if;
  insert into endodirect_push_breaking(chave, titulo) values (p_chave, left(coalesce(p_titulo,''), 300))
  on conflict (chave) do nothing;
  get diagnostics n = row_count;
  if n = 1 then
    select (e.o - 1)::int into pos
      from endodirect_global_state g, jsonb_array_elements(coalesce(g.payload->'radar_avisos','[]'::jsonb)) with ordinality e(v,o)
     where g.id = 'main' and e.v->>'sourceId' = p_chave and e.v->>'pushPendente' = 'true'
     limit 1;
    if pos is not null then
      update endodirect_global_state
         set payload = jsonb_set(payload, array['radar_avisos', pos::text],
                                 ((payload->'radar_avisos'->pos) - 'pushPendente') || jsonb_build_object('pushAutoAt', agora))
       where id = 'main' and payload->'radar_avisos'->pos->>'sourceId' = p_chave;
    end if;
  end if;
  return n = 1;
end $f$;

revoke all on function public.endodirect_breaking_pendentes() from public, anon, authenticated;
revoke all on function public.endodirect_breaking_reservar(text, text) from public, anon, authenticated;
grant execute on function public.endodirect_breaking_pendentes() to service_role;
grant execute on function public.endodirect_breaking_reservar(text, text) to service_role;
