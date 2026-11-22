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
  function writeOutline() {
    if(mode()!=='word')return;
    links.replaceChildren();
    const headings=Array.from(ed.querySelectorAll('h1,h2,h3,h4,h5,h6'));
    if(!headings.length) links.append(node('p','Dokumentets rubriker visas här.','studio-hint'));
    for(const h of headings) {
      const b=action(links,h.textContent.trim()||'Rubrik','chevron-right',()=>{Edit.goto(h);h.scrollIntoView({block:'nearest'});});
      b.style.paddingInlineStart=(6+Math.min(3,Number(h.tagName[1])-1)*12)+'px';
    }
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
    group(panel,'Granska texten');
    action(panel,'Kontrollera stavningen','spell-check',()=>$('spell').click());
    action(panel,'Sök och ersätt','search',()=>$('search').click());
    action(panel,'Visa textstatistik','list',()=>$('stats').click());
    group(panel,'Kommentarer');
    action(panel,'Öppna kommentarer','notebook-pen',()=>$('ribbonMeta').querySelector('[aria-label="Kommentarer"]').click());
    group(panel,'Dokumentdesign');
    action(panel,'Öppna formpanelen','palette',()=>$('panelSwitch').click());
  }
  function sheetPanel(api,tabBar,addSheet) {
    const commands=SheetCommands.create(api);
    links.replaceChildren();
    for (const b of tabBar.querySelectorAll('button[aria-pressed]')) {
      const link=action(links,b.textContent,'table-2',()=>b.click());
      link.setAttribute('aria-current',b.getAttribute('aria-pressed')==='true'?'page':'false');
    }
    const add=action(links,'Nytt blad','plus',()=>addSheet.click());add.disabled=addSheet.disabled;
    panel.replaceChildren();panelHeading(panel,'Kalkylstöd','table-2');
    group(panel,'Markering');
    const ref=node('strong',undefined,'studio-cell-ref');ref.id='studioCellRef';panel.append(ref);selection(api.start(),api.end());
    action(panel,'Sammanfatta markeringen','list',commands.summary);
    action(panel,'Skapa diagram','chart-no-axes-column',api.charts);
    action(panel,'Kontrollera formler','check',commands.checks);
    const sh=api.sheet(),chart=sh.charts?.[0];
    if(chart){
      const preview=node('figure',undefined,'studio-chart');
      preview.append(node('figcaption',chart.title),PapyraCharts.preview(api.model(),sh,chart));
      panel.append(preview);
    }
    group(panel,'Kommentarer och aktivitet');
    action(panel,'Cellkommentar','notebook-pen',commands.comment);
    action(panel,'Senaste ändringar','list',commands.history);
  }
  function selection(first,last) {
    const ref=$('studioCellRef');if(ref)ref.textContent=first===last?first:first+' – '+last;
  }
  function sync() {
    const kind=mode(),[name,glyph,heading]=modes[kind];
    badge.replaceChildren(icon(glyph));
    moduleLabel.textContent='Zagros Office · '+name;
    sectionHeading.textContent=heading;
    root.classList.remove('studio-popover');
    if(kind!=='pptx')restoreFiles();
    if(kind==='word'){writeOutline();wordPanel();}
    syncToggles();
  }
  document.addEventListener('draftmounted',sync);
  document.addEventListener('officestudioready',()=>{if(doc)sync()},{once:true});
  return {sheetPanel,selection,panelHeading,group,action,slideFiles};
})();
document.dispatchEvent(new Event('officestudioready'));
