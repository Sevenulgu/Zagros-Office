'use strict';
const $=id=>document.getElementById(id),ed=$('editor'),dialog=$('dialog'),body=$('dialogBody');
document.querySelectorAll('[data-i]').forEach(x=>x.replaceWith(icon(x.dataset.i)));
const baseLayout=()=>({orientation:'portrait',margin:25,spacing:1.15});
const blank='<p><br></p>';
const templates=[
 {name:'Tomt dokument',icon:'file-text',about:'En ren sida',html:blank},
 {name:'Lektionsplanering',icon:'notebook-pen',about:'Mål, genomförande och avslut',html:'<h1>Lektionsplanering</h1><p>Ämne, grupp och datum</p><h2>Lektionens mål</h2><p>Efter lektionen ska eleverna kunna …</p><h2>Genomförande</h2><ol><li>Start och gemensam fråga</li><li>Genomgång och uppgift</li><li>Gemensam avslutning</li></ol><h2>Uppföljning</h2><p>Hur visar eleverna vad de har lärt sig?</p>'},
 {name:'Elevuppgift',icon:'clipboard-list',about:'Instruktioner och svarsutrymme',html:'<h1>Elevuppgift</h1><p>Namn och datum</p><h2>Uppgift</h2><p>Beskriv frågan som eleven ska arbeta med.</p><h2>Så gör du</h2><ol><li>Läs frågan.</li><li>Skriv ditt svar med egna ord.</li><li>Ge ett exempel som förklarar hur du tänker.</li></ol><h2>Mitt svar</h2><p><br></p>'},
 {name:'Mötesanteckningar',icon:'calendar-days',about:'Beslut och nästa steg',html:'<h1>Mötesanteckningar</h1><p>Datum och deltagare</p><h2>Frågor att ta upp</h2><ul><li>Första frågan</li></ul><h2>Beslut</h2><p><br></p><h2>Nästa steg</h2><table><tbody><tr><th>Uppgift</th><th>Ansvarig</th><th>Klart senast</th></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>'}
];
const cmdInfo={bold:['bold','Fetstil (Ctrl+B)'],italic:['italic','Kursiv (Ctrl+I)'],underline:['underline','Understruken (Ctrl+U)'],strikeThrough:['strikethrough','Genomstruken'],justifyLeft:['text-align-start','Vänsterjustera'],justifyCenter:['text-align-center','Centrera'],justifyRight:['text-align-end','Högerjustera'],justifyFull:['text-align-justify','Marginaljustera'],insertUnorderedList:['list','Punktlista'],insertOrderedList:['list-ordered','Numrerad lista']};
let db,doc,dirty=false,version=0,timer,saving=Promise.resolve(),notification,range=null,zoomMode='fit',zoom=1,fileHandle=null,fileRevision=null,fileStamp=null,library=[],switching=false,writing=false,storageError=false;
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function button(label,fn,cls,ico){const b=node('button',undefined,cls);if(ico)b.append(icon(ico));b.append(label);b.onclick=fn;return b}
function protect(fn){return async(...args)=>{try{return await fn(...args)}catch(e){if(e?.name!=='AbortError')message('Det gick inte att slutföra',e?.message||String(e));return false}}}
function notify(msg){clearTimeout(notification);$('toast').textContent=msg;$('toast').hidden=false;notification=setTimeout(()=>$('toast').hidden=true,4400)}
function section(title){$('dialogTitle').textContent=title;body.replaceChildren();if(!dialog.open)dialog.showModal();return body}
function message(title,text){section(title).append(node('p',text,'dlg-note'),button('Stäng',()=>dialog.close(),'primary'))}
function confirmModal(title,text,okLabel='Fortsätt',destructive=false){
  return new Promise(resolve=>{
    let settled=false;const finish=val=>{if(settled)return;settled=true;if(dialog.open)dialog.close();resolve(val)};
    section(title).append(node('p',text,'dlg-note'),controls(button('Avbryt',()=>finish(false)),button(okLabel,()=>finish(true),destructive?'destructive':'primary')));
    const onClose=()=>{if(dialog.open&&!settled)return;dialog.removeEventListener('close',onClose);finish(false)};dialog.addEventListener('close',onClose);
  });
}
function controls(...items){const d=node('div',undefined,'dlg-actions');d.append(...items);return d}
function field(label,input){const l=node('label',label,'dlg-field');input.classList.add('field');l.append(input);return l}
function uid(){return crypto.randomUUID()}
function makeDoc(name='Namnlöst dokument',html=blank){return {id:uid(),name,html,layout:{...baseLayout(),theme:'nordic',spacing:paperDesigns.nordic.line,...(typeof OfficeTools!=='undefined'?OfficeTools.defaults():{})},rev:0,updated:Date.now(),original:''}}
const documentTypes = {
  word: {label:'Textdokument', glyph:'file-text'},
  xlsx: {label:'Kalkylblad', glyph:'table-2'},
  pptx: {label:'Presentation', glyph:'slide-play'}
};
function fileKind(item) {
  const kind = item?.layout?.suite?.kind || item?.fileKind;
  if (kind === 'xlsx' || kind === 'pptx' || kind === 'word') return kind;
  const ext = (item?.odfFormat || (item?.original || item?.diskName || '').split('.').pop()).toLowerCase();
  if (ext === 'ods' || ext === 'xlsx') return 'xlsx';
  if (ext === 'odp' || ext === 'pptx') return 'pptx';
  return 'word';
}
function addDocumentIcon(button, item, title) {
  const kind = fileKind(item), type = documentTypes[kind];
  const badge = icon(type.glyph);
  badge.classList.add('file-kind-icon', 'kind-' + kind);
  button.prepend(badge);
  button.setAttribute('aria-description', type.label);
  button.title = type.label + ' · ' + title;
}
function infoFor(d){return {id:d.id,name:d.name,fileKind:fileKind(d),updated:d.updated,diskName:d.original||'',subject:d.subject||'',project:d.project||'',group:d.group||''}}
function openDb(){return new Promise((res,rej)=>{const q=indexedDB.open('skrivrum-dokument',2);q.onupgradeneeded=()=>{const connection=q.result;const st=connection.objectStoreNames.contains('docs')?q.transaction.objectStore('docs'):connection.createObjectStore('docs',{keyPath:'id'});const meta=connection.createObjectStore('index',{keyPath:'id'}),cursor=st.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){meta.put(infoFor(c.value));c.continue()}}};q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
function requestResult(q){return new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function all() {
  const read = () => requestResult(db.transaction('index').objectStore('index').getAll());
  let items = await read();
  if (items.some(item => !item.fileKind)) {
    // Older indexes omit the type, even for drafts that have never had a filename.
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['index','docs'], 'readwrite');
      const cursor = tx.objectStore('index').openCursor();
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (!entry) return;
        if (entry.value.fileKind) { entry.continue(); return; }
        const request = tx.objectStore('docs').get(entry.key);
        request.onsuccess = () => {
          entry.update({...entry.value, fileKind:fileKind(request.result || entry.value)});
          entry.continue();
        };
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('Kunde inte läsa dokumenttyperna.'));
    });
    items = await read();
  }
  return items.sort((a,b) => b.updated - a.updated);
}
async function fetchDoc(id){const d=await requestResult(db.transaction('docs').objectStore('docs').get(id));
  try{return await PapyraFiles.upgradeDraft(d)}catch{notify('Videon i utkastet kunde inte återställas. Öppna presentationen från fil för att läsa in den igen.');return d}}
