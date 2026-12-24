'use strict';
window.Zagros255=(()=>{
  // The same themes and drawing objects drive previews and exported slides.
  const themes=[
    ['Hav','#184c99','#e4efff','#162c50','#f5f9ff'],
    ['Lund','#09614f','#d8f3e7','#153e35','#f4fbf7'],
    ['Glöd','#a33720','#ffe5d9','#562416','#fff8f4'],
    ['Iris','#63449e','#ece5ff','#342451','#f9f7ff'],
    ['Ockra','#855018','#faeccd','#422f19','#fffbf2'],
    ['Skiffer','#364863','#e6ebf2','#18263b','#f7f9fc']
  ];
  const clean=s=>s.replace(/\s+/g,' ').trim();
  const clip=(s,n)=>s.length<=n?s:s.slice(0,n-1).replace(/\s+\S*$/,'')+'…';
  const action=(name,fn,glyph,cls='')=>{
    const b=button(name,protect(fn),cls,glyph);b.type='button';return b;
  };
  function field(label,control){
    const row=node('label',label,'field255');control.setAttribute('aria-label',label);
    row.append(control);return row;
  }
  function toggle(parent,text,state,fn){
    const box=node('input'),label=node('label',undefined,'switch255');
    box.type='checkbox';box.checked=state;box.onchange=fn;
    label.append(box,node('span',text));parent.append(label);return box;
  }
  function dialogView(kind,title,sub,submit,run){
    const root=section(title),box=node('div',undefined,'studio255 '+kind);
    const split=node('div',undefined,'split255'),sidebar=node('div',undefined,'sidebar255'),
      main=node('div',undefined,'stage255'),display=node('div',undefined,'view255'),
      controls=node('div',undefined,'controls255'),bottom=node('div',undefined,'bottom255'),
      status=node('span'),ok=action(submit,run,null,'primary');
    status.setAttribute('role','status');
    bottom.append(status,action('Avbryt',()=>dialog.close()),ok);
    main.append(display,controls);split.append(sidebar,main);
    box.append(node('p',sub,'intro255'),split,bottom);root.append(box);
    return {box,sidebar,main,display,controls,status,ok};
  }
  function swatches(parent,initial,onChange){
    const group=node('div',undefined,'palette255');
    group.setAttribute('role','group');group.setAttribute('aria-label','Färgtema');
    for(const [index,[name,dark,tint]] of themes.entries()){
      const b=action(name,()=>{select(index);onChange(index)});
      b.style.setProperty('--swatch',dark);b.style.setProperty('--tint',tint);group.append(b);
    }
    function select(index){
      [...group.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    }
    select(initial);parent.append(group);
  }
  function shapeFactory(deck,objects){
    const scale=Math.min(deck.cx/12192000,deck.cy/6858000);
    return (text,x,y,w,h,size,color,bold=false,fill='',extra={})=>{
      const o=PapyraDeck.box(objects.length+2,text,x,y,w,h,Math.max(6,Math.round(size*scale)));
      objects.push({...o,color,bold,fill,font:'Arial',...extra});
    };
  }
  function preview(host,slide,deck){
    const board=SlideUI.board(slide,'preview',deck);
    board.inert=true;host.replaceChildren(board);
  }

  async function fromText(){
    if(!ed.innerText.trim())return notify('Skriv först en text med rubriker eller markera ett utdrag.');
    const source=doc,parts=ZagrosPro.inputSections().map(p=>({
      heading:clip(clean(p.heading)||'Utan rubrik',80),
      content:clip(clean(p.content),220),original:p.content.trim(),included:true
    }));
    if(parts.length>100)return notify('Välj högst 100 avsnitt åt gången.');
    const title=$('title').value||'Mitt dokument';
    const next=makeDoc(title+' – bildspel');
    await PapyraSuite.importInto(next,await OfficePackage.blank('pptx'),'pptx');
    if(doc!==source)return;
    const book=next.layout.suite,first=book.slides[0];
    const {sidebar,display,controls,status,ok}=dialogView('from255','Bildspel från text',
      'Välj avsnitt, justera texterna och skapa en separat presentation. Långa utdrag kortas i förslaget.','Skapa bildspel',save);
    let active=parts[0],theme=0;
    const list=node('div',undefined,'items255'),heading=node('input'),copy=node('textarea'),
      row=node('div',undefined,'row255');
    heading.maxLength=80;copy.maxLength=220;copy.rows=3;
    const up=action('Upp',()=>move(-1),'chevron-up'),down=action('Ned',()=>move(1),'chevron-down');
    row.append(node('strong','Avsnitt'),up,down);
    sidebar.append(row,list,node('strong','Färgtema'));
    swatches(sidebar,theme,i=>{theme=i;render()});
    const notes=toggle(sidebar,'Hela avsnittet i talaranteckningar',false,render);
    controls.append(field('Rubrik',heading),field('Text på bilden',copy));
    heading.oninput=()=>{active.heading=heading.value;list.querySelector('[aria-pressed=true]').textContent=heading.value||'Utan rubrik';render()};
    copy.oninput=()=>{active.content=copy.value;render()};
    function move(step){
      const i=parts.indexOf(active);
      parts.splice(i,1);parts.splice(i+step,0,active);select();
    }
    function select(){
      list.replaceChildren();
      for(const p of parts){
        const line=node('div'),b=action(p.heading||'Utan rubrik',()=>{active=p;select()}),box=node('input');
        box.type='checkbox';box.checked=p.included;box.setAttribute('aria-label','Ta med '+(p.heading||'avsnitt'));
        box.onchange=()=>{p.included=box.checked;render()};
        b.setAttribute('aria-pressed',String(p===active));b.title=p.heading;
        line.append(box,b);list.append(line);
      }
      heading.value=active.heading;copy.value=active.content;
      up.disabled=parts[0]===active;down.disabled=parts.at(-1)===active;
      list.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});render();
    }
    function slide(p,i,n){
      const [,accent,tint,ink,bg]=themes[theme],objects=[],box=shapeFactory(book,objects);
      const title=clean(p.heading),body=clean(p.content);
      box(title,7,23,76,26,title.length>52?30:37,ink,true);
      box(body,7,52,75,38,body.length>145?19:23,ink);
      box('BILD    /    '+String(i+1).padStart(2,'0')+'    AV    '+n,7,9,65,8,13,accent,true);
      box('',7.5,19,10,.8,10,accent,false,accent);
      box('',88,0,12,100,10,accent,false,accent);
      box('',84,69,12,21,10,tint,false,tint,{geom:'ellipse'});
      box('',89,62,7,12.4,10,ink,false,ink,{geom:'ellipse'});
      const script=notes.checked?p.original:'';
      return {objects,bg,bgChanged:true,notes:script,notesChanged:!!script,unsupported:0};
    }
    function render(){
      const selected=parts.filter(p=>p.included),index=selected.indexOf(active);
      ok.disabled=!selected.length||selected.some(p=>!clean(p.heading));
      status.textContent=ok.disabled?'Välj minst ett avsnitt och fyll i rubrikerna.':
        selected.length+' av '+parts.length+' avsnitt valda'+(index<0?' · Förhandsvisningen är bortvald':'');
      preview(display,slide(active,Math.max(index,0),selected.length||1),book);
    }
    async function save(){
      if(source!==doc||ok.disabled)return;
      const selected=parts.filter(p=>p.included);
      book.slides=selected.map((p,i)=>({
        ...(i?{layout:first.layout,path:'ppt/slides/papyra-'+uid()+'.xml'}:first),...slide(p,i,selected.length)
      }));
      ok.disabled=true;dialog.close();await addDoc(next);
    }
    select();
  }

  function table(a=OfficeStudio.sheetApi()){
    if(!a)return;
    const C=SheetCalc,s=a.sheet(),book=a.model(),{r1,c1,r2,c2}=a.bounds(),width=c2-c1+1,height=r2-r1+1;
    if(height<2||width>128||height*width>50000)
      return notify('Välj minst två rader, högst 128 kolumner och högst 50 000 celler.');
    const range=C.address(r1,c1)+':'+C.address(r2,c2),calc=C.engine(book);
    const protectedAreas=[...s.merges,...(s.tables||[]).map(t=>t.ref)].map(ref=>C.area(...ref.split(':')));
    const overlaps=end=>protectedAreas.some(m=>m.r1<=end&&m.r2>=r1&&m.c1<=c2&&m.c2>=c1);
    const {sidebar,display,controls,status,ok}=dialogView('table255','Tabellstilar · '+range,
      'Prova färger och ränder på det markerade området. Du kan ångra hela formateringen i ett steg.','Använd stil',apply);
    let theme=1;
    sidebar.append(node('strong','Tabellstil'));
    swatches(sidebar,theme,i=>{theme=i;render()});
    sidebar.append(node('strong','Alternativ'));
    const headers=toggle(sidebar,'Rubrikrad',true,render),stripes=toggle(sidebar,'Varannan rad',true,render),
      first=toggle(sidebar,'Fet första kolumn',false,render),totals=toggle(sidebar,'Lägg till summarad',false,render);
    const keys=C.enumerate(a.start(),a.end());
    const blocked=SheetCommands.viewing||s.locked||overlaps(r2)||keys.some(k=>a.readOnly(s,k));
    const format=(row,col)=>{
      const [,accent,tint,ink]=themes[theme],head=headers.checked&&row===r1,total=row>r2;
      return {bold:head||total||first.checked&&col===c1,fill:head?accent:total||stripes.checked&&(row-r1+Number(headers.checked))%2===0?tint:'#ffffff',color:head?'#ffffff':ink};
    };
    function sumRow(){
      if(!totals.checked)return {};
      if(r2===1048576||overlaps(r2+1))return 'Summaraden ryms inte eller överlappar en tabell eller sammanfogning.';
      let count=0;
      const patches={},start=r1+Number(headers.checked);
      for(let c=c1;c<=c2;c++){
        const key=C.address(r2+1,c),cell=s.cells[key];
        if(a.readOnly(s,key)||cell?.value!=null&&cell.value!==''||cell?.formula||cell?.cached!=null||
          s.sparklines?.[key]||s.validations?.[key])return key+' är upptagen eller skyddad. Avmarkera summaraden.';
        let numeric=false;
        for(let r=start;r<=r2;r++){
          const x=calc(s,C.address(r,c));
          if(x.error)return 'Kontrollera formeln i '+C.address(r,c)+' före summering.';
          if(Number.isFinite(x.value))numeric=true;
        }
        const formula=numeric?'=SUM('+C.address(start,c)+':'+C.address(r2,c)+')':c===c1?'Summa':'';
        if(numeric)count++;
        const add=a.typeAt(key,formula);
        patches[key]={...add,fmt:{...add.fmt,...format(r2+1,c)}};
      }
      if(!count)return 'Inga tal att summera.';
      const copy={...s,cells:{...s.cells,...patches}},evaluate=C.engine({...book,sheets:book.sheets.map(v=>v===s?copy:v)});
      for(const k of Object.keys(patches))if(patches[k].formula&&!Number.isFinite(evaluate(copy,k).value))
        return 'Summaraden ger ett formelfel. Kontrollera källcellerna.';
      return patches;
    }
    function render(){
      const extra=sumRow(),error=blocked?'Välj olåsta celler utanför befintliga tabeller och sammanfogningar.':typeof extra==='string'?extra:'';
      ok.disabled=!!error;status.textContent=error||height+' rader · '+width+' kolumner';
      const table=node('table'),body=node('tbody');
      const rows=Array.from({length:Math.min(height,10)},(_,i)=>r1+i);
      if(totals.checked&&!error)rows.push(r2+1);
      const temp=(!totals.checked||error)?s:{...s,cells:{...s.cells,...extra}};
      const read=C.engine({...book,sheets:book.sheets.map(v=>v===s?temp:v)});
      for(const r of rows){
        const tr=node('tr');
        for(let c=c1;c<=Math.min(c2,c1+7);c++){
          const k=C.address(r,c),x=read(temp,k),f=format(r,c);
          const td=node('td',a.display(x,temp.cells[k]));
          td.style.setProperty('--bg255',f.fill);td.style.setProperty('--fg255',f.color);
          td.style.textAlign=typeof x.value==='number'?'right':'left';td.style.fontWeight=f.bold?'700':'400';tr.append(td);
        }
        body.append(tr);
      }
      table.append(body);display.replaceChildren(table);
      controls.textContent=(height>10||width>8?'Förhandsvisningen visar högst 10 rader och 8 kolumner. ':'')+
        (totals.checked?'Summan omfattar även dolda rader.':'Värden, formler och talformat bevaras.');
      return error?null:extra;
    }
    function apply(){
      if(s!==a.sheet()||book!==a.model()||SheetCommands.viewing)return dialog.close();
      const patches=render();if(!patches)return;
      for(const k of keys){
        const {row,col}=C.coords(k),cell=s.cells[k]||{};
        patches[k]={...cell,fmt:{...cell.fmt,...format(row,col)}};
      }
      a.updateCells(patches);dialog.close();
    }
    render();
  }

  function agenda(){
    const a=SlideUI.toolsContext(),deck=a.deck();
    const entries=deck.slides.flatMap((s,i)=>s.hidden?[]:[{s,i,name:clip(clean(a.title(s)),44)}]);
    if(!entries.length)return notify('Visa minst en bild i bildspelet först.');
    if(deck.slides.length>=350)return notify('Du kan ha högst 350 bilder i en presentation.');
    const {sidebar,display,controls,status,ok}=dialogView('agenda255','Klickbar agenda',
      'Välj upp till åtta bilder. Under bildspelet kan du klicka på varje punkt för att gå till bilden.','Infoga agenda',save);
    const title=node('input'),list=node('div',undefined,'items255');
    title.value='Dagens agenda';title.maxLength=46;title.oninput=render;
    controls.append(field('Rubrik',title));sidebar.append(node('strong','Målbilder'),list,node('strong','Färgtema'));
    let theme=2;
    swatches(sidebar,theme,i=>{theme=i;render()});
    const atStart=toggle(sidebar,'Placera först i bildspelet',true,render);
    for(const entry of entries){
      const label=node('label'),box=node('input');entry.box=box;
      box.type='checkbox';box.checked=list.children.length<8;box.onchange=render;
      label.title=entry.name;
      label.append(box,node('small',String(entry.i+1)),node('span',entry.name));list.append(label);
    }
    const selected=()=>entries.filter(e=>e.box.checked);
    function make(){
      const items=selected(),[,accent,tint,ink,bg]=themes[theme],objects=[],box=shapeFactory(deck,objects);
      const two=items.length>4,n=Math.max(1,Math.ceil(items.length/(two?2:1))),gap=Math.min(19,63/n);
      box(clean(title.value),6,9,87,16,title.value.length>34?27:34,ink,true);
      box('',6.5,25,11,.85,10,accent,false,accent);
      items.forEach((entry,index)=>{
        const x=6+(two&&index>=n?45:0),y=33+gap*(index%n),w=two?42:87;
        const num=String(index+1).padStart(2,'0');
        const text='  '+num+'    '+clip(entry.name,two?28:44);
        box(text,x,y,w,Math.min(14,gap-2),two?16:21,index%2?ink:'#ffffff',true,index%2?tint:accent,
          {middle255:true,jump24:entry.s.path,name:'Gå till '+entry.name,description:'Gå till '+entry.name});
      });
      return {layout:a.slide().layout,bg,bgChanged:true,objects,notes:'',unsupported:0};
    }
    function render(){
      const count=selected().length;
      entries.forEach(e=>e.box.disabled=!e.box.checked&&count>=8);
      ok.disabled=!count||!title.value.trim();
      status.textContent=count+' av 8 länkar valda · Dolda bilder utelämnas';
      preview(display,make(),deck);
    }
    function save(){
      if(a.deck()!==deck||ok.disabled)return;
      const slides=deck.slides.slice(),sl={...make(),path:'ppt/slides/papyra-'+uid()+'.xml'};
      slides.splice(atStart.checked?0:a.index()+1,0,sl);
      dialog.close();a.reorder(slides,sl);
    }
    render();
  }

  const tools={
    word:['Bildspel från text','slide-play',fromText],
    xlsx:['Tabellstilar','table-2',()=>table()],
    pptx:['Klickbar agenda','list-tree',agenda]
  };
  function feature(parent,kind){
    const [label,glyph,run]=tools[kind],b=action(label,run,glyph,'feature255');
    b.append(icon('chevron-right'));parent.append(b);
  }
  function gallery(root,actions,templates){
    const strip=root.querySelector('.gallery254'),switcher=strip.lastElementChild;
    const nav=node('aside',undefined,'source255'),work=node('div',undefined,'home255');
    for(const [i,b] of [...switcher.children].entries()){
      const glyph=i?Zagros253.emblem(['word','xlsx','pptx'][i-1]):icon('layout-grid');
      b.prepend(glyph);
    }
    const shortcuts=root.querySelector('.w24home');
    for(const [i,b] of [...shortcuts.children].entries())b.prepend(icon(['layers','search','archive'][i]));
    root.querySelector('.office-starters-head').textContent='Snabbmallar';
    for(const [i,card] of [...templates.children].entries()){
      const mini=node('span',undefined,'template255 t'+i);mini.setAttribute('aria-hidden','true');
      for(let j=0;j<6;j++)mini.append(node('i'));
      card.prepend(mini);
    }
    const group=node('div',undefined,'gallery254');
    group.append(switcher);nav.append(group,shortcuts);
    const heading=strip.firstElementChild;
    heading.className='brand255';strip.remove();nav.prepend(heading);
    work.append(...root.childNodes);root.append(nav,work);
  }
  return {fromText,table,agenda,tools,feature,gallery};
})();
