'use strict';
const SheetUI=(()=>{
 const C=SheetCalc, model=()=>doc.layout.suite;
 let kind=null,anchor=null,repaintSelection=null;
 let index=0,start='A1',end='A1',top=1,left=1,inline=null;
 const sheet=()=>model().sheets[index],raw=c=>c?.formula?'='+c.formula:c?.value==null?'':String(c.value);
 function reset(){SheetCommands.reset();SheetRibbon.reset();index=Math.max(0,model().sheets.findIndex(s=>!s.hidden));start=end='A1';kind=anchor=null;top=left=1;inline=null}
 function bounds(){return C.area(start,end)}
 function readOnly(s,k){if(s.locked||s.cells[k]?.special)return true;const p=C.coords(k);
   for(const ref of [...s.merges,...s.reserved]){const [a,b]=ref.split(':');if(!C.coords(a)||!C.coords(b||a))continue;const r=C.area(a,b);if(p.row>=r.r1&&p.row<=r.r2&&p.col>=r.c1&&p.col<=r.c2&&(s.reserved.includes(ref)||k!==a))return true}return false}
 function commitSheets(sheets,label,refresh=true,typing=false){
   const b=model();
   const activity=[...(b.activity||[])],last=activity.at(-1),time=Date.now();
   if(typing&&last?.label===label&&time-last.time<15000)activity[activity.length-1]={label,time};
   else activity.push({label,time});
   const sc=refresh&&$('suiteScroll'),pos=sc&&[sc.scrollLeft,sc.scrollTop];
   PapyraSuite.commit({...b,sheets,activity:activity.slice(-160)},refresh,typing);
   if(pos)$('suiteScroll')?.scrollTo(...pos);
 }
 function commitSheet(next,label,refresh=true,typing=false){const sheets=model().sheets.slice();sheets[index]=next;commitSheets(sheets,label,refresh,typing)}
 function shiftCells(axis,insert){SheetCommands.writable();const label=(insert?'Infogade celler vid ':'Tog bort celler vid ')+start;
   if(!insert&&!confirm('Ta bort de markerade cellerna och flytta övriga celler?'))return;
   commitSheets(SheetShift.edit(model(),index,bounds(),axis,insert),label);
 }
 function patch(props,label){SheetCommands.writable();commitSheet({...sheet(),...props},label)}
 function updateCells(patches,refresh=true,typing=false){SheetCommands.writable();const s=sheet();if(Object.keys(patches).some(k=>readOnly(s,k)))throw Error('Markeringen innehåller en skyddad cell, en sammanfogad cell eller en gruppformel.');
   const keys=Object.keys(patches);commitSheet({...s,cells:{...s.cells,...patches}},s.name+' · '+(keys.length===1?keys[0]:keys.length+' celler'),refresh,typing)}
 function typeAt(k,value){if(value.length>32767)throw Error('En cell kan innehålla högst 32 767 tecken.');const old=sheet().cells[k]||{};return {...C.input(value),style:old.style||0,fmt:old.fmt}}
 function edit(value){const val=typeAt(start,value);updateCells({[start]:val},false,true);paintValues();const dock=document.querySelector('.chart-dock[open]');if(dock)dock.ontoggle()}
 function style(c){return {...(model().styles[c?.style||0]||{}),...c?.fmt}}
 function apply(fmt){SheetCommands.writable();const changes={};for(const k of C.enumerate(start,end)){const c=sheet().cells[k]||{};changes[k]={...c,fmt:{...c.fmt,...fmt}}}updateCells(changes);SheetCommands.capture(fmt)}
 function display(res,c){if(res.error&&res.value==null)return res.error;const v=res.value;if(v==null)return '';if(typeof v==='boolean')return v?'SANT':'FALSKT';
   if(typeof v==='number'){const st=style(c);if(st.code){const info=SheetFeatures.numberInfo(st);if(st.code===SheetFeatures.numberCode(info.kind,info.places))return v.toLocaleString('sv-SE',{style:['currency','eur','usd'].includes(info.kind)?'currency':info.kind==='percent'?'percent':'decimal',currency:({usd:'USD',eur:'EUR'})[info.kind]||'SEK',minimumFractionDigits:info.places,maximumFractionDigits:info.places})}
     if([9,10].includes(st.num))return v.toLocaleString('sv-SE',{style:'percent',maximumFractionDigits:st.num===10?2:0});
     if(st.num===2)return v.toLocaleString('sv-SE',{minimumFractionDigits:2,maximumFractionDigits:2});
     if([14,15,16,17,22].includes(st.num)){const d=new Date(Date.UTC(model().date1904?1904:1899,model().date1904?0:11,model().date1904?1:30)+v*86400000);if(Number.isFinite(d.getTime()))return d.toISOString().slice(0,10)}
     return v.toLocaleString('sv-SE',{useGrouping:false,maximumFractionDigits:10})}return String(v)}
 function paintValues(){const s=sheet(),calc=C.engine(model());
   for(const td of document.querySelectorAll('#suiteGrid td[data-cell]'))if(!inline||!td.contains(inline))paintCell(td,td.dataset.cell,s,calc);
   repaintSelection?.();
 }
 function paintCell(td,k,s,calc){const c=s.cells[k],val=calc(s,k);const text=node('span',display(val,c),'sheet-cell-text');td.replaceChildren(text);td.title=val.error&&val.value!=null?'Senast beräknat värde från filen':raw(c);
    const f=style(c),table=s.tables?.find(t=>SheetCommands.inRange(t.ref,k)),rule=s.rules?.find(t=>SheetCommands.inRange(t.ref,k)&&typeof val.value==='number'&&(t.op==='lessThan'?val.value<t.value:t.op==='greaterThan'?val.value>t.value:val.value===t.value));
    if(table){const pos=C.coords(k),header=C.coords(table.ref.split(':')[0]).row,colors=table.color==='TableStyleMedium2'?['#345a82','#e1eff9']:table.color==='TableStyleMedium9'?['#846022','#fbefcf']:['#25635b','#e4f2eb'];td.style.setProperty('--table-fill',pos.row===header?colors[0]:(pos.row-header)%2?colors[1]:'white');td.classList.toggle('table-heading',pos.row===header)}else{td.style.removeProperty('--table-fill');td.classList.remove('table-heading')}
    td.classList.toggle('sheet-noted',!!s.comments?.[k]);if(s.comments?.[k])td.title+=' · '+s.comments[k].text;
    for(const edge of ['Left','Right','Top','Bottom'])td.style['border'+edge]=(f.border||'').split(' ').includes(edge.toLowerCase())?'1px solid #526c6b':'';
    td.style.whiteSpace=f.wrap?'pre-wrap':'';td.style.overflowWrap=f.wrap?'anywhere':'';Object.assign(td.style,{fontFamily:f.font||'',fontSize:f.size?f.size+'pt':'',textDecoration:f.underline?'underline':'',fontWeight:f.bold?'700':'',fontStyle:f.italic?'italic':'',color:f.color||'',backgroundColor:rule?.color||f.fill||'',textAlign:f.align&&f.align!=='general'?f.align:((typeof val.value==='number')?'right':'left')});
    for(const ink of s.ink||[])if(ink.key===k){const img=new Image();img.src=ink.src;img.alt='Handskrift vid '+k;img.className='sheet-cell-ink';td.append(img)}
   }
 function locate(key,extend=false,focus=false){const c=C.coords(key);if(!c)return;const s=$('suiteScroll'),pos=s?[s.scrollLeft,s.scrollTop]:[0,0];
    kind=anchor=null;if(!extend)start=key;end=key;const oldTop=top,oldLeft=left;if(c.row<top||c.row>=top+32)top=Math.max(1,c.row-3);if(c.col<left||c.col>=left+12)left=Math.max(1,c.col-2);
    PapyraSuite.render();if(oldTop===top&&oldLeft===left)$('suiteScroll').scrollTo(...pos);if(focus)document.querySelector('#suiteGrid [data-cell="'+key+'"]')?.focus({preventScroll:false})}
 function go(ref){const [a,b,...rest]=ref.trim().toUpperCase().split(':');if(rest.length||!C.coords(a)||(b&&!C.coords(b)))throw Error('Ange en cell eller ett område, till exempel B2 eller A2:C8.');
   locate(a);if(b)locate(b,true)}
 function nav(dr,dc,shift){const v=C.coords(end);locate(C.address(Math.max(1,Math.min(1048576,v.row+dr)),Math.max(1,Math.min(16384,v.col+dc))),shift,true)}
 function paste(text){const origin=C.coords(start),rows=text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n'),changes={};let n=0;
   for(const [i,row] of rows.entries())for(const [j,v] of row.split('\t').entries()){if(++n>50000||origin.row+i>1048576||origin.col+j>16384)throw Error('Inklistringen ryms inte i kalkylbladet.');
     const k=C.address(origin.row+i,origin.col+j);changes[k]=typeAt(k,v)}updateCells(changes)}
 function selectionText(){const r=bounds();C.enumerate(start,end);const calc=C.engine(model()),out=[];for(let i=r.r1;i<=r.r2;i++){const row=[];for(let j=r.c1;j<=r.c2;j++){const k=C.address(i,j);row.push(display(calc(sheet(),k),sheet().cells[k]))}out.push(row.join('\t'))}return out.join('\n')}
 function clear(){const patches={};for(const k of C.enumerate(start,end))patches[k]=typeAt(k,'');updateCells(patches)}
 function autosum(fn='SUM'){const r=bounds(),s=sheet();let a=start,b=end,target;
   if(start===end){const p=C.coords(start);let i=p.row-1;while(i>0&&raw(s.cells[C.address(i,p.col)])!=='')i--;a=C.address(i+1,p.col);b=C.address(p.row-1,p.col);target=start;if(i===p.row-1)throw Error('Markera värdena som ska summeras eller välj en tom cell under dem.')}
   else{if(r.r2===1048576)throw Error('Det finns ingen rad under markeringen.');target=C.address(r.r2+1,r.c1)}
   if(raw(s.cells[target])&&!confirm('Ersätt innehållet i '+target+' med summan?'))return;
   updateCells({[target]:typeAt(target,'='+fn+'('+a+':'+b+')')},false);locate(target)}
 function sort(direction){const r=bounds();C.enumerate(start,end);if(r.r1===r.r2)throw Error('Markera minst två datarader.');const s=sheet(),indexes=Array.from({length:r.r2-r.r1+1},(_,i)=>r.r1+i);
   if(C.enumerate(start,end).some(k=>s.cells[k]?.formula||s.cells[k]?.special))throw Error('Sortering stöds för områden med värden. Formler kan redigeras i formelfältet.');
   indexes.sort((a,b)=>direction*String(s.cells[C.address(a,r.c1)]?.value??'').localeCompare(String(s.cells[C.address(b,r.c1)]?.value??''),'sv',{numeric:true}));const changes={};
   indexes.forEach((from,i)=>{for(let j=r.c1;j<=r.c2;j++)changes[C.address(r.r1+i,j)]={...(s.cells[C.address(from,j)]||{value:null}),edited:true}});updateCells(changes)}
 function begin(td,initial,refreshRibbon){SheetCommands.writable();const k=td.dataset.cell;if(readOnly(sheet(),k)){notify('Cellen är skyddad eller ingår i ett sammanfogat område.');return}
   const original=sheet().cells[k]||{value:null};start=end=k;const f=node('input');inline=f;f.value=initial??raw(sheet().cells[k]);f.setAttribute('aria-label','Redigera '+k);td.replaceChildren(f);f.focus();if(initial==null)f.select();else edit(f.value);refreshRibbon();$('formulaValue').value=f.value;
   f.oninput=protect(()=>{edit(f.value);refreshRibbon();$('formulaValue').value=f.value});
   f.onkeydown=e=>{if(['Enter','Tab','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();inline=null;if(e.key==='Escape'){updateCells({[k]:original},false);locate(k,false,true)}else nav(e.key==='Enter'?(e.shiftKey?-1:1):0,e.key==='Tab'?(e.shiftKey?-1:1):0,false)}};
   f.onblur=()=>{if(inline===f){inline=null;paintValues()}}}
 function find(){
   let indexed=null,entries=[];
   function indexBook(book){
     const calc=C.engine(book);entries=[];
     for(const [i,s] of book.sheets.entries()){
       if(s.hidden)continue;
       const hiddenRows=new Set(s.hiddenRows||[]);
       for(const [key,cell] of Object.entries(s.cells)){
         const pos=C.coords(key);if(!pos||hiddenRows.has(pos.row))continue;
         const source=raw(cell),shown=display(calc(s,key),cell);
         entries.push({i,key,source,shown,label:s.name+' · '+key});
       }
     }
     indexed=book;
   }
   DesktopFind.open({
     kind:'xlsx',label:'Sök i arbetsboken',
     search:(text,flags)=>{
       if(indexed!==model())indexBook(model());
       const pattern=DesktopFind.pattern(text,flags);
       return entries.filter(cell=>{pattern.lastIndex=0;if(pattern.test(cell.source))return true;
         pattern.lastIndex=0;return cell.shown!==cell.source&&pattern.test(cell.shown);});
     },
     reveal:hit=>{
       index=hit.i;locate(hit.key);
       const cell=$('suiteGrid').querySelector('[data-cell="'+hit.key+'"]');
       if(cell){cell.classList.add('find-target');cell.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});}
     },
     finish:()=>desktopWorkFocus()
   },'find');
 }
 function fontDialog(){
   const f=style(sheet().cells[start]),family=Edit.opts(['Aptos','Arial','Calibri','Georgia','Verdana','Times New Roman']),size=node('input'),under=Edit.opts([['0','Ingen'],['1','Understruken']]);
   selectOption(family,f.font||'Aptos');size.type='number';size.min=5;size.max=200;size.required=true;size.value=f.size||11;under.value=f.underline?'1':'0';
   Edit.form('Teckensnitt för markeringen',[['Typsnitt',family],['Storlek i punkter',size],['Understrykning',under]],(font,pt,u)=>apply({font,size:+pt,underline:u==='1'}))
 }
 function charts(){
   const s=sheet(),b=model();section('Diagram');const list=node('div',undefined,'dlg-list');
   function storeCharts(charts){SheetCommands.writable();if(s.locked)throw Error('Bladet är skyddat.');commitSheet({...s,charts},'Ändrade diagram på '+s.name)}
   for(const [i,ch] of (s.charts||[]).entries())list.append(PapyraSuite.action(ch.title,()=>{section(ch.title);body.append(PapyraCharts.preview(b,s,ch));const input=Edit.textbox(ch.title);body.append(field('Diagramrubrik',input),controls(PapyraSuite.action('Spara rubrik',()=>{if(!input.value.trim())return;const next=s.charts.slice();next[i]={...ch,title:input.value.trim(),renamed:true};dialog.close();storeCharts(next)})))}));
   const range=Edit.textbox(start===end?'':start+':'+end),title=Edit.textbox('Diagram'),kind=Edit.opts(Object.entries(PapyraCharts.chartType));range.placeholder='A1:B5';
   body.append(list,field('Dataområde med rubriker',range),field('Diagramrubrik',title),field('Diagramtyp',kind),controls(PapyraSuite.action('Infoga diagram',()=>{
     const [a,z]=range.value.trim().toUpperCase().split(':'),r=C.area(a,z);if(!z||r.r2-r.r1<1||r.c2-r.c1<1||r.r2-r.r1>250||r.c2-r.c1>8)throw Error('Välj 2–9 kolumner och 2–251 rader. Första kolumnen innehåller kategorier och första raden rubriker.');
     if(s.locked)throw Error('Bladet är skyddat.');const ch={title:title.value.trim()||'Diagram',kind:kind.value,area:r,added:true};storeCharts([...(s.charts||[]),ch]);section(ch.title);body.append(PapyraCharts.preview(model(),sheet(),ch),controls(PapyraSuite.action('Klar',()=>dialog.close())));
   })));
 }
 function render(view,tools){
   if(!model().sheets[index]||model().sheets[index].hidden)reset();
   const s=sheet(),f=style(s.cells[start]);const {action,select,color}=PapyraSuite;
   const api={sheet,model,bounds,start:()=>start,end:()=>end,format:()=>style(sheet().cells[start]),raw,typeAt,updateCells,readOnly,apply,autosum,sort,charts,clear,go,paste,shiftCells,select:locate,selectionText,patch,find,fontDialog};
   const selection=()=>({start,end,kind,anchor});
   function set(first,last,axis=null,origin=null){start=first;end=last;kind=axis;anchor=origin;}
   api.mouse=SheetMouseTools.create({...api,style,display,commit:commitSheet,selectRect:r=>set(C.address(r.r1,r.c1),C.address(r.r2,r.c2)),
     insert:(axis,area,at,n,label)=>{const sheets=SheetShift.edit(model(),index,area,axis,true);sheets[index]=SheetGeometry.insert(sheets[index],axis,at,n);commitSheets(sheets,label);}});
   function refreshRibbon(){SheetRibbon.render(tools,api)}
   refreshRibbon();
   const formula=node('div',undefined,'formula-strip'),addr=node('input'),val=node('input');addr.id='cellAddress';addr.value=start===end?start:start+':'+end;PapyraSuite.updateStatus();addr.setAttribute('aria-label','Cell eller område');
   addr.onkeydown=protect(e=>{if(e.key==='Enter')go(addr.value)});val.id='formulaValue';val.value=raw(s.cells[start]);val.setAttribute('aria-label','Cellvärde eller formel');val.readOnly=SheetCommands.viewing||readOnly(s,start);
   let beforeEdit=sheet().cells[start]||{value:null};
   val.onfocus=()=>{beforeEdit=sheet().cells[start]||{value:null}};
   val.oninput=protect(()=>{edit(val.value);refreshRibbon()});
   function cancelFormula(){if(val.readOnly)return;if(raw(sheet().cells[start])!==raw(beforeEdit))updateCells({[start]:beforeEdit},false);locate(start,false,true)}
   const accept=()=>nav(1,0,false);val.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();nav(e.shiftKey?-1:1,0,false)}else if(e.key==='Escape'){e.preventDefault();cancelFormula()}};
   const cancel=action('Avbryt inmatning',cancelFormula,'x'),ok=action('Bekräfta inmatning',accept,'check');for(const b of [cancel,ok]){b.setAttribute('aria-label',b.textContent);b.title=b.textContent;b.lastChild.remove();b.onmousedown=e=>e.preventDefault()}
   const fx=action('Infoga funktion',()=>SheetCommands.create(api).formula());fx.setAttribute('aria-label','Infoga funktion');fx.title='Infoga funktion';fx.textContent='ƒx';fx.disabled=val.readOnly;formula.append(addr,cancel,ok,fx,val);view.append(formula);
   const scroll=node('div',undefined,'grid-scroll');scroll.id='suiteScroll';const table=node('table');table.id='suiteGrid';table.setAttribute('aria-label',s.name);table.classList.toggle('no-grid',s.gridlines===false);table.style.zoom=(s.zoom||100)/100;
   function showSelection(){
     addr.value=start===end?start:start+':'+end;PapyraSuite.updateStatus();OfficeStudio.selection(start,end);
     if(document.activeElement!==val)val.value=raw(sheet().cells[start]);
     val.readOnly=SheetCommands.viewing||readOnly(sheet(),start);fx.disabled=val.readOnly;
   }
   function finish(focus){
     showSelection();beforeEdit=sheet().cells[start]||{value:null};refreshRibbon();
     if(focus){table.querySelector('[data-cell="'+end+'"]')?.focus({preventScroll:true});if(SheetCommands.painting)protect(()=>SheetCommands.create(api).pasteBrush())();}
   }
   repaintSelection=SheetGrid.mount(table,scroll,{...api,paintCell,set,selection,showSelection,finish,begin:td=>{if(!inline)begin(td,null,refreshRibbon)},
     window:()=>({top,left}),moveWindow:(axis,i)=>{if(axis==='row')top=i;else left=i;}});
   table.onkeydown=protect(e=>{if(e.defaultPrevented||inline||e.ctrlKey||e.metaKey||e.altKey)return;const d={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Tab:[0,e.shiftKey?-1:1],PageDown:[32,0],PageUp:[-32,0]}[e.key];
     if(d){e.preventDefault();nav(...d,e.shiftKey&&e.key!=='Tab');return}if(SheetCommands.viewing)return;if(['Delete','Backspace'].includes(e.key)){e.preventDefault();clear();return}
     const td=e.target.closest('td');if(td&&(e.key==='F2'||e.key==='Enter'||e.key.length===1)){e.preventDefault();begin(td,e.key.length===1?e.key:null,refreshRibbon)}});
   table.oncut=protect(e=>{if(inline)return;SheetCommands.writable();e.preventDefault();e.clipboardData.setData('text/plain',selectionText());clear()});
   table.oncopy=e=>{if(inline)return;e.preventDefault();try{e.clipboardData.setData('text/plain',selectionText())}catch(err){notify(err.message)}};
   table.onpaste=protect(e=>{if(inline)return;e.preventDefault();paste(e.clipboardData.getData('text/plain'))});
   scroll.append(table);view.append(scroll);
   if(s.charts?.length){const dock=node('details',undefined,'chart-dock'),summary=node('summary','Diagram på bladet ('+s.charts.length+')');dock.append(summary);dock.ontoggle=()=>{dock.replaceChildren(summary);if(!dock.open)return;for(const ch of s.charts){const fig=node('figure');fig.append(node('figcaption',ch.title),PapyraCharts.preview(model(),sheet(),ch));dock.append(fig)}};view.append(dock)}
   const bar=node('div',undefined,'sheet-tabs');for(const [i,sh] of model().sheets.entries()){if(sh.hidden)continue;const b=action(sh.name,()=>{index=i;start=end='A1';kind=anchor=null;top=left=1;PapyraSuite.render()});b.setAttribute('aria-pressed',String(i===index));bar.append(b)}
   const addSheet=action('Lägg till blad',()=>{SheetCommands.writable();if(model().structureLocked)throw Error('Arbetsbokens struktur är skyddad.');const name=Edit.textbox('Blad '+(model().sheets.length+1));name.maxLength=31;
     Edit.form('Nytt kalkylblad',[['Bladnamn',name]],v=>{v=v.trim();if(!v||/[\\/:?*\[\]]/.test(v)||model().sheets.some(s=>s.name.toLowerCase()===v.toLowerCase()))throw Error('Välj ett unikt, giltigt bladnamn.');const b=model();index=b.sheets.length;start=end='A1';kind=anchor=null;top=left=1;PapyraSuite.commit({...b,sheets:[...b.sheets,{name:v,path:'xl/worksheets/papyra-'+uid()+'.xml',cells:{},added:true,merges:[],reserved:[]}]})},'Skapa')},'plus');addSheet.setAttribute('aria-label','Lägg till blad');addSheet.disabled=SheetCommands.viewing||model().structureLocked;bar.append(addSheet);bar.append(action('Föregående 32 rader',()=>nav(-32,0,false),'arrow-up'),action('Nästa 32 rader',()=>nav(32,0,false),'arrow-down'),action('Föregående 12 kolumner',()=>nav(0,-12,false),'chevron-left'),action('Nästa 12 kolumner',()=>nav(0,12,false),'chevron-right'));
   for(const b of [...bar.children].slice(-4)){b.title=b.textContent;b.setAttribute('aria-label',b.textContent);b.classList.add('grid-page')}
   view.append(bar);
   OfficeStudio.sheetPanel(api,bar,addSheet);
 }
 function printView(host){const s=sheet(),keys=Object.keys(s.cells).filter(k=>raw(s.cells[k])!==''||s.cells[k].fmt);
   for(const ink of s.ink||[])keys.push(ink.key);
   for(const merge of s.merges)keys.push(merge.split(':').at(-1));
   const calc=C.engine(model()),r=start!==end?bounds():{r1:1,c1:1,r2:Math.max(1,...keys.map(k=>C.coords(k).row)),c2:Math.max(1,...keys.map(k=>C.coords(k).col))};
   if((r.r2-r.r1+1)*(r.c2-r.c1+1)>80000){host.append(node('p','Markera ett mindre cellområde före utskrift.'));return}
   host.append(node('h2',s.name));const t=node('table'),hidden=new Set(s.hiddenRows||[]);
   for(let i=r.r1;i<=r.r2;i++){if(hidden.has(i))continue;const row=t.insertRow();
     for(let j=r.c1;j<=r.c2;j++){const k=C.address(i,j),merge=s.merges.find(ref=>SheetCommands.inRange(ref,k)),m=merge&&C.area(...merge.split(':'));
       if(m&&(i!==Math.max(r.r1,m.r1)||j!==Math.max(r.c1,m.c1)))continue;
       const td=row.insertCell();if(m){td.rowSpan=Math.min(m.r2,r.r2)-i+1;td.colSpan=Math.min(m.c2,r.c2)-j+1}paintCell(td,k,s,calc)
     }
   }host.append(t)
 }
 return {render,reset,find,printView,status:()=>[sheet().name,start===end?'Cell '+start:'Markering '+start+':'+end],orientation:()=>sheet().orientation};
})();
