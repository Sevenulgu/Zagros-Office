async () => {
  const assert=(value,message)=>{if(!value)throw Error(message);};
  const pairs=[
    ['Årets pris','arets-pris'],['Mitt fält','mitt_fält'],['sista namn','sistaNamn'],['första_namn','Första namn'],
    ['Lina Berg','Berg, Lina'],['Berg, Lina','Lina Berg'],['Lina Berg','L. B.'],['070-123 45 67','+46701234567'],
    ['+46 70 123 45 67','0701234567'],['75310 Uppsala','753 10 Uppsala'],['2027-02-03','03/02/2027'],
    ['3/2/2027','2027-02-03'],['3:15 PM','15:15'],['1:05','1 h 5 min'],['mailto:a@b.se','a@b.se'],
    ['![Karta](bild.png)','Karta'],['Kapitel [1]','Kapitel'],['a@b.se','[e-post]'],['070-123 45 67','[mobilnummer]'],
    ['900101-1234','[personnummer]'],['&lt;hej&gt;','<hej>'],['a b','a%20b'],['a%20b','a b'],['a\u200bb','ab']
  ];
  const hits=['{{namn}}','TODO: Ring','Beslut: Klart','Ansvarig: Eva','Deadline: fredag','☐ Ordna rum','✓ Klart',
    'demo@example.se','070-123 45 67','900101-1234','PROJ-16','10.1234/test','0000-0002-1825-0097','1.2.3',
    'rapport.docx','50 EUR','Q2 2027','VT27','10–20','#abc123'];
  assert(pairs.length===Productivity.transforms.length,'Transform count');
  Productivity.transforms.forEach((e,i)=>assert(e.fn(pairs[i][0])===pairs[i][1],e.id));
  Productivity.finders.forEach((e,i)=>assert([...hits[i].matchAll(e.pattern)].length===1,e.id));
  const form=Edit.form,report=Productivity.results,show=TextLab14.show;
  let supplied,reported=0;
  Edit.form=(title,fields,apply)=>apply(...fields.map(([name,input],i)=>i===0&&supplied!==undefined?supplied:input.value));
  TextLab14.show=()=>{reported++;};
  Productivity.results=()=>{reported++;};
  try {
    const builderData={agenda:'09:00\nPlan | 10',weighted:'Mål | 1 | 5',chronology:'2027-01-01 | Start',
      rounds:'A\nB\nC',roster:'A\nB',alternating:'Lina\nAli\nHej',marking:'Frågan | 3',venn:'a,b\nb,c',
      rotations:'Ett\nTvå','yes-no':'Ja\nNej',alphabet:'Hund\nKatt',fishbone:'Arbete | Tid'};
    for(const entry of WriterProductivity.entries.filter(e=>!e.release)) {
      ed.innerHTML='<p></p>';ed.firstChild.textContent=hits.join('\n');let c;
      if(entry.group==='Bearbeta markering'){
        const i=Productivity.transforms.findIndex(e=>e.id===entry.id);ed.firstChild.textContent=pairs[i][0];Edit.pick(ed.firstChild);c=Edit.current();
        entry.run(c);assert(ed.innerText===pairs[i][1],'Writer '+entry.id);continue;
      }
      if(entry.group==='Omforma tabell'){
        ed.innerHTML='<table><tr><th>Nyckel</th><th>Värde</th></tr><tr><td>A</td><td>3</td></tr><tr><td>A</td><td>5</td></tr></table>';
        const cell=ed.querySelector('td');Edit.pick(cell);c=Edit.capture(cell,Edit.liveRange());entry.run(c);assert(ed.querySelectorAll('table').length===2,entry.id);continue;
      }
      Edit.pick(ed.firstChild);c=Edit.current();supplied=builderData[entry.id]||'Energi | Arbete\nKraft | Rörelse';
      entry.run(c);
      if(entry.group==='Bygg av egna rader')assert(ed.children.length>1,entry.id);
    }
    const gridExamples={ 'dash-empty':'—',yn:'ja','currency-numeric':'35 kr','percent-numeric':'20 %','duration-numeric':'1:30',
      accounting:'(25)','leading-zero':'0017','zero-empty':0 };
    for(const entry of SheetProductivity.entries.filter(e=>!e.release)){
      const ti=Productivity.transforms.findIndex(e=>e.id===entry.id);
      const cells={A1:{value:10},A4:{value:40},B2:{formula:'A1+1',edited:true},B3:{value:gridExamples[entry.id]??(ti<0?'Text':pairs[ti][0])},C3:{value:2}};
      const s={path:'blad',name:'Blad',cells},book={sheets:[s]},patches={};
      const a={sheet:()=>s,model:()=>book,start:()=>'A1',end:()=>'C4',bounds:()=>SheetCalc.area('A1','C4'),updateCells:p=>Object.assign(patches,p)};
      supplied=undefined;entry.run(a);assert(!patches.B2,'Formula overwritten '+entry.id);
      if(ti>=0)assert(patches.B3.value===pairs[ti][1],entry.id);
      if(entry.group==='Fyll och strukturera')assert(Object.keys(patches).length,entry.id);
    }
    const slideText={ 'qa-pages':'Fråga | Svar', 'one-line-page':'Start\nSlut' };
    for(const entry of SlideProductivity.entries.filter(e=>!e.release)){
      supplied=undefined;
      const ti=Productivity.transforms.findIndex(e=>e.id===entry.id);
      const o=PapyraDeck.box(2,ti>=0?pairs[ti][0]:slideText[entry.id]||'Belopp 12 kr',5,5,40,20);
      const s={objects:[o,PapyraDeck.box(3,'Nästa',20,30,30,20),{id:'4',kind:'image',name:'Karta',x:2,y:5,w:25,h:12}],notes:'# Del ett\nSammanfatta.',bg:'#ffffff'};
      const d={slides:[{...s,notes:'Först'},s]},created=[];
      const a={slide:()=>s,deck:()=>d,item:()=>o,index:()=>1,title:sl=>sl.objects[0].text,nextId:()=>5,
        patch:v=>Object.assign(o,v),change:v=>Object.assign(s,v),insertSlides:pages=>created.push(...pages),graphicSlide:os=>created.push(...os),append:os=>created.push(...os),select:()=>{},reorder:()=>{}};
      entry.run(a);
      if(ti>=0)assert(o.text===pairs[ti][1],entry.id);
      if(entry.group==='Bygg redigerbar grafik'){
        assert(created.length>0&&new Set(created.map(o=>o.id)).size===created.length,entry.id);
        assert(created.every(o=>[o.x,o.y,o.w,o.h].every(Number.isFinite)&&o.w>0&&o.h>0),entry.id);
      }
    }
    assert(reported>0,'Reports');
  } finally {Edit.form=form;Productivity.results=report;TextLab14.show=show;}
}

