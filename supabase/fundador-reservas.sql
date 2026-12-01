-- RESERVA DE VAGA DE SÓCIO-FUNDADOR — 30/11/2026 (usada pelo checkout desde 01/12/2026)
--
-- Em 30/11/2026 uma aluna estrangeira, sem CPF, não conseguiu assinar como Sócio-fundador (o checkout exigia CPF).
-- O professor garantiu a vaga dela: o e-mail fica aqui, com um prazo (`valida_ate`). Dentro do prazo, o checkout
-- (api/checkout/order.js, via lib/founder.js fundadorReservado) trata a reserva como renovação de fundador: passa
-- por cima do encerramento da oferta (30/11 23h59), das vagas e do desligamento; /api/checkout/config responde
-- `founderReservado` só para o e-mail da própria sessão.
--
-- Criada pelo conector em 30/11/2026; este arquivo é o registro da estrutura (idempotente), SEM dados: o repositório
-- é público e o e-mail reservado fica só no banco. RLS ligado e sem política: só a service role lê e grava.
-- Para reservar outra vaga: insert (email em minúsculas, motivo, valida_ate) pelo conector.

create table if not exists public.endodirect_fundador_reservas (
  email text primary key,
  motivo text not null,
  criado_em timestamptz not null default now(),
  valida_ate timestamptz not null
);
alter table public.endodirect_fundador_reservas enable row level security;
comment on table public.endodirect_fundador_reservas is 'Vaga de Socio-fundador reservada por e-mail (30/11/2026): dentro de valida_ate o checkout cobra o preco de fundador mesmo com a oferta encerrada. Ver lib/founder.js fundadorReservado.';
