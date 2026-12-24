'use strict';
const SheetGrid=(()=>{
  const C=SheetCalc,G=SheetGeometry;
  function mount(table,scroll,a){
    const s=a.sheet(),m=a.mouse,cmd=SheetCommands.create(a),prefs=cmd.settingsState;
    const writable=()=>!SheetCommands.viewing&&!s.locked;
    let preview=null,visible=[],extent=null;
    const range=(first,last)=>{a.set(first,last);paint();};
    const contained=(p,r)=>p.row>=r.r1&&p.row<=r.r2&&p.col>=r.c1&&p.col<=r.c2;
    function paint(){
      const r=a.bounds(),last=C.address(r.r2,r.c2),sel=a.selection(),focus=C.coords(sel.end);
      for(const {cell,p,key} of visible){
        cell.classList.toggle('cross-cell',!!focus&&(focus.row===p.row||focus.col===p.col));
        const on=contained(p,r);cell.classList.toggle('in-range',on);
        cell.classList.toggle('active-cell',key===sel.end);cell.classList.toggle('fill-preview',!!preview&&contained(p,preview)&&!on);
        cell.tabIndex=key===sel.end?0:-1;cell.setAttribute('aria-selected',String(on));
        for(const [edge,yes] of [['north',p.row===r.r1],['south',p.row===r.r2],['west',p.col===r.c1],['east',p.col===r.c2]])cell.classList.toggle('edge-'+edge,on&&yes);
      }
      for(const th of table.querySelectorAll('th[data-row],th[data-col]')){
        const row=!!th.dataset.row,i=+(th.dataset.row||th.dataset.col);th.classList.toggle('marked-header',row?i>=r.r1&&i<=r.r2:i>=r.c1&&i<=r.c2);
      }
      let handle=table.querySelector('[data-fill-handle]'),corner=table.querySelector('[data-cell="'+last+'"]');
      if(!corner||!writable()||prefs.fillHandle===false||sel.kind||a.readOnly(s,last)||corner.querySelector('input')){handle?.remove();}
      else if(!handle||handle.parentNode!==corner){handle?.remove();handle=node('span');handle.dataset.fillHandle='';handle.title='Dra för att fylla. Håll Ctrl för att kopiera en talserie.';corner.append(handle);}
      a.showSelection();
    }
    function usedEnd(){
      if(!extent){extent={row:1,col:1};for(const [k,v] of Object.entries(a.sheet().cells)){if(v.value==null&&!v.formula&&!v.fmt&&!v.style)continue;
        const p=C.coords(k);extent.row=Math.max(extent.row,p.row);extent.col=Math.max(extent.col,p.col);}}
      return extent;
    }
    function header(axis,anchor,i){
      const p=usedEnd(),row=axis==='row',w=a.window();
      const start=row?C.address(anchor,1):C.address(1,anchor),end=row?C.address(i,Math.min(16384,Math.max(p.col,w.left+11))):C.address(Math.min(1048576,Math.max(p.row,w.top+31)),i);
      a.set(start,end,axis,anchor);paint();
    }
    function selectedHeader(axis,i){const [lo,hi]=m.limits(axis);return a.selection().kind===axis&&i>=lo&&i<=hi;}
    function headerCell(axis,i){
      const th=node('th',axis==='row'?String(i):C.colName(i));th.dataset[axis]=String(i);th.scope=axis==='row'?'row':'col';
      th.tabIndex=-1;const grip=node('span');grip.dataset.resize=axis;grip.title=axis==='row'?'Dra för att ändra radhöjd. Dubbelklicka för att anpassa.':'Dra för att ändra kolumnbredd. Dubbelklicka för att anpassa.';th.append(grip);return th;
    }
    function sizes(d){
      let width=45;const px=(axis,i)=>d&&axis===d.axis&&i>=d.first&&i<=d.last?d.size:G.size(s,axis,i);
      const colLeft=new Map();
      for(const col of table.querySelectorAll('col[data-index]')){
        const idx=+col.dataset.index,w=px('col',idx);
        colLeft.set(idx,width);col.style.width=w+'px';width+=w;
      }
      table.style.width=width+'px';
      const fr=Math.min(10,s.freeze?.rows||0),fc=Math.min(6,s.freeze?.cols||0);
      let topAcc=27;
      for(const tr of table.tBodies[0].rows){
        const rIdx=+tr.dataset.index,rh=px('row',rIdx);
        tr.style.setProperty('--sheet-row-height',rh+'px');
        const isFrozenRow=fr>0&&rIdx<=fr;
        for(const cell of tr.cells){
          if(cell.tagName==='TH'){
            if(isFrozenRow){cell.style.top=topAcc+'px';cell.style.position='sticky';cell.style.zIndex='4'}
            continue;
          }
          const p=C.coords(cell.dataset.cell||''),isFrozenCol=fc>0&&p&&p.col<=fc;
          cell.classList.toggle('frozen-row',isFrozenRow&&rIdx===fr);
          cell.classList.toggle('frozen-col',isFrozenCol&&p.col===fc);
          if(isFrozenRow){cell.style.position='sticky';cell.style.top=topAcc+'px'}
          if(isFrozenCol){cell.style.position='sticky';cell.style.left=(colLeft.get(p.col)||45)+'px'}
        }
        if(isFrozenRow)topAcc+=rh;
      }
    }
    function draw(){
      const {top,left}=a.window(),fr=Math.min(10,s.freeze?.rows||0),fc=Math.min(6,s.freeze?.cols||0);
      const rowList=[],colList=[];
      for(let r=1;r<=fr;r++)rowList.push(r);
      for(let r=Math.max(top,fr+1);r<=Math.min(1048576,Math.max(top,fr+1)+31-fr);r++)rowList.push(r);
      for(let c=1;c<=fc;c++)colList.push(c);
      for(let c=Math.max(left,fc+1);c<=Math.min(16384,Math.max(left,fc+1)+11-fc);c++)colList.push(c);
      const right=colList.at(-1),bottom=rowList.at(-1);
      table.replaceChildren();visible=[];const cols=node('colgroup'),labels=node('col');labels.style.width='45px';cols.append(labels);table.append(cols);
      const head=table.createTHead().insertRow(),corner=node('th','◩');corner.tabIndex=-1;corner.dataset.selectUsed='';corner.title='Markera använt område';head.append(corner);
      for(const j of colList){const c=node('col');c.dataset.index=j;cols.append(c);head.append(headerCell('col',j));}
      const body=table.createTBody(),hidden=new Set(s.hiddenRows||[]),calc=C.engine(a.model());
      for(const i of rowList){const row=body.insertRow();row.hidden=hidden.has(i);row.dataset.index=i;row.append(headerCell('row',i));
        for(const j of colList){
          const k=C.address(i,j),ref=s.merges.find(ref=>SheetCommands.inRange(ref,k)),merged=ref&&C.area(...ref.split(':'));
          if(merged&&(i!==Math.max(merged.r1,rowList[0])||j!==Math.max(merged.c1,colList[0])))continue;
          const cell=row.insertCell();if(merged){cell.rowSpan=Math.min(merged.r2,bottom)-i+1;cell.colSpan=Math.min(merged.c2,right)-j+1;}
          cell.dataset.cell=k;cell.setAttribute('aria-label',k);visible.push({cell,p:{row:i,col:j},key:k});a.paintCell(cell,k,s,calc);
        }
      }
      sizes(null);paint();
    }
    function pan(axis,dir){
      const vertical=axis==='row',offset=vertical?'scrollTop':'scrollLeft',was=scroll[offset];
      scroll[offset]+=dir*(vertical?23:44);
      if(Math.abs(scroll[offset]-was)>.5)return;
      const w=a.window(),from=vertical?w.top:w.left,max=G.limit(axis)-(vertical?31:11);
      const next=Math.max(1,Math.min(max,from+dir));if(next===from)return;
      a.moveWindow(axis,next);draw();scroll[offset]=dir<0?0:vertical?scroll.scrollHeight:scroll.scrollWidth;
    }
    scroll.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      const dx=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX,dy=e.shiftKey?0:e.deltaY;
      if(Math.abs(dy)>=Math.abs(dx)&&dy!==0){
        const atTop=scroll.scrollTop<=0,atBottom=scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-2;
        if((dy>0&&atBottom)||(dy<0&&atTop)){
          const w=a.window(),step=dy>0?3:-3,next=Math.max(1,Math.min(G.limit('row')-31,w.top+step));
          if(next!==w.top){e.preventDefault();a.moveWindow('row',next);draw();}
        }
      }else if(dx!==0){
        const atLeft=scroll.scrollLeft<=0,atRight=scroll.scrollLeft+scroll.clientWidth>=scroll.scrollWidth-2;
        if((dx>0&&atRight)||(dx<0&&atLeft)){
          const w=a.window(),step=dx>0?2:-2,next=Math.max(1,Math.min(G.limit('col')-11,w.left+step));
          if(next!==w.left){e.preventDefault();a.moveWindow('col',next);draw();}
        }
      }
    },{passive:false});
    function commands(kind){
      const editable=writable(),edit=(rows)=>rows.map(([label,run,icon])=>({label,run,icon,enabled:editable}));
      const result=[{label:'Kopiera',icon:'copy',run:()=>cmd.clip('copy'),enabled:true},
        ...edit([['Klipp ut',()=>cmd.clip('cut'),'scissors'],['Klistra in',()=>cmd.clip('paste'),'clipboard-list']])];
      result.push(...edit([['Infoga celler',()=>cmd.shift(true),'plus'],...m.insertItems]));
      if(kind){const offset=kind==='row'?0:2;result.push(...edit(m.sizeItems.slice(offset,offset+2)));}
      else result.push(...edit(m.fillItems));
      result.push(...edit([['Ta bort celler',()=>cmd.shift(false)],['Rensa innehåll',a.clear],['Teckensnitt',a.fontDialog]]),{label:'Kommentarer',run:cmd.comment,enabled:true});
      return result;
    }
    draw();
    SheetPointer.attach(table,scroll,{...a,selection:()=>({...a.selection(),window:a.window(),x:scroll.scrollLeft,y:scroll.scrollTop}),range,header,pan,commands,writable,size:(axis,i)=>G.size(s,axis,i),zoom:()=>(window.ZagrosView?.sheetZoom(s)||s.zoom||100)/100,
      axisSelection:(axis,i)=>selectedHeader(axis,i)?m.limits(axis):[i,i],axisAnchor:(axis,i)=>a.selection().kind===axis?a.selection().anchor:i,
      hasHeader:selectedHeader,contains:key=>contained(C.coords(key),a.bounds()),sizePreview:sizes,resize:m.resize,fit:m.fit,fill:m.fill,
      restore:sel=>{a.set(sel.start,sel.end,sel.kind,sel.anchor);preview=null;
        const w=a.window();if(w.left!==sel.window.left||w.top!==sel.window.top){a.moveWindow('col',sel.window.left);a.moveWindow('row',sel.window.top);draw();}else paint();
        scroll.scrollTo(sel.x,sel.y);table.querySelector('[data-cell="'+sel.end+'"]')?.focus({preventScroll:true});},preview:r=>{preview=r;paint();},
      used:()=>{const p=usedEnd();range('A1',C.address(p.row,p.col));},autoScroll:()=>prefs.autoScroll!==false});
    return paint;
  }
  return {mount};
})();
