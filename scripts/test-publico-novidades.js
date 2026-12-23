'use strict';
// MENSAGEM DO DIA PARA O WHATSAPP: /novidades (23/12/2026). O assistente do professor (Muse) lê e manda a ele o texto pronto.
// 🧨 Os modos de quebrar isto em silêncio:
//  - o gabarito ou o comentário da Questão do Dia saírem na página pública;
//  - aviso com destinatário escolhido, ou aviso que o professor não marcou, sair na mensagem;
//  - a mesma novidade sair em dois dias, ou nenhuma, porque a janela muda com a hora da leitura;
//  - a borda da Vercel servir a mensagem de ontem.
const fs = require('fs'), path = require('path');
const N = require('../lib/publico-novidades');
const ler = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const falhas = []; const ok = (c, m) => { if (!c) falhas.push(m); };
const H = 3600000, B = 'https://www.endodirect.com.br', dia = (d, h, m) => Date.UTC(2026, 11, d, h + 3, m || 0);

// 1) janela fixa das 8h às 8h, igual a qualquer hora do dia
const j1 = N.janela(dia(23, 8, 5)), j2 = N.janela(dia(23, 23, 50)), j0 = N.janela(dia(23, 7, 59));
ok(j1.ini === dia(22, 8) && j1.fim === dia(23, 8) && j2.ini === j1.ini && j2.fim === j1.fim, '🧨 a mensagem do dia é a mesma das 8h à meia-noite');
ok(j0.fim === dia(22, 8), 'antes das 8h, vale a edição de ontem'); ok(N.janela(dia(24, 0, 30)).fim === j1.fim, 'de madrugada, vale a edição da véspera');

// 2) mensagem
const q = { id: 'ig-1', sub: 'Dislipidemia', at: dia(23, 7, 31), stem: 'Mulher de 36 anos com *LDL* alto.', options: { B: 'Dois', A: 'Um' }, answer: 'B', explanation: 'SEGREDO' };
const dados = { qotd: q, mural: [
  { breaking: true, titulo: 'FDA aprova X', texto: '🏷️ Tipo: Aprovação\n📝 Resumo: A FDA aprovou o X. Segunda frase.\n🔗 Fonte: FDA (http://www.fda.gov/x)', fonte: 'FDA', link: 'http://www.fda.gov/x', at: dia(22, 21) },
  { breaking: false, titulo: 'Velho', texto: 'x', at: dia(22, 7) }, { breaking: false, titulo: 'De amanhã', texto: 'x', at: dia(23, 9) }],
videos: [{ titulo: 'Aula <b>nova</b>', sub: 'Tireoide', at: dia(22, 16) }], podcasts: [{ title: 'FD 114 - Nova diretriz', at: dia(22, 22) }], aulas: [], avisos: [{ titulo: 'Prova', texto: 'Edital publicado.', link: 'https://x.org/e', at: dia(22, 12) }] };
const n = N.montarNovidades(dados, dia(23, 8, 5), B), m = n.mensagem;
ok(/^\*Endodirect · 23\/12\/2026\*/.test(m) && n.itens === 5, 'data da edição e cinco itens: ' + n.itens);
ok(/\*Questão do Dia\*\n\nMulher de 36 anos com LDL alto\.\n\nA\) Um\nB\) Dois\n\nResponda e veja o comentário: https:\/\/www\.endodirect\.com\.br\/#qotd\/ig-1/.test(m), 'questão com alternativas em ordem e link');
ok(!/SEGREDO|gabarito|answer/i.test(m) && !/SEGREDO/.test(N.paginaNovidades(n)), '🧨 sem gabarito nem comentário');
ok(/\*Breaking News\*\nFDA aprova X\nA FDA aprovou o X\. Segunda frase\.\nFonte \(FDA\): http:\/\/www\.fda\.gov\/x/.test(m), 'Breaking News com resumo e fonte');
ok(!/Velho|De amanhã/.test(m), '🧨 fora da janela não entra'); ok(/De amanhã/.test(N.montarNovidades(dados, dia(24, 8, 5), B).mensagem) && !/FDA aprova X/.test(N.montarNovidades(dados, dia(24, 8, 5), B).mensagem), '🧨 cada novidade sai em um dia só');
ok(/\/podcast\/fd-114/.test(m) && /\*Aviso\*\nProva\nEdital publicado\.\nhttps:\/\/x\.org\/e/.test(m), 'podcast com link próprio e aviso marcado');
ok(!/<b>nova/.test(N.paginaNovidades(n)), '🧨 HTML escapado na página');
const vazio = N.montarNovidades({ qotd: Object.assign({}, q, { at: dia(21, 7, 31) }) }, dia(23, 8, 5), B);
ok(vazio.itens === 0 && /Sem novidades hoje/.test(N.paginaNovidades(vazio)), 'questão antiga não se repete; dia sem novidade diz isso'); ok(/noindex/.test(N.paginaNovidades(vazio)), 'fora do Google');

