// FORMATO NOVO DO MURAL: card-infográfico + página do artigo (30/11/2026).
//
// Pedido do professor, com as prévias aprovadas no mesmo dia: cada artigo do Mural vira um
// card em formato de infográfico (frase técnica + barras ou números) e, ao clicar, abre a
// página do artigo em cinco tópicos técnicos — Introdução, Metodologia, Resultados,
// Discussão e Conclusão. Na Metodologia, "bem objetiva": amostra, critérios de inclusão e
// de exclusão, desfechos primário e secundários e um ponto de destaque; SEM modelos
// estatísticos. Linguagem sóbria: "mimetizar" (nunca "imitar"), sem frases de efeito.
// Vale para os artigos dos ÚLTIMOS 30 DIAS (opção A); os mais antigos ganham a página
// quando alguém a abre (ação `artigo_sob_demanda`).
//
// FONTE DO TEXTO: o texto integral quando o artigo está no PMC (acesso aberto); senão, o
// resumo publicado no PubMed — e a página diz isso ao aluno (`base`). Nunca se escreve a
// página só pelo título: sem PMID nem PMC, o artigo fica com o card simples.
//
// ⚠️ NÚMEROS: a regra do projeto é nunca escrever número que não esteja no texto. O prompt
// pede; `conferirNumeros` confere depois, comparando cada número da saída com os do texto
// enviado. Mais de 2 números "de fora" = a geração é recusada (status 'falhou') e a fila
// tenta uma segunda vez numa próxima partida; na segunda falha, o artigo fica com o card
// simples. Os de fora (até 2) ficam registrados em `meta.numeros_fora` para conferência.
'use strict';

const { fetchFullText, fullTextForPrompt, pmcIdFromLink } = require('./fulltext');
const { fetchArticles } = require('./pubmed');
const { normModelo, montarCorpo, cabecalhos, lerResposta } = require('./modelos-ia');
const { farmacosPt, REGRA_PROMPT: REGRA_FARMACOS } = require('./farmacos-pt');

// Opus 5.5, como os demais geradores de texto do Mural (lib/discussao.js); env própria para
// trocar sem deploy, normalizada (env inválida cai no padrão em vez de quebrar).
const MODELO = normModelo(process.env.MURAL_ARTIGO_MODEL) || 'claude-opus-5-5';
const ESFORCO = 'low';
const AI_TIMEOUT_MS = 100000;   // a função tem 120 s (vercel.json); sobra para ler o texto e gravar
const TETO_TEXTO = 45000;       // caracteres do texto integral no prompt (tabelas entram inteiras)
const MAX_NUMEROS_FORA = 2;

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://auth.endodirect.com.br';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY || '';

const SISTEMA = [
  'Você é endocrinologista e escreve, em português do Brasil, o card e a página de um artigo científico para o Mural do Endodirect, lidos por médicos.',
  'Registro técnico e sóbrio. Frase curta, dado antes do adjetivo.',
  // Professor, 30/11/2026: "Evitar ao máximo essas expressões de ar, essas frases de efeito".
  'PROIBIDO: frase de efeito, metáfora, superlativo vago ("robusto", "impressionante", "notável", "extremamente"), a fórmula "não é apenas X, é Y" e o verbo "imitar" (use "mimetizar").',
  'Nunca "diabético(a)", "obeso(a)" ou "hipertenso(a)" para a pessoa: "pessoa com diabetes", "pessoa com obesidade", "pessoa com hipertensão".',
  // Professor, 21/12/2026: nome comercial de medicamento com o símbolo de marca registrada.
  'Fármaco pela DCB; se citar o nome comercial, ponha ® logo depois do nome, sem espaço (ex.: "orforglipron (Foundayo®)").',
  'Não use as palavras "freio", "desmame", "desmamar" nem "justamente".',
  // Professor, 07/12/2026, revendo os prints dos cards: "Termos vetados (jargão de IA)".
  'Jargão PROIBIDO: "o que muda na prática", "tradução clínica", "artigos comentados", "basta"/"não basta", "pesa", "pede"/"pedem" (no sentido de exigir), "volte", "acerta", "esconder", "separa", "desintensificar", "desprescrição", "reconhecer", "dá para confiar?", "ainda vale?", "perde confiabilidade", "para acompanhar", "pouco elevada" e "em todas"/"em todos" sem dizer em quem.',
  // 2ª lista de 07/12/2026: "ainda há jargão de IA nos cards".
  'Também PROIBIDO: "gargalo"; "entregar"/"entrega" no sentido de resultado ("a tecnologia entrega", "entregar em escala"); "fator limitante"; "a pergunta deixou de ser… e passou a ser…"; "o ganho veio de…"; "capturar"/"não captura"; "não chegou a…: ficou em…"; "equitativo e em escala"; "antes de comprar"; "virou"/"a virada"; "o que importa é…"; "na prática" como bordão; "pede"/"pedem" no lugar de exige, indica ou recomenda ("os autores pedem estudos" → "recomendam"); e frase montada com dois-pontos dramáticos ("A conta não fecha: …").',
  'Escreva como um endocrinologista explicando a um colega: frase direta, sujeito e verbo, o dado antes do comentário. O rótulo de cada ponto principal é um SUBSTANTIVO descritivo, nunca frase de efeito — "Limites do IMC", não "IMC não basta"; "Prevenção", não "Intervir antes da doença"; "Tratamento conforme a gravidade", não "Graduar pela complicação"; "Implementação", não "O gargalo é a entrega"; "Organização do serviço", não "Reorganizar antes de comprar".',
  // 08/12/2026, vendo o card do autismo: "Esse termo liga também ficou ruim, expressão de IA."
  'Nunca use "liga"/"ligam" para dizer que um achado associa dois assuntos ("A resistência à insulina liga autismo e puberdade precoce"). Escreva o verbo que o estudo autoriza: "explica", "antecede", "acompanha", ou a própria pergunta ("A resistência à insulina explica a puberdade precoce no autismo?").',
  'O título do card é uma pergunta clínica simples, do tipo que um colega faria: "O que melhora o cuidado do diabetes nos serviços de saúde?".',
  'Nunca corte uma frase com reticências: escreva mais curto. Diferença em "%", nunca em "pontos percentuais" nem "pp". Nenhuma sigla sem explicação.',
  'Escreva "T4 livre" e "T3 livre", nunca "FT4"/"FT3".',
  'Nunca escreva um número que não esteja no texto fornecido. Não calcule diferenças, razões, porcentagens ou médias que o texto não traz.',
  'Nunca comente o material que você recebeu ("texto fornecido", "trecho disponível", "texto truncado"): quem lê é o médico, e a página fala só do artigo.',
  'Estudo pago pelo fabricante ou com autor empregado dele: diga isso em uma frase, nas limitações, com o nome da empresa. Sem vínculo declarado, não escreva nada sobre conflito.',
  'Única exceção: glicemia em mmol/L ganha o valor em mg/dL entre parênteses (multiplicado por 18, arredondado).',
  // Professor, 30/11/2026: "métodos, modelos estatísticos, isso não precisa introduzir".
  'Não descreva modelos estatísticos, testes, métodos de ajuste ou de imputação.',
  REGRA_FARMACOS
].join(' ');

// As etapas do card (professor, 30/11/2026: "Objetivo do estudo, embaixo, desfecho primário, e aí coloca
// resultados [...] E aí embaixo, conclusão, tudo em formato de infográfico"). Valem para o artigo novo (montarPrompt)
// e para o preenchimento dos cards já prontos (promptEtapas).
const REGRAS_ETAPAS = [
  '- objetivo: até 90 caracteres, começando por verbo no infinitivo ("Avaliar se...", "Comparar...", "Descrever..."). Sem número.',
  '- desfecho_rotulo: "Desfecho primário" (ensaio clínico, coorte, caso-controle, transversal, metanálise), "Foco" (revisão narrativa, diretriz, consenso), "Proposta" (perspectiva, hipótese) ou "Caso" (relato ou série de casos).',
  '- desfecho: até 90 caracteres: o que foi medido (ou o foco, a proposta, o caso). Ex.: "Composto: prematuridade, macrossomia, hipoglicemia ou asfixia neonatal".',
  '- conclusao: até 100 caracteres: a mensagem prática dos autores, com o número principal se ajudar. Ex.: "Risco concentrado no DMG com os 3 pontos alterados (OR ajustada 5,42)".'
].join('\n');
const ROTULOS_DESFECHO = ['Desfecho primário', 'Foco', 'Proposta', 'Caso'];
function normEtapas(o) {
  const r = String((o && o.desfecho_rotulo) || '').trim();
  return {
    objetivo: limpar(o && o.objetivo, 110),
    desfecho_rotulo: ROTULOS_DESFECHO.indexOf(r) >= 0 ? r : 'Desfecho primário',
    desfecho: limpar(o && o.desfecho, 110),
    conclusao: limpar(o && o.conclusao, 130)
  };
}

// CARD-INFOGRÁFICO (30/11/2026; modelo que o professor trouxe de outro chat e aprovou: "Pode"). Topo com Objetivo (ou
// Caso) e Desfecho (ou Foco/Proposta), quadro "Resultado" com um gráfico + até 3 números + fonte, e "Conclusão · na
// prática" com 2 a 4 ações curtas. Vale para o artigo novo (montarPrompt) e para refazer os cards prontos (promptCardV2).
const ICONES_PRATICA = ['rastrear', 'proteina', 'exercicio', 'peso', 'alerta', 'medicamento', 'exame', 'acompanhar', 'check', 'seta'];

