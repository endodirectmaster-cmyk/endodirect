'use strict';
// PODCASTS: LINK DO EPISÓDIO (23/12/2026). Professor: "mandando para o WhatsApp e os outros locais, o interessante seria
// mandar o link do episódio". /podcast/<slug> é a página pública; /#podcast/<slug> abre a tela dentro da plataforma.
// 🧨 Os modos de quebrar isto em silêncio:
//  - a página pública mostrar o áudio ou o caminho do episódio só para assinantes;
//  - o endereço gerado no site (podSlug) não bater com o que o servidor e o banco reconhecem;
//  - a cópia das regras da descrição (lib) ficar diferente da do site;
//  - o título ou a descrição virarem HTML na página pública;
//  - quem já entrou na plataforma ficar preso na página pública.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const RAIZ = path.join(__dirname, '..');
const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const html = ler('index.html');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };
function corpo(nome) {
  const i = html.indexOf('\nfunction ' + nome + '(');
  if (i < 0) { falhas.push('sumiu a função ' + nome); return ''; }
  let d = 0; const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i + 1, k + 1); } }
  return '';
}
const P = require('../lib/publico-podcast');
const site = {}; vm.createContext(site);
vm.runInContext(html.match(/\nvar POD_REF_CAB=[^\n]+\n/)[0] + html.match(/\nvar POD_ABERTURA=[^\n]+\n/)[0]
  + ['podSemAbertura', 'podDescParagrafos', 'podDescPartes', 'podTituloPartes', 'podSlug', 'podLinkEpisodio'].map(corpo).join('\n'), site);

// 1) endereço: site, servidor e banco iguais
const EPS = [
  { title: 'FD 114 - Nova diretriz', at: 1797903904327 }, { title: 'ED 98 - Obesidade', at: 1757028649000 }, { title: 'fd 007 - Zeros', at: 1 },
  { title: 'EndoDirect 50 - Insuficiência', at: 1700000000000 }, { title: 'FD - Falha de tratamento', at: 1791489600000 }, { title: '#01 - Histórias', at: 1600000000000 }, { title: 'FD 12345 - Longo', at: 1600000000001 },
];
const ESPERADO = ['fd-114', 'ed-98', 'fd-7', 'e1700000000000', 'e1791489600000', 'e1600000000000', 'e1600000000001'];
EPS.forEach((e, i) => { const a = site.podSlug(e), b = P.podSlug(e); ok(a === ESPERADO[i] && b === a, '🧨 endereço de "' + e.title + '": site ' + a + ', servidor ' + b); ok(P.SLUG_OK.test(a), 'o servidor aceita ' + a); });
['', '../x', 'fd-114<script>', 'resumo', 'e12'].forEach((s) => ok(!P.SLUG_OK.test(s), 'o servidor recusa "' + s + '"'));
ok(site.podLinkEpisodio(EPS[0]) === 'https://www.endodirect.com.br/podcast/fd-114', 'link completo');
const sql = ler('supabase', 'publico-podcast.sql');
ok(/endodirect_podcasts_visiveis\(g\.payload->'podcasts', false\)/.test(sql) && /revoke all on function public\.endodirect_publico_podcast\(text\) from public, anon, authenticated/.test(sql), '🧨 o banco entrega o episódio pelo filtro do visitante e só à service role');

// 2) descrição: a cópia do servidor igual à do site
['Neste FD abordamos as principais etiologias do hipoaldosteronismo e o tratamento.\nAcesse: endodirect.com.br\nReferencias utilizadas:\nBornstein 2016 • Speiser 2018', 'Capítulos: 00:00 Abertura 00:51 A diretriz  Acesse: x', 'Texto colado.Acesse já.Referências:Davies 2009Sacks 2011', '', 'Neste FD abordamos a cetoacidose.']
  .forEach((d) => ok(JSON.stringify(site.podDescPartes(d)) === JSON.stringify(P.podDescPartes(d)), '🧨 podDescPartes do servidor difere do site em: ' + d.slice(0, 40)));

