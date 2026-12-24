'use strict';
window.Zagros254=(()=>{
  function control(label,run,glyph,cls=''){
    const b=button(label,protect(run),cls,glyph);
    b.type='button';return b;
  }
  function shell(title,glyph,description,kind){
    const root=section(title),box=node('div',undefined,'office254 '+kind);
    const intro=node('div',undefined,'intro254'),main=node('div',undefined,'split254'),
      side=node('div',undefined,'side254'),detail=node('div',undefined,'detail254'),
      footer=node('div',undefined,'foot254'),message=node('span');
    message.setAttribute('role','status');
    intro.append(icon(glyph),node('span',description));main.append(side,detail);
    footer.append(message);box.append(intro,main,footer);root.append(box);
    return {box,side,detail,footer,message};
  }
  const compact=s=>s.replace(/\s+/g,' ').trim();
  function sections(){
    const current=doc,original=[...ed.childNodes],title=n=>compact(n.textContent)||'Utan rubrik';
    const level=n=>/^H[1-6]$/.test(n.nodeName)&&!n.matches('.doc-toc,.doc-toc *')?Number(n.nodeName[1]):0;
    let order=original.slice(),selected=order.find(level);
    if(!selected)return notify('Använd Rubrik 1 eller Rubrik 2 i dokumentet för att ordna avsnitt.');
    const {side,detail,footer,message}=shell('Ordna avsnitt','list-tree',
      'Flytta en rubrik tillsammans med texten, tabellerna och underrubrikerna som hör till den.','sections254');
    const up=control('Flytta upp',()=>move(-1),'arrow-up'),
      down=control('Flytta ned',()=>move(1),'arrow-down'),
      reset=control('Återställ',()=>{order=original.slice();render()},'rotate-ccw'),
      apply=control('Använd ordning',save,'check','primary');
    const modified=()=>order.some((n,i)=>n!==original[i]);
    function end(index){
      const depth=level(order[index]);
      let i=index+1;
      while(i<order.length&&(!level(order[i])||level(order[i])>depth))i++;
      return i;
    }
    function target(direction){
      const index=order.indexOf(selected);
      let i=direction===1?end(index):index-1;
      while(i>=0&&i<order.length&&(!level(order[i])||level(order[i])>level(selected)))i+=direction;
      if(!order[i]||level(order[i])!==level(selected))return -1;
      return direction===1?end(i):i;
    }
    function move(direction){
      const to=target(direction),at=order.indexOf(selected);
      if(to<0||!ed.isContentEditable)return;
      const group=order.splice(at,end(at)-at);
      order.splice(to>at?to-group.length:to,0,...group);render();
      side.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    function save(){
      if(doc!==current||!ed.isContentEditable||!modified())return;
      if(ed.childNodes.length!==original.length||original.some((n,i)=>ed.childNodes[i]!==n)){
        dialog.close();return notify('Dokumentet ändrades. Öppna Ordna avsnitt igen.');
      }
      dialog.close();ed.replaceChildren(...order);changed();Edit.goto(selected);
    }
    function render(){
      const index=order.indexOf(selected),part=order.slice(index,end(index)),headings=order.filter(level);
      const text=part.slice(1).map(n=>n.textContent).join(' '),words=compact(text).split(/\s+/).filter(Boolean).length;
      side.replaceChildren();
      for(const h of headings){
        const b=control(title(h),()=>{selected=h;render();side.querySelector('[aria-pressed=true]').focus()},'file-text');
        b.title=title(h);b.style.paddingLeft=(9+12*(level(h)-1))+'px';b.setAttribute('aria-pressed',String(h===selected));
        side.append(b);
      }
      const tools=node('div',undefined,'row254');tools.append(up,down);
      const card=node('div',undefined,'paper254');
      card.append(node('small','RUBRIK '+level(selected)+'   /   '+words+' ord'),node('h3',title(selected)));
      for(const n of part.slice(1,21)){
        const line=compact(n.textContent);
        if(n.nodeName==='TABLE')card.append(node('p','Tabell · '+n.rows.length+' rader'));
        else if(line)card.append(node(level(n)?'strong':'p',line.slice(0,800)));
        else if(n.querySelector?.('img'))card.append(node('p','Bild'));
      }
      detail.replaceChildren(tools,card);
      up.disabled=!ed.isContentEditable||target(-1)<0;down.disabled=!ed.isContentEditable||target(1)<0;
      reset.disabled=apply.disabled=!modified();
      message.textContent=modified()?'Ändringar i förhandsvisningen':headings.length+' rubriker';
      side.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});
    }
    footer.append(reset,control('Gå till rubrik',()=>{dialog.close();Edit.goto(selected)},'search'),apply);
    render();
  }

  function records(a=OfficeStudio.sheetApi()){
    if(!a)return;
    const C=SheetCalc,s=a.sheet(),book=a.model(),calc=C.engine(book),{r1,c1,r2,c2}=a.bounds();
    if(r2===r1)return notify('Markera en tabell med rubrikrad och minst en datarad, till exempel A3:F7.');
    if(c2-c1>=60||(r2-r1+1)*(c2-c1+1)>50000)return notify('Välj högst 60 kolumner och 50 000 celler.');
    const hidden=new Set(s.hiddenRows||[]),cols=[],rows=[],drafts=new Map(),merged=s.merges.map(ref=>C.area(...ref.split(':')));
    const value=k=>{const x=calc(s,k);return x.error||String(x.value??'')};
    for(let c=c1;c<=c2;c++){
      if(s.hiddenCols?.includes(c)||s.hiddenColumns?.includes(c))continue;
      cols.push({c,label:value(C.address(r1,c))||'Kolumn '+C.colName(c)});
    }
    for(let i=r1+1;i<=r2;i++)if(!hidden.has(i))rows.push(i);
    if(!rows.length||!cols.length)return notify('Inga synliga datarader eller kolumner i markeringen.');
    const {side,detail,footer,message}=shell('Datakort','table-2',
      'Första raden ger fältnamnen. Bläddra mellan raderna och spara alla ändringar samtidigt.','records254');
    const search=node('input'),list=node('div',undefined,'recordlist254');
    search.type='search';search.placeholder='Sök i markerade rader';search.setAttribute('aria-label',search.placeholder);
    side.append(search,list);
    let active=rows[0],matches=rows;
    const key=(r,c)=>C.address(r,c),shown=k=>drafts.get(k)??value(k);
    function locked(r,c){
      const k=key(r,c),old=s.cells[k];
      return SheetCommands.viewing||a.readOnly(s,k)||!!old?.formula||!!old?.special||
        merged.some(m=>r>=m.r1&&r<=m.r2&&c>=m.c1&&c<=m.c2);
    }
    function save(){
      if(book!==a.model()||s!==a.sheet()||SheetCommands.viewing)return dialog.close();
      const patches={};
      for(const [k,v] of drafts){
        const {row,col}=C.coords(k),rule=s.validations?.[k];
        if(locked(row,col))return notify('Cellen '+k+' är låst.');
        const next=a.typeAt(k,v.startsWith('=')||v.startsWith("'")?"'"+v:v);
        if(v!==''&&rule&&(rule.type==='range'&&(!Number.isFinite(next.value)||next.value<rule.min||next.value>rule.max)||
          rule.type==='list'&&!rule.items.includes(v))){
          message.textContent='Kontrollera värdet i '+k;return;
        }
        patches[k]=next;
      }
      if(drafts.size){a.updateCells(patches);dialog.close();notify('Sparade '+drafts.size+' celler.')}
    }
    const saveBtn=control('Spara ändringar',save,'check','primary'),reset=control('Återställ',()=>{drafts.clear();filter()},'rotate-ccw');
    function status(){
      saveBtn.disabled=reset.disabled=!drafts.size;
      message.textContent=drafts.size?drafts.size+' ändrade celler':matches.length+' av '+rows.length+' rader';
    }
    function render(){
      const i=matches.indexOf(active);
      list.replaceChildren();detail.replaceChildren();status();
      if(i<0){detail.append(node('p','Inga träffar. Ändra sökningen.'));return}
      // Keep navigation bounded even for a tall table.
      const first=Math.max(0,Math.min(i-30,matches.length-60));
      for(const r of matches.slice(first,first+60)){
        const b=control('',()=>{active=r;render()});
        b.append(node('small',String(r)),node('span',shown(key(r,cols[0].c))||'Tomt'));
        b.setAttribute('aria-pressed',String(r===active));list.append(b);
      }
      const nav=node('div',undefined,'row254'),prev=control('Föregående',()=>{active=matches[i-1];render()},'chevron-left'),
        next=control('Nästa',()=>{active=matches[i+1];render()},'chevron-right');
      prev.disabled=i===0;next.disabled=i===matches.length-1;
      nav.append(node('strong','Rad '+active),prev,next);detail.append(nav);
      const fields=node('div',undefined,'fields254');detail.append(fields);
      for(const {c,label} of cols){
        const k=key(active,c),cell=s.cells[k],readonly=locked(active,c),rule=s.validations?.[k],
          original=value(k),wrap=node('label'),caption=node('span',label);
        caption.append(node('small',k+(cell?.formula?' · Formel':readonly?' · Låst':'')));
        const input=node(original.includes('\n')?'textarea':'input');
        input.value=shown(k);input.readOnly=readonly;input.dataset.ref=k;input.maxLength=32767;
        input.setAttribute('aria-label',label+' '+k);
        if(cell?.formula)input.title='='+cell.formula;
        if(!readonly&&rule?.type==='list'&&input.tagName==='INPUT'){
          const options=node('datalist');options.id='choices254'+k;
          for(const item of rule.items)options.append(new Option(item,item));
          input.setAttribute('list',options.id);wrap.append(options);
        }
        input.oninput=()=>{
          if(readonly)return;
          if(input.value===original)drafts.delete(k);else drafts.set(k,input.value);
          if(c===cols[0].c)list.querySelector('[aria-pressed=true] span').textContent=input.value||'Tomt';
          status();
        };
        wrap.append(caption,input);fields.append(wrap);
      }
      list.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});
    }
    function filter(){
      const q=search.value.toLocaleLowerCase('sv').trim();
      matches=q?rows.filter(r=>cols.some(({c})=>shown(key(r,c)).toLocaleLowerCase('sv').includes(q))):rows;
      if(!matches.includes(active))active=matches[0];
      render();
    }
    search.oninput=filter;footer.append(reset,saveBtn);render();search.focus();
  }

  let pending=null;
  function handouts(){
    const a=SlideUI.toolsContext(),deck=a.deck();
    const pages=deck.slides.map((s,i)=>({s,i})).filter(({s})=>!s.hidden);
    if(!pages.length)return notify('Visa minst en bild i bildspelet innan du skapar åhörarkopior.');
    const {box,side,detail,footer,message}=shell('Åhörarkopior','printer',
      'Välj ett upplägg för A4. Dolda bilder och privata talaranteckningar utelämnas.','handouts254');
    const title=node('input'),lines=node('input'),number=node('input'),choices=node('div',undefined,'layouts254');
    let per=3,page=0;
    title.value=$('title').value;title.maxLength=80;title.setAttribute('aria-label','Sidhuvud');
    side.append(node('strong','Bilder per sida'),choices,node('strong','Sidhuvud'),title);
    for(const n of [2,3,4,6]){
      const b=control('',()=>{page=Math.floor(page*per/n);per=n;render()});
      const diagram=node('span');diagram.style.gridTemplateColumns=n>3?'1fr 1fr':'1fr';
      for(let i=0;i<n;i++)diagram.append(node('i'));
      b.append(diagram,node('b',String(n)));b.setAttribute('aria-label',n+' bilder per sida');choices.append(b);
    }
    for(const [input,text] of [[lines,'Linjer för anteckningar'],[number,'Visa bildnummer']]){
      input.type='checkbox';input.checked=true;
      const label=node('label');label.append(input,text);side.append(label);input.onchange=render;
    }
    function sheet(p){
      const paper=node('article',undefined,'sheet254'),top=node('div'),grid=node('div',undefined,'grid254');
      top.append(node('strong',title.value),node('span',(p+1)+' / '+Math.ceil(pages.length/per)));
      grid.style.gridTemplateColumns=per>3?'1fr 1fr':'1fr';
      grid.style.gridTemplateRows='repeat('+(per>3?per/2:per)+',minmax(0,1fr))';
      for(const {s,i} of pages.slice(p*per,p*per+per)){
        const pair=node('div',undefined,'pair254'),frame=node('div',undefined,'frame254'),img=SlideUI.board(s,'preview');
        frame.style.setProperty('--ratio254',String(deck.cx/deck.cy));img.inert=true;frame.append(img);
        const tile=node('div',undefined,'tile254');tile.append(frame);
        if(number.checked)tile.append(node('small','Bild '+(i+1)));
        pair.append(tile);
        if(lines.checked){
          pair.classList.add(per<=3?'beside254':'below254');
          pair.append(node('div',undefined,'ruled254'));
        }
        grid.append(pair);
      }
      paper.append(top,grid);return paper;
    }
    const preview=node('div',undefined,'sample254'),prev=control('Föregående',()=>{page--;render()},'chevron-left'),
      next=control('Nästa',()=>{page++;render()},'chevron-right');
    function resize(){
      const el=preview.firstChild;
      if(el&&el.offsetWidth)el.style.transform='scale('+preview.clientWidth/el.offsetWidth+')';
    }
    function render(){
      const total=Math.ceil(pages.length/per);
      page=Math.max(0,Math.min(page,total-1));
      for(const b of choices.children)b.setAttribute('aria-pressed',String(Number(b.textContent)===per));
      message.textContent='Sida '+(page+1)+' av '+total+' · '+pages.length+' bilder';
      prev.disabled=page===0;next.disabled=page===total-1;
      preview.replaceChildren(sheet(page));resize();
    }
    title.oninput=render;detail.append(preview);
    side.append(node('small','Välj Spara som PDF i utskriftsdialogen om du vill ha en fil.'));
    footer.append(prev,next,control('Skriv ut',()=>{
      if(deck!==a.deck())return dialog.close();
      dialog.close();
      pending={deck,render:host=>{
        for(let i=0;i<Math.ceil(pages.length/per);i++)host.append(sheet(i));
      }};
      // Some print hosts send beforeprint after print() has returned.
      const job=pending;
      setTimeout(()=>{if(pending===job)pending=null},15000);
      try{window.print()}catch(err){pending=null;throw err}
    },'printer','primary'));
    const size=new ResizeObserver(resize);size.observe(preview);
    dialog.addEventListener('close',()=>size.disconnect(),{once:true});render();
  }
  function printHandouts(deck,host){
    if(!pending||pending.deck!==deck)return false;
    const job=pending;pending=null;job.render(host);return true;
  }

  function gallery(root,actions,templates,filter){
    const nav=node('div',undefined,'gallery254'),mark=$('suiteHome').querySelector('img').cloneNode();
    const id=node('div');id.append(mark,node('strong','Zagros Office'),node('small',PapyraRelease.version));
    const segments=node('div');segments.setAttribute('role','group');segments.setAttribute('aria-label','Programdel');
    nav.append(id,segments);root.prepend(nav);
    const tabs=[['','Alla'],['word','Skriv'],['xlsx','Kalkyl'],['pptx','Presentera']];
    function sync(){
      for(const b of segments.children)b.setAttribute('aria-pressed',String(b.dataset.mode===filter.value));
      for(const card of templates.children)card.hidden=!!filter.value&&!card.classList.contains(filter.value);
      for(const b of actions.children)b.classList.toggle('picked254',!!filter.value&&b.classList.contains(filter.value));
    }
    for(const [mode,label] of tabs){
      const b=control(label,()=>{filter.value=mode;filter.dispatchEvent(new Event('change'))});
      b.dataset.mode=mode;segments.append(b);
    }
    filter.addEventListener('change',sync);sync();
  }
  return {sections,records,handouts,printHandouts,gallery};
})();
