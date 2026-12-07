#!/usr/bin/env node
// LEITOR DE JARGÃO DOS CARDS DO MURAL — roda em TODO texto de card antes de gravar no banco.
//
// ⚠️ POR QUE EXISTE (07/12/2026). O professor, revendo os cards já publicados: *"ainda há jargão de IA nos
// cards [...] Antes de publicar, rodar uma checagem automática dos termos vetados em todo texto gerado e
// reescrever o que aparecer."* O `temVetadaCard` de lib/mural-artigo.js já barra o card que a IA escreve;
// este script é o mesmo filtro aplicado ao texto que a gente escreve à mão (correção de card já publicado),
// e diz EM QUE CAMPO está a palavra, que o barrador não diz.
//
// Uso:  node scripts/checa-card-mural.js <arquivo.json>...
//       O arquivo pode ser um card, uma lista de cards ou um objeto {source_id: card}.
// Sai com código 1 se achar termo vetado.
'use strict';
const fs = require('fs');
const path = require('path');
const { temVetadaCard } = require(path.join(__dirname, '..', 'lib', 'mural-artigo.js'));
const { MARCAS } = require(path.join(__dirname, 'checa-jargao.js'));

// Campos que NÃO são texto do card (id, classe, cor, tipo): o filtro não vale para eles.
const IGNORAR = new Set(['id', 'sid', 'source_id', 'tipo_estudo', 'resultado_tipo', 'metanalise_base', 'certeza',
  'veredito', 'icone', 'cls', 'nota_tipo', 'destaque', 'valor', 'peso', 'ic', 'tipo', 'revista_abrev', 'autor']);

function textos(o, prefixo, acc) {
  const a = acc || [];
  if (o == null) return a;
  if (typeof o === 'string') { if (o.trim()) a.push([prefixo, o]); return a; }
  if (Array.isArray(o)) { o.forEach((x, i) => textos(x, prefixo + '[' + i + ']', a)); return a; }
  if (typeof o === 'object') { Object.keys(o).forEach((k) => { if (!IGNORAR.has(k)) textos(o[k], prefixo ? prefixo + '.' + k : k, a); }); }
  return a;
}

function achados(card, nome) {
  const out = [];
  textos(card, '', []).forEach(([campo, txt]) => {
    if (temVetadaCard(txt)) out.push({ nome, campo, txt, motivo: 'termo vetado pelo professor' });
    MARCAS.forEach(([re, motivo]) => { const m = re.exec(txt); if (m) out.push({ nome, campo, txt: m[0], motivo }); });
  });
  return out;
}

function cards(j) {
  if (Array.isArray(j)) return j.map((c, i) => [String(i), c]);
  if (j && typeof j === 'object' && !j.titulo_card && Object.values(j).every((v) => v && typeof v === 'object')) return Object.entries(j);
  return [['card', j]];
}

module.exports = { achados, cards };

if (require.main === module) {
  const arqs = process.argv.slice(2);
  if (!arqs.length) { console.error('uso: node scripts/checa-card-mural.js <arquivo.json>...'); process.exit(2); }
  let todos = [];
  arqs.forEach((f) => {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    cards(j).forEach(([nome, c]) => { todos = todos.concat(achados(c, path.basename(f) + ':' + nome)); });
  });
  if (!todos.length) { console.log('✓ nenhum termo vetado (' + arqs.join(', ') + ')'); process.exit(0); }
  console.error('✗ ' + todos.length + ' ocorrência(s):');
  todos.forEach((a) => console.error('  ' + a.nome + '  ' + a.campo + '  ' + JSON.stringify(a.txt.slice(0, 90)) + '  — ' + a.motivo));
  process.exit(1);
}
