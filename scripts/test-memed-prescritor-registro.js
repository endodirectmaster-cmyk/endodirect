// Regressão: CPF e CRM do prescritor na Memed (01/01/2027).
//
// O médico corrigia o CPF ou o CRM no formulário do Consultório e a Memed
// continuava com o do 1º cadastro: o backend só comparava o nome. Agora vai
// também o CPF e o CRM, e só o que mudou (PATCH, doc "Usuário Prescritor" da
// Memed). Depois de um PATCH aceito o token é lido de novo, porque a Memed pode
// renová-lo. Se ela ainda mostrar o dado antigo, o médico é avisado na tela.
// O fetch é simulado: nada sai daqui.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

process.env.MEMED_API_KEY = 'k'.repeat(10);
process.env.MEMED_SECRET = 's'.repeat(10);
process.env.MEMED_API_BASE = 'https://api.memed.com.br';
process.env.SUPABASE_URL = 'https://sb.exemplo';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
delete process.env.MEMED_ALLOW;

const resp = (status, obj) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(obj), json: async () => obj });
let chamadas = [], cadastro = {}, recusa = null, congelado = false, gets = 0;
global.fetch = async function (url, opt) {
  opt = opt || {};
  const metodo = opt.method || 'GET', body = opt.body ? JSON.parse(opt.body) : null;
  if (String(url).startsWith('https://sb.exemplo/auth/v1/user')) return resp(200, { id: 'uid-1', email: 'medico@exemplo.com' });
  chamadas.push({ url: String(url), metodo, body });
  if (metodo === 'POST') return resp(400, { errors: [{ title: 'Médico já cadastrado para o parceiro com esse id externo' }] });
  if (metodo === 'GET') { gets++; return resp(200, { data: { type: 'usuarios', attributes: Object.assign({}, cadastro) } }); }
  if (metodo === 'PATCH') {
    const at = body.data.attributes, r = recusa && recusa(at);
    if (r) return r;
    if (!congelado) {
      ['nome', 'sobrenome', 'cpf'].forEach((k) => { if (k in at) cadastro[k] = at[k]; });
      if (at.board) { cadastro.crm = at.board.board_number; cadastro.uf = at.board.board_state; }
      cadastro.token = 'RENOVADO';
    }
    return resp(200, { data: { type: 'usuarios', attributes: {} } });
  }
  throw new Error('chamada inesperada ' + metodo + ' ' + url);
};

const handler = require(path.join(__dirname, '..', 'api', 'memed', 'token.js'));
const logs = [], logOrig = console.log, errOrig = console.error;
console.log = function () { logs.push(Array.from(arguments).join(' ')); };
console.error = function () { logs.push(Array.from(arguments).join(' ')); };

const base = { token: 'ANTIGO', nome: 'João', sobrenome: 'da Silva', cpf: '12345678909', crm: '12345', uf: 'SP' };
async function cena(mem, form, op) {
  op = op || {};
  chamadas = []; logs.length = 0; gets = 0; recusa = op.recusa || null; congelado = !!op.congelado;
  cadastro = Object.assign({}, base, mem);
  Object.keys(mem || {}).forEach((k) => { if (mem[k] === undefined) delete cadastro[k]; });
  return new Promise((resolve) => {
    const req = { method: 'POST', headers: { authorization: 'Bearer tok' }, body: Object.assign({ nome: 'João da Silva', crm: '12345', uf: 'SP', cpf: '123.456.789-09', especialidade: 'Endocrinologia', nascimento: '1980-01-02' }, form) };
    handler(req, { statusCode: 0, setHeader() {}, end(s) { resolve({ status: this.statusCode, body: JSON.parse(s), patches: chamadas.filter((c) => c.metodo === 'PATCH').map((c) => c.body.data.attributes) }); } });
  });
}

