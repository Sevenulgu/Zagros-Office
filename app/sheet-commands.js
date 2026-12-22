'use strict';
const SheetCommands=(()=>{
 const C=SheetCalc, choices=(title,rows)=>RibbonTools.choices(title,rows);
 let brush=null,record=null,viewOnly=false,lastCopiedValues='',lastCopiedDisplay='';
 const prefs=()=>{try{return JSON.parse(localStorage.getItem('papyraSheetPrefs'))||{}}catch{return {}}};
 function setPref(key,value){localStorage.setItem('papyraSheetPrefs',JSON.stringify({...prefs(),[key]:value}))}
 function reset(){brush=null;record=null;viewOnly=false}
 function rememberCopy(values,display=''){if(typeof values==='string'&&values.length){lastCopiedValues=values;lastCopiedDisplay=display||values}}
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
     const stats = a.selectionStats();
     const rows = [
       ['Område',range()], ['Ifyllda celler',stats.filled], ['Tomma celler',stats.cells-stats.filled],
       ['Tal',stats.count], ['Summa',stats.sum], ['Medelvärde',stats.mean], ['Median',stats.median],
       ['Lägsta',stats.min], ['Högsta',stats.max], ['Felvärden',stats.errors], ['Sparade formelvärden',stats.cached]
     ];
     section('Analysera data');
     const dl = node('dl',undefined,'sheet-stats');
     for (const [label,value] of rows) {
       const text = typeof value === 'number' ? value.toLocaleString('sv-SE',{maximumFractionDigits:10}) : value;
       dl.append(node('dt',label),node('dd',text ?? '—'));
     }
     body.append(dl);
     if (stats.errors) body.append(node('p','Celler med fel ingår inte i beräkningarna.','dlg-note'));
     if (stats.cached) body.append(node('p','Vissa formler använder senast sparade värden från filen.','dlg-note'));
     const copy = button('Kopiera sammanställning',protect(async () => {
       const text = rows.map(([label,value]) => label+'\t'+(typeof value === 'number'
         ? value.toLocaleString('sv-SE',{useGrouping:false,maximumSignificantDigits:15}) : value ?? '')).join('\n');
       await navigator.clipboard.writeText(text);
       notify('Sammanställningen har kopierats.');
     }),'primary','copy');
     body.append(copy);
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
     if(chips.children.length)body.insertBefore(chips,body.querySelector('.dlg-actions')||null);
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
   function plainValuesText(){
     const r=a.bounds(),calc=C.engine(book),out=[];
     for(let i=r.r1;i<=r.r2;i++){
       const row=[];
       for(let j=r.c1;j<=r.c2;j++){
         const v=calc(s,C.address(i,j)).value;
         row.push(v==null?'':typeof v==='boolean'?(v?'SANT':'FALSKT'):String(v));
       }
       out.push(row.join('\t'));
     }
     return out.join('\n');
   }
   function writePlainValues(text){
     const origin=C.coords(a.start()),rows=String(text||'').replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n'),changes={};
     let n=0;
     for(const [i,row] of rows.entries()){
       for(const [j,v] of row.split('\t').entries()){
         if(++n>50000||origin.row+i>1048576||origin.col+j>16384)throw Error('Inklistringen ryms inte i kalkylbladet.');
         const k=C.address(origin.row+i,origin.col+j),old=s.cells[k]||{},clean=v.trim();
         let val;
         if(clean==='')val=null;
         else if(/^-?(?:0|[1-9]\d*)(?:[.,]\d+)?$/.test(clean)&&clean.replace(/\D/g,'').length<=15)val=Number(clean.replace(',','.'));
         else val=v;
         changes[k]={value:val,edited:true,style:old.style||0,fmt:old.fmt};
       }
     }
     if(Object.keys(changes).length){a.updateCells(changes);notify('Klistrade in endast värden ('+Object.keys(changes).length+' celler).')}
   }
   async function pasteValues(){
     ensure();
     const owner=doc,path=s.path,ref=range();
     try{
       const t=await navigator.clipboard.readText();
       if(t&&doc===owner&&a.sheet().path===path&&range()===ref){
         writePlainValues(lastCopiedValues&&t===lastCopiedDisplay?lastCopiedValues:t);
         return;
       }
     }catch{}
     if(lastCopiedValues){writePlainValues(lastCopiedValues);return}
     fields('Klistra in endast värden',[['Värden (tabb- eller radseparerade)',input('',true)]],t=>writePlainValues(t),'Klistra in värden');
   }
   function removeDuplicates(){
     ensure();
     const r=a.bounds(),calc=C.engine(book);
     if(r.r1===r.r2)throw Error('Markera minst två rader för att ta bort dubbletter.');
     const headerOpt=opt([['yes','Ja — behåll första raden som rubrik'],['no','Nej — kontrollera alla markerade rader']]);
     fields('Ta bort dubbletter · '+range(),[['Innehåller området rubrikrad?',headerOpt]],hasHeader=>{
       const firstData=hasHeader==='yes'?r.r1+1:r.r1;
       if(firstData>r.r2)throw Error('Det finns inga datarader under rubrikraden.');
       const seen=new Set(),kept=[];
       let removed=0;
       for(let row=firstData;row<=r.r2;row++){
         const rowCells=[],sigParts=[];
         let anyContent=false;
         for(let c=r.c1;c<=r.c2;c++){
           const k=C.address(row,c),cell=s.cells[k]||null,v=calc(s,k).value;
           if(v!=null&&String(v).trim()!=='')anyContent=true;
           sigParts.push(String(v??'').trim().toLocaleLowerCase('sv'));
           rowCells.push({cell,val:v});
         }
         if(!anyContent){kept.push(rowCells);continue}
         const sig=sigParts.join('\u0001');
         if(seen.has(sig)){removed++;continue}
         seen.add(sig);kept.push(rowCells);
       }
       if(!removed){notify('Inga dubblettrader hittades i markeringen.');return}
       const changes={};
       for(let i=0;i<=r.r2-firstData;i++){
         const targetRow=firstData+i,src=kept[i];
         for(let j=0;j<=r.c2-r.c1;j++){
           const k=C.address(targetRow,r.c1+j);
           if(src&&src[j].cell){
             const sc=src[j].cell;
             changes[k]=sc.formula?{value:src[j].val??null,edited:true,style:sc.style||0,fmt:sc.fmt}:{...sc,edited:true};
           }else{
             changes[k]={value:null,edited:true};
           }
         }
       }
       a.updateCells(changes);
       notify('Tog bort '+removed+' dubblettrad'+(removed===1?'':'er')+'.');
     },'Ta bort dubbletter');
   }
   function textToColumns(){
     ensure();
     const r=a.bounds(),calc=C.engine(book);
     const delimOpt=opt([[';','Semikolon (;)'],[',','Komma (,)'],['\t','Tabbtecken'],[' ','Blanksteg'],['|','Lodstreck (|)'],['custom','Anpassad avgränsare']]);
     const customIn=input('-');
     function syncDelim(){if(customIn.closest('label'))customIn.closest('label').hidden=delimOpt.value!=='custom'}
     delimOpt.onchange=syncDelim;
     fields('Text till kolumner · '+range(),[['Avgränsare',delimOpt],['Anpassad avgränsare',customIn]],(mode,custom)=>{
       const sep=mode==='custom'?custom:mode;
       if(!sep)throw Error('Ange en giltig avgränsare.');
       const changes={};let count=0,maxCols=1;
       for(let row=r.r1;row<=r.r2;row++){
         const rawVal=calc(s,C.address(row,r.c1)).value;
         if(rawVal==null||rawVal==='')continue;
         const parts=String(rawVal).split(sep).map(p=>p.trim());
         if(parts.length>1)count++;
         maxCols=Math.max(maxCols,parts.length);
         parts.forEach((p,j)=>{if(r.c1+j<=16384){const k=C.address(row,r.c1+j);changes[k]=a.typeAt(k,p)}});
       }
       if(!Object.keys(changes).length){notify('Ingen text att dela upp i markeringen.');return}
       a.updateCells(changes);
       notify('Delade upp text i upp till '+maxCols+' kolumner ('+count+' rader ändrade).');
     },'Dela upp');
     syncDelim();
   }
   function transpose(){
     ensure();
     const r=a.bounds(),rows=r.r2-r.r1+1,cols=r.c2-r.c1+1;
     if(rows===1&&cols===1)throw Error('Markera ett område med flera celler för att transponera rader och kolumner.');
     if(rows*cols>10000||r.r1+cols-1>1048576||r.c1+rows-1>16384)throw Error('Markeringen är för stor för att transponera.');
     const calc=C.engine(book),snap=[];
     for(let i=0;i<rows;i++){
       const line=[];
       for(let j=0;j<cols;j++){
         const k=C.address(r.r1+i,r.c1+j),c=s.cells[k]||null;
         line.push({c,v:c?.formula?calc(s,k).value:c?.value??null});
       }
       snap.push(line);
     }
     const changes={};
     for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)changes[C.address(r.r1+i,r.c1+j)]={value:null,edited:true};
     for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
       const item=snap[i][j],tk=C.address(r.r1+j,r.c1+i);
       changes[tk]=item.c?{value:item.v,edited:true,style:item.c.style||0,fmt:item.c.fmt}:{value:null,edited:true};
     }
     a.updateCells(changes);
     a.go(C.address(r.r1,r.c1)+':'+C.address(r.r1+cols-1,r.c1+rows-1));
     notify('Transponerade '+rows+'×'+cols+' till '+cols+'×'+rows+'.');
   }
   function pivotTable(){
     ensure();
     if(book.structureLocked)throw Error('Arbetsbokens struktur är skyddad.');
     const r=a.bounds();
     if(r.r2-r.r1<1)throw Error('Markera en tabell med rubrikrad och minst en datarad för att skapa en pivottabell.');
     const calc=C.engine(book),cols=[];
     let defaultValCol=r.c2>r.c1?'1':'0';
     for(let j=r.c1;j<=r.c2;j++){
       const h=String(calc(s,C.address(r.r1,j)).value||C.colName(j)).trim();
       cols.push([String(j-r.c1),h]);
       if(j>r.c1&&defaultValCol==='1'){
         const sample=calc(s,C.address(r.r1+1,j)).value;
         if(typeof sample==='number')defaultValCol=String(j-r.c1);
       }
     }
     const catOpt=opt(cols),valOpt=opt(cols);valOpt.value=defaultValCol;
     const aggOpt=opt([['SUM','Summa'],['AVERAGE','Medelvärde'],['COUNT','Antal'],['MIN','Lägsta'],['MAX','Högsta']]);
     fields('Skapa pivottabell · '+range(),[['Radfält (gruppera efter)',catOpt],['Värdefält (beräkna)',valOpt],['Sammanställning',aggOpt],['Uppdatering',opt([['fixed','Ögonblicksbild'],['live','Följ värden inom området för befintliga grupper']])]],(catIdx,valIdx,agg,live)=>{
       const ci=+catIdx,vi=+valIdx,groups=new Map();
       for(let row=r.r1+1;row<=r.r2;row++){
         const cv=calc(s,C.address(row,r.c1+ci)).value,vv=calc(s,C.address(row,r.c1+vi)).value;
         if((cv==null||cv==='')&&(vv==null||vv===''))continue;
         const label=(cv==null||cv==='')?'(Tom)':String(cv).trim();
         const key=label.toLocaleLowerCase('sv');
         if(!groups.has(key))groups.set(key,{label,count:0,nums:[]});
         const g=groups.get(key);g.count++;
         if(typeof vv==='number'&&Number.isFinite(vv))g.nums.push(vv);
       }
       if(!groups.size)throw Error('Hittade inga datarader att gruppera i markeringen.');
       const aggNames={SUM:'Summa',AVERAGE:'Medelvärde',COUNT:'Antal',MIN:'Lägsta',MAX:'Högsta'};
       const catHeader=cols[ci]?.[1]||'Kategori',valHeader=cols[vi]?.[1]||'Värde';
       let baseName='Pivot · '+s.name.slice(0,18),sheetName=baseName,n=2;
       while(book.sheets.some(sh=>sh.name.toLowerCase()===sheetName.toLowerCase()))sheetName=baseName.slice(0,24)+' '+(n++);
       const cells={},hdrFmt={bold:true,fill:'#1e5f4b',color:'#ffffff',border:'bottom'};
       const showShare=agg==='SUM'||agg==='COUNT';
       cells.A1={value:catHeader,edited:true,fmt:hdrFmt};
       cells.B1={value:aggNames[agg]+' av '+valHeader,edited:true,fmt:{...hdrFmt,align:'right'}};
       cells.C1={value:showShare?'Andel':'Antal rader',edited:true,fmt:{...hdrFmt,align:'right'}};
       const list=[...groups.values()],totalRow=list.length+2;
       const linked=live==='live';
       if(linked){
         if(!['SUM','AVERAGE','COUNT'].includes(agg))throw Error('Länkade grupper stöder summa, medelvärde och antal.');
         if((r.r2-r.r1)*list.length>250000||r.r2-r.r1>50000)throw Error('Välj färre rader eller grupper för länkad beräkning.');
         for(let j=r.r1+1;j<=r.r2;j++){
           const v=calc(s,C.address(j,r.c1+ci)).value;
           if(typeof v!=='string'||!v.trim()||v!==v.trim()||/^[<>=]|[~*?]/.test(v)||Number.isFinite(Number(v)))throw Error('Välj en kolumn med enbart gruppnamn i text utan jokertecken eller extra blanksteg.');
         }
       }
       const source=col=>"'"+s.name.replaceAll("'","''")+"'!"+C.address(r.r1+1,r.c1+col)+':'+C.address(r.r2,r.c1+col);

       list.forEach((g,idx)=>{
         const rowNum=idx+2,zebra=idx%2===1?'#f3f8f5':'';
         let res=0;
         if(agg==='COUNT')res=g.count;
         else if(agg==='SUM')res=g.nums.reduce((x,y)=>x+y,0);
         else if(agg==='AVERAGE')res=g.nums.length?g.nums.reduce((x,y)=>x+y,0)/g.nums.length:0;
         else if(agg==='MIN')res=g.nums.length?Math.min(...g.nums):0;
         else if(agg==='MAX')res=g.nums.length?Math.max(...g.nums):0;
         cells['A'+rowNum]={value:g.label,edited:true,fmt:{fill:zebra}};
         cells['B'+rowNum]={value:Math.round(res*1e6)/1e6,edited:true,fmt:{fill:zebra,num:agg==='COUNT'?0:2}};
         if(linked){
           const f=agg+'IF('+source(ci)+',A'+rowNum+(agg==='COUNT'?'':','+source(vi))+')';
           cells['B'+rowNum].formula=agg==='AVERAGE'?'IFERROR('+f+',0)':f;
           delete cells['B'+rowNum].value;
         }
         cells['C'+rowNum]=showShare
           ?{formula:'IFERROR(B'+rowNum+'/$B$'+totalRow+',0)',edited:true,fmt:{fill:zebra,num:10}}
           :{value:g.count,edited:true,fmt:{fill:zebra}};
       });
       const totFmt={bold:true,fill:'#e6f2ec',border:'top bottom'};
       const totFn=agg==='AVERAGE'?'AVERAGE':agg==='MIN'?'MIN':agg==='MAX'?'MAX':'SUM';
       cells['A'+totalRow]={value:'Totalt',edited:true,fmt:totFmt};
       cells['B'+totalRow]={formula:totFn+'(B2:B'+(totalRow-1)+')',edited:true,fmt:{...totFmt,num:agg==='COUNT'?0:2}};
       cells['C'+totalRow]={formula:'SUM(C2:C'+(totalRow-1)+')',edited:true,fmt:{...totFmt,num:showShare?10:0}};
       if(agg==='AVERAGE'){
         if(linked){
           cells['B'+totalRow].formula='IFERROR(AVERAGE('+source(vi)+'),0)';
           list.forEach((g,i)=>{cells['C'+(i+2)]={formula:'COUNTIF('+source(ci)+',A'+(i+2)+')',edited:true}});
         }else{
           const nums=list.flatMap(g=>g.nums);
           cells['B'+totalRow]={value:nums.length?nums.reduce((x,y)=>x+y,0)/nums.length:0,edited:true,fmt:{...totFmt,num:2}};
         }
       }
       a.createSheet({name:sheetName,path:'xl/worksheets/papyra-'+uid()+'.xml',cells,added:true,merges:[],reserved:[]},'Skapade pivottabell '+sheetName);
       notify('Skapade pivottabell på bladet ”'+sheetName+'”.');
     },'Skapa pivottabell');
   }
   function cellStyles(){
     ensure();
     const presets=[
       ['Rubrik (stor, fet, mörkblå)',{bold:true,size:15,color:'#1b365d',fill:'',border:'bottom'},'heading'],
       ['Underrubrik (grön accent)',{bold:true,size:12,color:'#14532d',fill:'#eaf6ef',border:'bottom'},'heading'],
       ['Tabellrubrik (mörkgrön med vit text)',{bold:true,size:11,color:'#ffffff',fill:'#1e5f4b',border:'bottom'},'table-2'],
       ['Totalsumma (fet med dubbel markering)',{bold:true,size:11,color:'#14262b',fill:'#edf2f7',border:'top bottom'},'rows-3'],
       ['Bra / Positiv (grön)',{bold:false,color:'#115e38',fill:'#dcf5e7'},'check'],
       ['Varning / Uppmärksamhet (gul)',{bold:false,color:'#7a4f01',fill:'#fef3c7'},'highlighter'],
       ['Fel / Kritisk (röd)',{bold:false,color:'#991b1b',fill:'#fee2e2'},'x'],
       ['Accent / Information (blå)',{bold:false,color:'#1e40af',fill:'#dbeafe'},'sparkles'],
       ['Normal (rensa cellstil)',{bold:false,italic:false,underline:false,size:11,color:'',fill:'',border:'',align:'general'},'eraser']
     ];
     options('Cellstilar · '+range(),presets.map(([label,fmt,glyph])=>[label,()=>{a.apply(fmt);notify('Använde cellstilen ”'+label.split(' (')[0]+'”.')},glyph]));
   }
   async function clip(mode){const owner=doc,path=s.path,ref=range();
     if(mode==='paste'){writable();try{const t=await navigator.clipboard.readText();if(doc===owner&&a.sheet().path===path&&range()===ref){a.paste(t)}return}catch{fields('Klistra in celler',[['Text eller tabell',input('',true)]],a.paste,'Klistra in');return}}
     const text=a.selectionText();rememberCopy(plainValuesText(),text);if(mode==='cut')ensure();try{await navigator.clipboard.writeText(text)}catch{await Edit.writeClip(text);return}if(mode==='cut'&&doc===owner&&a.sheet().path===path&&range()===ref)a.clear();
   }
   function calculate(fn){a.autosum(fn)}
   function checks(){const calc=C.engine(book),bad=Object.keys(s.cells).filter(k=>s.cells[k].formula&&calc(s,k).error);if(!bad.length){show('Kontrollera formler','Inga formelfel hittades på bladet.');return}
     options('Kontrollera formler',bad.slice(0,200).map(k=>[k+' · '+calc(s,k).error,()=>a.go(k)]))}
   function profile(){const current=getItem('author')||prefs().author||'Zagros Office';fields('Lokal profil',[['Namn på kommentarer',input(current)]],v=>{const clean=v.trim().slice(0,100)||'Zagros Office';setPref('author',clean);setItem('author',clean);PapyraSuite.render()},'Spara')}
   function settings(){const layout=opt([['normal','Normal'],['compact','Kompakt']]);layout.value=prefs().density||'normal';
     const toggle=(key,label)=>{const select=opt([['on','På'],['off','Av']]);select.setAttribute('aria-label',label);select.value=prefs()[key]===false?'off':'on';return select};
     fields('Inställningar för kalkylblad',[['Menyns täthet',layout],['Fyllningshandtag',toggle('fillHandle','Fyllningshandtag')],['Rulla automatiskt när jag drar',toggle('autoScroll','Rulla automatiskt när jag drar')]],(v,handle,scroll)=>{setPref('density',v);setPref('fillHandle',handle==='on');setPref('autoScroll',scroll==='on');PapyraSuite.render()},'Spara')}
   function tools(){options('Tilläggsverktyg',[['Hantera Zagros Office-tillägg',()=>RibbonTools.addins({id:doc.id,insertText:text=>{ensure();const k=a.start();a.updateCells({[k]:{...a.typeAt(k,''),value:text}})}})],['Skapa pivottabell',pivotTable,'pivot'],['Ta bort dubbletter',removeDuplicates,'copy-x'],['Text till kolumner',textToColumns,'split'],['Transponera markering',transpose,'repeat'],['Cellstilar (snabbformat)',cellStyles,'wand'],['Analysera markeringen',summary,'sheet-analysis'],['Fyll med nummerserie',()=>transform('sequence')],['Ta bort extra blanksteg',()=>transform('trim')],['Omvandla till versaler',()=>transform('upper')]])}
   function changeMode(){viewOnly=!viewOnly;$('title').readOnly=viewOnly;record=brush=null;PapyraSuite.render()}
   function shift(insert){ensure();const opts=opt(insert?[['row','Flytta celler nedåt'],['col','Flytta celler åt höger']]:[['row','Flytta celler uppåt'],['col','Flytta celler åt vänster']]);
     fields(insert?'Infoga celler':'Ta bort celler',[['Förskjutning',opts]],axis=>a.shiftCells(axis,insert),insert?'Infoga':'Fortsätt')}
   return {shift,formula,comment,history,summary,rule,validation,sparkline,namedRanges,table,filter,unfilter,freeze,ink,settings,profile,tools,clip,pasteValues,removeDuplicates,textToColumns,transpose,pivotTable,cellStyles,pasteBrush,merge,calculate,decimals,setNumber,checks,changeMode,automate,transform,
     exportCsv:()=>PapyraFiles.exportCsv(book,s),
     repeat:()=>{writable();if(s.formatSteps?.length)a.apply(Object.assign({},...s.formatSteps))},
     view:(name,value)=>patch('view',{[name]:value},'Ändrade bladvy'),orient:value=>patch('layout',{orientation:value},'Ändrade utskriftsriktning'),
     share:async()=>PapyraFiles.shareCopy(await PapyraSuite.exportFile(),cleanName($('title').value)+'.xlsx'),
     help:()=>show('Hjälp med kalkylblad','Klicka i en cell och skriv, eller tryck F2 för att redigera innehållet. Börja med = för formelförslag (LETARAD/VLOOKUP, INDEX, PASSA/MATCH, XLETAUPP/XLOOKUP, SUMMA.OM/SUMIF, ANTAL.OM/COUNTIF, OMFEL/IFERROR, IDAG/TODAY) och klicka på celler för att infoga referenser. Skapa pivottabeller, ta bort dubbletter, dela text till kolumner, transponera, applicera cellstilar eller använd Ctrl+Skift+V för att klistra in endast värden.'),
     settingsState:prefs(),viewOnly,recording:!!record};
 }
 function inRange(ref,key){if(!ref)return false;const b=C.area(...ref.split(':')),p=C.coords(key);return p.row>=b.r1&&p.row<=b.r2&&p.col>=b.c1&&p.col<=b.c2}
 return {create,reset,rememberCopy,writable,capture,inRange,get viewing(){return viewOnly},get painting(){return !!brush}};
})();
