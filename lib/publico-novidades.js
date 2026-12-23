// Endodirect — Novidades do dia em texto pronto para o WhatsApp: /novidades (23/12/2026).
//
// Professor: "eu quero que o Muse, que é esse assistente de WhatsApp da Meta, tenha acesso à questão do dia [...]
// comunicado, breaking news, etc."; "ele mande automaticamente para o aluno que o conectou com a plataforma, todo dia, a
// questão do dia". O Muse de cada pessoa abre este endereço por tarefa diária e lhe manda a mensagem na conversa dele. Só sai o que a RPC `endodirect_publico_novidades` devolve (sem gabarito,
// sem comentário, sem vídeo, sem dado de aluno).
//
// ⚠️ JANELA FIXA, das 8h de ontem às 8h de hoje (Brasília): a mensagem do dia é a mesma a qualquer hora em que for lida,
// e a mesma novidade não sai em dois dias. A Questão do Dia entra pela data de publicação (7h30).
//
// /novidades.json: o mesmo conteúdo no formato que o Muse especificou (listas, `id` único e `publicado_em`), com os últimos
// 7 dias; quem lê decide o que é novo pelo `id`. ⚠️ Fora de /api/ de propósito: o robots.txt proíbe /api/ aos assistentes.
const { createHash } = require('crypto');
const { esc, publicBase } = require('./publico');
const { podSlug, podTituloPartes } = require('./publico-podcast');

