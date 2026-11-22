'use strict';
function installSlides19(library,tools){
  Office19.install(library,'slide',tools);
  const texts=s=>s.objects.filter(o=>o.kind==='text'&&o.text?.trim()), media=s=>s.objects.filter(o=>o.kind==='image'||o.kind==='video');
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  const tests=[
    ['Sök bilder helt utan objekt',s=>s.objects.length===0],['Sök bilder som enbart innehåller grafik',s=>s.objects.length>0&&!texts(s).length],
    ['Hitta textbilder som saknar talarmanus',s=>texts(s).length&&!s.notes?.trim()],
    ['Hitta dolda bilder med talarmanus',s=>s.hidden&&s.notes?.trim()],
    ['Hitta bilder med flera inbäddade videor',s=>s.objects.filter(o=>o.kind==='video').length>1],
    ['Hitta videobilder utan anvisning i manuset',s=>s.objects.some(o=>o.kind==='video')&&!/video|spela|film/i.test(s.notes||'')],
    ['Hitta bilder vars titel återkommer senare',(s,i,all)=>texts(s)[0]&&all.slice(i+1).some(t=>texts(t)[0]?.text.trim()===texts(s)[0].text.trim())],
    ['Hitta angränsande bilder med samma manus',(s,i,all)=>i>0&&s.notes?.trim()&&s.notes.trim()===all[i-1].notes?.trim()],
    ['Hitta bilder med rubrik på fler än två rader',s=>(texts(s)[0]?.text.split('\n').length||0)>2],
    ['Hitta bilder med obesvarade frågor i rubriken',s=>/\?$/.test(texts(s)[0]?.text.trim())&&!s.notes?.trim()],
    ['Lista bilder med tomma namngivna textrutor',s=>s.objects.some(o=>o.kind==='text'&&!o.text?.trim()&&!o.fill)],
    ['Hitta objekt som sträcker sig över bildkanten',s=>s.objects.some(o=>o.x<-.01||o.y<-.01||o.x+o.w>100.01||o.y+o.h>100.01)],
    ['Hitta bilder med objekt helt utanför duken',s=>s.objects.some(o=>o.x>=100||o.x+o.w<=0||o.y>=100||o.y+o.h<=0)],
    ['Granska textrutor som täcker varandra',s=>texts(s).some((o,i,os)=>os.slice(i+1).some(v=>overlap(o,v)>.45*Math.min(o.w*o.h,v.w*v.h)))],
    ['Hitta dubbla objektnamn på samma bild',s=>{const ns=s.objects.map(o=>o.name).filter(Boolean);return new Set(ns).size<ns.length;}],
    ['Hitta medieobjekt utan beskrivning',s=>media(s).some(o=>!o.description?.trim())],
    ['Hitta mycket smala textrutor med lång text',s=>texts(s).some(o=>o.w<15&&o.text.length>40)],
    ['Hitta bilder med blandade rubriktypsnitt',(s,i,all)=>i>0&&texts(s)[0]?.font&&texts(all[0])[0]?.font&&texts(s)[0].font!==texts(all[0])[0].font],
    ['Hitta höga stående bilder i presentationen',s=>media(s).some(o=>o.h>60&&o.w<30)],
    ['Hitta roterad brödtext',s=>texts(s).some(o=>Math.abs((o.rotation||0)%180)>0.1)],
    ['Granska spegelvända medieobjekt',s=>media(s).some(o=>o.flipH||o.flipV)],
    ['Hitta bilder med flera uttryckliga textfärger',s=>new Set(texts(s).map(o=>o.color?.toLowerCase()).filter(Boolean)).size>2],
    ['Hitta upprepade textrader på samma bild',s=>{const a=texts(s).flatMap(o=>o.text.split('\n').map(v=>v.trim()).filter(Boolean));return a.length>new Set(a).size;}],
    ['Hitta bilder med manusfrågor',s=>/\?/.test(s.notes||'')],
    ['Hitta bilder med bevarade avancerade objekt',s=>s.unsupported>0]
  ];
  tests.forEach(([label,check],i)=>Office19.review(library,'p'+i,label,'Granska bildserien',a=>{
    const ss=a.deck().slides;return ss.flatMap((s,j)=>check(s,j,ss)?[['Bild '+(j+1)+' · '+a.title(s),()=>a.select(j)]]:[]);
  }));
  const commands=[];
  function frame(label,fn){commands.push([label,a=>{const o=tools.selected(a),ss=a.slide().objects;
    const p=fn(o,ss);if(!p)throw Error('Det behövs ett intilliggande objekt i lagerordningen.');
    a.patch(p,{pos:true});
  }]);}
  const neighbor=(o,os)=>os[os.indexOf(o)-1];
  function relative(label,fn){frame(label,(o,os)=>{const n=neighbor(o,os);return n?fn(o,n):null;});}
  relative('Lägg valt objekt kant i kant till höger om föregående',(o,n)=>({x:n.x+n.w,y:n.y}));
  relative('Lägg valt objekt kant i kant under föregående',(o,n)=>({x:n.x,y:n.y+n.h}));
  relative('Lägg valt objekt till vänster om föregående',(o,n)=>({x:n.x-o.w,y:n.y}));
  relative('Lägg valt objekt ovanför föregående',(o,n)=>({x:n.x,y:n.y-o.h}));
  relative('Centrera valt objekt inuti föregående',(o,n)=>({x:n.x+(n.w-o.w)/2,y:n.y+(n.h-o.h)/2}));
  relative('Passa in valt objekt proportionellt i föregående',(o,n)=>{const r=Math.min(n.w/o.w,n.h/o.h);return {x:n.x+(n.w-o.w*r)/2,y:n.y+(n.h-o.h*r)/2,w:o.w*r,h:o.h*r};});
  relative('Matcha föregående bredd med bevarade proportioner',(o,n)=>({w:n.w,h:o.h*n.w/o.w}));
  relative('Matcha föregående höjd med bevarade proportioner',(o,n)=>({h:n.h,w:o.w*n.h/o.h}));
  relative('Lägg valt objekts nederkant på föregåendes mittlinje',(o,n)=>({y:n.y+n.h/2-o.h}));
  relative('Lägg valt objekts vänsterkant på föregåendes mittlinje',(o,n)=>({x:n.x+n.w/2}));
  frame('Flytta helt in valt objekt på bildytan',o=>{const r=Math.min(1,100/o.w,100/o.h),w=o.w*r,h=o.h*r;return {w,h,x:Math.max(0,Math.min(100-w,o.x)),y:Math.max(0,Math.min(100-h,o.y))};});
  frame('Fyll bildens bredd med bibehållet höjdformat',o=>({x:0,w:100,h:o.h*100/o.w}));
  frame('Fyll bildens höjd med bibehållet breddformat',o=>({y:0,h:100,w:o.w*100/o.h}));
  frame('Gör kvadrat kring valt objekts mittpunkt',o=>{const d=Math.min(o.w,o.h);return {x:o.x+(o.w-d)/2,y:o.y+(o.h-d)/2,w:d,h:d};});
  frame('Spegla objektets läge över bildens lodräta mittlinje',o=>({x:100-o.x-o.w}));
  frame('Spegla objektets läge över bildens vågräta mittlinje',o=>({y:100-o.y-o.h}));
  function notes(label,make){commands.push([label,a=>{const s=a.slide(),v=make(a,s);if(!v)throw Error('Bilden saknar passande innehåll.');a.change({...s,notes:[s.notes,v].filter(Boolean).join('\n'),notesChanged:true});}]);}
  notes('Lägg bildens frågor som frågelista i manuset',(a,s)=>texts(s).flatMap(o=>o.text.match(/[^.!?\n]+\?/g)||[]).map(x=>'• '+x.trim()).join('\n'));
  notes('Lägg bildens siffror i en faktaruta i manuset',(a,s)=>texts(s).flatMap(o=>(o.text.match(/-?\d+(?:[,.]\d+)?(?:\s*%)?/g)||[])).join(' · '));
  notes('Lägg nästa bilds titel som övergång i manuset',a=>{const n=a.deck().slides[a.index()+1];return n?'Därefter: '+a.title(n):'';});
  notes('Lägg valda objektets beskrivning i manuset',a=>tools.selected(a).description);
  notes('Lägg mediefilernas beskrivningar i manuset',(a,s)=>media(s).map(o=>o.description).filter(Boolean).join('\n'));
  commands.push(['Skapa en agendabild från synliga bildtitlar',a=>a.insertSlides([{title:'Agenda',text:a.deck().slides.filter(s=>!s.hidden).map((s,i)=>(i+1)+'. '+a.title(s)).join('\n')}])]);
  commands.push(['Skapa frågebilder från markerad textruta',a=>{const t=tools.selectedText(a).text;const qs=t.match(/[^.!?\n]+\?/g)||[];if(!qs.length)throw Error('Textrutan behöver innehålla en fråga.');a.insertSlides(qs.map(q=>({title:q.trim(),text:'Diskutera och motivera ert svar.'})));}]);
  commands.push(['Skapa sammanfattningsbild från talarmanuset',a=>{const n=a.slide().notes?.trim();if(!n)throw Error('Skriv talaranteckningar först.');a.insertSlides([{title:'Sammanfattning · '+a.title(a.slide()),text:n}]);}]);
  commands.push(['Skapa avsnittsbilder från rader i markerad textruta',a=>{const lines=tools.selectedText(a).text.split('\n').map(v=>v.trim()).filter(Boolean);if(!lines.length)throw Error('Välj en ifylld textruta.');a.insertSlides(lines.map((s,i)=>({title:s,text:'Avsnitt '+(i+1)})));}]);
  commands.forEach(([label,run],i)=>Office19.add(library,'slides-native',i,label,'Arrangera och presentera',run));
}
