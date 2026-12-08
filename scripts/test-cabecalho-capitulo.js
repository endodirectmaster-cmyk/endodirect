// Topo do capítulo (30/11/2026). Professor: "ficou muito imprensado lá em cima... esse no ar para assinantes e tudo que
// tem escrito depois dele, dá para tirar", "no aluno deixar nesse mesmo formato também" e "em todos os resumos dos
// capítulos e nas diretrizes, o tempo de leitura".
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } };
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); } }
  return '';
}
// Professor: o topo tem só caminho e título; selo e fonte foram para a ficha.
const adm = corpo('admRefSecHTML');
ok(adm && !/class="adm-ref-sub"/.test(adm) && !/adm-chip-gold">No ar para assinantes/.test(adm) && !/capCab\.meta/.test(adm), '🧨 o selo "No ar para assinantes" e a linha da fonte voltaram ao topo do capítulo');
ok(/dirLeituraHTML\(dirMinLeitura\(list\.map/.test(adm), 'professor: tempo de leitura na linha das abas');
ok(/linha\('Leitura'/.test(corpo('admRefRailHTML')), 'professor: tempo de leitura também na ficha "Sobre o capítulo"');
// Aluno: mesmo formato (caminho clicável, número, abas com ícone) e tempo de leitura.
const al = corpo('diretrizesViewHTML');
// 08/12/2026: o caminho virou Áreas › área › aba (o nome do item já é o título logo abaixo).
ok(/<div class="dir-cab"><nav class="adm-crumb dir-crumb"/.test(al) && /data-dir-back>Áreas<\/button>/.test(al) && /data-dir-temaback>'\+esc\(rotuloSubesp\(refSubSel\)\)/.test(al) && /esc\(areaAbaNome\(refAba\)\)/.test(al), 'aluno: caminho Áreas › área › aba, clicável');
ok(/class="adm-seg dir-abas" role="tablist"/.test(al) && /admIco\(f\[2\]\)\+f\[1\]/.test(al), 'aluno: abas no formato do painel do professor, com ícone');
ok(!/📄 Resumo|🃏 Flashcards|🧠 Mapas mentais','|🎬 Videoaulas'\]/.test(al), 'aluno: abas sem emoji');
ok(/dirLeituraHTML\(dirMinLeitura\(list\.map/.test(al), 'aluno: tempo de leitura em capítulo e diretriz');
// Conta do tempo de leitura
const f = corpo('dirMinLeitura');
const conta = new Function('buscaPlano', 'resuInfoCache', f + '; return dirMinLeitura;')((t) => t.replace(/[#*]/g, ' ').trim(), {});
ok(conta([{ resumo: 'palavra '.repeat(1000) }]) === 5, '1.000 palavras = 5 min: ' + conta([{ resumo: 'palavra '.repeat(1000) }]));
ok(conta([{ resumo: 'curto' }]) === 1, 'texto curto: 1 min, nunca 0');
ok(conta([{ resumo: '' }]) === 0 && conta([]) === 0, 'sem texto: sem tempo de leitura');
ok(conta([{ resumo: 'a '.repeat(300) }, { resumo: 'b '.repeat(300) }]) === 3, 'tema com 2 itens soma os dois');
if (bad) { console.log('\n' + bad + ' falha(s) no topo do capítulo'); process.exit(1); }
console.log('topo do capítulo: ok');
