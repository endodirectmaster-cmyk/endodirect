// Três acréscimos ao painel do professor, verificados na fonte real do
// index.html: Favoritos como seção própria, calculadoras agrupadas por área e o
// card de perfil profissional no Analytics.
//
// Os defeitos que este teste existe para pegar:
//  1. `renderFavoritos` procurava `#favs-body` por id. Reaproveitá-la no painel
//     do professor com o MESMO id criaria dois elementos homônimos, e o
//     getElementById devolveria o do ALUNO — que está escondido. A lista
//     apareceria vazia sem erro nenhum.
//  2. o agrupamento por área insere títulos dentro de uma grade de 3 colunas
//     (`.g3`). Sem `grid-column:1/-1`, cada título ocuparia uma célula de um
//     terço e a lista sairia intercalada com os cards.
//  3. o percentual do perfil profissional tem de sair sobre quem INFORMOU, não
//     sobre o total de alunos — senão os percentuais não fecham em 100%.
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
const semComentarios = SRC.replace(/^\s*\/\/.*$/gm, '');

// ---- 1. ⚠️ FAVORITOS NO PAINEL DO PROFESSOR --------------------------------
{
  ok('renderFavoritos aceita o container', /function renderFavoritos\(host\)\{/.test(semComentarios));
  ok('e usa o host quando recebido', /var el=host\|\|document\.getElementById\('favs-body'\)/.test(semComentarios));
  ok('o professor tem container com id PRÓPRIO', SRC.indexOf("id=\"adm-favs-body\"") > 0);
  ok('o id do professor difere do id do aluno', SRC.indexOf('id="adm-favs-body"') !== SRC.indexOf('id="favs-body"'));
  // Desde 29/11/2026 o item é ícone de traço + rótulo (menu do professor no formato novo).
  ok('há botão de Favoritos na navegação do professor', /data-asec="favs"><svg class="sb-ic"[^>]*>[\s\S]*?<\/svg><span class="sb-tx">Favoritos<\/span>/.test(SRC));
  ok('a seção despacha para admFavsHTML', /sec==='favs'\)m\.innerHTML=admFavsHTML\(\)/.test(semComentarios));
  ok('e renderiza a lista no container do professor',
     /sec==='favs'\)\{\s*try\{renderFavoritos\(document\.getElementById\('adm-favs-body'\)\)/.test(semComentarios));
  ok('o título da seção existe', /favs:'Favoritos'/.test(SRC));
  // Ao (des)favoritar com o painel do professor aberto, a lista dele redesenha.
  ok('a estrela redesenha o painel do professor', /getElementById\('adm-favs-body'\);if\(af\)renderFavoritos\(af\)/.test(semComentarios));
}

// ---- 2. ⚠️ CALCULADORAS POR ÁREA -------------------------------------------
{
  ok('o grid é montado por área', /var areas=\[\],porArea=\{\}/.test(semComentarios));
  ok('a ordem das áreas segue a primeira aparição, não alfabética',
     semComentarios.indexOf('areas.sort(') < 0 && /areas\.push\(a\)/.test(semComentarios));
  ok('o card não repete mais a área (já é o título do grupo)',
     semComentarios.indexOf("esc(c.area)+'</div><div style=\"font-size:.71rem") < 0);
  // 30/11/2026: cada área é um painel; os painéis se encaixam em colunas (sem as réguas entre os temas).
  ok('os painéis ocupam a linha inteira da grade, em colunas', /\.calc-areas\{grid-column:1\/-1;min-width:0;columns:3 300px;column-gap:1rem\}/.test(SRC));
  ok('o painel da área não se parte entre colunas', /\.calc-area\{display:inline-block;width:100%;break-inside:avoid/.test(SRC));
  ok('a sub-grade colapsa em 1 coluna no celular', /\.g2,\.g3,\.g4,\.calc-area-grid\{grid-template-columns:1fr\}/.test(SRC));
  ok('o grupo mostra a contagem', /n=ix\.porArea\[a\]\.length;/.test(semComentarios) && /<span class="calc-area-n">'\+n\+'<\/span>/.test(semComentarios));

  // ---- filtro de área em CAIXA acima da lista (11/11/2026: era fileira de abas) ----
  ok('caixa de área com "Todas" e uma opção por área, com contagem',
     /filtroCaixaHTML\('Área',\s*'calcarea',\s*\[\{v:'',t:'Todas as áreas \('\+CALCS\.filter\(calcVisivel\)\.length\+'\)'\}\]\.concat\(ix\.areas\.map\(function\(a\)\{return \{v:a,t:a\+' \('\+ix\.porArea\[a\]\.length\+'\)'\};\}\)\)/.test(semComentarios));
  ok('escolher a área filtra e redesenha', /if\(k==='calcarea'\)\{calcAreaFiltro=v;renderCalcGrid\(\);\}/.test(semComentarios));
  ok('nenhuma aba de área sobrou', !/data-calcarea/.test(semComentarios));
  // ⚠️ Trocar de aba NÃO pode fechar a calculadora aberta: apagaria o resultado
  // que a pessoa está lendo. renderCalcGrid só mexe no grid, nunca em activeCalc.
  ok('o filtro não mexe em activeCalc',
     (function(){
       const i = semComentarios.indexOf('function renderCalcGrid()');
       const j = semComentarios.indexOf('\nfunction ', i + 1);   // até o fim DESTA função
       return i > 0 && j > i && semComentarios.slice(i, j).indexOf('activeCalc=') < 0;
     })());

  // ---- a calculadora ocupa a tela sozinha (pedido do professor, 31/07) -------
  // ⚠️ O QUE ESTE BLOCO EXISTE PARA PEGAR: a grade é escondida ao abrir. Se
  // alguém remover o `display=''` de `renderCalcGrid` ou de `closeCalc`, a aba
  // Calculadoras fica em BRANCO — grade escondida e nenhuma calculadora aberta —
  // e o defeito só aparece depois de navegar para fora e voltar, que é
  // exatamente o caminho que ninguém testa à mão.
  ok('abrir esconde a grade',
     /function openCalc\(id\)\{[\s\S]{0,400}?calcEl\('#calc-grid'\);if\(grid\)grid\.style\.display='none'/.test(semComentarios));
  ok('voltar mostra a grade de novo',
     (function(){
       const i = semComentarios.indexOf('function closeCalc()');
       const j = semComentarios.indexOf('\nfunction ', i + 1);
       return i > 0 && semComentarios.slice(i, j).indexOf("grid.style.display=''") > 0;
     })());
  ok('redesenhar a grade também a torna visível',
     (function(){
       const i = semComentarios.indexOf('function renderCalcGrid()');
       const j = semComentarios.indexOf('\nfunction ', i + 1);
       return i > 0 && semComentarios.slice(i, j).indexOf("el.style.display=''") > 0;
     })());
  // O botão é de VOLTAR e fica FORA do cartão — dentro do card-head ele lê como
  // "fechar este bloco", que é o que ele era antes ("✕ Minimizar").
  ok('o botão diz Voltar, não Minimizar',
     semComentarios.indexOf('← Voltar') > 0 && semComentarios.indexOf('✕ Minimizar') < 0);
  // 24/10/2026: um terceiro caminho, o da calculadora de tela própria (`render`,
  // a de risco CV da SBC 2025) — também com o botão antes do cartão.
  ok('o botão de voltar vem antes do cartão',
     (semComentarios.match(/det\.innerHTML=closeBtn\+'<div class="card">/g) || []).length === 3, 'esperava 3 (comum, external e tela própria)');
  // Voltar recoloca a rolagem no CARTÃO que estava aberto, não no topo da lista.
  ok('voltar volta para o cartão de origem', /querySelector\('\[data-calc="'\+anterior\+'"\]'\)/.test(semComentarios));
  ok('com uma área filtrada, o painel dela ocupa uma coluna só', /calc-areas'\+\(calcAreaFiltro\?' um':''\)/.test(semComentarios) && /\.calc-areas\.um\{columns:1/.test(SRC));
  ok('área inexistente cai em "Todas"', /ix\.areas\.indexOf\(calcAreaFiltro\)<0\)calcAreaFiltro=''/.test(semComentarios));
  // ⚠️ `min-width:0` na faixa de abas. Em tela estreita o .pill-tab-row vira
  // nowrap + overflow-x:auto; como item de grade, o padrão `min-width:auto` faz
  // o item se recusar a encolher abaixo do conteúdo, e as 9 abas em linha única
  // empurravam a GRADE INTEIRA para além da largura da tela — descrições dos
  // cards cortadas à direita no iPhone. Sem esta regra o defeito volta, e volta
  // sem erro nenhum: só quebra o layout no celular.
  ok('a faixa de abas ocupa a linha inteira E pode encolher',
     /\.calc-pills-wrap\{grid-column:1\/-1;min-width:0\}/.test(SRC));
  ok('a sub-grade também pode encolher', /\.calc-area-grid\{min-width:0\}/.test(SRC));
  ok('a caixa de filtro não passa da largura do container', /\.filtro-caixa\{display:flex;flex-direction:column;gap:\.28rem;flex:0 1 19rem;min-width:12rem;max-width:100%\}/.test(SRC));
  ok('as abas rolam na horizontal no celular', /\.pill-tab-row\{overflow-x:auto;flex-wrap:nowrap/.test(SRC));

  // ---- ⚠️ A COR VEM DO MURAL, não de uma paleta nova ------------------------
  // Agora que as áreas são as subespecialidades, inventar cor aqui faria Lípides
  // ser vermelho no Mural e outra coisa nas Calculadoras. `muralSubMeta` é a
  // fonte única — se alguém trocar por um mapa local, a leitura de cor deixa de
  // valer entre as telas e nada quebra visivelmente para avisar.
  ok('o painel usa muralSubMeta', /var meta=muralSubMeta\(a\),n=ix\.porArea\[a\]\.length;/.test(semComentarios));
  ok('não há paleta local nas calculadoras',
     (function(){
       const i = semComentarios.indexOf('function renderCalcGrid()');
       const j = semComentarios.indexOf('\nfunction ', i + 1);
       const b = semComentarios.slice(i, j);
       // Cor hexadecimal literal — `'#calc-grid'` é seletor, não cor.
       return !/#[0-9a-f]{3}\b|#[0-9a-f]{6}\b/i.test(b) && b.indexOf('CORES') < 0;
     })());
  // 30/11/2026: a cor da área foi para o ícone do cartão (meta.tag), no lugar da faixa grossa à esquerda.
  ok('o painel recebe a cor da área no ícone do cabeçalho', /<span class="calc-area-ico '\+meta\.tag\+'" aria-hidden="true">'\+calcAreaIcone\(a\)/.test(semComentarios));
  // A caixa de área (11/11/2026) não leva ponto: <option> não aceita marcação. O ponto
  // colorido segue no título de cada grupo.
  ok('o ícone do painel é o da subespecialidade (dirSubIcon), com os das áreas que só existem aqui', /function calcAreaIcone\(a\)\{/.test(semComentarios) && /return dirSubIcon\(a\);/.test(semComentarios));
  // A borda existe SEMPRE, mesmo sem cor mapeada: sem ela os grupos ficariam
  // com alinhamento diferente entre si.
  ok('o painel tem borda fina e cantos arredondados (sem a faixa colorida)', /\.calc-area\{[^}]*border:1px solid var\(--bd\);border-radius:16px/.test(SRC) && !/\.calc-card\{border-left:3px/.test(SRC));
  ok('o ponto herda a cor da classe de subespecialidade', /\.calc-dot\{display:inline-block/.test(SRC));

  // ---- ⚠️ AS ÁREAS SÃO AS SUBESPECIALIDADES, não rótulos de disciplina -------
  // Reatribuição ditada pelo professor (29/07), calculadora a calculadora. As
  // áreas antigas ("Risco cardiovascular", "Antropometria", "Lipidologia",
  // "Função renal", "Fígado (MASLD)", "Crescimento") eram nomes de assunto e não
  // batiam com as subespecialidades do resto da plataforma — o aluno procurava
  // FIB-4 em Obesidade e não achava.
  const bloco = SRC.slice(SRC.indexOf('var CALCS=['), SRC.indexOf('\n];', SRC.indexOf('var CALCS=[')));
  const areaDe = {};
  const re = /\{id:'([^']+)',name:'[^']*',area:'([^']*)'/g;
  let m;
  while ((m = re.exec(bloco))) areaDe[m[1]] = m[2];

  const esperado = {
    riscocv: 'Lípides', prevent: 'Lípides', prevent30: 'Lípides', ldl: 'Lípides',
    imc: 'Obesidade', trajpeso: 'Obesidade', pep: 'Obesidade', sophia: 'Obesidade', fib4: 'Obesidade', cliques: 'Obesidade', reganhoglp1: 'Obesidade',
    bsa: 'Endocrinologia Pediátrica', alvo: 'Endocrinologia Pediátrica', zha: 'Endocrinologia Pediátrica',
    velcresc: 'Endocrinologia Pediátrica', idcorr: 'Endocrinologia Pediátrica',
    ckdepi: 'Diabetes', drc: 'Diabetes', homa: 'Diabetes',
    nacorr: 'Distúrbios hidroeletrolíticos', osmol: 'Distúrbios hidroeletrolíticos',
    cacorr: 'Osteometabolismo', trp: 'Osteometabolismo', tmpgfr: 'Osteometabolismo', frax: 'Osteometabolismo',
    cortic: 'Adrenal', lt4: 'Tireoide'
  };
  Object.keys(esperado).forEach(function (id) {
    ok('"' + id + '" está em ' + esperado[id], areaDe[id] === esperado[id], String(areaDe[id]));
  });
  // 24 desde 24/10/2026: entrou "Risco CV e metas — SBC 2025" (riscocv), em Lípides.
  // 25 desde 02/11/2026: entrou "Semaglutida: dose em cliques" (cliques), em Obesidade.
  // 26 desde 15/11/2026: entrou o piloto "Reganho de peso após semaglutida ou tirzepatida
  // (Mayo Clinic)" (reganhoglp1), em Obesidade, visível só para professores.
  // 27 desde 18/11/2026: entrou "Trajetória do peso no tratamento" (trajpeso), em Obesidade.
  ok('as 27 calculadoras estão mapeadas', Object.keys(areaDe).length === 27, String(Object.keys(areaDe).length));
  ['Risco cardiovascular', 'Antropometria', 'Lipidologia', 'Função renal', 'Fígado (MASLD)', 'Crescimento'].forEach(function (velha) {
    ok('nenhuma calculadora ficou em "' + velha + '"',
       Object.keys(areaDe).every(function (id) { return areaDe[id] !== velha; }));
  });
}

// ---- 3. ⚠️ PERFIL PROFISSIONAL NO ANALYTICS --------------------------------
{
  ok('busca a RPC do perfil', /rpc\('endodirect_admin_overview_perfil'\)/.test(semComentarios));
  ok('falha da RPC não derruba o Analytics', /catch\(function\(\)\{admPerfilPro=null;\}\)/.test(semComentarios));
  // 29/11/2026: "Quem são os alunos" põe o perfil e a origem lado a lado (perfil à esquerda).
  ok('o card entra na página antes da origem geográfica',
     semComentarios.indexOf("'<div class=\"adm-g2\">'+perfilHtml+'<div class=\"adm-col\">'+geoHtml+'</div></div>'") > 0);
  // O denominador é quem informou.
  ok('o percentual usa comPerfil como denominador', /comPerfil\?Math\.round\(n\(x\.n\)\/comPerfil\*100\)/.test(semComentarios));
  ok('e não usa o total de alunos', semComentarios.indexOf('n(x.n)/n(ov.alunos)') < 0);
  ok('quem não informou é declarado', /aluno\(s\) sem esse campo/.test(SRC));
  ok('há estado vazio explicando de onde vem o dado', /Ainda sem perfil informado/.test(SRC));
  ok('os quatro perfis têm cor', /'Endocrinologista':'var\(--blue\)'/.test(SRC) && /'Residente':'var\(--grn\)'/.test(SRC)
     && /'Estudante':'var\(--gold\)'/.test(SRC) && /'Outros':'var\(--pur\)'/.test(SRC));
}

// ---- 4. o `extra` das calculadoras (gráfico/tabela) ------------------------
{
  ok('calcUpdate chama o extra', /typeof c\.extra==='function'/.test(semComentarios));
  ok('erro no extra não derruba o número', /try\{extra=c\.extra\(s,v\)\|\|'';\}catch\(e\)\{extra='';\}/.test(semComentarios));
  ok('o extra é anexado depois do resultado', /<\/span><\/div><\/div>'\+extra;/.test(semComentarios));
}

console.log(bad ? '\nFALHOU: ' + bad : '\n✓ painel do professor: Favoritos com container próprio, calculadoras por área, perfil profissional sobre quem informou');
process.exit(bad ? 1 : 0);