// 2b) JSON no formato que o Muse especificou
const cru = Object.assign({}, dados, { qotd: Object.assign({ resposta: 'B' }, q), avisos: [Object.assign({ id: 'a1' }, dados.avisos[0])], aulas: [{ id: 'c9', titulo: 'Aula EMC', sub: 'Tireoide', at: dia(22, 18) }] });
const J = N.jsonNovidades(cru, dia(23, 8, 5), B), Jt = JSON.stringify(J);
ok(J.questao_do_dia.data === '23/12/2026' && J.questao_do_dia.publicado_em === '2026-12-23T07:31:00-03:00' && J.questao_do_dia.alternativas.B === 'Dois' && /#qotd\/ig-1$/.test(J.questao_do_dia.link), 'JSON: questão com data, alternativas e link');
ok(!/L[íi]pid|Dislipidemia/i.test(JSON.stringify(J.questao_do_dia)) && !/L[íi]pid|Dislipidemia/i.test(m), '🧨 a questão não mostra a subespecialidade (é pista da resposta)');
ok(/com LDL alto\.\n\nA\) Um\nB\) Dois\n\nResponder na plataforma: https:/.test(J.questao_do_dia.mensagem), 'JSON: mensagem pronta com linha em branco entre a pergunta e as alternativas');
ok(!/SEGREDO|"answer"|"resposta"|"explanation"/.test(Jt), '🧨 JSON sem gabarito nem comentário');
ok(J.breaking_news.length === 1 && J.breaking_news[0].fonte === 'FDA' && J.comunicados.some((x) => x.titulo === 'Prova') && J.comunicados.some((x) => x.titulo === 'Velho') && !/De amanhã/.test(Jt), 'JSON: notícia e comunicados dos últimos 7 dias, nada com data futura');
ok(J.videoaulas_novas.length === 2 && J.videoaulas_novas[0].area === 'Educação Médica Continuada' && J.podcasts_novos[0].link === B + '/podcast/fd-114', 'JSON: aula da EMC, videoaula dos Resumos e podcast');
const todos = [J.questao_do_dia].concat(J.breaking_news, J.comunicados, J.videoaulas_novas, J.podcasts_novos);
ok(new Set(todos.map((x) => x.id)).size === todos.length && todos.every((x) => /^[a-z]+-[0-9a-f]{12}$/.test(x.id) && /-03:00$/.test(x.publicado_em)), '🧨 JSON: cada item com id único e publicado_em');
const J2 = N.jsonNovidades(Object.assign({}, cru, { videos: [Object.assign({}, dados.videos[0], { titulo: 'Título corrigido' })] }), dia(23, 20), B);
ok(J2.videoaulas_novas.every((x) => J.videoaulas_novas.some((y) => y.id === x.id)), '🧨 JSON: corrigir o título não muda o id (o aluno não recebe duas vezes)');
ok(!/^Disallow: \/novidades/m.test(ler('robots.txt')) && /"source": "\/novidades\.json"/.test(ler('vercel.json')), '🧨 endereço do JSON fora do que o robots.txt proíbe');

// 2c) imagem da questão, para o assistente anexar
const comImg = (img) => N.jsonNovidades({ qotd: Object.assign({}, q, { imagem: true, img, imgRef: 'Zheng J et al. · BMC Nephrol · 2019 · Open-i · PMID 31771524 · CC BY' }) }, dia(23, 8, 5), B).questao_do_dia;
ok(comImg('data:webp').imagem_url === B + '/novidades/imagem/ig-1.webp' && comImg('data:jpeg').imagem_url === B + '/novidades/imagem/ig-1.jpg', 'imagem guardada no item ganha endereço público');
ok(comImg('/figuras/x.png').imagem_url === B + '/figuras/x.png' && comImg('https://a.b/c.png').imagem_url === 'https://a.b/c.png', 'imagem que já é endereço sai com ele');
ok(comImg('data:svg').imagem_url === null && comImg('javascript:alert(1)').imagem_url === null && comImg('//x.y/z').imagem_url === null && /veja na plataforma/.test(comImg('data:svg').mensagem), '🧨 tipo ou endereço estranho não vira link, e a mensagem manda ver na plataforma');
ok(comImg('data:webp').imagem_credito === 'Zheng J et al., BMC Nephrol, 2019, CC BY' && /\n\nImagem: Zheng J et al\., BMC Nephrol, 2019, CC BY\n\nResponder/.test(comImg('data:webp').mensagem), '🧨 a figura CC BY leva o crédito');
ok(J.questao_do_dia.imagem_url === null && J.questao_do_dia.tem_imagem === false && !/Imagem/.test(J.questao_do_dia.mensagem), 'questão sem imagem não fala de imagem');
ok(N.imagemBytes('data:image/webp;base64,UklGRg==').tipo === 'image/webp' && !N.imagemBytes('data:image/svg+xml;base64,PHN2Zz4=') && !N.imagemBytes(null), 'só foto (webp, jpg, png) sai pela rota');

