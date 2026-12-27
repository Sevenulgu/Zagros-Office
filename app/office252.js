'use strict';
// UI preferences stay local. The native host alone downloads and verifies installers.
window.Zagros252=(()=>{
  const root=document.body, mode=()=>root.dataset.office||'word';
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  function tool(name,glyph,action){
    const b=button('',action,'mac-tool',glyph);
    b.title=name;b.setAttribute('aria-label',name);b.type='button';
    return b;
  }

  const tr=(sv,da)=>window.ZagrosDanish?da:sv;
  const badge=tool('Programuppdateringar','refresh-cw',()=>Work24.updates());
  const caption=node('span'),live=node('span',undefined,'update-announcement');
  live.setAttribute('role','status');live.setAttribute('aria-live','polite');
  badge.id='releaseNotice';badge.append(caption);
  badge.setAttribute('aria-haspopup','dialog');
  $('more').before(badge,live);
  root.classList.add('has-release');
  function release(tag,phase,message=''){
    const newer=/^\d+\.\d+\.\d+$/.test(tag)&&tag.localeCompare(PapyraRelease.version,'en',{numeric:true})>0;
    const state=phase==='checking'&&newer?'downloading':
      phase==='web'?(newer?'available':'current'):phase;
    const states={
      idle:['refresh-cw',tr('Status','Status'),tr('Kontrollera uppdateringar','Søg efter opdateringer')],
      off:['refresh-cw',window.chrome?.webview?tr('Av','Fra'):tr('Manuell','Manuel'),tr('Automatiska uppdateringar är avstängda','Automatiske opdateringer er slået fra')],
      checking:['refresh-cw',tr('Söker','Søger'),tr('Söker efter uppdateringar …','Søger efter opdateringer …')],
      downloading:['download',tr('Hämtar','Henter'),tr('Hämtar version ','Henter version ')+tag],
      current:['check',tr('Aktuell','Aktuel'),tr('Du har den senaste versionen.','Du har den nyeste version.')],
      available:['download',tr('Ny!','Ny!'),tr('Ny version · ','Ny version · ')+tag],
      access:['lock','GitHub',tr('Anslut GitHub för att kontrollera uppdateringar','Forbind GitHub for at søge efter opdateringer')],
      ready:['check',tr('Klar','Klar'),tr('Version ','Version ')+tag+tr(' är klar. Stäng Zagros Office för att installera.',' er klar. Luk Zagros Office for at installere.')],
      failed:['refresh-cw',tr('Försök','Prøv igen'),tr('Kontrollen misslyckades','Kontrollen mislykkedes')]
    };
    const [glyph,short,title]=states[state]||states.idle;
    const label=title+(state==='failed'&&message?' · '+message:'');
    if(live.textContent!==label)live.textContent=label;
    badge.dataset.phase=state;
    badge.title=label;badge.setAttribute('aria-label',tr('Uppdateringar','Opdateringer')+' · '+label);
    badge.querySelector('svg').replaceWith(icon(glyph));
    badge.dataset.tag=short;
    caption.textContent=state==='ready'||state==='available'?short+' · '+tag:short;
    const card=$('updateCard2511');
    if(card){
      card.dataset.phase=state;
      card.querySelector('svg').replaceWith(icon(glyph));
      card.querySelector('strong').textContent=title;
      const detail=card.querySelector('small');
      if(detail)detail.textContent='Zagros Office  ·  '+PapyraRelease.version+((state==='failed'||state==='access')&&message?'  ·  '+message:'');
      card.setAttribute('aria-busy',String(['checking','downloading'].includes(state)));
    }
  }
  release('',window.chrome?.webview||getItem('updates')==='yes'?'idle':'off');
  window.chrome?.webview?.addEventListener('message',e=>{
    if(typeof e.data!=='string')return;
    const parts=e.data.split('|');
    if(parts[0]==='updateState')parts.shift();
    else if(parts[0]==='updates')parts.splice(0,2);
    else return;
    const [enabled,,,message,tag,phase]=parts;
    if(enabled==='0')release('','off');
    else if(enabled==='1'&&phase)release(tag,phase,message);
  });

  // One personal set of shortcuts per editor. Preserve the existing editing selection.
  const quick=node('div',undefined,'mac-quick');
  quick.setAttribute('role','group');quick.setAttribute('aria-label','Snabbåtkomst');
  $('printDocument').after(quick);
  const primary={
    word:['Läs med radfokus','book-open',reader],
    xlsx:['Fokuscell','target',toggleCell],
    pptx:['Starta bildspel från början','slide-play',()=>SlideUI.presentFrom(0)]
  };
  const shared={
    open:['Öppna fil','folder-open',()=>$('open').click()],
    versions:['Versionshistorik','history',()=>ZagrosEnhancements.openSnapshots()],
    saveCopy:['Spara som…','download',protect(()=>saveFile(true))],
    pdf:['Exportera som PDF','file-type',()=>PapyraFiles.exportPdf()],
    theme:['Växla ljust och mörkt tema','sun',()=>ZagrosEnhancements.toggleTheme()],
    search:['Kommandopalett','command',()=>ZagrosEnhancements.openCommandPalette()]
  };
  function shortcuts(){
    const extra={
      word:['Försättsblad','file-text',()=>Zagros253.cover()],
      xlsx:['Snabbanalys','activity',()=>Zagros253.analysis()],
      pptx:['Starta med bildöversikt','layout-grid',()=>SlideUI.presentFrom(0,{overview:true})]
    };
    const tools254={
      word:['Ordna avsnitt','list-tree',Zagros254.sections],
      xlsx:['Datakort','table-2',()=>Zagros254.records()],
      pptx:['Åhörarkopior','printer',Zagros254.handouts]
    };
    const choices={main:primary[mode()],extra:extra[mode()],tool254:tools254[mode()],tool255:Zagros255.tools[mode()],tool256:Zagros256.tools[mode()],tool257:Zagros257.tools[mode()],tool258:Zagros258.tools[mode()],...shared};
    const key='quick252-'+mode();
    const picked=(getItem(key)??'main,open').split(',').filter(k=>Object.hasOwn(choices,k)).slice(0,3);
    const settings=tool('Anpassa snabbåtkomst','chevron-down',()=>{
      const area=section('Anpassa snabbåtkomst');
      const list=node('div',undefined,'quick-list');
      area.append(node('p','Välj upp till tre genvägar för den här programdelen. De visas i breda fönster.'),list);
      const inputs=[];
      function update(){
        const selected=inputs.filter(c=>c.checked);
        for(const c of inputs)c.disabled=!c.checked&&selected.length>=3;
        setItem(key,selected.map(c=>c.value).join(','));shortcuts();
      }
      for(const [id,[name,glyph]] of Object.entries(choices)){
        const row=node('label'),check=node('input');check.type='checkbox';check.value=id;
        check.checked=picked.includes(id);check.disabled=!check.checked&&picked.length>=3;
        check.onchange=update;inputs.push(check);row.append(check,icon(glyph),name);list.append(row);
      }
      area.append(button('Återställ standard',()=>{setItem(key,'main,open');shortcuts();dialog.close()}),
        button('Klar',()=>dialog.close(),'primary'));
    });
    quick.replaceChildren();
    for(const id of picked){
      const b=tool(...choices[id]);b.dataset.shortcut=id;b.onmousedown=e=>e.preventDefault();
      if(id==='main'&&mode()==='xlsx')b.setAttribute('aria-pressed',String(root.classList.contains('focus-cell')));
      quick.append(b);
    }
    quick.append(settings);
  }
  document.addEventListener('draftmounted',shortcuts);editorReady.then(shortcuts);

  function toggleCell(){
    const on=root.classList.toggle('focus-cell');
    setItem('focusCell',on?'yes':'no');
    for(const el of document.querySelectorAll('.mac-quick [data-shortcut=main],#toggleFocusCell'))
      el.setAttribute('aria-pressed',String(on));
  }
  root.classList.toggle('focus-cell',getItem('focusCell')==='yes');
  const tones={green:'Grön',blue:'Blå',amber:'Gul',violet:'Lila'};
  function cellColor(value){
    root.dataset.cross=Object.hasOwn(tones,value)?value:'green';
  }
  cellColor(getItem('focusTone'));
  function cellTools(){
    const b=button('Fokuscell',toggleCell,'','target');
    b.id='toggleFocusCell';b.setAttribute('aria-pressed',String(root.classList.contains('focus-cell')));
    const tone=PapyraSuite.select('Färg för fokuscell',Object.entries(tones),root.dataset.cross,v=>{
      cellColor(v);setItem('focusTone',v);
      if(!root.classList.contains('focus-cell'))toggleCell();
    });
    return [b,tone];
  }

  // Measure wrapped lines in the reading view. No spans or formatting enter the source.
  function reader(){
    const selection=getSelection();
    const selected=selection?.rangeCount&&ed.contains(selection.anchorNode)&&ed.contains(selection.focusNode)&&selection.toString().trim();
    const text=selected||ed.innerText.trim();
    if(!text){notify('Skriv eller öppna en text innan du startar radfokus.');return}
    const view=node('dialog'),bar=node('div',undefined,'read-tools'),viewport=node('div',undefined,'read-viewport');
    view.id='reader252';view.setAttribute('aria-label','Läs med radfokus');
    const page=node('div',undefined,'read-sheet'),article=node('article',text),mask=node('div',undefined,'read-window');
    const foot=node('div',undefined,'read-steps'),location=node('span');
    const close=tool('Stäng läsvyn','x',()=>view.close());
    const previous=tool('Föregående rad','chevron-up',()=>move(-1)),next=tool('Nästa rad','chevron-down',()=>move(1));
    let line=0,lines=[],height=0,frame=0;
    function choice(label,key,values,initial){
      const saved=getItem('reader252-'+key);
      const select=PapyraSuite.select(label,values,values.some(([v])=>v===saved)?saved:initial,v=>{
        setItem('reader252-'+key,v);apply();
      });
      return select;
    }
    const count=choice('Radfokus','count',[['1','En rad'],['3','Tre rader'],['5','Fem rader'],['0','Hela texten']],'3');
    const size=choice('Textstorlek','size',['18','22','26','32','40','48'].map(v=>[v,v+' px']),'26');
    const tone=choice('Pappersfärg','tone',[['paper','Vitt'],['warm','Sand'],['night','Natt']],root.dataset.theme==='dark'?'night':'warm');
    const spacing=choice('Textavstånd','spacing',[['normal','Normalt avstånd'],['wide','Ökat avstånd']],'normal');
    function show(){
      const n=+count.value;
      line=clamp(line,0,Math.max(0,lines.length-(n||1)));
      mask.hidden=!n||!lines.length;
      const last=Math.min(lines.length-1,line+n-1);
      previous.disabled=line===0;next.disabled=line+n>=lines.length;
      previous.hidden=next.hidden=!n;
      location.textContent=n?'Rad '+(line+1)+(last>line?'–'+(last+1):'')+' av '+lines.length:'Hela texten';
      if(mask.hidden)return;
      const start=lines[line],end=lines[last]+height;
      mask.style.top=start+'px';mask.style.height=end-start+'px';
      const center=(start+end)/2;
      if(start<viewport.scrollTop+16||end>viewport.scrollTop+viewport.clientHeight-16)
        viewport.scrollTop=Math.max(0,center-viewport.clientHeight/2);
    }
    function measure(){
      if(!view.open)return;
      height=parseFloat(getComputedStyle(article).lineHeight);
      const range=document.createRange();range.selectNodeContents(article);
      const origin=page.getBoundingClientRect().top;
      const progress=line/Math.max(1,lines.length-1);
      lines=[];
      for(const rect of range.getClientRects()){
        const y=rect.top-origin-(height-rect.height)/2;
        if(rect.width>0&&(!lines.length||y-lines.at(-1)>height/2))lines.push(y);
      }
      line=Math.round(progress*Math.max(0,lines.length-1));show();
    }
    function apply(){
      view.dataset.tone=tone.value;view.dataset.spacing=spacing.value;
      article.style.fontSize=size.value+'px';
      cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);
    }
    function move(delta){line+=delta;show()}
    view.addEventListener('keydown',e=>{
      if(e.target.matches('select')||!+count.value)return;
      const delta={ArrowDown:1,ArrowUp:-1,PageDown:+count.value,PageUp:-count.value,Home:-lines.length,End:lines.length}[e.key];
      if(typeof delta==='number'){e.preventDefault();e.stopPropagation();move(delta)}
    });
    article.onclick=e=>{
      if(!+count.value||!lines.length)return;
      const y=e.clientY-page.getBoundingClientRect().top-height/2;
      line=lines.reduce((best,p,i)=>Math.abs(p-y)<Math.abs(lines[best]-y)?i:best,0);show();
    };
    viewport.addEventListener('wheel',e=>{
      if(e.ctrlKey||!+count.value||!e.deltaY)return;
      e.preventDefault();move(Math.sign(e.deltaY));
    },{passive:false});
    bar.append(icon('book-open'),node('strong',selected?'Läs markering':'Radfokus'),count,size,spacing,tone,close);
    page.append(article,mask);viewport.append(page);foot.append(previous,location,next);
    view.append(bar,viewport,foot);root.append(view);
    const observer=new ResizeObserver(measure);
    view.onclose=()=>{observer.disconnect();cancelAnimationFrame(frame);view.remove()};
    view.showModal();view.tabIndex=-1;view.focus();apply();observer.observe(article);
  }

  // Magnify a region in the live slide show, including the optional audience window.
  function magnifier(wrap,surface,bar,audience){
    const lens=node('div',undefined,'present-pan');
    lens.hidden=true;wrap.append(lens);
    let scale=1,x=.5,y=.5,drag;
    const toggle=tool('Förstora bild (Z)','search',()=>set(scale===1?2:1));
    toggle.append(node('span','Förstora'));toggle.setAttribute('aria-pressed','false');
    const minus=tool('Minska förstoring','minus',()=>set(scale-.5));
    const plus=tool('Öka förstoring','plus',()=>set(scale+.5));
    const tools=node('div',undefined,'present-zoom'),level=node('span');
    tools.hidden=true;tools.append(minus,level,plus);bar.append(toggle,tools);
    function apply(){
      for(const canvas of [surface,audience]){
        if(!canvas)continue;
        canvas.style.transformOrigin=x*100+'% '+y*100+'%';
        canvas.style.scale=scale===1?'':String(scale);
      }
      for(const layer of wrap.querySelectorAll('.show-annotate')){
        layer.style.transformOrigin=surface.style.transformOrigin;layer.style.scale=surface.style.scale;
      }
    }
    function set(value){
      scale=clamp(value,1,4);
      const on=scale>1;
      if(!on)x=y=.5;
      wrap.classList.toggle('magnified',on);
      lens.hidden=tools.hidden=!on;plus.disabled=scale===4;
      toggle.setAttribute('aria-pressed',String(on));
      toggle.title=on?'Återställ bild (Z)':'Förstora bild (Z)';
      toggle.setAttribute('aria-label',toggle.title);
      toggle.lastChild.textContent=on?'Återställ':'Förstora';
      level.textContent=scale*100+' %';apply();
      wrap.closest('.slide-show')?.focus({preventScroll:true});
    }
    lens.onpointerdown=e=>{
      if(e.button!==0)return;
      lens.setPointerCapture(e.pointerId);
      drag={a:e.clientX,b:e.clientY,x,y};
    };
    lens.onpointermove=e=>{
      if(!drag||!lens.hasPointerCapture(e.pointerId))return;
      x=clamp(drag.x+(drag.a-e.clientX)/lens.clientWidth/(scale-1),0,1);
      y=clamp(drag.y+(drag.b-e.clientY)/lens.clientHeight/(scale-1),0,1);
      apply();
    };
    lens.onlostpointercapture=()=>{drag=null};
    lens.ondblclick=()=>set(1);
    lens.onwheel=e=>{if(e.deltaY){e.preventDefault();set(scale-Math.sign(e.deltaY)*.5)}};
    return key=>{
      if(key==='z')set(scale===1?2:1);
      else if(key==='+'||key==='=')set(scale+.5);
      else if(key==='-'&&scale>1)set(scale-.5);
      else if(key==='0'&&scale>1)set(1);
      else return false;
      return true;
    };
  }
  return {reader,release,cellTools,toggleCell,magnifier};
})();
