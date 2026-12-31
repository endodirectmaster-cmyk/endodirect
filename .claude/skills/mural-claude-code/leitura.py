#!/usr/bin/env python3
"""Leitura do radar pelos dois agentes (revisor e pente fino), sem passar o lote.md inteiro (30/12/2026).

  python3 -I leitura.py extrai  <transcricao.jsonl> <marca> <saida.json>   resultado do SQL (coluna `pendentes`) da conversa para o arquivo
  python3 -I leitura.py resumos <pasta> [id…]                              imprime título e abstract dos itens (todos, ou os ids)
  python3 -I leitura.py monta   <pasta>                                    aluno.md (só o português) e fonte.md (os abstracts)
  python3 -I leitura.py aplica  <pasta> <correcoes.json>                   aplica [{"id","campo","texto","motivo"}] ou {"id","segurar"}
"""
import glob, json, os, re, sys
CAMPOS = ('resumo', 'porque', 'cautela', 'tituloPt', 'tipo', 'subespecialidade', 'tipoMural')

def lotes(d): return sorted(glob.glob(d + '/lote-*')) or [d]
def le(p): return json.load(open(p, encoding='utf-8'))
def grava(p, o): json.dump(o, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

def extrai(transcricao, marca, saida):
    tam = os.path.getsize(transcricao)
    with open(transcricao, 'rb') as f:
        f.seek(max(0, tam - 8_000_000)); linhas = f.read().decode('utf-8', 'replace').split('\n')
    for l in reversed(linhas):
        if marca not in l or 'pendentes' not in l: continue
        try: c = json.loads(l).get('message', {}).get('content')
        except Exception: continue
        for b in c if isinstance(c, list) else []:
            if b.get('type') != 'tool_result': continue
            t = b.get('content'); t = t if isinstance(t, str) else ''.join(x.get('text', '') for x in t if isinstance(x, dict))
            try: r = json.loads(t)['result']
            except Exception: r = t
            i = r.find('[{"pendentes"')
            if i < 0: continue
            o = json.loads(r[i:r.index('\n</untrusted-data', i)]); grava(saida, o)
            print(len(o[0]['pendentes']), 'pendentes'); return
    sys.exit('não achei o resultado do SQL')

def resumos(d, ids):
    for l in lotes(d):
        for x in le(l + '/itens.json'):
            if ids and not any(k in x['id'] for k in ids): continue
            print(f"\n## {x['id'][-60:]} | {x['titulo']} | {x['fonte']}" + (f" | regra: {x['regra']['categoria']}" if x.get('regra') else ''))
            if not x.get('regra'): print((x.get('abstract') or '(sem resumo)')[:2600])

def ocultos_pela_ferramenta(d):
    """ids que o validar mandou ocultar pelo critério de inclusão, mesmo com resumo escrito (aparecem no gravar.sql)."""
    ids = set()
    for p in [d + '/gravar.sql'] + [l + '/gravar.sql' for l in lotes(d)]:
        if os.path.exists(p): ids |= set(re.findall(r'"sid":\s*"([^"]+)"[^{}]{0,300}"ocultar":\s*true', open(p, encoding='utf-8').read()))
    return ids

def monta(d):
    fora = ocultos_pela_ferramenta(d) | set(le(d + '/fora.json') if os.path.exists(d + '/fora.json') else [])
    a, f, n = [], [], 0
    for l in lotes(d):
        it = {x['id']: x for x in le(l + '/itens.json')}
        for r in le(l + '/respostas.json')['itens']:
            if 'ocultar' in r or r['id'] in fora: continue
            n += 1; x = it[r['id']]
            a.append(f"## {n}. {r['id']}\n**{r['tituloPt']}** ({r['tipo']}; {r['subespecialidade']}; {r['tipoMural']})\nresumo: {r['resumo']}\nporque: {r['porque']}\ncautela: {r['cautela']}\n")
            f.append(f"## {n}. {r['id']}\n{x['titulo']} ({x['fonte']})\n{x['abstract']}\n")
    open(d + '/aluno.md', 'w', encoding='utf-8').write('\n'.join(a)); open(d + '/fonte.md', 'w', encoding='utf-8').write('\n'.join(f))
    print(n, 'itens')

def aplica(d, arq):
    c, feitas = le(arq), 0
    for l in lotes(d):
        p = l + '/respostas.json'; r = le(p)
        for q in c:
            for x in list(r['itens']):
                if x['id'] != q['id']: continue
                if 'segurar' in q: r['itens'].remove(x)
                else:
                    if q['campo'] not in CAMPOS: sys.exit('campo inválido: ' + str(q))
                    x[q['campo']] = q['texto']
                feitas += 1
        grava(p, r)
    print(feitas, 'de', len(c), 'aplicadas')

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    {'extrai': lambda: extrai(*a[1:4]), 'resumos': lambda: resumos(a[1], a[2:]), 'monta': lambda: monta(a[1]), 'aplica': lambda: aplica(*a[1:3])}[a[0]]()
