'use strict';
// TITO, O ASSISTENTE DO CANTO DA TELA (12/2026): o que ele entende, sem IA, e o que passa ao Chat IA.
// 🧨 Os modos de quebrar isto em silêncio: palavra clínica ("escura", "crítico", "problema", "renovascular") cair numa resposta sobre
// o aplicativo; pergunta clínica ficar sem o caminho do Chat IA; o Chat IA sumir para quem escondeu o mascote; a conversa de uma conta
// aparecer para outra no mesmo aparelho.
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const falhas = []; const ok = (c, m) => { if (!c) falhas.push(m); };
const ini = h.indexOf('// ── ASSISTENTE VIRTUAL (12/2026) ──'), js = h.slice(ini, h.indexOf('// ── CURSOS (aluno) ──', ini));
ok(ini > 0 && js.length > 5000, 'bloco do assistente no index.html');
const feito = [];
const cap = (sub, tema, priv, videos) => ({ sub, tema, privado: priv, videos: videos || [] });
const D = [cap('Adrenal', 'Hiperaldosteronismo Primário', true, [{ titulo: 'Rastreio do hiperaldosteronismo primário', src: 'v1', dur: 673 }]), cap('Adrenal', 'Síndrome de Cushing', true), cap('Adrenal', 'Insuficiência Adrenal e Crise Adrenal', true),
  cap('Tireoide', 'Doença de Graves (Hipertireoidismo)', true), cap('Tireoide', 'Tireoide e gestação', false), cap('Diabetes', 'Diabetes Tipo 1 e LADA', true), cap('Adrenal', 'Hiperaldosteronismo primário', false)];
