// Diretriz nova: monta a linha da tabela de espera e o SQL que acrescenta o item ao fim de `diretrizes`.
// Uso: node .claude/skills/diretriz-nova-pubmed/grava.js <pasta com final/> <rotulo-sem-acento>
// Sai <pasta>/espera.json (um item, para o envia.js do modo de carga) e <pasta>/gravar.sql (rode INTEIRO, numa chamada).
// O SQL: backup do payload, guarda (tamanho da lista, endereço repetido, sha do texto enviado, janelas do radar) e conferência.
const fs = require('fs'), path = require('path'), cr = require('crypto');
const [pasta, rotulo] = process.argv.slice(2);
if (!pasta || !/^[a-z0-9-]{3,30}$/.test(rotulo || '')) { console.error('uso: grava.js <pasta> <rotulo-sem-acento>'); process.exit(1); }
const le = (n) => fs.readFileSync(path.join(pasta, 'final', n), 'utf8'), js = (n) => JSON.parse(le(n));
const pente = fs.readFileSync(path.join(pasta, 'pente.md'), 'utf8').trim().split('\n').filter(Boolean).pop().replace(/[*_`]/g, '').trim();
if (!/^VEREDITO: PUBLICAR\.?$/.test(pente)) { console.error('pente.md não termina em VEREDITO: PUBLICAR → ' + pente.slice(0, 120)); process.exit(1); }
const m = js('meta.json'), item = {};
for (const k of ['sub', 'tema', 'titulo', 'fonte', 'ano', 'url']) { if (typeof m[k] !== 'string' || (k !== 'titulo' && !m[k])) { console.error('meta.json sem ' + k); process.exit(1); } item[k] = m[k]; }
item.resumo = le('resumo.md').trim(); item.pts = js('pts.json'); item.flashcards = js('flashcards.json'); item.mapa = js('mapa.json'); item.fluxogramas = js('fluxogramas.json');
if (!Array.isArray(item.pts) || !Array.isArray(item.flashcards) || !item.mapa || !Array.isArray(item.mapa.nodes) || !Array.isArray(item.fluxogramas)) { console.error('formato dos arquivos'); process.exit(1); }
const agora = new Date(), lote = ('diretriz-' + agora.toISOString().slice(0, 16).replace(/[-:T]/g, '') + '-' + rotulo).slice(0, 60);
const sha = cr.createHash('sha256').update(Buffer.from(JSON.stringify(item), 'utf8')).digest('hex');
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'", bkp = 'main-antes-diretriz-nova-' + agora.toISOString().slice(0, 10) + '-' + rotulo;
fs.writeFileSync(path.join(pasta, 'espera.json'), JSON.stringify([{ chave: 'item', dado: item }]));
fs.writeFileSync(path.join(pasta, 'gravar.sql'), `-- Diretriz nova: ${m.tema} (${m.fonte}, ${m.ano}). Gerado por grava.js em ${agora.toISOString()}.
insert into public.endodirect_global_state_backup (id, payload, backed_up_at, motivo)
select ${q(bkp)}, g.payload, now(), ${q('Diretriz nova na aba Diretrizes: ' + m.tema + ' (' + m.fonte + ')')} from public.endodirect_global_state g
where g.id = 'main' and exists (select 1 from public.endodirect_carga_espera e where e.lote = ${q(lote)} and e.chave = 'item' and e.sha = ${q(sha)});
with e as materialized (select dado from public.endodirect_carga_espera where lote = ${q(lote)} and chave = 'item' and sha = ${q(sha)} and jsonb_typeof(dado) = 'object'),
g as materialized (select payload->'diretrizes' as d from public.endodirect_global_state where id = 'main' for update),
ok as materialized (select e.dado || jsonb_build_object('at', (extract(epoch from now()) * 1000)::bigint) as novo from e, g
  where not exists (select 1 from jsonb_array_elements(g.d) x where x->>'url' = e.dado->>'url' and coalesce(x->>'privado', 'false') <> 'true')
    and not ((now() at time zone 'utc')::time between '10:20' and '10:50' or (now() at time zone 'utc')::time between '19:50' and '20:20'))
update public.endodirect_global_state s set payload = jsonb_set(s.payload, '{diretrizes}', g.d || jsonb_build_array(ok.novo)) from g, ok where s.id = 'main';
with b as materialized (select payload->'diretrizes' as d, payload - 'diretrizes' as r from public.endodirect_global_state_backup where id = ${q(bkp)} order by backed_up_at desc limit 1),
n as materialized (select payload->'diretrizes' as d, payload - 'diretrizes' as r from public.endodirect_global_state where id = 'main'),
e as materialized (select dado from public.endodirect_carga_espera where lote = ${q(lote)} and chave = 'item')
select jsonb_array_length(b.d) as antes, jsonb_array_length(n.d) as depois, jsonb_typeof(n.d->(-1)) as tipo, (n.d->(-1))->>'tema' as tema, ((n.d->(-1)) - 'at') = e.dado as item_confere,
  (n.d - (-1)) = b.d as anteriores_iguais, n.r = b.r as resto_igual, length((n.d->(-1))->>'resumo') as caracteres, jsonb_array_length((n.d->(-1))->'fluxogramas') as fluxogramas
from b, n, e;
`);
console.log('lote ' + lote + '\nitem ' + m.tema + ' | ' + item.resumo.length + ' caracteres, ' + item.pts.length + ' pontos, ' + item.flashcards.length + ' cartões, ' + item.fluxogramas.length + ' fluxogramas\nSQL ' + path.join(pasta, 'gravar.sql'));
