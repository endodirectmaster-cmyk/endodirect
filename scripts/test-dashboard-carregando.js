// "0 de 4.000" no Dashboard nos primeiros segundos (30/11/2026). Professor: "O banco de questões está aparecendo como
// 0 questões e depois de uns 10 segundos ele atualiza para o normal". Enquanto a carga da conta não termina, o card
// mostra só o total; a fração volta quando tudo chega.
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++; else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
}
const ctx = vm.createContext({});
vm.runInContext(`
  var diretrizes=[],provasDB=[],sharedMM=[],fcShared=[],podcasts=[],acervoTotais={provas:4000,diretrizes:72,resumos:119,mapas:82,flashcards:933,podcasts:212};
  var remoteStateLoaded=false,remoteStateWarned=false,currentUser={id:'u1',role:'aluno'};
  function getSupabaseClient(){return {};}
  function dirIsRascunho(){return false;} function dirSoNosResumos(){return false;} function dirTipoOf(d){return d.tipo||'capitulo';}
  function provasPool(){return provasDB;} var copias=0; function semCopiaTeem(l){return l.slice(copias);}
  var _ls={}; function lsGet(k){return k in _ls?_ls[k]:null;} function lsSet(k,v){_ls[k]=v;}
` + corpo('acervoCarregando') + corpo('acervoContagem'), ctx);
const run = (c) => vm.runInContext(c, ctx);
ok(run('acervoContagem().carregando') === true, 'conta logada com a carga em andamento: carregando');
ok(run('acervoContagem().questoes.total') === 4000, 'o total do servidor já aparece');
run('remoteStateLoaded=true;provasDB=new Array(4000).fill({})');
ok(run('acervoContagem().carregando') === false, 'carga terminada: não está mais carregando');
ok(run('JSON.stringify(acervoContagem().questoes)') === '{"tem":4000,"total":4000}', 'depois da carga, a conta de sempre');
run('remoteStateLoaded=false;remoteStateWarned=true');
ok(run('acervoContagem().carregando') === false, 'a carga falhou: vale a conta local (não fica "carregando" para sempre)');
run('remoteStateWarned=false;currentUser=null');
ok(run('acervoContagem().carregando') === false, 'sem conta (visitante): conta local');
// F5 do professor (30/11/2026, mesma tarde): a carga TERMINOU, mas as páginas das questões caíram no tempo-limite do
// banco. Sem as questões em mãos, o card não pode dizer "0 de 4.001": mostra o total.
run("currentUser={id:'u1',role:'aluno'};remoteStateLoaded=true;remoteStateWarned=false;provasDB=[]");
ok(run('JSON.stringify(acervoContagem().questoes)') === '{"tem":4000,"total":4000}', '🧨 questões que não chegaram não viram "0 de 4.000"');
// Cópias do TEEM (o Banco as esconde de quem tem o EndoTEEM): a última conta fica no aparelho, por aluno, para o
// card não mostrar 4.000 e depois 3.755.
run('copias=245;provasDB=new Array(4000).fill({})');
ok(run('JSON.stringify(acervoContagem().questoes)') === '{"tem":3755,"total":3755}' && run('JSON.stringify(_ls.acv_copias_teem)') === '{"uid":"u1","n":245}', 'com as questões em mãos: total sem as cópias, e a conta guardada no aparelho');
run('provasDB=[]');
ok(run('JSON.stringify(acervoContagem().questoes)') === '{"tem":3755,"total":3755}', '🧨 no F5 seguinte, antes de as questões chegarem: já 3.755 (sem pular de 4.000 para 3.755)');
run("currentUser={id:'u2',role:'aluno'}");
ok(run('acervoContagem().questoes.total') === 4000, 'a conta de outro aluno no mesmo aparelho não vale');
run("currentUser={id:'u1',role:'aluno'};copias=0");
// O card não mostra fração enquanto carrega.
const dash = corpo('renderDashAcervo');
ok(/var parcial=c\.v\.tem<c\.v\.total&&!ac\.carregando;/.test(dash), '🧨 o card voltou a mostrar "0 de 4.000" enquanto as questões ainda chegam');
if (bad) { console.log('\n' + bad + ' falha(s) no Dashboard carregando'); process.exit(1); }
console.log('Dashboard sem "0 de" durante a carga: ok');
