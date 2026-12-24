#!/usr/bin/env node
// Figura original do artigo de acesso aberto, para o slide 3 do card do Mural (professor, 14/12/2026:
// "você não consegue deixar nos resultados a principal figura original do artigo?").
//
// Uso:  node figura.js listar PMC13852985 [PMC... ...] > figuras.json
//       node figura.js sql escolhas.json > gravar.sql
//         escolhas.json = [{"sid":"pubmed:…","img":"https://cdn.ncbi.nlm.nih.gov/pmc/blobs/…","credito":"Figura 1 do artigo · Autor X, et al. Revista. 2026 · CC BY 4.0"}]
//
// Para cada PMCID: a licença (só CC BY e CC0 entram, a mesma regra de parseLicense em lib/fulltext.js: NC proíbe uso
// comercial e a plataforma é paga; ND e SA também ficam de fora; sem licença, NÃO entra), as figuras (rótulo, legenda
// em inglês) e o endereço de cada imagem no servidor do PubMed Central (cdn.ncbi.nlm.nih.gov), que é de onde o aluno
// a carrega.
// Quem escolhe a figura principal é a rotina (ver SKILL.md, etapa da figura): esta ferramenta só lista.
//
// Fontes: o XML do artigo pelo E-utilities (eutils.ncbi.nlm.nih.gov) e a página do artigo no PMC
// (pmc.ncbi.nlm.nih.gov), que traz o endereço final de cada imagem. Nada é gravado aqui.
'use strict';
const { execFileSync } = require('child_process');

