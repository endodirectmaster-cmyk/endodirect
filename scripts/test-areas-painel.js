#!/usr/bin/env node
// ÁREAS NO PAINEL DO PROFESSOR (08/12/2026).
//
// Professor, depois de ver o painel dele ainda com Diretrizes e Resumos separados: "as diretrizes
// e os resumos numa ferramenta só. Salvo engano, se chama áreas. A ideia é que essa ferramenta
// fique exatamente igual, tanto no painel do professor como no painel do aluno, de modo que, se o
// professor mexer nessa ferramenta, automaticamente também vai ser editado no painel do aluno."
//
// O DADO sempre foi o mesmo array `diretrizes` — o aluno e o professor leem e escrevem no mesmo
// lugar. O que mudou é a NAVEGAÇÃO do painel, que passou a ser a do aluno: área → aba → lista.
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - voltar a ter dois itens de menu (Diretrizes e Resumos), ou perder o item Áreas;
//  - o `adm_sec` guardado de quem já usava o painel ('ref'/'resumos') deixar de abrir a ferramenta;
//  - o nível 1 do painel voltar a mostrar contagem, ou o nível 2 voltar ao alternador de dois botões;
//  - a aba do painel deixar de mexer no mesmo par (admRefMode, admRefTipo) que o editor lê — aí o
//    professor editaria um recorte e veria outro;
//  - o nível 1 esconder a área vazia (o professor não conseguiria cadastrar o primeiro item dela).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) { ok('achei function ' + nome, false); return ''; }
  let j = html.indexOf('{', i), d = 0;
  for (; j < html.length; j++) { if (html[j] === '{') d++; else if (html[j] === '}') { d--; if (!d) break; } }
  return html.slice(i, j + 1);
}

// ── 1. Menu: um item só ───────────────────────────────────────────────────────────────────────
const sb = html.slice(html.indexOf('<nav class="adm-sb"') >= 0 ? html.indexOf('<nav class="adm-sb"') : html.indexOf('id="panel-adm"'));
ok('🧨 o menu do professor tem o item Áreas', /data-asec="areas"[\s\S]{0,400}?<span class="sb-tx">Áreas<\/span>/.test(sb));
ok('🧨 não sobrou item separado de Diretrizes nem de Resumos', !/data-asec="ref"/.test(html) && !/data-asec="resumos"/.test(html));

// ── 2. Os nomes antigos de seção continuam abrindo a ferramenta ───────────────────────────────
const ras = corpo('renderAdmSec');
ok("🧨 'ref' e 'resumos' guardados viram 'areas' e escolhem a aba",
  /if\(sec==='ref'\|\|sec==='resumos'\)\{try\{admAbaSet\(sec==='resumos'\?'capitulo':'diretriz'\);\}catch\(e\)\{\}sec='areas';\}/.test(ras));