// 3) banco, rota e painel
const sql = ler('supabase', 'publico-novidades.sql').replace(/^--.*$/gm, '');
ok(!/'answer'|'explanation'|'teem'|email|auth\.users/i.test(sql), '🧨 a função do banco não lê gabarito, comentário nem dado de aluno');
ok(/x->>'divulgarAt' ~/.test(sql) && /not \(x \? 'uids'/.test(sql), '🧨 aviso do Dashboard: só o marcado e nunca o que tem destinatário');
ok(/not exists \(select 1 from apagados a where a\.k = x->>'sourceId'\)/.test(sql), '🧨 item apagado do Mural não sai na mensagem');
ok(/x->>'id' = p_id and x->>'status' = 'posted'/.test(sql) && /revoke all on function public\.endodirect_publico_qotd_imagem\(text\) from public, anon, authenticated/.test(sql), '🧨 imagem só de questão já publicada (a da fila não vaza)');
ok(/"source": "\/novidades\/imagem\/:slug"/.test(ler('vercel.json')), 'endereço da imagem');
ok((sql.match(/g\.payload/g) || []).length === 1 && /jsonb_to_record\(g\.payload\)/.test(sql) && /statement_timeout to '8s'/.test(sql), '🧨 o payload é lido uma vez só (a 1ª versão passou de 60 s)');
ok(/revoke all on function public\.endodirect_publico_novidades\(\) from public, anon, authenticated/.test(sql), 'só a service role executa');
ok(/"source": "\/novidades"/.test(ler('vercel.json')), 'endereço /novidades');
const api = ler('api', 'publico.js'), tr = api.slice(api.indexOf("rota === 'novidades-json'"), api.indexOf("rota === 'podcast'"));
ok(/s-maxage=300'/.test(tr) && !/stale-while-revalidate=/.test(tr) && !/envia\(res, 200/.test(tr), '🧨 a borda não guarda a mensagem de ontem');
const h = ler('index.html'); ok(/id="adm-aviso-divulgar"/.test(h) && /divulgar\?\{divulgarAt:Date\.now\(\)\}:\{\}/.test(h) && /ed\.uids\)&&ed\.uids\.length\)\?''/.test(h), 'painel: caixa "Divulgar", desmarcada por padrão e ausente em aviso dirigido');
ok(/inseridoEm: Date\.now\(\)/.test(ler('lib', 'news.js')), 'notícia leva a data em que entrou no Mural');

(async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'teste'; const antes = global.fetch; let n2 = 0;
  global.fetch = async () => { n2++; return { ok: true, json: async () => ({ qotd: Object.assign({}, q, { at: Date.now() }) }) }; };
  const hd = require('../api/publico'), r = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.b = String(b); } });
  const a = r(); await hd({ url: '/api/publico?rota=novidades', method: 'GET', headers: {} }, a); const b = r(); await hd({ url: '/api/publico?rota=novidades', method: 'GET', headers: {} }, b);
  ok(a.statusCode === 200 && /id="mensagem"/.test(a.b) && a.h['Cache-Control'] === 'public, max-age=0, s-maxage=300' && n2 === 1, 'rota responde e lê o banco uma vez a cada 5 min');
  const c = r(); await hd({ url: '/api/publico?rota=novidades-json', method: 'GET', headers: {} }, c);
  ok(c.statusCode === 200 && /^application\/json/.test(c.h['Content-Type']) && JSON.parse(c.b).questao_do_dia.enunciado && !/SEGREDO/.test(c.b), 'rota do JSON responde');
  global.fetch = async (u) => ({ ok: true, json: async () => (/qotd_imagem/.test(u) ? 'data:image/webp;base64,UklGRg==' : null) }); const f = r(); f.end = function (b) { this.b = b; };
  await hd({ url: '/api/publico?rota=novidades-imagem&slug=ig-1.webp', method: 'GET', headers: {} }, f);
  ok(f.statusCode === 200 && f.h['Content-Type'] === 'image/webp' && Buffer.isBuffer(f.b) && f.b.toString() === 'RIFF', 'rota da imagem devolve os bytes');
  const g = r(); await hd({ url: '/api/publico?rota=novidades-imagem&slug=..%2Fx', method: 'GET', headers: {} }, g); ok(g.statusCode === 404, 'id inválido: 404');
  global.fetch = antes;
  if (falhas.length) { console.error('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
  console.log('OK: mensagem do dia para o WhatsApp'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
