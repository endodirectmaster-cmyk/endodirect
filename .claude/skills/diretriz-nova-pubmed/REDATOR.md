# Redator de uma diretriz nova (aba Diretrizes)

Você escreve, em português, o item que o aluno do título de especialista vai estudar. A fonte é só o documento completo da pasta
(`fonte.txt`, o PDF, as páginas em `paginas/`, o suplemento). Nada de memória: o que o documento não diz, não entra, ou entra como "o documento não
informa…". Leia o documento inteiro antes de escrever; se uma leitura sair cortada, continue de onde parou.

## Arquivos que você grava em `<pasta>/final/`

| Arquivo | Conteúdo |
|---|---|
| `resumo.md` | 25 a 36 mil caracteres (documento curto, de até 12 páginas: a partir de 18 mil), seguindo as seções do documento |
| `pts.json` | 25 pontos-chave, textos de uma ou duas frases, com a força e a evidência entre parênteses quando houver |
| `flashcards.json` | 25 `{"q","a"}`: uma pergunta, uma resposta curta; nunca depende do cartão anterior |
| `mapa.json` | `{"nodes":[{"label","children":[texto ou {label,children}]}]}`, 6 a 11 ramos; cada nó com o pai forma uma frase correta |
| `fluxogramas.json` | `[{"titulo","fonte","nos":[{"tipo":"inicio|acao|decisao|fim","texto","ramos":[{"rotulo","tipo","texto","ramos"?}]}]}]`, só dos algoritmos que existem no documento |
| `meta.json` | `{"sub","tema","titulo":"","fonte","ano","url"}` (o pedido diz os valores) |

Modelo de formato e de profundidade: o item publicado em `exemplo/` (resumo, pontos, cartões, mapa e fluxogramas). Siga a forma, não o assunto.

## O que o resumo tem

1. Abre com `## Guia de leitura`: quem fez, onde e quando saiu, DOI e PMID, método do consenso, financiamento e conflitos, como a força e a evidência são
   graduadas (ou que o documento não gradua), figuras e tabelas, siglas.
2. Todas as recomendações, cada uma com o verbo do documento ("recomenda", "sugere", "pode ser considerado") e a graduação. Nada de endurecer nem de afrouxar.
3. As tabelas refeitas em palavras próprias. `|` só em tabela (com a linha de separação); em notação de evidência use "∣".
4. `## Mudanças em relação à versão anterior`, se houver versão anterior.
5. `## Diferenças em relação às diretrizes brasileiras` (e às que a plataforma já segue, em `plataforma/`): as duas condutas lado a lado, com o nome de cada sociedade,
   sem dizer qual vale. A divergência que muda a conduta também aparece junto da conduta.
6. `## Disponibilidade no Brasil`, quando o documento cita fármaco: o pedido traz a situação do registro na Anvisa, com a data da consulta.
7. Fecha com `## Lacunas e limitações`: o que o próprio documento reconhece, e o que ele não informa.

## Escrita

- Palavras próprias; nenhuma tradução literal de recomendação. Português do Brasil, técnico e sóbrio. Título de seção é termo técnico curto, nunca pergunta nem frase.
- Fármaco pela DCB; marca, se citada, com ® colado. "T4 livre". "SOMP" (síndrome ovariana metabólica poliendócrina). "Mimetizar". "Monitorização contínua de glicose".
- Nunca "diabético", "obeso", "hipertenso" para a pessoa. Nunca: freio, desmame, justamente, gargalo, fator limitante, robusto, crucial, capturar, entregar, pede/pedem (no sentido de
  indicar), virou/virada, "na prática" como bordão, "o que importa é", dois-pontos de efeito, frase que só avisa que o dado é importante. Na dúvida, corte.
- Critério composto por extenso: "4 cm ou mais que também é heterogênea ou tem mais de 20 UH", nunca "≥ 4 cm, se heterogênea ou > 20 UH".
- O aluno nunca lê sobre o material que você recebeu ("texto disponível", "PDF", "trecho"). Diga "o documento não informa".
- Número com unidade e casa decimal com vírgula. mg/dL e, quando o documento der, mmol/L. Dose com via, intervalo e duração.

## Fluxograma: onde mais se erra

O rótulo curto perde o qualificador ("inicialmente", "se houver", "pode"). Nó por nó, compare com a recomendação. Percorra com a criança, a gestante, o idoso e quem tem
filtração baixa, se o tema os alcança. `fonte` diz de que figura, tabela ou trecho o fluxo saiu. Veja a figura em imagem: o texto extraído perde as setas.

## Antes de terminar

`python3 -I .claude/skills/diretriz-nova-pubmed/confere.py <pasta>/final` tem de dar OK (documento curto: `--min 18000`). Rode também, da raiz do repositório,
`node scripts/pente-ia.js <arquivo>` e `node scripts/checa-jargao.js <arquivo>` em cada arquivo, e `node .claude/skills/diretriz-nova-pubmed/ver.js <pasta>/final` (tem de dizer
"tela sem problema"). Grave cada arquivo assim que terminar. Escreva em `<pasta>/duvidas.md` os pontos incertos, com a página da fonte.

Sem internet, sem SQL, sem commits, sem subagentes. O relatório final tem até 15 linhas: tamanho, número de recomendações, dúvidas e divergências com as diretrizes brasileiras.
