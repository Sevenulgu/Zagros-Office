'use strict';
const PapyraDeck=(()=>{
  const X=OfficePackage,{ns,xml,one,all,children,el,save,rels,links,byRel,target,addRel,override,main,output}=X;
  const type='application/vnd.openxmlformats-officedocument.presentationml.';
  const att=(n,k)=>n?.getAttribute(k),idOf=s=>att(all(s,'cNvPr')[0],'id');
  const linked=(d,p,k)=>{const r=links(d).find(n=>att(n,'Type').endsWith('/'+k));return r?target(d,p,att(r,'Id')):''};
  const textOf=body=>children(body,'p').map(p=>[...p.children].map(r=>r.localName==='br'?'\n':one(r,'t')?.textContent||'').join('')).join('\n');
  const hex=c=>/^#[a-f\d]{6}$/i.test(c)?c.slice(1).toUpperCase():'FFFFFF';
  function solid(n){const val=att(one(one(n,'solidFill'),'srgbClr'),'val');return /^[a-f\d]{6}$/i.test(val)?'#'+val:''}
  function noteBody(d){return all(d,'sp').find(s=>att(all(s,'ph')[0],'type')==='body')}
  const escHtml=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function richHtmlOf(tx,base){
    if(!tx)return '';
    const paras=children(tx,'p');let hasRich=false;
    const blocks=[];
    for(const p of paras){
      const pp=one(p,'pPr'),bullet=!!(one(pp,'buChar')||one(pp,'buAutoNum'));
      if(bullet)hasRich=true;
      const runs=[];
      for(const ch of p.children){
        if(ch.localName==='br'){runs.push('<br>');continue}
        if(ch.localName!=='r')continue;
        const txt=one(ch,'t')?.textContent||'';
        const rp=one(ch,'rPr');
        const b=rp?att(rp,'b')==='1':base.bold;
        const i=rp?att(rp,'i')==='1':base.italic;
        const u=rp?(!!att(rp,'u')&&att(rp,'u')!=='none'):base.underline;
        const c=solid(rp)||base.color;
        if(b!==base.bold||i!==base.italic||u!==base.underline||(c&&c.toLowerCase()!==base.color.toLowerCase()))hasRich=true;
        let out=escHtml(txt);
        if(u)out='<u>'+out+'</u>';
        if(i)out='<em>'+out+'</em>';
        if(b)out='<strong>'+out+'</strong>';
        if(c&&c.toLowerCase()!==base.color.toLowerCase())out='<span style="color:'+c+'">'+out+'</span>';
        runs.push(out);
      }
      blocks.push({bullet,html:runs.join('')||'<br>'});
    }
    if(!hasRich)return '';
    let html='',inList=false;
    for(const b of blocks){
      if(b.bullet){if(!inList){html+='<ul>';inList=true}html+='<li>'+b.html+'</li>'}
      else{if(inList){html+='</ul>';inList=false}html+='<div>'+b.html+'</div>'}
    }
    if(inList)html+='</ul>';
    return html;
  }
  function rgbToHex(c){
    if(!c)return '';
    if(/^#[a-f\d]{6}$/i.test(c))return c.toLowerCase();
    const m=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(c);
    if(!m)return '';
    return '#'+[m[1],m[2],m[3]].map(v=>Math.max(0,Math.min(255,+v)).toString(16).padStart(2,'0')).join('');
  }
  function parseRichParagraphs(html,base){
    const box=document.createElement('div');box.innerHTML=html||'';
    const paras=[];let current={bullet:false,runs:[]};
    function flush(force=false){if(current.runs.length||force){paras.push(current);current={bullet:false,runs:[]}}}
    function walk(node,st){
      if(node.nodeType===3){if(node.data)current.runs.push({text:node.data,...st});return}
      if(node.nodeType!==1)return;
      const tag=node.tagName.toLowerCase();
      if(tag==='br'){current.runs.push({br:true});return}
      if(tag==='ul'||tag==='ol'){flush();for(const ch of node.childNodes)walk(ch,st);return}
      if(tag==='li'){flush();current={bullet:true,runs:[]};for(const ch of node.childNodes)walk(ch,st);flush(true);return}
      if(tag==='p'||tag==='div'){flush();const next={...st};for(const ch of node.childNodes)walk(ch,next);flush(true);return}
      const next={...st};
      if(tag==='b'||tag==='strong')next.bold=true;
      if(tag==='i'||tag==='em')next.italic=true;
      if(tag==='u')next.underline=true;
      const col=rgbToHex(node.style?.color);if(col)next.color=col;
      if(node.style?.fontWeight==='bold'||Number(node.style?.fontWeight)>=600)next.bold=true;
      if(node.style?.fontStyle==='italic')next.italic=true;
      if((node.style?.textDecoration||'').includes('underline'))next.underline=true;
      for(const ch of node.childNodes)walk(ch,next);
    }
    const baseStyle={bold:!!base.bold,italic:!!base.italic,underline:!!base.underline,color:base.color||'#272335'};
    for(const ch of box.childNodes)walk(ch,baseStyle);
    flush();
    return paras.length?paras:[{bullet:false,runs:[{text:'',...baseStyle}]}];
  }
  function jumpTarget(shape,rs,path){
    const click=one(all(shape,'cNvPr')[0],'hlinkClick');
    if(att(click,'action')!=='ppaction://hlinksldjump')return '';
    const id=click.getAttributeNS(ns.r,'id');
    return att(byRel(rs,id),'Type')===ns.r+'/slide'?target(rs,path,id):'';
  }
  function writeJump(shape,rs,dest){
    const nv=all(shape,'cNvPr')[0];
    if(!nv)return;
    const old=one(nv,'hlinkClick');
    if(old){
      const rid=old.getAttributeNS(ns.r,'id');
      old.remove();
      // A relationship can be shared by multiple shapes or runs.
      const doc=shape.ownerDocument;
      if(rid&&![...doc.getElementsByTagName('*')].some(n=>n.getAttributeNS(ns.r,'id')===rid)){
        byRel(rs,rid)?.remove();
      }
    }
    if(!dest)return;
    const click=el(nv,'a','hlinkClick',{action:'ppaction://hlinksldjump'},nv.firstElementChild);
    click.setAttributeNS(ns.r,'r:id',addRel(rs,'slide',dest));
  }
  // A custom show refers to slide relationships, independent of the current order.
  function readShows(m,slides){
    const paths=new Map(slides.map(s=>[s.rel,s.path]));
    return children(one(m.part.documentElement,'custShowLst'),'custShow').map(show=>({
      name:att(show,'name')||'Bildurval',id:att(show,'id'),
      paths:children(one(show,'sldLst'),'sld').map(item=>paths.get(item.getAttributeNS(ns.r,'id'))).filter(Boolean)
    }));
  }
  function writeShows(m,shows){
    const root=m.part.documentElement;
    let list=one(root,'custShowLst');
    const before=[...root.children].find(n=>['photoAlbum','custDataLst','kinsoku','defaultTextStyle','modifyVerifier','extLst'].includes(n.localName));
    const rels=new Map(children(one(root,'sldIdLst'),'sldId').map(sl=>{
      const id=sl.getAttributeNS(ns.r,'id');return [target(m.relations,m.path,id),id];
    }));
    const old=new Map(children(list,'custShow').map(el=>[att(el,'id'),el]));
    const used=new Set(old.keys());let next=1;
    for(const show of shows){
      const ids=show.paths.map(path=>rels.get(path)).filter(Boolean);
      if(!ids.length)continue;
      if(!list)list=el(root,'p','custShowLst',{},before||null);
      let item=old.get(show.id);
      if(item)old.delete(show.id);
      else{
        while(used.has(String(next)))next++;
        item=el(list,'p','custShow',{id:next++});
      }
      item.setAttribute('name',show.name);
      const refs=one(item,'sldLst')||el(item,'p','sldLst',{},one(item,'extLst')||null);
      for(const row of children(refs,'sld'))row.remove();
      for(const id of ids)el(refs,'p','sld').setAttributeNS(ns.r,'r:id',id);
    }
    for(const item of old.values())item.remove();
    if(list&&!children(list,'custShow').length)list.remove();
  }
  async function read(z,assets){
    const m=await main(z,'pptx'),size=one(m.part.documentElement,'sldSz'),cx=+att(size,'cx'),cy=+att(size,'cy');
    if(!(cx>0&&cy>0))throw Error('Presentationen saknar giltiga sidmått.');
    const slides=[],layouts=new Map(),types=SlideVideo.contentTypes(await xml(z,'[Content_Types].xml'));
    for(const entry of children(one(m.part.documentElement,'sldIdLst'),'sldId')){
      if(slides.length>=350)throw Error('Zagros Office kan öppna upp till 350 presentationsbilder.');
      const rel=entry.getAttributeNS(ns.r,'id'),path=target(m.relations,m.path,rel),d=await xml(z,path),r=await rels(z,path),layout=linked(r,path,'slideLayout');
      if(layout&&!layouts.has(layout))layouts.set(layout,all(await xml(z,layout),'sp'));
      const slide={path,rel,layout,objects:[],notes:'',bg:solid(one(one(one(d.documentElement,'cSld'),'bg'),'bgPr'))||'#ffffff',unsupported:0};
      const tree=one(one(d.documentElement,'cSld'),'spTree');
      slide.hidden=['0','false'].includes(att(d.documentElement,'show'));
      slide.transition=one(d.documentElement,'transition')?.firstElementChild?.localName||'';
      slide.maxId=Math.max(1,...all(tree,'cNvPr').map(n=>+att(n,'id')||1));
      for(const s of tree.children){
        if(['nvGrpSpPr','grpSpPr','extLst'].includes(s.localName))continue;
        if (s.localName==='graphicFrame') {
          const table = readTable(s,cx,cy);
          if(table) { const jump=jumpTarget(s,r,path);if(jump)table.jump24=jump;slide.objects.push(table); continue; }
        }
        if(!['sp','pic'].includes(s.localName)){slide.unsupported++;continue}
        const sp=one(s,'spPr'),ph=all(s,'ph')[0],kind=att(ph,'type')||'body',idx=att(ph,'idx')||'0';
        const inherited=ph&&layouts.get(layout)?.find(o=>{const p=all(o,'ph')[0];return p&&(att(p,'idx')||'0')===idx});
        const xf=one(sp,'xfrm')||one(one(inherited,'spPr'),'xfrm'),off=one(xf,'off'),ext=one(xf,'ext'),isTitle=['title','ctrTitle'].includes(kind),tx=one(s,'txBody'),props=all(tx,'rPr')[0];
        const item={id:idOf(s),kind:s.localName==='pic'?'image':'text',name:att(all(s,'cNvPr')[0],'name')||'Objekt',text:textOf(tx),x:off?100*+att(off,'x')/cx:7,y:off?100*+att(off,'y')/cy:isTitle?7:28,w:ext?100*+att(ext,'cx')/cx:86,h:ext?100*+att(ext,'cy')/cy:isTitle?17:60,
          font:att(one(props,'latin'),'typeface')||'',align:att(one(one(tx,'p'),'pPr'),'algn')||'l',underline:!!att(props,'u')&&att(props,'u')!=='none',size:+att(props,'sz')/100||(isTitle?32:20),bold:att(props,'b')==='1',italic:att(props,'i')==='1',color:solid(props)||'#272335',fill:solid(sp)||'',geom:att(one(sp,'prstGeom'),'prst')||'rect'};
        if(item.kind==='text'){const rich=richHtmlOf(tx,item);if(rich)item.richHtml=rich}
        item.description=att(all(s,'cNvPr')[0],'descr')||'';
        const jump=jumpTarget(s,r,path);if(jump)item.jump24=jump;
        if(att(one(one(s,'txBody'),'bodyPr'),'anchor')==='ctr')item.middle255=true;
        item.rotation=Number(att(xf,'rot')||0)/60000;
        item.flipH=['1','true'].includes(att(xf,'flipH'));item.flipV=['1','true'].includes(att(xf,'flipV'));
        if(item.kind==='image'){
          const isVideo=await SlideVideo.read(s,r,path,z,types,assets,item);
          const image=all(s,'blip')[0],poster=target(r,path,image?.getAttributeNS(ns.r,'embed'));
          if(poster&&z.file(poster)&&/\.(png|jpe?g|gif|webp)$/i.test(poster)){
            if(!assets[poster]){const ext=poster.split('.').pop().toLowerCase().replace('jpg','jpeg');assets[poster]='data:image/'+ext+';base64,'+await z.file(poster).async('base64')}
            if(isVideo)item.poster=poster;else item.asset=poster;
          }else if(!isVideo){slide.unsupported++;continue}
        }slide.objects.push(item);
      }
      const notes=linked(r,path,'notesSlide');if(notes){slide.notes=textOf(one(noteBody(await xml(z,notes)),'txBody'))}
      slides.push(slide);
    }
    if(!slides.length)throw Error('Presentationen saknar bilder.');return {kind:'pptx',cx,cy,slides,shows257:readShows(m,slides)};
  }
  function setFill(root,color){if(!root||!color)return;const prior=[...root.children].find(n=>['noFill','solidFill','gradFill','blipFill','pattFill','grpFill'].includes(n.localName));
    const fill=el(root,'a','solidFill',{},prior||[...root.children].find(n=>['ln','effectLst','effectDag','latin','ea','cs','hlinkClick','extLst'].includes(n.localName))||null);prior?.remove();el(fill,'a','srgbClr',{val:hex(color)})}
  function setText(shape,text,obj,changes={}){
    let tx=one(shape,'txBody');if(!tx){tx=el(shape,'p','txBody');el(tx,'a','bodyPr');el(tx,'a','lstStyle')}
    let wroteRich=false;
    if(obj?.richHtml&&(changes.text||!children(tx,'p').length)){
      const old=children(tx,'p'),paras=parseRichParagraphs(obj.richHtml,obj);
      for(const para of paras){
        const p=el(tx,'a','p');
        const pp=el(p,'a','pPr',{algn:obj.align||'l',...(para.bullet?{marL:'285750',indent:'-285750'}:{})});
        if(para.bullet)el(pp,'a','buChar',{char:'•'});
        const runs=para.runs.length?para.runs:[{text:'',bold:!!obj.bold,italic:!!obj.italic,underline:!!obj.underline,color:obj.color}];
        for(const run of runs){
          if(run.br){el(p,'a','br');continue}
          const r=el(p,'a','r'),rp=el(r,'a','rPr',{sz:String(Math.round((obj.size||20)*100)),b:run.bold?'1':'0',i:run.italic?'1':'0',u:run.underline?'sng':'none'});
          if(run.color)setFill(rp,run.color);
          if(obj.font)el(rp,'a','latin',{typeface:obj.font});
          el(r,'a','t').textContent=run.text;
        }
      }
      old.forEach(n=>n.remove());wroteRich=true;
    }else if(changes.text||!children(tx,'p').length){
      const old=children(tx,'p'),first=old[0];for(const [i,line] of text.split('\n').entries()){
        const prior=old[i]||first,p=el(tx,'a','p');const pp=one(prior,'pPr');if(pp)p.append(pp.cloneNode(true));
        const r=el(p,'a','r'),rp=one(one(prior,'r'),'rPr');if(rp)r.append(rp.cloneNode(true));el(r,'a','t').textContent=line;
      }old.forEach(n=>n.remove());
    }
    if(obj&&changes.align)for(const p of children(tx,'p')){const pp=one(p,'pPr')||el(p,'a','pPr',{},p.firstElementChild);pp.setAttribute('algn',obj.align||'l')}
    if(obj&&!wroteRich)for(const run of all(tx,'r')){
      const props=one(run,'rPr')||el(run,'a','rPr',{},run.firstElementChild);
      if(changes.font&&obj.font){const f=one(props,'latin')||el(props,'a','latin',{},[...props.children].find(n=>['ea','cs','hlinkClick','extLst'].includes(n.localName))||null);f.setAttribute('typeface',obj.font)}
      if(changes.underline)props.setAttribute('u',obj.underline?'sng':'none');
      if(changes.size)props.setAttribute('sz',Math.round(obj.size*100));if(changes.bold)props.setAttribute('b',obj.bold?'1':'0');if(changes.italic)props.setAttribute('i',obj.italic?'1':'0');if(changes.color)setFill(props,obj.color);
    }
  }
  // Plain rectangular DrawingML tables are editable. Leave merged / unfamiliar
  // tables in their original XML rather than changing the structure on save.
  function readTable(frame,cx,cy) {
    const table=one(one(one(frame,'graphic'),'graphicData'),'tbl');
    if (!table) return null;
    const xf=one(frame,'xfrm'),off=one(xf,'off'),ext=one(xf,'ext');
    const trs=children(table,'tr'), cols=children(one(table,'tblGrid'),'gridCol').length;
    if (!cols || !trs.length || !off || !ext || cols*trs.length>2000) return null;
    const rows=[];
    for(const tr of trs){
      const cells=children(tr,'tc');
      if(cells.length!==cols || cells.some(c=>['hMerge','vMerge','gridSpan','rowSpan'].some(k=>c.hasAttribute(k))))return null;
      rows.push(cells.map(c=>textOf(one(c,'txBody'))));
    }
    const meta=all(frame,'cNvPr')[0];
    return {kind:'table',id:idOf(frame),name:att(meta,'name')||'Tabell',description:att(meta,'descr')||'',
      x:100*+att(off,'x')/cx,y:100*+att(off,'y')/cy,w:100*+att(ext,'cx')/cx,h:100*+att(ext,'cy')/cy,
      size:+att(all(table,'rPr')[0],'sz')/100||15,rows,fill:'#ffffff',color:'#1d1d1f'};
  }
  function updateTable(frame,o,deck) {
    const nv=one(frame,'nvGraphicFramePr')||el(frame,'p','nvGraphicFramePr');
    if(!one(nv,'cNvPr')){
      el(nv,'p','cNvPr',{id:o.id,name:o.name||'Tabell'});
      el(nv,'p','cNvGraphicFramePr'); el(nv,'p','nvPr');
    }
    if(o.added||o.change?.description)one(nv,'cNvPr').setAttribute('descr',o.description||'');
    const xf=one(frame,'xfrm')||el(frame,'p','xfrm');
    const off=one(xf,'off')||el(xf,'a','off'),ext=one(xf,'ext')||el(xf,'a','ext');
    const width=Math.round(o.w*deck.cx/100),height=Math.round(o.h*deck.cy/100);
    off.setAttribute('x',Math.round(o.x*deck.cx/100));off.setAttribute('y',Math.round(o.y*deck.cy/100));
    ext.setAttribute('cx',width);ext.setAttribute('cy',height);
    let tbl=all(frame,'tbl')[0];
    if(!tbl){
      const data=el(el(frame,'a','graphic'),'a','graphicData',{uri:ns.a.replace(/main$/,'table')});
      tbl=el(data,'a','tbl');
      el(tbl,'a','tblPr',{firstRow:1,bandRow:1}); el(tbl,'a','tblGrid');
    }
    const grid=one(tbl,'tblGrid'),count=o.rows[0].length;
    const existing=children(tbl,'tr');
    const resize=existing.length!==o.rows.length || children(grid,'gridCol').length!==count || o.change?.transform;
    if(resize){
      grid.replaceChildren();
      for(let j=0;j<count;j++) el(grid,'a','gridCol',{w:Math.round(width/count)});
    }
    existing.slice(o.rows.length).forEach(n=>n.remove());
    o.rows.forEach((row,i)=>{
      const tr=existing[i]||el(tbl,'a','tr');
      if(resize)tr.setAttribute('h',Math.round(height/o.rows.length));
      const cells=children(tr,'tc');
      cells.slice(count).forEach(n=>n.remove());
      row.forEach((value,j)=>{
        const tc=cells[j]||el(tr,'a','tc',{},one(tr,'extLst')||null);
        const tx=one(tc,'txBody')||el(tc,'a','txBody',{},tc.firstElementChild);
        if(!cells[j]){
          el(tx,'a','bodyPr');el(tx,'a','lstStyle');
          setFill(el(tc,'a','tcPr'),i?(i%2?'#ffffff':'#edf2f8'):'#233b5c');
        }else if(textOf(tx)===value)return;
        const prior=all(tx,'rPr')[0];
        children(tx,'p').forEach(n=>n.remove());
        for(const line of String(value).split('\n')){
          const run=el(el(tx,'a','p'),'a','r');
          if(prior)run.append(prior.cloneNode(true));
          else setFill(el(run,'a','rPr',{sz:Math.round((o.size||15)*100),b:i?0:1}),i?'#18263a':'#ffffff');
          el(run,'a','t').textContent=line;
        }
      });
    });
  }
  function newShape(tree,o,z,rs,assets,types){
    if (o.kind==='table') return el(tree,'p','graphicFrame',{},one(tree,'extLst')||null);
    const image=o.kind==='image'||o.kind==='video',s=el(tree,'p',image?'pic':'sp',{},one(tree,'extLst')||null),nv=el(s,'p',image?'nvPicPr':'nvSpPr');el(nv,'p','cNvPr',{id:o.id,name:o.name});
    el(nv,'p',image?'cNvPicPr':'cNvSpPr',image?{}:{txBox:'1'});el(nv,'p','nvPr');
    if(image){const src=o.kind==='video'?(assets[o.poster]||SlideVideo.poster()):assets[o.asset],m=/^data:image\/(png|jpeg|gif|webp);base64,(.+)$/.exec(src);if(!m)throw Error('Bilden kunde inte sparas.');
      const path=X.unique(z,'ppt/media','papyra',m[1]);z.file(path,m[2],{base64:true});override(types,path,'image/'+m[1]);const bf=el(s,'p','blipFill');
      el(bf,'a','blip').setAttributeNS(ns.r,'r:embed',addRel(rs,'image',path));el(el(bf,'a','stretch'),'a','fillRect')}
    const sp=el(s,'p','spPr'),geom=el(sp,'a','prstGeom',{prst:o.geom||'rect'});el(geom,'a','avLst');return s;
  }
  function updateShape(s,o,deck){
    if (o.kind==='table') return updateTable(s,o,deck);
    const ch=o.added?{description:true,transform:true,pos:true,text:true,font:true,align:true,underline:true,size:true,bold:true,italic:true,color:true,fill:true,style:true}:o.change||{},sp=one(s,'spPr');
    if(ch.description){const nv=all(s,'cNvPr')[0];if(o.description)nv.setAttribute('descr',o.description);else nv.removeAttribute('descr');}
    if(ch.pos||ch.transform){const xf=one(sp,'xfrm')||el(sp,'a','xfrm',{},sp.firstElementChild),off=one(xf,'off')||el(xf,'a','off'),ext=one(xf,'ext')||el(xf,'a','ext');
      if(ch.transform){if(o.rotation)xf.setAttribute('rot',Math.round(o.rotation*60000));else xf.removeAttribute('rot');for(const k of ['flipH','flipV']){if(o[k])xf.setAttribute(k,'1');else xf.removeAttribute(k);}}
      off.setAttribute('x',Math.round(o.x*deck.cx/100));off.setAttribute('y',Math.round(o.y*deck.cy/100));ext.setAttribute('cx',Math.round(o.w*deck.cx/100));ext.setAttribute('cy',Math.round(o.h*deck.cy/100))}
    if(ch.fill&&o.fill)setFill(sp,o.fill);
    if(ch.style){one(sp,'ln')?.remove();if(o.borderWidth>0){const ln=el(sp,'a','ln',{w:String(Math.round(o.borderWidth*12700))},one(sp,'effectLst')||one(sp,'extLst')||null);setFill(ln,o.borderColor||'#334155')}}
    if(o.kind==='text'&&(ch.text||ch.size||ch.font||ch.align||ch.underline||ch.bold||ch.italic||ch.color))setText(s,o.text,o,ch);
  }
  async function write(z,deck,assets){
    const m=await main(z,'pptx'),types=await xml(z,'[Content_Types].xml'),base=await X.load(await X.blank('pptx'));
    let list=one(m.part.documentElement,'sldIdLst');const original=children(list,'sldId'),keep=new Set(deck.slides.map(s=>s.rel).filter(Boolean));
    let max=Math.max(255,...original.map(n=>+att(n,'id')));const removed=original.filter(n=>!keep.has(n.getAttributeNS(ns.r,'id')));
    async function notesMaster(){
      let path=linked(m.relations,m.path,'notesMaster');if(path)return path;
      path=X.unique(z,'ppt/notesMasters','papyra','xml');z.file(path,await base.file('ppt/notesMasters/notesMaster1.xml').async('uint8array'));
      const theme=X.unique(z,'ppt/theme','papyra','xml');z.file(theme,await base.file('ppt/theme/theme2.xml').async('uint8array'));
      override(types,theme,'application/vnd.openxmlformats-officedocument.theme+xml');override(types,path,type+'notesMaster+xml');
      const rm=await rels(z,path);addRel(rm,'theme',theme);save(z,X.relPath(path),rm);
      const root=m.part.documentElement,ids=one(root,'notesMasterIdLst')||el(root,'p','notesMasterIdLst',{},one(root,'handoutMasterIdLst')||list);
      el(ids,'p','notesMasterId').setAttributeNS(ns.r,'r:id',addRel(m.relations,'notesMaster',path));return path;
    }
    // A duplicate starts with the source XML as it was on import, independent of slide order.
    const copies=new Map(),notesCopies=new Map(),savedVideos=new Map();
    const slidePaths=new Set(deck.slides.map(s=>s.path));
    let removedMedia=false;
    for(const sl of deck.slides)if(sl.copyOf&&!copies.has(sl.copyOf)){
      const sr=await rels(z,sl.copyOf);copies.set(sl.copyOf,[await xml(z,sl.copyOf),sr]);
      const np=linked(sr,sl.copyOf,'notesSlide');if(np)notesCopies.set(sl.copyOf,[np,await xml(z,np),await rels(z,np)]);
    }
    for(const sl of deck.slides){
      const source=sl.copyOf||sl.path,fresh=!sl.rel,copy=!!sl.copyOf;let path=sl.path;
      const d=copy?copies.get(source)[0].cloneNode(true):await xml(fresh?base:z,fresh?'ppt/slides/slide1.xml':source);
      const rs=copy?copies.get(source)[1].cloneNode(true):await rels(z,fresh?path:source);
      if(fresh&&!copy)addRel(rs,'slideLayout',sl.layout);
      if(copy)for(const link of links(rs)){const old=att(link,'Target');if(att(link,'TargetMode')!=='External')link.setAttribute('Target','/'+X.resolve(source,old))}
      if(fresh){const entry=el(list,'p','sldId',{id:++max});entry.setAttributeNS(ns.r,'r:id',addRel(m.relations,'slide',path));override(types,path,type+'slide+xml')}
      else{const entry=original.find(e=>e.getAttributeNS(ns.r,'id')===sl.rel);list.append(entry)}
      const common=one(d.documentElement,'cSld'),tree=one(common,'spTree');
      for(const id of sl.deleted||[]){
        const shape=[...tree.children].find(n=>idOf(n)===id);
        if(!shape)continue;
        const media=all(shape,'videoFile').length||all(shape,'media').length;
        const relIds=media?[...shape.getElementsByTagName('*')].flatMap(n=>[...n.attributes].filter(a=>a.namespaceURI===ns.r&&a.value).map(a=>a.value)):[];
        shape.remove();
        if(relIds.length){
          const inUse=new Set([...d.getElementsByTagName('*')].flatMap(n=>[...n.attributes].filter(a=>a.namespaceURI===ns.r).map(a=>a.value)));
          for(const rid of relIds)if(!inUse.has(rid)){links(rs).find(l=>att(l,'Id')===rid)?.remove();removedMedia=true}
        }
        for(const video of all(one(d.documentElement,'timing'),'video')){
          if(all(video,'spTgt').some(n=>att(n,'spid')===id))video.remove();
        }
      }
      let jumpChanged=false;
      for(const o of sl.objects){
        const jump=!!(o.jump24||o.change?.jump24);
        if(!o.added&&!o.change&&!jump)continue;
        const s=o.added?newShape(tree,o,z,rs,assets,types):[...tree.children].find(n=>idOf(n)===o.id);
        if(!s)continue;
        if(o.added&&o.kind==='video')await SlideVideo.attach(s,o,z,rs,types,assets,d.documentElement,savedVideos);
        if(o.added||o.change)updateShape(s,o,deck);
        if(o.added&&o.middle255)one(one(s,'txBody'),'bodyPr')?.setAttribute('anchor','ctr');
        if(jump){
          const dest=slidePaths.has(o.jump24)?o.jump24:'';
          if(dest!==jumpTarget(s,rs,path)){
            writeJump(s,rs,dest);jumpChanged=true;
          }
        }
      }
      if(sl.hiddenChanged)d.documentElement.setAttribute('show',sl.hidden?'0':'1');
      if(sl.orderChanged){
        // Keep unsupported drawings in their original slots.
        const shapes=new Map([...tree.children].map(n=>[idOf(n),n]));
        const ordered=sl.objects.map(o=>shapes.get(o.id)).filter(Boolean),known=new Set(ordered);
        const slots=[...tree.children].filter(n=>known.has(n)).map(n=>{const mark=d.createComment('slot');n.replaceWith(mark);return mark;});
        slots.forEach((mark,i)=>mark.replaceWith(ordered[i]));
      }
      if(sl.bgChanged){const old=one(common,'bg');old?.remove();const bg=el(common,'p','bg',{},common.firstElementChild);setFill(el(bg,'p','bgPr'),sl.bg)}
      if(sl.transitionChanged){const root=d.documentElement;one(root,'transition')?.remove();if(sl.transition){const tr=el(root,'p','transition',{},one(root,'timing')||one(root,'extLst')||null);el(tr,'p',sl.transition,sl.transition==='push'||sl.transition==='wipe'?{dir:'l'}:{})}}
      // A template can supply notes without triggering an input event.
      const notesPath=linked(rs,path,'notesSlide');
      let writeNotes=sl.notesChanged || (!!sl.notes && !notesPath);
      if(!writeNotes && sl.notes && sl.objects.every(o=>o.added)){
        const originalNotes=await xml(z,notesPath);
        writeNotes=textOf(one(noteBody(originalNotes),'txBody'))!==sl.notes;
      }
      if(writeNotes||copy){
        let np=linked(rs,path,'notesSlide'),nd;
        if(np&&!copy)nd=await xml(z,np);
        if(!np||copy){const old=links(rs).find(n=>att(n,'Type').endsWith('/notesSlide'));old?.remove();np=X.unique(z,'ppt/notesSlides','papyra','xml');addRel(rs,'notesSlide',np);
          const prior=copy&&notesCopies.get(source),nr=prior?prior[2].cloneNode(true):await rels(z,np);
          nd=prior?prior[1].cloneNode(true):await xml(base,'ppt/notesSlides/notesSlide1.xml');
          if(prior){for(const rel of links(nr))if(att(rel,'TargetMode')!=='External')rel.setAttribute('Target','/'+(att(rel,'Type').endsWith('/slide')?path:X.resolve(prior[0],att(rel,'Target'))))}
          else{addRel(nr,'notesMaster',await notesMaster());addRel(nr,'slide',path)}
          save(z,X.relPath(np),nr);override(types,np,type+'notesSlide+xml')}
        if(writeNotes){const obj=noteBody(nd);if(!obj)throw Error('Anteckningsformatet kunde inte redigeras.');setText(obj,sl.notes,null,{text:true})}save(z,np,nd)
      }
      if(fresh||jumpChanged||sl.orderChanged||sl.hiddenChanged||sl.bgChanged||writeNotes||sl.transitionChanged||sl.deleted?.length||sl.objects.some(o=>o.added||o.change)){save(z,path,d);save(z,X.relPath(path),rs)}
    }
    for(const entry of removed){const rel=byRel(m.relations,entry.getAttributeNS(ns.r,'id'));rel?.remove();entry.remove()}
    if(deck.showsChanged257||removed.length&&deck.shows257)writeShows(m,deck.shows257);
    save(z,m.path,m.part);save(z,X.relPath(m.path),m.relations);
    if(removed.length||removedMedia){
      const visited=new Set();
      async function visit(path){if(visited.has(path))return;visited.add(path);if(!z.file(X.relPath(path)))return;visited.add(X.relPath(path));const r=await rels(z,path);
        for(const l of links(r))if(att(l,'TargetMode')!=='External'){const p=X.resolve(path,att(l,'Target'));if(z.file(p))await visit(p)}}
      await visit('');for(const n of children(types.documentElement,'Override')){const p=att(n,'PartName').slice(1);if(!visited.has(p)){n.remove();z.remove(p)}}
      for(const p of Object.keys(z.files))if(!z.files[p].dir&&p!=='[Content_Types].xml'&&!visited.has(p))z.remove(p);
    }
    save(z,'[Content_Types].xml',types);return output(z,'pptx');
  }
  function box(id,text,x,y,w,h,size=24){return {id:String(id),kind:'text',name:'Textruta '+id,text,x,y,w,h,size,color:'#30253e',bold:false,italic:false,fill:'',geom:'rect',added:true}}
  return {read,write,box};
})();
