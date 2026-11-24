'use strict';
// Persistent chrome around the three document editors.
const OfficeStudio = (() => {
  const root = document.body;
  const modes = {
    word: ['Skriv', 'file-text', 'Dokumentöversikt'],
    xlsx: ['Kalkyl', 'table-2', 'Blad och resurser'],
    pptx: ['Presentera', 'panels-top-left', 'Presentationsbilder']
  };
  const rail = $('rail');
  const files=rail.querySelector('.rail-section'),fileActions=rail.querySelector('.rail-actions');
  function restoreFiles(){
    const foot=rail.querySelector('.rail-foot');
    rail.insertBefore(files,foot);rail.insertBefore(fileActions,foot);
  }
  function slideFiles(index){
    const area=node('div',undefined,'studio-slide-files');index.append(area);area.append(files,fileActions);
  }
  document.addEventListener('draftleaving',restoreFiles);
  const outline = node('section', undefined, 'studio-outline');
  const links = node('div', undefined, 'studio-links');
  const sectionHeading = node('h2');
  outline.append(sectionHeading, links);
  rail.prepend(outline);
  const dock = node('nav', undefined, 'studio-dock');
  dock.setAttribute('aria-label', 'Arbetsytans paneler');
  const panel = node('aside', undefined, 'studio-panel');
  panel.id = 'studioPanel';
  const moduleLabel = $('activeEditorLabel');
  const badge = node('span', undefined, 'studio-badge');
  $('suiteHome').replaceChildren(badge);
  root.append(dock, panel);
  const mode = () => root.dataset.office || 'word';
  function dockButton(label, glyph, run) {
    const b = button('', run, 'studio-dock-button', glyph);
    b.title = label; b.setAttribute('aria-label', label); dock.append(b);
    return b;
  }
  const nav=$('nav');nav.className='studio-dock-button';nav.title='Visa eller dölj översikten';
  nav.setAttribute('aria-label',nav.title);dock.append(nav);
  const home=$('suiteIdentity');
  home.className='studio-dock-button';home.replaceChildren(icon('folder-open'));
  home.title='Öppna dokumentbiblioteket';dock.append(home);
  dockButton('Välj dokumentmall','layout-template',()=>{
    if (mode()==='word') $('templates').click();
    else $('new-'+mode()).click();
  });
  const support = dockButton('Visa eller dölj arbetsstödet','panel-right',()=>{
    if (matchMedia('(max-width:1100px)').matches) root.classList.toggle('studio-popover');
    else root.classList.toggle('studio-no-support');
    syncToggles();
  });
  dock.append(node('div', undefined, 'studio-dock-spacer'));
  dockButton('Kommandopalett (Ctrl+K)','command',()=>window.ZagrosEnhancements?.openCommandPalette());
  dockButton('Versionshistorik','history',()=>window.ZagrosEnhancements?.openSnapshots());
  dockButton('Kortkommandon (Ctrl+/)','keyboard',()=>window.ZagrosEnhancements?.openShortcuts());
  const themeBtn = dockButton('Växla ljust/mörkt tema','sun',()=>window.ZagrosEnhancements?.toggleTheme());
  themeBtn.id = 'dockThemeToggle';
  function syncToggles() {
    nav.setAttribute('aria-expanded',String(!root.classList.contains('hide-nav')));
    const small = matchMedia('(max-width:1100px)').matches;
    support.setAttribute('aria-expanded',String(small ? root.classList.contains('studio-popover') : !root.classList.contains('studio-no-support')));
  }
  new MutationObserver(syncToggles).observe(root,{attributes:true,attributeFilter:['class']});
  matchMedia('(max-width:1100px)').addEventListener('change',syncToggles);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!dialog.open) root.classList.remove('studio-popover');
  });
  function group(parent, title) {
    const heading=node('h3',title);parent.append(heading);
  }
  function action(parent,label,glyph,run) {
    const b=button(label,protect(run),'studio-action',glyph);b.type='button';parent.append(b);return b;
  }
  function panelHeading(parent,title,glyph) {
    const header=node('header',undefined,'studio-panel-head');
    header.append(icon(glyph),node('h2',title));parent.append(header);
  }
  function updateWordMetrics() {
    const box = $('studioWordMetrics');
    if (!box || mode() !== 'word') return;
    const text = (ed.innerText || '').trim();
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const mins = words ? Math.max(1, Math.round(words / 200)) : 0;
    const vals = box.querySelectorAll('strong');
    if (vals.length >= 3) {
      vals[0].textContent = words.toLocaleString('sv-SE');
      vals[1].textContent = chars.toLocaleString('sv-SE');
      vals[2].textContent = mins ? mins + ' min' : '—';
    }
    window.WriterPro?.updateWordGoalUI?.();
  }
  function writeOutline() {
    if(mode()!=='word')return;
    links.replaceChildren();
    const headings=Array.from(ed.querySelectorAll('h1,h2,h3,h4,h5,h6'));
    if(!headings.length) links.append(node('p','Dokumentets rubriker visas här.','studio-hint'));
    for(const h of headings) {
      const b=action(links,h.textContent.trim()||'Rubrik','chevron-right',()=>{Edit.goto(h);h.scrollIntoView({block:'nearest'});});
      b.style.paddingInlineStart=(6+Math.min(3,Number(h.tagName[1])-1)*12)+'px';
    }
    updateWordMetrics();
  }
  document.addEventListener('click',event=>{
    if(!matchMedia('(max-width:740px)').matches||root.classList.contains('hide-nav'))return;
    if(event.target.closest('.slides-index > button,.studio-links button,#draftList .draft'))nav.click();
  },true);
  let outlineTimer;
  new MutationObserver(()=>{clearTimeout(outlineTimer);outlineTimer=setTimeout(writeOutline,150);})
    .observe(ed,{subtree:true,childList:true,characterData:true});
  function wordPanel() {
    panel.replaceChildren();panelHeading(panel,'Skrivstöd','notebook-pen');
    const metrics=node('div',undefined,'studio-metrics');metrics.id='studioWordMetrics';
    for(const lbl of ['Ord','Tecken','Lästid']){
      const cell=node('div',undefined,'studio-metric');
      cell.append(node('strong','0'),node('span',lbl));metrics.append(cell);
    }
    panel.append(metrics);updateWordMetrics();
    window.WriterPro?.renderWordGoal?.(panel);
    group(panel,'Granska texten');
    action(panel,'Kontrollera stavningen','spell-check',()=>$('spell').click());
    action(panel,'Sök och ersätt','search',()=>$('search').click());
    action(panel,'Läs upp högt','volume-2',()=>window.WriterPro?.startReadAloud());
    action(panel,'Visa textstatistik','list',()=>$('stats').click());
    action(panel,'Sätt ordmål','target',()=>window.WriterPro?.setWordGoal());
    group(panel,'Infoga & design');
    action(panel,'Symboler & emoji','smile',()=>window.WriterPro?.openSymbolPicker());
    action(panel,'Vattenstämpel','shield-check',()=>window.WriterPro?.openWatermarkDialog());
    action(panel,'Öppna formpanelen','palette',()=>$('panelSwitch').click());
    const twOn=window.WriterPro?.isTypewriter?.();
    action(panel,twOn?'Stäng av skrivmaskinsläge':'Skrivmaskinsläge','align-center',()=>window.WriterPro?.toggleTypewriter());
    const isClean=root.classList.contains('office-profile-clean');
    action(panel,isClean?'Visa alla verktyg':'Ren skrivvy','layout-template',()=>{window.ZagrosEnhancements?.toggleWorkProfile();wordPanel()});
    group(panel,'Kommentarer & historik');
    action(panel,'Öppna kommentarer','notebook-pen',()=>$('ribbonMeta').querySelector('[aria-label="Kommentarer"]').click());
    action(panel,'Versionshistorik','history',()=>window.ZagrosEnhancements?.openSnapshots());
    window.ZagrosEnhancements?.renderFavorites(panel,'word');
  }
  let activeSheetApi=null;
  function updateSheetMetrics(first,last) {
    const box=$('studioSheetMetrics');
    if(!box||!activeSheetApi||mode()!=='xlsx')return;
    try{
      const keys=SheetCalc.enumerate(first,last);
      const calc=SheetCalc.engine(activeSheetApi.model()),sh=activeSheetApi.sheet();
      const nums=keys.slice(0,2500).map(k=>calc(sh,k).value).filter(v=>typeof v==='number'&&Number.isFinite(v));
      const vals=box.querySelectorAll('strong');
      if(vals.length>=3){
        const sum=nums.reduce((a,b)=>a+b,0);
        vals[0].textContent=nums.length?sum.toLocaleString('sv-SE',{maximumFractionDigits:2}):'—';
        vals[1].textContent=nums.length?(sum/nums.length).toLocaleString('sv-SE',{maximumFractionDigits:2}):'—';
        vals[2].textContent=String(nums.length||keys.length);
      }
      const rangeMeta=$('studioSheetMinMax');
      if(rangeMeta){
        rangeMeta.textContent=nums.length>1?'Min: '+Math.min(...nums).toLocaleString('sv-SE',{maximumFractionDigits:2})+' · Max: '+Math.max(...nums).toLocaleString('sv-SE',{maximumFractionDigits:2}):'';
      }
    }catch{}
  }
  function sheetPanel(api,tabBar,addSheet) {
    activeSheetApi=api;
    const commands=SheetCommands.create(api);
    links.replaceChildren();
    for (const b of tabBar.querySelectorAll('button[aria-pressed]')) {
      const link=action(links,b.textContent,'table-2',()=>b.click());
      link.setAttribute('aria-current',b.getAttribute('aria-pressed')==='true'?'page':'false');
    }
    const add=action(links,'Nytt blad','plus',()=>addSheet.click());add.disabled=addSheet.disabled;
    panel.replaceChildren();panelHeading(panel,'Kalkylstöd','table-2');
    group(panel,'Markering');
    const ref=node('strong',undefined,'studio-cell-ref');ref.id='studioCellRef';panel.append(ref);
    const metrics=node('div',undefined,'studio-metrics');metrics.id='studioSheetMetrics';
    for(const lbl of ['Summa','Medel','Antal']){
      const cell=node('div',undefined,'studio-metric');
      cell.append(node('strong','—'),node('span',lbl));metrics.append(cell);
    }
    const minMax=node('p','','studio-hint');minMax.id='studioSheetMinMax';minMax.style.margin='0 0 8px';
    panel.append(metrics,minMax);
    selection(api.start(),api.end());
    action(panel,'Cellstilar (snabbformat)','wand',commands.cellStyles);
    action(panel,'Sammanfatta markeringen','list',commands.summary);
    action(panel,'Pivottabell (gruppera data)','pivot',commands.pivotTable);
    action(panel,'Skapa diagram','chart-no-axes-column',api.charts);
    action(panel,'Minidiagram (Sparkline)','activity',commands.sparkline);
    action(panel,'Datavalidering','shield-check',commands.validation);
    action(panel,'Kontrollera formler','check',commands.checks);
    const sh=api.sheet(),chart=sh.charts?.[0];
    if(chart){
      const preview=node('figure',undefined,'studio-chart');
      preview.append(node('figcaption',chart.title),PapyraCharts.preview(api.model(),sh,chart));
      panel.append(preview);
    }
    group(panel,'Kommentarer och historik');
    action(panel,'Cellkommentar','notebook-pen',commands.comment);
    action(panel,'Senaste ändringar','list',commands.history);
    action(panel,'Versionshistorik','history',()=>window.ZagrosEnhancements?.openSnapshots());
    window.ZagrosEnhancements?.renderFavorites(panel,'xlsx',()=>api);
  }
  function selection(first,last) {
    const ref=$('studioCellRef');if(ref)ref.textContent=first===last?first:first+' – '+last;
    updateSheetMetrics(first,last);
  }
  // Pinning & right-click context menu for local documents in the left rail.
  const PIN_KEY='sr-pinned-docs';
  const getPins=()=>{try{const a=JSON.parse(localStorage.getItem(PIN_KEY)||'[]');return new Set(Array.isArray(a)?a:[])}catch{return new Set()}};
  const setPins=s=>{try{localStorage.setItem(PIN_KEY,JSON.stringify([...s]))}catch{}};
  let draftObserver=null;
  function decorateDrafts(){
    const list=$('draftList');if(!list)return;
    draftObserver?.disconnect();
    try{
      const pins=getPins(),items=[...list.querySelectorAll('.draft')];
      for(const el of items){
        const id=el.dataset.draftId;
        const pinned=id&&pins.has(id);
        el.classList.toggle('pinned',!!pinned);
        if(pinned&&!el.querySelector('.pin-mark')){
          const mark=icon('pin');mark.classList.add('pin-mark');el.prepend(mark);
        }else if(!pinned){
          el.querySelector('.pin-mark')?.remove();
        }
      }
      const pinnedEls=items.filter(el=>el.classList.contains('pinned'));
      for(let i=pinnedEls.length-1;i>=0;i--){
        if(list.firstElementChild!==pinnedEls[i])list.prepend(pinnedEls[i]);
      }
    }finally{
      draftObserver?.observe(list,{childList:true});
    }
  }
  const draftList=$('draftList');
  if(draftList){
    draftObserver=new MutationObserver(decorateDrafts);
    draftObserver.observe(draftList,{childList:true});
    draftList.addEventListener('contextmenu',e=>{
      const row=e.target.closest('.draft');if(!row)return;
      const id=row.dataset.draftId;if(!id)return;
      e.preventDefault();
      const pins=getPins(),isPinned=pins.has(id);
      const itemInfo=library.find(i=>i.id===id);
      const commands=[
        {label:'Öppna',icon:'folder-open',run:()=>choose(id)},
        {label:isPinned?'Lossa dokument':'Fäst överst',icon:'pin',run:()=>{
          const next=getPins();if(next.has(id))next.delete(id);else next.add(id);setPins(next);decorateDrafts();
        }},
        {label:'Byt namn',icon:'pen-line',run:()=>{
          const current=doc?.id===id?short($('title').value):(itemInfo?.name||'Dokument');
          const input=Edit.textbox(current);
          Edit.form('Byt namn på dokument',[['Dokumentnamn',input]],async v=>{
            const clean=short(v);if(!clean)return;
            if(doc?.id===id){$('title').value=clean;doc.name=clean;dirty=true;await saveDraft();refreshList();refreshListTitle()}
            else if(db){
              const full=await fetchDoc(id);
              if(full){
                full.name=clean;full.updated=Date.now();
                await new Promise((res,rej)=>{const t=db.transaction(['docs','index'],'readwrite');t.objectStore('docs').put(full);t.objectStore('index').put(infoFor(full));t.oncomplete=res;t.onerror=()=>rej(t.error)});
                library=await all();refreshList();
              }
            }
          },'Spara');
        }},
        {label:'Duplicera',icon:'copy',run:async()=>{
          const src=doc?.id===id?{...doc,html:ed.innerHTML,name:short($('title').value)}:(db?await fetchDoc(id):null);
          if(!src)return;
          const copy={...structuredClone(src),id:uid(),name:short(src.name+' (kopia)'),updated:Date.now(),binding:null,original:'',diskStamp:'',diskState:'',autoOriginal:false};
          await addDoc(copy);
        }},
        {label:'Ta bort',icon:'trash-2',run:async()=>{
          const name=doc?.id===id?short($('title').value):(itemInfo?.name||'dokumentet');
          if(!await confirmModal('Ta bort dokument?','Ta bort ”'+name+'” från det lokala biblioteket?','Ta bort',true))return;
          if(doc?.id===id){
            await saving.catch(()=>{});clearTimeout(timer);
          }
          if(db){
            await new Promise((res,rej)=>{const t=db.transaction(['docs','index'],'readwrite');t.objectStore('docs').delete(id);t.objectStore('index').delete(id);t.oncomplete=res;t.onerror=()=>rej(t.error)});
            library=await all();
          }
          if(doc?.id===id)mount((library[0]&&await fetchDoc(library[0].id))||makeDoc(),!library.length);
          else refreshList();
          notify('Utkastet har tagits bort.');
        }}
      ];
      RibbonBridge.slideMenu(row,e.clientX,e.clientY,commands,idx=>protect(()=>commands[idx]?.run())());
    });
  }
  function sync() {
    const kind=mode(),[name,glyph,heading]=modes[kind];
    badge.replaceChildren(icon(glyph));
    moduleLabel.textContent='Zagros Office · '+name;
    sectionHeading.textContent=heading;
    root.classList.remove('studio-popover');
    if(kind!=='pptx')restoreFiles();
    if(kind==='word'){writeOutline();wordPanel();}
    decorateDrafts();
    syncToggles();
  }
  window.addEventListener('zagrosfavoriteschanged',()=>{
    if(mode()==='word')wordPanel();
    else if(mode()==='xlsx'&&activeSheetApi)PapyraSuite.render();
    else if(mode()==='pptx')PapyraSuite.render();
  });
  document.addEventListener('draftmounted',sync);
  document.addEventListener('officestudioready',()=>{if(doc)sync()},{once:true});
  return {sheetPanel,selection,panelHeading,group,action,slideFiles,wordPanel,sheetApi:()=>activeSheetApi};
})();
document.dispatchEvent(new Event('officestudioready'));
