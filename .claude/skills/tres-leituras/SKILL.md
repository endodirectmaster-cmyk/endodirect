---
name: tres-leituras
description: Regra do professor (23/12/2026) para todo texto novo que o aluno lê no Endodirect, seja capítulo dos Resumos, diretriz, flashcard, mapa mental, fluxograma, questão, caso do OSCE, resumo e questões de aula, página do Mural, discussão, resumo do radar ou notícia. Redator, revisor independente e pente fino, três leitores diferentes, antes de gravar no banco. Diz o que cada leitor faz em cada tipo de conteúdo e o que fica fora da regra. Use junto com a skill do próprio tipo sempre que for escrever conteúdo novo.
---

# Três leituras antes de publicar

Professor, 23/12/2026: *"eu acho que tudo que for escrito novo na plataforma, seja algum capítulo, diretriz, flashcard,
mapa mental, pode seguir esse modelo proposto, de escrever, passar por um revisor independente e depois ter um pente
fino."*

O modelo nasceu nos casos do OSCE. Nos 29 primeiros, depois de redator e revisor, o terceiro leitor ainda achou falha
grave em quase metade. A segunda leitura não substitui a terceira.

## Quem faz o quê

| Leitura | Quem | O que faz | O que não vê |
|---|---|---|---|
| 1. Redator | um agente, ou a sessão principal quando o trabalho é pequeno | escreve a partir do texto completo da fonte, nunca do resumo do artigo nem de memória; declara os pontos incertos | |
| 2. Revisor | outro agente | abre a fonte de novo e confere número, dose, corte, prazo, força da recomendação, contraindicação e nome, um por um; procura o que falta; corrige | o raciocínio do redator (recebe só a lista de pontos incertos) |
| 3. Pente fino | um terceiro agente | lê o texto final como o aluno, às cegas onde houver resposta a dar; só depois abre a fonte e o registro da revisão; corrige e decide | o registro da revisão, até gravar a própria leitura |

- **Nunca o mesmo agente em dois papéis.** Continuar um agente antigo por `SendMessage` é o mesmo agente.
- **Nada vai ao banco antes de `VEREDITO: PUBLICAR`.** Falha grave sem solução segura termina em `VEREDITO: NÃO PUBLICAR`:
  o item fica fora e entra no relato ao professor.
- Os três leem o **lote inteiro**: o capítulo com os cartões, o mapa e os fluxogramas dele; as páginas do Mural do dia.
  Não se abre um agente por cartão.
- No máximo três agentes ao mesmo tempo. Cada um grava item por item, para nada se perder se o limite de uso acabar.
- Os `.md` e `.json` de trabalho ficam fora do repositório: `final/`, `rev/<id>.md` (o que o revisor mudou, com a fonte) e
  `pente/<id>.md` (leitura às cegas, graves, menores, conferido sem mudança e o veredito na última linha).

**Grave** = ensina conduta errada ou insegura, número clínico errado, gabarito errado ou discutível, recomendação com força
trocada, contradição que muda a decisão, afirmação sem fonte. **Menor** = o resto. Os dois se corrigem.

## O que o pente fino faz em cada tipo

- **Capítulo e diretriz (`resumo`, `pts`).** Lê do começo ao fim sem abrir `rev/`. Lista toda dose, corte, prazo, força de
  recomendação e contraindicação que o aluno pode levar ao consultório e confere cada uma na fonte. Depois procura
  contradição entre as seções e entre `resumo`, `pts`, `flashcards`, `mapa` e `fluxogramas`, que costumam ser escritos em
  separado. Para cada conduta, procura a segunda diretriz do tema: se ela diverge, o texto diz.
- **Flashcard.** Responde a pergunta **antes** de ver a resposta. Se a sua divergir, ou a resposta está errada ou a pergunta
  aceita mais de uma. Uma pergunta, uma resposta curta, sem depender do cartão anterior nem de "qual destes".
