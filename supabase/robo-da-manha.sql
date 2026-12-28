-- Robô da manhã: ler e gravar só a parte que interessa (25/12/2026).
--
-- O banco caiu por 30 a 45 s em 22, 23 e 24/12/2026, sempre com o robô diário rodando: cada etapa lia o
-- acervo inteiro (21 MB) e regravava o acervo inteiro para marcar um e-mail enviado. Ver lib/estado-global.js
-- e cofre/Dados e Supabase.md, "Quedas do banco no robô da manhã".
--
-- Só a chave de serviço (servidor) executa estas funções.

-- 1. Grava só as chaves do robô. Chave editorial (provas, diretrizes, cursos…) é recusada; a questão do dia
--    entra no fim do Banco por `p_provas_novas`, sem repetir a que já está lá.
create or replace function public.endodirect_robo_gravar(p_partes jsonb, p_provas_novas jsonb default '[]'::jsonb)
returns boolean
language plpgsql
set search_path to 'public'
as $$
declare
  permitidas constant text[] := array[
    'radar_avisos', 'radar_feeds_aviso',
    'newsletter', 'newsletter_sent', 'newsletter_recent', 'newsletter_qotd_id', 'newsletter_unsub',
    'aovivo_sent', 'enquete_lembrete_sent',
    'ig_stories', 'ig_story_auto', 'ig_notice_sent', 'qotd_autopost_date'];
  k text;
  novas jsonb := '[]'::jsonb;
  n integer;
begin
  if jsonb_typeof(p_partes) is distinct from 'object' or jsonb_typeof(p_provas_novas) is distinct from 'array' then
    raise exception 'endodirect: formato inválido na gravação do robô' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_partes) loop
    if not (k = any (permitidas)) then
      raise exception 'endodirect: a chave "%" não é do robô', k using errcode = '22023';
    end if;
  end loop;

  if jsonb_array_length(p_provas_novas) > 0 then
    with banco as materialized (
      select x ->> 'sourceId' as sid
        from public.endodirect_global_state g, jsonb_array_elements(g.payload -> 'provas') x
       where g.id = 'main')
    select coalesce(jsonb_agg(q.item order by q.ordem), '[]'::jsonb) into novas
      from jsonb_array_elements(p_provas_novas) with ordinality q(item, ordem)
     where jsonb_typeof(q.item) = 'object'
       and coalesce(q.item ->> 'sourceId', '') <> ''
       and not exists (select 1 from banco b where b.sid = q.item ->> 'sourceId');
  end if;

  if jsonb_array_length(novas) > 0 then
    update public.endodirect_global_state
       set payload = payload || p_partes || jsonb_build_object('provas', (payload -> 'provas') || novas),
           updated_by = null, updated_at = now()
     where id = 'main' and jsonb_typeof(payload -> 'provas') = 'array';
  else
    update public.endodirect_global_state
       set payload = payload || p_partes, updated_by = null, updated_at = now()
     where id = 'main';
  end if;
  get diagnostics n = row_count;
  return n = 1;
end
$$;

-- 2. Marca em `trial_emails` quem recebe o quê: {"pessoa@x.com": {"warn": "2026-12-25"}}. Valor nulo tira a marca.
--    Repetir a chamada dá no mesmo. Devolve quantas pessoas foram marcadas.
create or replace function public.endodirect_robo_marcar(p_marcas jsonb)
returns integer
language plpgsql
set search_path to 'public'
as $$
declare
  livro jsonb;
  novo jsonb;
  n integer;
begin
  if jsonb_typeof(p_marcas) is distinct from 'object' then
    raise exception 'endodirect: formato inválido nas marcas de envio' using errcode = '22023';
  end if;
  select coalesce(payload -> 'trial_emails', '{}'::jsonb) into livro
    from public.endodirect_global_state where id = 'main' for update;
  if not found then
    raise exception 'endodirect: linha main ausente' using errcode = 'P0002';
  end if;
  select count(*)::integer,
         livro || coalesce(jsonb_object_agg(lower(m.key), jsonb_strip_nulls(coalesce(livro -> lower(m.key), '{}'::jsonb) || m.value)), '{}'::jsonb)
    into n, novo
    from jsonb_each(p_marcas) m
   where jsonb_typeof(m.value) = 'object';
  if n > 0 then
    update public.endodirect_global_state
       set payload = jsonb_set(payload, '{trial_emails}', novo, true), updated_by = null, updated_at = now()
     where id = 'main';
  end if;
  return n;
end
$$;

