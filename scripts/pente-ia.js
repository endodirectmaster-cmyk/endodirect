// Pente de expressão de IA (04/12/2026).
//
// Pedido do professor, ao ler o título "O que o escore decide, e o que não decide"
// no capítulo de apoplexia: "Isso é termo de IA, expressão genérica, frase de efeito
// de IA. Troque essa e outras expressões também. Faça um pente e coloque na sua skill
// para nunca usar esses tipos de expressões. Fica muito na cara que foi uma leitura,
// uma expressão de IA."
//
// O que este pente procura NÃO é erro de português: é a assinatura retórica que
// denuncia texto de modelo. Três famílias:
//   1. ANTÍTESE DE EFEITO — "X orienta; não decide", "não é X, e sim Y", "mais do que
//      X, é Y", "não apenas X, mas também Y". O contraste clínico honesto ("calcule
//      depois do glicocorticoide, não antes") NÃO é isto; o que marca é o par
//      simétrico usado como fecho de parágrafo ou título.
//   2. TÍTULO RETÓRICO — "o que X e o que não X", "o que a evidência mostra", "o que
//      isto muda", "afinal, …?". Título descreve o conteúdo; não faz pergunta nem
//      promete revelação.
//   3. ENCHIMENTO — "vale lembrar", "é importante destacar", "em última análise",
//      "desempenha um papel fundamental", "panorama", "jornada", "mergulho",
//      "robusto", "poderoso", "transformador", "crucial".
//
// Uso:
//   node scripts/pente-ia.js <arquivo.json|arquivo.md|arquivo.txt> [...]
//   node scripts/pente-ia.js -            # lê da entrada padrão
// Em JSON, varre todas as strings (resumo, pts, flashcards, mapa, fluxogramas…).
// Sai com código 1 se achar algo. É PENEIRA, não veredito: quem escreve lê a lista e
// decide — contraste clínico legítimo fica, floreio sai.
'use strict';
const fs = require('fs');

// Nomes comerciais de medicamento (21/12/2026). Mais longos antes ("Puran T4" antes de "Puran"), sem acento.
const MARCAS_REGISTRADAS = ['Puran T4', 'Vykat XR', 'Galvus Met', 'Glifage XR', 'Wegovy HD', 'Eutropin Plus', 'Ozempic', 'Wegovy', 'Rybelsus', 'Mounjaro', 'Zepbound',
  'Foundayo', 'Saxenda', 'Victoza', 'Trulicity', 'Byetta', 'Bydureon', 'Lyxumia', 'Soliqua', 'Xultophy', 'Kyinsu', 'Awiqli',
  'Onswik', 'Tresiba', 'Lantus', 'Toujeo', 'Basaglar', 'Levemir', 'Fiasp', 'NovoRapid', 'Humalog', 'Lyumjev', 'Apidra',
  'Afrezza', 'Jardiance', 'Forxiga', 'Farxiga', 'Invokana', 'Steglatro', 'Xigduo', 'Synjardy', 'Glyxambi', 'Qtern',
  'Januvia', 'Janumet', 'Galvus', 'Trayenta', 'Tradjenta', 'Onglyza', 'Nesina', 'Glifage', 'Diamicron', 'Amaryl',
  'Xenical', 'Contrave', 'Qsymia', 'Imcivree', 'Leqvio', 'Repatha', 'Praluent', 'Nexletol', 'Nexlizet', 'Evkeeza',
  'Juxtapid', 'Vascepa', 'Prolia', 'Xgeva', 'Evenity', 'Forteo', 'Tymlos', 'Aclasta', 'Fosamax', 'Natpara',
  'Yorvipath', 'Synthroid', 'Euthyrox', 'Levoid', 'Tapazol', 'Cytomel', 'Thyrogen', 'Somatuline', 'Sandostatin',
  'Signifor', 'Mycapssa', 'Somavert', 'Isturisa', 'Recorlev', 'Korlym', 'Dostinex', 'Parlodel', 'Genotropin',
  'Norditropin', 'Omnitrope', 'Skytrofa', 'Sogroya', 'Ngenla', 'Increlex', 'Lupron', 'Eligard', 'Firmagon', 'Androgel',
  'Nebido', 'Deposteron', 'Durateston', 'Jatenzo', 'Veozah', 'Lynkuet', 'Crenessity', 'Tzield', 'Glemway', 'Olire',
  'Lirux', 'Poviztra', 'Extensior', 'Exubera', 'Synacthen', 'Jintrolong', 'Eutropin', 'Octreoscan', 'Regranex', 'REGRANEX', 'Lojuxta', 'Lumvoa', 'Samsca', 'Florinef',
  'Edistride', 'Lipfendra', 'Moduclick', 'Conlira', 'Rezdiffra', 'Myalept', 'Waylivra', 'Irenat', 'Caprelsa', 'Cometriq',
  'Sephience', 'Ozivy', 'Glinovy', 'Lutathera', 'Emcitate', 'Plenadren'];

