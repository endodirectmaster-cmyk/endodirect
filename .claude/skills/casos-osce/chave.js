// Gera a chave de uso único (arquivo 0600, nunca impressa) e mostra só o sha256 e o prazo. Uso: node chave.js [minutos]
const fs=require('fs'),c=require('crypto'),p=__dirname+'/.tok',t=c.randomBytes(32).toString('hex');fs.writeFileSync(p,t,{mode:0o600});
console.log('TOKEN_SHA',c.createHash('sha256').update(t).digest('hex'));console.log('PRAZO',Date.now()+(Number(process.argv[2]||40))*60000);