// FORMATO DO PROTÓTIPO APROVADO (professor, 06/12/2026): "Refaça o card do MURAL DE ARTIGOS da plataforma (estado
// recolhido e completo), seguindo o protótipo aprovado pelo Rodolpho". O card recolhido passa a ter, nesta ordem:
// etiqueta do TIPO DE ESTUDO com cor própria, título em forma de pergunta clínica, bloco visual conforme o tipo
// (fluxograma do mecanismo em estudo básico; três números grandes em estudo clínico), faixa amarela de conclusão em
// UMA frase completa e, no rodapé, o nível de evidência em bolinhas. O card completo e a página do artigo usam os
// mesmos campos. Tudo isto é OPCIONAL no retorno da IA: sem os campos novos, o card antigo continua valendo.
const TIPOS_ESTUDO = ['preclinico', 'ecr', 'observacional', 'metanalise', 'sistematica', 'diretriz', 'revisao', 'caso'];
// Protótipos de 07/12/2026: um modelo de card por tipo de estudo.
// 'extensao': seguimento ABERTO, antes × depois, sem grupo-controle concorrente (professor, 07/12/2026, ALERTT1).
const RESULTADOS_ECR = ['beneficio', 'sem_beneficio', 'nao_inferior', 'dano', 'extensao'];
const BASES_META = ['ecr', 'observacional', 'rede'];
const CERTEZAS = ['alta', 'moderada', 'baixa', 'muito_baixa'];
// Observacional: associação / sem associação / incerto. Ensaio: benefício / sem efeito / dano (professor,
// 07/12/2026, regras finais — a linha do ensaio de suplementação de selênio é "Dano", não "Risco").
const VEREDITOS_ESCADA = ['associacao', 'sem_associacao', 'sem_associacao_clara', 'sinal_fraco', 'incerto', 'beneficio', 'sem_efeito', 'dano', 'risco'];
// Nível de evidência em quintos. O professor deu quatro: pré-clínico 1/5, observacional 2–3/5, ECR 4/5 e metanálise
// de ECR 5/5. Os outros quatro tipos seguem a mesma régua, pela posição deles na pirâmide (registrado no Doc SYNC
// como diferença em relação ao protótipo, para ele corrigir se quiser outro valor).
const NIVEL_EVIDENCIA = { preclinico: 1, caso: 1, revisao: 2, observacional: 3, sistematica: 3, ecr: 4, metanalise: 5, diretriz: 5 };
const VEREDITOS = ['muda', 'reforca', 'sem_aplicacao'];
const REGRAS_CARD_V2 = [
  '- titulo_card: até 90 caracteres: o título em português, enxuto; pode ser a pergunta que o estudo responde ("Estado hiperglicêmico hiperosmolar pode ser a primeira manifestação da doença de Cushing?"). Fiel ao artigo.',
  '- objetivo_rotulo: "Objetivo" (estudo, revisão, diretriz) ou "Caso" (relato ou série de casos). objetivo: até 90 caracteres; com "Objetivo", verbo no infinitivo ("Avaliar se...", "Revisar..."); com "Caso", quem é o caso ("Homem de 54 anos com EHH, diabetes não diagnosticado e sem gatilho evidente").',
  '- desfecho_rotulo: "Desfecho primário" (ensaio, coorte, caso-controle, transversal, metanálise), "Desfecho" (relato de caso, revisão sistemática descritiva), "Foco" (revisão narrativa, diretriz, consenso) ou "Proposta" (perspectiva, hipótese). desfecho: até 90 caracteres.',
  '- resultado: o achado principal, para ler em 5 segundos. "subtitulo": até 32 caracteres, minúsculo: é o título do gráfico na página, diz o que as barras medem (ex.: "do peso perdido", "desfecho primário por grupo", "sequência diagnóstica"). "grafico": UM, o que melhor mostra o resultado:',
  '    🧨 A FIGURA MOSTRA O QUE O ARTIGO ACHOU, NUNCA O ARCABOUÇO DOS AUTORES (professor, 04/12/2026, sobre revisões: \"evidência por intervenção, graduação por afirmação, isso não importa, não ficaram boas as figuras. Trocar por figuras mais importantes, que falem do principal resultado encontrado\"). Está PROIBIDO como gráfico: escala de níveis de evidência (\"Nível I…IV\", \"Mecanismo → Observacional → Desfecho duro\"), grade de \"evidência por intervenção/aplicação/sistema\", lista de domínios, eixos, camadas, pilares ou perfis do modelo que os autores propõem, e contagem do próprio trabalho (referências, seções, tabelas). Em revisão narrativa SEM números próprios, a figura é o que a revisão CONCLUI sobre a doença: os números que ela reúne dos estudos citados (prevalência, risco, efeito de tratamento), ou 3–4 blocos de mecanismo que expliquem o achado — com o conteúdo da clínica, não a régua de julgamento.',
  '    a) {"tipo":"barras","itens":[{"rotulo":"grupo autoexplicativo (até 30 caracteres; ex.: \'DMG com 1 ponto alterado\', nunca \'DMG-1\')","valor":9.4,"texto":"9,4%","destaque":false}]} — 2 a 5 grupos na MESMA medida; "destaque": true só no de maior efeito;',
  '    b) {"tipo":"proporcao","itens":[{"rotulo":"Magra","texto":"20–40%","peso":30},{"rotulo":"Gordura","texto":"","peso":70}]} — partes de um todo (2 ou 3); "peso" só desenha a barra; em "texto", só número que está no artigo (a parte que sobra fica sem número);',
  '    c) {"tipo":"sequencia","itens":[{"rotulo":"até 22 caracteres","texto":"até 60 caracteres","destaque":true}]} — 3 a 5 passos em ordem (sequência diagnóstica de um caso, etapas de um algoritmo); "destaque" no achado-chave;',
  '    d) {"tipo":"esquema","itens":[{"rotulo":"até 24 caracteres","texto":"até 70 caracteres"}]} — 3 ou 4 blocos do raciocínio quando não há números (revisão narrativa, perspectiva);',
  '    "numeros": 0 a 3 números em destaque que o gráfico não mostra ({"valor":"até 9 caracteres","rotulo":"até 55 caracteres"}; ex.: {"valor":"−19,3%","rotulo":"massa gorda com semaglutida"}); "fonte": até 50 caracteres, de onde vêm os números (ex.: "Subestudo DXA do STEP 1"), ou vazio.',
  '- pratica: 2 a 4 ações práticas (o que o médico leva do artigo), cada uma {"icone":"...","titulo":"até 24 caracteres","detalhe":"até 22 caracteres ou vazio"}. Ícones: rastrear (investigar, rastrear), proteina (dose, suplemento), exercicio (atividade física), peso (perda de peso, queda, tendência), alerta (cuidado, risco), medicamento (fármaco), exame (exame, laboratório, histologia), acompanhar (seguimento, tempo), check (recomendação geral), seta (próximo passo, ponte). Ex.: {"icone":"proteina","titulo":"Proteína","detalhe":"1,2–1,6 g/kg/dia"}.',
  '- pe: até 50 caracteres: desenho · tamanho (ex.: "Coorte retrospectiva · 700 gestantes", "Relato de caso", "Revisão narrativa").',
  '- No card, nada descritivo: frases curtas, nada de parágrafo. Todo número do card precisa estar no texto do artigo.'
].join('\n');

// Campos do protótipo de 06/12/2026. Ficam fora de REGRAS_CARD_V2 porque os cards já prontos são refeitos por
// promptCardV2, que não os pede: lá o card antigo segue valendo.
const REGRAS_CARD_V3 = [
  '- tipo_estudo: UM de "ecr" (ensaio clínico randomizado, inclusive análise secundária ou post hoc), "observacional" (coorte, caso-controle, transversal, registro), "metanalise", "sistematica" (revisão sistemática sem metanálise), "diretriz" (diretriz, consenso, posicionamento de sociedade), "revisao" (revisão narrativa, perspectiva, editorial) ou "caso" (relato ou série de casos).',
  // O modelo pré-clínico (fluxograma "sem/com a intervenção": campos `mecanismo` e `mini`) saiu em 07/12/2026, com o
  // critério de inclusão: estudo de célula, animal ou bancada não entra mais no Mural.
  '- titulo_card: escreva como PERGUNTA CLÍNICA sempre que o estudo responder a uma ("Estabilizar a GPX4 protege o fígado da lesão pelo álcool?"). Quando não couber pergunta (diretriz, revisão), o título afirmativo enxuto.',
  '- grupos (quando o artigo tem grupos ou um tamanho de amostra): de 2 a 3 números grandes — {"valor":"1.482","rotulo":"participantes","nota":"adultos com DM2 e DRC"}, depois o resultado do grupo que recebeu a intervenção e o do grupo-controle, cada um com o período na "nota" ({"valor":"−14,9%","rotulo":"com tirzepatida","nota":"em 72 semanas"}). "valor" até 9 caracteres; "rotulo" até 30; "nota" até 38 ou vazia.',
  '- conclusao_frase: UMA frase completa, até 180 caracteres, começando em minúscula (a tela escreve "Conclusão:" antes). Diz o que o estudo mostrou E em quem: "em camundongos, o DP impediu a degradação da GPX4 e reduziu a lesão hepática pelo álcool. Ainda sem estudo em humanos."',
  '- desenho: de 3 a 5 linhas do desenho do estudo, {"rotulo":"Tipo","texto":"..."} — use, nesta ordem, as que couberem: Tipo, População (ou Modelo), Intervenção × comparação, Duração, Desfecho principal. Até 110 caracteres no texto.',
  '- resultados: de 3 a 4 frases com os principais resultados, cada uma até 200 caracteres, SEMPRE com os números quando o texto os traz (valor dos dois grupos, efeito e IC 95%).',
  '- limitacoes: 2 frases curtas, até 150 caracteres.',
  '- na_pratica: {"veredito":"muda"|"reforca"|"sem_aplicacao","texto":"até 170 caracteres"}. "muda" = muda a conduta hoje; "reforca" = reforça a conduta atual; "sem_aplicacao" = ainda não tem aplicação clínica (todo achado sem dado humano cai aqui). O texto diz POR QUÊ, em uma frase.',
  '- referencia: a referência curta, no formato "Sobrenome AA, et al. Revista. Ano;vol(n):pág." — só com o que o texto fornecido traz; sem inventar volume, número ou página.',
  '- NADA de sigla sem explicação na primeira vez que aparece ("6,8-di-C-metilcanferol (DP), um flavonoide"). NADA de sigla estatística nos destaques do card (AUC, HR, OR, NNT): traduza para a mensagem clínica ("o risco quase dobrou"). Diferença em "%", nunca em "pontos percentuais". "Solicitar", nunca "pedir". "Pacientes idosas", nunca "as idosas".'
].join('\n');
// "Diabético(a)"/"obeso(a)" só barra como PESSOA ("pacientes diabéticos", "os obesos"); doença segue valendo
// ("retinopatia diabética", "cetoacidose diabética", "doença renal diabética").
// ⚠️ Fronteira de palavra com acento (30/11/2026): o \b do JS só conhece [A-Za-z0-9_], e em "não diabética" ele
// separava "ã" de "o" — o padrão via "o diabética" e recusava "doença renal crônica não diabética". Antes do
// artigo/pronome, exige-se que o caractere anterior não seja letra nem número (Unicode, flag u).
const RE_VETADAS = new RegExp('desmam|\\bfreio|\\bjustamente\\b'
  + '|(?<![\\p{L}\\p{N}_])(pacientes?|pessoas?|indiv[íi]duos?|homens?|mulheres?|crian[çc]as?|adultos?|idosos?|gestantes?|participantes?|jovens?|adolescentes?|os|as|o|a|dos|das|nos|nas|em|entre)\\s+(diab[ée]tic|obes)[oa]s?(?![\\p{L}\\p{N}_])'
  // "Hipertenso(a)" para a pessoa (professor, 21/12/2026: "Entra na mesma linha de obeso"); fica o modelo animal.
  + '|(?<![\\p{L}\\p{N}_])(?<!(?:ratos?|ratas?|camundongos?|animais|espontaneamente)\\s)hipertens[oa]s?(?![\\p{L}\\p{N}_])', 'iu');
function temVetada(t) { return RE_VETADAS.test(String(t || '')); }
// Jargão de IA vetado em 07/12/2026 (lista do professor). Vale no CARD, que é o que ele lê: na página — prosa longa
// de introdução, discussão e limitações — a mesma régua barraria o artigo inteiro por uma palavra comum num
// parágrafo, então lá o pedido fica no prompt (SISTEMA). Inflexões exatas, para não pegar "bastante", "impede",
// "separada" nem "acertada".
const RE_VETADAS_CARD = new RegExp('d[áa] para confiar|ainda vale|perde a confiabilidade|perde confiabilidade'
  + '|desintensific|desprescri|pouco elevad|para acompanhar'
  // Regras finais de 07/12/2026: nada de "o que muda na prática", "tradução clínica" nem "artigos comentados".
  + '|o que muda na pr[áa]tica|tradu[çc][ãa]o cl[íi]nica|artigos? comentados?'
  // 2ª lista de 07/12/2026, revendo os cards já publicados.
  + '|\\bgargalo|fator limitante|a pergunta deixou de ser|o ganho veio|\\bcaptur(a|am|ar|ou)\\b|\\bpedem\\b'
  + '|n[ãa]o chegou a\\b|\\bem escala\\b|antes de comprar|\\bvirou\\b|a virada|o que importa [ée]|na pr[áa]tica'
  + '|entregar em escala|entrega em escala|a tecnologia entrega|entrega do resultado'
  + '|\\bbastam?\\b|\\bpesa\\b|\\bpede\\b|\\bvolte\\b|\\bacerta\\b|\\besconder\\b|\\bsepara\\b|\\breconhecer\\b'
  // 08/12/2026: "liga" como verbo de associação entre dois assuntos. Fica de fora o INFINITIVO "ligar",
  // que tem uso clínico legítimo ("ligar a bomba de insulina").
  + '|(?<!\\ba\\s)(?<!\\bas\\s)\\bliga(m|ria)?\\b', 'i');
