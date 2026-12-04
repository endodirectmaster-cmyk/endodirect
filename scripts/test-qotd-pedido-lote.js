// Regressão: o lote da Questão do Dia virou PEDIDO ao Claude Code (04/12/2026).
//
// Pedido do professor, depois de eu avisar que "Gerar lote com IA" escreve questões
// novas e gastaria a API cobrada à parte: "Deixa essa geração de questões no limite
// semanal também. Nada de usar a API."
//
// O botão não chama mais `aiRequest`: registra um pedido em `qotd_pedidos`, o Claude
// Code escreve as questões numa tarefa agendada e as devolve no próprio pedido, com
// status 'pronto'. A tela de revisão é a mesma de antes.
//
// O que este teste protege, e por quê:
//   1. o pedido carrega o que o professor escolheu (quantidade, formato, sub, tema) —
//      sem isso o Claude Code escreveria outra coisa;
//   2. o pedido pronto entra na tela de revisão UMA vez (recarregar o payload não pode
//      duplicar as questões na tela);
//   3. aprovar, distribuir, editar ou descartar TIRA a questão do pedido, e o pedido
//      só vira 'feito' quando a última sai — fechar a página no meio da revisão não
//      pode perder o que o Claude Code escreveu;
//   4. `qotd_pedidos` viaja no payload do painel e tem chave de merge, senão dois
//      editores ao mesmo tempo apagariam o pedido um do outro.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(cond, msg) { if (!cond) falhas.push(msg); }

function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++;
    else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  throw new Error('não fechou ' + nome);
}

// ── Caixa com as funções reais do index.html ──────────────────────────────────
const sb = { igLoteDraft: [], qotdPedidos: [], persistidas: 0, avisos: [] };
sb.persistQotdPedidos = () => { sb.persistidas++; };
sb.notify = (m) => { sb.avisos.push(m); };
sb.renderIgLote = () => {};
sb.Object = Object;
vm.createContext(sb);
vm.runInContext([corpo('igLoteCarregarProntos'), corpo('igLoteConsumir'), corpo('qotdPedidoCancelar')].join('\n'), sb);

// ── 1) O pedido leva o que o professor escolheu ───────────────────────────────
const handler = (html.match(/var loteGen=document\.getElementById\('ig-lote-gen'\);[\s\S]*?\n  \}\);/) || [''])[0];
ok(handler, 'não achei o handler do botão do lote');
ok(!/aiRequest\(/.test(handler), 'o botão do lote não pode chamar aiRequest: a geração saiu da API');
['n:n', "status:'pendente'", 'questoes:[]'].forEach((campo) => {
  ok(handler.indexOf(campo) >= 0, 'o pedido tem de nascer com ' + campo);
});
ok(/formato:\(document\.getElementById\('ig-lote-formato'\)/.test(handler), 'o pedido tem de levar o formato escolhido');
ok(/ig-lote-sub/.test(handler) && /ig-lote-tema/.test(handler), 'o pedido tem de levar a subespecialidade e o tema escolhidos');
ok(/qotdPedidos\.push\(pedido\);persistQotdPedidos\(\);/.test(handler), 'o pedido tem de ser gravado e persistido');

// ── 2) O pedido pronto entra na revisão, e só uma vez ─────────────────────────
sb.qotdPedidos.push({
  id: 'ped-1', em: 1, n: 2, formato: 'misto', sub: 'Tireoide', tema: '', status: 'pronto',
  questoes: [{ _qid: 'q1', stem: 'Caso 1', sub: 'Tireoide', answer: 'A' },
             { _qid: 'q2', stem: 'Caso 2', sub: 'Tireoide', answer: 'B' }],
});
sb.qotdPedidos.push({ id: 'ped-2', em: 2, n: 3, status: 'pendente', questoes: [] });
vm.runInContext('igLoteCarregarProntos();', sb);
ok(sb.igLoteDraft.length === 2, 'as 2 questões do pedido pronto têm de entrar na revisão (entraram ' + sb.igLoteDraft.length + ')');
ok(sb.igLoteDraft.every((q) => q._pid === 'ped-1'), 'cada questão tem de saber de que pedido veio');
vm.runInContext('igLoteCarregarProntos();', sb);
ok(sb.igLoteDraft.length === 2, 'recarregar o payload não pode duplicar as questões na tela (ficaram ' + sb.igLoteDraft.length + ')');

// ── 3) Consumir tira do pedido; o pedido só fecha com a última ────────────────
vm.runInContext('igLoteConsumir(igLoteDraft[0]);', sb);
const ped1 = sb.qotdPedidos[0];
ok(ped1.questoes.length === 1 && ped1.questoes[0]._qid === 'q2', 'aprovar uma tem de tirá-la do pedido');
ok(ped1.status === 'pronto', 'com questão ainda por revisar, o pedido NÃO pode fechar');
vm.runInContext('igLoteConsumir(igLoteDraft[1]);', sb);
ok(ped1.questoes.length === 0 && ped1.status === 'feito', 'quando a última sai, o pedido vira feito');
ok(ped1.feitoEm > 0, 'o pedido feito tem de guardar quando fechou');
ok(sb.persistidas >= 2, 'cada consumo tem de persistir (persistiu ' + sb.persistidas + ')');
// questão sem pedido (gerada à mão) não pode quebrar nem mexer em pedido nenhum
vm.runInContext("igLoteConsumir({stem:'solta'});igLoteConsumir(null);", sb);
ok(sb.qotdPedidos.length === 2, 'consumir questão sem pedido não pode mexer na lista de pedidos');

// ── 4) Cancelar ───────────────────────────────────────────────────────────────
vm.runInContext("qotdPedidoCancelar('ped-2');", sb);
ok(sb.qotdPedidos[1].status === 'cancelado' && sb.qotdPedidos[1].canceladoEm > 0, 'cancelar tem de marcar o pedido');
vm.runInContext("qotdPedidoCancelar('nao-existe');", sb);
ok(true, 'cancelar id inexistente não pode quebrar');

// ── 5) Ligações no index.html ─────────────────────────────────────────────────
ok(/qotd_pedidos:qotdPedidos/.test(html), 'o payload do painel tem de carregar qotd_pedidos');
ok(/qotd_pedidos:function\(it\)\{return it\.id\|\|'';\}/.test(html), 'qotd_pedidos precisa de chave de merge, senão dois editores se apagam');
ok(/if\(Array\.isArray\(payload\.qotd_pedidos\)\)/.test(html), 'o painel tem de ler qotd_pedidos do payload');
ok(/var qotdPedidos=lsGet\('qotd_pedidos'\)\|\|\[\];/.test(html), 'qotdPedidos tem de ser declarado');
ok(/Pedir lote ao Claude Code/.test(html), 'o botão tem de dizer que o pedido vai para o Claude Code');
ok(/data-pedcancel=/.test(html), 'o pedido em aberto tem de poder ser cancelado na tela');
ok(/MERGE_ABAS=\{[^}]*qotd_pedidos:/.test(html), 'o conflito de merge tem de nomear a aba dos pedidos');

if (falhas.length) {
  console.log('✗ pedido de lote da Questão do Dia:');
  falhas.forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log('✓ pedido de lote da Questão do Dia: o botão registra o pedido sem API, o lote pronto entra na revisão uma vez só e o pedido só fecha quando a última questão sai');
