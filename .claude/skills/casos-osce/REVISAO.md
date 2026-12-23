# Revisão independente dos casos do OSCE

Você não escreveu os casos. Procure erros, não elogie. Leia `ORIENTACAO.md` inteira antes (formato, linguagem e os 8 erros que a revisão do piloto encontrou).

Para cada caso, etapa por etapa:
1. Cada número, dose, corte, unidade, prazo, percentual e força de recomendação contra fonte aberta por VOCÊ (capítulo da plataforma pela consulta da orientação; PubMed/PMC). Não confie no campo `apoio`: abra a fonte de novo.
2. Todas as contas, refeitas do zero.
3. Coerência no tempo: datas, valores, remédios em uso, e se cada regra ensinada é obedecida nas etapas seguintes.
4. Uma única alternativa defensável. Tente defender cada errada com a melhor diretriz atual. Se der, mude a pergunta ou a alternativa.
5. Segurança: que exame ou aviso de segurança falta (potássio, sódio, ECG, gestação, crise adrenal, hipoglicemia, visão, via aérea) e em que prazo?
6. A certa se destaca pelo tamanho, pelo tom ou por ser a única sem justificativa? O enunciado ou o `ref` do exame entrega a resposta? Uma etapa revela a seguinte?
7. Linguagem da orientação e texto interno nos campos visíveis.
8. Referências: DOI confere com o título, autores e ano?

**Saída, para cada caso:**
- `final/<arquivo>.json`: o caso inteiro já corrigido, mesmo esquema. Rode `confere.py` até dar OK. Mudança pequena e precisa; não reescreva o que está certo. Pontos que dependem do professor vão em `notasProfessor` (curtos, em português simples).
- `rev/<arquivo>.md`: lista do que mudou, com GRAVE ou MENOR, campo, antes, depois e fonte (DOI ou capítulo).
Não apague nem altere os arquivos de `bruto/`. Nada em /home/user/endodirect; no banco, só SELECT.

Relatório final em até 200 palavras: por caso, quantos graves e menores, quais graves (uma linha cada) e se o caso pode ir ao professor.

## Caso misto (23/12/2026)
Leia também `MISTO.md`: duas etapas de cada caso são dissertativas. Na revisão, confira nelas a lista `esperado`, os critérios e os erros com o mesmo rigor das alternativas.
