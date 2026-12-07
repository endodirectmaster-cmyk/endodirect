#!/usr/bin/env node
/* Ajustes do card do Mural pedidos pelo professor em 07/12/2026, à tarde, revendo os prints:
   altura pareada na linha com tetos no recolhido, tamanhos de letra padronizados, etiqueta do
   veredito numa linha só, primeiro autor na linha da revista e "Mais relevantes" por tipo de estudo. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
let bad = 0;
function ok(nome, cond, extra) {
  if (cond) { console.log('✓ ' + nome); return; }
  bad++; console.log('✗ ' + nome + (extra ? '\n  ' + String(extra).slice(0, 300) : ''));
}

// ── 1. ALTURA PAREADA, COM A SOBRA ENTRE O CONTEÚDO E A CONCLUSÃO ───────────
ok('grade pareia a linha (align-items:stretch)', /\n\.mv-grade\{align-items:stretch\}/.test(html));
ok('card é coluna flex e ocupa a altura da linha',
  /\.mv3-card\{gap:\.6rem;align-self:stretch;display:flex;flex-direction:column\}/.test(html));
ok('conclusão desce para o fim do corpo (a sobra fica acima dela)',
  /\.mv-card\.mv-fechado \.mv3>\.mv3-conc\{margin-top:auto\}/.test(html));
ok('rodapé do card antigo continua embaixo', /\n\.mv-card>\.mv-pe\{margin-top:auto\}/.test(html));

// ── 2. TETOS DO RECOLHIDO (o que passa vai para o card completo) ────────────
const vazio = (t) => '';
const ctx = { esc: (t) => String(t == null ? '' : t) };
ctx.muralTipoEstudo = () => 'revisao';
vm.createContext(ctx);
const corpo = (nome) => {
  const re = new RegExp('function ' + nome + '\\([\\s\\S]*?\\n\\}', 'm');
  const m = html.match(re);
  if (!m) throw new Error('não achei ' + nome);
  return m[0];
};
vm.runInContext(html.match(/var MV_VERED_ESC=\{[\s\S]*?\n\};/)[0], ctx);
['muralChipsHTML', 'muralEscadaHTML', 'muralPraticaNumHTML', 'muralLevarRot', 'muralAutorTx'].forEach((n) => {
  vm.runInContext(corpo(n), ctx);
});
const rodar = (js) => vm.runInContext(js, ctx);

const CHIPS = '[{rotulo:"A",texto:"1"},{rotulo:"B",texto:"2"},{rotulo:"C",texto:"3"},{rotulo:"D",texto:"4"}]';
ok('recolhido: no máximo 3 chips', (rodar('muralChipsHTML(' + CHIPS + ',"",3)').match(/<span/g) || []).length === 3);
ok('card completo: sem teto, os 4 chips', (rodar('muralChipsHTML(' + CHIPS + ')').match(/<span/g) || []).length === 4);

const ESC5 = '[1,2,3,4,5].map(function(i){return {nivel:"N"+i,achado:"achado "+i,veredito:"incerto"};})';
ok('recolhido: escada até 3 degraus', (rodar('muralEscadaHTML(' + ESC5 + ',3)').match(/mv-esc-l/g) || []).length === 3);
{ const resto = rodar('muralEscadaHTML(' + ESC5 + ',0,3)');
  ok('card completo: os degraus 4 e 5, sem repetir os três primeiros',
    (resto.match(/mv-esc-l/g) || []).length === 2 && /N4/.test(resto) && /N5/.test(resto) && !/N1/.test(resto)); }

const LEV4 = '[1,2,3,4].map(function(i){return {rotulo:"R"+i,texto:"t"+i};})';
ok('recolhido: "o que levar" até 3 itens', (rodar('muralPraticaNumHTML(' + LEV4 + ',3)').match(/<li>/g) || []).length === 3);
{ const resto = rodar('muralPraticaNumHTML(' + LEV4 + ',0,3,"X (continuação)")');
  ok('card completo: o 4º item, com o rótulo de continuação',
    (resto.match(/<li>/g) || []).length === 1 && /R4/.test(resto) && /X \(continuação\)/.test(resto) && !/R1/.test(resto)); }
ok('a sobra do recolhido abre no começo do card completo',
  /var sobra=muralEscadaHTML\(c\.escada,0,3\)\+muralPraticaNumHTML\(c\.levar\|\|c\.pratica,0,3,muralLevarRot\(a,c\)\+' \(continuação\)'\)/.test(html)
  && /return '<div class="mv3-mais">'\+\(sobra\?'<div class="mv3-sobra">'\+sobra\+'<\/div>':''\)/.test(html));
ok('título até 3 linhas no recolhido', /\.mv-card h3\{display:-webkit-box;-webkit-line-clamp:3/.test(html));
ok('linha da revista quebra em vez de cortar o nome', /\.mv3-card \.mv-meta\{white-space:normal/.test(html)
  && /\.mv3-card \.mv-meta>span:first-child\{overflow:visible/.test(html));
// 07/12/2026 (2ª revisão): o título não clampa mais — na coluna estreita do painel um título de 4 linhas
// saía cortado com "…", e o professor não aceita reticências. A grade acomoda a altura.
ok('título do card novo sem corte e sem reticências', /\.mv3-card h3\{display:block;height:auto;max-height:none;overflow:visible\}/.test(html));
ok('com um card aberto na grade, o recolhido volta à altura do conteúdo',
  /\.mv-grade:has\(>\.mv-card\.mv-aberto\) \.mv-card\.mv-fechado\{align-self:start\}/.test(html));
ok('card recolhido do v3 estica na linha', /\.mv-card\.mv-fechado:not\(\.mv3-card\)\{align-self:start\}/.test(html));
// 07/12/2026 (v2 do professor): os blocos NÃO crescem mais — espaço fixo de 10px entre eles e a sobra toda
// antes da conclusão. Antes o bloco esticava e descolava o rótulo da sua lista (o buraco do card de revisão).
ok('blocos com espaço fixo; a sobra fica antes da conclusão',
  /\.mv-card\.mv-fechado \.mv3-vis>\*\{flex:0 0 auto\}/.test(html)
  && /\.mv3-vis\{flex:0 0 auto;min-height:0;display:flex;flex-direction:column;gap:10px\}/.test(html)
  && /\.mv-corpo>\.mv3\{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;justify-content:flex-start;gap:10px\}/.test(html)
  && /\.mv-card\.mv-fechado \.mv3>\.mv3-conc\{margin-top:auto\}/.test(html));
// 07/12/2026 (2ª leva): a conclusão é escrita curta e NÃO leva reticências — o teto de 3 linhas vira limite de
// altura, sem -webkit-line-clamp (que acrescenta o "…").
ok('conclusão inteira, sem corte e sem reticências',
  /\.mv-card\.mv-fechado \.mv3-conc-tx\{display:block\}/.test(html)
  && !/mv3-conc-tx\{[^}]*line-clamp/.test(html) && /<span class="mv3-conc-tx">/.test(html))

// ── 3. TAMANHOS DE LETRA ────────────────────────────────────────────────────
ok('título do card 17px', /\.mv-card h3\{margin:0;font-size:17px/.test(html));
ok('corpo 13px (conclusão, escada e itens numerados)',
  /\.mv3-conc\{[^}]*font-size:13px/.test(html) && /\.mv-esc-l>span\{font-size:13px/.test(html) && /\.mv-lev li\{[^}]*font-size:13px/.test(html));
// 07/12/2026 (2ª leva): "número de 22px em white-space: nowrap", em caixa de 84px, encolhendo se for comprido.
ok('números grandes 22px, numa linha, em caixa de 84px',
  /\.mv-gr b\{display:block;font-size:22px[^}]*white-space:nowrap/.test(html)
  && /\.mv-gr>div\{min-height:84px/.test(html) && /\.mv-gr b\.mv-n10\{font-size:15px\}/.test(html));
ok('notas 11px (legenda, nota do forest e da tabela, rótulo do número)',
  /\.mv-leg\{margin:0;font-size:11px/.test(html) && /\.mv-for-n\{font-size:11px/.test(html)
  && /\.mv-tb-n\{[^}]*font-size:11px/.test(html) && /\.mv-gr span\{display:block;font-size:11px/.test(html));
// Professor (07/12/2026), com print do app: "dá para diminuir um pouco a fonte dessas palavras de
// associação, não associado. Ficou muito grande." A etiqueta caiu de 11px para 10px, com a pílula mais
// justa; o título do degrau segue em 13px, então o veredito fica sempre menor que o nome do estudo.
ok('🧨 etiqueta do veredito: 10px, peso 700, sem itálico, numa linha, em pílula',
  /\.mv-esc-t>em\{font-style:normal;font-size:10px;font-weight:700;[^}]*border-radius:999px;[^}]*white-space:nowrap/.test(html));
ok('🧨 a etiqueta do veredito é menor que o título do degrau', (function(){
  var e=(html.match(/\.mv-esc-t>em\{[^}]*font-size:(\d+)px/)||[])[1];
  var b=(html.match(/\.mv-esc-t>b\{font-size:(\d+)px/)||[])[1];
  return e&&b&&Number(e)<Number(b);
})());
ok('🧨 o seletor da etiqueta é .mv-esc-t (filho certo): com .mv-esc-l>em o veredito caía no <em> padrão',
  /\.mv-esc-t>em\{/.test(html) && !/\.mv-esc-l>em\{/.test(html));
ok('título do degrau 13px e peso 700', /\.mv-esc-t>b\{font-size:13px;font-weight:700/.test(html));

// ── 4. PRIMEIRO AUTOR NA LINHA DA REVISTA ───────────────────────────────────
// 07/12/2026 (2ª leva): "Primeiro autor em negrito (sobrenome + iniciais, 'et al.') + revista abreviada + data,
// numa linha só."
ok('cabeçalho: autor em negrito, revista abreviada e data numa linha só',
  /<div class="mv-meta mv-meta1">'\+\(muralAutorTx\(c\)\?'<b>'\+esc\(muralAutorTx\(c\)\)\+'<\/b> · ':''\)\+esc\(muralRevistaTx\(a,c\)\)/.test(html)
  && /\.mv3-card \.mv-meta1\{display:block;white-space:nowrap/.test(html));
ok('"et al" ganha o ponto final', rodar('muralAutorTx({autor:"Wang Y, et al"})') === 'Wang Y, et al.');
ok('autor de um só não vira "et al."', rodar('muralAutorTx({autor:"Wang Y"})') === 'Wang Y');
ok('sem autor, nada aparece', rodar('muralAutorTx({})') === '' && rodar('muralAutorTx(null)') === '');

// ── 5. VOCABULÁRIO E TIPO NOVOS ─────────────────────────────────────────────
// 07/12/2026 (2ª leva): o qualitativo saiu do critério de inclusão do mural (`fora:true`), mas o tipo continua
// no código para o acervo antigo continuar legível enquanto é arquivado.
ok('tipo "Estudo qualitativo" existe, fora do critério de inclusão',
  /qualitativo:\{nome:'Estudo qualitativo',cls:'mvt-azu',f:'rev',nivel:2,humanos:true,fora:true\}/.test(html));
ok('entrevista e grupo focal caem em qualitativo',
  /if\(\/qualitativ\|entrevista\|semiestruturad\|grupo focal\|focus group\|analise tematica\|fenomenolog\|grounded theory\|teoria fundamentada\/\.test\(p\)\)return'qualitativo';/.test(html));
// 07/12/2026 (2ª leva): "Pontos principais" no lugar de "O que levar para a prática", em todo tipo de estudo.
ok('o bloco numerado se chama "Pontos principais"', rodar('muralLevarRot(null,null)') === 'Pontos principais');

// ── 6. "MAIS RELEVANTES": ESTUDO CLÍNICO ANTES DE REVISÃO E DE BANCADA ──────
ok('peso por tipo de estudo na ordenação',
  /var MV_PESO_TIPO=\{ecr:0,metanalise:0,sistematica:0,diretriz:0,observacional:0,qualitativo:0,revisao:1,caso:1,preclinico:2\}/.test(html));
ok('a prioridade soma o peso do tipo à da revista, e Breaking segue em 0',
  /if\(t\.indexOf\('breaking'\)>=0\|\|t\.indexOf\('urgent'\)>=0\)return 0;\n  \/\/ 1 a 9 para o estudo clínico/.test(html)
  && /return 1\+muralPesoTipo\(a\)\*10\+muralJournalRank\(a\)-1;/.test(html));

console.log(bad ? '\n' + bad + ' falha(s): ajustes do card de 07/12 (tarde)' : '\n✓ card do Mural: altura pareada com tetos, letras padronizadas, autor na linha da revista e ordenação por tipo de estudo');
process.exit(bad ? 1 : 0);
