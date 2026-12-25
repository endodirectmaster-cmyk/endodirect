# Tabela de regras para a leitura cruzada. Uso: python3 -I tabela.py 'regex' ['segundo regex, na mesma frase'] [max letras]  -> id[etapa]campo: frase
#      ou: python3 -I tabela.py --grupos   (grava tab-<grupo>.md com todas as regras da lista)
import json, re, sys, glob, os
O = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAMPO = {'texto': 'caso', 'novo': 'novo', 'pergunta': 'perg', 'opcoes': 'op', 'comentario': 'com', 'porQueNao': 'pqn', 'item': 'item', 'criterio': 'crit',
         'erro': 'ERRO', 'porque': 'porque', 'ponto': 'ponto', 'desfecho': 'desf', 'mensagens': 'msg', 'titulo': 'tit', 'valor': 'ex', 'ref': 'ref'}
FORA = {'notasProfessor', 'contas', 'apoio', 'referencias', 'id', 'sub', 'tema', 'nivel', 'fonte', 'imagens', 'minutos', 'tipo', 'momento'}

def anda(o, etapa, campo):
    if isinstance(o, dict):
        if 'nome' in o and 'valor' in o:
            yield etapa, 'ex', f"{o['nome']}: {o['valor']}" + (f" (ref {o['ref']})" if o.get('ref') else ''); return
        perig = ' PERIGO' if o.get('perigoso') else ''; ess = ' ESS' if o.get('essencial') else ''
        for k, v in o.items():
            if k in FORA: continue
            c = CAMPO.get(k, campo if len(k) == 1 else k)
            if len(k) == 1 and campo in ('op', 'pqn'): c = campo + k
            if k == 'erro': c += perig
            if k == 'item': c += ess
            yield from anda(v, etapa, c)
    elif isinstance(o, list):
        for v in o: yield from anda(v, etapa, campo)
    elif isinstance(o, str): yield etapa, campo, o

def casos():
    for p in sorted(glob.glob(O + '/final/*.json')):
        c = json.load(open(p, encoding='utf-8')); i = os.path.basename(p)[:-5]
        L = list(anda(c['caso'], 0, 'caso'))
        for n, e in enumerate(c['etapas'], 1):
            L += list(anda(e, n, '?'))
            if e.get('certa'): L = [(a, b + '*' if a == n and b == 'op' + e['certa'] else b, t) for a, b, t in L]
        L += [(9, 'desf', t) for t in ([c['desfecho']] if isinstance(c['desfecho'], str) else c['desfecho'])]
        L += [(9, 'msg', t) for t in c['mensagens']]
        for a, b, t in L:
            for f in re.split(r'(?<=[.;?!])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÀ0-9"\'])', t): yield i, a, b, f.strip()

def acha(r1, r2=None, w=420):
    a = re.compile(r1, re.I); b = re.compile(r2, re.I) if r2 else None; vis = set()
    for i, e, c, f in casos():
        if a.search(f) and (not b or b.search(f)):
            if (i, f) in vis: continue
            vis.add((i, f)); yield f"{i}[{e}]{c}: {f if len(f) <= w else f[:w] + '…'}"

