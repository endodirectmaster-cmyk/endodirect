// Regressão: o mesmo artigo já ocultado (ou já no Mural) volta pela revista dias depois e é tratado como novo (25/12/2026).
//
// A dedup do servidor compara o título com o que está em radar_avisos. O artigo OCULTADO sai de lá, e a outra versão dele
// (a do RSS da revista, dias depois da do PubMed) entrava como nova: em 25/12 duas só foram pegas pelo revisor. A lista de
// pendentes agora traz o "gemeo", e a ferramenta o manda ao radar_hidden sem escrever resumo. Exceção: o primeiro ocultado
// pela classificação automática do desenho (em 23/12 uma coorte do UK Biobank saiu como "caso-controle") só vira aviso.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const radar = require(path.join(RAIZ, '.claude', 'skills', 'mural-claude-code', 'radar.js'));

const falhas = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); };

(async () => {
  // 1. A consulta olha o Mural E os ocultados, deixa de fora o semAbstract e não mexe em comunicado de sociedade.
  const sql = radar.sqlPendentes(60);
  ok(/endodirect_tarefa_cc_bkp where etapa = 'radar_oculto'/.test(sql), '🧨 a consulta não procura o artigo entre os ocultados');
  ok(/not like '%semAbstract%'/.test(sql), '⚠️ gêmeo ocultado por falta de resumo contaria: a versão com resumo sumiria');
  ok(/length\(s\.t\) >= 25/.test(sql) && /not like 'society:%'/.test(sql), '⚠️ título curto ou comunicado viraria "repetido"');
  ok((sql.match(/payload->'radar_avisos'/g) || []).length === 1, '⚠️ a consulta lê o acervo inteiro mais de uma vez');
  ok(!/delete/i.test(sql), '⚠️ o conector recusa SQL com a palavra "delete"');

  // 2. ler: o gêmeo vai para "ocultar pela regra", sem ir à rede e sem entrar no lote de escrita.
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'gemeo-'));
  const rede = global.fetch; let idas = 0;
  global.fetch = async () => { idas++; throw new Error('sem rede no teste'); };
  try {
    const r = await radar.ler([{ sourceId: 'journalrss:Metabolism:https://www.sciencedirect.com/science/article/pii/S1', titulo: 'Metabolic plasticity as a driver of tumour heterogeneity', link: 'https://www.sciencedirect.com/science/article/pii/S1',
      resumo: 'x'.repeat(300), gemeo: { sid: 'pubmed:43228094', motivo: 'regra do professor (30/11): outra área (decisão do Claude Code)' } }], pasta);
    ok(r.itens === 0 && r.ocultar_pela_regra.length === 1 && /duplicado/.test(r.ocultar_pela_regra[0]), '🧨 o artigo repetido entrou no lote de escrita: ' + JSON.stringify(r));
    ok(idas === 0, '⚠️ a ferramenta foi à rede buscar o resumo de um artigo repetido');
    // 3. validar: vai ao radar_hidden com o motivo certo (não "regra do professor").
    const v = await radar.validar(pasta);
    ok(v.resumos === 0 && v.ocultar.length === 1 && /artigo repetido: mesmo artigo que pubmed:43228094/.test(v.ocultar_motivo[0]), '🧨 o repetido não foi ao radar_hidden com o motivo: ' + JSON.stringify(v));
  } finally { global.fetch = rede; fs.rmSync(pasta, { recursive: true, force: true }); }

  // 4. Quem escreve também pode responder "duplicado" (título diferente para o mesmo estudo), mas não em comunicado.
  const artigo = { id: 'pubmed:1', tipo: 'pubmed', titulo: 'Tirzepatide versus semaglutide in obesity', abstract: 'y'.repeat(300) };
  const m = await radar.montar(artigo, { ocultar: 'duplicado' });
  ok(m.ocultar === true && /artigo repetido/.test(m.motivo), '🧨 a ferramenta recusou "ocultar":"duplicado": ' + JSON.stringify(m));
  const s = await radar.montar({ id: 'society:SBD:1', tipo: 'society', titulo: 'Nota técnica', abstract: 'z' }, { ocultar: 'duplicado' });
  ok(!!s.recusa, '⚠️ comunicado de sociedade aceitou "duplicado"');
  // 5. Gêmeo ocultado pela classificação automática: entra no lote, com o aviso para quem escreve.
  ok(radar.gemeoDecide({ sid: 'pubmed:1', motivo: 'já está no Mural' }) && radar.gemeoDecide({ sid: 'pubmed:1', motivo: 'regra do professor (30/11): carta (tipo de publicação: Letter)' }), '🧨 repetido de verdade deixou de decidir');
  ok(!radar.gemeoDecide({ sid: 'pubmed:43223394', motivo: 'regra do professor (30/11): observacional (critério de inclusão (07/12/2026): observacional)' }) && !radar.gemeoDecide(null), '🧨 a coorte classificada errado derrubaria a versão certa');
  const p2 = fs.mkdtempSync(path.join(os.tmpdir(), 'gemeo-')); const rede2 = global.fetch;
  global.fetch = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '' });
  try {
    const r2 = await radar.ler([{ sourceId: 'journalrss:Metabolism:https://www.sciencedirect.com/science/article/pii/S2', titulo: 'Joint risk factor control and metabolomic profiles in type 2 diabetes', fonte: 'Metabolism', link: 'https://www.sciencedirect.com/science/article/pii/S2',
      resumo: 'Cohort of 22,959 participants. '.repeat(12), gemeo: { sid: 'pubmed:43223394', motivo: 'regra do professor (30/11): observacional (critério de inclusão (07/12/2026): observacional)' } }], p2);
    const lote = fs.readFileSync(path.join(p2, 'lote.md'), 'utf8');
    ok(r2.itens === 1 && /⚠️ O mesmo artigo já foi ocultado: pubmed:43223394/.test(lote), '🧨 o aviso do gêmeo não chegou a quem escreve: ' + JSON.stringify(r2));
  } finally { global.fetch = rede2; fs.rmSync(p2, { recursive: true, force: true }); }
  // 6. Sem gêmeo, nada muda.
  const n = await radar.montar(Object.assign({}, artigo, { regra: { categoria: 'carta', por: 'título' } }), null);
  ok(n.ocultar === true && /regra do professor \(30\/11\): carta/.test(n.motivo), '⚠️ o motivo das outras regras mudou: ' + JSON.stringify(n));

  // 7. Página do Mural: o artigo da revista sem resumo publicado, com gêmeo já no Mural, também sai como "duplicado" (26/12/2026: o RSS
  // colou o subtítulo no título da metanálise MATCH, o gêmeo não foi achado e ela voltava a cada 3 dias).
  const artigoJs = require(path.join(RAIZ, '.claude', 'skills', 'mural-claude-code', 'artigo.js'));
  const p3 = fs.mkdtempSync(path.join(os.tmpdir(), 'gemeo-'));
  try {
    const item = { source_id: 'journalrss:EJE:https://academic.oup.com/x', titulo: 'Adrenalectomy versus medical therapy: a meta-analysisMATCH Study' };
    fs.writeFileSync(path.join(p3, 'a.fonte.json'), JSON.stringify({ item, fonte: null, motivo: 'sem_resumo' }));
    const antes = await artigoJs.validar(p3);
    ok(antes.falhas.length === 1 && antes.ocultar.length === 0, '⚠️ sem resposta, o artigo sem resumo deixou de contar como falha: ' + JSON.stringify(antes));
    fs.writeFileSync(path.join(p3, 'a.resposta.json'), JSON.stringify({ ocultar: 'duplicado' }));
    const depois = await artigoJs.validar(p3);
    ok(depois.ocultar.length === 1 && /artigo repetido/.test(depois.ocultar[0]) && depois.falhas.length === 0 && depois.recusas.length === 0, '🧨 a página do Mural não aceitou "duplicado" no artigo sem texto: ' + JSON.stringify(depois));
  } finally { fs.rmSync(p3, { recursive: true, force: true }); }

  if (falhas.length) { console.error('✗ radar: artigo repetido'); falhas.forEach((f) => console.error('  - ' + f)); process.exit(1); }
  console.log('✓ radar: o mesmo artigo, já no Mural ou já ocultado, não volta pela revista nem pelo PubMed');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
