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
  const headingSearch = node('input');
  headingSearch.id = 'headingSearch';
  headingSearch.type = 'search';
  headingSearch.placeholder = 'Sök rubrik …';
  headingSearch.setAttribute('aria-label','Sök bland rubriker');
  outline.append(sectionHeading, headingSearch, links);
  rail.prepend(outline);
  const dock = node('nav', undefined, 'studio-dock');
  dock.setAttribute('aria-label', 'Arbetsytans paneler');
  const panel = node('aside', undefined, 'studio-panel');
  panel.id = 'studioPanel';
  const moduleLabel = $('activeEditorLabel');
  const badge = node('span', undefined, 'studio-badge');
  badge.append($('suiteHome').querySelector('img'));
  $('suiteHome').replaceChildren(badge);
  root.append(dock, panel);
  Zagros257.workspace(dock);
  const language=dockButton('Språk / Sprog','',Zagros259.language);
  language.replaceChildren(window.ZagrosDanish?'DA':'SV');language.classList.add('lang259');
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
    else {
      const hidden=root.classList.toggle('studio-no-support');
      setItem('support-hidden-'+mode(),String(hidden));
      resize();
    }
    syncToggles();
  });
  dockButton('Projekt och verktyg (Ctrl+Skift+P)','layers',()=>Work24.open()).id='work24';
  dock.append(node('div', undefined, 'studio-dock-spacer'));
  dockButton('Kommandopalett (Ctrl+K)','command',()=>window.ZagrosEnhancements?.openCommandPalette());
  dockButton('Versionshistorik','history',()=>window.ZagrosEnhancements?.openSnapshots());
  dockButton('Kortkommandon (Ctrl+/)','keyboard',()=>window.ZagrosEnhancements?.openShortcuts());
  dockButton('Anpassa arbetsytan','palette',()=>ZagrosPro.settings()).id='studioSettings';
  if(window.chrome?.webview)dockButton('Programuppdateringar','download',()=>Work24.updates()).id='officeUpdates';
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
    header.append(icon(glyph),node('h2',title));parent.append(header);Zagros256.filePanel(parent);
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
  let outlineEntries = [];
  const folded = new WeakSet();
  function filterHeadings() {
    const query = headingSearch.value.trim().toLocaleLowerCase('sv');
    let foldedLevel = 0, visible = 0;
    for (const {heading, level, row, toggle, label} of outlineEntries) {
      if (level <= foldedLevel) foldedLevel = 0;
      row.hidden = query ? !label.includes(query) : !!foldedLevel;
      if (!row.hidden) visible++;
      if (toggle) {
        const closed = folded.has(heading);
        toggle.hidden = !!query;
        toggle.setAttribute('aria-expanded', String(!closed));
        toggle.setAttribute('aria-label', (closed ? 'Visa' : 'Dölj') + ' underrubriker för ' + heading.textContent);
        if (!foldedLevel && closed) foldedLevel = level;
      }
    }
    const empty = links.querySelector('.studio-hint');
    if (empty) empty.hidden = visible > 0;
  }
  function markSection() {
    if (mode() !== 'word') return;
    const caret = getSelection()?.focusNode;
    if (!caret || !ed.contains(caret)) return;
    const current = outlineEntries.findLast(({heading}) =>
      heading.contains(caret) || (heading.compareDocumentPosition(caret) & Node.DOCUMENT_POSITION_FOLLOWING));
    const previous = links.querySelector('[aria-current=location]');
    if (previous === current?.jump) return;
    previous?.removeAttribute('aria-current');
    current?.jump.setAttribute('aria-current','location');
  }
  document.addEventListener('selectionchange', markSection);
  headingSearch.oninput = filterHeadings;
  headingSearch.onkeydown = event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      outlineEntries.find(entry => !entry.row.hidden)?.jump.click();
    }
    if (event.key === 'Escape') {
      headingSearch.value = '';
      filterHeadings();
    }
  };
  document.addEventListener('draftleaving', () => {
    outlineEntries = [];
    links.replaceChildren();
    headingSearch.value = '';
    activeSheetApi = null;
  });
  function writeOutline() {
    if (mode() !== 'word') return;
    updateWordMetrics();
    const headings = [...ed.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h => !h.closest('.doc-toc'));
    if (links.childElementCount && headings.length === outlineEntries.length &&
        headings.every((h,i) => h === outlineEntries[i].heading && h.textContent === outlineEntries[i].text) &&
        links.querySelector('.studio-hint')) return;
    links.replaceChildren();
    headingSearch.hidden = !headings.length;
    outlineEntries = headings.map((heading,index) => {
      const level = Number(heading.tagName[1]);
      const row = node('div', undefined, 'outline-row');
      row.style.paddingInlineStart = Math.min(3,level-1)*10+'px';
      let toggle;
      if (Number(headings[index+1]?.tagName[1]) > level) {
        toggle = button('', () => {
          if (folded.has(heading)) folded.delete(heading);
          else folded.add(heading);
          filterHeadings();
        }, 'outline-toggle','chevron-down');
        row.append(toggle);
      }
      const text = heading.textContent;
      const jump = action(row, text.trim() || 'Rubrik', undefined, () => {
        if (headingSearch.value) {
          let depth = level;
          for (let i = index - 1; i >= 0 && depth > 1; i--) {
            const parent = outlineEntries[i];
            if (parent.level >= depth) continue;
            folded.delete(parent.heading);
            depth = parent.level;
          }
          headingSearch.value = '';
          filterHeadings();
          row.scrollIntoView({block:'nearest'});
        }
        Edit.goto(heading);
      });
      jump.title = text;
      if(heading.parentElement===ed) ZagrosPro.draggableHeading(jump,heading);
      links.append(row);
      return {heading, level, row, toggle, jump, text, label:text.toLocaleLowerCase('sv')};
    });
    links.append(node('p', headings.length ? 'Ingen rubrik matchar sökningen.' :
      'Dokumentets rubriker visas här.', 'studio-hint'));
    filterHeadings();
    markSection();
  }
  document.addEventListener('click',event=>{
    if(!matchMedia('(max-width:740px)').matches||root.classList.contains('hide-nav'))return;
    if(event.target.closest('.slides-index > button,.studio-links .studio-action,#draftList .draft'))nav.click();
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
    action(panel,Zagros2510.names.word,'file-text',Zagros2510.reading);
    action(panel,Zagros2512.names.reviewPane,'list-tree',Zagros2512.reviewPane);
    action(panel,Zagros2512.names.goTo,'arrow-right',Zagros2512.goTo);
    action(panel,'Tabell till Kalkyl','table-2',()=>Zagros259.toBook());
    Zagros258.feature(panel,'word');
    Zagros257.feature(panel,'word');
    Zagros256.feature(panel,'word');
    Zagros255.feature(panel,'word');
    group(panel,'Granska texten');
    action(panel,'Ordna avsnitt','list-tree',Zagros254.sections);
    action(panel,'Kontrollera stavningen','spell-check',()=>$('spell').click());
    action(panel,'Sök och ersätt','search',()=>$('search').click());
    action(panel,'Läs upp högt','volume-2',()=>window.WriterPro?.startReadAloud());
    action(panel,'Visa textstatistik','list',()=>$('stats').click());
    action(panel,'Sätt ordmål','target',()=>window.WriterPro?.setWordGoal());
    group(panel,'Infoga & design');
    action(panel,'Försättsblad','file-text',()=>Zagros253.cover());
    action(panel,Zagros2512.names.dropCap,'dropcap2512',Zagros2512.dropCap);
    action(panel,Zagros2512.names.signature,'signature2512',Zagros2512.insertSignatureLine);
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
  function updateSheetMetrics(api) {
    const box = $('studioSheetMetrics');
    if (!box || !api || mode() !== 'xlsx') return;
    const stats = api.selectionStats();
    const format = value => value == null ? '—' : value.toLocaleString('sv-SE',{maximumFractionDigits:4});
    const numbers = [stats.sum, stats.mean, stats.count];
    box.querySelectorAll('strong').forEach((el,i) => {
      el.textContent = format(numbers[i]);
      el.title = numbers[i]?.toLocaleString('sv-SE',{maximumSignificantDigits:15}) ?? '';
    });
    const details = [];
    if (stats.count > 1) details.push('Min '+format(stats.min), 'Max '+format(stats.max));
    if (stats.errors) details.push('Felvärden '+stats.errors);
    if (stats.cached) details.push('Sparade värden '+stats.cached);
    $('studioSheetMinMax').textContent = details.join(' · ');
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
    for(const lbl of ['Summa','Medel','Antal tal']){
      const cell=node('div',undefined,'studio-metric');
      cell.append(node('strong','—'),node('span',lbl));metrics.append(cell);
    }
    const minMax=node('p','','studio-hint');minMax.id='studioSheetMinMax';minMax.style.margin='0 0 8px';
    panel.append(metrics,minMax);
    selection(api.start(),api.end());
    action(panel,Zagros2512.names.goalSeek,'goalseek2512',()=>Zagros2512.goalSeek(api));
    action(panel,Zagros2512.names.multiSort,'list-ordered',()=>Zagros2512.multiSort(api));
    action(panel,Zagros2512.names.subtotals,'subtotal2512',()=>Zagros2512.subtotals(api));
    action(panel,Zagros2510.names.xlsx,'search',()=>Zagros2510.duplicates());
    action(panel,'Rapport till Skriv','file-text',()=>Zagros259.toWriter());
    Zagros258.feature(panel,'xlsx');
    Zagros257.feature(panel,'xlsx');
    Zagros256.feature(panel,'xlsx');
    Zagros255.feature(panel,'xlsx');
    action(panel,'Datakort','table-2',()=>Zagros254.records(api));
    action(panel,'Snabbanalys','activity',()=>Zagros253.analysis(api));
    action(panel,'Sammanfatta markeringen','list',commands.summary);
    group(panel,'Bearbeta data');
    action(panel,'Cellstilar (snabbformat)','wand',commands.cellStyles);
    action(panel,'Pivottabell (gruppera data)','pivot',commands.pivotTable);
    action(panel,'Skapa diagram','chart-no-axes-column',api.charts);
    action(panel,'Minidiagram (Sparkline)','activity',commands.sparkline);
    action(panel,'Datavalidering','shield-check',commands.validation);
    action(panel,Zagros2512.names.tracePrec,'trace2512',()=>Zagros2512.tracePrecedents(api));
    action(panel,Zagros2512.names.showFormulas,'code',()=>Zagros2512.toggleFormulas());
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
  function selection(first,last,api=activeSheetApi) {
    const ref=$('studioCellRef');if(ref)ref.textContent=first===last?first:first+' – '+last;
    updateSheetMetrics(api);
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
    // A blank writing surface by default. Keep the slide thumbnails independent.
    const writer=kind==='word';
    const pref=getItem(writer?'writer-nav-hidden':'nav-hidden');
    wideNavHidden=pref==null ? writer : pref==='true';
    root.classList.toggle('hide-nav',narrowWorkspace.matches||wideNavHidden);
    const hideSupport=getItem('support-hidden-'+kind);
    root.classList.toggle('studio-no-support',hideSupport==null ? writer : hideSupport==='true');
    requestAnimationFrame(()=>resize());
    badge.title='Zagros Office · Öppna startsidan';
    moduleLabel.textContent='Zagros Office · '+name;
    sectionHeading.textContent=heading;
    headingSearch.hidden = kind !== 'word';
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
