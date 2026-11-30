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
  function provasPool(){return provasDB;} function semCopiaTeem(l){return l;}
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
// O card não mostra fração enquanto carrega.
const dash = corpo('renderDashAcervo');
ok(/var parcial=c\.v\.tem<c\.v\.total&&!ac\.carregando;/.test(dash), '🧨 o card voltou a mostrar "0 de 4.000" enquanto as questões ainda chegam');
if (bad) { console.log('\n' + bad + ' falha(s) no Dashboard carregando'); process.exit(1); }
console.log('Dashboard sem "0 de" durante a carga: ok');