function baixa(url) {
  // curl respeita o proxy da sessão (HTTPS_PROXY) e o certificado do ambiente; o fetch do Node não.
  return execFileSync('curl', ['-sL', '--max-time', '45', '-A', 'Mozilla/5.0 (Endodirect Mural)', url], { maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
}
// O NCBI limita pedidos seguidos (sem chave: 3 por segundo; a página do PMC corta antes disso): pausa entre os
// pedidos e uma nova tentativa quando a resposta vem vazia.
const pausa = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function baixaCom(url, ok) {
  for (let t = 0; t < 3; t++) { pausa(t ? 4000 * t : 1200); const r = baixa(url); if (ok(r)) return r; }
  return '';
}
const limpa = (t) => String(t || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function licencaDe(xml) {
  const lic = (xml.match(/<license\b[\s\S]*?<\/license>/) || [''])[0];
  const url = (lic.match(/creativecommons\.org\/(?:licenses\/([a-z-]+)\/[\d.]+|publicdomain\/zero\/[\d.]+)/i) || []);
  if (url[0] && /publicdomain\/zero/i.test(url[0])) return { tipo: 'CC0', url: 'https://' + url[0] };
  if (url[1]) return { tipo: 'CC ' + url[1].toUpperCase(), url: 'https://' + url[0] };
  const tipoAttr = (xml.match(/license-type="([^"]+)"/) || [])[1] || '';
  if (/^cc[- ]?by/i.test(tipoAttr)) return { tipo: tipoAttr.toUpperCase().replace(/-/g, ' '), url: '' };
  return { tipo: '', url: '', texto: limpa(lic).slice(0, 200) };
}

const podeReproduzir = (tipo) => tipo === 'CC BY' || tipo === 'CC0';

function listar(pmcid) {
  const num = String(pmcid).replace(/^PMC/i, '');
  const out = { pmcid: 'PMC' + num, licenca: null, pode: false, figuras: [], erro: '' };
  try {
    const xml = baixaCom('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=' + num, (r) => /<article\b/.test(r));
    if (!/<article\b/.test(xml)) { out.erro = 'XML sem artigo'; return out; }
    out.licenca = licencaDe(xml);
    // Comparação exata, nunca por prefixo: "CC BY-NC" e "CC BY-ND" também começam com "CC BY" (corrigido em 24/12/2026).
    out.pode = podeReproduzir(out.licenca.tipo);
    const autor = limpa((xml.match(/<contrib contrib-type="author"[\s\S]*?<surname>([\s\S]*?)<\/surname>/) || [])[1] || '');
    const revista = limpa((xml.match(/<journal-id journal-id-type="iso-abbrev">([\s\S]*?)<\/journal-id>/) || xml.match(/<journal-title>([\s\S]*?)<\/journal-title>/) || [])[1] || '');
    const ano = limpa((xml.match(/<pub-date[^>]*>[\s\S]*?<year>(\d{4})<\/year>/) || [])[1] || '');
    out.citacao = { autor, revista, ano };
    const figs = [];
    xml.replace(/<fig\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/fig>/g, (_, id, corpo) => {
      const rot = limpa((corpo.match(/<label>([\s\S]*?)<\/label>/) || [])[1] || '');
      const leg = limpa((corpo.match(/<caption>([\s\S]*?)<\/caption>/) || [])[1] || '');
      const href = (corpo.match(/xlink:href="([^"]+)"/) || [])[1] || '';
      figs.push({ id, rotulo: rot, legenda: leg.slice(0, 600), arquivo: href, url: '' });
      return '';
    });
    if (figs.length) {
      const html = baixaCom('https://pmc.ncbi.nlm.nih.gov/articles/PMC' + num + '/', (r) => /cdn\.ncbi\.nlm\.nih\.gov\/pmc\/blobs\//.test(r));
      const urls = html.match(/https:\/\/cdn\.ncbi\.nlm\.nih\.gov\/pmc\/blobs\/[^"'\s)]+/g) || [];
      figs.forEach((f) => {
        const base = f.arquivo.replace(/\.[a-z0-9]+$/i, '');
        f.url = urls.find((u) => base && u.indexOf(base) >= 0) || '';
      });
    }
    out.figuras = figs;
  } catch (e) { out.erro = String((e && e.message) || e).slice(0, 200); }
  return out;
}

// Grava `img` e `img_credito` no item do radar (o card lê dali). Uma transação: payload travado (FOR UPDATE), backup
// do item em endodirect_tarefa_cc_bkp (etapa mural_figura), só em item de acesso aberto (`oa` true) e ainda sem figura;
// recusa nas janelas do radar. A conferência compara o md5 dos dois campos gravados.
function sqlGravar(escolhas) {
  const P = require('./ponte');
  const l = (escolhas || []).filter((x) => x && /^pubmed:|^journalrss:/.test(x.sid || '') && /^https:\/\/cdn\.ncbi\.nlm\.nih\.gov\/pmc\/blobs\//.test(x.img || '') && /CC/.test(x.credito || ''))
    .map((x) => ({ sid: x.sid, patch: { img: x.img, img_credito: String(x.credito).trim() } }));
  if (!l.length) return '-- nenhuma figura para gravar\n';
  if (JSON.stringify(l).indexOf('$fig_cc$') >= 0) throw new Error('o texto contém a etiqueta $fig_cc$');
  const conf = l.map((x) => '(' + [P.q(x.sid), P.q(P.md5(P.jsonbTexto(x.patch)))].join(', ') + ')');
  return `-- Mural: figura original de ${l.length} artigo(s) de acesso aberto (figura.js, ${new Date().toISOString()}).
do $fig_cc$
declare p jsonb; pos int; n int := 0; r record;
begin
  if ${P.JANELA_RADAR_SQL} then
    raise exception 'janela do radar (10:20-10:50 e 19:50-20:20 UTC): rode de novo fora dela';
  end if;
  select payload into p from public.endodirect_global_state where id = 'main' for update;
  for r in select * from jsonb_to_recordset(${P.jbLinhas(l)}) as x(sid text, patch jsonb) loop
    pos := null;
    select (e.i - 1)::int into pos from jsonb_array_elements(p->'radar_avisos') with ordinality e(v, i)
      where e.v->>'sourceId' = r.sid and e.v->>'oa' = 'true' and coalesce(e.v->>'img', '') = '' limit 1;
    continue when pos is null;
    insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
      values ('mural_figura', r.sid, p->'radar_avisos'->pos, md5((p->'radar_avisos'->pos)::text), 'antes da figura original (slide 3 do card)');
    p := jsonb_set(p, array['radar_avisos', pos::text], (p->'radar_avisos'->pos) || r.patch);
    n := n + 1;
  end loop;
  if n > 0 then
    update public.endodirect_global_state set payload = p where id = 'main';
  end if;
end $fig_cc$;
select v.sid, md5(jsonb_build_object('img', x->'img', 'img_credito', x->'img_credito')::text) = v.md5 as confere
from (values ${conf.join(',\n  ')}) v(sid, md5)
left join lateral (select x from public.endodirect_global_state g, jsonb_array_elements(g.payload->'radar_avisos') x
                   where g.id = 'main' and x->>'sourceId' = v.sid limit 1) y on true;
`;
}

module.exports = { listar, sqlGravar, licencaDe, podeReproduzir };

if (require.main === module) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'listar' && args.length) console.log(JSON.stringify(args.map(listar), null, 1));
  else if (cmd === 'sql' && args[0]) console.log(sqlGravar(JSON.parse(require('fs').readFileSync(args[0], 'utf8'))));
  else { console.error('uso: node figura.js listar PMC123 [PMC456 ...] | sql escolhas.json'); process.exit(2); }
}