const amb = {
  document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, body: { classList: { toggle() {}, contains: () => false } } }, window: { addEventListener() {} }, setTimeout: (f) => f(),
  estNorm: (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), esc: (s) => String(s), currentTheme: () => 'light', setTheme: (t) => feito.push('tema ' + t), goPanel: (p) => feito.push('painel ' + p), lsGet: () => null, lsSet() {}, notify() {}, usoRegistrar() {},
  rotuloSubesp: (s) => s, dirVideoDur: (d) => String(d), aulaCaps: (v) => v.caps || [], diretrizes: D, dirIsRascunho: () => false, dirTipoOf: () => 'capitulo', dirTemaOf: (d) => d.tema, estSubDe: (d) => d.sub, buscaAbre: (r) => feito.push('abre ' + r.tema),
  vidsColetar: () => ({ itens: D.filter((d) => d.videos.length).map((d) => ({ v: d.videos[0], sub: d.sub, tema: d.tema })) }), vidsBusca: '', vidsArea: '', vidsAberto: '', vidsAbrirEm: 0, renderVids: () => feito.push('video'),
  admCursos: [{ curso: 'endo_essencial', title: 'Insulinoterapia no DM2 e DM1', at: 1 }, { curso: 'x', title: 'Aula trancada de Cushing', at: 2, tranca: 1 }], cursoVisivel: () => true, aulaLiberada: (c) => !c.tranca, cursoNomeBySlug: () => 'Endocrinologia Essencial',
  podcasts: [{ title: 'FD 88 - Novo guideline Tireoide e Gestação ATA 2026', area: 'Tireoide' }], podTituloPartes: (t) => ({ tit: t.replace(/^FD \d+ - /, '') }), podSlug: () => 'fd-88', podAbrirLink: (s) => feito.push('podcast ' + s),
  CALCS: [{ id: 'frax', name: 'FRAX', desc: 'risco de fratura', area: 'Osteometabolismo' }], openCalc: (i) => feito.push('calc ' + i), currentUser: { id: 'a', role: 'aluno' }, openFeedback() {},
};
const nomes = Object.keys(amb);
const R = new Function(...nomes, js + '\n;return {r:ajResponde,estado:function(){return ajConversa;},põe:function(){ajConversa.push({eu:"x"});},sync:function(u){currentUser=u;ajSync("chat");}};')(...nomes.map((n) => amb[n]));
const rot = (x) => (x.b || []).map((b) => b[0]).join(' | '), cards = (x) => (x.c || []).concat(x.c2 || []).map((c) => c.k + ': ' + c.ti);
const tem = (q, re, m) => { const x = R.r(q); ok(re.test(x.r + ' || ' + rot(x) + ' || ' + cards(x).join(' ; ')), '🧨 "' + q + '": ' + m + ' (veio: ' + (x.r + ' || ' + rot(x) + ' || ' + cards(x).join(' ; ')).slice(0, 160) + ')'); return x; };
// O pedido do professor, palavra por palavra.
const a = tem('Quero aula de hiperaldosteronismo primário', /Videoaula: Rastreio do hiperaldosteronismo primário/, 'a videoaula vem primeiro');
ok(/^Videoaula/.test(cards(a)[0]) && cards(a).some((c) => /^Capítulo/.test(c)), 'aula primeiro, capítulo do mesmo tema junto'); a.c[0].f(); ok(feito.includes('painel vids') && feito.includes('video'), 'o cartão abre a videoaula');
const t = tem('Onde eu posso escurecer a tela?', /Perfil, item Aparência.*Escurecer a tela/, 'explica o caminho e oferece o botão'); t.b[0][1](); ok(feito.includes('tema dark'), 'o botão escurece a tela');
// Aplicativo.
tem('trocar de celular', /2 aparelhos/, 'aparelhos'); tem('como cancelo minha assinatura?', /Assinatura e conta/, 'assinatura'); tem('meu pagamento não passou', /Falar com o suporte/, 'pagamento'); tem('o vídeo não abre', /Suporte/, 'defeito vai ao suporte');
tem('esqueci a senha', /Esqueci minha senha/, 'senha'); tem('quais questões eu errei?', /Caderno de erros/, 'erros'); tem('letra pequena demais', /tamanho do texto/, 'tamanho do texto'); tem('simulado de diabetes', /Abrir o Simulado/, 'simulado');
// Conteúdo.
tem('HAP', /Hiperaldosteronismo/, 'sigla'); tem('tem calculadora de FRAX?', /Calculadora: FRAX/, 'calculadora'); tem('podcast sobre tireoide na gestação', /Podcast: Novo guideline/, 'podcast'); tem('insulina no DM1', /Insulinoterapia no DM2 e DM1/, 'DM1 no título');
tem('aula de graves', /Ainda não há videoaula.*Capítulo: Doença de Graves/, 'sem aula, diz e oferece o capítulo'); ok(!cards(R.r('aula de cushing')).some((c) => /trancada/.test(c)), '🧨 aula trancada para o aluno não é oferecida');
// Clínica: sempre com o Chat IA, nunca com resposta sobre o aplicativo.
['qual a dose de levotiroxina na gestação?', 'quando mudar o corticoide na insuficiência adrenal?', 'posso usar tirzepatida na gestação?', 'pele escura na axila', 'paciente crítico com tireotoxicose', 'hipertensão renovascular', 'problema de tireoide', 'aparelho justaglomerular'].forEach((q) => { const x = tem(q, /Perguntar ao Chat IA|Capítulo:/, 'segue para o Chat IA ou para o conteúdo'); ok(!/Aparência|Suporte responde|Assinatura e conta ficam|professor/.test(x.r), '🧨 "' + q + '" é clínica e não vira ajuda do aplicativo'); });
tem('asdf qwer', /Chat IA.*suporte/i, 'não entendeu: Chat IA, busca e suporte'); tem('muito obrigado', /Por nada/, 'agradecimento');
// Conta trocada no mesmo aparelho.
R.sync({ id: 'a', role: 'aluno' }); R['põe'](); R.sync({ id: 'b', role: 'aluno' }); ok(R.estado().length === 0, '🧨 outra conta não vê a conversa anterior');
// Ligações no app.
ok(/try\{ajSync\(menuAlvo\);\}catch/.test(h) && /ajDesligado\(\)/.test(js) && /body\.aj-existe \.sb-chat,body\.aj-existe \.tb-chat\{display:none!important\}/.test(h), '🧨 os botões do Chat IA só somem quando o mascote existe');
ok(/id="aj-chat">Abrir o Chat IA completo/.test(js) && /id="aj-liga"/.test(js), 'Chat IA completo a um toque; ligar e esconder no Perfil');
ok(!/fetch\(|callAI|aiRequest/.test(js), '🧨 o assistente não chama a IA (sem custo)');
if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('OK: Tito acha aula, tema e tela; pergunta clínica vai ao Chat IA');
