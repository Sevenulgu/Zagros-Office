// Workspace controls belong to the window. They never write to the open document.
window.ZagrosView=(()=>{
  const body=document.body, mode=()=>body.dataset.office||'word';
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  function control(label,glyph,action){
    const b=button('',action,'view-control',glyph);
    b.title=label;b.setAttribute('aria-label',label);
    return b;
  }

  // Keep the native light-dismiss and focus behavior of a popover.
  const menu=node('div'), opener=control('Dokumentmeny','chevron-down');
  menu.id='documentMenu';menu.popover='auto';
  menu.setAttribute('role','menu');menu.setAttribute('aria-label','Dokument');
  opener.id='documentOptions';opener.popoverTargetElement=menu;
  opener.setAttribute('aria-haspopup','menu');
  const nameBox=node('div',undefined,'document-name');
  $('title').before(nameBox);nameBox.append($('title'),opener);body.append(menu);
  function placeMenu(){
    const anchor=$('title').getBoundingClientRect();
    menu.style.left=limit(anchor.left+anchor.width/2-150,8,window.innerWidth-308)+'px';
    menu.style.top=anchor.bottom+22+'px';
  }
  function populate(){
    menu.replaceChildren(node('strong',$('title').value),node('small',$('saveStatus').textContent));
    function item(label,glyph,action){
      const b=button('',()=>{menu.hidePopover();action()},'document-item',glyph);
      b.setAttribute('role','menuitem');b.append(node('span',label));menu.append(b);
      return b;
    }
    item('Byt namn','pen-line',()=>{$('title').focus();$('title').select()});
    item('Spara som…','download',protect(()=>saveFile(true)));
    item('Öppna fil…','folder-open',()=>$('open').click());
    item('Versionshistorik','history',()=>ZagrosEnhancements.openSnapshots());
    const tabs=document.querySelectorAll('#docTabs .tab-label');
    if(tabs.length>1){
      menu.append(node('small','Öppna dokument','document-list'));
      for(const tab of tabs){
        const b=item(tab.textContent.trim(),null,()=>tab.click());
        const mark=tab.querySelector('.file-kind-icon');
        if(mark)b.prepend(mark.cloneNode(true));
        if(tab.closest('.active'))b.append(icon('check'));
      }
    }
    menu.scrollTop=0;placeMenu();
  }
  menu.addEventListener('beforetoggle',e=>{
    opener.setAttribute('aria-expanded',String(e.newState==='open'));
    if(e.newState==='open')populate();
  });
  menu.addEventListener('toggle',()=>{if(menu.matches(':popover-open'))menu.querySelector('button').focus()});
  menu.addEventListener('keydown',e=>{
    const list=[...menu.querySelectorAll('button')],i=list.indexOf(document.activeElement);
    const target={ArrowDown:(i+1)%list.length,ArrowUp:(i+list.length-1)%list.length,Home:0,End:list.length-1}[e.key];
    if(typeof target==='number'){e.preventDefault();e.stopPropagation();list[target].focus()}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();menu.hidePopover();opener.focus()}
  });
  menu.addEventListener('focusout',e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget))menu.hidePopover()});
  window.addEventListener('resize',()=>{if(menu.matches(':popover-open'))placeMenu()});
  document.addEventListener('draftleaving',()=>menu.hidePopover());

  // Both panels sit against the central grid track, even with mirrored layout.
  function separator(side,label,min){
    const handle=node('div',undefined,'view-divider '+side);
    const property='--preferred-'+side;
    const key=()=>'panel-'+mode()+'-'+side;
    const direction=()=>body.classList.contains('swap24')!==(side==='resources')?1:-1;
    const max=()=>Math.min(390,Math.floor(window.innerWidth*.26));
    const width=()=>Math.round(parseFloat(getComputedStyle(body).gridTemplateColumns.split(' ')[direction()>0?1:3]));
    handle.setAttribute('role','separator');handle.tabIndex=0;
    handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label',label);
    handle.setAttribute('aria-valuemin',min);
    handle.title=label+' · Dra eller använd piltangenterna. Dubbelklicka för standardbredd.';
    body.append(handle);
    function apply(value){
      if(value)handle.setAttribute('aria-valuenow',limit(value,min,max()));
      if(value)body.style.setProperty(property,limit(value,min,max())+'px');
      else body.style.removeProperty(property);
    }
    function restore(){apply(Number(getItem(key())))}
    function save(value){
      setItem(key(),value?String(limit(value,min,max())):'');
      restore();
    }
    function updateSize(){
      if(!handle.offsetWidth)return;
      handle.setAttribute('aria-valuemax',max());
      handle.setAttribute('aria-valuenow',width());
    }
    const observer=new ResizeObserver(updateSize);
    observer.observe(handle);observer.observe(body);
    document.addEventListener('draftmounted',updateSize);
    let drag;
    handle.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      handle.setPointerCapture(e.pointerId);
      drag={x:e.clientX,width:width(),id:e.pointerId};
      body.classList.add('panel-resizing');
    };
    handle.onpointermove=e=>{if(drag?.id===e.pointerId)apply(drag.width+(e.clientX-drag.x)*direction())};
    handle.onlostpointercapture=e=>{
      if(drag?.id!==e.pointerId)return;
      drag=null;body.classList.remove('panel-resizing');restore();
    };
    handle.onpointerup=e=>{if(drag?.id===e.pointerId && e.clientX!==drag.x)save(width())};
    handle.ondblclick=()=>save(0);
    handle.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(e.key==='Enter')save(0);
      else if(e.key==='Home')save(min);
      else if(e.key==='End')save(max());
      else save(width()+direction()*(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1:10));
    };
    window.addEventListener('resize',restore);
    document.addEventListener('draftmounted',restore);
    editorReady.then(restore);
  }
  separator('resources','Navigeringspanelens bredd',174);
  separator('support','Verktygspanelens bredd',196);

  const tools=node('div',undefined,'suite-view-tools');
  const notes=control('Talaranteckningar','notebook-pen',()=>showNotes(body.classList.contains('notes-folded')));
  notes.append(node('span','Anteckningar'));
  function showNotes(visible=true){
    body.classList.toggle('notes-folded',!visible);
    notes.setAttribute('aria-pressed',String(visible));
    setItem('fold-notes',visible?'0':'1');
  }
  showNotes(getItem('fold-notes')!=='1');
  const temporaryZoom=new WeakMap();
  const sheetZoom=s=>temporaryZoom.get(s)||s.zoom||100;
  const slider=node('input');slider.type='range';slider.min=50;slider.max=200;slider.step=1;
  slider.setAttribute('aria-label','Visningszoom');
  slider.oninput=()=>magnify(+slider.value);
  const reset=control('Återställ zoom',null,()=>magnify(null));
  const less=control('Zooma ut','minus',()=>step(-10)),more=control('Zooma in','plus',()=>step(10));
  tools.append(notes,less,slider,more,reset);
  function step(delta){magnify(limit(+slider.value+delta,50,200))}
  function magnify(value){
    if(mode()==='xlsx'){
      const s=doc.layout.suite.sheets[SheetUI.activeIndex()];
      if(value===null)temporaryZoom.delete(s);else temporaryZoom.set(s,value);
      $('suiteGrid').style.zoom=sheetZoom(s)/100;
    }else if(mode()==='pptx')SlideUI.setZoom(value===null?'fit':String(value));
    sync();
  }
  function sync(){
    const footer=document.querySelector('#suiteWorkspace .desktop-status');
    if(!footer||mode()==='word')return;
    if(tools.parentNode!==footer)footer.append(tools);
    const slides=mode()==='pptx';
    tools.hidden=slides?!$('speakerNotes'):!$('suiteGrid');
    if(tools.hidden)return;
    notes.hidden=!slides;
    const value=slides?SlideUI.getZoom():sheetZoom(doc.layout.suite.sheets[SheetUI.activeIndex()]);
    const pct=value==='fit'?100:Number(value);
    slider.value=pct;slider.setAttribute('aria-valuetext',pct+' %');
    less.disabled=pct<=50;more.disabled=pct>=200;
    reset.textContent=pct+' %';
    reset.title=slides?'Anpassa bilden till fönstret':'Återgå till bladets sparade zoom';
    reset.setAttribute('aria-label',reset.title);
    const select=$('suiteWorkspace').querySelector(slides?'select[aria-label="Bildzoom"],select[aria-label="Slidezoom"]':'select[aria-label="Zoom"]');
    if(select){
      select.querySelector('option[data-transient]')?.remove();
      if(![...select.options].some(o=>o.value===String(value))){
        const o=new Option(pct+' %',String(value));o.dataset.transient='1';select.add(o);
      }
      select.value=value;
    }
    window.Zagros2512?.syncStatusViews?.();
  }
  let wheel=0,last=0;
  document.addEventListener('wheel',e=>{
    if(!(e.ctrlKey||e.metaKey)||!e.deltaY||e.defaultPrevented)return;
    if(!e.target.closest('#desk,.slide-stage,.grid-scroll')||mode()!=='word'&&tools.hidden)return;
    e.preventDefault();
    if(e.timeStamp-last>180||Math.sign(wheel)!==Math.sign(e.deltaY))wheel=0;
    last=e.timeStamp;
    wheel+=e.deltaY*(e.deltaMode?40:1);
    if(Math.abs(wheel)<24)return;
    if(mode()==='word')$(wheel>0?'zoomOut':'zoomIn').click();
    else step(wheel>0?-10:10);
    wheel=0;
  },{passive:false});
  editorReady.then(sync);
  return {sync,showNotes,sheetZoom,clearZoom:s=>temporaryZoom.delete(s)};
})();
