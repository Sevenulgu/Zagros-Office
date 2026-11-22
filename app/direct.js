'use strict';
const Surface=(()=>{
  const {add,form,opts,textbox}=Edit;
  let anchor=null,extent=null,selecting=false,dragCells=false,chosen=null,gesture=null,frame=0;
  const paint=document.createElement('style');document.head.append(paint);
  const outline=node('div',undefined,'photo-outline'),dropMark=node('div',undefined,'drop-mark');
  document.body.append(outline,dropMark);outline.hidden=dropMark.hidden=true;
  const getTable=c=>c.closest('table');
  function model(cell){
    const table=getTable(cell),grid=[],places=new Map();
    for(const [y,row] of [...table.rows].entries()){grid[y]||=[];let x=0;for(const item of row.cells){while(grid[y][x])x++;const w=item.colSpan,h=Math.min(item.rowSpan||table.rows.length-y,table.rows.length-y);places.set(item,{x,y,w,h});for(let j=y;j<y+h;j++){grid[j]||=[];for(let i=x;i<x+w;i++)grid[j][i]=item}x+=w}}
    return {table,grid,places}
  }
  function selection(cell){
    const m=model(cell);let a=m.places.get(anchor),b=m.places.get(extent);const one=m.places.get(cell);
    if(!a||!b||!selecting){a=b=one}
    let x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),right=Math.max(a.x+a.w,b.x+b.w)-1,bottom=Math.max(a.y+a.h,b.y+b.h)-1;
    const list=[...m.places].filter(([,p])=>p.x<=right&&p.x+p.w>x&&p.y<=bottom&&p.y+p.h>y).map(([c])=>c);
    if(!list.includes(cell))return {...m,x:one.x,y:one.y,right:one.x+one.w-1,bottom:one.y+one.h-1,list:[cell]};
    return {...m,x,y,right,bottom,list}
  }
  function plainGrid(m){return m.grid.every(row=>row.length===m.grid[0].length)&&[...m.places.values()].every(p=>p.w===1&&p.h===1)}
  function empty(tag='td'){const el=node(tag);el.append(node('br'));return el}
  function cssPath(el){const path=[];while(el&&el!==ed){path.unshift(':nth-child('+([...el.parentElement.children].indexOf(el)+1)+')');el=el.parentElement}return '#editor>'+path.join('>')}
  function drawCells(){paint.textContent='';if(!selecting||!ed.contains(anchor)||!ed.contains(extent))return;const {list}=selection(extent);paint.textContent='@media screen{'+list.map(cssPath).join(',')+'{box-shadow:inset 0 0 0 2px #8258a2;background-color:#eee1fa!important}}';const status=$('cellStatus');if(status)status.textContent=list.length+' markerade celler'}
  function resetCells(){anchor=extent=null;selecting=dragCells=false;drawCells();const status=$('cellStatus');if(status)status.textContent='Skift+klick markerar flera celler.'}
  function select(a,b=a){anchor=a;extent=b;selecting=true;Edit.setObject(b);drawCells()}
  function finish(m,target){
    resetCells();chosen=null;const cell=target?.isConnected?target:m.table.rows[0]?.cells[0];if(cell&&ed.contains(cell)){Edit.setObject(cell);Edit.goto(cell);cell.click()}changed()
  }
  const hasCell=c=>!!c.cell;
  add('cellMode',c=>{if(selecting&&anchor===c.cell){resetCells();notify('Cellmarkeringen avslutades.')}else{select(c.cell);c.cell.click();ed.focus({preventScroll:true});notify('Dra över celler eller håll Skift och klicka på den sista cellen.')}},hasCell);
  add('cellColumn',c=>{const m=model(c.cell),col=m.places.get(c.cell).x;select(m.grid[0][col],m.grid.at(-1)[col]);c.cell.click()},c=>hasCell(c)&&plainGrid(model(c.cell)));
  add('cellEmpty',c=>{const m=selection(c.cell);m.list.forEach(cell=>cell.replaceChildren(node('br')));finish(m,c.cell)},hasCell);
  add('cellPaint',c=>{const m=selection(c.cell);form('Färg på '+m.list.length+' celler',[['Fyllning',opts([['#fff1bf','Gul'],['#dceadd','Grön'],['#dbeaf6','Blå'],['#f4dede','Rosa'],['','Ingen egen färg']])]],v=>{m.list.forEach(cell=>cell.style.backgroundColor=v);finish(m,c.cell)})},hasCell);
  add('cellErase',c=>{
    const m=selection(c.cell);if(!plainGrid(m)){message('Radera celler','Dela sammanfogade celler innan du flyttar andra celler. Töm markerade celler kan användas direkt.');return}
    const {table,x,y,right,bottom,grid}=m,w=right-x+1,h=bottom-y+1,cols=grid[0].length,rows=grid.length;
    const style=opts([['left','Flytta återstående celler åt vänster'],['up','Flytta återstående celler uppåt'],['rows','Ta bort hela de markerade raderna'],['cols','Ta bort hela de markerade kolumnerna']]);
    form('Radera '+m.list.length+' celler',[['Efter radering',style]],v=>{
      const removeTable=()=>{const p=empty('p');table.replaceWith(p);resetCells();Edit.goto(p);changed()};
      if((x===0&&w===cols&&y===0&&h===rows)||(v==='rows'&&h===rows)||(v==='cols'&&w===cols))return removeTable();
      if(v==='rows'||(v==='left'&&w===cols)){for(let i=bottom;i>=y;i--)table.deleteRow(i)}
      else if(v==='cols'||(v==='up'&&h===rows)){for(const row of table.rows)for(let i=right;i>=x;i--)row.deleteCell(i)}
      else if(v==='left'){for(let j=y;j<=bottom;j++){const row=table.rows[j];for(let i=right;i>=x;i--)row.deleteCell(i);for(let i=0;i<w;i++)row.append(empty(grid[j][x].localName))}}
      else{for(let i=x;i<=right;i++){for(let j=y;j<rows;j++){const target=grid[j][i],src=grid[j+h]?.[i];if(src){const newCell=node(target.localName);newCell.style.cssText=src.style.cssText;newCell.append(...src.childNodes);target.replaceWith(newCell)}else target.replaceWith(empty(target.localName))}}}
      finish(m,table.rows[Math.min(y,table.rows.length-1)]?.cells[Math.min(x,table.rows[0].cells.length-1)])
    },'Radera','Du kan ångra med Ctrl+Z. När alla rader eller kolumner tas bort försvinner tabellen.')
  },hasCell);
  add('cellCopy',c=>{const m=selection(c.cell);return Edit.writeClip(m.grid.slice(m.y,m.bottom+1).map(row=>row.slice(m.x,m.right+1).map(cell=>cell?.innerText.trim().replace(/[\r\n\t]+/g,' ')||'').join('\t')).join('\n'))},hasCell);
  add('cellPaste',c=>{const t=textbox('',true);t.required=true;form('Klistra in tabelltext',[['Tabb mellan kolumner, ny rad mellan rader',t]],v=>{const m=selection(c.cell),rows=v.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(r=>r.split('\t')),width=Math.max(...rows.map(r=>r.length));if(!plainGrid(m)||rows.length+m.y>500||width+m.x>80){message('Tabelltext','Använd en vanlig tabell med högst 500 rader och 80 kolumner.');return}
    const total=Math.max(m.grid[0].length,m.x+width);for(const row of m.table.rows)while(row.cells.length<total)row.append(empty(row.cells[0].localName));while(m.table.rows.length<m.y+rows.length){const row=m.table.insertRow();for(let i=0;i<total;i++)row.append(empty())}
    rows.forEach((row,j)=>row.forEach((v,i)=>{const dest=m.table.rows[j+m.y].cells[i+m.x];dest.textContent=v;if(!v)dest.append(node('br'))}));finish(m,c.cell)
  },'Klistra in','Texten ersätter cellinnehåll från den översta vänstra cellen i markeringen.')},hasCell);
  add('transpose',c=>{const m=model(c.cell);const body=node('tbody');for(let i=0;i<m.grid[0].length;i++){const row=body.insertRow();for(const cells of m.grid)row.append(cells[i])}m.table.replaceChildren(body);finish(m,c.cell)},c=>hasCell(c)&&plainGrid(model(c.cell)));
  document.addEventListener('pointerdown',e=>{if(!ed.contains(e.target)||e.button!==0)return;const cell=e.target.closest('td,th');
    if(cell&&!e.target.closest('img')&&(selecting||(e.shiftKey&&anchor&&anchor!==cell&&getTable(anchor)===getTable(cell)))){const start=(anchor&&getTable(anchor)===getTable(cell)&&e.shiftKey)?anchor:cell;select(start,cell);e.preventDefault();dragCells=true;ed.focus({preventScroll:true});return}
    if(cell){anchor=extent=cell;selecting=false;drawCells()}else resetCells()
  },true);
  document.addEventListener('pointermove',e=>{if(!dragCells)return;const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('td,th');if(cell&&getTable(cell)===getTable(anchor)&&cell!==extent){extent=cell;Edit.setObject(cell);drawCells()}});
  document.addEventListener('pointerup',()=>{if(dragCells){dragCells=false;drawCells()}});
  ed.addEventListener('keydown',e=>{if(!selecting||!ed.contains(extent))return;if(e.key==='Escape'){resetCells();return}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();Edit.execute('cellEmpty',Edit.capture(extent));return}
    const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(step&&e.shiftKey){e.preventDefault();const m=model(extent),p=m.places.get(extent),cell=m.grid[p.y+step[1]]?.[p.x+step[0]];if(cell){extent=cell;Edit.setObject(cell);drawCells()}}
  });
  const placement=[['inline','I textlinjen'],['left','Vänster – text till höger'],['right','Höger – text till vänster'],['center','Centrerad – text ovanför och under']];
  function placementGrid(img,accept){
    const grid=node('div',undefined,'layout-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','Bildplacering');
    const short={inline:'I textlinjen',left:'Vänster',right:'Höger',center:'Centrerad'};
    for(const [key,label] of placement){
      const choice=button('',()=>accept(key),'wrap-choice');
      choice.title=label;choice.setAttribute('aria-label',label);choice.dataset.layout=key;choice.setAttribute('aria-pressed',String(key===(img.dataset.wrap||'inline')));
      const diagram=node('span',undefined,'layout-thumb '+key);diagram.setAttribute('aria-hidden','true');diagram.append(node('i'));choice.append(diagram,node('span',short[key]));grid.append(choice)
    }return grid
  }
  function place(img,value){
    if(value==='inline')delete img.dataset.wrap;else img.dataset.wrap=value;
    for(const b of $('panelContent').querySelectorAll('.wrap-choice'))b.setAttribute('aria-pressed',String(b.dataset.layout===value));
    changed();showImage(img)
  }
  add('imageLayout',c=>{section('Bildplacering och textbrytning').append(placementGrid(c.img,key=>{dialog.close();place(c.img,key)}))},c=>!!c.img);
  function renderImage(){
    frame=0;if(!chosen||!ed.contains(chosen)){outline.hidden=true;return}
    const r=chosen.getBoundingClientRect(),view=$('desk').getBoundingClientRect();outline.hidden=r.right<=view.left||r.left>=view.right||r.bottom<=view.top||r.top>=view.bottom;
    outline.style.clipPath='inset('+[view.top-r.top,r.right-view.right,r.bottom-view.bottom,view.left-r.left].map(n=>Math.max(-8,n)+'px').join(' ')+')';
    Object.assign(outline.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'})
  }
  function queue(){if(!frame)frame=requestAnimationFrame(renderImage)}
  function showImage(img){chosen=img;Edit.setObject(img);queue()}
  function caret(x,y){const r=document.caretRangeFromPoint?.(x,y);return r&&ed.contains(r.startContainer)?r:null}
  function drop(img,r,copy=false){
    if(!r||img.contains(r.startContainer)||!ed.contains(img))return;
    if(copy)img=img.cloneNode(true);r.collapse(true);r.insertNode(img);Edit.after(img);changed();img.click();showImage(img)
  }
  for(const corner of ['nw','ne','sw','se']){
    const handle=button('',()=>{},'scale-grip '+corner);handle.setAttribute('aria-label','Ändra bildstorlek '+({nw:'uppe till vänster',ne:'uppe till höger',sw:'nere till vänster',se:'nere till höger'})[corner]);outline.append(handle);
    handle.onpointerdown=e=>{if(e.button!==0||!chosen)return;e.preventDefault();const r=chosen.getBoundingClientRect(),w=chosen.offsetWidth||chosen.width;gesture={type:'resize',img:chosen,x:e.clientX,y:e.clientY,w,h:chosen.offsetHeight||chosen.height,scale:r.width/w,corner,id:e.pointerId};handle.setPointerCapture(e.pointerId)};
    handle.onkeydown=e=>{if(!chosen||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const w=chosen.offsetWidth,step=['ArrowUp','ArrowRight'].includes(e.key)?8:-8;resizeImage(chosen,w+step,chosen.offsetHeight/w);changed();queue()}
  }
  function resizeImage(img,w,ratio){const max=Math.max(24,(img.closest('td,th')||ed).clientWidth-4);img.width=Math.max(16,Math.min(max,Math.round(w)));img.height=Math.max(1,Math.round(img.width*ratio))}
  ed.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.tagName!=='IMG')return;e.preventDefault();resetCells();const img=e.target;img.click();showImage(img);gesture={type:'move',img,x:e.clientX,y:e.clientY,id:e.pointerId};img.setPointerCapture(e.pointerId)});
  document.addEventListener('pointermove',e=>{const g=gesture;if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(g.type==='resize'){
    const a=dx*(g.corner.endsWith('w')?-1:1),b=dy*(g.corner.startsWith('n')?-1:1)*g.w/g.h;
    resizeImage(g.img,g.w+(Math.abs(a)>Math.abs(b)?a:b)/g.scale,g.h/g.w);renderImage()
    }else if(Math.hypot(dx,dy)>4||g.moved){g.moved=true;const r=caret(e.clientX,e.clientY);dropMark.hidden=!r;if(r){const box=r.getBoundingClientRect();Object.assign(dropMark.style,{left:box.x+'px',top:box.y+'px',height:Math.max(14,box.height)+'px'})}}
  });
  const ghost=node('img',undefined,'drag-preview');ghost.alt='';ghost.hidden=true;document.body.append(ghost);
  function targetRange(x,y){const r=caret(x,y);if(r)return r;const box=ed.getBoundingClientRect();if(x<box.left||x>box.right||y<box.top||y>box.bottom)return null;const end=document.createRange();end.selectNodeContents(ed);end.collapse(false);return end}
  function indicator(r){dropMark.hidden=!r;if(!r)return;const el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,at=r.getBoundingClientRect(),b=at.height?at:el.getBoundingClientRect();Object.assign(dropMark.style,{left:b.left+'px',top:b.top+'px',height:Math.min(40,Math.max(16,b.height))+'px'})}
  function scrollEdge(y){const desk=$('desk'),b=desk.getBoundingClientRect();if(y<b.top+34)desk.scrollBy({top:-23,behavior:'instant'});else if(y>b.bottom-34)desk.scrollBy({top:23,behavior:'instant'})}
  document.addEventListener('pointermove',e=>{if(gesture?.type!=='move'||!gesture.moved)return;scrollEdge(e.clientY);if(ghost.hidden){ghost.src=gesture.img.src;ghost.hidden=false}ghost.style.left=e.clientX+15+'px';ghost.style.top=e.clientY+12+'px';indicator(targetRange(e.clientX,e.clientY))});
  function endGesture(e){const g=gesture;if(!g||e.pointerId!==g.id)return;gesture=null;ghost.hidden=true;dropMark.hidden=true;
    if(g.type==='resize'){if(e.type==='pointercancel'){g.img.width=g.w;g.img.height=g.h}else{changed();g.img.click()}}else if(g.moved&&e.type!=='pointercancel')drop(g.img,targetRange(e.clientX,e.clientY),e.ctrlKey);queue()}
  document.addEventListener('pointerup',endGesture);document.addEventListener('pointercancel',endGesture);
  ed.addEventListener('dragstart',e=>{if(e.target.tagName==='IMG')e.preventDefault()});
  const desk=$('desk');function isFiles(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')}
  desk.addEventListener('dragover',e=>{if(!isFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';ed.classList.add('drop-active');scrollEdge(e.clientY);indicator(targetRange(e.clientX,e.clientY))},true);
  function noDrop(){dropMark.hidden=true;ed.classList.remove('drop-active')}
  desk.addEventListener('dragleave',e=>{if(!desk.contains(e.relatedTarget))noDrop()});
  desk.addEventListener('drop',protect(async e=>{if(!isFiles(e))return;noDrop();const files=[...e.dataTransfer.files];if(!files.length||!files.some(f=>f.type.startsWith('image/')))return;
    e.preventDefault();e.stopImmediatePropagation();if(files.length>25)throw Error('Släpp högst 25 bilder per gång.');if(files.some(f=>!f.type.startsWith('image/')))throw Error('Släpp endast bildfiler när du infogar flera bilder.');
    const id=doc.id,r=targetRange(e.clientX,e.clientY);if(!r){notify('Släpp bilderna innanför dokumentets skrivyta.');return}
    const group=document.createDocumentFragment();let last;for(const f of files){last=await prepareImage(f);group.append(last)}
    if(doc.id!==id||!ed.contains(r.startContainer))return;r.collapse(true);r.insertNode(group);Edit.after(last);changed();last.click();notify(files.length===1?'Bilden har infogats.':files.length+' bilder har infogats.')
  }),true);
  ed.addEventListener('click',e=>{if(e.target.tagName==='IMG')showImage(e.target);else{chosen=null;queue()}});
  document.addEventListener('scroll',queue,true);window.addEventListener('resize',queue);new ResizeObserver(queue).observe(ed);
  for(const event of ['draftmounted','historyrestored'])document.addEventListener(event,()=>{chosen=gesture=null;ghost.hidden=true;dropMark.hidden=true;resetCells();queue()});
  document.addEventListener('objecttools',e=>{const {mode,picked,panelBody}=e.detail;
    if(mode==='image'){const area=node('section',undefined,'wrap-panel');area.append(node('h3','Textbrytning'),placementGrid(picked,key=>place(picked,key)));panelBody.prepend(area);return}
    const buttons=node('div',undefined,'surface-tools'),items=['cellMode','cellColumn','cellErase','cellEmpty','cellPaint','cellCopy','cellPaste','transpose'];
    const c=Edit.capture(picked);for(const id of items){const label=Object.values(directTools).flat().find(a=>a[0]===id)[1];const b=button(label,protect(()=>Edit.execute(id,mode==='table'&&selecting&&ed.contains(extent)&&getTable(extent)===getTable(picked)?Edit.capture(extent):c)));b.disabled=!Edit.actions.get(id)?.allowed(c);buttons.append(b)}
    if(mode==='table'){const status=node('small',selecting&&ed.contains(extent)?selection(extent).list.length+' markerade celler':'Skift+klick markerar flera celler.');status.id='cellStatus';buttons.prepend(status)}
    panelBody.prepend(buttons)
  });
  for(const [id,key] of [['headText','header'],['footText','footer']]){
    const input=$(id);input.oninput=()=>{doc.layout[key]=input.value;editKind='typing';changed()};input.onblur=()=>applyLayout();
    input.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();ed.focus()}else if(e.ctrlKey&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();undoRedo(e.key.toLowerCase()==='z'&&!e.shiftKey);input.focus()}}
  }
  const emojiGroups={'Respons':[['⭐','stjärna'],['🌟','lysande'],['👍','tumme upp'],['👏','applåd'],['💡','idé'],['🎯','mål'],['✅','klart'],['💬','kommentar'],['💪','styrka'],['🙌','bra jobbat']],'Känslor':[['😀','glad'],['🙂','nöjd'],['🤔','funderar'],['😮','förvånad'],['😅','lättad'],['❤️','hjärta'],['👀','titta'],['🧠','hjärna']],'Skola':[['📖','läs'],['✏️','skriv'],['📝','anteckning'],['🔎','undersök'],['🗓️','kalender'],['⏱️','tid'],['📌','viktigt'],['⚖️','rättvisa'],['🌍','jord'],['🗳️','val'],['🧩','pussel'],['🤝','samarbete']]};
  add('emoji',c=>{section('Infoga emoji');const q=textbox(),list=node('div',undefined,'emoji-results');q.placeholder='Sök till exempel mål eller läs';body.append(field('Sök emoji',q),list);function render(){list.replaceChildren();for(const [group,items] of Object.entries(emojiGroups)){const found=items.filter(([ch,name])=>(group+' '+name+ch).toLocaleLowerCase('sv').includes(q.value.toLocaleLowerCase('sv')));if(!found.length)continue;list.append(node('strong',group));const g=node('div',undefined,'symbol-grid');for(const [ch,name] of found){const b=button(ch,()=>{dialog.close();Edit.text(c,ch)});b.title=name;b.setAttribute('aria-label',name);g.append(b)}list.append(g)}if(!list.children.length)list.append(node('p','Inga träffar.'))}q.oninput=render;render();q.focus()});
  add('textSettings',c=>{
    const at=Edit.chunks(c)[0].n.parentElement,cs=getComputedStyle(at),size=textbox(),color=textbox(),font=opts([['','Behåll nuvarande'],...['Aptos','Arial','Calibri','Cambria','Georgia','Verdana','Times New Roman']]),bold=opts([['','Behåll nuvarande'],['bold','Fet'],['normal','Normal']]),style=opts([['','Behåll nuvarande'],['italic','Kursiv'],['normal','Rak']]);
    size.type='number';size.min=5;size.max=200;size.step=.5;size.placeholder=(Math.round(parseFloat(cs.fontSize)*.75*2)/2)+' pt';color.type='color';color.value='#'+(cs.color.match(/\d+/g)||[0,0,0]).slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join('');
    let useColor=false;color.oninput=color.onchange=()=>useColor=true;
    form('Formatera markerad text',[['Storlek i punkter',size],['Textfärg',color],['Typsnitt',font],['Vikt',bold],['Stil',style]],(pt,col,f,b,i)=>{const props={};if(pt)props.fontSize=pt+'pt';if(useColor)props.color=col;if(f)props.fontFamily=f;if(b)props.fontWeight=b;if(i)props.fontStyle=i;if(Object.keys(props).length)Edit.changeText(c,el=>Object.assign(el.style,props),true)})
  },Edit.selected);
  return {select,selection,drop,place,resizeImage,model,plainGrid,finish,resetCells,activeCell:cell=>selecting&&ed.contains(extent)&&getTable(cell)===getTable(extent)?extent:cell}
})();
