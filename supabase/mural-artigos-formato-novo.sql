-- MURAL DE ARTIGOS NO FORMATO NOVO (card-infográfico + página do artigo) — 30/11/2026
--
-- Pedido do professor (30/11/2026), com as prévias aprovadas: cada artigo vira um card em
-- formato de infográfico e, ao clicar, abre a página do artigo com Introdução, Metodologia
-- (tabela objetiva: amostra, inclusão, exclusão, desfechos), Resultados, Discussão e
-- Conclusão. Formato novo só para os artigos dos ÚLTIMOS 30 DIAS (opção A); os mais antigos
-- ficam com o card simples e ganham a página quando alguém a abre.
--
-- ⚠️ POR QUE UMA TABELA PRÓPRIA, E NÃO CAMPOS EM payload.radar_avisos: o payload está em
-- ~9,7 MB e as RPCs mandam ao aluno os 200 artigos mais recentes. Card + página somam
-- ~6 KB por artigo; dentro do payload seriam mais ~1,2 MB na resposta de todo aluno, perto
-- do limite em que a resposta deixa de chegar. Aqui o card vem só para a página do Mural
-- que está na tela (até 60 ids por chamada) e a página do artigo, só quando ele é aberto.
-- Mesmo desenho da `endodirect_mural_discussoes` (lib/discussao.js).
--
-- Quem escreve: só o servidor (chave de serviço), pela ação `artigo_cadeia` de
-- api/admin/refresh-radar.js. RLS ligado e SEM política: ninguém lê a tabela direto; o
-- aluno lê pelas duas RPCs abaixo, que exigem sessão.

create table if not exists public.endodirect_mural_artigos (
  source_id   text primary key,
  status      text not null default 'ok' check (status in ('ok','falhou')),
  card        jsonb,
  pagina      jsonb,
  base        text check (base in ('texto_integral','resumo')),
  meta        jsonb not null default '{}'::jsonb,
  tentativas  integer not null default 1,
  updated_at  timestamptz not null default now()
);
alter table public.endodirect_mural_artigos enable row level security;
create index if not exists endodirect_mural_artigos_updated_idx on public.endodirect_mural_artigos (updated_at desc);

-- Cards da página do Mural que está na tela. Até 60 ids por chamada (a página tem 12–24).
create or replace function public.endodirect_mural_artigos_cards(p_ids text[])
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select case when auth.uid() is null then '{}'::jsonb
    else coalesce((
      select jsonb_object_agg(a.source_id, a.card || jsonb_build_object('base', a.base))
      from public.endodirect_mural_artigos a
      where a.status = 'ok' and a.card is not null
        and a.source_id = any ((coalesce(p_ids, array[]::text[]))[1:60])
    ), '{}'::jsonb)
  end;
$function$;

-- Página do artigo (aberta pelo aluno). null quando ainda não existe.
create or replace function public.endodirect_mural_artigo(p_source_id text)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select case when auth.uid() is null then 'null'::jsonb
    else coalesce((
      select jsonb_build_object('card', a.card, 'pagina', a.pagina, 'base', a.base,
                                'meta', jsonb_build_object('em', a.meta->'em', 'pmcid', a.meta->'pmcid'))
      from public.endodirect_mural_artigos a
      where a.source_id = p_source_id and a.status = 'ok'
    ), 'null'::jsonb)
  end;
$function$;

