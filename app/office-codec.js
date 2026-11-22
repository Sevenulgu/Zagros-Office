'use strict';
const OfficeOO=(()=>{
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',M='http://schemas.openxmlformats.org/officeDocument/2006/math',C='http://schemas.openxmlformats.org/package/2006/metadata/core-properties',D='http://purl.org/dc/elements/1.1/',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const esc=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const a=(n,k)=>n?.getAttributeNS(W,k),one=(n,t)=>[...n?.children||[]].find(x=>x.localName===t),all=(n,t)=>Array.from(n?.getElementsByTagNameNS('*',t)||[]),tag=(k,v)=>'<w:'+k+' w:val="'+esc(v)+'"/>',wtext=v=>'<w:r><w:t xml:space="preserve">'+esc(v)+'</w:t></w:r>';
  const papers={A4:[210,297],A3:[297,420],A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6]};
  function dims(l){const p=l.sheet==='Eget'&&l.customPaper?l.customPaper:papers[l.sheet]||papers.A4;return l.orientation==='landscape'?[p[1],p[0]]:p}
  const mm=v=>Math.round(v*1440/25.4),rgb=v=>{const m=v?.match(/\d+/g);return /^#[a-f\d]{6}$/i.test(v)?v.slice(1):m?.length>=3?m.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join(''):''};
  const underline={dotted:'dotted',dashed:'dash',wavy:'wave',double:'double',solid:'single'};
  function styled(s,n){const st=n.style;if(n.dataset.letterEffect)s.letterEffect=n.dataset.letterEffect;if(n.dataset.dualStrike)s.dual=true;if(n.dataset.wordHidden)s.hidden=true;if(n.dataset.baseline!=null)s.baseline=+n.dataset.baseline;if(n.lang)s.lang=n.lang;if(n.hasAttribute('spellcheck'))s.noProof=!n.spellcheck;if(st.textDecorationLine.includes('underline')){s.uStyle=underline[st.textDecorationStyle]||'single';s.uColor=rgb(st.textDecorationColor)}return s}
  function runProps(s){return (['shadow','outline'].includes(s.letterEffect)?'<w:'+s.letterEffect+'/>':'')+(s.dual?'<w:dstrike/>':'')+(s.hidden?'<w:vanish/>':'')+(s.lang?'<w:lang w:val="'+esc(s.lang)+'"/>':'')+(s.noProof!=null?tag('noProof',s.noProof?'1':'0'):'')+(s.baseline!=null?tag('position',Math.round(s.baseline*2)):'')}
  function readRun(el,pr){if(!pr)return;const st=el.style;for(const effect of ['outline','shadow'])if(one(pr,effect)&&!['0','false','off'].includes(a(one(pr,effect),'val')))el.dataset.letterEffect=effect;for(const [key,dataset] of [['dstrike','dualStrike'],['vanish','wordHidden']])if(one(pr,key)&&a(one(pr,key),'val')!=='0')el.dataset[dataset]='1';if(el.dataset.dualStrike)st.textDecoration='line-through double';const lang=a(one(pr,'lang'),'val');if(lang)el.lang=lang;const np=one(pr,'noProof');if(np)el.spellcheck=a(np,'val')==='0';const pos=a(one(pr,'position'),'val');if(pos!=null&&Number.isFinite(+pos)){el.dataset.baseline=+pos/2;st.position='relative';st.top=-pos/2+'pt'}
    const u=one(pr,'u'),name=Object.entries(underline).find(e=>e[1]===a(u,'val'))?.[0];if(name&&name!=='solid')st.textDecorationStyle=name;const color=a(u,'color');if(/^[\da-f]{6}$/i.test(color))st.textDecorationColor='#'+color
  }
  function paraProps(n){if(!n)return '';const frame=n.dataset.paraFrame?.split(',');return (n.dir?tag('bidi',n.dir==='rtl'?'1':'0'):'')+(n.style.widows?tag('widowControl',n.style.widows==='1'?'0':'1'):'')+(frame&&+frame[0]>0?'<w:pBdr>'+['top','left','bottom','right'].map(side=>'<w:'+side+' w:val="single" w:sz="'+Math.round(frame[0]*8)+'" w:space="3" w:color="'+esc(rgb(frame[1]))+'"/>').join('')+'</w:pBdr>':'')}
  function readPara(p,pr){if(!pr)return;const bi=one(pr,'bidi'),wid=one(pr,'widowControl'),ri=a(one(pr,'ind'),'right'),sp=one(pr,'spacing');if(bi)p.dir=a(bi,'val')==='0'?'ltr':'rtl';if(wid)p.style.orphans=p.style.widows=a(wid,'val')==='0'?'1':'2';if(ri!=null)p.style.marginRight=Number(ri)/20+'pt';if(a(sp,'lineRule')==='exact')p.style.lineHeight=Number(a(sp,'line'))/20+'pt';const b=one(pr,'pBdr'),side=one(b,'top');if(side&&one(b,'left')&&one(b,'right')&&one(b,'bottom')){const col=a(side,'color')||'333333',w=+a(side,'sz')/8;if(/^[a-f\d]{6}$/i.test(col)&&w>0){p.dataset.paraFrame=w+',#'+col;p.style.border=w+'pt solid #'+col;delete p.dataset.bottomLine}}}
  function makeMath(el,k,x,y){el.dataset.math=k;el.dataset.matha=x;el.dataset.mathb=y;el.contentEditable='false';el.textContent=k==='fraction'?x+' ⁄ '+y:k==='root'?'√('+x+')':x;if(k==='power')el.append(node('sup',y));el.title='Dubbelklicka för att redigera formeln'}
  function mathXml(k,x,y){const mr=v=>'<m:r><m:t>'+esc(v)+'</m:t></m:r>';const e=v=>'<m:e>'+mr(v)+'</m:e>';return '<m:oMath xmlns:m="'+M+'">'+(k==='fraction'?'<m:f><m:num>'+mr(x)+'</m:num><m:den>'+mr(y)+'</m:den></m:f>':k==='root'?'<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>'+e(x)+'</m:rad>':'<m:sSup>'+e(x)+'<m:sup>'+mr(y)+'</m:sup></m:sSup>')+'</m:oMath>'}
  function writer(){
    const notes={footnote:[],endnote:[]};let rid=0;
    function special(n,state,inline,run){
      const d=n.dataset,children=()=>[...n.childNodes].map(x=>inline(x,state)).join('');
      if(d.msMath)return ManuscriptCodec.mathXml(n);
      if(d.msColumnBreak)return '<w:r><w:br w:type="column"/></w:r>';
      if(d.math)return mathXml(d.math,d.matha,d.mathb);
      if(d.noteKind&&Object.hasOwn(notes,d.noteKind)){const kind=d.noteKind,id=notes[kind].push(d.noteText||'');return '<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:'+kind+'Reference w:id="'+id+'"/></w:r>'}
      if(d.revision&&['INS','DEL'].includes(n.tagName)){const k=n.localName,inner=children();return '<w:'+k+' w:id="'+(++rid)+'" w:author="'+esc(d.author)+'" w:date="'+esc(d.date)+'">'+(k==='del'?inner.replace(/<w:t(?=[ >])/g,'<w:delText').replaceAll('</w:t>','</w:delText>'):inner)+'</w:'+k+'>'}
      if(d.wordField)return '<w:fldSimple w:instr="'+esc(d.wordField)+'"'+(d.fieldLock?' w:fldLock="1"':'')+'>'+children()+'</w:fldSimple>';
      if(d.indexTerm)return '<w:fldSimple w:instr="XE &quot;'+esc(d.indexTerm.replaceAll('"',''))+'&quot;"/>'+children();
      if(d.headNum)return '<w:sdt><w:sdtPr>'+tag('tag','ZagrosOfficeHeadingNumber')+'<w:text/></w:sdtPr><w:sdtContent>'+children()+'</w:sdtContent></w:sdt>';
      if(d.control){let spec;if(d.control==='dropdown'){let opts=[];try{opts=JSON.parse(d.options)}catch{}spec='<w:dropDownList>'+opts.map(x=>'<w:listItem w:displayText="'+esc(x)+'" w:value="'+esc(x)+'"/>').join('')+'</w:dropDownList>'}else if(d.control==='date')spec='<w:date'+(/^\d{4}-\d\d-\d\d$/.test(n.textContent)?' w:fullDate="'+n.textContent+'T00:00:00Z"':'')+'><w:dateFormat w:val="yyyy-MM-dd"/></w:date>';else spec='<w:text/>';
        return '<w:sdt><w:sdtPr>'+tag('alias',d.control==='text'?d.options:'Zagros Office')+tag('id',++rid)+(d.locked?tag('lock','sdtContentLocked'):'')+spec+'</w:sdtPr><w:sdtContent>'+children()+'</w:sdtContent></w:sdt>'}
      return null
    }
    function parts(add,layout){
      for(const [kind,rows] of Object.entries(notes))if(rows.length){const plural=kind+'s',entry=(id,type,body)=>'<w:'+kind+' w:id="'+id+'"'+(type?' w:type="'+type+'"':'')+'><w:p>'+body+'</w:p></w:'+kind+'>';
        add(plural,plural,'<w:'+plural+' xmlns:w="'+W+'">'+entry(-1,'separator','<w:r><w:separator/></w:r>')+entry(0,'continuationSeparator','<w:r><w:continuationSeparator/></w:r>')+rows.map((txt,i)=>entry(i+1,'','<w:r><w:'+kind+'Ref/></w:r>'+wtext(' '+txt))).join('')+'</w:'+plural+'>')}
      if(layout.trackText||layout.mirror||layout.gutterTop)add('settings','settings','<w:settings xmlns:w="'+W+'">'+(layout.mirror?'<w:mirrorMargins/>':'')+(layout.gutterTop?'<w:gutterAtTop/>':'')+(layout.trackText?'<w:trackRevisions/>':'')+'</w:settings>')
    }return {special,parts}
  }
  function core(l){const p=l.properties||{};return '<cp:coreProperties xmlns:cp="'+C+'" xmlns:dc="'+D+'">'+[['dc:creator','author'],['dc:title','title'],['dc:subject','subject'],['cp:keywords','keywords'],['dc:description','description']].map(([t,k])=>'<'+t+'>'+esc(p[k])+'</'+t+'>').join('')+'</cp:coreProperties>'}
  function sect(l,refs){const [w,h]=dims(l),m=(l.margins||Array(4).fill(l.margin)).map(mm),g=mm(l.gutter||0);const colors=l.pageEdge;
    return '<w:sectPr>'+refs+'<w:pgSz w:w="'+mm(w)+'" w:h="'+mm(h)+'"'+(l.orientation==='landscape'?' w:orient="landscape"':'')+'/>'+
      '<w:pgMar w:top="'+m[0]+'" w:right="'+m[1]+'" w:bottom="'+m[2]+'" w:left="'+m[3]+'" w:header="'+mm(l.headerMM??12.5)+'" w:footer="'+mm(l.footerMM??12.5)+'" w:gutter="'+g+'"/>'+
      (colors?'<w:pgBorders w:offsetFrom="page">'+['top','left','bottom','right'].map(k=>'<w:'+k+' w:val="'+esc(l.edgeKind||'single')+'" w:sz="'+(l.edgeKind==='double'?18:8)+'" w:space="'+(l.edgeDistance??18)+'" w:color="'+esc(rgb(colors))+'"/>').join('')+'</w:pgBorders>':'')+
      (l.startPage||l.pageFormat?'<w:pgNumType w:fmt="'+esc(l.pageFormat||'decimal')+'" w:start="'+(l.startPage||1)+'"/>':'')+(l.columns?'<w:cols w:num="'+l.columns+'" w:space="'+mm(l.columnGap??12.7)+'"'+(l.columnRule?' w:sep="1"':'')+'/>':'')+(l.firstHF?'<w:titlePg/>':'')+'</w:sectPr>'
  }
  async function readSetup(l,document,sect,part,coreXml,firstHF){
    const size=one(sect,'pgSz'),width=+a(size,'w'),height=+a(size,'h');for(const [id,[w,h]] of Object.entries(papers))if(Math.abs(mm(w)-Math.min(width,height))<12&&Math.abs(mm(h)-Math.max(width,height))<12){l.sheet=id;break}
    if(!l.sheet&&width>0&&height>0){const dims=[Math.min(width,height),Math.max(width,height)].map(x=>Math.round(x*25.4/1440*10)/10);if(dims[0]>=50&&dims[1]<=558){l.sheet='Eget';l.customPaper=dims}}
    const m=one(sect,'pgMar'),dist=k=>Math.round(+a(m,k)*25.4/1440*10)/10;if(m){const edges=['top','right','bottom','left'].map(dist);if(edges.every(x=>x>=0&&x<110)&&!edges.every(x=>x===l.margin))l.margins=edges;for(const [k,t] of [['headerMM','header'],['footerMM','footer'],['gutter','gutter']])if(a(m,t)!=null)l[k]=dist(t)}
    const border=a(one(one(sect,'pgBorders'),'top'),'color'),color=a(one(document,'background'),'color');if(/^[\da-f]{6}$/i.test(border))l.pageEdge='#'+border;if(/^[\da-f]{6}$/i.test(color))l.paperColor='#'+color;
    const ct=one(sect,'cols'),gap=a(ct,'space'),edge=one(one(sect,'pgBorders'),'top');if(gap!=null&&+gap!==720)l.columnGap=Math.round(+gap*25.4/1440*10)/10;if(['1','true'].includes(a(ct,'sep')))l.columnRule=true;if(edge){l.edgeDistance=Number(a(edge,'space')||0);l.edgeKind=a(edge,'val')||'single'}const cols=+a(ct,'num');if(cols>=1&&cols<=3)l.columns=cols;const pg=one(sect,'pgNumType');if(pg){if(+a(pg,'start')>0)l.startPage=+a(pg,'start');l.pageFormat=a(pg,'fmt')||'decimal'}
    if(one(sect,'titlePg')){l.firstHF=true;for(const [k,t] of [['firstHead','header'],['firstFoot','footer']])l[k]=await firstHF(t)}
    if(coreXml){l.properties={};for(const [key,t] of [['author','creator'],['title','title'],['subject','subject'],['description','description'],['keywords','keywords']])l.properties[key]=one(coreXml,t)?.textContent||''}
    const notes={},settings=await part('settings');if(one(settings,'mirrorMargins')&&a(one(settings,'mirrorMargins'),'val')!=='0')l.mirror=true;if(one(settings,'gutterAtTop')&&a(one(settings,'gutterAtTop'),'val')!=='0')l.gutterTop=true;l.trackText=!!one(settings,'trackRevisions')&&a(one(settings,'trackRevisions'),'val')!=='0';
    for(const k of ['footnote','endnote']){const p=await part(k+'s');notes[k]=new Map([...p?.children||[]].map(n=>[a(n,'id'),all(n,'t').map(x=>x.textContent).join('').trim()]))}return notes
  }
  function readSpecial(n,parent,notes){
    if(ManuscriptCodec.readMath(n,parent))return true;
    const k=n.localName,txt=n.textContent||'';
    if(n.namespaceURI===M&&k==='oMath'){const f=n.firstElementChild;if(!f)return true;const el=node('span');const kind=({f:'fraction',rad:'root',sSup:'power'})[f.localName];if(!kind){parent.append(txt);return true}makeMath(el,kind,one(f,kind==='fraction'?'num':'e')?.textContent||'',one(f,kind==='fraction'?'den':'sup')?.textContent||'');parent.append(el);return true}
    if(['footnoteReference','endnoteReference'].includes(k)){const kind=k.replace('Reference',''),id=a(n,'id'),el=node('sup',id);el.dataset.noteKind=kind;el.dataset.noteText=el.title=notes[kind].get(id)||'';el.contentEditable='false';parent.append(el);return true}return false
  }
  function readControl(n,s){const pr=one(n,'sdtPr');if(['ZagrosOfficeHeadingNumber','PapyraHeadingNumber'].includes(a(one(pr,'tag'),'val'))){s.dataset.headNum='1';return}
    if(!pr||!['dropDownList','date','text'].some(t=>one(pr,t)))return;const dl=one(pr,'dropDownList');s.dataset.control=dl?'dropdown':one(pr,'date')?'date':'text';s.dataset.options=dl?JSON.stringify([...dl.children].map(x=>a(x,'displayText')||a(x,'value')||'')):a(one(pr,'alias'),'val')||'';if(one(pr,'lock'))s.dataset.locked='1';if(dl||s.dataset.control==='date'||s.dataset.locked)s.contentEditable='false';s.title='Dubbelklicka för att fylla i'
  }
  return {papers,dims,styled,runProps,readRun,paraProps,readPara,writer,core,sect,readSetup,readSpecial,readControl,makeMath,esc}
})();