function temVetadaCard(t) { return temVetada(t) || RE_VETADAS_CARD.test(String(t || '')); }
// Protótipos de 07/12/2026 (ensaio clínico, revisão, metanálise, comparação entre condutas e card completo).
// Todos OPCIONAIS: o que a IA não mandar não aparece, e o card segue válido pelos campos de sempre.
const REGRAS_CARD_V4 = [
  '- resultado_tipo (SÓ quando tipo_estudo é "ecr"): "beneficio" (o desfecho primário melhorou), "sem_beneficio" (não melhorou), "nao_inferior" (o ensaio era de não inferioridade e a mostrou), "dano" (piorou) ou "extensao" (o dado é de seguimento ABERTO, comparando antes × depois do próprio paciente, sem grupo-controle concorrente). É a etiqueta do alto do card: ela tem de bater com o desfecho PRIMÁRIO, não com um secundário. Em "extensao", um dos chips é {"rotulo":"Comparação","texto":"antes × depois"}.',
  '- caixas: SEMPRE 3 caixas curtas que abrem o card (slide 1), lado a lado, resumindo o desenho em três ideias, cada uma {"rotulo":"...","texto":"..."}. Coorte ou ensaio: {"rotulo":"Coorte prospectiva","texto":"UK Biobank, com metabolômica plasmática"}, {"rotulo":"Exposição","texto":"ultraprocessados, em quintos de consumo"}, {"rotulo":"Desfechos","texto":"fígado, vias biliares e pâncreas"}. Revisão: {"rotulo":"Revisão narrativa","texto":"agonistas de GLP-1 e metformina"}, {"rotulo":"Osteoartrite de joelho","texto":"com obesidade ou diabetes tipo 2"}, {"rotulo":"Desfechos","texto":"dor, função e cartilagem"}. Rótulo até 22 caracteres; texto até 44, sem frase completa. NUNCA repita nas caixas um número que já esteja nos números grandes (grupos) ou no resultado: o número aparece uma vez só no card.',
  '- estudo_nome: o nome ou acrônimo do ensaio, como o artigo escreve (STEP YOUNG, Lp(a)HORIZON, SURMOUNT-5). Vazio quando o estudo não tem nome.',
  '- chips: NUNCA em artigo de revisão (o bloco dele é "Pontos principais" ou a escada). Nos outros, de 2 a 4 pares curtos que resumem o desenho (ensaio clínico: {"rotulo":"População","texto":"6 a <12 anos com obesidade"}, {"rotulo":"Intervenção","texto":"semaglutida semanal × placebo"}, {"rotulo":"Duração","texto":"68 semanas"}) ou os NÚMEROS DE INCLUSÃO da metanálise ({"texto":"83 ensaios randomizados"}, {"texto":"16.817 participantes"}, {"rotulo":"Comparação","texto":"placebo"}). Rótulo até 22 caracteres, texto até 52. Em metanálise, os números de inclusão vão AQUI e nunca nos números grandes, que ficam para o RESULTADO.',
  '- grupos: no ensaio clínico, o PRIMEIRO é a DIFERENÇA entre os grupos e leva "destaque": true e "rotulo_topo" curto (ex.: {"rotulo_topo":"Diferença","valor":"−16,2%","rotulo":"no IMC, semaglutida × placebo","destaque":true}); o segundo é um desfecho secundário ou um seguimento maior; o terceiro, um dado de segurança. "rotulo_topo" até 20 caracteres, e a TELA NÃO O MOSTRA: o que o número é, de qual grupo ou dose, em que prazo e contra quem vai inteiro em "rotulo" (até 34) e "nota" (até 42). Dois números com o mesmo rótulo e a mesma nota ficam sem identificação.',
  '- metanalise_base (SÓ quando tipo_estudo é "metanalise"): "ecr" (reúne ensaios randomizados), "observacional" (reúne coortes, caso-controle ou transversais) ou "rede" (metanálise em rede). O card escreve o tipo exato ao lado das bolinhas.',
  '- certeza (SÓ em metanálise ou revisão sistemática que use GRADE): "alta", "moderada", "baixa" ou "muito_baixa" — a certeza do desfecho PRINCIPAL. As bolinhas do card passam a mostrar a certeza, não o desenho. Se o artigo não usar GRADE, deixe vazio.',
  '- forest (metanálise que compara TRATAMENTOS): {"coluna":"Terapia","rotulo":"Redução da Lp(a) × placebo","itens":[{"rotulo":"Olpasirana","valor":-92,"texto":"−92%","ic":[-95,-88],"certeza":"baixa"}],"nota":"..."} — uma linha por tratamento, da maior para a menor redução. "valor" é número com ponto decimal e SINAL (negativo = redução); "texto" é como aparece, em português; "ic" são os dois limites do IC 95%, só quando o artigo informar. Percentual sem casa decimal desnecessária (−92%, não −92,06%).',
  '- condutas (COMPARAÇÃO ENTRE 3 CONDUTAS, quando a tabela não cabe): [{"nome":"Ablação térmica","vantagem":"chance 57% menor de complicações que a cirurgia","atencao":"sem dado de controle do tumor a longo prazo"}] — uma frase em cada, até 150 caracteres; no máximo 3 condutas. O estadiamento vai por extenso na "legenda" ("Baixo risco: tumor de até 1 cm, sem linfonodo acometido e sem metástase."), nunca em sigla.',
  '- tabela (comparação entre CONDUTAS de 2 colunas, ou metanálise com VÁRIOS DESFECHOS): condutas → {"tipo":"condutas","colunas":["","Ablação térmica","Vigilância ativa","Cirurgia"],"linhas":[{"rotulo":"Vantagem","celulas":["...","...","..."]},{"rotulo":"Atenção","celulas":["...","...","..."]}],"nota":"Baixo risco = tumor até 1 cm, sem linfonodo acometido e sem metástase (cT1aN0M0)."}; desfechos → {"colunas":["Desfecho","Efeito","Melhor modalidade","Certeza"],"linhas":[{"celulas":[{"texto":"Resistência à insulina","nota":"HOMA-IR, índice que estima a resistência à insulina"},"−1,2",{"texto":"treino combinado","destaque":true},{"certeza":"moderada"}]}]}. Texto completo em cada célula, nunca cortado; a coluna "Certeza" só entra se o artigo usar GRADE. A "nota" explica o estadiamento ou o recorte.',
  '- escada (revisão que COMPARA TIPOS DE ESTUDO): de 3 a 5 degraus, do animal ao humano — [{"nivel":"Roedores","achado":"hiperplasia e neoplasia de células C, dependentes da dose","veredito":"associacao"},{"nivel":"Metanálises e coortes","achado":"a maioria sem associação clara","veredito":"sem_associacao_clara"},{"nivel":"Farmacovigilância","achado":"sinal positivo, provavelmente por viés de notificação","veredito":"sinal_fraco"}]. Veredito do degrau: estudo observacional leva "associacao", "sem_associacao", "sem_associacao_clara", "sinal_fraco" ou "incerto"; degrau de ENSAIO CLÍNICO leva "beneficio", "sem_efeito" ou "dano". Achado em frase completa, até 120 caracteres.',
  '- levar (revisão SEM escada): de 3 a 4 itens numerados {"rotulo":"Maior benefício","texto":"frase completa, até 150 caracteres"} com o que o médico leva do artigo.',
  '- nao_mostrou (metanálise): UMA frase com o desfecho que importava e a metanálise NÃO mostrou (ex.: "nenhum ensaio demonstrou redução de eventos cardiovasculares"). Vazio quando o artigo cobriu o desfecho clínico.',
  // 07/12/2026, o professor revendo os prints: "Notas cinza abaixo dos números: no máximo 1 linha, só para explicar
  // sigla que aparece no card. Remover textos como 'Números grandes: características…', 'As barras mostram…' (não há
  // barras) e descrição de modelo experimental."
  '- legenda: UMA linha curta (até 120 caracteres) SÓ para abrir sigla, escala ou questionário que APAREÇA no card (ex.: "SF-36: questionário geral de qualidade de vida."). Vazia quando não há sigla a explicar. NUNCA diga o que os números grandes são ("características dos participantes", "tamanhos dos grupos"), nunca descreva o gráfico ("as barras mostram…") nem o modelo experimental: isso já está no rótulo de cada número. Professor, 07/12/2026: abra o termo POR EXTENSO no próprio card (no rótulo ou na nota do número) sempre que couber, e deixe a legenda só para a sigla que não couber.',
  // Professor, 07/12/2026: "Razão de risco/OR/HR no card: traduzir o número no card ('22% menos fratura') e apagar a nota."
  '- Razão de risco, razão de chances, HR, OR ou RR: NUNCA apareça como sigla no card. Traduza para a linguagem clínica no próprio número — HR 0,78 se escreve "22% menos" com o desfecho no rótulo ("22% menos" + "fratura de quadril"), HR 1,8 se escreve "risco 1,8 vez maior" — e não deixe nota nem legenda explicando a sigla. Vale no gráfico, nos números grandes, na frase, na conclusão e no rodapé. O valor da barra acompanha o número traduzido (0,22 para "22% menos"), para a barra maior ser sempre o efeito maior.',
  '- fonte_numeros e seguimento (revisão que cita números de UM estudo): de onde vêm os números ("uma coorte de 365 pacientes citada na revisão") e o tempo de seguimento. Sem isso, o aluno lê o número como se fosse da revisão.',
  '- autor: o primeiro autor como a referência escreve ("Jastreboff AM, et al"), para o cabeçalho do card completo.',
  '- pergunta (metanálise, card completo): de 3 a 4 chips da pergunta — População, Intervenções, Comparação, Desfecho.',
  '- estudos_incluidos (metanálise, card completo): 1 ou 2 linhas com nº de estudos, participantes e a data da busca.',
  '- outros_desfechos e seguranca (ensaio clínico, card completo): tabelas com os DOIS GRUPOS lado a lado — {"colunas":["Desfecho","Semaglutida","Placebo"],"linhas":[{"celulas":["IMC em 104 semanas","−9,4%","+8,4%"]}]}.',
  '- heterogeneidade (metanálise, card completo): {"nivel":"baixa"|"moderada"|"alta","texto":"o que a variabilidade significa, em linguagem simples"} — NUNCA escreva I² no texto.',
  '- certeza_txt (metanálise, card completo): uma frase sobre a certeza da evidência e o que a rebaixou.',
  '- estudos_citados (revisão, card completo): de 2 a 4 {"estudo":"...","tipo":"Coorte","achado":"..."}.',
  '- contexto (revisão, card completo): 2 tópicos curtos com o que o leitor precisa saber antes do achado.',
  '- Percentual sem casa decimal desnecessária: "−92%", não "−92,06%"; e sempre "%", nunca "pontos percentuais" ou "pp".',
  // Regras finais do Mural (professor, 07/12/2026, imagem "Mural_3_modelos_de_card").
  '- p-valor NUNCA no card recolhido (nem na tabela, nem na frase, nem na conclusão): ele só aparece no card completo.',
  '- METANÁLISE: os chips levam o nº de estudos e a população; o resultado vai numa TABELA (desfecho · efeito com unidade · "Significativa"/"Não significativa") ou, quando compara tratamentos, num mini forest plot com eixo no zero. Com tabela ou forest, NÃO mande "grupos": o card não repete a tabela em caixas de número.',
  '- ARTIGO DE REVISÃO: sem chips, sem escopo, sem as bases consultadas e sem a busca. "levar" com 3 itens numerados (rótulo em negrito + frase completa) ou, quando a revisão comparar tipos de estudo, a "escada" com até 3 degraus, cada um com o veredito.',
  '- Diretriz NÃO recebe forest, tabela de condutas nem escada: ela entra com a etiqueta "Diretriz" e os tópicos do desenho.'
].join('\n');

