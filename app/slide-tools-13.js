'use strict';
const SlideTools13=(()=>{
  const entries=[],clips={};
  let group;
  function add(id,label,run){entries.push({id,label,group,run});}
  function object(a){const o=a.item();if(!o)throw Error('Klicka på ett objekt på presentationsbilden först.');return o;}
  const polygon=(...points)=>'polygon('+points.map(p=>p.split(',').map(v=>v+'%').join(' ')).join(',')+')';
  const regular=(n,inner=0)=>Array.from({length:inner?n*2:n},(_,i)=>{
    const count=inner?n*2:n,t=i*2*Math.PI/count-Math.PI/2,r=inner&&i%2?inner:50;
    return (50+r*Math.cos(t)).toFixed(2)+','+(50+r*Math.sin(t)).toFixed(2);
  });
  group='Infoga figurer';
  function shape(type,label,points){
    clips[type]=polygon(...points);
    add('shape-'+type,label,a=>{
      const id=a.nextId(a.slide()),o=PapyraDeck.box(id,'',32,29,32,35,20);
      Object.assign(o,{geom:type,name:label,fill:'#19877d',align:'ctr'});
      a.append([o]);
    });
  }
  shape('triangle','Likbent triangel',['50,0','100,100','0,100']);
  shape('rtTriangle','Rätvinklig triangel',['0,0','100,100','0,100']);
  shape('diamond','Romb',['50,0','100,50','50,100','0,50']);
  shape('trapezoid','Trapets',['20,0','80,0','100,100','0,100']);
  shape('parallelogram','Parallellogram',['22,0','100,0','78,100','0,100']);
  shape('hexagon','Sexhörning',['25,0','75,0','100,50','75,100','25,100','0,50']);
  shape('pentagon','Femhörning',regular(5));
  shape('heptagon','Sjuhörning',regular(7));
  shape('octagon','Åttahörning',['30,0','70,0','100,30','100,70','70,100','30,100','0,70','0,30']);
  shape('star5','Femuddig stjärna',regular(5,21));
  shape('star6','Sexuddig stjärna',regular(6,28));
  shape('plus','Plustecken',['34,0','66,0','66,34','100,34','100,66','66,66','66,100','34,100','34,66','0,66','0,34','34,34']);
  shape('chevron','Sparre',['0,0','66,0','100,50','66,100','0,100','34,50']);
  shape('rightArrow','Högerpil',['0,25','63,25','63,0','100,50','63,100','63,75','0,75']);
  shape('leftRightArrow','Dubbelriktad pil',['0,50','25,0','25,28','75,28','75,0','100,50','75,100','75,72','25,72','25,100']);
  shape('downArrow','Nedåtpil',['25,0','75,0','75,63','100,63','50,100','0,63','25,63']);
  shape('homePlate','Femkantig märklapp',['0,0','65,0','100,50','65,100','0,100']);
  shape('flowChartPreparation','Flödesschema för förberedelse',['15,0','85,0','100,50','85,100','15,100','0,50']);
  shape('flowChartManualInput','Flödesschema för manuell inmatning',['0,22','100,0','100,100','0,100']);
  shape('flowChartOffpageConnector','Flödesschema med sidhänvisning',['0,0','100,0','100,72','50,100','0,72']);
  group='Redigerbara diagram';
  const palette=['#dceee9','#e8e2f3','#f8e7d2','#dce9f6','#f5e0e5','#e1edd1'];
  function diagram(id,label,defaults,layout,min=2,max=6){
    add(id,label,a=>{const f=Edit.textbox(defaults.join('\n'),true);
      Edit.form(label,[['Etiketter, en per rad',f]],v=>{
        const names=v.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
        if(names.length<min||names.length>max)throw Error('Ange '+min+'–'+max+' rader.');
        const first=a.nextId(a.slide());
        const boxes=layout(names).map(([text,x,y,w,h,geom='rect'],i)=>{
          const o=PapyraDeck.box(first+i,text,x,y,w,h,Math.min(19,Math.max(10,h*1.1)));
          return {...o,geom,name:label+' '+(i+1),align:'ctr',fill:palette[i%palette.length],color:'#192c37',bold:true};
        });
        a.append(boxes);
      },'Infoga diagram','Varje del blir ett eget redigerbart objekt.');
    });
  }
  diagram('cycle','Cykeldiagram',['Planera','Genomför','Utvärdera','Förbättra'],n=>n.map((s,i)=>{const r=2*Math.PI*i/n.length-Math.PI/2;return [s,39+28*Math.cos(r),43+28*Math.sin(r),22,14,'ellipse'];}),3);
  diagram('pyramid','Nivåpyramid',['Vision','Mål','Insatser'],n=>n.map((s,i)=>{const w=25+60*(i+1)/n.length;return [s,(100-w)/2,12+i*76/n.length,w,72/n.length,'trapezoid'];}));
  diagram('funnel','Urvalstratt',['Alla förslag','Granskade','Valda'],n=>n.map((s,i)=>{const w=82-i*55/n.length;return [s,(100-w)/2,10+i*78/n.length,w,72/n.length];}));
  diagram('staircase','Utvecklingstrappa',['Start','Övning','Självständig'],n=>n.map((s,i)=>[s,5+i*90/n.length,66-i*48/(n.length-1),88/n.length,20]));
  diagram('org','Organisationsschema',['Samordnare','Grupp A','Grupp B'],n=>[[n[0],34,12,32,18],...n.slice(1).map((s,i)=>[s,5+i*90/(n.length-1),58,85/(n.length-1),19])],3);
  diagram('venn','Venn-diagram med gemensamt område',['Grupp A','Gemensamt','Grupp B'],n=>[[n[0],6,22,45,51,'ellipse'],[n[2],49,22,45,51,'ellipse'],[n[1],36,37,28,19,'ellipse']],3,3);
  diagram('matrix','Prioriteringsmatris',['Gör nu','Planera','Delegera','Avstå'],n=>n.map((s,i)=>[s,8+i%2*43,10+Math.floor(i/2)*39,41,36]),4,4);
  diagram('swimlane','Simbanor för ansvar',['Planering','Produktion','Granskning'],n=>n.flatMap((s,i)=>[[s,4,10+i*78/n.length,25,72/n.length],['Aktivitet',30,10+i*78/n.length,65,72/n.length]]));
  diagram('hub','Nav med satelliter',['Huvudidé','Exempel A','Exempel B','Exempel C'],n=>[[n[0],37,40,26,17,'ellipse'],...n.slice(1).map((s,i)=>{const t=i*2*Math.PI/(n.length-1)-Math.PI/2;return [s,39+33*Math.cos(t),42+32*Math.sin(t),22,15];})],3);
  diagram('balance','Argumentvåg',['Argument för','Frågan','Argument emot'],n=>[[n[0],5,25,29,22],[n[2],66,25,29,22],['',12,51,76,2],[n[1],34,54,32,25,'triangle']],3,3);
  diagram('chevrons','Process med sammanhängande pilar',['Underlag','Bearbetning','Resultat'],n=>n.map((s,i)=>[s,5+i*89/n.length,35,94/n.length,26,'chevron']));
  diagram('fishbone','Fiskbensdiagram',['Resultat','Miljö','Metod','Material','Människa'],n=>[['',7,48,67,2],[n[0],72,39,25,19,'rightArrow'],...n.slice(1).map((s,i)=>[s,6+Math.floor(i/2)*32,i%2?55:24,30,17,'parallelogram'])],3,5);
  group='Placera och måttsätt objekt';
  function patch(id,label,fn){add(id,label,a=>{const o=object(a),values=fn(o,a);a.patch(values,{pos:true});});}
  for(const [id,label,fn] of [
    ['left','Fäst vid vänster bildkant',o=>({x:0})],['right','Fäst vid höger bildkant',o=>({x:100-o.w})],
    ['top','Fäst vid övre bildkant',o=>({y:0})],['bottom','Fäst vid nedre bildkant',o=>({y:100-o.h})],
    ['centerx','Centrera objekt vågrätt',o=>({x:(100-o.w)/2})],['centery','Centrera objekt lodrätt',o=>({y:(100-o.h)/2})],
    ['stretchx','Sträck till bildens bredd',o=>({x:0,w:100})],['stretchy','Sträck till bildens höjd',o=>({y:0,h:100})],
    ['square','Gör objektet kvadratiskt',(o,a)=>({w:o.h*a.deck().cy/a.deck().cx})],
    ['gold','Ge objektet gyllene snittets proportion',(o,a)=>({h:o.w*a.deck().cx/a.deck().cy/1.618034})],
    ['snap','Fäst objektet vid femprocentsrutnät',o=>({x:5*Math.round(o.x/5),y:5*Math.round(o.y/5)})],
    ['contain','Flytta och förminska objektet inom bildytan',o=>{const scale=Math.min(1,100/o.w,100/o.h),w=o.w*scale,h=o.h*scale;return {w,h,x:Math.min(100-w,Math.max(0,o.x)),y:Math.min(100-h,Math.max(0,o.y))};}]
  ])patch(id,label,fn);
  function coords(id,label,properties){
    add(id,label,a=>{const o=object(a),fields=properties.map(([k,l])=>{const input=Edit.textbox(String(+o[k].toFixed(2)));input.type='number';input.step='any';input.min=['w','h'].includes(k)?'0.1':'-200';input.max='300';input.required=true;return [l,input];});
      Edit.form(label,fields,(...values)=>a.patch(Object.fromEntries(properties.map(([k],i)=>[k,Number(values[i])])),{pos:true}));
    });
  }
  coords('position','Ange objektets exakta position',[['x','Från vänster, %'],['y','Från toppen, %']]);
  coords('size','Ange objektets exakta bredd och höjd',[['w','Bredd, %'],['h','Höjd, %']]);
  add('scale','Skala objekt med bibehållna proportioner',a=>{const o=object(a),q=Edit.textbox('125');q.type='number';q.min='1';q.max='500';q.required=true;Edit.form('Skala objekt',[['Procent av nuvarande storlek',q]],v=>a.patch({w:o.w*Number(v)/100,h:o.h*Number(v)/100},{pos:true}));});
  add('rotate','Rotera objekt till valfri vinkel',a=>{const o=object(a),q=Edit.textbox(String(o.rotation||0));q.type='number';q.min='-360';q.max='360';q.required=true;Edit.form('Rotera objekt',[['Vinkel i grader',q]],v=>a.patch({rotation:+v},{transform:true}));});
  for(const [k,label] of [['flipH','Spegelvänd objekt vågrätt'],['flipV','Spegelvänd objekt lodrätt']])
    add(k,label,a=>{const o=object(a);a.patch({[k]:!o[k]},{transform:true});});
  group='Ordna flera objekt';
  function arrange(id,label,fn){
    add(id,label,a=>{const s=a.slide();if(s.objects.length<2)throw Error('Lägg till minst två objekt på bilden.');const positions=fn(s.objects,a);
      a.change({...s,objects:s.objects.map((o,i)=>({...o,...positions[i],change:{...o.change,pos:true}}))});
    });
  }
  arrange('distribute-x','Fördela alla objekt med jämna vågräta mellanrum',os=>{const order=[...os].sort((a,b)=>a.x-b.x),left=order[0].x,width=Math.max(...os.map(o=>o.x+o.w))-left,gap=(width-os.reduce((s,o)=>s+o.w,0))/(os.length-1);let pos=left;const m=new Map();for(const o of order){m.set(o,{x:pos});pos+=o.w+gap;}return os.map(o=>m.get(o));});
  arrange('distribute-y','Fördela alla objekt med jämna lodräta mellanrum',os=>{const order=[...os].sort((a,b)=>a.y-b.y),top=order[0].y,height=Math.max(...os.map(o=>o.y+o.h))-top,gap=(height-os.reduce((s,o)=>s+o.h,0))/(os.length-1);let pos=top;const m=new Map();for(const o of order){m.set(o,{y:pos});pos+=o.h+gap;}return os.map(o=>m.get(o));});
  arrange('align-left','Justera alla objekt till gemensam vänsterkant',os=>os.map(()=>({x:Math.min(...os.map(o=>o.x))})));
  arrange('align-base','Justera alla objekt till gemensam nederkant',os=>{const b=Math.max(...os.map(o=>o.y+o.h));return os.map(o=>({y:b-o.h}));});
  arrange('widths','Ge alla objekt det valda objektets bredd',(os,a)=>{const w=object(a).w;return os.map(()=>({w}));});
  arrange('heights','Ge alla objekt det valda objektets höjd',(os,a)=>{const h=object(a).h;return os.map(()=>({h}));});
  arrange('grid','Ordna alla objekt i ett rutnät',os=>{const cols=Math.ceil(Math.sqrt(os.length)),rows=Math.ceil(os.length/cols);return os.map((o,i)=>({x:4+92*(i%cols)/cols,y:4+92*Math.floor(i/cols)/rows,w:88/cols,h:88/rows}));});
  arrange('row','Ordna alla objekt i ett horisontellt band',os=>os.map((o,i)=>({x:3+i*94/os.length,y:32,w:90/os.length,h:36})));
  arrange('column','Ordna alla objekt i en lodrät stapel',os=>os.map((o,i)=>({x:20,y:3+i*94/os.length,w:60,h:90/os.length})));
  arrange('mirror-layout','Spegla hela bildens objektplacering',os=>os.map(o=>({x:100-o.x-o.w})));
  for(const [id,label,target] of [['front','Lägg objekt längst fram',(i,n)=>n-1],['back','Lägg objekt längst bak',()=>0],['forward','Flytta ett lager framåt',(i,n)=>Math.min(n-1,i+1)],['backward','Flytta ett lager bakåt',i=>Math.max(0,i-1)]]) {
    add(id,label,a=>{const o=object(a),s=a.slide(),os=s.objects.slice(),i=os.indexOf(o);os.splice(i,1);os.splice(target(i,s.objects.length),0,o);a.change({...s,objects:os,orderChanged:true});});
  }
  group='Arbeta med presentationsbilder';
  add('move-to','Flytta bilden till angivet nummer',a=>{const f=Edit.textbox(String(a.index()+1));f.type='number';f.min='1';f.max=a.deck().slides.length;f.required=true;
    Edit.form('Flytta bilden',[['Nytt bildnummer',f]],n=>{const v=a.deck().slides.slice(),[sl]=v.splice(a.index(),1);v.splice(+n-1,0,sl);a.reorder(v,sl);});});
  add('sort-slides','Sortera bilder alfabetiskt efter rubrik',a=>a.reorder([...a.deck().slides].sort((x,y)=>a.title(x).localeCompare(a.title(y),'sv')),a.slide()));
  add('reverse-slides','Vänd hela bildordningen',a=>a.reorder([...a.deck().slides].reverse(),a.slide()));
  add('hide','Dölj eller visa bild i bildspelet',a=>{const s=a.slide();a.change({...s,hidden:!s.hidden,hiddenChanged:true});});
  add('summary','Skapa en sammanfattningsbild av rubrikerna',a=>{const d=a.deck(),titles=d.slides.map(a.title);a.insertSlides([{title:'Sammanfattning',text:titles.join('\n')}]);});
  add('outline-import','Skapa bilder från en indragen textdisposition',a=>{const f=Edit.textbox('Introduktion\n  Syfte\nFördjupning\n  Exempel',true);
    Edit.form('Importera textdisposition',[['Rubrik utan indrag, innehåll med indrag',f]],text=>{const v=[];for(const line of text.split(/\r?\n/)){if(!line.trim())continue;if(/^\s/.test(line)&&v.length)v.at(-1).lines.push(line.trim());else v.push({title:line.trim(),lines:[]});}if(!v.length)throw Error('Ange minst en rubrik.');a.insertSlides(v.map(s=>({title:s.title,text:s.lines.join('\n')})));},'Skapa bilder');});
  add('split-bullets','Skapa en bild per textrad i valt objekt',a=>{const o=object(a),rows=(o.text||'').split('\n').map(s=>s.trim()).filter(Boolean);if(rows.length<2)throw Error('Välj en textruta med minst två textrader.');a.insertSlides(rows.map(s=>({title:s,text:''})));});
  add('notes-to-slide','Skapa en bild av talaranteckningarna',a=>{const sl=a.slide();if(!sl.notes.trim())throw Error('Bilden saknar talaranteckningar.');a.insertSlides([{title:a.title(sl),text:sl.notes}]);});
  add('text-to-notes','Lägg vald objekttext i talaranteckningarna',a=>{const sl=a.slide(),text=object(a).text;if(!text)throw Error('Välj en textruta med innehåll.');a.change({...sl,notes:[sl.notes,text].filter(Boolean).join('\n'),notesChanged:true});});
  add('footer','Infoga samma sidfot på samtliga bilder',a=>{const q=Edit.textbox(doc.name);q.required=true;Edit.form('Sidfot på alla bilder',[['Sidfotstext',q]],v=>a.across(sl=>({...sl,objects:[...sl.objects,{...PapyraDeck.box(a.nextId(sl),v,4,92,80,6,12),name:'Sidfot'}]})));});
  add('numbering','Infoga synliga bildnummer på samtliga bilder',a=>a.across((sl,i)=>{const prior=sl.objects.find(o=>['Zagros Office-bildnummer','Papyra-bildnummer'].includes(o.name));const num=String(i+1);
    return {...sl,objects:prior?sl.objects.map(o=>o===prior?{...o,text:num,change:{...o.change,text:true}}:o):[...sl.objects,{...PapyraDeck.box(a.nextId(sl),num,89,92,8,6,12),name:'Zagros Office-bildnummer',align:'r'}]};}));
  add('replace-deck','Ersätt text i hela presentationen',a=>{const find=Edit.textbox(),sub=Edit.textbox();find.required=true;Edit.form('Ersätt i alla bilder',[['Sök efter',find],['Ersätt med',sub]],(s,t)=>a.across(sl=>({...sl,objects:sl.objects.map(o=>o.kind==='text'&&o.text.includes(s)?{...o,text:o.text.split(s).join(t),change:{...o.change,text:true}}:o)})));});
  group='Granska presentationen';
  const colors=s=>{if(!/^#[0-9a-f]{6}$/i.test(s))return null;const v=s.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
  function review(id,label,reason){
    add(id,label,a=>{section(label);const list=node('div',undefined,'library-list');body.append(list);let n=0;
      for(const [i,s] of a.deck().slides.entries()){const msg=reason(s,i,a);if(!msg)continue;n++;
        list.append(button('Bild '+(i+1)+' · '+a.title(s)+' — '+msg,()=>{dialog.close();a.select(i);}));}
      if(!n)list.append(node('p','Inga träffar.'));});
  }
  review('missing-title','Hitta bilder utan texttitel',s=>!s.objects.some(o=>o.kind==='text'&&o.text.trim())&&'Ingen texttitel');
  review('missing-notes','Hitta bilder utan talaranteckningar',s=>!s.notes.trim()&&'Anteckningar saknas');
  review('tiny-type','Hitta text under 16 punkter',s=>s.objects.some(o=>o.text&&o.size<16)&&'Liten text');
  review('contrast','Kontrollera kontrast i textobjekt',s=>s.objects.some(o=>{const x=colors(o.color),y=colors(o.fill||s.bg);return o.text&&x!=null&&y!=null&&(Math.max(x,y)+.05)/(Math.min(x,y)+.05)<(o.size>=18||o.bold&&o.size>=14?3:4.5);})&&'Låg färgkontrast');
  review('offcanvas','Hitta objekt utanför bildytan',s=>s.objects.some(o=>o.x<-.01||o.y<-.01||o.x+o.w>100.01||o.y+o.h>100.01)&&'Objekt utanför kanten');
  review('word-budget','Hitta bilder med över 60 ord',s=>s.objects.reduce((n,o)=>n+(o.text||'').split(/\s+/).filter(Boolean).length,0)>60&&'Över 60 ord');
  review('dupe-title','Hitta återkommande bildrubriker',(s,i,a)=>a.deck().slides.some((o,j)=>j<i&&a.title(o)===a.title(s))&&'Rubriken har redan använts');
  review('generic-pic','Granska bilder med filnamn som objektnamn',s=>s.objects.some(o=>o.kind==='image'&&/\.(jpe?g|png|gif|webp)$/i.test(o.name))&&'Bildnamnet är ett filnamn');
  review('hidden-list','Lista dolda bilder',s=>s.hidden&&'Dold i bildspelet');
  review('no-text-video','Lista bilder som innehåller video',s=>s.objects.some(o=>o.kind==='video')&&'Inbäddad video');
  review('empty-boxes','Hitta osynliga tomma textrutor',s=>s.objects.some(o=>o.kind==='text'&&!o.text.trim()&&!o.fill)&&'Tom textruta');
  review('mixed-fonts','Hitta bilder med fler än två typsnitt',s=>new Set(s.objects.filter(o=>o.text).map(o=>o.font||'Aptos')).size>2&&'Blandade typsnitt');
  group='Manus och filutbyte';
  const download=(ext,type,text)=>Fieldwork.download(new Blob([text],{type}),cleanName(doc.name)+ext);
  add('markdown','Exportera bildmanus i Markdown',a=>download('.md','text/markdown',a.deck().slides.map(s=>'## '+a.title(s)+'\n\n'+s.objects.filter(o=>o.text&&o.text!==a.title(s)).map(o=>o.text).join('\n\n')+(s.notes?'\n\n> '+s.notes.replaceAll('\n','\n> '):'')).join('\n\n---\n\n')));
  add('notes-csv','Exportera talaranteckningar till CSV',a=>{const q=s=>'"'+String(s).replace(/^([=+@\-\t\r])/,"'$1").replaceAll('"','""')+'"';download('-anteckningar.csv','text/csv;charset=utf-8','\uFEFF'+[['Bild','Rubrik','Anteckningar'],...a.deck().slides.map((s,i)=>[i+1,a.title(s),s.notes])].map(r=>r.map(q).join(';')).join('\r\n'));});
  add('outline-opml','Exportera presentationens disposition som OPML',a=>{const d=document.implementation.createDocument(null,'opml'),head=d.createElement('head'),t=d.createElement('title'),b=d.createElement('body');d.documentElement.setAttribute('version','2.0');t.textContent=doc.name;head.append(t);d.documentElement.append(head,b);
    for(const sl of a.deck().slides){const s=d.createElement('outline');s.setAttribute('text',a.title(sl));b.append(s);for(const o of sl.objects.filter(o=>o.text&&o.text!==a.title(sl))){const e=d.createElement('outline');e.setAttribute('text',o.text);s.append(e);}}download('.opml','application/xml',new XMLSerializer().serializeToString(d));});
  add('inventory','Exportera objektförteckning med placeringar',a=>download('-objekt.json','application/json',JSON.stringify(a.deck().slides.flatMap((s,i)=>s.objects.map(o=>({bild:i+1,namn:o.name,typ:o.kind,x:o.x,y:o.y,bredd:o.w,höjd:o.h}))),null,2)));
  add('copy-notes','Kopiera hela talarmanuset till urklipp',a=>Edit.writeClip(a.deck().slides.map((s,i)=>(i+1)+'. '+a.title(s)+'\n'+s.notes).join('\n\n')));
  add('copy-text','Kopiera alla textobjekt på vald bild',a=>Edit.writeClip(a.slide().objects.map(o=>o.text).filter(Boolean).join('\n')));
group='Bildspel och tillgänglighet';
  add('alt','Redigera ett objekts alternativtext',a=>{const o=object(a),q=Edit.textbox(o.description||'',true);Edit.form('Alternativtext',[['Beskriv objektets innehåll eller syfte',q]],v=>a.patch({description:v},{description:true}));});
  add('loop','Spela bildspelet i en slinga',a=>a.show({loop:true}));
  add('timed','Visa bilder automatiskt med valt tidsintervall',a=>{const q=Edit.textbox('10');q.type='number';q.min='1';q.max='3600';q.required=true;Edit.form('Automatiskt bildspel',[['Sekunder per bild',q]],v=>a.show({seconds:+v}),'Starta');});
  add('curtain','Starta bildspel med mörkläggningsknapp',a=>a.show({curtain:true}));
  add('speaker','Öva med talaranteckningar på skärmen',a=>a.show({speaker:true}));
  add('jump','Starta bildspel med direktval av bildnummer',a=>a.show({jump:true}));

  function open(a){ToolLibrary.open('Presentationsverktyg',entries,e=>e.run(a));}
  return {entries,clips,open};
})();

