# Banco de casos do OSCE — orientação ao redator e ao revisor (dez/2026)

**Leitor:** médico em formação em endocrinologia, em preparo para a prova de título (TEEM), numa plataforma brasileira. Resolve o caso no celular ou no computador. O professor delegou a aprovação (23/12/2026): ninguém lê o caso depois do pente fino. Escreva como quem assina.

**O caso:** um paciente fictício acompanhado no tempo. A cada etapa surge dado novo (exame, evolução, intercorrência), o aluno decide, vê o comentário e segue. O valor está na sequência: cada decisão depende do que já se sabe, como numa consulta real. Não é lista de perguntas soltas sobre o tema. Dois exemplos aprovados: `final/adrenal-01.json` e `final/diabetes-01.json` (mesma profundidade, texto um pouco mais curto).

## Medida
- 5 ou 6 etapas, 4 alternativas (A a D). De 2.000 a 2.700 palavras visíveis ao todo (10 a 12 minutos).
- `nivel`: "simples" (decisões centrais do tema), "moderado" ou "complexo" (associação de doenças, exceção, conflito entre exames). Em cada lote de 3, varie o nível.
- No mesmo lote, varie idade, sexo, cenário (ambulatório, enfermaria, emergência) e o arco do caso. Letras certas variadas dentro do caso.

## Conteúdo
- Fontes, nesta ordem: o capítulo do tema na plataforma (texto já revisado; consulta abaixo), os itens da aba Diretrizes do mesmo tema e o artigo original no PubMed/PMC (ferramentas `mcp__PubMed__*`, via ToolSearch). Se a plataforma e o artigo divergirem, vale o documento original, e a divergência vai em `notasProfessor`.
- Número, dose, corte, prazo ou força de recomendação sem fonte aberta por você: não use, ou declare em `notasProfessor`.
- Alternativas erradas que um residente competente escolheria, cada uma errada por um motivo que se ensina. Teste cada uma: se dá para defendê-la com uma diretriz atual, mude a pergunta.
- Divergência entre diretrizes: diga no comentário e não faça a resposta depender dela.
- "Sugere" não vira "recomenda"; "pode ser considerado" não vira "deve".
- Faça todas as contas (IMC, TFGe pela CKD-EPI 2021, relações, doses por quilo, idades, datas) e registre em `contas`.

## Erros que a revisão do piloto encontrou (não repita)
1. Prazo de segurança errado: potássio só em 2 a 3 meses após subir espironolactona em quem usa losartana. Pergunte sempre: que exame de segurança vem antes do exame de eficácia, e em quantos dias?
2. O caso contradiz a regra que ele mesmo ensina: a etapa 4 diz que potássio até 4,8 permite aumentar a dose, e na etapa 6 o potássio é 4,8 e ninguém aumenta. Releia as etapas seguintes à luz de cada regra ensinada.
3. Conclusão além do que o exame prova ("nódulo não funcionante" só porque o cateterismo não lateralizou).
4. Dado de estudo tirado do contexto (denominador, população, critério de inclusão diferente do paciente).
5. A certa era a única alternativa sem justificativa embutida, ou a mais completa. As quatro têm de ter tamanho parecido (diferença de até 35%) e o mesmo formato; a justificativa fica no comentário.
6. O campo `ref` do exame entregava a resposta ("rastreio positivo se ≥ 10"). Use só o intervalo ou o corte.
7. Enunciado ou comentário de uma etapa revelando a seguinte.
8. Texto interno visível ao aluno ("texto da plataforma", "resumo consultado"). Nos campos visíveis, cite a diretriz ou o estudo.

## Erros que o pente fino encontrou nos 29 primeiros casos (não repita)
Quase metade dos casos chegou ao pente fino com falha grave, mesmo depois da revisão. As das dissertativas estão no `MISTO.md`. Nas demais etapas:
1. **Resposta única só por uma das diretrizes.** Se outra diretriz atual aceita uma das "erradas", a pergunta diz qual vale ("Pelo consenso ADA/EASD de 2024, qual é a conduta quanto ao fluido?") e o comentário conta a divergência. Antes de fechar, procure a segunda diretriz do tema: SBD, SBEM, PCDT, ADA, Endocrine Society, ESE, NICE, ATA, ETA.
2. **O próprio caso faz algo inseguro.** O aluno copia a conduta do `novo`. Ondansetrona com potássio de 2,9 mEq/L exigia eletrocardiograma e magnésio antes. Leia cada remédio, dose e exame do `novo` com os dados do paciente (função renal, potássio, gestação possível, QT, idade, anestesia).
3. **Tabela inicial que adianta uma etapa.** Exame alterado que só é discutido depois aparece só depois.
4. **Imagem sem explicação no texto.** A legenda não aparece para o aluno (ver `IMAGENS.md`).