function normCardV2(o) {
  const c = o || {};
  const r1 = String(c.objetivo_rotulo || '').trim(), r2 = String(c.desfecho_rotulo || '').trim();
  const res = c.resultado || {}, g = res.grafico || {};
  let grafico = null;
  if (g.tipo === 'barras' || g.tipo === 'esquema') grafico = normVisual(g);
  else if (g.tipo === 'proporcao') {
    const itens = lista(g.itens).map((x) => ({ rotulo: limpar(x && x.rotulo, 18), texto: limpar(x && x.texto, 12), peso: Math.max(0, Number(x && x.peso) || 0) }))
      .filter((x) => x.rotulo && x.peso > 0).slice(0, 3);
    if (itens.length >= 2) grafico = { tipo: 'proporcao', itens };
  } else if (g.tipo === 'sequencia') {
    const itens = lista(g.itens).map((x) => ({ rotulo: limpar(x && x.rotulo, 26), texto: limpar(x && x.texto, 70), destaque: !!(x && x.destaque) }))
      .filter((x) => x.rotulo).slice(0, 5);
    if (itens.length >= 3) grafico = { tipo: 'sequencia', itens };
  }
  const numeros = lista(res.numeros).map((x) => ({ valor: limpar(x && x.valor, 10), rotulo: limpar(x && x.rotulo, 60) })).filter((x) => x.valor && x.rotulo).slice(0, 3);
  const pratica = lista(c.pratica).map((x) => ({
    icone: ICONES_PRATICA.indexOf(String((x && x.icone) || '').trim()) >= 0 ? String(x.icone).trim() : 'check',
    titulo: limpar(x && x.titulo, 48), detalhe: limpar(x && x.detalhe, 30)
  })).filter((x) => x.titulo).slice(0, 4);
  const out = {
    titulo_card: limpar(c.titulo_card, 100),
    objetivo_rotulo: r1 === 'Caso' ? 'Caso' : 'Objetivo',
    objetivo: limpar(c.objetivo, 110),
    desfecho_rotulo: ['Desfecho primário', 'Desfecho', 'Foco', 'Proposta'].indexOf(r2) >= 0 ? r2 : 'Desfecho primário',
    desfecho: limpar(c.desfecho, 110),
    resultado: (grafico || numeros.length) ? { subtitulo: limpar(res.subtitulo, 40), grafico, numeros, fonte: limpar(res.fonte, 60) } : null,
    pratica
  };
  if (c.pe) out.pe = limpar(c.pe, 60);
  // Card-infográfico completo: topo, resultado e ao menos 2 ações. Incompleto, não entra (fica o card anterior).
  // Palavra vetada pelo professor (30/11/2026: um card saiu com "pós-desmame" apesar da regra no sistema) também barra.
  out.ok = !!(out.objetivo && out.desfecho && out.resultado && out.pratica.length >= 2) && !temVetadaCard(textosDe(out).join(' '));
  return out;
}

// Campos do protótipo de 06/12/2026. Todos OPCIONAIS: o que a IA não mandar simplesmente não aparece, e o card
// continua válido pelos campos de sempre (normCardV2.ok). Assim os ~2.000 artigos já prontos seguem na tela.
function normCardV3(c) {
  const o = c || {}, out = {};
  const t = String(o.tipo_estudo || '').trim().toLowerCase();
  if (TIPOS_ESTUDO.indexOf(t) >= 0) out.tipo_estudo = t;
  const linha = (x, maxRot) => {
    if (!x || typeof x !== 'object') return null;
    const passos = lista(x.passos).map((y) => limpar(y, 34)).filter(Boolean).slice(0, 5);
    return passos.length >= 3 ? { rotulo: limpar(x.rotulo, maxRot), passos } : null;
  };
  const m = o.mecanismo;
  if (m && typeof m === 'object') {
    const sem = linha(m.sem, 40), com = linha(m.com, 60);
    if (sem && com) out.mecanismo = { sem, com };
  }
  const mini = lista(o.mini).map((x) => ({ rotulo: limpar(x && x.rotulo, 20), texto: limpar(x && x.texto, 70) }))
    .filter((x) => x.rotulo && x.texto).slice(0, 3);
  if (mini.length === 3) out.mini = mini;
  // O 1º grupo do ensaio clínico é a DIFERENÇA entre os grupos: leva "rotulo_topo" e "destaque" (protótipo de 07/12/2026).
  const grupos = lista(o.grupos).map((x) => {
    const g = { valor: limpar(x && x.valor, 10), rotulo: limpar(x && x.rotulo, 34), nota: limpar(x && x.nota, 42) };
    const rtp = limpar(x && x.rotulo_topo, 20); if (rtp) g.rotulo_topo = rtp;
    if (x && x.destaque) g.destaque = true;
    return g;
  })
    .filter((x) => x.valor && x.rotulo).slice(0, 3);
  if (grupos.length >= 2) out.grupos = grupos;
  const cf = limpar(o.conclusao_frase, 220);
  if (cf) out.conclusao_frase = cf;
  const des = lista(o.desenho).map((x) => ({ rotulo: limpar(x && x.rotulo, 30), texto: limpar(x && x.texto, 130) }))
    .filter((x) => x.rotulo && x.texto).slice(0, 5);
  if (des.length >= 3) out.desenho = des;
  const res = lista(o.resultados).map((x) => limpar(x, 230)).filter(Boolean).slice(0, 4);
  if (res.length >= 2) out.resultados = res;
  const lim = lista(o.limitacoes).map((x) => limpar(x, 180)).filter(Boolean).slice(0, 3);
  if (lim.length) out.limitacoes = lim;
  const np = o.na_pratica;
  if (np && typeof np === 'object') {
    const v = String(np.veredito || '').trim().toLowerCase(), tx = limpar(np.texto, 200);
    if (VEREDITOS.indexOf(v) >= 0 && tx) out.na_pratica = { veredito: v, texto: tx };
  }
  const ref = limpar(o.referencia, 180);
  if (ref) out.referencia = ref;
  return out;
}

// Normaliza os campos dos protótipos de 07/12/2026. Tudo opcional; o que não vier simplesmente não aparece.
function normCardV4(c) {
  const o = c || {}, out = {};
  const umDe = (v, lista) => (lista.indexOf(String(v || '').trim().toLowerCase()) >= 0 ? String(v).trim().toLowerCase() : '');
  const chips = (l, n) => lista(l).map((x) => ({ rotulo: limpar(x && x.rotulo, 24), texto: limpar(x && x.texto, 60) }))
    .filter((x) => x.texto || x.rotulo).slice(0, n);
  const rt = umDe(o.resultado_tipo, RESULTADOS_ECR); if (rt) out.resultado_tipo = rt;
  const en = limpar(o.estudo_nome, 30); if (en) out.estudo_nome = en;
  const ch = chips(o.chips, 4); if (ch.length >= 2) out.chips = ch;
  // As 3 caixas do slide 1 do card em slides (professor, 13/12/2026). Com menos de 2, o card usa os chips.
  const cxs = lista(o.caixas).map((x) => ({ rotulo: limpar(x && x.rotulo, 24), texto: limpar(x && x.texto, 52) }))
    .filter((x) => x.rotulo && x.texto).slice(0, 3);
  if (cxs.length >= 2) out.caixas = cxs;
  const mb = umDe(o.metanalise_base, BASES_META); if (mb) out.metanalise_base = mb;
  const cz = umDe(o.certeza, CERTEZAS); if (cz) out.certeza = cz;
  // forest plot
  const f = o.forest;
  if (f && typeof f === 'object') {
    const itens = lista(f.itens).map((x) => {
      const v = Number(x && x.valor);
      const ic = lista(x && x.ic).map((y) => Number(y)).filter((y) => isFinite(y));
      const it = { rotulo: limpar(x && x.rotulo, 30), valor: isFinite(v) ? v : null, texto: limpar(x && x.texto, 12) };
      if (ic.length === 2) it.ic = [ic[0], ic[1]];
      const c2 = umDe(x && x.certeza, CERTEZAS); if (c2) it.certeza = c2;
      return it;
    }).filter((x) => x.rotulo && x.valor !== null && x.texto).slice(0, 6);
    if (itens.length >= 2) out.forest = { coluna: limpar(f.coluna, 20), rotulo: limpar(f.rotulo, 46), nota: limpar(f.nota, 170), itens };
  }
  // tabelas do card
  const tab = (t, maxLin) => {
    if (!t || typeof t !== 'object') return null;
    const cel = (x) => {
      if (x && typeof x === 'object') {
        const c3 = umDe(x.certeza, CERTEZAS);
        if (c3) return { certeza: c3 };
        const tx = limpar(x.texto, 160);
        return tx ? { texto: tx, nota: limpar(x.nota, 90), destaque: !!x.destaque } : null;
      }
      const tx = limpar(x, 160);
      return tx ? tx : '';
    };
    const colunas = lista(t.colunas).map((x) => limpar(x, 30)).slice(0, 5);
    const linhas = lista(t.linhas).map((l) => ({
      rotulo: limpar(l && l.rotulo, 18),
      celulas: lista(l && l.celulas).map(cel).filter((x) => x !== null).slice(0, 4)
    })).filter((l) => l.celulas.length).slice(0, maxLin);
    if (!linhas.length) return null;
    const saida = { colunas, linhas };
    if (String(t.tipo || '').trim() === 'condutas') saida.tipo = 'condutas';
    const n = limpar(t.nota, 180); if (n) saida.nota = n;
    return saida;
  };
  const tb = tab(o.tabela, 6); if (tb) out.tabela = tb;
  // Comparação entre condutas em BLOCOS (professor, 07/12/2026): uma conduta por bloco, com vantagem e atenção.
  const cond = lista(o.condutas).map((x) => ({ nome: limpar(x && x.nome, 40), vantagem: limpar(x && x.vantagem, 150), atencao: limpar(x && x.atencao, 150) }))
    .filter((x) => x.nome && (x.vantagem || x.atencao)).slice(0, 3);
  if (cond.length) out.condutas = cond;
  const od = tab(o.outros_desfechos, 6); if (od) out.outros_desfechos = od;
  const sg = tab(o.seguranca, 6); if (sg) out.seguranca = sg;
  // escada de evidência
  const esc = lista(o.escada).map((x) => {
    const v = umDe(x && x.veredito, VEREDITOS_ESCADA);
    const e = { nivel: limpar(x && x.nivel, 34), achado: limpar(x && x.achado, 130) };
    if (v) e.veredito = v;
    return e;
  }).filter((x) => x.nivel && x.achado).slice(0, 5);
  if (esc.length >= 3) out.escada = esc;
  // o que levar para a prática
  const lev = lista(o.levar).map((x) => ({ rotulo: limpar(x && x.rotulo, 34), texto: limpar(x && x.texto, 160) }))
    .filter((x) => x.rotulo && x.texto).slice(0, 4);
  if (lev.length >= 3) out.levar = lev;
  const nm = limpar(o.nao_mostrou, 180); if (nm) out.nao_mostrou = nm;
  const lg = limpar(o.legenda, 120); if (lg) out.legenda = lg;   // 1 linha (07/12/2026); antes 260, que dava 3 linhas de cinza
  const fn = limpar(o.fonte_numeros, 90); if (fn) out.fonte_numeros = fn;
  const sq = limpar(o.seguimento, 46); if (sq) out.seguimento = sq;
  const au = limpar(o.autor, 70); if (au) out.autor = au;
  const pg = chips(o.pergunta, 4); if (pg.length >= 3) out.pergunta = pg;
  const ei = lista(o.estudos_incluidos).map((x) => limpar(x, 180)).filter(Boolean).slice(0, 3);
  if (ei.length) out.estudos_incluidos = ei;
  const h = o.heterogeneidade;
  if (h && typeof h === 'object') {
    const nv = umDe(h.nivel, ['baixa', 'moderada', 'alta']), tx = limpar(h.texto, 200);
    if (nv && tx) out.heterogeneidade = { nivel: nv, texto: tx };
  }
  const ct = limpar(o.certeza_txt, 220); if (ct) out.certeza_txt = ct;
  const ec = lista(o.estudos_citados).map((x) => ({ estudo: limpar(x && x.estudo, 36), tipo: limpar(x && x.tipo, 28), achado: limpar(x && x.achado, 110) }))
    .filter((x) => x.estudo && x.achado).slice(0, 4);
  if (ec.length >= 2) out.estudos_citados = ec;
  const cx = lista(o.contexto).map((x) => limpar(x, 220)).filter(Boolean).slice(0, 2);
  if (cx.length) out.contexto = cx;
  return out;
}

