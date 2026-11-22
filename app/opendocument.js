'use strict';
const OpenDocument=(()=>{
  const current=layout=>({pptx:'odp',xlsx:'ods'})[layout.suite?.kind]||'odt';
  async function read(target,file,ext){
    const ctx=await OdfPackage.context(file,ext);
    if(ext==='odt')target.html=(await OdfText.projection(ctx)).html;
    else if(ext==='ods')await OdfSheet.read(ctx,target);
    else await OdfSlides.read(ctx,target);
    target.odfSource=file.slice(0,file.size);target.odfFormat=ext;
  }
  async function write(target,layout,root,ext){
    const ctx=await OdfPackage.context(target.odfFormat===ext?target.odfSource:null,ext);
    if(ext==='odt')await OdfText.write(ctx,root);else if(ext==='ods')OdfSheet.write(ctx,layout.suite);else OdfSlides.write(ctx,layout.suite,target.suiteAssets||{});
    return ctx.output();
  }
  async function copy(){const owner=doc,layout=structuredClone(doc.layout),dest=current(layout),root=ed.cloneNode(true),name=cleanName($('title').value);
    await PapyraFiles.shareCopy(await write(owner,layout,root,dest),name+'.'+dest);
  }
  async function officeCopy(){
    const owner=doc,layout=structuredClone(owner.layout),root=ed.cloneNode(true),ext=layout.suite?.kind||'docx',name=cleanName($('title').value);
    const blob=layout.suite?await PapyraSuite.exportFile(owner,layout.suite):await Word.write(root,name,layout);
    await PapyraFiles.shareCopy(blob,name+'.'+ext);
  }
  function mount(){WriterTools14.mount();const native=button('Spara kopia som DOCX',protect(officeCopy),undefined,'download');$('filemenu').append(native);
    const sync=()=>{native.hidden=doc?.odfFormat!=='odt'};document.addEventListener('draftmounted',sync);sync();$('filemenu').append(button('Spara kopia som ODT',protect(copy),undefined,'download'));}
  return {read,write,copy,officeCopy,mount};
})();
OpenDocument.mount();
