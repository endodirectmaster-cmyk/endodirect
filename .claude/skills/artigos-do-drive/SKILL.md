---
name: artigos-do-drive
description: Procura artigo novo na pasta comum do Google Drive ("Endodirect – Artigos para a IA"), que o professor compartilha entre esta sessão e a conversa do Claude Chat, e usa o que achar — diretriz vai para a aba Diretrizes, artigo serve de texto-fonte ao Mural, o resto é listado para ele decidir. Use na checagem diária, quando o professor disser que subiu artigo no Drive, ou quando faltar texto completo de algo que ele queira coberto.
---

# Artigos da pasta comum do Drive

Pedido do professor (02/12/2026): *"eu quero deixar uma pasta comum para que você e a conversa do chat do Claude
tenham acesso a essa mesma pasta, para que eu não precise enviar os mesmos artigos 2 vezes, tanto para você como
para o Claude Chat"*. E depois: *"crie uma rotina diária de sempre buscar e procurar artigos novos nessa pasta.
Porque pode ser que eu atualize ela todos os dias"* e *"sempre que eu mandar um artigo para você aqui,
automaticamente insira também nessa pasta do Drive para que o Claude Chat tenha acesso"*.

## A pasta

**"Endodirect – Artigos para a IA"**, na raiz do Drive do professor. Ache **pelo nome**, com
`search_files` (`title contains 'Artigos para a IA' and mimeType = 'application/vnd.google-apps.folder'`), e
nunca pelo id: o repositório é público, mesma regra do arquivo do Metricool.

Só LEITURA. O conector costuma recusar alterar, mover ou apagar arquivo que não criou — e não há por que mexer.
Exceção: subir arquivo novo, que é o que a seção "Os dois sentidos" manda fazer.

## 🧨 A pasta é BIBLIOTECA, não fila (03/12/2026)

Na primeira execução da rotina diária (03/12), a pasta tinha **259 PDFs** em 12 subpastas por subespecialidade
(Obesidade 115, Lípides 74, Diabetes 22, Neuroendocrinologia 18, Tireoide 10, Adrenal 5, Osteometabolismo 5,
Endocrinologia feminina 3, masculina 3, Transgeneridade 2, Tumores neuroendocrinos 1, Outros temas 1) — o acervo
de referência do professor, subido de uma vez em 02/12, não uma fila de coisas a processar.

- **Por isso a busca é `in ancestors`, nunca `in parents`:** os arquivos ficam nas subpastas, não na raiz da pasta.
  Quem listar só a raiz acha zero e termina em silêncio, deixando passar artigo novo.
- **Lote grande não se processa.** Conferi os ~20 documentos de sociedade do acervo dele (ADA 2026, ADA-EASD 2026,
  SBD 2026, SBEM-SBU-ABEMSS 2026, EASO 2024, ABESO-SBEM 2024, SBC 2023, Endocrine Society…) contra o tema das 346
  diretrizes da plataforma: **todos já cobertos**. As duas da SBD 2026 (DM2 e doença renal do diabetes) já estão
  incorporadas ao texto das diretrizes existentes, declaradas na `fonte`.
- Os 259 foram **registrados** na etapa `drive_artigo` com um `modifiedTime` de marca d'água (o mais recente da
  varredura): quem for reenviado ganha data posterior e volta a aparecer como novo, e o resto não volta todo dia.
- **A partir daqui, a rotina olha só o que for NOVO.** Se o professor quiser um desses documentos virando diretriz,
  ele diz qual — não se escolhe por conta própria dentro da biblioteca.

## 1. O que já foi visto

O registro fica no banco, não no repositório (nome de arquivo pode trazer o nome do autor, e o repositório é
público):

```sql
select chave, antes->>'titulo' as titulo, em
from public.endodirect_tarefa_cc_bkp
where etapa = 'drive_artigo' order by em desc limit 200;
```

## 2. Achar o que é novo

`search_files` com `'<id da pasta>' in ancestors and trashed = false`, e compare com o registro acima. É novo o
arquivo cujo id não está no registro, **ou** cujo `modifiedTime` é mais novo que o guardado (o professor pode
trocar o PDF pelo texto completo).