function montarPrompt(item, fonte) {
  const integral = fonte.base === 'texto_integral';
  return `Monte o CARD e a PÁGINA do artigo abaixo para o Mural do Endodirect. Responda APENAS com um objeto JSON válido, sem texto antes ou depois (dentro dos textos, NUNCA use aspas duplas: use aspas simples), neste formato:

{"card":{"tipo_estudo":"ecr","titulo_card":"...","objetivo_rotulo":"Objetivo","objetivo":"...","desfecho_rotulo":"Desfecho primário","desfecho":"...","resultado":{"subtitulo":"...","grafico":{...},"numeros":[{"valor":"...","rotulo":"..."}],"fonte":"..."},"pratica":[{"icone":"...","titulo":"...","detalhe":"..."}],"visual":{...},"conclusao":"...","conclusao_frase":"...","frase":"...","nota":"...","nota_tipo":"desfecho" ou "limitacao","pe":"...",
 "mecanismo":{"sem":{"rotulo":"...","passos":["..."]},"com":{"rotulo":"...","passos":["..."]}},"mini":[{"rotulo":"Modelo","texto":"..."}],"grupos":[{"rotulo_topo":"Diferença","valor":"...","rotulo":"...","nota":"...","destaque":true}],
 "desenho":[{"rotulo":"Tipo","texto":"..."}],"resultados":["..."],"limitacoes":["..."],"na_pratica":{"veredito":"sem_aplicacao","texto":"..."},"referencia":"...",
 "resultado_tipo":"beneficio","estudo_nome":"...","caixas":[{"rotulo":"Exposição","texto":"..."},{"rotulo":"Seguimento","texto":"..."},{"rotulo":"Desfechos","texto":"..."}],"chips":[{"rotulo":"População","texto":"..."}],"metanalise_base":"ecr","certeza":"baixa",
 "forest":{"coluna":"Terapia","rotulo":"...","itens":[{"rotulo":"...","valor":-92,"texto":"−92%","ic":[-95,-88],"certeza":"baixa"}],"nota":"..."},
 "tabela":{"tipo":"condutas","colunas":["...","..."],"linhas":[{"rotulo":"Vantagem","celulas":["..."]}],"nota":"..."},
 "escada":[{"nivel":"Roedores","achado":"...","veredito":"associacao"}],"levar":[{"rotulo":"...","texto":"..."}],
 "nao_mostrou":"...","legenda":"...","fonte_numeros":"...","seguimento":"...","autor":"Jastreboff AM, et al",
 "pergunta":[{"rotulo":"População","texto":"..."}],"estudos_incluidos":["..."],
 "outros_desfechos":{"colunas":["Desfecho","Grupo A","Grupo B"],"linhas":[{"celulas":["...","...","..."]}]},
 "seguranca":{"colunas":["Evento","Grupo A","Grupo B"],"linhas":[{"celulas":["...","...","..."]}]},
 "heterogeneidade":{"nivel":"alta","texto":"..."},"certeza_txt":"...","estudos_citados":[{"estudo":"...","tipo":"...","achado":"..."}],"contexto":["..."]},
 "pagina":{"destaques":[{"valor":"...","rotulo":"..."}],"contexto":["..."],"introducao":"...","desenho":[{"rotulo":"Modelo","texto":"..."}],"desenho_mais":["..."],"metodologia":[{"rotulo":"Desenho","texto":"..."},{"rotulo":"Destaque","itens":["..."]}],
 "resultados":{"grupos":[{"subtitulo":"...","itens":["..."]}],"sem_numeros":"","tabelas":[{"titulo":"...","colunas":["..."],"linhas":[["..."]],"nota":"..."}],"itens":["..."]},
 "discussao":["..."],"limitacoes":["..."],"conclusao":"..."}}

REGRAS DO CARD (é um infográfico lido de cima para baixo: Objetivo/Caso → Desfecho → Resultado → Conclusão prática; nada de parágrafo)
${REGRAS_CARD_V2}
${REGRAS_CARD_V3}
${REGRAS_CARD_V4}
- conclusao: até 100 caracteres: a mensagem prática dos autores em uma frase (reserva, quando faltar a "pratica").
- frase: UMA frase técnica, até 170 caracteres, com o achado principal e o número que o sustenta. Marque com **negrito** no máximo 2 trechos curtos. Tom: "Excesso de risco concentrado no DMG com **3 pontos alterados** (OR ajustada 5,42); com 1 ponto, OR 1,95."
- visual: OBRIGATÓRIO — todo card tem um infográfico. Escolha UM:
  a) {"tipo":"barras","rotulo":"o que as barras medem (até 60 caracteres)","itens":[{"rotulo":"grupo autoexplicativo (até 28 caracteres; ex.: 'DMG com 1 ponto alterado', nunca sigla solta como 'DMG-1')","valor":9.4,"texto":"9,4%","destaque":false}]} — de 2 a 5 grupos comparáveis na MESMA medida (taxa de um desfecho, perda de peso, HbA1c final). "valor" é número com ponto decimal (comprimento da barra); "texto" é como aparece, em português (vírgula decimal e unidade). "destaque": true só no grupo de maior efeito.
  b) {"tipo":"numeros","itens":[{"valor":"16","rotulo":"casos, todos em mulheres"}]} — 2 ou 3 números-chave (valor até 8 caracteres; rótulo até 50) quando não há grupos comparáveis (série de casos, revisão, transversal).
  c) {"tipo":"esquema","titulo":"o que o esquema mostra (até 50 caracteres)","itens":[{"rotulo":"ideia-chave (até 24 caracteres)","texto":"explicação curta (até 80 caracteres)"}]} — quando o texto não traz números úteis (revisão narrativa, perspectiva, diretriz, hipótese): de 3 a 4 blocos com o raciocínio central do artigo, na ordem lógica (conceitos, etapas, mecanismos ou recomendações). Use só o que está no texto; nenhum número que não esteja nele.
- nota: até 120 caracteres. Com nota_tipo "desfecho", diga o que foi medido (ex.: "Desfecho primário composto: prematuridade, macrossomia, hipoglicemia e asfixia neonatais"). Com nota_tipo "limitacao", a principal limitação, sem rótulo (ex.: "16 relatos e séries de casos, com dados incompletos").
- pe: até 50 caracteres: desenho · tamanho (ex.: "Coorte retrospectiva · 700 gestantes", "ECR · 12 semanas", "Revisão narrativa").

REGRAS DA PÁGINA (tópicos técnicos: Introdução, Metodologia, Resultados, Discussão, Conclusão)
- contexto: 3 tópicos curtos (até 240 caracteres cada), explicando cada sigla na primeira vez. O ÚLTIMO é a pergunta do estudo. Substitui a introdução corrida: nada de parágrafo longo, nada de repetir os resultados.
- desenho: EXATAMENTE 3 cartões, nesta ordem — {"rotulo":"Modelo"} ou {"rotulo":"População"}, {"rotulo":"Intervenção × comparação"}, {"rotulo":"Desfechos"}. Até 280 caracteres cada.
- desenho_mais: o detalhe técnico de bancada (linhagens celulares, anticorpos, ensaios, doses de reagente) em até 6 linhas, que a tela esconde atrás de um "ver mais". Vazio quando não houver.
- resultados.grupos: os resultados AGRUPADOS por subtítulo, com número sempre que o texto trouxer. Em estudo básico, agrupe por onde o achado aconteceu ("Nos hepatócitos", "Nos camundongos", "Mecanismo"); em estudo clínico, por "Desfecho primário", "Desfechos secundários", "Segurança". De 2 a 5 frases por grupo.
- resultados.sem_numeros: UMA frase, só quando o texto fornecido não traz números para os resultados (ex.: "O resumo publicado não traz os valores de cada grupo."). Vazio quando houver números.
- destaques: 2 ou 3 números-chave para o topo da página (valor até 8 caracteres; rótulo até 60). Só ACHADO CLÍNICO:
  risco, efeito, prevalência, dose, tempo, tamanho da amostra, número de estudos reunidos. NUNCA número que descreve
  o trabalho dos autores — "4 níveis qualitativos de evidência atribuídos por afirmação", "5 perfis de pesquisa
  propostos", "3 domínios do arcabouço", "145 referências incluídas", "6 categorias resumidas pelos autores".
  Professor, 04/12/2026: "são informações muito detalhistas e sem importância clínica relevante". Se a revisão não
  tiver 2 números clínicos, traga 1 só, ou nenhum.
- introducao: um parágrafo de 60 a 120 palavras: o contexto e a pergunta do estudo.
- metodologia: tabela OBJETIVA, uma linha por item, até 300 caracteres por linha. Use, nesta ordem, as linhas que se aplicam ao desenho:
  * ensaio clínico, coorte, caso-controle, transversal: "Desenho", "Amostra" (tamanho e grupos com n), "Inclusão", "Exclusão", "Intervenção" ou "Exposição" (se houver), "Desfecho primário", "Desfechos secundários", "Seguimento" (se houver), "Destaque".
  * metanálise: "Desenho", "Busca" (bases e período), "Estudos incluídos" (nº de estudos e de participantes), "Inclusão", "Desfecho primário", "Desfechos secundários", "Destaque".
  * diretriz / consenso: "Desenho" (quem elaborou e como graduou a evidência), "Escopo", "Público-alvo", "Destaque".
  * artigo de revisão (revisão sistemática sem metanálise, revisão narrativa) e perspectiva: SÓ "Desenho" (o tipo de revisão e o recorte clínico do artigo na mesma linha) e "Destaque". NUNCA a linha "Escopo", nunca as bases consultadas e nunca a linha "Busca" (professor, 07/12/2026: "quando for artigo de revisão, não precisa nem de escopo, nem de bases. E nem dessa busca").
  * relato ou série de casos: "Desenho", "Casos", "Destaque".
  Se o texto não informar um item que se aplica (ex.: critérios de exclusão), escreva "${integral ? 'Não informado no artigo.' : 'Não informado no resumo.'}".
  A linha "Destaque" leva "itens" (1 a 3 frases) em vez de "texto": um ponto do método que muda a leitura do resultado (tratamento igual entre os grupos, escolha do desfecho composto, população selecionada). NUNCA descreva modelo estatístico, teste ou método de ajuste.
- resultados: "tabelas": de 0 a 2 tabelas pequenas com os números principais (até 6 colunas, até 8 linhas, células curtas; ex.: colunas ["Grupo","n","Desfecho primário","OR ajustada (IC 95%)"]); "itens": de 3 a 6 frases com os demais resultados e seus números (efeito com IC 95% e p quando o texto der).
- discussao: 2 ou 3 parágrafos (até 110 palavras cada): como os autores interpretam, o mecanismo proposto, a comparação com outros estudos e a implicação prática que os AUTORES propõem.
- limitacoes: 2 a 4 frases curtas.
- conclusao: um parágrafo de até 80 palavras, fiel à conclusão dos autores.
- Português do Brasil, vírgula decimal, fármacos pela DCB. Siglas consagradas (DMG, HbA1c, IMC, OR, IC 95%, TOTG) podem ser usadas; abra as menos comuns na primeira vez.
${integral ? '' : '- Só há o RESUMO publicado: seja conservador. A página fica menor; não invente o que o resumo não diz.\n'}
ARTIGO
Título original: ${item.titulo || ''}
Título em português: ${item.titulo_pt || item.titulo || ''}
Revista: ${item.fonte || ''}
Data: ${item.publicationDate || ''}
Tipo (classificação do Mural): ${item.tipo || ''}${item.studyType ? ' / ' + item.studyType : ''}
Fonte do texto abaixo: ${integral ? 'TEXTO INTEGRAL (acesso aberto)' : 'RESUMO PUBLICADO (o texto integral não está aberto)'}

TEXTO:
${fonte.texto}`;
}

