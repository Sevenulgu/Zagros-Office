/* Skrivrum — the supported WordprocessingML subset. */
const Word = (() => {
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main', R='http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG='http://schemas.openxmlformats.org/package/2006/relationships', WP='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', A='http://schemas.openxmlformats.org/drawingml/2006/main', PIC='http://schemas.openxmlformats.org/drawingml/2006/picture';
  const declaration='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const esc=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const el=t=>document.createElement(t), kids=(n,t)=>Array.from(n?.children||[]).filter(x=>x.namespaceURI===W&&(!t||x.localName===t)), first=(n,t)=>kids(n,t)[0], attr=(n,k='val')=>n?.getAttributeNS(W,k), val=(n,k)=>attr(first(n,k)), on=n=>n&&!['0','false','off','none'].includes(attr(n));
  const href=s=> /^(https?:\/\/|mailto:)/i.test(s||'')?s:'';
  const hex=s=>{if(!s)return '';if(/^#[0-9a-f]{6}$/i.test(s))return s.slice(1);const m=s.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/);return m?m.slice(1,4).map(x=>(+x).toString(16).padStart(2,'0')).join(''):''};
  const halfpt=s=>{const n=parseFloat(s);return n>0?Math.min(800,Math.max(2,Math.round(n*(s.endsWith('px')?1.5:2)))):0};
  function relationships(items){return declaration+'<Relationships xmlns="'+PKG+'">'+items.map(x=>'<Relationship Id="'+esc(x.id)+'" Type="'+(x.relType||R+'/'+x.type)+'" Target="'+esc(x.to)+'"'+(x.external?' TargetMode="External"':'')+'/>').join('')+'</Relationships>'}
  function pngShape(id,cx,cy,rel,name,alt,wrap){let drawing= '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="'+esc(name)+'" descr="'+esc(alt)+'"/><a:graphic><a:graphicData uri="'+PIC+'"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="'+esc(name)+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rel+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>'
    if(!['left','right','center'].includes(wrap))return drawing;
    const align=wrap==='center'?'center':wrap,flow=wrap==='center'?'<wp:wrapTopAndBottom/>':'<wp:wrapSquare wrapText="'+(wrap==='left'?'right':'left')+'"/>';
    const anchor='<wp:anchor distT="0" distB="63500" distL="127000" distR="127000" simplePos="0" relativeHeight="'+id+'" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="0"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:align>'+align+'</wp:align></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>';
    return drawing.replace(/<wp:inline[^>]*>/,anchor).replace('<wp:docPr',flow+'<wp:docPr').replace('</wp:inline>','</wp:anchor>')}

  async function write(root,title,layout){
    const theme=designFor(layout), office=OfficeOO.writer();
    const zip=new JSZip(),rels=[{id:'rStyles',type:'styles',to:'styles.xml'},{id:'rNumbers',type:'numbering',to:'numbering.xml'}],numbers=[],types=new Map();let imgNo=0,bookmarkNo=0;const notes=[],extraTypes=[];
    function run(text,s,raw=false){
      let rp=s.charStyle?'<w:rStyle w:val="'+esc(s.charStyle)+'"/>':''; if(s.font)rp+='<w:rFonts w:ascii="'+esc(s.font)+'" w:hAnsi="'+esc(s.font)+'"/>';
      for(const [key,tag] of [['bold','b'],['italic','i'],['small','smallCaps'],['strike','strike']])if(s[key]!==undefined&&!(key==='strike'&&s.dual))rp+='<w:'+tag+' w:val="'+(s[key]?'1':'0')+'"/>';
      if(s.color)rp+='<w:color w:val="'+esc(s.color)+'"/>';if(s.track!=null)rp+='<w:spacing w:val="'+s.track+'"/>';if(s.size)rp+='<w:sz w:val="'+s.size+'"/>';
      if(s.under!==undefined)rp+='<w:u w:val="'+(s.under?(s.uStyle||(s.double?'double':'single')):'none')+'"'+(s.uColor?' w:color="'+esc(s.uColor)+'"':'')+'/>';if(s.bg)rp+='<w:shd w:val="clear" w:fill="'+esc(s.bg)+'"/>';
      rp+=OfficeOO.runProps(s);if(s.vertical)rp+='<w:vertAlign w:val="'+s.vertical+'"/>';
      const contents=raw?text:text.split(/(\n|\t)/).filter(Boolean).map(x=>x==='\n'?'<w:br/>':x==='\t'?'<w:tab/>':'<w:t xml:space="preserve">'+esc(x)+'</w:t>').join('');
      return '<w:r>'+(rp?'<w:rPr>'+rp+'</w:rPr>':'')+contents+'</w:r>';
    }
    function styled(n,old){
      const s={...old},t=n.tagName,st=n.style;if(n.dataset.msStyle&&t==='SPAN')s.charStyle=n.dataset.msStyle;if(['B','STRONG','TH'].includes(t))s.bold=true;if(['I','EM'].includes(t))s.italic=true;if(t==='U')s.under=true;if(t==='S'||t==='STRIKE'||t==='DEL')s.strike=true;
      if(t==='SUP'||st.verticalAlign==='super')s.vertical='superscript';if(t==='SUB'||st.verticalAlign==='sub')s.vertical='subscript';
      if(st.fontWeight)s.bold=st.fontWeight==='bold'||Number(st.fontWeight)>=600;if(st.fontStyle)s.italic=st.fontStyle==='italic';
      if(st.textDecorationLine){s.under=st.textDecorationLine.includes('underline');s.strike=st.textDecorationLine.includes('line-through')}
      if(st.fontVariantCaps)s.small=st.fontVariantCaps==='small-caps';
      if(st.textDecorationStyle)s.double=st.textDecorationStyle==='double';
      if(st.letterSpacing)s.track=Math.round((parseFloat(st.letterSpacing)||0)*(st.letterSpacing.endsWith('px')?15:20));
      const f=st.fontFamily||n.getAttribute('face');if(f)s.font=f.split(',')[0].replace(/["']/g,'').trim().slice(0,100);
      const c=hex(st.color||n.getAttribute('color'));if(c)s.color=c;const bg=hex(st.backgroundColor);if(bg)s.bg=bg;if(st.fontSize)s.size=halfpt(st.fontSize);
      return OfficeOO.styled(s,n);
    }
    function inline(n,state={}){
      if(n.nodeType===3)return run(n.data,state);if(n.nodeType!==1)return '';const s=styled(n,state);const special=office.special(n,s,inline,run);if(special!==null)return special;
      if(n.tagName==='BR')return run('<w:br/>',s,true);
      if(n.tagName==='IMG'){
        const match=n.getAttribute('src')?.match(/^data:image\/(png|jpe?g|gif);base64,([a-z\d+/=\s]+)$/i);if(!match)return '';
        const ext=match[1]==='jpeg'?'jpg':match[1].toLowerCase(),id=++imgNo,path='media/image'+id+'.'+ext,rel='rImage'+id;
        zip.file('word/'+path,match[2],{base64:true});types.set(ext,ext==='jpg'?'image/jpeg':'image/'+ext);rels.push({id:rel,type:'image',to:path});
        const limit=(OfficeOO.dims(layout)[0]-(layout.margins?layout.margins[1]+layout.margins[3]:layout.margin*2)-(layout.gutter||0))*96/25.4;
        const width=Number(n.getAttribute('width')),height=Number(n.getAttribute('height'));
        const ratio=n.naturalWidth&&n.naturalHeight?n.naturalWidth/n.naturalHeight:1.6;
        const origW=width||(height?height*ratio:n.naturalWidth||320);
        const origH=height||origW/ratio,w=Math.max(1,Math.min(origW,limit)),h=Math.max(1,w*origH/origW);
        return run(pngShape(id,Math.round(w*9525),Math.round(h*9525),rel,(n.dataset.papyraInk?'Zagros Office Ink ':'Bild ')+id,n.alt||'',n.dataset.wrap),s,true);
      }
      if(n.tagName==='A'&&/^#[A-Za-z_][\w]{0,39}$/.test(n.getAttribute('href')||''))return '<w:hyperlink w:anchor="'+esc(n.getAttribute('href').slice(1))+'">'+Array.from(n.childNodes,x=>inline(x,{color:'235E77',under:true,...s})).join('')+'</w:hyperlink>';
      if(n.tagName==='A'&&href(n.getAttribute('href'))){const id='rLink'+rels.length;rels.push({id,type:'hyperlink',to:n.getAttribute('href'),external:true});return '<w:hyperlink r:id="'+id+'"'+(n.title?' w:tooltip="'+esc(n.title)+'"':'')+'>'+Array.from(n.childNodes,x=>inline(x,{color:'235E77',under:true,...s})).join('')+'</w:hyperlink>'}
      return Array.from(n.childNodes,x=>inline(x,s)).join('');
    }
    const isBlock=n=>n.nodeType===1&&/^(P|DIV|H[1-6]|BLOCKQUOTE|UL|OL|TABLE|HR)$/.test(n.tagName);
    function paragraph(nodes,n,list,level=0,base={}){
      const tag=n?.tagName||'',h=tag.match(/^H([1-6])$/),style=n?.dataset.msStyle|| (h?'Heading'+Math.min(3,+h[1]):tag==='BLOCKQUOTE'?'Quote':n?.dataset?.caption==='1'?'Caption':'');
      const align=({center:'center',right:'right',justify:'both',left:'left',start:'left',end:'right'})[n?.style?.textAlign||n?.getAttribute?.('align')];
      const stp=n?.style,pt=v=>{if(!v)return null;const x=parseFloat(v);return Number.isFinite(x)?Math.round(x*(v.endsWith('px')?15:20)):null};
      const before=pt(stp?.marginTop),after=pt(stp?.marginBottom),indent=pt(stp?.marginLeft),line=stp?.lineHeight;
      const attrs=[before!==null?'w:before="'+before+'"':'',after!==null?'w:after="'+after+'"':'',line?.endsWith('pt')?'w:line="'+Math.round(parseFloat(line)*20)+'" w:lineRule="exact"':line&&/^[\d.]+$/.test(line)?'w:line="'+Math.round(Number(line)*240)+'" w:lineRule="auto"':''].filter(Boolean).join(' ');
      const firstLine=pt(stp?.textIndent),indAttrs=[stp?.marginRight?'w:right="'+pt(stp.marginRight)+'"':'',indent!==null?'w:left="'+indent+'"':'',firstLine!==null?(firstLine<0?'w:hanging':'w:firstLine')+'="'+Math.abs(firstLine)+'"':''].filter(Boolean).join(' ');
      const border=n?.dataset.bottomLine&&!n.dataset.paraFrame?'<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="82968A"/></w:pBdr>':'',shade=hex(stp?.backgroundColor);
      let pp=(style?'<w:pStyle w:val="'+style+'"/>':'')+(stp?.breakAfter==='avoid'?'<w:keepNext/>':'')+(stp?.breakInside==='avoid'?'<w:keepLines/>':'')+(stp?.breakBefore==='page'?'<w:pageBreakBefore/>':'')
        +(list?'<w:numPr><w:ilvl w:val="'+Math.min(level,8)+'"/><w:numId w:val="'+list+'"/></w:numPr>':'')+border+(shade?'<w:shd w:val="clear" w:fill="'+shade+'"/>':'')
         +OfficeOO.paraProps(n)+(attrs?'<w:spacing '+attrs+'/>':'')+(indAttrs?'<w:ind '+indAttrs+'/>':'')+(align?'<w:jc w:val="'+align+'"/>':'');
      const st=n?styled(n,base):base;if(shade)delete st.bg;
      const empty=nodes.length===1&&nodes[0].nodeName==='BR';
      let start='',end='';if(n?.dataset.bookmark){const id=bookmarkNo++;start='<w:bookmarkStart w:id="'+id+'" w:name="'+esc(n.dataset.bookmark)+'"/>';end='<w:bookmarkEnd w:id="'+id+'"/>'}
      for(const note of n?Edit.noteData(n):[]){const id=notes.length;notes.push(note);start+='<w:commentRangeStart w:id="'+id+'"/>';end='<w:commentRangeEnd w:id="'+id+'"/><w:r><w:commentReference w:id="'+id+'"/></w:r>'+end}
      return '<w:p>'+(pp?'<w:pPr>'+pp+'</w:pPr>':'')+start+(empty?'':Array.from(nodes,x=>inline(x,st)).join(''))+end+'</w:p>';
    }
    function listBlock(n,level){const id=numbers.length+1;numbers.push({id,ordered:n.tagName==='OL',bullet:({circle:'○',square:'▪'})[n.style.listStyleType]||'•',format:({a:'lowerLetter',A:'upperLetter',i:'lowerRoman',I:'upperRoman'})[n.getAttribute('type')]||'decimal',start:Math.max(1,parseInt(n.getAttribute('start'))||1),level:Math.min(level,8)});
      return Array.from(n.children).filter(x=>x.tagName==='LI').map(li=>{const children=Array.from(li.childNodes),nest=children.filter(x=>x.nodeType===1&&['OL','UL'].includes(x.tagName)),body=children.filter(x=>!nest.includes(x));const paragraphs=body.some(isBlock)?blocks(body,{},id,level):paragraph(body,li,id,level);return paragraphs+nest.map(x=>listBlock(x,level+1)).join('')}).join('')}
    function table(n){
      const rows=Array.from(n.rows),m=Surface.model(n),cols=Math.max(1,...m.grid.map(row=>row.length)),total=(OfficeOO.dims(layout)[0]-(layout.margins?layout.margins[1]+layout.margins[3]:layout.margin*2)-(layout.gutter||0))*1440/25.4;
      const weights=Array.from({length:cols},(_,i)=>{
        for(const row of m.grid){const cell=row[i];if(cell?.colSpan===1&&cell.style.width.endsWith('%'))return parseFloat(cell.style.width)}
        const first=m.grid[0]?.[i];return first?.style.width.endsWith('%')?parseFloat(first.style.width)/first.colSpan:100/cols
      });
      const sum=weights.reduce((a,b)=>a+b,0),widths=weights.map(w=>Math.max(1,Math.round(total*w/sum)));
      const sides=['top','left','bottom','right'],border=(edge,kind,size,color)=>'<w:'+edge+' w:val="'+kind+'" w:sz="'+size+'" w:color="'+color+'"/>';
      const look=['grid','bands','plain'].includes(n.dataset.look)?n.dataset.look:'grid',styleId={grid:'SkrivrumGrid',bands:'SkrivrumBands',plain:'SkrivrumPlain'}[look];
      const borders=[...sides,'insideH','insideV'].map(k=>border(k,look==='plain'?'nil':'single',4,'9EAA9E')).join('');
      const content=rows.map((row,i)=>{
        const noSplit=row.style.breakInside==='avoid'?'<w:cantSplit/>':'',header=row.cells.length&&[...row.cells].every(c=>c.tagName==='TH'),height=parseFloat(row.style.height)||0;
        let cells='';
        for(let j=0;j<cols;){
          const c=m.grid[i][j];if(!c){cells+='<w:tc><w:p/></w:tc>';j++;continue}
          const pos=m.places.get(c),cont=pos.y<i,fill=hex(c.style.backgroundColor)||(c.tagName==='TH'?theme.shade.slice(1):look==='bands'&&i%2===1?theme.band.slice(1):'');
          const span=pos.w,width=widths.slice(j,j+span).reduce((a,b)=>a+b,0),inner=c.dataset.cellInset,edge=c.dataset.cellEdge,ec=c.dataset.edgeColor||'#38334b';
          const borderStyle=({solid:'single',dashed:'dashed',double:'double',none:'nil'})[edge];
          const pr='<w:tcW w:w="'+width+'" w:type="dxa"/>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+(pos.h>1?'<w:vMerge w:val="'+(cont?'continue':'restart')+'"/>':'')+
            (borderStyle?'<w:tcBorders>'+sides.map(e=>border(e,borderStyle,edge==='double'?12:8,/^#[0-9a-f]{6}$/i.test(ec)?ec.slice(1):'38334b')).join('')+'</w:tcBorders>':'')+
            (fill?'<w:shd w:val="clear" w:fill="'+fill+'"/>':'')+(c.dataset.noWrap?'<w:noWrap/>':'')+(inner!=null?'<w:tcMar>'+sides.map(e=>'<w:'+e+' w:w="'+Math.round((+inner||0)*20)+'" w:type="dxa"/>').join('')+'</w:tcMar>':'')+
            (c.style.writingMode==='vertical-rl'?'<w:textDirection w:val="tbRl"/>':'')+(c.style.verticalAlign?'<w:vAlign w:val="'+({middle:'center',top:'top',bottom:'bottom'}[c.style.verticalAlign]||'top')+'"/>':'');
          cells+='<w:tc><w:tcPr>'+pr+'</w:tcPr>'+(cont?'<w:p/>':blocks(Array.from(c.childNodes),c.tagName==='TH'?{bold:true}:{})+(c.lastElementChild?.tagName==='TABLE'?'<w:p/>':''))+'</w:tc>';j+=span
        }
        const rp=noSplit+(height?'<w:trHeight w:val="'+Math.round(height*20)+'" w:hRule="'+(row.dataset.exactHeight?'exact':'atLeast')+'"/>':'')+(header?'<w:tblHeader/>':'');
        return '<w:tr>'+(rp?'<w:trPr>'+rp+'</w:trPr>':'')+cells+'</w:tr>'
      }).join('');
      return '<w:tbl><w:tblPr><w:tblStyle w:val="'+styleId+'"/><w:tblW w:w="'+(n.style.width.endsWith('%')?Math.round(parseFloat(n.style.width)*50):5000)+'" w:type="pct"/>'+(n.dataset.align?'<w:jc w:val="'+esc(n.dataset.align)+'"/>':'')+(n.dataset.indent?'<w:tblInd w:w="'+Math.round(n.dataset.indent*20)+'" w:type="dxa"/>':'')+(n.dataset.cellSpacing?'<w:tblCellSpacing w:w="'+Math.round(+n.dataset.cellSpacing*20)+'" w:type="dxa"/>':'')+'<w:tblBorders>'+borders+'</w:tblBorders>'+(n.dataset.autoFit?'<w:tblLayout w:type="autofit"/>':'')+'</w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+content+'</w:tbl>'
    }
    function blocks(nodes,base={},list=0,level=0){let out='',pending=[];const flush=()=>{if(pending.length){out+=paragraph(pending,null,list,level,base);list=0;pending=[]}};
      for(const n of nodes){if(!isBlock(n)){pending.push(n);continue}flush();
        if(n.tagName==='TABLE')out+=table(n);else if(['UL','OL'].includes(n.tagName))out+=listBlock(n,level);
        else if(n.dataset?.toc)out+='<w:sdt><w:sdtPr><w:tag w:val="SkrivrumContents"/></w:sdtPr><w:sdtContent>'+blocks(Array.from(n.childNodes))+'</w:sdtContent></w:sdt>';
        else if(n.tagName==='HR'&&n.classList.contains('horizontal-rule'))out+='<w:p><w:pPr><w:pStyle w:val="SkrivrumRule"/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="1" w:color="82968A"/></w:pBdr></w:pPr></w:p>';
        else if(n.tagName==='HR')out+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        else if(n.tagName==='DIV'&&Array.from(n.children).some(isBlock))out+=blocks(Array.from(n.childNodes),styled(n,base),list,level);
        else out+=paragraph(Array.from(n.childNodes),n,list,level,base);
        list=0;
      }flush();return out||'<w:p/>'}
    const body=blocks(Array.from(root.childNodes)),land=layout.orientation==='landscape',m=Math.round(layout.margin*1440/25.4),spacing=Math.round(layout.spacing*240);
    function addPart(kind,name,content){
      const id='r'+name;rels.push({id,type:kind,to:name+'.xml'});extraTypes.push([name,kind]);
      zip.file('word/'+name+'.xml',declaration+content);return id
    }
    office.parts(addPart,layout);
    if(notes.some(n=>n.resolved)){rels.push({id:'rResolved',relType:'http://schemas.microsoft.com/office/2011/relationships/commentsExtended',type:'commentsExtended',to:'commentsExtended.xml'});extraTypes.push(['commentsExtended','commentsExtended']);zip.file('word/commentsExtended.xml',declaration+'<w15:commentsEx xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml">'+notes.map((n,i)=>'<w15:commentEx w15:paraId="'+(i+1).toString(16).padStart(8,'0')+'" w15:done="'+(n.resolved?'1':'0')+'"/>').join('')+'</w15:commentsEx>')}
    if(notes.length)addPart('comments','comments','<w:comments xmlns:w="'+W+'" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml">'+notes.map((n,i)=>'<w:comment w:id="'+i+'" w:author="'+esc(n.author||'Lärare')+'"'+(n.date?' w:date="'+esc(n.date)+'"':'')+'><w:p w14:paraId="'+(i+1).toString(16).padStart(8,'0')+'">'+run(String(n.text||''),{})+'</w:p></w:comment>').join('')+'</w:comments>');
    let refs='';for(const [part,tag] of [['header','hdr'],['footer','ftr']]){
      const number=part==='footer'&&layout.pageNumber;if(!layout[part]&&!number)continue;
      let lines='<w:p>'+run(layout[part]||'',{})+'</w:p>';
      if(number)lines+='<w:p><w:pPr><w:jc w:val="right"/></w:pPr>'+run('Sida ',{})+'<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p>';
      const id=addPart(part,part+'1','<w:'+tag+' xmlns:w="'+W+'">'+lines+'</w:'+tag+'>');refs+='<w:'+part+'Reference w:type="default" r:id="'+id+'"/>'
    }
    if(layout.firstHF)for(const [kind,tag,value] of [['header','hdr',layout.firstHead],['footer','ftr',layout.firstFoot]]){const id=addPart(kind,kind+'First','<w:'+tag+' xmlns:w="'+W+'"><w:p>'+run(value||'',{})+'</w:p></w:'+tag+'>');refs+='<w:'+kind+'Reference w:type="first" r:id="'+id+'"/>'}
    zip.file('word/document.xml',declaration+'<w:document xmlns:w="'+W+'" xmlns:r="'+R+'" xmlns:wp="'+WP+'" xmlns:a="'+A+'" xmlns:pic="'+PIC+'">'+(layout.paperColor?'<w:background w:color="'+esc(layout.paperColor.slice(1))+'"/>':'')+'<w:body>'+body+OfficeOO.sect(layout,refs)+'</w:body></w:document>');
    let styles='<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="'+esc(theme.body)+'" w:hAnsi="'+esc(theme.body)+'"/><w:color w:val="'+theme.ink.slice(1)+'"/><w:sz w:val="'+theme.size*2+'"/><w:lang w:val="sv-SE"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="'+theme.gap*20+'" w:line="'+spacing+'" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>';
    for(let i=1;i<=3;i++){
      const family=theme.head,border=i===1&&theme.rule?'<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="5" w:color="'+theme.accent.slice(1)+'"/></w:pBdr>':'';
      styles+='<w:style w:type="paragraph" w:styleId="Heading'+i+'"><w:name w:val="heading '+i+'"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>'+border+'<w:spacing w:before="'+(i===2?240:i===3?160:0)+'" w:after="'+theme.gap*20+'" w:line="276" w:lineRule="auto"/><w:outlineLvl w:val="'+(i-1)+'"/></w:pPr><w:rPr><w:rFonts w:ascii="'+family+'" w:hAnsi="'+family+'"/><w:b/><w:color w:val="'+theme.accent.slice(1)+'"/><w:sz w:val="'+theme['h'+i]*2+'"/></w:rPr></w:style>'
    }
    styles+='<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:rPr><w:i/><w:color w:val="'+theme.accent.slice(1)+'"/><w:sz w:val="18"/></w:rPr></w:style>';
    styles+='<w:style w:type="paragraph" w:styleId="SkrivrumRule"><w:name w:val="Zagros Office linje"/><w:basedOn w:val="Normal"/></w:style>';
    for(const id of ['Grid','Bands','Plain'])styles+='<w:style w:type="table" w:styleId="Skrivrum'+id+'"><w:name w:val="Zagros Office '+id+'"/></w:style>';
    styles+='<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="240"/></w:pPr><w:rPr><w:i/></w:rPr></w:style>';styles+=ManuscriptCodec.wordStyles(layout);zip.file('word/styles.xml',declaration+'<w:styles xmlns:w="'+W+'">'+styles+'</w:styles>');
    const abstracts=numbers.map(n=>'<w:abstractNum w:abstractNumId="'+n.id+'"><w:multiLevelType w:val="multilevel"/>'+Array.from({length:9},(_,i)=>'<w:lvl w:ilvl="'+i+'"><w:start w:val="'+(n.level===i?n.start:1)+'"/><w:numFmt w:val="'+(n.ordered?n.format:'bullet')+'"/><w:lvlText w:val="'+(n.ordered?'%'+(i+1)+'.':n.bullet)+'"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="'+(i+1)*480+'"/></w:tabs><w:ind w:left="'+(i+1)*480+'" w:hanging="240"/></w:pPr></w:lvl>').join('')+'</w:abstractNum>').join('');
    zip.file('word/numbering.xml',declaration+'<w:numbering xmlns:w="'+W+'">'+abstracts+numbers.map(n=>'<w:num w:numId="'+n.id+'"><w:abstractNumId w:val="'+n.id+'"/></w:num>').join('')+'</w:numbering>');
    const key=Object.hasOwn(paperDesigns,layout.theme)?layout.theme:'classic';
    zip.file('docProps/app.xml',declaration+'<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Zagros Office</Application><AppVersion>'+PapyraRelease.version+'</AppVersion></Properties>');
    zip.file('docProps/custom.xml',declaration+'<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="Zagros Office Design"><vt:lpwstr>'+key+'</vt:lpwstr></property></Properties>');
    zip.file('docProps/core.xml',declaration+OfficeOO.core(layout));zip.file('_rels/.rels',relationships([{id:'rDoc',type:'officeDocument',to:'word/document.xml'},{id:'rCustom',type:'custom-properties',to:'docProps/custom.xml'},{id:'rApp',type:'extended-properties',to:'docProps/app.xml'}]).replace('</Relationships>','<Relationship Id="rCore" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'));zip.file('word/_rels/document.xml.rels',relationships(rels));
    zip.file('[Content_Types].xml',declaration+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/><Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>'+Array.from(types,([ext,mime])=>'<Default Extension="'+ext+'" ContentType="'+mime+'"/>').join('')+[['document','document.main'],['styles','styles'],['numbering','numbering'],...extraTypes].map(([part,mime])=>'<Override PartName="/word/'+part+'.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+mime+'+xml"/>').join('')+'</Types>');
    return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  async function read(file){
    if(file.size>40*1024*1024)throw Error('Filen är större än 40 MB.');
    const zip=await JSZip.loadAsync(await file.arrayBuffer()),entries=Object.values(zip.files);
    if(entries.length>6000||entries.reduce((s,x)=>s+(x._data?.uncompressedSize||0),0)>100*1024*1024)throw Error('Dokumentet är för stort att packa upp.');
    async function xml(path){const f=zip.file(path);if(!f)return null;if(f._data?.uncompressedSize>12*1024*1024)throw Error('Dokumentdelen är för stor.');const doc=new DOMParser().parseFromString(await f.async('string'),'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Filen innehåller ogiltig XML.');return doc.documentElement}
    function resolve(from,to){const bits=(to.startsWith('/')?to.slice(1):from.slice(0,from.lastIndexOf('/')+1)+to).split('/'),out=[];for(const b of bits){if(b==='..'){if(!out.length)return '';out.pop()}else if(b&&b!=='.')out.push(b)}return out.join('/')}
    const relsOf=n=>new Map(Array.from(n?.children||[],r=>[r.getAttribute('Id'),{type:r.getAttribute('Type')?.split('/').pop(),to:r.getAttribute('Target')||'',external:r.getAttribute('TargetMode')==='External'}]));
    const pack=relsOf(await xml('_rels/.rels')),mainRel=[...pack.values()].find(r=>r.type==='officeDocument'&&!r.external),main=resolve('',mainRel?.to||'word/document.xml'),doc=await xml(main);
    if(!doc||doc.namespaceURI!==W)throw Error('Filen behöver vara ett vanligt Word-dokument i DOCX-format.');
    const body=first(doc,'body');if(!body)throw Error('Dokumentets textdel saknas.');
    const last=main.lastIndexOf('/'),rels=relsOf(await xml(main.slice(0,last+1)+'_rels/'+main.slice(last+1)+'.rels'));
    const part=async type=>{const r=[...rels.values()].find(x=>!x.external&&x.type===type);return r?xml(resolve(main,r.to)):null};
    const [styleDoc,numDoc]=await Promise.all([part('styles'),part('numbering')]),styles=new Map(kids(styleDoc,'style').map(s=>[attr(s,'styleId'),s]));
    const abstracts=new Map(kids(numDoc,'abstractNum').map(n=>[attr(n,'abstractNumId'),n])),nums=new Map(kids(numDoc,'num').map(n=>[attr(n,'numId'),n]));
    const warnings=new Set(),media=new Map(),layout={orientation:'portrait',margin:25,spacing:1.15};
    const customLink=[...pack.values()].find(x=>x.type==='custom-properties'&&!x.external);
    const custom=customLink?await xml(resolve('',customLink.to)):null;
    const designName=Array.from(custom?.children||[]).find(p=>['Zagros Office Design','SkrivrumDesign'].includes(p.getAttribute('name')))?.textContent;
    const own=Object.hasOwn(paperDesigns,designName);
    if(own)layout.theme=designName;ManuscriptCodec.readStyles(layout,styles);

    const commentRoot=await part('comments'),comments=new Map(kids(commentRoot,'comment').map(c=>[attr(c,'id'),{text:kids(c,'p').map(p=>Array.from(p.getElementsByTagNameNS(W,'t'),t=>t.textContent).join('')).join('\n'),author:attr(c,'author')||'Kommentar',date:attr(c,'date')||''}]));
    const extended=await part('commentsExtended');if(extended){const done=new Set([...extended.children].filter(c=>['1','true'].includes(c.getAttributeNS('http://schemas.microsoft.com/office/word/2012/wordml','done'))).map(c=>c.getAttributeNS('http://schemas.microsoft.com/office/word/2012/wordml','paraId')));for(const c of kids(commentRoot,'comment')){const para=kids(c,'p').at(-1),id=para?.getAttributeNS('http://schemas.microsoft.com/office/word/2010/wordml','paraId');if(id&&done.has(id))comments.get(attr(c,'id')).resolved=true}}
    if(!own&&comments.size)warnings.add('kommentarernas exakta textmarkeringar');
    for(const [kind,name] of [['header','header'],['footer','footer']]){
      const ref=kids(kids(body,'sectPr').at(-1),kind+'Reference').find(r=>attr(r,'type')==='default'),link=rels.get(ref?.getAttributeNS(R,'id'));if(!link||link.external)continue;
      const root=await xml(resolve(main,link.to));if(!root)continue;
      const lines=[];for(const p of kids(root,'p')){
        const fields=Array.from(p.getElementsByTagNameNS(W,'fldSimple'));if(kind==='footer'&&fields.some(f=>/^\s*PAGE\s*$/i.test(attr(f,'instr')))){layout.pageNumber=true;if(own)continue}
        const text=Array.from(p.getElementsByTagNameNS(W,'t'),e=>e.textContent).join('');if(text)lines.push(text)
      }layout[name]=lines.join(' ');if(!own)warnings.add('avancerad sidhuvuds- eller sidfotslayout')
    }

    const sect=kids(body,'sectPr').pop(),sz=first(sect,'pgSz'),mar=first(sect,'pgMar');if(attr(sz,'orient')==='landscape'||Number(attr(sz,'w'))>Number(attr(sz,'h')))layout.orientation='landscape';
    const margin=Number(attr(mar,'left'));if(mar&&margin>=0)layout.margin=Math.min(45,Math.max(5,Math.round(margin*25.4/1440)));
    const defaultProps=first(styleDoc,'docDefaults'),defaultParagraph=first(first(defaultProps,'pPrDefault'),'pPr'),line=Number(attr(first(defaultParagraph,'spacing'),'line'));if(line>=180&&line<=720)layout.spacing=+(line/240).toFixed(2);
    const noteMap=await OfficeOO.readSetup(layout,doc,sect,part,await xml('docProps/core.xml'),async kind=>{const ref=kids(sect,kind+'Reference').find(n=>attr(n,'type')==='first'),rel=rels.get(ref?.getAttributeNS(R,'id'));if(!rel||rel.external)return '';const part=await xml(resolve(main,rel.to));return Array.from(part?.getElementsByTagNameNS(W,'t')||[],t=>t.textContent).join(' ')});
    if(own){const dp=first(first(defaultProps,'rPrDefault'),'rPr'),font=attr(first(dp,'rFonts'),'ascii'),size=Number(val(dp,'sz'))/2,theme=designFor(layout);if(font&&size>0&&(font!==theme.body||size!==theme.size))layout.defaultType={font,size}}
    function chain(id){const arr=[],visited=new Set();while(id&&styles.has(id)&&!visited.has(id)){visited.add(id);const s=styles.get(id);arr.unshift(s);id=val(s,'basedOn')}return arr}
    const namedHighlights={yellow:'#ffff00',green:'#00ff00',cyan:'#00ffff',magenta:'#ff00ff',blue:'#0000ff',red:'#ff0000',lightGray:'#d3d3d3',darkYellow:'#808000',black:'#000000',white:'#ffffff'};
    function format(span,prop){if(!prop)return;const st=span.style;for(const [tag,key,yes,no] of [['b','fontWeight','bold','normal'],['i','fontStyle','italic','normal']]){const n=first(prop,tag);if(n)st[key]=on(n)?yes:no}
      if(first(prop,'smallCaps'))st.fontVariantCaps=on(first(prop,'smallCaps'))?'small-caps':'normal';const space=val(prop,'spacing');if(space!=null&&Number.isFinite(+space))st.letterSpacing=(+space/20)+'pt';
      const dec=[];if(on(first(prop,'u')))dec.push('underline');if(on(first(prop,'strike')))dec.push('line-through');if(dec.length)st.textDecoration=dec.join(' ');if(val(prop,'u')==='double')st.textDecorationStyle='double';
      const color=val(prop,'color'),bg=attr(first(prop,'shd'),'fill'),highlight=namedHighlights[val(prop,'highlight')],font=attr(first(prop,'rFonts'),'ascii'),size=Number(val(prop,'sz'));
      if(/^[a-f\d]{6}$/i.test(color))st.color='#'+color;if(/^[a-f\d]{6}$/i.test(bg))st.backgroundColor='#'+bg;if(highlight)st.backgroundColor=highlight;
      OfficeOO.readRun(span,prop);const vertical=val(prop,'vertAlign');if(vertical==='superscript'||vertical==='subscript')st.verticalAlign=vertical==='superscript'?'super':'sub';if(font)st.fontFamily=font.slice(0,80);if(size>0&&size<=800)st.fontSize=(size/2)+'pt';
    }
    async function drawing(n){const blip=n.getElementsByTagNameNS(A,'blip')[0],r=rels.get(blip?.getAttributeNS(R,'embed'));if(!r||r.external){warnings.add('länkade bilder eller ritobjekt');return null}
      const path=resolve(main,r.to),f=zip.file(path),m=path.match(/\.(jpe?g|png|gif)$/i);if(!m||!f){warnings.add('bildformat som inte stöds');return null}
      if(!media.has(path))media.set(path,'data:image/'+(m[1].toLowerCase().startsWith('jp')?'jpeg':m[1].toLowerCase())+';base64,'+await f.async('base64'));
      const img=el('img');img.src=media.get(path);const extent=n.getElementsByTagNameNS(WP,'extent')[0],dp=n.getElementsByTagNameNS(WP,'docPr')[0];img.alt=dp?.getAttribute('descr')??dp?.getAttribute('name')??'Bild';
      if(/^(?:Papyra|Zagros Office) Ink [0-9]+$/.test(dp?.getAttribute('name')))img.dataset.papyraInk='1';
      const anchor=n.getElementsByTagNameNS(WP,'anchor')[0];if(anchor){const pos=anchor.getElementsByTagNameNS(WP,'positionH')[0],align=pos?.getElementsByTagNameNS(WP,'align')[0]?.textContent;
        if(anchor.getElementsByTagNameNS(WP,'wrapTopAndBottom').length)img.dataset.wrap='center';else if(['right','left'].includes(align))img.dataset.wrap=align;else warnings.add('fri bildplacering')}
      if(extent){for(const [field,key] of [['width','cx'],['height','cy']]){const size=Math.round(Number(extent.getAttribute(key))/9525);if(size>0)img.setAttribute(field,Math.min(size,16000))}}return img;
    }
    async function contents(parent,n,level=0){if(level>80)throw Error('Dokumentet har en för djup struktur.');for(const child of Array.from(n.children)){const tag=child.localName;if(OfficeOO.readSpecial(child,parent,noteMap))continue;if(child.namespaceURI!==W)continue;
      if(tag==='ins'||tag==='del'){const m=el(tag);m.dataset.revision=attr(child,'id')||'rev';m.dataset.author=attr(child,'author')||'Redaktör';m.dataset.date=attr(child,'date')||new Date().toISOString();if(tag==='del')m.contentEditable='false';await contents(m,child,level+1);parent.append(m);continue}
      if(tag==='fldSimple'){const code=(attr(child,'instr')||'').trim();if(code.startsWith('XE "')){parent.dataset.nextIndex=code.slice(4,-1);continue}const f=el('span');f.dataset.wordField=code;if(['true','1'].includes(attr(child,'fldLock')))f.dataset.fieldLock='1';await contents(f,child,level+1);parent.append(f);continue}
      if(tag==='sdt'){const span=el('span');OfficeOO.readControl(child,span);await contents(span,first(child,'sdtContent')||child,level+1);parent.append(span);continue}
      if(tag==='r'){const span=el('span'),pr=first(child,'rPr');const sid=val(pr,'rStyle');if(layout.namedStyles?.some(s=>s.id===sid))span.dataset.msStyle=sid;else for(const s of chain(sid))format(span,first(s,'rPr'));format(span,pr);await contents(span,child,level+1);if(parent.dataset.nextIndex){span.dataset.indexTerm=parent.dataset.nextIndex;delete parent.dataset.nextIndex}if(span.attributes.length)parent.append(span);else parent.append(...Array.from(span.childNodes))}
      else if(tag==='t'&&/^[☐☑]$/.test(child.textContent)){const box=el('span');box.dataset.check='1';box.textContent=child.textContent;parent.append(box)}
      else if(tag==='t'||tag==='delText')parent.append(child.textContent);else if(tag==='tab')parent.append('\t');else if(tag==='br'||tag==='cr'){const b=el('br');if(attr(child,'type')==='column')b.dataset.msColumnBreak='1';else if(attr(child,'type')==='page')b.dataset.pageBreak='1';parent.append(b)}
      else if(tag==='noBreakHyphen'||tag==='softHyphen')parent.append(tag==='noBreakHyphen'?'\u2011':'\u00ad');
      else if(tag==='drawing'){const img=await drawing(child);if(img)parent.append(img)}
      else if(tag==='hyperlink'){const r=rels.get(child.getAttributeNS(R,'id')),anchor=attr(child,'anchor'),url=(r?.external&&href(r.to))||(anchor&&/^[A-Za-z_][\w]{0,39}$/.test(anchor)?'#'+anchor:'');if(url){const a=el('a');a.href=url;if(attr(child,'tooltip'))a.title=attr(child,'tooltip');await contents(a,child,level+1);parent.append(a)}else await contents(parent,child,level+1)}
      else if(['smartTag','ins','sdt','sdtContent','fldSimple','customXml','moveTo'].includes(tag))await contents(parent,child,level+1);
      else if(['object','pict','txbxContent','sym'].includes(tag))warnings.add('inbäddade objekt eller symboler');
    }}
    let count=0;
    async function walk(container,source,depth=0){if(depth>30)throw Error('Dokumentet innehåller för många kapslade tabeller.');let levels=[];
      for(const n of kids(source)){if(++count>100000)throw Error('Dokumentet är för långt.');
        if(n.localName==='p'){const pp=first(n,'pPr'),id=val(pp,'pStyle'),ancestry=chain(id),allProps=[...ancestry.map(s=>first(s,'pPr')),pp].filter(Boolean),styleNames=ancestry.map(s=>val(s,'name')||'').concat(id||'').join(' ');
          const outline=allProps.map(p=>val(p,'outlineLvl')).filter(x=>x!=null).pop(),head=styleNames.match(/(?:heading|rubrik)\s*([1-6])/i),h=outline!=null&&Number(outline)<6?Number(outline)+1:head?Number(head[1]):0;
          const p=el(h?'h'+Math.min(3,h):/\bquote\b/i.test(styleNames)?'blockquote':'p');
          if(layout.namedStyles?.some(s=>s.id===id))p.dataset.msStyle=id;
          if(id==='SkrivrumRule'){const hr=el('hr');hr.className='horizontal-rule';hr.contentEditable='false';container.append(hr);continue}
          const bm=kids(n,'bookmarkStart').map(b=>attr(b,'name')).find(v=>v&&v!=='_GoBack'&&/^[A-Za-z_][\w]{0,39}$/.test(v));if(bm)p.dataset.bookmark=bm;
          const marked=Array.from(new Set(Array.from(n.getElementsByTagNameNS(W,'commentRangeStart'),x=>attr(x,'id')))).map(id=>comments.get(id)).filter(Boolean);if(marked.length)p.dataset.comments=JSON.stringify(marked);
          if(first(first(pp,'pBdr'),'bottom'))p.dataset.bottomLine='1';
          if(on(first(pp,'keepNext')))p.style.breakAfter='avoid';if(on(first(pp,'keepLines')))p.style.breakInside='avoid';if(on(first(pp,'pageBreakBefore')))p.style.breakBefore='page';
          OfficeOO.readPara(p,pp);if(id==='Caption')p.dataset.caption='1';
          for(const s of ancestry){if((!p.dataset.msStyle||attr(s,'styleId')!==id)&&(!own||!['Normal','Heading1','Heading2','Heading3','Caption','Quote'].includes(attr(s,'styleId'))))format(p,first(s,'rPr'))}
          if(p.style.length)p.dataset.inherited='1';
          const sp=first(pp,'spacing'),ind=first(pp,'ind');
          for(const [key,attrName] of [['marginTop','before'],['marginBottom','after']]){
            const raw=attr(sp,attrName);if(raw!=null&&Number.isFinite(+raw))p.style[key]=Math.max(0,Math.min(180,+raw/20))+'pt'
          }
          const shade=attr(first(pp,'shd'),'fill');if(/^[a-f0-9]{6}$/i.test(shade))p.style.backgroundColor='#'+shade;
          const indent=attr(ind,'firstLine'),hanging=attr(ind,'hanging');if(indent!=null||hanging!=null)p.style.textIndent=((indent!=null?Number(indent):-Number(hanging))/20)+'pt';
          const lh=attr(sp,'line');if(lh!=null&&['auto',null,undefined].includes(attr(sp,'lineRule'))&&+lh>0)p.style.lineHeight=String(Math.max(.5,Math.min(8,+lh/240)));
          const left=attr(ind,'left');if(left!=null&&Number.isFinite(+left))p.style.marginLeft=Math.max(0,Math.min(300,+left/20))+'pt';
          const align=allProps.map(p=>val(p,'jc')).filter(Boolean).pop();if(align)p.style.textAlign=({both:'justify',center:'center',right:'right',left:'left',end:'right',start:'left'})[align]||'';
          await contents(p,n);if(!p.childNodes.length)p.append(el('br'));
          const np=allProps.map(p=>first(p,'numPr')).filter(Boolean).pop(),numId=val(np,'numId');
          const breaks=Array.from(p.querySelectorAll('br[data-page-break]'));
          if(breaks.length){levels=[];const br=()=>{const hr=el('hr');hr.className='page-break';hr.contentEditable='false';container.append(hr)};
            for(const b of breaks){const range=document.createRange();range.setStart(p,0);range.setEndBefore(b);const left=p.cloneNode(false);left.append(range.extractContents());b.remove();if(left.textContent.trim()||left.querySelector('img'))container.append(left);br()}
            if(p.textContent.trim()||p.querySelector('img')||!breaks.length)container.append(p);continue}
          if(numId&&numId!=='0'){
            const target=Math.min(8,Number(val(np,'ilvl'))||0),num=nums.get(numId),abs=abstracts.get(val(num,'abstractNumId')),rule=kids(abs,'lvl').find(x=>Number(attr(x,'ilvl'))===target);
            const type=val(rule,'numFmt')==='bullet'?'ul':'ol',d=Math.min(target,levels.length);levels=levels.slice(0,d+1);let current=levels[d];
            if(!current||current.id!==numId||current.list.localName!==type){const list=el(type);const bullet=val(rule,'lvlText');if(type==='ul'&&['○','▪'].includes(bullet))list.style.listStyleType=bullet==='○'?'circle':'square';const format=({lowerLetter:'a',upperLetter:'A',lowerRoman:'i',upperRoman:'I'})[val(rule,'numFmt')];if(type==='ol'&&format)list.type=format;const over=kids(num,'lvlOverride').find(x=>Number(attr(x,'ilvl'))===target),start=Number(val(over,'startOverride')||val(rule,'start')||1);if(type==='ol'&&start>1)list.start=start;(d&&levels[d-1]?.li||container).append(list);current=levels[d]={id:numId,list}}
            const li=el('li');li.append(p);current.list.append(li);current.li=li;
          }else{levels=[];container.append(p)}
        }else if(n.localName==='tbl'){levels=[];const table=el('table'),tBody=el('tbody');table.append(tBody);
          const look=({SkrivrumGrid:'grid',SkrivrumBands:'bands',SkrivrumPlain:'plain'})[val(first(n,'tblPr'),'tblStyle')];if(look)table.dataset.look=look;
          const pr=first(n,'tblPr'),tw=first(pr,'tblW'),width=Number(attr(tw,'w'))/50;if(attr(tw,'type')==='pct'&&width>0&&width<100)table.style.width=width+'%';
          const ta=val(pr,'jc');if(['left','center','right'].includes(ta)){table.dataset.align=ta;table.style.marginLeft=ta==='left'?'0':'auto';table.style.marginRight=ta==='right'?'0':'auto'}const ind=attr(first(pr,'tblInd'),'w');if(ind!=null){table.dataset.indent=+ind/20;table.style.marginLeft=(+ind/20)+'pt'}if(attr(first(pr,'tblLayout'),'type')==='autofit'){table.dataset.autoFit='1';table.style.tableLayout='auto'}
          const cellGap=attr(first(pr,'tblCellSpacing'),'w');if(cellGap!=null){table.dataset.cellSpacing=+cellGap/20;table.style.borderCollapse=+cellGap?'separate':'collapse';table.style.borderSpacing=(+cellGap/20)+'pt'}const widths=kids(first(n,'tblGrid'),'gridCol').map(c=>+attr(c,'w')),sum=widths.reduce((a,b)=>a+b,0);let active=new Map();
          for(const row of kids(n,'tr')){
            const tr=el('tr'),rp=first(row,'trPr'),height=+val(rp,'trHeight');if(attr(first(rp,'trHeight'),'hRule')==='exact')tr.dataset.exactHeight='1';if(on(first(rp,'cantSplit')))tr.style.breakInside='avoid';if(height>0)tr.style.height=Math.min(1600,height/20)+'pt';
            const next=new Map();let x=0;
            for(const cell of kids(row,'tc')){
              const pr=first(cell,'tcPr'),span=Math.max(1,Math.min(1000,+val(pr,'gridSpan')||1)),merge=first(pr,'vMerge'),start=x;x+=span;
              if(merge&&attr(merge,'val')!=='restart'&&active.has(start)&&active.get(start).colSpan===span){const top=active.get(start);top.rowSpan++;next.set(start,top);continue}
              const td=el(on(first(rp,'tblHeader'))?'th':'td');await walk(td,cell,depth+1);if(on(first(pr,'noWrap'))){td.dataset.noWrap='1';td.style.whiteSpace='nowrap'}
              const fill=attr(first(pr,'shd'),'fill'),model=designFor(layout),automatic=td.tagName==='TH'?model.shade:look==='bands'&&tBody.rows.length%2===1?model.band:'';
              if(/^[a-f0-9]{6}$/i.test(fill)&&(!own||!look||('#'+fill).toLowerCase()!==automatic.toLowerCase()))td.style.backgroundColor='#'+fill;
              if(span>1)td.colSpan=span;if(merge)next.set(start,td);
              if(!table.dataset.autoFit&&sum>0&&span===1&&widths[start]>0)td.style.width=(widths[start]*100/sum).toFixed(4)+'%';
              if(val(pr,'textDirection')==='tbRl')td.style.writingMode='vertical-rl';const vertical=val(pr,'vAlign');if(vertical)td.style.verticalAlign=({center:'middle',bottom:'bottom',top:'top'})[vertical]||'';
              const inset=attr(first(first(pr,'tcMar'),'left'),'w');if(inset!=null&&Number.isFinite(+inset)){td.dataset.cellInset=Math.max(0,Math.min(72,+inset/20));td.style.padding=td.dataset.cellInset+'pt'}
              const edge=first(first(pr,'tcBorders'),'top'),kind=({nil:'none',none:'none',single:'solid',dashed:'dashed',double:'double'})[attr(edge,'val')],color=attr(edge,'color');
              if(kind){td.dataset.cellEdge=kind;td.dataset.edgeColor=/^[a-f0-9]{6}$/i.test(color)?'#'+color:'#38334b';td.style.border=(kind==='double'?'3px':'1px')+' '+kind+' '+td.dataset.edgeColor}
              tr.append(td)
            }active=next;tBody.append(tr)
          }container.append(table)
        }else if(n.localName==='sdt'){const c=first(n,'sdtContent');if(c){if(val(first(n,'sdtPr'),'tag')==='SkrivrumContents'){const div=el('div');div.dataset.toc='1';await walk(div,c,depth+1);container.append(div)}else await walk(container,c,depth+1)}}
      }}
    const result=el('div');await walk(result,body);if(!result.childNodes.length)result.innerHTML='<p><br></p>';
    return {html:result.innerHTML,layout,externalWord:!own,warnings:[...warnings]};
  }
  return {read,write,href};
})();
