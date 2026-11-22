'use strict';
function installSlides17(library,{selectedText}){
  const U=PlanningUI17,add=(id,label,group,fn)=>U.add(library,id,label,group,fn);
  U.register(library,a=>{const owner=a.slide();return {
    source:a.item()?.kind==='text'&&/[\t|]/.test(a.item().text)?a.item().text:'',
    action:'Skapa resultatbilder',commit:rows=>{if(a.slide()!==owner)throw Error('Öppna verktyget på rätt bild igen.');U.slideTables(a,$('dialogTitle').textContent,rows);}
  };});
  function geom(id,label,arrange){
    add(id,label,'Ordna bildens objekt',a=>{
      const s=a.slide(),objects=s.objects.filter(o=>o.kind==='text'&&o.text?.trim());
      if(objects.length<2||objects.length>12)throw Error('Använd en bild med 2–12 ifyllda textrutor.');
      const patches=arrange(objects,a),next=s.objects.map(o=>{
        const p=patches.get(o);return p?{...o,...p,change:{...o.change,pos:true}}:o;
      });
      a.change({...s,objects:next});
    });
  }
  const mapping=(os,fn)=>new Map(os.map((o,i)=>[o,fn(o,i)]));
  geom('orbit','Placera textrutor som en ring runt bildens mitt',os=>{
    const n=os.length,w=Math.min(29,110/n),h=Math.min(16,80/n);
    return mapping(os,(_,i)=>{const angle=i*2*Math.PI/n-Math.PI/2;return {x:50+34*Math.cos(angle)-w/2,y:50+32*Math.sin(angle)-h/2,w,h};});
  });
  geom('pyramid','Ordna textrutor i en pyramid med växande rader',os=>{
    let row=0,j=0;const levels=Math.ceil((Math.sqrt(1+8*os.length)-1)/2),height=80/levels;
    return mapping(os,(_,i)=>{const count=Math.min(row+1,os.length-(i-j)),w=88/(row+1),x=50-(count*w)/2+j*w,y=9+row*height;if(++j===count){row++;j=0;}return {x:x+1,y,w:w-2,h:height-2};});
  });
  geom('lead-sidebar','Lägg vald textruta i en sidospalt och övriga i läsordning',(os,a)=>{
    const first=selectedText(a);if(!os.includes(first))throw Error('Välj en ifylld textruta.');const rest=os.filter(o=>o!==first),h=86/rest.length;
    return new Map([[first,{x:5,y:7,w:32,h:86}],...rest.map((o,i)=>[o,{x:40,y:7+i*h,w:55,h:h-1}])]);
  });
  geom('stair','Lägg ut en stegtrappa av förskjutna textrutor',os=>{const n=os.length,h=85/n;return mapping(os,(_,i)=>({x:5+40*i/(n-1),y:7+h*i,w:49,h:h-1}));});
  geom('proportional-lines','Fördela lodrätt utrymme efter antal textrader',os=>{const weights=os.map(o=>1+Math.ceil(o.text.length/55)+o.text.split('\n').length-1),sum=weights.reduce((a,b)=>a+b);let top=6;return mapping(os,(_,i)=>{const h=88*weights[i]/sum,y=top;top+=h;return {x:6,y,w:88,h:h-1};});});
  geom('paired-lanes','Ordna textrutor parvis i jämförelserader',os=>{const h=86/Math.ceil(os.length/2);return mapping(os,(_,i)=>({x:5+46*(i%2),y:7+Math.floor(i/2)*h,w:44,h:h-2}));});
  function card(id,text,x,y,w,h,size=22,fill='',color='#163b41'){
    return {...PapyraDeck.box(id,text,x,y,w,h,size),fill,color,description:text};
  }
  function fromLines(id,label,fn){
    add(id,label,'Skapa bildserier av text',a=>{
      const lines=selectedText(a).text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
      if(lines.length<1||lines.length>30)throw Error('Använd 1–30 rader i den valda textrutan.');
      a.graphicSlides(fn(lines,a));
    });
  }
  function fields(line,count){const row=line.split('|').map(s=>s.trim());if(row.length!==count||row.some(s=>!s))throw Error('Använd '+count+' ifyllda fält med | emellan.');return row;}
  fromLines('reveal','Bygg en bildserie som avslöjar en punkt i taget',(lines,a)=>{
    if(lines.length>8)throw Error('Använd högst åtta punkter för stegvis visning.');
    return lines.map((_,i)=>[card(2,a.title(a.slide()),6,5,88,15,26),...lines.slice(0,i+1).map((s,j)=>card(3+j,s,7,23+j*(68/lines.length),86,66/lines.length,j===i?20:17,j===i?'#d4eee7':'#f0f4f4'))]);
  });
  fromLines('flip','Skapa vändkort med en frågebild och en svarsbild per par',lines=>lines.flatMap(line=>{
    const [q,answer]=fields(line,2);return [[card(2,q,8,25,84,45,32,'#dcefeb')],[card(2,q,8,8,84,21,22),card(3,answer,8,36,84,39,30,'#dcebef')]];
  }));
  fromLines('before-after','Gör en före- och eftervisning av ett textpar per rad',lines=>lines.flatMap(line=>{
    const [before,after]=fields(line,2);return [[card(2,'Före',6,8,88,15,22),card(3,before,6,29,88,50,28,'#f1ebe4')],[card(2,'Efter',6,8,88,15,22),card(3,before,6,29,41,50,20,'#f1ebe4'),card(4,after,51,29,43,50,26,'#dfede7')]];
  }));
  fromLines('debate','Gör ett debattunderlag med ståndpunkt, stöd och motfråga',lines=>lines.map(line=>{
    const [claim,support,question]=fields(line,3);return [card(2,claim,6,6,88,22,27),card(3,'Stöd\n'+support,6,33,42,54,22,'#dcefeb'),card(4,'Motfråga\n'+question,52,33,42,54,22,'#f3e9db')];
  }));
  fromLines('speaker-cards','Skapa talarkort med egna stödord och tidsram',lines=>lines.map((line,i)=>{
    const [speaker,cue,time]=fields(line,3);return [card(2,speaker,6,6,60,16,24),card(3,time,68,6,26,16,20,'#e4eef2'),card(4,cue,6,28,88,52,30,'#dcefeb'),card(5,'Talarkort '+(i+1),6,86,86,8,13)];
  }));
  fromLines('pair-vote','Skapa omröstningsbilder av fråga och två alternativ',lines=>lines.map(line=>{
    const [q,one,two]=fields(line,3);return [card(2,q,6,6,88,25,26),card(3,'A\n'+one,6,38,42,46,24,'#dcefeb'),card(4,'B\n'+two,52,38,42,46,24,'#e5eafa')];
  }));
  function review(id,label,fn){add(id,label,'Kontrollera visningen',a=>Productivity.results(label,a.deck().slides.flatMap((s,i)=>fn(s,i+1,a))));}
  const rect=o=>({left:o.x,top:o.y,right:o.x+o.w,bottom:o.y+o.h});
  const area=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
  review('overlap-text','Lista textrutor med överlappande oroterade ramar',(s,i)=>s.objects.flatMap((o,k)=>o.kind==='text'&&!o.rotation?s.objects.slice(k+1).filter(p=>p.kind==='text'&&!p.rotation&&area(rect(o),rect(p))>0).map(p=>[i,o.name,p.name]):[]));
  review('edge-crop','Visa hur stor andel av varje oroterat objekt som klipps bort',(s,i)=>s.objects.filter(o=>!o.rotation&&o.w>0&&o.h>0).flatMap(o=>{const lost=1-area(rect(o),{left:0,top:0,right:100,bottom:100})/(o.w*o.h);return lost>.001?[[i,o.name,Math.round(lost*100)+' %']]:[];}));
  review('layer-hidden','Hitta objekt helt täckta av en senare fylld rektangel',(s,i)=>s.objects.flatMap((o,k)=>{if(o.rotation||o.w<=0||o.h<=0)return [];const cover=s.objects.slice(k+1).find(p=>p.fill&&p.geom==='rect'&&!p.rotation&&area(rect(o),rect(p))>=o.w*o.h-.001);return cover?[[i,o.name,cover.name]]:[];}));
  review('blank-cues','Hitta regianvisningar inom hakparenteser i talarmanuset',(s,i)=>[...(s.notes||'').matchAll(/\[([^\]\n]+)\]/g)].map(m=>[i,m[1]]));
  review('speaker-changes','Visa vem som tar över efter varje talare i manuset',(s,i)=>{const lines=(s.notes||'').split('\n').map(t=>/^([^:\n]{1,35}):\s+\S/.exec(t)?.[1]).filter(Boolean);return lines.slice(1).flatMap((who,j)=>who!==lines[j]?[[i,lines[j],who]]:[]);});
  review('rehearsal-time','Summera uttryckliga pauser i bildmanus',(s,i)=>{const matches=[...(s.notes||'').matchAll(/\[paus\s+(\d+)\s*(s|min)\]/gi)];return matches.length?[[i,matches.length,matches.reduce((n,m)=>n+Number(m[1])*(m[2].toLowerCase()==='min'?60:1),0)+' s']]:[];});
  review('visible-order','Jämför lagerordningen med läsordningen uppifrån vänster',(s,i)=>{const boxes=s.objects.filter(o=>o.kind==='text'&&o.text),sorted=boxes.slice().sort((a,b)=>a.y-b.y||a.x-b.x);return boxes.flatMap((o,k)=>o!==sorted[k]?[[i,o.name,k+1,sorted.indexOf(o)+1]]:[]);});
  review('adjacent-repeat','Hitta bildtexter som följer med till nästa synliga bild',(s,i,a)=>{if(s.hidden)return [];const prior=a.deck().slides.slice(0,i-1).filter(p=>!p.hidden).at(-1);if(!prior)return [];const old=new Set(prior.objects.filter(o=>o.kind==='text').map(o=>o.text?.trim()));return s.objects.flatMap(o=>o.kind==='text'&&o.text?.trim()&&old.has(o.text.trim())?[[a.deck().slides.indexOf(prior)+1,i,o.text]]:[]);});
}
