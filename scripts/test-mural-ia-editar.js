// Mural: gerar o texto com IA também ao EDITAR um card (30/11/2026). Professor, editando um comunicado do radar:
// "Quando cliquei para editar, não apareceu a opção de jogar o link da url e gerar texto por IA".
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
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
const ed = corpo('muralInlineEditHTML');
ok(/id="mural-inline-aiurl"/.test(ed) && /id="mural-inline-aigen"/.test(ed) && /id="mural-inline-aifile"/.test(ed), '🧨 o editor do card do mural perdeu o "Gerar texto com IA" (URL ou arquivo)');
ok(/muralLinkGoogleNews\(\(a&&a\.link\)\|\|''\)\?'':link/.test(ed), 'o link do Google Notícias não vem preenchido no campo da IA (a página só redireciona)');
const g = new Function(corpo('muralLinkGoogleNews') + '; return muralLinkGoogleNews;')();
ok(g('https://news.google.com/rss/articles/CBMi...') === true && g('https://www.gov.br/anvisa/noticia') === false && g('') === false, 'reconhece o link do Google Notícias');
// O clique: mesmo pedido do "Novo aviso", texto no corpo do editor, guarda contra o link do Google Notícias.
const i = html.indexOf("var miGen=document.getElementById('mural-inline-aigen');");
const h = i > 0 ? html.slice(i, i + 4000) : '';
ok(h && /aiRequest\(\{system:sys,prompt:usr,url:aiurl,maxTokens:1200\}\)/.test(h) && /aiFromFile\(f,sys,usr,1200\)/.test(h), 'gera pelo link (lido no servidor) ou pelo arquivo anexado');
ok(/mBody\.innerHTML=mdToHtml\(String\(d\.texto\)\)/.test(h), 'o texto gerado vai para o corpo do editor (o professor revisa e salva)');
ok(/muralLinkGoogleNews\(aiurl\)/.test(h), 'avisa quando o link colado é do Google Notícias');
ok(!/btn-mural-inline-save'\)\.click|\.click\(\)/.test(h.replace("miGen.addEventListener('click'", '').replace('miFile.click()', '')), 'não salva sozinho: só preenche');
if (bad) { console.log('\n' + bad + ' falha(s) na IA ao editar o mural'); process.exit(1); }
console.log('mural: gerar texto com IA também ao editar: ok');
