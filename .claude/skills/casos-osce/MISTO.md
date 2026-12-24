# Caso misto: etapas dissertativas (decisão do professor, 23/12/2026)

Cada caso mistura múltipla escolha com **duas etapas dissertativas** (nem mais, nem menos). O aluno não escolhe modo nem nível, e o nível não aparece para ele (o campo `nivel` continua no arquivo, para variar os lotes).

**Quais etapas viram dissertativas.** As que treinam lembrar e escrever: hipótese com conduta imediata, plano de investigação, prescrição com dose e orientações. Ficam em múltipla escolha as decisões entre condutas parecidas e as que dependem de um corte ou número. Não deixe as duas dissertativas em sequência, se der. Prefira a etapa em que hoje a alternativa certa é óbvia ou em que as erradas são fracas.

**A pergunta.** Uma frase, no imperativo ou direta, que diga o que escrever: "Qual é a principal hipótese e qual é a conduta imediata?", "Escreva a prescrição de alta e as orientações de segurança.". O aluno precisa saber quantas coisas responder; nunca cobre um item que a pergunta não deixa claro. O `novo` da etapa (e o de outras etapas, o título e o `ref` dos exames) não pode conter nenhum item esperado: retire o que revela e, se a informação for necessária depois, ponha no `novo` da etapa seguinte.

**Formato** (troca `opcoes`, `certa` e `porQueNao`):
```
{"tipo":"aberta","titulo":"","momento":"","novo":[""],"exames":[],"pergunta":"",
 "esperado":[{"item":"Hidrocortisona 100 mg por via intravenosa, sem esperar o resultado do cortisol","essencial":true,
              "criterio":"Aceitar corticoide intravenoso em dose de estresse, mesmo sem a dose exata. Dexametasona não conta."}],
 "erros":[{"erro":"Esperar o cortisol para tratar.","porque":"Uma frase com o motivo.","perigoso":true}],
 "comentario":[""],"ponto":"","fonte":"","apoio":[]}
```
- `esperado`: 3 a 6 itens. Cada um é UMA ideia que se confere com sim ou não, em até 160 caracteres, escrita como resposta (o aluno lê a lista). `essencial`: 1 a 3 itens sem os quais a conduta está errada.
- `criterio` (o aluno não vê): o que conta e o que não conta, para quem corrige. Sinônimos, dose aproximada, classe no lugar do fármaco, alternativa aceita pela diretriz.
- `erros`: 1 a 4, aproveitando as alternativas erradas de antes. `erro` é uma frase curta que descreve a conduta; `porque` tem até 220 caracteres. `perigoso`: true só quando a conduta põe o paciente em risco (a resposta deixa de contar como completa).
- `comentario`, `ponto`, `fonte` e `apoio` seguem as regras de sempre. O que estava em `porQueNao` e ensina algo não se perde: vai para `erros` ou para o comentário.
- Toda resposta certa por diretriz atual precisa caber em `esperado` + `criterio`. Teste: escreva 3 respostas de residentes (boa, incompleta, errada) e confira se a lista as separa.

## O que o pente fino mais achou nas dissertativas (29 casos; não repita)
1. **Critério que recusa conduta aceita por outra diretriz.** Prednisona no lugar da hidrocortisona, potássio em até 4 semanas (NICE), quatro pontos de glicemia em vez de seis, terapia cognitivo-comportamental nas ondas de calor, LH de controle no lugar das mamas. Para cada item essencial, procure a segunda diretriz e escreva no critério o que ela aceita.
2. **Item essencial que a pergunta não solicita.** Prazo, diluição, quantidade, motivo, consentimento. A pergunta nomeia cada coisa cobrada; se não nomeia, o item não é essencial. Motivo embutido no item não se cobra: escreva "conta sem o motivo". Não cobre o que o enunciado já respondeu ("manter abstinência" em quem não bebe).
3. **Resposta perigosa que sairia completa.** Escreva a resposta com todos os essenciais e mais uma conduta perigosa plausível naquele paciente (sangria e manter a dose de testosterona, levotiroxina supressiva, cinacalcete com cálcio normal, estrogênio no puerpério). Ela tem de cair em `erros` como perigosa ou ser excluída pelo critério.
4. **Erro perigoso que pega resposta certa.** Descreva a conduta arriscada de fato ("suspender o denosumabe sem bisfosfonato em seguida"), nunca a simples omissão ("sem plano de saída").
5. **Citar o número não é ter a conduta.** Se o item é "limite de 54% para rever o tratamento", diga no critério o que fazer com ele e o que não conta.

6. **Dose sem teto.** A resposta certa com a dose dobrada saía completa (300 mCi, sulfonilureia em dose máxima, insulina a partir de 0,5 UI/kg ao dia, prednisona suspensa de uma vez). Para cada fármaco do `esperado`: o `criterio` diz a faixa aceita, somando as diretrizes atuais, e o excesso perigoso entra em `erros`.
7. **Etapa seguinte dentro da lista.** O aluno lê `esperado`, `erros` e `comentario` ao terminar a etapa: nenhum deles pode trazer a resposta de uma etapa posterior.

## Prova das seis respostas (obrigatória, antes de gravar cada dissertativa)
Escreva seis respostas curtas, em estilo de aluno com pressa, e corrija cada uma só com o que está em `esperado`, `criterio` e `erros`, sem completar nada de cabeça:
1. **Boa**, telegráfica, como a diretriz da pergunta escreve.
2. **Boa pelo protocolo brasileiro** (PCDT, SBD, SBEM, SBC, Febrasgo): mesma conduta, com a dose e as palavras dele.
3. **Boa por outra diretriz internacional**, com o esquema dela.
4. **Completa e perigosa:** todos os essenciais mais o engano tentador daquele paciente. Tem de cair em `erros` como perigosa, ou perder um essencial.
5. **Sem o item de segurança:** tudo certo, menos o cuidado que evita dano. Não pode sair completa.
6. **Vaga:** "manter e acompanhar", "dose usual", "exames de rotina". Não pode sair completa.

As três primeiras têm de marcar todos os essenciais; se não marcam, o erro é do critério. Grave as seis, com o resultado de cada uma, em `bruto/<id>.prova.md` (redator) ou no fim de `rev/<id>.md` (revisor). O revisor escreve as suas antes de ler as do redator.

O resto da ORIENTACAO.md continua valendo. `confere.py` já conhece o formato e avisa quando o caso não tem as duas dissertativas.
