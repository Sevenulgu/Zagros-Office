'use strict';
// A single storage origin for both languages. The native preference wins on Windows.
window.ZagrosDanish=(()=>{
  let language=window.zagrosLanguage;
  if(!language)try{language=localStorage.getItem('zagros-language')}catch{}
  const da=language==='da';
  if(da){
    document.documentElement.lang='da';
    document.getElementById('editor').lang='da';
    const labels=/*INITIAL_LABELS*/{};
    const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while(w.nextNode()){
      const n=w.currentNode,k=n.data.trim();
      if(Object.hasOwn(labels,k)&&!n.parentElement.closest('script,style'))n.data=n.data.replace(k,()=>labels[k]);
    }
    for(const attr of ['title','aria-label','placeholder','data-placeholder','value']){
      for(const el of document.querySelectorAll('['+attr+']')){
        const k=el.getAttribute(attr);if(Object.hasOwn(labels,k))el.setAttribute(attr,labels[k]);
      }
    }
  }
  return da;
})();