**Nada novo: termine na hora, em silêncio.** Sem gravar, sem commit e **sem escrever nada ao professor** — ele
pediu isso em 02/12/2026: *"não precisa ficar mandando diariamente aqui se houve artigo direto ou não"*.

## 3. O que fazer com cada arquivo novo

Leia o arquivo (`download_file_content`; PDF grande, `pdftotext` depois de baixar) e decida pelo conteúdo:

- **Diretriz, consenso, posicionamento ou "standards of care" de sociedade reconhecida** → siga a skill
  `diretriz-nova-pubmed` a partir do passo 2 (triagem, "a plataforma já tem?", redator, revisor e pente fino, gravação
  com backup e guarda). O texto completo já está na mão, que é o que costuma travar aquela rotina.
- **Artigo que casa com item do Mural esperando texto** (falha `sem_texto` ou `sem_resumo` em
  `endodirect_mural_artigos`; case pelo DOI, pelo PMID ou pelo título) → use como texto-fonte e siga a skill
  `mural-claude-code`, etapa 4.
- **Figura, slide, livro ou capítulo** → não processe sozinho: entra na lista do passo 5.
- **Qualquer outra coisa** → lista do passo 5. Na dúvida, **não processe**: o professor pode ter subido o arquivo
  para a conversa do Claude Chat, não para cá.

## 4. Registrar

Para cada arquivo tratado ou listado, uma linha no registro (mesmo que não tenha sido processado — senão ele volta
todo dia):

```sql
insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
select 'drive_artigo', $1, $2::jsonb, md5($2), $3
where not exists (select 1 from public.endodirect_tarefa_cc_bkp b
                    where b.etapa = 'drive_artigo' and b.chave = $1 and b.antes->>'modifiedTime' = ($2::jsonb)->>'modifiedTime');
```
`antes` = `{"titulo": …, "modifiedTime": …, "tamanho": …}`; `motivo` = o destino ("diretriz inserida", "texto-fonte
do Mural", "listado para o professor", "não processado: figura").

## 5. Avisar (só quando houve algo)

Poucas linhas, em português, tratando-o por "o senhor":
- o que foi inserido ou usado, e onde;
- o que ficou listado esperando ele dizer o que quer;
- o que não deu para ler (PDF protegido, digitalização sem texto).

## Os dois sentidos: o que chega aqui também sobe para a pasta

**Artigo que o professor manda NESTA conversa vai para a pasta do Drive**, para a conversa do Claude Chat ter
acesso sem ele subir duas vezes. **E também todo artigo novo que EU baixo** (PDF de diretriz, consenso ou artigo
para atualizar a plataforma; professor, 21/12/2026: *"quando baixar um artigo novo, inserir também no drive"*):
antes de subir, procure pelo identificador (DOI ou código) para não duplicar. Faça na hora, sem perguntar:

`create_file` com `parentId` = o id da pasta, `contentMimeType` = `application/pdf`,
`disableConversionToGoogleType` = true e `base64Content` = a referência do arquivo
(`sha256:<hash>:<caminho absoluto>`; o `sha256sum` do arquivo em `/root/.claude/uploads/...`).

**Nome do arquivo**: `<ano> <sociedade ou revista> - <tema> (<identificador>).pdf`, para os dois lados acharem
pelo nome. Exemplo real de 02/12/2026: `2026 ETA - Calcitonina no nodulo tireoidiano e rastreio do carcinoma
medular (ETJ-26-0319).pdf`. Sem acento no nome do arquivo, porque nem todo cliente lida bem com isso.

O professor combinou o mesmo do outro lado: o que ele mandar ao Claude Chat, pede para subir à mesma pasta.

## A checagem diária

Tarefa agendada "Artigos novos na pasta do Drive", todo dia às 02h38 de Brasília (05h38 UTC), nesta sessão. Roda os
passos 1 a 5. **Sem arquivo novo, não escreve nada.**
