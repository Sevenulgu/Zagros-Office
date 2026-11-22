'use strict';
const PapyraCharts=(()=>{
 const X=OfficePackage,base='http://schemas.openxmlformats.org/drawingml/2006/',cs=base+'chart',ds=base+'spreadsheetDrawing';
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
 const chartType={bar:'Stapeldiagram',line:'Linjediagram',pie:'Cirkeldiagram'};
 function ref(v){const m=/^(.+)!\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/i.exec(v||'');return m?{sheet:m[1].replace(/^'|'$/g,'').replace(/''/g,"'"),a:m[2]+m[3],b:(m[4]||m[2])+(m[5]||m[3])}:null}
 async function read(z,ws,path){
   const out=[],drawing=X.one(ws.documentElement,'drawing');if(!drawing)return out;
   const rel=await X.rels(z,path),dp=X.target(rel,path,drawing.getAttributeNS(X.ns.r,'id'));if(!dp)return out;
   const d=await X.xml(z,dp),rs=await X.rels(z,dp);
   for(const link of d.getElementsByTagNameNS(cs,'chart')){const p=X.target(rs,dp,link.getAttributeNS(X.ns.r,'id'));if(!p)continue;
     const c=await X.xml(z,p),plot=X.all(c,'plotArea')[0],chart=[...plot?.children||[]].find(n=>Object.hasOwn(chartType,n.localName.replace(/Chart$/,'')));if(!chart)continue;
     const series=X.children(chart,'ser').map(s=>({name:X.all(X.one(s,'tx'),'v')[0]?.textContent,cat:ref(X.all(X.one(s,'cat'),'f')[0]?.textContent),val:ref(X.all(X.one(s,'val'),'f')[0]?.textContent)}));
     out.push({path:p,title:X.all(X.all(c,'title')[0],'t').map(t=>t.textContent).join('')||'Diagram',kind:chart.localName.replace('Chart',''),series});
   }return out
 }
 const f=(s,a,b)=>"'"+s.name.replaceAll("'","''")+"'!"+[a,b].filter(Boolean).map(k=>k.replace(/([A-Z]+)(\d+)/,'$$$1$$$2')).join(':');
 function spec(s,ch){
   if(!ch.area)return ch.series;
   const {r1,r2,c1,c2}=ch.area,A=SheetCalc.address,series=[];
   for(let col=c1+1;col<=c2;col++)series.push({name:s.cells[A(r1,col)]?.value||SheetCalc.colName(col),cat:{sheet:s.name,a:A(r1+1,c1),b:A(r2,c1)},val:{sheet:s.name,a:A(r1+1,col),b:A(r2,col)}});
   return ch.kind==='pie'?series.slice(0,1):series;
 }
 function values(book,s,range,calc){if(!range)return [];const src=book.sheets.find(v=>v.name===range.sheet);if(!src)return [];return SheetCalc.enumerate(range.a,range.b).slice(0,250).map(k=>calc(src,k).value??'')}
 function titleXml(title){return '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="sv-SE"/><a:t>'+esc(title)+'</a:t></a:r></a:p></c:rich></c:tx></c:title>'}
 function makeXml(book,s,ch){
   const calc=SheetCalc.engine(book),series=spec(s,ch).map((ser,i)=>{
     function data(r,num){const n=num?'num':'str',v=values(book,s,r,calc);
       return '<c:'+n+'Ref><c:f>'+esc(f(s,r.a,r.b))+'</c:f><c:'+n+'Cache>'+(num?'<c:formatCode>General</c:formatCode>':'')+'<c:ptCount val="'+v.length+'"/>'+v.map((a,j)=>num&&(typeof a!=='number')?'':'<c:pt idx="'+j+'"><c:v>'+esc(a)+'</c:v></c:pt>').join('')+'</c:'+n+'Cache></c:'+n+'Ref>'}
     return '<c:ser><c:idx val="'+i+'"/><c:order val="'+i+'"/><c:tx><c:v>'+esc(ser.name)+'</c:v></c:tx><c:cat>'+data(ser.cat,false)+'</c:cat><c:val>'+data(ser.val,true)+'</c:val></c:ser>'}).join('');
   const graph=ch.kind+'Chart',axes=ch.kind!=='pie',ax='<c:axId val="1"/><c:axId val="2"/>';
   function axis(tag,id,cross,pos){return '<c:'+tag+'><c:axId val="'+id+'"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="'+pos+'"/><c:crossAx val="'+cross+'"/><c:crosses val="autoZero"/></c:'+tag+'>'}
   return '<c:chartSpace xmlns:c="'+cs+'" xmlns:a="'+X.ns.a+'"><c:chart>'+titleXml(ch.title)+'<c:plotArea><c:layout/><c:'+graph+'>'+(ch.kind==='bar'?'<c:barDir val="col"/><c:grouping val="clustered"/>':ch.kind==='line'?'<c:grouping val="standard"/>':'<c:varyColors val="1"/>')+series+(axes?ax:'')+'</c:'+graph+'>'+(axes?axis('catAx',1,2,'b')+axis('valAx',2,1,'l'):'')+'</c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:plotVisOnly val="1"/></c:chart></c:chartSpace>'
 }
 async function write(z,book,s,ws,types){
   const newOnes=(s.charts||[]).filter(c=>c.added);for(const c of (s.charts||[]).filter(x=>!x.added&&x.renamed)){
     const doc=await X.xml(z,c.path),chart=X.all(doc,'chart')[0],prev=X.one(chart,'title'),t=X.parse('<root xmlns:c="'+cs+'" xmlns:a="'+X.ns.a+'">'+titleXml(c.title)+'</root>').documentElement.firstElementChild;
     chart.insertBefore(doc.importNode(t,true),prev||chart.firstElementChild);prev?.remove();X.save(z,c.path,doc)}
   if(!newOnes.length)return;const wr=await X.rels(z,s.path),root=ws.documentElement;
   let el=X.one(root,'drawing'),dp=el?X.target(wr,s.path,el.getAttributeNS(X.ns.r,'id')):null;
   if(!dp){dp=X.unique(z,'xl/drawings','papyra','xml');el=X.el(root,'s','drawing',{},[...root.children].find(n=>['legacyDrawing','legacyDrawingHF','picture','oleObjects','controls','tableParts','extLst'].includes(n.localName))||null);el.setAttributeNS(X.ns.r,'r:id',X.addRel(wr,'drawing',dp));X.override(types,dp,'application/vnd.openxmlformats-officedocument.drawing+xml')}
   const draw=z.file(dp)?await X.xml(z,dp):X.parse('<xdr:wsDr xmlns:xdr="'+ds+'"/>'),dr=await X.rels(z,dp);
   for(const [i,ch] of newOnes.entries()){
     const cp=X.unique(z,'xl/charts','papyra','xml');z.file(cp,makeXml(book,s,ch));X.override(types,cp,'application/vnd.openxmlformats-officedocument.drawingml.chart+xml');
     const rid=X.addRel(dr,'chart',cp),id=Math.max(0,...X.all(draw,'cNvPr').map(n=>+n.getAttribute('id')||0))+1;
     const anchor=X.parse('<xdr:oneCellAnchor xmlns:xdr="'+ds+'" xmlns:a="'+X.ns.a+'" xmlns:c="'+cs+'" xmlns:r="'+X.ns.r+'"><xdr:from><xdr:col>'+Math.min(16383,ch.area.c2+1)+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+Math.min(1048575,ch.area.r1-1+i*15)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="5486400" cy="3048000"/><xdr:graphicFrame><xdr:nvGraphicFramePr><xdr:cNvPr id="'+id+'" name="'+esc(ch.title)+'"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="'+cs+'"><c:chart r:id="'+rid+'"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>').documentElement;
     draw.documentElement.append(draw.importNode(anchor,true))
   }
   X.save(z,dp,draw);X.save(z,X.relPath(dp),dr);X.save(z,X.relPath(s.path),wr)
 }
 function preview(book,s,ch){
   const canvas=node('canvas');canvas.width=570;canvas.height=230;canvas.style.cssText='width:100%;height:auto;background:#fff;border:1px solid #d5e0d8';canvas.setAttribute('aria-label',ch.title);
   const g=canvas.getContext('2d'),calc=SheetCalc.engine(book),series=spec(s,ch),colors=['#368265','#785499','#d59b44','#5d83a9','#a95e61','#518b9b'];
   if(!series.length)return canvas;const labels=values(book,s,series[0].cat,calc),nums=series.map(ser=>values(book,s,ser.val,calc).map(n=>Number(n)||0)),n=labels.length;if(!n)return canvas;
   const max=Math.max(1,...nums.flat()),min=Math.min(0,...nums.flat()),y=v=>170-150*(v-min)/(max-min);
   g.font='12px sans-serif';g.fillStyle='#4f5b54';
   if(ch.kind==='pie'){let angle=-Math.PI/2,total=nums[0].reduce((a,b)=>a+Math.max(0,b),0);nums[0].forEach((v,i)=>{const next=angle+(total?2*Math.PI*Math.max(0,v)/total:0);g.fillStyle=colors[i%colors.length];g.beginPath();g.moveTo(110,110);g.arc(110,110,82,angle,next);g.fill();angle=next;if(i<11)g.fillText(labels[i]+' · '+v,222,23+i*17)})}
   else{g.strokeStyle='#b2c4b8';g.beginPath();g.moveTo(25,y(0));g.lineTo(555,y(0));g.stroke();const step=525/n;
     nums.forEach((vs,i)=>{g.fillStyle=g.strokeStyle=colors[i%colors.length];g.beginPath();vs.forEach((v,j)=>{const x=27+j*step;if(ch.kind==='bar'){const w=step*.78/series.length;g.fillRect(x+i*w,Math.min(y(0),y(v)),Math.max(.5,w-1),Math.abs(y(v)-y(0)))}else{if(j)g.lineTo(x+step/2,y(v));else g.moveTo(x+step/2,y(v))}});if(ch.kind==='line')g.stroke();g.fillText(series[i].name,25+i*100,219,95)});
     g.fillStyle='#46544c';labels.forEach((v,i)=>{if(i%Math.max(1,Math.ceil(n/7))===0)g.fillText(String(v),26+i*step,189,Math.max(42,step))})}
   return canvas;
 }
 return {read,write,preview,chartType};
})();
