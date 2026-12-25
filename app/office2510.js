'use strict';
window.Zagros2510=(()=>{
  const {action,div,toggle,windowBox,select}=Zagros256.ui;
  const tr=(sv,da)=>window.ZagrosDanish?da:sv;
  const names={
    word:tr('Läsplan','Læseplan'),
    xlsx:tr('Dubblettkontroll','Dubletkontrol'),
    pptx:tr('Kapitelbilder','Kapitelslides')
  };
  function row(host,tag,title,detail){
    const item=div('item2510'),copy=div('copy2510');
    copy.append(node('strong',title),node('small',detail));item.append(node('span',tag,'badge2510'),copy);
    host.append(item);return item;
  }
  function report(title,subtitle,head,rows){
    const root=div(''),table=node('table',undefined,'zebra-table');
    root.append(node('h1',title),node('p',subtitle),table);
    [head,...rows].forEach((cells,i)=>{
      const r=table.insertRow();
      for(const value of cells)r.append(node(i?'td':'th',String(value)));
    });
    dialog.close();return addDoc(makeDoc(title,root.innerHTML));
  }
  function reading(){
    const parts=[];
    // Walk the text once. Count each section only until the next heading.
    const tree=document.createTreeWalker(ed,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    let current=null;
    while(tree.nextNode()){
      const n=tree.currentNode;
      if(n.nodeType===1&&/^H[1-6]$/.test(n.tagName)&&n.textContent.trim()){
        current={title:n.textContent.trim(),level:+n.tagName[1],words:0};parts.push(current);
      }else if(n.nodeType===3&&!n.parentElement.closest('h1,h2,h3,h4,h5,h6,script,style')){
        const count=(n.data.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)||[]).length;
        if(!count)continue;
        if(!current){current={title:tr('Inledning','Indledning'),level:1,words:0};parts.push(current)}
        current.words+=count;
      }
    }
    const {top,status,main,ok}=windowBox(names.word,'review2510',tr('Skapa läsplan','Opret læseplan'),save);
    const pace=select(tr('Ord per minut','Ord i minuttet'),[80,120,160,200,240].map(v=>[v,v+' '+tr('ord/min','ord/min.')]));
    pace.value='160';
    const levels=select(tr('Rubriknivå','Overskriftsniveau'),[[6,tr('Alla rubriker','Alle overskrifter')],[2,tr('Nivå 1 och 2','Niveau 1 og 2')],[1,tr('Endast nivå 1','Kun niveau 1')]]);
    top.append(levels,pace);
    let chosen=new Set(parts),items=[];
    const time=n=>Math.ceil(n*60/+pace.value);
    const stamp=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
    function update(){
      let total=0;items=[];
      for(const part of visible)if(chosen.has(part.source)){
        const seconds=time(part.words);
        items.push([part.title,part.words,stamp(seconds),'☐']);total+=seconds;
      }
      ok.disabled=!items.length||items.length>400;
      status.textContent=items.length>400?tr('Välj högst 400 avsnitt.','Vælg højst 400 afsnit.'):
        items.length+tr(' avsnitt · ',' afsnit · ')+stamp(total)+' min';
    }
    let visible=[];
    function draw(){
      visible=[];main.replaceChildren();
      for(const p of parts){
        if(p.level>+levels.value&&visible.length)visible.at(-1).words+=p.words;
        else visible.push({...p,source:p});
      }
      if(!visible.length)main.append(node('p',tr('Skriv text i dokumentet först.','Skriv først tekst i dokumentet.')));
      for(const [i,p] of visible.entries()){
        const item=row(main,String(i+1).padStart(2,'0'),p.title,p.words+' ord   ·   '+stamp(time(p.words))+' min');
        item.append(toggle(tr('Ta med','Medtag'),chosen.has(p.source),on=>{if(on)chosen.add(p.source);else chosen.delete(p.source);update()}));
      }
      update();
    }
    function save(){
      if(!ok.disabled)return report(names.word+' · '+$('title').value,pace.selectedOptions[0].text,[tr('Avsnitt','Afsnit'),tr('Ord','Ord'),tr('Tid (min:s)','Tid (min:s)'),tr('Klar','Færdig')],items);
    }
    levels.onchange=pace.onchange=draw;draw();
  }
  function duplicates(a=OfficeStudio.sheetApi()){
    const s=a.sheet(),b=a.bounds(),C=SheetCalc;
    const {top,status,main,ok}=windowBox(names.xlsx,'review2510',tr('Skapa rapport','Opret rapport'),save);
    ok.disabled=true;
    if(b.r2===b.r1||(b.r2-b.r1+1)*(b.c2-b.c1+1)>10000||b.c2-b.c1>=60){
      status.textContent=tr('Markera minst två rader, högst 60 kolumner och 10 000 celler.','Markér mindst to rækker, højst 60 kolonner og 10.000 celler.');return;
    }
    const all=tr('Hela raden','Hele rækken'),choices=[['all',all]];
    for(let i=b.c1;i<=b.c2;i++)choices.push([i,tr('Kolumn ','Kolonne ')+C.colName(i)]);
    const column=select(tr('Jämför','Sammenlign'),choices),calc=C.engine(a.model());
    let skip=false,fold=true,groups=[];
    top.append(column,toggle(tr('Hoppa över rubrik','Spring overskrift over'),skip,on=>{skip=on;draw()}),
      toggle(tr('Ignorera skiftläge','Ignorer store og små bogstaver'),fold,on=>{fold=on;draw()}));
    function draw(){
      const found=new Map();let extras=0;
      for(let i=b.r1+Number(skip);i<=b.r2;i++){
        const vals=[],display=[];
        for(let j=b.c1;j<=b.c2;j++){
          if(column.value!=='all'&&j!==+column.value)continue;
          const k=C.address(i,j),res=calc(s,k);
          if(res.error){vals.length=0;break}
          let v=res.value??'';
          if(typeof v==='string'&&fold)v=v.trim().toLocaleLowerCase(tr('sv-SE','da-DK'));
          vals.push(v);display.push(a.display(res,s.cells[k]));
        }
        if(!vals.some(v=>v!==''))continue;
        const key=JSON.stringify(vals);
        if(!found.has(key))found.set(key,{label:display.join(' · '),where:[]});
        else extras++;
        found.get(key).where.push(i);
      }
      groups=[...found.values()].filter(g=>g.where.length>1);
      main.replaceChildren();
      if(!groups.length)main.append(node('p',tr('Inga dubbletter hittades. Tomma rader och felvärden utelämnas.','Ingen dubletter fundet. Tomme rækker og fejlværdier udelades.')));
      for(const g of groups.slice(0,100))row(main,g.where.length+'×',g.label,tr('Rader ','Rækker ')+g.where.join(', '));
      ok.disabled=!groups.length;
      status.textContent=extras+tr(' extra rader. Originalet lämnas orört.',' ekstra rækker. Originalen ændres ikke.')+(groups.length>100?tr(' Visar 100 grupper.',' Viser 100 grupper.'):'');
    }
    function save(){
      if(!ok.disabled)return report(names.xlsx+' · '+s.name,column.selectedOptions[0].text,[tr('Värde','Værdi'),tr('Antal','Antal'),tr('Rader','Rækker')],groups.map(g=>[g.label,g.where.length,g.where.join(', ')]));
    }
    column.onchange=draw;draw();
  }
  function chapters(){
    const a=SlideUI.toolsContext(),d=a.deck(),base=a.slide(),L=ZagrosLibrary258;
    const {top,status,main,ok}=windowBox(names.pptx,'review2510',tr('Infoga kapitel','Indsæt kapitler'),save);
    const palette=select(tr('Färgtema','Farvetema'),L.palettes.map(([name],i)=>[i,name]));
    let include=false;
    const fields=d.slides.map((s,i)=>{
      const input=node('input');input.type='text';input.maxLength=55;
      input.value=(s.objects.find(o=>o.text?.trim())?.text.trim()||'').slice(0,55);
      input.setAttribute('aria-label',tr('Kapitel före bild ','Kapitel før slide ')+(i+1));
      input.oninput=state;
      return {s,i,input,on:false};
    });
    top.append(palette,toggle(tr('Visa dolda bilder','Vis skjulte slides'),false,v=>{include=v;draw()}));
    const selected=()=>fields.filter(f=>f.on&&(!f.s.hidden||include));
    function state(){
      const chosen=selected(),full=d.slides.length+chosen.length>350;
      ok.disabled=full||!chosen.length||chosen.some(f=>!f.input.value.trim());
      status.textContent=full?tr('Högst 350 bilder totalt.','Højst 350 slides i alt.'):chosen.length+tr(' kapitel · Välj bilder och ange rubriker.',' kapitler · Vælg slides, og angiv overskrifter.');
    }
    function draw(){
      main.replaceChildren();const [,ink,brand,light]=L.palettes[+palette.value];
      for(const f of fields){
        if(f.s.hidden&&!include)continue;
        const item=row(main,f.i+1,tr('Före bild ','Før slide ')+(f.i+1)+(f.s.hidden?tr(' · dold',' · skjult'):''),'');
        const badge=item.firstChild;Object.assign(badge.style,{background:ink,color:light,borderBottom:'3px solid '+brand});
        item.querySelector('small').replaceWith(f.input);
        item.append(toggle(tr('Infoga','Indsæt'),f.on,v=>{f.on=v;state()}));
      }
      state();
    }
    function save(){
      if(a.deck()!==d||a.slide()!==base||ok.disabled)return;
      const slides=[],picked=selected();let first;
      for(const f of fields){
        const index=picked.indexOf(f);
        if(index!==-1){
          const id=9+index%3,t=L.catalog.find(x=>x.kind==='pptx'&&x.i===id),data=t.data.slice();
          data[0]=tr('Kapitel ','Kapitel ')+String(index+1).padStart(2,'0');
          data[3]=f.input.value.trim();data[4]=$('title').value.slice(0,60);data[8]=[data[3]];
          const page=L.pages({...t,data},+palette.value,d,f.s,[0])[0];
          page.objects[0].text=data[3];page.objects[0].size=data[3].length>28?24:32;
          page.objects[1].text=data[0];page.hidden=!!f.s.hidden;
          slides.push(page);first=first||page;
        }
        slides.push(f.s);
      }
      dialog.close();a.reorder(slides,first);
    }
    palette.onchange=draw;draw();
  }
  return {names,reading,duplicates,chapters};
})();