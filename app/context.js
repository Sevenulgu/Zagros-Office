'use strict';
const RibbonBridge=(()=>{
  const names=new Map(Object.values(commandCatalog).flat()),menu=$('contextMenu');
  const glyphsByGroup=['type','pilcrow','file-text','list-tree','table-2','image'];
  let pending=null,menuContext=null,menuTrigger=null;
  function close(restoreFocus=false){if(menu.hidden)return;menu.hidden=true;menu.replaceChildren();if(restoreFocus&&menuContext?.r&&ed.contains(menuContext.r.commonAncestorContainer))Edit.setRange(menuContext.r);if(restoreFocus&&menuTrigger?.isConnected)menuTrigger.focus();menuContext=null;menuTrigger=null}
  function palette(c=Edit.current(),initial=''){
    close();section('Sök funktioner');const box=node('div',undefined,'cmd-browser'),q=node('input');q.type='search';q.setAttribute('aria-label','Sök funktion');q.placeholder='Sök efter en funktion …';
    let active=initial||Object.keys(commandCatalog)[0];const tabs=node('div',undefined,'cmd-categories'),list=node('div',undefined,'cmd-results');list.setAttribute('aria-live','polite');
    function render(){
      tabs.replaceChildren();list.replaceChildren();const query=q.value.trim().toLocaleLowerCase('sv');
      Object.entries(commandCatalog).forEach(([key,items],i)=>{
        const b=button(key,()=>{active=key;q.value='';render()},'category',glyphsByGroup[i]||'book-open');b.setAttribute('aria-pressed',String(!query&&active===key));tabs.append(b);
        if(!query&&key!==active)return;
        for(const [id,label] of items){if(query&&!label.toLocaleLowerCase('sv').includes(query)&&!key.toLocaleLowerCase('sv').includes(query))continue;
          const act=Edit.actions.get(id);const control=button(label,protect(()=>Edit.execute(id,c)),'cmd-choice');control.dataset.action=id;
          control.disabled=!act.allowed(c);if(control.disabled)control.title='Placera markören i rätt objekt eller markera text i dokumentet.';list.append(control)}
      });
      if(!list.children.length)list.append(node('p','Ingen funktion matchar sökningen.','dlg-note'))
    }
    q.oninput=render;q.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('button:not(:disabled)')?.focus()}if(e.key==='Enter'&&list.querySelectorAll('button:not(:disabled)').length===1)list.querySelector('button:not(:disabled)').click()};
    const pane=node('div',undefined,'cmd-pane');pane.append(tabs,list);box.append(q,pane);body.append(box);render();tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});q.focus()
  }
  function mini(id,label,glyph,c){const b=button('',()=>{close();if(c.r)range=c.r;command(id)},'quick-format',glyph);b.title=label;b.setAttribute('aria-label',label);b.setAttribute('role','menuitem');b.onmousedown=e=>e.preventDefault();return b}
  function menuRow(text,fn,glyph,shortcut,allowed=true){
    const b=button('',protect(async()=>{close();await fn()}),'menu-row',glyph);b.append(node('span',text));b.setAttribute('role','menuitem');if(shortcut)b.append(node('kbd',shortcut));b.disabled=!allowed;menu.append(b);return b
  }
  function action(id,c,glyph,shortcut){const act=Edit.actions.get(id);return menuRow(names.get(id),()=>Edit.execute(id,c),glyph,shortcut,act.allowed(c))}
  function separator(){const line=node('div',undefined,'menu-rule');line.setAttribute('role','separator');menu.append(line)}
  function clipboardRange(c){if(c.img){const r=document.createRange();r.selectNode(c.img);return r}return c.r}
  function clipboardCommand(c,cmd){const r=clipboardRange(c);if(!r)return;Edit.setRange(r);if(document.execCommand(cmd)){if(cmd==='cut')changed();return}notify('Tryck '+(cmd==='cut'?'Ctrl+X':'Ctrl+C')+' för att '+(cmd==='cut'?'klippa ut.':'kopiera.'))}
  async function paste(c){
    try{const data=await navigator.clipboard.read();if(doc.id!==c.id)return;range=c.r;
      for(const item of data){if(item.types.includes('text/html')){const html=cleanPaste(await (await item.getType('text/html')).text());if(html.trim()&&doc.id===c.id){range=c.r;insertHTML(html);return}}
        if(item.types.includes('text/plain')){Edit.text(c,await(await item.getType('text/plain')).text());return}
        const img=item.types.find(t=>/^image\/(png|jpeg|webp|gif)$/.test(t));if(img){await insertImage(await item.getType(img));return}}notify('Urklippet saknar text eller bild.')
    }catch{if(c.r)Edit.setRange(c.r);notify('Tryck Ctrl+V för att klistra in vid markören.')}
  }
  function show(c,x,y,keyboard=false,point=c.r){
    close();menuContext=c;
    const hdr=node('div',undefined,'menu-heading');hdr.append(icon(c.img?'image':c.link?'link':c.cell?'table-2':'pen-line'),node('strong',c.img?'Bild':c.link?'Länk':c.cell?'Tabellcell':Edit.selected(c)?'Markerad text':'Text'));menu.append(hdr);
    if(!c.img&&point){
      const suggestions=node('div',undefined,'context-spelling');menu.append(suggestions);
      Spelling.menuItems(point,(word,apply)=>{
        if(!suggestions.childElementCount)suggestions.append(node('small','Stavningsförslag'));
        const b=button(word,()=>{close();apply();},'menu-row','spell-check');
        b.setAttribute('role','menuitem');suggestions.append(b);positionMenu(x,y,false);
      },()=>!menu.hidden&&suggestions.isConnected);
    }
    if(!c.img){const quick=node('div',undefined,'context-mini');for(const [id,n,ic] of [['bold','Fetstil','bold'],['italic','Kursiv','italic'],['underline','Understrykning','underline'],['strikeThrough','Genomstrykning','strikethrough']])quick.append(mini(id,n,ic,c));menu.append(quick)}
    const hasSelection=!!c.img||!!c.r&&!c.r.collapsed;
    menuRow('Klipp ut',()=>clipboardCommand(c,'cut'),'between-horizontal-start','Ctrl+X',hasSelection);menuRow('Kopiera',()=>clipboardCommand(c,'copy'),'copy','Ctrl+C',hasSelection);
    menuRow('Klistra in',()=>paste(c),'clipboard-list','Ctrl+V');if(!c.img)action('plainPaste',c,'file-text');separator();
    if(c.img){action('imageLayout',c,'panels-top-left');for(const [id,ic] of [['swapImg','image'],['rotate','redo-2'],['flip','panel-right'],['saveImg','download']])action(id,c,ic);menuRow('Bildstorlek och bildtext',()=>c.img.click(),'settings-2')}
    else if(c.link){action('editLink',c,'link');action('copyLink',c,'copy');action('unlink',c,'trash-2');if(c.p)action('note',c,'notebook-pen')}
    else if(c.cell){if(Edit.selected(c))action('textSettings',c,'type');action('cellMode',c,'table-2');action('cellErase',c,'trash-2');action('mergeArea',c,'table-2');action('unmergeArea',c,'columns-3');for(const [id,ic] of [['rowBefore','rows-3'],['columnBefore','columns-3'],['merge','table-2'],['split','columns-3'],['sortTable','list-ordered']])action(id,c,ic);menuRow('Alla tabellverktyg',()=>{Edit.setObject(c.cell);c.cell.click()},'settings-2')}
    else{if(Edit.selected(c))action('textSettings',c,'type');action('note',c,'notebook-pen','Ctrl+Alt+M');action('formatCopy',c,'copy');action('formatApply',c,'pen-line');menuRow('Stycke och avstånd',()=>{range=c.r;$('paragraphEdit').click()},'pilcrow',null,!!c.p)}
    separator();menuRow('Fler funktioner …',()=>palette(c,c.img?'Bilder':c.cell?'Tabeller':c.link?'Granska och navigera':'Text och markering'),'search');
    positionMenu(x,y,keyboard);
  }
  function positionMenu(x,y,keyboard){
    menu.hidden=false;menu.style.left='0';menu.style.top='0';const rect=menu.getBoundingClientRect();
    menu.style.left=Math.max(5,Math.min(x,innerWidth-rect.width-8))+'px';menu.style.top=Math.max(5,Math.min(y,innerHeight-rect.height-8))+'px';
    if(keyboard)menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
  }
  function slideMenu(trigger,x,y,commands,run){
    close();menuTrigger=trigger;
    for(const [index,command] of commands.entries()){
      menuRow(command.label,()=>run(index),command.icon,command.shortcut,command.enabled);
    }
    positionMenu(x,y,true);
  }
  document.addEventListener('draftleaving',()=>close());
  document.addEventListener('historyrestored',()=>close());
  ed.addEventListener('pointerdown',e=>{pending=e.button===2?Edit.liveRange():null},true);
  function atPoint(x,y){if(document.caretRangeFromPoint)return document.caretRangeFromPoint(x,y);const v=document.caretPositionFromPoint?.(x,y);if(v){const r=document.createRange();r.setStart(v.offsetNode,v.offset);r.collapse(true);return r}return null}
  ed.addEventListener('contextmenu',e=>{
    if(e.shiftKey)return;e.preventDefault();const point=atPoint(e.clientX,e.clientY),valid=point&&ed.contains(point.startContainer);let r=valid?point:range;
    if(valid&&pending&&!pending.collapsed&&pending.isPointInRange(point.startContainer,point.startOffset))r=pending;
    if(!pending&&valid&&range&&!range.collapsed&&range.isPointInRange(point.startContainer,point.startOffset))r=range;
    if(r)Edit.setRange(r);pending=null;show(Edit.capture(e.target,r),e.clientX,e.clientY,false,valid?point:r)
  });
  menu.addEventListener('mousedown',e=>e.preventDefault());menu.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close()},true);
  document.addEventListener('wheel',e=>{if(!menu.contains(e.target))close()},{capture:true,passive:true});window.addEventListener('resize',()=>close());window.addEventListener('blur',()=>close());
  document.addEventListener('keydown',e=>{
    if(!menu.hidden){
      if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();close(true);return}
      if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const items=[...menu.querySelectorAll('button:not(:disabled)')],i=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();return}
    }
    if(dialog.open)return;
    if((e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))&&ed.contains(document.activeElement)){e.preventDefault();const c=Edit.current(),rect=c.r?.getBoundingClientRect()||ed.getBoundingClientRect();show(c,rect.left||25,rect.bottom||100,true);return}
    if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='k'){e.preventDefault();palette();return}
    if(e.ctrlKey&&e.altKey&&e.key.toLowerCase()==='m'&&ed.contains(document.activeElement)){e.preventDefault();protect(()=>Edit.execute('note'))()}
  });
  for(const [group,label,glyph,id] of [['insert','Emoji','plus','emoji'],['insert','Cellområde','table-2','cellMode']]){const b=button(label,protect(()=>{const c=Edit.current();if(!Edit.actions.get(id).allowed(c)){notify(id==='textSettings'?'Markera texten som ska formateras.':'Klicka i en tabell först.');return}return Edit.execute(id,c)}),'',glyph);$(group).append(b)}
  quick('teacher','Skapa lektionsmaterial','book-open',()=>palette(Edit.current(),'Lektionsmaterial'));
  function atelier(){
    const c=Edit.current();section('Dokumentverkstaden');
    body.append(node('p','Välj ett område. Du kan också söka efter varje verktyg under Funktioner.','atelier-intro'));
    const grid=node('div',undefined,'atelier-grid');for(const group of Object.keys(Fieldwork.groups))grid.append(button(group,()=>palette(c,group),'','book-open'));body.append(grid)
  }
  const workAreas=[
    ['Statistik','chart-no-axes-column','Median, kvartiler och andelar'],
    ['Omforma tabeller','table-2','Koppla, dela och ordna kolumner'],
    ['Svensk typografi','type','Tecken, mått och kemiska formler'],
    ['Arbeta med text','pilcrow','Bearbeta stycken och jämför texter'],
    ['Granska dokument','search','Hitta luckor och upprepningar'],
    ['Källkritik och resonemang','book-open','Granska ursprung, utsagor och belägg'],
    ['Skapa elevövningar','layout-template','Bingo, läsroller och lästrappor'],
    ['Följ upp lärandet','clipboard-list','Jämför svar och fördela övningstid'],
    ['Diagram','chart-no-axes-column','Rita från egna tal och tidsserier'],
    ['Filutbyte','folder-open','Flytta frågor, tabeller och dispositioner']
  ];
  function openWorkshop(){
    const context=Edit.current();section('Verkstad');const cards=node('div',undefined,'work-area-grid');
    for(const [name,glyph,description] of workAreas){
      const b=button('',()=>palette(context,name),'work-area',glyph),label=node('span');label.append(node('strong',name),node('small',description));b.append(label);cards.append(b)
    }
    body.append(cards);cards.querySelector('button').focus()
  }
  quick('workroom','Alla verktygsområden','layers',openWorkshop);
  for(const i of [1,4,6,8]){const [name,glyph]=workAreas[i];quick('workroom',name,glyph,()=>palette(Edit.current(),name))}
  quick('teacher','Dokumentverkstaden','book-open',atelier);
  quick('insert','Tabellanalys','table-2',()=>palette(Edit.current(),'Tabellanalys'));
  $('more').addEventListener('click',()=>body.querySelector('.dlg-list')?.prepend(button('Dokumentverkstaden',atelier,'','book-open')));
  $('cmdSearch').onclick=()=>palette();
  function releaseTools(){
    const c=Edit.current();section('Dokumentredigering');
    const list=node('div',undefined,'work-area-grid');
    for(const group of Object.keys(Manuscript.groups))list.append(button(group,()=>palette(c,group),'work-area','layers'));
    body.append(list)
  }
  quick('workroom','Dokumentredigering','file-text',releaseTools);
  $('more').addEventListener('click',()=>body.querySelector('.dlg-list')?.prepend(button('Nyheter i Zagros Office '+PapyraRelease.version,()=>Ribbon.news(),'','file-text')));
  function quick(group,label,iconName,fn){const b=button(label,fn,'',iconName);$(group).append(b)}
  quick('review','Kommentarer','notebook-pen',()=>Edit.execute('notes'));quick('review','Avancerad sökning','search',()=>Edit.execute('findExact'));quick('layout','Sidhuvud och sidfot','file-text',()=>palette(Edit.current(),'Infoga och sidlayout'));
  quick('insert','Datum och symboler','calendar-days',()=>palette(Edit.current(),'Infoga och sidlayout'))
  return {palette,clipboardCommand,paste,slideMenu}
})();
