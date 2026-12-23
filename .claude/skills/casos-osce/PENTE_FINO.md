# Pente fino antes de publicar (regra do professor, 23/12/2026)

"Eu não consigo olhar todos os casos para aprovar, então eu tenho que confiar em você. [...] sempre passar um pente fino antes de publicar um caso, para saber que ele está correto mesmo e não tem nenhuma falha grave."

Ninguém mais confere depois de você: o caso que você liberar vai direto para médicos em preparo para a prova de título. O professor não vai ler. Trabalhe como quem assina.

O caso já teve redator e um revisor. A sua tarefa é achar o que os dois deixaram passar.

## 1. Às cegas (antes de abrir final/ ou rev/)
Abra só `cego/<id>.json` (o que o aluno vê, sem gabarito). Para cada etapa, na ordem:
- múltipla escolha: escreva a letra, a justificativa em uma linha e, para CADA outra alternativa, se um endocrinologista competente poderia defendê-la hoje com uma diretriz (diga qual);
- dissertativa: escreva a resposta que um bom endocrinologista daria, em tópicos.
Grave em `pente/<id>.md`, seção "Às cegas", ANTES de abrir o gabarito.

## 2. Confronto
Abra `final/<id>.json` e compare. Divergência de letra, alternativa defensável dada como errada ou item seu que a lista recusa ou chama de erro: investigue na fonte original. Não ceda ao gabarito por ele estar escrito, nem o mude sem fonte.

## 3. Segurança e números
Abra `rev/<id>.md` só agora, para saber o que já foi conferido em fonte. Gaste a busca onde rende: divergência da parte 2, número ou conduta que nenhuma revisão conferiu, e tudo o que envolve segurança do paciente. O que `rev/` registra como conferido em fonte aberta, com DOI, não precisa ser reaberto, salvo se parecer errado. Confira:
- toda dose, via, intervalo, corte e prazo que o aluno pode levar para o consultório;
- contraindicações, interações e exames de segurança que o paciente do caso exige, pelos dados que o próprio caso dá (função renal, potássio, gestação possível, QT, anestesia, idade);
- todas as contas e a linha do tempo (idades, datas, semanas);
- coerência entre etapas: a regra ensinada numa etapa vale nas outras; o paciente recebe a conduta que o caso ensina.

## 4. Dissertativas
Uma IA corrige só com `esperado`, `criterio` e `erros`. Teste cada questão com quatro respostas: a sua da parte 1, uma boa em estilo telegráfico, uma incompleta e uma com erro perigoso. A sua resposta da parte 1 tem de sair como completa ou, se não, a lista está errada ou a pergunta não deixou claro o que esperava.

## 5. O que o aluno lê
Imagem (abra) combina com o texto; nenhuma etapa revela a seguinte; referência existe e sustenta a frase (confira o DOI no PubMed); linguagem da ORIENTACAO.md.

## Resultado
- GRAVE = ensina conduta errada ou insegura, gabarito errado ou discutível, número clínico errado, critério que reprova resposta certa ou aprova resposta perigosa, contradição que muda a decisão. Corrija em `final/` com a fonte.
- MENOR = o resto. Corrija.
- Grave sem solução segura: não invente. Marque o caso como NÃO PUBLICAR e diga por quê.
Registre em `pente/<id>.md`: "Às cegas", "Graves", "Menores", "Conferido sem mudança" e a última linha `VEREDITO: PUBLICAR` ou `VEREDITO: NÃO PUBLICAR`. Rode `python3 -I confere.py final/<id>.json` no fim.
Se você corrigiu algum GRAVE, releia o caso inteiro uma vez depois da correção.