- **Mapa mental.** Lê cada nó como frase completa com o pai ("Insuficiência adrenal → tratamento → hidrocortisona 15 a 25
  mg/dia"). O rótulo curto perde primeiro o qualificador ("inicialmente", "se houver", "pode"). Nada no mapa que o texto não
  diga.
- **Fluxograma.** Percorre com três pacientes inventados (o típico, a exceção e o que cai no limite de um corte), anota aonde
  cada um chega e só então abre a recomendação. Nó por nó, ramo por ramo: o fluxograma erra onde a prosa acerta
  (`diretriz-nova-pubmed`, passo 5).
- **Questão (Banco, Questão do Dia, aula).** Resolve sem o gabarito e tenta defender cada alternativa errada com uma
  diretriz atual. Letra diferente ou errada defensável: a pergunta muda, não a justificativa.
- **Caso do OSCE.** Tem método próprio: skill `casos-osce`, `PENTE_FINO.md`.
- **Resumo e questões de aula.** Confronta com os slides (o que a aula ensina) e com a fonte vigente (o que é correto hoje).
- **Mural, radar, discussão e notícia.** Relê contra o texto-fonte: desenho, população, número de participantes, desfecho
  primário, direção e tamanho do efeito, intervalo, unidade, e o que o estudo não permite concluir (associação não é causa;
  desfecho substituto não é desfecho clínico; animal não é gente). Título e card são conferidos como o texto.

Em todos: linguagem do professor (`cofre/Convenções de Trabalho.md`), fármaco pela DCB, e as ferramentas
`node scripts/checa-jargao.js <arquivo>` e `node scripts/pente-ia.js <arquivo>` antes do veredito.

## O que mais escapa (some à lista quando aparecer coisa nova)

1. "Sugere" que vira "recomenda"; "pode ser considerado" que vira "deve".
2. Percentual sem a população, o comparador ou o tempo do estudo.
3. "Dado mais recente" conferido pela data em que alguém o citou, não pela data do estudo.
4. Conduta que outra diretriz atual aceita, escrita como erro.
5. Exame de segurança que falta: potássio, sódio, cálcio, função renal, eletrocardiograma, gestação possível.
6. Correção que apaga um dado certo junto com o errado.
7. Número inventado pelo redator apesar da instrução. Número sem fonte aberta sai.
8. Critério composto com duas leituras: "≥ 4 cm, se heterogênea ou > 20 UH" manda operar o nódulo de 3 cm com 30 UH. Por
   extenso: "4 cm ou mais que também é heterogênea ou tem mais de 20 UH".
9. A mesma regra, sem a ressalva nova, no cartão, no mapa, no fluxograma, no capítulo gêmeo e na aula. Em 24/12/2026, 20 trocas
   aprovadas passaram a 60 por isso. Buscar a palavra no banco inteiro antes de gravar, **e nas questões**: em 26/12/2026, 59 itens de
   capítulo deixaram 175 questões do Banco e da Questão do Dia com a regra antiga.
10. Fluxograma certo no JSON e errado na tela. Desenhe com a função do aplicativo (`dirFluxoHTML`) e percorra o que aparece.
11. Paciente fora do padrão no fluxograma (26/12/2026, seis das onze falhas graves achadas pelo pente fino na lista 67 a 106). Percorra com a gestante, a criança, o
    idoso e quem tem filtração baixa: o ramo "Não" deixava a gestante com MODY3 em sulfonilureia, e o da hipercalcemia oferecia
    bisfosfonato sem olhar a função renal.
12. Regra de parada sem dizer de quando conta o prazo: "menos de 5% em 3 meses" suspendia a semaglutida ainda na titulação. Escreva
    "após 3 meses na dose plena".
13. Fármaco ou exame sem registro no Brasil, citado como se estivesse disponível (metirosina, fenoxibenzamina, cosintropina, calcitonina
    injetável, alirocumabe). Consulte a base aberta da Anvisa e a lista da CMED, e ponha a data no texto.
14. Frase com dois sentidos: "o betabloqueador só depois" (da cirurgia ou do alfabloqueio?); "duas aplicações semanais" (dois fármacos
    ou o mesmo duas vezes?). "Desfecho primário" só quando a fonte o chama assim.
15. Substituto sem a ressalva dele. O texto tira o idoso do teste da insulina e o manda ao do glucagon, que causou hipotensão grave em
    4 de 42 idosos. Quem troca exame ou fármaco por contraindicação confere também a do substituto (26/12/2026).

## Fora da regra

- **Correção pontual** (palavra, número ou frase num texto que já existe): fonte aberta e releitura do parágrafo inteiro
  depois. Parágrafo ou seção nova, e lote de correções clínicas, passam pelas três leituras.
- Títulos de tópicos das videoaulas (`caps`), rótulos de tela e avisos aos alunos (estes já dependem do "pode" dele).
- O que o professor escreve ou publica pelo painel, salvo se ele quiser a leitura.
- **O que a IA da plataforma gera na hora para o aluno** (chat, simulado, flashcard e mapa sob demanda, OSCE de tema sem caso
  no banco): vai direto para a tela, ninguém lê antes. O caminho para esses é trocar geração por banco pronto, como no OSCE.

## O "pode" do professor não mudou

As três leituras são de qualidade, não de autorização. Continuam dependendo do "pode": capítulo dos Resumos, questão do Banco,
núcleo `CLINICAL_GUIDELINES` da IA, avisos, e-mails e mudança de tela. Continuam sem depender: aba Diretrizes, casos do OSCE,
trilha das aulas e as rotinas diárias do Mural.

## Pedido pronto ao leitor do pente fino (o que não é caso do OSCE)

> Pente fino, antes de publicar, de <itens> da plataforma Endodirect (endocrinologia, médicos em preparo para a prova de
> título). O texto já teve redator e revisor; a sua tarefa é achar o que os dois deixaram passar. Leia
> `.claude/skills/tres-leituras/SKILL.md` e siga a parte do tipo de conteúdo que você recebeu. Texto final: <caminho>. Fonte:
> <caminho do texto completo ou identificador>. Faça a sua leitura e grave em `pente/<id>.md` ANTES de abrir `rev/<id>.md`.
> Corrija em `final/`, com a fonte de cada correção. Termine cada item com `VEREDITO: PUBLICAR` ou `VEREDITO: NÃO PUBLICAR`.
> Só leitura no banco; não publique nada, não escreva no repositório, não lance subagentes. Relatório curto: por item, o
> veredito, os graves (o que era e o que ficou) e o número de menores.
