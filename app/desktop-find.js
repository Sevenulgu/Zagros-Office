'use strict';
const DesktopFind=(()=>{
  const bar=node('section',undefined,'desktop-find');bar.id='findBar';bar.setAttribute('role','search');
  const row=node('div',undefined,'find-row'),replaceRow=node('div',undefined,'find-row');
  const query=Edit.textbox(),replacement=Edit.textbox(),feedback=node('span',undefined,'find-status'),location=node('span',undefined,'find-location');
  query.id='findQuery';query.type='search';query.placeholder='Sök efter …';query.setAttribute('aria-label','Sök efter');
  replacement.type='text';replacement.placeholder='Ersätt med …';replacement.setAttribute('aria-label','Ersätt med');
  feedback.setAttribute('role','status');location.setAttribute('aria-live','off');
  let tools=null,hits=[],index=0,stale=false,lastDoc=null,lastQuery='',timer;
  function control(label,glyph,action){const b=button('',action,undefined,glyph);b.type='button';b.setAttribute('aria-label',label);b.title=label;return b;}
  const prev=control('Föregående träff','chevron-left',()=>step(-1)),next=control('Nästa träff','chevron-right',()=>step(1));
  const dismiss=control('Stäng sökningen (Esc)','x',()=>close(true));
  const swap=button('Ersätt',()=>{replaceRow.hidden=!replaceRow.hidden;swap.setAttribute('aria-expanded',String(!replaceRow.hidden));(replaceRow.hidden?query:replacement).focus();});
  const opts=node('div',undefined,'find-options');opts.hidden=true;
  function flag(label){const l=node('label'),i=node('input');i.type='checkbox';l.append(i,label);opts.append(l);i.onchange=()=>refresh(true);return i;}
  const exact=flag('Matcha gemener och versaler'),whole=flag('Endast hela ord');
  const options=control('Sökalternativ','settings-2',()=>{opts.hidden=!opts.hidden;options.setAttribute('aria-expanded',String(!opts.hidden));});options.setAttribute('aria-expanded','false');
  const single=button('Ersätt träff',()=>replace(false)),all=button('Ersätt alla',()=>replace(true));
  const lead=icon('search');lead.setAttribute('aria-hidden','true');
  row.append(lead,query,prev,next,feedback,location,swap,options,dismiss);replaceRow.append(replacement,single,all);bar.append(row,replaceRow,opts);
  function pattern(s,flags={}){const escaped=s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    return new RegExp((flags.whole?'(?<![\\p{L}\\p{M}\\p{N}_])':'')+escaped+(flags.whole?'(?![\\p{L}\\p{M}\\p{N}_])':''),flags.exact?'gu':'giu');}
  function clear(){SearchMark.clear();document.querySelector('.search-note-preview')?.remove();document.querySelectorAll('.find-target').forEach(el=>el.classList.remove('find-target'));}
  function show(reveal){
    const hit=hits[index];prev.disabled=next.disabled=single.disabled=all.disabled=!hit;
    feedback.textContent=!query.value?'':hit?'Träff '+(index+1)+' av '+hits.length:'Inga träffar.';
    location.textContent=hit?.label||'';location.title=location.textContent;
    if(reveal){clear();if(hit)tools.reveal(hit,hits);}
  }
  function refresh(reveal,keep=false){
    if(!tools)return;clearTimeout(timer);stale=false;
    hits=query.value?tools.search(query.value,{exact:exact.checked,whole:whole.checked}):[];
    index=keep?Math.min(index,Math.max(0,hits.length-1)):0;show(reveal);
  }
  function step(amount){if(stale)refresh(false,true);if(hits.length)index=(index+amount+hits.length)%hits.length;show(true);}
  function replace(every){
    if(!tools?.replace)return;if(stale)refresh(false,true);if(!hits.length)return;
    const at=index,list=every?[...hits].reverse():[hits[index]];
    tools.replace(list,replacement.value);refresh(false);index=Math.min(at,Math.max(0,hits.length-1));show(true);
    notify(list.length===1?'En träff ersattes.':list.length+' träffar ersattes.');
  }
  function open(driver,mode,seed){
    const same=!!tools&&tools.kind===driver.kind;
    if(!same){if(tools)close(false);tools=driver;query.value=seed||(lastDoc===doc.id?lastQuery:'');replacement.value='';
      const before=doc.layout.suite?document.querySelector('#suiteWorkspace .suite-surface'):$('workArea');before.before(bar);
      exact.checked=whole.checked=false;opts.hidden=true;options.setAttribute('aria-expanded','false');}
    bar.setAttribute('aria-label',driver.label);query.placeholder=driver.label+' …';
    swap.hidden=!driver.replace;replaceRow.hidden=mode!=='replace'||!driver.replace;swap.setAttribute('aria-expanded',String(!replaceRow.hidden));
    if(mode==='advanced'){opts.hidden=false;options.setAttribute('aria-expanded','true');}
    query.focus({preventScroll:true});query.select();refresh(true,same);
  }
  function close(returnFocus){
    if(!tools)return;clearTimeout(timer);if(stale&&returnFocus)refresh(false,true);
    const active=tools,hit=hits[index];lastQuery=query.value;lastDoc=doc.id;tools=null;hits=[];bar.remove();clear();
    if(returnFocus)active.finish(hit);
  }
  query.oninput=()=>refresh(true);
  bar.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'&&e.target===query){e.preventDefault();step(e.shiftKey?-1:1);}
    if(e.key==='Enter'&&e.target===replacement){e.preventDefault();replace(false);}
  });
  window.addEventListener('keydown',e=>{
    if(!tools||dialog.open||e.isComposing||document.querySelector('.slide-show'))return;
    if(e.key==='Escape'&&(bar.contains(e.target)||!e.target.closest('input,textarea,[contenteditable=true]'))){
      e.preventDefault();e.stopImmediatePropagation();close(bar.contains(e.target));return;
    }
    if(e.key==='F3'){e.preventDefault();e.stopImmediatePropagation();step(e.shiftKey?-1:1);}
  },true);
  document.addEventListener('draftleaving',()=>{close(false);lastDoc=null;});
  document.addEventListener('documentedited',()=>{
    if(!tools)return;stale=true;clearTimeout(timer);timer=setTimeout(()=>refresh(false,true),160);
  });
  return {open,close,pattern,contains:el=>bar.contains(el),isOpen:()=>!!tools};
})();

