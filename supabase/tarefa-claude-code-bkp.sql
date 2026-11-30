-- BACKUP POR ITEM DA TAREFA DIÁRIA DO CLAUDE CODE — 30/11/2026
--
-- Desde a v555 o radar, as Breaking News, a página + card do Mural e as discussões automáticas não chamam mais a API
-- cobrada à parte (professor: "nunca utilizar execução de API sendo cobrada à parte"). O texto é escrito pela tarefa
-- diária do Claude Code (.claude/skills/mural-claude-code/SKILL.md), e cada gravação dela guarda ANTES, aqui, o estado
-- anterior do item: o item do radar_avisos (etapa 'radar' ou 'radar_oculto'), a linha de endodirect_mural_artigos
-- ('mural') ou de endodirect_mural_discussoes ('discussao'); `antes` nulo = não existia ('noticia', linha nova).
-- 'discussao_falhou' registra o artigo sem texto integral, que a fila pula por 14 dias.
--
-- Uma tabela só, em vez de uma _bkp_ datada por dia: o backup é por item (alguns KB), não do payload (~9,7 MB).
-- Para desfazer um item do radar: jsonb_set do `antes` na posição do sourceId (nunca regravar o payload inteiro).
-- Criada pelo conector em 30/11/2026; este arquivo é o registro (idempotente). RLS ligado e sem política: só o
-- conector/serviço lê.

create table if not exists public.endodirect_tarefa_cc_bkp (
  id bigserial primary key,
  em timestamptz not null default now(),
  etapa text not null,
  chave text not null,
  antes jsonb,
  md5_antes text,
  motivo text
);
alter table public.endodirect_tarefa_cc_bkp enable row level security;
create index if not exists endodirect_tarefa_cc_bkp_chave on public.endodirect_tarefa_cc_bkp (etapa, chave);
comment on table public.endodirect_tarefa_cc_bkp is 'Backup por item da tarefa diaria do Claude Code (radar, noticias, mural, discussoes) desde 30/11/2026: estado anterior de cada item gravado; antes null = nao existia. Ver .claude/skills/mural-claude-code/SKILL.md';