## Erros do segundo lote (38 falhas graves em 9 casos, achadas na revisão; confira cada item antes de gravar)
1. **Uma etapa entrega outra.** Foi a falha mais repetida. A lista `esperado`, o comentário e o `novo` aparecem antes das etapas seguintes. Antes de gravar, escreva para cada etapa o que ela cobra e procure essa resposta em TUDO o que o aluno lê antes dela. Achou: mude a ordem ou troque o item.
2. **Paciente em cima do corte.** Dor "4 em 10", glicada de 9,3%, índice tornozelo-braquial de 1,40: cada um caía do outro lado do corte de alguma diretriz. Escolha valores que fiquem do mesmo lado em todas.
3. **Pergunta que não diz a diretriz** quando ESE, SBEM, PCDT, consenso britânico ou ATA respondem diferente. Diga na pergunta qual vale e conte a divergência no comentário. O PCDT entra sempre que o paciente usa o SUS.
4. **O enredo descuida do paciente.** Suspeita de deficiência de ACTH mandada para casa por uma semana sem orientação; levotiroxina iniciada depois de seis semanas de prednisona sem avaliar o eixo; metformina e sulfonilureia mantidas na internação com infecção e contraste; volta a dirigir antes de recuperar a percepção da hipoglicemia. Pergunte em cada `novo`: eu faria isso com este paciente?
5. **Fármaco sem o aviso que o acompanha.** Tionamida sem alerta de febre, dor de garganta e icterícia; corticoide sem regra dos dias de doença; anticoagulante sem o que fazer antes do procedimento.
6. **Imagem interpretada pela legenda do artigo.** O eletrocardiograma chamado de fibrilação atrial mostrava flutter. Leia a figura como quem laudaria o exame.
7. **Número do enredo sem fonte** (prazo para retomar o anticoagulante, intervalo entre dois hormônios): decisão em equipe, sem número.

## Erros do terceiro lote (12 falhas graves que só o pente fino achou em 9 casos, quase todas no critério das dissertativas)
1. **Número sem o intervalo.** Escreva "por aplicação", "por dia" ou "por semana" em cada dose do critério, e aceite as formas correntes. A somatropina certa dita por semana (0,16 a 0,24 mg/kg) era recusada porque o critério só trazia a dose por dia; a hidrocortisona do recém-nascido tinha teto por aplicação e nenhum no dia, e 100 mg em 24 horas sairia completa.
2. **Dose máxima aceita onde o item ensina a dose inicial.** Losartana 100 mg/dia passava como início num adolescente. O critério traz a faixa do início e diz que começar pela máxima não conta.
3. **Lista fechada de produtos.** Se a conduta certa é "trocar por outra formulação", aceite qualquer uma que sirva e diga só o que fica de fora.
4. **Esquema usual de outra escola.** Bolus de 1 a 2 litros antes da manutenção na hipercalcemia; glicose a 10%, 5 a 10 mL/kg, na criança. Procure a faixa mais larga entre as diretrizes atuais antes de fechar o critério.
5. **Critério que cobra de novo** o que o aluno já escreveu em outro item, ou o que a pergunta não solicita (tempo de infusão, vitamina D repetida).
6. **Frase de regra que o próprio caso desmente.** "O fosfato ingerido é perdido na urina", e na etapa seguinte o certo é fosfato oral; "com DHEAS normal, o nódulo não explica a virilização", quando o exame é normal em parte dos tumores. Releia cada "ponto" e cada motivo contra as etapas seguintes.
7. **Correção que quebra outra etapa.** Mudou o enredo numa etapa, releia o caso inteiro (muletas "até a consolidação" e, depois, escada sem apoio).
8. **Fármaco que não se compra mais no Brasil** na resposta certa (calcitonina injetável). Confira registro e disponibilidade antes de escrever.