function desktopWorkFocus(){
  const kind=doc?.layout.suite?.kind;
  if(kind==='xlsx')document.querySelector('#suiteGrid .active-cell')?.focus({preventScroll:true});
  else if(kind==='pptx')(document.querySelector('.slide-stage .selected-object')||document.querySelector('.slides-index [aria-pressed=true]'))?.focus({preventScroll:true});
  else restore();
}
window.addEventListener('keydown',e=>{
  if(e.isComposing||dialog.open||document.querySelector('.slide-show'))return;
  if(e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key==='F1'){
    document.querySelector(doc.layout.suite?'#suiteDocumentTools .ribbon-fold':'#ribbonMeta .ribbon-fold')?.click();
    e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(e.key==='F6'){
    const roots=[document.querySelector('.topbar'),$('docTabs'),document.querySelector(doc.layout.suite?'.suite-ribbon':'.toolwrap'),$('findBar'),doc.layout.suite?document.querySelector('.suite-surface'):$('workArea')].filter(Boolean);
    const current=roots.findIndex(el=>el.contains(e.target)),dest=roots[(current+(e.shiftKey?-1:1)+roots.length)%roots.length];
    if(dest===roots.at(-1))desktopWorkFocus();else (dest.querySelector('.tab-label[aria-current=page],button.selected,#findQuery')||dest.querySelector('button'))?.focus();
    e.preventDefault();e.stopImmediatePropagation();
  }
  if(e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key==='Tab'){
    const tabs=[...document.querySelectorAll('#docTabs .tab-label')],i=tabs.findIndex(b=>b.hasAttribute('aria-current'));
    if(tabs.length>1)tabs[(i+(e.shiftKey?-1:1)+tabs.length)%tabs.length].click();
    e.preventDefault();e.stopImmediatePropagation();
  }
},true);
