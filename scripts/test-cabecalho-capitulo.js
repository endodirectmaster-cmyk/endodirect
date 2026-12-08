// Topo do capítulo (30/11/2026). Professor: "ficou muito imprensado lá em cima... esse no ar para assinantes e tudo que
// tem escrito depois dele, dá para tirar" e "no aluno deixar nesse mesmo formato também".
// 08/12/2026: o TEMPO DE LEITURA saiu de toda a plataforma — professor: "retira esses valores de
// tantos minutos de leitura [...] não precisa", "retirar tanto do painel do professor como do aluno".
// O que este teste guarda agora é a AUSÊNCIA dele: nem no cartão, nem na linha das abas, nem na
// ficha "Sobre o capítulo", nem no cabeçalho do aluno.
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
ok(!/min de leitura|dirLeituraHTML/.test(adm), 'professor: tempo de leitura fora da linha das abas');
ok(!/linha\('Leitura'/.test(corpo('admRefRailHTML')), 'professor: tempo de leitura fora da ficha "Sobre o capítulo"');
// Aluno: mesmo formato do painel (caminho clicável, número, abas com ícone).
const al = corpo('diretrizesViewHTML');
// 08/12/2026: o caminho virou Áreas › área › aba (o nome do item já é o título logo abaixo).
ok(/<div class="dir-cab"><nav class="adm-crumb dir-crumb"/.test(al) && /data-dir-back>Áreas<\/button>/.test(al) && /data-dir-temaback>'\+esc\(rotuloSubesp\(refSubSel\)\)/.test(al) && /esc\(areaAbaNome\(refAba\)\)/.test(al), 'aluno: caminho Áreas › área › aba, clicável');
ok(/class="adm-seg dir-abas" role="tablist"/.test(al) && /admIco\(f\[2\]\)\+f\[1\]/.test(al), 'aluno: abas no formato do painel do professor, com ícone');
ok(!/📄 Resumo|🃏 Flashcards|🧠 Mapas mentais','|🎬 Videoaulas'\]/.test(al), 'aluno: abas sem emoji');
ok(!/min de leitura|dirLeituraHTML/.test(al), 'aluno: tempo de leitura fora do capítulo e da diretriz');
// O selo da sociedade continua sozinho no cabeçalho do aluno.
ok(/var se=dirSeloHTML\(dirTemaSelo\(refSubSel,refTemaSel,dirIsVisible\)\);/.test(al)
  && /return se\?'<div class="dir-cab-selos">'\+se\+'<\/div>':'';/.test(al), 'aluno: o selo da sociedade fica no cabeçalho');
// Nada de conta de palavras sobrando na plataforma.
ok(!/dirMinLeitura|dirLeituraHTML|RESU_ICO_RELOGIO|min de leitura|dir-leitura/.test(html), '🧨 sobrou resto do tempo de leitura no index.html');
if (bad) { console.log('\n' + bad + ' falha(s) no topo do capítulo'); process.exit(1); }
console.log('topo do capítulo: ok');
