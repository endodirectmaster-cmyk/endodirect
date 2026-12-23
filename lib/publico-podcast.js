// Endodirect — Página pública de um episódio de podcast: /podcast/<slug> (23/12/2026).
//
// Professor, depois de compartilhar no WhatsApp e receber só a foto: "mandando para o WhatsApp e os outros locais, o
// interessante seria mandar o link do episódio". Esta é a página do link: capa, título, descrição, capítulos e o player.
//
// ⚠️ NÃO ABRE NADA NOVO. O episódio vem da RPC `endodirect_publico_podcast`, que passa por
// `endodirect_podcasts_visiveis(..., false)`, o mesmo filtro do visitante anônimo: os episódios do feed tocam para
// qualquer pessoa; o episódio completo (tipo "arquivo") chega sem o caminho do áudio e aparece com cadeado.
//
// Quem já entrou na plataforma neste navegador, ou está no app, vai direto ao episódio lá dentro (/#podcast/<slug>).
const { esc, publicBase } = require('./publico');

// ⚠️ CÓPIA das funções de mesmo nome no index.html (podDescPartes e as que ela usa, podTituloPartes, podSlug). O teste
// scripts/test-podcast-link.js compara as duas saídas: mudou lá, muda aqui.
const POD_REF_CAB = /^(?:principais\s+)?refer[eê]ncias(?:\s+(?:usadas|utilizadas|bibliogr[aá]ficas))?\s*:?\s*(.*)$/i;
const POD_ABERTURA = /^\s*(?:n[eo]ste\s+(?:epis[óo]dio|fd|podcast)|no\s+fd)(?:\s+de\s+hoje)?\s*[,:;–—-]?\s*(?:n[óo]s\s+)?(?:abordamos|falamos|discutimos|conversamos|comentamos|tratamos|revisamos|apresentamos|explicamos|trazemos|vamos\s+falar)\s+(?:sobre\s+|acerca\s+d[ao]s?\s+)?/i;
function podSemAbertura(t) {
  const x = String(t || ''), y = x.replace(POD_ABERTURA, '').trim();
  if (!y || y === x || y.length < 20) return x;
  return y.charAt(0).toUpperCase() + y.slice(1);
}
function podDescParagrafos(t) {
  t = String(t || '').replace(/\r/g, '').trim();
  if (!t) return [];
  if (t.indexOf('\n') < 0 && /(?:cap[ií]tulos|minutagem)\s*:/i.test(t)) {
    t = t.replace(/\s{2,}/g, '\n').replace(/\s+(?=(?:Acesse|Siga)\s*:)/g, '\n')
      .replace(/\s*((?:Cap[ií]tulos|Minutagem)\s*:)\s*/gi, '\n$1\n')
      .replace(/\s+(?=(?:\d{1,2}:)?\d{1,2}:\d{2}\s+\S)/g, '\n');
  }
  if (t.indexOf('\n') < 0) {
    t = t.replace(/([a-zà-ú0-9)])\.(?=[A-ZÀ-Ú])/g, '$1.\n')
      .replace(/(\S)(Refer[eê]ncias\s*:)/gi, '$1\n$2')
      .replace(/(Refer[eê]ncias\s*:)\s*/gi, '$1\n')
      .replace(/((?:19|20)\d\d)(?=[A-ZÀ-Ú][a-zà-ú])/g, '$1\n');
  }
  return t.split(/\n+/).map((x) => x.trim()).filter(Boolean);
}
function podDescPartes(t) {
  const ls = podDescParagrafos(t).map((x, i) => (i === 0 ? podSemAbertura(x) : x)), texto = [], links = [], refs = [];
  const k = ls.findIndex((x) => POD_REF_CAB.test(x));
  (k < 0 ? ls : ls.slice(0, k)).forEach((x) => { (/^(?:acesse|siga)\b/i.test(x) ? links : texto).push(x); });
  if (k >= 0) {
    [(ls[k].match(POD_REF_CAB) || [])[1] || ''].concat(ls.slice(k + 1)).forEach((x) => {
      String(x).split(/\s+[•·▪]\s+/).forEach((r) => {
        r = r.replace(/^\s*(?:[•·▪*-]|\d+[.)])\s*/, '').trim();
        if (r) refs.push(r);
      });
    });
  }
  return { texto, links, refs };
}
function podTituloPartes(t) {
  const s = String(t || ''), m = s.match(/^\s*(FD\s*\d+)\s*[-–—:.]\s*(\S[\s\S]*)$/i);
  return m ? { num: m[1].replace(/\s+/, ' ').toUpperCase(), tit: m[2] } : { num: '', tit: s };
}
// Endereço do episódio: "fd-114" ou "ed-98" pelo número da série; sem número, "e" + a data de publicação em ms.
function podSlug(p) {
  const m = String((p && p.title) || '').match(/^\s*(FD|ED)\s*0*(\d{1,4})\b/i);
  return m ? m[1].toLowerCase() + '-' + m[2] : (p && +p.at ? 'e' + (+p.at) : '');
}
const SLUG_OK = /^(?:(?:fd|ed)-\d{1,4}|e\d{10,15})$/;

