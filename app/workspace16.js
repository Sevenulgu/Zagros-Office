'use strict';
(() => {
  const types=[['word','Textdokument','file-text','new'],['xlsx','Kalkylblad','table-2','new-xlsx'],['pptx','Presentation','panels-top-left','new-pptx']];
  function openWorkspace(){
    section('Zagros Office');
    const actions=node('div',undefined,'office-launchers');
    for(const [kind,label,glyph,target] of types){
      const b=button(label,()=>{dialog.close();$(target).click();},'launcher '+kind,glyph);
      b.title='Skapa '+label.toLocaleLowerCase('sv');actions.append(b);
    }
    body.append(actions);
    const row=node('div',undefined,'office-home-heading');
    row.append(node('h3','Mina dokument'),button('Öppna fil',()=>{dialog.close();$('open').click();},undefined,'folder-open'));
    const bar=node('div',undefined,'library-filters'),search=Edit.textbox();
    search.type='search';search.placeholder='Sök bland dina dokument';search.setAttribute('aria-label',search.placeholder);
    const filter=Edit.opts([['','Alla filtyper'],...types.map(([k,l])=>[k,l])]);filter.setAttribute('aria-label','Filtyp');
    bar.append(search,filter);
    const list=node('div',undefined,'office-recents');
    const current=doc?{...infoFor(doc),name:$('title').value}:null;
    const recent=[...(current?[current]:[]),...library.filter(i=>i.id!==current?.id)];
    function fmtUpdated(ts){
      if(!ts)return '';
      const d=new Date(ts),now=new Date();
      if(d.toDateString()===now.toDateString())return 'Idag '+d.toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'});
      return d.toLocaleDateString('sv-SE',{day:'numeric',month:'short'});
    }
    function render(){
      const q=search.value.trim().toLocaleLowerCase('sv');
      list.replaceChildren();
      for(const item of recent.filter(i=>(!filter.value||fileKind(i)===filter.value)&&[i.name,i.diskName].some(s=>s?.toLocaleLowerCase('sv').includes(q)))){
        const b=button('',protect(async()=>{dialog.close();await choose(item.id);}));
        addDocumentIcon(b,item,item.name);
        const when=fmtUpdated(item.updated);
        const sub=(item.diskName||documentTypes[fileKind(item)].label)+(when?' · '+when:'');
        const copy=node('span');copy.append(node('strong',item.name),node('small',sub));
        b.append(copy);if(item.id===current?.id)b.append(node('small','Öppet','office-current'));list.append(b);
      }
      if(!list.children.length)list.append(node('p','Inga dokument matchar sökningen.','dlg-note'));
    }
    search.oninput=filter.onchange=render;
    const backupRow=node('div',undefined,'office-backup-bar');
    backupRow.append(
      button('Säkerhetskopiera bibliotek (ZIP)',()=>window.ZagrosEnhancements?.exportBackupZip(),undefined,'archive'),
      button('Återställ säkerhetskopia',()=>window.ZagrosEnhancements?.importBackupZip(),undefined,'upload'),
      button('Versionshistorik',()=>window.ZagrosEnhancements?.openSnapshots(),undefined,'history'),
      button('Kortkommandon',()=>window.ZagrosEnhancements?.openShortcuts(),undefined,'keyboard')
    );
    body.append(row,bar,list,backupRow);render();actions.firstElementChild.focus();
  }
  $('suiteIdentity').onclick=openWorkspace;$('suiteHome').onclick=openWorkspace;
  function sync(){
    const kind=fileKind(doc),mode=$('activeEditorLabel');
    mode.replaceChildren(icon(documentTypes[kind].glyph),documentTypes[kind].label);
    mode.dataset.kind=kind;
  }
  document.addEventListener('draftmounted',sync);if(doc)sync();
})();
