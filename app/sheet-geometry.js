'use strict';
const SheetGeometry=(()=>{
  const X=OfficePackage;
  const limit=axis=>axis==='row'?1048576:16384;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const toPixels=(axis,v)=>axis==='row'?v*4/3:Math.floor(v*7+.5);
  const toUnits=(axis,v)=>axis==='row'?v*.75:Math.round(v/7*256)/256;
  const name=axis=>axis==='row'?'rowSizes':'columnSizes';
  function read(d){
    const root=d.documentElement,fmt=X.one(root,'sheetFormatPr'),rowSizes={},columnSizes={};
    for(const n of X.children(X.one(root,'sheetData'),'row'))if(n.hasAttribute('ht'))rowSizes[+n.getAttribute('r')]=+n.getAttribute('ht');
    for(const n of X.children(X.one(root,'cols'),'col')){
      if(!n.hasAttribute('width'))continue;
      const last=Math.min(16384,+n.getAttribute('max'));
      for(let i=Math.max(1,+n.getAttribute('min'));i<=last;i++)columnSizes[i]=+n.getAttribute('width');
    }
    return {rowSizes,columnSizes,defaultRow:parseFloat(fmt?.getAttribute('defaultRowHeight'))||20.25,defaultCol:parseFloat(fmt?.getAttribute('defaultColWidth'))||14};
  }
  function size(sheet,axis,i){
    const fallback=axis==='row'?(sheet.defaultRow||20.25):(sheet.defaultCol||14);
    return clamp(toPixels(axis,sheet[name(axis)]?.[i]??fallback),axis==='row'?12:18,axis==='row'?545:1785);
  }
  function resize(sheet,axis,pixels){
    const values={},sizes={...sheet[name(axis)]};
    for(const [key,px] of Object.entries(pixels)){
      const n=Number(key);
      if(!Number.isInteger(n)||n<1||n>limit(axis)||!Number.isFinite(px))throw Error('Ogiltigt rad- eller kolumnmått.');
      const value=toUnits(axis,clamp(px,axis==='row'?12:18,axis==='row'?545:1785));
      values[n]=sizes[n]=value;
    }
    return {...sheet,[name(axis)]:sizes,geometryChanges:[...(sheet.geometryChanges||[]),{axis,values}]};
  }
  function insert(sheet,axis,at,count){
    const sizes={};
    for(const [k,v] of Object.entries(sheet[name(axis)]||{})){
      const i=+k+(+k>=at?count:0);if(i>limit(axis))throw Error('En formaterad rad eller kolumn skulle hamna utanför bladet.');sizes[i]=v;
    }
    const next={...sheet,[name(axis)]:sizes,geometryChanges:[...(sheet.geometryChanges||[]),{axis,at,count}]};
    if(axis==='row')next.hiddenRows=(sheet.hiddenRows||[]).map(i=>i>=at?i+count:i);
    return next;
  }
  // Replay geometry edits on the source worksheet, preserving styles, grouping and visibility.
  function write(d,changes){
    if(!changes?.length)return;
    const root=d.documentElement,data=X.one(root,'sheetData');
    const rows=new Map(X.children(data,'row').map(n=>[+n.getAttribute('r'),n]));
    function rowAt(i){if(!rows.has(i))rows.set(i,X.el(data,'s','row',{r:i}));return rows.get(i);}
    let cols=X.one(root,'cols'),columns;
    function attributes(n,omit){return Object.fromEntries([...n.attributes].filter(a=>!omit.includes(a.name)).map(a=>[a.name,a.value]));}
    function applyRow(op){
      if(op.values){for(const [k,ht] of Object.entries(op.values)){const n=rowAt(+k);n.setAttribute('ht',ht);n.setAttribute('customHeight','1');}return;}
      for(const [i,n] of [...rows].sort((a,b)=>b[0]-a[0])){
        if(i<op.at)continue;
        const attrs=attributes(n,['r','spans']);
        if(Object.keys(attrs).length&&i+op.count>limit('row'))throw Error('En formaterad rad skulle hamna utanför bladet.');
        for(const [key,v] of Object.entries(attrs)){rowAt(i+op.count).setAttribute(key,v);n.removeAttribute(key);}
      }
    }
    function applyCol(op){
      if(!columns){columns=new Map();
        for(const n of X.children(cols,'col')){const attrs=attributes(n,['min','max']);for(let i=Math.max(1,+n.getAttribute('min'));i<=Math.min(limit('col'),+n.getAttribute('max'));i++)columns.set(i,attrs);}}
      if(op.values){for(const [k,width] of Object.entries(op.values))columns.set(+k,{...columns.get(+k),width:String(width),customWidth:'1'});}
      else{for(const [i,attrs] of [...columns].sort((a,b)=>b[0]-a[0]))if(i>=op.at){if(i+op.count>limit('col'))throw Error('En formaterad kolumn skulle hamna utanför bladet.');columns.delete(i);columns.set(i+op.count,attrs);}}
    }
    for(const op of changes)if(op.axis==='row')applyRow(op);else applyCol(op);
    if(columns){
      if(!cols)cols=X.el(root,'s','cols',{},data);
      X.children(cols,'col').forEach(c=>c.remove());let last,lastAttrs='';
      for(const [i,attrs] of [...columns].sort((a,b)=>a[0]-b[0])){
        const key=JSON.stringify(attrs);
        if(last&&+last.getAttribute('max')===i-1&&lastAttrs===key)last.setAttribute('max',i);
        else last=X.el(cols,'s','col',{min:i,max:i,...attrs});
        lastAttrs=key;
      }
    }
  }
  function fit(sheet,axis,first,last,book,format,display){
    const context=document.createElement('canvas').getContext('2d'),calc=SheetCalc.engine(book),values={};
    for(let i=first;i<=last;i++)values[i]=axis==='row'?24:Math.max(28,SheetCalc.colName(i).length*9+14);
    for(const [key,cell] of Object.entries(sheet.cells)){
      const p=SheetCalc.coords(key),i=axis==='row'?p.row:p.col;if(i<first||i>last)continue;
      const text=display(calc(sheet,key),cell);if(!text)continue;
      const f=format(cell),px=(f.size||10)*4/3;context.font=(f.bold?'bold ':'')+(f.italic?'italic ':'')+px+'px "'+(f.font||'Segoe UI')+'"';
      const widths=text.split(/\r?\n/).map(s=>context.measureText(s).width);
      if(axis==='col')values[i]=Math.max(values[i],...widths.map(w=>Math.ceil(w)+16));
      else{const usable=Math.max(1,size(sheet,'col',p.col)-14),lines=widths.reduce((n,w)=>n+(f.wrap?Math.max(1,Math.ceil(w/usable)):1),0);
        values[i]=Math.max(values[i],Math.ceil(lines*px*1.35)+8);}
    }
    return values;
  }
  return {read,size,resize,insert,write,fit,limit};
})();

