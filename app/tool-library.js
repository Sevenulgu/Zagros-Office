'use strict';
const ToolLibrary = (() => {
  function open(title,entries,choose) {
    // Older versions use the Swedish title as the persisted key in both lists.
    const captions={
      'Produktivitetsverktyg för text':'Produktivitetsværktøjer til tekst',
      'Produktivitetsverktyg för kalkylblad':'Produktivitetsværktøjer til regneark',
      'Produktivitetsverktyg för presentation':'Produktivitetsværktøjer til præsentationer'
    };
    section(window.ZagrosDanish ? captions[title]||title : title);
    const modern=entries.some(e=>e.release>=16);
    const search=node('input'),filter=Edit.opts([['','Alla kategorier'],...new Set(entries.map(e=>e.group))]);
    search.type='search';search.placeholder='Sök efter ett verktyg';
    search.setAttribute('aria-label','Sök i verktygsbiblioteket');filter.setAttribute('aria-label','Kategori');
    const bar=node('div',undefined,'library-filters'),results=node('div',undefined,'library-list'),count=node('small');
    const key='office-favorites-'+title;
    const releases=[...new Set(entries.map(e=>e.release).filter(Number.isInteger))].sort((a,b)=>b-a);
    const releaseNames=releases.map(v=>'Nytt i '+v+'.0');
    const recentKey='office-recent-tools-'+title;
    let recent=[],favorites=new Set(),mode='Alla';
    try{const saved=JSON.parse(localStorage.getItem(recentKey)||'[]');if(Array.isArray(saved))recent=saved;}catch{}
    try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))favorites=new Set(saved);}catch{}
    count.setAttribute('role','status');bar.append(search,filter);body.append(bar);
    const modes=node('div',undefined,'library-modes');
    if(modern){
      for(const label of ['Alla',...releaseNames,'Favoriter','Senast använda']){
        const b=button(label,()=>{mode=label;render();});modes.append(b);
      }
      body.append(modes);
    }
    body.append(count,results);
    function render(){
      const terms=search.value.trim().toLocaleLowerCase('sv').split(/\s+/).filter(Boolean);
      const rows=entries.filter(e=>{
        const text=[e.label,e.group,e.name].join(' ').toLocaleLowerCase('sv');
        return (!filter.value||filter.value===e.group)&&terms.every(t=>text.includes(t))&&
          (!releaseNames.includes(mode)||mode==='Nytt i '+e.release+'.0')&&(mode!=='Senast använda'||recent.includes(e.id))&&(mode!=='Favoriter'||favorites.has(e.id));
      });
      if(mode==='Senast använda')rows.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));
      for(const b of modes.children)b.setAttribute('aria-pressed',String(b.textContent===mode));
      count.textContent=rows.length+' av '+entries.length+' verktyg';results.replaceChildren();
      results.classList.toggle('modern-tools',modern);
      const groups=modern&&mode!=='Senast använda'?[...Map.groupBy(rows,e=>e.group)]:[['',rows]];
      for(const [group,tools] of groups){
        if(group)results.append(node('h3',group,'tool-heading'));
        for(const e of tools){
        const b=button(e.label,protect(()=>{
          if(modern){recent=[e.id,...recent.filter(id=>id!==e.id)].slice(0,12);try{localStorage.setItem(recentKey,JSON.stringify(recent));}catch{}}
          dialog.close();return choose(e);
        }));
        if(!group)b.append(node('small',e.name?e.name+' · '+e.group:e.group));
        else if(modern&&(e.description||e.name||e.release)){
          const meta=e.description||(e.name?e.name+' · ':'')+(e.release?'Utgåva '+e.release+'.0':group);
          const tag=node('small',meta,'tool-meta');tag.setAttribute('aria-hidden','true');b.title=e.label+' · '+meta;b.append(tag);
        }
        if(!modern){results.append(b);continue;}
        const row=node('div',undefined,'tool-choice');
        b.className='tool-open';
        const fav=button('',()=>{
          if(favorites.has(e.id))favorites.delete(e.id);else favorites.add(e.id);
          try{localStorage.setItem(key,JSON.stringify([...favorites]));}catch{}
          window.dispatchEvent(new CustomEvent('zagrosfavoriteschanged',{detail:{title,key}}));
          if(mode==='Favoriter'){render();search.focus();}else paint();
        },'tool-favorite');
        function paint(){
          const on=favorites.has(e.id);fav.textContent=on?'★':'☆';
          const label=(on?'Ta bort favorit: ':'Spara favorit: ')+e.label;
          fav.title=label;fav.setAttribute('aria-label',label);fav.setAttribute('aria-pressed',String(on));
        }
        paint();row.append(b,fav);results.append(row);
      }
      }
      if(!rows.length)results.append(node('p',mode==='Senast använda'&&!recent.length?'De verktyg du öppnar visas här.':mode==='Favoriter'&&!favorites.size?'Spara verktyg med stjärnan bredvid namnet.':'Ingen träff. Prova ett annat sökord.'));
    }
    search.oninput=filter.onchange=render;
    search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click();}};
    render();search.focus();
  }
  function formula(api,group){
    SheetCommands.writable();
    const key=api.start();
    const entries=[...OfficeFormulas.entries,...Formulas14.entries];
    open(group||'Formelbibliotek',group?entries.filter(e=>e.group===group):entries,entry=>{
      const args=Edit.textbox(entry.sample);
      Edit.form(entry.name+' · '+entry.label,[['Argument',args]],value=>{
        const source='='+entry.name+'('+value+')';
        const cell=api.typeAt(key,source);
        // Validate syntax before replacing the active cell.
        SheetCalc.parse(cell.formula);
        api.updateCells({[key]:cell});
      },'Infoga formel','Ändra exemplet till dina egna värden eller celladresser. Skilj argument med semikolon.');
    });
  }
  return {open,formula};
})();