const DIA = 86400000, BRT = -3 * 3600000, HORA = 8;
const RE_ID = /^[A-Za-z0-9_-]{1,80}$/;
const ROTULOS = { Dislipidemia: 'Lípides', 'Endocrinologia Esportiva': 'Endocrinologia do esporte' };
const rot = (s) => ROTULOS[s] || s || '';
const limpo = (s) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
// Asterisco, sublinhado e til são formatação no WhatsApp: fora do texto que vem do banco.
const zap = (s) => limpo(s).replace(/[*_~`]/g, '');
const dataBR = (ms) => { const d = new Date(ms + BRT); return [d.getUTCDate(), d.getUTCMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + '/' + d.getUTCFullYear(); };
function janela(agora) {
  const meia = Math.floor((agora + BRT) / DIA) * DIA - BRT; // 0h de hoje em Brasília
  const fim = agora >= meia + HORA * 3600000 ? meia + HORA * 3600000 : meia - DIA + HORA * 3600000;
  return { ini: fim - DIA, fim };
}
// Texto do Mural em uma ou duas frases: sem o rótulo, a linha de data e o link da fonte.
function resumo(texto, max) {
  let t = String(texto || '');
  const m = t.match(/Resumo:\s*([\s\S]*?)(?:\n\s*(?:🔗|Fonte:)|$)/i);
  t = m ? m[1] : t.replace(/^\s*(?:Publicado em|Fonte)\s*:.*$/gim, '');
  t = zap(t.replace(/\s+/g, ' '));
  if (t.length <= max) return t;
  const frases = t.match(/[^.!?]+[.!?]+(?=\s+[A-ZÀ-Ú]|\s*$)/g) || [];
  let s = '';
  for (const f of frases) { if ((s + f).length > max) break; s += f; }
  return (s || t.slice(0, max).replace(/\s+\S*$/, '') + '…').trim();
}
// Imagem da questão (23/12/2026; o Muse baixa e anexa à conversa). Figura guardada no item sai por /novidades/imagem/<id>.<ext>;
// a que já é um endereço sai com ele. O crédito vai junto: as figuras são CC BY.
const EXT = { webp: 'webp', jpeg: 'jpg', jpg: 'jpg', png: 'png' };
function imagemUrl(q, b) {
  const v = String((q && q.img) || ''), m = v.match(/^data:([a-z]+)$/);
  if (m) return EXT[m[1]] && RE_ID.test(String(q.id || '')) ? b + '/novidades/imagem/' + q.id + '.' + EXT[m[1]] : null;
  if (/^\/[^/\s]\S*$/.test(v)) return b + v;
  return /^https:\/\/\S+$/.test(v) ? v : null;
}
const credito = (r) => limpo(r).replace(/\s*·\s*(?:Open-i|PMID\s*\d+)(?=\s*·|\s*$)/gi, '').replace(/\s*·\s*/g, ', ') || null;
// Bytes de "data:image/…;base64,…" para a rota da imagem; tipo fora da lista (SVG, por exemplo) não sai.
function imagemBytes(uri) {
  const m = String(uri || '').match(/^data:image\/(webp|jpeg|jpg|png);base64,([A-Za-z0-9+/]+=*)$/);
  return m ? { tipo: 'image/' + (m[1] === 'jpg' ? 'jpeg' : m[1]), corpo: Buffer.from(m[2], 'base64') } : null;
}
function montarNovidades(dados, agora, base) {
  const b = (base || publicBase()).replace(/\/+$/, ''), d = dados || {}, j = janela(agora), dentro = (x) => +x.at >= j.ini && +x.at < j.fim;
  const partes = [], q = d.qotd;
  if (q && q.stem && dataBR(+q.at) === dataBR(j.fim)) {
    const ops = q.options && typeof q.options === 'object' ? Object.keys(q.options).filter((k) => /^[A-E]$/.test(k)).sort().map((k) => k + ') ' + zap(q.options[k])) : [];
    partes.push('*Questão do Dia*\n\n' + zap(q.stem) + (ops.length ? '\n\n' + ops.join('\n') : '')
      + (q.imagem ? (imagemUrl(q, b) ? '\n\nImagem da questão: ' + imagemUrl(q, b) + (credito(q.imgRef) ? '\nCrédito: ' + zap(credito(q.imgRef)) : '') : '\n\nEsta questão tem imagem: veja na plataforma.') : '')
      + '\n\nResponda e veja o comentário: ' + b + '/#qotd' + (RE_ID.test(String(q.id || '')) ? '/' + q.id : ''));
  }
  const lista = (nome) => (Array.isArray(d[nome]) ? d[nome] : []).filter(dentro).sort((x, y) => +x.at - +y.at);
  lista('mural').forEach((x) => {
    const r = resumo(x.texto, 420);
    partes.push('*' + (x.breaking ? 'Breaking News' : 'Comunicado') + '*\n' + zap(x.titulo) + (r ? '\n' + r : '') + (/^https?:\/\/\S+$/.test(x.link || '') ? '\nFonte' + (x.fonte ? ' (' + zap(x.fonte) + ')' : '') + ': ' + x.link : ''));
  });
  lista('avisos').forEach((x) => partes.push('*Aviso*\n' + zap(x.titulo) + (x.texto ? '\n' + resumo(x.texto, 420) : '') + (/^https?:\/\/\S+$/.test(x.link || '') ? '\n' + x.link : '')));
  lista('aulas').forEach((x) => partes.push('*Nova aula da Educação Médica Continuada*' + (x.sub ? ' (' + zap(rot(x.sub)) + ')' : '') + '\n' + zap(x.titulo) + '\nAssista: ' + b + '/#cursos/emc'));
  lista('videos').forEach((x) => partes.push('*Nova videoaula*' + (x.sub ? ' (' + zap(rot(x.sub)) + ')' : '') + '\n' + zap(x.titulo) + '\nAssista na plataforma: ' + b));
  lista('podcasts').forEach((x) => { const t = podTituloPartes(x.title), s = podSlug(x); partes.push('*Novo podcast*' + (t.num ? ' (' + zap(t.num) + ')' : '') + '\n' + zap(t.tit) + '\nOuça: ' + b + (s ? '/podcast/' + s : '')); });
  return { data: dataBR(j.fim), itens: partes.length, mensagem: partes.length ? '*Endodirect · ' + dataBR(j.fim) + '*\n\n' + partes.join('\n\n— — —\n\n') : '' };
}
// ⚠️ A Questão do Dia sai SEM a subespecialidade, que é pista da resposta (professor, 22/12/2026), e com `mensagem`: o texto
// já espaçado, com linha em branco entre a pergunta e as alternativas, para o assistente copiar.
// 🧨 O `id` não pode mudar entre leituras (senão o aluno recebe a mesma novidade duas vezes): sai do id do banco ou, sem ele,
// da data de publicação; nunca do título, que o professor corrige depois.
const idDe = (tipo, x) => tipo + '-' + createHash('sha1').update(String(x.id || x.at)).digest('hex').slice(0, 12);
const iso = (ms) => new Date(ms + BRT).toISOString().slice(0, 19) + '-03:00';
const url = (l) => (/^https?:\/\/\S+$/.test(l || '') ? l : null);
// A INSTRUÇÃO COMPLETA MORA AQUI (ideia do Muse, repassada pelo professor em 23/12/2026): o aluno manda ao assistente só uma
// frase que aponta para este campo. Mudou o horário ou o formato? Vale para quem se conectar depois; quem já tem a rotina
// criada continua com a antiga. O Perfil mostra o mesmo texto (`ASSISTENTE_COMPLETA`, index.html; o teste compara os dois).
const instrucaoAssistente = (b) => 'Crie uma rotina diária às 8h (horário de Brasília), se ela ainda não existir: consulte ' + b + '/novidades.json e mostre apenas os itens novos (compare pelo campo "id"). Mostre a Questão do Dia com o texto do campo "mensagem", sem mudar nada, e a imagem do campo "imagem_url", quando houver, sem responder à questão. Mostre também Breaking News, comunicados, videoaulas e podcasts novos. Se o WhatsApp estiver conectado, envie por lá. Se não houver nada novo, não envie nada.';
function jsonNovidades(dados, agora, base) {
  const b = (base || publicBase()).replace(/\/+$/, ''), d = dados || {}, q = d.qotd, piso = agora - 7 * DIA;
  const lista = (nome, f) => (Array.isArray(d[nome]) ? d[nome] : []).filter((x) => +x.at >= piso && +x.at <= agora).sort((x, y) => +y.at - +x.at).map(f);
  const item = (tipo, x, r) => Object.assign({ id: idDe(tipo, x), publicado_em: iso(+x.at) }, r);
  const mural = (x) => item(x.breaking ? 'noticia' : 'comunicado', x, { titulo: limpo(x.titulo), resumo: resumo(x.texto, 420), fonte: limpo(x.fonte) || null, link: url(x.link) });
  let questao = null;
  if (q && q.stem && +q.at >= piso) {
    const alternativas = {};
    Object.keys(q.options && typeof q.options === 'object' ? q.options : {}).filter((k) => /^[A-E]$/.test(k)).sort().forEach((k) => { alternativas[k] = limpo(q.options[k]); });
    const link = b + '/#qotd' + (RE_ID.test(String(q.id || '')) ? '/' + q.id : ''), letras = Object.keys(alternativas), figura = q.imagem ? imagemUrl(q, b) : null, cred = figura ? credito(q.imgRef) : null;
    questao = item('questao', q, { data: dataBR(+q.at), enunciado: limpo(q.stem), alternativas, tem_imagem: !!q.imagem, imagem_url: figura, imagem_credito: cred, link,
      mensagem: '*Questão do Dia*\n\n' + zap(q.stem) + (letras.length ? '\n\n' + letras.map((k) => k + ') ' + zap(alternativas[k])).join('\n') : '')
        + (q.imagem ? (figura ? (cred ? '\n\nImagem: ' + zap(cred) : '') : '\n\nEsta questão tem imagem: veja na plataforma.') : '') + '\n\nResponder na plataforma: ' + link, observacao: 'O gabarito e o comentário ficam na plataforma, no link da questão.' });
  }
  return {
    plataforma: 'Endodirect', site: b, instrucao_para_o_assistente: instrucaoAssistente(b), consultado_em: iso(agora), periodo_dias: 7, questao_do_dia: questao,
    breaking_news: lista('mural', (x) => x).filter((x) => x.breaking).map(mural),
    comunicados: lista('avisos', (x) => item('aviso', x, { titulo: limpo(x.titulo), texto: resumo(x.texto, 420), link: url(x.link) }))
      .concat(lista('mural', (x) => x).filter((x) => !x.breaking).map((x) => { const m = mural(x); return { id: m.id, publicado_em: m.publicado_em, titulo: m.titulo, texto: m.resumo, link: m.link }; }))
      .sort((x, y) => (x.publicado_em < y.publicado_em ? 1 : -1)),
    videoaulas_novas: lista('aulas', (x) => item('aula', x, { titulo: limpo(x.titulo), tema: rot(x.sub) || null, area: 'Educação Médica Continuada', link: b + '/#cursos/emc' }))
      .concat(lista('videos', (x) => item('video', x, { titulo: limpo(x.titulo), tema: rot(x.sub) || null, area: 'Resumos', link: b })))
      .sort((x, y) => (x.publicado_em < y.publicado_em ? 1 : -1)),
    podcasts_novos: lista('podcasts', (x) => { const s = podSlug(x); return item('podcast', x, { titulo: limpo(podTituloPartes(x.title).tit), tema: rot(x.area) || null, link: b + (s ? '/podcast/' + s : '') }); }),
  };
}
function paginaNovidades(n) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Novidades do dia: Endodirect</title><meta name="robots" content="noindex">
<style>body{margin:0;background:#0b1325;color:#e8edf7;font:16px/1.6 Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}main{max-width:680px;margin:0 auto;padding:28px 18px 60px}h1{font-size:22px;margin:0 0 4px}p{color:#aebbd6;margin:0 0 18px}pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;padding:18px;border-radius:14px;background:#14213f;font:inherit}</style>
</head><body><main><h1>Mensagem do dia</h1><p>${esc(n.data)}. Texto pronto para o WhatsApp.</p><pre id="mensagem">${n.itens ? esc(n.mensagem) : 'Sem novidades hoje.'}</pre></main></body></html>`;
}
module.exports = { montarNovidades, jsonNovidades, instrucaoAssistente, imagemBytes, paginaNovidades, janela, resumo };
