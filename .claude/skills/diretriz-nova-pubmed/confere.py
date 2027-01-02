# Confere a forma dos seis arquivos de uma diretriz antes do pente fino e da gravação.
# uso: python3 -I confere.py <pasta> [--min 25000] [--max 36000]
# arquivos: resumo.md, pts.json, flashcards.json, mapa.json, fluxogramas.json, meta.json
import json,re,sys,os
P=sys.argv[1].rstrip('/')+'/'; A=sys.argv[2:]
MIN=int(A[A.index('--min')+1]) if '--min' in A else 25000; MAX=int(A[A.index('--max')+1]) if '--max' in A else 36000
E=[];AV=[]
def le(f):
    try: return open(P+f,encoding='utf-8').read()
    except OSError: E.append('falta '+f); return ''
def js(f):
    t=le(f)
    try: return json.loads(t) if t else None
    except ValueError as x: E.append('%s não é JSON: %s'%(f,x)); return None
r=le('resumo.md'); pts=js('pts.json') or []; fc=js('flashcards.json') or []; mapa=js('mapa.json') or {}; fx=js('fluxogramas.json'); meta=js('meta.json') or {}
fx=[] if fx is None else fx
n=len(r); print('resumo',n,'caracteres')
if not MIN<=n<=MAX: E.append('resumo com %d caracteres (esperado %d a %d)'%(n,MIN,MAX))
L=r.replace('\r','').split('\n')
if not r.lstrip().startswith('## Guia de leitura'): E.append('o resumo tem de abrir com "## Guia de leitura"')
# tabela: linha com | só dentro de tabela com separador e mesmo número de colunas
i=0
while i<len(L):
    if '|' in L[i]:
        j=i
        while j<len(L) and '|' in L[j]: j+=1
        b=[x.strip() for x in L[i:j]]; cols=lambda s:len(re.split(r'(?<!\\)\|',s.strip().strip('|')))
        if len(b)<3 or not re.match(r'^\|?[\s:|-]+\|?$',b[1]): E.append('linha %d: "|" fora de tabela: %s'%(i+1,L[i][:70]))
        else:
            c=cols(b[0])
            for k,x in enumerate(b):
                if cols(x)!=c: E.append('linha %d: %d colunas, o cabeçalho tem %d: %s'%(i+k+1,cols(x),c,x[:60]))
        i=j
    else: i+=1
for k,l in enumerate(L,1):
    if re.match(r'^#{1,6}\s',l):
        if not re.match(r'^#{2,4}\s',l): E.append('linha %d: título fora de ## a ####: %s'%(k,l[:60]))
        if l.rstrip().endswith('?'): E.append('linha %d: título em pergunta: %s'%(k,l[:70]))
    if len(re.findall(r'\*\*',l))%2: E.append('linha %d: negrito sem par: %s'%(k,l[:60]))
if len(pts)!=25 or not all(isinstance(x,str) and x.strip() for x in pts): E.append('pts.json: %d pontos (são 25 textos)'%len(pts))
if len(fc)!=25 or not all(isinstance(x,dict) and set(x)=={'q','a'} and x['q'].strip() and x['a'].strip() for x in fc): E.append('flashcards.json: %d cartões (são 25, só q e a)'%len(fc))
def no(x,c):
    if isinstance(x,str):
        if not x.strip(): E.append('mapa: texto vazio em '+c)
        elif len(x)>140: AV.append('mapa: nó com %d caracteres em %s: %s'%(len(x),c,x[:50]))
        return
    if not isinstance(x,dict) or not x.get('label') or not isinstance(x.get('children'),list) or not x['children']: E.append('mapa: nó sem label ou sem filhos em '+c); return
    for y in x['children']: no(y,c+' > '+x['label'])
if not isinstance(mapa.get('nodes'),list) or not 4<=len(mapa['nodes'])<=12: E.append('mapa.json: {"nodes":[…]} com 4 a 12 ramos')
for x in mapa.get('nodes') or []:
    if isinstance(x,str): E.append('mapa: ramo principal tem de ser {label, children}')
    no(x,'raiz')