ok("a seção 'areas' desenha a ferramenta", /else if\(sec==='areas'\)m\.innerHTML=admRefSecHTML\(\);/.test(ras));
ok("o título da seção é Áreas", /areas:'Áreas'/.test(ras) && !/ref:'Diretrizes'/.test(ras) && !/resumos:'Resumos'/.test(ras));
ok("'areas' entra na lista de seções que o painel restaura", /var ok=\['analytics','mural','areas','ref','provas'/.test(corpo('admRestoreSec')));

// ── 3. A aba mexe no mesmo par que o editor lê ────────────────────────────────────────────────
const cx = { diretrizes: [], DIR_SUBS: ['Diabetes', 'Tireoide'], admRefMode: 'dir', admRefTipo: 'capitulo' };
vm.createContext(cx);
vm.runInContext([
  'function dirIsPrivate(d){return !!d.privado;}',
  'function dirSoNosResumos(d){return !!d.soResumos;}',
  'function dirTipoOf(d){return d.tipo||"capitulo";}',
  corpo('dirModeMatch'), corpo('admAbaAtual'), corpo('admAbaSet'), corpo('admComAba'),
  corpo('admAreaConta'), corpo('admAreaLista'),
].join('\n'), cx);

cx.admRefMode = 'dir'; cx.admRefTipo = 'capitulo';
ok('aba atual: modo dir → diretriz', cx.admAbaAtual() === 'diretriz');
cx.admAbaSet('capitulo');
ok('🧨 aba Capítulos = modo res + tipo capitulo (o recorte que o editor lê)', cx.admRefMode === 'res' && cx.admRefTipo === 'capitulo');
cx.admAbaSet('artigo');
ok('🧨 aba Artigos = modo res + tipo artigo', cx.admRefMode === 'res' && cx.admRefTipo === 'artigo' && cx.admAbaAtual() === 'artigo');
cx.admAbaSet('diretriz');
ok('🧨 aba Diretrizes = modo dir (público)', cx.admRefMode === 'dir' && cx.admAbaAtual() === 'diretriz');

// admComAba devolve o estado anterior mesmo quando a função lançar.
cx.admRefMode = 'res'; cx.admRefTipo = 'artigo';
try { cx.admComAba('diretriz', () => { throw new Error('x'); }); } catch (e) { /* esperado */ }
ok('🧨 admComAba devolve o recorte anterior mesmo se a conta falhar', cx.admRefMode === 'res' && cx.admRefTipo === 'artigo');

// ── 4. Contagem por aba, no recorte do professor (inclui rascunho) ────────────────────────────
cx.diretrizes = [
  { sub: 'Diabetes' },                                        // diretriz pública
  { sub: 'Diabetes', privado: true, tipo: 'capitulo' },        // capítulo
  { sub: 'Diabetes', privado: true, tipo: 'capitulo', rascunho: true },
  { sub: 'Diabetes', privado: true, tipo: 'artigo' },          // artigo
  { sub: 'Tireoide' },
];
cx.admRefMode = 'dir'; cx.admRefTipo = 'capitulo';
ok('conta diretrizes da área', cx.admAreaConta('Diabetes', 'diretriz') === 1);
ok('🧨 conta capítulos incluindo o rascunho (o professor precisa achá-lo)', cx.admAreaConta('Diabetes', 'capitulo') === 2);
ok('conta artigos da área', cx.admAreaConta('Diabetes', 'artigo') === 1);
ok('🧨 contar não deixa o recorte trocado para trás', cx.admRefMode === 'dir' && cx.admRefTipo === 'capitulo');

// ── 5. Nível 1: toda área da taxonomia, mesmo vazia ───────────────────────────────────────────
cx.diretrizes = [{ sub: 'Diabetes' }];
const lista = cx.admAreaLista();
ok('🧨 a área vazia continua na grade do professor (é por ela que ele cadastra o 1º item)', lista.indexOf('Tireoide') >= 0 && lista.indexOf('Diabetes') >= 0);
cx.diretrizes = [{ sub: 'Endocrinopatia rara' }];
ok('área fora da taxonomia, já cadastrada, também aparece', cx.admAreaLista().indexOf('Endocrinopatia rara') >= 0);

// ── 6. As telas: iguais às do aluno ───────────────────────────────────────────────────────────
const rf = corpo('admRefSecHTML');
ok('🧨 nível 1 do painel é a grade de Áreas do aluno (ícone + nome, sem contagem)',
  /'<div class="dir-sub-grid resu-grade areas-grade">'\+admAreaLista\(\)/.test(rf)
  && /data-admref-sub="'\+esc\(sub\)\+'"><div class="dsb-ico">'\+dirSubIcon\(sub\)\+'<\/div><h3>'\+esc\(rotuloSubesp\(sub\)\)\+'<\/h3><\/button>/.test(rf)
  && !/data-admref-sub[\s\S]{0,200}dsb-cnt/.test(rf));
ok('🧨 nível 2 tem as três abas da área, não o alternador de dois botões',
  /class="area-abas" role="tablist"/.test(rf) && /data-admref-aba="'\+x\[0\]\+'"/.test(rf) && !/data-admref-tipo=/.test(html));
ok('as três abas aparecem sempre no painel, mesmo com 0 (é por elas que ele cadastra)',
  /var _atog='<div class="area-abas" role="tablist">'\+AREA_ABAS\.map\(/.test(rf));
ok('o voltar e o título usam o nome da área por extenso, como o aluno',
  /← Todas as áreas/.test(rf) && /esc\(rotuloSubesp\(admRefSub\)\)/.test(rf));

// ── 7. A fiação dos cliques ───────────────────────────────────────────────────────────────────
const bind = corpo('bindAdmSec');
ok('🧨 clicar na aba troca o recorte, fecha o editor e volta para a lista',
  /\[data-admref-aba\][\s\S]{0,260}admAbaSet\(b\.dataset\.admrefAba\);admRefTema='';admRefShowForm=false;admRefEdit=null;/.test(bind));
ok('entrar numa área começa pelas Diretrizes, como no aluno',
  /\[data-admref-sub\][\s\S]{0,220}admAbaSet\('diretriz'\);/.test(bind));
ok('voltar para a grade também volta para a aba Diretrizes',
  /rBack\.addEventListener\('click',function\(\)\{admRefSub='';admRefTema='';admAbaSet\('diretriz'\);/.test(bind));
ok('o gancho da seção é o de areas', /if\(sec==='areas'\)\{/.test(bind));
// 🧨 08/12/2026, de tarde: a aba ARTIGOS não abria. rerenderRef() ainda re-renderizava como
// 'resumos', e o apelido novo devolvia o recorte para Capítulos a cada clique. O re-render da
// ferramenta tem de entrar pela seção 'areas', senão o apelido desfaz a aba que o professor escolheu.
ok('🧨 rerenderRef entra por "areas" (o apelido não pode desfazer a aba escolhida)',
  /function rerenderRef\(\)\{renderAdmSec\('areas'\);\}/.test(html));
ok('o título da ferramenta no painel é Áreas, não Diretrizes nem Resumos',
  /<div class="adm-crumb">Conteúdo<\/div><h1>Áreas<\/h1>/.test(html));

// ── 8. O caminho do nível 3 ───────────────────────────────────────────────────────────────────
ok('🧨 caminho "Áreas › <área> › <aba>", igual ao do aluno',
  /data-admref-back>Áreas<\/button>'\+_ch\+'<button type="button" data-admref-tback>'\+esc\(rotuloSubesp\(admRefSub\)\)/.test(rf)
  && /<b>'\+esc\(areaAbaNome\(admAbaAtual\(\)\)\)\+'<\/b>/.test(rf));

if (bad) { console.error('test-areas-painel: ' + bad + ' falha(s)'); process.exit(1); }
console.log('test-areas-painel: ok (um item de menu, nomes antigos ainda abrem, aba = recorte do editor, telas iguais às do aluno)');