// ---------------------------------------------------------------------------
// Texto do artigo: integral (PMC) ou resumo (PubMed).
// ---------------------------------------------------------------------------
async function obterTexto(item, deps) {
  const d = deps || {};
  const ft = pmcIdFromLink(item && item.link) ? await (d.fetchFullText || fetchFullText)(item.link).catch(() => null) : null;
  if (ft && Array.isArray(ft.secoes) && ft.secoes.length && (ft.palavras || 0) >= 600) {
    return {
      base: 'texto_integral',
      texto: fullTextForPrompt(ft, d.teto || TETO_TEXTO),
      meta: { pmcid: ft.pmcid || '', licenca: (ft.licenca && ft.licenca.cc) || '(não declarada)', palavras: ft.palavras || 0 }
    };
  }
  const pmid = String((item && item.pmid) || '').trim();
  if (/^\d+$/.test(pmid)) {
    const arts = await (d.fetchArticles || fetchArticles)([pmid]).catch(() => []);
    const ab = String((arts && arts[0] && arts[0].abstract) || '').trim();
    if (ab.length >= 200) return { base: 'resumo', texto: ab, meta: { pmid } };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Saída da IA → objeto limpo. Tudo que chega à tela passa por aqui.
// ---------------------------------------------------------------------------
function extrairJson(txt) {
  const s = String(txt || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  const r = extrairJsonDe(s.slice(a, b + 1));
  if (r) return r;
  // 30/11/2026: 7 dos 10 artigos seguiram em 'json_invalido' depois do reparo das aspas, todos de ciência básica
  // (genes, linhagens celulares). Suspeita: a API refaz o pedido em outro modelo (fallbacks: 'default') e o texto
  // chega com o começo da 1ª tentativa, cortado, seguido da resposta inteira. Tenta a partir de cada '{"card"',
  // da última para a primeira.
  const inicios = [];
  const re = /\{\s*"card"\s*:/g; let m;
  while ((m = re.exec(s))) inicios.push(m.index);
  for (let k = inicios.length - 1; k >= 0; k--) {
    if (inicios[k] === a) continue;
    const r2 = extrairJsonDe(s.slice(inicios[k], b + 1));
    if (r2) return r2;
  }
  return null;
}

function extrairJsonDe(bruto) {
  try { return JSON.parse(bruto); } catch (e) { /* tenta o reparo abaixo */ }
  // Reparo mínimo dos dois defeitos mais comuns de JSON escrito por modelo: vírgula sobrando
  // antes de } ou ] e aspas tipográficas usadas como delimitador.
  try { return JSON.parse(bruto.replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, '"')); } catch (e) { /* segue */ }
  // 3º reparo (30/11/2026): 10 artigos caíram em 'json_invalido' duas vezes (ex.: "Imunossupressão como hipotético
  // eixo..."), com o começo da resposta correto. Os defeitos que sobram são aspas sem escape DENTRO de um texto
  // (o "chamado "eixo" central") e quebra de linha crua dentro de um texto. Reescreve o JSON caractere a caractere.
  try { return JSON.parse(repararJson(bruto.replace(/[“”]/g, '"')).replace(/,\s*([}\]])/g, '$1')); } catch (e) { return null; }
}

// Onde o JSON quebrou (para o registro da linha 'falhou'): erro do parser com o trecho em volta, tamanho do texto,
// quantos '{"card"' vieram e se a API refez o pedido em outro modelo.
function diagnosticoJson(lido) {
  const t = String((lido && lido.texto) || '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  let msg = 'sem_chaves', trecho = t.slice(0, 120);
  if (a >= 0 && b > a) {
    const bruto = repararJson(t.slice(a, b + 1).replace(/[“”]/g, '"'));
    try { JSON.parse(bruto); msg = 'ok_apos_reparo'; } catch (e) {
      msg = String(e && e.message || e).slice(0, 120);
      const pm = msg.match(/position (\d+)/);
      if (pm) { const p = Number(pm[1]); trecho = bruto.slice(Math.max(0, p - 90), p + 60); }
    }
  }
  const cards = (t.match(/\{\s*"card"\s*:/g) || []).length;
  return ('len ' + t.length + ' · cards ' + cards + ' · fallback ' + (lido && lido.fallback ? 'sim' : 'não') + ' · pos ' + String((lido && lido.posFallback) || '').length + ' · ' + msg + ' · …' + trecho).slice(0, 480);
}

// Percorre o JSON escrito pelo modelo: dentro de um texto, aspas que não fecham o texto (o próximo caractere
// visível não é , : } ]) viram \", e quebra de linha/tabulação crua vira espaço.
function repararJson(s) {
  let out = '', dentro = false, esc = false;
  const pilha = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!dentro) {
      out += ch;
      if (ch === '"') dentro = true;
      else if (ch === '{') pilha.push('}');
      else if (ch === '[') pilha.push(']');
      else if ((ch === '}' || ch === ']') && pilha.length) pilha.pop();
      continue;
    }
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') {
      // Barra invertida que não é escape válido de JSON (ex.: "p \< 0,05") vira barra literal.
      if (/["\\/bfnrtu]/.test(s[i + 1] || '')) { out += ch; esc = true; } else out += '\\\\';
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < s.length && /\s/.test(s[j])) j++;
      const prox = s[j];
      if (prox === undefined || prox === ',' || prox === ':' || prox === '}' || prox === ']') { out += ch; dentro = false; }
      else out += '\\"';
      continue;
    }
    if (ch === '\n' || ch === '\r' || ch === '\t') { out += ' '; continue; }
    out += ch;
  }
  // 30/11/2026 (diagnóstico gravado): com fallback da API, o texto chega completo mas SEM a última chave
  // ("…ensaios estratificados.\"}}" em vez de "}}}"). Fecha o que ficou aberto, na ordem certa.
  if (dentro) out += '"';
  while (pilha.length) out += pilha.pop();
  return out;
}

// Texto limpo: sem HTML, espaços normalizados, fármacos em DCB e teto de tamanho (corte na
// última palavra inteira). O único realce aceito é **negrito**, que a tela converte.
function limpar(v, max) {
// ⚠️ SÓ TAG DE VERDADE: `<` seguido de LETRA (ou `</`). A versão antiga, /<[^>]*>/g, apagava tudo entre um
// `<` e o `>` seguinte do MESMO campo — e corte clínico com `<` e `>` é comum: 'HbA1c <7% nos que tinham
// TSH >10 mUI/L' virava 'HbA1c 10 mUI/L', mudando o sentido, em silêncio e antes da conferência de números
// (achado na rodada de 02/12/2026, num card com faixas de quartil).
// 🧨 SÓ TAG COM NOME DE TAG. O padrão anterior (`<` + qualquer letra … `>`) ainda apagava texto clínico em
// silêncio: "peso ao nascer (<P3, P3–<P10, P10–P90, >P90–P97 e >P97)" virava "(P90–P97 e >P97)", porque `<P3,`
// começa com letra e o `>` de ">P90" fecha o suposto marcador (achado em 06/12/2026, ao refazer os artigos).
// Agora a limpeza só tira o que tem NOME DE TAG de verdade (HTML e o XML JATS do PMC): `<P3` e `<Q1` ficam.
  let s = farmacosPt(String(v == null ? '' : v).replace(/<\/?(?:a|abbr|address|area|article|aside|audio|b|base|bdi|bdo|big|blockquote|body|br|button|canvas|caption|center|cite|code|col|colgroup|data|datalist|dd|del|details|dfn|dialog|div|dl|dt|em|embed|fieldset|figcaption|figure|font|footer|form|h1|h2|h3|h4|h5|h6|head|header|hgroup|hr|html|i|iframe|img|input|ins|kbd|label|legend|li|link|main|map|mark|menu|meta|meter|nav|nobr|noscript|object|ol|optgroup|option|output|p|param|picture|pre|progress|q|rp|rt|ruby|s|samp|script|section|select|small|source|span|strike|strong|style|sub|summary|sup|svg|table|tbody|td|template|textarea|tfoot|th|thead|time|title|tr|track|tt|u|ul|var|video|wbr|abstract|alt-text|alternatives|array|attrib|award-id|bold|boxed-text|break|caption|chem-struct|contrib|corresp|def|def-item|def-list|disp-formula|disp-quote|ext-link|fig|fn|funding-source|given-names|graphic|inline-formula|inline-graphic|italic|list|list-item|media|monospace|named-content|private-char|roman|sans-serif|sc|sec|statement|styled-content|supplementary-material|tex-math|table-wrap|term|underline|uri|verse-group|xref|mml:[a-z]+|m:[a-z]+)(?:\s[^<>]*)?\/?>/gi, '').replace(/\s+/g, ' ').trim());
  s = s.replace(/\bimit(a|am|ar|ando|ou|aram|e|em)\b/gi, function (m, suf) {
    const mapa = { a: 'mimetiza', am: 'mimetizam', ar: 'mimetizar', ando: 'mimetizando', ou: 'mimetizou', aram: 'mimetizaram', e: 'mimetize', em: 'mimetizem' };
    const out = mapa[suf.toLowerCase()] || m;
    return m[0] === m[0].toUpperCase() ? out[0].toUpperCase() + out.slice(1) : out;
  });
  if (max && s.length > max) s = s.slice(0, max).replace(/\s+\S*$/, '') + '…';
  return s;
}
const lista = (v) => (Array.isArray(v) ? v : []);

function normVisual(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.tipo === 'barras') {
    const itens = lista(v.itens).map((x) => ({
      rotulo: limpar(x && x.rotulo, 32),
      valor: Number(x && x.valor),
      texto: limpar(x && x.texto, 18),
      destaque: !!(x && x.destaque)
    })).filter((x) => x.rotulo && x.texto && Number.isFinite(x.valor)).slice(0, 5);
    if (itens.length < 2) return null;
    return { tipo: 'barras', rotulo: limpar(v.rotulo, 70), itens };
  }
  if (v.tipo === 'esquema') {
    const itens = lista(v.itens).map((x) => ({ rotulo: limpar(x && x.rotulo, 30), texto: limpar(x && x.texto, 100) }))
      .filter((x) => x.rotulo).slice(0, 5);
    return itens.length >= 2 ? { tipo: 'esquema', titulo: limpar(v.titulo, 60), itens } : null;
  }
  if (v.tipo === 'numeros') {
    const itens = lista(v.itens).map((x) => ({ valor: limpar(x && x.valor, 10), rotulo: limpar(x && x.rotulo, 60) }))
      .filter((x) => x.valor && x.rotulo).slice(0, 3);
    return itens.length >= 2 ? { tipo: 'numeros', itens } : null;
  }
  return null;
}

