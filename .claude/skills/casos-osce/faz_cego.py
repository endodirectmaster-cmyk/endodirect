# Gera cego/<id>.json a partir de final/<id>.json: só o que o aluno vê antes de responder.
# Uso, na pasta de trabalho: python3 -I faz_cego.py <id> [<id>...]
# Tema, subespecialidade e nível ficam de fora (o tema revela o diagnóstico) e a legenda também: o aluno não a vê, e assim o
# leitor às cegas percebe quando a figura depende dela.
import json,sys
FORA_ETAPA={'certa','comentario','porQueNao','ponto','fonte','apoio','esperado','erros'}
def figs(x):
    if x.get('imagens'):x['imagens']=[{'arquivo':g['arquivo'],'adaptada':bool(g.get('adaptada'))} for g in x['imagens']]
    return x
for i in sys.argv[1:]:
    d=json.load(open(f'final/{i}.json',encoding='utf-8'))
    c={'id':d['id'],'titulo':d['titulo'],'caso':figs(dict(d['caso'])),'etapas':[figs({k:v for k,v in e.items() if k not in FORA_ETAPA}) for e in d['etapas']]}
    json.dump(c,open(f'cego/{i}.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
    print(i,'ok')
