#!/usr/bin/env node
// PODCASTS: DESCRIÇÃO EM PARÁGRAFOS E JUSTIFICADA (14/11/2026).
//
// Print do professor na aba Podcasts (FD 106, 107 e 108): "Deixar em modo justificado. As frases
// ficaram todas juntas. Separar em parágrafos." O feed do Spotify manda a descrição em HTML (<p>,
// <br>); a importação tirava as tags SEM pôr quebra ("endodirect.com.brReferencias:Davies") e
// cortava em 500 caracteres no meio da palavra ("2026-2.Eri").
//
// 🧨 Os modos de quebrar isto em silêncio:
//  - a importação voltar a colar os parágrafos ou a cortar em 500 no meio da palavra;
//  - a atualização diária reescrever uma descrição editada à mão pelo professor;
//  - a tela voltar a mostrar a descrição corrida, colada na data, sem justificar;
//  - a descrição antiga (já gravada colada) continuar ilegível até a próxima importação.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const pod = require('../lib/podcasts');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (n, c, d) => { if (!c) { bad++; console.log('  ✗ ' + n + (d ? ' — ' + d : '')); } };
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let j = html.indexOf('{', i), n = 0;
  for (; j < html.length; j++) { if (html[j] === '{') n++; else if (html[j] === '}') { n--; if (!n) break; } }
  return html.slice(i, j + 1);
}

// ── 1. Importação do feed ────────────────────────────────────────────────────────────────
const refs = Array.from({ length: 30 }, (_, i) => '<p>Autor ' + i + ' et al., Revista Exemplo de Endocrinologia ' + (1990 + i) + '.</p>').join('');
const xml = '<rss><channel><title>Endodirect</title><item><title>FD 107 - Metformina</title>'
  + '<enclosure url="https://exemplo/fd107.mp3" type="audio/mpeg"/><pubDate>Thu, 29 Oct 2026 10:00:00 GMT</pubDate>'
  + '<description><![CDATA[<p>Neste FD discutimos o SMARTEST trial. Siga @endodirect e acesse: endodirect.com.br</p><p>Referencias:</p>'
  + '<p>Davies MJ, et al. Management of Type 2 Diabetes, 2026.<br>Sociedade Brasileira de Diabetes. Diretriz SBD 2026.</p>' + refs + ']]></description></item>'
  + '<item><title>FD 106</title><enclosure url="https://exemplo/fd106.mp3"/><description>&lt;p&gt;Hipoglicemia artefatual.&lt;/p&gt;&lt;p&gt;Acesse: endodirect.com.br&lt;/p&gt;</description></item>'
  + '</channel></rss>';
const eps = pod.parseFeed(xml).episodes;
const d107 = eps[0].desc;
ok('🧨 cada <p>/<br> do feed vira quebra de linha (nada colado)', /endodirect\.com\.br\nReferencias:\nDavies MJ/.test(d107) && /2026\.\nSociedade/.test(d107), JSON.stringify(d107.slice(0, 200)));
ok('🧨 sem o corte em 500 caracteres: as referências chegam (até ~2.000)', d107.length > 500 && /Autor 29 et al\./.test(d107), String(d107.length));
ok('HTML escapado no feed (&lt;p&gt;) também vira parágrafo', eps[1].desc === 'Hipoglicemia artefatual.\nAcesse: endodirect.com.br', JSON.stringify(eps[1].desc));
const longo = pod.descTexto('<p>' + 'palavra '.repeat(400) + '</p>');
ok('descrição enorme é cortada numa palavra inteira, com "…"', longo.length <= 2001 && /palavra…$/.test(longo), JSON.stringify(longo.slice(-20)));