T=('inicio','acao','decisao','fim')
def ramo(x,c,nv):
    if x.get('tipo') not in T: E.append(c+': tipo inválido '+str(x.get('tipo')))
    if not (x.get('texto') or '').strip(): E.append(c+': nó sem texto')
    elif len(x['texto'])>230: AV.append('%s: nó com %d caracteres: %s'%(c,len(x['texto']),x['texto'][:50]))
    R=x.get('ramos') or []
    if x.get('tipo')=='decisao' and len(R)<2 and nv==0: E.append(c+': decisão sem 2 ramos: '+(x.get('texto') or '')[:60])
    if R and x.get('tipo')!='decisao': E.append(c+': só a decisão tem ramos: '+x['texto'][:60])
    for y in R:
        if not (y.get('rotulo') or '').strip(): E.append(c+': ramo sem rótulo: '+(y.get('texto') or '')[:60])
        ramo(y,c,nv+1)
for k,f in enumerate(fx,1):
    c='fluxograma %d'%k
    if not (f.get('titulo') or '').strip() or not (f.get('fonte') or '').strip(): E.append(c+': falta titulo ou fonte')
    for x in f.get('nos') or []: ramo(x,c,0)
    if len(f.get('nos') or [])<2: E.append(c+': menos de 2 nós')
for k in ('sub','tema','fonte','ano','url'):
    if not str(meta.get(k) or '').strip(): E.append('meta.json sem '+k)
if meta.get('titulo','')!='': E.append('meta.json: titulo tem de ser ""')
tudo=[('resumo',r)]+[('pts %d'%(i+1),x) for i,x in enumerate(pts)]+[('cartão %d'%(i+1),x['q']+' '+x['a']) for i,x in enumerate(fc) if isinstance(x,dict) and 'q' in x and 'a' in x]+[('mapa',json.dumps(mapa,ensure_ascii=False)),('fluxogramas',json.dumps(fx,ensure_ascii=False))]
V=[(r'\bfreio\b|desmam|justamente|n[ãa]o basta|gargalo|fator limitante|\bcaptur|\bpede[m]?\b|\bpedia[m]?\b|\bvirou\b|\bviraram\b|\bvirada\b|o que importa [ée]|robust|crucial|derruba|vale (lembrar|notar|destacar)|é importante (destacar|lembrar)|em suma|papel fundamental|cenário atual|desempenha um papel','palavra vetada'),
 (r'(?<!sistema automatizado de )(?<!sistemas automatizados de )\bentreg(a|am|ar|ue|ou)\b','"entregar/entrega"'),
 (r'(paciente|pessoa|criança|adolescente|adulto|mulher|homem|indivíduo|gestante)s?( \w+)? (diabétic|obes|hipertens)[oa]s?\b|\b[oa]s (diabétic|hipertens|obes)[oa]s\b|\bem (diabétic|hipertens|obes)[oa]s\b','pessoa rotulada pela doença'),
 (r'\bFT4\b|\bimita(r|m)?\b|\bPCOS\b|\bSOP\b|\babstract\b|texto fornecido|trecho disponível|\btruncad','termo fora do padrão da casa'),
 (r'\b(Repatha|Praluent|Leqvio|Sybrava|Evkeeza|Lojuxta|Juxtapid|Tepezza|Actemra|Kanuma|Nustendi|Ozempic|Wegovy|Mounjaro)\b(?!®)','nome comercial sem ®')]
for nome,t in tudo:
    for rx,d in V:
        for m in re.finditer(rx,t,flags=re.I): E.append('%s, %s: …%s…'%(nome,d,t[max(0,m.start()-35):m.end()+35].replace('\n',' ')))
for x in E: print('ERRO',x)
for x in AV: print('aviso',x)
print('pts',len(pts),'cartões',len(fc),'ramos do mapa',len(mapa.get('nodes') or []),'fluxogramas',len(fx)); print('OK' if not E else '%d erro(s)'%len(E)); sys.exit(1 if E else 0)
