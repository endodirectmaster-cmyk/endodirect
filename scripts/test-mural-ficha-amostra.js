// Ficha rápida do Mural: a linha "Amostra" mostra participantes, nunca um resultado (01/01/2027).
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const i = h.indexOf('function muralAmostra(c){');
const f = eval('(' + h.slice(i, h.indexOf('\n}\n', i) + 2) + ')');
const dif = [{ rotulo_topo: 'Diferença', valor: '−9,7%', rotulo: 'no peso, 25 mg × placebo' }];
const casos = [
  [{ pe: 'ECR fase 2 · 166 adultos', grupos: dif }, '166 adultos'],
  [{ pe: 'Seguimento de ECR · 6.595 homens · até 30 anos', grupos: dif }, '6.595 homens'],
  [{ pe: 'ECR · 12 semanas', grupos: dif }, ''],
  [{ pe: 'Extensão aberta', grupos: [{ rotulo_topo: 'Amostra', valor: '32', rotulo: 'pessoas no segundo ano' }] }, '32 pessoas no segundo ano'],
  [{ pe: 'Coorte retrospectiva pareada · 5 anos', grupos: [{ valor: '57.008', rotulo: 'usuários de iDPP-4' }] }, '57.008 usuários de iDPP-4'],
  [{ pe: 'Revisão narrativa crítica', grupos: [{ valor: 'até 50%', rotulo: 'com neuropatia periférica' }] }, ''],
  [{ pe: 'Metanálise · 23 ECR · 3.197 gestantes' }, '23 ECR · 3.197 gestantes'],
  [{ pe: 'Estudo em camundongos', mini: [{ texto: 'camundongos db/db' }, {}, {}] }, 'camundongos db/db'],
  [{ pe: 'Revisão narrativa' }, ''], [null, '']
];
const ruins = casos.filter(([c, e]) => f(c) !== e);
ruins.forEach(([c, e]) => console.log('✗', JSON.stringify(c), '→', f(c), '| esperado:', e));
if (ruins.length || !/var modelo=muralAmostra\(c\);/.test(h)) { console.log('FALHOU: ficha do Mural'); process.exit(1); }
// Rótulo do rodapé: braço único não é "extensão aberta", e revisão de coortes não é "revisão narrativa".
const trecho = h.slice(h.indexOf('function muralTipoMeta(a,c){'), h.indexOf('\n}\n', h.indexOf('function muralTipoMeta(a,c){')) + 2);
const meta = (c) => new Function('a', 'c', 'var MV_TIPOS_AVISO={},MV_CERTEZA={},MV_TIPOS={ecr:{nome:"Ensaio clínico",nivel:4},revisao:{nome:"Artigo de revisão",nivel:2,sub:"revisão narrativa"}};'
  + 'function muralDisplayType(){return "";}function muralTipoEstudo(a,c){return c.tipo_estudo;}function muralPlain(s){return s;}' + trecho + ';return muralTipoMeta(a,c).rot;')({}, c);
const rot = [[{ tipo_estudo: 'ecr', resultado_tipo: 'extensao', pe: 'Ensaio de braço único · 16 pacientes' }, 'braço único'],
  [{ tipo_estudo: 'ecr', resultado_tipo: 'extensao', pe: 'Extensão aberta · 32 pessoas' }, 'extensão aberta'],
  [{ tipo_estudo: 'revisao', pe: 'Revisão de coortes populacionais' }, 'revisão'], [{ tipo_estudo: 'revisao', pe: 'Revisão narrativa' }, 'revisão narrativa'],
  [{ tipo_estudo: 'revisao', pe: 'Proposta de framework' }, 'revisão narrativa']].filter(([c, e]) => meta(c) !== e);
if (rot.length) { rot.forEach(([c, e]) => console.log('✗', c.pe, '→', meta(c), '| esperado:', e)); process.exit(1); }
console.log('ok: ficha do Mural mostra a amostra (' + casos.length + ' casos)');
