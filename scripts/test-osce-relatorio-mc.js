// Regressão: no OSCE em múltipla escolha, o relatório não cobra o que o aluno "não explicitou" (professor, 29/11/2026:
// "não tem sentido esse pontos a melhorar, tendo em vista que foi formato de múltipla escolha"). A caixa vira
// "Onde errou" (marcou × correta), e só aparece se houve erro; no modo discursivo segue "Pontos a melhorar".
const fs = require('fs');
const path = require('path');
const vm = require('vm');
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
const ctx = vm.createContext({});
vm.runInContext('var simState=null;function esc(s){return String(s);}function lis(a){return (Array.isArray(a)&&a.length?a:["—"]).map(function(x){return "<li>"+x+"</li>";}).join("");}', ctx);
['simSemCobranca', 'simErrosMC', 'simReportPontosHTML'].forEach((n) => vm.runInContext(corpo(n), ctx));
const run = (c) => vm.runInContext(c, ctx);
const d = '{fortes:["Escolheu a tirzepatida"],fracos:["Não explicitou o manejo dos lípides"]}';
run('simState={mode:"mc",answers:[{ok:true,answer:"A",answerText:"x",correct:"A",correctText:"x"},{ok:true,answer:"C",correct:"C"}]}');
let h = run('simReportPontosHTML(' + d + ',lis)');
ok(!/Pontos a melhorar/.test(h) && !/Não explicitou/.test(h), '🧨 múltipla escolha sem erro: nada de "Pontos a melhorar" nem cobrança do que não foi explicitado');
ok(!/Onde errou/.test(h) && /grid-template-columns:1fr/.test(h), 'múltipla escolha sem erro: só pontos fortes, na largura toda');
run('simState={mode:"mc",answers:[{ok:true,answer:"A",correct:"A"},{ok:false,answer:"B",answerText:"Liraglutida",correct:"C",correctText:"Tirzepatida",feedback:"Maior eficácia e benefício na apneia."}]}');
h = run('simReportPontosHTML(' + d + ',lis)');
ok(/Onde errou/.test(h) && /Passo 2: você marcou B \(Liraglutida\); a correta era C \(Tirzepatida\)\. Maior eficácia/.test(h), '🧨 múltipla escolha com erro: "Onde errou" mostra o passo, o que marcou e o que era certo: ' + h);
ok(!/Pontos a melhorar/.test(h) && !/Não explicitou/.test(h), 'múltipla escolha com erro: os "fracos" da IA não aparecem');
run('simState={mode:"open",answers:[]}');
h = run('simReportPontosHTML(' + d + ',lis)');
ok(/Pontos a melhorar/.test(h) && /Não explicitou/.test(h), 'modo discursivo continua com "Pontos a melhorar" vindo da IA');
const iR = html.indexOf('var regraMC=');
const fin = iR >= 0 ? html.slice(iR, html.indexOf('simRetry(', iR)) : '';
ok(/FORMATO DE MÚLTIPLA ESCOLHA/.test(fin) && /\+regraMC\);/.test(fin), 'o pedido do relatório avisa a IA do formato de múltipla escolha');
// A frase grifada pelo professor na seção Conduta (29/11/2026) sai na múltipla escolha; o resto do texto fica.
const conduta = 'A tirzepatida é a melhor opção para este perfil. Inicia-se com 2,5 mg SC por semana. Faltou explicitar a monitorização: peso, cintura e PA mensais nos 3 primeiros meses. Também faltaram proteína adequada com treino de força e a decisão sobre estatina pelo risco estimado.';
run('simState={mode:"mc",answers:[]}');
const limpo = run('simSemCobranca(' + JSON.stringify(conduta) + ')');
ok(!/[Ff]alt(ou|aram)/.test(limpo) && /tirzepatida é a melhor opção/.test(limpo) && /2,5 mg SC/.test(limpo), '🧨 múltipla escolha: "Faltou explicitar…" sai da Conduta e o ensino fica: ' + limpo);
ok(run('simSemCobranca("Não detalhou o plano de segurança.")') === '', 'múltipla escolha: texto só de cobrança some (a seção não aparece)');
run('simState={mode:"open",answers:[]}');
ok(run('simSemCobranca(' + JSON.stringify(conduta) + ')') === conduta, 'modo discursivo: a Conduta fica como a IA escreveu');
ok(/\['veredito','raciocinio','conduta','conclusao'\]\.forEach\(function\(k\)\{if\(typeof d\[k\]==='string'\)d\[k\]=simSemCobranca\(d\[k\]\);\}\);/.test(corpo('renderSimReport')), 'o relatório passa veredito, raciocínio, conduta e conclusão pelo filtro');
ok(/answerText:String\(\(s\.options\|\|\{\}\)\[letter\]/.test(html), 'a resposta da múltipla escolha guarda o texto da alternativa marcada');
if (falhas.length) { console.error('✗ relatório do OSCE em múltipla escolha:\n - ' + falhas.join('\n - ')); process.exit(1); }
console.log('✓ OSCE em múltipla escolha: sem "Pontos a melhorar"; "Onde errou" só com erro (marcou × correta)');