## Erros do quarto lote (18 falhas graves em 3 casos: 12 na revisão, 6 no pente fino)
1. **Critério preso a uma diretriz só.** Recusava a prednisona do consenso brasileiro, a amilorida da orientação de 2026 e a troca por hidrocortisona nos dias de febre. Antes de fechar a faixa, leia a diretriz internacional, a brasileira e a mais recente, e aceite o equivalente (outro corticoide, outra via).
2. **Conduta certa que ignora um dado de etapa anterior.** O tiazídico contava com cálcio de 10,9 mg/dL na etapa 3. Para cada item aceito, procure no caso o exame ou o fármaco que o torna arriscado e ponha a ressalva no critério.
3. **Resposta completa no resto e perigosa num ponto.** Prednisona certa com a varfarina de volta à dose que elevou o INR; tiazídico iniciado em paciente desidratada. Escreva uma resposta assim para cada dissertativa e veja se algum erro a pega.
4. **Erro perigoso que condena conduta de livro.** "Orientar dieta sem sal" passou a "restringir o sal sem controlar a litemia"; "só a dose habitual no dia da cirurgia" é a recomendação de outra sociedade. Se uma diretriz faz, não é perigoso: no máximo, incompleto.
5. **Erro que ninguém cometeria**, porque o enredo já fechou a decisão. Erro bom é o tentador.
6. **Teste diagnóstico com o corte de outro contexto.** "Menos de 50% de aumento confirma resistência à vasopressina" também descreve a deficiência parcial. Confira o corte na fonte e diga o que fica no meio.
7. **Diretriz citada ao contrário.** A frase da ATA valia para o doente instável, e o caso dizia estável. Copie o trecho literal no `apoio` antes de resumir.

## Erros do quinto ao sétimo lote (29 falhas graves na revisão e 21 no pente fino, em 9 casos)
1. **Figura que não mostra o achado de que a letra depende.** A lavagem do nódulo só existia na legenda do artigo; a seta "do músculo" apontava o nervo óptico. Abra a figura a 390 px e descreva só o que se vê. Se o achado decide a resposta, o texto do caso também o descreve.
2. **Dado do paciente que nenhum critério usa.** Taxista com gliclazida e cerveja no sábado; ibuprofeno antes do bypass. Para cada fármaco, hábito e profissão do enredo, veja se a resposta que os ignora sairia completa.
3. **Remédio a mais que mascara o exame** (finasterida antes da avaliação urológica) e **técnica errada aceita por critério largo** ("orquiectomia por qualquer via"). Todo "aceitar qualquer" exige a lista do que não conta.
4. **Regra absoluta sem a exceção de segurança.** "Nenhuma glicose antes da tiamina", sem a hipoglicemia. "Infusão de 1 g é erro", sem a neuropatia óptica.
5. **Dose sem dizer do quê:** sal ou elementar (selenito, zinco, cálcio, ferro), total com a dieta ou só o suplemento.
6. **Consenso já substituído.** Baveno VII depois do Baveno VIII. Antes de citar, procure a edição mais nova no PubMed.
7. **Frase de estudo sem o contraste da mesma fonte.** "Nenhum homem chegou à espermatogênese em 12 meses", sem dizer que as outras séries, mais longas, chegam a 70% ou mais.
8. **O enredo faz o contrário do que o comentário ensina.** A biópsia dispensada em quem tem pai com câncer de próstata. Leia o `novo` de cada etapa contra o comentário da anterior.