// Seções da página fora do lugar (30/11/2026): quando a IA esquece de fechar um objeto do meio (ex.: "resultados"),
// as seções seguintes ficam DENTRO dele e o reparo do fim do texto não as devolve ao nível da página ("campos_faltando:
// conclusao" em 2 artigos). Sobe cada seção que faltar e estiver um nível abaixo.
const SECOES_PAGINA = ['destaques', 'introducao', 'metodologia', 'resultados', 'discussao', 'limitacoes', 'conclusao'];
function icarSecoes(p) {
  const out = Object.assign({}, p);
  SECOES_PAGINA.forEach((k) => {
    if (out[k] != null && out[k] !== '') return;
    const filhos = Object.keys(p).map((x) => p[x]).filter((v) => v && typeof v === 'object' && !Array.isArray(v));
    for (const v of filhos) { if (v[k] != null && v[k] !== '') { out[k] = v[k]; break; } }
  });
  return out;
}

function normalizar(obj) {
  const c = obj && obj.card;
  let p = obj && (obj.pagina || (c && c.pagina));
  if (!c || !p) return null;
  p = icarSecoes(p);
  const card = {
    frase: limpar(c.frase, 200),
    visual: normVisual(c.visual),
    nota: limpar(c.nota, 140),
    nota_tipo: c.nota_tipo === 'limitacao' ? 'limitacao' : 'desfecho',
    pe: limpar(c.pe, 60)
  };
  Object.assign(card, normEtapas(c));
  { const v2 = normCardV2(c); const ok = v2.ok; delete v2.ok; if (ok) { Object.assign(card, v2); if (!v2.pe) card.pe = limpar(c.pe, 60); } }
  Object.assign(card, normCardV3(c), normCardV4(c));
  const metodologia = lista(p.metodologia).map((m) => {
    const rotulo = limpar(m && m.rotulo, 40);
    const itens = lista(m && m.itens).map((t) => limpar(t, 320)).filter(Boolean).slice(0, 3);
    const texto = limpar(m && m.texto, 360);
    return itens.length ? { rotulo, itens } : { rotulo, texto };
  }).filter((m) => m.rotulo && (m.texto || (m.itens && m.itens.length))).slice(0, 10);
  const tabelas = lista(p.resultados && p.resultados.tabelas).map((t) => {
    const colunas = lista(t && t.colunas).map((x) => limpar(x, 50)).slice(0, 6);
    const linhas = lista(t && t.linhas).map((l) => lista(l).map((x) => limpar(x, 60)).slice(0, colunas.length))
      .filter((l) => l.length === colunas.length && l.some(Boolean)).slice(0, 8);
    return { titulo: limpar(t && t.titulo, 90), colunas, linhas, nota: limpar(t && t.nota, 200) };
  }).filter((t) => t.colunas.length >= 2 && t.linhas.length >= 1).slice(0, 2);
  const pagina = {
    destaques: lista(p.destaques).map((x) => ({ valor: limpar(x && x.valor, 10), rotulo: limpar(x && x.rotulo, 70) }))
      .filter((x) => x.valor && x.rotulo).slice(0, 3),
    introducao: limpar(p.introducao, 1100),
    metodologia,
    resultados: { tabelas, itens: lista(p.resultados && p.resultados.itens).map((t) => limpar(t, 420)).filter(Boolean).slice(0, 6) },
    discussao: lista(p.discussao).map((t) => limpar(t, 950)).filter(Boolean).slice(0, 3),
    limitacoes: lista(p.limitacoes).map((t) => limpar(t, 260)).filter(Boolean).slice(0, 4),
    conclusao: limpar(p.conclusao, 700)
  };
  // Página no formato do protótipo de 06/12/2026 (professor): contexto em tópicos no lugar da introdução corrida,
  // desenho em três cartões com o detalhe de bancada recolhido e resultados agrupados por subtítulo. Opcionais:
  // sem eles a página antiga (introdução, metodologia, resultados, discussão, conclusão) continua sendo desenhada.
  const contexto = lista(p.contexto).map((t) => limpar(t, 260)).filter(Boolean).slice(0, 4);
  if (contexto.length >= 2) pagina.contexto = contexto;
  const pdes = lista(p.desenho).map((x) => ({ rotulo: limpar(x && x.rotulo, 30), texto: limpar(x && x.texto, 300) }))
    .filter((x) => x.rotulo && x.texto).slice(0, 3);
  if (pdes.length === 3) pagina.desenho = pdes;
  const pmais = lista(p.desenho_mais).map((t) => limpar(t, 300)).filter(Boolean).slice(0, 6);
  if (pmais.length) pagina.desenho_mais = pmais;
  const grupos = lista(p.resultados && p.resultados.grupos).map((g) => ({
    subtitulo: limpar(g && g.subtitulo, 60),
    itens: lista(g && g.itens).map((t) => limpar(t, 300)).filter(Boolean).slice(0, 5)
  })).filter((g) => g.subtitulo && g.itens.length).slice(0, 4);
  if (grupos.length) pagina.resultados.grupos = grupos;
  const semNum = limpar(p.resultados && p.resultados.sem_numeros, 220);
  if (semNum) pagina.resultados.sem_numeros = semNum;
  // Obrigatórios: frase do card, introdução, metodologia (≥ 2 linhas) e conclusão. Resultados e
  // discussão podem faltar: revisão narrativa não tem resultado numérico, e o resumo publicado
  // muitas vezes não traz discussão (medido nas primeiras gerações, 30/11/2026).
  const faltou = [];
  if (!card.frase) faltou.push('frase');
  if (!pagina.introducao) faltou.push('introducao');
  if (pagina.metodologia.length < 2) faltou.push('metodologia');
  if (!pagina.conclusao) faltou.push('conclusao');
  if (faltou.length) { normalizar.ultimoFaltou = faltou; return null; }
  return { card, pagina };
}

// ---------------------------------------------------------------------------
// Conferência dos números: cada número da saída precisa existir no texto enviado.
// ---------------------------------------------------------------------------
// Interpretações numéricas de um token ("4.000" pode ser 4000 em português ou 4,0 em
// inglês; "1,95" é 1.95; "4,000" pode ser 4000 em inglês).
function leituras(tok) {
  const t = String(tok).replace(/[.,]+$/, '');
  const out = new Set();
  const temP = t.indexOf('.') >= 0, temV = t.indexOf(',') >= 0;
  if (temP && temV) {
    out.add(Number(t.replace(/\./g, '').replace(',', '.')));
    out.add(Number(t.replace(/,/g, '')));
  } else if (temV) {
    out.add(Number(t.replace(',', '.')));
    if (/^\d{1,3}(,\d{3})+$/.test(t)) out.add(Number(t.replace(/,/g, '')));
  } else if (temP) {
    out.add(Number(t));
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) out.add(Number(t.replace(/\./g, '')));
  } else out.add(Number(t));
  return [...out].filter((n) => Number.isFinite(n));
}
const RE_NUM = /\d[\d.,]*\d|\d/g;
function numerosDe(texto) { return (String(texto || '').match(RE_NUM) || []); }

function textosDe(o, acc) {
  const a = acc || [];
  if (o == null) return a;
  if (typeof o === 'string') a.push(o);
  else if (Array.isArray(o)) o.forEach((x) => textosDe(x, a));
  else if (typeof o === 'object') Object.keys(o).forEach((k) => { if (k !== 'valor' || typeof o[k] === 'string') textosDe(o[k], a); });
  return a;
}

// Como o número está escrito na FONTE (30/11/2026): a Lancet usa ponto médio como separador decimal ("8·7%", "1·7 mg")
// e muitas revistas escrevem o p sem o zero ("p = .0027"). Lidos crus, "8·7" virava 8 e 7 e ".0027" virava 27, e a
// página que escrevia "8,7%" ou "0,0027" era recusada por número "fora do texto": 10 dos 24 artigos esgotados do Mural
// em 30/11 eram da Lancet. Só o texto-fonte é normalizado; a saída continua conferida como antes.
function fonteNormalizada(t) {
  // O resumo do PubMed chega com a entidade crua ("5&#xb7;9%", lib/pubmed.js não a decodifica): o "7" de "xb7" virava número.
  const cp = (m, n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m);
  return String(t || '').replace(/&#x([0-9a-f]{1,6});/gi, (m, h) => cp(m, parseInt(h, 16)))
    .replace(/&#(\d{1,7});/g, (m, d) => cp(m, Number(d))).replace(/&middot;/gi, '\u00b7')
    // 🧨 LETRA ANTES DO PONTO NÃO É DECIMAL SEM O ZERO (06/12/2026). Este último passo existe para
    // "p<.001" virar "p<0.001". Mas ele aceitava QUALQUER caractere que não fosse dígito, ponto ou
    // vírgula — inclusive letra —, e então a coordenada de genética "c.1189 G > A" virava "c0.1189".
    // O 1189 saía do conjunto de números da fonte, e o 1189 que o redator copiou do artigo era
    // acusado de estar fora do texto. Acontece em toda nomenclatura do HGVS (c., g., p., m., n.).
    .replace(/(\d)·(\d)/g, '$1.$2').replace(/(^|[^\d.,\p{L}])\.(\d)/gu, (m, a, b) => a + '0.' + b);
}
function conferirNumeros(saida, fonteTexto) {
  const fonte = new Set();
  numerosDe(fonteNormalizada(fonteTexto)).forEach((tok) => leituras(tok).forEach((n) => fonte.add(Math.round(n * 1000) / 1000)));
  const temNaFonte = (n) => fonte.has(Math.round(n * 1000) / 1000);
  // mg/dL convertido de mmol/L (a exceção permitida): n/18 bate com algum valor da fonte, ±0,1.
  const fonteLista = [...fonte];
  const convertido = (n) => n >= 40 && n <= 600 && fonteLista.some((f) => f > 2 && f < 34 && Math.abs(f * 18 - n) <= 2);
  const fora = [];
  // "IC 95%" é rótulo, não dado: sai da conferência antes de extrair os números.
  textosDe(saida).forEach((s) => numerosDe(String(s).replace(/\bIC\s?9[05]\s?%/gi, 'IC')).forEach((tok) => {
    const ls = leituras(tok);
    if (!ls.length) return;
    // Inteiros pequenos são estruturais ("2 pontos", "1 h", "3 grupos"): fora da conferência.
    if (ls.every((n) => Number.isInteger(n) && n <= 10)) return;
    if (ls.some(temNaFonte) || ls.some(convertido)) return;
    if (fora.indexOf(tok) < 0) fora.push(tok);
  }));
  return fora;
}

// ---------------------------------------------------------------------------
// Geração.
// ---------------------------------------------------------------------------
async function gerarArtigo(apiKey, item, deps) {
  const d = deps || {};
  if (!apiKey) return { ok: false, motivo: 'sem_chave_ia' };
  const fonte = d.fonte || await obterTexto(item, d);
  if (!fonte) return { ok: false, motivo: 'sem_texto' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    const r = await (d.fetch || fetch)('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: cabecalhos(apiKey, MODELO),
      body: JSON.stringify(montarCorpo({
        max_tokens: 6000,
        system: SISTEMA,
        messages: [{ role: 'user', content: montarPrompt(item, fonte) }]
      }, MODELO, ESFORCO))
    });
    if (!r.ok) return { ok: false, motivo: 'ia_http_' + r.status };
    const lido = lerResposta(await r.json().catch(() => ({})));
    if (lido.recusa) return { ok: false, motivo: 'recusa_ia' };
    if (lido.truncado) return { ok: false, motivo: 'resposta_truncada' };
    let obj = extrairJson(lido.texto);
    if ((!obj || !normalizar(obj)) && lido.posFallback) obj = extrairJson(lido.posFallback) || obj;
    normalizar.ultimoFaltou = null;
    const limpo = normalizar(obj);
    if (!limpo) {
      // Diagnóstico para o registro (meta da linha 'falhou'): o que faltou ou o começo da resposta.
      return { ok: false, motivo: obj ? 'campos_faltando' : 'json_invalido',
        detalhe: obj ? (normalizar.ultimoFaltou || []).join(',') : diagnosticoJson(lido) };
    }
    const fora = conferirNumeros(limpo, fonte.texto);
    if (fora.length > MAX_NUMEROS_FORA) return { ok: false, motivo: 'numeros_fora_do_texto', numeros_fora: fora.slice(0, 12) };
    return {
      ok: true,
      card: limpo.card,
      pagina: limpo.pagina,
      base: fonte.base,
      meta: Object.assign({}, fonte.meta, { modelo: lido.modelo || MODELO, em: Date.now(), numeros_fora: fora })
    };
  } catch (e) {
    return { ok: false, motivo: 'erro_rede' };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Banco (só o servidor, chave de serviço).
// ---------------------------------------------------------------------------
function cabBanco(extra) {
  return Object.assign({ apikey: SERVICE_ROLE, Authorization: 'Bearer ' + SERVICE_ROLE, Accept: 'application/json' }, extra || {});
}
async function rpc(nome, corpo) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nome}`, {
    method: 'POST', headers: cabBanco({ 'Content-Type': 'application/json' }), body: JSON.stringify(corpo || {})
  });
  if (!r.ok) throw new Error('RPC ' + nome + ' HTTP ' + r.status);
  return r.json();
}
async function filaDeArtigos(limite, dias) { const f = await rpc('endodirect_mural_artigos_fila', { p_dias: dias || 30, p_limite: limite || 50 }); return Array.isArray(f) ? f : []; }
async function itemDoRadar(sourceId) { return rpc('endodirect_mural_artigo_item', { p_source_id: sourceId }); }
async function sobDemandaNaHora() { const n = await rpc('endodirect_mural_artigos_sob_demanda_hora', {}); return Number(n) || 0; }

async function linhaAtual(sourceId) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?source_id=eq.${encodeURIComponent(sourceId)}&select=status,tentativas,meta&limit=1`, { headers: cabBanco() });
  if (!r.ok) return null;
  const rows = await r.json().catch(() => []);
  return (Array.isArray(rows) && rows[0]) || null;
}

