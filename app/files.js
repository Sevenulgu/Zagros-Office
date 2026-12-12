'use strict';
const PapyraFiles=(()=>{
  const fileTypes=[{description:'Dokument, presentationer, kalkylblad, CSV och Markdown',accept:{[docxType]:['.docx'],'application/vnd.openxmlformats-officedocument.presentationml.presentation':['.pptx'],'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['.xlsx'],'text/plain':['.txt'],'text/csv':['.csv'],'text/markdown':['.md','.markdown'],...Object.fromEntries([['odt','text'],['ods','spreadsheet'],['odp','presentation']].map(([ext,type])=>['application/vnd.oasis.opendocument.'+type,['.'+ext]]))}}];
  const utf=new TextEncoder(),sessions=new Map();
  window.addEventListener("pagehide",e=>{if(!e.persisted)for(const b of sessions.values())fetch("http://127.0.0.1:"+b.port+"/dokument",{method:"DELETE",headers:{"X-Papyra-Key":b.key},keepalive:true,credentials:"omit"}).catch(()=>{})});
  async function hash(bytes){const a=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('')}
  const fingerprint=(html,layout,name)=>hash(utf.encode(JSON.stringify([html,layout,name])));
  function parseCsvText(raw){
    const text=raw.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
    const firstLine=text.split('\n').find(l=>l.trim())||'';
    const counts=[';',',','\t'].map(sep=>[sep,(firstLine.match(new RegExp(sep==='\t'?'\t':sep,'g'))||[]).length]).sort((a,b)=>b[1]-a[1]);
    const sep=counts[0][1]>0?counts[0][0]:';';
    let quoted=false,field='',row=[],rows=[];
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(quoted){
        if(ch==='"'&&text[i+1]==='"'){field+='"';i++}
        else if(ch==='"'){quoted=false}
        else field+=ch;
      }else if(ch==='"'&&field===''){quoted=true}
      else if(ch===sep){row.push(field);field=''}
      else if(ch==='\n'){row.push(field);rows.push(row);row=[];field=''}
      else field+=ch;
    }
    if(field||row.length){row.push(field);rows.push(row)}
    return rows.filter(r=>r.some(v=>v!==''));
  }
  function inlineMarkdown(text){
    const frag=document.createDocumentFragment();
    const rx=/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\n]+\))/g;
    let pos=0,m;
    while((m=rx.exec(text))){
      if(m.index>pos)frag.append(text.slice(pos,m.index));
      const tok=m[0];
      if(tok.startsWith('**')){frag.append(node('strong',tok.slice(2,-2)))}
      else if(tok.startsWith('*')){frag.append(node('em',tok.slice(1,-1)))}
      else if(tok.startsWith('`')){const c=node('span',tok.slice(1,-1));c.style.fontFamily='Consolas, "Courier New", monospace';c.style.backgroundColor='#eef1f5';frag.append(c)}
      else{const lm=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);if(lm&&Word.href(lm[2])){const a=node('a',lm[1]);a.href=lm[2];frag.append(a)}else frag.append(tok)}
      pos=m.index+tok.length;
    }
    if(pos<text.length)frag.append(text.slice(pos));
    return frag;
  }
  function markdownToHtml(raw){
    const root=node('div');let list=null,tbl=null;
    for(const line of raw.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').split('\n')){
      const h=/^(#{1,3})\s+(.+)$/.exec(line),li=/^(-|\*|\d+\.)\s+(.+)$/.exec(line),bq=/^>\s?(.*)$/.exec(line);
      if(!li)list=null;
      if(/^\|.*\|$/.test(line.trim())){
        if(!/^\s*\|[\s|:\-]+\|\s*$/.test(line)){
          const head=!tbl;if(head){tbl=node('table');tbl.dataset.look='bands';root.append(tbl)}
          const row=tbl.insertRow();line.trim().slice(1,-1).split('|').forEach(v=>{const cell=node(head?'th':'td');cell.append(inlineMarkdown(v.trim()));row.append(cell)});
        }continue;
      }
      tbl=null;
      if(/^\s*(?:---|\*\*\*|___)\s*$/.test(line)){const hr=node('hr');hr.className='horizontal-rule';root.append(hr)}
      else if(h){const el=node('h'+h[1].length);el.append(inlineMarkdown(h[2]));root.append(el)}
      else if(bq){const el=node('blockquote');el.append(inlineMarkdown(bq[1]));root.append(el)}
      else if(li){const tag=/\d/.test(li[1])?'ol':'ul';if(list?.localName!==tag){list=node(tag);if(tag==='ol')list.start=parseInt(li[1],10);root.append(list)}const item=node('li');item.append(inlineMarkdown(li[2]));list.append(item)}
      else if(line.trim()){const p=node('p');p.append(inlineMarkdown(line));root.append(p)}
    }
    return root.innerHTML||blank;
  }
  async function disk(h,method='GET',blob,stamp){
    const headers={'X-Papyra-Key':h.key};if(stamp)headers['X-Papyra-Version']=stamp;
    let r;try{r=await fetch('http://127.0.0.1:'+h.port+'/dokument',{method,headers,body:blob,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})}
    catch{throw Error('Kontakten med originalfilen har stängts. Öppna filen igen från Utforskaren för att återansluta.')}
    if(!r.ok)throw Error(r.status===409?'Originalfilen har ändrats i ett annat program. Dina ändringar finns kvar här. Använd Spara som eller öppna originalet på nytt.':r.status===404?'Originalfilen har flyttats eller tagits bort.':'Originalfilen kunde inte läsas eller skrivas. Kontrollera behörigheten och om filen är låst.');
    const version=r.headers.get('X-Papyra-Version');if(!/^[a-f0-9]{64}$/.test(version))throw Error('Ofullständigt svar från filen.');
    if(method==='PUT')return version;
    const name=new TextDecoder().decode(Uint8Array.from(atob(r.headers.get('X-Papyra-Name')),ch=>ch.charCodeAt(0)));
    return {file:new File([await r.blob()],name),stamp:version}
  }
  function formatOf(bytes,decoded){
    const bom=bytes[0]===239&&bytes[1]===187&&bytes[2]===191?'utf8bom':bytes[0]===255&&bytes[1]===254?'le':bytes[0]===254&&bytes[1]===255?'be':'';
    let encoding=bom||'utf8';if(!bom)try{new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{encoding='1252'}
    return {encoding,newline:decoded.match(/\r\n|\r|\n/)?.[0]||'\r\n'}
  }
  function textBlob(root,fmt,auto=false){
    const el=root.cloneNode(true);for(const br of el.querySelectorAll('br:only-child'))br.remove();
    const s=[...el.childNodes].map(p=>{const copy=p.cloneNode(true);if(copy.querySelectorAll)for(const br of copy.querySelectorAll('br'))br.replaceWith('\n');return copy.textContent}).join('\n').replace(/\u200b/g,'').replace(/\r\n|\n|\r/g,fmt?.newline||'\r\n');
    if(fmt?.encoding==='le'||fmt?.encoding==='be'){const le=fmt.encoding==='le',out=new DataView(new ArrayBuffer((s.length+1)*2));out.setUint16(0,0xfeff,le);for(let i=0;i<s.length;i++)out.setUint16(2+i*2,s.charCodeAt(i),le);return new Blob([out.buffer])}
    if(fmt?.encoding==='1252'){
      const dec=new TextDecoder('windows-1252'),map=new Map(Array.from({length:256},(_,i)=>[dec.decode(Uint8Array.of(i)),i]));
      if([...s].every(ch=>map.has(ch)))return new Blob([Uint8Array.from([...s],ch=>map.get(ch))]);
      if(auto)throw Error('Välj Spara för att byta till Unicode.');
      if(!confirm('Nya tecken kräver Unicode. Spara textfilen i UTF-8?'))throw new DOMException('Avbrutet','AbortError')
    }
    return new Blob([!fmt||fmt.encoding==='utf8bom'?'\uFEFF':'',s],{type:'text/plain;charset=UTF-8'})
  }
  async function same(a,b){if(!a||!b||a.kind!==b.kind)return false;if(a.kind==='native')return a.identity===b.identity;return a.kind==='picker'&&a.handle.isSameEntry(b.handle)}
  async function find(binding,name){
    if(!binding||!db)return null;
    for(const meta of [doc,...library.filter(d=>d.id!==doc?.id)].filter(Boolean)){
      if(meta!==doc&&meta.diskName!==name)continue;const d=meta===doc?doc:await fetchDoc(meta.id);
      if(await same(d?.binding,binding))return d
    }return null
  }
  let opening=Promise.resolve();
  function open(file,binding,stamp){
    const task=opening.then(()=>openFileNow(file,binding,stamp));opening=task.catch(()=>{});return task;
  }
  async function openFileNow(f,binding,stamp){
    if(!f)return;
    const odf=f.name.match(/\.(odt|ods|odp)$/i)?.[1].toLowerCase();const txt=/\.txt$/i.test(f.name);const md=/\.(md|markdown)$/i.test(f.name);const csv=/\.csv$/i.test(f.name);const suite=f.name.match(/\.(pptx|xlsx)$/i)?.[1].toLowerCase();if(!odf&&!txt&&!md&&!csv&&!suite&&!/\.docx$/i.test(f.name))throw Error('Välj DOCX, TXT, MD, CSV, PPTX, XLSX, ODT, ODS eller ODP.');
    if(f.size>(suite==='pptx'||odf==='odp'?OfficePackage.presentationLimit:(txt||md||csv?12:40)*1024*1024))throw Error('Dokumentet är för stort.');
    const bytes=await f.arrayBuffer();stamp=stamp||await hash(bytes);const old=await find(binding,f.name);
    if(old&&old.diskStamp===stamp){if(old!==doc){await choose(old.id);if(doc.id!==old.id)return}doc.binding=binding;dirty=true;await saveDraft();status();return}
    const name=f.name.replace(/\.(docx|txt|md|markdown|csv|pptx|xlsx|odt|ods|odp)$/i,'');const next=makeDoc(name);next.original=csv||md?'':f.name;next.binding=csv||md?null:(binding||{kind:'relink'});next.diskStamp=stamp;
    if(old){
      const hasEdits=old.diskState!==await fingerprint(old===doc?ed.innerHTML:old.html,old.layout,old===doc?short($('title').value):old.name);
      if(hasEdits&&!await confirmModal('Filkonflikt','Filen på disken och din arbetsversion har båda ändrats. Vill du läsa in diskens version och ersätta arbetsversionen?','Ersätt',true))return;
      if(old===doc&&dirty)await saveDraft();next.id=old.id;next.rev=old.rev
    }
    if(odf){await OpenDocument.read(next,f,odf)}
    else if(suite){await PapyraSuite.importInto(next,f,suite)}
    else if(csv){
      const text=await readTextFile(f),rows=parseCsvText(text);
      await PapyraSuite.importInto(next,await OfficePackage.blank('xlsx'),'xlsx');
      const sh=next.layout.suite.sheets[0];sh.name=name.slice(0,31)||'CSV';
      let count=0;
      for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
        const val=rows[r][c];if(val==='')continue;
        if(count>=500000||r>=1048576||c>=16384)throw Error('CSV-filen ryms inte i ett kalkylblad. Dela filen och öppna igen.');
        const cell=SheetCalc.input(val);
        if(r===0&&typeof cell.value==='string')cell.fmt={bold:true,fill:'#e4f2eb'};
        sh.cells[SheetCalc.address(r+1,c+1)]=cell;count++;
      }
    }
    else if(md){const t=await readTextFile(f);next.html=markdownToHtml(t)}
    else if(txt){const t=await readTextFile(f);next.txtFormat=formatOf(new Uint8Array(bytes),t);const holder=node('div');for(const line of t.split(/\r\n|\n|\r/)){const p=node('p',line);if(!line)p.append(node('br'));holder.append(p)}next.html=holder.innerHTML}
    else{const imported=await Word.read(f);next.html=imported.html;next.layout=imported.layout;next.fileWarnings=imported.warnings;next.externalWord=!!imported.externalWord;
      if(next.externalWord||next.fileWarnings?.length)next.wordSource=f.slice(0,f.size);
    }
    next.diskState=await fingerprint(next.html,next.layout,next.name);await addDoc(next);
    if(doc!==next)return;fileRevision=version;status();if(next.fileWarnings?.length)notify('Dokumentet innehåller '+next.fileWarnings.join(', ')+'.');else notify('Öppnat · '+f.name)
  }
  const nativeHost=window.chrome?.webview;
  const pendingDialogs=new Map();
  nativeHost?.addEventListener('message',event=>{
    if(typeof event.data!=='string')return;
    if(event.data.startsWith('openfile|')){
      const b=readTicket(event.data.slice(9));
      if(b){sessions.set(b.key,b);protect(async()=>{const data=await disk(b);await editorReady;await open(data.file,b,data.stamp)})()}
      return;
    }
    const [id,value,name]=event.data.split('|'),pending=pendingDialogs.get(id);if(!pending)return;
    pendingDialogs.delete(id);
    if((value==='copied'&&pending.clipboard)||(value==='pdfsaved'&&pending.pdf))pending.resolve(name?decodeURIComponent(name):'');
    else if(value==='cancel')pending.reject(new DOMException('Avbrutet','AbortError'));
    else if(value==='error')pending.reject(Error(decodeURIComponent(name)));
    else{const b=readTicket(value);if(!b){pending.reject(Error('Ogiltigt filsvar.'));return}b.name=decodeURIComponent(name);sessions.set(b.key,b);pending.resolve(b)}
  });
  function fileDialog(mode,name=''){const id=uid();return new Promise((resolve,reject)=>{pendingDialogs.set(id,{resolve,reject});nativeHost.postMessage([mode,id,encodeURIComponent(name)].join('|'))})}
  async function exportPdf(){
    const suggested=cleanName($('title').value)+'.pdf';
    if(!nativeHost){window.print();return false}
    const id=uid();
    const saved=await new Promise((resolve,reject)=>{
      pendingDialogs.set(id,{resolve,reject,pdf:true});
      nativeHost.postMessage(['exportpdf',id,encodeURIComponent(suggested)].join('|'));
    });
    notify('PDF exporterad'+(saved?' · '+saved:'')+'.');
    return true;
  }
  function exportCsv(book,sheet,sep=';'){
    const calc=SheetCalc.engine(book),keys=Object.keys(sheet.cells);
    if(!keys.length)throw Error('Bladet innehåller inga celler att exportera.');
    let maxR=1,maxC=1;
    for(const k of keys){const p=SheetCalc.coords(k);if(p){maxR=Math.max(maxR,p.row);maxC=Math.max(maxC,p.col)}}
    const lines=[];
    for(let r=1;r<=maxR;r++){
      const cols=[];
      for(let c=1;c<=maxC;c++){
        const k=SheetCalc.address(r,c),res=calc(sheet,k),v=res.value==null?'':String(res.value);
        cols.push(/[;"',\r\n\t]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v);
      }
      lines.push(cols.join(sep));
    }
    const blob=new Blob(['\ufeff',lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
    Fieldwork.download(blob,cleanName(sheet.name||$('title').value)+'.csv');
    notify('CSV-filen har exporterats.');
  }
  async function pick(){if(nativeHost){const b=await fileDialog("open");const read=await disk(b);return open(read.file,b,read.stamp)}if(!window.showOpenFilePicker){if(location.protocol==='file:'&&/(?:Skrivrum|Zagros(?:%20| )Office)\.html$/i.test(location.pathname))location.href='zagros-office-open:choose';else $('file').click();return}
    let handle;try{[handle]=await showOpenFilePicker({types:fileTypes,multiple:false})}catch(e){if(e.name==='AbortError')return;if(location.protocol==='file:'&&/(?:Skrivrum|Zagros(?:%20| )Office)\.html$/i.test(location.pathname)){location.href='zagros-office-open:choose';return}throw e}await open(await handle.getFile(),{kind:'picker',handle})
  }
  // Preserve the original OOXML package for text-only changes that can be
  // aligned with its text runs. Unsupported document parts stay byte-identical.
  async function patchOriginal(file,root,layout){
    const old=await Word.read(file);const {track24,links24,refs24,...printLayout}=layout;
    if(JSON.stringify(old.layout)!==JSON.stringify(printLayout))return null;
    const before=node('div');before.innerHTML=old.html;
    const after=node('div');after.innerHTML=root.innerHTML;
    function leaves(el){const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),out=[];let next;while(next=walker.nextNode())out.push(next);return out}
    const newRuns=leaves(after),oldRuns=leaves(before);if(oldRuns.length!==newRuns.length)return null;
    const edits=[];for(let i=0;i<newRuns.length;i++){const a=oldRuns[i],b=newRuns[i];if(a.data!==b.data)edits.push([i,b.data]);b.data=a.data}
    if(after.innerHTML!==before.innerHTML)return null;
    if(!edits.length)return file;
    const zip=await JSZip.loadAsync(await file.arrayBuffer()),entry=zip.file('word/document.xml');if(!entry)return null;
    const xml=new DOMParser().parseFromString(await entry.async('string'),'application/xml'),xmlRuns=[...xml.getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main','t')];
    if(xmlRuns.length!==oldRuns.length||xmlRuns.some((n,i)=>n.textContent!==oldRuns[i].data))return null;
    for(const [i,value] of edits){xmlRuns[i].textContent=value;xmlRuns[i].setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')}
    zip.file('word/document.xml',new XMLSerializer().serializeToString(xml));
    return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:docxType})
  }
  async function save(as=false,txt=mainIsText(),auto=false){
    if(writing)return;writing=true;
    try{
      const target=doc,v=version,layout=structuredClone(target.layout),name=short($('title').value),root=ed.cloneNode(true),key=await fingerprint(root.innerHTML,layout,name);
      const suite=layout.suite?.kind,odf=(!txt&&target.odfFormat)||null,extension='.'+(odf||suite||(txt?'txt':'docx')),mime=odf?OdfPackage.mime(odf):suite?OfficePackage.mime[suite]:(txt?'text/plain':docxType);
      let b=(!as&&txt===mainIsText())?target.binding:null;
      if(b&&b.kind!=='relink'&&target.diskState===key){fileRevision=v;status();if(!auto)notify('Filen är redan sparad.');return true}
      const toOriginal=!!b;
      if(auto&&(!b||b.kind==='relink'))throw Error('Öppna originalfilen igen för att återansluta.');
      if(auto&&b.kind==='picker'&&b.handle.queryPermission&&await b.handle.queryPermission({mode:'readwrite'})!=='granted')throw Error('Välj Spara för att ge skrivåtkomst.');
      if(b?.kind==='native'&&nativeHost&&!sessions.has(b.key)){
        const prior=b;
        try{b=await fileDialog('resume',prior.identity)}
        catch(e){if(auto)throw Error('Öppna originalfilen igen för att återansluta.');if(e.name!=='AbortError')throw e;notify('Välj originalfilen för att återansluta till den.');b=await fileDialog('open')}
        if(b.identity!==prior.identity)throw Error('Välj samma originalfil som tidigare. Använd Spara som för att välja en annan fil.');
      }
      if(b?.kind==='relink'){
        if(!window.showOpenFilePicker)throw Error('Öppna filen från Utforskaren för att spara direkt till originalet.');
        const [handle]=await showOpenFilePicker({types:fileTypes});const f=await handle.getFile();
        if(f.name!==target.original||await hash(await f.arrayBuffer())!==target.diskStamp)throw Error('Välj samma originalfil som du öppnade.');
        b={kind:'picker',handle}
      }
      let pickedStamp;
      if(!b&&nativeHost){b=await fileDialog('save',cleanName(name)+extension);pickedStamp=(await disk(b)).stamp}
      if(!b&&window.showSaveFilePicker){
        const ext=extension;const h=await showSaveFilePicker({suggestedName:cleanName(name)+ext,types:[{description:suite==='pptx'?'Presentation':suite==='xlsx'?'Kalkylblad':txt?'Textfil':'Word-dokument',accept:{[mime]:[ext]}}]});
        b={kind:'picker',handle:h}
      }
      const pickedName=b?.kind==='picker'?b.handle.name:b?.name;
      if(pickedName&&!pickedName.toLowerCase().endsWith(extension))throw Error('Välj ett filnamn som slutar med '+extension+'.');
      if(!auto&&toOriginal&&b?.kind==='picker'&&b.handle.requestPermission&&(await b.handle.requestPermission({mode:'readwrite'}))!=='granted')throw Error('Zagros Office fick inte skrivåtkomst till originalfilen. Ändringarna finns kvar i programmet.');
      const needsConversion=!odf&&!suite&&toOriginal&&!txt&&(target.externalWord||target.fileWarnings?.length);
      let preserved;if(needsConversion){const current=b.kind==='native'?await disk(b):{file:await b.handle.getFile()};if((current.stamp||await hash(await current.file.arrayBuffer()))!==target.diskStamp)throw Error('Originalfilen har ändrats i ett annat program. Välj Spara som eller öppna den senaste versionen.');preserved=await patchOriginal(current.file,root,layout)}
      if(!toOriginal&&!suite&&!txt&&!odf&&target.wordSource){
        preserved=await patchOriginal(target.wordSource,root,layout);
        if(!preserved)notify('Den nya Word-kopian kan ha förenklad formatering. Behåll även originalet.');
      }
      if(auto&&needsConversion&&!preserved)throw Error('Välj Spara för att godkänna konverteringen av Word-filen.');
      if(needsConversion&&!preserved&&!await confirmModal('Konvertera Word-fil?','Spara ändringarna i originalfilen? Zagros Office skriver om DOCX-dokumentet. '+(target.fileWarnings?.length?'Delar som kan förenklas: '+target.fileWarnings.join(', ')+'.':'Avancerade Word-format och objekt kan förenklas.')+' Välj Avbryt om du vill använda Spara som.','Spara ändringar'))return;
      const blob=odf?await OpenDocument.write(target,layout,root,odf):suite?await PapyraSuite.exportFile(target,layout.suite):txt?textBlob(root,target.txtFormat,auto):(preserved||await Word.write(root,name,layout));let stamp;
      if(b?.kind==='native')stamp=await disk(b,'PUT',blob,pickedStamp||target.diskStamp);
      else if(b){
        const writer=await b.handle.createWritable({mode:'exclusive'});
        try{if(toOriginal&&await hash(await (await b.handle.getFile()).arrayBuffer())!==target.diskStamp)throw Error('Originalfilen har ändrats i ett annat program. Använd Spara som för att behålla båda versionerna.');
          await writer.write(blob);await writer.close()
        }catch(e){try{await writer.abort()}catch{}throw e}
        stamp=await hash(await blob.arrayBuffer())
      }else{const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=cleanName(name)+extension;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);notify('Filen har exporterats.');return}
      if(doc===target&&txt===mainIsText()){
        target.binding=b;target.diskStamp=stamp;target.diskState=key;target.original=b.kind==='picker'?b.handle.name:(b.name||target.original);if(preserved)target.wordSource=preserved;else if(!txt&&!odf&&!suite){delete target.wordSource;target.externalWord=false;target.fileWarnings=[];}fileRevision=v;dirty=true;await saveDraft().catch(()=>{});status()
      }
      if(!auto)notify('Sparat i '+(b.kind==='picker'?b.handle.name:(b.name||target.original)));return true
    }finally{writing=false}
  }
  function readTicket(fragment){const m=/^#fil=(\d{1,5})\.([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(fragment);if(m&&+m[1]<=65535)return {kind:'native',port:+m[1],key:m[2],identity:m[3]}}
  async function launch(){const b=readTicket(location.hash);if(!b)return;
    history.replaceState(null,'',location.href.split('#')[0]);sessions.set(b.key,b);const data=await disk(b);await editorReady;await open(data.file,b,data.stamp)
  }
  window.addEventListener('hashchange',protect(launch));queueMicrotask(protect(launch));
  document.addEventListener('draftmounted',()=>{const d=doc;const ver=version;if(d.binding){fingerprint(ed.innerHTML,d.layout,d.name).then(key=>{if(doc===d&&version===ver){fileRevision=d.diskState===key?ver:null;status()}})}});
  async function shareCopy(blob,name){
    if(!nativeHost){Fieldwork.download(blob,name);return}
    const target=await fileDialog('save',name);
    try{
      if(await same(target,doc.binding))throw Error('Välj ett annat filnamn för delningskopian.');
      const original=await disk(target);await disk(target,'PUT',blob,original.stamp)
    }finally{sessions.delete(target.key);await fetch('http://127.0.0.1:'+target.port+'/dokument',{method:'DELETE',headers:{'X-Papyra-Key':target.key}}).catch(()=>{})}
  }
  async function copyDocx(file){
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)});
    const id=uid();return new Promise((resolve,reject)=>{pendingDialogs.set(id,{resolve,reject,clipboard:true});nativeHost.postMessage(['copydocx',id,encodeURIComponent(file.name),data].join('|'))})
  }
  async function upgradeDraft(d){
    if(d?.layout.suite?.kind==='xlsx'&&d.suiteSource){
      const old=d.layout.suite.sheets.filter(sh=>!sh.added&&sh.rowSizes===undefined);
      if(old.length){
        const clean=d.diskState&&d.diskState===await fingerprint(d.html,d.layout,d.name),z=await OfficePackage.load(d.suiteSource);
        for(const sh of old)Object.assign(sh,SheetGeometry.read(await OfficePackage.xml(z,sh.path)));
        if(clean)d.diskState=await fingerprint(d.html,d.layout,d.name);
      }
      return d;
    }
    if(d?.layout.suite?.kind!=='pptx'||d.slideMediaVersion||!d.suiteSource)return d;
    const clean=d.diskState&&d.diskState===await fingerprint(d.html,d.layout,d.name);
    await PapyraSuite.restoreSlideMedia(d);
    if(clean)d.diskState=await fingerprint(d.html,d.layout,d.name);
    return d;
  }
  return {patchOriginal,upgradeDraft,open,pick,save,textBlob,disk,shareCopy,copyDocx,exportPdf,exportCsv,parseCsvText,markdownToHtml}
})();
