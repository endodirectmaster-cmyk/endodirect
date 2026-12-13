-- Aviso de quantas trocas faltam (professor, 12/12/2026: "sempre que ele solicitar uma troca, ficar ciente de quantas
-- faltam no mês e saber que o limite é assim [...] se ele ultrapassou, falar que agora só pode ser daqui a 30 dias").
-- `troca_libera_em` (novo, aditivo): com 1 ou mais trocas na janela, a data em que a 1ª delas deixa de contar
-- (30 dias depois dela). A tela usa para dizer, antes da 2ª troca, quando a próxima volta a ser possível.
-- O resto da função é o de supabase/aparelhos-cadastrados.sql, sem mudança.
create or replace function public.endodirect_aparelhos_meus(p_device_id text default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_usadas int; v_antiga timestamptz;
begin
  if v_uid is null then return null; end if;
  select usadas, mais_antiga into v_usadas, v_antiga from public.endodirect_aparelhos_trocas(v_uid);
  return json_build_object(
    'limite', 2, 'trocas_max', 2, 'trocas_usadas', coalesce(v_usadas, 0),
    'proxima_troca', case when coalesce(v_usadas, 0) >= 2 then v_antiga + interval '30 days' end,
    'troca_libera_em', case when coalesce(v_usadas, 0) >= 1 then v_antiga + interval '30 days' end,
    'isento', public.endodirect_aparelhos_isento(v_uid),
    'este_ativo', exists (select 1 from public.endodirect_devices
                          where user_id = v_uid and device_id = p_device_id and revogado_em is null),
    'aparelhos', coalesce((
      select json_agg(json_build_object('ref', md5(d.device_id), 'ua', d.user_agent, 'desde', d.created_at,
                                        'visto', d.last_seen, 'este', d.device_id = p_device_id)
                      order by (d.device_id = p_device_id) desc, d.last_seen desc)
      from public.endodirect_devices d
      where d.user_id = v_uid and d.revogado_em is null and left(d.device_id, 1) <> '#'), '[]'::json));
end; $$;
