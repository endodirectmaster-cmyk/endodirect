---
name: artigos-do-drive-endodirect
description: Pasta comum do Google Drive ("Endodirect – Artigos para a IA") que o professor usa para não enviar o mesmo artigo duas vezes, para esta conversa e para a sessão do Claude Code que cuida da plataforma Endodirect. Use quando ele anexar um PDF de artigo, diretriz, consenso ou posicionamento, e também quando faltar o texto completo de algo que ele queira coberto.
---

# Pasta comum de artigos do Endodirect

> Versão desta skill para a conversa do **Claude Chat**. A versão da sessão do Claude Code está em
> `.claude/skills/artigos-do-drive/SKILL.md`, no repositório do Endodirect. As duas descrevem a mesma combinação,
> cada uma do seu lado — pedido do professor em 02/12/2026: *"faça a mesma skill"*.

## A pasta

**"Endodirect – Artigos para a IA"**, na raiz do Google Drive do professor. Ache **pelo nome**, com o conector do
Google Drive (`search_files`, `title contains 'Artigos para a IA'`). Não repita o id dela em texto que possa ficar
público.

Serve para o professor deixar o PDF **uma vez só**: esta conversa e a sessão do Claude Code leem a mesma pasta.

## 1. PDF que ele anexa aqui sobe para a pasta

Sem perguntar, logo depois de ler o arquivo. Nome do arquivo:

`<ano> <sociedade ou revista> - <tema> (<identificador>).pdf`

sem acento. Exemplo: `2026 ETA - Calcitonina no nodulo tireoidiano e rastreio do carcinoma medular (ETJ-26-0319).pdf`.

Antes de subir, procure na pasta pelo identificador e pelo tema: se o mesmo documento já estiver lá, não suba outra
cópia — diga a ele que já estava.

## 2. Falta o texto completo? Olhe na pasta antes de dizer que falta

Quando ele pedir algo sobre um artigo, diretriz ou consenso e o texto completo não estiver na conversa, procure na
pasta. Ele pode ter deixado o PDF lá, ou a sessão do Claude Code pode ter deixado.

## 3. Só ler e acrescentar

Não renomeie, não mova e não apague arquivo que não foi criado por este conector: o Drive costuma recusar, e o outro
lado conta com os arquivos onde estão. Nada de dado de aluno na pasta.

## O que o outro lado faz com isso

A sessão do Claude Code varre a pasta uma vez por dia (02h38 de Brasília) e usa o que acha: diretriz, consenso ou
posicionamento de sociedade reconhecida entra na aba Diretrizes da plataforma; artigo que casa com item do Mural
esperando texto serve de texto-fonte; o resto fica numa lista para o professor decidir. Por isso o nome do arquivo
importa mais do que parece.