async function gravar(linha) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?on_conflict=source_id`, {
    method: 'POST',
    headers: cabBanco({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(Object.assign({ updated_at: new Date().toISOString() }, linha))
  });
  if (!r.ok) throw new Error('gravar HTTP ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200));
}

// Gera e grava o artigo do Mural. `origem`: 'fila' (os 30 dias) ou 'sob_demanda' (aluno abriu
// um artigo mais antigo). Já pronto ('ok') não é refeito, salvo `refazer` (botão do professor).
async function gerarEGravar(sourceId, opts) {
  const o = opts || {};
  const atual = await linhaAtual(sourceId);
  if (atual && atual.status === 'ok' && !o.refazer) return { ok: true, sourceId, pulado: 'ja_existe' };
  const item = await itemDoRadar(sourceId);
  if (!item || typeof item !== 'object') return { ok: false, sourceId, motivo: 'nao_encontrado' };
  // Marca "em andamento" (meta.andamento) antes da IA: a partida seguinte da cadeia, que sai
  // quando esta termina a sua geração, não pega de novo um artigo que outra folha ainda está
  // gerando (a fila pula a marca de até 4 min). Sem página pronta, a marca não esconde nada.
  if (!(atual && atual.status === 'ok')) {
    await gravar({ source_id: sourceId, status: 'falhou', card: null, pagina: null, base: null,
      meta: { andamento: Date.now(), origem: o.origem || 'fila' }, tentativas: (atual && atual.tentativas) || 0 }).catch(() => {});
  }
  const out = await gerarArtigo(process.env.ANTHROPIC_API_KEY, item);
  const tentativas = ((atual && atual.tentativas) || 0) + 1;
  if (!out.ok) {
    // Sem texto não adianta tentar de novo: marca já como esgotado.
    await gravar({ source_id: sourceId, status: 'falhou', card: null, pagina: null, base: null,
      meta: { motivo: out.motivo, detalhe: out.detalhe || '', numeros_fora: out.numeros_fora || [], origem: o.origem || 'fila', em: Date.now() },
      tentativas: out.motivo === 'sem_texto' ? 2 : tentativas });
    return { ok: false, sourceId, motivo: out.motivo };
  }
  await gravar({ source_id: sourceId, status: 'ok', card: out.card, pagina: out.pagina, base: out.base,
    meta: Object.assign({}, out.meta, { origem: o.origem || 'fila' }), tentativas });
  return { ok: true, sourceId, base: out.base, numeros_fora: out.meta.numeros_fora };
}

// ---------------------------------------------------------------------------
// CARDS JÁ PRONTOS no formato card-infográfico (30/11/2026, "Pode" do professor): refaz só o card a partir da página já
// gravada (introdução, metodologia, resultados, conclusão), sem refazer a página. 3 artigos por chamada; todo número
// do card conferido com a página; card incompleto ou com número fora não é gravado (fica o card anterior).
// ---------------------------------------------------------------------------
function textoParaCardV2(l) {
  const p = (l && l.pagina) || {}, c = (l && l.card) || {};
  const met = lista(p.metodologia).filter((m) => /desenho|desfecho prim|amostra|casos|estudos inclu|intervenc|exposic|seguimento/i.test((m && m.rotulo) || ''))
    .map((m) => m.rotulo + ': ' + (m.texto || lista(m.itens).join(' '))).join('\n');
  const r = p.resultados || {};
  const tabs = lista(r.tabelas).map((t) => (t.titulo ? t.titulo + '\n' : '') + [lista(t.colunas).join(' | ')].concat(lista(t.linhas).map((x) => lista(x).join(' | '))).join('\n') + (t.nota ? '\nNota: ' + t.nota : '')).join('\n\n');
  return ['Título: ' + (l.titulo || ''), 'Tipo: ' + (l.tipo || ''), 'Introdução: ' + (p.introducao || ''), met,
    'Resultados:\n' + tabs + '\n' + lista(r.itens).join('\n'), 'Achado principal: ' + (c.frase || ''),
    'Conclusão dos autores: ' + (p.conclusao || ''), 'Desenho (rodapé atual): ' + (c.pe || '')].join('\n');
}
function promptCardV2(linhas) {
  return 'Para cada artigo abaixo, monte o CARD-INFOGRÁFICO do Mural do Endodirect (lido de cima para baixo: Objetivo/Caso → '
    + 'Desfecho → Resultado → Conclusão prática). Responda APENAS com JSON válido, sem texto antes ou depois (dentro dos textos, '
    + 'NUNCA use aspas duplas), neste formato:\n{"itens":[{"id":"...","titulo_card":"...","objetivo_rotulo":"Objetivo","objetivo":"...",'
    + '"desfecho_rotulo":"Desfecho primário","desfecho":"...","resultado":{"subtitulo":"...","grafico":{...},"numeros":[{"valor":"...","rotulo":"..."}],"fonte":"..."},'
    + '"pratica":[{"icone":"...","titulo":"...","detalhe":"..."}],"pe":"..."}]}\n\nREGRAS\n' + REGRAS_CARD_V2
    + '\n- Use SÓ o texto de cada artigo; nenhum número que não esteja nele; não calcule nada. Copie o "id" exatamente.\n\n'
    + linhas.map((l) => '### id: ' + l.source_id + '\n' + textoParaCardV2(l)).join('\n\n');
}
async function gerarCardV2(apiKey, linhas, deps) {
  const d = deps || {};
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    const r = await (d.fetch || fetch)('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctrl.signal, headers: cabecalhos(apiKey, MODELO),
      body: JSON.stringify(montarCorpo({ max_tokens: 4500, system: SISTEMA, messages: [{ role: 'user', content: promptCardV2(linhas) }] }, MODELO, ESFORCO))
    });
    if (!r.ok) return {};
    const lido = lerResposta(await r.json().catch(() => ({})));
    if (lido.recusa || lido.truncado) return {};
    let obj = extrairJson(lido.texto);
    if ((!obj || !Array.isArray(obj.itens)) && lido.posFallback) obj = extrairJson(lido.posFallback) || obj;
    const out = {};
    lista(obj && obj.itens).forEach((it) => {
      const l = linhas.find((x) => x.source_id === String((it && it.id) || '').trim());
      if (!l) return;
      const v2 = normCardV2(it);
      if (!v2.ok) return;
      delete v2.ok;
      const fonte = textosDe(l.pagina).concat(textosDe(l.card)).join(' ');
      if (conferirNumeros(v2, fonte).length) return;
      out[l.source_id] = v2;
    });
    return out;
  } catch (e) { return {}; } finally { clearTimeout(timer); }
}
async function cardV2Lote(n) {
  const lim = n || 9;
  // Pula o que outra corrente pegou há menos de 3 min (meta.v2_andamento, 13 dígitos: comparação de texto vale como
  // numérica) e o que já falhou (meta.v2_falhou).
  const corte = Date.now() - 3 * 60 * 1000;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?status=eq.ok&card->resultado=is.null&meta->>v2_falhou=is.null`
    + `&or=(meta->>v2_andamento.is.null,meta->>v2_andamento.lt.${corte})&select=source_id,card,pagina,meta&order=updated_at.desc&limit=${lim}`, { headers: cabBanco() });
  if (!r.ok) throw new Error('card v2: leitura HTTP ' + r.status);
  const rows = (await r.json().catch(() => [])).filter((x) => x && x.card && x.pagina);
  if (!rows.length) return { processados: 0, gravados: 0, falhas: 0 };
  const agora = Date.now();
  const patch = (l, corpo, filtroExtra) => fetch(`${SUPABASE_URL}/rest/v1/endodirect_mural_artigos?source_id=eq.${encodeURIComponent(l.source_id)}&status=eq.ok${filtroExtra || ''}`,
    { method: 'PATCH', headers: cabBanco({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify(corpo) }).catch(() => null);
  await Promise.all(rows.map((l) => { l.meta = Object.assign({}, l.meta || {}, { v2_andamento: agora }); return patch(l, { meta: l.meta }); }));
  // Título e tipo do radar ajudam o título curto e o rótulo (Objetivo/Caso).
  await Promise.all(rows.map(async (l) => { try { const it = await itemDoRadar(l.source_id); if (it) { l.titulo = it.titulo_pt || it.titulo || ''; l.tipo = it.tipo || ''; } } catch (e) { /* segue */ } }));
  const grupos = [];
  for (let i = 0; i < rows.length; i += 3) grupos.push(rows.slice(i, i + 3));
  const res = await Promise.all(grupos.map((g) => gerarCardV2(process.env.ANTHROPIC_API_KEY, g)));
  let gravados = 0, falhas = 0;
  for (let gi = 0; gi < grupos.length; gi++) {
    for (const l of grupos[gi]) {
      const v2 = res[gi] && res[gi][l.source_id];
      // Guarda: só grava em card ok que ainda não está no formato novo.
      const w = v2 ? await patch(l, { card: Object.assign({}, l.card, v2) }, '&card->resultado=is.null')
        : await patch(l, { meta: Object.assign({}, l.meta, { v2_falhou: Date.now() }) });
      if (v2 && w && w.ok) gravados++; else falhas++;
    }
  }
  return { processados: rows.length, gravados, falhas };
}

module.exports = {
  REGRAS_ETAPAS, normEtapas, REGRAS_CARD_V2, normCardV2, temVetada, temVetadaCard, promptCardV2, gerarCardV2, cardV2Lote, textoParaCardV2,
  SISTEMA, MODELO, MAX_NUMEROS_FORA, TETO_TEXTO, montarPrompt, obterTexto, extrairJson, repararJson, diagnosticoJson, icarSecoes, limpar, normalizar, normVisual,
  leituras, conferirNumeros, fonteNormalizada, numerosDe, textosDe, gerarArtigo, gerarEGravar, filaDeArtigos, itemDoRadar, sobDemandaNaHora, linhaAtual
};
