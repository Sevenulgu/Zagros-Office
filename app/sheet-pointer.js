'use strict';
const SheetPointer=(()=>{
  const C=SheetCalc;
  function attach(table,scroll,api){
    let drag=null,frame=0,lastTick=0,ignoreClick=false;
    const where=(x,y)=>document.elementFromPoint(x,y)?.closest('#suiteGrid td[data-cell],#suiteGrid th[data-row],#suiteGrid th[data-col]');
    function header(el){return el?.dataset.row?['row',+el.dataset.row]:el?.dataset.col?['col',+el.dataset.col]:null;}
    function edges(){
      const box=scroll.getBoundingClientRect(),grid=table.getBoundingClientRect();
      return {left:box.left,top:box.top,right:Math.min(box.left+scroll.clientWidth,grid.right),bottom:Math.min(box.top+scroll.clientHeight,grid.bottom)};
    }
    function paintTarget(){
      if(!drag)return;
      const box=edges(),corner=table.tHead.rows[0].cells[0].getBoundingClientRect();
      const x=Math.max(drag.kind==='header'&&drag.axis==='row'?box.left+1:corner.right+1,Math.min(drag.x,box.right-5));
      const y=Math.max(drag.kind==='header'&&drag.axis==='col'?box.top+1:corner.bottom+1,Math.min(drag.y,box.bottom-5));
      const el=where(x,y),p=el?.dataset.cell?C.coords(el.dataset.cell):null;
      if(drag.kind==='header'){
        const i=drag.axis==='row'?p?.row||Number(el?.dataset.row):p?.col||Number(el?.dataset.col);
        if(i&&drag.last!==i){drag.last=i;api.header(drag.axis,drag.anchor,i);}
      }else if(p&&drag.last!==el.dataset.cell){
        drag.last=el.dataset.cell;
        if(drag.kind==='fill'){drag.target=SheetFill.extension(drag.source,p);api.preview(drag.target?.rect);}
        else api.range(drag.anchor,drag.last);
      }
    }
    function tick(t){
      if(!drag||!table.isConnected||drag.kind==='size'){frame=0;return;}
      const rect=edges(),corner=table.tHead.rows[0].cells[0].getBoundingClientRect();
      if(t-lastTick>=85&&api.autoScroll()){
        const vx=drag.x>rect.right-18?1:drag.x<corner.right+8?-1:0;
        const vy=drag.y>rect.bottom-18?1:drag.y<corner.bottom+8?-1:0;
        if(vx&&!(drag.kind==='header'&&drag.axis==='row'))api.pan('col',vx);
        if(vy&&!(drag.kind==='header'&&drag.axis==='col'))api.pan('row',vy);
        if(vx||vy)paintTarget();lastTick=t;
      }
      frame=requestAnimationFrame(tick);
    }
    function cancelOnEscape(e){
      if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();release(true);}
    }
    function release(cancel=false){
      if(!drag)return;
      const d=drag;drag=null;window.removeEventListener('keydown',cancelOnEscape,true);cancelAnimationFrame(frame);frame=0;
      if(table.hasPointerCapture(d.id))table.releasePointerCapture(d.id);
      if(d.kind==='size'){api.sizePreview(null);if(!cancel&&d.moved)api.resize(d.axis,d.first,d.last,d.size);}
      else if(cancel){api.restore(d.original);}
      else if(d.kind==='fill'){api.preview(null);if(d.target)api.fill(d.source,d.target,d.copy);}
      else api.finish(true);
    }
    table.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.pointerType==='touch'||e.target.closest('input')||!e.isPrimary)return;
      const el=e.target.closest('td,th');if(!el)return;
      if(!el.dataset.cell&&!header(el)&&!e.target.closest('[data-select-used]'))return;
      const original=api.selection(),h=header(el),resize=e.target.closest('[data-resize]'),handle=e.target.closest('[data-fill-handle]');
      if((handle||resize)&&!api.writable())return;
      e.preventDefault();ignoreClick=true;
      if(e.target.closest('[data-select-used]')){api.used();api.finish(false);return;}
      const d={id:e.pointerId,x:e.clientX,y:e.clientY,original};
      if(resize){
        const [axis,i]=h,group=api.axisSelection(axis,i);
        Object.assign(d,{kind:'size',axis,first:group[0],last:group[1],index:i,base:api.size(axis,i),origin:axis==='row'?e.clientY:e.clientX});
      }else if(handle){Object.assign(d,{kind:'fill',source:api.bounds(),copy:e.ctrlKey||e.metaKey});}
      else if(h){const [axis,i]=h,anchor=e.shiftKey?api.axisAnchor(axis,i):i;
        Object.assign(d,{kind:'header',axis,anchor,last:i});api.header(axis,anchor,i);
      }else{const key=el.dataset.cell,anchor=e.shiftKey?original.start:key;Object.assign(d,{kind:'cells',anchor,last:key});api.range(anchor,key);el.focus({preventScroll:true});}
      if(h||handle)el.focus({preventScroll:true});
      drag=d;window.addEventListener('keydown',cancelOnEscape,true);
      // Leave ordinary clicks on their cell so the browser can deliver dblclick to it.
      if(d.kind==='fill')table.setPointerCapture(e.pointerId);
    });
    table.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const d=drag;d.x=e.clientX;d.y=e.clientY;d.copy=e.ctrlKey||e.metaKey;
      if(d.kind==='size'){
        const delta=(d.axis==='row'?d.y:d.x)-d.origin;if(!d.moved&&Math.abs(delta)<2)return;
        table.setPointerCapture(e.pointerId);d.moved=true;d.size=Math.round(Math.max(d.axis==='row'?12:18,Math.min(d.axis==='row'?545:1785,d.base+delta/api.zoom())));
        api.sizePreview(d);return;
      }
      if(e.buttons===1){table.setPointerCapture(e.pointerId);if(!frame)frame=requestAnimationFrame(tick);paintTarget();}
    });
    table.addEventListener('pointerup',protect(e=>{if(drag?.id===e.pointerId)release();}));
    table.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)release(true);});
    table.addEventListener('pointercancel',()=>release(true));
    table.addEventListener('pointerleave',e=>{if(drag&&e.buttons===1&&!table.hasPointerCapture(e.pointerId))table.setPointerCapture(e.pointerId);});
    table.addEventListener('click',e=>{
      if(ignoreClick&&e.detail){ignoreClick=false;return;}
      if(e.target.closest('input,[data-fill-handle],[data-resize]'))return;
      const el=e.target.closest('td,th'),h=header(el);
      if(h)api.header(h[0],h[1],h[1]);else if(el?.dataset.cell)api.range(e.shiftKey?api.selection().start:el.dataset.cell,el.dataset.cell);else if(el?.hasAttribute('data-select-used'))api.used();else return;
      api.finish(true);
    });
    table.addEventListener('dblclick',protect(e=>{
      if(e.target.closest('[data-resize]')){if(!api.writable())return;const [axis,i]=header(e.target.closest('th'));const [a,b]=api.axisSelection(axis,i);api.fit(axis,a,b);return;}
      if(e.target.closest('[data-fill-handle]'))return;
      const td=e.target.closest('td');if(td&&api.writable()&&!e.target.closest('input'))api.begin(td);
    }));
    function menu(e,keyboard){
      const el=e.target.closest('td,th');if(!el||e.target.closest('input'))return;
      const h=header(el),k=el.dataset.cell;if(!h&&!k)return;
      e.preventDefault();
      if(h){if(!api.hasHeader(h[0],h[1]))api.header(h[0],h[1],h[1]);}
      else if(!api.contains(k))api.range(k,k);
      api.finish(false);
      const box=el.getBoundingClientRect(),cmds=api.commands(h?.[0]);
      RibbonBridge.slideMenu(el,keyboard?box.left+8:e.clientX,keyboard?box.bottom:e.clientY,cmds,i=>protect(cmds[i].run)());
    }
    table.addEventListener('contextmenu',e=>{if(!e.shiftKey)menu(e,false);});
    table.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')menu(e,true);});
  }
  return {attach};
})();

