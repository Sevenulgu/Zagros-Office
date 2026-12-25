'use strict';
// Local project library. File bindings are never transferred between projects.
const Work24=(()=>{
 const kind=()=>fileKind(doc),title=()=>short($('title').value);
 const names={word:'Skriv',xlsx:'Kalkyl',pptx:'Presentera'};
 const get=(k,f)=>{try{return JSON.parse(getItem(k))??f}catch{return f}};
 const put=(k,v)=>setItem(k,JSON.stringify(v));
 const div=(c='w24row')=>node('div',undefined,c);
 const note=t=>node('p',t,'w24note');
 function input(v='',type='text'){const i=node('input');i.type=type;i.value=v;return i}
 function select(items,v){const el=node('select');for(const entry of items)el.add(new Option(...(Array.isArray(entry)?[entry[1],entry[0]]:[entry,entry])));if(v!=null)el.value=v;return el}
 function btn(text,fn,primary=false){
   const b=button(text,protect(async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}finally{b.disabled=false}}),primary?'primary':'');
   b.type='button';return b;
 }
 function page(label,back=open){
   section(label);const box=div('w24');
   if(back){const line=div();line.append(btn('‹ Tillbaka',back),note(names[kind()]+'   /   '+title()));box.append(line)}
   body.append(box);body.scrollTop=0;return box;
 }
 function card(parent,label,sub,fn,ic='layout-template'){
   const b=btn('',fn);b.className='w24card';const txt=div('w24txt');
   txt.append(node('strong',label),node('small',sub));b.append(icon(ic),txt);parent.append(b);return b;
 }
 function open(){
   const p=page('Projekt och verktyg',null);
   const actions=[...Tools24.list(kind()),['Projekt','Sök i innehåll, samla filer och exportera',projects,'folder-open'],
    ['Delat urklipp','Återanvänd text mellan programdelarna',clipboard,'copy'],
    ['Spara och återställ','Säkerhetskopior och återställningspunkter',backup,'history'],
    ['Språkmodell','Lokal modell eller valbar molntjänst',Tools24.assistant,'wand'],
    ['Arbetsyta','Färgteman, täthet och egna genvägar',preferences,'palette'],
    ['Granska export','Jämför originalet med en Office-kopia',compareExport,'file-text'],
    ['Uppdateringar','Kontrollera utgåvan på GitHub',updates,'download']];
   const grid=div('w24grid'),fav=get('quick24',[]);
   const bar=div();for(const name of fav){const a=actions.find(a=>a[0]===name);if(a)bar.append(btn(name,a[2],true))}
   p.append(bar,grid);for(const a of actions)card(grid,...a);
 }
 const clips=[];
 function rememberClip(value){
   if(value?.trim()&&value!==clips[0]&&value.length<=100000){clips.unshift(value);clips.length=Math.min(12,clips.length)}
 }
 for(const ev of ['copy','cut'])document.addEventListener(ev,e=>{
   if(dialog.open||!doc||e.target.closest?.('input,textarea'))return;
   if(kind()==='word'&&ed.contains(getSelection()?.anchorNode))rememberClip(getSelection().toString());
   else if(kind()==='xlsx'&&e.target.closest?.('#suiteGrid'))rememberClip(e.clipboardData?.getData('text/plain'));
   else if(kind()==='pptx'&&e.target.closest?.('.slide-stage'))rememberClip(getSelection().toString()||SlideUI.toolsContext().item()?.text);
 });
 function clipboard(){
   const p=page('Delat urklipp');
   p.append(note('De senaste tolv texterna som kopierats i arbetsytan är tillgängliga under den här sessionen. Välj en för att kopiera igen.'),btn('Rensa urklippet i Zagros',()=>{clips.length=0;clipboard()}));
   for(const v of clips)card(p,v.slice(0,72),v.length+' tecken',async()=>{
     await navigator.clipboard.writeText(v);dialog.close();notify('Klistra in med Ctrl+V.');
   },'copy');
 }
 function home(){
   const row=div('w24row w24home');
   row.append(btn('Projekt och verktyg',open,true),btn('Sök i innehåll',projects),btn('Säkerhetskopiera',backup));
   body.append(row);
 }
 const palettes=[['','Midnight'],['light','Nordic Light'],['forest','Forest'],['graphite','Graphite'],['aurora','Aurora'],['contrast','Hög kontrast']];
 function apply(){document.body.classList.toggle('swap24',getItem('swap24')==='yes');document.body.dataset.palette=getItem('palette')||'';document.body.classList.toggle('tight24',getItem('tight24')==='yes')}
 function theme(v){ZagrosEnhancements.setTheme(['system','light'].includes(v)?v:'dark');setItem('palette',v==='system'?'':v);apply()}
 function preferences(){
   const p=page('Anpassa arbetsytan'),themes=div('w24grid');
   palettes.forEach(([v,label],i)=>{
     const b=btn(label,()=>{theme(v);preferences()});
     const dot=div('w24dot');dot.style.background=['#709fed','#e7f2ff','#55d69a','#959ca9','#b79bff','#ffdf00'][i];
     b.prepend(dot);b.setAttribute('aria-pressed',String((document.body.dataset.theme==='light'?'light':getItem('palette')||'')===v));themes.append(b);
   });
   const tight=input('','checkbox');tight.checked=getItem('tight24')==='yes';
   tight.onchange=()=>{setItem('tight24',tight.checked?'yes':'no');apply();resize()};
   const swap=input('','checkbox');swap.checked=getItem('swap24')==='yes';
   swap.onchange=()=>{setItem('swap24',swap.checked?'yes':'no');apply();resize()};
   p.append(themes,field('Kompakt verktygsfält',tight),field('Byt plats på sidopanelerna på bred skärm',swap),node('h3','Genvägar i den här programdelen'));
   const fav=get('quick24',[]);
   for(const [name] of Tools24.list(kind())){
     const c=input('','checkbox');c.checked=fav.includes(name);c.onchange=()=>put('quick24',[...get('quick24',[]).filter(n=>n!==name),...(c.checked?[name]:[])]);p.append(field(name,c));
   }
   const key='profile24-'+kind();
   const profile=input('');profile.placeholder='Exempelvis Undervisning';
   const existing=get(key,[]),pick=select(existing.map(x=>x.name));
   p.append(field('Namn på arbetsyta',profile),btn('Spara arbetsyta',()=>{
     const name=profile.value.trim();if(!name)return;
     put(key,[...existing.filter(x=>x.name!==name),{name,palette:getItem('palette')||getItem('theme')||'light',swap:getItem('swap24'),tight:getItem('tight24'),quick:get('quick24',[])}]);preferences();
   }));
   if(existing.length)p.append(field('Sparade arbetsytor',pick),btn('Använd arbetsyta',()=>{
     const x=existing.find(x=>x.name===pick.value);put('quick24',x.quick);setItem('swap24',x.swap||'no');setItem('tight24',x.tight||'no');theme(x.palette);preferences();
   }));
 }
 function text(d){
   const m=d.layout.suite;
   if(!m){
     if(d===doc)return plain();
     const t=node('template');t.innerHTML=d.html;
     return [...t.content.childNodes].map(n=>n.textContent).join('\n');
   }
   if(m.sheets)return m.sheets.map(s=>[s.name,...Object.entries(s.cells).map(([k,c])=>k+' '+(c.formula?'='+c.formula:c.value??''))].join('\n')).join('\n');
   return m.slides.map((s,i)=>[i+1,...s.objects.map(o=>o.rows?.map(r=>r.join(' · ')).join('\n')||o.text),s.notes].filter(Boolean).join('\n')).join('\n\n');
 }
 async function storeNew(items){
   if(!db)throw Error('Lokal lagring krävs.');
   await saveDraft();
   await new Promise((ok,no)=>{
     const tx=db.transaction(['docs','index'],'readwrite');
     tx.oncomplete=ok;tx.onabort=()=>no(tx.error||Error('Kunde inte spara projektet.'));
     try{for(const d of items){d.rev=1;tx.objectStore('docs').add(d);tx.objectStore('index').add(infoFor(d))}}catch(e){tx.abort();no(e)}
   });
   library=await all();refreshList();
 }
 const current=async id=>id===doc.id?doc:fetchDoc(id);
 function side(d){
   $('ref24')?.remove();const el=div('ref24');el.id='ref24';
   el.append(btn('Stäng jämförelse',()=>{el.remove();resize()}),node('h3',d.name),node('pre',text(d)));
   document.body.append(el);dialog.close();resize();
 }
 function projects(filter=''){
   const p=page('Projekt'),project=input(doc.project||''),items=[infoFor(doc),...library.filter(i=>i.id!==doc.id)];
   const choices=[...new Set(items.map(i=>i.project).filter(Boolean))].sort();
   const pick=select([['','Alla projekt'],...choices],filter),search=input('','search'),results=div('w24list');
   const row=div();project.maxLength=80;
   row.append(field('Projekt för öppet dokument',project),btn('Spara',async()=>{
     doc.project=project.value.trim();dirty=true;await saveDraft();projects(doc.project);
   },true));
   const controls=div();controls.append(field('Filtrera',pick),field('Sök i rubriker och innehåll',search));
   const acts=div();p.append(row,controls,acts,results);
   let seq=0,timer;
   async function render(){
     const run=++seq,q=search.value.toLocaleLowerCase('sv').trim();
     const list=items.filter(d=>!pick.value||d.project===pick.value);
     results.replaceChildren();acts.replaceChildren();
     if(pick.value){
       acts.append(btn('Sök och ersätt i textkopior',()=>replaceProject(list,pick.value)),
         btn('Lägg dokumentet här',async()=>{doc.project=pick.value;dirty=true;await saveDraft();projects(doc.project)}),
         btn('Exportera projekt som ZIP',async()=>{
           const zip=await ZagrosEnhancements.exportBackupZip({ids:list.map(x=>x.id),blob:true});
           Fieldwork.download(zip,'Zagros-Projekt.zip');
         }));
     }
     for(const i of list){
       const meta=[i.name,i.project,i.diskName].join(' ');
       let sub=i.project||'Utan projekt';
       if(q&&!meta.toLocaleLowerCase('sv').includes(q)){
         const d=await current(i.id);if(!d)continue;
         const s=text(d),pos=s.toLocaleLowerCase('sv').indexOf(q);
         if(pos<0)continue;sub=s.slice(Math.max(0,pos-20),pos+75);
       }
       if(run!==seq||!p.isConnected)return;
       const r=div();r.append(btn(i.name,async()=>{dialog.close();await choose(i.id)}),note(names[fileKind(i)]+' · '+sub),
        btn('Visa bredvid',async()=>side(await current(i.id))),btn('Använd som mall',async()=>{
          const d=await current(i.id),n=makeDoc('Kopia – '+d.name,d===doc?ed.innerHTML:d.html);
          for(const k of ['layout','suiteSource','suiteAssets','wordSource','externalWord','fileWarnings','project'])if(d[k]!=null)n[k]=structuredClone(d[k]);
          dialog.close();await addDoc(n);
        }));
       results.append(r);
     }
     if(run===seq&&!results.children.length)results.append(note('Inga matchande dokument.'));
   }
   pick.onchange=protect(render);search.oninput=()=>{seq++;clearTimeout(timer);timer=setTimeout(protect(render),160)};
   protect(render)();
 }
 function replaceProject(list,project){
   const p=page('Sök och ersätt i projektet',()=>projects(project)),q=input(),replacement=input(),out=div('w24txt');
   q.oninput=replacement.oninput=()=>out.replaceChildren();
   p.append(note('Söker exakt inom varje textdel i Skriv. Endast nya kopior ändras. Kontrollera formatering och sidlayout efteråt.'),
     field('Sök efter',q),field('Ersätt med',replacement),btn('Visa träffar',async()=>{
       const search=q.value,value=replacement.value;
       if(!search||search===value)throw Error('Ange en söktext och en annan ersättning.');
       const copies=[];
       for(const entry of list.filter(x=>fileKind(x)==='word')){
         const d=await current(entry.id);if(!d)continue;
         const root=node('template');root.innerHTML=d===doc?ed.innerHTML:d.html;
         const walker=document.createTreeWalker(root.content,NodeFilter.SHOW_TEXT);let count=0;
         while(walker.nextNode()){
           const n=walker.currentNode;
           if(n.parentElement?.closest('[contenteditable=false],script,style,[data-control]'))continue;
           const hits=n.data.split(search).length-1;if(!hits)continue;
           if(n.data.length+hits*value.length>2000000)throw Error('Ersättningen är för stor.');
           count+=hits;n.data=n.data.replaceAll(search,()=>value);
         }
         if(!count)continue;
         const copy=makeDoc(d.name+' – bearbetad',root.innerHTML);
         copy.project=project;copy.layout=structuredClone(d.layout);delete copy.layout.track24;
         copies.push({copy,count});
       }
       if(search!==q.value||value!==replacement.value)return;
       out.replaceChildren(node('pre',copies.map(r=>r.copy.name+' · '+r.count+' träffar').join('\n')||'Inga träffar.'));
       if(copies.length)out.append(btn(copies.length===1?'Skapa en kopia':'Skapa '+copies.length+' kopior',async()=>{
         await storeNew(copies.map(x=>x.copy));projects(project);
       },true));
     }),out);
 }
 const bytes=s=>new TextEncoder().encode(s);
 async function crypt(data,password,read=false){
   if(!read&&password.length<12)throw Error('Välj minst 12 tecken. Förlorade lösenord kan inte återställas.');
   const header=bytes('ZAG24'),buf=new Uint8Array(await data.arrayBuffer());
   if(read&&!header.every((x,i)=>buf[i]===x))throw Error('Välj en krypterad Zagros-kopia.');
   const salt=read?buf.slice(5,21):crypto.getRandomValues(new Uint8Array(16));
   const iv=read?buf.slice(21,33):crypto.getRandomValues(new Uint8Array(12));
   const material=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveKey']);
   const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   const mode={name:'AES-GCM',iv,additionalData:header};
   if(!read)return new Blob([header,salt,iv,await crypto.subtle.encrypt(mode,key,buf)]);
   try{return new Blob([await crypto.subtle.decrypt(mode,key,buf.slice(33))])}catch{throw Error('Fel lösenord eller skadad säkerhetskopia.')}
 }
 let folder,busy=false;
 async function copyFolder(){
   if(!folder||busy)return;busy=true;
   try{
     const zip=await ZagrosEnhancements.exportBackupZip({blob:true});
     const handle=await folder.getFileHandle('Zagros-'+new Date().toISOString().replaceAll(':','-')+'.zip',{create:true});
     const dest=await handle.createWritable();await dest.write(zip);await dest.close();notify('Säkerhetskopian sparades.');
   }finally{busy=false}
 }
 let schedule;
 function backup(){
   const p=page('Spara och återställ'),pass=input('','password'),file=input('','file');
   const days=select([['7','7 dagar'],['30','30 dagar'],['90','90 dagar']],getItem('keepDays')||'30');
   days.onchange=()=>setItem('keepDays',days.value);file.accept='.zag24';
   p.append(note('Upp till 20 återställningspunkter per dokument, inom lagringsgränsen. Äldre punkter rensas vid nästa nya punkt.'),field('Behåll punkter i',days),
     btn('Öppna versionshistorik',ZagrosEnhancements.openSnapshots),
     node('h3','Hela dokumentbiblioteket'),btn('Spara vanlig ZIP',()=>ZagrosEnhancements.exportBackupZip()),
     btn('Öppna projekt eller ZIP-kopia',ZagrosEnhancements.importBackupZip));
   if(window.showDirectoryPicker)p.append(btn(folder?'Stäng av automatiska kopior':'Välj mapp för automatisk ZIP varje timme',async()=>{
      if(folder){folder=null;clearInterval(schedule)}else{
        folder=await showDirectoryPicker({mode:'readwrite'});
        try{await copyFolder()}catch(e){folder=null;throw e}
        schedule=setInterval(()=>copyFolder().catch(()=>notify('Automatisk säkerhetskopia misslyckades.')),3600000);
      }backup();
   }),note('Sparar okrypterade kopior i vald mapp under den här sessionen. Rensa äldre kopior själv.'));
   p.append(node('h3','Krypterad kopia'),field('Lösenord, minst 12 tecken',pass),note('Förvara lösenordet separat. Krypteringen gäller kopian, lokala utkast finns kvar.'),
    btn('Kryptera och hämta',async()=>{
      const pwd=pass.value;pass.value='';
      const data=await crypt(await ZagrosEnhancements.exportBackupZip({blob:true}),pwd);
      Fieldwork.download(data,'Zagros-'+Date.now()+'.zag24');
    },true),field('Egen krypterad kopia',file),
    btn('Återställ som nya dokument',async()=>{
      if(!file.files.length)throw Error('Välj fil först.');
      const zip=await crypt(file.files[0],pass.value,true);pass.value='';
      await ZagrosEnhancements.restoreBackupBlob(zip,true);dialog.close();
    }));
 }
 async function compareExport(){
   const p=page('Före och efter export'),d=doc,m=d.layout.suite,n=makeDoc();
   p.append(note('Jämför läsbart innehåll. Layouten i mottagarens program kan skilja sig.'));
   if(m)await PapyraSuite.importInto(n,await PapyraSuite.exportFile(d,m),m.kind);
   else{
     const root=ed.cloneNode(true),copy=d.wordSource&&await PapyraFiles.patchOriginal(d.wordSource,root,d.layout);
     n.html=(await Word.read(copy||await Word.write(root,title(),d.layout))).html;
   }
   const row=div('w24grid');for(const [heading,item] of [['Original',d],['Återläst kopia',n]]){
     const col=div('w24txt');col.append(node('strong',heading),node('pre',text(item).slice(0,60000)));row.append(col);
   }
   sync(row);p.append(row,btn('Kontrollera struktur och innehåll',ZagrosPro.verify));
 }
 function sync(row){const [a,b]=row.querySelectorAll('pre');for(const [x,y] of [[a,b],[b,a]])x.onscroll=()=>{if(x.matches(':hover,:focus'))y.scrollTop=x.scrollTop}}
 function updateCard(){
   const card=node('div'),copy=node('div'),badge=$('releaseNotice');
   card.id='updateCard2511';card.dataset.phase=badge.dataset.phase;
   copy.append(node('strong',badge.title),node('small','Zagros Office  ·  '+PapyraRelease.version));
   card.append(badge.querySelector('svg').cloneNode(true),copy);
   return card;
 }
 let checking;
 function updateCheck(){
   if(checking)return checking;
   Zagros252.release('','checking');
   checking=readRelease().catch(error=>{
     Zagros252.release('','failed',error.message);
     return error.message;
   }).finally(()=>{checking=null});
   return checking;
 }
 async function readRelease(){
   const r=await fetch('https://api.github.com/repos/Sevenulgu/Zagros-Office/releases/latest',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error('Kunde inte läsa den offentliga utgåvan. Ett privat projekt kräver inloggning på GitHub.');
   const release=await r.json();
   if(release.draft||release.prerelease)throw Error('Ingen stabil utgåva hittades.');
   const tag=release.tag_name?.replace(/^v/,'');
   if(!/^\d+\.\d+\.\d+$/.test(tag))throw Error('Okänd version.');
   const newer=tag.localeCompare(PapyraRelease.version,'en',{numeric:true})>0;
   window.Zagros252?.release(newer?tag:'','web');
   return newer?'Ny version finns · '+tag:'Du har den senaste versionen.';
 }
 function nativeUpdates(){
   const p=page('Programuppdateringar'),enabled=input('','checkbox');
   const result=note('Läser inställningar …'),connection=note('');
   result.setAttribute('role','status');
   const bridge=window.chrome.webview;
   let polling,closed=false;
   function stop(){closed=true;clearTimeout(polling)}
   dialog.addEventListener('close',stop,{once:true});
   const check=btn('Sök och hämta nu',()=>send('check'),true);
   const connect=btn('Anslut GitHub',()=>send('connect'));
   const forget=btn('Ta bort åtkomst',()=>send('forget'));
   function send(action){
     if(!p.isConnected||closed)return;
     clearTimeout(polling);
     const id=uid();
     return new Promise(resolve=>{
       const end=()=>{clearTimeout(timeout);bridge.removeEventListener('message',receive);resolve()};
       const timeout=setTimeout(()=>{end();result.textContent='Starta om Zagros Office och försök igen.'},action==='connect'?300000:10000);
       function receive(event){
         if(typeof event.data!=='string'||!event.data.startsWith('updates|'+id+'|'))return;
         end();
         if(!p.isConnected||closed)return;
         const [,,on,auth,busy,message]=event.data.split('|');
         enabled.checked=on==='1';
         check.hidden=!enabled.checked||busy==='1'||event.data.endsWith('|ready');
         enabled.disabled=false;
         forget.hidden=auth!=='1';
         connect.textContent=auth==='1'?'Byt GitHub-token':'Anslut GitHub';
         connection.textContent=auth==='1'?'En GitHub-token är sparad för ditt Windows-konto.':'Privat projekt? Anslut GitHub en gång på den här datorn. Välj endast Zagros-Office och Contents med läsbehörighet.';
         result.textContent=message;
         if(busy==='1'&&enabled.checked)polling=setTimeout(()=>send('status'),1000);
       }
       bridge.addEventListener('message',receive);
       bridge.postMessage('updates|'+id+'|'+action);
     });
   }
   enabled.disabled=true;
   enabled.onchange=()=>{enabled.disabled=true;send(enabled.checked?'on':'off')};
   const row=div();
   row.append(connect,forget,btn('Skapa token på GitHub',()=>window.open('https://github.com/settings/personal-access-tokens/new','_blank','noopener')));
   p.append(updateCard(),
     field('Uppdatera automatiskt',enabled),
     note('Windows söker på GitHub vid start och var sjätte timme. Nya publicerade versioner hämtas i bakgrunden och installeras när du stänger programmet. Dina dokument skickas aldrig med.'),
     result,check,node('h3','Åtkomst till GitHub'),connection,row,
     btn('Visa senaste utgåvan',()=>window.open('https://github.com/Sevenulgu/Zagros-Office/releases/latest','_blank','noopener')));
   send('status');
 }
 function updates(){
   if(window.chrome?.webview)return nativeUpdates();
   const p=page('Programuppdateringar'),c=input('','checkbox'),result=note('');
   c.checked=getItem('updates')==='yes';c.onchange=()=>{setItem('updates',c.checked?'yes':'no');Zagros252.release('',c.checked?'idle':'off')};
   p.append(updateCard(),note('Kontrollen kontaktar GitHub utan dokument eller inloggning.'),field('Kontrollera vid start och var sjätte timme',c),
    btn('Sök nu',async()=>{result.textContent=await updateCheck()}),result,btn('Öppna utgivningssidan',ZagrosEnhancements.checkUpdates));
 }
 if(!window.chrome?.webview){
   const checkPublic=()=>{if(getItem('updates')==='yes')updateCheck().catch(()=>{})};
   editorReady.then(checkPublic);
   setInterval(checkPublic,6*60*60*1000);
 }
 apply();
 function savePosition(){
   if(!doc||kind()!=='word')return;
   const sel=getSelection(),path=[];let n=sel.focusNode;
   if(!n||!ed.contains(n))return;
   while(n!==ed){path.unshift([...n.parentNode.childNodes].indexOf(n));n=n.parentNode}
   put('position-'+doc.id,{top:$('desk').scrollTop,zoom,zoomMode,path,pos:sel.focusOffset});
 }
 document.addEventListener('draftleaving',savePosition);window.addEventListener('pagehide',savePosition);
 document.addEventListener('draftmounted',()=>{
   $('ref24')?.remove();const d=doc,k=get('position-'+doc.id);
   if(kind()!=='word'||!k)return;
   requestAnimationFrame(()=>{
     if(doc!==d||version||dialog.open)return;
     const n=k.path.reduce((el,i)=>el?.childNodes[i],ed);
     if(n&&k.pos<=(n.length??n.childNodes.length))getSelection().collapse(n,k.pos);
     zoom=k.zoom;zoomMode=k.zoomMode;resize();$('desk').scrollTop=k.top;
   });
 });
 document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.shiftKey&&e.code==='KeyP'&&!e.altKey&&!dialog.open){
   e.preventDefault();e.stopImmediatePropagation();open();
 }},true);
 return {updates,rememberClip,page,btn,card,note,select,input,div,open,home,text,preferences,projects,storeNew,crypt,kind,title,sync,backup};
})();
