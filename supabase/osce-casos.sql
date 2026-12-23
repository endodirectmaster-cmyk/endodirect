-- OSCE COM BANCO DE CASOS (12/2026).
--
-- Professor, 23/12/2026: "ao invés de gerar o OSCE por IA [...] deixar um banco gigantesco [...] conforme fosse
-- escolhendo, ia puxando do nosso banco". Cada caso tem ~30 KB; por isso mora em tabela própria, e não no payload
-- (o member_content já saiu do limite do celular duas vezes; ver provas-em-rpc-propria.sql).
--
-- QUEM LIBERA. "Eu não consigo olhar todos os casos para aprovar, então eu tenho que confiar em você. [...] sempre passar
-- um pente fino antes de publicar um caso" (23/12/2026). O caso nasce `rascunho` e só passa a `aprovado` depois do redator,
-- de um revisor e do pente fino (resolver às cegas, depois confrontar). Conteúdo trocado volta a `rascunho`. No painel, o
-- professor lê qualquer caso e pode tirá-lo do ar.
--
-- ACESSO. Plano ativo: todos os casos aprovados. Sem acesso nenhum (degustação): 3 casos, a mesma cota da tela
-- (TRIAL_LIMIT), agora contada também aqui. Só curso avulso: nada, como já era. Anônimo: nada.
-- As tabelas têm RLS ligado e nenhuma política: ninguém lê direto, só pelas funções (SECURITY DEFINER) e pelo servidor.
--
-- Aplicado na base pela migration `osce_casos`.

create table if not exists public.osce_casos (
  id text primary key check (id ~ '^[a-z0-9-]{3,80}$'),
  sub text not null check (length(sub) between 3 and 60),
  tema text not null check (length(tema) between 3 and 160),
  titulo text not null check (length(titulo) between 3 and 200),
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovado')),
  caso jsonb not null check (jsonb_typeof(caso) = 'object' and jsonb_typeof(caso->'etapas') = 'array'
    and jsonb_array_length(caso->'etapas') between 3 and 8 and caso->>'id' = id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  aprovado_em timestamptz
);
create index if not exists osce_casos_filtro on public.osce_casos (status, sub, tema);
alter table public.osce_casos enable row level security;
revoke all on table public.osce_casos from anon, authenticated;

-- Casos que cada conta sem acesso já abriu (cota de 3). Some com a conta.
create table if not exists public.osce_degustacao (
  user_id uuid not null references auth.users(id) on delete cascade,
  caso_id text not null references public.osce_casos(id) on delete cascade,
  em timestamptz not null default now(),
  primary key (user_id, caso_id)
);
create index if not exists osce_degustacao_caso on public.osce_degustacao (caso_id);
alter table public.osce_degustacao enable row level security;
revoke all on table public.osce_degustacao from anon, authenticated;

-- Lista do painel: sem o conteúdo do caso.
create or replace function public.endodirect_osce_admin()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.endodirect_is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'sub', c.sub, 'tema', c.tema, 'titulo', c.titulo,
      'status', c.status, 'etapas', jsonb_array_length(c.caso->'etapas'),
      'at', (extract(epoch from c.atualizado_em) * 1000)::bigint) order by c.sub, c.tema, c.id)
    from public.osce_casos c), '[]'::jsonb);
end; $$;

-- Pôr no ar ou tirar do ar. Não muda o conteúdo.
create or replace function public.endodirect_osce_aprovar(p_id text, p_aprovar boolean)
returns text language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  if not public.endodirect_is_admin() then raise exception 'forbidden'; end if;
  update public.osce_casos set status = case when p_aprovar then 'aprovado' else 'rascunho' end,
         aprovado_em = case when p_aprovar then now() else null end
   where id = p_id returning status into v;
  if v is null then raise exception 'caso inexistente'; end if;
  return v;
end; $$;