(async () => {
  // 1) Nada mudou (pontuação, zeros à esquerda e caixa à parte): nenhum PATCH, um GET só.
  let r = await cena({ cpf: '123.456.789-09', crm: '0012345', uf: 'sp' }, {});
  assert.deepStrictEqual(r.patches, []); assert.strictEqual(gets, 1);
  assert.strictEqual(r.body.token, 'ANTIGO'); assert.deepStrictEqual(r.body.pendentes, []);

  // 2) CPF corrigido: PATCH só com o CPF, em dígitos, e o token vigente (renovado) volta.
  r = await cena({}, { cpf: '987.654.321-00' });
  assert.deepStrictEqual(r.patches, [{ cpf: '98765432100' }]);
  assert.strictEqual(r.body.token, 'RENOVADO', 'depois do PATCH, o token tem de ser lido de novo');
  assert.deepStrictEqual(r.body.pendentes, []);

  // 3) CRM corrigido, e só a UF corrigida: PATCH só com o registro (objeto board do cadastro).
  r = await cena({}, { crm: '54321' });
  assert.deepStrictEqual(r.patches, [{ board: { board_code: 'CRM', board_number: '54321', board_state: 'SP' } }]);
  r = await cena({}, { uf: 'ce' });
  assert.deepStrictEqual(r.patches, [{ board: { board_code: 'CRM', board_number: '12345', board_state: 'CE' } }]);
  assert.deepStrictEqual(r.body.pendentes, []);

  // 4) Nome e CPF: dois PATCHes. CPF recusado não perde o nome, e o médico é avisado.
  r = await cena({}, { nome: 'João Carlos da Silva', cpf: '98765432100' }, { recusa: (at) => at.cpf && resp(422, { errors: [{ title: 'CPF 987.654.321-00 já cadastrado' }] }) });
  assert.deepStrictEqual(r.patches, [{ nome: 'João', sobrenome: 'Carlos da Silva' }, { cpf: '98765432100' }]);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.token, 'RENOVADO');
  assert.deepStrictEqual(r.body.pendentes, ['cpf']);
  const l = logs.join('\n');
  assert.ok(/campos=cpf status=422 erro=CPF # já cadastrado/.test(l), 'log com o campo, o status e o motivo: ' + l);
  assert.ok(!/987|98765432100|12345|João|Silva/.test(l), 'o log não pode levar dado do médico: ' + l);

  // 5) Tudo recusado: a prescrição abre com o token que havia.
  r = await cena({}, { cpf: '98765432100', crm: '54321' }, { recusa: () => resp(422, { errors: [{ title: 'Dados inválidos' }] }) });
  assert.deepStrictEqual(r.patches, [{ cpf: '98765432100', board: { board_code: 'CRM', board_number: '54321', board_state: 'SP' } }]);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.token, 'ANTIGO');
  assert.deepStrictEqual(r.body.pendentes, ['cpf', 'crm']);

  // 6) PATCH aceito, mas a Memed ainda mostra o antigo (validação): o médico é avisado.
  r = await cena({}, { crm: '54321' }, { congelado: true });
  assert.deepStrictEqual(r.body.pendentes, ['crm']);

  // 7) A resposta da Memed não traz (ou mascara) o CPF e não traz o CRM: não dá para comparar, nada vai.
  r = await cena({ cpf: undefined, crm: undefined, uf: undefined }, { cpf: '98765432100', crm: '54321' });
  assert.deepStrictEqual(r.patches, []); assert.deepStrictEqual(r.body.pendentes, []);
  r = await cena({ cpf: '***.456.789-**' }, {});
  assert.deepStrictEqual(r.patches, []);

  // 8) CPF vazio na Memed: é preenchido. O external_id nunca vai no PATCH (a Memed responderia "já cadastrado").
  r = await cena({ cpf: null }, {});
  assert.deepStrictEqual(r.patches, [{ cpf: '12345678909' }]);
  assert.ok(chamadas.filter((c) => c.metodo === 'PATCH').every((c) => !('external_id' in c.body.data.attributes)));

  // 9) Front: o aviso na tela, inclusive quando o token veio do pré-aquecimento.
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const fn = html.match(/function prescAvisoPendente\(p\)\{[\s\S]*?\n\}/);
  assert.ok(fn, 'prescAvisoPendente sumiu do index.html');
  const aviso = vm.runInNewContext('(' + fn[0] + ')');
  assert.strictEqual(aviso(undefined), ''); assert.strictEqual(aviso([]), '');
  assert.ok(/correção do CPF: confira/.test(aviso(['cpf']))); assert.ok(/correção do CPF e do CRM: confira/.test(aviso(['cpf', 'crm'])));
  assert.ok(/_prescWarm=\{token:d\.token,[^}]*pendentes:d\.pendentes/.test(html), 'o token pré-aquecido perde o aviso');
  assert.ok(/pendentes:warm\.pendentes/.test(html), 'a abertura com token pré-aquecido perde o aviso');

  console.log = logOrig; console.error = errOrig;
  console.log('ok: CPF e CRM corrigidos vão à Memed, só o que mudou, com o token relido e o médico avisado quando ela não confirma');
})().catch((e) => { console.log = logOrig; console.error = errOrig; console.error(e && e.stack || e); process.exit(1); });
