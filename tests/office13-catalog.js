/* Run inside the app on a throwaway document. Exercise every 13.0 catalog entry. */
async () => {
  const errors=[], seen=new Set();
  const originalDownload=Fieldwork.download, originalClip=Edit.writeClip;
  let exported=[], copied='';
  Fieldwork.download=(blob,name)=>{if(!blob.size)throw Error('Tom fil '+name);exported.push(name);};
  Edit.writeClip=s=>{copied=s;};
  const close=()=>{if(dialog.open)dialog.close();};
  function check(ok,name){if(!ok)throw Error(name);}
  function fixture(key){
    const root=document.createElement('div');
    root.innerHTML='<h1>1. Introduktion</h1><p>Exempel ... 100% − EUR. Två Ord (TODO).</p><blockquote>Källa</blockquote>'+
      '<p>Europeiska unionen (EU). En fråga? 10.1000/test.</p><p><mark>Markerat</mark> <a href="mailto:namn@example.org">E-post</a> <span data-note-kind="footnote" data-note-text="Källnot">1</span></p><p><img alt="Bildtext"></p>';
    const t=document.createElement('table'), data=[['Grupp','Värde','Jämför'],['A','2','10'],['A','3','20'],['B','4','30'],['B','5','40'],['','6','50'],['C','110','15']];
    data.forEach((r,i)=>{const tr=t.insertRow();r.forEach(v=>{const cell=document.createElement(i?'td':'th');cell.textContent=v;tr.append(cell);});});
    root.append(t);ed.replaceChildren(...root.childNodes);
    const c=t.rows[1].cells[['dupe-keys','missingkey','pairs','splitname','cumcount','crosstab'].includes(key)?0:1];
    const target=['Bearbeta markerad text'].includes(WriterTools13.entries.find(e=>e.id==='writer13-'+key)?.group)?ed.querySelector('p'):c;
    const r=Edit.pick(target);return Edit.capture(target,r);
  }
  try{
    for(const entry of WriterTools13.entries){
      close();const key=entry.id.slice('writer13-'.length),c=fixture(key);exported=[];
      try{
        check(entry.allowed(c),'Otillgängligt kommando');
        await Edit.execute(entry.id,c);
        if(entry.group==='Bearbeta dokumenttabeller'||['crosstab','col-compare','corrmatrix'].includes(key))check(ed.querySelectorAll('table').length===2,'Tabellresultat saknas');
        if(['epub','chapters','textile','asciidoc','restructured','jsonl','outline-html','tab-md','tab-sql','tab-xml'].includes(key))check(exported.length===1,'Export saknas');
        seen.add(entry.id);
      }catch(e){errors.push(entry.id+': '+e.message);}
    }
    close();await PapyraSuite.create('pptx',true);
    const ctx=SlideUI.toolsContext(),initial=structuredClone(ctx.deck());
    for(const entry of SlideTools13.entries){
      close();ctx.reorder(structuredClone(initial.slides),null);
      ctx.select(0);
      const sl=ctx.slide();
      ctx.append([{...PapyraDeck.box(ctx.nextId(sl),'Första raden\nAndra raden',20,20,40,30,24),name:'Testobjekt'}]);
      ctx.change({...ctx.slide(),notes:'Talarens underlag',notesChanged:true});exported=[];copied='';
      try{
        await entry.run(ctx);
        if(dialog.open&&body.querySelector('.dlg-actions .primary')){
          if(entry.id==='replace-deck'){
            const f=body.querySelectorAll('input');f[0].value='Dagens';f[1].value='Nytt';
          }
          body.querySelector('.dlg-actions .primary').click();
          await new Promise(resolve=>setTimeout(resolve,0));
          check($('dialogTitle').textContent!=='Det gick inte att slutföra','Kommandofel');
        }
        if(entry.group==='Infoga figurer')check(ctx.item().geom===entry.id.slice(6),'Fel figur');
        if(entry.group==='Redigerbara diagram')check(ctx.slide().objects.length>sl.objects.length+1,'Diagrammet saknar delar');
        if(entry.group==='Granska presentationen')check(dialog.open&&body.querySelector('.library-list'),'Granskningsresultat saknas');
        if(entry.group==='Manus och filutbyte')check(exported.length===1||copied.length>0,'Utdata saknas');
        if(['loop','timed','curtain','speaker','jump'].includes(entry.id)){
          check(document.querySelector('.slide-show'),'Bildspel saknas');SlideUI.endShow();
        }
        seen.add('slide-'+entry.id);
      }catch(e){errors.push(entry.id+': '+e.message);}
    }
  }finally{
    close();SlideUI.endShow();Fieldwork.download=originalDownload;Edit.writeClip=originalClip;
  }
  return {executed:seen.size,errors};
}

