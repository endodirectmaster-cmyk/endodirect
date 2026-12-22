// Regressão: enunciado em parágrafos e sem a subespecialidade para o aluno (22/12/2026). Professor, vendo a prévia de um
// caso do TEEM: "Com a proposta fica bem melhor. Só omitir a subespecialidade [...]. Não precisa aparecer para o aluno."
//  - o caso clínico saía num bloco só: o site juntava as linhas do caderno da prova e as perguntas A), B), C) no meio;
//  - a quebra do fim da coluna vira espaço; ficam o parágrafo, a linha curta e o começo de item;
//  - nenhum texto se perde e o HTML do enunciado segue escapado;
//  - "(Neuroendocrinologia)" sai do título para o aluno e continua no painel do professor.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = [];
function ok(c, m) { if (!c) falhas.push(m); }
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) throw new Error('função ' + nome + ' não encontrada');
  return html.slice(i, html.indexOf('\n}', i) + 2);
}
const linhaDe = (nome) => html.split('\n').find((l) => l.startsWith('function ' + nome + '('));
const { stemHTML, stemTexto } = new Function(linhaDe('esc') + '\n' + linhaDe('stemTexto') + corpo('stemHTML') + '\nreturn {stemHTML,stemTexto};')();

const caso = 'TEEM 2024 — Caso clínico 8 (Neuroendocrinologia)\n\n'
  + 'Mulher, 26 anos, refere menarca aos 12 anos e apresentou ciclos regulares até os 14 anos,\n'
  + 'quando evoluiu com amenorreia e galactorreia bilateral. Teve diagnóstico de hiperprolactinemia.\n\n'
  + 'DMO: massa óssea adequada.\nCampimetria visual pouco confiável.\n\n'
  + 'A) Qual o diagnóstico clínico do tumor hipofisário da paciente, segundo os exames acima citados?\n'
  + 'B) TSH < 0,1 & T4 livre > 1,8?';
const h = stemHTML(caso), ps = h.split('</p>').filter(Boolean);
ok(ps.length === 4, 'quatro parágrafos (saíram ' + ps.length + ')');
ok(ps[0] === '<p>TEEM 2024 — Caso clínico 8', 'título sem a subespecialidade: ' + ps[0]);
ok(!/Neuroendocrinologia/.test(h), 'a subespecialidade não aparece para o aluno');
ok(/até os 14 anos, quando evoluiu/.test(h), 'a quebra no fim da coluna vira espaço');
ok(/adequada\.<br>Campimetria/.test(h), 'a linha curta mantém a quebra');
ok(/citados\?<br>B\)/.test(h), 'cada pergunta começa na sua linha');
ok(/TSH &lt; 0,1 &amp; T4 livre &gt; 1,8/.test(h), 'o enunciado segue escapado');
const limpo = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, '');
ok(limpo(h) === stemTexto(caso).replace(/\s+/g, ''), 'nenhum texto se perde');
ok(stemHTML('Homem, 40 anos (hipertensão). Qual a conduta?') === 'Homem, 40 anos (hipertensão). Qual a conduta?', 'enunciado de uma linha fica como estava');
ok(stemTexto('Paciente (sexo feminino) com TSH alto') === 'Paciente (sexo feminino) com TSH alto', 'só o título do caso perde o parêntese');
ok(stemHTML('x'.repeat(160) + '\nQual a conduta?').includes('<br>Qual'), 'em texto colado à mão a quebra do autor fica');
ok(stemHTML(null) === '' && stemHTML('') === '', 'enunciado vazio não quebra a tela');

// Todas as telas do aluno passam pelas duas funções; o painel do professor continua com o texto do Banco.
ok(!/<div class="q-stem">'\+esc\(q\.stem\)/.test(html), 'cartão da questão usa stemHTML');
ok(/getElementById\('sf-q-stem'\)\.innerHTML=stemHTML\(q\.stem\)/.test(html), 'simulado usa stemHTML');
ok(/stemHTML\(q\.stem\)/.test(corpo('sfDiscCardHTML')), 'resultado do simulado (discursiva) usa stemHTML');
ok((html.match(/<div class="q-stem-prev">'\+esc\(stemTexto\(q\.stem\)/g) || []).length === 2, 'as duas listas usam stemTexto');
ok(/buscaPlano\(stemTexto\(q\.stem\)\)/.test(html) && /x\.t==='flash'&&x\.sub\?esc\(x\.sub\)/.test(html), 'a busca não mostra a subespecialidade da questão');
ok(/\.q-stem p\+p,\.q-par p\+p\{margin-top:\.8rem\}/.test(html), 'há espaço entre os parágrafos');
ok(!/stemTexto|stemHTML/.test(corpo('admProvasFilter') + linhaDe('admProvaCardHTML')), 'o painel do professor segue com a subespecialidade');

if (falhas.length) { console.error('✗ enunciado em parágrafos:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ enunciado em parágrafos, sem a subespecialidade para o aluno');
