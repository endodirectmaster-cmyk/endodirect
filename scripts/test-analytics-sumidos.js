// Card "assinantes sem acesso há 14+ dias" no Analytics.
//
// O DEFEITO QUE ESTE TESTE EXISTE PARA PEGAR é a escolha do campo de data.
// `auth.users.last_sign_in_at` só muda quando a pessoa faz um sign-in NOVO, e a
// sessão do Supabase neste app é persistente: quem entra todo dia pode ter o
// último sign-in de dois meses atrás. Uma lista de "sumidos" montada sobre esse
// campo apontaria justamente os alunos ATIVOS — e o recurso existe para o
// professor MANDAR MENSAGEM para os nomes da lista. Errar aqui não é um número
// torto na tela: é o professor cobrando engajamento de quem não sumiu.
//
// O segundo defeito: misturar cortesia e degustação com pagante. Cortesia não
// paga (não se cobra engajamento de quem ganhou) e degustação sumir é o
// esperado, não uma perda. Só assinante pagante gera ação.
//
// Contexto que dá sentido ao card (28/07): quase todo mundo pagou ANUAL
// ADIANTADO, então churn só apareceria em junho/2027. Uso é o único sinal.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
const semComentarios = SRC.replace(/^\s*\/\/.*$/gm, '');

// Extrai as funções puras do index.html e roda de verdade — asserção sobre
// comportamento, não sobre a presença de um texto na fonte.
function extrai(nome) {
  const i = SRC.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  // Conta chaves a partir do primeiro '{' da assinatura.
  let j = SRC.indexOf('{', i), nivel = 0;
  for (let k = j; k < SRC.length; k++) {
    if (SRC[k] === '{') nivel++;
    else if (SRC[k] === '}') { nivel--; if (!nivel) return SRC.slice(i, k + 1); }
  }
  return '';
}

const ctx = { Date, Number, Math, Array, isNaN, console };
const decl = (SRC.match(/var ADM_SUMIDO_DIAS = \d+;/) || [''])[0];
ok('ADM_SUMIDO_DIAS é declarado', !!decl, 'a janela do card precisa de nome, não de literal solto');
const codigo = [decl, extrai('admDiasSemUso'), extrai('admConvIsPaying'), extrai('admSumidosLista')].join('\n');
ok('admDiasSemUso existe', codigo.indexOf('function admDiasSemUso') >= 0);
ok('admSumidosLista existe', codigo.indexOf('function admSumidosLista') >= 0);
vm.createContext(ctx);
vm.runInContext(codigo, ctx);

const DIA = 864e5;
const atras = (d) => new Date(Date.now() - d * DIA).toISOString();
const aluno = (o) => Object.assign({ name: 'X', email: 'x@y.z', plano: 'Gold' }, o);

// ---- 1. ⚠️ O CAMPO DE DATA: ultimo_uso manda, sign-in é só reserva ----------
{
  const dias = (e) => ctx.admDiasSemUso(e);
  ok('usa ultimo_uso quando existe',
     dias(aluno({ ultimo_uso: atras(3), last_sign_in_at: atras(90) })) === 3,
     'sessão longa: o sign-in de 90 dias não pode vencer o uso de 3');
  ok('cai no last_seen se não vier ultimo_uso',
     dias(aluno({ last_seen: atras(5), last_sign_in_at: atras(90) })) === 5);
  ok('só usa last_sign_in_at quando não há mais nada',
     dias(aluno({ last_sign_in_at: atras(7) })) === 7);
  ok('sem data nenhuma devolve null (nunca acessou)', dias(aluno({})) === null);
  ok('data inválida não vira NaN de dias', dias(aluno({ ultimo_uso: 'nao-e-data' })) === null);
}

// ---- 2. ⚠️ SÓ PAGANTE ENTRA NA LISTA ---------------------------------------
{
  ctx.admEstData = { students: [
    aluno({ name: 'Pagante sumido', plano: 'Gold', ultimo_uso: atras(40) }),
    aluno({ name: 'Pagante ativo', plano: 'Standard', ultimo_uso: atras(2) }),
    aluno({ name: 'Cortesia sumida', plano: 'Cortesia', cortesia: true, ultimo_uso: atras(60) }),
    aluno({ name: 'Degustação sumida', plano: 'Degustação', ultimo_uso: atras(60) })
  ] };
  const nomes = ctx.admSumidosLista().map((x) => x.e.name);
  ok('assinante parado entra', nomes.indexOf('Pagante sumido') >= 0, nomes.join(', '));
  ok('assinante ativo NÃO entra', nomes.indexOf('Pagante ativo') < 0, nomes.join(', '));
  ok('CORTESIA não entra (não paga, não se cobra engajamento)', nomes.indexOf('Cortesia sumida') < 0, nomes.join(', '));
  ok('DEGUSTAÇÃO não entra (sumir é o esperado, não é perda)', nomes.indexOf('Degustação sumida') < 0, nomes.join(', '));
  ok('a lista tem exatamente 1', nomes.length === 1, nomes.join(', '));
}

