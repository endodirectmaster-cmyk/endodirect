# Leitura cruzada: dois casos não podem ensinar coisas diferentes (26/12/2026)

Cada caso passa por três leituras, uma de cada vez. Ninguém os lê lado a lado, e foi por isso que a comparação dos 114, em 25 e 26/12/2026, ainda achou 133
diferenças explicáveis e 80 trocas em 37 casos, 15 delas em critério de item essencial. As mais comuns:

1. **Critério mais estreito que o de outro caso para a mesma pergunta.** Reprova quem aprendeu com o primeiro (10 a 20 g de carboidrato num caso, 30 g em outro).
2. **Critério mais frouxo.** Aceita a resposta incompleta que outro caso recusa ("creatinina em 4 semanas" sem o potássio; só o preservativo com fármaco que faz mal
   ao feto; só o cartão de emergência como orientação de crise).
3. **O mesmo erro com gravidade diferente.** Régua: perigoso é o que pode causar dano grave se alguém fizer aquilo naquele paciente; dano lento, que a consulta seguinte
   ainda corrige, não é.
4. **Critério que não prevê a forma telegráfica** ("dose de estresse", "catecolaminas urinárias", "em 30 dias") ou a combinação mais provável (noretisterona + preservativo).
5. **Valor de exame marcado como normal fora de todas as metas** (LDL de 128 mg/dL com referência antiga de 130).

## Caso novo
Antes do pente fino, rode as regras do tema na tabela e compare o critério, os erros perigosos e as doses com os casos vizinhos:
`python3 -I coerencia/tabela.py 'regex' ['segunda regex na mesma frase']` (fica em `<trabalho>/osce/coerencia/`; lê `final/*.json`). Diferença só conta quando a situação é
a mesma: idade, gestação, filtração, urgência e diretriz nomeada na pergunta explicam a maior parte.

## Varredura do banco inteiro
Repetir quando uma diretriz grande mudar (ADA, SBC, SBD) ou quando entrarem mais de 20 casos.
1. `python3 -I coerencia/tabela.py --grupos` grava uma tabela por grupo (adrenal, tireoide, água, diabetes, obesidade, osso, lípides, gonadal, norma, conduta).
2. Um leitor por parte (três partes, no máximo três ao mesmo tempo): lê a tabela regra a regra, anota as candidatas, abre o caso inteiro de cada uma e propõe a troca mínima, com
   fonte aberta. Saída: `<parte>.md` e `<parte>-trocas.json` (`{"n","id","caminho","antigo","novo","motivo","fonte","grave"}`). Toda mudança de critério é grave.
3. **Conferente independente**, que não escreveu nenhuma: responde à pergunta antes de olhar a troca, abre a fonte e testa o critério novo com três respostas (boa em estilo
   telegráfico, no limite e errada). Em 26/12 ele corrigiu 16 das 80 e reprovou uma.
4. `aplica.py` aplica numa cópia (`ensaio-…`) e depois em `final/`, com as referências novas de `refs.json`; `confere.py` em todos; letra certa e número de itens não mudam.
5. Publicar como em SKILL.md (cópia em `endodirect_tarefa_cc_bkp`, md5 do caso antigo como guarda) e `confere_banco.py` nos casos todos.
6. Testar com a correção de verdade cada critério mudado: a resposta curta certa e a incompleta (21 testes em 26/12, 21 como o esperado).

Achado em capítulo vai para a lista do professor, e não para o caso.
