// HLS nativo só na Apple (30/11/2026). O Chrome passou a responder "maybe" para .m3u8 e o
// código mandava a aula para o player nativo dele, que não abre as aulas da EndoTEEM
// (DEMUXER_ERROR_COULD_NOT_PARSE) e falhou numa aula da EMC. Fora da Apple, hls.js.
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } };
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); } }
  return '';
}
const f = corpo('hlsNativo');
ok(f, 'hlsNativo sumiu');
function roda(vendor, ua, temHls, nativo, ultimo) {
  const navigator = { vendor, userAgent: ua };
  const window = { Hls: temHls ? { isSupported: () => true } : undefined };
  const v = { canPlayType: () => (nativo ? 'maybe' : '') };
  return new Function('navigator', 'window', 'v', 'ultimo', f + '; return hlsNativo(v, ultimo);')(navigator, window, v, ultimo);
}
const CHROME = ['Google Inc.', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/153.0 Safari/537.36'];
const SAFARI = ['Apple Computer, Inc.', 'Mozilla/5.0 (Macintosh) Version/19.0 Safari/605.1.15'];
const IPHONE_APP = ['Apple Computer, Inc.', 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15'];
ok(roda(...CHROME, true, true, false) === false, '🧨 Chrome com "maybe" e hls.js carregado tem de ir pelo hls.js, não pelo nativo');
ok(roda(...CHROME, true, true, true) === false, 'Chrome com hls.js: nunca nativo, nem na última tentativa');
ok(roda(...CHROME, false, true, false) === false, 'Chrome sem hls.js ainda: espera o hls.js antes de cair no nativo');
ok(roda(...CHROME, false, true, true) === true, 'Chrome sem hls.js depois da espera: o nativo é a última saída');
ok(roda(...SAFARI, true, true, false) === true, 'Safari toca nativo');
ok(roda(...IPHONE_APP, true, true, false) === true, 'iPhone (app) toca nativo');
ok(roda('', 'Firefox', true, false, true) === false, 'sem suporte nativo nunca é nativo');
for (const fn of ['montarAulaHls', 'montarVideosHls', 'videoRecarregar', 'aoVivoMontarHls', 'initProfVideos']) {
  const c = corpo(fn);
  ok(c && /hlsNativo\(v,/.test(c), fn + ' tem de decidir pelo hlsNativo');
  ok(c && !/canPlayType\('application\/vnd\.apple\.mpegurl'\)/.test(c), '🧨 ' + fn + ' voltou a perguntar canPlayType direto (o Chrome diz "maybe")');
}
if (bad) { console.log('\n' + bad + ' falha(s) no HLS nativo'); process.exit(1); }
console.log('hls nativo só na Apple: ok');