// 3) página
const B = 'https://www.endodirect.com.br';
const aberto = P.paginaPodcast({ title: 'FD 112 - Hipo <b>x</b>', area: 'Dislipidemia', at: 1796328000000, tipo: 'rss', audio: 'https://anchor.fm/a.mp3', desc: 'Texto <script>alert(1)</script>.\n00:51 A diretriz\n1:02:03 Fim\nReferências:\nBornstein 2016' }, B);
ok(/<audio [^>]*src="https:\/\/anchor\.fm\/a\.mp3"/.test(aberto) && /data-t="51"/.test(aberto) && /data-t="3723"/.test(aberto), 'episódio do feed: player e capítulos que levam ao ponto');
ok(!/<script>alert/.test(aberto) && !/<b>x<\/b>/.test(aberto), '🧨 título e descrição escapados');
ok(/og:title" content="Hipo /.test(aberto) && /og:image" content="https:\/\/www\.endodirect\.com\.br\/img\/podcast\.jpg"/.test(aberto) && /og:url" content="https:\/\/www\.endodirect\.com\.br\/podcast\/fd-112"/.test(aberto) && /Lípides/.test(aberto), 'cartão do WhatsApp: título, imagem e endereço');
ok(/sb-\.\+-auth-token/.test(aberto) && /location\.replace\('\/'\+\(a\?'\?app=ios':''\)\+'#podcast\/fd-112'\)/.test(aberto) && /aqui=1/.test(aberto), '🧨 quem já entrou, ou está no app, vai direto ao episódio na plataforma');
const fechado = P.paginaPodcast({ title: 'FD 114 - Completo', area: 'Diabetes', at: 1797903904327, tipo: 'arquivo', soAssinante: true, path: 'segredo/ep.mp3', bucket: 'assinantes', audio: 'https://x/segredo.mp3', desc: 'Texto.\n00:00 Abertura' }, B);
ok(!/<audio/.test(fechado) && !/segredo|assinantes\//.test(fechado) && !/data-t=/.test(fechado) && /Episódio completo para assinantes/.test(fechado), '🧨 episódio só para assinantes: cadeado, sem áudio nem caminho');
ok(!/R\$|planos/i.test(fechado + aberto), 'sem preço nem plano (a página também abre dentro do app)');
ok(/noindex/.test(P.paginaPodcastAusente(B)), 'endereço que não existe não vai para o Google');
const jpg = fs.statSync(path.join(RAIZ, 'img', 'podcast.jpg')).size; ok(jpg > 5000 && jpg < 300000, 'imagem do link com menos de 300 KB (limite prático do WhatsApp): ' + jpg);

// 4) rotas
const vj = JSON.parse(ler('vercel.json')); ok(vj.rewrites.some((r) => r.source === '/podcast/:slug' && r.destination === '/api/publico?rota=podcast&slug=:slug'), 'rewrite /podcast/<slug>');
ok(/LINK_PAINEIS=\{[^}]*podcast:1/.test(html) && /\^#\(qotd\|[^)]*\|podcast\)/.test(html), '/#podcast/<slug> é um link conhecido');
ok(/if\(l\.p==='podcast'&&l\.arg\)podAbrirLink\(l\.arg,false\)/.test(corpo('abrirPainelDoLink')) && /podAbrirLink\(l\.arg,true\)/.test(corpo('abrirLinkNoPainelDoProfessor')), 'o link abre a tela no painel do aluno e no do professor');
ok(/'\?aqui=1'/.test(corpo('abrirPainelDoLink')), 'sem acesso aos Podcasts, volta à página pública (sem ficar em círculo)');
const L = { origin: B, href: B + '/?app=ios' }; const ap = { URL, String, location: L }; vm.createContext(ap); vm.runInContext(corpo('pushNativoAbrir'), ap); vm.runInContext("pushNativoAbrir('" + B + "/podcast/FD-114')", ap);
ok(L.href === B + '/?app=ios#podcast/fd-114', '🧨 no app do iPhone, o link abre o episódio sem sair da plataforma: ' + L.href);

// 5) handler
(async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'teste'; let pedido = null;
  const antes = global.fetch; global.fetch = async (u, o) => { pedido = [u, JSON.parse(o.body)]; return { ok: true, json: async () => (pedido[1].p_slug === 'fd-112' ? { title: 'FD 112 - Ok', at: 1 } : null) }; };
  const h = require('../api/publico');
  const chama = async (url) => { const r = { statusCode: 0, h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.b = String(b); } }; await h({ url, method: 'GET', headers: {} }, r); return r; };
  const a = await chama('/api/publico?rota=podcast&slug=FD-112'); ok(a.statusCode === 200 && /Ok<\/h1>/.test(a.b) && /endodirect_publico_podcast$/.test(pedido[0]), 'rota devolve a página do episódio');
  ok((await chama('/api/publico?rota=podcast&slug=fd-999')).statusCode === 404, 'episódio inexistente: 404');
  pedido = null; ok((await chama('/api/publico?rota=podcast&slug=%27%3Bx')).statusCode === 404 && pedido === null, 'endereço malformado nem chega ao banco');
  global.fetch = antes;
  if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
  console.log('OK: link do episódio de podcast'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
