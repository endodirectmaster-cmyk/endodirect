-- Painel "Aparelhos: possível conta compartilhada" só com quem passa do limite (professor, 12/12/2026):
-- "se ele estiver respeitando a regra dessa troca de 2 vezes a cada 30 dias [...] não precisa aparecer essa
-- lista para a gente. Aparecer a lista somente das pessoas que tentam múltiplas tentativas acima desse
-- permitido, ou se achar de fato que tem algum tipo de fraude, algum tipo de conta compartilhada."
--
-- Por que a regra antiga listava quem segue a regra: toda troca legítima começa com um bloqueio. O aparelho
-- novo pede vaga, recebe "cheio" (vira linha com revogado_motivo = 'bloqueado') e só entra depois que o aluno
-- remove um antigo, quando o upsert de endodirect_aparelho_entrar limpa o motivo. Por isso "4 aparelhos",
-- "2 trocas" e "2 aparelhos barrados" em 30 dias são exatamente o uso permitido.
--
-- Agora entra na lista só (professor, mesmo dia: "se ele pede múltiplas trocas, mais de 3, em um mês, já
-- entraria como nosso critério de conta suspeita ou prints de tela e tudo mais, como já existe"):
--   * quem faz MAIS DE 3 PEDIDOS DE APARELHO NOVO no mês. Pedido = troca feita (no máximo 2) + tentativa por
--     aparelho FORA do limite (barrado e nunca entrou: revogado_motivo segue 'bloqueado'). As 2 trocas
--     permitidas mais 1 tentativa extra não entram; a partir do 4º pedido, entra; ou
--   * quem tem 3 ou mais prints ou gravações de tela (critério de 25/11/2026, sem mudança).
-- As tentativas contam desde o corte = o mais recente entre 30 dias atrás e a última ação do professor
-- ("Liberar trocas" ou "Desconectar aparelhos" gravam zerado_em em '#meta'): depois que ele age, a conta
-- só volta se houver tentativa nova. `bloqueios` é o total do aparelho (no máximo 1 a cada 10 min); se o
-- aparelho foi barrado pela 1ª vez antes do corte, conta só 1 (a tentativa que o trouxe para depois do corte).
create or replace function public.endodirect_aparelhos_admin()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.endodirect_is_admin() then raise exception 'forbidden'; end if;
  return coalesce((
    select json_agg(row_to_json(r) order by r.pontos desc, r.ultimo desc nulls last)
    from (
      select x.*, coalesce(x.trocas_30d, 0) + x.tentativas_fora_30d as pedidos_30d,
        ( 4 * x.barrados_fora_30d + 3 * x.tentativas_fora_30d + coalesce(x.trocas_30d, 0)
          + 2 * (x.prints_30d + x.gravacoes_30d) ) as pontos
      from (
        select u.id as user_id, u.email,
          coalesce(u.raw_user_meta_data->>'nome', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)) as nome,
          count(*) filter (where d.revogado_em is null) as ativos,
          count(*) filter (where d.created_at > now() - interval '30 days') as aparelhos_30d,
          (select usadas from public.endodirect_aparelhos_trocas(u.id)) as trocas_30d,
          coalesce(sum(d.bloqueios) filter (where d.bloqueado_em > now() - interval '30 days'), 0)::int as bloqueios_30d,
          count(distinct d.device_id) filter (where d.bloqueado_em > now() - interval '30 days') as aparelhos_bloqueados_30d,
          count(distinct d.device_id) filter (where d.revogado_motivo = 'bloqueado' and d.bloqueado_em > c.corte) as barrados_fora_30d,
          coalesce(sum(case when d.created_at > c.corte then d.bloqueios else 1 end)
            filter (where d.revogado_motivo = 'bloqueado' and d.bloqueado_em > c.corte), 0)::int as tentativas_fora_30d,
          (select count(*) from public.endodirect_capturas k where k.user_id = u.id and k.tipo = 'print' and k.criado > now() - interval '30 days')::int as prints_30d,
          (select count(*) from public.endodirect_capturas k where k.user_id = u.id and k.tipo = 'gravacao' and k.criado > now() - interval '30 days')::int as gravacoes_30d,
          max(d.last_seen) as ultimo
        from public.endodirect_devices d
        join auth.users u on u.id = d.user_id
        cross join lateral (
          select greatest(now() - interval '30 days',
            coalesce((select (m.meta->>'zerado_em')::timestamptz from public.endodirect_devices m
                       where m.user_id = u.id and m.device_id = '#meta'), '-infinity'::timestamptz)) as corte
        ) c
        where left(d.device_id, 1) <> '#' and not public.endodirect_email_de_teste(u.email)
        group by u.id, u.email, u.raw_user_meta_data, c.corte
      ) x
      where coalesce(x.trocas_30d, 0) + x.tentativas_fora_30d > 3 or (x.prints_30d + x.gravacoes_30d) >= 3
    ) r), '[]'::json);
end; $$;
revoke all on function public.endodirect_aparelhos_admin() from public, anon;
grant execute on function public.endodirect_aparelhos_admin() to authenticated;