// ── 2. Atualização diária: conserta a descrição colada, não mexe na editada ─────────────
const velhos = [
  { title: 'FD 107 - Metformina', tipo: 'rss', audio: 'https://exemplo/fd107.mp3', desc: 'Neste FD discutimos o SMARTEST trial. Siga @endodirect e acesse: endodirect.com.brReferencias:Davies MJ, et al. Management of Type 2 Diabetes, 2026.Sociedade Brasileira de Diabetes. Diretriz SBD 2026.Autor 0 et al., Revista Exemplo de Endocrinologia 1990.Autor 1 et al., Rev' },
  { title: 'FD 106', tipo: 'rss', audio: 'https://exemplo/fd106.mp3', desc: 'Texto que o professor reescreveu à mão.' },
  { title: 'Spotify manual', tipo: 'spotify', src: 'https://open.spotify.com/episode/x', desc: 'Hipoglicemia artefatual.Acesse' },
];
const m = pod.mergePodcasts(velhos, eps, '');
ok('🧨 a descrição colada (e cortada) do episódio do feed ganha os parágrafos completos', m.updated === 1 && m.podcasts[0].desc === d107, JSON.stringify(m.podcasts[0].desc.slice(0, 120)));
ok('🧨 descrição editada à mão NÃO é reescrita', m.podcasts[1].desc === 'Texto que o professor reescreveu à mão.');
ok('episódio que não veio do feed não muda; nenhum episódio novo duplicado', m.podcasts[2].desc === 'Hipoglicemia artefatual.Acesse' && m.added === 0 && m.podcasts.length === 3);
const ent = pod.mergePodcasts([{ title: 'FD 1', tipo: 'rss', audio: 'https://exemplo/fd1.mp3', desc: 'Siga.&nbsp;Minutagem:Caso (01:00)Revisão &amp; meta' }],
  [{ title: 'FD 1', audio: 'https://exemplo/fd1.mp3', desc: 'Siga.\nMinutagem:\n• Caso (01:00)\n• Revisão & meta' }], '');
ok('🧨 o texto antigo com &nbsp;, &amp; e sem os "•" das listas conta como o mesmo texto (62 descrições cortadas no print)', ent.updated === 1, JSON.stringify(ent.podcasts[0].desc));
ok('a atualização diária grava quando só a descrição mudou', /merged\.added > 0 \|\| merged\.updated > 0/.test(fs.readFileSync(path.join(__dirname, '..', 'lib', 'podcasts.js'), 'utf8')));
// 21/12/2026: o "Importar episódios" do painel saiu (o feed do Spotify traz a versão incompleta do episódio; o episódio
// entra pelo arquivo de áudio, ver test-podcast-arquivo.js). A regra da descrição continua em lib/podcasts.js (acima).
ok('o painel não importa mais o feed do Spotify (botão e campos do RSS fora do index.html)', !/btn-adm-rss-import|adm-pod-rss/.test(html));

// ── 3. A tela do aluno ───────────────────────────────────────────────────────────────────
const ctx = {};
vm.createContext(ctx);
vm.runInContext((html.match(/\nvar POD_ABERTURA=[^\n]*\n/) || [''])[0]
  + ['esc', 'podSemAbertura', 'podDescParagrafos', 'podDescLinhaHTML', 'podDescHTML'].map(corpo).join('\n'), ctx);
const antigo107 = 'Neste FD discutimos sobre o uso da metformina no tratamento do diabetes tipo 2, as recomendações das atuais diretrizes de tratamento (SBD, ADA/EASD) e o mais recente estudo - SMARTEST trial. Siga @endodirect e acesse: endodirect.com.brReferencias:Davies MJ, et al. Management of Type 2 Diabetes, 2026: A Consensus Report by ADA/EASD. Diabetes Care. 2026. DOI: 10.2337/dci26-0141.Sociedade Brasileira de Diabetes. Manejo do Diabetes Mellitus Tipo 2. Diretriz SBD 2026.';
const antigo106 = 'Neste FD vamos discutir sobre um tema frequente na prática clínica hospitalar: quando a glicemia capilar vem falsamente baixa, também conhecido como hipoglicemia artefatual.Acesse: endodirect.com.br e siga @endodirectReferencias:Cryer et al., J Clin Endocrinol Metab 2009Sacks et al., Clin Chem 2023Gambino et al., Clin Chem 2009';
const p107 = ctx.podDescParagrafos(antigo107), p106 = ctx.podDescParagrafos(antigo106);
ok('🧨 descrição já gravada colada (FD 107 do print) sai em parágrafos', p107.length === 4 && /^Referencias:$/.test(p107[1]) && /^Davies MJ/.test(p107[2]) && /^Sociedade Brasileira/.test(p107[3]), JSON.stringify(p107));
ok('🧨 FD 106 do print: "artefatual." / "Acesse:" / "Referencias:" / uma referência por linha', p106.length === 6 && /artefatual\.$/.test(p106[0]) && /^Acesse:/.test(p106[1]) && /@endodirect$/.test(p106[1]) && /^Cryer .* 2009$/.test(p106[3]) && /^Sacks .* 2023$/.test(p106[4]), JSON.stringify(p106));
ok('não quebra endereço nem "et al."', ctx.podDescParagrafos('Acesse: endodirect.com.br e siga. Davies MJ, et al. Diabetes Care.').length === 1);
ok('descrição nova (com quebras) é respeitada como veio', ctx.podDescParagrafos('A.\nB\n\nC').length === 3);
const h = ctx.podDescHTML(antigo107);
ok('cada parágrafo num <p>, "Referências:" como título', /^<div class="pod-desc"><p>Neste FD/.test(h) && /<p class="pod-desc-ref">Referencias:<\/p>/.test(h), h.slice(0, 160));
ok('texto escapado (sem HTML do feed na tela)', ctx.podDescHTML('<b>x</b>').indexOf('<b>') < 0);
ok('🧨 a lista de podcasts do aluno usa a descrição formatada, fora da linha da data', /pt=podDescPartes\(p\.desc\)/.test(corpo('podCardHTML')) && /'<div class="pod-desc">'\+pt\.texto\.map\(podDescLinhaHTML\)/.test(corpo('podCardHTML')) && /<details class="pod-refs">/.test(corpo('podCardHTML')) && !/esc\(p\.desc/.test(corpo('podCardHTML')));
// 08/12/2026: justificado continua; a hifenização saiu da plataforma inteira.
ok('🧨 justificado, sem hifenização, parágrafos separados', /\.pod-desc\{[^}]*text-align:justify[^}]*hyphens:none/.test(html) && /\.pod-desc p\{margin:0 0 \.4rem\}/.test(html));

