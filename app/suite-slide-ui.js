'use strict';
const SlideUI=(()=>{
 let current=0,selected=null,show=null,showTimer=null;
 const deck=()=>doc.layout.suite,slide=()=>deck().slides[current],item=()=>slide().objects.find(o=>o.id===selected);
 function reset(){SuiteRibbon.reset('pptx');current=0;selected=null;endShow()}
 function change(sl,render=true,typing=false){const d=deck(),slides=d.slides.slice();slides[current]=sl;PapyraSuite.commit({...d,slides},render,typing)}
 function patch(values,flags,render=true,typing=false){const s=slide(),o=item();if(!o)return;change({...s,objects:s.objects.map(v=>v.id===o.id?{...v,...values,change:{...v.change,...flags}}:v)},render,typing)}
 const title=s=>s.objects.find(o=>o.kind==='text'&&o.text.trim())?.text.split('\n')[0]||'Tom presentationsbild';
 function nextId(s){return Math.max(s.maxId||1,...s.objects.map(o=>Number(o.id)||1))+1}
 const layout=SlideLayouts.objects;
 const {themes,apply:design}=SlideTemplates;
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
 function removeSlide(){
   const d=deck(),slides=d.slides.slice(),old=slide(),scrollTop=activeThumb()?.parentElement.scrollTop;
   const prompt='Radera bild '+(current+1)+' – '+title(old)+'?';
   if(!confirm(slides.length===1?prompt+' En tom bild läggs in.':prompt)){focusThumbnail(scrollTop);return}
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
     command.run();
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
 function addObject(kind){const s=slide(),id=nextId(s),o=PapyraDeck.box(id,kind==='text'?'Ny textruta':'',20,32,kind==='text'?55:25,kind==='text'?22:28,22);
   if(kind==='text'&&themeFor(s)){o.color=themes[themeFor(s)].ink;o.font='Aptos'}
   if(kind!=='text'){o.geom=kind;o.fill='#d9c4ee';o.name=kind==='ellipse'?'Ellips':'Rektangel'}selected=o.id;change({...s,objects:[...s.objects,o]})}
 function insertPicture(){const input=node('input');input.type='file';input.accept='image/png,image/jpeg';const d=doc,path=slide().path;
   input.onchange=protect(async()=>{const f=input.files[0];if(!f)return;if(f.size>8*1024*1024||!['image/png','image/jpeg'].includes(f.type))throw Error('Välj en PNG- eller JPG-bild under 8 MB.');
     const src=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(f)});const image=new Image();image.src=src;await image.decode();if(doc!==d||slide().path!==path)return;
     const s=slide(),key='added-'+uid(),aspect=(image.naturalWidth/image.naturalHeight)/(deck().cx/deck().cy),w=Math.min(65,55*aspect),h=w/aspect;
     doc.suiteAssets={...doc.suiteAssets,[key]:src};const o={id:String(nextId(s)),name:f.name,kind:'image',asset:key,x:(100-w)/2,y:(100-h)/2,w,h,added:true};selected=o.id;change({...s,objects:[...s.objects,o]})});input.click()}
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
 function updateText(value,source){
   patch({text:value},{text:true},false,true);
   const side=$('shapeText'),canvas=document.querySelector('.slide-stage .selected-object .shape-copy');
   if(side&&side!==source)side.value=value;
   if(canvas&&canvas!==source)canvas.textContent=value;
   const thumb=document.querySelector('.slides-index [aria-pressed=true]');
   if(thumb){const caption=title(slide());thumb.title=caption;const preview=board(slide());preview.setAttribute('aria-hidden','true');thumb.replaceChildren(preview,document.createTextNode((current+1)+'. '+caption))}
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
 function setVisual(el,o,mode,dimensions){geometry(el,o);
   if(o.rotation||o.flipH||o.flipV)el.style.transform='rotate('+(o.rotation||0)+'deg) scale('+(o.flipH?-1:1)+','+(o.flipV?-1:1)+')';
   const clip=SlideTools13.clips[o.geom];
   if(clip){el.classList.add('native-geometry');el.style.setProperty('--native-clip',clip);el.style.setProperty('--native-fill',o.fill||'transparent');}
   el.style.backgroundColor=clip?'transparent':o.fill||'transparent';el.style.borderRadius=o.geom==='ellipse'?'50%':'';if(o.kind==='video'){SlideVideo.render(el,o,mode)}
   else if(o.kind==='image'){const img=new Image();img.alt=o.description||o.name;img.draggable=false;img.src=doc.suiteAssets?.[o.asset]||'';el.append(img)}
   else{const copy=node('div',o.text,'shape-copy');el.append(copy);
     if(mode==='edit'&&selected===o.id){
       copy.contentEditable='plaintext-only';copy.setAttribute('role','textbox');copy.setAttribute('aria-multiline','true');copy.setAttribute('aria-label','Text på presentationsbilden');
       copy.oninput=()=>updateText(copy.innerText,copy);
     }
     el.style.color=o.color;el.style.fontFamily=o.font?CSS.escape(o.font)+', "Segoe UI", Arial, sans-serif':'"Segoe UI", Arial, sans-serif';el.style.textDecoration=o.underline?'underline':'';el.style.textAlign=({l:'left',ctr:'center',r:'right',just:'justify'})[o.align]||'left';el.style.fontSize=(o.size*12700/dimensions.cx*100)+'cqw';el.style.fontWeight=o.bold?'700':'400';el.style.fontStyle=o.italic?'italic':'normal'}}
 function board(s,mode='preview',dimensions=deck()){const interactive=mode==='edit';const stage=node('div',undefined,'slide-canvas');stage.style.aspectRatio=dimensions.cx+'/'+dimensions.cy;stage.style.backgroundColor=s.bg;
   for(const o of s.objects){const el=node('div',undefined,'canvas-object');el.dataset.shape=o.id;setVisual(el,o,mode,dimensions);stage.append(el);if(!interactive)continue;
     el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',o.description||o.name);
     if(selected===o.id){el.classList.add('selected-object');const grip=node('span',undefined,'resize-object');grip.title='Ändra storlek';el.append(grip)}
     el.onkeydown=e=>{
       if(e.target.closest('video'))return;
       if(e.target.isContentEditable){if(e.key==='Escape'){e.preventDefault();el.focus()}return}
       if(e.key==='Enter'&&o.kind==='text'){e.preventDefault();selected=o.id;PapyraSuite.render();focusText(document.querySelector('.slide-stage .selected-object'));return}
       if(e.key==='Delete'){selected=o.id;removeObject();return}
       const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(v){e.preventDefault();selected=o.id;patch({x:o.x+v[0],y:o.y+v[1]},{pos:true});document.querySelector('.slide-stage [data-shape="'+o.id+'"]')?.focus()}};
     el.onpointerdown=e=>{if(e.button!==0||e.target.isContentEditable||e.target.closest('video'))return;e.preventDefault();const a=stage.getBoundingClientRect(),x=e.clientX,y=e.clientY,resize=e.target.classList.contains('resize-object');let values=null;
       selected=o.id;el.setPointerCapture(e.pointerId);el.classList.add('selected-object');
       el.onpointermove=m=>{const dx=(m.clientX-x)/a.width*100,dy=(m.clientY-y)/a.height*100;if(Math.abs(dx)+Math.abs(dy)<.35&&!values)return;
         values=resize?{w:Math.max(2,Math.min(200,o.w+dx)),h:Math.max(2,Math.min(200,o.h+dy))}:{x:Math.max(-o.w+2,Math.min(98,o.x+dx)),y:Math.max(-o.h+2,Math.min(98,o.y+dy))};geometry(el,{...o,...values})};
       el.onpointerup=up=>{el.onpointermove=null;el.onpointerup=null;if(values)patch(values,{pos:true});else{PapyraSuite.render();if(o.kind==='text')focusText(document.querySelector('.slide-stage .selected-object'),up.clientX,up.clientY)}};
       el.onpointercancel=()=>{el.onpointermove=el.onpointerup=null;PapyraSuite.render()};};
   }return stage}
 function endShow(){clearTimeout(showTimer);if(!show)return;SlideVideo.stop(show);show.remove();show=null;if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}
 document.addEventListener('fullscreenchange',()=>{if(show&&!document.fullscreenElement)endShow()});
 function present(){presentFrom(current)}
function presentFrom(first,options={}){
   endShow();
   const visible=deck().slides.map((s,i)=>s.hidden?-1:i).filter(i=>i!==-1);
   if(!visible.length){notify('Alla presentationsbilder är dolda.');return;}
   let pos=visible.findIndex(i=>i>=first),dark=false;
   if(pos<0)pos=visible.length-1;
   SlideVideo.stop(document.querySelector('.slide-stage'));
   show=node('section',undefined,'slide-show');show.style.setProperty('--show-width',(deck().cx/deck().cy*100)+'vh');show.tabIndex=-1;show.setAttribute('aria-label','Bildspel');document.body.append(show);
   function paint(){
     clearTimeout(showTimer);
     const i=visible[pos],active=deck().slides[i],surface=board(active,'show');SlideVideo.stop(show);
     if(['fade','push','wipe'].includes(active.transition))surface.classList.add('play-'+active.transition);
     show.replaceChildren(surface);const bar=node('div',undefined,'show-controls');
     const back=PapyraSuite.action('Föregående',()=>step(-1),'chevron-left'),next=PapyraSuite.action('Nästa',()=>step(1),'chevron-right');
     back.disabled=!options.loop&&pos===0;next.disabled=!options.loop&&pos===visible.length-1;
     bar.append(back,node('span',(i+1)+' / '+deck().slides.length),next);
     if(options.speaker)show.append(node('aside',active.notes||'Inga talaranteckningar.','speaker-overlay'));
     if(options.curtain){
       const toggle=PapyraSuite.action(dark?'Visa bilden':'Mörklägg',()=>{dark=!dark;paint();});
       toggle.setAttribute('aria-pressed',String(dark));surface.style.visibility=dark?'hidden':'';bar.append(toggle);
     }
     if(options.jump)bar.append(PapyraSuite.select('Gå till bild',visible.map(n=>[String(n),'Bild '+(n+1)]),String(i),v=>{pos=visible.indexOf(+v);paint();show.focus();}));
     bar.append(PapyraSuite.action('Avsluta',endShow,'x'));show.append(bar);
     if(options.seconds&&pos<visible.length-1)showTimer=setTimeout(()=>step(1),options.seconds*1000);
   }
   function step(d){pos=options.loop?(pos+d+visible.length)%visible.length:Math.min(visible.length-1,Math.max(0,pos+d));paint();show.focus();}
   show.onkeydown=e=>{
     if(e.key==='Escape'){endShow();return;}if(e.target.closest('video,button,select'))return;
     if(options.curtain&&e.key.toLowerCase()==='b'){dark=!dark;paint();}
     if(['ArrowRight','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();step(1);}
     if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();step(-1);}
   };
   paint();show.focus();show.requestFullscreen?.().catch(()=>{});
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
   const notes=()=>{$('speakerNotes')?.focus()};
   const share=()=>RibbonTools.choices('Dela presentationen',[
     ['Spara delningskopia …',async()=>PapyraFiles.shareCopy(await PapyraSuite.exportFile(),cleanName($('title').value)+'.pptx'),'copy'],
     ['Skriv ut eller spara som PDF',()=>window.print(),'printer']]);
   SuiteRibbon.header('Sök i presentationen',find,'Talaranteckningar',notes,'notebook-pen');
   ribbon.utility('Starta bildspel',present,'slide-play');
   ribbon.utility('Dela',share,'share','share-action');
   if(ribbon.folded){SuiteRibbon.watch(host,ribbon);return}
   function picker(theme){
     const b=action(theme?'Tema':'Bildlayout',()=>openGallery(theme?'theme':'layout'),theme?'palette':'layout-template');
     b.id=theme?'slideThemePicker':'slideLayoutPicker';b.setAttribute('aria-haspopup','dialog');return b
   }
   const add=()=>action('Ny bild',()=>addSlide('title'),'plus'),duplicate=()=>action('Duplicera',()=>addSlide('duplicate'),'copy');
   const text=()=>action('Textruta',()=>addObject('text'),'type'),picture=()=>action('Bild från fil',insertPicture,'image'),video=()=>action('Video från fil',insertVideo,'play');
   const transition=()=>select('Övergång',[['','Ingen övergång'],['fade','Tona'],['push','Skjut'],['wipe','Svep']],slide().transition||'',v=>change({...slide(),transition:v,transitionChanged:true}));
   const group=ribbon.group;
   const studio=(label,category,glyph)=>action(label,()=>SlideTools14.open(toolsContext(),category),glyph);
   switch(ribbon.tab){
     case 'Arkiv':
       group('OpenDocument',action('Spara kopia som ODP',OpenDocument.copy,'download'),...(doc.odfFormat?[action('Spara kopia som PPTX',OpenDocument.officeCopy,'copy')]:[]));
       group('Presentation',action('Ny presentation',()=>$('new-pptx').click(),'plus'),action('Öppna',()=>$('open').click(),'folder-open'),action('Spara',()=>saveFile(false),'hard-drive'),
         action('Spara som …',()=>saveFile(true),'download'),action('Skriv ut',()=>window.print(),'printer'));break;
     case 'Start':
       group('Bilder',add(),duplicate(),picker(false),picker(true));
       group('Verktyg',action('Produktivitetsverktyg',()=>SlideProductivity.open('Produktivitetsverktyg för presentation',toolsContext()),'layout-template'),studio('Bildverktyg',null,'layout-template'),studio('Bearbeta objekttext','Objekttext','type'),action('Presentationsverktyg',()=>SlideTools13.open(toolsContext()),'book-open'));
       group('Infoga',text(),picture(),video());group('Bildspel',transition());break;
     case 'Infoga':
       group('Datagrafik',studio('Datagrafik','Datagrafik','chart-no-axes-column'));group('Bild och objekt',add(),picker(false),text(),picture(),video(),
         select('Figur',[['','Figur'],['rect','Rektangel'],['ellipse','Ellips']],'',k=>{if(k)addObject(k)}));break;
     case 'Design':
       group('Placering',studio('Objektplacering','Objektplacering','layout-template'));group('Bilddesign',picker(true),picker(false),color('Bakgrund',slide().bg,v=>change({...slide(),bg:v,bgChanged:true})));break;
     case 'Bildspel':
       group('Manus',studio('Talarstöd','Talarstöd','notebook-pen'));group('Visning',action('Starta från början',()=>presentFrom(0),'slide-play'),action('Starta från aktuell bild',present,'play'),transition());break;
     case 'Visa':
       group('Granska',studio('Bildgranskning','Bildgranskning','search'),studio('Manusanalys','Manusanalys','list-tree'));group('Navigering',action('Sök i bilder och anteckningar',find,'search'),action('Visa talaranteckningar',notes,'notebook-pen'),
         action('Gå till bildminiatyrerna',()=>activeThumb()?.focus(),'panels-top-left'));break;
     case 'Hjälp':
       group('Presentationshjälp',action('Använd presentationer',()=>{
         section('Presentationer');body.append(node('p','Under Infoga lägger du till text, bilder, figurer och videor. Under Design kan du förhandsvisa teman och bildlayouter. Starta bildspelet med F5, byt bild med piltangenterna och avsluta med Esc.'));
       },'book-open'));break;
   }
   SuiteRibbon.watch(host,ribbon);
   if(ribbon.tab==='Start'&&!ribbon.folded)MaterialBar.add(host,'slides',[
     ['Skapa datagrafik','chart-no-axes-column',()=>SlideTools14.open(toolsContext(),'Datagrafik')],
     ['Ordna objekt','layout-template',()=>SlideTools14.open(toolsContext(),'Objektplacering')],
     ['Arbeta med talarmanus','notebook-pen',()=>SlideTools14.open(toolsContext(),'Talarstöd')],
     ['Granska bilder','search',()=>SlideTools14.open(toolsContext(),'Bildgranskning')]
   ]);
 }
 let slideSizeObserver;
 document.addEventListener('draftleaving',()=>slideSizeObserver?.disconnect());
 function render(view,tools){const d=deck();current=Math.max(0,Math.min(current,d.slides.length-1));const s=slide(),o=item(),{action,select,color}=PapyraSuite;
   renderTools(tools);
   const layoutEl=node('div',undefined,'slides-work'),rail=node('aside',undefined,'slides-index'),stage=node('div',undefined,'slide-stage'),ins=node('aside',undefined,'slide-inspector');rail.setAttribute('aria-label','Presentationsbilder');
   rail.append(node('h2','Presentationsbilder'));
   const addTools=node('div');rail.append(addTools);
   OfficeStudio.action(addTools,'Lägg till presentationsbild','plus',()=>addSlide('title'));
   for(const [i,sl] of d.slides.entries()){const b=action((i+1)+'. '+title(sl),()=>selectSlide(i));
     b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-keyshortcuts','Delete Shift+F10');
     b.oncontextmenu=e=>{
       if(window.papyraNativeSlideMenu){requestNativeMenu(i);return}
       if(e.shiftKey&&e.button===2)return;
       e.preventDefault();openSlideMenu(i,e.clientX,e.clientY);
     };
     b.onkeydown=e=>{
       if(e.key==='Delete'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
         e.preventDefault();if(e.repeat)return;if(current!==i)selectSlide(i);removeSlide();
       }else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){
         if(!window.papyraNativeSlideMenu){e.preventDefault();openSlideMenu(i)}
       }
     };b.title=(sl.hidden?'Dold · ':'')+title(sl);b.classList.toggle('hidden-slide',!!sl.hidden);const thumb=board(sl);thumb.setAttribute('aria-hidden','true');b.prepend(thumb);b.setAttribute('aria-pressed',String(i===current));rail.append(b)}
   const nav=node('div',undefined,'slide-order');for(const [label,fn,ico,disabled] of [['Flytta upp',()=>move(-1),'arrow-up',!current],['Flytta ned',()=>move(1),'arrow-down',current===d.slides.length-1],['Ta bort bild',removeSlide,'trash-2',false]]){const b=action(label,fn,ico);b.disabled=disabled;nav.append(b)}rail.append(nav);
   stage.append(board(s,'edit'));stage.append(node('small','Bild '+(current+1)+' av '+d.slides.length+' · Klicka på texten för att skriva.'));if(s.unsupported)stage.append(node('small',s.unsupported+' avancerade objekt bevaras i filen och visas i PowerPoint.'));
   OfficeStudio.panelHeading(ins,'Presentationsstöd','panels-top-left');
   OfficeStudio.group(ins,'Arbeta med bilden');
   OfficeStudio.action(ins,'Välj bildtema','palette',()=>openGallery('theme'));
   OfficeStudio.action(ins,'Välj bildlayout','layout-template',()=>openGallery('layout'));
   OfficeStudio.action(ins,'Starta bildspel här','panels-top-left',present);
   if(o){ins.append(node('strong',o.kind==='image'?'Bildinställningar':'Objektinställningar'));
     if(o.kind==='text'){const text=node('textarea');text.id='shapeText';text.value=o.text;text.rows=4;text.setAttribute('aria-label','Objekttext');
       text.oninput=()=>updateText(text.value,text);
       const fs=node('input');fs.type='number';fs.min=4;fs.max=200;fs.value=o.size;fs.onchange=()=>{if(fs.reportValidity()&&fs.value)patch({size:+fs.value},{size:true})};
       ins.append(field('Text',text),field('Storlek (pt)',fs),select('Typsnitt',[...new Set([o.font||'Aptos','Aptos','Arial','Georgia','Verdana','Calibri'])].map(v=>[v,v]),o.font||'Aptos',v=>patch({font:v},{font:true})),select('Textjustering',[['l','Vänster'],['ctr','Centrera'],['r','Höger']],o.align||'l',v=>patch({align:v},{align:true})),action('Understruken',()=>patch({underline:!o.underline},{underline:true}),'underline'),action('Fet',()=>patch({bold:!o.bold},{bold:true}),'bold'),action('Kursiv',()=>patch({italic:!o.italic},{italic:true}),'italic'),
       color('Textfärg',o.color,v=>patch({color:v},{color:true})),color('Fyllning',o.fill||'#ffffff',v=>patch({fill:v},{fill:true})))}
     ins.append(action('Ta bort objekt',removeObject,'trash-2'))}
   const notes=node('textarea');notes.id='speakerNotes';notes.value=s.notes;notes.rows=4;notes.oninput=()=>change({...slide(),notes:notes.value,notesChanged:true},false,true);
   notes.placeholder='Skriv talaranteckningar för den här bilden …';
   const notesBox=field('Talaranteckningar',notes);notesBox.classList.add('studio-notes');
   stage.append(notesBox);layoutEl.append(rail,stage,ins);view.append(layoutEl);OfficeStudio.slideFiles(rail);
   slideSizeObserver?.disconnect();
   slideSizeObserver=new ResizeObserver(()=>{
     const available=stage.clientHeight-notesBox.offsetHeight-64;
     if(available>0)stage.style.setProperty('--fitted-slide-width',Math.floor(available*d.cx/d.cy)+'px');
   });
   slideSizeObserver.observe(stage);slideSizeObserver.observe(notesBox);
 }
 function find(){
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
       current=hit.i;selected=hit.id;PapyraSuite.render();
       if(hit.id==null){
         const notes=$('speakerNotes');notes.classList.add('find-target');notes.setSelectionRange(hit.start,hit.end);
         notes.scrollIntoView({block:'nearest',behavior:'instant'});
         // The selected characters in a native textarea may only be painted while it has focus.
         const sample=node('div',undefined,'search-note-preview'),before=notes.value.slice(Math.max(0,hit.start-35),hit.start),after=notes.value.slice(hit.end,hit.end+35);
         sample.append('Talaranteckningar · '+before,node('mark',notes.value.slice(hit.start,hit.end)),after);
         document.querySelector('.slide-stage').prepend(sample);return;
       }
       const el=document.querySelector('.slide-stage .selected-object .shape-copy'),n=el?.firstChild;
       if(n?.nodeType===3&&hit.end<=n.length){const r=document.createRange();r.setStart(n,hit.start);r.setEnd(n,hit.end);SearchMark.paint(r);}
     },
     finish:hit=>{if(hit?.id==null&&hit&&current===hit.i)$('speakerNotes')?.focus();else desktopWorkFocus();}
   },'find');
 }
 function printView(host){for(const s of deck().slides)host.append(board(s))}
 function resumeText(){focusText(document.querySelector('.slide-stage .selected-object'))}
 return {render,reset,status:()=>['Bild '+(current+1)+' av '+deck().slides.length,item()?.name||'Presentation'],layout,design,find,present,endShow,printView,resumeText,board,takeNativeMenu,toolsContext};
})();
