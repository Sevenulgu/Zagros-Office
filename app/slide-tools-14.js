'use strict';
const SlideTools14=(()=>{
  const entries=[],T=TextLab14,colors=['#564197','#006b64','#ab5336','#365e9c','#865278','#427049'];
  function add(id,label,group,run){entries.push({id,label,group,run});}
  function item(a){const o=a.item();if(!o)throw Error('Välj ett objekt på bilden.');return o;}
  function textItem(a){const o=item(a);if(o.kind!=='text')throw Error('Välj en textruta.');return o;}
  const texts=s=>s.objects.filter(o=>o.kind==='text'&&o.text.trim()).map(o=>o.text);
  for(const t of T.edits)add(t.id,t.label,'Objekttext',a=>{const o=textItem(a);a.patch({text:t.fn(o.text)},{text:true});});
  for(const t of T.reports)add('report-'+t.id,t.label,'Manusanalys',a=>T.show(t.label,t.fn(a.deck().slides.flatMap(s=>[...texts(s),s.notes||'']))));
  const diagram=(id,label,draw)=>add(id,label,'Datagrafik',a=>{
    const input=Edit.textbox('Grupp A;25\nGrupp B;40\nGrupp C;35',true);
    Edit.form(label,[['Etikett och tal per rad, åtskilda med semikolon',input]],value=>{
      const data=value.trim().split(/\r?\n/).map(row=>{const pos=row.lastIndexOf(';'),n=row.slice(pos+1).trim().replace(',','.');
        if(pos<1||!n||!Number.isFinite(+n))throw Error('Skriv exempelvis Grupp A;25 på varje rad.');return {name:row.slice(0,pos).trim(),v:+n};});
      if(data.length<2||data.length>12)throw Error('Ange mellan 2 och 12 rader.');
      const os=[],next=a.nextId(a.slide()),max=Math.max(1,...data.map(d=>Math.abs(d.v)));
      function box(name,text,x,y,w,h,fill='',geom='rect',size=12){
        const o=PapyraDeck.box(next+os.length,String(text),x,y,Math.max(.2,w),Math.max(.2,h),size);
        Object.assign(o,{name,fill,geom,align:'ctr',color:fill?'#ffffff':'#241f2b',description:name});os.push(o);
      }
      draw(data,box,max);a.append(os);
    },'Infoga diagram');
  });
  diagram('bars','Vågrätt stapeldiagram',(d,b,m)=>d.forEach((p,i)=>{const y=12+76*i/d.length;b(p.name,p.name,3,y,22,64/d.length);b(p.name+' '+p.v,p.v,26,y,68*Math.abs(p.v)/m,62/d.length,colors[i%6]);}));
  diagram('columns','Kolumndiagram med värdeetiketter',(d,b,m)=>d.forEach((p,i)=>{const x=5+90*i/d.length,h=65*Math.abs(p.v)/m;b(p.name,p.v,x,78-h,75/d.length,h,colors[i%6]);b(p.name,p.name,x,80,76/d.length,10);}));
  diagram('diverge','Staplar med gemensam nollinje',(d,b,m)=>{b('Nollinje','',50,10,.4,80,'#544b63');d.forEach((p,i)=>{const w=43*Math.abs(p.v)/m,y=12+76*i/d.length;b(p.name,p.name+' '+p.v,p.v<0?50-w:50,y,w,62/d.length,p.v<0?'#a4414d':'#006b64');});});
  diagram('share','Procentband med teckenförklaring',(d,b)=>{const sum=d.reduce((a,p)=>a+p.v,0);if(sum<=0||d.some(p=>p.v<0))throw Error('Använd positiva andelar.');let x=5;d.forEach((p,i)=>{const w=90*p.v/sum;b(p.name,Math.round(100*p.v/sum)+' %',x,32,w,20,colors[i%6]);x+=w;b(p.name,p.name,4+92*i/d.length,58,90/d.length,16);});});
  diagram('lollipop','Punktdiagram med skaft',(d,b,m)=>d.forEach((p,i)=>{const y=10+79*i/d.length,x=27+64*Math.abs(p.v)/m;b(p.name,p.name,2,y,22,8);b(p.name+' linje','',25,y+3,x-25,.8,colors[i%6]);b(p.name+' punkt','',x-1.5,y,4,6,colors[i%6],'ellipse');b(p.name+' värde',p.v,x-6,y+5,12,4);}));
  diagram('ranking','Ranglista med delade placeringar',(d,b)=>{const v=[...d].sort((x,y)=>y.v-x.v);v.forEach((p,i)=>{const y=10+78*i/v.length;b('Placering',v.findIndex(q=>q.v===p.v)+1,8,y,10,66/v.length,colors[i%6],'ellipse');b(p.name,p.name,22,y,52,66/v.length);b('Värde',p.v,76,y,16,66/v.length);});});
  diagram('waffle','Hundrarutor för procentandelar',(d,b)=>{const sum=d.reduce((s,p)=>s+p.v,0);if(sum<=0||d.some(p=>p.v<0))throw Error('Använd positiva andelar.');let total=0,start=0;d.forEach((p,i)=>{total+=p.v;const end=Math.round(total/sum*100);for(let j=start;j<end;j++)b(p.name,'',5+(j%10)*5,8+Math.floor(j/10)*8,4.7,7.5,colors[i%6]);start=end;b(p.name,p.name+' '+Math.round(100*p.v/sum)+' %',58,8+i*78/d.length,38,64/d.length,colors[i%6]);});});
  diagram('waterfall','Vattenfall för ändringar över tid',(d,b)=>{let sum=0;const v=d.map(p=>{const prev=sum;sum+=p.v;return {...p,prev,end:sum};}),low=Math.min(0,...v.map(p=>p.end)),high=Math.max(0,...v.map(p=>p.end)),y=n=>76-(n-low)*64/(high-low||1);
    v.forEach((p,i)=>{const x=5+90*i/v.length;b(p.name,p.v,x,Math.min(y(p.prev),y(p.end)),72/v.length,Math.abs(y(p.prev)-y(p.end)),p.v<0?'#a4414d':'#006b64');b(p.name,p.name,x,80,75/v.length,10);});});
  diagram('numberline','Placera värden på en tallinje',(d,b)=>{const v=d.map(p=>p.v),lo=Math.min(...v),hi=Math.max(...v);b('Tallinje','',7,48,86,.8,'#544b63');d.forEach((p,i)=>{const x=7+86*(p.v-lo)/(hi-lo||1);b(p.name,'',x-1.5,46,3,5,colors[i%6],'ellipse');b(p.name,p.name+' '+p.v,Math.max(1,Math.min(x-7,84)),i%2?54:32,15,12);});});
  diagram('frequency','Histogram med lika breda klasser',(d,b)=>{const v=d.map(p=>p.v),lo=Math.min(...v),span=Math.max(...v)-lo||1,n=Math.ceil(Math.sqrt(v.length)),bins=Array(n).fill(0);for(const value of v)bins[Math.min(n-1,Math.floor((value-lo)/span*n))]++;const max=Math.max(...bins);bins.forEach((value,i)=>{const x=7+86*i/n,h=58*value/max;b('Antal i klass '+(i+1),value,x,77-h,84/n,h,colors[i%6]);b('Klassgräns','≥ '+Number((lo+i*span/n).toFixed(2)),x,79,84/n,10);});});
  function arrange(id,label,fn){
    add(id,label,'Objektplacering',a=>{const os=a.slide().objects;if(!os.length)throw Error('Bilden saknar objekt.');const positions=fn(os,a);
      a.change({...a.slide(),objects:os.map((o,i)=>({...o,...positions[i],change:{...o.change,pos:true}}))});});
  }
  arrange('right','Samla objekten längs högerkanten',os=>{const right=Math.max(...os.map(o=>o.x+o.w));return os.map(o=>({x:right-o.w}));});
  arrange('top','Samla objekten längs överkanten',os=>{const top=Math.min(...os.map(o=>o.y));return os.map(()=>({y:top}));});
  arrange('middle-x','Justera till valt objekts mittlinje i sidled',(os,a)=>{const p=item(a);return os.map(o=>({x:p.x+(p.w-o.w)/2}));});
  arrange('middle-y','Justera till valt objekts mittlinje i höjdled',(os,a)=>{const p=item(a);return os.map(o=>({y:p.y+(p.h-o.h)/2}));});
  arrange('mirror-y','Vänd objektplaceringen uppifrån och ned',os=>os.map(o=>({y:100-o.y-o.h})));
  arrange('snap','Fäst objektens hörn på ett femprocentsrutnät',os=>os.map(o=>({x:5*Math.round(o.x/5),y:5*Math.round(o.y/5)})));
  arrange('inside','Flytta in alla objekt på bildytan',os=>os.map(o=>({w:Math.min(100,o.w),h:Math.min(100,o.h),x:Math.max(0,Math.min(100-o.w,o.x)),y:Math.max(0,Math.min(100-o.h,o.y))})));
  arrange('center-group','Centrera objektgruppen på bildytan',os=>{const dx=50-(Math.min(...os.map(o=>o.x))+Math.max(...os.map(o=>o.x+o.w)))/2,dy=50-(Math.min(...os.map(o=>o.y))+Math.max(...os.map(o=>o.y+o.h)))/2;return os.map(o=>({x:o.x+dx,y:o.y+dy}));});
  arrange('uniform','Ge alla objekt samma yta som det valda',(os,a)=>{const p=item(a);return os.map(o=>{const k=Math.sqrt(p.w*p.h/Math.max(.01,o.w*o.h));return {w:o.w*k,h:o.h*k};});});
  arrange('stair','Ordna objekt som en trappa',os=>os.map((o,i)=>({x:5+i*63/Math.max(1,os.length-1),y:6+i*68/Math.max(1,os.length-1),w:26,h:17})));
  arrange('fan','Ordna objekt runt en mittpunkt',os=>os.map((o,i)=>({x:38+32*Math.cos(2*Math.PI*i/os.length),y:39+31*Math.sin(2*Math.PI*i/os.length),w:22,h:16})));
  arrange('reading','Ordna objekt i två läskolumner',os=>{const n=Math.ceil(os.length/2);return os.map((o,i)=>({x:4+47*Math.floor(i/n),y:5+90*(i%n)/n,w:43,h:82/n}));});
  arrange('hero','Ge valt objekt huvudytan och samla övriga bredvid',(os,a)=>{const p=item(a);let i=0;return os.map(o=>o===p?{x:4,y:8,w:57,h:84}:{x:64,y:8+84*i++/Math.max(1,os.length-1),w:32,h:75/Math.max(1,os.length-1)});});
  arrange('baseline','Rada upp objekten efter storlek',os=>{const order=[...os].sort((a,b)=>a.w*a.h-b.w*b.h);return os.map(o=>({x:4+92*order.indexOf(o)/os.length,y:72-55*(order.indexOf(o)+1)/os.length,w:82/os.length,h:55*(order.indexOf(o)+1)/os.length}));});
  arrange('fit-group','Passa in hela gruppen med fem procents marginal',os=>{const x=Math.min(...os.map(o=>o.x)),y=Math.min(...os.map(o=>o.y)),w=Math.max(...os.map(o=>o.x+o.w))-x,h=Math.max(...os.map(o=>o.y+o.h))-y,k=Math.min(90/(w||1),90/(h||1));return os.map(o=>({x:5+(o.x-x)*k,y:5+(o.y-y)*k,w:o.w*k,h:o.h*k}));});
  function notes(id,label,fn){add(id,label,'Talarstöd',a=>{const sl=a.slide();a.change({...sl,notes:fn(sl,a),notesChanged:true});});}
  notes('questions','Lägg bildens frågor i talarmanuset',s=>[s.notes,...texts(s).flatMap(v=>v.match(/[^.!?\n]+\?/g)||[])].filter(Boolean).join('\n'));
  notes('cues','Lägg en stödordsrad per textruta i manuset',s=>[s.notes,...texts(s).map(v=>'• '+T.words(v).slice(0,4).join(' '))].filter(Boolean).join('\n'));
  notes('image-cues','Lägg bildbeskrivningarna i talarmanuset',s=>[s.notes,...s.objects.filter(o=>o.kind==='image').map(o=>o.description||o.name)].filter(Boolean).join('\n'));
  notes('next','Lägg nästa bilds rubrik som övergång', (s,a)=>{const n=a.deck().slides[a.index()+1];if(!n)throw Error('Du står på den sista bilden.');return [s.notes,'Nästa bild · '+a.title(n)].filter(Boolean).join('\n');});
  notes('timestamps','Tidsätt manusets rader efter ordantal',s=>{let secs=0;return (s.notes||'').split(/\n/).filter(Boolean).map(line=>{const stamp=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');secs+=Math.max(1,Math.round(T.words(line).length/2));return stamp+'  '+line;}).join('\n');});
  notes('clean-times','Ta bort manusets tidskoder',s=>(s.notes||'').replace(/^\d{1,3}:\d{2}[ \t]+/gm,''));
  notes('dedup-notes','Rensa upprepade manusrader',s=>[...new Set((s.notes||'').split('\n'))].join('\n'));
  notes('checks','Gör manusraderna till en checklista',s=>(s.notes||'').split('\n').map(v=>v&&!/^☐ /.test(v)?'☐ '+v:v).join('\n'));
  add('cards','Skapa fråge- och svarsbilder från textrutan','Talarstöd',a=>{const lines=textItem(a).text.split('\n').filter(Boolean);const out=[];for(const line of lines){const at=line.indexOf('|');if(at<1||!line.slice(at+1).trim())throw Error('Skriv en fråga och ett svar per rad med | mellan dem.');out.push({title:line.slice(0,at).trim(),text:''},{title:'Svar',text:line.slice(at+1).trim()});}if(out.length)a.insertSlides(out);});
  add('agenda-time','Skapa körschema från manusens längd','Talarstöd',a=>{let total=0;const lines=a.deck().slides.filter(s=>!s.hidden).map(s=>{const n=Math.max(1,Math.round(T.words(s.notes||texts(s).join(' ')).length/2)),line=Math.floor(total/60)+':'+String(total%60).padStart(2,'0')+'  '+a.title(s);total+=n;return line;});a.insertSlides([{title:'Körschema',text:lines.join('\n')}]);});
  function inspect(id,label,calc){add(id,label,'Bildgranskning',a=>T.show(label,a.deck().slides.flatMap((s,i)=>{const v=calc(s,i);return v==null?[]:[[i+1+' · '+a.title(s),v]];})));}
  inspect('estimated','Beräkna taltid per bild',s=>Math.ceil(T.words(s.notes||texts(s).join(' ')).length/2)+' sek');
  inspect('notes-density','Jämför manuslängd med bildtext',s=>T.words(s.notes||'').length+' / '+T.words(texts(s).join(' ')).length+' ord');
  inspect('layers','Visa antal lager per bild',s=>s.objects.length);
  inspect('pixels','Visa mediafördelning per bild',s=>s.objects.filter(o=>o.kind==='image').length+' bilder · '+s.objects.filter(o=>o.kind==='video').length+' videor');
  inspect('small-objects','Hitta objekt med mycket liten träffyta',s=>s.objects.filter(o=>o.w<3||o.h<3).map(o=>o.name).join(', ')||null);
  inspect('edge','Hitta text nära projektordukens kant',s=>s.objects.filter(o=>o.text&&(o.x<3||o.y<3||o.x+o.w>97||o.y+o.h>97)).map(o=>o.name).join(', ')||null);
  inspect('overlap','Hitta överlappande textrutor',s=>{let n=0;const os=s.objects.filter(o=>o.text);for(let i=0;i<os.length;i++)for(const b of os.slice(i+1)){const a=os[i];if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h)n++;}return n?n+' par':null;});
  inspect('notes-url','Hitta webblänkar i talarmanus',s=>s.notes?.match(/https?:\/\/[^\s]+/g)?.join(' · '));
  inspect('words-per-box','Visa längsta textobjektet per bild',s=>{const ns=texts(s).map(v=>T.words(v).length);return ns.length?Math.max(...ns)+' ord':null;});
  inspect('many-lines','Hitta textrutor med fler än sex rader',s=>s.objects.filter(o=>o.text?.split('\n').length>6).map(o=>o.name).join(', ')||null);
  inspect('type-range','Visa minsta och största textstorlek per bild',s=>{const a=s.objects.filter(o=>o.text).map(o=>o.size||20);return a.length?Math.min(...a)+'–'+Math.max(...a)+' pt':null;});
  inspect('color-count','Lista använda objektfärger per bild',s=>[...new Set(s.objects.flatMap(o=>[o.fill,o.color]).filter(Boolean))].join(' · ')||null);
  inspect('unnamed','Hitta bilder utan alternativtext',s=>s.objects.filter(o=>o.kind==='image'&&!o.description?.trim()).map(o=>o.name).join(', ')||null);
  inspect('rotated','Lista roterade objekt',s=>s.objects.filter(o=>o.rotation%360).map(o=>o.name+' '+o.rotation+'°').join(', ')||null);
  inspect('unsupported','Hitta presentationsbilder med bevarade externa objekt',s=>s.unsupported?s.unsupported+' objekt utanför redigeraren':null);
  function open(a,group){ToolLibrary.open(group||'Bildverktyg',entries.filter(e=>!group||e.group===group),e=>e.run(a));}
  return {entries,open};
})();