const RE_CAP = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+)$/;
function tempo(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x;
}
function cortar(t, n) { return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + '…'; }
const ROTULOS = { Dislipidemia: 'Lípides', 'Endocrinologia Esportiva': 'Endocrinologia do esporte' };

const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;background:linear-gradient(180deg,#24498f 0,#0e1c3c 24rem,#0b1325 40rem) #0b1325;color:#e8edf7;font:16px/1.65 Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif}
a{color:#9dbcff}.w{max-width:1000px;margin:0 auto;padding:0 20px 56px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 0 22px}
.top a{color:#fff;font-weight:700;letter-spacing:.03em;text-decoration:none;font-size:17px}.top i{font-style:normal;color:#e5cf6f}
.top span{font-size:14px;color:#c3d0ea}
.g{display:grid;gap:22px}
.capa{width:min(100%,17rem);aspect-ratio:1;margin:0 auto;border-radius:18px;background:#0f2350;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;box-shadow:0 22px 50px -18px rgba(0,0,0,.7)}
.capa img{width:30%;height:auto;display:block}.capa b{font-size:27px;letter-spacing:.035em;line-height:1;font-weight:700;color:#fff}.capa i{font-style:normal;color:#e5cf6f}
.meta{margin:0;font-size:14px;color:#c3d0ea}.meta b{color:#e5cf6f}
h1{margin:6px 0 0;font-size:clamp(23px,1.1rem + 1.7vw,32px);line-height:1.22;font-weight:800;letter-spacing:-.012em;color:#fff;text-wrap:balance}
h2{margin:30px 0 8px;font-size:17px;color:#fff}
audio{width:100%;margin-top:18px;display:block;color-scheme:dark}
.lk{display:flex;align-items:center;gap:12px;margin-top:18px;padding:14px 16px;border:1px solid #3a4c78;border-radius:16px;background:rgba(255,255,255,.05);font-weight:600}
.lk svg{flex:none;width:22px;height:22px;color:#e5cf6f}
.cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;margin-top:16px;padding:10px 24px;border-radius:999px;background:#3b6fd4;color:#fff;font-weight:600;text-decoration:none}
.cta:focus-visible,.caps button:focus-visible,a:focus-visible{outline:2px solid #9dbcff;outline-offset:3px}
.nota{margin:10px 0 0;font-size:14px;color:#aebbd6}
.d p{margin:0 0 10px;color:#ccd6ea;text-align:justify;text-align-last:left}
.caps{list-style:none;margin:0;padding:0}.caps li{border-top:1px solid #26355a}.caps li:last-child{border-bottom:1px solid #26355a}
.caps li>*{width:100%;min-height:44px;display:grid;grid-template-columns:58px minmax(0,1fr);align-items:center;padding:8px 4px;border:0;background:none;color:#e8edf7;font:500 15px/1.35 inherit;font-family:inherit;text-align:left}
.caps button{cursor:pointer}.caps span{color:#9dbcff;font-weight:700;font-variant-numeric:tabular-nums}.caps b{font-weight:500}
.refs{margin:0;padding-left:20px;font-size:14px;color:#aebbd6}.refs li{margin-bottom:6px;overflow-wrap:anywhere}
footer{margin-top:40px;font-size:13px;color:#8fa0c4}
@media(min-width:860px){.g{grid-template-columns:18rem minmax(0,1fr);gap:44px;align-items:start}.capa{width:100%;position:sticky;top:24px}}`;

function documento({ titulo, desc, url, base, corpo, cabeca, indexar }) {
  return `<!doctype html><html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${cabeca || ''}<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
${indexar ? '<link rel="canonical" href="' + esc(url) + '">' : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="article">
<meta property="og:site_name" content="Endodirect">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(base)}/img/podcast.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#24498f">
<link rel="icon" type="image/png" href="/icons/icon-192.png">
<style>${CSS}</style>
</head><body><div class="w"><header class="top"><a href="/">ENDO<i>DIRECT</i></a><span>Podcast</span></header>${corpo}
<footer>Conteúdo educacional para médicos. Não substitui o julgamento clínico. <a href="/privacidade">Privacidade</a> · <a href="/termos">Termos</a></footer></div></body></html>`;
}
const CAPA = '<div class="capa" aria-hidden="true"><img src="/Icone%20-%20MD.png" alt=""><b>ENDO<i>DIRECT</i></b></div>';
const CADEADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function paginaPodcast(item, base) {
  const b = base || publicBase(), slug = podSlug(item), url = b + '/podcast/' + slug;
  const tp = podTituloPartes(item.title), pt = podDescPartes(item.desc), area = item.area ? (ROTULOS[item.area] || item.area) : '';
  const caps = [], texto = [];
  pt.texto.forEach((x) => {
    const m = x.match(RE_CAP);
    if (m) caps.push({ t: (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]), titulo: m[4] });
    else if (!/^(?:cap[ií]tulos|minutagem)\s*:?$/i.test(x)) texto.push(x);
  });
  // Só o áudio aberto (feed) toca aqui; `soAssinante` vem do filtro do banco e nunca traz endereço.
  const audio = !item.soAssinante && !item.path && /^https:\/\/\S+$/.test(String(item.audio || '')) ? String(item.audio) : '';
  const data = +item.at ? new Date(+item.at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '';
  const meta = [area, data].filter(Boolean).map(esc).join(' · ');
  const dentro = '/#podcast/' + slug;
  const cabeca = `<script>(function(){try{if(/[?&]aqui=1/.test(location.search))return;var a=/EndodirectApp/.test(navigator.userAgent||'')||/[?&]app=ios\\b/.test(location.search),l=false;for(var i=0;i<localStorage.length;i++)if(/^sb-.+-auth-token$/.test(localStorage.key(i)||''))l=true;if(a||l)location.replace('/'+(a?'?app=ios':'')+'#podcast/${slug}');}catch(e){}})();</script>\n`;
  const corpo = `<main class="g">${CAPA}<div>
<p class="meta">${tp.num ? '<b>' + esc(tp.num) + '</b>' + (meta ? ' · ' : '') : ''}${meta}</p>
<h1>${esc(tp.tit)}</h1>
${audio ? '<audio id="a" controls preload="metadata" src="' + esc(audio) + '"></audio><a class="cta" href="' + dentro + '">Abrir na plataforma</a><p class="nota">Na plataforma do Endodirect: todos os episódios, resumos, aulas e questões comentadas.</p>'
    : '<div class="lk">' + CADEADO + '<span>Episódio completo para assinantes do Endodirect</span></div><a class="cta" href="' + dentro + '">Ouvir na plataforma</a>'}
${texto.length ? '<h2>Sobre o episódio</h2><div class="d">' + texto.map((x) => '<p>' + esc(x) + '</p>').join('') + '</div>' : ''}
${caps.length ? '<h2>Capítulos</h2><ol class="caps">' + caps.map((c) => {
    const i = '<span>' + tempo(c.t) + '</span><b>' + esc(c.titulo) + '</b>';
    return '<li>' + (audio ? '<button type="button" data-t="' + c.t + '">' + i + '</button>' : '<div>' + i + '</div>') + '</li>';
  }).join('') + '</ol>' : ''}
${pt.refs.length ? '<h2>Referências</h2><ol class="refs">' + pt.refs.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ol>' : ''}
</div></main>${audio && caps.length ? '<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-t]"),a=document.getElementById("a");if(!b||!a)return;var t=+b.getAttribute("data-t");if(a.readyState>0)a.currentTime=t;else a.addEventListener("loadedmetadata",function(){a.currentTime=t;},{once:true});a.play();});</script>' : ''}`;
  const desc = cortar([tp.num ? 'Podcast ' + tp.num : 'Podcast', area].filter(Boolean).join(' · ') + '. ' + (texto[0] || ''), 190).trim();
  return documento({ titulo: tp.tit, desc, url, base: b, corpo, cabeca, indexar: true });
}
function paginaPodcastAusente(base) {
  const b = base || publicBase();
  return documento({ titulo: 'Episódio não encontrado', desc: 'Este episódio não está disponível.', url: b + '/', base: b, indexar: false,
    corpo: '<main class="g">' + CAPA + '<div><h1>Este episódio não está disponível</h1><p class="nota">O endereço pode ter mudado.</p><a class="cta" href="/">Abrir o Endodirect</a></div></main>' });
}
module.exports = { paginaPodcast, paginaPodcastAusente, podSlug, podDescPartes, podTituloPartes, SLUG_OK };
