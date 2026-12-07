// Proibição e alerta de medicamento entram como Comunicado (02/12/2026).
//
// Professor, sobre a notícia "Anvisa proíbe tirzepatida, retatrutida e GHK-CU sem registro", que a rotina diária
// tinha deixado de fora: *"Esse tipo de notícia é interessante colocá-la como comunicado"*.
//
// A regra de 30/11 só admitia APROVAÇÃO, REGISTRO ou INDICAÇÃO NOVA (Breaking News) e LANÇAMENTO COMERCIAL
// (Comunicado). Proibição não é nenhuma das três, então caía em `fora` — corretamente, pela regra escrita, e é por
// isso que isto é mudança de regra e não conserto de defeito.
//
// 🧨 A FONTE É A AGÊNCIA, NÃO A EMPRESA. Restrição vinda de comunicado de farmacêutica sobre o próprio produto não
// serve: a empresa não anuncia a própria proibição nos mesmos termos. `fonteOficial` devolve 'FDA', 'Anvisa',
// 'empresa' ou '' — e não existe 'agencia' (a 1ª versão deste filtro comparava com 'agencia' e recusaria tudo).
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const news = require(path.join(raiz, 'lib', 'news.js'));
const nt = fs.readFileSync(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'noticias.js'), 'utf8');
const sk = fs.readFileSync(path.join(raiz, '.claude', 'skills', 'mural-claude-code', 'SKILL.md'), 'utf8');
let bad = 0;
const ok = (c, n) => { if (!c) { bad++; console.log('  ✗ ' + n); } };

// ── 1. A categoria existe e é aceita ────────────────────────────────────────
// 07/12/2026: entrou 'resultado' (ensaio de fase 3 divulgado pela empresa, ainda sem artigo) — ver o TRIUMPH-5.
ok(/\['aprovacao', 'lancamento', 'restricao', 'resultado', 'fora'\]/.test(nt), 'a ferramenta aceita "restricao" e "resultado"');
ok(/categoria === 'resultado' && news\.fonteOficial\(c\) !== 'empresa'/.test(nt), 'resultado de ensaio só entra do site oficial da empresa');
ok(/Resultado de ensaio clínico divulgado pela empresa/.test(nt), 'o Comunicado de resultado diz que o dado é da empresa e sem artigo');
ok(/categoria === 'lancamento' \|\| categoria === 'restricao'/.test(nt), 'restrição vira Comunicado, como o lançamento');
ok(/🏷️ Tipo: Restrição ou alerta de medicamento/.test(nt), 'o card traz o tipo "Restrição ou alerta de medicamento"');

// ── 2. 🧨 A fonte tem de ser a agência ──────────────────────────────────────
ok(/\['FDA', 'Anvisa'\]\.indexOf\(news\.fonteOficial\(c\)\) < 0/.test(nt),
  'restrição só entra do site da Anvisa ou da FDA (e o filtro usa os valores que fonteOficial devolve de verdade)');
ok(!/fonteOficial\(c\) !== 'agencia'/.test(nt), 'não sobrou a comparação com "agencia", que não existe');
// Os valores reais, sobre links reais.
[['https://www.fda.gov/news-events/press-announcements/x', 'FDA', true],
  ['https://investor.lilly.com/news-releases/news-release-details/x', 'empresa', false],
  ['https://veja.abril.com.br/saude/x', '', false]].forEach(([link, esperado, aceita]) => {
  const f = news.fonteOficial({ link: link });
  ok(f === esperado, 'fonteOficial de ' + link.slice(8, 38) + ' é "' + esperado + '" (deu "' + f + '")');
  ok((['FDA', 'Anvisa'].indexOf(f) >= 0) === aceita, (aceita ? 'aceita' : 'recusa') + ' restrição de ' + link.slice(8, 38));
});
// Anvisa chega pelo Google News (o gov.br não tem feed): o link é redirecionamento e a origem vem em sourceUrl.
const anvisa = news.fonteOficial({ link: 'https://news.google.com/rss/articles/CBMi0wF',
  sourceUrl: 'https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2026/x', title: 'Anvisa proíbe tirzepatida' });
ok(anvisa === 'Anvisa', 'a Anvisa pelo Google News é reconhecida como agência (deu "' + anvisa + '")');

// ── 3. Breaking News continua só para aprovação ─────────────────────────────
// A troca não pode ter afrouxado o que vai ao banner do topo e ao push do aluno.
const bloco = nt.slice(nt.indexOf("const categoria = ["), nt.indexOf('itens.push(item);'));
ok(/else if \(news\.isBreakingTrusted\(item\)\) item\.pushPendente = true;/.test(bloco),
  'só a aprovação segue para o push (restrição e lançamento caem no else-if)');
ok(/delete item\.breaking;/.test(bloco), 'Comunicado perde a flag breaking (não vai ao banner do topo)');
// 05/12/2026: a aprovação passou a ser rotulada "Breaking News" no buildBreakingItem. Lançamento e restrição
// voltam ao rótulo "Comunicado" aqui — sem isto, proibição da Anvisa apareceria ao aluno como Breaking News.
ok(/item\.tipo = 'Comunicado';/.test(bloco), 'lançamento e restrição voltam ao rótulo Comunicado');
ok(/tipo: 'Breaking News',/.test(fs.readFileSync(path.join(raiz, 'lib', 'news.js'), 'utf8')),
  'aprovação sai do buildBreakingItem rotulada Breaking News');

// 07/12/2026: a etiqueta do texto saía sem acento ("Lancamento/Aprovacao") desde a primeira versão, e é texto
// que o aluno lê. Corrigida com o "pode" do professor; os itens já gravados guardam a grafia antiga.
{ const n = fs.readFileSync(path.join(raiz, 'lib', 'news.js'), 'utf8');
  ok(n.indexOf('Tipo: Lançamento/Aprovação de medicamento') > 0, 'a etiqueta do item leva acento');
  ok(n.indexOf('Tipo: Lancamento/Aprovacao') < 0, 'não sobrou a grafia sem acento'); }

// ── 4. A skill documenta a regra ────────────────────────────────────────────
ok(sk.indexOf('`restricao`') > 0 && /PROIBIÇÃO, SUSPENSÃO, RECOLHIMENTO ou ALERTA/.test(sk), 'SKILL.md descreve a categoria');
ok(/no site da própria agência/.test(sk), 'SKILL.md diz que a fonte é a agência');
ok(!/alerta de segurança, recolhimento, resultado financeiro e outra área = `fora`/.test(sk),
  'SKILL.md não manda mais jogar alerta e recolhimento em "fora" (o modo só notícias foi corrigido junto)');

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('Proibição e alerta da Anvisa/FDA entram como Comunicado; Breaking News segue só para aprovação.');
