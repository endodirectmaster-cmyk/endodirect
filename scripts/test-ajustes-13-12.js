#!/usr/bin/env node
/* Ajustes pedidos pelo professor em 13/12/2026 (prints do Mural, das Áreas, da diretriz e dos flashcards):
   - sem o rótulo "Comunicação" acima de "Mural de artigos" no painel do professor;
   - a conta de demonstração "Aluno Premium" sem a faixa "Receba avisos e breaking news direto no seu celular";
   - nome dos estudos (aba Artigos da área) um pouco menor;
   - "← Voltar" dos flashcards em tela cheia igual ao dos mapas mentais (à esquerda e maior).
   O Voltar do mapa e o "Meus grifos" têm teste próprio (test-mapa-capitulo.js, test-leitura-grifos.js). */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let bad = 0;
function ok(nome, cond) { if (cond) console.log('✓ ' + nome); else { bad++; console.log('✗ ' + nome); } }
function corpo(nome) {
  const i = html.indexOf('function ' + nome + '(');
  if (i < 0) return '';
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); } }
  return '';
}

ok('Mural do professor sem "Comunicação"', !/admCabHTML\('Comunicação'/.test(html) && (html.match(/admCabHTML\('','Mural de artigos'/g) || []).length === 3);
const cta = corpo('muralPushCtaHTML');
ok('Aluno Premium (demonstração) sem a faixa de avisos no celular', /if\(typeof isTestShowcase==='function'&&isTestShowcase\(\)\)return '';/.test(cta) && cta.indexOf('isTestShowcase') < cta.indexOf('mural-push-cta'));
ok('isTestShowcase é a conta de demonstração Gold', /function isTestShowcase\(\)\{return String\(\(currentUser&&currentUser\.email\)\|\|''\)\.toLowerCase\(\)==='alunopro@endodirect\.com\.br';\}/.test(html));
ok('estudos: cartão marcado e nome em .9rem', /\(_isArt\?' dir-card-art':''\)/.test(html) && /\.dir-sub-btn\.dir-card-art h3\{font-size:\.9rem\}/.test(html));
ok('flashcards: Voltar à esquerda e título no meio', /body\.fc-tela-cheia \.fc-study-head\{display:grid!important;grid-template-columns:1fr auto 1fr;align-items:center\}/.test(html)
  && /body\.fc-tela-cheia #fc-end-study\{grid-column:1;grid-row:1;justify-self:start;font-size:\.8rem;font-weight:600;padding:\.45rem \.8rem;min-height:36px/.test(html));
ok('flashcards: Voltar do tamanho do dos mapas no computador', /@media \(min-width:900px\)\{body\.fc-tela-cheia #fc-end-study\{font-size:\.88rem;padding:\.55rem 1\.05rem;min-height:40px\}\}/.test(html)
  && /@media \(min-width:900px\)\{body\.mm-tela-cheia #mm-live \.mm-live-head \.btn\{font-size:\.88rem;padding:\.55rem 1\.05rem;min-height:40px\}/.test(html));

// Questão do Dia (prévia aprovada em 13/12/2026): "quando eu aperto em editar, deveria existir um botão de salvar"
const form = (html.match(/function admStoriesHTML\(\)[\s\S]*?id="ig-prev-wrap"/) || [''])[0];
ok('Questão do Dia: sem Baixar imagem, Copiar legenda e Sugerir dos Resumos no formulário', !/id="ig-dlq"/.test(form) && !/id="ig-copyq"/.test(form) && !/id="ig-expimg-sug"/.test(form) && /id="ig-expimg-up"/.test(form));
ok('Questão do Dia: Salvar alterações e Cancelar edição só na edição', /class="btn btn-primary btn-sm ig-so-edicao" id="ig-save"[^>]*>💾 Salvar alterações</.test(form) && /ig-so-edicao" id="ig-cancel-edit"/.test(form));
ok('Questão do Dia: Gerar, Distribuir, Aprovar e Limpar só ao criar', /ig-so-novo" id="ig-gen"/.test(form) && /ig-so-novo" id="ig-distribute"/.test(form) && /ig-so-novo" id="ig-approve"/.test(form) && /ig-so-novo" id="ig-clear"/.test(form));
ok('Questão do Dia: o formulário sabe se está editando', /'<div class="card ig-form'\+\(igEditId\?' ig-editando':''\)\+'" id="ig-form-card"/.test(form)
  && /\.ig-form:not\(\.ig-editando\) \.ig-so-edicao\{display:none!important\}/.test(html) && /\.ig-form\.ig-editando \.ig-so-novo\{display:none!important\}/.test(html));
ok('Questão do Dia: Editar liga o modo de edição e avisa do Salvar', /igEditId=it\.id;stShowView\('manual'\);igFillForm\(it\);var _fc=document\.getElementById\('ig-form-card'\);if\(_fc\)_fc\.classList\.add\('ig-editando'\);/.test(html) && /clique em "Salvar alterações"/.test(html));
ok('Questão do Dia: Salvar grava a edição na fila e volta ao formulário vazio', /igSave\.addEventListener\('click',function\(\)\{\s*if\(!igEditId\)return;var d=igReadDraft\(\);if\(!igValidDraft\(d\)\)return;/.test(html)
  && /igEditId=null;igDraftImg='';igDraftImgRef='';igDraftExpLimpa\(\);persistIgStories\(\);renderAdmSec\('stories'\);/.test(html) && /function igAplicarEdicao\(d\)/.test(html));

// Menu "⋯" nos cartões das Áreas do painel (prévia aprovada em 13/12/2026): Reordenar, Renomear e Excluir; a alça ⠿
// só aparece depois de "Reordenar" ("Aí sim apareceria o botão da alça").
const sec = corpo('admRefSecHTML');
ok('Áreas: cada cartão tem o menu "⋯" do Mural', /'<div class="mv-menu dtc-menu"><button type="button" class="mv-menu-b" data-mv-menu aria-haspopup="true"/.test(sec));
ok('Áreas: o menu traz Reordenar (com 2 ou mais), Renomear e Excluir', /\(temas\.length>1\?'<button type="button" class="mv-menu-i" data-ref-reord>⠿ Reordenar<\/button>':''\)/.test(sec)
  && /class="mv-menu-i" data-ref-tema-edit="'\+esc\(t\.tema\)\+'">✏️ Renomear/.test(sec) && /class="mv-menu-i mv-menu-x" data-ref-tema-del="'\+esc\(t\.tema\)\+'">🗑 Excluir/.test(sec));
ok('Áreas: a alça só aparece no modo Reordenar', /\+\(admRefReordenando\?'<button class="dtc-drag" data-ref-tema-drag=/.test(sec) && (sec.match(/data-ref-tema-drag=/g) || []).length === 1);
ok('Áreas: sem os botões ✏️/🗑 soltos no canto', !/dir-tema-acts/.test(sec));
ok('Áreas: modo Reordenar com aviso e Concluir', /dtc-reord-aviso[\s\S]*data-ref-reord-fim>Concluir/.test(sec) && /dtc-modo-reord/.test(sec));
ok('Áreas: Reordenar liga, Concluir desliga, e sair da área ou trocar de aba também desliga', /\[data-ref-reord\]'\)\.forEach\(function\(b\)\{b\.addEventListener\('click',function\(e\)\{e\.stopPropagation\(\);admRefReordenando=true;/.test(html)
  && /\[data-ref-reord-fim\]'\)\.forEach\(function\(b\)\{b\.addEventListener\('click',function\(\)\{admRefReordenando=false;rerenderRef\(\);/.test(html)
  && /function refResetTemaUi\(\)\{admRefTemaAdd=false;admRefTemaEdit=null;admRefReordenando=false;\}/.test(html));
ok('Áreas: clicar no menu ou no modo Reordenar não abre o tema', /if\(e\.target&&e\.target\.closest&&e\.target\.closest\('\.mv-menu'\)\)return;if\(admRefReordenando\)return;admRefTema=b\.dataset\.admrefTema;/.test(html));

// Mural no celular (13/12/2026): em uma coluna os mini-cards empilham e o teto de altura do recolhido os cortava.
const m700 = html.indexOf('.mv-gr,.mv-gr-2{grid-template-columns:1fr}');
ok('Mural no celular: mini-cards sem teto de altura no recolhido', m700 > 0 && html.slice(m700, m700 + 400).includes('.mv-card.mv-fechado .mv-gr{max-height:none}')
  && m700 - html.lastIndexOf('@media(max-width:700px){', m700) < 400);
// Card completo: a referência curta já começa pelo autor ("Ye J, et al. Metabolism."); o cabeçalho não o repete.
const mais = corpo('muralCardMaisHTML');
ok('card completo: autor não sai repetido antes da referência', /esc\(\(autor&&ref\.indexOf\(autor\)!==0\)\?\(autor\+'\. '\+ref\):\(ref\|\|autor\)\)/.test(mais));

if (bad) { console.log('\n' + bad + ' falha(s)'); process.exit(1); }
console.log('\nTodos os testes passaram.');