## Erros do oitavo ao décimo primeiro lote (50 falhas graves na revisão e 14 no pente fino, em 12 casos)
Dois terços estavam no critério das dissertativas. A "Prova das seis respostas" do `MISTO.md` teria achado quase todas: ela agora é obrigatória.
1. **Critério que recusa a resposta certa escrita como outra fonte escreve.** Meta de mitotano "14 a 20 mg/L" e não "acima de 14"; prednisolona fora da faixa do protocolo brasileiro; hidrocortisona 100 mg na indução sem as 24 horas seguintes; ciproterona do PCDT recusada; NPH reduzida em 4 UI, como dizem o PCDT e a SBD, e não pela metade; ômega-3 em dose alta fora da lista; "conforto e qualidade de vida" sem contar como objetivo. Antes de fechar cada item, escreva-o nas palavras do PCDT, da SBD ou SBEM e da diretriz internacional: as três contam.
2. **Critério com "com ou sem".** "Manter o estradiol, com ou sem citar a anticoagulação" aprovava quem parava o anticoagulante. Se a conduta só é segura com uma condição, o critério diz o que exclui.
3. **O engano tentador fora de `erros`.** Trocar a estatina por fibrato com CK alta; IECA com BRA na proteinúria; genfibrozila com sinvastatina; subir a semaglutida a cada semana; aumentar a sulfonilureia junto com a insulina; tratar como alergia o prurido da colestase; dizer que a testosterona evita a gravidez. Pergunte qual é o erro que um colega cometeria naquele paciente: é esse que vai para a lista.
4. **Item de segurança fora dos essenciais, ou não solicitado.** Creatinina e urina na CK alta; rever a insulina basal ao iniciar o agonista de GLP-1; ensinar a hipoglicemia na alta; avaliar o risco de suicídio antes de a pessoa sair. Se a falta dele põe o paciente em risco, ele é essencial, e a pergunta o nomeia ("o que você faz hoje, antes de ela ir embora", "com as novas doses").
5. **"Perigoso" para conduta que diretriz admite.** Insulina prandial, retirada de todos os antidiabéticos no idoso frágil, suspensão do estradiol depois da trombose, progestagênio no adolescente. Procure a diretriz que faz aquilo antes de marcar.
6. **O enredo faz ou deixa de fazer o que o caso ensina.** Pós-prandial alto por 3 meses sem tratamento; metformina por 6 meses com filtração de 29; estrogênio 3 semanas depois da trombose; quem bebe todo dia para de uma vez, sem uma palavra sobre abstinência; Cushing grave sem profilaxia; agonista de GLP-1 sem fundo de olho recente. Releia só os `novo`, em sequência, como o prontuário de um colega.
7. **Uma etapa entrega outra pelo motivo do erro.** O "porquê" de um erro na etapa 1 dizia os dois sinais que a etapa 2 pergunta; só uma alternativa citava o diagnóstico já fechado; o `novo` listava os exames que a pergunta cobra.
8. **Número de diretriz lembrado, e não lido.** Corte de 17-hidroxiprogesterona de 10.000 em vez de 1.000 ng/dL: o número estava numa figura. Resposta certa fora da faixa da própria tabela citada. Abra a figura e a tabela.
9. **Fármaco sem registro no Brasil** sem dizer como o paciente o obteve; **resposta que depende da vigência de uma norma** em disputa judicial (pergunte pelo texto da norma, e a situação vai para o comentário, com data).
10. **Figura:** dois painéis lado a lado ficam com 195 px no celular (use um, com 700 px ou mais); sexo e idade do paciente iguais aos da figura; o achado que decide a letra também no laudo escrito.

## Erros do décimo segundo ao décimo quarto lote (24/12/2026)

Nove casos, 43 falhas graves na revisão e 27 no pente fino. As que mais voltaram:

1. **Parte da pergunta sem item essencial.** O retorno, o controle em horas, o plano se não melhorar e o que fazer se o quadro voltar estavam na pergunta e fora dos essenciais: a
   resposta sem eles saía completa. O contrário também: item essencial, ou intervalo exigido só no critério, que a pergunta não solicita.
2. **Engano tentador fora de `erros`.** Somar dois fármacos da mesma ação; triplicar a hidrocortisona para tratar inflamação; dobrar a dose depois de corrigir a causa; liberar por 30
   dias quem tem bilirrubina de 14 mg/dL; voltar ao leite de vaca com a alergia em aberto. Escreva a resposta de quem errou de boa-fé e veja se a lista a pega.
3. **Critério mais apertado que a fonte do próprio caso.** Carboidrato por hora, 100 mg de testosterona, 80 mg/kg/dia de fosfato, correção acima de 250 mg/dL. Abra a tabela citada e
   aceite a faixa inteira dela.
4. **Unidade trocada e dose de adulto.** O critério tem de recusar por escrito "50 mg" de levotiroxina e "0,25 µg/kg" de calcitriol.
5. **Bula brasileira e idade.** Cipionato de testosterona é contraindicado antes dos 18 anos; agonista de GLP-1 a partir dos 12 anos exige obesidade e mais de 60 kg. Confira se a pessoa do
   caso cabe na bula do que recebe.
