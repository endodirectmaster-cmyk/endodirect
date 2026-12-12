#!/usr/bin/env node
// Breaking News oficial da checagem de notícias: o push sai NA HORA (12/12/2026).
//
// Professor, 11/12/2026, depois de não receber o push da aprovação do orforglipron pela FDA: "Deve sair
// concomitantemente a hora que for publicado no mural". A notícia gravada pela checagem levava `pushPendente` e só
// notificava na rodada SEGUINTE do radar (07h30 ou 17h): gravada às 17h50, esperava até as 07h30 do outro dia.
//
// Agora ela usa o caminho da Breaking News do professor (RPC + rota pública idempotente). O teste trava:
//   1. a RPC versionada aponta também o radar_avisos com `pushPendente`, com as regras do push automático do radar
//      (uma por dia no dia de Brasília, só a mais recente, até 7 dias);
//   2. a reserva tira o `pushPendente` e grava o `pushAutoAt` no item (sem isso, a rodada do radar repetia o push);
//   3. a rotina de notícias manda chamar a rota logo depois de gravar, em vez de esperar o radar.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const ler = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

const sql = ler('supabase/push-breaking-radar-na-hora.sql');
const pend = sql.slice(sql.indexOf('function public.endodirect_breaking_pendentes'), sql.indexOf('function public.endodirect_breaking_reservar'));
const res = sql.slice(sql.indexOf('function public.endodirect_breaking_reservar'));

// 1. A RPC aponta o radar, com as regras do push automático.
assert.ok(/adm_avisos/.test(pend), 'a Breaking News do professor (adm_avisos) continua na lista');
assert.ok(/radar_avisos/.test(pend) && /v->>'pushPendente' = 'true'/.test(pend), 'o radar_avisos com pushPendente entra na lista');
assert.ok(/v->>'breaking' = 'true'/.test(pend), 'só Breaking News do radar, nunca Comunicado');
assert.ok(/America\/Sao_Paulo/.test(pend) && /pushAutoAt/.test(pend) && /not ja_hoje\.sim/.test(pend),
  'teto de um push automático por dia, no dia civil de Brasília');
assert.ok(/limit 1/.test(pend) && /order by \(v->>'at'\)::numeric desc/.test(pend), 'só a notícia mais recente do radar por chamada');
assert.ok(/7 \* 86400000/.test(pend), 'notícia com mais de 7 dias não notifica');
assert.ok(/endodirect_push_breaking p where p\.chave/.test(pend), 'o que já foi notificado não volta');

// 2. A reserva marca o item do radar.
assert.ok(/on conflict \(chave\) do nothing/.test(res), 'a reserva continua atômica (uma notificação por notícia)');
assert.ok(/- 'pushPendente'/.test(res), 'a reserva tira o pushPendente do item do radar');
assert.ok(/jsonb_build_object\('pushAutoAt', agora\)/.test(res), 'a reserva grava o pushAutoAt (o teto diário do radar enxerga)');
assert.ok(/if n = 1 then/.test(res), 'só quem reservou primeiro marca o item');

// Permissões: as RPCs continuam só para a service role (a rota é pública, a função não).
for (const f of ['endodirect_breaking_pendentes()', 'endodirect_breaking_reservar(text, text)']) {
  assert.ok(sql.indexOf('revoke all on function public.' + f + ' from public, anon, authenticated') >= 0, 'revoke de ' + f);
  assert.ok(sql.indexOf('grant execute on function public.' + f + ' to service_role') >= 0, 'grant de ' + f);
}

// 3. A rotina de notícias chama a rota logo depois de gravar.
const skill = ler('.claude/skills/mural-claude-code/SKILL.md');
assert.ok(/api\/publico\?rota=push-breaking/.test(skill), 'a skill manda chamar a rota do push depois do gravar.sql');
assert.ok(/O push sai NA HORA/.test(skill), 'a skill diz que o push sai na hora');
assert.ok(!/push na próxima rodada do radar/.test(skill), 'a skill não manda mais esperar a rodada do radar');
const noticias = ler('.claude/skills/mural-claude-code/noticias.js');
assert.ok(/rota=push-breaking/.test(noticias), 'o validar das notícias lembra de chamar a rota');

// A rota segue pública e idempotente, e chama o mesmo caminho do professor.
const publico = ler('api/publico.js');
assert.ok(/rota === 'push-breaking'/.test(publico) && /pushBreakingDoProfessor/.test(publico), 'a rota pública continua de pé');

console.log('ok: Breaking News da checagem de notícias notifica na hora (RPC, reserva e rotina)');