const PADROES = [
  // ── 1. antítese de efeito ───────────────────────────────────────────────────
  ['antítese de efeito ("X; não Y" como fecho)', /\b[a-zà-ú]{3,}\s*;\s*não\s+[a-zà-ú]{3,}\s*[.!]/giu],
  ['"não é X, e sim Y"', /não (é|são|foi|era)\b[^.]{0,90}?,\s*(e sim|mas sim)\b/giu],
  ['"mais do que X, é Y"', /mais do que\b[^.]{0,70}?,\s*(é|são|foi|eram)\b/giu],
  ['"não apenas/só X, mas também Y"', /não (apenas|só)\b[^.]{0,70}?\bmas também\b/giu],
  ['"não se trata de X, mas de Y"', /não se trata de\b/giu],
  ['"longe de ser"', /longe de ser\b/giu],
  ['"vai além de"', /vai(m)? além d[eoa]/giu],
  // ── 2. título retórico ──────────────────────────────────────────────────────
  ['título "o que X e o que não X"', /o que .{0,40}?\be o que não\b/giu],
  ['título "o que a evidência mostra"', /o que a (evidência|literatura|ciência) (mostra|diz|ensina)/giu],
  // ⚠️🐛 "## O que isto muda na prática" FOI o cabeçalho fixo de toda discussão do Mural
  // (gabarito de lib/discussao.js): 415 das 416 ocorrências na varredura de 04/12 eram
  // ele. Em 12/12/2026 o professor trocou por "## Aplicação clínica" (molde e as 425
  // discussões gravadas). A exceção do heading fica, inofensiva, para texto antigo citado.
  ['título "o que isto muda"', /(?<!## )o que (isto|isso) (muda|significa|quer dizer)(?! na prática)/giu],
  ['título com "afinal"', /\bafinal\b[^.]{0,40}\?/giu],
  ['"a leitura correta/certa"', /a leitura (correta|certa)\b/giu],
  ['"o ponto é/central/chave"', /\bo ponto (é|central|chave)\b/giu],
  ['"a chave está/é"', /\ba chave (está|é)\b/giu],
  // ⚠️ A FAMÍLIA QUE MAIS ESCAPOU (04/12/2026, 3ª rodada): o APOSTO AVALIATIVO e o
  // TÍTULO AVALIATIVO — a frase que não traz dado nenhum, só avisa o leitor de que o
  // dado ao lado é importante: "— o desfecho que realmente importa", "o achado que
  // define", "## Por que X é o desfecho que conta", "que é a informação decisiva".
  // O conserto NUNCA é trocar por outro aposto ("o desfecho de maior peso clínico"):
  // é CORTAR. O número já diz que é importante.
  ['aposto/título avaliativo ("que importa", "que conta", "decisivo")', /(—|-|:|\s)\s*(o|a)\s+\w+\s+que\s+(realmente\s+)?(importa|conta|define|decide|muda tudo)\b|\bque é a (informação|parte|questão) (decisiv|important|central)\w*|\bPor que .{0,60} é o (desfecho|achado|dado|ponto) que (conta|importa)\b/giu],
  // Aforismo de definição por oposição: "Densitometria é um marcador; fratura é a
  // doença." Duas orações curtas, simétricas, separadas por ponto e vírgula.
  ['aforismo "X é A; Y é B"', /\b[A-ZÀ-Ú][a-zà-ú]{3,}\s+(é|são)\s+[^;.\n]{3,40};\s*[a-zà-ú]{3,}\s+(é|são)\s+[^.\n]{3,40}\./gu],
  // Manchete de aviso construída sobre uma negação curta: "⚠️ **O PAS não decide a
  // conduta sozinho.**", "⚠️ **Isto não é X.**". É o mesmo aforismo, só mais discreto
  // (04/12/2026: o professor pegou este depois de eu já ter trocado o título da seção).
  // Pode acusar aviso legítimo ("calcule depois do glicocorticoide, não antes") — leia
  // e decida: manchete sai, instrução fica.
  // ⚠️🐛 CALIBRADO na base real (04/12/2026): a 1ª versão acusava QUALQUER negação em
  // negrito dentro de ⚠️ e deu 111 achados em 272 capítulos, ~95% instrução clínica
  // legítima da casa ("⚠️ **NÃO administrar insulina**", "⚠️ **Glibenclamida NÃO é
  // recomendada**"). O que marca o epigrama é outra coisa: a negação que ABRE uma
  // definição ("X não é Y:") ou que corrige uma expectativa ("não é só", "não é
  // apenas", "não é cura"). Instrução ("não administrar", "não usar") não entra.
  ['epigrama em negação (⚠️ **X não é Y:**)', /⚠️\s*\*\*[^*\n]{0,80}?\bnão\s+(é|são)\s+(só|apenas|somente)\b[^*\n]{0,80}\*\*|⚠️\s*\*\*[^*\n]{0,80}?\bnão\s+(é|são)\b[^*\n]{0,80}\*\*\s*:/giu],
  ['"não … sozinho/sozinha" como fecho', /\bnão\b[^.\n]{0,60}\bsozinh[oa]s?\s*[.!]/giu],
  // ── 3. enchimento ───────────────────────────────────────────────────────────
  ['"vale lembrar/notar/registrar/a pena"', /vale (lembrar|notar|registrar|ressaltar|destacar|a pena)\b/giu],
  ['"é importante notar/ressaltar/destacar"', /é important[e]\s+(notar|ressaltar|destacar|lembrar|mencionar)\b/giu],
  ['"em última análise" / "em suma" / "em resumo"', /\b(em última análise|em suma|no fim das contas)\b|\bem resumo\b(?!\s+de congresso)/giu],
  ['"desempenha um papel"', /desempenh\w+\s+um\s+papel\b/giu],
  ['"papel crucial/fundamental/central"', /papel\s+(crucial|fundamental|central|chave|vital)\b/giu],
  // "robusto" saiu da lista: na base é quase sempre estatística ("dados robustos",
  // "ensaio robusto", "associação robusta"), não superlativo de efeito.
  ['superlativo vago (crucial, poderoso, transformador)', /\b(crucial|cruciais|poderos[oa]s?|transformador\w*|revolucionár\w+|inestimável|incontornável)\b/giu],
  ['metáfora de IA (panorama, cenário, jornada, mergulho, navegar)', /\b(panorama|mergulh(?!ante)\w+|navegar por|cenário atual|nova era|divisor de águas|a balança pende|peça[- ]chave|pedra angular|fio condutor)\b|\bjornada\b(?!\s+(de trabalho|do paciente|de cuidado|assistencial))/giu],
  // "mergulhante" (bócio) é anatomia, não metáfora — por isso o mergulh\w+ acima
  // exclui a forma, e não o contrário.
  ['"insight" / "aprofundar-se" / "desvendar"', /\b(insight\w*|aprofundar-se|desvenda\w+|descortina\w+)\b/giu],
  ['"não por acaso" / "não é coincidência"', /\b(não por acaso|não é coincidência)\b/giu],
  ['"o que realmente importa"', /o que (realmente |de fato )?importa\b/giu],
  ['abertura "Num mundo/cenário em que"', /\bnu(m|ma) (mundo|cenário|contexto|época)\b/giu],
  // ── 4. palavras vetadas pelo professor ──────────────────────────────────────
  // Estavam só no validador do Mural (lib/mural-artigo.js, RE_VETADAS) e por isso
  // nenhuma varredura pegava o que já estava gravado: o capítulo do FIT carregava
  // "justamente" havia meses (04/12/2026). O pente passa a cobri-las no acervo todo.
  ['palavra vetada: desmame/desmamar', /desmam\w*/giu],
  ['palavra vetada: freio', /\bfreio\w*/giu],
  ['palavra vetada: justamente', /\bjustamente\b/giu],
  ['palavra vetada: FT4/FT3 (escreva T4 livre, T3 livre)', /\bFT[34]\b/g],
  ['palavra vetada: imitar (escreva mimetizar)', /\bimit(a|am|ar|ando|ou|aram)\b/giu],
  // "diabético(a)"/"obeso(a)" só barra como PESSOA; a doença segue valendo
  // ("retinopatia diabética", "cetoacidose diabética"), e o modelo animal também
  // ("camundongos obesos", "rato diabético" — nomenclatura da literatura).
  // ⚠️🐛 A 1ª versão exigia SUBSTANTIVO DE PESSOA antes ("pacientes obesos") e por isso
  // deixava passar o uso SUBSTANTIVADO, que é o mais comum na base: "em diabéticos",
  // "controles obesos", "não obesos", "entre diabéticos", "grupo obeso" — 32 ocorrências
  // escaparam da 1ª varredura do Mural (04/12/2026). Agora o gatilho inclui preposição,
  // artigo, quantificador e "não", e a exceção de doença/animal vem da palavra seguinte
  // não existir: o que vem ANTES é que decide.
  ['pessoa chamada de diabético/obeso', /(?<![\p{L}\p{N}_])(pacientes?|pessoas?|indiv[íi]duos?|homens?|mulheres?|crian[çc]as?|adultos?|idosos?|gestantes?|participantes?|jovens?|adolescentes?|meninos?|meninas?|sujeitos?|volunt[áa]rios?|portadores?|doadores?|candidatos?|controles?|casos?|grupos?|popula[çc][õo]es|popula[çc][ãa]o|em|entre|de|dos?|das?|aos?|[àa]s?|nos?|nas?|os|as|e|ou|versus|vs\.?|com|para|todos?|todas?|cada|alguns|algumas|muitos|muitas|v[áa]rios|v[áa]rias|ambos|ambas|n[ãa]o)\s+(diab[ée]tic|obes)[oa]s?(?![\p{L}\p{N}_])/giu],
  // Professor, 21/12/2026: "Sempre trocar na plataforma hipertensa por portadora de hipertensão ou com
  // hipertensão. [...] Entra na mesma linha de obeso." Diferente de "diabético" (retinopatia diabética), "hipertenso"
  // quase só qualifica a pessoa, então o gatilho é a palavra solta; fica o modelo animal (ratos espontaneamente
  // hipertensos, SHR). "Crise hipertensiva" e "anti-hipertensivo" não casam (outra palavra).
  ['pessoa chamada de hipertenso/hipertensa (escreva "com hipertensão")', /(?<![\p{L}\p{N}_])(?<!(?:ratos?|ratas?|camundongos?|animais|espontaneamente)\s)hipertens[oa]s?(?![\p{L}\p{N}_])/giu],
  // Professor, 21/12/2026: "se tiver o nome da medicação, colocar [...] o símbolo de marca registrada" — o nome
  // comercial leva ® logo depois ("orforglipron (Foundayo®)"). Lista de marcas de medicamento de endocrinologia;
  // a DCB, o nome de estudo e o de empresa não levam.
  ['nome comercial sem ® (escreva "Foundayo®")', new RegExp('(?<![\\p{L}\\p{N}_])(' + MARCAS_REGISTRADAS.join('|') + ')(?![\\p{L}\\p{N}_®™])(?!\\s+(?:HD|XR|Met|Plus|T4)[®™])', 'gu')],
];

function strings(v, saco) {
  if (typeof v === 'string') { saco.push(v); return saco; }
  if (Array.isArray(v)) { v.forEach((x) => strings(x, saco)); return saco; }
  if (v && typeof v === 'object') { Object.keys(v).forEach((k) => strings(v[k], saco)); return saco; }
  return saco;
}

function texto(arquivo) {
  const bruto = arquivo === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(arquivo, 'utf8');
  if (/\.json$/i.test(arquivo)) {
    try { return strings(JSON.parse(bruto), []).join('\n'); } catch (e) { return bruto; }
  }
  return bruto;
}

const arquivos = process.argv.slice(2);
if (!arquivos.length) {
  console.error('uso: node scripts/pente-ia.js <arquivo.json|.md|.txt> [...]   (ou "-" para a entrada padrão)');
  process.exit(2);
}

let total = 0;
for (const arq of arquivos) {
  const t = texto(arq);
  const achados = [];
  for (const [nome, re] of PADROES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t)) !== null) {
      const i = Math.max(0, m.index - 45), f = Math.min(t.length, m.index + m[0].length + 45);
      achados.push([nome, t.slice(i, f).replace(/\s+/g, ' ').trim()]);
      if (re.lastIndex === m.index) re.lastIndex++;
    }
  }
  if (!achados.length) { console.log('✓ ' + arq + ': nada a trocar'); continue; }
  total += achados.length;
  console.log('⚠ ' + arq + ': ' + achados.length + ' trecho(s) para olhar');
  const porNome = {};
  achados.forEach(([n, ctx]) => { (porNome[n] = porNome[n] || []).push(ctx); });
  Object.keys(porNome).forEach((n) => {
    console.log('  ' + n + ' (' + porNome[n].length + ')');
    porNome[n].slice(0, 8).forEach((c) => console.log('    · …' + c + '…'));
  });
}
process.exit(total ? 1 : 0);
