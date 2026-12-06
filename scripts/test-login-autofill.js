// PREENCHIMENTO AUTOMÁTICO DA SENHA PELO NAVEGADOR (06/12/2026).
//
// Pedido do professor: "dá para deixar apenas no meu computador login e a senha pré-salvo desse perfil
// de estudante do aluno Pro, para não ter que ficar toda hora digitando?". A senha NÃO fica no código:
// quem guarda é o gerenciador do navegador, na máquina de cada pessoa. O que o site precisa fazer é
// deixar o navegador reconhecer o par usuário/senha.
//
// 🧨 ISTO QUEBRA EM SILÊNCIO. Se alguém tirar o `autocomplete` ou o `name`, nada na tela muda, nenhum
// teste de layout reclama e nenhum erro aparece: o Chrome simplesmente para de oferecer "salvar senha"
// e de preencher sozinho, e só se descobre quando alguém reclama de digitar de novo toda vez.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
let bad = 0;
const ok = (nome, cond, det) => { if (cond) return; bad++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); };
const tag = (id) => (html.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>')) || [''])[0];

const email = tag('login-email');
ok('o campo de e-mail existe', !!email);
ok('e-mail é type="email" (o Chrome usa o tipo para achar o usuário)', /type="email"/.test(email), email.slice(0, 90));
ok('e-mail tem autocomplete="username"', /autocomplete="username"/.test(email));
ok('e-mail tem name', /\sname="[^"]+"/.test(email));
ok('e-mail não autocapitaliza nem corrige (atrapalha quem digita no celular)', /autocapitalize="none"/.test(email) && /spellcheck="false"/.test(email));

const senha = tag('login-pass');
ok('o campo de senha existe', !!senha);
ok('senha é type="password"', /type="password"/.test(senha));
ok('senha tem autocomplete="current-password"', /autocomplete="current-password"/.test(senha), senha.slice(0, 90));
ok('senha tem name', /\sname="[^"]+"/.test(senha));

const senha2 = tag('login-pass2');
ok('a confirmação de senha existe', !!senha2);
// 🧨 A confirmação precisa de "new-password", NÃO de "current-password": com o mesmo valor dos dois
// lados, o navegador preencheria a senha antiga no cadastro e ofereceria salvar a conta errada.
ok('a confirmação é new-password, não current-password', /autocomplete="new-password"/.test(senha2), senha2.slice(0, 90));

// A senha nunca pode estar escrita no código.
ok('nenhum campo de senha vem com valor preenchido', !/<input[^>]*type="password"[^>]*\svalue=/.test(html));

if (bad) { console.log('\n' + bad + ' verificação(ões) falharam.'); process.exit(1); }
console.log('login: o navegador reconhece o par usuário/senha e pode preencher sozinho.');
