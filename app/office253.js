'use strict';
window.Zagros253=(()=>{
  // Covers use the same paragraph/run formatting as the DOCX writer.
  const designs=[
    ['Fjord','#164891','#2281cf','Arial','left',35,78],
    ['Manus','#422f36','#926337','Georgia','center',36,118],
    ['Skog','#145445','#238262','Georgia','left',39,48],
    ['Glöd','#8c3424','#cb5125','Arial','right',36,92]
  ];
  function cover(){
    if(!ed.isContentEditable)return notify('Växla till redigering för att infoga ett försättsblad.');
    const current=doc,root=section('Försättsblad'),form=node('form',undefined,'cover253'),
      fields=node('div'),choices=node('div',undefined,'styles253'),
      preview=node('div',undefined,'preview253'),page=node('div');
    let active=0;
    function field(name,value,max){
      const label=node('label',name),input=node('input');
      input.value=value;input.maxLength=max;input.autocomplete='off';
      label.append(input);fields.append(label);return input;
    }
    const category=field('Dokumenttyp','Rapport',48),
      heading=field('Titel',($('title').value||ed.querySelector('h1')?.textContent||'').slice(0,120),120),
      subtitle=field('Underrubrik','',145),author=field('Författare','',85),
      date=field('Datum',new Date().toLocaleDateString('sv-SE'),36);
    function blocks(){
      const [,color,accent,font,align,size,offset]=designs[active],part=document.createDocumentFragment();
      function line(value,pt,tint,before,after,bold=false,family='Arial'){
        if(!value.trim())return;
        const p=node('p'),span=node('span');
        Object.assign(p.style,{textAlign:align,marginTop:before+'pt',marginBottom:after+'pt',lineHeight:'1.18'});
        Object.assign(span.style,{color:tint,fontFamily:family,fontSize:pt+'pt'});
        span.append(bold?node('strong',value.trim()):value.trim());
        p.append(span);part.append(p);
      }
      line(category.value.toLocaleUpperCase('sv'),11,accent,0,10,true);
      line('———',18,accent,0,0,true);
      line(heading.value,size,color,offset,12,true,font);
      line(subtitle.value,17,'#48566a',0,18,false,font);
      line(author.value,13,color,68,5,true);
      line(date.value,11,'#52637a',author.value.trim()?0:68,0);
      return part;
    }
    function update(){
      for(const [i,b] of [...choices.children].entries())b.setAttribute('aria-pressed',String(i===active));
      page.replaceChildren(blocks());
      insert.disabled=!heading.value.trim();
      page.style.transform='scale('+preview.clientWidth/794+')';
    }
    for(const [i,[name,color,accent,font,align]] of designs.entries()){
      const b=button('',()=>{active=i;update()});b.type='button';
      const glyph=node('span','Aa');
      Object.assign(glyph.style,{color,fontFamily:font,textAlign:align,borderColor:accent});
      glyph.setAttribute('aria-hidden','true');b.append(glyph,name);choices.append(b);
    }
    const actions=node('div',undefined,'buttons253'),cancel=button('Avbryt',()=>dialog.close()),
      insert=button('Infoga först',null,'primary');
    cancel.type='button';actions.append(cancel,insert);
    fields.prepend(choices);fields.append(actions);preview.append(page);preview.setAttribute('aria-hidden','true');
    form.append(fields,preview);root.append(form);
    form.oninput=update;
    form.onsubmit=protect(e=>{
      e.preventDefault();
      if(current!==doc||!ed.isContentEditable||!heading.value.trim())return;
      const cover=blocks(),first=cover.firstChild,br=node('hr',undefined,'page-break');
      br.contentEditable='false';cover.append(br);dialog.close();ed.prepend(cover);changed();Edit.goto(first);
    });
    const resize=new ResizeObserver(update);resize.observe(preview);
    dialog.addEventListener('close',()=>resize.disconnect(),{once:true});
    update();heading.focus();heading.select();
  }

  function analysis(a=OfficeStudio.sheetApi()){
    if(!a)return;
    const C=SheetCalc,s=a.sheet(),book=a.model(),{r1,c1,r2,c2}=a.bounds(),
      width=c2-c1+1,height=r2-r1+1,range=C.address(r1,c1)+':'+C.address(r2,c2);
    if(width*height>50000)return notify('Markera högst 50 000 celler för snabbanalys.');
    const root=section('Snabbanalys · '+range),panel=node('div',undefined,'analysis253'),
      stats=a.selectionStats(),summary=node('div',undefined,'stats253'),
      format=n=>Number.isFinite(n)?n.toLocaleString('sv-SE',{maximumFractionDigits:6}):'–';
    for(const [label,value] of [['Summa',stats.sum],['Medelvärde',stats.mean],['Median',stats.median],['Antal tal',stats.count]]){
      const tile=node('div',label);tile.append(node('strong',format(value)));summary.append(tile);
    }
    const options=node('div',undefined,'buttons253'),
      op=Edit.opts([['SUM','Summa'],['AVERAGE','Medelvärde'],['COUNT','Antal tal'],['MIN','Minsta värde'],['MAX','Största värde']]),
      direction=Edit.opts([['below','Under varje kolumn'],['right','Till höger om varje rad']]);
    op.setAttribute('aria-label','Beräkning');direction.setAttribute('aria-label','Placering');
    if(width>256||r2===1048576)direction.value='right';
    options.append(op,direction);
    const list=node('div',undefined,'chart253'),hint=node('div',undefined,'hint253'),
      actions=node('div',undefined,'buttons253'),insert=button('Infoga formler',protect(()=>{
        if(book!==a.model()||s!==a.sheet()||range!==C.address(a.bounds().r1,a.bounds().c1)+':'+C.address(a.bounds().r2,a.bounds().c2))return dialog.close();
        const patches=refresh();
        if(!patches)return;
        a.updateCells(patches);dialog.close();notify('Infogade '+Object.keys(patches).length+' formler.');
      }),'primary');
    actions.append(button('Stäng',()=>dialog.close()),insert);
    hint.setAttribute('role','status');
    panel.append(summary,options,list,hint,actions);root.append(panel);
    function refresh(){
      insert.disabled=true;list.replaceChildren();hint.textContent='';
      function stop(msg){hint.textContent=msg;}
      const below=direction.value==='below',length=below?width:height;
      if(length>256)return stop('Välj en annan placering eller högst 256 resultat.');
      if(below?r2===1048576:c2===16384)return stop('Resultatet hamnar utanför bladet. Byt placering.');
      if(stats.errors||stats.cached)return stop('Markeringen innehåller formelfel eller sparade resultat. Kontrollera källcellerna.');
      if(!stats.count)return stop('Markera celler som innehåller tal.');
      const patches={},calc=C.engine(book),busy=[];
      const merged=s.merges.map(ref=>C.area(...ref.split(':')));
      for(let i=0;i<length;i++){
        const row=below?r1:r1+i,col=below?c1+i:c1,
          first=C.address(row,col),last=C.address(below?r2:row,below?col:c2);
        if(!C.enumerate(first,last).some(k=>Number.isFinite(calc(s,k).value)))continue;
        const r=below?r2+1:row,c=below?col:c2+1,k=C.address(r,c),cell=s.cells[k];
        if(cell?.value!=null&&cell.value!==''||cell?.formula||cell?.cached!=null||a.readOnly(s,k)||
          merged.some(m=>r>=m.r1&&r<=m.r2&&c>=m.c1&&c<=m.c2))busy.push(k);
        patches[k]=a.typeAt(k,'='+op.value+'('+first+':'+last+')');
      }
      // Evaluate the complete proposed change in an isolated sheet, including dependencies.
      const copy={...s,cells:{...s.cells,...patches}},
        evaluate=C.engine({...book,sheets:book.sheets.map(sheet=>sheet===s?copy:sheet)}),
        items=Object.keys(patches).map(k=>[k,evaluate(copy,k).value]);
      if(!items.length||items.some(([,n])=>!Number.isFinite(n)))return stop('Kontrollera formlerna och eventuella cirkelreferenser.');
      const scale=Math.max(...items.map(([,n])=>Math.abs(n)))||1;
      for(const [k,value] of items){
        const row=node('div'),track=node('span'),fill=node('i');
        fill.style.width=(100*Math.abs(value)/scale)+'%';
        if(value<0)fill.className='negative';
        track.append(fill);row.append(node('b',k),node('code','='+patches[k].formula),track,node('strong',format(value)));
        list.append(row);
      }
      if(SheetCommands.viewing||s.locked)return stop('Bladet är skrivskyddat.');
      if(busy.length)return stop('Upptaget eller skyddat i '+busy.slice(0,4).join(', ')+(busy.length>4?' …':'')+'. Byt placering eller markering.');
      hint.textContent='Bara områden med tal tas med. Formlerna följer ändringar i källcellerna.';
      insert.disabled=false;return patches;
    }
    direction.onchange=op.onchange=protect(refresh);refresh();
  }

  function overview(host,items,position,done){
    const box=node('dialog',undefined,'navigator253'),bar=node('div'),search=node('input'),
      count=node('span'),grid=node('div',undefined,'slides253');
    box.setAttribute('aria-label','Bildöversikt');
    search.type='search';search.placeholder='Sök efter bildnummer eller text';search.setAttribute('aria-label',search.placeholder);
    count.setAttribute('role','status');
    bar.append(node('strong','Bildöversikt'),search,count,button('Tillbaka',()=>finish(),'','x'));
    box.append(bar,grid);host.append(box);
    let matches=[],page=0;
    function finish(index){
      box.close();box.remove();host.focus({preventScroll:true});done(index);
    }
    function render(){
      const q=search.value.toLocaleLowerCase('sv').trim();
      matches=items.filter(item=>/^\d+$/.test(q)?item.index+1===Number(q):item.text.toLocaleLowerCase('sv').includes(q));
      if(q)page=0;
      count.textContent=matches.length+' av '+items.length;
      draw();
    }
    function draw(){
      grid.replaceChildren();
      if(!matches.length)grid.append(node('p','Ingen bild matchar sökningen.'));
      for(const entry of matches.slice(0,24*(page+1))){
        const b=button('',()=>finish(entry.pos));
        b.setAttribute('aria-current',String(entry.pos===position));
        b.setAttribute('aria-label','Bild '+(entry.index+1)+' · '+entry.title);
        const thumb=entry.preview();thumb.inert=true;thumb.setAttribute('aria-hidden','true');
        b.append(thumb,node('span',(entry.index+1)+'   '+entry.title));grid.append(b);
      }
      if(matches.length>24*(page+1)){
        const more=button('Visa fler',()=>{const n=24*(page+1);page++;draw();grid.children[n].focus()});
        grid.append(more);
      }
    }
    box.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();finish()}
      else if(e.key==='Enter'&&e.target===search&&!e.isComposing&&matches.length){
        e.preventDefault();finish(matches[0].pos);
      }else if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
        if(e.target===search&&e.key!=='ArrowDown')return;
        const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const current=[...grid.children].indexOf(e.target);
        const next=current<0?0:current+({ArrowRight:1,ArrowLeft:-1,ArrowUp:-cols,ArrowDown:cols})[e.key];
        e.preventDefault();(next<0?search:grid.children[next])?.focus();
      }
    };
    box.oncancel=e=>{e.preventDefault();finish()};
    search.oninput=()=>{page=0;render()};
    page=Math.floor(position/24);render();box.showModal();
    grid.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});search.focus();
  }

  // Shared artwork for the app switcher and the title bar.
  function emblem(kind){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 96 88');svg.setAttribute('aria-hidden','true');svg.classList.add('emblem253');
    function path(d,fill){
      const shape=document.createElementNS(svg.namespaceURI,'path');
      shape.setAttribute('d',d);shape.setAttribute('fill',fill);svg.append(shape);
    }
    const [deep,main,light]=({
      word:['#1245a2','#2275dd','#65b6ff'],xlsx:['#086048','#119868','#5bcf9c'],pptx:['#af341d','#e65732','#ff9560']
    })[kind];
    path('M30 7H78Q87 7 87 16V72Q87 81 78 81H30Z',deep);
    path('M30 7H78Q87 7 87 16V53H30Z',main);
    path('M30 7H78Q87 7 87 16V30H30Z',light);
    if(kind==='word'){
      path('M40 23H76V28H40ZM40 37H76V42H40ZM40 51H76V56H40ZM40 65H67V70H40Z','#fffe');
    }else if(kind==='xlsx'){
      for(let x=39;x<=67;x+=14)for(let y=21;y<=60;y+=13)path('M'+x+' '+y+'h10v9h-10z','#fffd');
    }else{
      path('M57 25A22 22 0 1 0 79 47H57Z','#fffd');
      path('M61 21A22 22 0 0 1 83 43H61Z','#ffe3ae');
    }
    path('M16 22H42Q51 22 51 31V65Q51 74 42 74H16Q7 74 7 65V31Q7 22 16 22','#05172c40');
    path('M14 19H40Q49 19 49 28V60Q49 69 40 69H14Q5 69 5 60V28Q5 19 14 19',deep);
    path('M14 19H40Q49 19 49 28V29L5 52V28Q5 19 14 19','#ffffff18');
    path(({word:'M15 31H39V36L23 52H39V57H15V52L31 36H15Z',xlsx:'M15 33H39V38H15ZM15 43H39V48H15ZM15 53H31V58H15Z',pptx:'M20 30L39 44L20 58Z'})[kind],'white');
    return svg;
  }
  return {cover,analysis,overview,emblem};
})();
