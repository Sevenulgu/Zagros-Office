'use strict';
const SlideUI=(()=>{
 let current=0,selected=null,show=null,showTimer=null,clockTimer=null,clipObject=null,dragSlideIndex=-1,lightTable=false,showGrid=false,slideZoom='fit';
 const deck=()=>doc.layout.suite,slide=()=>deck().slides[current],item=()=>slide().objects.find(o=>o.id===selected);
 function reset(){SuiteRibbon.reset('pptx');current=0;selected=null;lightTable=false;showGrid=false;slideZoom='fit';endShow()}
 function change(sl,render=true,typing=false){const d=deck(),slides=d.slides.slice();slides[current]=sl;PapyraSuite.commit({...d,slides},render,typing)}
 function patch(values,flags,render=true,typing=false){const s=slide(),o=item();if(!o)return;change({...s,objects:s.objects.map(v=>v.id===o.id?{...v,...values,change:{...v.change,...flags}}:v)},render,typing)}
 const title=s=>s.objects.find(o=>o.kind==='text'&&o.text.trim())?.text.split('\n')[0]||'Tom presentationsbild';
 function nextId(s){return Math.max(s.maxId||1,...s.objects.map(o=>Number(o.id)||1))+1}
 const layout=SlideLayouts.objects;
 const {themes,apply:design}=SlideTemplates;
 function sanitizeRichHtml(html){
   const box=document.createElement('div');box.innerHTML=html||'';
   const allowed=new Set(['B','STRONG','I','EM','U','UL','OL','LI','P','DIV','BR','SPAN']);
   function clean(el){
     for(const ch of [...el.childNodes]){
       if(ch.nodeType===3)continue;
       if(ch.nodeType!==1){ch.remove();continue}
       const tag=ch.tagName.toUpperCase();
       if(!allowed.has(tag)){
         while(ch.firstChild)el.insertBefore(ch.firstChild,ch);
         ch.remove();continue;
       }
       const keepColor=tag==='SPAN'&&ch.style?.color?ch.style.color:'';
       for(const attr of [...ch.attributes])ch.removeAttribute(attr.name);
       if(keepColor&&/^(#[a-f\d]{3,6}|rgba?\([\d\s.,]+\))$/i.test(keepColor))ch.style.color=keepColor;
       clean(ch);
     }
   }
   clean(box);
   return box.innerHTML;
 }
 function hasRichFormatting(html){return /<(strong|b|em|i|u|ul|ol|li|span)\b/i.test(html||'')}
 function themeFor(s){
   if(s.theme&&themes[s.theme]?.bg===s.bg)return s.theme;
   return Object.keys(themes).find(k=>themes[k].bg.toLowerCase()===s.bg?.toLowerCase());
 }
 function proposedSlide(old,kind){
   const s={layout:old.layout,objects:layout(kind,undefined,deck()),notes:'',bg:'#ffffff',unsupported:0};
   const theme=themeFor(old)||deck().theme;
   return theme?design(s,theme):s;
 }
 function newSlide(old,kind){return {...proposedSlide(old,kind),path:'ppt/slides/papyra-'+uid()+'.xml'}}
 function openGallery(kind){
   const owner=doc,source=slide(),isTheme=kind==='theme';
   SlideGallery.open({kind,initial:isTheme?themeFor(source)||'papper':'title',dimensions:deck(),
     preview:key=>isTheme?design(source,key):proposedSlide(source,key),
     apply:(key,scope)=>{
       if(doc!==owner||slide().path!==source.path)return;
       if(!isTheme){addSlide(key);return}
       if(scope==='deck')PapyraSuite.commit({...deck(),theme:key,slides:deck().slides.map(sl=>design(sl,key))});
       else change(design(slide(),key));
     }
   });
 }
 function addSlide(kind){const d=deck(),old=slide();let sl;
   if(kind==='duplicate'){sl=structuredClone(old);sl.copyOf=old.copyOf||(old.rel?old.path:null);delete sl.rel;sl.path='ppt/slides/papyra-'+uid()+'.xml'}
   else sl=newSlide(old,kind);
   const slides=d.slides.slice();slides.splice(++current,0,sl);selected=sl.objects[0]?.id||null;PapyraSuite.commit({...d,slides})}
 function move(d){const slides=deck().slides.slice(),next=current+d;if(next<0||next>=slides.length)return;[slides[current],slides[next]]=[slides[next],slides[current]];current=next;PapyraSuite.commit({...deck(),slides})}
 function moveTo(from,to){
   const slides=deck().slides.slice();
   if(from===to||from<0||to<0||from>=slides.length||to>=slides.length)return;
   const [moved]=slides.splice(from,1);slides.splice(to,0,moved);current=to;
   PapyraSuite.commit({...deck(),slides});
 }
 function activeThumb(){return document.querySelector('.slides-index>button[aria-pressed=true]')}
 function focusThumbnail(scrollTop){
   const b=activeThumb();if(!b)return;
   if(scrollTop!==undefined)b.parentElement.scrollTop=scrollTop;
   b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'});
 }
 function selectSlide(i){
   const prev=activeThumb()?.parentElement.scrollTop;
   current=i;selected=null;PapyraSuite.render();focusThumbnail(prev);
 }
 async function removeSlide(){
   const d=deck(),slides=d.slides.slice(),old=slide(),scrollTop=activeThumb()?.parentElement.scrollTop;
   const prompt='Radera bild '+(current+1)+' – '+title(old)+'?'+(slides.length===1?' En tom bild läggs in.':'');
   if(!await confirmModal('Radera bild?',prompt,'Radera',true)){focusThumbnail(scrollTop);return}
   slides.splice(current,1);
   if(!slides.length)slides.push(newSlide(old,'blank'));
   current=Math.min(current,slides.length-1);selected=null;
   PapyraSuite.commit({...d,slides});focusThumbnail(scrollTop);
 }
 let pendingMenu=null;
 function clearSlideMenu(){pendingMenu=null}
 document.addEventListener('contextmenu',clearSlideMenu,true);
 document.addEventListener('draftleaving',clearSlideMenu);
 document.addEventListener('historyrestored',clearSlideMenu);
 function createSlideMenu(i){
   const owner=doc,path=deck().slides[i].path;
   const commands=[
     {label:'Ny bild',icon:'plus',run:()=>addSlide('title')},
     {label:'Duplicera bild',icon:'copy',run:()=>addSlide('duplicate')},
     {label:'Flytta upp',icon:'arrow-up',enabled:i>0,run:()=>move(-1)},
     {label:'Flytta ned',icon:'arrow-down',enabled:i<deck().slides.length-1,run:()=>move(1)},
     {label:'Bildlayout',icon:'layout-template',run:()=>openGallery('layout')},
     {label:'Tema',icon:'palette',run:()=>openGallery('theme')},
     {label:'Starta bildspel här',icon:'scan',run:present},
     {label:'Radera bild',icon:'trash-2',shortcut:'Delete',run:removeSlide}
   ];
   function run(index){
     const command=commands[index];
     if(doc!==owner||slide()?.path!==path||dialog.open||!command||command.enabled===false)return;
     const res=command.run();
     if(res&&typeof res.then==='function')return;
     if(!dialog.open&&!show)focusThumbnail();
   }
   return {commands,run};
 }
 function openSlideMenu(i,x,y){
   selectSlide(i);
   const b=activeThumb(),rect=b.getBoundingClientRect(),menu=createSlideMenu(i);
   RibbonBridge.slideMenu(b,x??rect.left+8,y??rect.bottom,menu.commands,menu.run);
 }
 function requestNativeMenu(i){
   pendingMenu={owner:doc,index:i,path:deck().slides[i].path,token:uid()};
 }
 function takeNativeMenu(){
   const p=pendingMenu;
   if(!p||p.menu||p.owner!==doc||deck()?.slides[p.index]?.path!==p.path||dialog.open)return null;
   selectSlide(p.index);
   p.menu=createSlideMenu(p.index);
   // The host reads an ASCII string and leaves its own menu items in place.
   return [p.token,...p.menu.commands.map(c=>(c.enabled===false?'0':'1')+encodeURIComponent(c.label))].join('|');
 }
 function runNativeMenu(token,index){
   const p=pendingMenu;
   if(p?.token!==token||!p.menu)return;
   clearSlideMenu();p.menu.run(index);
 }
 if(window.papyraNativeSlideMenu)window.chrome?.webview?.addEventListener('message',event=>{
   if(typeof event.data!=='string')return;
   const [kind,token,index]=event.data.split('|');
   if(kind==='slidemenu')protect(()=>runNativeMenu(token,Number(index)))();
 });
 const shapeNames={rect:'Rektangel',ellipse:'Ellips',roundRect:'Rundad rektangel',rightArrow:'Pil',diamond:'Romb',star5:'Stjärna',triangle:'Triangel',wedgeRoundRectCallout:'Pratbubbla'};
 function addObject(kind){const s=slide(),id=nextId(s),o=PapyraDeck.box(id,kind==='text'?'Ny textruta':'',20,32,kind==='text'?55:26,kind==='text'?22:28,22);
   if(kind==='text'&&themeFor(s)){o.color=themes[themeFor(s)].ink;o.font='Aptos'}
   if(kind!=='text'){o.geom=kind;o.fill=kind==='wedgeRoundRectCallout'?'#eef6ff':'#d9c4ee';o.name=shapeNames[kind]||'Figur'}selected=o.id;change({...s,objects:[...s.objects,o]})}
 function toggleLightTable(force){
   lightTable=force!==undefined?!!force:!lightTable;
   PapyraSuite.render();
 }
 function toggleGrid(force){
   showGrid=force!==undefined?!!force:!showGrid;
   notify(showGrid?'Stödrutnät aktiverat på bilden.':'Stödrutnät dolt.');
   PapyraSuite.render();
 }
 function addTable(rowCount=3,colCount=3,customRows){
   const r=Math.max(2,Math.min(10,Number(rowCount)||3)),c=Math.max(2,Math.min(8,Number(colCount)||3));
   const s=slide(),id=nextId(s);
   const rows=customRows||Array.from({length:r},(_,ri)=>Array.from({length:c},(_,ci)=>ri===0?'Kolumn '+(ci+1):'Värde '+ri+':'+(ci+1)));
   const o={id:String(id),kind:'table',name:'Tabell '+id,rows,x:10,y:26,w:80,h:Math.min(58,14+rows.length*9),size:15,color:'#1d1d1f',fill:'#ffffff',geom:'rect',added:true};
   selected=o.id;lightTable=false;
   change({...s,objects:[...s.objects,o]});
   notify('Infogade tabell ('+rows.length+'×'+rows[0].length+').');
 }
 function addTableDialog(){
   const rIn=Edit.textbox('3');rIn.type='number';rIn.min='2';rIn.max='10';
   const cIn=Edit.textbox('3');cIn.type='number';cIn.min='2';cIn.max='8';
   Edit.form('Infoga tabell på presentationsbild',[['Antal rader (inkl. rubrik)',rIn],['Antal kolumner',cIn]],(rv,cv)=>addTable(+rv,+cv),'Infoga tabell');
 }
 function modifyTable(actionKind){
   const o=item();if(!o||o.kind!=='table'||!Array.isArray(o.rows))return;
   const rows=o.rows.map(r=>r.slice()),cols=rows[0]?.length||1;
   if(actionKind==='addRow'){rows.push(Array(cols).fill(''))}
   else if(actionKind==='delRow'){if(rows.length<=2){notify('En tabell måste ha minst två rader.');return}rows.pop()}
   else if(actionKind==='addCol'){if(cols>=8){notify('Högst 8 kolumner per bildtabell.');return}rows.forEach((r,i)=>r.push(i===0?'Kolumn '+(cols+1):''))}
   else if(actionKind==='delCol'){if(cols<=2){notify('En tabell måste ha minst två kolumner.');return}rows.forEach(r=>r.pop())}
   patch({rows,h:Math.min(70,Math.max(o.h,14+rows.length*8))},{text:true});
 }
 function masterDialog(){
   const d=deck();
   const foot=Edit.textbox(d.footer||'');foot.placeholder='t.ex. Zagros Office · Kvartalsrapport 2026';
   const nums=Edit.opts([['0','Dölj bildnummer'],['1','Visa bildnummer på alla bilder']]);
   nums.value=d.showSlideNumbers?'1':'0';
   const fontSel=Edit.opts([['','Behåll befintliga typsnitt'],['Aptos','Aptos'],['Arial','Arial'],['Calibri','Calibri'],['Georgia','Georgia'],['Verdana','Verdana']]);
   Edit.form('Sidmall & bildnummer',[['Sidfot på alla bilder',foot],['Bildnummer',nums],['Använd typsnitt på hela presentationen',fontSel]],(footerText,showNums,masterFont)=>{
     const nextSlides=masterFont?d.slides.map(sl=>({...sl,objects:sl.objects.map(obj=>obj.kind==='text'?{...obj,font:masterFont,change:{...obj.change,font:true}}:obj)})):d.slides;
     PapyraSuite.commit({...d,footer:footerText.trim(),showSlideNumbers:showNums==='1',slides:nextSlides});
     notify('Sidmall och sidfot uppdaterade.');
   },'Spara');
 }
 function duplicateSelected(){
   const o=item();if(!o)return;const s=slide();
   const clone=structuredClone(o);clone.id=String(nextId(s));clone.added=true;clone.locked=false;delete clone.change;
   clone.x=Math.min(92,o.x+3);clone.y=Math.min(90,o.y+3);selected=clone.id;
   change({...s,objects:[...s.objects,clone]});
 }
 function copySelected(){const o=item();if(o){clipObject=structuredClone(o);Work24.rememberClip(o.text)}}
 function pasteObject(){
   if(!clipObject)return false;const s=slide();
   const clone=structuredClone(clipObject);clone.id=String(nextId(s));clone.added=true;clone.locked=false;delete clone.change;
   clone.x=Math.min(92,(clone.x||15)+3);clone.y=Math.min(90,(clone.y||15)+3);selected=clone.id;
   change({...s,objects:[...s.objects,clone]});return true;
 }
 function orderObject(where){
   const o=item();if(!o)return;const s=slide(),rest=s.objects.filter(v=>v!==o);
   const objects=where==='front'?[...rest,o]:[o,...rest];
   change({...s,objects,orderChanged:true});
 }
 function centerObject(axis){
   const o=item();if(!o)return;
   patch(axis==='x'?{x:(100-o.w)/2}:{y:(100-o.h)/2},{pos:true});
 }
 function openObjectMenu(o,el,x,y){
   selected=o.id;
   const commands=[
     {label:'Duplicera objekt',icon:'copy',run:duplicateSelected},
     {label:'Kopiera objekt',icon:'copy',run:copySelected},
     {label:'Lägg längst fram',icon:'arrow-up',run:()=>orderObject('front')},
     {label:'Lägg längst bak',icon:'arrow-down',run:()=>orderObject('back')},
     {label:'Centrera vågrätt',icon:'align-center',run:()=>centerObject('x')},
     {label:'Centrera lodrätt',icon:'align-center',run:()=>centerObject('y')},
     {label:o.locked?'Lås upp objekt':'Lås position',icon:o.locked?'unlock':'lock',run:()=>patch({locked:!o.locked},{style:true})},
     {label:'Ta bort objekt',icon:'trash-2',shortcut:'Delete',run:removeObject}
   ];
   RibbonBridge.slideMenu(el,x,y,commands,idx=>commands[idx]?.run());
 }
 async function rasterizeSvg(dataUrl){
   const img=new Image();img.src=dataUrl;await img.decode();
   const w=Math.max(320,Math.min(1600,Math.round((img.naturalWidth||640)*2)));
   const h=Math.max(200,Math.min(1200,Math.round((img.naturalHeight||400)*2)));
   const c=node('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
   return {src:c.toDataURL('image/png'),w,h};
 }
 async function addImageFile(f){
   if(!f)return;
   const ok=['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'];
   if(f.size>8*1024*1024||!ok.includes(f.type))throw Error('Välj en PNG-, JPG-, WebP-, GIF- eller SVG-bild under 8 MB.');
   const d=doc,path=slide().path;
   let src=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(f)});
   let nw,nh;
   if(f.type==='image/svg+xml'){const r=await rasterizeSvg(src);src=r.src;nw=r.w;nh=r.h}
   else{const image=new Image();image.src=src;await image.decode();nw=image.naturalWidth;nh=image.naturalHeight}
   if(doc!==d||slide().path!==path)return;
   const s=slide(),key='added-'+uid(),aspect=(nw/Math.max(1,nh))/(deck().cx/deck().cy),w=Math.min(65,55*aspect),h=w/Math.max(0.1,aspect);
   doc.suiteAssets={...doc.suiteAssets,[key]:src};
   const o={id:String(nextId(s)),name:f.name||'Klistrad bild',kind:'image',asset:key,x:(100-w)/2,y:(100-h)/2,w,h,added:true};
   selected=o.id;change({...s,objects:[...s.objects,o]});
 }
 function insertPicture(){const input=node('input');input.type='file';input.accept='image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
   input.onchange=protect(()=>addImageFile(input.files[0]));input.click()}
 function insertVideo(){
   const input=node('input'),owner=doc,path=slide().path;
   input.type='file';input.accept='.mp4,.m4v,.webm';
   input.onchange=protect(async()=>{
     const file=input.files[0];if(!file)return;
     const ext=file.name.split('.').pop().toLowerCase(),mime={mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm'}[ext];
     if(!mime)throw Error('Välj en MP4- eller WebM-fil.');
     if(owner!==doc||slide().path!==path)return;
     const added=new Set(deck().slides.flatMap(sl=>sl.objects.filter(o=>o.kind==='video'&&o.added).map(o=>o.asset)));
     if(file.size+(doc.suiteSource?.size||0)+[...added].reduce((sum,k)=>sum+doc.suiteAssets[k].size,0)>OfficePackage.presentationLimit)
       throw Error('Videon får inte plats. En presentation kan vara högst 150 MB.');
     const s=slide(),asset='added-'+uid(),poster=asset+'-poster';
     doc.suiteAssets={...doc.suiteAssets,[asset]:file.slice(0,file.size,mime),[poster]:SlideVideo.poster()};
     const w=64,h=Math.min(72,w*(deck().cx/deck().cy)*9/16);
     const obj={id:String(nextId(s)),name:file.name,kind:'video',asset,poster,x:(100-w)/2,y:(100-h)/2,w,h,added:true};
     selected=obj.id;change({...s,objects:[...s.objects,obj]});
   });input.click();
 }
 function updateText(value,source,rawHtml){
   const cleanHtml=rawHtml!==undefined?sanitizeRichHtml(rawHtml):'';
   const richHtml=hasRichFormatting(cleanHtml)?cleanHtml:'';
   patch({text:value,richHtml},{text:true},false,true);
   const side=$('shapeText'),canvas=document.querySelector('.slide-stage .selected-object .shape-copy');
   if(side&&side!==source)side.value=value;
   if(canvas&&canvas!==source){if(richHtml)canvas.innerHTML=richHtml;else canvas.textContent=value}
   const thumb=document.querySelector('.slides-index [aria-pressed=true]');
   if(thumb){const caption=title(slide());thumb.title=caption;const preview=board(slide());preview.setAttribute('aria-hidden','true');thumb.replaceChildren(preview,document.createTextNode((current+1)+'. '+caption))}
 }
 function toggleFormat(field){
   const o=item();if(!o||o.kind!=='text')return;
   const copy=document.querySelector('.slide-stage .selected-object .shape-copy[contenteditable]');
   const sel=getSelection(),inInline=copy&&sel&&sel.rangeCount&&copy.contains(sel.anchorNode);
   if(field==='list'){
     if(inInline){
       document.execCommand('insertUnorderedList');
       updateText(copy.innerText,copy,copy.innerHTML);return;
     }
     if(o.richHtml&&/<ul\b/i.test(o.richHtml)){
       patch({richHtml:''},{text:true});
     }else{
       const lines=(o.text||'Punkt').split('\n').map(l=>l.trim()||'Punkt');
       const html='<ul>'+lines.map(l=>'<li>'+l.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</li>').join('')+'</ul>';
       patch({richHtml:html,text:lines.join('\n')},{text:true});
     }
     return;
   }
   if(inInline&&!sel.isCollapsed){
     const cmd={bold:'bold',italic:'italic',underline:'underline'}[field];
     if(cmd){document.execCommand(cmd);updateText(copy.innerText,copy,copy.innerHTML);return}
   }
   patch({[field]:!o[field]},{[field]:true});
 }
 function focusText(shape,x,y){
   const text=shape?.querySelector('.shape-copy[contenteditable]');if(!text)return;
   text.focus({preventScroll:true});
   let range=Number.isFinite(x)&&document.caretRangeFromPoint?.(x,y);
   if(!range||!text.contains(range.startContainer)){range=document.createRange();range.selectNodeContents(text);range.collapse(false)}
   const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
 }
 function removeObject(){const o=item();if(!o)return;const s=slide();selected=null;change({...s,objects:s.objects.filter(v=>v!==o),deleted:o.added?s.deleted:[...s.deleted||[],o.id]})}
 function geometry(el,o){Object.assign(el.style,{left:o.x+'%',top:o.y+'%',width:o.w+'%',height:o.h+'%'})}
 function isDarkHex(hex){
   const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex||'');
   if(!m)return false;
   return (0.299*parseInt(m[1],16)+0.587*parseInt(m[2],16)+0.114*parseInt(m[3],16))<128;
 }
 function setVisual(el,o,mode,dimensions){geometry(el,o);
   if(o.rotation||o.flipH||o.flipV)el.style.transform='rotate('+(o.rotation||0)+'deg) scale('+(o.flipH?-1:1)+','+(o.flipV?-1:1)+')';
   const clip=o.geom==='wedgeRoundRectCallout'?'polygon(0% 0%,100% 0%,100% 78%,40% 78%,22% 100%,26% 78%,0% 78%)':SlideTools13.clips[o.geom];
   if(clip){el.classList.add('native-geometry');el.style.setProperty('--native-clip',clip);el.style.setProperty('--native-fill',o.fill||'transparent');}
   el.style.backgroundColor=clip?'transparent':o.fill||'transparent';
   el.style.borderRadius=o.geom==='ellipse'?'50%':o.geom==='roundRect'?'12%':'';
   if(o.opacity!=null&&o.opacity<1)el.style.opacity=String(o.opacity);
   if(o.borderWidth>0&&!clip)el.style.border=o.borderWidth+'px solid '+(o.borderColor||'#334155');
   if(o.shadow){if(clip)el.style.filter='drop-shadow(0 6px 14px rgba(0,0,0,0.28))';else el.style.boxShadow='0 8px 24px rgba(0,0,0,0.24)'}
   el.classList.toggle('locked-object',!!o.locked);
   if(o.kind==='video'){SlideVideo.render(el,o,mode)}
   else if(o.kind==='image'){const img=new Image();img.alt=o.description||o.name;img.draggable=false;img.src=doc.suiteAssets?.[o.asset]||'';el.append(img)}
   else if(o.kind==='table'&&Array.isArray(o.rows)){
     el.classList.add('slide-table-obj');
     el.style.color=o.color||'#1d1d1f';
     el.style.fontFamily=o.font?CSS.escape(o.font)+', "Segoe UI", Arial, sans-serif':'"Segoe UI", Arial, sans-serif';
     el.style.fontSize=((o.size||15)*12700/dimensions.cx*100)+'cqw';
     const tbl=node('table',undefined,'slide-table');
     o.rows.forEach((rowVals,rIdx)=>{
       const tr=node('tr');
       rowVals.forEach((cellVal,cIdx)=>{
         const cell=node(rIdx===0?'th':'td',cellVal??'');
         if(mode==='edit'&&selected===o.id){
           cell.contentEditable='true';
           cell.setAttribute('aria-label','Tabellcell rad '+(rIdx+1)+' kolumn '+(cIdx+1));
           cell.oninput=()=>{
             const cur=item();if(!cur||cur.kind!=='table')return;
             const nextRows=cur.rows.map(r=>r.slice());
             nextRows[rIdx][cIdx]=cell.innerText.replace(/\n+/g,' ');
             patch({rows:nextRows},{text:true},false,true);
           };
           cell.onpointerdown=e=>e.stopPropagation();
         }
         tr.append(cell);
       });
       tbl.append(tr);
     });
     el.append(tbl);
   }
   else{const copy=node('div',undefined,'shape-copy');
     if(o.richHtml)copy.innerHTML=sanitizeRichHtml(o.richHtml);else copy.textContent=o.text;
     if(o.middle255){el.style.display='flex';el.style.alignItems='center';copy.style.width='100%'}
     el.append(copy);
     if(mode==='edit'&&selected===o.id){
       copy.contentEditable='true';copy.setAttribute('role','textbox');copy.setAttribute('aria-multiline','true');copy.setAttribute('aria-label','Text på presentationsbilden');
       copy.onbeforeinput=e=>{if(e.inputType==='insertParagraph'&&!getSelection()?.anchorNode?.parentElement?.closest('li')){e.preventDefault();document.execCommand('insertLineBreak')}};
       copy.oninput=()=>updateText(copy.innerText,copy,copy.innerHTML);
       copy.onpaste=e=>{
         const imgItem=[...(e.clipboardData?.items||[])].find(it=>it.type.startsWith('image/'));
         if(imgItem){e.preventDefault();protect(()=>addImageFile(imgItem.getAsFile()))();return}
         e.preventDefault();const txt=e.clipboardData?.getData('text/plain')||'';document.execCommand('insertText',false,txt);
       };
     }
     el.style.color=o.color;el.style.fontFamily=o.font?CSS.escape(o.font)+', "Segoe UI", Arial, sans-serif':'"Segoe UI", Arial, sans-serif';el.style.textDecoration=o.underline?'underline':'';el.style.textAlign=({l:'left',ctr:'center',r:'right',just:'justify'})[o.align]||'left';el.style.fontSize=(o.size*12700/dimensions.cx*100)+'cqw';el.style.fontWeight=o.bold?'700':'400';el.style.fontStyle=o.italic?'italic':'normal'}}
 function snapPosition(s,o,nx,ny){
   const threshold=1.2,guides=[];
   const xTargets=[50],yTargets=[50];
   for(const other of s.objects){
     if(other.id===o.id)continue;
     xTargets.push(other.x,other.x+other.w/2,other.x+other.w);
     yTargets.push(other.y,other.y+other.h/2,other.y+other.h);
   }
   let bestX=null,bestDx=threshold;
   for(const t of xTargets){
     for(const [val,off] of [[nx,0],[nx+o.w/2,o.w/2],[nx+o.w,o.w]]){
       const diff=Math.abs(val-t);
       if(diff<bestDx){bestDx=diff;bestX={snap:t-off,line:t}}
     }
   }
   if(bestX){nx=bestX.snap;guides.push({axis:'x',pos:bestX.line})}
   let bestY=null,bestDy=threshold;
   for(const t of yTargets){
     for(const [val,off] of [[ny,0],[ny+o.h/2,o.h/2],[ny+o.h,o.h]]){
       const diff=Math.abs(val-t);
       if(diff<bestDy){bestDy=diff;bestY={snap:t-off,line:t}}
     }
   }
   if(bestY){ny=bestY.snap;guides.push({axis:'y',pos:bestY.line})}
   return {x:nx,y:ny,guides};
 }
 function paintGuides(stage,guides){
   stage.querySelectorAll('.snap-guide').forEach(n=>n.remove());
   for(const g of guides){
     const line=node('div',undefined,'snap-guide '+(g.axis==='x'?'vertical':'horizontal'));
     if(g.axis==='x')line.style.left=g.pos+'%';else line.style.top=g.pos+'%';
     stage.append(line);
   }
 }
 function board(s,mode='preview',dimensions=deck()){const interactive=mode==='edit';const stage=node('div',undefined,'slide-canvas');stage.style.aspectRatio=dimensions.cx+'/'+dimensions.cy;stage.style.backgroundColor=s.bg;
   if(interactive){
     if(showGrid)stage.classList.add('show-grid');
     stage.onpointerdown=e=>{if(e.target===stage&&selected!==null){selected=null;PapyraSuite.render()}};
   }
   for(const o of s.objects){const el=node('div',undefined,'canvas-object');el.dataset.shape=o.id;setVisual(el,o,mode,dimensions);stage.append(el);if(!interactive)continue;
     if(o.anim2512?.effect&&o.anim2512.effect!=='none'){const ab=node('span',String(o.anim2512.order||1),'anim-badge2512');ab.title='Animation '+(o.anim2512.order||1);el.append(ab)}
     el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',o.description||o.name);
     if(selected===o.id){
       el.classList.add('selected-object');
       if(!o.locked){
         for(const dir of ['nw','n','ne','e','se','s','sw','w']){
           const h=node('span',undefined,'resize-handle handle-'+dir+(dir==='se'?' resize-object':''));
           h.dataset.handle=dir;h.title='Ändra storlek';el.append(h);
         }
         const rot=node('span',undefined,'rotate-object');rot.dataset.handle='rotate';rot.title='Rotera objekt';el.append(rot);
       }
     }
     el.oncontextmenu=e=>{
       if(e.target.isContentEditable)return;
       e.preventDefault();e.stopPropagation();openObjectMenu(o,el,e.clientX,e.clientY);
     };
     el.onkeydown=e=>{
       if(e.target.closest('video'))return;
       if(e.target.isContentEditable){if(e.key==='Escape'){e.preventDefault();el.focus()}return}
       if(e.key==='Enter'&&o.kind==='text'){e.preventDefault();selected=o.id;PapyraSuite.render();focusText(document.querySelector('.slide-stage .selected-object'));return}
       if(e.key==='Delete'){if(o.locked){notify('Objektet är låst. Lås upp det i sidopanelen först.');return}selected=o.id;removeObject();return}
       const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(v){e.preventDefault();if(o.locked)return;selected=o.id;const distance=e.shiftKey?5:e.altKey?0.1:1;patch({x:o.x+v[0]*distance,y:o.y+v[1]*distance},{pos:true});document.querySelector('.slide-stage [data-shape="'+o.id+'"]')?.focus()}};
     el.onpointerdown=e=>{if(e.button!==0||e.target.isContentEditable||e.target.closest('video'))return;e.preventDefault();e.stopPropagation();
       const a=stage.getBoundingClientRect(),x=e.clientX,y=e.clientY,handle=e.target.dataset?.handle||'';let values=null,transformChanged=false;
       selected=o.id;el.setPointerCapture(e.pointerId);el.classList.add('selected-object');
       if(o.locked){
         el.onpointerup=up=>{el.onpointerup=null;PapyraSuite.render();if(o.kind==='text')focusText(document.querySelector('.slide-stage .selected-object'),up.clientX,up.clientY)};
         return;
       }
       el.onpointermove=m=>{
         if(handle==='rotate'){
           const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
           let deg=Math.atan2(m.clientY-cy,m.clientX-cx)*180/Math.PI+90;
           if(m.shiftKey)deg=Math.round(deg/15)*15;else deg=Math.round(deg);
           deg=((deg%360)+360)%360;
           values={rotation:deg};transformChanged=true;
           el.style.transform='rotate('+deg+'deg) scale('+(o.flipH?-1:1)+','+(o.flipV?-1:1)+')';
           return;
         }
         const dx=(m.clientX-x)/a.width*100,dy=(m.clientY-y)/a.height*100;if(Math.abs(dx)+Math.abs(dy)<.35&&!values)return;
         if(handle){
           let nx=o.x,ny=o.y,nw=o.w,nh=o.h;
           if(handle.includes('e'))nw=Math.max(2,Math.min(200,o.w+dx));
           if(handle.includes('s'))nh=Math.max(2,Math.min(200,o.h+dy));
           if(handle.includes('w')){const d=Math.min(o.w-2,dx);nx=o.x+d;nw=o.w-d}
           if(handle.includes('n')){const d=Math.min(o.h-2,dy);ny=o.y+d;nh=o.h-d}
           values={x:nx,y:ny,w:nw,h:nh};geometry(el,{...o,...values});
         }else{
           let nx=Math.max(-o.w+2,Math.min(98,o.x+dx)),ny=Math.max(-o.h+2,Math.min(98,o.y+dy));
           if(!m.altKey){const snapped=snapPosition(s,o,nx,ny);nx=snapped.x;ny=snapped.y;paintGuides(stage,snapped.guides)}
           else paintGuides(stage,[]);
           values={x:nx,y:ny};geometry(el,{...o,...values});
         }
       };
       el.onpointerup=up=>{el.onpointermove=null;el.onpointerup=null;paintGuides(stage,[]);
         if(values)patch(values,transformChanged?{transform:true}:{pos:true});
         else{PapyraSuite.render();if(o.kind==='text')focusText(document.querySelector('.slide-stage .selected-object'),up.clientX,up.clientY)}};
       el.onpointercancel=()=>{el.onpointermove=el.onpointerup=null;paintGuides(stage,[]);PapyraSuite.render()};};
   }
   if(dimensions.footer||dimensions.showSlideNumbers){
     const idx=dimensions.slides?.indexOf(s)??-1;
     const foot=node('div',undefined,'slide-footer-bar');
     foot.style.color=isDarkHex(s.bg)?'#eef2f7':'#2a3140';
     foot.append(node('span',dimensions.footer||''),node('span',dimensions.showSlideNumbers&&idx>=0?String(idx+1):''));
     stage.append(foot);
   }
   return stage}
 document.addEventListener('copy',e=>{
   if(doc?.layout.suite?.kind!=='pptx'||dialog.open||show||e.target.closest('input,textarea,[contenteditable]'))return;
   if(item()){copySelected()}
 });
 document.addEventListener('paste',e=>{
   if(doc?.layout.suite?.kind!=='pptx'||dialog.open||show||e.target.closest('input,textarea,[contenteditable]'))return;
   const imgItem=[...(e.clipboardData?.items||[])].find(it=>it.type.startsWith('image/'));
   if(imgItem){e.preventDefault();protect(()=>addImageFile(imgItem.getAsFile()))();return}
   if(clipObject){e.preventDefault();pasteObject()}
 });
 function endShow(){clearTimeout(showTimer);clearInterval(clockTimer);clockTimer=null;if(!show)return;SlideVideo.stop(show);show.remove();show=null;document.dispatchEvent(new Event('showEnd24'));setTimeout(Tools24.stopTiming,0);if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}
 document.addEventListener('fullscreenchange',()=>{if(show&&!document.fullscreenElement)endShow()});
 function reviewDeck() {
   const slides = deck().slides;
   const countWords = text => (text || '').trim().match(/\S+/g)?.length || 0;
   const visible = slides.filter(sl => !sl.hidden);
   const report = section('Kontrollera presentationen');
   const summary = node('div', undefined, 'review-summary');
   const pace = node('select');
   pace.setAttribute('aria-label','Taltempo i ord per minut');
   for (const speed of [100, 120, 150]) pace.append(new Option(speed+' ord/min',speed));
   pace.value = '120';
   const timing = node('strong');
   const words = visible.reduce((n,sl) => n + countWords(sl.notes),0);
   function updateTime() {
     const seconds = Math.round(words * 60 / Number(pace.value));
     timing.textContent = Math.floor(seconds/60)+' min '+seconds%60+' s';
   }
   pace.onchange = updateTime;
   updateTime();
   const metrics = node('div');
   metrics.append(node('small','Beräknad talartid'),timing);
   summary.append(metrics,pace);
   report.append(summary, node('p', visible.length + ' av ' + slides.length + ' bilder visas i bildspelet. Tiden gäller ' +
     words.toLocaleString('sv-SE') + ' ord i deras talaranteckningar.', 'dlg-note'));
   const list = node('div', undefined, 'review-slides');
   for (const [i,sl] of slides.entries()) {
     const hints = [];
     const objects = sl.objects;
     const text = objects.map(obj => obj.kind === 'table' ? obj.rows.flat().join(' ') : obj.text || '').join(' ');
     if (sl.hidden) hints.push('Dold i bildspelet');
     if (!objects.length) hints.push('Tom bild');
     if (!countWords(sl.notes)) hints.push('Saknar talaranteckningar');
     if (countWords(text) > 60) hints.push('Mycket text ('+countWords(text)+' ord)');
     if (objects.some(obj => obj.x < -0.1 || obj.y < -0.1 || obj.x + obj.w > 100.1 || obj.y + obj.h > 100.1))
       hints.push('Objekt utanför bildytan');
     const row = button('', () => {
       dialog.close();
       lightTable = false;
       selectSlide(i);
       if (!countWords(sl.notes)) $('speakerNotes')?.focus();
     },'review-slide');
     const info = node('span');
     info.append(node('strong',title(sl)),node('small',hints.join(' · ') || 'Inga anmärkningar'));
     row.append(node('span',String(i+1),'review-index'),info,icon('chevron-right'));
     list.append(row);
   }
   report.append(list);
 }
 function present(){presentFrom(current)}
 function presentFrom(first,options={}){
   endShow();
   const slides=deck().slides;
   const visible=options.paths257?options.paths257.map(path=>slides.findIndex(sl=>sl.path===path&&!sl.hidden)).filter(i=>i>=0):
     slides.map((s,i)=>s.hidden?-1:i).filter(i=>i!==-1);
   if(!visible.length){notify('Alla presentationsbilder är dolda.');return;}
   let pos=visible.findIndex(i=>i>=first),dark=false,presenter=!!options.presenter,tool='none',animStep=null,rehearseFinished=false;
   let elapsed=0,slideElapsed=0,paused=false,notesSize=15,zoomKey;
   function finishShow(){
     const cb=options.rehearse2512?.onFinish;
     endShow();
     if(cb&&!rehearseFinished){rehearseFinished=true;cb()}
   }
   if(pos<0)pos=visible.length-1;
   SlideVideo.stop(document.querySelector('.slide-stage'));
   show=node('section',undefined,'slide-show');show.style.setProperty('--show-width',(deck().cx/deck().cy*100)+'vh');show.tabIndex=-1;show.setAttribute('aria-label','Bildspel');document.body.append(show);
   let deadline=0;
   function advance(ms){
     deadline=performance.now()+ms;
     showTimer=setTimeout(()=>step(1),ms);
   }
   function overview(){
     if(!show||show.querySelector('.navigator253'))return;
     const wasPaused=paused,remaining=Math.max(0,deadline-performance.now());
     paused=true;clearTimeout(showTimer);
     const items=visible.map((index,pos)=>{
       const sl=deck().slides[index];
       return {index,pos,title:title(sl),preview:()=>board(sl,'preview'),
         text:sl.objects.filter(o=>o.kind==='text').map(o=>o.text).join(' ')};
     });
     Zagros253.overview(show,items,pos,next=>{
       paused=wasPaused;
       if(next!=null&&next!==pos){pos=next;slideElapsed=0;paint()}
       else if(options.seconds&&pos<visible.length-1)advance(remaining);
     });
   }
   let closeTimer=null;
   function toggleTimer(){
     if(closeTimer){closeTimer();return}
     if(!show||show.querySelector('.navigator253'))return;
     const wasPaused=paused,remaining=Math.max(0,deadline-performance.now());
     paused=true;clearTimeout(showTimer);
     closeTimer=Zagros256.countdown(show,options.audience,()=>{
       closeTimer=null;paused=wasPaused;
       if(options.seconds&&pos<visible.length-1)advance(remaining);
     });
   }
   const fmtClock=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
   clockTimer=setInterval(()=>{if(!paused){elapsed++;slideElapsed++;const el=show?.querySelector('.presenter-clock');if(el)el.textContent=fmtClock(elapsed);const slEl=show?.querySelector('.presenter-slide-clock');if(slEl)slEl.textContent='Bild: '+fmtClock(slideElapsed)}},1000);
   function paint(){
     clearTimeout(showTimer);
     const i=visible[pos],active=deck().slides[i],surface=board(active,'show');SlideVideo.stop(show);
     if(['fade','push','wipe'].includes(active.transition))surface.classList.add('play-'+active.transition);
     surface.style.visibility=dark?'hidden':'';
     show.classList.toggle('presenter-mode',presenter);
     const stageWrap=node('div',undefined,'show-stage-wrap');
     stageWrap.append(surface);Tools24.playback(i,active,surface,options);
     animStep=window.Zagros2512?.prepareShowAnimations?.(active,surface)||null;
     options.rehearse2512?.onSlide?.(i);
     for(const el of surface.children){
       const link=active.objects.find(o=>o.id===el.dataset.shape)?.jump24;
       if(!link)continue;
       const dest=visible.findIndex(k=>deck().slides[k].path===link);if(dest<0)continue;
       el.style.pointerEvents='auto';el.style.cursor='pointer';el.tabIndex=0;
       el.setAttribute('role','link');el.setAttribute('aria-label','Gå till bild '+(visible[dest]+1));
       el.onclick=()=>{pos=dest;slideElapsed=0;paint()};
       el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.click()}};
     }
     if(options.audience&&!options.audience.closed){
       const other=options.audience.document,copy=board(active,'show');
       copy.style.width='min(100vw,'+(deck().cx/deck().cy*100)+'vh)';
       copy.style.visibility=surface.style.visibility;
       SlideVideo.stop(other.body);other.body.replaceChildren(copy);
       Tools24.playback(i,active,copy,{});
     }
     const inkCanvas=node('canvas',undefined,'show-annotate');inkCanvas.width=1600;inkCanvas.height=900;
     inkCanvas.hidden=tool!=='pen';
     const laser=node('div',undefined,'laser-dot');laser.hidden=true;
     stageWrap.append(inkCanvas,laser);
     const ctx=inkCanvas.getContext('2d');let drawing=false;
     const toCanvas=e=>{const r=inkCanvas.getBoundingClientRect();return [(e.clientX-r.left)*inkCanvas.width/r.width,(e.clientY-r.top)*inkCanvas.height/r.height]};
     inkCanvas.onpointerdown=e=>{if(tool!=='pen')return;drawing=true;inkCanvas.setPointerCapture(e.pointerId);ctx.beginPath();ctx.strokeStyle='#ef4444';ctx.lineWidth=5;ctx.lineCap='round';const [px,py]=toCanvas(e);ctx.moveTo(px,py);ctx.lineTo(px+.1,py);ctx.stroke()};
     inkCanvas.onpointermove=e=>{if(!drawing)return;const [px,py]=toCanvas(e);ctx.lineTo(px,py);ctx.stroke()};
     inkCanvas.onpointerup=inkCanvas.onpointercancel=()=>{drawing=false};
     stageWrap.onpointermove=e=>{
       if(tool!=='laser'){laser.hidden=true;return}
       const r=stageWrap.getBoundingClientRect();laser.hidden=false;
       laser.style.left=(e.clientX-r.left)+'px';laser.style.top=(e.clientY-r.top)+'px';
     };
     stageWrap.onpointerleave=()=>{laser.hidden=true};
     stageWrap.onclick=e=>{
       if(tool!=='none'||e.target.closest('video,button,select,[role=link],.present-pan'))return;
       step(1);
     };
     if(presenter){
       const grid=node('div',undefined,'presenter-grid'),side=node('aside',undefined,'presenter-side');
       const timerRow=node('div',undefined,'presenter-timer');
       const clocks=node('div');
       clocks.append(node('strong',fmtClock(elapsed),'presenter-clock'),node('div'),node('small','Bild: '+fmtClock(slideElapsed),'presenter-slide-clock'));
       timerRow.append(clocks,PapyraSuite.action(paused?'Fortsätt':'Pausa',()=>{paused=!paused;paint()}),PapyraSuite.action('Nollställ',()=>{elapsed=0;slideElapsed=0;paint()}));
       side.append(timerRow);
       const nextIdx=pos+1<visible.length?visible[pos+1]:-1;
       const nextBox=node('div',undefined,'presenter-next');
       nextBox.append(node('small',nextIdx>=0?'Nästa bild ('+(nextIdx+1)+')':'Sista bilden'));
       if(nextIdx>=0)nextBox.append(board(deck().slides[nextIdx],'preview'));
       side.append(nextBox);
       const notesBox=node('div',undefined,'presenter-notes');
       const notesHead=node('div',undefined,'presenter-notes-head');
       notesHead.append(node('small','Talaranteckningar'));
       const fontBtns=node('div');fontBtns.style.display='flex';fontBtns.style.gap='4px';
       fontBtns.append(PapyraSuite.action('A−',()=>{notesSize=Math.max(12,notesSize-2);paint()}),PapyraSuite.action('A+',()=>{notesSize=Math.min(28,notesSize+2);paint()}));
       notesHead.append(fontBtns);
       const notesP=node('p',active.notes||'Inga talaranteckningar för den här bilden.');notesP.style.fontSize=notesSize+'px';
       notesBox.append(notesHead,notesP);
       side.append(notesBox);
       grid.append(stageWrap,side);show.replaceChildren(grid);
     }else{
       show.replaceChildren(stageWrap);
       if(options.speaker)show.append(node('aside',active.notes||'Inga talaranteckningar.','speaker-overlay'));
     }
     const bar=node('div',undefined,'show-controls');
     const back=PapyraSuite.action('Föregående',()=>step(-1),'chevron-left'),next=PapyraSuite.action('Nästa',()=>step(1),'chevron-right');
     back.disabled=!options.loop&&pos===0;next.disabled=!options.loop&&pos===visible.length-1&&!animStep?.hasNext?.();
     bar.append(back,node('span',options.paths257?(pos+1)+' / '+visible.length:(i+1)+' / '+deck().slides.length),next);
     const laserBtn=PapyraSuite.action('Laser (L)',()=>{tool=tool==='laser'?'none':'laser';paint()},'pointer');
     laserBtn.setAttribute('aria-pressed',String(tool==='laser'));
     const penBtn=PapyraSuite.action('Penna (P)',()=>{tool=tool==='pen'?'none':'pen';paint()},'pen-line');
     penBtn.setAttribute('aria-pressed',String(tool==='pen'));
     bar.append(PapyraSuite.action('Översikt (G)',overview,'layout-grid'),PapyraSuite.action('Nedräkning (T)',toggleTimer,'timer256'),laserBtn,penBtn);
     const audience=options.audience&&!options.audience.closed?options.audience.document.querySelector('.slide-canvas'):null;
     zoomKey=Zagros252.magnifier(stageWrap,surface,bar,audience);
     if(tool==='pen')bar.append(PapyraSuite.action('Rensa',()=>ctx.clearRect(0,0,inkCanvas.width,inkCanvas.height)));
     const pvBtn=PapyraSuite.action(presenter?'Standardvy':'Föredragshållarvy',()=>{presenter=!presenter;paint()},'monitor');
     pvBtn.setAttribute('aria-pressed',String(presenter));bar.append(pvBtn);
     if(options.curtain){
       const toggle=PapyraSuite.action(dark?'Visa bilden':'Mörklägg',()=>{dark=!dark;paint();});
       toggle.setAttribute('aria-pressed',String(dark));bar.append(toggle);
     }
     if(options.jump)bar.append(PapyraSuite.select('Gå till bild',visible.map(n=>[String(n),'Bild '+(n+1)]),String(i),v=>{pos=visible.indexOf(+v);slideElapsed=0;paint();show.focus();}));
     bar.append(PapyraSuite.action('Avsluta',finishShow,'x'));show.append(bar);
     if(!show.contains(document.activeElement))show.focus({preventScroll:true});
     if(options.seconds&&pos<visible.length-1)advance(options.seconds*1000);
   }
   function step(d){
     if(d>0&&animStep?.revealNext?.()){
       const nextBtn=show?.querySelector('.show-controls button:nth-child(3)');
       if(nextBtn)nextBtn.disabled=!options.loop&&pos===visible.length-1&&!animStep.hasNext();
       return;
     }
     pos=options.loop?(pos+d+visible.length)%visible.length:Math.min(visible.length-1,Math.max(0,pos+d));slideElapsed=0;paint();show.focus();
   }
   show.onkeydown=e=>{
     if(e.target.closest('.navigator253'))return;
     if(e.key.toLowerCase()==='t'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();e.stopPropagation();toggleTimer();return}
     if(closeTimer){e.preventDefault();if(e.key==='Escape')closeTimer();return}
     if(e.key.toLowerCase()==='g'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();e.stopPropagation();overview();return}
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishShow();return;}if(e.target.closest('video,button,select'))return;
     const lk=e.key.toLowerCase();
     if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&zoomKey?.(lk)){e.preventDefault();e.stopPropagation();return}
     if(lk==='l'){tool=tool==='laser'?'none':'laser';paint();return}
     if(lk==='p'){tool=tool==='pen'?'none':'pen';paint();return}
     if(lk==='c'){const cv=show.querySelector('.show-annotate');cv?.getContext('2d').clearRect(0,0,cv.width,cv.height);return}
     if((options.curtain||presenter)&&lk==='b'){dark=!dark;paint();return}
     if(['ArrowRight','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();step(1);}
     if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();step(-1);}
   };
   paint();show.focus();if(!options.audience)show.requestFullscreen?.().catch(()=>{});
   if(options.overview)overview();else if(options.timer256)toggleTimer();
 }
 function toolsContext(){
   function reorder(slides,selectedSlide){current=slides.indexOf(selectedSlide);selected=null;PapyraSuite.commit({...deck(),slides});}
   function insertSlides(pages){
     const d=deck();if(d.slides.length+pages.length>350)throw Error('Högst 350 bilder ryms i en presentation.');
     const added=pages.map(p=>{const sl=newSlide(slide(),'title');sl.objects[0].text=p.title;sl.objects[1].text=p.text;return sl;});
     const slides=d.slides.slice();slides.splice(current+1,0,...added);reorder(slides,added[0]);
   }
   function graphicSlides(pages){
     const d=deck();
     if(!pages.length||d.slides.length+pages.length>350)throw Error('Högst 350 bilder ryms i en presentation.');
     const added=pages.map(objects=>({...newSlide(slide(),'blank'),bg:'#ffffff',bgChanged:true,objects}));
     const slides=d.slides.slice();slides.splice(current+1,0,...added);reorder(slides,added[0]);
   }
   return {slide,deck,item,patch,change,title,nextId,reorder,insertSlides,graphicSlides,index:()=>current,select:selectSlide,
     show:opts=>presentFrom(current,opts),
     across:fn=>PapyraSuite.commit({...deck(),slides:deck().slides.map(fn)}),
     graphicSlide:objects=>{
       const d=deck();if(d.slides.length>=350)throw Error('Högst 350 bilder ryms i en presentation.');
       const next={...newSlide(slide(),'blank'),bg:'#ffffff',bgChanged:true,objects};
       const slides=d.slides.slice();slides.splice(current+1,0,next);reorder(slides,next);
     },
     append:objects=>{selected=objects[0].id;change({...slide(),objects:[...slide().objects,...objects]});}};
 }

 function renderTools(host){
   const {action,select,color}=PapyraSuite,ribbon=SuiteRibbon.create(host,'pptx',['Arkiv','Start','Infoga','Design','Bildspel','Visa','Hjälp'],()=>renderTools(host));
   const notes=()=>{ZagrosView.showNotes();$('speakerNotes')?.focus()};
   const share=()=>RibbonTools.choices('Dela presentationen',[
     ['Spara delningskopia …',async()=>PapyraFiles.shareCopy(await PapyraSuite.exportFile(),cleanName($('title').value)+'.pptx'),'copy'],
     ['Exportera som PDF …',()=>PapyraFiles.exportPdf(),'printer'],
     ['Skriv ut',()=>window.print(),'printer']]);
   SuiteRibbon.header('Sök i presentationen',find,'Talaranteckningar',notes,'notebook-pen');
   ribbon.utility('Starta bildspel',present,'slide-play');
   ribbon.utility('Dela',share,'share','share-action');
   if(ribbon.folded){SuiteRibbon.watch(host,ribbon);return}
   function picker(theme){
     const b=action(theme?'Tema':'Bildlayout',()=>openGallery(theme?'theme':'layout'),theme?'palette':'layout-template');
     b.id=theme?'slideThemePicker':'slideLayoutPicker';b.setAttribute('aria-haspopup','dialog');return b
   }
   const add=()=>action('Ny bild',()=>addSlide('title'),'plus'),duplicate=()=>action('Duplicera',()=>addSlide('duplicate'),'copy');
   const text=()=>action('Textruta',()=>addObject('text'),'type'),tableBtn=()=>action('Tabell',addTableDialog,'table-2'),picture=()=>action('Bild från fil',insertPicture,'image'),video=()=>action('Video från fil',insertVideo,'play');
   const transition=()=>select('Övergång',[['','Ingen övergång'],['fade','Tona'],['push','Skjut'],['wipe','Svep']],slide().transition||'',v=>change({...slide(),transition:v,transitionChanged:true}));
   const group=ribbon.group;
   const studio=(label,category,glyph)=>action(label,()=>SlideTools14.open(toolsContext(),category),glyph);
   const o=item(),isText=o?.kind==='text';
   switch(ribbon.tab){
     case 'Arkiv':
       group('OpenDocument',action(Zagros2512.names.backstage,()=>Zagros2512.backstage('info'),'backstage2512'),action('Spara kopia som ODP',OpenDocument.copy,'download'),...(doc.odfFormat?[action('Spara kopia som PPTX',OpenDocument.officeCopy,'copy')]:[]));
       group('Presentation',action('Ny presentation',()=>$('new-pptx').click(),'plus'),action('Öppna',()=>$('open').click(),'folder-open'),action('Spara',()=>saveFile(false),'hard-drive'),
         action('Spara som …',()=>saveFile(true),'download'),action('Versionshistorik',()=>window.ZagrosEnhancements?.openSnapshots(),'history'),action('Exportera som PDF …',()=>PapyraFiles.exportPdf(),'printer'),action('Skriv ut',()=>window.print(),'printer'));break;
     case 'Start': {
       ribbon.groups.classList.add('slide-home-groups');
       const tile=b=>{b.dataset.tile='';return b};
       group('Bilder',...[add(),duplicate(),picker(false),picker(true)].map(tile));
       const fontSel=select('Typsnitt',[...new Set([o?.font||'Aptos','Aptos','Arial','Calibri','Georgia','Verdana','Times New Roman'])].map(v=>[v,v]),o?.font||'Aptos',v=>patch({font:v},{font:true}));
       const sizeSel=select('Textstorlek',[...new Set([12,14,16,18,20,24,28,32,36,44,54,64,o?.size||20])].sort((a,b)=>a-b).map(v=>[String(v),String(v)]),String(o?.size||20),v=>patch({size:+v},{size:true}));
       const iconToggle=(label,glyph,fn,pressed)=>{const b=action('',fn,glyph);b.title=label;b.setAttribute('aria-label',label);b.classList.add('icon-only');if(pressed!==undefined)b.setAttribute('aria-pressed',String(!!pressed));return b};
       const bBtn=iconToggle('Fet','bold',()=>toggleFormat('bold'),o?.bold);
       const iBtn=iconToggle('Kursiv','italic',()=>toggleFormat('italic'),o?.italic);
       const uBtn=iconToggle('Understruken','underline',()=>toggleFormat('underline'),o?.underline);
       const lBtn=iconToggle('Punktlista','list',()=>toggleFormat('list'),!!(o?.richHtml&&/<ul\b/i.test(o.richHtml)));
       const paintBtn=iconToggle(Zagros2512.names.slidePainter,'brush',()=>Zagros2512.slideFormatPainter(),Zagros2512.slidePainterActive);
       paintBtn.disabled=!o;
       const colPick=color('Textfärg',o?.color||'#272335',v=>patch({color:v},{color:true}));
       colPick.title='Textfärg';colPick.firstChild.textContent='';colPick.prepend(icon('baseline'));
       const alignSel=select('Textjustering',[['l','Vänster'],['ctr','Centrera'],['r','Höger']],o?.align||'l',v=>patch({align:v},{align:true}));
       for(const ctrl of [fontSel,sizeSel,bBtn,iBtn,uBtn,lBtn,alignSel])ctrl.disabled=!isText;
       colPick.querySelector('input').disabled=!isText;
       group('Text',fontSel,sizeSel,bBtn,iBtn,uBtn,lBtn,colPick,alignSel);
       fontSel.parentElement.classList.add('slide-font-tools');
       group('Infoga',...[text(),tableBtn(),action('SmartArt',()=>Zagros2512.smartArt(),'smartart2512'),picture(),video()].map(tile));
       group('Bildspel',tile(action('Presentera',present,'slide-play')),tile(action(Zagros2512.names.animations,()=>Zagros2512.animations(),'animate2512')),transition());
       group('Verktyg',action(Zagros2512.names.slidePainter,()=>Zagros2512.slideFormatPainter(),'brush'),action('Produktivitetsverktyg',()=>SlideProductivity.open('Produktivitetsverktyg för presentation',toolsContext()),'layout-template'),studio('Bildverktyg',null,'layout-template'),studio('Bearbeta objekttext','Objekttext','type'),action('Presentationsverktyg',()=>SlideTools13.open(toolsContext()),'book-open'));
       break;
     }
     case 'Infoga':
       group('Navigering',action('Bilder från mall',()=>Zagros258.insertSlides(),'layout-grid'),action('Klickbar agenda',()=>Zagros255.agenda(),'list-tree'));
       group('Datagrafik',action(Zagros2512.names.smartArt,()=>Zagros2512.smartArt(),'smartart2512'),studio('Datagrafik','Datagrafik','chart-no-axes-column'));group('Bild och objekt',add(),picker(false),text(),tableBtn(),picture(),video(),
         select('Figur',[['','Figur'],['rect','Rektangel'],['ellipse','Ellips'],['roundRect','Rundad rektangel'],['rightArrow','Pil'],['diamond','Romb'],['star5','Stjärna'],['triangle','Triangel'],['wedgeRoundRectCallout','Pratbubbla']],'',k=>{if(k)addObject(k)}),action(Zagros2512.names.slideComments,()=>Zagros2512.slideComments(),'notebook-pen'));break;
     case 'Design':
       group('Placering',studio('Objektplacering','Objektplacering','layout-template'));group('Bilddesign',picker(true),picker(false),color('Bakgrund',slide().bg,v=>change({...slide(),bg:v,bgChanged:true})),action('Sidmall & bildnummer',masterDialog,'tag'));break;
     case 'Bildspel':
       group('Urval',action(Zagros2510.names.pptx,Zagros2510.chapters,'layout-grid'),action('Talarkort i Skriv',Zagros259.speaker,'file-text'),action('Egna bildspel',()=>Zagros257.shows(),'shows257'));
       group('Tid',action(Zagros2512.names.animations,()=>Zagros2512.animations(),'animate2512'),action(Zagros2512.names.rehearse,()=>Zagros2512.rehearseTimings(),'rehearse2512'),action('Nedräkning',()=>Zagros256.timerSetup(),'timer256'));
       group('Manus',action('Åhörarkopior',()=>Zagros254.handouts(),'printer'),studio('Talarstöd','Talarstöd','notebook-pen'));group('Visning',action('Starta med bildöversikt',()=>presentFrom(0,{overview:true}),'layout-grid'),action('Starta från början',()=>presentFrom(0),'slide-play'),action('Starta från aktuell bild',present,'play'),action('Föredragshållarvy',()=>presentFrom(current,{presenter:true,curtain:true,jump:true}),'monitor'),transition());break;
     case 'Visa':
       group('Granska',action(Zagros2512.names.slideComments,()=>Zagros2512.slideComments(),'notebook-pen'),action('Kontrollera presentationen',reviewDeck,'check-square'),studio('Bildgranskning','Bildgranskning','search'),studio('Manusanalys','Manusanalys','list-tree'));group('Navigering',action(lightTable?'Stäng bildsorterare':'Bildsorterare',()=>toggleLightTable(),'layout-grid'),action(showGrid?'Dölj stödrutnät':'Stödrutnät',()=>toggleGrid(),'grid'),select('Bildzoom',[['fit','Anpassa'],['75','75 %'],['100','100 %'],['125','125 %']],slideZoom,v=>{setZoom(v);ZagrosView.sync()}),action('Sök i bilder och anteckningar',find,'search'),action('Visa talaranteckningar',notes,'notebook-pen'),
         action('Gå till bildminiatyrerna',()=>activeThumb()?.focus(),'panels-top-left'),action('Växla ljust/mörkt tema',()=>window.ZagrosEnhancements?.toggleTheme(),'sun'));break;
     case 'Hjälp':
       group('Presentationshjälp',action('Kommandopalett (Ctrl+K)',()=>window.ZagrosEnhancements?.openCommandPalette(),'command'),action('Kortkommandon',()=>window.ZagrosEnhancements?.openShortcuts(),'keyboard'),action('Använd presentationer',()=>{
         section('Presentationer');body.append(node('p','Under Start och Infoga formaterar du text, lägger till tabeller, bilder (PNG, JPG, WebP, GIF, SVG), vektorfigurer och videor. Använd Bildsorterare och Stödrutnät under Visa, Sidmall & bildnummer under Design, och snabbstilar i inspektorn till höger. Starta bildspelet med F5, växla till Föredragshållarvy, och tryck L för laserpekare eller P för ritpenna.'));
       },'book-open'),action('Sök efter uppdateringar',()=>window.ZagrosEnhancements?.checkUpdates(),'refresh-cw'));break;
   }
   SuiteRibbon.watch(host,ribbon);
   if(ribbon.tab==='Start'&&!ribbon.folded)MaterialBar.add(host,'slides',[
     ['Skapa datagrafik','chart-no-axes-column',()=>SlideTools14.open(toolsContext(),'Datagrafik')],
     ['Ordna objekt','layout-template',()=>SlideTools14.open(toolsContext(),'Objektplacering')],
     ['Arbeta med talarmanus','notebook-pen',()=>SlideTools14.open(toolsContext(),'Talarstöd')],
     ['Granska bilder','search',()=>SlideTools14.open(toolsContext(),'Bildgranskning')]
   ]);
 }
 let slideSizeObserver,relayout;
 function setZoom(value){slideZoom=value;relayout?.()}
 document.addEventListener('draftleaving',()=>slideSizeObserver?.disconnect());
 function render(view,tools){const d=deck();current=Math.max(0,Math.min(current,d.slides.length-1));const s=slide(),o=item(),{action,select,color}=PapyraSuite;
   renderTools(tools);
   const layoutEl=node('div',undefined,'slides-work'),rail=node('aside',undefined,'slides-index'),stage=node('div',undefined,'slide-stage'),ins=node('aside',undefined,'slide-inspector');rail.setAttribute('aria-label','Presentationsbilder');
   rail.append(node('h2','Presentationsbilder'));
   const addTools=node('div');rail.append(addTools);
   const addButton = OfficeStudio.action(addTools,'Ny bild','plus',()=>addSlide('title'));
   addButton.setAttribute('aria-label','Lägg till presentationsbild');
   for(const [i,sl] of d.slides.entries()){const b=action((i+1)+'. '+title(sl),()=>selectSlide(i));
     b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-keyshortcuts','Delete Shift+F10');
     b.draggable=true;
     b.ondragstart=e=>{dragSlideIndex=i;e.dataTransfer?.setData('text/plain',String(i));b.classList.add('dragging')};
     b.ondragend=()=>{dragSlideIndex=-1;b.classList.remove('dragging');rail.querySelectorAll('.drag-over').forEach(n=>n.classList.remove('drag-over'))};
     b.ondragover=e=>{if(dragSlideIndex<0||dragSlideIndex===i)return;e.preventDefault();b.classList.add('drag-over')};
     b.ondragleave=()=>b.classList.remove('drag-over');
     b.ondrop=e=>{e.preventDefault();b.classList.remove('drag-over');const from=dragSlideIndex;dragSlideIndex=-1;if(from>=0&&from!==i)moveTo(from,i)};
     b.oncontextmenu=e=>{
       if(window.papyraNativeSlideMenu){requestNativeMenu(i);return}
       if(e.shiftKey&&e.button===2)return;
       e.preventDefault();openSlideMenu(i,e.clientX,e.clientY);
     };
     b.onkeydown=e=>{
       if(!e.altKey && ['ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
         e.preventDefault();e.stopPropagation();
         const to=e.key==='Home'?0:e.key==='End'?d.slides.length-1:i+(e.key==='ArrowDown'?1:-1);
         if(to<0||to>=d.slides.length||to===i)return;
         if(e.ctrlKey||e.metaKey){moveTo(i,to);focusThumbnail()}else selectSlide(to);
         return;
       }
       if(!e.altKey && (e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='d'){
         e.preventDefault();e.stopPropagation();
         if(!e.repeat){current=i;addSlide('duplicate');focusThumbnail()}
         return;
       }
       if(e.key==='Delete'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
         e.preventDefault();if(e.repeat)return;if(current!==i)selectSlide(i);removeSlide();
       }else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){
         if(!window.papyraNativeSlideMenu){e.preventDefault();openSlideMenu(i)}
       }
     };b.title=(sl.hidden?'Dold · ':'')+title(sl);b.classList.toggle('hidden-slide',!!sl.hidden);const thumb=board(sl);thumb.setAttribute('aria-hidden','true');b.prepend(thumb);b.setAttribute('aria-pressed',String(i===current));rail.append(b)}
   const nav=node('div',undefined,'slide-order');for(const [label,fn,ico,disabled] of [['Flytta upp',()=>move(-1),'arrow-up',!current],['Flytta ned',()=>move(1),'arrow-down',current===d.slides.length-1],['Ta bort bild',removeSlide,'trash-2',false]]){const b=action(label,fn,ico);b.disabled=disabled;nav.append(b)}rail.append(nav);
   let notesBox=null;
   if(lightTable){
     const grid=node('div',undefined,'slide-light-table');grid.id='slideLightTable';grid.setAttribute('aria-label','Bildsorterare');
     for(const [i,sl] of d.slides.entries()){
       const card=node('button',undefined,'light-table-card');card.type='button';card.setAttribute('aria-pressed',String(i===current));
       card.draggable=true;
       card.ondragstart=e=>{dragSlideIndex=i;e.dataTransfer?.setData('text/plain',String(i));card.classList.add('dragging')};
       card.ondragend=()=>{dragSlideIndex=-1;card.classList.remove('dragging');grid.querySelectorAll('.drag-over').forEach(n=>n.classList.remove('drag-over'))};
       card.ondragover=e=>{if(dragSlideIndex<0||dragSlideIndex===i)return;e.preventDefault();card.classList.add('drag-over')};
       card.ondragleave=()=>card.classList.remove('drag-over');
       card.ondrop=e=>{e.preventDefault();card.classList.remove('drag-over');const from=dragSlideIndex;dragSlideIndex=-1;if(from>=0&&from!==i)moveTo(from,i)};
       card.onclick=()=>{current=i;selected=null;PapyraSuite.render()};
       card.ondblclick=()=>{current=i;selected=null;lightTable=false;PapyraSuite.render()};
       card.append(board(sl,'preview'));
       const meta=node('div',undefined,'light-table-meta');
       meta.append(node('strong','Bild '+(i+1)+(sl.hidden?' (dold)':'')),node('small',title(sl)));
       card.append(meta);
       grid.append(card);
     }
     stage.append(grid,node('small','Bildsorterare · Dra kort för att ändra ordning · Dubbelklicka på en bild för att redigera.'));
   }else{
     stage.append(board(s,'edit'));stage.append(node('small','Bild '+(current+1)+' av '+d.slides.length+' · Klicka på texten för att skriva.'));if(s.unsupported)stage.append(node('small',s.unsupported+' avancerade objekt bevaras i filen och visas i PowerPoint.'));
     const notes=node('textarea');notes.id='speakerNotes';notes.value=s.notes;notes.rows=4;notes.oninput=()=>change({...slide(),notes:notes.value,notesChanged:true},false,true);
     notes.placeholder='Skriv talaranteckningar för den här bilden …';
     notesBox=field('Talaranteckningar',notes);notesBox.classList.add('studio-notes');
     stage.append(notesBox);
   }
   OfficeStudio.panelHeading(ins,'Presentationsstöd','panels-top-left');
   const toolsBox = node('div', undefined, 'slide-actions');
   OfficeStudio.group(toolsBox,'Arbeta med bilden');
   OfficeStudio.action(toolsBox,'Välj bildtema','palette',()=>openGallery('theme'));
   OfficeStudio.action(toolsBox,'Välj bildlayout','layout-template',()=>openGallery('layout'));
   OfficeStudio.action(toolsBox,Zagros2512.names.smartArt,'smartart2512',Zagros2512.smartArt);
   OfficeStudio.action(toolsBox,Zagros2512.names.animations,'animate2512',Zagros2512.animations);
   OfficeStudio.action(toolsBox,Zagros2512.names.slideComments+(s.comments2512?.length?' ('+s.comments2512.length+')':''),'notebook-pen',Zagros2512.slideComments);
   OfficeStudio.action(toolsBox,'Infoga tabell','table-2',addTableDialog);
   OfficeStudio.action(toolsBox,lightTable?'Stäng bildsorterare':'Bildsorterare','layout-grid',()=>toggleLightTable());
   OfficeStudio.action(toolsBox,showGrid?'Dölj stödrutnät':'Visa stödrutnät','grid',()=>toggleGrid());
   OfficeStudio.action(toolsBox,'Sidmall & bildnummer','tag',masterDialog);
   OfficeStudio.group(toolsBox,'Inför bildspelet');
   OfficeStudio.action(toolsBox,Zagros2512.names.rehearse,'rehearse2512',Zagros2512.rehearseTimings);
   OfficeStudio.action(toolsBox,Zagros2510.names.pptx,'layout-grid',Zagros2510.chapters);
   OfficeStudio.action(toolsBox,'Talarkort i Skriv','file-text',Zagros259.speaker);
   Zagros258.feature(toolsBox,'pptx');
   Zagros257.feature(toolsBox,'pptx');
   Zagros256.feature(toolsBox,'pptx');
   Zagros255.feature(toolsBox,'pptx');
   OfficeStudio.action(toolsBox,'Kontrollera presentationen','check-square',reviewDeck);
   OfficeStudio.action(toolsBox,'Starta bildspel här','panels-top-left',present);
   OfficeStudio.action(toolsBox,'Föredragshållarvy','monitor',()=>presentFrom(current,{presenter:true,curtain:true,jump:true}));
   OfficeStudio.action(toolsBox,'Versionshistorik','history',()=>window.ZagrosEnhancements?.openSnapshots());
   if (!o || lightTable) ins.append(toolsBox);
   if(o&&!lightTable){ins.append(node('strong',o.kind==='image'?'Bildinställningar':o.kind==='table'?'Tabellinställningar':'Objektinställningar'));
     if(o.kind==='table'){
       const tGrid=node('div',undefined,'slide-presets-grid');
       tGrid.append(
         action('+ Rad',()=>modifyTable('addRow')),
         action('− Rad',()=>modifyTable('delRow')),
         action('+ Kolumn',()=>modifyTable('addCol')),
         action('− Kolumn',()=>modifyTable('delCol'))
       );
       const fs=node('input');fs.type='number';fs.min=10;fs.max=36;fs.value=o.size||15;fs.onchange=()=>{if(fs.reportValidity()&&fs.value)patch({size:+fs.value},{size:true})};
       ins.append(tGrid,field('Tabelltextstorlek (pt)',fs));
     }
     if(o.kind==='text'){const text=node('textarea');text.id='shapeText';text.value=o.text;text.rows=4;text.setAttribute('aria-label','Objekttext');
       text.oninput=()=>updateText(text.value,text);
       const fs=node('input');fs.type='number';fs.min=4;fs.max=200;fs.value=o.size;fs.onchange=()=>{if(fs.reportValidity()&&fs.value)patch({size:+fs.value},{size:true})};
       ins.append(field('Text',text),field('Storlek (pt)',fs),select('Objekttypsnitt',[...new Set([o.font||'Aptos','Aptos','Arial','Georgia','Verdana','Calibri'])].map(v=>[v,v]),o.font||'Aptos',v=>patch({font:v},{font:true})),select('Objektjustering',[['l','Vänster'],['ctr','Centrera'],['r','Höger']],o.align||'l',v=>patch({align:v},{align:true})),action('Understruken',()=>toggleFormat('underline'),'underline'),action('Fet',()=>toggleFormat('bold'),'bold'),action('Kursiv',()=>toggleFormat('italic'),'italic'),action('Punktlista',()=>toggleFormat('list'),'list'),
       color('Objektfärg',o.color,v=>patch({color:v},{color:true})),color('Fyllning',o.fill||'#ffffff',v=>patch({fill:v},{fill:true})));
       OfficeStudio.group(ins,'Snabbstilar');
       const presets=node('div',undefined,'slide-presets-grid');
       const stylePresets=[
         ['Kort',{fill:'#ffffff',color:'#1d1d1f',borderWidth:1,borderColor:'#d1d5db',geom:'roundRect',shadow:true}],
         ['Accent',{fill:'#0071e3',color:'#ffffff',borderWidth:0,geom:'roundRect',shadow:true}],
         ['Mörkt kort',{fill:'#1c222e',color:'#f5f5f7',borderWidth:1,borderColor:'#334155',geom:'roundRect',shadow:true}],
         ['Citat',{fill:'#eef6ff',color:'#1e3a5f',borderWidth:2,borderColor:'#60a5fa',geom:'rect',italic:true,shadow:false}],
         ['Varning',{fill:'#fef3c7',color:'#78350f',borderWidth:1,borderColor:'#f59e0b',geom:'roundRect',shadow:false}],
         ['Rensa stil',{fill:'',borderWidth:0,shadow:false,geom:'rect',italic:false}]
       ];
       for(const [lbl,st] of stylePresets)presets.append(action(lbl,()=>patch(st,{fill:true,color:true,style:true,italic:true})));
       ins.append(presets);
     }
     OfficeStudio.group(ins,'Ordna');
     const arr=node('div',undefined,'slide-arrange-grid');
     for(const [lbl,fn] of [
       ['Vänster',()=>patch({x:4},{pos:true})],['Mitten',()=>centerObject('x')],['Höger',()=>patch({x:96-o.w},{pos:true})],
       ['Överst',()=>patch({y:4},{pos:true})],['Centrera Y',()=>centerObject('y')],['Nederst',()=>patch({y:96-o.h},{pos:true})],
       ['Framåt',()=>orderObject('front')],['Bakåt',()=>orderObject('back')],[o.locked?'Lås upp':'Lås',()=>patch({locked:!o.locked},{style:true})],
       ['Fördela X',()=>Zagros2512.distributeObjects('x')],['Fördela Y',()=>Zagros2512.distributeObjects('y')],[Zagros2512.names.slidePainter,()=>Zagros2512.slideFormatPainter()]
     ])arr.append(action(lbl,fn));
     ins.append(arr);
     OfficeStudio.group(ins,'Utseende');
     const opRow=node('label',undefined,'slide-style-row');
     const opPct=Math.round((o.opacity??1)*100);
     const opRange=node('input');opRange.type='range';opRange.min='10';opRange.max='100';opRange.step='5';opRange.value=String(opPct);opRange.setAttribute('aria-label','Opacitet');
     const opVal=node('small',opPct+'%');
     opRange.onchange=()=>patch({opacity:Number(opRange.value)/100},{style:true});
     opRange.oninput=()=>{opVal.textContent=opRange.value+'%';const el=document.querySelector('.slide-stage [data-shape="'+o.id+'"]');if(el)el.style.opacity=String(Number(opRange.value)/100)};
     opRow.append(node('span','Opacitet'),opRange,opVal);
     const bwSel=select('Kantlinje',[['0','Ingen kantlinje'],['1','Tunn (1 px)'],['2','Normal (2 px)'],['3','Medel (3 px)'],['4','Tjock (4 px)']],String(o.borderWidth||0),v=>patch({borderWidth:+v,borderColor:o.borderColor||'#334155'},{style:true}));
     const bcPick=color('Kantfärg',o.borderColor||'#334155',v=>patch({borderColor:v,borderWidth:o.borderWidth||2},{style:true}));
     const shBtn=action(o.shadow?'Ta bort skugga':'Lägg till skugga',()=>patch({shadow:!o.shadow},{style:true}),'sparkles');
     ins.append(opRow,bwSel,bcPick,shBtn,action(Zagros2512.names.animations,()=>Zagros2512.animations(),'animate2512'),action('Duplicera objekt',duplicateSelected,'copy'),action('Ta bort objekt',removeObject,'trash-2'));
   }
   else{
     OfficeStudio.group(ins,'Bildinställningar');
     OfficeStudio.action(ins,'Åhörarkopior','printer',Zagros254.handouts);
     ins.append(color('Bakgrundsfärg',s.bg||'#ffffff',v=>change({...s,bg:v,bgChanged:true})),
       select('Bildövergång',[['','Ingen övergång'],['fade','Tona'],['push','Skjut'],['wipe','Svep']],s.transition||'',v=>change({...s,transition:v,transitionChanged:true})),
       action(s.hidden?'Visa bild i bildspel':'Dölj bild i bildspel',()=>change({...s,hidden:!s.hidden,hiddenChanged:true}),s.hidden?'eye':'eye-off'));
     if(s.objects.length){
       OfficeStudio.group(ins,'Objekt på bilden');
       for(const obj of s.objects){
         const lbl=(obj.text?.split('\n')[0]||obj.name||'Objekt').slice(0,28);
         OfficeStudio.action(ins,lbl,obj.kind==='image'?'image':obj.kind==='video'?'play':obj.kind==='table'?'table-2':'type',()=>{selected=obj.id;lightTable=false;PapyraSuite.render()});
       }
     }
   }
   if (o && !lightTable) ins.append(toolsBox);
   window.ZagrosEnhancements?.renderFavorites(ins,'pptx',()=>toolsContext());
   layoutEl.append(rail,stage,ins);view.append(layoutEl);OfficeStudio.slideFiles(rail);
   requestAnimationFrame(()=>window.Zagros2512?.syncStatusViews?.());
   slideSizeObserver?.disconnect();
   if(notesBox){
     relayout=()=>{
       const available=stage.clientHeight-notesBox.offsetHeight-64;
       if(available>0){
         const scale=slideZoom==='fit'?1:Number(slideZoom)/100;
         const css=getComputedStyle(stage);
         const width=stage.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
         stage.classList.toggle('zoomed-slide',scale>1);
         stage.style.setProperty('--fitted-slide-width',Math.floor(Math.min(width,available*d.cx/d.cy)*scale)+'px');
       }
     };
     slideSizeObserver=new ResizeObserver(relayout);
     slideSizeObserver.observe(stage);slideSizeObserver.observe(notesBox);
   }
 }
 function rangeAtOffset(root,start,end){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   let pos=0,node,startNode=null,startOff=0,endNode=null,endOff=0;
   while(node=walker.nextNode()){
     const len=node.data.length;
     if(!startNode&&pos+len>=start){startNode=node;startOff=start-pos}
     if(pos+len>=end){endNode=node;endOff=end-pos;break}
     pos+=len;
   }
   if(!startNode||!endNode)return null;
   const r=document.createRange();r.setStart(startNode,startOff);r.setEnd(endNode,endOff);return r;
 }
 function find(mode='find'){
   DesktopFind.open({
     kind:'pptx',label:'Sök i presentationen',
     search:(text,flags)=>{
       const pattern=DesktopFind.pattern(text,flags),hits=[];
       for(const [i,s] of deck().slides.entries()){
         function collect(value,id){
           for(const m of (value||'').matchAll(pattern))hits.push({i,id,start:m.index,end:m.index+m[0].length,label:'Bild '+(i+1)+(id==null?' · Talaranteckningar':'')});
         }
         for(const obj of s.objects)if(obj.text)collect(obj.text,obj.id);
         collect(s.notes,null);
       }
       return hits;
     },
     reveal:hit=>{
       current=hit.i;selected=hit.id;lightTable=false;PapyraSuite.render();
       if(hit.id==null){
         ZagrosView.showNotes();const notes=$('speakerNotes');notes.classList.add('find-target');notes.setSelectionRange(hit.start,hit.end);
         notes.scrollIntoView({block:'nearest',behavior:'instant'});
         // The selected characters in a native textarea may only be painted while it has focus.
         const sample=node('div',undefined,'search-note-preview'),before=notes.value.slice(Math.max(0,hit.start-35),hit.start),after=notes.value.slice(hit.end,hit.end+35);
         sample.append('Talaranteckningar · '+before,node('mark',notes.value.slice(hit.start,hit.end)),after);
         document.querySelector('.slide-stage').prepend(sample);return;
       }
       const el=document.querySelector('.slide-stage .selected-object .shape-copy');
       const r=el&&rangeAtOffset(el,hit.start,hit.end);
       if(r)SearchMark.paint(r);
     },
     replace:(hitsList,replacement)=>{
       const d=deck(),slides=d.slides.map(s=>({...s,objects:s.objects.map(o=>({...o}))}));
       for(const hit of hitsList){
         const s=slides[hit.i];if(!s)continue;
         if(hit.id==null){
           s.notes=s.notes.slice(0,hit.start)+replacement+s.notes.slice(hit.end);
           s.notesChanged=true;
         }else{
           const o=s.objects.find(v=>v.id===hit.id);if(!o)continue;
           o.text=o.text.slice(0,hit.start)+replacement+o.text.slice(hit.end);
           o.richHtml='';o.change={...o.change,text:true};
         }
       }
       PapyraSuite.commit({...d,slides});
     },
     finish:hit=>{if(hit?.id==null&&hit&&current===hit.i)$('speakerNotes')?.focus();else desktopWorkFocus();}
   },mode);
 }
 function printView(host){for(const s of deck().slides)host.append(board(s))}
 function resumeText(){focusText(document.querySelector('.slide-stage .selected-object'))}
 return {render,reset,getZoom:()=>slideZoom,setZoom,status:()=>['Bild '+(current+1)+' av '+deck().slides.length,item()?.name||'Presentation'],layout,design,find,present,presentFrom,endShow,printView,resumeText,board,takeNativeMenu,toolsContext,toggleFormat,duplicateSelected,toggleLightTable,toggleGrid,addTable,addTableDialog,masterDialog,reviewDeck};
})();
