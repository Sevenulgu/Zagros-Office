'use strict';
(()=>{
  const {add,form,opts,textbox}=Edit;
  const table=c=>c.cell.closest('table'),has=c=>!!c.cell;
  const regular=c=>has(c)&&Surface.plainGrid(Surface.model(c.cell)),mFor=c=>Surface.selection(c.cell);
  const num=(value,min,max,step=1)=>{const f=textbox(String(value));Object.assign(f,{type:'number',min,max,step,required:true});return f};
  const finish=(c,target=c.cell)=>Surface.finish({table:target.closest('table')},target);
  const nextTable=t=>{let n=t.nextElementSibling;while(n?.matches('p')&&!n.textContent.trim()&&!n.querySelector('img,[data-check]')&&!n.dataset.bookmark&&!n.dataset.comments)n=n.nextElementSibling;return n?.matches('table')?n:null};
  add('mergeArea',c=>{
    const m=mFor(c),first=m.grid[m.y][m.x];for(const cell of m.list){if(cell===first)continue;if(cell.textContent.trim()||cell.querySelector('img,table')){if(first.textContent.trim())first.append(node('br'));first.append(...cell.childNodes)}cell.remove()}
    first.colSpan=m.right-m.x+1;first.rowSpan=m.bottom-m.y+1;first.style.width='';finish(c,first)
  },c=>{
    if(!has(c))return false;const m=mFor(c);
    return m.list.length>1&&m.list.every(cell=>{const p=m.places.get(cell);return p.x>=m.x&&p.y>=m.y&&p.x+p.w-1<=m.right&&p.y+p.h-1<=m.bottom})
  });
  add('unmergeArea',c=>{const cell=c.cell,m=Surface.model(cell),p=m.places.get(cell),t=table(c);cell.colSpan=cell.rowSpan=1;
    for(let y=p.y;y<p.y+p.h;y++){const row=t.rows[y],before=[...row.cells].find(e=>m.places.get(e).x>p.x);for(let x=p.x+(y===p.y?1:0);x<p.x+p.w;x++){const empty=node(cell.localName);empty.append(node('br'));row.insertBefore(empty,before||null)}}finish(c)
  },c=>has(c)&&(c.cell.rowSpan>1||c.cell.colSpan>1));
  for(const [id,isRow] of [['rowShift',true],['colShift',false]])add(id,c=>{const t=table(c),row=c.cell.parentElement,start=isRow?row.rowIndex:c.cell.cellIndex,total=isRow?t.rows.length:row.cells.length;
    form(isRow?'Flytta rad':'Flytta kolumn',[['Ny position',num(start+1,1,total)]],n=>{const end=+n-1;if(end!==start){if(isRow){const other=t.rows[end];if(end>start)other.after(row);else other.before(row)}else for(const r of t.rows){const from=r.cells[start],to=r.cells[end];if(end>start)to.after(from);else to.before(from)}}finish(c)})
  },regular);
  add('cloneCol',c=>{const index=c.cell.cellIndex;for(const row of table(c).rows){const orig=row.cells[index],copy=Edit.cleanClone(orig);orig.style.width=copy.style.width='';orig.after(copy)}finish(c)},regular);
  add('splitGrid',c=>{const t=table(c),first=c.cell.parentElement.rowIndex,n=t.cloneNode(false),b=node('tbody');n.append(b);for(const row of [...t.rows].slice(first))b.append(row);const line=node('p');line.append(node('br'));t.after(line,n);finish(c)},c=>regular(c)&&c.cell.parentElement.rowIndex>0);
  add('joinGrid',c=>{const t=table(c),n=nextTable(t);while(t.nextElementSibling!==n)t.nextElementSibling.remove();const dest=t.tBodies[t.tBodies.length-1]||t.createTBody();for(const row of [...n.rows])dest.append(row);n.remove();finish(c)},c=>{if(!regular(c))return false;const n=nextTable(table(c));return !!n&&!!n.rows[0]?.cells[0]&&Surface.plainGrid(Surface.model(n))&&n.rows[0].cells.length===table(c).rows[0].cells.length});
  add('colWidth',c=>{
    const model=Surface.model(c.cell),col=model.places.get(c.cell).x,n=Math.max(...model.grid.map(row=>row.length));
    form('Kolumnbredd',[['Andel av tabellen (%)',num(Math.min(95,Math.max(1,Math.round(parseFloat(c.cell.style.width)/c.cell.colSpan||100/n))),1,95)]],value=>{
      const rest=(100-value)/(n-1);for(const [cell,pos] of model.places){const selected=pos.x<=col&&pos.x+pos.w>col;cell.style.width=(selected?+value+rest*(pos.w-1):rest*pos.w)+'%'}finish(c)
    })
  },c=>has(c)&&c.cell.colSpan===1&&Surface.model(c.cell).grid.some(row=>row.length>1));
  add('rowHeight',c=>{const m=mFor(c);form('Minsta radhöjd',[['Höjd i punkter (0 för automatisk)',num(24,0,640)]],s=>{for(const r of [...m.table.rows].slice(m.y,m.bottom+1))r.style.height=+s?s+'pt':'';finish(c)})},has);
  add('cellInset',c=>{const m=mFor(c);form('Inre marginal i celler',[['Avstånd i punkter',num(6,0,36,.5)]],v=>{m.list.forEach(cell=>{cell.style.padding=v+'pt';cell.dataset.cellInset=v});finish(c)})},has);
  add('cellEdge',c=>{const m=mFor(c),color=textbox('#67508e');color.type='color';form('Cellernas kantlinjer',[['Linjetyp',opts([['solid','Heldragen'],['dashed','Streckad'],['double','Dubbel'],['none','Utan kantlinje']])],['Färg',color]],(kind,col)=>{for(const cell of m.list){cell.dataset.cellEdge=kind;cell.dataset.edgeColor=col;cell.style.border=(kind==='double'?'3px':'1px')+' '+kind+' '+col}finish(c)})},has);
  add('cellAlign',c=>{const m=mFor(c);form('Justera cellinnehåll',[['Justering',opts([['left','Vänster'],['center','Centrera'],['right','Höger'],['justify','Marginaljustera']])]],v=>{for(const cell of m.list){cell.style.textAlign=v;let p=null;for(const child of [...cell.childNodes]){if(child.nodeType===1&&child.matches('p,h1,h2,h3,blockquote,div,ul,ol,table')){p=null;if(!child.matches('table'))child.style.textAlign=v}else{if(!p){p=node('p');p.style.textAlign=v;child.before(p)}p.append(child)}}}finish(c)})},has);
  add('series',c=>{const m=mFor(c);form('Fyll talserie',[['Startvärde',num(1,-1e7,1e7,'any')],['Steglängd',num(1,-1e7,1e7,'any')]],(a,b)=>{m.list.forEach((cell,i)=>cell.textContent=(+a+i*b).toLocaleString('sv-SE',{useGrouping:false,maximumFractionDigits:7}));finish(c)},'Fyll området','Befintligt innehåll i markeringen ersätts.')},has);
  add('cellMath',c=>{const vals=mFor(c).list.map(x=>x.textContent.trim().replace(/\s/g,'').replace(',','.')).filter(s=>/^[-+]?\d+(?:\.\d+)?$/.test(s)).map(Number);const sum=vals.reduce((a,b)=>a+b,0);const fmt=n=>n.toLocaleString('sv-SE',{maximumFractionDigits:5});message('Räkna på markerade celler',vals.length?'Antal tal: '+vals.length+' · Summa: '+fmt(sum)+' · Medelvärde: '+fmt(sum/vals.length):'Inga tal i markeringen.')},has);
  document.addEventListener('objecttools',e=>{
    const {mode,picked,panelBody}=e.detail;if(mode!=='table')return;
    const box=node('details',undefined,'more-table'),title=node('summary','Fler tabellverktyg');box.append(title);
    const groups=[['Struktur',tableSix.slice(0,7)],['Utseende',tableSix.slice(7,12)],['Tal',tableSix.slice(12)]];
    const tabs=node('div',undefined,'table-groups'),grid=node('div',undefined,'more-grid');
    const context=()=>Edit.capture(Surface.activeCell(picked));
    function draw(active){
      tabs.replaceChildren();grid.replaceChildren();
      for(const [name,items] of groups){
        const tab=button(name,()=>draw(name));tab.setAttribute('aria-pressed',String(active===name));tabs.append(tab);
        if(name!==active)continue;
        for(const [id,label] of items){const b=button(label,protect(()=>Edit.execute(id,context())));b.disabled=!Edit.actions.get(id).allowed(context());grid.append(b)}
      }
    }
    box.ontoggle=()=>{if(box.open)draw('Struktur')};box.append(tabs,grid);panelBody.querySelector('.surface-tools')?.after(box)
  });
  function breakEl(){const hr=node('hr');hr.className='page-break';hr.contentEditable='false';return hr}
  const sheetGaps=document.createElement('style');document.head.append(sheetGaps);
  let gapFrame=0;
  function alignManualPages(){
    gapFrame=0;const breaks=[...ed.querySelectorAll(':scope > hr.page-break')];
    if(!doc){if(sheetGaps.textContent)sheetGaps.textContent='';return}
    const factor=zoom||1,margin=doc.layout.margin*96/25.4,pageHeight=((doc.layout.orientation==='landscape'?210:297)-2*doc.layout.margin)*96/25.4;
    if(!breaks.length){if(sheetGaps.textContent)sheetGaps.textContent='';}
    else{
      let start=ed.getBoundingClientRect().top;const rules=[];
      for(const br of breaks){
        const rect=br.getBoundingClientRect(),style=getComputedStyle(br),mt=parseFloat(style.marginTop)||0,used=Math.max(0,(rect.top-start)/factor-mt);
        const remain=pageHeight-(used%pageHeight),index=[...ed.children].indexOf(br)+1;
        rules.push('#editor>hr.page-break:nth-child('+index+'){margin-top:'+Math.round(remain+margin)+'px;margin-bottom:'+Math.round(margin)+'px}');
        start=rect.bottom+(parseFloat(style.marginBottom)||0)*factor
      }
      const val='@media screen{'+rules.join('')+'}';if(sheetGaps.textContent!==val)sheetGaps.textContent=val
    }
    if(!doc.layout.suite){
      const paperH=(doc.layout.orientation==='landscape'?210:297)*96/25.4;
      const totalPx=$('paper')?.offsetHeight||paperH;
      const pages=Math.max(1+breaks.length,Math.max(1,Math.ceil((totalPx-4)/paperH)));
      $('paper')?.classList.toggle('show-page-guides',pages>1);
      const base=(doc.layout.sheet||'A4')+' '+(doc.layout.orientation==='landscape'?'liggande':'stående');
      const desk=$('desk'),curPage=desk?Math.min(pages,Math.max(1,1+Math.floor(desk.scrollTop/(paperH*factor)))):1;
      $('paperSize').textContent=base+' · Sida '+curPage+' av '+pages;
    }
  }
  function deferGaps(){if(!gapFrame)gapFrame=requestAnimationFrame(alignManualPages)}
  new MutationObserver(deferGaps).observe(ed,{childList:true,characterData:true,subtree:true,attributes:true});new ResizeObserver(deferGaps).observe(ed);$('desk').addEventListener('scroll',deferGaps,{passive:true});document.addEventListener('paperlayout',deferGaps);
  function pageBreak(){
    if(!doc||dialog.open)return;let r=Edit.liveRange();if(!r||!ed.contains(r.commonAncestorContainer)){r=document.createRange();r.selectNodeContents(ed);r.collapse(false)}
    const el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,cell=el.closest('td,th'),hr=breakEl();let next;
    if(cell){let t=cell.closest('table');while(t.parentElement.closest('table'))t=t.parentElement.closest('table');next=node('p');next.append(node('br'));t.after(hr,next)}
    else{r.deleteContents();let block=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;
      while(block!==ed&&block.parentElement!==ed)block=block.parentElement;
      if(block===ed){next=node('p');next.append(node('br'));r.insertNode(hr);hr.after(next)}else{
        const tail=document.createRange();tail.selectNodeContents(block);tail.setStart(r.startContainer,r.startOffset);
        const after=block.cloneNode(false);delete after.dataset.bookmark;delete after.dataset.comments;after.removeAttribute('id');
        after.append(tail.extractContents());if(after.matches('ol'))after.start=(block.start||1)+block.children.length-(r.startContainer!==block&&block.lastElementChild?.contains(r.startContainer)?1:0);
        if(!after.textContent&&!after.querySelector('img,table')){next=node('p');next.append(node('br'))}else next=after;
        if(!block.textContent&&!block.querySelector('img,table'))block.replaceChildren(node('br'));block.after(hr,next)
      }}
    const walker=document.createTreeWalker(next,NodeFilter.SHOW_TEXT),start=walker.nextNode();const pos=document.createRange();pos.setStart(start||next,0);pos.collapse(true);Edit.setRange(pos);changed();alignManualPages();next.scrollIntoView({block:'center',behavior:'instant'})
  }
  $('pagebreak').onclick=pageBreak;$('pagebreak').title='Infoga sidbrytning (Ctrl+Enter)';
  ed.addEventListener('keydown',e=>{if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&e.key==='Enter'){e.preventDefault();e.stopPropagation();pageBreak()}});
  let tabs=[],handles=new Map();try{const list=JSON.parse(sessionStorage.getItem('papyra-tabs')||getItem('savedTabs'));if(Array.isArray(list))tabs=list.filter(x=>typeof x==='string')}catch{}
  function renderTabs(){if(!doc)return;tabs=tabs.filter(id=>id===doc.id||library.some(d=>d.id===id));if(!tabs.includes(doc.id))tabs.push(doc.id);const rail=$('docTabs');rail.replaceChildren();
    for(const id of tabs){
      const active=id===doc.id,item=active?doc:library.find(d=>d.id===id);
      const label=active?short($('title').value):item?.name||'Utkast';
      const tab=node('div',undefined,'doc-tab'+(active?' active':''));
      tab.dataset.previewId=id;
      const b=button('',protect(async()=>{await choose(id);if(doc.id===id)desktopWorkFocus();}),'tab-label');
      b.append(node('span',label));
      addDocumentIcon(b,item,label);
      if(active)b.setAttribute('aria-current','page');
      tab.append(b);
      if(tabs.length>1){const x=button('',protect(async()=>{if(id===doc.id){const alt=tabs[tabs.indexOf(id)-1]||tabs.find(v=>v!==id);await choose(alt);if(doc.id===id)return}tabs=tabs.filter(v=>v!==id);handles.delete(id);renderTabs()}),'tab-close','x');x.setAttribute('aria-label','Stäng fliken '+label);tab.append(x)}rail.append(tab)}
    const more=button('',()=>$('new').click(),'tab-new','plus');more.setAttribute('aria-label','Nytt dokument i flik');rail.append(more);try{sessionStorage.setItem('papyra-tabs',JSON.stringify(tabs));setItem('savedTabs',JSON.stringify(tabs))}catch{}
    const active=rail.querySelector('.active');if(active){if(active.offsetLeft<rail.scrollLeft)rail.scrollLeft=active.offsetLeft;else if(active.offsetLeft+active.offsetWidth>rail.scrollLeft+rail.clientWidth)rail.scrollLeft=active.offsetLeft+active.offsetWidth-rail.clientWidth}
  }
  document.addEventListener('draftleaving',()=>{if(fileHandle)handles.set(doc.id,{fileHandle,fileStamp,saved:fileRevision===version,rev:doc.rev})});
  document.addEventListener('draftmounted',()=>{const h=handles.get(doc.id);if(h&&doc.rev===h.rev){fileHandle=h.fileHandle;fileStamp=h.fileStamp;fileRevision=h.saved?version:null;status()}renderTabs()});
  $('title').addEventListener('input',renderTabs);editorReady.then(renderTabs);
})();
