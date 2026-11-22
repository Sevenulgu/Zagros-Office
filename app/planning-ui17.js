'use strict';
const PlanningUI17=(()=>{
  const display=v=>typeof v==='number'?v.toLocaleString('sv',{maximumSignificantDigits:10}):String(v??'');
  function add(library,id,label,group,run) {
    library.add('v17-'+id,label,group,run);
    library.entries.at(-1).release=17;
  }
  function table(rows) {
    const result=node('table',undefined,'planning-table');
    for(const [i,values] of rows.entries()){
      const tr=result.insertRow();
      for(const val of values){const cell=node(i?'td':'th',display(val));if(!i)cell.scope='col';tr.append(cell);}
    }
    return result;
  }
  function form(entry,source,action,commit) {
    section(entry.title);
    const input=Edit.textbox(source||'',true);
    input.spellcheck=false;
    const format=node('p',entry.fields.join('  |  '),'planning-fields');
    const hint=node('p','En post per rad. Skilj fälten med | eller klistra in kolumner från ett kalkylblad.','dlg-note');
    const example=button('Visa exempel',()=>{input.value=entry.sample;refresh();input.focus();},'planning-example');
    const preview=node('div',undefined,'planning-preview');
    const state=node('p',undefined,'planning-state');state.setAttribute('role','status');
    const submit=button(action,()=>{
      try{const rows=Planning17.calculate(entry,input.value);commit(rows);if(dialog.open)dialog.close();}
      catch(e){state.textContent=e.message;state.classList.add('invalid');}
    },'primary');
    function refresh(){
      preview.replaceChildren();state.classList.remove('invalid');submit.disabled=true;
      if(!input.value.trim()){state.textContent='Skriv egna uppgifter eller välj Visa exempel.';return;}
      try{
        const rows=Planning17.calculate(entry,input.value);
        preview.append(table(rows.slice(0,5)));state.textContent=rows.length>5?'Visar 4 av '+(rows.length-1)+' resultatrader.':(rows.length-1)+' resultatrader.';
        submit.disabled=false;
      }catch(e){state.textContent=e.message;state.classList.add('invalid');}
    }
    const head=node('div',undefined,'planning-head');head.append(node('h3','Underlag'),example);
    body.append(head,format,field('Dina rader',input),hint,node('h3','Förhandsvisning'),state,preview,controls(button('Avbryt',()=>dialog.close()),submit));
    input.oninput=refresh;refresh();input.focus();
  }
  function register(library,adapter) {
    for(const entry of Planning17.entries)add(library,entry.id,entry.title,entry.category,context=>{
      const {source,action,commit}=adapter(context,entry);
      form(entry,source,action,commit);
    });
  }
  function sheetGrid(a) {
    const b=a.bounds(),sheet=a.sheet(),calc=SheetCalc.engine(a.model());
    SheetCalc.enumerate(a.start(),a.end());
    const rows=[];
    for(let i=b.r1;i<=b.r2;i++){
      const row=[];
      for(let j=b.c1;j<=b.c2;j++){
        const k=SheetCalc.address(i,j),result=calc(sheet,k);
        if(result.error)throw Error('Kontrollera formeln i '+k+' innan du fortsätter.');
        row.push(result.value??'');
      }
      rows.push(row);
    }
    return rows;
  }
  function destination(a) {
    const b=a.bounds(),s=a.sheet(),k=SheetCalc.address(b.r1,b.c1),first=s.cells[k];
    return {row:b.r1,col:b.r1===b.r2&&b.c1===b.c2&&(!first||(!first.formula&&first.value==null))?b.c1:b.c2+1};
  }
  function putGrid(a,literal,rows,at) {
    SheetCommands.writable();
    const patches={},cols=Math.max(...rows.map(r=>r.length));
    if(at.row+rows.length-1>1048576||at.col+cols-1>16384||rows.length*cols>50000)throw Error('Resultatet ryms inte i området.');
    rows.forEach((row,i)=>row.forEach((v,j)=>{
      const k=SheetCalc.address(at.row+i,at.col+j),old=a.sheet().cells[k];
      if(old&&(old.formula||old.value!=null||old.type==='e'))throw Error(k+' innehåller redan en uppgift. Välj ett område med lediga resultatceller.');
      patches[k]=literal(a,k,v);
    }));
    a.updateCells(patches);
  }
  function slideTables(a,title,rows) {
    const [header,...data]=rows,count=header.length;
    const width=90/count, pages=[];
    for(let i=0;i<data.length;i+=5){
      let id=2;
      function box(text,x,y,w,h,size,fill,color,bold=false){
        return {...PapyraDeck.box(id++,text,x,y,w,h,size),fill,color,bold,description:text};
      }
      const page=[box(title,5,4,90,13,24,'','#183c44',true)];
      const values=[header,...data.slice(i,i+5)];
      values.forEach((row,r)=>row.forEach((v,c)=>{
        const str=display(v);
        if(str.length>110)throw Error('En resultatruta innehåller mer än 110 tecken. Korta texten innan du skapar bilderna.');
        const size=Math.max(10,Math.min(r?18:16,Math.floor(1.8*width/Math.max(1,Math.sqrt(str.length/3)))));
        page.push(box(str,5+c*width,21+r*11.5,width-.45,10.8,size,r?(r%2?'#e6f0ef':'#f2f6f7'):'#205759',r?'#19393c':'#ffffff',r===0));
      }));
      page.push(box((i+1)+'–'+Math.min(i+5,data.length)+' av '+data.length,5,92,90,5,11,'','#426468'));
      pages.push(page);
    }
    a.graphicSlides(pages);
  }
  return {add,register,table,display,sheetGrid,destination,putGrid,slideTables};
})();
