// Regressão: QUESTÃO COM DUAS LETRAS ACEITAS (22/12/2026). Professor, sobre a lista com a TEEM 2021, q. 31, e a TEEM
// 2023, q. 18, em que a SBEM aceitou A e D: "pode aplicar tudo". A questão guarda `answer` (principal) e `aceitas`.
//  - quem marca qualquer uma das aceitas acerta, no Banco, no simulado, na busca e no caderno de erros;
//  - o gabarito aparece como "A ou D" e as duas ficam verdes;
//  - sem `aceitas`, ou se o gabarito for editado para fora dela, vale só `answer`; anulada segue anulada.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(c, m) { if (!c) falhas.push(m); }
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}
const w = new JSDOM('<!doctype html><body><div id="b"></div></body>', { runScripts: 'outside-only' }).window;
w.eval('function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}function revisaBotaoHTML(){return "";}'
  + 'function favStarHTML(){return "";}function qFigHTML(){return "";}function qExpFigHTML(){return "";}function qotdPartes(s){return {caso:s,perg:""};}');
['qLetras', 'qAcerta', 'qGabarito', 'marcaResposta', 'qotdCardHTML'].forEach((n) => w.eval(corpo(n)));
const O = { A: 'a', B: 'b', C: 'c', D: 'd' };
const dupla = { stem: 'x', options: O, answer: 'A', aceitas: ['A', 'D'], explanation: 'c' };
w.dupla = dupla; w.simples = { stem: 'x', options: O, answer: 'A' }; w.editada = { options: O, answer: 'B', aceitas: ['A', 'D'] }; w.anulada = { options: O, answer: '', aceitas: ['A', 'D'] };
const marca = (q, L) => {
  w.document.getElementById('b').innerHTML = 'ABCD'.split('').map((l) => '<div id="qo-gen-0-' + l + '"></div>').join('') + '<div id="qfb-gen-0"></div>';
  const r = w.eval('marcaResposta("' + L + '",' + q + '.answer,"","gen",0,' + q + ')');
  return { r, v: 'ABCD'.split('').filter((l) => w.document.getElementById('qo-gen-0-' + l).classList.contains('correct')).join(''), e: 'ABCD'.split('').filter((l) => w.document.getElementById('qo-gen-0-' + l).classList.contains('wrong')).join(''), t: w.document.getElementById('qfb-gen-0').textContent };
};
let x = marca('dupla', 'D');
ok(x.r.ok === true && x.v === 'AD' && x.e === '' && /Correto/.test(x.t), '🧨 Banco: marcar D conta como acerto e as duas ficam verdes: ' + JSON.stringify(x));
ok(marca('dupla', 'A').r.ok === true, 'Banco: A também acerta');
x = marca('dupla', 'B');
ok(x.r.ok === false && x.v === 'AD' && x.e === 'B' && /Gabarito: A ou D/.test(x.t), 'Banco: errar mostra "A ou D": ' + JSON.stringify(x));
x = marca('simples', 'D');
ok(x.r.ok === false && x.v === 'A' && /Gabarito: A(?! ou)/.test(x.t), 'Banco: questão comum segue com uma letra');
ok(marca('editada', 'D').r.ok === false && marca('editada', 'B').r.ok === true, '🧨 gabarito editado para fora de `aceitas`: vale só o novo');
x = marca('anulada', 'A');
ok(x.r.anulada === true && x.v === '' && /anulada/i.test(x.t), 'anulada continua sem gabarito');
const h = w.eval('qotdCardHTML(dupla,{ok:false,letter:"B"},"t")');
ok((h.match(/qp-opt certa/g) || []).length === 2 && /Resposta correta: A ou D/.test(h), 'caderno de erros: as duas verdes e "A ou D"');
// Nos outros caminhos, a comparação direta com `answer` não pode voltar.
ok(!/sfState\.answers\[i\]===q\.answer|ua===q\.answer/.test(html) && (corpo('sfPlacar') + corpo('submitSF')).split('qAcerta(q,').length === 4, '🧨 simulado: placar, desempenho e revisão usam qAcerta');
ok(/var ok=qAcerta\(it\.q,letter\);/.test(corpo('errAnswer')) && /aceitas:q\.aceitas/.test(corpo('srsAdd')), 'caderno de erros guarda e usa as letras aceitas');
ok(/certas=qLetras\(q\)/.test(corpo('buscaItemHTML')), 'busca marca todas as letras aceitas');
if (falhas.length) { console.error('Duas letras aceitas: ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - ')); process.exit(1); }
console.log('ok: questão com duas letras aceitas (Banco, simulado, busca e caderno de erros)');