function setItem(k,v){try{localStorage.setItem('sr-'+k,v)}catch{}}
function getItem(k){try{return localStorage.getItem('sr-'+k)}catch{return null}}
function short(s){return (s||'').trim()||'Namnlöst dokument'}
function mainIsText(){return /\.txt$/i.test(doc?.original||'')}
function status(){const format=doc?.layout.suite?.kind.toUpperCase()||(mainIsText()?'TXT':'DOCX');let text='Utkast sparat på datorn';if(!db||storageError)text='Utkastet är osparat · spara filen';else if(dirty)text=doc?.binding?'Arbetsversion sparas · '+doc.original:'Sparar utkast…';else if(doc?.binding)text=(version===fileRevision?'Sparat · ':'Osparade filändringar · ')+doc.original;$('saveStatus').textContent=text}
function refreshList(){const box=$('draftList');box.replaceChildren();const docs=[...library];if(doc&&!docs.some(x=>x.id===doc.id))docs.unshift(doc);
  const terms=$('draftSearch').value.toLocaleLowerCase('sv').trim().split(/\s+/).filter(Boolean);
  for(const item of docs){
    const text=[item.name,item.project,item.subject,item.group].join(' ').toLocaleLowerCase('sv');
    if(!terms.every(t=>text.includes(t)))continue;
    const active=item.id===doc?.id, name=active?short($('title').value):item.name;
    const b=button('',protect(()=>choose(item.id)),'draft'+(active?' current':''));
    b.append(node('span',name));
    b.dataset.draftId=item.id;
    addDocumentIcon(b,active?doc:item,item.diskName?'Originalfil · '+item.diskName:'Lokalt utkast · '+name);
    box.append(b);
  }
  if(!box.childElementCount&&terms.length)box.append(node('p','Inga matchande utkast.','rail-empty'));
  document.dispatchEvent(new Event('draftlistupdated'));
}
$('draftSearch').oninput=refreshList;
// A pause saves immediately. A continuous stream of input must also reach disk.
let saveDeadline;
const lastStoredVersion = new WeakMap();
function scheduleDraft() {
  const flush = () => saveDraft().catch(()=>{});
  clearTimeout(timer);
  timer = setTimeout(flush, 260);
  saveDeadline ??= setTimeout(flush, 5000);
}
function checkpoint(previous,next) {
  if (!previous || !next || previous.id !== next.id || fileKind(previous)!==fileKind(next)) return;
  const points = previous.recovery || [];
  if (points.length && Date.now() - points[0].created < 300000) return;
  if (!previous.layout.suite && previous.html === next.html) return;
  if (!previous.layout.suite && previous.html === blank) return;
  // Bound the extra storage per draft. Assets are retained in the draft itself.
  const bytes = previous.html.length * 2 + JSON.stringify(previous.layout).length * 2;
  if (bytes > 4000000) return;
  const point = {id:uid(), name:previous.name, html:previous.html, layout:previous.layout,
    time:previous.updated, kind:fileKind(previous), created:Date.now(), bytes};
  let used = bytes;
  next.recovery = [point, ...points.slice(0,19).filter(p=> Date.now()-p.created < (Number(getItem('keepDays'))||30)*86400000 && (used+=p.bytes)<=16000000)];
}
function saveDraft(){
  clearTimeout(saveDeadline); saveDeadline = undefined;
  clearTimeout(timer);saving=saving.catch(()=>{}).then(async()=>{if(!doc||!dirty||!db)return;const target=doc,v=version,snapshot={...target,name:short($('title').value),html:ed.innerHTML,updated:Date.now(),layout:{...target.layout}};
    let conflict=false;await new Promise((res,rej)=>{const tx=db.transaction(['docs','index'],'readwrite'),store=tx.objectStore('docs'),q=store.get(snapshot.id);q.onsuccess=()=>{const old=q.result;if((old&&old.rev!==target.rev)||(!old&&target.rev>0)){conflict=true;delete snapshot.binding;delete target.binding;snapshot.id=uid();snapshot.name+=' (kopia)';snapshot.rev=1}else {
      snapshot.rev=(old?.rev||0)+1;
      if (v && v !== lastStoredVersion.get(target) && old?.diskStamp===snapshot.diskStamp) checkpoint(old,snapshot);
    }
    store.put(snapshot);tx.objectStore('index').put(infoFor(snapshot))};tx.oncomplete=res;tx.onabort=()=>rej(tx.error||Error('Sparandet avbröts.'));tx.onerror=()=>rej(tx.error)});
    lastStoredVersion.set(target,v);
    if(snapshot.recovery)target.recovery=snapshot.recovery;
    Object.assign(target,{id:snapshot.id,name:snapshot.name,updated:snapshot.updated,rev:snapshot.rev});if(doc===target){if(conflict){$('title').value=snapshot.name;notify('Ett annat fönster ändrade utkastet. Din version sparades som en kopia.')}dirty=version!==v;setItem('last',target.id)}storageError=false;library=await all();refreshList();status()
  }).catch(e=>{storageError=true;status();console.error(e);notify('Utkastet kunde inte sparas. Spara filen på datorn.');throw e});return saving
}
function plain(){return ed.innerText.replace(/\u200b/g,'')}
function countWords(t){return (t.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)||[]).length}
function recount(){const text=plain();$('words').textContent=countWords(text)+' ord';ed.classList.toggle('empty',!text.trim()&&!ed.querySelector('img,hr,table,ul,ol'))}
function snapshot(){return {html:ed.innerHTML,layout:{...doc.layout}}}
let undoStack=[],redoStack=[],lastEdit=null,lastTyped=0,editKind='other',restoring=false;
function historyChange(){
  const next=snapshot();
  // Suite commits replace the model. Never serialise a whole workbook per keystroke.
  const sameLayout=lastEdit && next.layout.suite===lastEdit.layout.suite &&
    JSON.stringify({...next.layout,suite:null})===JSON.stringify({...lastEdit.layout,suite:null});
  if(sameLayout&&next.html===lastEdit.html)return;
  if(!restoring){const now=Date.now(),merge=(sameLayout||!!next.layout.suite)&&editKind==='typing'&&now-lastTyped<750;
    if(!merge){undoStack.push(lastEdit);let total=0;for(let i=undoStack.length-1;i>=0;i--){total+=undoStack[i].html.length;if(undoStack.length-i>(next.layout.suite?.sheets?.some(s=>s.large)?24:200)||(i<undoStack.length-1&&total>10000000)){undoStack.splice(0,i+1);break}}}
    redoStack=[];lastTyped=editKind==='typing'?now:0;
  }
  lastEdit=next;editKind='other';$('undo').disabled=!undoStack.length;$('redo').disabled=!redoStack.length;
}
function undoRedo(back){const from=back?undoStack:redoStack,to=back?redoStack:undoStack;if(!from.length)return;
  to.push(snapshot());restoring=true;const state=from.pop();ed.innerHTML=state.html;doc.layout=state.layout;applyLayout();range=null;restore();remember();changed();restoring=false;lastTyped=0;formatState();document.dispatchEvent(new Event('historyrestored'))}
