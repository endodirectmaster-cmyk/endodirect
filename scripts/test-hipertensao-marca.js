// Regressão (21/12/2026). Professor: "Sempre trocar na plataforma hipertensa por portadora de hipertensão ou com
// hipertensão [...] Entra na mesma linha de obeso. E a outra coisa, se tiver o nome da medicação, colocar [...] o
// símbolo de marca registrada." Confere que a regra está onde o texto nasce (IA, Mural, radar, skills) e que as
// ferramentas que conferem o texto das rotinas acusam os dois casos.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..');
const ler = (f) => fs.readFileSync(path.join(raiz, f), 'utf8');
let falhas = 0;
function ok(nome, cond) { if (cond) console.log('✓ ' + nome); else { falhas++; console.error('✗ ' + nome); } }

// 1) Regras de autoria da IA (todos os geradores, inclusive a Questão do Dia).
const html = ler('index.html');
const ia = html.slice(html.indexOf('var CLINICAL_AUTHORING=['), html.indexOf('var CLINICAL_GUIDELINES='));
ok('regra 6 da IA proíbe "hipertenso(a)" e pede "com hipertensão"', /6\. LINGUAGEM CENTRADA NA PESSOA[^\n]*"hipertensa"[^\n]*com hipertensão/.test(ia));
ok('regra 11 da IA pede ® no nome comercial (ex.: Foundayo®)', /11\. NOME COMERCIAL[^\n]*marca registrada[^\n]*Foundayo®/.test(ia));

// 2) Texto do index.html fora do núcleo CLINICAL_GUIDELINES e fora de comentário: sem "hipertenso(a)" para a pessoa.
const i = html.indexOf('var CLINICAL_GUIDELINES=');
const j = html.indexOf("';\n", html.indexOf('\n', i + 1) + 1);
const semNucleo = html.slice(0, i) + html.slice(j);
const achados = [];
semNucleo.split('\n').forEach((l, n) => {
  if (/^\s*\/\//.test(l) || /LINGUAGEM CENTRADA NA PESSOA/.test(l)) return;
  const sem = l.replace(/\/\/.*$/, (m) => (/['"`]/.test(m) ? m : ''));
  const re = /(^|[^a-zà-ú\-])(hipertens[oa]s?)(?![a-zà-ú])/gi;
  let m;
  while ((m = re.exec(sem))) achados.push((n + 1) + ': …' + sem.slice(Math.max(0, m.index - 40), m.index + 40) + '…');
});
ok('index.html sem "hipertenso(a)" para a pessoa' + (achados.length ? ':\n   ' + achados.join('\n   ') : ''), !achados.length);

// 2b) Núcleo CLINICAL_GUIDELINES e base de referência da IA (lib/clinical-deep-data.js): trocados com o OK do
// professor em 21/12/2026 ("Mude só as ocorrências, as 9 ocorrências de hipertensos"). Ficam "anti-hipertensivo" e
// "crise hipertensiva" (outra palavra).
const nucleo = html.slice(i, j);
const deep = ler('lib/clinical-deep-data.js');
const reH = /(^|[^a-zà-ú\-])(hipertens[oa]s?)(?![a-zà-ú])/gi;
const sobra = [];
[['CLINICAL_GUIDELINES', nucleo], ['lib/clinical-deep-data.js', deep]].forEach(([nome, t]) => {
  let m; reH.lastIndex = 0;
  while ((m = reH.exec(t))) sobra.push(nome + ': …' + t.slice(Math.max(0, m.index - 40), m.index + 40) + '…');
});
ok('núcleo e base de referência da IA sem "hipertenso(a)"' + (sobra.length ? ':\n   ' + sobra.join('\n   ') : ''), !sobra.length);

// 3) Mural: o SISTEMA pede as duas regras e o temVetada barra "hipertenso(a)" para a pessoa.
const M = require(path.join(raiz, 'lib', 'mural-artigo.js'));
const mural = ler('lib/mural-artigo.js');
ok('SISTEMA do Mural pede "pessoa com hipertensão" e ® no nome comercial', /hipertenso\(a\)/.test(mural) && /Foundayo®/.test(mural));
[['hipertensa controlada com losartana', true], ['pacientes hipertensos', true], ['IMC 34,1 kg/m², hipertensa', true],
  ['ratos espontaneamente hipertensos', false], ['crise hipertensiva', false], ['anti-hipertensivo', false],
  ['pessoa com hipertensão', false], ['emergência hipertensiva', false], ['adultos pré-hipertensos', true],
  ['pessoas com pré-hipertensão', false]].forEach(([t, esp]) => {
  ok('temVetada("' + t + '") = ' + esp, M.temVetada(t) === esp);
});

// 4) Radar e skills carregam a regra.
ok('prompt do radar pede ® e veta "hipertenso(a)"', /Foundayo®/.test(ler('.claude/skills/mural-claude-code/radar.js')) && /hipertenso\(a\)/.test(ler('.claude/skills/mural-claude-code/radar.js')));
['.claude/skills/mural-claude-code/SKILL.md', '.claude/skills/diretriz-nova-pubmed/SKILL.md', '.claude/skills/trilha-aula-emc/SKILL.md'].forEach((f) => {
  const t = ler(f);
  ok(f + ' tem as duas regras', /hipertenso\(a\)/.test(t) && /Foundayo®/.test(t));
});

// 5) pente-ia.js acusa os dois casos e deixa passar o texto certo.
const os = require('os');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hip-marca-'));
const ruim = path.join(tmp, 'ruim.txt'), bom = path.join(tmp, 'bom.txt');
fs.writeFileSync(ruim, 'Mulher hipertensa controlada. Inicia orforglipron (Foundayo) 0,8 mg.');
fs.writeFileSync(bom, 'Mulher com hipertensão controlada por losartana. Inicia orforglipron (Foundayo®), depois Puran T4®, Wegovy HD®, Glifage XR® e Onswik™. Ratos espontaneamente hipertensos. Crise hipertensiva e anti-hipertensivo.');
function pente(f) { try { return { code: 0, out: execFileSync('node', [path.join(raiz, 'scripts', 'pente-ia.js'), f], { encoding: 'utf8' }) }; } catch (e) { return { code: e.status, out: String(e.stdout || '') }; } }
const r1 = pente(ruim), r2 = pente(bom);
ok('pente-ia acusa "hipertensa"', r1.code === 1 && /hipertenso\/hipertensa/.test(r1.out));
ok('pente-ia acusa "Foundayo" sem ®', r1.code === 1 && /nome comercial sem ®/.test(r1.out));
ok('pente-ia deixa passar o texto certo', r2.code === 0);
fs.rmSync(tmp, { recursive: true, force: true });

if (falhas) { console.error(falhas + ' falha(s) em test-hipertensao-marca'); process.exit(1); }
console.log('test-hipertensao-marca: tudo certo');
