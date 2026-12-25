# Compara final/*.json com o que está no ar (md5 do jsonb em texto). Uso: python3 -I confere_banco.py md5s.txt   (md5s.txt: "id:12hex id:12hex ...")
import json, sys, hashlib, os, copy
O = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def s(t):
    out = ['"']
    for ch in t:
        o = ord(ch)
        if ch == '"': out.append('\\"')
        elif ch == '\\': out.append('\\\\')
        elif ch == '\n': out.append('\\n')
        elif ch == '\r': out.append('\\r')
        elif ch == '\t': out.append('\\t')
        elif ch == '\b': out.append('\\b')
        elif ch == '\f': out.append('\\f')
        elif o < 32: out.append('\\u%04x' % o)
        else: out.append(ch)
    out.append('"')
    return ''.join(out)

def pg(o):
    if isinstance(o, dict):
        ks = sorted(o, key=lambda k: (len(k.encode()), k.encode()))
        return '{' + ', '.join(s(k) + ': ' + pg(o[k]) for k in ks) + '}'
    if isinstance(o, list): return '[' + ', '.join(pg(x) for x in o) + ']'
    if o is True: return 'true'
    if o is False: return 'false'
    if o is None: return 'null'
    if isinstance(o, str): return s(o)
    return json.dumps(o)

def publicado(c):
    c = copy.deepcopy(c)
    for alvo in [c['caso']] + c['etapas']:
        for g in alvo.get('imagens') or []:
            if 'arquivo' in g:
                b = open(os.path.join(O, g['arquivo']), 'rb').read(); h = hashlib.sha256(b).hexdigest()
                n = os.path.basename(g['arquivo'])[:-4] + '-' + h[:8] + '.jpg'
                g['src'] = 'https://auth.endodirect.com.br/storage/v1/object/public/endodirect-assets/osce/' + n
                del g['arquivo']
    for e in c['etapas']: e.pop('apoio', None)
    c.pop('contas', None)
    return c

if __name__ == '__main__':
    m = dict(x.split(':')[:2] for x in open(sys.argv[1]).read().split())
    ig = df = 0
    for i, h in sorted(m.items()):
        p = O + '/final/' + i + '.json'
        if not os.path.exists(p): print('sem arquivo', i); continue
        t = pg(publicado(json.load(open(p, encoding='utf-8'))))
        if hashlib.md5(t.encode()).hexdigest()[:12] == h: ig += 1
        else: df += 1; print('diferente', i)
    print('iguais', ig, 'diferentes', df)
