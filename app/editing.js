'use strict';
const Edit=(()=>{
  const groups=commandCatalog, actions=new Map(), blockSelector='p,h1,h2,h3,li,blockquote';
  let object=null;
  function capture(target,selection=range){
    const r=selection&&ed.contains(selection.commonAncestorContainer)?selection.cloneRange():null;
    const at=r?.startContainer,anchor=at?.nodeType===1?at:at?.parentElement;
    let el=target&&ed.contains(target)?target:anchor;
    if(!el||el===ed)el=(ed.contains(object)&&object)||ed.firstElementChild||ed;
    const p=el.closest(blockSelector), candidates=r&&!r.collapsed?[...ed.querySelectorAll(blockSelector)].filter(e=>r.intersectsNode(e)):[];
    const parents=new Set(candidates.map(e=>e.parentElement?.closest(blockSelector)));const blocks=candidates.length?candidates.filter(e=>!parents.has(e)):p?[p]:[];
    return {r,el,p,blocks,img:el.closest('img'),cell:el.closest('td,th'),link:el.closest('a'),list:el.closest('ol'),id:doc?.id}
  }
  for(const ev of ['draftmounted','historyrestored'])document.addEventListener(ev,()=>{object=null});
  ed.addEventListener('pointerdown',ev=>{object=ev.target.closest('img,td,th,a')});
  ed.addEventListener('keyup',e=>{if(!e.ctrlKey&&!e.altKey&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','Tab'].includes(e.key))object=null});
  function liveRange(){const sel=getSelection();return sel.rangeCount&&ed.contains(sel.anchorNode)&&ed.contains(sel.focusNode)?sel.getRangeAt(0).cloneRange():range}
  function current(){return capture(object?.isConnected?object:null,liveRange())}
  function setRange(r,scroll=false){range=r;restore();remember();if(scroll){const el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;el.scrollIntoView({block:'nearest'})}}
  function pick(el,collapsed=false){const r=document.createRange();r.selectNodeContents(el);if(collapsed)r.collapse(true);setRange(r);return r}
  function after(el){const r=document.createRange();r.setStartAfter(el);r.collapse(true);setRange(r)}
  function goto(el){pick(el,true);el.scrollIntoView({block:'center'})}
  function selectRun(c,kind){
    const host=c.p||c.cell;if(!host||!c.r)return;
    const nodes=[],walk=document.createTreeWalker(host,NodeFilter.SHOW_TEXT);let t;
    while(t=walk.nextNode())nodes.push(t);const str=nodes.map(n=>n.data).join('');
    if(!str.length)return;
    const prefix=document.createRange();prefix.selectNodeContents(host);
    try{prefix.setEnd(c.r.startContainer,c.r.startOffset)}catch{return}
    const offset=Math.min(prefix.toString().length,str.length-1);
    const segments=[...new Intl.Segmenter('sv',{granularity:kind}).segment(str)];
    const seg=segments.find(s=>offset>=s.index&&offset<s.index+s.segment.length);if(!seg)return;
    let pos=0;const r=document.createRange();for(const n of nodes){
      const end=pos+n.length;if(seg.index>=pos&&seg.index<end)r.setStart(n,seg.index-pos);
      const to=seg.index+seg.segment.length;if(to>pos&&to<=end)r.setEnd(n,to-pos);pos=end
    }setRange(r)
  }
  function chunks(c){
    if(!c.r||c.r.collapsed)return [];const text=[],walker=document.createTreeWalker(c.r.commonAncestorContainer,NodeFilter.SHOW_TEXT);
    let n=c.r.commonAncestorContainer.nodeType===3?c.r.commonAncestorContainer:walker.nextNode();
    while(n){if(c.r.intersectsNode(n)){const a=n===c.r.startContainer?c.r.startOffset:0,b=n===c.r.endContainer?c.r.endOffset:n.length;if(b>a)text.push({n,a,b})}n=walker.nextNode()}
    return text
  }
  function changeText(c,fn,asStyle=false){
    const parts=chunks(c),changedNodes=[];
    for(const {n,a,b} of parts){
      const piece=b<n.length?(n.splitText(b),n):n, slice=a?piece.splitText(a):piece;
      if(asStyle){const s=node('span');fn(s,slice);slice.replaceWith(s);s.append(slice)}
      else slice.data=fn(slice.data);changedNodes.push(slice)
    }
    if(changedNodes.length){const r=document.createRange();r.setStart(changedNodes[0],0);const last=changedNodes.at(-1);r.setEnd(last,last.length);setRange(r);changed()}
  }
  function sameParent(c){return c.blocks.length>0&&c.blocks.every((p,i,all)=>p.parentElement===all[0].parentElement&&(!i||all[i-1].nextElementSibling===p))}
  function opts(items){const s=node('select');for(const item of items){const [v,label]=Array.isArray(item)?item:[item,item];s.add(new Option(label,v))}return s}
  function textbox(value='',multiline=false){const x=node(multiline?'textarea':'input');x.value=value;if(multiline)x.rows=4;return x}
  function form(title,fields,run,accept='Tillämpa',hint=''){
    section(title);if(hint)body.append(node('p',hint,'dlg-note'));
    for(const [name,control] of fields)body.append(field(name,control));
    const apply=button(accept,protect(async()=>{
      for(const [,control] of fields)if(!control.reportValidity())return;
      dialog.close();await run(...fields.map(([,control])=>control.value))
    }),'primary');body.append(controls(button('Avbryt',()=>dialog.close()),apply));fields[0]?.[1].focus()
  }
  const writeClip=async text=>{try{await navigator.clipboard.writeText(text);notify('Kopierat.')}catch{const t=textbox(text,true);section('Kopiera texten').append(field('Tryck Ctrl+C för att kopiera',t),controls(button('Klar',()=>dialog.close(),'primary')));t.focus();t.select()}};
  function add(id,run,allowed=()=>true){if(actions.has(id))throw Error('Dubbelt kommando '+id);actions.set(id,{run,allowed})}
  async function execute(id,c=current()){
    const act=actions.get(id);if(!act||c.id!==doc?.id||!act.allowed(c))return;
    if(dialog.open)dialog.close();
    if(c.r&&ed.contains(c.r.commonAncestorContainer))range=c.r.cloneRange();
    await act.run(c);document.dispatchEvent(new CustomEvent("commandused",{detail:id}))
  }
  function cleanClone(el){const copy=el.cloneNode(true);
    for(const x of [copy,...copy.querySelectorAll('[data-bookmark],[data-comments]')]){delete x.dataset.bookmark;delete x.dataset.comments}
    return copy
  }
  function text(c,value){range=c.r;command('insertText',value)}
  function insertAfterBlock(c,el){if(c.p&&ed.contains(c.p)){c.p.after(el)}else ed.append(el);after(el);changed()}
  function noteData(p){try{const data=JSON.parse(p.dataset.comments||'[]');return Array.isArray(data)?data:[]}catch{return []}}
  const selected=c=>!!c.r&&!c.r.collapsed&&!!c.r.toString();
  return {groups,actions,capture,current,liveRange,setRange,selectRun,pick,after,goto,chunks,changeText,sameParent,opts,textbox,form,writeClip,add,execute,cleanClone,text,insertAfterBlock,noteData,selected,blockSelector,setObject:v=>{object=v}}
})();
