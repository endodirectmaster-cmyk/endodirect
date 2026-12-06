// ESTUDAR FLASHCARDS OCUPA A TELA INTEIRA, COMO O MAPA MENTAL.
//
// Pedido do professor (06/12/2026): *"esse botão de estudar dos mapas mentais, acho que pode
// ficar igual, semelhante ao dos mapas mentais, que abre em tela cheia"*. O estudo era um bloco
// dentro da página de Flashcards, com o cabeçalho do app e a lista por baixo; agora o
// `#fc-study` vai para o `<body>` e cobre a tela, igual ao `#mm-live`.
//
// 🧨 POR QUE ISTO É UM TESTE E NÃO "SÓ CSS". A tela cheia aqui depende de TRÊS coisas que
// quebram em silêncio, cada uma de um jeito diferente:
//   1. o `position:fixed` só cobre a tela se o elemento estiver FORA de um antepassado com
//      `transform`/`filter`/`contain` — por isso o `#fc-study` é movido para o `<body>`;
//   2. quem move tem de devolver, senão o estudo nunca mais aparece na página de Flashcards;
//   3. o z-index tem de ficar ABAIXO da janela de sessão, do login e dos avisos — acima deles,
//      o aluno vê o aviso de sessão expirada coberto por um flashcard e trava sem entender.
// Nenhuma das três aparece como erro: a tela só fica errada.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
const ok = (m, c) => { if (!c) falhas.push(m); };

// Corpo de uma função pelo nome, contando chaves (o mesmo utilitário dos outros testes do mapa).
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let j = html.indexOf('{', i), n = 0;
  for (; j < html.length; j++) { if (html[j] === '{') n++; else if (html[j] === '}') { n--; if (!n) break; } }
  return html.slice(i, j + 1);
}

const regra = (html.match(/body\.fc-tela-cheia #fc-study\{([^}]*)\}/) || [, ''])[1];
ok('🧨 estudo aberto ocupa a tela inteira (position:fixed; inset:0)', /position:fixed/.test(regra) && /inset:0/.test(regra));
ok('a tela cheia respeita o entalhe do iPhone (safe-area em cima e embaixo)',
  /safe-area-inset-top/.test(regra) && /safe-area-inset-bottom/.test(regra));
ok('o estudo pinta o próprio fundo (senão a lista aparece por baixo)', /background:var\(--bg\)/.test(regra));
ok('a página por baixo não rola com o estudo aberto', /body\.fc-tela-cheia\{overflow:hidden\}/.test(html));
ok('o cartão fica centrado na tela e com largura de leitura',
  /body\.fc-tela-cheia \.fc-study-in\{[^}]*max-width:min\(620px/.test(html)
  && /body\.fc-tela-cheia \.fc-study-in\{[^}]*justify-content:center/.test(html));

const z = +((regra.match(/z-index:(\d+)/) || [, 'NaN'])[1]);
const zModal = +((html.match(/\.modal-bg\{[^}]*z-index:(\d+)/) || [, 'NaN'])[1]);
const zLogin = +((html.match(/#login-screen\{[^}]*z-index:(\d+)/) || [, 'NaN'])[1]);
const zAviso = +((html.match(/\.notify\{[^}]*z-index:(\d+)/) || [, 'NaN'])[1]);
ok('🧨 a tela cheia fica ABAIXO da janela de sessão, do login e dos avisos (z ' + z + ' < ' + [zModal, zLogin, zAviso].join('/') + ')',
  z > 0 && z < zModal && z < zLogin && z < zAviso);

// As duas classes que o CSS acima procura têm de existir no HTML do estudo.
ok('o miolo do estudo tem a classe que o CSS da tela cheia usa', /class="fc-study-in"/.test(html));
ok('o cabeçalho do estudo tem a classe que o CSS da tela cheia usa', /class="fc-study-head"/.test(html));

const fct = corpo('fcTelaCheia');
ok('🧨 o estudo é movido para o <body> (position:fixed não cobre a tela dentro de um pai transformado)',
  /document\.body\.appendChild\(box\)/.test(fct));
ok('🧨 e é DEVOLVIDO ao lugar de origem ao sair (senão a página de Flashcards fica sem o estudo)',
  /__fcStudyHome=box\.parentNode/.test(fct) && /__fcStudyHome\.appendChild\(box\)/.test(fct));
ok('a classe da tela cheia entra e sai do body',
  /classList\.add\('fc-tela-cheia'\)/.test(fct) && /classList\.remove\('fc-tela-cheia'\)/.test(fct));
ok('na tela cheia o botão de sair vira "← Voltar", como no mapa mental',
  /'← Voltar'/.test(fct) && /'Sair'/.test(fct));

ok('🧨 começar a estudar liga a tela cheia', /fcTelaCheia\(true\)/.test(corpo('startStudy')));
ok('🧨 sair do estudo desliga a tela cheia', /fcTelaCheia\(false\)/.test(corpo('endStudy')));
// 🧨 Defeito que já existia e foi corrigido no mesmo dia: a fileira de filtros é escondida ao
// começar o estudo e NUNCA voltava. Depois do primeiro estudo o aluno perdia o filtro por
// subespecialidade para sempre, sem mensagem nenhuma.
ok('🧨 sair do estudo devolve a fileira de filtros (ela é escondida ao começar)',
  /fc-filter-row'\);if\(frow\)frow\.style\.display=''/.test(corpo('endStudy')));

if (falhas.length) { console.error('✗ ' + falhas.length + ' falha(s):\n - ' + falhas.join('\n - ')); process.exit(1); }
console.log('✓ flashcards: estudar abre em tela cheia, volta ao lugar ao sair e fica abaixo do login e dos avisos');
