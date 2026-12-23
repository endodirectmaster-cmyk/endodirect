# Imagens nos casos do OSCE (pedido do professor, 23/12/2026)

"Quando possível, imagens [...] exames complementares, algum achado de exame físico, etc." De 1 a 3 por caso, só quando a imagem ensina: o aluno interpreta a figura e decide. Caso sem imagem adequada fica sem imagem.

**Licença.** Só CC BY ou CC0 (a plataforma é paga: CC BY-NC e CC BY-ND não servem). Leia a licença na página do PMC ou no XML do artigo, e confira se a figura não é de terceiros ("reproduced with permission"). Registre a licença exata.
**Pessoas.** Nada que identifique alguém: sem rosto inteiro. Mãos, pele, pescoço, só a região dos olhos ou imagem de exame. Nenhum nome, data ou número de prontuário visível.
**Coerência.** A figura tem de combinar com o paciente do caso (lado, tamanho, sexo, faixa de idade, órgão, contraste, técnica). Se não combina, procure outra ou ajuste um detalhe do caso que não mude nenhuma resposta, e registre.
**Não entregar a resposta.** Legenda neutra (exame, plano, técnica). Setas e textos com o diagnóstico: recorte (CC BY permite adaptar; escreva "adaptada") ou descarte. No texto da etapa, apresente o exame sem descrever o achado que o aluno deve ver; a descrição vai no comentário. Se a decisão depende de uma medida que a figura não mostra, dê o número no texto.
**Qualidade.** Lado maior de pelo menos 700 px, nítida em tela de celular. Olhe a imagem antes de aceitar; não confie só na legenda do artigo.

**Formato**, dentro de `caso` ou de uma etapa:
```
"imagens":[{"arquivo":"imagens/<id do caso>-1.jpg","legenda":"Tomografia de abdome sem contraste, corte axial","alt":"o que se vê, sem o diagnóstico","credito":"Autor et al., Revista, ano, CC BY 4.0","url":"https://doi.org/...","licenca":"CC BY 4.0","adaptada":false}]
```
Salve o arquivo em `osce/imagens/` (JPEG qualidade 88 ou o original). Se a figura mostra o achado, a etapa ganha uma frase no comentário ligando o que se vê à decisão.

**Onde procurar.** PubMed/PMC (ferramentas `mcp__PubMed__*`), Open-i (`lib/openi-imagem.js` do repositório mostra a rota e o filtro de licença) e os arquivos de figura do PMC. Se um host estiver bloqueado, não insista: use outro artigo.
