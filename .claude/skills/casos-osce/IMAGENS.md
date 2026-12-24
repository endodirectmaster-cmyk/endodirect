# Imagens nos casos do OSCE (pedido do professor, 23/12/2026)

"Quando possível, imagens [...] exames complementares, algum achado de exame físico, etc." De 1 a 3 por caso, só quando a imagem ensina: o aluno interpreta a figura e decide. Caso sem imagem adequada fica sem imagem.

**Licença.** Só CC BY ou CC0 (a plataforma é paga: CC BY-NC e CC BY-ND não servem). Leia a licença na página do PMC ou no XML do artigo, e confira se a figura não é de terceiros ("reproduced with permission"). Registre a licença exata.
**Pessoas.** Nada que identifique alguém: sem rosto inteiro. Mãos, pele, pescoço, só a região dos olhos ou imagem de exame. Nenhum nome, data ou número de prontuário visível.
**Coerência.** A figura tem de combinar com o paciente do caso (lado, tamanho, sexo, faixa de idade, órgão, contraste, técnica). Se não combina, procure outra ou ajuste um detalhe do caso que não mude nenhuma resposta, e registre.
**Legenda na tela: só autor, ano e "adaptado"** (professor, 23/12/2026: *"Só colocar o autor e [...] o ano [...] e pode-se colocar adaptado também"*). O app monta isso a partir de `credito`, que continua gravado inteiro, com revista e licença; o nome é o link do artigo. O campo `legenda` descreve a figura para nós e **não aparece para o aluno**. Portanto, tudo o que a figura precisa para ser lida vai no texto do caso ou da etapa: qual exame é, qual lado é o do paciente, qual é o de antes, o que são A, B e C, traço ou quadro acrescentado. O `confere.py` cobra as letras e os lados.
**Não entregar a resposta.** Texto e `legenda` neutros (exame, plano, técnica). Setas e textos com o diagnóstico: recorte (CC BY permite adaptar; marque `"adaptada":true`) ou descarte. No texto da etapa, apresente o exame sem descrever o achado que o aluno deve ver; a descrição vai no comentário. Se a decisão depende de uma medida que a figura não mostra, dê o número no texto.
**Qualidade.** Lado maior de pelo menos 700 px, nítida em tela de celular. Olhe a imagem antes de aceitar; não confie só na legenda do artigo.

**Formato**, dentro de `caso` ou de uma etapa:
```
"imagens":[{"arquivo":"imagens/<id do caso>-1.jpg","legenda":"Tomografia de abdome sem contraste, corte axial","alt":"o que se vê, sem o diagnóstico","credito":"Autor et al., Revista, ano, CC BY 4.0","url":"https://doi.org/...","licenca":"CC BY 4.0","adaptada":false}]
```
Salve o arquivo em `osce/imagens/` (JPEG qualidade 88 ou o original). Se a figura mostra o achado, a etapa ganha uma frase no comentário ligando o que se vê à decisão.

**Como baixar a figura do PMC.** Os servidores antigos de figuras respondem pouco; o caminho que funciona, da raiz do repositório: `cd /home/user/endodirect && node .claude/skills/mural-claude-code/figura.js listar PMC12345678` devolve a licença, a legenda de cada figura e o endereço direto em cdn.ncbi.nlm.nih.gov, que se baixa com `curl -s -o`. Confira `pode: true` e o tipo exato da licença: aqui só CC BY e CC0.

**Acervo aberto do PMC (24/12/2026).** A página do artigo passou a exigir verificação de navegador; não insista nela. As figuras, o PDF e a licença
estão no acervo público: `curl -s "https://pmc-oa-opendata.s3.amazonaws.com/?list-type=2&prefix=PMC12345678."` lista os arquivos (com a versão, `PMC12345678.1/`),
e cada um se baixa por `https://pmc-oa-opendata.s3.amazonaws.com/<Key>`. O `.json` da pasta traz a licença. A figura em `.jpg` costuma vir pequena; a de dentro do PDF
(`pdfimages -all`) vem maior. Não amplie figura pequena: procure outra.

**Onde procurar.** PubMed/PMC (ferramentas `mcp__PubMed__*`), Open-i (`lib/openi-imagem.js` do repositório mostra a rota e o filtro de licença) e os arquivos de figura do PMC. Se um host estiver bloqueado, não insista: use outro artigo.
