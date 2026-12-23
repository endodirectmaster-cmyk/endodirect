# Índice dos artigos já baixados (XML do PMC): evita baixar de novo o que outro agente já leu.
import re,glob,html,os
def pega(r,s):
    m=re.search(r,s,re.S);return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',m.group(1)))).strip() if m else ''
l={}
for f in sorted(glob.glob('fontes/**/*.xml',recursive=True)+glob.glob('capitulos/src/*.xml')):
    s=open(f,encoding='utf-8',errors='replace').read()
    m=re.search(r'<front>.*?</front>',s,re.S);c=m.group(0) if m else s[:60000]
    t=pega(r'<article-title[^>]*>(.*?)</article-title>',c)
    if not t:continue
    doi=pega(r'<article-id pub-id-type="doi"[^>]*>(.*?)</article-id>',c);ano=pega(r'<pub-date[^>]*>.*?<year[^>]*>(\d{4})</year>',c)
    rev=pega(r'<journal-title[^>]*>(.*?)</journal-title>',c);lic='CC BY' if re.search(r'creativecommons\.org/licenses/by/',c) else ('CC0' if 'publicdomain/zero' in c else ('NC/ND' if re.search(r'creativecommons\.org/licenses/by-n',c) else '-'))
    txt=f[:-4]+'.txt';k=doi or t
    if k not in l:l[k]=(ano,t[:150],rev[:40],doi,lic,txt if os.path.exists(txt) else f)
with open('fontes/INDICE.md','w',encoding='utf-8') as o:
    o.write('# Artigos já baixados (texto completo). Procure aqui antes de baixar.\nano | título | revista | DOI | licença das figuras | arquivo\n')
    for a in sorted(l.values(),key=lambda x:(x[1].lower())):o.write(' | '.join(a)+'\n')
print(len(l),'artigos')
