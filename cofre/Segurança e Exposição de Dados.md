---
tags: [cofre, seguranca, supabase]
atualizado: 2026-12-28
---

# Segurança e Exposição de Dados


## 🔓 FUNÇÃO DO ROBÔ ABERTA A CONTA COMUM (2026-12-25) — FECHADA EM 28/12

`endodirect_reengajamento_alvos`, que lista os assinantes parados para o e-mail de retorno, é `security definer` e tinha `execute` para `authenticated`: uma conta comum podia chamá-la
pelo PostgREST. Nos registros de 18 a 28/12, só o robô a chamou, duas vezes por dia. `supabase/robo-da-manha.sql` tira o acesso e o deixa só para a chave do servidor.

- **Regra:** função `security definer` que devolve dado de pessoa nasce com `revoke all … from public, anon, authenticated` e `grant execute … to service_role`, no mesmo arquivo.
  O Supabase dá `execute` a `anon` e `authenticated` por padrão, e recriar com assinatura nova volta ao padrão.
- **Como achar:** `has_function_privilege('authenticated', oid, 'execute')` nas funções `prosecdef` do schema `public`, e ler as que devolvem e-mail, nome ou acesso.

## 🔓 12 TABELAS DE BACKUP ABERTAS PELA CHAVE PÚBLICA (2026-12-05) — FECHADAS

O `create table <bkp> as select ...` **não liga RLS**. Toda tabela de backup criada assim fica no schema `public`,
com os grants que o Supabase dá a `anon` e `authenticated` por padrão: qualquer pessoa com a chave pública do app
lia (e escrevia) o conteúdo pelo PostgREST. Eram 12, entre elas `endodirect_support_bkp_20261201` — mensagens de
suporte, que podem trazer nome e e-mail de aluno — e sete backups meus do Mural de 30/11, 04/12 e 05/12.

- **Como achar:** `get_advisors` com `type: security`. O que importa é o lint **`rls_disabled_in_public`**, nível
  ERROR. O lint `rls_enabled_no_policy` (INFO) é o estado CERTO: RLS ligada e sem política = ninguém entra por
  `anon`/`authenticated`, e o serviço (esta sessão, as funções SECURITY DEFINER) passa normalmente.
- **Conserto:** `alter table public.<tabela> enable row level security;` em cada uma. Não quebra nada: nenhuma
  delas é lida pelo código (conferido com grep no repositório) e o papel de serviço ignora RLS.
- **Regra nova:** toda vez que criar uma tabela de backup, ligue a RLS na mesma chamada.
- As 4 tabelas de agosto (`bkp_provas_20260821`, `bkp_diretrizes_20260821` e companhia) estão com RLS desligada
  mas **sem grant** para `anon`/`authenticated` — por isso o advisor não as acusa, e por isso não são expostas.
- Chegou por outra conversa do professor, que viu o alerta do Supabase. Confirmado aqui antes de mexer: o número
  certo é 12 com RLS desligada, não 16 (as outras estavam no lint INFO, que é o estado desejado).

## 📱 CONTA COMPARTILHADA: APARELHOS CADASTRADOS (2026-11-18)

Professor, com print da lista de Estudantes: "Provavelmente fizeram uma assinatura para várias pessoas ao
mesmo tempo compartilharem ... bloquear ao máximo esse tipo de acesso coletivo." A conta do print
(nome de programa de residência) tinha sido criada naquele dia, em degustação, com um único iPhone e uma
sessão: nada de uso coletivo ainda. Mas o limite antigo deixava revezar: 2 aparelhos AO MESMO TEMPO e o
3º derrubava o mais antigo, apagando a linha (sem histórico). Na base, 30 dias: no máximo 6 IPs e 4
navegadores por conta (o normal de quem troca de rede).

