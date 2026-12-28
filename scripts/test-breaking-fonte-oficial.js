// Breaking News publicada à mão com link de imprensa: o painel avisa antes de publicar (28/12/2026).
// O robô já barrava imprensa (fonteOficial, lib/news.js); o painel não olhava o link, e dois avisos saíram com a VEJA e a Âncora1.
// É alerta, não trava: quem publica pode seguir.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const news = require('../lib/news.js');
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) return '';
  let d = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') d++; else if (html[j] === '}') { d--; if (!d) return html.slice(i, j + 1); }
  }
  return '';
}
const lista = (html.match(/\nvar AVISO_HOSTS_OFICIAIS=\[[\s\S]*?\];/) || [''])[0];
const fonte = ['ehBreaking', 'avisoLinkHost', 'avisoLinkOficial', 'breakingFonteOk'].map(corpo);
ok(lista && fonte.every(Boolean), 'faltam as funções do alerta no index.html');
if (!bad) {
  const f = new Function('confirm', lista + fonte.join('\n') + '; return {of:avisoLinkOficial,ok:breakingFonteOk,hosts:AVISO_HOSTS_OFICIAIS};');
  let perguntas = [], resposta = false;
  const m = f((t) => { perguntas.push(t); return resposta; });
  ['https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2026/x', 'https://www.in.gov.br/web/dou/-/resolucao', 'https://www.fda.gov/news-events/x', 'https://investor.lilly.com/x',
    'https://www.novonordisk.com.br/x', 'www.fda.gov/x', 'https://www.novartis.com/news/x'].forEach((u) => ok(m.of(u), 'deveria ser oficial: ' + u));
  ['https://ancora1.com/noticias/x', 'https://veja.abril.com.br/saude/x', 'https://news.google.com/rss/articles/x', 'https://naogov.br.spam.com/x', 'https://fda.gov.exemplo.com/x', 'https://minhalilly.com/x', 'ver site', '']
    .forEach((u) => ok(!m.of(u), 'não é oficial: ' + u));
  // Toda empresa que o robô aceita também passa aqui, senão o painel alertaria sobre o próprio robô.
  ok(['https://www.astrazeneca.com/x', 'https://www.boehringer-ingelheim.com/x', 'https://www.sanofi.com.br/x', 'https://www.novonordisk.us/x', 'https://portal.anvisa.gov.br/x'].every((u) => news.fonteOficial({ link: u, title: 'Anvisa' }) && m.of(u)), 'lista do painel menor que a do robô');
  const bn = (link) => ({ tipo: 'Breaking News', titulo: 't', link });
  ok(m.ok(bn('https://ancora1.com/x')) === false && perguntas.length === 1 && /ancora1\.com/.test(perguntas[0]) && /Publicar assim mesmo\?$/.test(perguntas[0]), 'aviso novo com imprensa: pergunta e respeita o cancelar: ' + perguntas[0]);
  resposta = true; ok(m.ok(bn('https://ancora1.com/x')) === true, 'quem confirma publica');
  perguntas = [];
  ok(m.ok(bn('https://www.fda.gov/x')) && m.ok(bn('')) && m.ok({ tipo: 'Comunicado', link: 'https://ancora1.com/x' }) && !perguntas.length, 'link oficial, sem link ou outro tipo: não pergunta');
  ok(m.ok(bn('https://ancora1.com/x'), bn('https://ancora1.com/x')) && !perguntas.length, 'edição que não mexe no link: não pergunta de novo');
  m.ok(bn('https://ancora1.com/x'), bn('https://www.fda.gov/x')); m.ok(bn('https://ancora1.com/x'), { tipo: 'Comunicado', link: 'https://ancora1.com/x' });
  ok(perguntas.length === 2 && perguntas.every((p) => /Salvar assim mesmo\?$/.test(p)), 'edição que troca o link ou vira Breaking News: pergunta');
  ok(m.ok({ breaking: true, tipo: 'Breaking News', link: 'https://news.google.com/rss/articles/x' }, { breaking: true, tipo: 'Breaking News', link: 'https://news.google.com/rss/articles/x' }) && perguntas.length === 2, 'card do robô editado sem trocar o link: não pergunta');
}
// Os dois lugares que gravam aviso perguntam ANTES de mudar qualquer coisa.
const novo = html.slice(html.lastIndexOf("var old=document.getElementById('btn-adm-addav');"));
const iP = novo.indexOf('breakingFonteOk('), iG = novo.search(/admAvisos\.push\(dados\)|admAvisos\[admMuralEdit\]=updatedAv/);
ok(iP > 0 && iG > 0 && iP < iG, 'formulário "Novo aviso": o alerta tem de vir antes de publicar');
const card = html.slice(html.indexOf("var miSave=document.getElementById('btn-mural-inline-save');"));
const cP = card.indexOf('breakingFonteOk('), cG = card.indexOf('radarHidden.push(_origKey)');
ok(cP > 0 && cG > 0 && cP < cG, 'editor do card: o alerta tem de vir antes de gravar');
if (bad) { console.log('\n' + bad + ' falha(s) no alerta de fonte da Breaking News'); process.exit(1); }
console.log('Breaking News: o painel avisa quando o link não é de fonte oficial: ok');