ed.addEventListener('beforeinput',e=>{if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){e.preventDefault();undoRedo(e.inputType==='historyUndo')}else{editKind=e.inputType==='insertText'?'typing':'other'}});
function changed(){if(!doc)return;historyChange();version++;document.dispatchEvent(new Event("documentedited"));dirty=true;recount();status();refreshListTitle();scheduleDraft()}
function refreshListTitle(){const s=$('draftList').querySelector('.current span');if(s)s.textContent=short($('title').value);document.title=short($('title').value)+' · Zagros Office'}
function selectOption(e,v,label){const s=String(v);if(![...e.options].some(o=>o.value===s))e.add(new Option(label||s,s));e.value=s}
function applyLayout(){const l=doc.layout,land=l.orientation==='landscape',r=document.documentElement.style;r.setProperty('--paperW',land?'297mm':'210mm');r.setProperty('--paperH',land?'210mm':'297mm');r.setProperty('--margin',l.margin+'mm');r.setProperty('--leading',l.spacing);$('printRules').textContent='@page { size: A4 '+l.orientation+'; margin: '+l.margin+'mm; }';$('paperSize').textContent=land?'A4 liggande':'A4 stående';$('orientation').value=l.orientation;selectOption($('margin'),l.margin,l.margin+' mm');selectOption($('spacing'),l.spacing);paintDesign(ed,designFor(l));document.dispatchEvent(new Event('paperlayout'));resize()}
function resize(){if(!doc)return;const desk=$('desk'),n=OfficeOO.dims(doc.layout)[0],style=getComputedStyle(desk),w=desk.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-4;if(zoomMode==='fit')zoom=Math.min(1,Math.max(.25,w/(n*96/25.4)));document.documentElement.style.setProperty('--zoom',zoom);$('zoom').textContent=Math.round(zoom*100)+' %'}
function mount(d,mark=false){if(doc)document.dispatchEvent(new Event("draftleaving"));doc=d;dirty=false;version=0;range=null;fileHandle=null;fileRevision=null;fileStamp=null;$('save').replaceChildren(icon('download'),document.createTextNode('Spara'));ed.innerHTML=d.html||blank;undoStack=[];redoStack=[];lastEdit=snapshot();lastTyped=0;$('undo').disabled=$('redo').disabled=true;$('title').value=d.name;applyLayout();recount();status();refreshList();refreshListTitle();$('desk').scrollTop=0;setItem('last',d.id);if(mark)changed();formatState();document.dispatchEvent(new Event('draftmounted'))}
async function canLeave(){while(writing)await new Promise(resolve=>setTimeout(resolve,60));if(typeof Ribbon!=='undefined')await Ribbon.flush();if(!dirty)return true;if(db){try{await saveDraft();if(!dirty)return true}catch{}}return window.confirm('Utkastet kunde inte sparas. Vill du lämna dokumentet ändå?')}
async function choose(id){if(switching||!db||id===doc?.id)return;switching=true;try{if(!await canLeave())return;library=await all();const d=await fetchDoc(id);if(d)mount(d);else{refreshList();notify('Utkastet finns inte kvar.')}}finally{switching=false}}
async function addDoc(d){if(switching)return;switching=true;try{if(!await canLeave())return;mount(d,true);if(db)await saveDraft();ed.focus()}finally{switching=false}}
function remember(){const s=getSelection();if(s.rangeCount&&ed.contains(s.anchorNode)&&ed.contains(s.focusNode))range=s.getRangeAt(0).cloneRange()}
function restore(){ed.focus({preventScroll:true});const s=getSelection();if(!range||!ed.contains(range.startContainer)||!ed.contains(range.endContainer)){range=document.createRange();range.selectNodeContents(ed);range.collapse(false)}s.removeAllRanges();s.addRange(range)}
function command(cmd,value){restore();document.execCommand(cmd,false,value??null);remember();changed();formatState()}
function insertHTML(html){command('insertHTML',html)}
function formatState(){const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return;
  for(const b of document.querySelectorAll('[data-cmd]'))b.setAttribute('aria-pressed',String(document.queryCommandState(b.dataset.cmd)));
  const n=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement,p=n.closest('h1,h2,h3,p,div,blockquote');$('block').value=['H1','H2','H3','BLOCKQUOTE'].includes(p?.tagName)?p.localName:'p';
  const computed=getComputedStyle(n),font=computed.fontFamily.split(',')[0].replace(/["']/g,'').trim();if(font)selectOption($('font'),font);const pts=Math.round(parseFloat(computed.fontSize)*.75*2)/2;if(pts)selectOption($('size'),pts);
}
document.querySelectorAll('[data-buttons]').forEach(group=>{for(const cmd of group.dataset.buttons.split(',')){const [glyph,label]=cmdInfo[cmd],b=button('',()=>command(cmd),null,glyph);b.title=label;b.setAttribute('aria-label',label);b.dataset.cmd=cmd;b.onmousedown=e=>e.preventDefault();group.append(b)}});
for(const n of [8,9,10,11,12,13,14,16,18,20,22,24,28,32,36,48,60,72])$('size').add(new Option(n,n));$('size').value='11';
$('block').onchange=e=>command('formatBlock',e.target.value);$('font').onchange=e=>command('fontName',e.target.value);
$('size').onchange=e=>{const pts=Number(e.target.value);restore();const s=getSelection();if(s.isCollapsed){const span=node('span','\u200b');span.style.fontSize=pts+'pt';const r=s.getRangeAt(0);r.insertNode(span);r.setStart(span.firstChild,1);r.collapse(true);s.removeAllRanges();s.addRange(r)}else if(typeof Edit!=='undefined'&&Edit.changeText){Edit.changeText(Edit.current(),span=>{span.style.fontSize=pts+'pt'},true);return}else{const r=s.getRangeAt(0),span=node('span');span.style.fontSize=pts+'pt';span.append(r.extractContents());r.insertNode(span);r.selectNodeContents(span);s.removeAllRanges();s.addRange(r)}remember();changed()};
for(const [key,cmd] of [['color','foreColor'],['highlight','hiliteColor']])$(key).onchange=e=>{const c=e.target.value;e.target.parentElement.style.setProperty('--swatch',c);command(cmd,c)};
$('undo').onmousedown=$('redo').onmousedown=e=>e.preventDefault();$('undo').onclick=()=>undoRedo(true);$('redo').onclick=()=>undoRedo(false);
document.addEventListener('selectionchange',()=>{remember();formatState()});
ed.addEventListener('input',changed);$('title').oninput=changed;$('title').onblur=()=>{if(!$('title').value.trim())$('title').value='Namnlöst dokument';refreshListTitle()};
for(const t of document.querySelectorAll('[data-tab]'))t.setAttribute('aria-pressed',String(t.classList.contains('selected')));
for(const t of document.querySelectorAll('[data-tab]'))t.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>{const active=x===t;x.classList.toggle('selected',active);x.setAttribute('aria-pressed',String(active));$(x.dataset.tab).hidden=!active})};
for(const id of ['orientation','margin','spacing'])$(id).onchange=e=>{if(id==='margin')delete doc.layout.margins;doc.layout[id]=id==='orientation'?e.target.value:Number(e.target.value);applyLayout();changed()};
$('new').onclick=protect(()=>addDoc(makeDoc()));$('open').onclick=protect(()=>PapyraFiles.pick());$('nav').onclick=()=>{const hidden=document.body.classList.toggle('hide-nav');if(!narrowWorkspace.matches){wideNavHidden=hidden;setItem(document.body.dataset.office==='word'?'writer-nav-hidden':'nav-hidden',String(hidden))}resize()};const narrowWorkspace=matchMedia('(max-width:740px)');
let wideNavHidden=getItem('nav-hidden')==='true';document.body.classList.toggle('hide-nav',wideNavHidden);
if(narrowWorkspace.matches)document.body.classList.add('hide-nav');
narrowWorkspace.addEventListener('change',e=>{
  if(e.matches){wideNavHidden=document.body.classList.contains('hide-nav');document.body.classList.add('hide-nav')}
  else document.body.classList.toggle('hide-nav',wideNavHidden);
  resize();
});
$('closeDialog').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
function fitZoom(){zoomMode='fit';resize()}$('zoom').onclick=fitZoom;for(const [id,step] of [['zoomOut',-.1],['zoomIn',.1]])$(id).onclick=()=>{zoomMode='manual';zoom=Math.min(2,Math.max(.25,Math.round((zoom+step)*100)/100));resize()};
$('focus').onclick=()=>{const f=document.body.classList.toggle('focus');$('focus').setAttribute('aria-pressed',String(f));resize();ed.focus()};new ResizeObserver(resize).observe($('desk'));
const docxType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const cleanName=s=>short(s).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/[. ]+$/,'').slice(0,110)||'Dokument';
function saveFile(asCopy=false,txt=mainIsText()){return PapyraFiles.save(asCopy,txt)}
$('save').onclick=protect(()=>saveFile());
async function readTextFile(f){const bytes=new Uint8Array(await f.arrayBuffer());
  if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);
  if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('windows-1252').decode(bytes)}
}
function openFile(file,binding){return PapyraFiles.open(file,binding)}
$('file').onchange=protect(async e=>{const f=e.target.files[0];e.target.value='';await openFile(f)});
async function prepareImage(file){
  if(!/^image\/(png|jpeg|gif|webp)$/i.test(file.type)||file.size>12*1024*1024)throw Error('Välj en PNG-, JPG-, GIF- eller WebP-bild under 12 MB.');
  const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();const ratio=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));const c=node('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*ratio));c.height=Math.max(1,Math.round(img.naturalHeight*ratio));c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const out=node('img');out.src=c.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.9);out.alt=file.name.replace(/\.[^.]+$/,'');const width=Math.min(560,c.width);out.width=width;out.height=Math.max(1,Math.round(c.height*width/c.width));return out
  }finally{URL.revokeObjectURL(url)}}
