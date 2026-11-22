'use strict';
function installSlides16(library,{selected,selectedText}) {
  const W=Workbench16,add=(id,label,group,fn)=>W.install(library,id,label,group,fn);
  const texts=s=>s.objects.filter(o=>o.kind==='text'&&o.text?.trim());
  for(const e of W.changes)add(e.id,e.label,'Språk i vald ruta',a=>{const o=selectedText(a);a.patch({text:e.fn(o.text)},{text:true});});
  for(const e of W.studies)add(e.id,e.label,'Analys av bild och manus',a=>{
    const rows=a.deck().slides.flatMap((s,i)=>[...texts(s).map(o=>['Bild '+(i+1)+' · '+o.name,o.text]),['Manus '+(i+1),s.notes||'']]);
    Productivity.results(e.label,e.fn(rows));
  });
  function object(id,label,fn){add(id,label,'Objekt och läsordning',a=>fn(a,selected(a)));}
  function boxes(a,rows){
    let id=a.nextId(a.slide());return rows.map(([text,x,y,w,h,size,fill='',align='l'])=>
      ({...PapyraDeck.box(id++,text,x,y,w,h,size),align,fill,color:fill?'#ffffff':'#183940',description:text}));
  }
  function dupe(a,o,positions){
    if(o.kind!=='text')throw Error('Välj en textruta eller figur.');
    let id=a.nextId(a.slide());a.append(positions.map(pos=>({...structuredClone(o),...pos,id:String(id++),added:true,name:o.name+' (kopia)'})));
  }
  object('mirror-copy','Skapa speglad kopia i andra bildhalvan',(a,o)=>dupe(a,o,[{x:100-o.x-o.w}]));
  object('opposite-copy','Skapa diagonal motpart till textrutan',(a,o)=>dupe(a,o,[{x:100-o.x-o.w,y:100-o.y-o.h}]));
  object('tile-row','Upprepa vald ruta vågrätt så långt den ryms',(a,o)=>{if(!(o.w>0))throw Error('Ogiltig bredd.');const ps=[];for(let x=o.x+o.w+2;x+o.w<=100&&ps.length<30;x+=o.w+2)ps.push({x});if(!ps.length)throw Error('Det finns inte plats till höger.');dupe(a,o,ps);});
  object('tile-col','Upprepa vald ruta lodrätt så långt den ryms',(a,o)=>{if(!(o.h>0))throw Error('Ogiltig höjd.');const ps=[];for(let y=o.y+o.h+2;y+o.h<=100&&ps.length<30;y+=o.h+2)ps.push({y});if(!ps.length)throw Error('Det finns inte plats nedanför.');dupe(a,o,ps);});
  function geom(id,label,fn){object(id,label,(a,o)=>a.patch(fn(o,a),{pos:true}));}
  geom('upper-third','Centrera objektet på övre tredjedelslinjen',o=>({y:Math.max(0,100/3-o.h/2)}));
  geom('lower-third','Placera objektet som nedre namnskylt',()=>({x:6,y:76,w:64,h:15}));
  geom('subtitle-band','Placera vald textruta som undertextband',()=>({x:8,y:84,w:84,h:10}));
  geom('fit-square','Ge objektet kvadratisk form i bildens verkliga mått',(o,a)=>{const ratio=a.deck().cx/a.deck().cy,side=Math.min(o.w,o.h/ratio);return {x:o.x+(o.w-side)/2,y:o.y+(o.h-side*ratio)/2,w:side,h:side*ratio};});
  geom('scale-centre','Dubbla objektets yta kring dess mittpunkt',o=>{const k=Math.SQRT2;return {x:o.x-o.w*(k-1)/2,y:o.y-o.h*(k-1)/2,w:o.w*k,h:o.h*k};});
  geom('contain-safe','Passa valt objekt proportionellt i projektorns säkra yta',(o,a)=>{const k=Math.min(84/o.w,80/o.h);return {w:o.w*k,h:o.h*k,x:(100-o.w*k)/2,y:(100-o.h*k)/2};});
  object('caption','Infoga en bildtext från objektets beskrivning',(a,o)=>{const text=o.description?.trim();if(!text)throw Error('Ange först en alternativtext för objektet.');a.append(boxes(a,[[text,Math.max(0,Math.min(60,o.x)),Math.min(91,o.y+o.h+1),Math.min(94,Math.max(34,o.w)),8,14]]));});
  object('source-tag','Fäst en källrad under valt objekt',(a,o)=>{const f=Edit.textbox('');f.required=true;Edit.form('Källa till objekt',[['Källa',f]],v=>a.append(boxes(a,[['Källa: '+v,Math.max(2,Math.min(o.x,40)),Math.min(92,o.y+o.h+1),55,7,12]])),'Infoga');});
  object('pull-quote','Skapa ett citatkort av vald textrutas första mening',(a,o)=>{const t=selectedText(a).text.trim();if(!t)throw Error('Skriv text i rutan.');const first=[...new Intl.Segmenter('sv',{granularity:'sentence'}).segment(t)][0].segment.trim();a.graphicSlide(boxes(a,[['”'+first+'”',8,25,84,50,32,'#185d5a','ctr']]));});
  object('bullet-boxes','Gör radlista till separata redigerbara textkort',(a,o)=>{const rows=selectedText(a).text.split(/\r?\n/).map(s=>s.replace(/^[-•]\s*/,'').trim()).filter(Boolean);if(!rows.length||rows.length>12)throw Error('Ange 1–12 rader.');const h=84/rows.length;a.graphicSlide(boxes(a,rows.map((s,i)=>[s,8,8+h*i,84,h*.86,19,i%2?'#285779':'#16635b'])));});
  object('reverse-text','Vänd ordningen på raderna i vald ruta',(a,o)=>a.patch({text:selectedText(a).text.split('\n').reverse().join('\n')},{text:true}));
  object('separate-notes','Flytta text efter manusavgränsaren till anteckningar',(a,o)=>{const parts=selectedText(a).text.split(/^\s*---\s*$/m);if(parts.length<2)throw Error('Skilj bildtext och manus med --- på egen rad.');const sl=a.slide();
    a.change({...sl,notes:[sl.notes,parts.slice(1).join('\n').trim()].filter(Boolean).join('\n'),notesChanged:true,objects:sl.objects.map(b=>b===o?{...b,text:parts[0].trim(),change:{...b.change,text:true}}:b)});});
  object('alt-as-notes','Lägg valt objekts beskrivning som regianvisning',(a,o)=>{if(!o.description)throw Error('Objektet saknar beskrivning.');const s=a.slide();a.change({...s,notes:[s.notes,'[Visa: '+o.description+']'].filter(Boolean).join('\n'),notesChanged:true});});
  object('paste-style-kind','Kopiera vald rutas teckenstil till lika stora texter',(a,o)=>{selectedText(a);const s=a.slide();a.change({...s,objects:s.objects.map(b=>b!==o&&b.kind==='text'&&b.size===o.size?{...b,bold:o.bold,italic:o.italic,underline:o.underline,font:o.font,color:o.color,change:{...b.change,bold:true,italic:true,underline:true,font:true,color:true}}:b)});});
  object('reading-front','Flytta objektet före nästa textruta i lagerordningen',(a,o)=>{const s=a.slide(),os=s.objects.slice(),i=os.indexOf(o),j=os.findIndex((b,k)=>k>i&&b.kind==='text');if(j<0)throw Error('Ingen efterföljande textruta.');os.splice(i,1);os.splice(j,0,o);a.change({...s,objects:os,orderChanged:true});});
  object('swap-neighbor','Byt placering med närmaste objekt',(a,o)=>{const s=a.slide(),cx=b=>b.x+b.w/2,cy=b=>b.y+b.h/2;
    const closest=s.objects.filter(b=>b!==o).sort((p,q)=>Math.hypot(cx(p)-cx(o),cy(p)-cy(o))-Math.hypot(cx(q)-cx(o),cy(q)-cy(o)))[0];if(!closest)throw Error('Bilden behöver två objekt.');
    a.change({...s,objects:s.objects.map(b=>{const t=b===o?closest:b===closest?o:null;return t?{...b,x:cx(t)-b.w/2,y:cy(t)-b.h/2,change:{...b.change,pos:true}}:b;})});});

  function deck(id,label,fn){add(id,label,'Planera bildspelet',fn);}
  const slides=a=>a.deck().slides;
  function report(id,label,fn){deck(id,label,a=>Productivity.results(label,fn(a)));}
  report('flow','Gör körschema med föregående och nästa rubrik',a=>slides(a).map((s,i,d)=>[i+1,i?a.title(d[i-1]):'Start',a.title(s),i+1<d.length?a.title(d[i+1]):'Slut']));
  report('slide-type','Kartlägg fördelningen av bildinnehåll',a=>W.frequency(slides(a).map(s=>s.objects.some(o=>o.kind==='video')?'Med video':s.objects.some(o=>o.kind==='image')?'Med bild':texts(s).length?'Text':'Utan text eller media')));
  report('missing-names','Hitta generiska namn på medieobjekt',a=>slides(a).flatMap((s,i)=>s.objects.filter(o=>o.kind!=='text'&&/^(bild|image|picture|video|objekt)\s*\d*$/i.test(o.name||'')).map(o=>[i+1,o.name])));
  report('hidden-script','Samla manus från dolda reservbilder',a=>slides(a).flatMap((s,i)=>s.hidden?[[i+1,a.title(s),s.notes]]:[]));
  report('copy-density','Hitta bild med störst mängd löptext',a=>slides(a).map((s,i)=>[i+1,a.title(s),W.words(texts(s).map(o=>o.text).join(' ')).length]).sort((x,y)=>y[2]-x[2]).slice(0,1));
  report('distinct-fonts','Inventera teckensnitt och antal textrutor',a=>W.frequency(slides(a).flatMap(s=>texts(s).map(o=>o.font||'Standard'))));
  report('repeat-boxes','Hitta identiska textrutor på olika bilder',a=>{const places=new Map();slides(a).forEach((s,i)=>texts(s).forEach(o=>{const t=o.text.trim();if(!places.has(t))places.set(t,new Set());places.get(t).add(i+1);}));return [...places].filter(([,v])=>v.size>1).map(([t,v])=>[t,[...v].join(', ')]);});
  report('aspect','Visa bildformat och objektens verkliga storlek i centimeter',a=>a.slide().objects.map(o=>[o.name,(a.deck().cx*o.w/36000000).toFixed(2)+' cm',(a.deck().cy*o.h/36000000).toFixed(2)+' cm']));
  deck('interleave-pages','Varva första och andra halvan av bildspelet',a=>{const d=slides(a),cut=Math.ceil(d.length/2);a.reorder(d.slice(0,cut).flatMap((s,i)=>d[cut+i]?[s,d[cut+i]]:[s]),a.slide());});
  deck('rotate-order','Låt den aktuella bilden bli ny startpunkt',a=>{const d=slides(a),i=a.index();a.reorder([...d.slice(i),...d.slice(0,i)],a.slide());});
  deck('next-unwritten','Gå till nästa synliga bild utan anteckningar',a=>{const d=slides(a);for(let n=1;n<=d.length;n++){const k=(a.index()+n)%d.length;if(!d[k].hidden&&!d[k].notes?.trim())return a.select(k);}notify('Alla synliga bilder har manus.');});
  deck('next-question','Gå till nästa bild med en publikfråga',a=>{const d=slides(a);for(let n=1;n<=d.length;n++){const k=(a.index()+n)%d.length;if(texts(d[k]).some(o=>o.text.includes('?')))return a.select(k);}notify('Ingen frågebild hittades.');});
  deck('chapter-starters','Skapa avsnittslista av rubriker med kolon',a=>{const names=[...new Set(slides(a).map(s=>a.title(s)).filter(t=>t.includes(':')).map(t=>t.split(':')[0].trim()).filter(Boolean))];if(!names.length)throw Error('Använd rubriker som Avsnitt: Titel.');a.insertSlides([{title:'Avsnitt',text:names.join('\n')}]);});
  deck('collect-definitions','Samla definitioner från alla bilder på ett begreppsblad',a=>{const rows=slides(a).flatMap(s=>texts(s).flatMap(o=>o.text.split('\n').filter(t=>/\s[–—]\s/.test(t))));if(!rows.length)throw Error('Skriv begrepp – förklaring i en textruta.');const pages=[];for(let i=0;i<rows.length;i+=6)pages.push({title:'Begrepp',text:rows.slice(i,i+6).join('\n')});a.insertSlides(pages);});
  deck('learner-outline','Skapa åhörarkopior med plats för egna stödord',a=>{const titles=slides(a).filter(s=>!s.hidden).map(s=>a.title(s));const pages=[];for(let i=0;i<titles.length;i+=4)pages.push({title:'Mina anteckningar',text:titles.slice(i,i+4).map(t=>t+'\n________________').join('\n\n')});if(!pages.length)throw Error('Visa minst en bild.');a.insertSlides(pages);});

  function visual(id,label,example,hint,draw){
    add(id,label,'Figurer från egna data',a=>{
      const f=Edit.textbox(example,true);
      Edit.form(label,[['Underlag',f]],v=>{
        const rows=v.trim().split(/\r?\n/).filter(r=>r.trim()).map(s=>s.split('|').map(t=>t.trim()));
        if(!rows.length||rows.length>8||rows.some(r=>r.some(v=>!v)))throw Error('Ange 1–8 fullständiga rader.');
        const result=draw(rows),base=boxes(a,[[label,5,3,90,12,25],...result]);a.graphicSlide(base);
      },'Skapa ny bild',hint);
    });
  }
  const teal='#1b655b',blue='#2d5676',rust='#884c38';
  function cols(r,n){if(r.some(v=>v.length!==n))throw Error('Ange '+n+' fält per rad med | mellan.');}
  function num(s){if(!s||!Number.isFinite(Number(s.replace(',','.'))))throw Error('Kontrollera att alla värden är tal.');return Number(s.replace(',','.'));}
  function lines(r,fn){return r.flatMap((row,i)=>fn(row,19+75*i/r.length,Math.min(18,68/r.length),i));}
  visual('weighted-vote','Viktad omröstning','Förslag A | 4 | 2\nFörslag B | 3 | 3','Skriv alternativ | röster | vikt.',r=>{cols(r,3);const data=r.map(([name,n,w])=>[name,num(n)*num(w)]).sort((a,b)=>b[1]-a[1]);return lines(data,([k,v],y,h)=>[[k,8,y,56,h,20],[String(v),68,y,23,h,21,teal,'ctr']]);});
  visual('slope','Förändring i procentenheter','A | 20 | 35\nB | 50 | 44','Skriv etikett | procent före | procent efter.',r=>{cols(r,3);return lines(r,([k,p,q],y,h)=>{const d=num(q)-num(p);return [[k,5,y,26,h,18],[p+' % → '+q+' %',34,y,36,h,18],[(d>0?'+':'')+d+' pe',71,y,24,h,18,d<0?rust:teal,'ctr']];});});
  visual('waterfall','Löpande saldo efter transaktioner','Start | 30\nInköp | -8','Skriv händelse | förändring. Starta med ingående saldo.',r=>{cols(r,2);let total=0;return lines(r,([k,v],y,h)=>{total+=num(v);return [[k,6,y,40,h,18],[v,50,y,16,h,17],[String(total),68,y,25,h,21,blue,'ctr']];});});
  visual('intervals','Rita intervall mellan lägsta och högsta värde','A | 2 | 5\nB | 4 | 9','Skriv namn | lägst | högst.',r=>{cols(r,3);const v=r.map(([k,l,h])=>[k,num(l),num(h)]);if(v.some(([,l,h])=>l>h))throw Error('Lägsta värdet får inte överstiga högsta.');const min=Math.min(...v.map(t=>t[1])),span=Math.max(...v.map(t=>t[2]))-min||1;return lines(v,([k,l,end],y,h)=>[[k+' ('+l+'–'+end+')',4,y,33,h,15],['',38+(l-min)*55/span,y+h/3,Math.max(.5,(end-l)*55/span),h/3,10,teal]]);});
  visual('burndown','Visa återstående arbetsmängd','Planering | 8\nTest | 5','Skriv fas | arbetsmängd. Återstående beräknas efter varje fas.',r=>{cols(r,2);const ns=r.map(t=>num(t[1]));if(ns.some(n=>n<0))throw Error('Använd positiva arbetsmängder.');let left=ns.reduce((a,b)=>a+b,0),initial=left||1;return lines(r,([k],y,h,i)=>{left-=ns[i];return [[k,5,y,30,h,16],[String(left)+' kvar',36,y,22,h,16],['',59,y+h/4,Math.max(.3,35*left/initial),h/2,10,blue]];});});
  visual('five-number','Visa femtalsöversikt per grupp','Grön | 2 4 6 12 15\nBlå | 1 3 5 6 8','Skriv grupp | värden med blanksteg mellan.',r=>{cols(r,2);return lines(r,([k,v],y,h)=>{const ns=v.split(/\s+/).map(num).sort((a,b)=>a-b);return [[k,4,y,19,h,15],...[0,.25,.5,.75,1].map((p,i)=>{const x=p*(ns.length-1),a=Math.floor(x),v=ns[a]+(ns[Math.ceil(x)]-ns[a])*(x-a);return [['Min','Q1','Median','Q3','Max'][i]+'\n'+Number(v.toFixed(2)),24+i*14.3,y,13.7,h,13,i===2?teal:blue,'ctr'];})];});});
  visual('responsibility','Bygg ansvarskarta med flera roller','Utkast | Liv | Sam\nGranskning | Sam | Liv','Skriv uppgift | utför | godkänner.',r=>{cols(r,3);return lines(r,([t,doer,owner],y,h)=>[[t,4,y,28,h,17],['Utför\n'+doer,34,y,28,h,16,teal],['Godkänner\n'+owner,64,y,31,h,16,blue]]);});
  visual('argument','Ordna tes, belägg och invändning','Mer lästid | Fler lästillfällen | Kort lektion','Skriv tes | belägg | invändning.',r=>{cols(r,3);return lines(r,(row,y,h)=>row.map((v,j)=>[['Tes','Belägg','Invändning'][j]+'\n'+v,4+31*j,y,30,h,15,[blue,teal,rust][j]]));});
  visual('decision','Visa alternativ efter nettovinst','A | 60 | 35\nB | 50 | 16','Skriv alternativ | nytta | kostnad.',r=>{cols(r,3);const ns=r.map(([k,p,c])=>[k,num(p)-num(c)]).sort((a,b)=>b[1]-a[1]);return lines(ns,([k,v],y,h,i)=>[[String(i+1),5,y,10,h,16,blue,'ctr'],[k,17,y,45,h,18],['Netto '+v,65,y,28,h,18,v<0?rust:teal,'ctr']]);});
  visual('time-zones','Jämför starttider med UTC-förskjutning','Stockholm | 09:00 | 1\nLondon | 08:00 | 0','Skriv ort | lokal tid HH:MM | UTC-förskjutning inkl. eventuell sommartid.',r=>{cols(r,3);return lines(r,([k,t,z],y,h)=>{const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(t),offset=num(z);if(!m||Math.abs(offset)>14)throw Error('Kontrollera klockslag och UTC-förskjutning.');const minutes=(1440+Number(m[1])*60+Number(m[2])-Math.round(offset*60))%1440;return [[k,5,y,32,h,18],[t+' lokalt',39,y,26,h,16],[W.pad(Math.floor(minutes/60))+':'+W.pad(minutes%60)+' UTC',67,y,28,h,18,blue]];});});
  visual('break-even','Visa nollpunktsvolym per alternativ','Kurs A | 1000 | 120 | 20','Skriv namn | fast kostnad | pris/st | rörlig kostnad/st.',r=>{cols(r,4);return lines(r,([k,f,p,c],y,h)=>{const net=num(p)-num(c),cost=num(f);if(cost<0)throw Error('Fast kostnad måste vara positiv eller noll.');return [[k,6,y,44,h,20],[net>0?Math.ceil(cost/net)+' st':'Ingen nollpunkt',53,y,40,h,19,teal,'ctr']];});});
  visual('conversion','Visa konvertering från start till mål','Grupp A | 30 | 12','Skriv grupp | startantal | antal som gick i mål.',r=>{cols(r,3);return lines(r,([k,p,q],y,h)=>{const all=num(p),done=num(q);if(all<=0||done<0||done>all)throw Error('Målantal ska vara mellan 0 och startantal.');return [[k,5,y,35,h,18],[q+' av '+p,41,y,25,h,18],[Math.round(100*done/all)+' %',68,y,25,h,20,teal,'ctr']];});});
  visual('paired-periods','Dela grupprader i jämna arbetspass','Research | 45 | 3','Skriv aktivitet | minuter totalt | antal pass.',r=>{cols(r,3);return lines(r,([k,t,p],y,h)=>{const mins=num(t),parts=num(p);if(!Number.isInteger(parts)||parts<1||mins<=0)throw Error('Ange hela pass och positiv tid.');return [[k,6,y,38,h,18],[p+' pass',46,y,18,h,17],[Number((mins/parts).toFixed(1))+' min/pass',65,y,30,h,18,blue]];});});
  visual('inventory-plan','Visa materialbehov inklusive reserv','Papper | 24 | 3 | 10','Skriv material | deltagare | antal per person | reserv i procent.',r=>{cols(r,4);return lines(r,([k,p,q,e],y,h)=>{const ns=[p,q,e].map(num);if(ns.some(n=>n<0))throw Error('Ange icke-negativa mängder.');return [[k,5,y,44,h,19],[p+' × '+q+' + '+e+' %',49,y,27,h,15],[String(Math.ceil(ns[0]*ns[1]*(1+ns[2]/100))),77,y,17,h,20,teal,'ctr']];});});
  visual('paced-reading','Planera läsning med sidintervall och pass','Kapitel 1 | 12 | 32 | 3','Skriv avsnitt | första sidan | sista sidan | antal pass.',r=>{cols(r,4);return lines(r,([k,start,end,count],y,h)=>{const [s,e,c]=[start,end,count].map(num),n=e-s+1;if(![s,e,c].every(Number.isInteger)||s<1||n<1||c<1||c>n||c>20)throw Error('Välj giltiga sidor och 1–20 pass, högst ett per sida.');const ranges=Array.from({length:c},(_,i)=>String(s+Math.floor(n*i/c))+'–'+(s+Math.floor(n*(i+1)/c)-1));return [[k,5,y,28,h,17],[ranges.join('  ·  '),35,y,59,h,17,blue]];});});
}

