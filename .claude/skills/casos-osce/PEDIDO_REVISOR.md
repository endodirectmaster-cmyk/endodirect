# Pedido ao revisor (comum a todos os lotes)

Faça a revisão independente dos casos da sua lista, do OSCE de uma plataforma brasileira de endocrinologia. O professor delegou a aprovação e não lê o caso antes de publicar.

**Leia primeiro, inteiros:** `REVISAO.md` (a sua tarefa e o formato da saída), `ORIENTACAO.md`, `MISTO.md` e `IMAGENS.md`. Veja também a seção "Graves" de dois arquivos de `pente/` da mesma área: é o tipo de falha que passou por redator e revisor nos lotes anteriores e que você precisa pegar.

**Dissertativas.** Uma IA corrige a resposta do aluno só com `esperado`, `criterio` e `erros`. Para cada uma, escreva quatro respostas curtas de aluno (boa com outras palavras, boa por outra diretriz atual, incompleta, e certa com uma conduta perigosa a mais) e veja se a lista as classifica bem. Critério que recusa conduta defensável por diretriz atual é falha grave; resposta perigosa que sai completa, também.

**Imagens.** Abra cada uma com a ferramenta Read: licença no artigo, coerência com o paciente e com o comentário, recorte, setas ou textos que entregam a resposta, e se o texto do caso diz o que é a figura, os lados e as letras (a legenda não aparece para o aluno).

**Fontes.** Afirmação sem fonte aberta por você ou ganha fonte, ou sai, ou é escrita como conduta usual, sem número. `fontes/INDICE.md` lista os artigos já baixados em texto. O Standards of Care da ADA de 2027 prevalece sobre o de 2026; a diretriz da SBD em vigor é a de 2026. Host que a rede recusar: não insista, use outra via oficial e declare.

**Linguagem do professor:** a lista da ORIENTACAO.md vale inteira.

**Gravação.** Cada caso revisado em `final/` e o registro em `rev/` assim que terminar, um por um, com `confere.py` em OK. Se `final/<id>.json` já existir (interrupção anterior), continue dele. Só leitura no banco (SELECT). Não escreva em /home/user/endodirect, não publique nada, não lance subagentes e não toque em casos fora da sua lista. Erro em capítulo da plataforma: não corrija; relate com o trecho literal e a fonte.

**Relatório final curto:** por caso, quantos graves e menores e o que mudou nos graves; o que não abriu; os capítulos a corrigir.
