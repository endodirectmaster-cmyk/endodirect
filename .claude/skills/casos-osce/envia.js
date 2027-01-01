// Manda ao modo de carga. Uso: node envia.js <lote> linhas <espera.json> (lista de {chave, dado}) | node envia.js <lote> trocas <trocas.json> | node envia.js <lote> diretriz <pasta> <chave> | node envia.js <lote> osce <id> [id ...]
const fs=require('fs'),path=require('path'),cr=require('crypto');
const S=path.resolve(__dirname,'..'),O=S+'/osce'; // esta pasta fica em <scratchpad>/carga
const [lote,tipo,...resto]=process.argv.slice(2),token=fs.readFileSync(__dirname+'/.tok','utf8').trim(),pk=(fs.readFileSync('/home/user/endodirect/index.html','utf8').match(/sb_publishable_[A-Za-z0-9_-]+/)||[])[0];
const sha=b=>cr.createHash('sha256').update(b).digest('hex');
const post=async b=>{for(let t=0;t<3;t++){const r=await fetch('https://eutizblmrcypzyqzczgq.supabase.co/functions/v1/gravar-diretriz',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+pk,apikey:pk},body:JSON.stringify(Object.assign({token},b))});const x=await r.text();if(r.status===200)return JSON.parse(x);if(t===2||r.status<500)throw new Error(r.status+' '+x.slice(0,300));await new Promise(z=>setTimeout(z,1500));}};
const linha=async(chave,dado)=>{const texto=JSON.stringify(dado),r=await post({modo:'linha',lote,chave:String(chave),texto,sha:sha(Buffer.from(texto,'utf8'))});if(!r.ok)throw new Error(JSON.stringify(r));return r;};
(async()=>{let n=0,ni=0;
 if(tipo==='linhas'){const fila=JSON.parse(fs.readFileSync(resto[0],'utf8'));await Promise.all(Array.from({length:4},async()=>{while(fila.length){const r=fila.shift();await linha(r.chave,r.dado);n++;}}));}
 else if(tipo==='trocas'){const fila=JSON.parse(fs.readFileSync(resto[0],'utf8')).filter(r=>r.novo!==r.antigo);await Promise.all(Array.from({length:4},async()=>{while(fila.length){const r=fila.shift();await linha(r.n,r);n++;}}));}
 else if(tipo==='diretriz'){const it=JSON.parse(fs.readFileSync(path.join(resto[0],'item-final.json'),'utf8')),r=await linha(resto[1],it);console.log(r.chave,r.md5,r.n);n++;}
 else if(tipo==='osce'){for(const id of resto){const c=JSON.parse(fs.readFileSync(O+'/final/'+id+'.json','utf8'));
   for(const alvo of [c.caso].concat(c.etapas))for(const g of alvo.imagens||[]){const b=fs.readFileSync(path.join(O,g.arquivo)),h=sha(b),nome=path.basename(g.arquivo,'.jpg')+'-'+h.slice(0,8)+'.jpg';
     g.src='https://auth.endodirect.com.br/storage/v1/object/public/endodirect-assets/osce/'+nome;delete g.arquivo;ni++;const r=await post({modo:'imagem',nome,base64:b.toString('base64')});if(!r.ok||r.sha256!==h)throw new Error('imagem '+nome);}
   for(const e of c.etapas)delete e.apoio;delete c.contas;const r=await linha(id,c);console.log(r.chave,r.n);n++;}}
 else throw new Error('tipo');
 console.log('linhas',n,'imagens',ni);})().catch(e=>{console.error('PAROU',e.message);process.exit(1);});
