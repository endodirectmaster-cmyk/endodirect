// Card do Mural de antes de 06/12/2026: o slide 2 mostra resultados e conclusão, nunca só os botões (01/01/2027).
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const corpo = (n) => { const i = h.indexOf('function ' + n + '('); if (i < 0) throw new Error('não achei ' + n); return h.slice(i, h.indexOf('\n}\n', i) + 2); };
const X = new Function(
  'function esc(s){return String(s==null?"":s);}function safeHttpUrl(u){return u;}function muralTitulo(){return "t";}function muralCarDesenhoHTML(){return "<i>desenho</i>";}'
  + 'function muralSemPObj(c){return c;}function muralTipoEstudo(a,c){return c.tipo_estudo||"ecr";}function muralSemP(t){return t;}'
  + 'function muralGruposHTML(l){return (l||[]).length?"<div class=g>"+l.map(function(x){return x.valor+" "+x.rotulo;}).join("|")+"</div>":"";}'
  + 'function muralGrafTituloHTML(r){return "<b>"+(r.subtitulo||"")+"</b>";}function muralGraficoV2HTML(g){return g&&(g.itens||[]).length?"<u>"+g.tipo+"</u>":"";}'
  + ['muralCardAntigo', 'muralCarResultHTML', 'muralCarBlocosHTML'].map(corpo).join('\n') + ';return {antigo:muralCardAntigo,blocos:muralCarBlocosHTML};')();
const it = (n) => Array.from({ length: n }, (_, i) => ({ rotulo: 'Ponto ' + (i + 1), texto: 'detalhe ' + (i + 1) }));
const falhas = [], ok = (nome, c) => { if (!c) falhas.push(nome); };
const numeros = { frase: 'Caiu de **49,9% para 14,1%**.', resultado: { numeros: [{ valor: '9,0 kg', rotulo: 'perda de peso' }, { valor: 'p = 0,037', rotulo: 'diferença no escore' }, { valor: '', rotulo: 'x' }], grafico: { tipo: 'barras', itens: it(2) } } };
let s = X.blocos({}, numeros);
ok('números do estudo no slide 2', /Principais resultados<\/small><div class=g>9,0 kg perda de peso<\/div>/.test(s));
ok('p-valor não vira número de destaque', !/0,037/.test(s));
ok('a frase vira a conclusão, sem asteriscos', s.includes('<b>Conclusão:</b> Caiu de 49,9% para 14,1%.'));
s = X.blocos({}, { tipo_estudo: 'revisao', frase: 'F.', resultado: { grafico: { tipo: 'esquema', itens: it(4) } } });
ok('esquema vira lista com os quatro pontos', /Principais pontos<\/small><ol/.test(s) && (s.match(/<li>/g) || []).length === 4);
s = X.blocos({}, { tipo_estudo: 'diretriz', frase: 'F.', resultado: { grafico: { tipo: 'sequencia', itens: it(3) } } });
ok('ponto de documento antigo não sai como recomendação', /Principais pontos/.test(s) && !/O que o documento recomenda/.test(s));
s = X.blocos({}, { tipo_estudo: 'revisao', frase: 'F.', resultado: { subtitulo: 'Estudos por categoria', fonte: 'PRISMA', numeros: [{ valor: '48', rotulo: 'estudos' }], grafico: { tipo: 'barras', itens: it(2) } } });
ok('revisão com barras mostra o gráfico com título e fonte', /<b>Estudos por categoria<\/b><u>barras<\/u><em>PRISMA<\/em>/.test(s));
const conta = (l) => X.blocos({}, { frase: 'F.', resultado: { numeros: l, grafico: { tipo: 'esquema', itens: it(3) } } });
s = conta([{ valor: '24', rotulo: 'artigos incluídos, de 4163 registros' }]);
ok('número de artigos não ocupa o lugar do resultado', /Principais pontos<\/small><ol/.test(s) && !/class=g/.test(s));
s = conta([{ valor: '1.034', rotulo: 'participantes' }, { valor: '−0,57%', rotulo: 'diferença na HbA1c' }]);
ok('com um resultado entre os números, os números ficam', /class=g>1\.034 participantes\|−0,57%/.test(s));
const novo = { tipo_estudo: 'revisao', levar: [{ rotulo: 'A', texto: 'a' }, { rotulo: 'B', texto: 'b' }, { rotulo: 'C', texto: 'c' }, { rotulo: 'D', texto: 'd' }], frase: 'não usar', conclusao_frase: 'Conclusão nova.', resultado: { grafico: { tipo: 'esquema', itens: it(4) } } };
s = X.blocos({}, novo);
ok('card do formato novo não muda', X.antigo(novo) === novo && (s.match(/<li>/g) || []).length === 3 && /Conclusão nova\./.test(s) && !/não usar/.test(s) && /Principais resultados/.test(s));
ok('rótulo da barra quebra a linha no card', /\.mvd-res \.mv3-fig \.mv-barra span(?:,[^{}]*)?\{[^}]*white-space:normal/.test(h));
ok('rótulo da fatia estreita quebra a linha', /\.mv2-prop>span\{[^}]*flex-wrap:wrap[^}]*\}/.test(h) && !/\.mv2-prop>span\{[^}]*white-space:nowrap/.test(h));
if (falhas.length) { falhas.forEach((f) => console.log('✗', f)); console.log('FALHOU: card antigo do Mural'); process.exit(1); }
console.log('ok: card antigo do Mural mostra resultados e conclusão no slide 2 (11 verificações)');