GRUPOS = {
 'adrenal': [('Hidrocortisona com número', r'hidrocortisona', r'\d'), ('Prednisona e prednisolona com número', r'predniso', r'\d'), ('Dexametasona, 1 mg e corte', r'dexametasona', r'\d'),
   ('Cortisol, cortes', r'cortisol', r'µg/dL|mcg/dL|nmol'), ('Preparo do feocromocitoma', r'doxazosina|alfabloque|prazosina|fenoxibenz|betabloque.{0,60}(depois|antes)', None),
   ('Massa adrenal', r'\bUH\b|Hounsfield|\b4 cm|\b6 cm', None), ('Aldosterona e renina', r'aldosterona|renina', r'\d|suspend'), ('Fludrocortisona', r'fludrocortisona', None),
   ('Dose de estresse, cartão, crise', r'dose de estresse|dobr(ar|e) a dose|triplic|crise adrenal|cartão', None)],
 'tireoide': [('Levotiroxina com número', r'levotiroxina|T4 oral', r'\d'), ('Cortisol antes da levotiroxina', r'(cortisol|hidrocortisona|corticoide).{0,120}levotiroxina|levotiroxina.{0,120}(cortisol|hidrocortisona|corticoide)', None),
   ('Alvo de TSH', r'TSH', r'alvo|meta|manter|até|abaixo de|entre'), ('Metimazol e propiltiouracila', r'metimazol|propiltiouracila', None), ('Agranulocitose', r'agranulocitose|neutrófil|garganta', None),
   ('Betabloqueador', r'propranolol|atenolol|betabloque|esmolol', None), ('Radioiodo', r'radioiodo|iodo radioativo|iodo-131|captação', None), ('Selênio, teprotumumabe', r'selênio|teprotumumabe|micofenolato|metilprednisolona', None),
   ('Calcitonina', r'calcitonina', r'\d'), ('Bócio e nódulo: punção', r'punção|TI-RADS|Bethesda', None)],
 'diabetes': [('Metas de glicada', r'glicada', r'meta|alvo|abaixo de|até'), ('Sensor e tempo no alvo', r'tempo no alvo|70 a 180|63 a 140|tempo abaixo|tempo acima', None), ('Metformina', r'metformina', r'\d|suspen|filtra'),
   ('Inibidor do SGLT2', r'SGLT2|gliflozina', None), ('Agonista de GLP-1', r'GLP-1|semaglutida|liraglutida|tirzepatida|dulaglutida', r'\d|suspen|contraind|jejum|anest|retin|gesta|pancrea|vesíc'),
   ('Insulina por kg', r'U/kg|UI/kg|unidades/kg', None), ('Cetoacidose e hiperosmolar', r'cetoacidose|hiperosmolar|cetonemia|hidroxibutirato', r'\d'), ('Bicarbonato', r'bicarbonato', None),
   ('Hipoglicemia: tratamento', r'glucagon|15 g|glicose.{0,40}(intravenosa|venosa|50%|25 g|10%)|dirig(ir|e)|volante', None), ('Diabetes gestacional', r'gestacional|75 g|sobrecarga', None), ('Alvos na gestação', r'(jejum|1 hora|2 horas).{0,60}(95|140|120) mg/dL', None),
   ('Pressão e rim', r'albuminúria|finerenona|iECA|enalapril|losartana', r'\d|suspen')],
 'agua': [('Salina a 3%', r'3%', r'salina|sódio|cloreto|bólus|mL'), ('Limite de correção do sódio', r'(mEq/L|mmol/L).{0,60}(24 h|em 24|por dia|dia)', r'sódio|corre'), ('Desmopressina', r'desmopressina|DDAVP', None),
   ('Prolactina e cabergolina', r'cabergolina|bromocriptina', None), ('Prolactina, números', r'prolactina', r'\d'), ('Vaptano, ureia, restrição', r'tolvaptana|ureia|restrição hídrica|restrição de (água|líquid)', None)],
 'osso': [('Cálcio venoso', r'gliconato|cálcio (intra)?venoso|cálcio na veia', None), ('Soro na hipercalcemia', r'(salina|soro).{0,120}(cálcio|hipercalc)|hipercalc.{0,160}(salina|soro)', None), ('Zoledronato', r'zoledr|pamidronato', None), ('Denosumabe', r'denosumabe', None),
   ('Vitamina D', r'vitamina D|colecalciferol|25-hidroxi', r'\d'), ('Alendronato, risedronato', r'alendronato|risedronato|ibandronato', None), ('Teriparatida, romosozumabe', r'teriparatida|romosozumabe', None),
   ('Hiperparatireoidismo, cirurgia', r'paratireoidectomia|calciúria|cinacalcete', None), ('T-score e densitometria', r'escore [TZ]|T-score|densitometria', r'\d|anos'), ('Calcitriol', r'calcitriol|alfacalcidol', None)],
 'lipides': [('Metas de LDL', r'LDL', r'meta|alvo|abaixo de|reduzir'), ('Não HDL e apoB', r'não HDL|apoB|apolipoproteína B', r'\d'), ('Estatina', r'estatina', r'\d|gesta|gravid|suspen'), ('Fibrato', r'fibrato|fibrozila', None),
   ('Triglicérides e pancreatite', r'triglic', r'500|1\.000|885|pancrea'), ('Ezetimiba, anti-PCSK9, bempedoico', r'ezetimiba|PCSK9|inclisirana|evolocumabe|alirocumabe|bempedoico', None), ('Lipoproteína(a)', r'lipoproteína\(a\)|Lp\(a\)', None)],
 'obesidade': [('Resoluções do CFM', r'Resolução|CFM', None), ('Indicação de cirurgia', r'bariátric|cirurgia metabólica|bypass|sleeve|gastrectomia vertical', r'IMC|\d'), ('Tiamina', r'tiamina', None), ('Suplementação', r'(ferro|B12|cálcio|cobre|zinco|ácido fólico).{0,80}(mg|mcg|µg|UI)', None),
   ('Fármacos antiobesidade', r'sibutramina|orlistate|naltrexona|bupropiona|topiramato|fentermina|setmelanotida', None), ('Interromper ou manter o fármaco', r'(parar|suspender|interromper|manter).{0,60}(semaglutida|tirzepatida|fármaco|remédio)', None), ('Compulsão alimentar', r'compulsão', None),
   ('Dieta de muito baixa energia', r'800 kcal|850 kcal|muito baixa (caloria|energia)', None), ('Proteína e exercício', r'g/kg|minutos (por|semanais)|minutos/semana', None), ('Dose de semaglutida e tirzepatida', r'semaglutida|tirzepatida', r'mg')],
 'gonadal': [('Hematócrito', r'hematócrito', None), ('Contraceptivo combinado', r'contraceptiv|etinilestradiol|enxaqueca', None), ('Terapia hormonal', r'estradiol|terapia hormonal', r'\d'), ('Letrozol, clomifeno, hCG, FSH', r'letrozol|clomifeno|\bhCG\b|gonadotrofina|FSH recombinante', r'\d'),
   ('Ácido fólico', r'ácido fólico|metilfolato', None), ('Ácido acetilsalicílico', r'acetilsalicílico|\bAAS\b', None), ('Testosterona', r'testosterona', r'mg|contracep|gesta|suspen'), ('Espironolactona e finasterida', r'espironolactona|finasterida|ciproterona', None),
   ('Menor de 18 anos e gênero', r'18 anos|2\.427', None), ('Metformina na SOMP', r'metformina.{0,120}(SOMP|ovul|ciclo|gesta)', None)],
 'norma': [('Anvisa', r'Anvisa|registro no Brasil|sem registro|bula brasileira', None), ('SUS, Conitec, PCDT', r'\bSUS\b|Conitec|PCDT|Ministério da Saúde|Componente Especializado', None), ('ANS', r'\bANS\b|rol d', None), ('Receita, notificação', r'receita (A|B|azul|amarela)|lista A3|lista C|notificação de receita|retenção', None), ('VigiMed', r'VigiMed|farmacovigil', None)],
 'conduta': [('Direção de veículo', r'dirig|volante|direção', None), ('Suicídio', r'suicíd|ideias de morte|188', None), ('Anestesia, jejum, contraste', r'anest|contraste', None), ('Vacinas', r'vacina', None), ('Biotina', r'biotina', None), ('Gestação: teste antes', r'teste de gravidez|beta-hCG|gravidez', None),
   ('Prazo de retorno em urgência', r'pronto-socorro|emergência|imediatamente|mesmo dia', None)],
}

if __name__ == '__main__':
    if sys.argv[1] == '--grupos':
        for g, regras in GRUPOS.items():
            with open(f'{O}/coerencia/tab-{g}.md', 'w', encoding='utf-8') as fo:
                tot = 0
                for nome, a, b in regras:
                    L = list(acha(a, b)); tot += len(L)
                    fo.write(f'\n## {nome} ({len(L)} frases, {len(set(x.split("[")[0] for x in L))} casos)\n' + '\n'.join(L) + '\n')
            print(g, len(regras), 'regras', tot, 'frases', os.path.getsize(f'{O}/coerencia/tab-{g}.md'), 'bytes')
    else:
        r2 = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None; w = int(sys.argv[3]) if len(sys.argv) > 3 else 420
        for x in acha(sys.argv[1], r2, w): print(x)
