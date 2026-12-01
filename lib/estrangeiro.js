// Endodirect — Pagamento de quem NÃO TEM CPF (aluno estrangeiro), 01/12/2026.
// =====================================================================
// ⚠️ POR QUE EXISTE. Em 30/11/2026 uma aluna estrangeira tentou entrar como
// Sócio-fundador e parou no checkout: o formulário e o servidor exigiam CPF,
// CEP e UF brasileiros. Pedido do professor: aluno estrangeiro, sem CPF, tem de
// conseguir pagar.
//
// Com `estrangeiro: true` no corpo do pedido, as duas rotas de checkout
// (api/checkout/order.js e api/checkout/subscribe.js) trocam o CPF pelo
// PASSAPORTE e o endereço/telefone brasileiros pelos do país informado. Sem
// `estrangeiro`, nada disto roda e o pedido ao pagar.me é byte a byte o de antes
// (scripts/test-estrangeiro-sem-cpf.js prende os dois lados).
//
// pagar.me v5 (cliente): `document` = número do passaporte, `document_type:
// 'PASSPORT'`, `type: 'individual'`; endereço com `country` ISO 3166-1 alfa-2;
// telefone com o `country_code` do país. Nomes dos campos conferidos no SDK
// oficial (@pagarme/sdk 5.8.1: CreateCustomerRequest, CreateAddressRequest,
// CreatePhoneRequest); o valor PASSPORT e o limite de 50 caracteres do documento
// são da referência "Criar cliente" (docs.pagar.me, fora da rede deste ambiente).
//
// SÓ CARTÃO DE CRÉDITO: Pix e boleto exigem CPF do pagador.
//
// Duas escolhas defensivas (o pagar.me não documenta o formato estrangeiro):
//   · `state`: sigla de até 2 letras/números quando o aluno informa uma
//     (CA, NY, ON...); sem sigla, vai a sigla do país e o nome da região, se
//     houver, segue em `line_2` — o campo nunca fica vazio nem longo;
//   · telefone: o pagar.me pede DDD (`area_code`); o número nacional é dividido
//     em 2 dígitos + o resto, e `country_code + area_code + number` continua
//     sendo o número completo.
// =====================================================================

function soDigitos(s) { return String(s || '').replace(/\D+/g, ''); }
function soAlnum(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ''); }
function texto(s, max) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max); }

const MSG_SO_CARTAO = 'Pix e boleto exigem CPF. Sem CPF, o pagamento é no cartão de crédito.';

// O pedido veio no modo "sou estrangeiro(a) / não tenho CPF"?
function ehEstrangeiro(body) { return !!(body && body.estrangeiro === true); }

// Lê e confere os dados do aluno estrangeiro. `metodo`: o método pedido
// (só 'credit_card' passa). Devolve { erro, code } ou
// { documento, docType, phones, endereco, pais }.
function lerEstrangeiro(body, metodo) {
  body = body || {};
  if (metodo && metodo !== 'credit_card') return { erro: MSG_SO_CARTAO, code: 'estrangeiro_so_cartao' };
  const passaporte = soAlnum(body.passaporte);
  if (passaporte.length < 5 || passaporte.length > 20) return { erro: 'Informe o número do passaporte (5 a 20 letras e números).', code: 'passaporte_invalido' };
  const addr = body.address || {};
  const pais = String(body.pais || addr.country || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(pais)) return { erro: 'Informe o país.', code: 'pais_invalido' };
  const ddi = soDigitos(body.phone_country || body.ddi);
  const tel = soDigitos(body.phone);
  if (ddi.length < 1 || ddi.length > 4 || tel.length < 6 || tel.length > 15) return { erro: 'Informe o telefone com o código do país.', code: 'telefone_invalido' };
  const line1 = texto(addr.line1 || addr.line_1, 256);
  const city = texto(addr.city, 64);
  const postal = soAlnum(addr.zip || addr.zip_code).slice(0, 16);
  if (!line1 || !city || postal.length < 2) return { erro: 'Endereço incompleto (endereço, número, cidade e código postal).', code: 'endereco_incompleto' };
  const regiao = texto(addr.state || addr.regiao, 128);
  const sigla = /^[A-Za-z0-9]{1,2}$/.test(regiao) ? regiao.toUpperCase() : '';
  const endereco = { line_1: line1, zip_code: postal, city: city, state: sigla || pais, country: pais };
  if (regiao && !sigla) endereco.line_2 = regiao;
  const phones = { mobile_phone: { country_code: ddi, area_code: tel.slice(0, 2), number: tel.slice(2) } };
  return { documento: passaporte, docType: 'PASSPORT', phones: phones, endereco: endereco, pais: pais };
}

module.exports = { ehEstrangeiro, lerEstrangeiro, MSG_SO_CARTAO };
