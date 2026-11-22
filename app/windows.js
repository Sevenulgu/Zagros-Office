'use strict';
/* Explorer starts the installed editor with a one-use encrypted file ticket. */
(()=>{
  const ticket=/^#oppna=([a-f0-9]{32})\.([a-f0-9]{64})\.([a-f0-9]{32})\.([a-f0-9]{64})$/;
  const unhex=x=>Uint8Array.from(x.match(/../g),h=>parseInt(h,16));
  const received=new Set();
  let pending=Promise.resolve();
  function readCarrier(id){
    return new Promise((resolve,reject)=>{
      const frame=document.createElement('iframe');frame.hidden=true;frame.title='Läser dokument';frame.setAttribute('sandbox','allow-scripts');
      const stop=()=>{clearTimeout(timer);window.removeEventListener('message',onMessage);frame.remove()};
      const fail=()=>{stop();reject(Error('Dokumentet kunde inte hämtas från Utforskaren. Dubbelklicka på filen igen eller välj Öppna fil.'))};
      const timer=setTimeout(fail,35000);
      function onMessage(e){
        if(e.source!==frame.contentWindow||e.data?.kind!=='skrivrum-inkorg-v1')return;
        const payload=e.data.payload;if(typeof payload!=='string'||payload.length>57*1024*1024){fail();return}
        stop();resolve(payload)
      }
      window.addEventListener('message',onMessage);frame.onerror=fail;frame.src='Inkorg/'+id+'.html';document.body.append(frame)
    })
  }
  async function receive(m){
    const [,id,key,iv,digest]=m,encoded=await readCarrier(id),encrypted=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',encrypted));
    if(!sum.every((b,i)=>b===parseInt(digest.slice(i*2,i*2+2),16)))throw Error('Öppna filen igen. Överföringen blev ofullständig.');
    const secret=await crypto.subtle.importKey('raw',unhex(key),'AES-CBC',false,['decrypt']);
    const bytes=await crypto.subtle.decrypt({name:'AES-CBC',iv:unhex(iv)},secret,encrypted),nameLen=new DataView(bytes).getInt32(0,true);
    if(nameLen<1||nameLen>1024||bytes.byteLength<4+nameLen)throw Error('Ogiltigt filnamn.');
    const name=new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes,4,nameLen));
    if(!/\.(docx|txt)$/i.test(name)||/[\\/\u0000]/.test(name))throw Error('Filformatet stöds inte.');
    await openFile(new File([new Uint8Array(bytes,4+nameLen)],name))
  }
  function handle(){const m=ticket.exec(location.hash);if(!m||received.has(m[1]))return;received.add(m[1]);try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
    pending=pending.then(()=>editorReady).then(()=>receive(m)).catch(e=>message('Filen kunde inte öppnas',e.message||String(e)))
  }
  window.addEventListener('hashchange',handle);handle()
})();