Escolha do professor: **"Bloquear e trocar no Perfil"** + **"Painel de contas suspeitas"**
(`supabase/aparelhos-cadastrados.sql`, migration `aparelhos_cadastrados`):
- Até **2 aparelhos cadastrados** por conta. Aparelho novo com as 2 vagas ocupadas **não entra**
  (`endodirect_aparelho_entrar` → 'cheio'): aparece a tela "Sua conta já está em 2 aparelhos" com os
  cadastrados e "Remover e entrar aqui". Também em Perfil > Meus aparelhos.
- **No máximo 2 trocas a cada 30 dias** (linha `#meta` da própria tabela guarda as datas). Vaga parada há
  30 dias volta sozinha. "Sair" não libera a vaga (senão o revezamento voltava).
  Desde 13/12/2026 (v620) o aluno vê quantas trocas restam antes de trocar e, sem trocas, quantos dias faltam
  (`troca_libera_em`/`proxima_troca` de `endodirect_aparelhos_meus`).
- Nada é apagado: removido = `revogado_em/revogado_motivo` (troca, inativo, professor); tentativa barrada =
  `bloqueios/bloqueado_em`. O aluno só LÊ a tabela pela API (antes podia apagar a própria linha).
- **Painel** (Estudantes, no fim): desde 12/12/2026, só quem passa do limite: mais de 3 pedidos de aparelho novo
  no mês (trocas feitas + tentativas por aparelho que ficou barrado e não entrou, `revogado_motivo = 'bloqueado'`),
  ou 3+ prints/gravações, em 30 dias.
  Botões "Liberar trocas" e "Desconectar aparelhos" (`endodirect_aparelhos_admin[_liberar]`); depois deles, a
  conta só volta com tentativa nova (corte em `zerado_em`). Versão vigente: `supabase/aparelhos-so-acima-do-limite.sql`.
  🧨 Antes eram 4+ aparelhos, 2 trocas ou 2 barrados, e isso listava quem segue a regra: toda troca legítima
  começa com um bloqueio (o aparelho novo recebe "cheio" e só entra depois que o aluno remove um antigo).
- Fora do limite: professores e as contas de teste (`endodirect_email_de_teste`: demonstração, vitrine,
  revisão das lojas).
- 🧨 Achado no caminho: o aparelho derrubado fazia `signOut()` **global** (padrão do supabase-js), que
  encerrava também a sessão do OUTRO aparelho do aluno quando o token vencesse. Agora `scope:'local'`.
- Limite honesto: a regra é aplicada pelo app (a tela cobre o conteúdo); o mesmo vale para o limite antigo.
  Somado à marca d'água com nome e e-mail, quem repassa a conta é identificável.
- Testado no banco numa transação desfeita (entrar, cheio, troca, limite, inatividade, painel, liberação,
  isenção, sem login) e em `scripts/test-aparelhos-cadastrados.js` + `test-aparelho-registra-antes.js`.

## 🚨 OS BACKUPS ESTAVAM ABERTOS PARA O MUNDO — E NINGUÉM PRECISARIA HACKEAR (2026-08-18)

Pergunta do professor: *"Dos nossos alunos, tem que saber se alguém está tentando
hackerar/xeretar algo da nossa plataforma? Pra saber se tem algum DEV querendo
copiar a ideia."*

A resposta honesta não foi sobre alunos. **Duas tabelas de backup estavam legíveis
por qualquer visitante**, sem invasão nenhuma:

| tabela | estado | prova |
|---|---|---|
| `endodirect_global_state_backup` | RLS **desligada**, `SELECT` para `anon`, 57 MB | `HTTP 206`, `content-range: 0-0/14` |
| `endodirect_backup_diretriz` | RLS **desligada**, `SELECT` para `anon` | `HTTP 206`, `content-range: 0-0/8` |
| `endodirect_global_state` (viva) | RLS ligada, 4 políticas | `HTTP 200`, **0 registros** ✓ |

A última linha é o **controle**: prova que o método de teste funciona e que a RLS
faz o trabalho onde está ligada. Sem esse controle, um 206 nas duas primeiras não
provaria nada.

