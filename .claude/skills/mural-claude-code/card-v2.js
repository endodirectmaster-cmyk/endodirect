#!/usr/bin/env node
// Card-infográfico do Mural feito pelo CLAUDE CODE (limite semanal), sem a API cobrada à parte (professor, 30/11/2026:
// "nunca utilizar execução de API sendo cobrada à parte"). Usa as MESMAS regras e normalização do gerador do site
// (lib/mural-artigo.js: REGRAS_CARD_V2, normCardV2, temVetada).
//
//   node card-v2.js regras                       → regras e formato do card (leia antes de escrever)
//   node card-v2.js validar <cards.json> <pasta>  → confere cada card; escreve <pasta>/checagem.sql e <pasta>/update.sql
//
// <cards.json> = {"itens":[{"id":"pubmed:123", ...campos do card...}]}. Card incompleto ou com palavra vetada é
// recusado aqui. Os números são conferidos no banco: checagem.sql lista (id, número) que NÃO aparece no texto da página
// nem no card atual daquele artigo (vírgula e ponto decimais tratados como iguais). Só grave quando a checagem voltar
// vazia. update.sql só grava em card ok que ainda não está no formato novo (guarda card->resultado is null).
const fs = require('fs');
const path = require('path');
const m = require(path.join(__dirname, '..', '..', '..', 'lib', 'mural-artigo.js'));

const cmd = process.argv[2];
if (cmd === 'regras') {
  console.log(m.promptCardV2([]).trim());
  process.exit(0);
}
if (cmd !== 'validar') { console.error('uso: card-v2.js regras | validar <cards.json> <pasta>'); process.exit(2); }

const entrada = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const pasta = process.argv[4] || '.';
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const bons = [], ruins = [], nums = [];
for (const it of (entrada && entrada.itens) || []) {
  const id = String((it && it.id) || '').trim();
  if (!/^[a-z]+:[\w.\-/]+$/i.test(id)) { ruins.push([id || '(sem id)', 'id inválido']); continue; }
  const v2 = m.normCardV2(it);
  if (!v2.ok) { ruins.push([id, 'card incompleto (faltou título, objetivo, desfecho, resultado com gráfico/números ou prática)']); continue; }
  delete v2.ok;
  const textos = m.textosDe(v2);
  const vet = textos.find((t) => m.temVetadaCard(t));
  if (vet) { ruins.push([id, 'palavra vetada em: ' + vet.slice(0, 80)]); continue; }
  const vistos = new Set();
  textos.forEach((s) => m.numerosDe(String(s).replace(/\bIC\s?9[05]\s?%/gi, 'IC')).forEach((tok) => {
    const ls = m.leituras(tok);
    if (!ls.length || ls.every((n) => Number.isInteger(n) && n <= 10)) return;
    const t = tok.replace(/\./g, ',');
    if (!vistos.has(t)) { vistos.add(t); nums.push([id, t]); }
  }));
  bons.push([id, v2]);
}
fs.mkdirSync(pasta, { recursive: true });
const checagem = nums.length
  ? 'select v.id, v.num from (values ' + nums.map(([i, n]) => '(' + q(i) + ',' + q(n) + ')').join(',') + ') v(id, num)\n'
    + 'left join endodirect_mural_artigos a on a.source_id = v.id\n'
    + "where a.source_id is null or strpos(translate(coalesce(a.pagina::text,'') || ' ' || coalesce(a.card::text,''), '.', ','), v.num) = 0;\n"
  : "select null as id, null as num where false;\n";
fs.writeFileSync(path.join(pasta, 'checagem.sql'), checagem);
const update = bons.length
  ? 'with v(id, j) as (values ' + bons.map(([i, c]) => '(' + q(i) + ',' + q(JSON.stringify(c)) + '::jsonb)').join(',\n') + ')\n'
    + "update endodirect_mural_artigos a set card = a.card || v.j,\n"
    + "  meta = (coalesce(a.meta, '{}'::jsonb) - 'v2_falhou' - 'v2_andamento') || jsonb_build_object('v2_por', 'claude_code', 'v2_em', (extract(epoch from now()) * 1000)::bigint)\n"
    + "from v where a.source_id = v.id and a.status = 'ok' and a.card->'resultado' is null\nreturning a.source_id;\n"
  : '';
fs.writeFileSync(path.join(pasta, 'update.sql'), update);
console.log(JSON.stringify({ aprovados: bons.length, recusados: ruins.length, numeros_a_conferir: nums.length, recusas: ruins }, null, 1));
