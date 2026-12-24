'use strict';
window.Zagros257=(()=>{
  const {action,div,select,toggle,windowBox}=Zagros256.ui;
  glyphs.fields257=[['rect',{x:3,y:3,width:18,height:18,rx:3}],['path',{d:'M7 8h10M7 12h3m4 0h3M7 16h6'}]];
  glyphs.series257=[['rect',{x:3,y:5,width:18,height:16,rx:3}],['path',{d:'M8 3v4m8-4v4M3 10h18M7 14h2m3 0h1m3 0h1M7 17h2m3 0h1'}]];
  glyphs.shows257=[['rect',{x:3,y:3,width:18,height:13,rx:2}],['path',{d:'M10 7v5l5-2.5ZM12 16v4m-5 1h10'}]];
  const field=(title,control)=>{
    const label=node('label',undefined,'field257');
    label.append(node('span',title),control);control.setAttribute('aria-label',title);return label;
  };
  function input(value='',limit=80,type='text'){
    const el=node('input');el.type=type;el.maxLength=limit;el.value=value;return el;
  }
  function loadList(key){
    try{const items=JSON.parse(getItem(key));if(Array.isArray(items))return items}catch{}
    return [];
  }
  function writeList(key,items){
    const value=JSON.stringify(items);setItem(key,value);
    return getItem(key)===value;
  }
  function workspace(dock){
    const box=div('apps257');
    for(const [kind,name] of [['word','Skriv'],['xlsx','Kalkyl'],['pptx','Presentera']]){
      const b=action('',()=>{
        $('suiteHome').click();
        const tab=body.querySelector('.gallery254 [data-mode="'+kind+'"]');
        tab?.click();body.querySelector('.launcher.'+kind)?.focus();
      });
      b.title=name+' · Mallar och dokument';b.setAttribute('aria-label',b.title);
      b.dataset.kind=kind;b.append(Zagros253.emblem(kind));box.append(b);
    }
    dock.prepend(box);
  }
  function palette(wrap,items,run){
    const key='commands257-'+fileKind(doc),history=loadList(key),row=div('recent257');
    const recent=history.map(name=>items.find(x=>x.scope!=='Dokument'&&x.name===name)).filter(Boolean);
    if(recent.length){
      row.append(node('span','Senaste'));
      for(const entry of recent.slice(0,3)){
        const b=action(entry.label,()=>run(entry),entry.glyph);b.title=entry.label;row.append(b);
      }
    }
    wrap.querySelector('.palette-scopes').after(row);
    return {
      filter:(scope,query)=>{row.hidden=!!query||scope!=='Alla'||!recent.length},
      remember(entry){
        if(entry.scope!=='Dokument')writeList(key,[entry.name,...history.filter(n=>n!==entry.name)].slice(0,6));
      }
    };
  }

  const starters=[
    ['Lektionsplanering','# {{Ämne}}\n{{Klass}}  ·  {{Datum}}\n## Mål för lektionen\n{{Mål}}\n## Gör så här\n{{Uppgift}}\n## Avslutning\n{{Avslutning}}'],
    ['Mötesanteckningar','# {{Möte}}\n{{Datum}}  ·  {{Plats}}\n## Deltagare\n{{Deltagare}}\n## Beslut\n{{Beslut}}\n## Nästa steg\n{{Ansvarig}} följer upp {{Åtgärd}} senast {{Deadline}}.'],
    ['Inbjudan','# Välkommen till {{Aktivitet}}\nHej {{Namn}}!\nVi träffas {{Datum}} kl. {{Tid}} i {{Lokal}}.\nMeddela {{Kontaktperson}} om du kan komma.\nVi ses på {{Aktivitet}}!'],
    ['Återkoppling','# Återkoppling på {{Uppgift}}\nHej {{Namn}}!\n## Det här fungerar bra\n{{Styrka}}\n## Nästa steg\n{{Utvecklingsområde}}\n## Pröva själv\n{{Övning}}']
  ];
  function templates(){
    remember();
    const source=doc,selection=range&&ed.contains(range.commonAncestorContainer)?range.cloneRange():null;
    const excerpt=selection&&!selection.collapsed?selection.toString():plain();
    const key='templates257',saved=loadList(key).filter(x=>typeof x.name==='string'&&typeof x.text==='string');
    const {top,main,bottom,status,ok}=windowBox('Fältmallar','templates257','Skapa dokument',()=>apply(false));
    const pick=select('Välj mall',[]),name=input('',65),text=node('textarea'),controls=div('setup257'),
      fields=div('fields257'),paper=div('paper257'),view=div('view257'),edit=div('edit257'),values=new Map();
    const saveButton=action('Spara mall',save,'download'),remove=action('Ta bort',drop,'trash-2'),
      insert=action('Infoga i dokument',()=>apply(true),'plus');
    text.maxLength=12000;text.rows=7;text.spellcheck=true;
    const fill=action('Fyll i',()=>mode(false)),design=action('Redigera mall',()=>mode(true));
    const tabs=div('switch257');tabs.append(fill,design);top.append(pick,tabs);
    const manage=div('manage257');manage.append(saveButton,remove);
    edit.append(field('Mallnamn',name),field('Malltext',text),node('p','Skriv {{Namn}} för ett fält. Börja en rad med # för titel eller ## för underrubrik. Bara malltexten sparas lokalt.','hint256'),manage);
    controls.append(fields,edit);view.append(paper);main.append(controls,view);
    bottom.insertBefore(insert,ok);
    let editing=false,names=[],valid=true;
    const pattern=/\{\{([^{}\r\n]{1,60})\}\}/g;
    function populate(id){
      pick.replaceChildren();
      starters.forEach(([label],i)=>pick.add(new Option(label,'b'+i)));
      saved.forEach(({name},i)=>pick.add(new Option('Min mall · '+name,'s'+i)));
      pick.add(new Option('Ny tom mall','new'));
      if(excerpt.trim()&&excerpt.length<=12000)pick.add(new Option(selection&&!selection.collapsed?'Från markeringen':'Från dokumentets text','current'));
      pick.value=id;
    }
    function mode(on){
      editing=on;fields.hidden=on;edit.hidden=!on;
      design.setAttribute('aria-pressed',String(on));fill.setAttribute('aria-pressed',String(!on));render();
    }
    function load(){
      const id=pick.value,item=saved[Number(id.slice(1))];
      const data=id[0]==='s'?[item.name,item.text]:id[0]==='b'?starters[Number(id.slice(1))]:['',id==='current'?excerpt:''];
      name.value=data[0];text.value=data[1];values.clear();remove.disabled=id[0]!=='s';rebuild();mode(id==='new'||id==='current');
    }
    function rebuild(){
      const matches=[...text.value.matchAll(pattern)];
      names=[...new Set(matches.map(m=>m[1].trim()))];
      valid=!/\{\{|\}\}/.test(text.value.replace(pattern,''))&&!names.includes('')&&names.length<=32&&matches.length<=100;
      fields.replaceChildren();
      if(valid)for(const label of names){
        const el=input(values.get(label)||'',500);el.placeholder=label;
        el.oninput=()=>{values.set(label,el.value);render()};fields.append(field(label,el));
      }
      if(!fields.children.length)fields.append(node('p','Välj Redigera mall för att lägga in fält.','hint256'));
      render();
    }
    function render(){
      const missing=names.filter(n=>!values.get(n)?.trim()).length;
      paper.replaceChildren();
      for(const line of text.value.split('\n')){
        const tag=line.startsWith('## ')?'h2':line.startsWith('# ')?'h1':'p',p=node(tag);
        const raw=line.replace(/^#{1,2} /,'');let start=0;
        for(const m of raw.matchAll(pattern)){
          const id=m[1].trim(),value=values.get(id);
          p.append(raw.slice(start,m.index),value?.trim()?value:node('mark',id||'?'));
          start=m.index+m[0].length;
        }
        p.append(raw.slice(start));if(!raw)p.append(node('br'));paper.append(p);
      }
      const empty=!text.value.trim();
      saveButton.disabled=!valid||empty||!name.value.trim();
      ok.disabled=!valid||!!missing||empty;insert.disabled=ok.disabled||!ed.isContentEditable;
      status.textContent=!valid?'Använd upp till 32 fältnamn och 100 fält, till exempel {{Namn}}.':empty?'Skriv en malltext.':
        editing?'Förhandsvisning · '+names.length+' fält':missing?(names.length-missing)+' av '+names.length+' fält ifyllda':'Klar att använda';
    }
    function save(){
      const item={name:name.value.trim(),text:text.value},i=pick.value[0]==='s'?Number(pick.value.slice(1)):-1;
      if(saved.some((x,j)=>j!==i&&x.name.toLowerCase()===item.name.toLowerCase())){status.textContent='Välj ett annat mallnamn.';return}
      const next=saved.slice();next[i<0?next.length:i]=item;
      if(!writeList(key,next)){status.textContent='Kunde inte spara mallen lokalt.';return}
      saved.splice(0,saved.length,...next);populate('s'+(i<0?next.length-1:i));remove.disabled=false;mode(false);
      status.textContent='Mallen sparades på datorn.';
    }
    function drop(){
      if(pick.value[0]!=='s')return;
      const i=Number(pick.value.slice(1)),item=saved[i];
      if(!confirm('Ta bort mallen ”'+item.name+'”?'))return;
      const next=saved.filter(x=>x!==item);
      if(!writeList(key,next)){status.textContent='Kunde inte ta bort mallen.';return}
      saved.splice(0,saved.length,...next);populate('b0');load();
    }
    function apply(inPlace){
      if(doc!==source||ok.disabled)return;
      const html=paper.innerHTML;dialog.close();
      if(inPlace){range=selection;insertHTML(html);return}
      return addDoc(makeDoc((paper.querySelector('h1')?.textContent||name.value||'Nytt dokument').slice(0,130),html));
    }
    name.oninput=render;text.oninput=rebuild;pick.onchange=load;populate('b0');load();
  }

  const day=86400000;
  const iso=d=>d.toISOString().slice(0,10);
  const localToday=()=>{const d=new Date();return iso(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())))};
  // Keep the original day of the month when traversing shorter months.
  function seriesDate(first,unit,offset){
    const d=new Date(first);
    if(unit==='months'){
      d.setUTCMonth(d.getUTCMonth()+offset,1);
      const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
      d.setUTCDate(Math.min(first.getUTCDate(),last));
    }else if(unit==='weekday'){
      const sign=offset<0?-1:1;
      d.setUTCDate(d.getUTCDate()+Math.trunc(offset/5)*7);
      let left=Math.abs(offset%5);
      while(left){d.setUTCDate(d.getUTCDate()+sign);if(d.getUTCDay()%6)left--}
    }else d.setUTCDate(d.getUTCDate()+offset*(unit==='weeks'?7:1));
    return d;
  }
  function series(a=OfficeStudio.sheetApi()){
    if(!a)return;
    const s=a.sheet(),book=a.model(),C=SheetCalc;
    const {r1,r2,c1,c2}=a.bounds(),start=C.address(r1,c1);
    const {main,status,ok,top}=windowBox('Fyll serie','series257','Fyll celler',apply);
    const kind=select('Typ av serie',[['number','Tal'],['days','Dagar'],['weekday','Vardagar'],['weeks','Veckor'],['months','Månader']]);
    const direction=select('Riktning',[['down','Nedåt'],['right','Åt höger']]);
    const count=input(Math.max(r2-r1+1,c2-c1+1, r2===r1&&c1===c2?10:1),4,'number'),step=input('1',24);
    const initial=input('1',24),date=input(localToday(),12,'date'),controls=div('setup257'),view=div('view257');
    count.min=1;count.max=1000;count.required=true;direction.value=c2-c1>r2-r1?'right':'down';
    const numberField=field('Startvärde',initial),dateField=field('Startdatum',date);
    const hint=node('p','Endast tomma celler fylls. Hela serien kan ångras med Ctrl+Z.','hint256');
    top.append(kind,direction,node('strong','Från '+start));
    controls.append(numberField,dateField,field('Steglängd',step),field('Antal celler',count),hint);main.append(controls,view);
    const decimal=v=>/^[+-]?(?:\d+(?:[,.]\d*)?|[,.]\d+)$/.test(v.trim())?Number(v.replace(',','.')):NaN;
    const origin=Date.UTC(book.date1904?1904:1899,book.date1904?0:11,book.date1904?1:30);
    const zones=[...s.merges,...(s.tables||[]).map(t=>t.ref)].filter(Boolean).map(ref=>C.area(...ref.split(':')));
    function render(){
      const numbers=kind.value==='number',down=direction.value==='down',n=Number(count.value),by=decimal(step.value);
      numberField.hidden=!numbers;dateField.hidden=numbers;
      hint.textContent=(kind.value==='weekday'?'Vardagar avser måndag till fredag, även röda dagar. ':'')+
        'Endast tomma celler fylls. Ctrl+Z ångrar hela serien.';
      ok.disabled=true;view.replaceChildren();
      function stop(msg){status.textContent=msg;view.append(node('p',msg,'warning257'));return null}
      if(SheetCommands.viewing||s.locked)return stop('Välj ett redigerbart blad.');
      if(!count.validity.valid||!Number.isInteger(n))return stop('Ange mellan 1 och 1 000 celler.');
      if(r1+(down?n-1:0)>1048576||c1+(down?0:n-1)>16384)return stop('Serien ryms inte i bladet.');
      if(!Number.isFinite(by)||(!numbers&&(!Number.isInteger(by)||Math.abs(by)>10000)))return stop('Kontrollera steglängden. Datum kräver heltal upp till 10 000.');
      const first=decimal(initial.value),base=date.valueAsDate;
      if(numbers&&!Number.isFinite(first))return stop('Ange ett startvärde med siffror.');
      if(!numbers&&!base)return stop('Välj ett giltigt startdatum.');
      if(kind.value==='weekday'&&base.getUTCDay()%6===0)return stop('Välj en vardag som startdatum.');
      // Add decimal steps as scaled integers before converting to worksheet numbers.
      const parts=[initial.value,step.value].map(text=>text.trim().split(/[,.]/));
      const places=Math.max(...parts.map(p=>p[1]?.length||0));
      const scaled=([whole,fraction=''])=>BigInt(whole+fraction.padEnd(places,'0'));
      const [from,delta]=numbers?parts.map(scaled):[0n,0n];
      const rows=div('rows257'),head=div('seriesRow257'),patches={};
      head.append(node('strong','Cell'),node('strong',numbers?'Värde':'Datum'),node('strong',numbers?'':'Veckodag'));rows.append(head);
      const weekday=new Intl.DateTimeFormat('sv-SE',{weekday:'long',timeZone:'UTC'});
      let end=start;
      for(let i=0;i<n;i++){
        const r=r1+(down?i:0),c=c1+(down?0:i),key=C.address(r,c),cell=s.cells[key]||{};
        end=key;
        if(a.readOnly(s,key)||cell.formula||cell.value!=null&&cell.value!==''||cell.cached!=null||
          s.validations?.[key]||s.sparklines?.[key]||zones.some(z=>r>=z.r1&&r<=z.r2&&c>=z.c1&&c<=z.c2))
          return stop(key+' är inte ledig. Välj en annan startcell eller kortare serie.');
        const d=numbers?null:seriesDate(base,kind.value,i*by);
        if(d&&(!Number.isFinite(+d)||+d<origin||d.getUTCFullYear()>9999||!book.date1904&&+d<Date.UTC(1900,2,1)))
          return stop('Datumet ligger utanför intervallet för den här arbetsboken.');
        const value=numbers?Number(String(from+BigInt(i)*delta)+'e-'+places):(+d-origin)/day;
        if(numbers&&Number(value.toPrecision(15))!==value)return stop('Begränsa talen till 15 värdesiffror.');
        patches[key]={...cell,edited:true,value,type:'n',fmt:{...cell.fmt,code:'',num:numbers?0:14}};
        if(i<10||i===n-1){
          if(i===n-1&&n>11)rows.append(node('p','…','more257'));
          const row=div('seriesRow257');
          row.append(node('span',key),node('b',numbers?String(value).replace('.',','):iso(d)),node('span',numbers?'':weekday.format(d)));rows.append(row);
        }
      }
      view.append(rows);status.textContent=start+(n>1?':'+end:'')+' · '+n+(n===1?' cell':' celler');ok.disabled=false;return patches;
    }
    function apply(){
      if(a.sheet()!==s||a.model()!==book)return dialog.close();
      const patches=render();if(!patches)return;
      a.updateCells(patches);dialog.close();
    }
    for(const el of [kind,direction,count,step,date,initial])el.oninput=render;
    render();
  }

  function shows(){
    const a=SlideUI.toolsContext(),deck=a.deck();
    const available=deck.slides.filter(sl=>!sl.hidden);
    if(!available.length)return notify('Visa minst en bild för att skapa ett bildurval.');
    const {box,top,main,status,ok}=windowBox('Egna bildspel','shows257','Starta bildspel',play);
    const lists=deck.shows257||[],pick=select('Bildurval',[['','Nytt urval'],...lists.map((x,i)=>[String(i),x.name])]),
      name=input('Mitt bildspel',64),side=div('setup257'),items=div('items257'),view=div('view257'),
      preview=div('slide257'),row=div('move257'),counter=node('span');
    const up=action('Upp',()=>move(-1),'arrow-up'),down=action('Ned',()=>move(1),'arrow-down');
    const saveBtn=action('Spara urval',save,'download'),remove=action('Ta bort',drop,'trash-2');
    let presenter=false,loop=false,ordered=[],selected=new Set(),active;
    top.append(pick,name,saveBtn,remove);name.setAttribute('aria-label','Namn på bildurval');
    const batch=div('manage257');
    batch.append(action('Markera alla',()=>{selected=new Set(ordered);render()}),action('Avmarkera alla',()=>{selected.clear();render()}));
    side.append(batch,items);row.append(counter,up,down);
    view.append(preview,row,toggle('Föredragshållarvy',false,b=>presenter=b),toggle('Börja om efter sista bilden',false,b=>loop=b));
    main.append(side,view);
    box.insertBefore(node('p','Välj bilder och ordning för din publik. Sparade urval följer med i PPTX-filen. Dolda bilder utelämnas.','hint256'),top);
    function load(){
      const set=lists[pick.value],lookup=new Map(available.map(sl=>[sl.path,sl]));
      selected=new Set(set?set.paths.map(path=>lookup.get(path)).filter(Boolean):available);
      ordered=[...selected,...available.filter(sl=>!selected.has(sl))];active=ordered[0];
      name.value=set?.name||'Mitt bildspel';remove.disabled=!set;render();
    }
    function refresh(){
      const i=ordered.indexOf(active);
      up.disabled=i===0;down.disabled=i===ordered.length-1;
      const board=SlideUI.board(active,'preview',deck);board.inert=true;preview.replaceChildren(board);
      counter.textContent='Originalbild '+(deck.slides.indexOf(active)+1);
      status.textContent=selected.size+' av '+available.length+' bilder valda';
      ok.disabled=!selected.size;saveBtn.disabled=!selected.size||!name.value.trim();
    }
    function move(step){
      const i=ordered.indexOf(active);ordered.splice(i,1);ordered.splice(i+step,0,active);render();
    }
    function render(){
      items.replaceChildren();
      for(const sl of ordered){
        const index=deck.slides.indexOf(sl)+1,title=a.title(sl),line=div('pick257'),check=node('input');
        check.type='checkbox';check.checked=selected.has(sl);check.setAttribute('aria-label','Ta med bild '+index);
        check.onchange=()=>{if(check.checked)selected.add(sl);else selected.delete(sl);refresh()};
        const b=action(title,()=>{
          active=sl;for(const btn of items.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn===b));refresh();
        });
        b.title=title;b.setAttribute('aria-pressed',String(active===sl));b.prepend(node('small',index));line.append(check,b);items.append(line);
      }
      refresh();items.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }
    function paths(){return ordered.filter(sl=>selected.has(sl)).map(sl=>sl.path)}
    function commit(next){
      if(a.deck()!==deck)return dialog.close();
      PapyraSuite.commit({...deck,shows257:next,showsChanged257:true});dialog.close();
    }
    function save(){
      const label=name.value.trim(),index=pick.value===''?-1:Number(pick.value);
      if(!label||!selected.size)return;
      if(lists.some((x,i)=>i!==index&&x.name.toLowerCase()===label.toLowerCase())){status.textContent='Namnet används redan.';return}
      const next=lists.slice();next[index<0?next.length:index]={name:label,paths:paths(),id:lists[index]?.id};commit(next);
      notify('Urvalet är sparat i utkastet. Spara som PPTX för att ta med det.');
    }
    function drop(){
      if(pick.value!==''&&confirm('Ta bort bildurvalet ”'+lists[pick.value].name+'”? Bilderna finns kvar.'))commit(lists.filter((x,i)=>i!==Number(pick.value)));
    }
    function play(){
      if(a.deck()!==deck||!selected.size)return;
      dialog.close();SlideUI.presentFrom(0,{paths257:paths(),presenter,loop});
    }
    pick.onchange=load;name.oninput=()=>{saveBtn.disabled=!selected.size||!name.value.trim()};
    if(lists.length)pick.value='0';load();
  }
  const tools={
    word:['Fältmallar','fields257',templates],
    xlsx:['Fyll serie','series257',()=>series()],
    pptx:['Egna bildspel','shows257',shows]
  };
  function feature(host,kind){
    const [label,glyph,run]=tools[kind],b=action(label,run,glyph,'tool257');
    b.append(icon('chevron-right'));host.append(b);
  }
  return {templates,series,shows,tools,workspace,feature,palette};
})();