// ── 4. Cartão do PAINEL DO PROFESSOR (16/11/2026; print do FD 109: "melhorar a formatação aqui no
//    podcast"). Texto em parágrafos, "Acesse/Siga" numa linha à parte e as referências numa lista
//    recolhida, um item por referência. ───────────────────────────────────────────────────────────
{
  const cx = {};
  vm.createContext(cx);
  const cab = (html.match(/\nvar POD_REF_CAB=[^\n]+\n/) || [''])[0];
  ok('POD_REF_CAB existe', !!cab);
  vm.runInContext(cab + (html.match(/\nvar POD_ABERTURA=[^\n]*\n/) || [''])[0]
    + ['podSemAbertura', 'podDescParagrafos', 'podDescPartes'].map(corpo).join('\n'), cx);
  const fd109 = 'Neste FD discutimos a meta pressórica.\nAcesse: endodirect.com.br\nSiga: @endodirect\nReferencias usadas:\n\n• Santo K, et al. OPTIMAL-DIABETES. N Engl J Med. 2026.\n\n• Bi Y, et al. BPROAD. N Engl J Med. 2025;392:1155-67.';
  let r = cx.podDescPartes(fd109);
  ok('🧨 FD 109: texto, links e 2 referências sem o "•"', r.texto.length === 1 && r.links.length === 2 && r.refs.length === 2 && r.refs[0] === 'Santo K, et al. OPTIMAL-DIABETES. N Engl J Med. 2026.', JSON.stringify(r));
  r = cx.podDescPartes(antigo106);
  ok('FD 106 (colado, sem "•"): uma referência por linha', r.refs.length === 3 && /^Cryer/.test(r.refs[0]) && r.links.length === 1, JSON.stringify(r));
  r = cx.podDescPartes('Texto.\nPrincipais referencias:\nADA. Standards 2026.\nSBD. Diretriz 2026.');
  ok('"Principais referencias:" também abre a lista', r.refs.length === 2 && r.texto.length === 1, JSON.stringify(r));
  r = cx.podDescPartes('Texto.\nReferências: • A, 2020. • B, 2021. • C, 2022.');
  ok('"• a • b • c" numa linha só vira três itens', r.refs.length === 3 && r.refs[2] === 'C, 2022.', JSON.stringify(r));
  r = cx.podDescPartes('Só um texto sobre referências cruzadas.');
  ok('sem cabeçalho de referências: tudo é texto', r.refs.length === 0 && r.texto.length === 1);

  // 🧨 ABERTURA REPETIDA (08/12/2026, corrigida no mesmo dia). A 1ª versão do POD_ABERTURA tinha
  // [^,.:;]* guloso: numa descrição de UMA frase ele comia tudo e sobrava vazio (a abertura ficava
  // na tela, como o professor viu no painel); em duas ou mais, levava a 1ª frase inteira e o assunto
  // sumia. Os modos de quebrar isto em silêncio são voltar a engolir a frase ou parar de tirar nada.
  const ab = (t) => cx.podDescPartes(t).texto[0];
  ok('🧨 "Neste FD abordamos X" (uma frase só) perde SÓ a abertura',
    ab('Neste FD abordamos os resultados de um estudo recente sobre a suspensão do AGLP-1.')
      === 'Os resultados de um estudo recente sobre a suspensão do AGLP-1.', ab('Neste FD abordamos os resultados de um estudo recente sobre a suspensão do AGLP-1.'));
  ok('🧨 com duas frases, a 1ª frase NÃO é apagada junto com a abertura',
    ab('Neste FD abordamos a cetoacidose diabética. O consenso de 2024 mudou o corte glicêmico.')
      === 'A cetoacidose diabética. O consenso de 2024 mudou o corte glicêmico.');
  ok('"No FD de hoje falamos sobre X" também perde a abertura e o "sobre"',
    ab('No FD de hoje falamos sobre a prescrição de tirzepatida na apneia do sono.')
      === 'A prescrição de tirzepatida na apneia do sono.');
  ok('descrição que NÃO começa com a fórmula fica intacta',
    ab('O risco tromboembólico na Síndrome de Cushing e a necessidade de profilaxia.')
      === 'O risco tromboembólico na Síndrome de Cushing e a necessidade de profilaxia.');
  ok('🧨 sobrou um toco: fica o texto original, nunca um fragmento',
    ab('Neste FD falamos de tudo.') === 'Neste FD falamos de tudo.');
  // 30/11/2026: a lista do painel virou tabela (formato novo); a descrição completa abre na própria linha.
  const card = corpo('admConteudoHTML');
  // 30/11/2026 (tarde): o painel do professor passou a usar o MESMO card do aluno (podCardHTML(p,true)).
  ok('🧨 cartão do painel usa a mesma descrição formatada do aluno (e não a crua)', /podCardHTML\(p,true\)/.test(card) && !/esc\(p\.desc\)/.test(card) && /pt=podDescPartes\(p\.desc\)/.test(corpo('podCardHTML')));
  // 08/12/2026, print do professor na aba Podcasts dele: o card do painel não mostrava a duração,
  // porque só a lista do aluno (renderPodcasts) chamava o observador que pede os metadados.
  const admHook = html.slice(html.indexOf("if(sec==='conteudo'){"));
  ok('🧨 painel do professor também pede os metadados (duração no card)',
    /podDurObservar\(document\.getElementById\('adm-pod-lista'\)\)/.test(admHook.slice(0, 4000)));
  // 🧨 O <audio> sem "controls" é display:none pela folha do próprio navegador (medido no
  // Chromium: rect 0×0, isIntersecting false). Observar o <audio> é observar nada, e foi por isso
  // que a duração não apareceu em cartão nenhum na 1ª tentativa. O alvo tem de ser o CARTÃO.
  const obs = corpo('podDurObservar');
  ok('🧨 o observador da duração mira o cartão, nunca o <audio> escondido',
    /querySelectorAll\('\.pod-card'\)/.test(obs) && !/querySelectorAll\('audio\[data-pod-audio\]'\)/.test(obs)
      && /card\.querySelector\('audio\[data-pod-audio\]'\)/.test(obs), obs.slice(0, 200));
  const comp = corpo('podDescCompletoHTML');
  ok('🧨 referências recolhidas, numeradas', /<details class="pod-refs"><summary>📚 Referências \('\+pt\.refs\.length\+'\)/.test(comp) && /<ol>'\+pt\.refs\.map/.test(comp));
  // Comportamento do HTML montado (aluno e painel).
  const cx2 = {};
  vm.createContext(cx2);
  vm.runInContext(cab + (html.match(/\nvar POD_ABERTURA=[^\n]*\n/) || [''])[0]
    + ['esc', 'podSemAbertura', 'podDescParagrafos', 'podDescPartes', 'podDescLinhaHTML', 'podDescCompletoHTML'].map(corpo).join('\n'), cx2);
  const h = cx2.podDescCompletoHTML(fd109);
  ok('HTML: texto em <p>, links numa linha, 2 referências na lista', /^<div class="pod-desc"><p>Neste FD discutimos a meta pressórica\.<\/p><\/div><div class="pod-links">Acesse: endodirect\.com\.br · Siga: @endodirect<\/div><details class="pod-refs">/.test(h) && (h.match(/<li>/g) || []).length === 2, h.slice(0, 200));
  ok('🧨 HTML escapa o texto, os links e as referências do feed', ['Texto <b>x</b>.', 'Texto.\nAcesse: <b>x</b>', 'Texto.\nReferências:\n• <b>x</b>'].every((t) => !/<b>x<\/b>/.test(cx2.podDescCompletoHTML(t))));
  ok('subespecialidade e Excluir na mesma linha, no pé do card do professor', /<div class="pod-adm-linha"><select class="pod-cat-sel/.test(corpo('podCardAdmHTML')) && /data-adm-delpod="'\+i\+'"/.test(corpo('podCardAdmHTML')));
}

if (bad) { console.log('✗ podcasts (descrição): ' + bad + ' falha(s)'); process.exit(1); }
console.log('✓ podcasts: descrição do feed em parágrafos, justificada, e a já gravada consertada sem tocar na editada');