-- Lista do aluno: só o que está no ar. `certas` (as letras, '' nas dissertativas) pinta a barra dos casos já feitos;
-- fora do plano, só vem nos casos que a conta já abriu.
create or replace function public.endodirect_osce_lista()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_plano boolean := public.endodirect_acessos_ativos() @> array['plano'];
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'sub', c.sub, 'tema', c.tema, 'titulo', c.titulo,
      'etapas', jsonb_array_length(c.caso->'etapas'),
      'certas', case when v_plano or d.caso_id is not null then
          (select jsonb_agg(case when e.v->>'tipo' = 'aberta' then '' else e.v->>'certa' end order by e.o)
             from jsonb_array_elements(c.caso->'etapas') with ordinality e(v, o)) else '[]'::jsonb end) order by c.sub, c.tema, c.id)
    from public.osce_casos c
    left join public.osce_degustacao d on d.caso_id = c.id and d.user_id = auth.uid()
   where c.status = 'aprovado'), '[]'::jsonb);
end; $$;

-- O caso inteiro. O professor abre qualquer um, com as notas; o aluno, só o que está no ar, sem as notas.
create or replace function public.endodirect_osce_caso(p_id text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_ac text[]; v_caso jsonb; v_n int;
begin
  if v_uid is null then raise exception 'forbidden'; end if;
  if public.endodirect_is_admin() then return (select c.caso from public.osce_casos c where c.id = p_id); end if;
  select c.caso - 'notasProfessor' into v_caso from public.osce_casos c where c.id = p_id and c.status = 'aprovado';
  if v_caso is null then return null; end if;
  v_ac := public.endodirect_acessos_ativos();
  if v_ac @> array['plano'] then return v_caso; end if;
  if coalesce(array_length(v_ac, 1), 0) > 0 then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.osce_degustacao d where d.user_id = v_uid and d.caso_id = p_id) then
    perform pg_advisory_xact_lock(hashtextextended('osce:' || v_uid::text, 0));
    select count(*) into v_n from public.osce_degustacao d where d.user_id = v_uid;
    if v_n >= 3 then raise exception 'limite'; end if;
    insert into public.osce_degustacao (user_id, caso_id) values (v_uid, p_id) on conflict do nothing;
  end if;
  return v_caso;
end; $$;

-- Teste da correção com o modelo de verdade, sem passar por conta de aluno: o código curto nasce dentro do banco e nunca
-- aparece (mesmo desenho de endodirect_bunny_pedir). Só o servidor chama. Resposta em net._http_response.
create or replace function public.endodirect_osce_testar(p_caso text, p_etapa int, p_resposta text)
returns bigint language plpgsql set search_path = public, extensions as $$
declare tok text; rid bigint;
begin
  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.endodirect_tarefa_token (token, expira) values (tok, now() + interval '10 minutes');
  select net.http_post(url := 'https://www.endodirect.com.br/api/ai',
    body := jsonb_build_object('kind', 'osce_corrige', 'tarefa', tok, 'caso', p_caso, 'etapa', p_etapa, 'resposta', p_resposta),
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 60000) into rid;
  return rid;
end; $$;

revoke all on function public.endodirect_osce_admin() from public, anon;
revoke all on function public.endodirect_osce_aprovar(text, boolean) from public, anon;
revoke all on function public.endodirect_osce_lista() from public, anon;
revoke all on function public.endodirect_osce_caso(text) from public, anon;
revoke all on function public.endodirect_osce_testar(text, int, text) from public, anon, authenticated;
grant execute on function public.endodirect_osce_admin() to authenticated, service_role;
grant execute on function public.endodirect_osce_aprovar(text, boolean) to authenticated, service_role;
grant execute on function public.endodirect_osce_lista() to authenticated, service_role;
grant execute on function public.endodirect_osce_caso(text) to authenticated, service_role;
grant execute on function public.endodirect_osce_testar(text, int, text) to service_role;
