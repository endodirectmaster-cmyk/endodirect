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

O resto da ORIENTACAO.md continua valendo. `confere.py` já conhece o formato e avisa quando o caso não tem as duas dissertativas.