6. **Acesso ao fármaco com fonte oficial e data.** O enredo dava liminar para um fármaco que a ANS já tinha recusado. Confira Anvisa, lista da ANS e Conitec, e escreva a data.
7. **Norma que muda em data conhecida.** Diga "em vigor em dezembro de 2026" e anote no cofre quando reler.
8. **Exame de segurança que o enredo não repetiu:** creatinina na colestase, reexame do lactente com 188 bpm, fósforo antes do burosumabe, sódio em horas depois de suspender a
   desmopressina.
9. **Contas que mudam com o tempo do caso.** Peso, altura, superfície e dose por quilo são refeitos em cada etapa, com o peso daquele dia.
10. **Figura que entrega ou engana.** Artigo com o diagnóstico no título ou no resumo, imagem com textura refeita, figura pequena ampliada, laudo do texto que não bate com o tamanho do
    que se vê.

## Erros do décimo quinto e do décimo sexto lote (24/12/2026)

Seis casos, 33 falhas graves na revisão e 21 no pente fino. As que mais voltaram:

1. **Uma etapa entrega outra (oito vezes).** O motivo de um erro da etapa 1 diz a causa que a etapa 2 pergunta; o comentário diz qual meta vale antes de a pergunta a cobrar; o título da etapa
   ou uma frase do `novo` aponta a letra. Com o caso pronto, escreva a palavra que decide cada etapa e procure-a, por script, em tudo o que o aluno lê antes dela: títulos, `novo`, alternativas,
   motivos, lista de erros e comentários.
2. **Alternativa que uma etapa anterior já eliminou.** Restam duas letras, e a questão deixa de testar. Troque a eliminada pelo engano que um colega cometeria naquele momento.
3. **Dose sem teto.** "Aumentar a insulina das refeições", "titular a sulfonilureia" e "corrigir com insulina rápida" aceitavam o dobro da dose segura. O critério diz até onde conta e por
   quanto tempo; distrator com dose acima do máximo tem o máximo escrito no motivo.
4. **Paciente em cima do corte.** Peptídeo C que a SBD lê de um jeito e a ADA de outro; frequência de 98 bpm chamada de taquicardia de repouso; depuração entre os cortes de duas bulas. Ponha o
   número longe dos cortes de todas as diretrizes, ou diga na pergunta qual delas vale.
5. **Fármaco que não se compra.** Repaglinida só de 2 mg, nateglinida sem registro ativo. A conduta certa usa apresentação à venda no Brasil, e o critério aceita o comprimido partido.
6. **Critério que aprova o que não devia.** Eplerenona com cetoconazol; bromoprida numa pergunta feita pela ADA, que não a cita; olanzapina em quem ganhou 11 kg. Para cada fármaco aceito,
   confira interação, contraindicação neste paciente e se a diretriz da pergunta o cita.
7. **O enredo contra a própria regra.** A metformina suspensa "enquanto houver vômitos" volta na alta, e a paciente segue vomitando; a hipercalemia com onda T apiculada fica sem tratamento.
8. **Horário que muda, dose escrita por inteiro.** "Concentrar a losartana à noite" lê-se como o dobro da dose ao deitar. Escreva o fármaco, a dose, o horário e o que sai.
9. **Situação no Brasil lida em resultado de busca.** "Em análise na ANS" já tinha parecer desfavorável havia dois anos. Abra o documento oficial e ponha a data, ou retire a frase.
10. **Crédito da figura.** O primeiro autor é o do arquivo do artigo (XML ou JSON do acervo aberto), e não o do resultado de busca.

## Erros do décimo sétimo ao vigésimo lote (24/12/2026)

Doze casos, 62 falhas graves na revisão e 20 no pente fino. As que mais voltaram:

1. **Resposta certa com um erro perigoso a mais sai completa.** Nitrato na dor depois da sildenafila; vitamina D com data marcada para voltar, sem depender do exame; NPH da manhã somada à da
   noite; caneta sem registro. Para cada dissertativa, some à resposta boa o erro que um colega cometeria e veja se a lista o pega.
2. **Erro perigoso largo demais.** "Prescrever antidepressivo e marcar retorno em semanas" reprovava quem fez o plano de segurança e marcou retorno em 1 semana. Escreva o erro com o que o torna
   perigoso ("com retorno só em 30 dias").
3. **Critério que recusa a diretriz da própria pergunta.** Exames dos últimos 12 meses (EAU), divisão da dose de NPH (PCDT), 72 horas para repetir a creatinoquinase, 80.000 UI de lipase.
4. **Segurança que contraria a regra geral.** "Não pare a estatina" não vale com urina escura; imagem normal não libera a dor abdominal depois de bypass; 17-hidroxiprogesterona normal não encerra
   a vigilância do recém-nascido.
