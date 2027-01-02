# Situação de registro de fármacos na base aberta da Anvisa.
# uso: python3 -I anvisa.py <med.csv> <principio ativo> [<principio ativo> …]
# med.csv: curl -s -o med.csv https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv
import csv,sys,unicodedata,collections
def n(s): return ''.join(c for c in unicodedata.normalize('NFD',s or '') if unicodedata.category(c)!='Mn').upper()
L=list(csv.DictReader(open(sys.argv[1],encoding='latin1',newline=''),delimiter=';'))
col={n(k):k for k in L[0]}
def c(*nomes): return next((col[k] for k in col for q in nomes if q in k),None)
pa,prod,sit,venc,emp,cat=c('PRINCIPIO'),c('NOME_PRODUTO'),c('SITUACAO_REGISTRO'),c('VENCIMENTO'),c('EMPRESA'),c('CATEGORIA')
for q in sys.argv[2:]:
    R=[r for r in L if n(q) in n(r[pa])]
    print('\n##',q,len(R),dict(collections.Counter(r[sit] for r in R)))
    for r in sorted(R,key=lambda r:(n(r[sit])!='ATIVO',n(r[cat] or '')=='GENERICO'))[:6]:
        print('  ',r[sit],'|',r[prod],'|',r[pa][:60],'|',(r[cat] or '')[:22],'| vence',r[venc],'|',(r[emp] or '')[:50])
