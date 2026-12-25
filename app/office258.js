'use strict';
window.Zagros258=(()=>{
  const {action,div,select,windowBox}=Zagros256.ui;
  const L=ZagrosLibrary258;
  const names={word:'Skriv',xlsx:'Kalkyl',pptx:'Presentera'};
  const fmt=n=>n.toLocaleString('sv-SE',{maximumSignificantDigits:12});
  function input(label,value='',size=80){
    const el=node('input');el.value=value;el.setAttribute('aria-label',label);el.maxLength=size;return el;
  }
  function field(text,el){
    const label=node('label',undefined,'field257');
    label.append(node('span',text),el);return label;
  }
  function preview(t,p=t.palette,i=0,deck=L.wide){
    const host=div('preview258 '+t.kind);host.inert=true;
    if(t.kind==='pptx')host.append(SlideUI.board(L.slide(t,p,i,deck),'preview',deck));
    if(t.kind==='word'){
      const paper=div('page258');paper.innerHTML=L.paper(t,p);host.append(paper);
    }
    if(t.kind==='xlsx'){
      const s=L.sheet(t,p),engine=SheetCalc.engine({sheets:[s]}),table=node('table');
      for(let r=1;r<=10;r++){
        const row=table.insertRow();
        for(let c=1;c<=(r<3?1:5);c++){
          const key=SheetCalc.address(r,c),cell=s.cells[key],td=row.insertCell();
          const v=cell.formula?engine(s,key).value:cell.value;
          if(r<3)td.colSpan=5;
          td.textContent=typeof v==='number'?(cell.fmt.num===10?fmt(v*100)+' %':fmt(v)+(cell.fmt.code?' kr':'')):v;
          Object.assign(td.style,{background:cell.fmt.fill,color:cell.fmt.color,fontWeight:cell.fmt.bold?'650':'400'});
        }
      }
      host.append(table);
    }
    return host;
  }
  function open(kind){
    $('suiteHome').click();
    body.querySelector('.gallery254 [data-mode="'+kind+'"]')?.click();
    body.querySelector('.find258')?.focus();
  }
  function entry(kind){
    const strip=div('entry258');
    strip.append(action('Fler mallar i '+names[kind],()=>open(kind),'layout-grid'));
    for(const t of L.catalog.filter(t=>t.kind===kind).slice(-6).reverse()){
      const b=action('',()=>detail(t));b.title=t.name;b.setAttribute('aria-label','Förhandsvisa '+t.name);
      b.append(preview(t));strip.append(b);
    }
    body.append(strip);
  }
  function gallery(root,filter){
    const work=root.querySelector('.home255'),area=div('library258'),bar=div('filters258'),grid=div('grid258');
    const search=input('Sök mallar'),count=node('strong'),all=action('',()=>{expanded=!expanded;draw()}),
      category=select('Kategori',[['','Alla kategorier'],['Skola','Skola'],['Arbete','Arbete'],['Privat','Privat'],['recent',window.ZagrosDanish?'Nye skabeloner':'Nya mallar'],['stars','Favoriter']]);
    search.type='search';search.placeholder='Sök mallar';search.className='find258';
    let expanded=false,stars=[];
    try{const saved=JSON.parse(getItem('stars258'));if(Array.isArray(saved))stars=saved}catch{}
    const recents=action('Mina dokument',()=>{root.querySelector('.library-filters input').focus();root.querySelector('.office-home-heading').scrollIntoView({block:'start'})},'folder-open');
    root.querySelector('.w24home').prepend(recents);
    root.querySelector('.w24home').append(action('Språk / Sprog',Zagros259.language,'type'));
    function draw(){
      const q=search.value.trim().toLocaleLowerCase('sv'),kind=filter.value;
      const list=L.catalog.filter(t=>(!kind||t.kind===kind)&&(!category.value||category.value===t.category||
        category.value==='recent'&&t.i>=9||category.value==='stars'&&stars.includes(t.id))&&[names[t.kind],...t.data.flat(2)].join(' ').toLocaleLowerCase('sv').includes(q))
        .sort((a,b)=>((a.i+3)%12)-((b.i+3)%12));
      count.textContent='Mallar · '+list.length;
      grid.replaceChildren();
      for(const t of list.slice(0,kind||expanded||q||category.value?list.length:6)){
        const outer=div('tile258'),b=action('',()=>detail(t)),info=div('caption258');
        b.setAttribute('aria-label','Förhandsvisa '+t.name);b.dataset.template=t.id;
        if(t.i>=9)outer.classList.add('fresh259');
        const caption=div('tileText2510');caption.append(node('span',t.name),node('small',names[t.kind]+'  ·  '+t.category));
        info.append(Zagros253.emblem(t.kind),caption);
        const star=action('',()=>{
          stars=stars.includes(t.id)?stars.filter(id=>id!==t.id):[...stars,t.id];
          setItem('stars258',JSON.stringify(stars));sync();
          if(category.value==='stars'){draw();category.focus()}
        },'star256','star258');
        function sync(){
          star.title=(stars.includes(t.id)?'Ta bort från favoriter':'Lägg till i favoriter')+' · '+t.name;
          star.setAttribute('aria-label',star.title);star.setAttribute('aria-pressed',String(stars.includes(t.id)));
        }
        sync();b.append(preview(t),info);outer.append(b,star);grid.append(outer);
      }
      if(!list.length)grid.append(node('p',category.value==='stars'?'Markera stjärnan vid en mall för att spara den här.':'Inga mallar matchar sökningen.'));
      all.hidden=!!kind||list.length<=6||!!q||!!category.value;
      all.textContent=expanded?'Visa färre':'Visa alla '+list.length;
    }
    filter.addEventListener('change',()=>{expanded=false;draw();work.scrollTop=0});
    search.oninput=category.onchange=draw;bar.append(count,all,search,category);area.append(bar,grid);
    work.querySelector('.office-starters-head').before(area);draw();
  }
  function swatches(top,initial,update){
    const row=div('swatches258');
    for(const [j,[name,,color]] of L.palettes.entries()){
      const b=action('',()=>{sync(j);update(j)});
      b.style.setProperty('--swatch',color);b.title=name;b.setAttribute('aria-label',name);row.append(b);
    }
    function sync(j){[...row.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(j===k)))}
    top.append(row);sync(initial);return sync;
  }
  function detail(t){
    let p=t.palette,i=0;
    const {main,top,status,ok,bottom}=windowBox(t.name,'detail258','Skapa',async()=>{
      if(!name.value.trim())return;
      ok.disabled=true;await L.create(t,p,name.value.trim());
    });
    const name=input('Filnamn',t.name,110);
    name.oninput=()=>ok.disabled=!name.value.trim();
    top.append(name);swatches(top,p,v=>{p=v;draw()});
    const nav=div('switch257');
    if(t.kind==='pptx'){
      for(let j=0;j<4;j++)nav.append(action('Bild '+(j+1),()=>{i=j;draw()}));
      top.append(nav);
    }
    function draw(){
      main.replaceChildren(preview(t,p,i));
      [...nav.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    }
    status.textContent=names[t.kind]+' · '+t.category+' · '+({word:'Fyll i hakparenteserna via Infoga → Fyll i fält',xlsx:'Med formler och exempelvärden',pptx:'4 bilder med talaranteckningar'})[t.kind];
    bottom.insertBefore(action('Alla mallar',()=>open(t.kind)),status.nextSibling);
    draw();name.focus();name.select();
  }
  function fill(){
    const token=/\[([\p{L}][\p{L}\p{M}\d ._-]{0,59})\]/gu;
    const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT),matches=[],map=new Map(),source=doc;
    while(w.nextNode()){
      const n=w.currentNode;if(n.parentElement.closest('[contenteditable=false],del,script,style'))continue;
      const tokens=[...n.data.matchAll(token)];if(!tokens.length)continue;
      matches.push([n,n.data]);
      for(const [,key] of tokens){
        if(!map.has(key))map.set(key,{el:input(key,'',300),count:0});
        map.get(key).count++;
      }
      if(map.size>100)return message('Fyll i fält','Arbeta med högst 100 olika fält åt gången.');
    }
    if(!map.size)return message('Fyll i fält','Skriv fältnamn inom hakparenteser i dokumentet, till exempel [Namn] eller [Datum]. Använd samma teckenformat i hela fältet.');
    const {main,top,ok,status}=windowBox('Fyll i fält','fill258','Uppdatera dokument',apply);
    top.append(node('span','Samma fält fylls i överallt. Tomma fält lämnas kvar i dokumentet.'));
    const form=div('setup257'),view=div('view257');main.append(form,view);
    for(const [key,{el,count}] of map){
      el.oninput=draw;form.append(field(key+(count>1?' · '+count+' st':''),el));
    }
    const replace=text=>text.replace(token,(s,k)=>map.get(k).el.value.trim()||s);
    function draw(){
      const n=[...map.values()].filter(x=>x.el.value.trim()).length;
      status.textContent=n+' av '+map.size+' fält ifyllda';ok.disabled=!n;
      view.replaceChildren(node('strong','Förhandsvisning'));
      for(const [,text] of matches.slice(0,40))view.append(node('p',replace(text)));
      if(matches.length>40)view.append(node('small','Visar de första 40 textavsnitten.'));
    }
    function apply(){
      if(source!==doc||!ed.isContentEditable||matches.some(([n,v])=>!ed.contains(n)||v!==n.data))
        return message('Fyll i fält','Dokumentet har ändrats eller är skrivskyddat. Öppna verktyget igen i redigeringsläge.');
      for(const [n,v] of matches)n.data=replace(v);
      dialog.close();changed();ed.focus();
    }
    draw();form.querySelector('input').focus();
  }
  function scenarios(a=OfficeStudio.sheetApi()){
    if(!a)return;
    const s=a.sheet(),book=a.model(),cells=s.cells,first=a.start(),preset=L.catalog.find(t=>t.kind==='xlsx'&&t.name===cells.A1?.value);
    const key=input('Indatacell',cells[first]?.formula?'' : Number.isFinite(cells[first]?.value)?first:'',10),
      out=input('Resultatcell',cells[first]?.formula?first:'',10),options=input('Alternativa värden','',260);
    key.value||=preset?.data[8]||'';out.value||=preset?.data[9]||'';
    const {main,top,status,ok}=windowBox('Jämför scenarier','what258','Använd valt värde',apply);
    top.append(field('Indatacell',key),field('Resultatcell med formel',out),field('Alternativa värden · separera med semikolon',options));
    options.placeholder='10; 12,5; 15';
    const address=el=>el.value.trim().toUpperCase();
    let picked=null;
    function propose(){
      const c=cells[address(key)];
      if(!c?.formula&&Number.isFinite(c?.value)){
        options.value=(c.value?[.8,.9,1.1,1.2].map(n=>Number.isInteger(c.value)&&Math.abs(c.value)>=5?Math.round(c.value*n):Number((c.value*n).toPrecision(10))):[-2,-1,1,2]).map(n=>String(n).replace('.',',')).join('; ');
      }
    }
    function render(){
      const k=address(key),o=address(out),c=cells[k];
      picked=null;ok.disabled=true;main.replaceChildren();status.textContent='Inga ändringar har gjorts.';
      const stop=msg=>{main.replaceChildren(node('p',msg,'warning257'))};
      if(!Number.isFinite(c?.value)||c.formula||a.readOnly(s,k)||s.validations?.[k]||s.sparklines?.[k])
        return stop('Ange en redigerbar talcell utan formel eller dataverifiering, till exempel B4.');
      if(!cells[o]?.formula)return stop('Ange en resultatcell som innehåller en formel på samma blad.');
      const values=options.value.split(';').map(x=>SheetCalc.input(x.trim()).value);
      if(values.length>12||!values.every(Number.isFinite))return stop('Ange 1–12 tal. Använd semikolon mellan talen.');
      const copy={...s,cells:{...cells}},tmp={...book,sheets:book.sheets.map(sh=>sh===s?copy:sh)};
      const data=[c.value,...values].map(v=>{
        copy.cells[k]={...c,value:v};
        const r=SheetCalc.engine(tmp)(copy,o);
        return r.error||!Number.isFinite(r.value)?null:r.value;
      });
      if(data[0]===null)return stop('Formeln måste kunna beräknas till ett tal.');
      const row=(el,items)=>{for(const text of items)el.append(node('span',text));main.append(el)};
      row(div('head258'),['Alternativ',k+' · Värde',o+' · Resultat','Skillnad']);
      row(div('base258'),['Nuvarande',fmt(c.value),fmt(data[0]),'—']);
      const max=Math.max(...data.map(x=>Math.abs(x||0)),1);
      values.forEach((v,j)=>{
        const value=data[j+1],b=action('',()=>{
          picked={k,v};ok.disabled=false;
          for(const el of main.querySelectorAll('button'))el.setAttribute('aria-pressed',String(b===el));
          status.textContent='Ändra '+k+' från '+fmt(c.value)+' till '+fmt(v)+'.';
        });
        b.disabled=value===null||v===c.value;
        b.style.setProperty('--bar',Math.abs(value||0)/max*100+'%');
        row(b,['Scenario '+(j+1),fmt(v),value===null?'Formelfel':fmt(value),value===null?'—':fmt(Number((value-data[0]).toPrecision(12)))]);
      });
      status.textContent='Välj en rad för att ändra '+k+'. Värden visas som tal utan cellformat.';
    }
    function apply(){
      if(!picked||a.model()!==book||a.sheet()!==s)return dialog.close();
      const {k,v}=picked;
      a.updateCells({[k]:{...cells[k],value:v,edited:true}});dialog.close();
    }
    key.onchange=()=>{propose();render()};key.oninput=out.oninput=options.oninput=render;propose();render();
  }
  function insertSlides(){
    const a=SlideUI.toolsContext(),deck=a.deck(),base=a.slide(),list=L.catalog.filter(t=>t.kind==='pptx');
    const {main,top,status,ok}=windowBox('Bilder från mall','insert258','Infoga',apply);
    const type=select('Presentationsmall',list.map((t,i)=>[String(i),t.name]));
    let t=list[0],p=t.palette;
    top.append(type);
    const sync=swatches(top,p,v=>{p=v;draw()});
    const selected=new Set();
    function refresh(){
      const full=deck.slides.length+selected.size>350;
      status.textContent=full?'Presentationer får ha högst 350 bilder.':selected.size+' valda · Infogas efter bild '+(a.index()+1)+' i mallens ordning.';
      ok.disabled=full||!selected.size;
    }
    function draw(){
      main.replaceChildren();
      for(let i=0;i<4;i++){
        const b=action('',()=>{
          if(selected.has(i))selected.delete(i);else selected.add(i);
          b.setAttribute('aria-pressed',String(selected.has(i)));refresh();
        });
        b.append(preview(t,p,i,deck),node('span',['Titel','Berättelse','Tre punkter','Avslutning'][i]));
        b.setAttribute('aria-pressed',String(selected.has(i)));main.append(b);
      }
      refresh();
    }
    function apply(){
      if(a.deck()!==deck||a.slide()!==base||ok.disabled)return;
      const slides=deck.slides.slice(),added=L.pages(t,p,deck,base,[...selected].sort());
      slides.splice(a.index()+1,0,...added);dialog.close();a.reorder(slides,added[0]);
    }
    type.onchange=()=>{t=list[+type.value];p=t.palette;sync(p);selected.clear();draw()};draw();
  }
  const tools={word:['Fyll i fält','fields257',fill],xlsx:['Jämför scenarier','chart-no-axes-column',()=>scenarios()],pptx:['Bilder från mall','layout-grid',insertSlides]};
  function feature(host,kind){
    const [label,glyph,run]=tools[kind],b=action(label,run,glyph,'tool257');
    b.append(icon('chevron-right'));host.append(b);
  }
  return {open,entry,gallery,fill,scenarios,insertSlides,feature,tools};
})();