async function insertImage(file){const id=doc.id,out=await prepareImage(file);if(doc.id===id)insertHTML(out.outerHTML)}
$('picture').onclick=()=>$('imgFile').click();$('imgFile').onchange=protect(async e=>{const f=e.target.files[0];e.target.value='';if(f)await insertImage(f)});
$('pagebreak').onclick=()=>insertHTML('<hr class="page-break" contenteditable="false"><p><br></p>');
$('link').onclick=()=>{const text=node('input'),url=node('input');text.value=range?.toString()||'';url.type='text';url.placeholder='https://';section('Infoga länk').append(field('Länktext',text),field('Webbadress eller e-postlänk',url),controls(button('Infoga',()=>{let v=url.value.trim();if(!Word.href(v)){url.setCustomValidity('Ange en adress som börjar med https://, http:// eller mailto:.');url.reportValidity();return}const a=node('a',text.value.trim()||v);a.href=v;dialog.close();insertHTML(a.outerHTML)},'primary')));url.oninput=()=>url.setCustomValidity('')};
function showStats(){const t=plain(),g=node('div',undefined,'dlg-grid');for(const [v,key] of [[countWords(t),'Ord'],[Array.from(t).length,'Tecken med blanksteg']]){const e=node('div',String(v),'dlg-count');e.append(node('small',key));g.append(e)}section('Dokumentstatistik').append(g)}
$('stats').onclick=showStats;$('spell').onclick=()=>Spelling.review();
$('outline').onclick=()=>{const heads=[...ed.querySelectorAll('h1,h2,h3')];section('Disposition');if(!heads.length){body.append(node('p','Använd Rubrik 1, 2 eller 3 under Start så visas dina rubriker här.','dlg-note'));return}const l=node('div',undefined,'dlg-list');for(const h of heads){const b=button(h.textContent.trim()||'Tom rubrik',()=>{dialog.close();ed.focus();const r=document.createRange();r.selectNodeContents(h);r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r);h.scrollIntoView({block:'center'})});b.style.paddingLeft=(8+(Number(h.tagName[1])-1)*15)+'px';l.append(b)}body.append(l)};
function textGroups(root=ed){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let out=[],last,entry,n;while(n=walker.nextNode()){const block=n.parentElement.closest('p,h1,h2,h3,h4,li,td,th,blockquote,div,article');if(block!==last){entry={text:'',nodes:[]};out.push(entry);last=block}entry.nodes.push({n,pos:entry.text.length});entry.text+=n.data}return out}
function matches(query,flags){if(!query)return [];const result=[],expr=DesktopFind.pattern(query,flags);for(const g of textGroups()){for(const m of g.text.matchAll(expr)){const start=m.index,end=start+m[0].length,a=g.nodes.find(x=>x.pos+x.n.length>start),b=g.nodes.find(x=>x.pos+x.n.length>=end);if(a&&b){const r=document.createRange();r.setStart(a.n,start-a.pos);r.setEnd(b.n,end-b.pos);result.push(r)}}}return result}
function findDialog(mode){
  DesktopFind.open({
    kind:'word',label:'Sök i dokumentet',search:matches,
    reveal:(hit,hits)=>SearchMark.paint(hit,hits),
    replace:(ranges,value)=>{for(const r of ranges)SearchMark.replace(r,value);changed();},
    finish:hit=>{if(hit&&ed.contains(hit.commonAncestorContainer))Edit.setRange(hit);else restore();}
  },mode==='find'||mode==='advanced'?mode:'replace',range?.toString().slice(0,100));
}
$('search').onclick=findDialog;
async function removeDraft(){if(!doc||switching)return;section('Ta bort utkastet?').append(node('p','Utkastet ”'+short($('title').value)+'” tas bort från Zagros Office. DOCX-filer som du har sparat på datorn finns kvar.','dlg-note'),controls(button('Avbryt',()=>dialog.close()),button('Ta bort',protect(async()=>{dialog.close();await saving.catch(()=>{});clearTimeout(timer);const id=doc.id;if(db){await new Promise((res,rej)=>{const t=db.transaction(['docs','index'],'readwrite');t.objectStore('docs').delete(id);t.objectStore('index').delete(id);t.oncomplete=res;t.onerror=()=>rej(t.error)});library=await all()}mount((library[0]&&await fetchDoc(library[0].id))||makeDoc(),!library.length);notify('Utkastet har tagits bort.')}),'destructive')))}
$('printDocument').onclick=()=>window.print();
$('more').onclick=()=>{section('Zagros Office '+PapyraRelease.version).append(node('p','Utgivare: '+PapyraRelease.publisher,'dlg-note'));const box=node('div',undefined,'dlg-list');const actions=[['Kontrollera Office-fil','check-square',()=>ZagrosPro.verify()],['Anpassa arbetsytan','palette',()=>ZagrosPro.settings()],['Spara DOCX som …','download',()=>saveFile(true,false)],['Exportera som PDF …','printer',()=>PapyraFiles.exportPdf()],['Exportera som Markdown (.md)','file-type',()=>Edit.execute('mdExport')],['Exportera som textfil','file-type',()=>saveFile(true,true)],['Skriv ut eller spara som PDF','printer',()=>window.print()],['Duplicera utkast','copy',()=>addDoc({...makeDoc(short($('title').value)+' (kopia)',ed.innerHTML),layout:{...doc.layout},subject:doc.subject,group:doc.group})],['Sök efter uppdateringar','refresh-cw',()=>ZagrosEnhancements.checkUpdates()],['Välj Zagros Office som standardapp','file-type',()=>{location.href='ms-settings:defaultapps?registeredAppUser=Zagros%20Office'}],['Ta bort utkast','trash-2',removeDraft]];for(const [label,ico,fn] of actions)box.append(button(label,protect(async()=>{dialog.close();await fn()}),label.startsWith('Ta bort')?'destructive':'',ico));body.append(box)};
const allowedTags=new Set('P BR DIV STRONG B I EM U S STRIKE SUB SUP H1 H2 H3 BLOCKQUOTE SPAN FONT UL OL LI TABLE TBODY THEAD TR TD TH A'.split(' '));
function cleanPaste(html){const tpl=node('template');tpl.innerHTML=html;const out=node('div');function copy(n,parent){if(n.nodeType===3){parent.append(n.data);return}if(n.nodeType!==1||['SCRIPT','STYLE','META','LINK','OBJECT','IFRAME','SVG','MATH'].includes(n.tagName))return;if(n.tagName==='IMG'){const src=n.getAttribute('src')||'';if(src.length<=16000000&&/^data:image\/(png|jpeg|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(src)){const image=node('img');image.src=src;image.alt=n.alt||'';for(const k of ['width','height'])if(+n.getAttribute(k)>0)image.setAttribute(k,Math.min(16000,+n.getAttribute(k)));parent.append(image)}return}let to=parent;if(allowedTags.has(n.tagName)){to=node(n.localName);parent.append(to);for(const key of ['fontWeight','fontStyle','textDecorationLine','fontFamily','fontSize','textAlign','color','backgroundColor']){const v=n.style[key];if(v&&!/url\(|var\(/i.test(v))to.style[key]=v}if(n.tagName==='FONT'){if(n.getAttribute('face'))to.style.fontFamily=n.getAttribute('face');if(n.getAttribute('color'))to.style.color=n.getAttribute('color')}if(n.tagName==='A'&&Word.href(n.getAttribute('href')))to.href=n.getAttribute('href');if(n.tagName==='OL'&&n.start>1)to.start=n.start}for(const c of n.childNodes)copy(c,to)}for(const c of tpl.content.childNodes)copy(c,out);return out.innerHTML}
ed.addEventListener('paste',protect(async e=>{e.preventDefault();remember();const data=e.clipboardData,html=data.getData('text/html'),text=data.getData('text/plain'),img=[...data.files].find(f=>f.type.startsWith('image/'));if(img&&!text.trim())await insertImage(img);else if(html)insertHTML(cleanPaste(html));else command('insertText',text)}));
ed.addEventListener('dragover',e=>e.preventDefault());ed.addEventListener('drop',protect(async e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f){if(f.type.startsWith('image/'))await insertImage(f);else {const item=[...e.dataTransfer.items].find(x=>x.kind==='file');const h=await item?.getAsFileSystemHandle?.();await openFile(f,h?{kind:'picker',handle:h}:null)}}else{const text=e.dataTransfer.getData('text/plain');if(text)command('insertText',text)}}));
document.addEventListener('keydown',e=>{if(dialog.open)return;if(e.key==='Escape'&&document.body.classList.contains('focus')){$('focus').click();return}if(!e.ctrlKey||e.altKey||e.metaKey)return;const k=e.key.toLowerCase();if(['z','y'].includes(k)&&ed.contains(document.activeElement)){e.preventDefault();undoRedo(k==='z'&&!e.shiftKey);return}const actions={s:()=>protect(()=>saveFile(e.shiftKey))(),o:()=>$('open').click(),n:()=>$('new').click(),f:()=>findDialog('find'),h:findDialog,p:()=>window.print()};if(actions[k]){e.preventDefault();actions[k]()}});
window.addEventListener('beforeunload',e=>{if(dirty||writing||(doc?.binding&&version!==fileRevision)){if(dirty&&db)saveDraft().catch(()=>{});e.preventDefault();e.returnValue=''}});
window.addEventListener('blur',()=>{if(dirty&&db)saveDraft().catch(()=>{})});document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&db)saveDraft().catch(()=>{})});
window.addEventListener('focus',()=>{if(db)all().then(items=>{library=items;refreshList()}).catch(()=>{})});
const editorReady=(async()=>{
  if(document.readyState==='loading')await new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}));
  try{db=await openDb();library=await all()}catch{storageError=true}const d=library.find(x=>x.id===getItem('last'))||library[0];mount((d&&await fetchDoc(d.id))||makeDoc(),!d);if(!db)notify('Lokala utkast är inte tillgängliga. Använd Spara DOCX.');document.execCommand('defaultParagraphSeparator',false,'p');})();
