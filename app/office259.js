'use strict';
window.Zagros259=(()=>{
  const {action,div,select,windowBox,toggle}=Zagros256.ui;
  const da=window.ZagrosDanish;
  const choose=(sv,dk)=>da?dk:sv;
  function language(){
    const {main,status,ok}=windowBox(choose('Språk','Sprog'),'language259',choose('Spara val','Gem valg'),save);
    const lang=select('Språk / Sprog',[['sv','Svenska'],['da','Dansk']]);
    // Keep language names in their native form, even when the interface changes.
    lang.options[0].text='Svenska';lang.options[1].text='Dansk';
    lang.value=da?'da':'sv';
    main.append(node('h3','Zagros Office'),lang,node('p',choose('Valet gäller Skriv, Kalkyl och Presentera nästa gång du startar programmet. Dina dokument påverkas inte.','Valget gælder Skriv, Regneark og Præsenter, næste gang du starter programmet. Dine dokumenter ændres ikke.')));
    async function save(){
      const value=lang.value;
      ok.disabled=lang.disabled=true;
      try{
        if(window.zagrosLanguage&&window.chrome?.webview){
          const bridge=window.chrome.webview;
          await new Promise((resolve,reject)=>{
            const ticket=crypto.randomUUID();
            function end(good){
              clearTimeout(timer);bridge.removeEventListener('message',receive);good?resolve():reject();
            }
            function receive(e){if(e.data==='language|'+ticket+'|'+value)end(true)}
            const timer=setTimeout(()=>end(false),5000);
            bridge.addEventListener('message',receive);
            bridge.postMessage('language|'+ticket+'|'+value);
          });
        }else localStorage.setItem('zagros-language',value);
        status.textContent=value==='da'?'Dansk er valgt. Genstart Zagros Office.':'Svenska har valts. Starta om Zagros Office.';
      }catch{status.textContent=choose('Språket kunde inte sparas.','Sproget kunne ikke gemmes.')}
      finally{ok.disabled=lang.disabled=false}
    }
  }
  const clean=value=>String(value??'').trim();
  function matrix(rows,kind='data259'){
    const table=node('table',undefined,kind);
    for(const [i,row] of rows.entries()){
      const tr=table.insertRow();
      for(const value of row)tr.append(node(i===0?'th':'td',String(value??'')));
    }
    return table;
  }
  function report(title,rows,subtitle){
    const area=div('');
    area.append(node('h1',title),node('p',subtitle),matrix(rows,'zebra-table'));
    dialog.close();return addDoc(makeDoc(title,area.innerHTML));
  }
  function toBook(){
    const tables=[...ed.querySelectorAll('table')].filter(t=>!t.parentElement.closest('table'));
    if(!tables.length)return message(choose('Tabell till Kalkyl','Tabel til Regneark'),choose('Infoga först en tabell i dokumentet.','Indsæt først en tabel i dokumentet.'));
    const {main,top,status,ok}=windowBox(choose('Tabell till Kalkyl','Tabel til Regneark'),'convert259',choose('Skapa arbetsbok','Opret projektmappe'),save);
    const list=select(choose('Tabell','Tabel'),tables.map((t,i)=>[String(i),(i+1)+' · '+clean(t.rows[0]?.cells[0]?.innerText).slice(0,55)]));
    let numbers=true,rows;
    top.append(list,toggle(choose('Tolka tal','Fortolk tal'),numbers,v=>{numbers=v;render()}));
    function render(){
      const t=tables[+list.value],width=t.rows[0]?.cells.length||0;
      ok.disabled=true;main.replaceChildren();
      if(!width||width>60||width*t.rows.length>5000||[...t.rows].some(r=>r.cells.length!==width||[...r.cells].some(c=>c.rowSpan!==1||c.colSpan!==1||c.querySelector('table')))){
        status.textContent=choose('Välj en jämn tabell utan sammanslagna celler, högst 60 kolumner och 5 000 celler.','Vælg en ensartet tabel uden flettede celler, højst 60 kolonner og 5.000 celler.');return;
      }
      rows=[...t.rows].map((r,i)=>[...r.cells].map(c=>{
        const text=clean(c.innerText);
        if(!numbers||!i||!/^[-]?(0|[1-9]\d*)([.,]\d+)?$/.test(text))return text;
        return SheetCalc.input(text).value;
      }));
      main.append(matrix(rows.slice(0,24)));status.textContent=rows.length+' × '+width+' · '+choose('Första raden blir rubrik. Formler kopieras som text.','Første række bliver overskrift. Formler kopieres som tekst.');ok.disabled=false;
    }
    async function save(){
      if(ok.disabled)return;ok.disabled=true;
      const d=makeDoc(clean($('title').value)+' · '+choose('Tabell','Tabel'));
      await PapyraSuite.importInto(d,await OfficePackage.blank('xlsx'),'xlsx');
      const s=d.layout.suite.sheets[0],sizes={};
      rows.forEach((row,i)=>row.forEach((value,j)=>{
        s.cells[SheetCalc.address(i+1,j+1)]={value,edited:true,fmt:i?{fill:i%2?'#edf7f4':'#ffffff'}:{bold:true,color:'#ffffff',fill:'#14604d'}};
        sizes[j+1]=Math.max(sizes[j+1]||14,Math.min(46,String(value).length+4));
      }));
      s.columnSizes=sizes;s.geometryChanges=[{axis:'col',values:sizes}];
      dialog.close();await addDoc(d);
    }
    list.onchange=render;render();
  }
  function toWriter(a=OfficeStudio.sheetApi()){
    const {r1,r2,c1,c2}=a.bounds(),s=a.sheet(),C=SheetCalc;
    const label=choose('Rapport till Skriv','Rapport til Skriv');
    if((r2-r1+1)*(c2-c1+1)>2000||(r2===r1&&c2===c1))
      return message(label,choose('Markera ett område med 2–2 000 celler.','Markér et område på 2–2.000 celler.'));
    const calc=C.engine(a.model()),rows=[];
    for(let i=r1;i<=r2;i++){
      const row=[];
      for(let j=c1;j<=c2;j++){
        const cell=calc(s,C.address(i,j));
        row.push(a.display(cell,s.cells[C.address(i,j)]));
      }
      rows.push(row);
    }
    const {top,main,status,ok}=windowBox(label,'convert259',choose('Skapa dokument','Opret dokument'),()=>report(title.value.trim(),result,where));
    const title=node('input');title.value=clean($('title').value);title.setAttribute('aria-label','Titel');
    const where=s.name+' · '+C.address(r1,c1)+':'+C.address(r2,c2);
    let result=rows;
    function draw(){
      ok.disabled=!title.value.trim()||result[0].length>12;
      status.textContent=result[0].length>12?choose('Högst 12 kolumner. Byt riktning eller välj färre celler.','Højst 12 kolonner. Skift retning, eller vælg færre celler.'):where+' · '+choose('Visade värden, utan formler.','Viste værdier uden formler.');
      main.replaceChildren(matrix(result.slice(0,30)));
    }
    title.oninput=draw;
    top.append(title,toggle(choose('Transponera','Transponer'),false,v=>{result=v?rows[0].map((_,j)=>rows.map(r=>r[j])):rows;draw()}));draw();
  }
  function speaker(){
    const a=SlideUI.toolsContext(),deck=a.deck();
    const label=choose('Talarkort i Skriv','Talekort i Skriv');
    const {main,top,status,ok}=windowBox(label,'convert259',choose('Skapa dokument','Opret dokument'),()=>report(label,rows,clean($('title').value)+' · '+status.textContent));
    const pace=select(choose('Ord per minut','Ord i minuttet'),[90,110,130,150,170].map(n=>[n,n+choose(' ord/minut',' ord/minut')]));
    pace.value='130';
    let include=false,rows;
    const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
    function draw(){
      rows=[['Start',choose('Bild','Slide'),choose('Talarmanus','Talemanuskript')]];
      let elapsed=0;
      for(const [i,sl] of deck.slides.entries()){
        if(sl.hidden&&!include)continue;
        const texts=sl.objects.map(o=>clean(o.text)).filter(Boolean);
        const script=clean(sl.notes)||texts.join(' ');
        rows.push([clock(elapsed),(i+1)+' · '+(texts[0]||'—'),script]);
        elapsed+=Math.ceil((script.match(/[\p{L}\p{N}]+/gu)||[]).length*60/+pace.value);
      }
      status.textContent=(rows.length-1)+choose(' bilder · beräknad tid ',' slides · anslået tid ')+clock(elapsed);
      ok.disabled=rows.length<2;main.replaceChildren(matrix(rows));
    }
    pace.onchange=draw;top.append(pace,toggle(choose('Ta med dolda bilder','Medtag skjulte slides'),false,v=>{include=v;draw()}));draw();
  }
  return {language,toBook,toWriter,speaker};
})();
