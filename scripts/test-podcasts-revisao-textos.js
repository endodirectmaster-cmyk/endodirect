#!/usr/bin/env node
// PROPOSTAS 11, 12 E 17 DA REVISÃO DE FORMATAÇÃO (professor, 17/11/2026: "Eu acato as sugestões ... Concordo com tudo").
// 🧨 Os modos de quebrar isto em silêncio:
//  - Podcasts voltarem a ocupar ~1 tela por episódio no celular (texto recuado atrás do ícone, descrição inteira);
//  - o "Ler mais" aparecer em descrição curta, ou ser ligado a cada desenho (abriria e fecharia no mesmo toque);
//  - "intervalo 0d · EF 2.5" e "Devido" voltarem à Revisão ou ao Caderno de erros;
//  - "questão(ões)" e números sem milhar voltarem ao Banco; "79 NOVOS" repetindo "79 cards".
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
function corpo(nome) {
  const ini = html.indexOf('\nfunction ' + nome + '(');
  if (ini < 0) { ok('achei function ' + nome, false); return ''; }
  return html.slice(ini + 1, html.indexOf('\n}', ini) + 2);
}
// 11. Podcasts
const pod = corpo('renderPodcasts');
// Cards lado a lado (30/11/2026, proposta A aprovada): topo (número, área, data), título, descrição em 3 linhas,
// player e o pé com Referências e "Marcar como ouvido".
const cardH = corpo('podCardHTML');
ok('🧨 card: topo, título, descrição, player e pé, nessa ordem', /<article class="pod-card/.test(cardH) && cardH.indexOf('class="pod-meta"') < cardH.indexOf('class="pod-nome"') && cardH.indexOf('class="pod-nome"') < cardH.indexOf('class="pod-desc"') && cardH.indexOf('class="pod-desc"') < cardH.indexOf('podPlayerHTML(p)') && cardH.indexOf('podPlayerHTML(p)') < cardH.indexOf('class="pod-pe"'));
ok('🧨 "Ler mais" escondido quando a descrição cabe nas 3 linhas', /d\.clientHeight>0&&d\.scrollHeight<=d\.clientHeight\+2\)b\.hidden=true;/.test(corpo('podMaisAjusta')) && /podMaisAjusta\(el\);/.test(pod) && /-webkit-line-clamp:3/.test(html));
ok('🧨 "Ler mais" ligado uma vez só (aluno e professor)', /if\(podMaisLigado\)return;podMaisLigado=true;\s*document\.addEventListener\('click'/.test(corpo('podMaisLigar')) && /podMaisLigar\(\);/.test(pod));
const cssPod = (html.match(/\/\* PODCASTS COMPACTOS[\s\S]*?\n@media \(max-width:820px\)\{([\s\S]*?)\n\}/) || ['', ''])[1];
ok('no computador, o texto segue recuado ao lado do ícone (desenho de antes)', /\n\.pod-corpo\{margin-left:calc\(46px \+ \.8rem\)\}/.test(html) && /\n\.pod-mais\{display:none\}/.test(html));
ok('🧨 no celular: texto na largura toda, descrição longa recolhida, sem "Siga/Acesse"', /\.pod-corpo\{margin-left:0;/.test(cssPod) && /\.pod-longo:not\(\.pod-aberto\) \.pod-texto \.pod-desc\{max-height:4\.7em;overflow:hidden/.test(cssPod) && /\.pod-card \.pod-links\{display:none\}/.test(cssPod) && /\.pod-mais\{display:inline-flex/.test(cssPod));
// 12. Revisão e Caderno de erros
const c = { Date, Math, Number, srInit: () => {} };
vm.createContext(c);
vm.runInContext(corpo('srIsDue') + corpo('srQuandoHTML'), c);
const agora = Date.now();
ok('vencido: "Revisar hoje"', /Revisar hoje/.test(vm.runInContext('srQuandoHTML({due:' + (agora - 1000) + '})', c)));
ok('daqui a 1 dia: "Próxima revisão em 1 dia"', /Próxima revisão em 1 dia</.test(vm.runInContext('srQuandoHTML({due:' + (agora + 5 * 3600000) + '})', c)));
ok('daqui a 3 dias: "Próxima revisão em 3 dias"', /Próxima revisão em 3 dias</.test(vm.runInContext('srQuandoHTML({due:' + (agora + 2.5 * 86400000) + '})', c)));
const sr = corpo('renderSR'), err = corpo('errItemHTML') + corpo('renderErros');
// 01/12/2026: a linha da Revisão é srItemHTML (formato novo): área em etiqueta, estado em chip e o "quando" em palavras.
const srIt = corpo('srItemHTML');
ok('🧨 Revisão sem "intervalo/EF/Devido", com o "quando" em palavras', !/intervalo '|• EF |>Devido</.test(sr + srIt) && /srQuandoTxt\(it\.dias\)/.test(srIt) && /'Revisar hoje'/.test(srIt));
// 06/12/2026: o Caderno de erros passou ao mesmo formato da Revisão (errItemHTML): área em etiqueta, estado em
// chip e o "quando" em palavras, sem o jargão do algoritmo.
ok('🧨 Caderno de erros sem "intervalo/Devido", com o "quando" em palavras', !/intervalo '|>Devido</.test(err) && /srQuandoTxt\(o\.dias\)/.test(err) && /'Revisar hoje'/.test(err));
// 17. Textos
const upi = corpo('updateProvaInfo');
ok('🧨 sem "questão(ões)" no Banco', !/questão\(ões\)/.test(upi));
ok('Banco: milhar e sem "Mostrando X de X" quando nada está filtrado', /n===total\?nBR\(total\)\+' '\+\(total===1\?'questão':'questões'\)\+' no seu banco':'Mostrando '\+nBR\(n\)\+' de '\+nBR\(total\)/.test(upi) && /bt\.textContent='▶ Estudar';/.test(upi));
const n = { esc: String };
vm.createContext(n);
vm.runInContext(corpo('novosSufixoHTML') + corpo('novosDeTotalHTML'), n);
ok('🧨 todos novos: "Todos novos", sem repetir o número', vm.runInContext('novosDeTotalHTML(79,79,false)', n) === ' <span class="novo-selo">Todos novos</span>');
ok('parte nova: o número segue', vm.runInContext('novosDeTotalHTML(20,50,false)', n) === ' <span class="novo-selo">20 novos</span>');
ok('nenhum novo: nada', vm.runInContext('novosDeTotalHTML(0,50,false)', n) === '');
if (bad) { console.log('✗ Podcasts, Revisão e textos: ' + bad + ' falha(s)'); process.exit(1); }
console.log('✓ Podcasts compactos no celular, Revisão e Caderno de erros com "quando revisar" em palavras, textos do Banco e dos novos');
