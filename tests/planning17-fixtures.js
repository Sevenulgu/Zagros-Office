async () => {
  const check=(v,msg)=>{if(!v)throw Error(msg);};
  const choices=(s,label)=>[...s.querySelectorAll('button')].find(b=>b.textContent===label);
  const modules=[WriterProductivity,SheetProductivity,SlideProductivity];
  const entries=m=>m.entries.filter(e=>e.release===17);
  for(const m of modules)check(entries(m).length===100,'Antal nya verktyg');
  check(Planning17.entries.length===80,'Antal dataverktyg');
  function sheet(values){
    const C=SheetCalc,s={path:'test',name:'Test',cells:{}},book={sheets:[s]};
    values.forEach((row,i)=>row.forEach((v,j)=>{if(v!==null)s.cells[C.address(i+1,j+1)]={value:v};}));
    const end=C.address(values.length,values[0].length);
    return {start:()=>'A1',end:()=>end,sheet:()=>s,model:()=>book,bounds:()=>C.area('A1',end),updateCells:p=>Object.assign(s.cells,p)};
  }
  let pages=[],edited=0,report=0;
  const o=PapyraDeck.box(2,'Text 1',8,10,40,22),p=PapyraDeck.box(3,'Text 2',25,20,45,20);
  const slide={path:'one',objects:[o,p],notes:'Liv: Ja\nKim: Nej\n[paus 5 s]',bg:'#ffffff'};
  const slideAPI={slide:()=>slide,item:()=>o,deck:()=>({slides:[slide],cx:12192000,cy:6858000}),title:()=>'Exempel',
    graphicSlides:items=>{pages=items;},change:s=>{check(s.objects!==slide.objects,'Slide mutation');edited++;}};
  function editContext(){
    ed.innerHTML='<p><br></p>';Edit.pick(ed.firstChild,true);return Edit.capture(ed.firstChild,Edit.liveRange());
  }
  const rowSample={shift:[['Kvällspass',495,8.25]],'points-left':[['Exempel A',18,1]],'multi-buy':[['Pennor',2,72]],
    'split-bill':[['Lunch',33.33,1]],'gap':null,'seat-snake':[['Kim',1,1],['Liv',2,2],['Sam',3,2],['Alex',4,1]],
    'monthly-stock':[['Häften',90,55,35]],hamilton:[['A',3.64,4],['B',2.1,2],['C',1.26,1]]};
  for(const spec of Planning17.entries){
    check(spec.types.length===spec.fields.length,spec.id+' schema');
    const expected=Planning17.calculate(spec,spec.sample);
    if(rowSample[spec.id])check(JSON.stringify(expected.slice(1),(_,v)=>typeof v==='number'?+v.toFixed(7):v)===JSON.stringify(rowSample[spec.id]),spec.id+' calculation');
    for(const [i,m] of modules.entries()){
      const sa=sheet([[null]]);pages=[];
      const c=i===0?editContext():i===1?sa:slideAPI;
      entries(m).find(e=>e.id==='v17-'+spec.id).run(c);
      choices(body,'Visa exempel').click();
      check(body.querySelector('.planning-preview table')&&body.querySelector('button.primary')?.disabled===false,spec.id+' preview');
      body.querySelector('button.primary').click();
      check(!dialog.open,spec.id+' commit '+i+': '+body.innerText);
      if(i===0)check(ed.querySelector('table')?.rows.length===expected.length,spec.id+' writer output');
      if(i===1)check(sa.sheet().cells.A1.value===expected[0][0]&&sa.sheet().cells.B2.value===expected[1][1],spec.id+' sheet output');
      if(i===2)check(pages.length===Math.ceil((expected.length-1)/5)&&pages[0].every(o=>o.kind==='text'&&o.w>0&&o.h>0),spec.id+' slide output');
    }
  }
  const oldForm=Edit.form,oldResults=Productivity.results;
  try{
    Edit.form=(title,fields,apply)=>apply(...fields.map(([,f])=>f.value));
    Productivity.results=(label,rows)=>{check(Array.isArray(rows),label);report++;};
    const specific=m=>entries(m).filter(e=>!Planning17.entries.some(s=>'v17-'+s.id===e.id));
    for(const e of specific(WriterProductivity)){
      const c=editContext();e.run(c);if(e.group.startsWith('Bearbeta'))check(ed.children.length>1,e.id);
    }
    for(const e of specific(SheetProductivity)){
      const data=e.id==='v17-key-reconcile'?[['A','B'],['A','B'],['A','C']]:[['Namn','Värde','Övrigt'],['Liv',3,4],['KIM',5,6],['kim',3,9]];
      const a=sheet(data),k=SheetCalc.address(1,data[0].length+1);e.run(a);check(a.sheet().cells[k]?.value!=null,e.id);
    }
    for(const e of specific(SlideProductivity)){
      o.text=e.id==='v17-reveal'?'Ett\nTvå':e.id==='v17-flip'||e.id==='v17-before-after'?'Ett | Två':'Ett | Två | Tre';
      pages=[];e.run(slideAPI);if(e.group.startsWith('Skapa'))check(pages.length&&pages[0].length,e.id);
    }
    check(edited===6&&report===18,'Native geometry / review');
  }finally{Edit.form=oldForm;Productivity.results=oldResults;}
  const cmd=entries(SheetProductivity).find(e=>e.id==='v17-points-left');
  const occupied=sheet([['Elev',17,30,60]]);occupied.sheet().cells.F2={value:'Behåll'};
  cmd.run(occupied);const input=body.querySelector('textarea');
  input.value='Elev | 31 | 30 | 60';input.dispatchEvent(new Event('input'));check(body.querySelector('button.primary').disabled,'Invalid score');
  input.value='Elev | 17 | 30 | 60';input.dispatchEvent(new Event('input'));body.querySelector('button.primary').click();
  check(dialog.open&&!occupied.sheet().cells.E1&&occupied.sheet().cells.F2.value==='Behåll','Atomic result destination');
  dialog.close();
}
