// Carga dos casos revisados (final/*.json) para a tabela osce_casos: sobe as imagens e grava cada caso como rascunho.
// Uso: node carga.js [--ensaio] [id ...]. O token é lido de arquivo 0600 e nunca é impresso.
const fs=require('fs'),path=require('path'),cr=require('crypto');
const O=path.join(__dirname,'..'),ens=process.argv.includes('--ensaio'),ids=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const token=ens&&process.argv.includes('--local')?'':fs.readFileSync(path.join(__dirname,'.tok'),'utf8').trim(),pk=(fs.readFileSync('/home/user/endodirect/index.html','utf8').match(/sb_publishable_[A-Za-z0-9_-]+/)||[])[0];
const post=async b=>{for(let t=0;t<3;t++){const r=await fetch('https://eutizblmrcypzyqzczgq.supabase.co/functions/v1/gravar-diretriz',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+pk,apikey:pk},body:JSON.stringify(Object.assign({token},b))});const x=await r.text();if(r.status===200)return JSON.parse(x);if(t===2||r.status<500)throw new Error(r.status+' '+x.slice(0,300));await new Promise(z=>setTimeout(z,1500));}};
(async()=>{let ni=0;for(const f of fs.readdirSync(O+'/final').filter(x=>/\.json$/.test(x)).sort()){const c=JSON.parse(fs.readFileSync(O+'/final/'+f,'utf8'));if(ids.length&&!ids.includes(c.id))continue;
  for(const alvo of [c.caso].concat(c.etapas))for(const g of alvo.imagens||[]){const b=fs.readFileSync(path.join(O,g.arquivo)),h=cr.createHash('sha256').update(b).digest('hex'),nome=path.basename(g.arquivo,'.jpg')+'-'+h.slice(0,8)+'.jpg';
    g.src='https://auth.endodirect.com.br/storage/v1/object/public/endodirect-assets/osce/'+nome;delete g.arquivo;ni++;
    if(!ens){const r=await post({modo:'imagem',nome,base64:b.toString('base64')});if(!r.ok||r.sha256!==h)throw new Error('imagem '+nome);}}
  // `apoio` (trechos literais das fontes) e `contas` ficam só na pasta de trabalho: o professor lê as notas, não o rascunho da conferência.
  for(const e of c.etapas)delete e.apoio;delete c.contas;
  if(process.argv.includes('--local')){console.log(c.id,JSON.stringify(c).length);continue;}
  const r=await post({modo:'caso',caso:c,ensaio:ens});console.log(r.id,r.situacao,r.status,r.etapas||'');}
 console.log('imagens',ni);})().catch(e=>{console.error('PAROU',e.message);process.exit(1);});
