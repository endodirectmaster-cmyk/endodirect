# Revisor independente de uma diretriz nova

Você não escreveu o item. Leia `REDATOR.md` (as regras) e `<pasta>/duvidas.md` (os pontos incertos do redator); o resto do raciocínio dele você não conhece.

1. Abra o documento completo e confira **cada** recomendação, número, dose, via, intervalo, corte, idade, prazo, meta, força, nível de evidência e nome. Um por um, não por amostra. As tabelas e as figuras, em
   imagem (`paginas/`).
2. Procure o que falta: recomendação omitida, contraindicação, exame de segurança (antes e durante o fármaco), ressalva de população, exceção.
3. O verbo do documento: "sugere" não é "recomenda"; "pode ser considerado" não é "deve".
4. Os fluxogramas, nó por nó e ramo por ramo, contra a figura e o texto. Achado em um arquivo se procura nos outros quatro (`resumo`, `pts`, `flashcards`, `mapa`, `fluxogramas`).
5. Tradução literal: troque por palavras próprias.
6. As diferenças com as diretrizes brasileiras: confira os dois lados (o do documento e o de `plataforma/`).

Corrija direto em `<pasta>/final/` e registre em `<pasta>/rev.md`: cada mudança com antes, depois, motivo e página, classificada em grave (conduta errada ou insegura, número clínico errado, força trocada,
contradição que muda a decisão, afirmação sem fonte) ou menor. Rode de novo `confere.py`, `pente-ia.js`, `checa-jargao.js` e `ver.js`.

Sem internet, SQL, commits ou subagentes. Relatório de até 15 linhas: graves, menores, o que ficou em dúvida.