// ---- 3. a fronteira dos 14 dias e a ordenação -------------------------------
{
  ctx.admEstData = { students: [
    aluno({ name: 'D13', ultimo_uso: atras(13) }),
    aluno({ name: 'D14', ultimo_uso: atras(14) }),
    aluno({ name: 'D45', ultimo_uso: atras(45) }),
    aluno({ name: 'Nunca' })
  ] };
  const nomes = ctx.admSumidosLista().map((x) => x.e.name);
  ok('13 dias fica de fora, 14 entra', nomes.indexOf('D13') < 0 && nomes.indexOf('D14') >= 0, nomes.join(', '));
  ok('quem nunca acessou vem PRIMEIRO', nomes[0] === 'Nunca', nomes.join(', '));
  ok('depois, a ausência mais longa primeiro', nomes[1] === 'D45' && nomes[2] === 'D14', nomes.join(', '));
  ok('lista vazia não quebra', (ctx.admEstData = { students: [] }, ctx.admSumidosLista().length === 0));
  ok('sem dados carregados não quebra', (ctx.admEstData = null, ctx.admSumidosLista().length === 0));
}

// ---- 4. a ligação na tela ---------------------------------------------------
{
  ok('o card é montado por admSumidosCardHTML', /function admSumidosCardHTML\(\)\{/.test(semComentarios));
  // 29/11/2026 (layout novo aprovado): os três cartões ficam lado a lado em "Para agir hoje" (admAgirHTML); o cartão
  // completo, com a lista, abre embaixo em "Ver nomes".
  const agir = semComentarios.slice(semComentarios.indexOf('function admAgirHTML('), semComentarios.indexOf('function admAgirIniciar('));
  ok('o Analytics renderiza o card', /html\+=admAgirHTML\(\);/.test(semComentarios) && /admSumidosLista\(\)/.test(agir) && /det=admSumidosCardHTML\(\);/.test(agir));
  const iSum = agir.indexOf("admAgirCard('sumidos'");
  const iConv = agir.indexOf("admAgirCard('conv'");
  ok('vem ANTES do card de conversão', iSum > 0 && iConv > 0 && iSum < iConv,
     'é o único indicador da tela que gera ação no mesmo dia');
  // O card lê a mesma lista da aba Estudantes; se essa carga parar de avisar o
  // Analytics, o card fica preso no "Carregando…" para sempre.
  ok('a carga de alunos redesenha o Analytics',
     /admCurrentSec==='estudantes'\|\|admCurrentSec==='analytics'/.test(semComentarios));
  ok('o card mostra os NOMES (é o que gera a ação)', /adm-table-head.*Estudante/.test(SRC));
  ok('e diz há quanto tempo cada um sumiu', /Sem acessar/.test(SRC));
}

// ---- LISTAS RECOLHIDAS (16/11/2026, professor no iPhone: "deixar ela oculta e quando clicar ela aparecer") ----
// Os números do cartão ficam à vista; a tabela de alunos só abre no botão, nos dois cartões com lista.
{
  const ctxL = { admListasAbertas: {}, esc: (x) => String(x) };
  vm.createContext(ctxL);
  vm.runInContext(extrai('admListaRecolhida'), ctxL);
  const fechada = ctxL.admListaRecolhida('sumidos', 6, '<div class="adm-table">T</div>');
  ok('🧨 lista começa fechada (details sem open)', /^<details class="adm-lista" data-adm-lista="sumidos">/.test(fechada), fechada.slice(0, 80));
  ok('botão diz quantos estudantes', /Ver os 6 estudantes/.test(fechada) && /Ocultar a lista/.test(fechada));
  ok('a tabela fica dentro da lista recolhida', /<\/summary><div class="adm-table">T<\/div><\/details>$/.test(fechada));
  ok('um estudante só: singular', /Ver o estudante</.test(ctxL.admListaRecolhida('x', 1, '')));
  ctxL.admListasAbertas.sumidos = true;
  ok('aberta pelo professor, continua aberta quando o Analytics se redesenha', /data-adm-lista="sumidos" open>/.test(ctxL.admListaRecolhida('sumidos', 6, '')));
  ok('🧨 "sem acesso" usa a lista recolhida', /\+admListaRecolhida\('sumidos',sumidos\.length,\s*'<div class="adm-table">'/.test(extrai('admSumidosCardHTML')));
  ok('🧨 "vencidas ou vencendo" usa a lista recolhida', /\+admListaRecolhida\('vencendo',lista\.length,\s*'<div class="adm-table">'/.test(extrai('admVencidasCardHTML')));
  ok('o estado aberto/fechado é guardado no toggle', /addEventListener\('toggle',function\(ev\)\{var d=ev\.target;if\(d&&d\.getAttribute&&d\.getAttribute\('data-adm-lista'\)\)admListasAbertas\[/.test(SRC));
}

// ---- ORIGEM DOS ALUNOS RECOLHIDA (16/11/2026: "assim como também aqui na origem dos alunos, porque senão
// fica muito extensa") ----  Estado e cidade fechados por padrão, com os três primeiros numa linha.
{
  const an = extrai('admAnalyticsHTML');
  ok('🧨 "Por estado (UF)" recolhido (details, aberto só se o professor abriu)', /<details class="cid-details" data-adm-lista="uf"'\+\(abertas\.uf\?' open':''\)\+'><summary class="card-head cid-summary"><span class="card-title"><span class="cid-caret">▸<\/span> Por estado \(UF\)/.test(an));
  ok('"Por cidade" continua recolhido e guarda o estado', /<details class="cid-details" data-adm-lista="cidade"'\+\(abertas\.cidade\?' open':''\)\+'>/.test(an));
  ok('prévia dos três primeiros estados no cabeçalho', /var previaUf=porUf\.length\?'<span class="cid-previa">'\+porUf\.slice\(0,3\)/.test(an) && /'\+previaUf\+'<\/summary>/.test(an));
  ok('prévia das três primeiras cidades no cabeçalho', /var previaCidade=porCidade\.length\?'<span class="cid-previa">'\+porCidade\.slice\(0,3\)/.test(an) && /'\+previaCidade\+'<\/summary>/.test(an));
  ok('a prévia some quando o cartão abre', /\.cid-details\[open\] \.cid-previa\{display:none\}/.test(SRC));
}

// ---- 16/11/2026, mais dois pedidos no iPhone: "Esses simulados recentes nem precisa estar aparecendo no
// dashboard. E acho que também dá para minimizar esse do desempenho por subespecialidade." ----
{
  const an = extrai('admAnalyticsHTML');
  ok('🧨 "Simulados recentes" saiu do Analytics', !/Simulados recentes<\/span>/.test(an) && !/simulados_recentes/.test(an));
  ok('o número "Simulados realizados" continua no topo', /'Simulados realizados'/.test(an));
  // 29/11/2026: no layout novo aprovado pelo professor, o desempenho vira um cartão de barras (uma linha por
  // subespecialidade, 3 melhores e 3 piores marcadas) ao lado do conteúdo de estudo, no lugar da tabela recolhida.
  ok('🧨 "Desempenho por subespecialidade" em barras, com melhores e piores marcadas', /<span class="card-title">Desempenho por subespecialidade<\/span>/.test(an) && /adm-mk adm-mk-bom">melhor/.test(an) && /adm-mk adm-mk-low">atenção/.test(an) && !/Maior acerto/.test(an));
  const ctxR = { admListasAbertas: {}, esc: (x) => String(x) };
  vm.createContext(ctxR);
  vm.runInContext(extrai('admListaRecolhida'), ctxR);
  ok('o botão usa o rótulo dado (e escapa o texto)', /<span class="al-abrir">📊 Ver as 4 subespecialidades<\/span>/.test(ctxR.admListaRecolhida('subesp', 4, '', '📊 Ver as 4 subespecialidades')));
}

if (bad) { console.error('\n' + bad + ' verificação(ões) do card de sumidos falharam.'); process.exit(1); }
console.log('Card "sem acesso há 14+ dias": OK');
