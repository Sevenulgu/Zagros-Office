'use strict';
const SlideProductivity = (() => {
  const library=Productivity.registry(), add=library.add;
  const textBoxes=s=>s.objects.filter(o=>o.kind==='text'&&o.text?.trim());
  function selected(a) {const o=a.item();if(!o)throw Error('Välj ett objekt på bilden.');return o;}
  function selectedText(a) {const o=selected(a);if(o.kind!=='text')throw Error('Välj en textruta.');return o;}
  for(const e of Productivity.transforms)add(e.id,e.label,'Bearbeta vald textruta',a=>{
    const o=selectedText(a),text=e.fn(o.text);if(text!==o.text)a.patch({text},{text:true});else notify('Ingen text behövde ändras.');
  });
  for(const e of Productivity.finders)add(e.id,e.label,'Hämta ur presentationen',a=>Productivity.scan(e,a.deck().slides.flatMap((s,i)=>
    [...textBoxes(s).map(o=>['Bild '+(i+1)+' · '+o.name,o.text]),['Bild '+(i+1)+' · manus',s.notes]])));
  function batch(id,label,prepare) {
    add(id,label,'Samredigera objekt',a=>{
      const slide=a.slide(),edit=prepare(a,slide),objects=slide.objects.map((o,i)=>{
        const patch=edit(o,i);if(!patch)return o;
        const change={...o.change};
        for(const k of Object.keys(patch))change[['x','y','w','h'].includes(k)?'pos':['rotation','flipH','flipV'].includes(k)?'transform':k]=true;
        return {...o,...patch,change};
      });
      if(objects.every((o,i)=>o===slide.objects[i]))return notify('Bilden har inga objekt som passar.');
      a.change({...slide,objects});
    });
  }
  function match(id,label,key,fallback,scope='text') {
    batch(id,label,a=>{const ref=scope==='text'?selectedText(a):selected(a);return o=>o.id!==ref.id&&(scope!=='text'||o.kind==='text')?{[key]:ref[key]??fallback}:null;});
  }
  match('match-font','Använd vald textrutas typsnitt på bilden','font','Aptos');
  match('match-color','Samordna textfärg med vald textruta','color','#152f34');
  match('match-align','Samordna styckejustering med vald textruta','align','l');
  match('match-fill','Kopiera referensrutans fyllning till övriga textrutor','fill','');
  match('match-angle','Matcha övriga objekts rotationsvinkel','rotation',0,'all');
  batch('font-scale','Skala alla textstorlekar för projektor',()=>o=>o.kind==='text'?{size:Math.min(160,Math.round((o.size||20)*1.2))}:null);
  batch('type-floor','Höj små texter till 18 punkter',()=>o=>o.kind==='text'&&(o.size||20)<18?{size:18}:null);
  batch('heading-weight','Ge endast bildens rubrik fet stil',(a,s)=>{const first=textBoxes(s)[0];return o=>o.kind==='text'?{bold:o===first}:null;});
  batch('body-left','Vänsterställ brödtext men behåll rubrikens justering',(a,s)=>{const title=textBoxes(s)[0];return o=>o.kind==='text'&&o!==title?{align:'l'}:null;});
  batch('clear-slant','Räta upp roterade textrutor',()=>o=>o.kind==='text'&&o.rotation?{rotation:0}:null);
  batch('unmirror','Återställ spegelvända objekt på bilden',()=>o=>o.flipH||o.flipV?{flipH:false,flipV:false}:null);
  batch('tabular-size','Jämna ut textrutornas höjd efter medianen',(a,s)=>{const h=textBoxes(s).map(o=>o.h).sort((x,y)=>x-y);return o=>o.kind==='text'&&h.length?{h:h[Math.floor(h.length/2)]}:null;});
  batch('pad-width','Ge textobjekten plats till höger marginal',()=>o=>o.kind==='text'&&o.x>=0&&o.x<90?{w:95-o.x}:null);
  batch('stack-flow','Stapla textrutor i läsordning med samma mellanrum',(a,s)=>{const os=textBoxes(s).sort((x,y)=>x.y-y.y||x.x-y.x),step=90/(os.length||1);return o=>os.includes(o)?{x:6,y:5+os.indexOf(o)*step,w:88,h:step*.84}:null;});
  batch('filmstrip','Lägg medieobjekt i en jämn filmremsa',(a,s)=>{const media=s.objects.filter(o=>o.kind!=='text'),step=90/(media.length||1);return o=>{const i=media.indexOf(o);if(i<0)return null;const k=Math.min(step*.9/o.w,28/o.h);return {x:5+i*step,y:65,w:o.w*k,h:o.h*k};};});
  batch('snap-centres','Fäst objektens mittpunkter i ett tioprocentsrutnät',()=>o=>({x:Math.round((o.x+o.w/2)/10)*10-o.w/2,y:Math.round((o.y+o.h/2)/10)*10-o.h/2}));
  batch('align-decimals','Avrunda objektsmått till hela procent',()=>o=>({w:Math.max(1,Math.round(o.w)),h:Math.max(1,Math.round(o.h))}));
  batch('swap-axes','Byt plats på objektens x- och y-axlar',()=>o=>({x:o.y,y:o.x,w:o.h,h:o.w}));
  batch('alt-from-text','Fyll tomma beskrivningar från objektens text',()=>o=>o.kind==='text'&&o.text?.trim()&&!o.description?{description:o.text.trim().slice(0,240)}:null);
  batch('contrast','Välj läsbar textfärg utifrån rutans bakgrund',(a,s)=>o=>{
    if(o.kind!=='text')return null;const c=(o.fill||s.bg||'#ffffff').replace('#','');if(!/^[a-f\d]{6}$/i.test(c))return null;
    const rgb=c.match(/../g).map(n=>parseInt(n,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return {color:.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#000000':'#ffffff'};
  });
  function notes(id,label,fn) {add(id,label,'Manus och bildföljd',a=>{const s=a.slide(),n=fn(s,a);if(n!==s.notes)a.change({...s,notes:n,notesChanged:true});});}
  const append=(n,v)=>[n,v].filter(Boolean).join('\n');
  notes('outline-notes','Lägg en numrerad objektordning i manuset',s=>append(s.notes,s.objects.map((o,i)=>(i+1)+'. '+(o.text?.split('\n')[0]||o.description||o.name)).join('\n')));
  notes('media-notes','Lägg köranvisningar för medieobjekt i manuset',s=>append(s.notes,s.objects.filter(o=>o.kind!=='text').map(o=>(o.kind==='video'?'Spela video: ':'Visa bild: ')+(o.description||o.name)).join('\n')));
  notes('prev-note','Hämta föregående rubrik som återkoppling',(s,a)=>{if(!a.index())throw Error('Det finns ingen föregående bild.');return append(s.notes,'Återkoppla till: '+a.title(a.deck().slides[a.index()-1]));});
  notes('read-notes','Lägg vald textruta som uppläsningscitat',(s,a)=>append(s.notes,'Läs högt: ”'+selectedText(a).text+'”'));
  notes('number-notes','Lägg bildens tal i en faktarad',s=>{const tokens=textBoxes(s).flatMap(o=>o.text.match(/\d+(?:[.,]\d+)?\s*%?/g)||[]);return tokens.length?append(s.notes,'Tal att förklara: '+[...new Set(tokens.map(t=>t.trim()))].join(' · ')):s.notes;});
  notes('bullets-notes','Gör manuset till separata meningsrader',s=>[...new Intl.Segmenter('sv',{granularity:'sentence'}).segment(s.notes||'')].map(p=>p.segment.trim()).filter(Boolean).join('\n'));
  function inspect(id,label,fn){add(id,label,'Manus och bildföljd',a=>Productivity.results(label,fn(a)));}
  inspect('times','Beräkna taltid och löpande starttid per bild',a=>{let total=0;const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');return a.deck().slides.flatMap((s,i)=>{if(s.hidden)return [];const words=TextLab14.words(s.notes||'').length,start=total;total+=Math.ceil(words/2);return [[i+1,a.title(s),clock(start),clock(total-start),'120 ord/min']];});});
  inspect('repeat-title','Lista rubriker som återkommer i presentationen',a=>[...Map.groupBy(a.deck().slides.map((s,i)=>({t:a.title(s),i:i+1})),r=>r.t)].filter(([,r])=>r.length>1).map(([t,r])=>[t,r.map(v=>v.i).join(', ')]));
  inspect('note-gaps','Lista visade bilder utan talarmanus',a=>a.deck().slides.flatMap((s,i)=>!s.hidden&&!s.notes?.trim()?[[i+1,a.title(s)]]:[]));
  inspect('section-duration','Jämför manusets längd med bildtexten',a=>a.deck().slides.map((s,i)=>[i+1,a.title(s),TextLab14.words(s.notes||'').length+' manusord',textBoxes(s).reduce((n,o)=>n+TextLab14.words(o.text).length,0)+' bildord']));
  function pages(id,label,getPages){add(id,label,'Manus och bildföljd',a=>{const result=getPages(a);if(!result.length)throw Error('Underlaget saknar rader för nya bilder.');a.insertSlides(result);});}
  const lines=s=>s.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  pages('one-line-page','Gör en ny bild per rad i vald textruta',a=>lines(selectedText(a).text).map(v=>({title:v,text:''})));
  pages('notes-headings','Skapa bilder av manusets rubrikblock',a=>{
    const pages=[];for(const row of lines(a.slide().notes||'')){if(/^#\s/.test(row))pages.push({title:row.slice(2),text:''});else if(pages.length)pages.at(-1).text=append(pages.at(-1).text,row);}
    if(!pages.length)throw Error('Börja varje manusavsnitt med # och ett blanksteg.');return pages;
  });
  pages('qa-pages','Skapa fråga och svarsbild av varje radpar',a=>lines(selectedText(a).text).flatMap(row=>{
    const i=row.indexOf('|');if(i<1||!row.slice(i+1).trim())throw Error('Skriv fråga | svar på varje rad.');
    return [{title:row.slice(0,i).trim(),text:''},{title:row.slice(0,i).trim(),text:row.slice(i+1).trim()}];
  }));
  pages('speaker-cards','Skapa en manuskortsbild per synlig bild',a=>a.deck().slides.filter(s=>!s.hidden&&s.notes?.trim()).map(s=>({title:a.title(s),text:s.notes})));
  add('next-media','Hoppa till nästa bild med media','Manus och bildföljd',a=>{
    const d=a.deck().slides;for(let i=1;i<=d.length;i++){const k=(a.index()+i)%d.length;if(d[k].objects.some(o=>o.kind==='image'||o.kind==='video'))return a.select(k);}notify('Ingen bild innehåller media.');
  });
  add('hidden-last','Samla dolda reservbilder sist','Manus och bildföljd',a=>{const d=a.deck().slides;a.reorder([...d.filter(s=>!s.hidden),...d.filter(s=>s.hidden)],a.slide());});
  const palette=['#12665d','#305b85','#834966','#69568d','#396747','#994d32'];
  function diagram(id,label,hint,example,draw) {
    add(id,label,'Bygg redigerbar grafik',a=>{
      const f=Edit.textbox(example,true),where=Edit.opts([['new','Ny bild efter denna'],['here','På den här bilden']]);
      const heading=Edit.textbox('');
      Edit.form(label,[['Underlag',f],['Placering',where],['Rubrik (valfri)',heading]],(value,place,title)=>{
        const data=lines(value).map(row=>row.split('|').map(v=>v.trim()));if(data.length<1||data.length>10)throw Error('Skriv 1–10 rader.');
        if(data.some(r=>r.some(v=>!v)))throw Error('Fyll i alla fält på varje rad.');
        const objects=[],first=a.nextId(a.slide());
        function box(text,x,y,w,h,options={}) {
          const o=PapyraDeck.box(first+objects.length,String(text),x,y,w,h,options.size||19);
          Object.assign(o,{name:String(text||label).slice(0,70),description:String(text||label),align:options.align||'ctr',color:options.fill?'#ffffff':'#193d40',fill:options.fill||'',bold:!!options.bold});
          objects.push(o);
        }
        draw(data,box);
        if(title.trim()){
          for(const o of objects){o.y=16+.82*o.y;o.h*=.82;}
          box(title.trim(),5,3,90,11,{size:28,align:'l',bold:true});
          objects.unshift(objects.pop());
        }
        if(place==='new')a.graphicSlide(objects);else a.append(objects);
      },'Infoga objekt',hint);
    });
  }
  function need(data,count){if(data.some(r=>r.length!==count))throw Error('Varje rad behöver '+count+' fält med | mellan fälten.');}
  function nums(data,index){const v=data.map(r=>Number(r[index]?.replace(',','.')));if(v.some(n=>!Number.isFinite(n)))throw Error('Kontrollera talvärdena.');return v;}
  const tag=(i)=>({fill:palette[i%palette.length],bold:true});
  const labels='Förbereda\nGenomföra\nFölja upp', pairs='Planera | Sätt ett mål\nUtföra | Prova idén\nFölja upp | Jämför resultaten';
  diagram('step-lane','Rita en numrerad processbana','Skriv ett steg per rad.',labels,(d,b)=>{need(d,1);d.forEach(([v],i)=>{const w=90/d.length;b(i+1,6+i*w,29,w*.8,13,tag(i));b(v,5+i*w,45,w*.95,27);});});
  diagram('date-line','Rita tidslinje med växlande etiketter','Skriv datum | händelse. Raderna följer din ordning.','Januari | Idé\nMars | Försök\nJuni | Utvärdering',(d,b)=>{need(d,2);b('',5,49,90,2,tag(0));d.forEach(([date,v],i)=>{const w=90/d.length,x=5+i*w;b(date,x,44,w*.9,12,tag(i));b(v,x,i%2?58:22,w*.9,20);});});
  diagram('pyramid','Bygg en prioriteringspyramid','Skriv den högsta prioriteringen först.',labels,(d,b)=>{need(d,1);d.forEach(([v],i)=>{const w=32+58*(i+1)/d.length;b(v,50-w/2,8+84*i/d.length,w,77/d.length,tag(i));});});
  diagram('cycle','Bygg en numrerad arbetscykel','Skriv en fas per rad.',labels,(d,b)=>{need(d,1);d.forEach(([v],i)=>{const rad=-Math.PI/2+2*Math.PI*i/d.length;b((i+1)+'. '+v,39+33*Math.cos(rad),42+33*Math.sin(rad),22,15,tag(i));});});
  diagram('agenda-track','Visualisera mötestid som tidsband','Skriv aktivitet | antal minuter.','Start | 5\nArbete | 25\nAvslut | 10',(d,b)=>{need(d,2);const ns=nums(d,1),sum=ns.reduce((s,v)=>s+v,0);if(ns.some(n=>n<=0))throw Error('Längden måste vara positiv.');let x=5;d.forEach(([v],i)=>{const w=90*ns[i]/sum;b(i+1,x,30,w,18,tag(i));x+=w;b((i+1)+'. '+v+' · '+ns[i]+' min',5,52+39*i/d.length,90,38/d.length,{align:'l'});});});
  diagram('kanban','Bygg kanbantavla med grupperade uppgifter','Skriv status | uppgift. Högst fem kolumner.','Planerat | Samla idéer\nPågår | Testa\nKlart | Boka tid',(d,b)=>{need(d,2);const gs=[...Map.groupBy(d,r=>r[0])];if(gs.length>5)throw Error('Använd högst fem statuskolumner.');gs.forEach(([v,rs],i)=>{const w=90/gs.length;b(v,5+i*w,7,w*.95,12,tag(i));rs.forEach((r,j)=>b(r[1],5+i*w,23+63*j/rs.length,w*.95,57/rs.length));});});
  diagram('quote-pairs','Bygg citatpanel med källor','Skriv citat | källa.', 'Vi provar igen. | Grupp A\nVi såg en skillnad. | Grupp B',(d,b)=>{need(d,2);d.forEach(([q,s],i)=>{const h=84/d.length,y=7+i*h;b('”'+q+'”',7,y,60,h*.9,{align:'l'});b(s,70,y,23,h*.9,tag(i));});});
  diagram('milestones','Rita måltrappa med delmål','Skriv ett delmål per rad.',labels,(d,b)=>{need(d,1);d.forEach(([v],i)=>{const w=90/d.length,h=18+58*(i+1)/d.length;b(v,5+i*w,89-h,w*.96,h,tag(i));});});
  diagram('matrix','Skapa en jämförelsematris','Skriv kriterium | alternativ A | alternativ B.','Tid | Kort | Lång\nKostnad | Låg | Hög',(d,b)=>{need(d,3);[['Kriterium','A','B'],...d].forEach((row,i)=>row.forEach((v,j)=>b(v,5+30*j,7+85*i/(d.length+1),29,78/(d.length+1),i===0?tag(j):{align:'l'})));});
  diagram('hub','Rita en begreppskarta kring ett huvudord','Första raden är huvudord. Övriga rader är underbegrepp.','Demokrati\nRösträtt\nFri debatt\nRättigheter',(d,b)=>{need(d,1);if(d.length<2)throw Error('Skriv ett huvudord och ett underbegrepp.');b(d[0][0],36,40,28,20,tag(0));d.slice(1).forEach(([v],i)=>{const t=2*Math.PI*i/(d.length-1);b(v,39+34*Math.cos(t),44+34*Math.sin(t),22,12,tag(i+1));});});
  diagram('progress-goal','Visa utfall mot mål med separata mätare','Skriv namn | utfall | mål.','A | 35 | 50\nB | 60 | 75',(d,b)=>{need(d,3);const vs=nums(d,1),ms=nums(d,2);if(ms.some(n=>n<=0)||vs.some(n=>n<0))throw Error('Ange positiva mål och icke-negativa utfall.');d.forEach((r,i)=>{const y=8+84*i/d.length,h=72/d.length;b(r[0],3,y,20,h);b('',25,y,49,h,{fill:'#527076'});const v=Math.min(1,vs[i]/ms[i]);if(v)b('',25,y,49*v,h,tag(i));b(vs[i]+' / '+ms[i],76,y,21,h);});});
  diagram('deviation','Visa avvikelser kring en nollinje','Skriv namn | positivt eller negativt värde.','A | -4\nB | 7',(d,b)=>{need(d,2);const v=nums(d,1),max=Math.max(1,...v.map(Math.abs));b('',52,7,.5,86,tag(0));d.forEach(([name],i)=>{const y=10+80*i/d.length,h=65/d.length,w=32*Math.abs(v[i])/max;b(name,2,y,17,h);if(w)b(v[i],v[i]<0?52-w:52.5,y,w,h,tag(v[i]<0?5:0));else b('0',53,y,7,h);});});
  diagram('gantt','Rita tidsplan från start och längd','Skriv aktivitet | startperiod | antal perioder.','Planera | 1 | 2\nTesta | 3 | 4',(d,b)=>{need(d,3);const st=nums(d,1),len=nums(d,2);if(st.some(n=>n<1)||len.some(n=>n<=0))throw Error('Start och längd måste vara positiva.');const end=Math.max(...st.map((s,i)=>s-1+len[i]));d.forEach(([name],i)=>{const h=Math.min(14,75/d.length),y=8+(i+.5)*84/d.length-h/2;b(name,4,y,25,h,{align:'l'});b(st[i]+'–'+(st[i]+len[i]-1),30+64*(st[i]-1)/end,y,64*len[i]/end,h,tag(i));});});
  diagram('heat','Bygg färggraderad värdetabell','Skriv etikett | värde.','Start | 12\nMitten | 30\nSlut | 51',(d,b)=>{need(d,2);const vs=nums(d,1),lo=Math.min(...vs),span=Math.max(...vs)-lo;d.forEach(([v],i)=>{const k=(vs[i]-lo)/(span||1),shade=Math.round(112-66*k),fill='#1c'+shade.toString(16).padStart(2,'0')+'60',h=84/d.length;b(v,9,8+i*h,48,h*.94,{align:'l'});b(vs[i],58,8+i*h,33,h*.94,{fill});});});
  diagram('stack-share','Dela en helhet i proportionella segment','Skriv kategori | antal.','A | 12\nB | 8',(d,b)=>{need(d,2);const v=nums(d,1),sum=v.reduce((s,n)=>s+n,0);if(!sum||v.some(n=>n<0))throw Error('Ange positiva antal med summa över noll.');let x=5;d.forEach(([name],i)=>{const w=90*v[i]/sum;if(w)b('',x,27,w,20,tag(i));x+=w;b(name+' · '+Math.round(100*v[i]/sum)+' %',7,51+40*i/d.length,86,39/d.length,{align:'l'});});});
  diagram('scoreboard','Skapa en rankad resultattavla','Skriv deltagare | poäng.','Lag Grön | 15\nLag Blå | 21',(d,b)=>{need(d,2);const ns=nums(d,1),rank=d.map(([v],i)=>[v,ns[i]]).sort((a,b)=>b[1]-a[1]);rank.forEach(([v,n],i)=>{const y=7+85*i/d.length,h=76/d.length;b(1+rank.findIndex(r=>r[1]===n),7,y,12,h,tag(0));b(v,22,y,46,h,{align:'l'});b(n,70,y,22,h,tag(1));});});
  diagram('before-after','Visa förändring från före till efter','Skriv etikett | före | efter.','Tid | 20 | 14\nAntal | 6 | 11',(d,b)=>{need(d,3);const a=nums(d,1),z=nums(d,2);d.forEach(([v],i)=>{const y=7+84*i/d.length,h=76/d.length;b(v,3,y,27,h);b(a[i]+' → '+z[i],31,y,35,h,tag(1));const delta=z[i]-a[i];b((delta>0?'+':'')+delta,69,y,26,h,tag(0));});});
  diagram('flashcards','Bygg dubbelsidiga begreppspar på en bild','Skriv begrepp | förklaring.',pairs,(d,b)=>{need(d,2);d.forEach(([v,def],i)=>{const y=7+85*i/d.length,h=77/d.length;b(v,6,y,30,h,tag(i));b(def,39,y,55,h,{align:'l'});});});
  diagram('quadrant','Placera punkter i ett fyrfält','Skriv namn | x (0–100) | y (0–100).','Åtgärd A | 15 | 70\nÅtgärd B | 80 | 30',(d,b)=>{need(d,3);const x=nums(d,1),y=nums(d,2);if([...x,...y].some(n=>n<0||n>100))throw Error('X och Y anges mellan 0 och 100.');b('',49,5,.5,90,tag(0));b('',5,49,90,.5,tag(0));d.forEach(([v],i)=>b(v,4+x[i]*.73,85-y[i]*.78,18,9,tag(i+1)));});
  diagram('risk','Bygg riskregister sorterat efter riskpoäng','Skriv risk | sannolikhet (1–5) | konsekvens (1–5).','Försening | 3 | 4\nAvbrott | 2 | 5',(d,b)=>{need(d,3);const p=nums(d,1),c=nums(d,2);if([...p,...c].some(n=>!Number.isInteger(n)||n<1||n>5))throw Error('Använd heltal mellan 1 och 5.');d.map(([v],i)=>[v,p[i],c[i],p[i]*c[i]]).sort((a,b)=>b[3]-a[3]).forEach(([v,p,c,n],i)=>{const y=7+85*i/d.length,h=75/d.length;b(v,5,y,48,h,{align:'l'});b(p+' × '+c,55,y,18,h);b(n,75,y,18,h,tag(n>=15?5:0));});});
  installSlides16(library,{selected,selectedText});
  installSlides17(library,{selected,selectedText});
  installSlides19(library,{selected,selectedText});
  return library;
})();

