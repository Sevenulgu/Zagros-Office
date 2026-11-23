'use strict';
const SheetCommands=(()=>{
 const C=SheetCalc, choices=(title,rows)=>RibbonTools.choices(title,rows);
 let brush=null,record=null,viewOnly=false;
 const prefs=()=>{try{return JSON.parse(localStorage.getItem('papyraSheetPrefs'))||{}}catch{return {}}};
 function setPref(key,value){localStorage.setItem('papyraSheetPrefs',JSON.stringify({...prefs(),[key]:value}))}
 function reset(){brush=null;record=null;viewOnly=false}
 function writable(){if(viewOnly)throw Error('Växla till Redigering för att ändra arbetsboken.')}
 document.addEventListener('draftleaving',()=>{$('title').readOnly=false});
 document.addEventListener('click',e=>{if(viewOnly&&doc?.layout.suite?.kind==='xlsx'&&e.target.closest('#undo,#redo')){e.preventDefault();e.stopImmediatePropagation()}},true);
 function capture(fmt){if(record)record.push({...fmt})}
 function create(a){
   const s=a.sheet(),book=a.model(),keys=()=>C.enumerate(a.start(),a.end()),range=()=>{const b=a.bounds();return C.address(b.r1,b.c1)+':'+C.address(b.r2,b.c2)};
   const fields=(name,items,run,accept)=>Edit.form(name,items,run,accept);
   const opt=Edit.opts,input=Edit.textbox,show=(name,text)=>{section(name);body.append(node('p',text,'dlg-note'))};
   const ensure=()=>{writable();if(s.locked)throw Error('Bladet är skyddat.')};
   function patch(key,props,label){ensure();a.patch({...props,featureEdit:{...s.featureEdit,[key]:true}},label)}
   const formula=()=>{writable();Edit.form('Infoga funktion',[['Funktion',Edit.opts([['SUM','SUMMA'],['AVERAGE','MEDEL'],['COUNT','ANTAL'],['MIN','MIN'],['MAX','MAX']])],['Cellområde',Edit.textbox('A1:A5')]],(fn,ref)=>{const parts=ref.trim().toUpperCase().split(':');if(parts.length!==2||parts.some(k=>!SheetCalc.coords(k)))throw Error('Ange ett cellområde.');a.updateCells({[a.start()]:a.typeAt(a.start(),'='+fn+'('+parts.join(':')+')')})},'Infoga')};
   function options(name,rows){choices(name,rows)}
   function setNumber(kind,places){a.apply({num:0,code:SheetFeatures.numberCode(kind,places)})}
   function decimals(delta){const n=SheetFeatures.numberInfo(a.format());setNumber(n.kind,Math.min(10,Math.max(0,n.places+delta)))}
   function merge(){
     ensure();const r=range(),[first,last]=r.split(':'),old=s.merges.find(ref=>ref===r||inRange(ref,a.start()));
     if(old){patch('merges',{merges:s.merges.filter(m=>m!==old)},'Delade upp '+old);return}
     if(first===last)throw Error('Markera flera celler för att sammanfoga dem.');
     if(keys().some(k=>a.readOnly(s,k)||s.merges.some(ref=>inRange(ref,k))||s.tables?.some(t=>inRange(t.ref,k))))throw Error('Markeringen överlappar en tabell eller en skyddad eller sammanfogad cell.');
     if(keys().some(k=>k!==first&&a.raw(s.cells[k])!==''))throw Error('Flytta innehållet till den övre vänstra cellen innan du sammanfogar.');
     const cell=s.cells[first]||{};patch('merges',{merges:[...s.merges,r],cells:{...s.cells,[first]:{...cell,fmt:{...cell.fmt,align:'center'}}}},'Sammanfogade '+r);
   }
   function comment(){
     const key=a.start(),comments=s.comments||{};section('Kommentarer');const list=node('div',undefined,'dlg-list');
     for(const [ref,c] of Object.entries(comments))list.append(PapyraSuite.action(ref+' · '+c.author+' · '+c.text,()=>{dialog.close();a.go(ref);create(a).comment()}));
     body.append(list);if(viewOnly||s.locked){if(!list.children.length)body.append(node('p','Inga kommentarer på bladet.'));return}
     const t=input(comments[key]?.text||'',true);t.maxLength=32000;body.append(field('Kommentar till '+key,t));
     function save(text){const updated={...comments};if(text)updated[key]={text,author:prefs().author||'Zagros Office'};else delete updated[key];
       dialog.close();patch('comments',{comments:updated,commentEdits:{...s.commentEdits,[key]:true}},'Ändrade kommentar i '+key)}
     const actions=controls(PapyraSuite.action('Spara kommentar',()=>{if(t.value.trim())save(t.value.trim())}));
     if(comments[key])actions.append(PapyraSuite.action('Ta bort kommentar',()=>save('')));body.append(actions);t.focus();
   }
   function history(){section('Senaste ändringar');const ol=node('ol',undefined,'sheet-history');
     for(const e of [...book.activity||[]].reverse())ol.append(node('li',e.label+' · '+new Date(e.time).toLocaleString('sv-SE')));
     body.append(ol.children.length?ol:node('p','Inga lokala ändringar har registrerats i det här utkastet.'))}
   function summary(){
     const calc=C.engine(book),items=keys(),values=items.map(k=>calc(s,k).value),nums=values.filter(n=>typeof n==='number'&&Number.isFinite(n)),sum=nums.reduce((x,y)=>x+y,0);
     section('Analysera data');const dl=node('dl',undefined,'sheet-stats');
     for(const [label,v] of [['Område',range()],['Ifyllda celler',values.filter(v=>v!=null&&v!=='').length],['Tal',nums.length],['Summa',sum],['Medelvärde',nums.length?sum/nums.length:'—'],['Lägsta',nums.length?Math.min(...nums):'—'],['Högsta',nums.length?Math.max(...nums):'—']])dl.append(node('dt',label),node('dd',typeof v==='number'?v.toLocaleString('sv-SE'):v));body.append(dl);
   }
   function rule(){
     ensure();
     const operation=opt([
       ['greaterThan','Större än'],
       ['lessThan','Mindre än'],
       ['equal','Lika med'],
       ['between','Mellan två tal'],
       ['contains','Innehåller text'],
       ['duplicates','Dubbletter i området'],
       ['databar','Datastapel (i cell)'],
       ['colorscale','Färgskala (låg → hög)']
     ]);
     const value=input('0'),value2=input('100'),color=input('#fde1ae');
     value.step='any';value2.type='number';value2.step='any';color.type='color';
     function syncFields(){
       const op=operation.value;
       const needsVal=['greaterThan','lessThan','equal','between','contains'].includes(op);
       const needsVal2=op==='between';
       value.type=op==='contains'?'text':'number';
       value.required=needsVal;
       value2.required=needsVal2;
       if(value.closest('label'))value.closest('label').hidden=!needsVal;
       if(value2.closest('label'))value2.closest('label').hidden=!needsVal2;
       if((op==='databar'||op==='colorscale')&&color.value==='#fde1ae')color.value='#30b96a';
     }
     operation.onchange=syncFields;
     fields('Villkorsstyrd formatering',[['Villkor',operation],['Värde',value],['Övre värde',value2],['Cellfärg',color]],(op,v,v2,c)=>{
       const entry={ref:range(),op,color:c,added:true};
       if(op==='contains')entry.text=String(v||'').trim();
       else if(op==='between'){entry.value=Number(v);entry.value2=Number(v2)}
       else if(['greaterThan','lessThan','equal'].includes(op))entry.value=Number(v);
       patch('rules',{rules:[...s.rules||[],entry]},'Lade till färgregel för '+range());
     },'Skapa regel');
     syncFields();
     if((s.rules||[]).some(r=>r.ref===range())){
       body.append(controls(PapyraSuite.action('Rensa regler för '+range(),()=>{
         dialog.close();patch('rules',{rules:(s.rules||[]).filter(r=>r.ref!==range())},'Rensade regler för '+range());
       },'trash-2')));
     }
   }
   function validation(){
     ensure();
     const existing=s.validations?.[a.start()];
     const kind=opt([['list','Rullgardinslista (semikolonseparerad)'],['range','Talintervall (min–max)'],['clear','Ta bort datavalidering']]);
     if(existing?.type==='range')kind.value='range';
     const listInput=input(existing?.items?.join('; ')||'Pågår; Klar; Väntar');
     const minInput=input(existing?.min!=null?String(existing.min):'0');minInput.type='number';minInput.step='any';
     const maxInput=input(existing?.max!=null?String(existing.max):'100');maxInput.type='number';maxInput.step='any';
     function syncVal(){
       const k=kind.value;
       if(listInput.closest('label'))listInput.closest('label').hidden=k!=='list';
       if(minInput.closest('label'))minInput.closest('label').hidden=k!=='range';
       if(maxInput.closest('label'))maxInput.closest('label').hidden=k!=='range';
     }
     kind.onchange=syncVal;
     fields('Datavalidering · '+range(),[['Typ av regel',kind],['Alternativ (t.ex. Ja; Nej; Kanske)',listInput],['Minsta tillåtna tal',minInput],['Största tillåtna tal',maxInput]],(k,lst,mn,mx)=>{
       const next={...(s.validations||{})};
       for(const cellKey of keys()){
         if(k==='clear')delete next[cellKey];
         else if(k==='list'){
           const items=lst.split(/[;,\n]/).map(x=>x.trim()).filter(Boolean);
           if(!items.length)throw Error('Ange minst ett val i rullgardinslistan.');
           next[cellKey]={type:'list',items};
         }else if(k==='range'){
           const min=Number(mn),max=Number(mx);
           if(!Number.isFinite(min)||!Number.isFinite(max)||min>max)throw Error('Ange ett giltigt talintervall där min ≤ max.');
           next[cellKey]={type:'range',min,max};
         }
       }
       patch('validations',{validations:next},k==='clear'?'Tog bort datavalidering i '+range():'Skapade datavalidering i '+range());
     },'Spara');
     syncVal();
   }
   function sparkline(){
     ensure();
     const targetKey=a.start(),existing=s.sparklines?.[targetKey];
     const defaultRef=existing?.ref||(a.start()!==a.end()?range():'B2:E2');
     const refInput=input(defaultRef);refInput.placeholder='B2:E2';
     const styleOpt=opt([['line','Linjediagram'],['bar','Stapeldiagram']]);
     if(existing?.kind)styleOpt.value=existing.kind;
     const col=input(existing?.color||'#1e8e4e');col.type='color';
     fields('Minidiagram (Sparkline) i '+targetKey,[['Dataområde',refInput],['Typ',styleOpt],['Färg',col]],(ref,kind,color)=>{
       const parts=ref.trim().toUpperCase().split(':');
       if(parts.length!==2||parts.some(k=>!C.coords(k)))throw Error('Ange ett giltigt cellområde, till exempel B2:E2.');
       const next={...(s.sparklines||{}),[targetKey]:{ref:parts.join(':'),kind,color}};
       patch('sparklines',{sparklines:next},'Infogade minidiagram i '+targetKey);
     },'Infoga');
     if(existing){
       body.append(controls(PapyraSuite.action('Ta bort minidiagram',()=>{
         const next={...(s.sparklines||{})};delete next[targetKey];
         dialog.close();patch('sparklines',{sparklines:next},'Tog bort minidiagram i '+targetKey);
       },'trash-2')));
     }
   }
   function namedRanges(){
     ensure();
     section('Namngivna områden');
     const map={...(book.namedRanges||{})};
     const list=node('div',undefined,'dlg-list');
     const entries=Object.entries(map);
     if(!entries.length)list.append(node('p','Inga namngivna områden ännu. Skapa t.ex. ”Moms” = 0,25 eller ”Intakter” = B2:E2 och använd namnet direkt i formler.','dlg-note'));
     for(const [name,ref] of entries){
       const row=node('div',undefined,'snapshot-row');
       const info=node('div');info.append(node('strong',name),node('small','= '+ref));
       const acts=node('div');acts.style.display='flex';acts.style.gap='6px';
       if(/^[A-Z]+\d+(?::[A-Z]+\d+)?$/i.test(String(ref).trim())){
         acts.append(PapyraSuite.action('Gå till',()=>{dialog.close();a.go(String(ref).trim())}));
       }
       acts.append(PapyraSuite.action('Ta bort',()=>{
         const next={...(book.namedRanges||{})};delete next[name];
         PapyraSuite.commit({...book,namedRanges:next,namedRangesEdited:true});
         namedRanges();
       },'trash-2'));
       row.append(info,acts);list.append(row);
     }
     const nameIn=input('');nameIn.placeholder='t.ex. Moms eller Intakter';
     const refIn=input(range());refIn.placeholder='t.ex. B2:E2 eller 0,25';
     const form=node('form');form.style.marginTop='12px';
     form.append(field('Namn (bokstäver, siffror, _)',nameIn),field('Referens eller värde',refIn),controls(button('Lägg till namn',null,'primary','tag')));
     form.onsubmit=protect(e=>{
       e.preventDefault();
       const nm=nameIn.value.trim(),rf=refIn.value.trim();
       if(!/^[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.]*$/.test(nm)||C.coords(nm))throw Error('Ange ett giltigt namn som inte är en celladress.');
       if(!rf)throw Error('Ange en cellreferens eller ett värde.');
       const next={...(book.namedRanges||{}),[nm]:rf};
       PapyraSuite.commit({...book,namedRanges:next,namedRangesEdited:true});
       notify('Namnet ”'+nm+'” sparat.');
       namedRanges();
     });
     body.append(list,form);nameIn.focus();
   }
   function table(){ensure();const r=a.bounds(),ref=range(),cells={...s.cells},headers=[],seen=new Set();if(r.r1===r.r2)throw Error('Markera en rubrikrad och minst en datarad.');
     if(keys().some(k=>a.readOnly(s,k)||s.tables?.some(t=>inRange(t.ref,k))||s.merges.some(m=>inRange(m,k))))throw Error('Välj ett område utan andra tabeller eller sammanfogade celler.');
     for(let j=r.c1;j<=r.c2;j++){const k=C.address(r.r1,j),c=s.cells[k];let h=String(c?.value??'').trim()||'Kolumn '+(j-r.c1+1);
       if(c?.formula||h.length>255||seen.has(h.toLowerCase()))throw Error('Använd unika textrubriker på högst 255 tecken.');seen.add(h.toLowerCase());headers.push(h);if(c?.value!==h)cells[k]={...c,value:h,edited:true}}
     const names=new Set(book.sheets.flatMap(sh=>(sh.tables||[]).map(t=>t.name.toLowerCase())));let i=1;while(names.has('zagrosofficetabell'+i))i++;
     const theme=opt([['TableStyleMedium4','Skogsgrön'],['TableStyleMedium2','Havsblå'],['TableStyleMedium9','Bärnsten']]);
     fields('Formatera som tabell',[['Tabelltema',theme]],color=>patch('tables',{cells,tables:[...s.tables||[],{ref,name:'ZagrosOfficeTabell'+i,color,headers,added:true}]},'Skapade tabell i '+ref),'Skapa tabell');
   }
   function filter(){ensure();const r=a.bounds();if(r.r1===r.r2)throw Error('Markera ett område med rubriker och data.');
     keys();const overlapping=(s.tables||[]).filter(t=>{const q=C.area(...t.ref.split(':'));return q.r1<=r.r2&&q.r2>=r.r1&&q.c1<=r.c2&&q.c2>=r.c1});
     if(overlapping.length&&overlapping[0].ref!==range())throw Error('Markera hela tabellen för att filtrera dess rader.');
     const tableName=overlapping[0]?.name,cols=[];for(let j=r.c1;j<=r.c2;j++)cols.push([String(j-r.c1),String(s.cells[C.address(r.r1,j)]?.value||C.colName(j))]);
     const col=opt(cols),op=opt([['equals','Lika med'],['contains','Innehåller'],['startsWith','Börjar med'],['gt','Större än (tal)'],['lt','Mindre än (tal)'],['notEmpty','Ej tom']]),value=input();
     const chips=node('div',undefined,'filter-chips');chips.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px';
     const calc=C.engine(book);
     function refreshChips(){
       chips.replaceChildren();const j=Number(col.value),seen=new Set();
       for(let row=r.r1+1;row<=r.r2;row++){const txt=String(calc(s,C.address(row,r.c1+j)).value??'').trim();if(txt)seen.add(txt);if(seen.size>=24)break}
       for(const v of seen){
         const chip=PapyraSuite.action(v,()=>{value.value=v;op.value='equals'});
         chip.className='btn-chip';chips.append(chip);
       }
     }
     col.onchange=refreshChips;refreshChips();
     fields('Filtrera rader',[['Kolumn',col],['Villkor',op],['Visa exakt värde',value]],(j,mode,v)=>{
       const hidden=new Set(s.filterBase||s.hiddenRows||[]),needle=v.toLocaleLowerCase('sv'),num=Number(v.replace(',','.'));
       for(let row=r.r1+1;row<=r.r2;row++){
         const rawVal=calc(s,C.address(row,r.c1+Number(j))).value,txt=String(rawVal??''),low=txt.toLocaleLowerCase('sv');
         let keep=true;
         if(mode==='equals')keep=low===needle;
         else if(mode==='contains')keep=low.includes(needle);
         else if(mode==='startsWith')keep=low.startsWith(needle);
         else if(mode==='gt')keep=typeof rawVal==='number'&&Number.isFinite(num)&&rawVal>num;
         else if(mode==='lt')keep=typeof rawVal==='number'&&Number.isFinite(num)&&rawVal<num;
         else if(mode==='notEmpty')keep=txt.trim()!=='';
         if(!keep)hidden.add(row);
       }
       patch('filter',{filter:{ref:range(),col:+j,op:mode,value:v,tableName},changedTableFilters:[...new Set([...(s.changedTableFilters||[]),s.filter?.tableName,tableName].filter(Boolean))],filterTableOnly:!!tableName&&(!s.filter||!!s.filter.tableName),filterBase:s.filterBase||s.hiddenRows||[],hiddenRows:[...hidden]},'Filtrerade '+range())
     },'Filtrera');
     if(chips.children.length)body.querySelector('form')?.insertBefore(chips,body.querySelector('.dlg-actions'));
   }
   function unfilter(){const base=s.filterBase||(s.hiddenRows||[]).filter(row=>{const r=C.area(...s.filter.ref.split(':'));return row<=r.r1||row>r.r2});patch('filter',{filter:null,filterBase:null,hiddenRows:base,filterTableOnly:!!s.filter.tableName,changedTableFilters:[...new Set([...(s.changedTableFilters||[]),s.filter.tableName].filter(Boolean))]},'Tog bort filter')}
   function freeze(kind){
     ensure();const p=C.coords(a.start());
     const next=kind==='row'?{rows:1,cols:0}:kind==='col'?{rows:0,cols:1}:kind==='cell'?{rows:Math.max(0,p.row-1),cols:Math.max(0,p.col-1)}:null;
     patch('freeze',{freeze:next&&(next.rows||next.cols)?next:null},next&&(next.rows||next.cols)?'Låste fönsterrutor':'Låste upp fönsterrutor');
   }
   function ink(){ensure();section('Rita vid '+a.start());const pad=node('canvas');pad.width=576;pad.height=240;pad.className='sheet-ink';pad.setAttribute('aria-label','Rityta');
     const g=pad.getContext('2d'),color=input('#215b59');color.type='color';let drawing=false,marked=false;const point=e=>{const r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]};
     pad.onpointerdown=e=>{drawing=marked=true;pad.setPointerCapture(e.pointerId);g.beginPath();g.lineWidth=4;g.lineCap='round';g.strokeStyle=color.value;const [x,y]=point(e);g.moveTo(x-.2,y);g.lineTo(x,y);g.stroke()};
     pad.onpointermove=e=>{if(drawing){g.lineTo(...point(e));g.stroke()}};pad.onpointerup=pad.onpointercancel=()=>{drawing=false};
     body.append(field('Pennfärg',color),pad,controls(PapyraSuite.action('Rensa ritytan',()=>{g.clearRect(0,0,pad.width,pad.height);marked=false}),PapyraSuite.action('Infoga teckning',()=>{if(!marked)return;dialog.close();patch('ink',{ink:[...s.ink||[],{key:a.start(),src:pad.toDataURL(),added:true}]},'Ritade vid '+a.start())})));
   }
   function transform(kind){const changes={};let i=1;for(const k of keys()){const c=s.cells[k]||{};
     if(kind==='sequence')changes[k]=a.typeAt(k,String(i++));else if(typeof c.value==='string'&&!c.formula)changes[k]={...c,value:kind==='upper'?c.value.toLocaleUpperCase('sv'):c.value.trim(),edited:true}}
     if(Object.keys(changes).length)a.updateCells(changes)}
   function automate(){if(record){const steps=record;record=null;if(steps.length)a.patch({formatSteps:steps},'Sparade formateringssekvens');else PapyraSuite.render()}else{writable();record=[];PapyraSuite.render()}}
   function pasteBrush(){ensure();if(!brush){const f=a.format();brush={font:f.font||'Aptos',size:f.size||11,bold:!!f.bold,italic:!!f.italic,underline:!!f.underline,color:f.color||'#243338',fill:f.fill||'#ffffff',align:f.align||'general',num:f.num||0,code:f.code||'',wrap:!!f.wrap,border:f.border||''};notify('Klicka på cellen som ska få formatet.')}else{const fmt=brush;brush=null;a.apply(fmt)}}
   async function clip(mode){const owner=doc,path=s.path,ref=range();
     if(mode==='paste'){writable();try{const t=await navigator.clipboard.readText();if(doc===owner&&a.sheet().path===path&&range()===ref){a.paste(t)}return}catch{fields('Klistra in celler',[['Text eller tabell',input('',true)]],a.paste,'Klistra in');return}}
     const text=a.selectionText();if(mode==='cut')ensure();try{await navigator.clipboard.writeText(text)}catch{await Edit.writeClip(text);return}if(mode==='cut'&&doc===owner&&a.sheet().path===path&&range()===ref)a.clear();
   }
   function calculate(fn){a.autosum(fn)}
   function checks(){const calc=C.engine(book),bad=Object.keys(s.cells).filter(k=>s.cells[k].formula&&calc(s,k).error);if(!bad.length){show('Kontrollera formler','Inga formelfel hittades på bladet.');return}
     options('Kontrollera formler',bad.slice(0,200).map(k=>[k+' · '+calc(s,k).error,()=>a.go(k)]))}
   function profile(){const current=getItem('author')||prefs().author||'Zagros Office';fields('Lokal profil',[['Namn på kommentarer',input(current)]],v=>{const clean=v.trim().slice(0,100)||'Zagros Office';setPref('author',clean);setItem('author',clean);PapyraSuite.render()},'Spara')}
   function settings(){const layout=opt([['normal','Normal'],['compact','Kompakt']]);layout.value=prefs().density||'normal';
     const toggle=(key,label)=>{const select=opt([['on','På'],['off','Av']]);select.setAttribute('aria-label',label);select.value=prefs()[key]===false?'off':'on';return select};
     fields('Inställningar för kalkylblad',[['Menyns täthet',layout],['Fyllningshandtag',toggle('fillHandle','Fyllningshandtag')],['Rulla automatiskt när jag drar',toggle('autoScroll','Rulla automatiskt när jag drar')]],(v,handle,scroll)=>{setPref('density',v);setPref('fillHandle',handle==='on');setPref('autoScroll',scroll==='on');PapyraSuite.render()},'Spara')}
   function tools(){options('Tilläggsverktyg',[['Hantera Zagros Office-tillägg',()=>RibbonTools.addins({id:doc.id,insertText:text=>{ensure();const k=a.start();a.updateCells({[k]:{...a.typeAt(k,''),value:text}})}})],['Analysera markeringen',summary],['Fyll med nummerserie',()=>transform('sequence')],['Ta bort extra blanksteg',()=>transform('trim')],['Omvandla till versaler',()=>transform('upper')]])}
   function changeMode(){viewOnly=!viewOnly;$('title').readOnly=viewOnly;record=brush=null;PapyraSuite.render()}
   function shift(insert){ensure();const opts=opt(insert?[['row','Flytta celler nedåt'],['col','Flytta celler åt höger']]:[['row','Flytta celler uppåt'],['col','Flytta celler åt vänster']]);
     fields(insert?'Infoga celler':'Ta bort celler',[['Förskjutning',opts]],axis=>a.shiftCells(axis,insert),insert?'Infoga':'Fortsätt')}
   return {shift,formula,comment,history,summary,rule,validation,sparkline,namedRanges,table,filter,unfilter,freeze,ink,settings,profile,tools,clip,pasteBrush,merge,calculate,decimals,setNumber,checks,changeMode,automate,transform,
     exportCsv:()=>PapyraFiles.exportCsv(book,s),
     repeat:()=>{writable();if(s.formatSteps?.length)a.apply(Object.assign({},...s.formatSteps))},
     view:(name,value)=>patch('view',{[name]:value},'Ändrade bladvy'),orient:value=>patch('layout',{orientation:value},'Ändrade utskriftsriktning'),
     share:async()=>PapyraFiles.shareCopy(await PapyraSuite.exportFile(),cleanName($('title').value)+'.xlsx'),
     help:()=>show('Hjälp med kalkylblad','Klicka i en cell och skriv, eller tryck F2 för att redigera innehållet. Börja med = för formelförslag (XLOOKUP/XLETAUPP, OMFEL/IFERROR, UNIK/UNIQUE, TEXTJOIN, SWITCH och namngivna områden) och klicka på celler för att infoga referenser. Skapa datastaplar, färgskalor, minidiagram (Sparklines) och datavalidering via flikarna. Ctrl+K öppnar kommandopaletten och Ctrl+/ visar kortkommandon.'),
     settingsState:prefs(),viewOnly,recording:!!record};
 }
 function inRange(ref,key){if(!ref)return false;const b=C.area(...ref.split(':')),p=C.coords(key);return p.row>=b.r1&&p.row<=b.r2&&p.col>=b.c1&&p.col<=b.c2}
 return {create,reset,writable,capture,inRange,get viewing(){return viewOnly},get painting(){return !!brush}};
})();