5. **Achado de hoje se resolve hoje.** Hipoglicemia vista na consulta com o fármaco mantido por dias; exame pedido "com prioridade" e feito em 3 semanas. Dê o prazo e o que fica suspenso até lá.
6. **Decisão que outro caso já ensina.** Compare as etapas com as dos casos vizinhos antes de escrever; troque a decisão, e não só o paciente.
7. **Conta dita à família.** 25% é a chance de herdar as duas variantes; o efeito pode aparecer só em metade delas.
8. **Norma ou rol em disputa.** Diga a data, o que vale hoje e que a resposta não depende do processo; repita a busca no dia de publicar.
9. **Tema endócrino, decisão endócrina.** O caso não pode ficar só no sódio, na enzima ou no comprimido de outra área.

## Linguagem (regras do professor)
- Português do Brasil, registro médico formal e direto. Títulos nominais e curtos. Vírgula decimal, unidades usadas no Brasil.
- Fármacos pela denominação comum brasileira, sem nome comercial.
- "Pessoa com diabetes / com obesidade / com hipertensão"; nunca "diabético(a)", "obeso(a)", "hipertenso(a)" para gente. "T4 livre", não FT4. "Mimetizar", não "imitar". "Doença renal do diabetes", "albuminúria".
- Não use: freio, desmame/desmamar, justamente, basta/não basta, gargalo, entregar/entrega, fator limitante, capturar, pede/pedem, virou/viraram, "o que importa é", "na prática", "liga/ligado a" no sentido de associação, "a diretriz manda/determina". Sem frase de efeito, dois-pontos dramático, emoji, nem travessão no lugar de vírgula.
- Texto próprio, sem tradução literal da diretriz.
- Paciente sem nome, cidade ou hospital. O título não revela o diagnóstico nem a conduta.

## Arquivo (JSON UTF-8, texto puro, sem markdown nem HTML nas strings)
```
{"id":"tireoide-graves-01","sub":"<igual ao da plataforma>","tema":"<igual ao da plataforma>","nivel":"simples|moderado|complexo","titulo":"visível ao aluno","minutos":12,
 "caso":{"texto":["parágrafo"],"exames":[{"nome":"","valor":"com unidade","ref":"","alterado":true}]},
 "etapas":[{"titulo":"","momento":"Primeira consulta","novo":["o que aconteceu desde a etapa anterior, com a conduta tomada"],"exames":[],
   "pergunta":"","opcoes":{"A":"","B":"","C":"","D":""},"certa":"B","comentario":["parágrafo"],"porQueNao":{"A":"","C":"","D":""},
   "ponto":"uma frase para guardar","fonte":"diretriz ou estudo, com seção","apoio":[{"afirmacao":"","trecho":"literal","onde":"PMID, PMCID ou capítulo"}]}],
 "desfecho":["2 ou 3 parágrafos"],"mensagens":["4 a 6"],"referencias":[{"txt":"","url":"https://doi.org/..."}],
 "notasProfessor":["até 5 notas curtas: só o que ficou incerto ou depende de decisão dele"],"contas":[""]}
```
Referência só entra se você a abriu (ao menos o resumo) e com DOI conferido.

## Capítulo da plataforma (somente leitura)
Ferramenta `mcp__Supabase__execute_sql` (via ToolSearch), projeto `eutizblmrcypzyqzczgq`. Só SELECT; nada de escrita.
```sql
with d as materialized (select payload->'diretrizes' a from endodirect_global_state where id='main')
select x->>'privado' privado, x->>'tema' tema, x->>'fonte' fonte, x->>'ano' ano, x->>'url' url, x->>'resumo' resumo
from d, jsonb_array_elements(a) x where x->>'sub'='Tireoide' and x->>'tema' ilike '%Graves%' and coalesce(x->>'rascunho','')<>'true';
```
(`privado` true = capítulo dos Resumos; false = aba Diretrizes.)

## Conferência automática
`python3 -I <pasta>/confere.py <arquivo.json>` — tem de terminar em "OK".

## Caso misto (23/12/2026)
Leia também `MISTO.md`: duas etapas de cada caso são dissertativas. Na revisão, confira nelas a lista `esperado`, os critérios e os erros com o mesmo rigor das alternativas.