-- Fila do gerador (só o servidor): artigos do radar dos últimos p_dias, com PMID ou link do
-- PMC, fora os apagados pelo professor (radar_hidden; chave = sourceId || link || titulo,
-- a mesma regra do avisoKeyStr e do keyOf), sem card pronto e com menos de 2 falhas.
-- Mais novos primeiro.
create or replace function public.endodirect_mural_artigos_fila(p_dias integer, p_limite integer)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  with st as materialized (select payload from public.endodirect_global_state where id = 'main'),
  -- ⚠️ materializada (migração mural_artigos_fila_ocultos_uma_vez): sem isso o planejador refazia esta leitura do
  -- payload (~9,7 MB) para cada artigo da fila (462 × 47 ms = 22 s), a chamada passava dos 8 s (HTTP 500) e a
  -- geração parou das 13h44 às 15h39 UTC de 30/11/2026.
  oc as materialized (select coalesce(jsonb_agg(h), '[]'::jsonb) as hs
         from st, jsonb_array_elements(coalesce(st.payload->'radar_hidden', '[]'::jsonb)) h),
  it as (
    select x, coalesce(nullif(x->>'sourceId',''), nullif(x->>'link',''), x->>'titulo') as chave,
           case when (x->>'at') ~ '^[0-9]+$' then (x->>'at')::numeric else 0 end as quando
    from st, jsonb_array_elements(coalesce(st.payload->'radar_avisos', '[]'::jsonb)) x
  )
  select coalesce(jsonb_agg(s.sid order by s.quando desc), '[]'::jsonb) from (
    select it.x->>'sourceId' as sid, it.quando
    from it, oc
    where coalesce(it.x->>'sourceId','') <> ''
      and it.quando >= (extract(epoch from now()) - greatest(coalesce(p_dias, 30), 1) * 86400) * 1000
      and coalesce(it.x->>'tipo','') not in ('Comunicado','Breaking News','Discussão Clínica')
      and (coalesce(it.x->>'pmid','') ~ '^[0-9]+$' or coalesce(it.x->>'link','') ~* 'pmc')
      and not (oc.hs ? it.chave)
      and not exists (select 1 from public.endodirect_mural_artigos a
                      where a.source_id = it.x->>'sourceId'
                        and (a.status = 'ok' or a.tentativas >= 2
                             -- em andamento noutra invocação (marca de até 4 min; ver gerarEGravar)
                             or (a.meta ? 'andamento' and (a.meta->>'andamento')::numeric > extract(epoch from now()) * 1000 - 240000)))
    order by it.quando desc
    limit greatest(least(coalesce(p_limite, 50), 500), 1)
  ) s;
$function$;

-- Um item do radar pelo sourceId (só o servidor). Evita baixar o payload inteiro (~9,7 MB)
-- a cada geração.
create or replace function public.endodirect_mural_artigo_item(p_source_id text)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select coalesce((
    select x from public.endodirect_global_state g,
      jsonb_array_elements(coalesce(g.payload->'radar_avisos', '[]'::jsonb)) x
    where g.id = 'main' and x->>'sourceId' = p_source_id
    limit 1), 'null'::jsonb);
$function$;

-- Quantas páginas foram geradas sob demanda na última hora (teto contra abuso do botão).
create or replace function public.endodirect_mural_artigos_sob_demanda_hora()
returns integer
language sql
stable security definer
set search_path to 'public'
as $function$
  select count(*)::integer from public.endodirect_mural_artigos
  where meta->>'origem' = 'sob_demanda' and updated_at > now() - interval '1 hour';
$function$;

revoke all on function public.endodirect_mural_artigos_cards(text[]) from public;
revoke all on function public.endodirect_mural_artigo(text) from public;
revoke all on function public.endodirect_mural_artigos_fila(integer, integer) from public, anon, authenticated;
revoke all on function public.endodirect_mural_artigo_item(text) from public, anon, authenticated;
revoke all on function public.endodirect_mural_artigos_sob_demanda_hora() from public, anon, authenticated;
grant execute on function public.endodirect_mural_artigos_cards(text[]) to authenticated;
grant execute on function public.endodirect_mural_artigo(text) to authenticated;
grant execute on function public.endodirect_mural_artigos_fila(integer, integer) to service_role;
grant execute on function public.endodirect_mural_artigo_item(text) to service_role;
grant execute on function public.endodirect_mural_artigos_sob_demanda_hora() to service_role;
