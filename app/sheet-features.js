'use strict';
const SheetFeatures=(()=>{
 const X=OfficePackage,S=X.ns.s,A=X.ns.a,R=X.ns.r,D='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 const order='sheetPr dimension sheetViews sheetFormatPr cols sheetData sheetCalcPr sheetProtection protectedRanges scenarios autoFilter sortState dataConsolidate customSheetViews mergeCells phoneticPr conditionalFormatting dataValidations hyperlinks printOptions pageMargins pageSetup headerFooter rowBreaks colBreaks customProperties cellWatches ignoredErrors smartTags drawing legacyDrawing legacyDrawingHF picture oleObjects controls webPublishItems tableParts extLst'.split(' ');
 function part(root,name,attrs={}){
   const pos=order.indexOf(name),before=[...root.children].find(n=>order.indexOf(n.localName)>pos);
   return X.el(root,'s',name,attrs,before||null);
 }
 const relat=(rels,path,type)=>{const link=X.links(rels).find(x=>x.getAttribute('Type').endsWith('/'+type));return link&&X.target(rels,path,link.getAttribute('Id'))};
 const rgb=n=>n?.getAttribute('rgb')?.slice(-6);
 const numFamilies={number:'0',currency:'#,##0',eur:'#,##0',usd:'#,##0',percent:'0'};
 function numberCode(kind,places){return numFamilies[kind]+(places?'.'+'0'.repeat(places):'')+({currency:' "kr"',eur:' "€"',usd:' "$"',percent:'%'}[kind]||'')}
 function numberInfo(fmt){
   for(const kind of Object.keys(numFamilies))for(let places=0;places<=10;places++)if(fmt.code===numberCode(kind,places))return {kind,places};
   return {kind:[9,10].includes(fmt.num)?'percent':'number',places:[2,10].includes(fmt.num)?2:0};
 }
 async function read(z,d,sh,styles){
   const r=d.documentElement,rels=await X.rels(z,sh.path),view=X.one(X.one(r,'sheetViews'),'sheetView');
   sh.orientation=X.one(r,'pageSetup')?.getAttribute('orientation')||'portrait';
   sh.gridlines=view?.getAttribute('showGridLines')!=='0';sh.zoom=Number(view?.getAttribute('zoomScale'))||100;
   const pane=X.one(view,'pane');
   if(pane&&pane.getAttribute('state')==='frozen'){
     sh.freeze={rows:Number(pane.getAttribute('ySplit'))||0,cols:Number(pane.getAttribute('xSplit'))||0};
   }else sh.freeze=null;
   sh.comments={};const cp=relat(rels,sh.path,'comments');
   if(cp){const comments=await X.xml(z,cp),authors=X.all(comments,'author');for(const c of X.all(comments,'comment'))sh.comments[c.getAttribute('ref')]={text:X.all(c,'t').map(n=>n.textContent).join(''),author:authors[+c.getAttribute('authorId')]?.textContent||'Zagros Office'};}
   const tableFilters=[];sh.tables=[];for(const e of X.all(r,'tablePart')){const p=X.target(rels,sh.path,e.getAttributeNS(R,'id'));if(!p)continue;const t=(await X.xml(z,p)).documentElement;tableFilters.push([X.one(t,'autoFilter'),t.getAttribute('displayName')]);sh.tables.push({path:p,ref:t.getAttribute('ref'),name:t.getAttribute('displayName'),color:X.one(t,'tableStyleInfo')?.getAttribute('name')||'TableStyleMedium4'});}
   sh.rules=[];const dxfs=X.children(X.one(styles?.documentElement,'dxfs'),'dxf');
   for(const cf of X.children(r,'conditionalFormatting'))for(const rule of X.children(cf,'cfRule')){
     const op=rule.getAttribute('operator'),threshold=X.one(rule,'formula')?.textContent,ref=cf.getAttribute('sqref');
     if(rule.getAttribute('type')==='cellIs'&&['greaterThan','lessThan','equal'].includes(op)&&/^[A-Z]+\d+(?::[A-Z]+\d+)?$/.test(ref)&&threshold?.trim()&&Number.isFinite(+threshold)){
       const fill=X.all(dxfs[+rule.getAttribute('dxfId')],'patternFill')[0],color=rgb(X.one(fill,'bgColor'))||rgb(X.one(fill,'fgColor'));
       if(color)sh.rules.push({ref,op,value:+threshold,color:'#'+color});
     }
   }
   sh.hiddenRows=X.all(X.one(r,'sheetData'),'row').filter(row=>row.getAttribute('hidden')==='1').map(row=>+row.getAttribute('r'));
   function loadFilter(filter,tableName){
     const column=X.one(filter,'filterColumn'),values=X.all(column,'filter');
     if(filter&&column&&values.length===1)sh.filter={ref:filter.getAttribute('ref'),col:+column.getAttribute('colId'),value:values[0].getAttribute('val'),tableName};
   }
   loadFilter(X.one(r,'autoFilter'));
   for(const [filter,name] of tableFilters)loadFilter(filter,name);
   sh.ink=[];const dp=relat(rels,sh.path,'drawing');
   if(dp){const draw=await X.xml(z,dp),dr=await X.rels(z,dp);
     for(const anchor of X.children(draw.documentElement,'oneCellAnchor')){
       const pic=X.one(anchor,'pic'),name=X.all(pic,'cNvPr')[0]?.getAttribute('name');if(!['Zagros Office handskrift','Papyra handskrift'].includes(name))continue;
       const from=X.one(anchor,'from'),key=SheetCalc.address(1+Number(X.one(from,'row').textContent),1+Number(X.one(from,'col').textContent));
       const img=X.target(dr,dp,X.all(pic,'blip')[0]?.getAttributeNS(R,'embed'));if(img&&z.file(img))sh.ink.push({key,src:'data:image/png;base64,'+await z.file(img).async('base64')});
     }
   }
 }
 async function writeComments(z,sh,root,rels,types){
   let path=relat(rels,sh.path,'comments');if(!path){path=X.unique(z,'xl','papyraComments','xml');X.addRel(rels,'comments',path);X.override(types,path,mime+'comments+xml')}
   const d=z.file(path)?await X.xml(z,path):X.parse('<comments xmlns="'+S+'"><authors/><commentList/></comments>');
   const authors=X.one(d.documentElement,'authors'),list=X.one(d.documentElement,'commentList');
   for(const key of Object.keys(sh.commentEdits||{})){X.children(list,'comment').find(n=>n.getAttribute('ref')===key)?.remove();const c=sh.comments[key];if(!c)continue;
     let id=X.children(authors,'author').findIndex(n=>n.textContent===c.author);if(id<0){id=authors.children.length;X.el(authors,'s','author').textContent=c.author}
     X.el(X.el(X.el(list,'s','comment',{ref:key,authorId:id}),'s','text'),'s','t').textContent=c.text;
   }X.save(z,path,d);
   let legacy=X.one(root,'legacyDrawing'),vpath=legacy&&X.target(rels,sh.path,legacy.getAttributeNS(R,'id'));
   if(!vpath){vpath=X.unique(z,'xl/drawings','papyraNotes','vml');legacy=part(root,'legacyDrawing');legacy.setAttributeNS(R,'r:id',X.addRel(rels,'vmlDrawing',vpath));X.override(types,vpath,'application/vnd.openxmlformats-officedocument.vmlDrawing')}
   const v='urn:schemas-microsoft-com:vml',x='urn:schemas-microsoft-com:office:excel';
   const vml=z.file(vpath)?await X.xml(z,vpath):X.parse('<xml xmlns:v="'+v+'" xmlns:x="'+x+'"/>');
   const container=vml.documentElement;
   if(![...vml.getElementsByTagNameNS(v,'shapetype')].some(n=>n.id==='_x0000_t202'||n.getAttribute('id')==='_x0000_t202')){
     const type=X.parse('<v:shapetype xmlns:v="'+v+'" id="_x0000_t202" coordsize="21600,21600" path="m,l,21600r21600,l21600,xe"/>');container.prepend(vml.importNode(type.documentElement,true));
   }
   for(const key of Object.keys(sh.commentEdits||{})){
     const {row,col}=SheetCalc.coords(key);for(const data of [...vml.getElementsByTagNameNS(x,'ClientData')])if(data.getAttribute('ObjectType')==='Note'&&Number(X.one(data,'Row')?.textContent)===row-1&&Number(X.one(data,'Column')?.textContent)===col-1)data.parentNode.remove();
     if(!sh.comments[key])continue;
     const shape=X.parse('<v:shape xmlns:v="'+v+'" xmlns:x="'+x+'" type="#_x0000_t202" style="position:absolute;width:120pt;height:64pt;visibility:hidden" fillcolor="#fff4c7"><v:textbox/><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:AutoFill>False</x:AutoFill><x:Row>'+(row-1)+'</x:Row><x:Column>'+(col-1)+'</x:Column></x:ClientData></v:shape>').documentElement;
     shape.setAttribute('id','papyraNote'+key);container.append(vml.importNode(shape,true));
   }X.save(z,vpath,vml);
 }
 async function writeInk(z,sh,root,rels,types){
   let drawing=X.one(root,'drawing'),dp=drawing&&X.target(rels,sh.path,drawing.getAttributeNS(R,'id'));
   if(!dp){dp=X.unique(z,'xl/drawings','papyraInk','xml');drawing=part(root,'drawing');drawing.setAttributeNS(R,'r:id',X.addRel(rels,'drawing',dp));X.override(types,dp,'application/vnd.openxmlformats-officedocument.drawing+xml')}
   const d=z.file(dp)?await X.xml(z,dp):X.parse('<xdr:wsDr xmlns:xdr="'+D+'"/>'),dr=await X.rels(z,dp);
   for(const ink of sh.ink.filter(i=>i.added)){
     const media=X.unique(z,'xl/media','papyraInk','png');z.file(media,ink.src.split(',')[1],{base64:true});X.override(types,media,'image/png');
     const id=Math.max(0,...X.all(d,'cNvPr').map(n=>+n.getAttribute('id')||0))+1,rid=X.addRel(dr,'image',media),{row,col}=SheetCalc.coords(ink.key);
     const anchor=X.parse('<xdr:oneCellAnchor xmlns:xdr="'+D+'" xmlns:a="'+A+'" xmlns:r="'+R+'"><xdr:from><xdr:col>'+(col-1)+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+(row-1)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="1828800" cy="762000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="'+id+'" name="Zagros Office handskrift"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>').documentElement;
     d.documentElement.append(d.importNode(anchor,true));
   }X.save(z,dp,d);X.save(z,X.relPath(dp),dr);
 }
 async function write(z,d,sh,styles,types){
   function headersFor(t){const {r1,c1,c2}=SheetCalc.area(...t.ref.split(':')),names=[];
     for(let j=c1;j<=c2;j++){const c=sh.cells[SheetCalc.address(r1,j)],value=c?.value;
       if(c?.formula||typeof value!=='string'||!value.trim()||value.length>255||names.some(n=>n.toLowerCase()===value.toLowerCase()))throw Error('Kontrollera rubrikraden i '+t.name+'. Varje kolumn behöver en egen textrubrik.');
       names.push(value);
     }return names;
   }
   for(const t of (sh.tables||[]).filter(t=>!t.added&&t.path)){const {r1,c1,c2}=SheetCalc.area(...t.ref.split(':'));
     let edited=false;for(let col=c1;col<=c2;col++)if(sh.cells[SheetCalc.address(r1,col)]?.edited)edited=true;
     if(!edited)continue;const td=await X.xml(z,t.path),cols=X.children(X.one(td.documentElement,'tableColumns'),'tableColumn'),names=headersFor(t);
     cols.forEach((c,i)=>c.setAttribute('name',names[i]));X.save(z,t.path,td);
   }
   if(!sh.featureEdit)return;
   const root=d.documentElement,rels=await X.rels(z,sh.path);
   if(sh.featureEdit.merges){X.one(root,'mergeCells')?.remove();if(sh.merges.length){const ms=part(root,'mergeCells',{count:sh.merges.length});for(const ref of sh.merges)X.el(ms,'s','mergeCell',{ref})}}
   if(sh.featureEdit.view||sh.featureEdit.freeze){
     let vs=X.one(root,'sheetViews')||part(root,'sheetViews'),v=X.one(vs,'sheetView')||X.el(vs,'s','sheetView',{workbookViewId:0});
     if(sh.featureEdit.view){v.setAttribute('zoomScale',sh.zoom||100);v.setAttribute('showGridLines',sh.gridlines===false?0:1);}
     X.one(v,'pane')?.remove();
     if(sh.freeze&&(sh.freeze.rows>0||sh.freeze.cols>0)){
       const attrs={state:'frozen',topLeftCell:SheetCalc.address((sh.freeze.rows||0)+1,(sh.freeze.cols||0)+1),activePane:sh.freeze.rows&&sh.freeze.cols?'bottomRight':sh.freeze.rows?'bottomLeft':'topRight'};
       if(sh.freeze.cols>0)attrs.xSplit=sh.freeze.cols;
       if(sh.freeze.rows>0)attrs.ySplit=sh.freeze.rows;
       X.el(v,'s','pane',attrs,v.firstElementChild);
     }
   }
   if(sh.featureEdit.layout)(X.one(root,'pageSetup')||part(root,'pageSetup')).setAttribute('orientation',sh.orientation);
   if(sh.featureEdit.comments)await writeComments(z,sh,root,rels,types);
   if(sh.featureEdit.ink)await writeInk(z,sh,root,rels,types);
   const tablePaths=new Map((sh.tables||[]).map(t=>[t.name,t.path]));
   for(const t of (sh.tables||[]).filter(t=>t.added)){
     const path=X.unique(z,'xl/tables','papyra','xml'),table=X.parse('<table xmlns="'+S+'"/>'),r=table.documentElement;
     tablePaths.set(t.name,path);
     const ids=await Promise.all(Object.keys(z.files).filter(p=>/^xl\/tables\/[^/]+\.xml$/.test(p)).map(async p=>Number((await X.xml(z,p)).documentElement.getAttribute('id'))||0));
     for(const [k,v] of Object.entries({id:Math.max(0,...ids)+1,name:t.name,displayName:t.name,ref:t.ref,totalsRowShown:0}))r.setAttribute(k,v);
     X.el(r,'s','autoFilter',{ref:t.ref});const headers=headersFor(t),cols=X.el(r,'s','tableColumns',{count:headers.length});headers.forEach((name,i)=>X.el(cols,'s','tableColumn',{id:i+1,name}));
     X.el(r,'s','tableStyleInfo',{name:t.color,showFirstColumn:0,showLastColumn:0,showRowStripes:1,showColumnStripes:0});
     X.save(z,path,table);X.override(types,path,mime+'table+xml');const parts=X.one(root,'tableParts')||part(root,'tableParts');X.el(parts,'s','tablePart').setAttributeNS(R,'r:id',X.addRel(rels,'table',path));parts.setAttribute('count',parts.children.length);
   }
   for(const rule of (sh.rules||[]).filter(r=>r.added)){
     const hexCol='FF'+(rule.color||'#30b96a').replace('#','').toUpperCase();
     const priority=Math.max(0,...X.all(root,'cfRule').map(n=>+n.getAttribute('priority')||0))+1;
     const cf=part(root,'conditionalFormatting',{sqref:rule.ref});
     if(rule.op==='databar'){
       const db=X.el(X.el(cf,'s','cfRule',{type:'dataBar',priority}),'s','dataBar');
       X.el(db,'s','cfvo',{type:'min'});X.el(db,'s','cfvo',{type:'max'});X.el(db,'s','color',{rgb:hexCol});
       continue;
     }
     if(rule.op==='colorscale'){
       const cs=X.el(X.el(cf,'s','cfRule',{type:'colorScale',priority}),'s','colorScale');
       X.el(cs,'s','cfvo',{type:'min'});X.el(cs,'s','cfvo',{type:'max'});X.el(cs,'s','color',{rgb:'FFF5F7FA'});X.el(cs,'s','color',{rgb:hexCol});
       continue;
     }
     const sr=styles.documentElement,dxfs=X.one(sr,'dxfs')||X.el(sr,'s','dxfs',{},[...sr.children].find(n=>['tableStyles','colors','extLst'].includes(n.localName))||null);
     const id=dxfs.children.length,p=X.el(X.el(X.el(dxfs,'s','dxf'),'s','fill'),'s','patternFill');X.el(p,'s','bgColor',{rgb:hexCol});dxfs.setAttribute('count',id+1);
     if(rule.op==='duplicates'){X.el(cf,'s','cfRule',{type:'duplicateValues',dxfId:id,priority})}
     else if(rule.op==='contains'){const rEl=X.el(cf,'s','cfRule',{type:'containsText',operator:'containsText',text:rule.text||'',dxfId:id,priority});X.el(rEl,'s','formula').textContent='NOT(ISERROR(SEARCH("'+String(rule.text||'').replace(/"/g,'""')+'",'+rule.ref.split(':')[0]+')))'}
     else if(rule.op==='between'){const rEl=X.el(cf,'s','cfRule',{type:'cellIs',operator:'between',dxfId:id,priority});X.el(rEl,'s','formula').textContent=rule.value;X.el(rEl,'s','formula').textContent=rule.value2}
     else{X.el(X.el(cf,'s','cfRule',{type:'cellIs',operator:rule.op,dxfId:id,priority}),'s','formula').textContent=rule.value}
   }
   if(sh.featureEdit.validations){
     X.one(root,'dataValidations')?.remove();
     const entries=Object.entries(sh.validations||{});
     if(entries.length){
       const dvs=part(root,'dataValidations',{count:entries.length});
       for(const [ref,v] of entries){
         if(v.type==='list'&&v.items?.length){
           const dv=X.el(dvs,'s','dataValidation',{type:'list',allowBlank:'1',sqref:ref});
           X.el(dv,'s','formula1').textContent='"'+v.items.join(',').replace(/"/g,'""')+'"';
         }else if(v.type==='range'){
           const dv=X.el(dvs,'s','dataValidation',{type:'decimal',operator:'between',allowBlank:'1',sqref:ref});
           X.el(dv,'s','formula1').textContent=String(v.min);X.el(dv,'s','formula2').textContent=String(v.max);
         }
       }
     }
   }
   if(sh.featureEdit.filter){
     function writeCriteria(filter,f){const c=X.el(filter,'s','filterColumn',{colId:f.col});X.el(X.el(c,'s','filters'),'s','filter',{val:f.value})}
     if(!sh.filterTableOnly)X.one(root,'autoFilter')?.remove();
     if(sh.filter&&!sh.filter.tableName)writeCriteria(part(root,'autoFilter',{ref:sh.filter.ref}),sh.filter);
     for(const name of sh.changedTableFilters||[]){
       const path=tablePaths.get(name);if(!path)continue;const td=await X.xml(z,path),table=td.documentElement;
       const filter=X.one(table,'autoFilter')||X.el(table,'s','autoFilter',{ref:table.getAttribute('ref')},table.firstElementChild);
       for(const c of X.children(filter,'filterColumn'))c.remove();
       if(sh.filter?.tableName===name)writeCriteria(filter,sh.filter);X.save(z,path,td);
     }
     const hidden=new Set(sh.hiddenRows||[]);for(const row of X.children(X.one(root,'sheetData'),'row')){if(hidden.has(+row.getAttribute('r')))row.setAttribute('hidden','1');else row.removeAttribute('hidden')}
   }
   X.save(z,X.relPath(sh.path),rels);
 }
 return {read,write,numberCode,numberInfo};
})();
