'use strict';
// The document editor and the two file editors use the same tab and command-row styles.
const SuiteRibbon=(()=>{
 const states=new Map();
 function reset(kind){states.set(kind,{tab:'Start',folded:false,navLeft:0,toolsLeft:0})}
 function create(host,kind,tabs,redraw){
   const state=states.get(kind),sheet=kind==='xlsx';
   const nav=node('nav',undefined,'office-menu-tabs'+(sheet?' sheet-nav':''));
   nav.setAttribute('aria-label',sheet?'Kalkylbladets menyflikar':'Presentationens menyflikar');
   const bar=node('div',undefined,'ribbon-meta suite-command-row');
   const groups=node('div',undefined,'suite-command-groups'),quick=node('div',undefined,'suite-common ribbon-meta');
   function choose(tab){
     state.tab=tab;state.folded=false;state.toolsLeft=0;redraw();
     const active=host.querySelector('.office-menu-tabs .selected');
     active?.focus({preventScroll:true});active?.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   for(const tab of tabs){
     const b=PapyraSuite.action(tab,()=>choose(tab));
     if(tab===state.tab){b.classList.add('selected');b.setAttribute('aria-current','page')}
     b.onkeydown=e=>{
       const i=tabs.indexOf(tab),n=tabs.length;
       const next={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
       if(next!==undefined){e.preventDefault();choose(tabs[next])}
     };
     nav.append(b)
   }
   const auto=PapyraSuite.action('Autospara',()=>$('autosaveOriginal').click());auto.id='suiteAuto';
   auto.className='auto-toggle';auto.setAttribute('role','switch');auto.setAttribute('aria-label','Autospara');auto.title='Autospara originalfilen';auto.setAttribute('aria-checked',String(!!doc.autoOriginal));
   quick.append(auto);
   const foldLabel=state.folded?'Visa menyfält':'Fäll ihop menyfält';
   const fold=PapyraSuite.action(foldLabel,()=>{state.folded=!state.folded;redraw();$('suiteDocumentTools').querySelector('.ribbon-fold')?.focus({preventScroll:true})});
   fold.className='ribbon-fold';fold.title=foldLabel;fold.setAttribute('aria-label',foldLabel);fold.setAttribute('aria-expanded',String(!state.folded));fold.textContent=state.folded?'⌄':'⌃';
   function utility(label,run,glyph,cls=''){
     const b=PapyraSuite.action(label,run,glyph);b.className='doc-control '+cls;b.title=label;b.setAttribute('aria-label',label);quick.append(b);return b
   }
   function group(label,...items){
     const section=node('div',undefined,'suite-command-group'+(sheet?' sheet-group':''));
     section.setAttribute('role','group');section.setAttribute('aria-label',label);
     if(sheet)section.classList.add('sheet-controls');
     section.append(...items);groups.append(section)
   }
   const scroll=node('div',undefined,'suite-command-scroll');
   function arrow(d){const label=d<0?'Verktyg åt vänster':'Verktyg åt höger';
     const b=PapyraSuite.action(label,()=>scroll.scrollBy({left:d*Math.max(140,scroll.clientWidth*.7)}),d<0?'chevron-left':'chevron-right');
     b.className='suite-scroll-arrow';b.setAttribute('aria-label',label);b.title=label;b.lastChild.remove();return b}
   const prev=arrow(-1),next=arrow(1);
   function edges(){const max=scroll.scrollWidth-scroll.clientWidth;prev.disabled=scroll.scrollLeft<=1;next.disabled=scroll.scrollLeft>=max-1}
   function fit(){
     if(!host.isConnected||!host.contains(bar))return;
     // Measure against the whole available strip, including space taken by the arrows.
     const overflow=groups.scrollWidth>scroll.clientWidth+(prev.hidden?0:prev.offsetWidth+next.offsetWidth+8)+1;
     prev.hidden=next.hidden=!overflow;edges()
   }
   function mount(){
     host.className='suite-ribbon';host.replaceChildren(nav);quick.append(fold);
     quick.setAttribute('role','group');quick.setAttribute('aria-label','Dokumentverktyg');
     $('suiteDocumentTools').replaceChildren(quick);
     if(!state.folded){scroll.append(groups);prev.hidden=next.hidden=true;bar.append(prev,scroll,next);host.append(bar)}
     nav.scrollLeft=state.navLeft;
     nav.onscroll=()=>{if(host.contains(nav))state.navLeft=nav.scrollLeft};
     if(!state.folded){
       fit();scroll.scrollLeft=state.toolsLeft;edges();
       scroll.onscroll=()=>{if(host.contains(scroll))state.toolsLeft=scroll.scrollLeft;edges()};
     }
   }
   return {tab:state.tab,folded:state.folded,group,groups,utility,fit,mount};
 }
 function header(searchLabel,find,optionLabel,option,glyph){
   let box=$('suiteHeaderTools');
   if(!box){box=node('span');box.id='suiteHeaderTools';$('cmdSearch').before(box)}
   function control(label,caption,run,ico){const b=PapyraSuite.action('',run,ico);b.setAttribute('aria-label',label);b.title=label;b.append(node('span',caption));return b}
   box.replaceChildren(control(searchLabel,'Sök',find,'search'),control(optionLabel,optionLabel,option,glyph))
 }
 let observer;
 function watch(host,ribbon){
   observer?.disconnect();ribbon.mount();
   if(!ribbon.folded){observer=new ResizeObserver(ribbon.fit);observer.observe(host);observer.observe(ribbon.groups)}
 }
 function leave(){observer?.disconnect();observer=null;$('suiteDocumentTools').replaceChildren()}
 document.addEventListener('draftleaving',leave);
 return {reset,create,watch,header};
})();
