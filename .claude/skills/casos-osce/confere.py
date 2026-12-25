import json,re,sys
ruim=re.compile(r'\b(freio|desmam\w+|justamente|basta|gargalo|entreg\w+|fator limitante|captur\w+|ped(?:e|em)|virou|viraram|na pr[áa]tica|o que importa|lig(?:a|am|ado|ada|ados|adas) (?:a|à|ao)|obes[oa]s?|hipertens[oa]s?|FT4|imita\w*|diretriz (?:manda|determina)|plataforma|microalbumin\w+|nefropatia diab[ée]tica|Clarity)\b|—|\*\*|<[a-z]+>',re.I)
diab=re.compile(r'\b(?:o|a|os|as|um|uma|paciente|pacientes|homem|mulher|pessoa|indiv[íi]duo)s? diab[ée]tic[oa]s?\b',re.I)
# As letras certas só saem com --letras: o leitor do pente fino roda este arquivo antes de resolver o caso às cegas.
MOSTRA='--letras' in sys.argv
ruins=0
for f in [a for a in sys.argv[1:] if a!='--letras']:
    e=[];d=json.load(open(f,encoding='utf-8'))
    for k in('id','sub','tema','titulo','minutos','caso','etapas','desfecho','mensagens','referencias','notasProfessor'):
        if not d.get(k):e.append('falta '+k)
    if d.get('nivel') not in('simples','moderado','complexo'):e.append('nivel')
    ets=d.get('etapas',[])
    if not 5<=len(ets)<=6:e.append(f'{len(ets)} etapas')
    letras=[x.get('certa') if x.get('tipo')!='aberta' else '*' for x in ets];ab=letras.count('*');mc=[l for l in letras if l!='*']
    if ab and ab!=2:e.append(f'{ab} dissertativas (são 2)')
    if len(set(mc))<min(3,len(mc)-1):e.append(f'letras certas pouco variadas {letras}')
    for i,x in enumerate(ets,1):
        if x.get('tipo')=='aberta':
            for k in('titulo','momento','novo','pergunta','esperado','erros','comentario','ponto','fonte'):
                if not x.get(k):e.append(f'etapa {i}: falta {k}')
            if any(k in x for k in('opcoes','certa','porQueNao')):e.append(f'etapa {i}: dissertativa com alternativas')
            it=x.get('esperado') or [];er=x.get('erros') or []
            if not 3<=len(it)<=6:e.append(f'etapa {i}: {len(it)} itens esperados')
            if not 1<=sum(q.get('essencial') is True for q in it)<=3:e.append(f'etapa {i}: essenciais fora de 1 a 3')
            for q in it:
                if not q.get('item') or not q.get('criterio') or not isinstance(q.get('essencial'),bool):e.append(f'etapa {i}: item incompleto {q}')
                elif len(q['item'])>160:e.append(f'etapa {i}: item longo ({len(q["item"])})')
            if len(er)>4:e.append(f'etapa {i}: {len(er)} erros')
            for q in er:
                if not q.get('erro') or not q.get('porque') or not isinstance(q.get('perigoso'),bool):e.append(f'etapa {i}: erro incompleto {q}')
                elif len(q['porque'])>220:e.append(f'etapa {i}: porque longo ({len(q["porque"])})')
            for q in x.get('exames',[]):
                if not q.get('nome') or not q.get('valor') or not isinstance(q.get('alterado'),bool):e.append(f'etapa {i}: exame incompleto {q}')
            continue
        for k in('titulo','momento','novo','pergunta','opcoes','certa','comentario','porQueNao','ponto','fonte'):
            if not x.get(k):e.append(f'etapa {i}: falta {k}')
        o=x.get('opcoes',{})
        if sorted(o)!=list('ABCD'):e.append(f'etapa {i}: opções {sorted(o)}');continue
        if sorted(x['porQueNao'])!=[k for k in 'ABCD' if k!=x['certa']]:e.append(f'etapa {i}: porQueNao {sorted(x["porQueNao"])} com certa {x["certa"]}')
        t={k:len(v) for k,v in o.items()};err=[t[k] for k in t if k!=x['certa']]
        if max(t.values())>1.6*min(t.values()) and max(t.values())-min(t.values())>18:e.append(f'etapa {i}: tamanhos desiguais {t}')
        if t[x['certa']]>1.25*max(err):e.append(f'etapa {i}: a certa é a mais longa {t}')
        for q in x.get('exames',[]):
            if not q.get('nome') or not q.get('valor') or not isinstance(q.get('alterado'),bool):e.append(f'etapa {i}: exame incompleto {q}')
    for lugar,x in [('caso',d.get('caso') or {})]+[(f'etapa {i}',x) for i,x in enumerate(ets,1)]:
        for g in x.get('imagens',[]):
            for k in('arquivo','legenda','alt','credito','url','licenca'):
                if not g.get(k):e.append(f'{lugar}: imagem sem {k}')
            if not re.match(r'^(CC BY( \d\.\d)?|CC0.*|Domínio público)$',g.get('licenca','')):e.append(f'{lugar}: licença {g.get("licenca")}')
            # Na tela a legenda é só autor, ano e "adaptado" (professor, 23/12/2026): o crédito tem de sair do formato certo, e o que a figura precisa para ser lida tem de estar no texto.
            if not re.match(r'^.+, [^,]+, \d{4}, ',g.get('credito','')):e.append(f'{lugar}: crédito fora do formato "Autor et al., Revista, ano, licença": {g.get("credito")}')
            tx=' '.join((x.get('texto') if lugar=='caso' else x.get('novo')) or []);leg=g.get('legenda','')
            if not re.search(r'image[mn]|figura',tx):e.append(f'{lugar}: o texto não apresenta a figura')
            for m in ['('+l+')' for l in re.findall(r'(?:^|[\s(;.])([A-Ca-c])(?=[,)])',leg)]+re.findall(r'à (?:direita|esquerda)',leg):
                if m not in tx:e.append(f'{lugar}: "{m}" só está na legenda, que o aluno não vê')
    for r in d.get('referencias',[]):
        if not re.match(r'https://(doi\.org/10\.|pubmed\.|www\.|bvsms|diretriz)|http://antigo\.anvisa\.gov\.br/',r.get('url','')):e.append('referência sem DOI: '+r.get('txt','')[:60])
    vis={k:d.get(k) for k in('titulo','caso','desfecho','mensagens')};vis['et']=[{k:v for k,v in x.items() if k!='apoio'} for x in ets]
    for x in [vis.get('caso') or {}]+vis['et']:x.pop('imagens',None)
    t=json.dumps(vis,ensure_ascii=False);n=len(re.sub(r'[{}\[\]":,]',' ',t).split())
    if not 1500<=n<=3600:e.append(f'{n} palavras')
    for m in list(ruim.finditer(t))+list(diab.finditer(t)):e.append('texto: …'+t[max(0,m.start()-35):m.end()+15]+'…')
    if not ab:print('  AVISO: sem etapas dissertativas (ver MISTO.md)')
    print(f.split('/')[-1],'OK' if not e else 'CORRIGIR',n,'palavras',letras if MOSTRA else f'{len(mc)} de múltipla escolha, {ab} dissertativas',d.get('nivel'))
    for x in e:print('  -',x)
    ruins+=bool(e)
sys.exit(1 if ruins else 0)
