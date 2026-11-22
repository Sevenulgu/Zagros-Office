'use strict';
const OdfSlides=(()=>{
  const {is,kids,all,get,set,make,mm,flatten,putText}=OdfPackage;
  function dimensions(ctx,deck){
    const p=all(ctx.styles,'style:page-layout-properties')[0],w=mm(get(p,'fo:page-width'))||280,h=mm(get(p,'fo:page-height'))||(deck?w*deck.cy/deck.cx:157.5);
    return {w,h};
  }
  const managed=n=>['draw:frame','draw:rect','draw:ellipse','draw:custom-shape'].some(q=>is(n,q));
  async function read(ctx,target){
    const pages=kids(ctx.body,'draw:page');if(!pages.length||pages.length>350)throw Error('Presentationen behöver innehålla mellan 1 och 350 bilder.');
    const z=await OfficePackage.load(await OfficePackage.blank('pptx')),assets={},deck=await PapyraDeck.read(z,assets),base=deck.slides[0],{w,h}=dimensions(ctx);
    deck.cx=Math.round(w*36000);deck.cy=Math.round(h*36000);const main=await OfficePackage.main(z,'pptx'),size=OfficePackage.all(main.part,'sldSz')[0];size.setAttribute('cx',deck.cx);size.setAttribute('cy',deck.cy);OfficePackage.save(z,main.path,main.part);
    deck.slides=[];const maps=[];
    for(const [i,page] of pages.entries()){
      const sl={path:'ppt/slides/odf-'+(i+1)+'.xml',layout:base.layout,objects:[],notes:'',unsupported:0,bg:'#ffffff',hidden:get(page,'presentation:visibility')==='hidden',hiddenChanged:true},map={};
      const pageStyle=ctx.props('drawing-page',get(page,'draw:style-name'));if(pageStyle['fill-color']){sl.bg=pageStyle['fill-color'];sl.bgChanged=true;}
      for(const [j,el] of [...page.children].entries()){
        if(is(el,'presentation:notes')){sl.notes=all(el,'draw:frame').filter(f=>get(f,'presentation:class')==='notes').flatMap(f=>all(f,'text:p').map(flatten)).join('\n');sl.notesChanged=!!sl.notes;continue;}
        if(!managed(el)){sl.unsupported++;continue;}
        const frame=is(el,'draw:frame'),img=kids(el,'draw:image')[0],tx=kids(el,'draw:text-box')[0],p=all(el,'text:p'),id=String(j+2);
        if(frame&&!img&&!tx){sl.unsupported++;continue;}
        const coord=(key,fallback,span)=>{const n=mm(get(el,'svg:'+key));return n===null?fallback:100*n/span;};
        const o=PapyraDeck.box(id,p.map(flatten).join('\n'),coord('x',6,w),coord('y',8,h),coord('width',70,w),coord('height',22,h));
        const st=get(el,'draw:style-name'),f=ctx.props('graphic',st),t=ctx.props('paragraph',get(p[0],'text:style-name'));
        Object.assign(o,{name:get(el,'draw:name')||'Objekt '+id,description:kids(el,'svg:desc')[0]?.textContent||'',geom:is(el,'draw:ellipse')?'ellipse':'rect',fill:f.fill==='none'?'':f['fill-color']||'',color:t.color||o.color,bold:t['font-weight']==='bold',italic:t['font-style']==='italic',size:parseFloat(t['font-size'])||o.size});
        if(img){const data=await ctx.asset(get(img,'xlink:href'));if(!data){sl.unsupported++;continue;}o.kind='image';o.asset='odf-'+i+'-'+j;assets[o.asset]=data;}
        sl.objects.push(o);map[id]=j;
      }
      maps.push({map,unsupported:sl.unsupported});deck.slides.push(sl);
    }
    const work=await PapyraDeck.write(z,deck,assets);await PapyraSuite.importInto(target,work,'pptx');
    target.layout.suite.slides.forEach((s,i)=>{s.odfIndex=i;s.odfObjects=maps[i].map;s.unsupported=maps[i].unsupported;});
  }
  function write(ctx,deck,assets){
    const originals=kids(ctx.body,'draw:page'),{w,h}=dimensions(ctx,deck);let master=get(originals[0],'draw:master-page-name')||'Standard';
    if(!ctx.styles){const d=OfficePackage.parse('<office:document-styles xmlns:office="'+OdfPackage.ns.office+'" office:version="1.3"/>'),a=make(d.documentElement,'office:automatic-styles'),pg=make(a,'style:page-layout',{'style:name':'ZagrosOfficeLayout'});
      make(pg,'style:page-layout-properties',{'fo:page-width':w+'mm','fo:page-height':h+'mm','style:print-orientation':w>h?'landscape':'portrait'});make(make(d.documentElement,'office:master-styles'),'style:master-page',{'style:name':master,'style:page-layout-name':'ZagrosOfficeLayout'});
      OfficePackage.save(ctx.z,'styles.xml',d);make(ctx.manifest.documentElement,'manifest:file-entry',{'manifest:full-path':'styles.xml','manifest:media-type':'text/xml'});}
    originals.forEach(p=>p.remove());const used=new Set();
    for(const [i,s] of deck.slides.entries()){
      const original=originals[s.odfIndex],page=original?original.cloneNode(true):make(ctx.body,'draw:page');ctx.body.append(page);
      const children=[...page.children],map=s.odfObjects||{},name=get(page,'draw:name')||'Bild '+(i+1);let unique=name,counter=2;while(used.has(unique))unique=name+' ('+(counter++)+')';used.add(unique);
      set(page,'draw:name',unique);if(!get(page,'draw:master-page-name'))set(page,'draw:master-page-name',master);
      if(s.hiddenChanged||!original)set(page,'presentation:visibility',s.hidden?'hidden':'visible');
      if(s.bgChanged||!original)set(page,'draw:style-name',ctx.style('drawing-page',get(page,'draw:style-name'),{'drawing-page':{'draw:fill':'solid','draw:fill-color':s.bg||'#ffffff'}}));
      if(s.transitionChanged&&s.transition)throw Error('Spara en PPTX-kopia för att behålla den nya övergången.');
      for(const [id,j] of Object.entries(map))if(!s.objects.some(o=>o.id===id))children[j]?.remove();
      for(const o of s.objects){const old=children[map[o.id]],ch=o.change||{};
        if(old&&!o.added&&!Object.keys(ch).length){if(s.orderChanged)page.append(old);continue;}
        if(o.kind==='video')throw Error('Spara en PPTX-kopia för att behålla en ny video.');
        const fresh=!old,e=old||make(page,o.kind==='image'?'draw:frame':o.geom==='ellipse'?'draw:ellipse':o.geom==='rect'||!o.geom?'draw:rect':'draw:custom-shape');
        if(fresh&&is(e,'draw:custom-shape'))make(e,'draw:enhanced-geometry',{'draw:type':'ooxml-'+o.geom});
        if(s.orderChanged)page.append(e);set(e,'draw:name',o.name||'Objekt '+o.id);
        if(fresh||ch.pos||ch.transform){for(const [k,dim] of [['x',w],['y',h],['width',w],['height',h]])set(e,'svg:'+k,(o[{width:'w',height:'h'}[k]||k]*dim/100)+'mm');
          if(ch.transform||fresh&&o.rotation){if(o.flipH||o.flipV)throw Error('Spara en PPTX-kopia för att behålla spegelvändning.');set(e,'draw:transform',o.rotation?'rotate('+(-o.rotation*Math.PI/180)+')':null);}}
        if(fresh||ch.fill){set(e,'draw:style-name',ctx.style('graphic',get(e,'draw:style-name'),{graphic:{'draw:fill':o.fill?'solid':'none',...(o.fill?{'draw:fill-color':o.fill}:{}),'draw:stroke':'none'}}));}
        if(fresh||ch.description){kids(e,'svg:desc').forEach(n=>n.remove());if(o.description)make(e,'svg:desc').textContent=o.description;}
        if(o.kind==='image'){if(fresh)make(e,'draw:image',{'xlink:href':ctx.embed(assets[o.asset]),'xlink:type':'simple','xlink:show':'embed','xlink:actuate':'onLoad'});continue;}
        const tx=is(e,'draw:frame')?kids(e,'draw:text-box')[0]||make(e,'draw:text-box'):e;
        if(fresh||ch.text){let lines=o.text.split('\n'),paras=all(tx,'text:p');const prior=get(paras[0],'text:style-name');paras.forEach(p=>p.remove());for(const line of lines){const p=make(tx,'text:p');if(prior)set(p,'text:style-name',prior);putText(p,line);}}
        if(fresh||['size','font','bold','italic','color','align','underline'].some(k=>ch[k]))for(const p of all(tx,'text:p'))set(p,'text:style-name',ctx.style('paragraph',get(p,'text:style-name'),{text:{'fo:font-size':o.size+'pt','fo:color':o.color,'fo:font-weight':o.bold?'bold':'normal','fo:font-style':o.italic?'italic':'normal',...(o.font?{'fo:font-family':o.font}:{}),'style:text-underline-style':o.underline?'solid':'none'},paragraph:{'fo:text-align':({ctr:'center',r:'end'})[o.align]||'start'}}));
      }
      if(s.notesChanged||!original&&s.notes){const notes=kids(page,'presentation:notes')[0]||make(page,'presentation:notes'),frame=kids(notes,'draw:frame').find(f=>get(f,'presentation:class')==='notes')||make(notes,'draw:frame',{'presentation:class':'notes','svg:width':'180mm','svg:height':'100mm','svg:x':'10mm','svg:y':'10mm'});const tx=kids(frame,'draw:text-box')[0]||make(frame,'draw:text-box');tx.replaceChildren();for(const v of (s.notes||'').split('\n'))putText(make(tx,'text:p'),v);}
    }
  }
  return {read,write};
})();
