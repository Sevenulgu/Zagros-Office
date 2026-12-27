'use strict';
const SheetUI=(()=>{
 const C=SheetCalc, model=()=>doc.layout.suite;
 let kind=null,anchor=null,repaintSelection=null;
 let index=0,start='A1',end='A1',top=1,left=1,inline=null;
 const sheet=()=>model().sheets[index],raw=c=>c?.formula?'='+c.formula:c?.value==null?'':String(c.value);
 function reset(){SheetCommands.reset();SheetRibbon.reset();index=Math.max(0,model().sheets.findIndex(s=>!s.hidden));start=end='A1';kind=anchor=null;top=left=1;inline=null}
 function bounds(){return C.area(start,end)}
 function readOnly(s,k){if(s.locked||(s.protectFormulas24&&s.cells[k]?.formula)||s.cells[k]?.special)return true;const p=C.coords(k);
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
 async function shiftCells(axis,insert){SheetCommands.writable();const label=(insert?'Infogade celler vid ':'Tog bort celler vid ')+start;
   if(!insert&&!await confirmModal('Ta bort celler?','Ta bort de markerade cellerna och flytta övriga celler?','Ta bort',true))return;
   commitSheets(SheetShift.edit(model(),index,bounds(),axis,insert),label);
 }
 function patch(props,label){SheetCommands.writable();commitSheet({...sheet(),...props},label)}
 function updateCells(patches,refresh=true,typing=false){SheetCommands.writable();const s=sheet();if(Object.keys(patches).some(k=>readOnly(s,k)))throw Error('Markeringen innehåller en skyddad cell, en sammanfogad cell eller en gruppformel.');
   const keys=Object.keys(patches);commitSheet({...s,cells:{...s.cells,...patches}},s.name+' · '+(keys.length===1?keys[0]:keys.length+' celler'),refresh,typing)}
 function typeAt(k,value){if(value.length>32767)throw Error('En cell kan innehålla högst 32 767 tecken.');const old=sheet().cells[k]||{};return {...C.input(value),style:old.style||0,fmt:old.fmt}}
 function edit(value){const val=typeAt(start,value);updateCells({[start]:val},false,true);paintValues();const dock=document.querySelector('.chart-dock[open]');if(dock)dock.ontoggle();
   const vr=sheet().validations?.[start];if(vr?.type==='range'&&typeof val.value==='number'&&Number.isFinite(val.value)&&(val.value<vr.min||val.value>vr.max))notify('Obs: tillåtet intervall för '+start+' är '+vr.min+'–'+vr.max+'.')}
 function style(c){return {...(model().styles[c?.style||0]||{}),...c?.fmt}}
 function apply(fmt){SheetCommands.writable();const changes={};for(const k of C.enumerate(start,end)){const c=sheet().cells[k]||{};changes[k]={...c,fmt:{...c.fmt,...fmt}}}updateCells(changes);SheetCommands.capture(fmt)}
 function display(res,c){if(res.error&&res.value==null)return res.error;const v=res.value;if(v==null)return '';if(typeof v==='boolean')return v?'SANT':'FALSKT';
   if(typeof v==='number'){const st=style(c);if(st.code){const info=SheetFeatures.numberInfo(st);if(st.code===SheetFeatures.numberCode(info.kind,info.places))return v.toLocaleString('sv-SE',{style:['currency','eur','usd'].includes(info.kind)?'currency':info.kind==='percent'?'percent':'decimal',currency:({usd:'USD',eur:'EUR'})[info.kind]||'SEK',minimumFractionDigits:info.places,maximumFractionDigits:info.places})}
     if([9,10].includes(st.num))return v.toLocaleString('sv-SE',{style:'percent',maximumFractionDigits:st.num===10?2:0});
     if(st.num===2)return v.toLocaleString('sv-SE',{minimumFractionDigits:2,maximumFractionDigits:2});
     if([14,15,16,17,22].includes(st.num)){const d=new Date(Date.UTC(model().date1904?1904:1899,model().date1904?0:11,model().date1904?1:30)+v*86400000);if(Number.isFinite(d.getTime()))return d.toISOString().slice(0,10)}
     return v.toLocaleString('sv-SE',{useGrouping:false,maximumFractionDigits:10})}return String(v)}
 function hexRgba(hex,alpha){
   const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex||'');
   return m?'rgba('+parseInt(m[1],16)+','+parseInt(m[2],16)+','+parseInt(m[3],16)+','+alpha+')':'rgba(48,185,106,'+alpha+')';
 }
 function ruleStats(s,rule,calc){
   if(!calc._ruleStats)calc._ruleStats=new Map();
   const key=rule.op+'|'+rule.ref;
   if(calc._ruleStats.has(key))return calc._ruleStats.get(key);
   const keys=C.enumerate(...rule.ref.split(':')).slice(0,2500);
   const nums=[],counts=new Map();
   for(const ck of keys){
     const v=calc(s,ck).value;
     if(typeof v==='number'&&Number.isFinite(v))nums.push(v);
     if(v!=null&&v!==''){const str=String(v).toLocaleLowerCase('sv');counts.set(str,(counts.get(str)||0)+1)}
   }
   const info={min:nums.length?Math.min(...nums):0,max:nums.length?Math.max(...nums):0,counts};
   calc._ruleStats.set(key,info);return info;
 }
 function sparklineSvg(s,sp,calc){
   const parts=sp.ref.split(':');if(parts.length!==2)return null;
   const vals=C.enumerate(parts[0],parts[1]).slice(0,120).map(ck=>calc(s,ck).value).filter(v=>typeof v==='number'&&Number.isFinite(v));
   if(!vals.length)return null;
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
   svg.setAttribute('class','cell-sparkline');svg.setAttribute('viewBox','0 0 100 22');svg.setAttribute('preserveAspectRatio','none');
   const min=Math.min(...vals),max=Math.max(...vals),span=max-min||1,col=sp.color||'#1e8e4e';
   if(sp.kind==='bar'){
     const bw=100/vals.length,base=min<0&&max>0?20-(0-min)/span*18:20;
     vals.forEach((v,i)=>{
       const h=Math.max(2,Math.abs(v-(min<0&&max>0?0:min))/span*18);
       const y=v>=0?base-h:base;
       const rect=document.createElementNS(ns,'rect');
       rect.setAttribute('x',(i*bw+bw*0.14).toFixed(2));rect.setAttribute('y',Math.max(1,y).toFixed(2));
       rect.setAttribute('width',Math.max(1.5,bw*0.72).toFixed(2));rect.setAttribute('height',Math.min(20,h).toFixed(2));
       rect.setAttribute('rx','1');rect.setAttribute('fill',col);svg.append(rect);
     });
   }else{
     const pts=vals.map((v,i)=>[(vals.length===1?50:2+i*96/(vals.length-1)),20-(v-min)/span*17]);
     const area=document.createElementNS(ns,'polygon');
     area.setAttribute('points',pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+' '+pts.at(-1)[0].toFixed(1)+',21 '+pts[0][0].toFixed(1)+',21');
     area.setAttribute('fill',hexRgba(col,0.18));svg.append(area);
     const poly=document.createElementNS(ns,'polyline');
     poly.setAttribute('fill','none');poly.setAttribute('stroke',col);poly.setAttribute('stroke-width','1.8');poly.setAttribute('stroke-linecap','round');poly.setAttribute('stroke-linejoin','round');
     poly.setAttribute('points',pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' '));svg.append(poly);
     const dot=document.createElementNS(ns,'circle');
     dot.setAttribute('cx',pts.at(-1)[0].toFixed(1));dot.setAttribute('cy',pts.at(-1)[1].toFixed(1));dot.setAttribute('r','2.1');dot.setAttribute('fill',col);svg.append(dot);
   }
   return svg;
 }
 function paintValues(){const s=sheet(),calc=C.engine(model());
   for(const td of document.querySelectorAll('#suiteGrid td[data-cell]'))if(!inline||!td.contains(inline))paintCell(td,td.dataset.cell,s,calc);
   repaintSelection?.();
 }
 function paintCell(td,k,s,calc){const c=s.cells[k],val=calc(s,k),showF=!!(window.Zagros2512?.showFormulas&&c?.formula);const text=node('span',showF?('='+c.formula):display(val,c),'sheet-cell-text');td.replaceChildren(text);td.classList.toggle('showing-formula2512',showF);td.title=val.error&&val.value!=null?'Senast beräknat värde från filen':raw(c);
    const f=style(c),table=s.tables?.find(t=>SheetCommands.inRange(t.ref,k));
    let ruleBg='',barImg='';
    for(const r of s.rules||[]){
      if(!SheetCommands.inRange(r.ref,k))continue;
      if(r.op==='databar'&&typeof val.value==='number'&&Number.isFinite(val.value)){
        const st=ruleStats(s,r,calc),base=Math.min(0,st.min),span=Math.max(1e-9,st.max-base);
        const pct=Math.max(4,Math.min(100,((val.value-base)/span)*100));
        barImg='linear-gradient(90deg,'+hexRgba(r.color,0.34)+' '+pct.toFixed(1)+'%,transparent '+pct.toFixed(1)+'%)';
      }else if(r.op==='colorscale'&&typeof val.value==='number'&&Number.isFinite(val.value)){
        const st=ruleStats(s,r,calc),ratio=st.max>st.min?Math.max(0,Math.min(1,(val.value-st.min)/(st.max-st.min))):1;
        ruleBg=hexRgba(r.color,(0.10+ratio*0.42).toFixed(2));
      }else if(r.op==='contains'&&r.text&&String(val.value??'').toLocaleLowerCase('sv').includes(String(r.text).toLocaleLowerCase('sv'))){ruleBg=r.color}
      else if(r.op==='duplicates'&&val.value!=null&&val.value!==''&&(ruleStats(s,r,calc).counts.get(String(val.value).toLocaleLowerCase('sv'))||0)>1){ruleBg=r.color}
      else if(r.op==='between'&&typeof val.value==='number'&&val.value>=Math.min(r.value,r.value2)&&val.value<=Math.max(r.value,r.value2)){ruleBg=r.color}
      else if(typeof val.value==='number'&&(r.op==='lessThan'?val.value<r.value:r.op==='greaterThan'?val.value>r.value:r.op==='equal'?val.value===r.value:false)){ruleBg=r.color}
    }
    if(table){const pos=C.coords(k),header=C.coords(table.ref.split(':')[0]).row,colors=table.color==='TableStyleMedium2'?['#345a82','#e1eff9']:table.color==='TableStyleMedium9'?['#846022','#fbefcf']:['#25635b','#e4f2eb'];td.style.setProperty('--table-fill',pos.row===header?colors[0]:(pos.row-header)%2?colors[1]:'white');td.classList.toggle('table-heading',pos.row===header)}else{td.style.removeProperty('--table-fill');td.classList.remove('table-heading')}
    td.classList.toggle('sheet-noted',!!s.comments?.[k]);if(s.comments?.[k])td.title+=' · '+s.comments[k].text;
    td.classList.toggle('has-databar',!!barImg);td.style.backgroundImage=barImg;
    for(const edge of ['Left','Right','Top','Bottom'])td.style['border'+edge]=(f.border||'').split(' ').includes(edge.toLowerCase())?'1px solid #526c6b':'';
    td.style.whiteSpace=f.wrap?'pre-wrap':'';td.style.overflowWrap=f.wrap?'anywhere':'';Object.assign(td.style,{fontFamily:f.font||'',fontSize:f.size?f.size+'pt':'',textDecoration:f.underline?'underline':'',fontWeight:f.bold?'700':'',fontStyle:f.italic?'italic':'',color:f.color||'',backgroundColor:ruleBg||f.fill||'',textAlign:f.align&&f.align!=='general'?f.align:((typeof val.value==='number')?'right':'left')});
    const sp=s.sparklines?.[k];
    if(sp){const svg=sparklineSvg(s,sp,calc);if(svg){if(!text.textContent)td.replaceChildren(svg);else td.append(svg);td.title=(td.title?td.title+' · ':'')+'Minidiagram ('+sp.ref+')'}}
    const vr=s.validations?.[k];
    td.classList.toggle('has-validation',!!(vr?.type==='list'&&td.closest('#suiteGrid')));
    td.style.boxShadow='';
    if(vr?.type==='range'&&typeof val.value==='number'&&Number.isFinite(val.value)&&(val.value<vr.min||val.value>vr.max)){
      td.style.boxShadow='inset 0 0 0 1.5px #e53935';td.title+=' · Utanför tillåtet intervall ('+vr.min+'–'+vr.max+')';
    }else if(vr?.type==='list'&&td.closest('#suiteGrid')&&!SheetCommands.viewing&&!s.locked){
      const dd=node('button','▾','cell-val-btn');dd.type='button';dd.tabIndex=-1;dd.title='Välj från lista';dd.setAttribute('aria-label','Välj från lista i '+k);
      dd.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
      dd.onclick=e=>{
        e.preventDefault();e.stopPropagation();
        const rect=dd.getBoundingClientRect();
        const cmds=vr.items.map(optVal=>({label:optVal,icon:String(val.value??'')===optVal?'check':undefined}));
        RibbonBridge.slideMenu(dd,rect.left,rect.bottom+2,cmds,idx=>{if(vr.items[idx]!==undefined)updateCells({[k]:typeAt(k,vr.items[idx])})});
      };
      td.append(dd);
    }
    for(const ink of s.ink||[])if(ink.key===k){const img=new Image();img.src=ink.src;img.alt='Handskrift vid '+k;img.className='sheet-cell-ink';td.append(img)}
   }
 function locate(key,extend=false,focus=false){const c=C.coords(key);if(!c)return;const s=$('suiteScroll'),pos=s?[s.scrollLeft,s.scrollTop]:[0,0];
    kind=anchor=null;if(!extend)start=key;end=key;const oldTop=top,oldLeft=left;if(c.row<top||c.row>=top+32)top=Math.max(1,c.row-3);if(c.col<left||c.col>=left+12)left=Math.max(1,c.col-2);
    PapyraSuite.render();if(oldTop===top&&oldLeft===left)$('suiteScroll').scrollTo(...pos);if(focus)document.querySelector('#suiteGrid [data-cell="'+key+'"]')?.focus({preventScroll:false})}
 function go(ref){const [a,b,...rest]=ref.trim().toUpperCase().split(':');if(rest.length||!C.coords(a)||(b&&!C.coords(b)))throw Error('Ange en cell eller ett område, till exempel B2 eller A2:C8.');
   locate(a);if(b)locate(b,true)}
 // Jump across the current data block, or across a gap to the next value.
 function jumpEdge(key,extend){
   const pos=C.coords(end),s=sheet(),vertical=['ArrowUp','ArrowDown'].includes(key);
   const step=['ArrowUp','ArrowLeft'].includes(key)?-1:1;
   const axis=vertical?'row':'col',other=vertical?'col':'row',limit=vertical?1048576:16384;
   const address=i=>vertical?C.address(i,pos.col):C.address(pos.row,i);
   const data=k=>s.cells[k]?.formula || (s.cells[k]?.value!=null&&s.cells[k].value!=='');
   let i=pos[axis],next=step===1?limit:1;
   if(i===next)return;
   if(data(address(i))&&data(address(i+step))){
     while(i!==next && data(address(i+step)))i+=step;
     next=i;
   }else{
     for(const k of Object.keys(s.cells)){
       const p=C.coords(k);
       if(p && p[other]===pos[other] && (p[axis]-i)*step>0 && (p[axis]-next)*step<0 && data(k))next=p[axis];
     }
   }
   locate(address(next),extend,true);
 }
 function lockReference(event) {
   const input=event.target;
   if(event.key!=='F4' || input.readOnly || !input.value.startsWith('='))return;
   const ref=/"(?:[^"]|"")*"|'(?:[^']|'')*'|\[[^\]]*\]|(?<![\p{L}\d_.$])(\$?)([A-Z]{1,3})(\$?)([1-9]\d*)(?![\p{L}\d_.!]|\s*\()/giu;
   for(const m of input.value.matchAll(ref)){
     const offset=m.index, until=offset+m[0].length;
     if(!m[2]||!C.coords(m[0])||input.selectionStart<offset||input.selectionEnd>until)continue;
     event.preventDefault();event.stopPropagation();
     // A1 → $A$1 → A$1 → $A1 → A1
     const next=(m[1]?'':'$')+m[2]+(m[1]===m[3]?'$':'')+m[4];
     input.setRangeText(next,offset,until,'end');
     input.dispatchEvent(new Event('input',{bubbles:true}));
     break;
   }
 }
 function nav(dr,dc,shift){const v=C.coords(end);locate(C.address(Math.max(1,Math.min(1048576,v.row+dr)),Math.max(1,Math.min(16384,v.col+dc))),shift,true)}
 function paste(text){const origin=C.coords(start),rows=text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n'),changes={};let n=0;
   for(const [i,row] of rows.entries())for(const [j,v] of row.split('\t').entries()){if(++n>50000||origin.row+i>1048576||origin.col+j>16384)throw Error('Inklistringen ryms inte i kalkylbladet.');
     const k=C.address(origin.row+i,origin.col+j);changes[k]=typeAt(k,v)}updateCells(changes)}
 function selectionText(){const r=bounds();C.enumerate(start,end);const calc=C.engine(model()),out=[];for(let i=r.r1;i<=r.r2;i++){const row=[];for(let j=r.c1;j<=r.c2;j++){const k=C.address(i,j);row.push(display(calc(sheet(),k),sheet().cells[k]))}out.push(row.join('\t'))}return out.join('\n')}
 function clear(){const patches={};for(const k of C.enumerate(start,end))patches[k]=typeAt(k,'');updateCells(patches)}
 async function autosum(fn='SUM'){const r=bounds(),s=sheet();let a=start,b=end,target;
   if(start===end){const p=C.coords(start);let i=p.row-1;while(i>0&&raw(s.cells[C.address(i,p.col)])!=='')i--;a=C.address(i+1,p.col);b=C.address(p.row-1,p.col);target=start;if(i===p.row-1)throw Error('Markera värdena som ska summeras eller välj en tom cell under dem.')}
   else{if(r.r2===1048576)throw Error('Det finns ingen rad under markeringen.');target=C.address(r.r2+1,r.c1)}
   if(raw(s.cells[target])&&!await confirmModal('Ersätt cellinnehåll?','Ersätt innehållet i '+target+' med beräkningen?','Ersätt'))return;
   updateCells({[target]:typeAt(target,'='+fn+'('+a+':'+b+')')},false);locate(target)}
 function rewriteFormulaRow(formula,fromRow,toRow){
   return formula.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'|\b(\$?[A-Z]{1,3})(\$?)(\d+)\b/g,(m,col,abs,row)=>{
     if(!col||abs==='$')return m;
     const n=Number(row);
     if(n===fromRow)return col+toRow;
     return m;
   });
 }
 function sort(direction){const r=bounds();C.enumerate(start,end);if(r.r1===r.r2)throw Error('Markera minst två datarader.');const s=sheet(),calc=C.engine(model()),indexes=Array.from({length:r.r2-r.r1+1},(_,i)=>r.r1+i);
   for(const k of C.enumerate(start,end)){
     const cell=s.cells[k];if(!cell)continue;
     if(cell.special)throw Error('Sortering stöds inte för gruppformler.');
     if(cell.formula){
       const rowNum=C.coords(k).row,refs=cell.formula.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g,'').match(/\b\$?[A-Z]{1,3}(\$?)(\d+)\b/g)||[];
       const crossRow=refs.some(ref=>{const m=/\$?[A-Z]{1,3}(\$?)(\d+)/.exec(ref);return m&&m[1]!=='$'&&Number(m[2])!==rowNum});
       if(crossRow)throw Error('Sortering stöds för värden och radinterna formler. Formler som pekar på andra rader i området kan inte sorteras automatiskt.');
     }
   }
   indexes.sort((a,b)=>{
     const va=calc(s,C.address(a,r.c1)).value??'',vb=calc(s,C.address(b,r.c1)).value??'';
     if(typeof va==='number'&&typeof vb==='number')return direction*(va-vb);
     return direction*String(va).localeCompare(String(vb),'sv',{numeric:true});
   });
   const changes={};
   indexes.forEach((from,i)=>{
     const targetRow=r.r1+i;
     for(let j=r.c1;j<=r.c2;j++){
       const src=s.cells[C.address(from,j)]||{value:null};
       const next={...src,edited:true};
       if(next.formula&&from!==targetRow)next.formula=rewriteFormulaRow(next.formula,from,targetRow);
       changes[C.address(targetRow,j)]=next;
     }
   });
   updateCells(changes);
 }
 function begin(td,initial,refreshRibbon){SheetCommands.writable();const k=td.dataset.cell;if(readOnly(sheet(),k)){notify('Cellen är skyddad eller ingår i ett sammanfogat område.');return}
   const original=sheet().cells[k]||{value:null};start=end=k;const f=node('input');inline=f;f.value=initial??raw(sheet().cells[k]);f.setAttribute('aria-label','Redigera '+k);td.replaceChildren(f);f.focus();if(initial==null)f.select();else edit(f.value);refreshRibbon();$('formulaValue').value=f.value;
   f.oninput=protect(()=>{edit(f.value);refreshRibbon();$('formulaValue').value=f.value});
   f.addEventListener('keydown',lockReference);
   f.onkeydown=e=>{if(['Enter','Tab','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();inline=null;if(e.key==='Escape'){updateCells({[k]:original},false);locate(k,false,true)}else nav(e.key==='Enter'?(e.shiftKey?-1:1):0,e.key==='Tab'?(e.shiftKey?-1:1):0,false)}};
   f.onblur=()=>{if(inline===f){inline=null;paintValues()}}}
 function find(mode='find'){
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
   let lastQuery='',lastFlags={};
   DesktopFind.open({
     kind:'xlsx',label:'Sök i arbetsboken',
     search:(text,flags)=>{
       lastQuery=text;lastFlags=flags;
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
     replace:(hitsList,value)=>{
       SheetCommands.writable();
       const pattern=DesktopFind.pattern(lastQuery,lastFlags),book=model(),sheets=book.sheets.map(sh=>({...sh,cells:{...sh.cells}}));
       let count=0;
       for(const hit of hitsList){
         const sh=sheets[hit.i];if(!sh||readOnly(sh,hit.key))continue;
         const src=raw(sh.cells[hit.key]),next=src.replace(pattern,value);
         if(next!==src){const old=sh.cells[hit.key]||{};sh.cells[hit.key]={...C.input(next),style:old.style||0,fmt:old.fmt};count++}
       }
       if(count){indexed=null;commitSheets(sheets,'Ersatte '+count+' celler');}
     },
     finish:()=>desktopWorkFocus()
   },mode==='replace'?'replace':'find');
 }
 function fontDialog(){
   const f=style(sheet().cells[start]),family=Edit.opts(['Aptos','Arial','Calibri','Georgia','Verdana','Times New Roman']),size=node('input'),under=Edit.opts([['0','Ingen'],['1','Understruken']]);
   selectOption(family,f.font||'Aptos');size.type='number';size.min=5;size.max=200;size.required=true;size.value=f.size||11;under.value=f.underline?'1':'0';
   Edit.form('Teckensnitt för markeringen',[['Typsnitt',family],['Storlek i punkter',size],['Understrykning',under]],(font,pt,u)=>apply({font,size:+pt,underline:u==='1'}))
 }
 function charts(){
   const s=sheet(),b=model();section('Diagram');const list=node('div',undefined,'dlg-list');
   function storeCharts(charts,deletedCharts=s.deletedCharts){SheetCommands.writable();if(s.locked)throw Error('Bladet är skyddat.');commitSheet({...s,charts,deletedCharts},'Ändrade diagram på '+s.name)}
   for(const [i,ch] of (s.charts||[]).entries())list.append(PapyraSuite.action(ch.title+' · '+(PapyraCharts.chartType[ch.kind]||ch.kind),()=>{
     section(ch.title);body.append(PapyraCharts.preview(b,s,ch));
     const input=Edit.textbox(ch.title),kind=Edit.opts(Object.entries(PapyraCharts.chartType));kind.value=PapyraCharts.chartType[ch.kind]?ch.kind:'bar';
     const curRange=ch.area?C.address(ch.area.r1,ch.area.c1)+':'+C.address(ch.area.r2,ch.area.c2):'';
     const rangeInput=Edit.textbox(curRange);rangeInput.placeholder='A1:B5';
     body.append(field('Diagramrubrik',input),field('Diagramtyp',kind),...(curRange?[field('Dataområde',rangeInput)]:[]),controls(
       PapyraSuite.action('Ladda ner SVG',()=>PapyraCharts.downloadSvg(b,s,ch),'download'),
       button('Ta bort diagram',protect(async()=>{
         if(!await confirmModal('Ta bort diagram?','Ta bort diagrammet ”'+ch.title+'”?','Ta bort',true))return;
         const next=s.charts.filter((_,idx)=>idx!==i);
         const dead=ch.path?[...(s.deletedCharts||[]),ch.path]:s.deletedCharts;
         storeCharts(next,dead);notify('Diagrammet har tagits bort.');
       }),'destructive','trash-2'),
       button('Spara ändringar',protect(()=>{
         if(!input.value.trim())return;
         let area=ch.area;
         if(curRange&&rangeInput.value.trim()){
           const [a,z]=rangeInput.value.trim().toUpperCase().split(':'),r=C.area(a,z);
           if(!z||r.r2-r.r1<1||r.c2-r.c1<1||r.r2-r.r1>250||r.c2-r.c1>8)throw Error('Välj 2–9 kolumner och 2–251 rader.');
           area=r;
         }
         const next=s.charts.slice();next[i]={...ch,title:input.value.trim(),kind:kind.value,area,renamed:true,edited:true};dialog.close();storeCharts(next);
       }),'primary')
     ));
   }));
   const range=Edit.textbox(start===end?'':start+':'+end),title=Edit.textbox('Diagram'),kind=Edit.opts(Object.entries(PapyraCharts.chartType));range.placeholder='A1:B5';
   body.append(list,field('Dataområde med rubriker',range),field('Diagramrubrik',title),field('Diagramtyp',kind),controls(PapyraSuite.action('Infoga diagram',()=>{
     const [a,z]=range.value.trim().toUpperCase().split(':'),r=C.area(a,z);if(!z||r.r2-r.r1<1||r.c2-r.c1<1||r.r2-r.r1>250||r.c2-r.c1>8)throw Error('Välj 2–9 kolumner och 2–251 rader. Första kolumnen innehåller kategorier och första raden rubriker.');
     if(s.locked)throw Error('Bladet är skyddat.');const ch={title:title.value.trim()||'Diagram',kind:kind.value,area:r,added:true};storeCharts([...(s.charts||[]),ch]);section(ch.title);body.append(PapyraCharts.preview(model(),sheet(),ch),controls(PapyraSuite.action('Klar',()=>dialog.close())));
   })));
 }
 function rewriteSheetRefs(book,oldName,newName){
   const esc=oldName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),safe=/^[A-Za-zÅÄÖåäö_][\wÅÄÖåäö]*$/.test(newName)?newName:"'"+newName.replaceAll("'","''")+"'";
   const rx=new RegExp("(?:'"+esc.replaceAll("'","''")+"'|\\b"+esc+")!",'gi');
   return book.sheets.map(sh=>{
     let touched=false;const cells={...sh.cells};
     for(const [k,c] of Object.entries(cells)){
       if(c.formula&&rx.test(c.formula)){rx.lastIndex=0;cells[k]={...c,formula:c.formula.replace(rx,safe+'!'),edited:true};touched=true}
     }
     return touched?{...sh,cells}:sh;
   });
 }
 function renameSheet(i){
   SheetCommands.writable();const b=model(),target=b.sheets[i];if(!target||b.structureLocked)throw Error('Arbetsbokens struktur är skyddad.');
   const name=Edit.textbox(target.name);name.maxLength=31;
   Edit.form('Byt namn på blad',[['Bladnamn',name]],v=>{
     v=v.trim();if(!v||/[\\/:?*\[\]]/.test(v)||b.sheets.some((sh,idx)=>idx!==i&&sh.name.toLowerCase()===v.toLowerCase()))throw Error('Välj ett unikt, giltigt bladnamn.');
     if(v===target.name)return;
     const updated=rewriteSheetRefs(b,target.name,v);updated[i]={...updated[i],name:v};
     commitSheets(updated,'Bytte namn på '+target.name+' till '+v);
   },'Byt namn');
 }
 function duplicateSheet(i){
   SheetCommands.writable();const b=model(),src=b.sheets[i];if(!src||b.structureLocked)throw Error('Arbetsbokens struktur är skyddad.');
   let base=src.name.slice(0,22)+' (kopia)',n=2;
   while(b.sheets.some(sh=>sh.name.toLowerCase()===base.toLowerCase()))base=src.name.slice(0,20)+' ('+(n++)+')';
   const copy=structuredClone(src);
   copy.name=base;copy.path='xl/worksheets/papyra-'+uid()+'.xml';copy.added=true;delete copy.id;
   for(const c of Object.values(copy.cells))c.edited=true;
   const sheets=b.sheets.slice();sheets.splice(i+1,0,copy);index=i+1;
   commitSheets(sheets,'Duplicerade '+src.name);
 }
 function moveSheet(i,dir){
   SheetCommands.writable();const b=model(),next=i+dir;if(b.structureLocked||next<0||next>=b.sheets.length)return;
   const sheets=b.sheets.slice();[sheets[i],sheets[next]]=[sheets[next],sheets[i]];index=next;
   PapyraSuite.commit({...b,sheets,sheetsReordered:true});
 }
 async function deleteSheet(i){
   SheetCommands.writable();const b=model(),visible=b.sheets.filter(sh=>!sh.hidden);
   if(b.structureLocked)throw Error('Arbetsbokens struktur är skyddad.');
   if(visible.length<=1)throw Error('Arbetsboken måste innehålla minst ett synligt blad.');
   const target=b.sheets[i];
   if(!await confirmModal('Ta bort blad?','Ta bort kalkylbladet ”'+target.name+'” och allt innehåll i det?','Ta bort',true))return;
   const sheets=b.sheets.filter((_,idx)=>idx!==i);
   index=Math.max(0,Math.min(index,sheets.length-1));start=end='A1';top=left=1;
   commitSheets(sheets,'Tog bort bladet '+target.name);
 }
 let suggestBox=null;
 function hideSuggest(){suggestBox?.remove();suggestBox=null}
 function formulaCatalog(){
   const base=[
     ['SUMMA','SUMMA(område)','Summerar tal i ett cellområde'],
     ['SUMMA.OM','SUMMA.OM(område; villkor; [summaområde])','Summerar celler som uppfyller ett villkor'],
     ['SUMMA.OMF','SUMMA.OMF(summa; område1; villkor1; …)','Summerar celler som uppfyller flera villkor'],
     ['MEDEL','MEDEL(område)','Beräknar medelvärdet av tal'],
     ['MEDEL.OM','MEDEL.OM(område; villkor; [medelområde])','Beräknar medelvärde efter ett villkor'],
     ['ANTAL','ANTAL(område)','Räknar celler som innehåller tal'],
     ['ANTALV','ANTALV(område)','Räknar alla ifyllda celler'],
     ['ANTAL.OM','ANTAL.OM(område; villkor)','Räknar celler som matchar ett villkor'],
     ['ANTAL.OMF','ANTAL.OMF(område1; villkor1; …)','Räknar celler som matchar flera villkor'],
     ['OM','OM(villkor; sant; falskt)','Returnerar olika värden beroende på villkor'],
     ['OMFEL','OMFEL(värde; reservvärde)','Fångar formelfel och visar ett reservvärde'],
     ['LETARAD','LETARAD(sök; tabell; kolumn; [ungefärlig])','Slår upp ett värde i tabellens första kolumn'],
     ['XLETAUPP','XLETAUPP(sök; sökvektor; returvektor; [saknas])','Modern uppslagning i rad eller kolumn'],
     ['INDEX','INDEX(område; rad; [kolumn])','Returnerar värdet på angiven rad och kolumn'],
     ['PASSA','PASSA(sök; område; [matchtyp])','Returnerar positionen för ett värde i ett område'],
     ['UNIK','UNIK(område)','Extraherar unika värden ur ett cellområde'],
     ['SAMMANFOGA','SAMMANFOGA(avgränsare; hoppaTomma; område)','Slår ihop textvärden med avgränsare'],
     ['CONCAT','CONCAT(värde1; värde2; …)','Slår ihop text eller cellområden utan avgränsare'],
     ['VÄXLA','VÄXLA(uttryck; val1; res1; …; [standard])','Matchar ett uttryck mot flera alternativ'],
     ['PRODUKTSUMMA','PRODUKTSUMMA(matris1; matris2)','Multiplicerar och summerar motsvarande celler'],
     ['RANG','RANG(tal; område; [ordning])','Beräknar placering i ett talområde'],
     ['AVRUNDA','AVRUNDA(tal; decimaler)','Avrundar ett tal till angivet antal decimaler'],
     ['VÄNSTER','VÄNSTER(text; [antal])','Hämtar tecken från början av text'],
     ['HÖGER','HÖGER(text; [antal])','Hämtar tecken från slutet av text'],
     ['EXTEXT','EXTEXT(text; start; antal)','Hämtar en delsträng ur text'],
     ['LÄNGD','LÄNGD(text)','Returnerar antal tecken i text'],
     ['VERSALER','VERSALER(text)','Gör om text till stora bokstäver'],
     ['GEMENER','GEMENER(text)','Gör om text till små bokstäver'],
     ['RENSA','RENSA(text)','Tar bort onödiga blanksteg'],
     ['IDAG','IDAG()','Returnerar dagens datum som serienummer'],
     ['NU','NU()','Returnerar aktuellt datum och klockslag'],
     ['MIN','MIN(område)','Returnerar minsta talet'],
     ['MAX','MAX(område)','Returnerar största talet'],
     ['MEDIAN','MEDIAN(område)','Returnerar medianen av talen'],
     ['ABS','ABS(tal)','Returnerar absolutbeloppet'],
     ['VLOOKUP','VLOOKUP(lookup, table, col_index, [approx])','Vertical lookup in first column of table'],
     ['MATCH','MATCH(lookup, range, [match_type])','Returns relative position of a value'],
     ['XLOOKUP','XLOOKUP(lookup, lookup_range, return_range, [not_found])','Modern lookup function'],
     ['SUMIF','SUMIF(range, criteria, [sum_range])','Sums cells matching a condition'],
     ['COUNTIF','COUNTIF(range, criteria)','Counts cells matching a condition'],
     ['AVERAGEIF','AVERAGEIF(range, criteria, [avg_range])','Averages cells matching a condition'],
     ['IFERROR','IFERROR(value, fallback)','Returns fallback when a formula errors'],
     ['TEXTJOIN','TEXTJOIN(delimiter, ignore_empty, range)','Joins values with a delimiter'],
     ['UNIQUE','UNIQUE(range)','Returns unique values from a range'],
     ['SWITCH','SWITCH(expr, val1, res1, ..., [default])','Matches an expression against cases'],
     ['TODAY','TODAY()','Current date as Excel serial number'],
     ['NOW','NOW()','Current date and time as Excel serial number'],
     ['DATEDIF','DATEDIF(start, end, "D"|"M"|"Y")','Beräknar skillnad mellan två datum'],
     ['SUM','SUM(range)','Summerar tal (engelskt funktionsnamn)'],
     ['AVERAGE','AVERAGE(range)','Beräknar medelvärde (engelskt funktionsnamn)'],
     ['IF','IF(cond, true, false)','Villkorsuttryck (engelskt funktionsnamn)']
   ];
   const extra=[...(typeof OfficeFormulas!=='undefined'?OfficeFormulas.entries:[]),...(typeof Formulas14!=='undefined'?Formulas14.entries:[])]
     .map(e=>[e.name,e.name+'('+(e.sample||'')+')',e.label]);
   const seen=new Set(),out=[];
   for(const item of [...base,...extra]){if(!seen.has(item[0])){seen.add(item[0]);out.push(item)}}
   return out;
 }
 function attachAutocomplete(val){
   const catalog=formulaCatalog();let activeIdx=0,matches=[];
   function acceptItem(entry){
     const [name,,,isNamed]=entry;
     const pos=val.selectionStart??val.value.length,before=val.value.slice(0,pos),after=val.value.slice(pos);
     const replaced=before.replace(/[A-Za-zÅÄÖåäö_][\wÅÄÖåäö.]*$/,name+(isNamed?'':'('));
     val.value=replaced+after;val.setSelectionRange(replaced.length,replaced.length);
     hideSuggest();val.dispatchEvent(new Event('input',{bubbles:true}));val.focus();
   }
   function update(){
     hideSuggest();
     const pos=val.selectionStart??val.value.length,before=val.value.slice(0,pos);
     if(!before.startsWith('='))return;
     const m=/([A-Za-zÅÄÖåäö_][\wÅÄÖåäö.]*)$/.exec(before);
     if(!m||m[1].length<1)return;
     const q=m[1].toUpperCase();
     const named=Object.entries(model()?.namedRanges||{}).map(([k,v])=>[k,k,'Namngivet område (= '+v+')',true]);
     matches=[...named,...catalog].filter(([name])=>name.toUpperCase().startsWith(q)).slice(0,8);
     if(!matches.length)return;
     activeIdx=0;
     suggestBox=node('div',undefined,'formula-suggest');suggestBox.setAttribute('role','listbox');
     const rect=val.getBoundingClientRect();
     suggestBox.style.left=Math.max(6,Math.min(rect.left,innerWidth-320))+'px';
     suggestBox.style.top=(rect.bottom+3)+'px';
     matches.forEach((entry,idx)=>{
       const [,sig,desc]=entry;
       const b=button('',()=>acceptItem(entry));
       b.onmousedown=e=>e.preventDefault();
       if(idx===0)b.classList.add('active');
       b.append(node('strong',sig),node('small',desc));
       suggestBox.append(b);
     });
     document.body.append(suggestBox);
   }
   val.addEventListener('input',update);
   val.addEventListener('blur',()=>setTimeout(hideSuggest,120));
   val.addEventListener('keydown',e=>{
     if(!suggestBox||!matches.length)return;
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){
       e.preventDefault();activeIdx=(activeIdx+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
       [...suggestBox.children].forEach((el,i)=>el.classList.toggle('active',i===activeIdx));
     }else if(e.key==='Tab'||(e.key==='Enter'&&matches.length)){
       e.preventDefault();e.stopImmediatePropagation();acceptItem(matches[activeIdx]);
     }else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();hideSuggest();}
   },true);
 }
 function createSheet(shObj,label){
   const b=model(),sheets=[...b.sheets,shObj];
   index=sheets.length-1;start=end='A1';kind=anchor=null;top=left=1;
   commitSheets(sheets,label||'Skapade blad '+shObj.name);
 }
 function selectionPlainValues(){
   const r=bounds(),calc=C.engine(model()),s=sheet(),out=[];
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
 function render(view,tools){
   hideSuggest();
   if(!model().sheets[index]||model().sheets[index].hidden)reset();
   const s=sheet(),f=style(s.cells[start]);const {action,select,color}=PapyraSuite;
   const api={sheet,model,bounds,selectionStats,display,start:()=>start,end:()=>end,format:()=>style(sheet().cells[start]),raw,typeAt,updateCells,readOnly,apply,autosum,sort,charts,clear,go,paste,shiftCells,select:locate,selectionText,patch,find,fontDialog,createSheet};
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
   val.addEventListener('keydown',lockReference);
   val.oninput=protect(()=>{edit(val.value);refreshRibbon()});
   attachAutocomplete(val);
   function cancelFormula(){hideSuggest();if(val.readOnly)return;if(raw(sheet().cells[start])!==raw(beforeEdit))updateCells({[start]:beforeEdit},false);locate(start,false,true)}
   const accept=()=>{hideSuggest();nav(1,0,false)};val.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();accept()}else if(e.key==='Escape'){e.preventDefault();cancelFormula()}};
   const cancel=action('Avbryt inmatning',cancelFormula,'x'),ok=action('Bekräfta inmatning',accept,'check');for(const b of [cancel,ok]){b.setAttribute('aria-label',b.textContent);b.title=b.textContent;b.lastChild.remove();b.onmousedown=e=>e.preventDefault()}
   const fx=action('Infoga funktion',()=>SheetCommands.create(api).formula());fx.setAttribute('aria-label','Infoga funktion');fx.title='Infoga funktion';fx.textContent='ƒx';fx.disabled=val.readOnly;formula.append(addr,cancel,ok,fx,val);view.append(formula);
   const scroll=node('div',undefined,'grid-scroll');scroll.id='suiteScroll';const table=node('table');table.id='suiteGrid';table.setAttribute('aria-label',s.name);table.classList.toggle('no-grid',s.gridlines===false);table.style.zoom=(window.ZagrosView?.sheetZoom(s)||s.zoom||100)/100;
   // Click cell to insert cell reference while writing a formula in the formula bar
   table.addEventListener('pointerdown',e=>{
     if(document.activeElement!==val||val.readOnly||!val.value.startsWith('='))return;
     const td=e.target.closest('td[data-cell]');if(!td)return;
     const pos=val.selectionStart??val.value.length,before=val.value.slice(0,pos);
     if(/[=(,;+\-*/^<>:]$/.test(before.trimEnd())){
       e.preventDefault();e.stopImmediatePropagation();
       const ref=td.dataset.cell,next=before+ref+val.value.slice(pos);
       val.value=next;val.setSelectionRange(before.length+ref.length,before.length+ref.length);
       val.dispatchEvent(new Event('input',{bubbles:true}));
     }
   },true);
   function showSelection(){
     addr.value=start===end?start:start+':'+end;PapyraSuite.updateStatus();OfficeStudio.selection(start,end,api);
     if(document.activeElement!==val)val.value=raw(sheet().cells[start]);
     val.readOnly=SheetCommands.viewing||readOnly(sheet(),start);fx.disabled=val.readOnly;
   }
   function finish(focus){
     showSelection();beforeEdit=sheet().cells[start]||{value:null};refreshRibbon();
     if(focus){table.querySelector('[data-cell="'+end+'"]')?.focus({preventScroll:true});if(SheetCommands.painting)protect(()=>SheetCommands.create(api).pasteBrush())();}
   }
   repaintSelection=SheetGrid.mount(table,scroll,{...api,paintCell,set,selection,showSelection,finish,begin:td=>{if(!inline)begin(td,null,refreshRibbon)},
     window:()=>({top,left}),moveWindow:(axis,i)=>{if(axis==='row')top=i;else left=i;}});
   table.onkeydown=protect(e=>{
     if(e.defaultPrevented||inline)return;
     if(!e.altKey&&(e.ctrlKey||e.metaKey)&&/^Arrow(Up|Down|Left|Right)$/.test(e.key)){
       e.preventDefault();jumpEdge(e.key,e.shiftKey);return;
     }
     if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='v'){e.preventDefault();SheetCommands.create(api).pasteValues();return}
     if(e.ctrlKey||e.metaKey||e.altKey)return;
     const d={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Tab:[0,e.shiftKey?-1:1],PageDown:[32,0],PageUp:[-32,0]}[e.key];
     if(d){e.preventDefault();nav(...d,e.shiftKey&&e.key!=='Tab');return}if(SheetCommands.viewing)return;if(['Delete','Backspace'].includes(e.key)){e.preventDefault();clear();return}
     const td=e.target.closest('td');if(td&&(e.key==='F2'||e.key==='Enter'||e.key.length===1)){e.preventDefault();begin(td,e.key.length===1?e.key:null,refreshRibbon)}});
   table.oncut=protect(e=>{if(inline)return;SheetCommands.writable();e.preventDefault();const txt=selectionText();SheetCommands.rememberCopy(selectionPlainValues(),txt);e.clipboardData.setData('text/plain',txt);clear()});
   table.oncopy=e=>{if(inline)return;e.preventDefault();try{const txt=selectionText();SheetCommands.rememberCopy(selectionPlainValues(),txt);e.clipboardData.setData('text/plain',txt)}catch(err){notify(err.message)}};
   table.onpaste=protect(e=>{if(inline)return;e.preventDefault();paste(e.clipboardData.getData('text/plain'))});
   scroll.append(table);view.append(scroll);
   if(s.charts?.length){const dock=node('details',undefined,'chart-dock'),summary=node('summary','Diagram på bladet ('+s.charts.length+')');dock.append(summary);dock.ontoggle=()=>{dock.replaceChildren(summary);if(!dock.open)return;for(const ch of s.charts){const fig=node('figure');fig.append(node('figcaption',ch.title),PapyraCharts.preview(model(),sheet(),ch));dock.append(fig)}};view.append(dock)}
   const bar=node('div',undefined,'sheet-tabs');
   for(const [i,sh] of model().sheets.entries()){
     if(sh.hidden)continue;
     const b=action(sh.name,()=>{index=i;start=end='A1';kind=anchor=null;top=left=1;PapyraSuite.render()});
     b.setAttribute('aria-pressed',String(i===index));
     b.title='Dubbelklicka för att byta namn, högerklicka för fler bladalternativ';
     b.ondblclick=protect(()=>renameSheet(i));
     b.oncontextmenu=e=>{
       e.preventDefault();
       const cmds=[
         {label:'Byt namn på blad',icon:'pen-line',enabled:!SheetCommands.viewing&&!model().structureLocked,run:()=>renameSheet(i)},
         {label:'Duplicera blad',icon:'copy',enabled:!SheetCommands.viewing&&!model().structureLocked,run:()=>duplicateSheet(i)},
         {label:'Flytta vänster',icon:'chevron-left',enabled:!SheetCommands.viewing&&!model().structureLocked&&i>0,run:()=>moveSheet(i,-1)},
         {label:'Flytta höger',icon:'chevron-right',enabled:!SheetCommands.viewing&&!model().structureLocked&&i<model().sheets.length-1,run:()=>moveSheet(i,1)},
         {label:'Exportera blad som CSV',icon:'file-type',enabled:true,run:()=>PapyraFiles.exportCsv(model(),model().sheets[i])},
         {label:'Ta bort blad',icon:'trash-2',enabled:!SheetCommands.viewing&&!model().structureLocked&&model().sheets.filter(x=>!x.hidden).length>1,run:()=>deleteSheet(i)}
       ];
       RibbonBridge.slideMenu(b,e.clientX,e.clientY,cmds,idx=>protect(cmds[idx].run)());
     };
     bar.append(b);
   }
   const addSheet=action('Lägg till blad',()=>{SheetCommands.writable();if(model().structureLocked)throw Error('Arbetsbokens struktur är skyddad.');const name=Edit.textbox('Blad '+(model().sheets.length+1));name.maxLength=31;
     Edit.form('Nytt kalkylblad',[['Bladnamn',name]],v=>{v=v.trim();if(!v||/[\\/:?*\[\]]/.test(v)||model().sheets.some(s=>s.name.toLowerCase()===v.toLowerCase()))throw Error('Välj ett unikt, giltigt bladnamn.');const b=model();index=b.sheets.length;start=end='A1';kind=anchor=null;top=left=1;PapyraSuite.commit({...b,sheets:[...b.sheets,{name:v,path:'xl/worksheets/papyra-'+uid()+'.xml',cells:{},added:true,merges:[],reserved:[]}]})},'Skapa')},'plus');addSheet.setAttribute('aria-label','Lägg till blad');addSheet.disabled=SheetCommands.viewing||model().structureLocked;bar.append(addSheet);bar.append(action('Föregående 32 rader',()=>nav(-32,0,false),'arrow-up'),action('Nästa 32 rader',()=>nav(32,0,false),'arrow-down'),action('Föregående 12 kolumner',()=>nav(0,-12,false),'chevron-left'),action('Nästa 12 kolumner',()=>nav(0,12,false),'chevron-right'));
   for(const b of [...bar.children].slice(-4)){b.title=b.textContent;b.setAttribute('aria-label',b.textContent);b.classList.add('grid-page')}
   view.append(bar);
   OfficeStudio.sheetPanel(api,bar,addSheet);
   window.Zagros2512?.enhanceNameBox?.();
   requestAnimationFrame(()=>{window.Zagros2512?.paintAuditArrows?.();window.Zagros2512?.syncStatusViews?.()});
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
 function toggleFormat(field){
   SheetCommands.writable();const f=style(sheet().cells[start]);apply({[field]:!f[field]});
 }
 // A commit replaces the workbook. Share one calculation between the footer,
 // the side panel and the selection report for this workbook and range.
 let lastStats;
 document.addEventListener('draftleaving', () => { lastStats = null; });
 function selectionStats() {
   const book = model(), current = sheet();
   if (lastStats?.book === book && lastStats.sheet === current &&
       lastStats.start === start && lastStats.end === end) return lastStats.result;
   const {r1,r2,c1,c2} = bounds();
   const cells = (r2-r1+1) * (c2-c1+1);
   const calc = C.engine(book);
   const values = [];
   let min, max;
   let filled = 0, errors = 0, cached = 0, sum = 0;
   // For large sparse selections only visit cells that actually exist.
   const keys = cells <= 2500 ? C.enumerate(start,end) : Object.keys(current.cells).filter(key => {
     const pos = C.coords(key);
     return pos && pos.row >= r1 && pos.row <= r2 && pos.col >= c1 && pos.col <= c2;
   });
   for (const key of keys) {
     const {value,error} = calc(current,key);
     if (error && value == null) { errors++; filled++; continue; }
     if (error) cached++;
     if (value == null || value === '') continue;
     filled++;
     if (typeof value === 'number' && Number.isFinite(value)) {
       values.push(value);
       if (min === undefined || value < min) min = value;
       if (max === undefined || value > max) max = value;
       sum += value;
     }
   }
   const count = values.length;
   let median;
   const result = {cells, filled, count, errors, cached, sum:count ? sum : null,
     mean:count ? sum/count : null, min, max,
     get median() {
       if (median !== undefined) return median;
       if (!count) return null;
       values.sort((a,b) => a-b);
       const mid = Math.floor(count / 2);
       return median = count % 2 ? values[mid] : (values[mid-1]+values[mid])/2;
     }
   };
   lastStats = {book, sheet:current, start, end, result};
   return result;
 }
 function status(){
   const s=sheet();
   if(start===end)return [s.name,'Cell '+start+(s.freeze&&(s.freeze.rows||s.freeze.cols)?' · Låsta rutor':'')];
   let detail='Markering '+start+':'+end;
   const stats = selectionStats();
   if (stats.count) {
     const format = value => value.toLocaleString('sv-SE',{maximumFractionDigits:2});
     detail += ' · Summa: '+format(stats.sum)+' · Medel: '+format(stats.mean)+' · Antal tal: '+stats.count;
   }
   if (stats.errors) detail += ' · Fel: '+stats.errors;
   if (stats.cached) detail += ' · Sparade värden: '+stats.cached;
   return [s.name,detail];
 }
 return {render,reset,find,printView,status,toggleFormat,activeIndex:()=>index,orientation:()=>sheet().orientation};
})();