⚠️ **A chave `sb_publishable_...` vive no HTML da página** (linha 3443), e isso é
correto — Supabase é desenhado assim. **Quem protege é a RLS.** Onde ela não está,
a chave pública vira chave de leitura: um `GET` devolvia snapshots INTEIROS da
plataforma — 226 capítulos, banco de questões, mural, tudo.

⚠️⚠️ **E eu ajudei a piorar isso no dia anterior:** os snapshots dos três capítulos
que reescrevi em 17/08 foram gravados justamente em `endodirect_backup_diretriz`.
**Criar tabela de apoio sem RLS é criar porta.** Regra nova: *toda* tabela nova em
`public` nasce com `enable row level security` e sem grant para `anon`/
`authenticated` — backup nunca é conteúdo de cliente.

**Conserto:** RLS ligada nas duas + `revoke` em todas as sete tabelas de
backup/estágio. Reconferido de fora com a mesma requisição: `42501` nas quatro
testadas.

## 🐌 O CONSERTO ACHOU UM 500 EM PRODUÇÃO QUE NINGUÉM VIA (2026-08-18)

Ao verificar que o `revoke` não tinha quebrado o app, o controle acusou **HTTP 500
consistente** em `endodirect_public_content` — a RPC que alimenta a **vitrine e o
funil de aquisição**.

- **Não foi o revoke:** o código era `57014` (statement timeout), não `42501`.
- **Medido:** `16.137 ms`, 478.589 buffers. O `anon` tem `statement_timeout=3s` e o
  `authenticated`, 8 s → estourava para **todo mundo**.
- **Por que ninguém via:** o professor está sempre logado, e a rota do assinante é
  outra função (`endodirect_member_content`, medida em 253 ms — saudável).

⚠️ **A primeira hipótese estava errada, e medir salvou.** Suspeitei do
`order by md5(v::text)` sobre 4,7 MB de questões; medi e deu **55 ms**. A causa
real: a versão SQL referenciava `payload->'...'` ~15 vezes e o Postgres
**re-descomprime o jsonb a cada referência**.

**Conserto:** `plpgsql` lendo o payload **uma vez** para variável local.
**16.137 ms → 326 ms (49×)**, buffers 478.589 → 6.890 (69×). Antes de trocar,
provei que a saída é **byte a byte idêntica** — mesmo md5
(`071d77fabfaa79e46e9446e6b110886c`), 11 chaves, 0 divergências.

## 🔍 O QUE A TELEMETRIA REALMENTE DETECTA (medido em 2026-08-18)

**Aparelhos:** 160 registros, 102 contas, **máximo de 2 aparelhos por conta**,
média 1,57, **zero** contas com user-agent de script e zero sem user-agent. Não há
sinal de raspagem nem de senha compartilhada entre os alunos.

**Requisições (24 h):** 1.029 no total — 937 OK, 6 × 401 (rotina de sessão),
6 × 500 (o defeito acima). Nada com cara de sondagem: 27 caminhos distintos, todos
do próprio app.

⭐ **A telemetria PEGA acesso por script — ela me pegou.** As 19 requisições com
user-agent de ferramenta no período eram `curl/8.5.0` da rede *Anthropic, PBC*:
eu, testando a exposição. É a melhor prova de que o sinal funciona.

**O que o Cloudflare já entrega de graça e ninguém estava olhando:**
`request.cf.botManagement.ja3Hash`/`ja4` (assinatura TLS do cliente — um script
não consegue imitar a de um Chrome real), `clientTrustScore`, `asOrganization`
(rede — datacenter × operadora residencial) e país.

⚠️ **O limite honesto da vigilância:** o assinante legítimo recebe **1,86 MB de
conteúdo** numa única chamada, porque o app é assim. Quem quiser copiar o acervo
não precisa raspar — basta assinar, abrir o DevTools e salvar a resposta. **Nenhum
detector resolve isso**; o que protege é direito autoral e o fato de o valor estar
na curadoria contínua, não no arquivo estático.
