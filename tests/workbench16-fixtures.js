async () => {
  function check(v,m){if(!v)throw Error(m);}
  const form=Edit.form,clip=Edit.writeClip,results=Productivity.results;
  let reports=0,output=[],copied=[],input='';
  Edit.form=(title,fields,apply)=>apply(...fields.map(([,f])=>f.value||input));
  Edit.writeClip=v=>copied.push(v);Productivity.results=(label,rows)=>{check(Array.isArray(rows),label);reports++;};
  const modules=[WriterProductivity,SheetProductivity,SlideProductivity];
  const entries=m=>m.entries.filter(e=>e.release===16);
  const shape='<h1>Kapitel: Test</h1><p>Fråga?</p><p>Begrepp – förklaring.</p><p>{{ord}} (Berg 2024). Figur 1</p><p>Figur 2</p><p><a href="mailto:k@example.se">Kontakt</a> <b>Begrepp</b> <i>term</i><sup>1</sup></p><h2>Del</h2><table><tr><th>Tal</th></tr><tr><td>1</td></tr><tr><td>2</td></tr><tr><td>3</td></tr><tr><td>4</td></tr><tr><td>5</td></tr></table>';
  const sequence=[1,2,3,4,5];
  try {
    for(const m of modules)check(entries(m).length===100,'Antal '+entries(m).length);
    for(const e of Workbench16.changes)check(e.fn(e.input)===e.expected,e.id);
    for(const e of Workbench16.series){
      const v=e.fn(sequence);check(v.length===sequence.length&&v.every(n=>n==null||Number.isFinite(n)),e.id);
    }
    for(const e of entries(WriterProductivity)){
      const id=e.id.slice(4),edit=Workbench16.changes.find(k=>k.id===id);
      ed.innerHTML=shape;
      if(edit){ed.firstChild.textContent=edit.input;Edit.pick(ed.firstChild);e.run(Edit.current());check(ed.firstChild.textContent===edit.expected,e.id);continue;}
      const target=e.group==='Talserier i tabell'?ed.querySelector('td'):ed.firstChild;
      Edit.pick(target);const old=ed.innerHTML;e.run(Edit.capture(target,Edit.liveRange()));
      if(e.group==='Talserier i tabell')check(ed.querySelectorAll('table').length===2&&ed.querySelectorAll('table')[1].rows[1].cells.length===2,e.id);
      if(['section-leads','section-extract','section-key','section-check','section-number','section-table','section-suboutline'].includes(id))check(ed.innerHTML!==old,e.id);
    }
    const C=SheetCalc;
    function sheetAPI(values){
      const s={path:'blad1',name:'Blad1',cells:{}},d={sheets:[s]};
      values.forEach((row,i)=>row.forEach((v,j)=>s.cells[C.address(i+1,j+1)]={value:v}));
      const end=C.address(values.length,values[0].length),api={start:()=>'A1',end:()=>end,sheet:()=>s,model:()=>d,bounds:()=>C.area('A1',end),updateCells:changes=>Object.assign(s.cells,changes)};
      return api;
    }
    for(const e of entries(SheetProductivity)){
      const id=e.id.slice(4),edit=Workbench16.changes.find(k=>k.id===id);
      const a=sheetAPI(edit?[[edit.input]]:e.group.startsWith('Datum')?[['2027-01-01']]:e.group.startsWith('Talserie')?sequence.map(v=>[v]):[[1,2],[3,4]]);
      e.run(a);
      if(edit)check(a.sheet().cells.A1.value===edit.expected,e.id);
      if(e.group.startsWith('Datum'))check(a.sheet().cells.B1.value!=null,e.id);
      if(e.group.startsWith('Talserie'))check(a.sheet().cells.B5.value!=null,e.id);
    }
    const runSheet=(id,a)=>entries(SheetProductivity).find(e=>e.id==='v16-'+id).run(a);
    let a=sheetAPI([['2027-01-01']]);runSheet('date-week-key',a);check(a.sheet().cells.B1.value==='2026-W53','ISO year');
    a=sheetAPI([[0]]);a.model().date1904=true;runSheet('date-month-open',a);check(a.sheet().cells.B1.value==='1904-01-01','1904');
    a=sheetAPI([[1],[2]]);a.sheet().cells.B2={value:10};let failed=false;
    try{runSheet('running-sum',a);}catch{failed=true;}
    check(failed&&!a.sheet().cells.B1&&a.sheet().cells.B2.value===10,'Occupied destination must be atomic');
    for(const e of entries(SlideProductivity)){
      const id=e.id.slice(4),edit=Workbench16.changes.find(k=>k.id===id);
      const o={...PapyraDeck.box(2,edit?edit.input:'Rubrik: term – ord?\n---\nManus',5,5,22,15),description:'Beskrivning'};
      const slide={path:'one',objects:[o,PapyraDeck.box(3,'Kort text',60,35,20,12)],notes:'Några ord.',bg:'#ffffff'};
      const all=[slide,{...slide,path:'two',notes:'',hidden:false}],deck={slides:all,cx:12192000,cy:6858000};
      output=[];input='Testkälla';
      const a={slide:()=>slide,item:()=>o,deck:()=>deck,index:()=>0,title:s=>s.objects[0].text,nextId:()=>6,
        patch:v=>Object.assign(o,v),change:v=>Object.assign(slide,v),select:()=>{},reorder:(s,p)=>{check(s.includes(p),e.id);deck.slides=s;},
        append:os=>output.push(...os),graphicSlide:os=>output.push(...os),insertSlides:ps=>output.push(...ps)};
      e.run(a);
      if(edit)check(o.text===edit.expected,e.id);
      if(e.group==='Figurer från egna data'){check(output.length>1,e.id);check(output.every(o=>o.w>0&&o.h>0&&Number.isFinite(o.x+o.y)),e.id);}
    }
    check(reports>=80,'Reports');check(copied.length>=3,'Clipboard workflows');
  } finally {Edit.form=form;Edit.writeClip=clip;Productivity.results=results;}
}

