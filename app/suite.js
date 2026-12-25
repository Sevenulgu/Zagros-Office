'use strict';
const PapyraSuite=(()=>{
 const host=node('section');host.id='suiteWorkspace';host.hidden=true;$('workArea').after(host);
 const footer=node('footer',undefined,'desktop-status');const statusMode=node('span'),statusDetail=node('span');footer.append(statusMode,statusDetail);
 const print=node('div');print.id='suitePrint';document.body.append(print);
 const model=()=>doc?.layout.suite;
 const modes={pptx:{name:'Presentation',plural:'Presentationer',icon:'panels-top-left',editor:SlideUI,codec:PapyraDeck},xlsx:{name:'Kalkylblad',plural:'Kalkylblad',icon:'table-2',editor:SheetUI,codec:PapyraBook}};
 function action(label,fn,glyph){const b=button(label,protect(fn),undefined,glyph);b.type='button';return b}
 function select(label,options,value,fn){const s=Edit.opts(options);s.title=label;s.setAttribute('aria-label',label);s.value=value;s.onchange=protect(()=>fn(s.value));return s}
 function color(label,value,fn){const l=node('label',label,'suite-color'),i=node('input');i.type='color';i.value=value;i.setAttribute('aria-label',label);i.onchange=protect(()=>fn(i.value));l.append(i);return l}
 async function importInto(d,file,kind){const zip=await OfficePackage.load(file),assets={};d.layout.suite=await modes[kind].codec.read(zip,assets);
   d.suiteAssets=assets;if(kind==='pptx')d.slideMediaVersion=1;d.suiteSource=file instanceof File?file.slice(0,file.size):file;return d}
 async function restoreSlideMedia(d){
   if(d?.layout.suite?.kind!=='pptx'||d.slideMediaVersion||!d.suiteSource)return d;
   const assets={},source=await PapyraDeck.read(await OfficePackage.load(d.suiteSource),assets);
   const originals=new Map(source.slides.map(s=>[s.path,s]));
   for(const slide of d.layout.suite.slides){
     const original=originals.get(slide.copyOf||slide.path);if(!original)continue;
     for(const [i,frame] of original.objects.entries()){
       if(frame.kind!=='video'||slide.deleted?.includes(frame.id))continue;
       const obj=slide.objects.find(o=>o.id===frame.id&&!o.added);
       if(obj){Object.assign(obj,{kind:'video',asset:frame.asset,poster:frame.poster});continue}
       const after=new Set(original.objects.slice(i+1).map(o=>o.id));
       const at=slide.objects.findIndex(o=>o.added||after.has(o.id));
       slide.objects.splice(at<0?slide.objects.length:at,0,frame);slide.unsupported=Math.max(0,(slide.unsupported||0)-1);
     }
   }
   d.suiteAssets={...assets,...d.suiteAssets};d.slideMediaVersion=1;return d;
 }
 async function exportFile(d=doc,suite=d.layout.suite){const source=d.suiteSource||await OfficePackage.blank(suite.kind);return modes[suite.kind].codec.write(await OfficePackage.load(source),suite,d.suiteAssets||{})}
 async function create(kind,example=false){
   const template=kind==='pptx'&&typeof example==='string'?SlideTemplates.catalog[example]:null;
   const budget=kind==='xlsx'&&example==='budget';
   const title=budget?'Budget och prognos':template?template.name:example?(kind==='xlsx'?'Lektionsbudget':'Min lektion'):(kind==='xlsx'?'Ny arbetsbok':'Ny presentation');
   const d=makeDoc(title);await importInto(d,await OfficePackage.blank(kind),kind);
   if(template){
     const suite=d.layout.suite,first=suite.slides[0];suite.theme=template.theme;
     suite.slides=[null,...template.pages].map((page,i)=>({
       ...(i===0?first:{path:'ppt/slides/papyra-'+uid()+'.xml',layout:first.layout}),
       ...SlideTemplates.build(template,page)
     }));
   }else if(kind==='pptx'){const sl=d.layout.suite.slides[0];sl.bg='#ffffff';sl.bgChanged=true;sl.objects=SlideUI.layout('title');
     if(example){sl.objects[0].text='Dagens lektion';sl.objects[1].text='Vad ska vi undersöka i dag?';d.layout.suite.slides[0]=SlideUI.design(sl,'plommon');
       for(const [heading,content] of [['Lärandemål','Efter lektionen ska du kunna …'],['Arbeta tillsammans','Jämför era exempel och förklara hur ni tänker.'],['Avslutande fråga','Vad tar du med dig från lektionen?']]){
         const o=SlideUI.layout('title');o[0].text=heading;o[1].text=content;d.layout.suite.slides.push(SlideUI.design({path:'ppt/slides/papyra-'+uid()+'.xml',layout:sl.layout,objects:o,notes:'',unsupported:0},heading==='Arbeta tillsammans'?'skog':'papper'))}}}
   else if(budget){budgetTemplate(d.layout.suite.sheets[0]);}
   else if(example){const s=d.layout.suite.sheets[0];const values={A1:'Aktivitet',B1:'Antal',C1:'Pris per elev',D1:'Kostnad',A2:'Studiebesök',B2:'20',C2:'45',D2:'=B2*C2',A3:'Material',B3:'20',C3:'12',D3:'=B3*C3',A4:'Totalt',D4:'=SUM(D2:D3)'};
     for(const [k,v] of Object.entries(values)){s.cells[k]=SheetCalc.input(v);if(k.endsWith('1'))s.cells[k].fmt={bold:true,fill:'#d6eee4'}}}
   await addDoc(d);
 }
 function budgetTemplate(sheet){
   const rows=[
     ['Budget och prognos'],[],['Kategori','Jan','Feb','Mar','Apr','Totalt'],
     ['Intäkter',15000,18000,12000,14000],['Material',3000,3200,3200,3000],
     ['Marknadsföring',2000,2500,2500,2500],['Löner',5000,5000,5000,5000],
     ['Summa utgifter'],['Nettoresultat']
   ];
   for(const [i,values] of rows.entries()){
     const row=i+1;
     if(!values.length)continue;
     for(const [j,col] of [...'ABCDEF'].entries()){
       let value=values[j];
       if(j&&row>=4){
         if(col==='F')value='=SUM(B'+row+':E'+row+')';
         else if(row===8)value='=SUM('+col+'5:'+col+'7)';
         else if(row===9)value='='+col+'4-'+col+'8';
       }
       if(value===undefined)continue;
       const cell=SheetCalc.input(String(value));
       const fmt=row===1?{size:20,bold:true,color:'#172637'}:row===3?{bold:true,fill:'#283746',color:'#ffffff'}:
         row===9?{bold:true,fill:col==='F'?'#167455':'#caeddf',color:col==='F'?'#ffffff':'#123a2e'}:
         row===8?{bold:true,fill:'#e9eff0'}:{};
       if(j&&row>=4)fmt.code=SheetFeatures.numberCode('currency',0);
       cell.fmt=fmt;sheet.cells[col+row]=cell;
     }
   }
   sheet.charts=[{title:'Intäkter och kostnader',kind:'bar',area:{r1:3,r2:7,c1:1,c2:5},added:true}];
   sheet.merges=['A1:F1'];sheet.featureEdit={...sheet.featureEdit,merges:true};
   const widths={1:25,2:16,3:16,4:16,5:16,6:18},heights={1:36,3:24,8:24,9:27};
   Object.assign(sheet,{columnSizes:widths,rowSizes:heights,geometryChanges:[{axis:'col',values:widths},{axis:'row',values:heights}]});
 }
 function chooseNew(kind){
   const presentation=kind==='pptx';
   section('Skapa '+(presentation?'presentation':'kalkylblad'));
   Zagros258.entry(kind);
   const list=node('div',undefined,presentation?'slide-starters':'dlg-list');
   const start=async choice=>{dialog.close();await create(kind,choice)};
   list.append(action(presentation?'Tom presentation':'Tom arbetsbok',()=>start(false),modes[kind].icon),
     action(presentation?'Lektionspresentation':'Lektionsbudget',()=>start(true),modes[kind].icon));body.append(list);
   if(!presentation){list.append(action('Budget och prognos',()=>start('budget'),'table-2'));return;}
   const gallery=node('div',undefined,'slide-template-gallery');
   for(const [key,template] of Object.entries(SlideTemplates.catalog)){
     const card=action(template.name,()=>start(key));card.className='slide-template-card';
     card.setAttribute('aria-label',template.name);
     const preview=SlideUI.board(SlideTemplates.build(template,null),'preview',{cx:12192000,cy:6858000});
     preview.setAttribute('aria-hidden','true');
     const label=node('span',template.name),theme=node('small',SlideTemplates.themes[template.theme].label);
     card.replaceChildren(preview,label,theme);gallery.append(card);
   }
   body.append(gallery);
 }
 function commit(suite,repaint=true,typing=false){doc.layout={...doc.layout,suite};if(typing)editKind='typing';changed();if(repaint)render()}
 function more(){const s=model(),kind=s.kind,items=[
   ['Kontrollera Office-fil',()=>ZagrosPro.verify(),'check-square'],
   ['Anpassa arbetsytan',()=>ZagrosPro.settings(),'palette'],
   ['Spara som …',()=>saveFile(true),'download'],['Spara delningskopia …',async()=>PapyraFiles.shareCopy(await exportFile(),cleanName($('title').value)+'.'+kind),'copy'],
   ['Exportera som PDF …',()=>PapyraFiles.exportPdf(),'printer'],
   ...(kind==='xlsx'?[['Exportera blad som CSV',()=>PapyraFiles.exportCsv(s,s.sheets[SheetUI.activeIndex?.()||0]||s.sheets[0]),'file-type']]:[]),
   ['Skriv ut',()=>window.print(),'printer'],['Öppna fil',()=>$('open').click(),'folder-open'],
   ['Ny presentation',()=>chooseNew('pptx'),'panels-top-left'],['Nytt kalkylblad',()=>chooseNew('xlsx'),'table-2'],['Ny text',()=>$('new').click(),'file-text'],
   ['Kommandopalett (Ctrl+K)',()=>window.ZagrosEnhancements?.openCommandPalette(),'command'],
   ['Sök efter uppdateringar',()=>window.ZagrosEnhancements?.checkUpdates(),'refresh-cw']];
   RibbonTools.choices(modes[kind].name+' · Zagros Office '+PapyraRelease.version,items);body.append(node('p','Utgivare: '+PapyraRelease.publisher,'dlg-note'))}
 function render(){const s=model();if(!s)return;const oldBar=host.querySelector('.suite-ribbon'),oldView=host.querySelector('.suite-surface');const bar=node('div',undefined,'suite-ribbon');bar.setAttribute('aria-label',modes[s.kind].name+' – verktyg');
   const view=node('div',undefined,'suite-surface');if(oldBar&&oldView){oldBar.replaceWith(bar);oldView.replaceWith(view)}else host.append(bar,view);if(!footer.isConnected)host.append(footer);modes[s.kind].editor.render(view,bar);updateStatus();window.ZagrosView?.sync()}
 function updateStatus(){const s=model();if(!s)return;const state=modes[s.kind].editor.status();statusMode.textContent=state[0];statusDetail.textContent=state[1];}
 const newAuto=new MutationObserver(()=>{$('suiteAuto')?.setAttribute('aria-checked',$('autosaveOriginal').getAttribute('aria-checked'))});newAuto.observe($('autosaveOriginal'),{attributes:true,attributeFilter:['aria-checked']});
 function mountSuite(){if(!document.querySelector('.studio-dock'))return;const kind=model()?.kind;document.body.classList.toggle('suite-mode',!!kind);document.body.dataset.office=kind||'word';host.hidden=!kind;host.replaceChildren();print.replaceChildren();if(kind){modes[kind].editor.reset();render()}}
 document.addEventListener('draftmounted',mountSuite);document.addEventListener('historyrestored',()=>{if(model())render()});document.addEventListener('draftleaving',SlideUI.endShow);
 for(const [kind,label] of [['pptx','Ny presentation'],['xlsx','Nytt kalkylblad']]){
   const b=action(label,()=>chooseNew(kind),modes[kind].icon);b.id='new-'+kind;$('open').before(b);$('filemenu').append(action(label,()=>chooseNew(kind),modes[kind].icon))}
 const originalGallery=$('new').onclick;$('new').onclick=()=>{originalGallery();if(!dialog.open)return;const group=node('div',undefined,'suite-new');for(const [k,label] of [['pptx','Ny presentation'],['xlsx','Nytt kalkylblad']])group.append(action(label,()=>chooseNew(k),modes[k].icon));body.append(group)};
 $('more').addEventListener('click',e=>{if(model()){e.stopImmediatePropagation();more()}},true);
 window.addEventListener('keydown',e=>{
   if(!model()||dialog.open||document.querySelector('.slide-show'))return;const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();let fn;
   if(DesktopFind.contains(e.target)&&mod&&['a','z','y','c','x','v'].includes(k))return;
   if(mod && !e.altKey && (
     (e.target.closest('#suiteGrid') && e.key.startsWith('Arrow')) ||
     (e.target.closest('.slides-index>button') && ['arrowup','arrowdown','home','end','d'].includes(k))
   )) return;
   if(mod&&!e.altKey){const kind=model().kind,ed=modes[kind].editor,inInput=e.target.matches('input,textarea,select');
     const history=back=>{if(kind==='xlsx'&&SheetCommands.viewing)return;const typing=e.target.matches('.shape-copy[contenteditable]');undoRedo(back);if(typing)SlideUI.resumeText()};
     const fmt=field=>{if(inInput)return;ed.toggleFormat?.(field)};
     const acts={f:()=>ed.find('find'),h:()=>ed.find('replace'),k:()=>window.ZagrosEnhancements?.openCommandPalette(),s:()=>saveFile(e.shiftKey),o:()=>PapyraFiles.pick(),p:()=>window.print(),z:()=>history(!e.shiftKey),y:()=>history(false),n:()=>chooseNew(kind)};
     if(!inInput){
       if(k==='b')acts.b=()=>fmt('bold');
       if(k==='i')acts.i=()=>fmt('italic');
       if(k==='u')acts.u=()=>fmt('underline');
       if(k==='d'&&kind==='pptx'&&!e.target.isContentEditable)acts.d=()=>SlideUI.duplicateSelected?.();
     }
     fn=acts[k];
     if(!fn&& !['c','v','x','a'].includes(k)){e.stopPropagation();return}}
   if(!mod&&e.key==='F5'&&model().kind==='pptx')fn=SlideUI.present;
   if(fn){e.preventDefault();e.stopImmediatePropagation();protect(fn)()}
 },true);
 const printRules=node('style');document.head.append(printRules);
 window.addEventListener('beforeprint',()=>{const s=model();if(!s)return;
   print.replaceChildren();
   if(s.kind==='pptx'&&Zagros254.printHandouts(s,print)){
     printRules.textContent='@page{size:A4 portrait;margin:0}';return;
   }
   printRules.textContent=s.kind==='pptx'?'@page{size:254mm '+(254*s.cy/s.cx)+'mm;margin:0}':'@page{size:A4 '+(SheetUI.orientation()==='landscape'?'landscape':'portrait')+';margin:10mm}';
   modes[s.kind].editor.printView(print)});
 window.addEventListener('afterprint',()=>{print.replaceChildren();printRules.textContent=''});
 document.addEventListener('officestudioready',()=>{if(doc)mountSuite()},{once:true});
 return {updateStatus,importInto,restoreSlideMedia,exportFile,create,render,commit,action,select,color};
})();
