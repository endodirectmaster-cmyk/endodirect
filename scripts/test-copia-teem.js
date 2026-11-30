// Regressão: a cópia ENDODIRECT de questão do TEEM sai do Banco de quem tem o EndoTEEM (professor, 28/11/2026:
// "Pode deixar conforme você sugeriu"). Quem não recebe o TEEM continua vendo a cópia; nada é apagado.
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
vm.runInContext('var teemCopiaCache={ref:null,n:-1,lista:null};var deg=false;function isDegustacao(){return deg;}function acessosPendentes(){return false;}function degHash(){return 0;}', ctx);
['qChaveTeem', 'semCopiaTeem', 'provasPool'].forEach((n) => vm.runInContext(corpo(n), ctx));
const run = (c) => vm.runInContext(c, ctx);
run(`var teem={code:'TEEM2024-090',inst:'TEEM',stem:'Qual o padrão de herança?',answer:'C',options:{A:'Autossômico dominante.',B:'Autossômico recessivo.',C:'Ligada ao X.',D:'Mitocondrial. SBEM 16 26/04/2024 TEEM'}};
var copia={code:'ENDODIRECT-693',inst:'Endodirect',stem:'Qual o padrão de herança? ',answer:'C',options:{A:'Autossômico dominante.',B:'Autossômico recessivo.',C:'Ligada ao X.',D:'Mitocondrial.'}};
var corrigida={code:'ENDODIRECT-9',inst:'Endodirect',stem:'Qual o padrão de herança?',answer:'B',options:{A:'x',B:'Autossômico recessivo.',C:'Ligada ao X.',D:'y'}};
var propria={code:'ENDODIRECT-1',inst:'Endodirect',stem:'Outra pergunta',answer:'A',options:{A:'a',B:'b',C:'c',D:'d'}};
var provasDB=[teem,copia,corrigida,propria];`);
ok(run('provasPool().map(function(q){return q.code;}).join(",")') === 'TEEM2024-090,ENDODIRECT-9,ENDODIRECT-1', '🧨 com o TEEM no Banco, a cópia ENDODIRECT idêntica (lixo do PDF à parte) tem de sair e a de gabarito corrigido ficar: ' + run('provasPool().map(function(q){return q.code;}).join(",")'));
run('provasDB=[copia,corrigida,propria]');
ok(run('provasPool().length') === 3, 'sem o TEEM (aluno sem EndoTEEM), a cópia continua no Banco');
ok(run('provasDB.length') === 3, 'nada é apagado de provasDB');
ok(/return semCopiaTeem\(provasDB\);/.test(corpo('provasPool')), '🧨 o Banco do aluno passa pelo filtro da cópia do TEEM');
// Dashboard = Banco (professor, 28/11/2026: "discordância entre o número de questões mostrado no dashboard e, de fato,
// o número de questões no banco" — 3.793 no Dashboard × 3.548 no Banco). As cópias escondidas saem dos dois lados.
vm.runInContext('var diretrizes=[],sharedMM=[],fcShared=[],podcasts=[],acervoTotais={provas:4};function dirIsRascunho(){return false;}function dirTipoOf(){return "capitulo";}function dirSoNosResumos(){return false;}', ctx);
vm.runInContext(corpo('acervoCarregando') + corpo('acervoContagem'), ctx);
run('provasDB=[teem,copia,corrigida,propria]');
const comTeem = run('JSON.stringify(acervoContagem().questoes)');
ok(comTeem === '{"tem":3,"total":3}', '🧨 com o EndoTEEM, o Dashboard tem de contar o mesmo que o Banco (3 de 3, sem a cópia escondida): ' + comTeem);
run('provasDB=[copia,corrigida,propria]');
const semTeem = run('JSON.stringify(acervoContagem().questoes)');
ok(semTeem === '{"tem":3,"total":4}', 'sem o TEEM, nada a descontar: o aluno tem 3 de 4 (o TEEM é o restante): ' + semTeem);
run('provasDB=[];acervoTotais={}');
ok(run('acervoContagem().questoes.total') === 0, 'sem servidor e sem banco carregado, zero (não negativo)');
// O aviso "Carregando o banco de questões…" sai quando o banco chega (professor, 28/11/2026: "aparece no banco de
// questões carregando lá embaixo de forma contínua").
ok((corpo('bancoEstadoHTML').match(/data-banco-estado=/g) || []).length === 2, 'os dois avisos de estado do Banco levam data-banco-estado');
ok(/else if\(rs\.querySelector\('\[data-banco-estado\]'\)\)rs\.innerHTML='';/.test(html), '🧨 quando o banco termina de carregar, o aviso de estado da área de resultados tem de sair');
if (falhas.length) { console.error('✗ cópia TEEM:\n - ' + falhas.join('\n - ')); process.exit(1); }
console.log('✓ cópia ENDODIRECT de questão do TEEM some do Banco de quem tem o EndoTEEM (nada é apagado)');
