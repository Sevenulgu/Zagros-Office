'use strict';
const PapyraCharts=(()=>{
 const X=OfficePackage,base='http://schemas.openxmlformats.org/drawingml/2006/',cs=base+'chart',ds=base+'spreadsheetDrawing';
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
 const chartType={bar:'Stapeldiagram',hbar:'Liggande stapeldiagram',stacked:'Stackat stapeldiagram',line:'Linjediagram',area:'Ytdiagram',pie:'Cirkeldiagram',scatter:'Punktdiagram'};
 function ref(v){const m=/^(.+)!\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/i.exec(v||'');return m?{sheet:m[1].replace(/^'|'$/g,'').replace(/''/g,"'"),a:m[2]+m[3],b:(m[4]||m[2])+(m[5]||m[3])}:null}
 async function read(z,ws,path){
   const out=[],drawing=X.one(ws.documentElement,'drawing');if(!drawing)return out;
   const rel=await X.rels(z,path),dp=X.target(rel,path,drawing.getAttributeNS(X.ns.r,'id'));if(!dp)return out;
   const d=await X.xml(z,dp),rs=await X.rels(z,dp);
   for(const link of d.getElementsByTagNameNS(cs,'chart')){const p=X.target(rs,dp,link.getAttributeNS(X.ns.r,'id'));if(!p)continue;
     const c=await X.xml(z,p),plot=X.all(c,'plotArea')[0],chart=[...plot?.children||[]].find(n=>['barChart','lineChart','areaChart','pieChart','scatterChart'].includes(n.localName));if(!chart)continue;
     let kind=chart.localName.replace('Chart','');
     if(kind==='bar'){
       if(X.one(chart,'barDir')?.getAttribute('val')==='bar')kind='hbar';
       else if(X.one(chart,'grouping')?.getAttribute('val')==='stacked')kind='stacked';
     }
     const series=X.children(chart,'ser').map(s=>({name:X.all(X.one(s,'tx'),'v')[0]?.textContent,cat:ref(X.all(X.one(s,'cat')||X.one(s,'xVal'),'f')[0]?.textContent),val:ref(X.all(X.one(s,'val')||X.one(s,'yVal'),'f')[0]?.textContent)}));
     out.push({path:p,title:X.all(X.all(c,'title')[0],'t').map(t=>t.textContent).join('')||'Diagram',kind,series});
   }return out
 }
 const f=(s,a,b)=>"'"+s.name.replaceAll("'","''")+"'!"+[a,b].filter(Boolean).map(k=>k.replace(/([A-Z]+)(\d+)/,'$$$1$$$2')).join(':');
 function spec(s,ch){
   if(!ch.area)return ch.series||[];
   const {r1,r2,c1,c2}=ch.area,A=SheetCalc.address,series=[];
   for(let col=c1+1;col<=c2;col++)series.push({name:s.cells[A(r1,col)]?.value||SheetCalc.colName(col),cat:{sheet:s.name,a:A(r1+1,c1),b:A(r2,c1)},val:{sheet:s.name,a:A(r1+1,col),b:A(r2,col)}});
   return ch.kind==='pie'?series.slice(0,1):series;
 }
 function values(book,s,range,calc){if(!range)return [];const src=book.sheets.find(v=>v.name===range.sheet);if(!src)return [];return SheetCalc.enumerate(range.a,range.b).slice(0,250).map(k=>calc(src,k).value??'')}
 function titleXml(title){return '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="sv-SE"/><a:t>'+esc(title)+'</a:t></a:r></a:p></c:rich></c:tx></c:title>'}
 function makeXml(book,s,ch){
   const calc=SheetCalc.engine(book),isScatter=ch.kind==='scatter',xmlKind=({hbar:'bar',stacked:'bar'})[ch.kind]||ch.kind;
   const series=spec(s,ch).map((ser,i)=>{
     function data(r,num){const n=num?'num':'str',v=values(book,s,r,calc);
       return '<c:'+n+'Ref><c:f>'+esc(f(s,r.a,r.b))+'</c:f><c:'+n+'Cache>'+(num?'<c:formatCode>General</c:formatCode>':'')+'<c:ptCount val="'+v.length+'"/>'+v.map((a,j)=>num&&(typeof a!=='number')?'':'<c:pt idx="'+j+'"><c:v>'+esc(a)+'</c:v></c:pt>').join('')+'</c:'+n+'Cache></c:'+n+'Ref>'}
     if(isScatter)return '<c:ser><c:idx val="'+i+'"/><c:order val="'+i+'"/><c:tx><c:v>'+esc(ser.name)+'</c:v></c:tx><c:xVal>'+data(ser.cat,true)+'</c:xVal><c:yVal>'+data(ser.val,true)+'</c:yVal></c:ser>';
     return '<c:ser><c:idx val="'+i+'"/><c:order val="'+i+'"/><c:tx><c:v>'+esc(ser.name)+'</c:v></c:tx><c:cat>'+data(ser.cat,false)+'</c:cat><c:val>'+data(ser.val,true)+'</c:val></c:ser>'}).join('');
   const graph=xmlKind+'Chart',axes=xmlKind!=='pie',ax='<c:axId val="1"/><c:axId val="2"/>';
   const inner=ch.kind==='hbar'?'<c:barDir val="bar"/><c:grouping val="clustered"/>':ch.kind==='stacked'?'<c:barDir val="col"/><c:grouping val="stacked"/>':xmlKind==='bar'?'<c:barDir val="col"/><c:grouping val="clustered"/>':xmlKind==='line'||xmlKind==='area'?'<c:grouping val="standard"/>':isScatter?'<c:scatterStyle val="lineMarker"/>':'<c:varyColors val="1"/>';
   function axis(tag,id,cross,pos){return '<c:'+tag+'><c:axId val="'+id+'"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="'+pos+'"/><c:crossAx val="'+cross+'"/><c:crosses val="autoZero"/></c:'+tag+'>'}
   const axXml=isScatter?axis('valAx',1,2,'b')+axis('valAx',2,1,'l'):axis('catAx',1,2,ch.kind==='hbar'?'l':'b')+axis('valAx',2,1,ch.kind==='hbar'?'b':'l');
   return '<c:chartSpace xmlns:c="'+cs+'" xmlns:a="'+X.ns.a+'"><c:chart>'+titleXml(ch.title)+'<c:plotArea><c:layout/><c:'+graph+'>'+inner+series+(axes?ax:'')+'</c:'+graph+'>'+(axes?axXml:'')+'</c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:plotVisOnly val="1"/></c:chart></c:chartSpace>'
 }
 async function write(z,book,s,ws,types){
   const wr=await X.rels(z,s.path),root=ws.documentElement;
   let el=X.one(root,'drawing'),dp=el?X.target(wr,s.path,el.getAttributeNS(X.ns.r,'id')):null;
   if(s.deletedCharts?.length&&dp&&z.file(dp)){
     const draw=await X.xml(z,dp),dr=await X.rels(z,dp);
     const dead=new Set(s.deletedCharts);
     for(const link of [...draw.getElementsByTagNameNS(cs,'chart')]){
       const rid=link.getAttributeNS(X.ns.r,'id'),cp=X.target(dr,dp,rid);
       if(cp&&dead.has(cp)){
         link.closest('oneCellAnchor,twoCellAnchor,absoluteAnchor')?.remove();
         X.links(dr).find(l=>l.getAttribute('Id')===rid)?.remove();
         z.remove(cp);
       }
     }
     X.save(z,dp,draw);X.save(z,X.relPath(dp),dr);
   }
   for(const c of (s.charts||[]).filter(x=>!x.added&&x.path&&(x.renamed||x.edited))){
     if(c.edited&&c.area){z.file(c.path,makeXml(book,s,c));continue}
     const doc=await X.xml(z,c.path),chart=X.all(doc,'chart')[0],prev=X.one(chart,'title'),t=X.parse('<root xmlns:c="'+cs+'" xmlns:a="'+X.ns.a+'">'+titleXml(c.title)+'</root>').documentElement.firstElementChild;
     chart.insertBefore(doc.importNode(t,true),prev||chart.firstElementChild);prev?.remove();X.save(z,c.path,doc)
   }
   const newOnes=(s.charts||[]).filter(c=>c.added);
   if(!newOnes.length)return;
   if(!dp){dp=X.unique(z,'xl/drawings','papyra','xml');el=X.el(root,'s','drawing',{},[...root.children].find(n=>['legacyDrawing','legacyDrawingHF','picture','oleObjects','controls','tableParts','extLst'].includes(n.localName))||null);el.setAttributeNS(X.ns.r,'r:id',X.addRel(wr,'drawing',dp));X.override(types,dp,'application/vnd.openxmlformats-officedocument.drawing+xml')}
   const draw=z.file(dp)?await X.xml(z,dp):X.parse('<xdr:wsDr xmlns:xdr="'+ds+'"/>'),dr=await X.rels(z,dp);
   for(const [i,ch] of newOnes.entries()){
     const cp=X.unique(z,'xl/charts','papyra','xml');z.file(cp,makeXml(book,s,ch));X.override(types,cp,'application/vnd.openxmlformats-officedocument.drawingml.chart+xml');
     const rid=X.addRel(dr,'chart',cp),id=Math.max(0,...X.all(draw,'cNvPr').map(n=>+n.getAttribute('id')||0))+1;
     const anchor=X.parse('<xdr:oneCellAnchor xmlns:xdr="'+ds+'" xmlns:a="'+X.ns.a+'" xmlns:c="'+cs+'" xmlns:r="'+X.ns.r+'"><xdr:from><xdr:col>'+Math.min(16383,(ch.area?.c2||4)+1)+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+Math.min(1048575,(ch.area?.r1||1)-1+i*15)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="5486400" cy="3048000"/><xdr:graphicFrame><xdr:nvGraphicFramePr><xdr:cNvPr id="'+id+'" name="'+esc(ch.title)+'"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="'+cs+'"><c:chart r:id="'+rid+'"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>').documentElement;
     draw.documentElement.append(draw.importNode(anchor,true))
   }
   X.save(z,dp,draw);X.save(z,X.relPath(dp),dr);X.save(z,X.relPath(s.path),wr)
 }
 function fmtTick(v){
   if(Math.abs(v)>=1e6)return (v/1e6).toLocaleString('sv-SE',{maximumFractionDigits:1})+'M';
   if(Math.abs(v)>=1e3)return (v/1e3).toLocaleString('sv-SE',{maximumFractionDigits:1})+'k';
   return v.toLocaleString('sv-SE',{maximumFractionDigits:1});
 }
 function svgEl(tag,attrs={},text){
   const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
   if(text!==undefined)e.textContent=text;
   return e;
 }
 function preview(book,s,ch){
   const W=460,H=240,svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':ch.title,style:'width:100%;height:auto;background:#fff;display:block'});
   const calc=SheetCalc.engine(book),series=spec(s,ch),colors=['#1b7f62','#3b6ed5','#d97724','#8b5cf6','#d94662','#0e8fa8'];
   if(!series.length)return svg;
   const labels=values(book,s,series[0].cat,calc),nums=series.map(ser=>values(book,s,ser.val,calc).map(n=>Number(n)||0)),n=labels.length;
   if(!n)return svg;
   const tip=(el,text)=>{el.append(svgEl('title',{},text));return el};
   if(ch.kind==='pie'){
     const cx=120,cy=118,r=82,total=nums[0].reduce((a,b)=>a+Math.max(0,b),0)||1;
     let angle=-Math.PI/2;
     nums[0].forEach((v,i)=>{
       const val=Math.max(0,v),sweep=2*Math.PI*val/total,next=angle+sweep,col=colors[i%colors.length];
       if(sweep>=Math.PI*1.999){
         svg.append(tip(svgEl('circle',{cx,cy,r,fill:col}),`${labels[i]}: ${v.toLocaleString('sv-SE')} (100 %)`));
       }else if(sweep>0){
         const x1=cx+r*Math.cos(angle),y1=cy+r*Math.sin(angle),x2=cx+r*Math.cos(next),y2=cy+r*Math.sin(next);
         svg.append(tip(svgEl('path',{d:`M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${sweep>Math.PI?1:0},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`,fill:col,stroke:'#fff','stroke-width':1.5}),`${labels[i]}: ${v.toLocaleString('sv-SE')} (${Math.round(val/total*100)} %)`));
       }
       angle=next;
       if(i<9){
         const ly=26+i*20;
         svg.append(svgEl('rect',{x:224,y:ly-9,width:10,height:10,rx:2,fill:col}));
         svg.append(svgEl('text',{x:240,y:ly,'font-size':11,'font-family':'Segoe UI,sans-serif',fill:'#243542'},String(labels[i]).slice(0,18)+' · '+v.toLocaleString('sv-SE')));
       }
     });
     return svg;
   }
   const pad={l:50,r:16,t:16,b:54},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
   const stackedTotals=ch.kind==='stacked'?labels.map((_,j)=>nums.reduce((sum,vs)=>sum+Math.max(0,vs[j]||0),0)):[];
   const flat=ch.kind==='stacked'?stackedTotals:nums.flat();
   let max=Math.max(1,...flat),min=Math.min(0,...flat);
   if(max===min)max=min+1;
   const yOf=v=>pad.t+ph*(1-(v-min)/(max-min));
   if(ch.kind==='hbar'){
     const xOf=v=>pad.l+pw*(v-min)/(max-min),x0=xOf(0),step=ph/n;
     for(let t=0;t<=4;t++){
       const val=min+(max-min)*t/4,x=xOf(val);
       svg.append(svgEl('line',{x1:x,y1:pad.t,x2:x,y2:pad.t+ph,stroke:'#e5edf1','stroke-width':1}));
       svg.append(svgEl('text',{x,y:pad.t+ph+14,'text-anchor':'middle','font-size':10,'font-family':'Segoe UI,sans-serif',fill:'#526575'},fmtTick(val)));
     }
     labels.forEach((lab,j)=>{
       const y=pad.t+j*step;
       svg.append(svgEl('text',{x:pad.l-6,y:y+step/2+4,'text-anchor':'end','font-size':10,'font-family':'Segoe UI,sans-serif',fill:'#2c3d4b'},String(lab).slice(0,9)));
       const bh=Math.max(2,(step*.72)/series.length);
       nums.forEach((vs,i)=>{
         const v=vs[j]||0,xv=xOf(v),col=colors[i%colors.length];
         svg.append(tip(svgEl('rect',{x:Math.min(x0,xv),y:y+step*.14+i*bh,width:Math.max(1,Math.abs(xv-x0)),height:Math.max(1,bh-1),rx:2,fill:col}),`${lab} · ${series[i].name}: ${v.toLocaleString('sv-SE')}`));
       });
     });
   }else{
     for(let t=0;t<=4;t++){
       const val=min+(max-min)*t/4,y=yOf(val);
       svg.append(svgEl('line',{x1:pad.l,y1:y,x2:W-pad.r,y2:y,stroke:val===0?'#9db0bc':'#e5edf1','stroke-width':val===0?1.2:1}));
       svg.append(svgEl('text',{x:pad.l-6,y:y+3.5,'text-anchor':'end','font-size':10,'font-family':'Segoe UI,sans-serif',fill:'#526575'},fmtTick(val)));
     }
     const step=pw/n,y0=yOf(0);
     if(ch.kind==='scatter'){
       const xs=labels.map((v,i)=>Number.isFinite(Number(v))?Number(v):i+1),xmin=Math.min(...xs),xmax=Math.max(xmin+1,...xs);
       const xOf=v=>pad.l+pw*(v-xmin)/(xmax-xmin);
       nums.forEach((vs,i)=>{
         const col=colors[i%colors.length];
         vs.forEach((v,j)=>{
           svg.append(tip(svgEl('circle',{cx:xOf(xs[j]),cy:yOf(v),r:4.5,fill:col,stroke:'#fff','stroke-width':1}),`${series[i].name} (${xs[j]}, ${v.toLocaleString('sv-SE')})`));
         });
       });
     }else if(ch.kind==='stacked'){
       labels.forEach((lab,j)=>{
         const bw=Math.max(6,step*.64),bx=pad.l+j*step+(step-bw)/2;let acc=0;
         nums.forEach((vs,i)=>{
           const v=Math.max(0,vs[j]||0),top=yOf(acc+v),bot=yOf(acc),col=colors[i%colors.length];acc+=v;
           svg.append(tip(svgEl('rect',{x:bx,y:top,width:bw,height:Math.max(0,bot-top),fill:col}),`${lab} · ${series[i].name}: ${v.toLocaleString('sv-SE')}`));
         });
       });
     }else if(ch.kind==='bar'){
       const gw=step*.76,bw=Math.max(2,gw/series.length);
       nums.forEach((vs,i)=>{
         const col=colors[i%colors.length];
         vs.forEach((v,j)=>{
           const x=pad.l+j*step+(step-gw)/2+i*bw,yv=yOf(v);
           svg.append(tip(svgEl('rect',{x,y:Math.min(y0,yv),width:Math.max(1.5,bw-1.5),height:Math.max(1,Math.abs(yv-y0)),rx:2,fill:col}),`${labels[j]} · ${series[i].name}: ${v.toLocaleString('sv-SE')}`));
         });
       });
     }else{
       nums.forEach((vs,i)=>{
         const col=colors[i%colors.length],pts=vs.map((v,j)=>[pad.l+j*step+step/2,yOf(v)]);
         const d=pts.map(([x,y],j)=>(j?'L':'M')+x.toFixed(1)+','+y.toFixed(1)).join(' ');
         if(ch.kind==='area'&&pts.length){
           svg.append(svgEl('path',{d:`${d} L${pts.at(-1)[0].toFixed(1)},${y0.toFixed(1)} L${pts[0][0].toFixed(1)},${y0.toFixed(1)} Z`,fill:col,'fill-opacity':.2}));
         }
         svg.append(svgEl('path',{d,fill:'none',stroke:col,'stroke-width':2.3,'stroke-linejoin':'round','stroke-linecap':'round'}));
         pts.forEach(([x,y],j)=>svg.append(tip(svgEl('circle',{cx:x,cy:y,r:3.5,fill:col,stroke:'#fff','stroke-width':1}),`${labels[j]} · ${series[i].name}: ${vs[j].toLocaleString('sv-SE')}`)));
       });
     }
     const stride=Math.max(1,Math.ceil(n/6));
     labels.forEach((v,i)=>{
       if(i%stride!==0)return;
       const x=pad.l+i*step+step/2,txt=String(v);
       svg.append(svgEl('text',{x,y:pad.t+ph+15,'text-anchor':'middle','font-size':10,'font-family':'Segoe UI,sans-serif',fill:'#314352'},txt.length>11?txt.slice(0,10)+'…':txt));
     });
   }
   // Legend row
   const legStep=Math.min(105,(W-pad.l-10)/Math.max(1,series.length));
   series.slice(0,5).forEach((ser,i)=>{
     const lx=pad.l+i*legStep,ly=H-14,col=colors[i%colors.length];
     svg.append(svgEl('rect',{x:lx,y:ly-8,width:9,height:9,rx:2,fill:col}));
     svg.append(svgEl('text',{x:lx+13,y:ly,'font-size':10.5,'font-family':'Segoe UI,sans-serif',fill:'#243542'},String(ser.name).slice(0,12)));
   });
   return svg;
 }
 function downloadSvg(book,s,ch){
   const svg=preview(book,s,ch);svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
   const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
   Fieldwork.download(blob,cleanName(ch.title||'Diagram')+'.svg');
 }
 return {read,write,preview,downloadSvg,chartType};
})();
