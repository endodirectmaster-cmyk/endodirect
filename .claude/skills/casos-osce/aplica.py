# Aplica as trocas da leitura cruzada numa pasta. Uso: python3 -I coerencia/aplica.py <destino> <arquivo-trocas.json> [mais arquivos]
#   destino "ensaio" (ou "ensaio-A"…) = copia final/<id>.json para coerencia/<destino>/ e aplica lá; "final" = aplica em final/ (guarda o anterior em coerencia/antes/)
import json, re, sys, os, shutil
O = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); dest = sys.argv[1]; T = []
for a in sys.argv[2:]: T += json.load(open(a, encoding='utf-8'))
def no(o, cam):
    ps = re.findall(r'[A-Za-zÀ-ú]+|\[\d+\]', cam)
    for p in ps[:-1]: o = o[int(p[1:-1])] if p[0] == '[' else o[p]
    u = ps[-1]; return o, (int(u[1:-1]) if u[0] == '[' else u)
por = {}
for t in T: por.setdefault(t['id'], []).append(t)
# coerencia/refs.json: referências a somar no fim da lista do caso (só se o endereço ainda não estiver lá)
RF = json.load(open(O + '/coerencia/refs.json', encoding='utf-8')) if os.path.exists(O + '/coerencia/refs.json') else {}
for i in RF: por.setdefault(i, [])
assert dest == 'final' or re.match(r'ensaio[\w-]*$', dest), dest; P = O + ('/final' if dest == 'final' else '/coerencia/' + dest); os.makedirs(P, exist_ok=True); os.makedirs(O + '/coerencia/antes', exist_ok=True); err = 0
for i, L in sorted(por.items()):
    f = f'{O}/final/{i}.json'; raw = open(f, encoding='utf-8').read(); c = json.loads(raw)
    for t in L:
        try:
            pai, k = no(c, t['caminho']); s = pai[k]
            if isinstance(s, bool): assert str(s).lower() == str(t['antigo']).lower(), 'valor lógico diferente'; pai[k] = str(t['novo']).lower() == 'true'; continue
            if s.count(t['antigo']) != 1: raise ValueError('aparece %d vezes' % s.count(t['antigo']))
            pai[k] = s.replace(t['antigo'], t['novo'])
        except Exception as e: err += 1; print('ERRO', t.get('n'), i, t['caminho'], repr(e)[:140])
    for r in RF.get(i, []):
        if r['url'] not in [x.get('url') for x in c['referencias']]: c['referencias'].append(r); print('referência somada', i, r['txt'][:60])
    if dest == 'final': shutil.copy(f, f'{O}/coerencia/antes/{i}.json')
    m = re.match(r'\{\n( +)"', raw); ind = len(m.group(1)) if m else None
    open(f'{P}/{i}.json', 'w', encoding='utf-8').write(json.dumps(c, ensure_ascii=False, indent=ind) + ('\n' if raw.endswith('\n') else ''))
print(len(T), 'trocas em', len(por), 'casos,', err, 'erros ->', P)
