'use strict';
window.Zagros256=(()=>{
  glyphs['timer256']=[['circle',{cx:12,cy:14,r:8}],['path',{d:'M9 2h6m-3 0v4m0 8 3-4m3-2 2-2'}]];
  glyphs['compare256']=[['path',{d:'M3 4h7v16H3z M14 4h7v16h-7z M5.5 9h2 M5.5 13h2 M16.5 9h2 M16.5 16h2'}]];
  glyphs['star256']=[['path',{d:'m12 2 3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z'}]];
  const action=(text,fn,glyph,cls='')=>{
    const b=button(text,protect(fn),cls,glyph);b.type='button';return b;
  };
  const div=cls=>node('div',undefined,cls);
  const sv=s=>String(s).toLocaleLowerCase('sv-SE');
  function select(label,entries){
    const sel=node('select');sel.setAttribute('aria-label',label);
    for(const [key,text] of entries)sel.add(new Option(text,key));
    return sel;
  }
  function toggle(label,checked,run){
    const box=node('input'),el=node('label',undefined,'switch256');
    box.type='checkbox';box.checked=checked;box.onchange=()=>run(box.checked);
    el.append(box,node('span',label));return el;
  }
  function windowBox(title,kind,submit,save){
    const host=section(title),box=div('studio255 work256 '+kind),top=div('options256'),main=div('surface256'),
      bottom=div('foot256'),status=node('span'),ok=action(submit,save,null,'primary');
    status.setAttribute('role','status');
    bottom.append(status,action('Stäng',()=>dialog.close()),ok);box.append(top,main,bottom);host.append(box);
    return {box,top,main,bottom,status,ok};
  }
  const when=ms=>new Date(ms).toLocaleString('sv-SE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

  function filePanel(parent){
    const rail=div('segment256'),area=div('files256'),list=div('recent256'),search=node('input');
    const tools=action('Verktyg',()=>show(false)),files=action('Filer',()=>show(true));
    rail.append(tools,files);parent.append(rail,area);
    search.type='search';search.placeholder='Sök i mina dokument';search.setAttribute('aria-label',search.placeholder);
    let pinned=[];
    try{const p=JSON.parse(getItem('starred256'));if(Array.isArray(p))pinned=p}catch{}
    function render(){
      const items=[{id:doc.id,fileKind:fileKind(doc),name:short($('title').value),updated:Date.now()},
        ...library.filter(d=>d.id!==doc.id).sort((a,b)=>b.updated-a.updated)];
      list.replaceChildren();
      for(const saved of [true,false]){
        const rows=items.filter(d=>pinned.includes(d.id)===saved&&sv(d.name).includes(sv(search.value.trim())));
        if(!rows.length)continue;
        list.append(node('h3',saved?'Fästa':'Senaste'));
        for(const d of rows){
          const row=div('file256'),current=doc.id===d.id;
          const open=action('',async()=>{show(false);if(!current)await choose(d.id)}),copy=node('span');
          copy.append(node('strong',d.name),node('small',current?'Öppet nu':when(d.updated)));
          open.append(Zagros253.emblem(fileKind(d)),copy);open.title=d.name;
          if(current)open.setAttribute('aria-current','page');
          const star=action('',()=>{
            pinned=saved?pinned.filter(id=>id!==d.id):[d.id,...pinned];
            setItem('starred256',JSON.stringify(pinned));render();
            [...list.querySelectorAll('.star256')].find(b=>b.dataset.id===d.id)?.focus();
          },'star256','star256');
          star.title=(saved?'Lossa ':'Fäst ')+d.name;star.dataset.id=d.id;
          star.setAttribute('aria-label',star.title);star.setAttribute('aria-pressed',String(saved));
          row.append(open,star);list.append(row);
        }
      }
      if(!list.children.length)list.append(node('p','Inga träffar.'));
    }
    function show(visible){
      parent.classList.toggle('browse256',visible);parent.scrollTop=0;
      tools.setAttribute('aria-pressed',String(!visible));files.setAttribute('aria-pressed',String(visible));
      area.hidden=!visible;
      if(visible){search.value='';render();search.focus()}
    }
    search.oninput=render;area.append(search,list);
    area.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();show(false);tools.focus()}};
    show(false);
  }

  // Parse saved documents off-screen, keeping only plain text, never external resources.
  function paragraphs(html){
    const t=node('template');t.innerHTML=html;
    t.content.querySelectorAll('script,style,.doc-toc').forEach(e=>e.remove());
    t.content.querySelectorAll('br').forEach(e=>e.replaceWith('\n'));
    t.content.querySelectorAll('p,h1,h2,h3,h4,h5,h6,div,li,blockquote,tr,pre').forEach(e=>e.after('\n'));
    t.content.querySelectorAll('td,th').forEach(e=>e.after('\t'));
    return lines(t.content.textContent);
  }
  const lines=s=>s.split(/\r?\n/).map(x=>x.replace(/\s+/gu,' ').trim()).filter(Boolean);
  function compare(){
    const source=doc,current=paragraphs(ed.innerHTML);
    const points=(doc.recovery||[]).filter(p=>p.kind==='word'&&p.html);
    const other=library.filter(d=>d.id!==doc.id&&fileKind(d)==='word');
    const {box,top,main,status,ok}=windowBox('Jämför texter','compare256','Skapa rapport',report);
    const pick=select('Jämför med',[
      ...points.map((p,i)=>['r'+i,'Tidigare version · '+when(p.time)]),
      ...other.map((d,i)=>['d'+i,d.name]),['paste','Klistra in text …']
    ]);
    const input=node('textarea'),controls=div('compareNav256'),rows=div('diff256'),counter=node('span');
    input.placeholder='Klistra in den tidigare texten här';input.setAttribute('aria-label','Tidigare text');input.rows=3;
    let before=[],diff=[],index=0,only=true,fold=false,request=0,ready=false;
    const prev=action('Föregående',()=>move(-1),'chevron-left'),next=action('Nästa',()=>move(1),'chevron-right');
    top.append(pick,toggle('Bara ändringar',true,b=>{only=b;render()}),toggle('Ignorera stora och små bokstäver',false,b=>{fold=b;render()}));
    const head=div('head256');
    head.append(node('strong','Tidigare text'),node('strong','Nuvarande dokument'));
    controls.append(prev,counter,next);main.append(input,controls,head,rows);
    box.insertBefore(node('p','Jämför ord och skiljetecken. Formatering och extra mellanslag utelämnas.','hint256'),top);
    const units=texts=>texts.map(text=>({html:fold?sv(text):text,text}));
    function align(a,b){
      let i=0;
      return Tools24.differences(a,b).map(row=>{
        if(row.same)row.earlier=a[i++];
        else if(row.old)i++;
        return row;
      });
    }
    function highlight(line,old,now){
      const tokens=s=>units(s.match(/[\p{L}\p{N}\p{M}]+|\s+|[^\s]/gu)||[]);
      const a=tokens(old),b=tokens(now);
      if((a.length+1)*(b.length+1)>160000||a.length+b.length>1800){
        line.children[0].append(node('del',old));line.children[1].append(node('ins',now));return;
      }
      for(const part of align(a,b)){
        if(part.same){line.children[0].append(part.earlier.text);line.children[1].append(part.same.text)}
        else{
          if(part.old)line.children[0].append(node('del',part.old.text));
          if(part.next)line.children[1].append(node('ins',part.next.text));
        }
      }
    }
    function move(step){
      const changes=rows.querySelectorAll('.change256');if(!changes.length)return;
      changes[index]?.classList.remove('focus256');index=(index+step+changes.length)%changes.length;
      changes[index].classList.add('focus256');changes[index].scrollIntoView({block:'nearest'});
      counter.textContent=(index+1)+' av '+changes.length;
    }
    function render(){
      rows.replaceChildren();counter.textContent='';prev.disabled=next.disabled=ok.disabled=true;
      if(!ready){status.textContent='Läser texten …';return}
      if(!before.length&&pick.value==='paste'){status.textContent='Klistra in en text för att börja.';return}
      if((before.length+1)*(current.length+1)>1500000||before.length+current.length>3200||
        before.join('').length+current.join('').length>180000){
        status.textContent='Välj kortare texter för jämförelsen.';return;
      }
      diff=align(units(before),units(current));
      const changes=diff.filter(d=>!d.same);
      for(const d of diff){
        if(d.same&&only)continue;
        const row=div('line256'+(d.same?'':' change256'));row.append(node('p'),node('p'));
        if(d.same){row.children[0].textContent=d.earlier.text;row.children[1].textContent=d.same.text}
        else highlight(row,d.old?.text||'',d.next?.text||'');
        rows.append(row);
      }
      const n=changes.length;
      status.textContent=n?n+(n===1?' ändrat stycke':' ändrade stycken'):'Inga textskillnader';
      if(!rows.children.length)rows.append(node('p','Texterna har samma innehåll.','empty256'));
      ok.disabled=!n;prev.disabled=next.disabled=n<2;index=0;if(n)move(0);
    }
    async function read(){
      const key=pick.value,id=++request;
      input.hidden=key!=='paste';ready=false;render();
      if(key==='paste')before=lines(input.value);
      else if(key[0]==='r')before=paragraphs(points[+key.slice(1)].html);
      else{
        const data=await fetchDoc(other[+key.slice(1)].id);
        if(id!==request||source!==doc||!box.isConnected)return;
        if(!data){status.textContent='Dokumentet finns inte kvar.';return}
        before=paragraphs(data.html);
      }
      ready=true;render();
    }
    function report(){
      if(ok.disabled||source!==doc)return;
      const title='Ändringar i '+short($('title').value),out=div('');
      out.append(node('h1',title),node('p','Jämfört med '+(pick.value==='paste'?'inklippt text':pick.selectedOptions[0].textContent)));
      let n=0;
      for(const d of diff)if(!d.same){
        out.append(node('h2','Ändring '+(++n)),node('p','Tidigare — '+(d.old?.text||'–')),node('p','Nu — '+(d.next?.text||'–')));
      }
      dialog.close();return addDoc(makeDoc(title,out.innerHTML));
    }
    pick.onchange=protect(read);input.oninput=protect(read);return read();
  }

  function profile(a=OfficeStudio.sheetApi()){
    if(!a)return;
    const C=SheetCalc,s=a.sheet(),book=a.model(),calc=C.engine(book);
    let {r1,r2,c1,c2}=a.bounds();
    if(r1===r2&&c1===c2){
      const rows=Object.keys(s.cells).map(k=>C.coords(k)).filter(p=>p&&p.col===c1).map(p=>p.row);
      if(rows.length){r1=rows.reduce((x,y)=>Math.min(x,y));r2=rows.reduce((x,y)=>Math.max(x,y))}
    }
    if(r2-r1>=50000||c2-c1>=256)return notify('Välj högst 50 000 rader och 256 kolumner.');
    const {top,main,status,ok}=windowBox('Kolumnöversikt','profile256','Skapa rapportblad',save);
    const columns=select('Kolumn',Array.from({length:c2-c1+1},(_,i)=>{
      const key=C.address(r1,c1+i),text=a.display(calc(s,key),s.cells[key]);
      return [c1+i,key.replace(/\d/g,'')+' · '+(text||'Tom cell').slice(0,42)];
    }));
    const stats=div('stats256'),chart=div('bars256'),search=node('input'),filters=div('filters256'),
      sort=select('Visa värden',[[0,'Alla värden'],[1,'Återkommande'],[2,'Tomma celler'],[3,'Felvärden']]);
    search.type='search';search.placeholder='Sök värde';search.setAttribute('aria-label','Sök värde');
    let header=false,normalize=false,groups=[],total=0,range='',filtered=[],limit=50;
    top.append(columns,toggle('Hoppa över rubrikraden',false,b=>{header=b;scan()}),
      toggle('Slå ihop textvarianter',false,b=>{normalize=b;scan()}));
    filters.append(search,sort);main.append(stats,filters,chart);
    function scan(){
      const col=+columns.value,first=r1+Number(header),map=new Map();
      let empty=0,errors=0;
      total=r2-first+1;
      range=total?C.address(first,col)+':'+C.address(r2,col):'';
      for(let row=first;row<=r2;row++){
        const key=C.address(row,col),cell=s.cells[key],x=calc(s,key),value=x.value;
        const blank=!x.error&&(value==null||value==='');
        if(blank)empty++;if(x.error)errors++;
        const raw=typeof value==='string'&&normalize?sv(value.trim().replace(/\s+/g,' ')):value;
        const id=x.error?'e:'+x.error:blank?'empty':typeof raw+':'+raw;
        if(!map.has(id))map.set(id,{label:String(x.error||(blank?'(Tom)':a.display(x,cell))),first:key,count:0,blank,error:!!x.error});
        map.get(id).count++;
      }
      groups=[...map.values()].sort((x,y)=>y.count-x.count);
      stats.replaceChildren();
      for(const [label,n] of [['Rader',total],['Olika värden',groups.filter(g=>!g.blank&&!g.error).length],['Tomma',empty],['Fel',errors]]){
        const cell=div('');cell.append(node('strong',n.toLocaleString('sv-SE')),node('span',label));stats.append(cell);
      }
      filter();
    }
    function filter(){
      const term=sv(search.value);
      filtered=groups.filter(g=>sv(g.label).includes(term)&&[true,g.count>1&&!g.blank&&!g.error,g.blank,g.error][+sort.value]);
      limit=50;chart.scrollTop=0;render();
    }
    function render(){
      chart.replaceChildren();
      for(const g of filtered.slice(0,limit)){
        const row=action('',()=>{dialog.close();a.go(g.first)},null,'bar256');
        const meter=node('span'),fill=node('i');
        fill.style.width=(100*g.count/total)+'%';meter.append(fill);
        row.title='Gå till '+g.first+' · '+g.label;
        row.append(node('span',g.label),meter,node('b',String(g.count)),node('span',(g.count/total).toLocaleString('sv-SE',{style:'percent',maximumFractionDigits:1})),node('small',g.first));
        chart.append(row);
      }
      if(filtered.length>limit)chart.append(action('Visa 50 till',()=>{limit+=50;render()}));
      if(!filtered.length)chart.append(node('p','Inga värden att visa.','empty256'));
      ok.disabled=!filtered.length||book.structureLocked||SheetCommands.viewing||filtered.length>10000;
      status.textContent=range+' · '+filtered.length+' grupper'+(filtered.length>10000?' · Begränsa rapporten till 10 000 grupper.':'');
    }
    function save(){
      if(ok.disabled||book!==a.model()||s!==a.sheet()||book.structureLocked)return;
      SheetCommands.writable();
      let name='Kolumnrapport',i=1;
      while(book.sheets.some(sh=>sv(sh.name)===sv(name)))name='Kolumnrapport '+(++i);
      const cells={};
      const data=[['Värde','Antal','Andel','Första cell','Källa'],...filtered.map(g=>[g.label,g.count,g.count/total,g.first,s.name+'!'+range])];
      data.forEach((row,r)=>row.forEach((value,c)=>{
        const fmt=r?{fill:r%2?'#ffffff':'#e5f5ee',...(c===2?{num:10}:{})}:{fill:'#106549',color:'#ffffff',bold:true};
        cells[C.address(r+1,c+1)]={value,edited:true,fmt};
      }));
      dialog.close();a.createSheet({name,path:'xl/worksheets/papyra-'+uid()+'.xml',cells,added:true,merges:[],reserved:[]},'Skapade '+name);
    }
    main.append(node('p','Klicka på en rad för att gå till första träffen. Andel avser alla rader, även dolda. Textvarianter bortser från extra blanksteg och skiftläge. Rapporten sparar de filtrerade grupperna som en ögonblicksbild.','hint256'));
    columns.onchange=scan;search.oninput=filter;sort.onchange=filter;scan();
  }

  const clock=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
  let config={text:'Diskutera i par',seconds:120,auto:false};
  function timerSetup(){
    const {top,main,status,ok}=windowBox('Nedräkning','timerSetup256','Starta från aktuell bild',start);
    const title=node('input'),minutes=node('input'),seconds=node('input'),sample=div('sample256'),digits=node('strong'),heading=node('span');
    title.value=config.text;title.maxLength=80;title.setAttribute('aria-label','Text till publiken');
    let auto=config.auto;
    function unit(input,label,max,v){
      input.type='number';input.min=0;input.max=max;input.step=1;input.value=v;input.required=true;
      input.setAttribute('aria-label',label);
      const el=node('label',label);el.append(input);return el;
    }
    top.append(title,unit(minutes,'Minuter',99,Math.floor(config.seconds/60)),unit(seconds,'Sekunder',59,config.seconds%60));
    const presets=div('presets256');
    for(const n of [1,2,5,10,15])presets.append(action(n+' min',()=>{minutes.value=n;seconds.value=0;render()}));
    sample.append(heading,digits);main.append(sample,presets,toggle('Återgå automatiskt till bilden när tiden är slut',auto,b=>auto=b));
    const duration=()=>+minutes.value*60+Number(seconds.value);
    function render(){
      ok.disabled=!minutes.validity.valid||!seconds.validity.valid||duration()<1;
      heading.textContent=title.value.trim()||'Paus';digits.textContent=ok.disabled?'–:–':clock(duration());
      status.textContent=ok.disabled?'Ange 00:01–99:59.':'Visa eller stäng med T i bildspelet.';
    }
    function start(){
      if(ok.disabled)return;
      config={text:heading.textContent,seconds:duration(),auto};
      dialog.close();SlideUI.presentFrom(SlideUI.toolsContext().index(),{timer256:true});
    }
    title.oninput=minutes.oninput=seconds.oninput=render;render();
  }

  function countdown(show,audience,resume){
    const settings={...config},duration=settings.seconds*1000;
    const layer=div('timer256'),actions=div('buttons256');
    const mirror=audience&&!audience.closed?div('timer256'):null;
    const panels=[layer];if(mirror)panels.push(mirror);
    const readouts=panels.map(panel=>{
      const face=div('face256'),digits=node('strong'),caption=node('span',settings.text),progress=node('progress');
      progress.max=duration;progress.setAttribute('aria-label','Återstående tid');
      digits.setAttribute('role','timer');face.append(caption,digits,progress);panel.append(face);return {caption,digits,progress};
    });
    let left=duration,until=performance.now()+duration,running=true,closed=false;
    const pause=action('Pausa',()=>{
      if(running)left=Math.max(0,until-performance.now());else until=performance.now()+left;
      running=!running;tick();
    });
    const restart=action('Börja om',()=>{left=duration;until=performance.now()+duration;running=true;tick()});
    const back=action('Tillbaka till bilden',()=>finish(true));
    actions.append(pause,restart,back);layer.append(actions);
    layer.setAttribute('role','dialog');layer.setAttribute('aria-label','Nedräkning');layer.tabIndex=-1;
    const originals=[...show.children].filter(e=>!e.inert);
    originals.forEach(e=>e.inert=true);
    const playing=[];
    for(const container of [show,mirror&&audience.document.body]){
      for(const v of container?.querySelectorAll('video')||[])if(!v.paused){v.pause();playing.push(v)}
    }
    show.append(layer);if(mirror)audience.document.body.append(mirror);layer.focus();
    function finish(restore){
      if(closed)return;closed=true;clearInterval(task);layer.remove();mirror?.remove();
      document.removeEventListener('showEnd24',end);
      if(restore){
        originals.forEach(e=>e.inert=false);resume();show.focus();
        for(const v of playing)if(v.isConnected)v.play().catch(()=>{});
      }
    }
    const end=()=>finish(false);
    document.addEventListener('showEnd24',end,{once:true});
    function tick(){
      if(running)left=Math.max(0,until-performance.now());
      if(!left&&settings.auto){finish(true);return}
      if(!left)running=false;
      pause.disabled=!left;pause.textContent=running?'Pausa':'Fortsätt';
      for(const {caption,digits,progress} of readouts){
        caption.textContent=left?settings.text:'Tiden är slut';
        digits.textContent=clock(Math.ceil(left/1000));progress.value=left;
      }
    }
    layer.onkeydown=e=>{
      e.stopPropagation();
      if(['Escape','t','T'].includes(e.key)){e.preventDefault();finish(true)}
      if(e.key===' '&&e.target===layer){e.preventDefault();pause.click()}
    };
    const task=setInterval(tick,160);tick();
    return ()=>finish(true);
  }

  const tools={
    word:['Jämför texter','compare256',compare],
    xlsx:['Kolumnöversikt','chart-no-axes-column',()=>profile()],
    pptx:['Nedräkning','timer256',timerSetup]
  };
  function feature(host,kind){
    const [label,glyph,run]=tools[kind],b=action(label,run,glyph,'tool256');
    b.append(icon('chevron-right'));host.append(b);
  }
  return {compare,profile,timerSetup,countdown,tools,feature,filePanel,ui:{action,div,select,toggle,windowBox}};
})();