-- 3. Quantos estudos e capítulos estão no ar (rascunho não conta): o número que vai nos e-mails.
create or replace function public.endodirect_robo_contagens()
returns jsonb
language sql
stable
set search_path to 'public'
as $$
  select jsonb_build_object(
           'artigos', count(*) filter (where d ->> 'tipo' = 'artigo'),
           'capitulos', count(*) filter (where coalesce(nullif(d ->> 'tipo', ''), 'capitulo') <> 'artigo'))
    from public.endodirect_global_state g, jsonb_array_elements(g.payload -> 'diretrizes') d
   where g.id = 'main' and coalesce(d ->> 'rascunho', '') <> 'true'
$$;

revoke all on function public.endodirect_robo_gravar(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.endodirect_robo_marcar(jsonb) from public, anon, authenticated;
revoke all on function public.endodirect_robo_contagens() from public, anon, authenticated;
grant execute on function public.endodirect_robo_gravar(jsonb, jsonb) to service_role;
grant execute on function public.endodirect_robo_marcar(jsonb) to service_role;
grant execute on function public.endodirect_robo_contagens() to service_role;

-- 4. Assinantes parados: igual à versão no ar, com `ledger` calculado UMA vez (`materialized`). Sem isso o Postgres
--    desfazia o acervo inteiro a cada linha: 4,9 s para o toque de 14 dias e mais de 8 s (cancelada) para o de 3 dias,
--    que não saía desde 12/12/2026. Medido em 25/12: 0,12 s.
create or replace function public.endodirect_reengajamento_alvos(p_dias integer default 14, p_cooldown integer default 30, p_chave text default 'reengajamento'::text)
returns table(email text, nome text, dias integer)
language sql
stable security definer
set search_path to 'public'
as $function$
  with ledger as materialized (
    select coalesce(payload->'trial_emails','{}'::jsonb) as l,
           coalesce(payload->'newsletter_unsub','[]'::jsonb) as unsub
      from public.endodirect_global_state where id='main'
  ),
  pagantes as (
    select lower(a.email) as email, min(a.created_at) as assinou_em
      from public.endodirect_acessos a
     where a.status='active' and a.scope like 'plano%'
       and (a.expires_at is null or a.expires_at > now())
       and coalesce(a.provider,'') <> 'manual'      -- cortesia nao e assinante
     group by 1
  ),
  uso as (
    select d.user_id, max(d.last_seen) as last_seen
      from public.endodirect_devices d group by 1
  ),
  pessoas as (
    select lower(u.email) as email,
           coalesce(nullif(trim(u.raw_user_meta_data->>'nome'),''), nullif(trim(u.raw_user_meta_data->>'name'),''),
                    nullif(trim(u.raw_user_meta_data->>'full_name'),'')) as nome,
           greatest(uso.last_seen, u.last_sign_in_at) as ultimo_uso,
           u.created_at
      from auth.users u
      left join uso on uso.user_id = u.id
     where u.email is not null
       and lower(u.email) not in (select lower(email) from public.endodirect_admins)
       and lower(u.email) not in ('aluno@endodirect.com.br','alunopro@endodirect.com.br','memed.teste@endodirect.com.br','revisao@endodirect.com.br')
  )
  select p.email,
         p.nome,
         greatest(0, extract(day from now() - coalesce(p.ultimo_uso, g.assinou_em, p.created_at))::int) as dias
    from pessoas p
    join pagantes g on g.email = p.email
   cross join ledger led
   where coalesce(p.ultimo_uso, g.assinou_em, p.created_at) <= now() - make_interval(days => p_dias)
     and coalesce(g.assinou_em, p.created_at) <= now() - make_interval(days => p_dias)
     and not (led.unsub ? p.email)
     -- cooldown POR CHAVE: cada nivel tem a sua propria memoria de envio
     and (
       led.l -> p.email -> p_chave is null
       or (led.l #>> array[p.email, p_chave])::date <= (now() - make_interval(days => p_cooldown))::date
     )
     -- ⚠️ E o toque CEDO nunca vai para quem ja recebeu o de 14 dias ha pouco:
     -- sem isto, quem some por 20 dias receberia os dois quase juntos.
     and (
       p_chave = 'reengajamento'
       or led.l -> p.email -> 'reengajamento' is null
       or (led.l #>> array[p.email,'reengajamento'])::date <= (now() - make_interval(days => p_cooldown))::date
     )
   order by dias desc;
$function$;
revoke all on function public.endodirect_reengajamento_alvos(integer, integer, text) from public, anon, authenticated;
grant execute on function public.endodirect_reengajamento_alvos(integer, integer, text) to service_role;
