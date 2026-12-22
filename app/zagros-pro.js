'use strict';
// Browser and WebView2 use the same local tools. Never send document content to a service.
const ZagrosPro = (()=>{
  const ui=ZagrosEnhancements;
  const kind=()=>fileKind(doc);
  const title=()=>short($('title').value);
  const label={word:'Skriv',xlsx:'Kalkyl',pptx:'Presentera'};
  const compact=s=>String(s??'').replace(/\s+/g,' ').trim();
  const clip=(s,n)=>s.length>n?s.slice(0,n-1).replace(/\s+\S*$/,'')+'…':s;
  function textFrom(html){
    const t=document.createElement('template');t.innerHTML=html;
    return compact(t.content.textContent);
  }
  function applyPrefs(){
    document.body.dataset.density=getItem('density')==='roomy'?'roomy':'standard';
    document.body.classList.toggle('no-motion',getItem('motion')==='off');
  }
  function settings(){
    section('Anpassa arbetsytan');
    const box=node('div',undefined,'pro-box');
    function choice(name,options,value,fn){
      const input=node('select');
      for(const [key,text] of options)input.append(new Option(text,key));
      input.value=value;
      input.onchange=()=>{fn(input.value);applyPrefs()};
      box.append(field(name,input));
    }
    choice('Färgtema',[['dark','Mörkt'],['light','Ljust'],['system','Följ Windows']],getItem('theme')||'light',ui.setTheme);
    choice('Verktygsfält',[['standard','Standard'],['roomy','Större ikoner och knappar']],document.body.dataset.density,v=>setItem('density',v));
    choice('Dokumentflikar',[['on','Visa förhandsvisningar'],['off','Dölj förhandsvisningar']],getItem('peek')||'on',v=>setItem('peek',v));
    choice('Animationer',[['on','Följ systemet'],['off','Stäng av']],getItem('motion')||'on',v=>setItem('motion',v));
    box.append(button('Fler teman och egna genvägar',Work24.preferences));
    body.append(box,controls(button('Klart',()=>dialog.close(),'primary')));
  }
  applyPrefs();
  // Text-only previews: never mount markup, images or links from an inactive draft.
  let previewTimer, preview;
  function hidePreview(){
    clearTimeout(previewTimer);preview?.remove();preview=null;
  }
  function schedulePreview(tab){
    hidePreview();
    if(getItem('peek')==='off')return;
    previewTimer=setTimeout(async()=>{
      const id=tab.dataset.previewId;
      const active=doc.id===id;
      const draft=active?doc:db&&await requestResult(db.transaction('docs').objectStore('docs').get(id)).catch(()=>null);
      if(!draft||!tab.isConnected||!tab.matches(':hover,:focus-within')||dialog.open)return;
      const box=node('aside',undefined,'pro-peek');
      const suite=draft.layout?.suite;
      box.append(node('small',label[fileKind(draft)]), node('strong',active?title():draft.name));
      if(!suite)box.append(node('p',clip(active?compact(ed.innerText):textFrom(draft.html),180)||'Tomt dokument'));
      else if(suite.kind==='xlsx'){
        box.append(node('small',suite.sheets.length+' blad'));
        for(const s of suite.sheets.filter(s=>!s.hidden).slice(0,4))
          box.append(node('p',s.name+' · '+Object.keys(s.cells).length+' celler'));
      }else {
        box.append(node('small',suite.slides.length+' bilder'));
        suite.slides.slice(0,4).forEach((s,i)=>box.append(node('p',(i+1)+'. '+clip(s.objects.find(o=>o.text)?.text||'Bild',42))));
      }
      preview?.remove();preview=box;document.body.append(box);
      const rect=tab.getBoundingClientRect();
      box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,rect.left))+'px';
      box.style.bottom=(innerHeight-rect.top+9)+'px';
    },400);
  }
  for(const [type,show] of [['pointerover',true],['pointerout',false],['focusin',true],['focusout',false]]){
    $('docTabs').addEventListener(type,e=>{
      const tab=e.target.closest('[data-preview-id]');
      if(tab && !tab.contains(e.relatedTarget))show?schedulePreview(tab):hidePreview();
    });
  }
  document.addEventListener('draftleaving',hidePreview);
  document.addEventListener('pointerdown',hidePreview);
  new MutationObserver(()=>{if(preview)hidePreview()}).observe($('docTabs'),{childList:true});
  // Move intact blocks, preserving inline formatting, images, footnotes and links.
  let dragged;
  function draggableHeading(jump,heading){
    jump.draggable=true;
    jump.title+=' · Dra till en annan rubrik för att placera avsnittet före den';
    jump.ondragstart=e=>{
      dragged=heading;e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('application/x-zagros-heading','move');
    };
    jump.ondragover=e=>{
      if(!dragged||dragged===heading)return;
      e.preventDefault();jump.classList.add('pro-drop');
    };
    jump.ondragleave=()=>jump.classList.remove('pro-drop');
    jump.ondragend=()=>{dragged=null;document.querySelectorAll('.pro-drop').forEach(el=>el.classList.remove('pro-drop'))};
    jump.ondrop=e=>{
      e.preventDefault();jump.classList.remove('pro-drop');
      const source=dragged;dragged=null;
      if(!ed.isContentEditable||source?.parentElement!==ed||heading.parentElement!==ed||heading===source)return;
      const parts=[source];
      for(let el=source.nextSibling;el;el=el.nextSibling){
        if(el===heading && !(/^H[1-6]$/.test(el.tagName)&&el.tagName<=source.tagName))return;
        if(/^H[1-6]$/.test(el.tagName)&&el.tagName<=source.tagName)break;
        parts.push(el);
      }
      if(parts.at(-1).nextSibling===heading)return;
      const fragment=document.createDocumentFragment();fragment.append(...parts);
      heading.before(fragment);changed();Edit.goto(source);
    };
  }
  ed.addEventListener('keydown',e=>{
    if(!e.altKey||e.shiftKey||e.ctrlKey||e.metaKey||!['ArrowUp','ArrowDown'].includes(e.key)||!ed.isContentEditable)return;
    const sel=getSelection();
    if(!sel.rangeCount)return;
    const r=sel.getRangeAt(0),start=r.startContainer,end=r.endContainer,a=r.startOffset,b=r.endOffset;
    let block=start;
    while(block&&block.parentNode!==ed)block=block.parentNode;
    if(!block?.matches?.('h1,h2,h3,h4,h5,h6,p,blockquote,div')||!block.contains(end))return;
    const up=e.key==='ArrowUp',near=up?block.previousElementSibling:block.nextElementSibling;
    if(!near)return;
    e.preventDefault();e.stopPropagation();
    if(up)near.before(block);else near.after(block);
    r.setStart(start,a);r.setEnd(end,b);sel.removeAllRanges();sel.addRange(r);
    remember();changed();block.scrollIntoView({block:'nearest'});
  });

  // Extractive summarisation. Score sentences by similarity to the document
  // centroid, then penalise duplicates. All quotations stay in source order.
  const ignored=new Set('att och men för från till som den det dem med den här inte vid hur kan har ska blir hade när där vad eller sin sitt sina ett efter över också finns man alla varför'.split(' '));
  function terms(s){
    return (s.toLocaleLowerCase('sv').match(/[\p{L}\d]{3,}/gu)||[]).filter(w=>!ignored.has(w));
  }
  function summary(input,limit){
    const sentences=[...new Set(Array.from(new Intl.Segmenter('sv',{granularity:'sentence'}).segment(input),x=>compact(x.segment)).filter(Boolean))];
    if(sentences.length<=limit)return sentences;
    const counts=new Map();
    const vectors=sentences.map(s=>{
      const v=new Set(terms(s));
      for(const w of v)counts.set(w,(counts.get(w)||0)+1);
      return v;
    });
    const used=new Set(),chosen=new Set();
    while(chosen.size<limit){
      let best=-1,score=-1;
      vectors.forEach((v,i)=>{
        if(chosen.has(i))return;
        let points=0;
        for(const w of v)points+=Math.log(1+counts.get(w))*(used.has(w)?0.18:1);
        const rank=points/Math.sqrt(4+v.size);
        if(rank>score){best=i;score=rank}
      });
      chosen.add(best);for(const w of vectors[best])used.add(w);
    }
    return sentences.filter((s,i)=>chosen.has(i));
  }
  function inputSections(){
    const selection=getSelection();
    if(!selection.isCollapsed && ed.contains(selection.anchorNode)&&ed.contains(selection.focusNode)&&selection.toString().trim())
      return [{heading:title(),content:selection.toString()}];
    const sections=[];
    for(const block of ed.children){
      if(block.matches('.doc-toc'))continue;
      const value=compact(block.innerText);
      if(!value)continue;
      if(block.matches('h1,h2,h3,h4,h5,h6'))sections.push({heading:value,content:''});
      else {
        if(!sections.length)sections.push({heading:title(),content:''});
        sections.at(-1).content+=value+'\n';
      }
    }
    return sections.length?sections:[{heading:title(),content:ed.innerText.trim()}];
  }
  function documentPlan(name,pages){
    return {name,pages,action:'Öppna i Skriv',apply:async()=>{
      const root=node('div');root.append(node('h1',name));
      for(const {heading,content} of pages){
        root.append(node('h2',heading));
        for(const line of content.split('\n'))if(line)root.append(node('p',line));
      }
      await addDoc(makeDoc(name,root.innerHTML));
    }};
  }
  async function createSlides(name,pages,prepare=false){
    const next=makeDoc(name);
    await PapyraSuite.importInto(next,await OfficePackage.blank('pptx'),'pptx');
    const book=next.layout.suite,first=book.slides[0];
    book.theme='natt';
    book.slides=pages.map(({heading,content,notes},i)=>{
      const s=i?{path:'ppt/slides/papyra-'+uid()+'.xml',layout:first.layout}:first;
      const shape=PapyraDeck.box;
      const kicker=shape(2,(i+1)+'   /   '+pages.length,7,9,83,7,14);
      const header=shape(3,heading,7,20,85,24,heading.length>43?27:34);
      const copy=shape(4,content,7,48,85,42,content.length>170?17:21);
      const accent=shape(5,'',7,17,9,0.65,10);
      return {...s,objects:[{...kicker,bold:true,color:'#7ed6cc'},
        {...header,bold:true,color:'#ffffff'}, {...copy,color:'#e2ecff'},
        {...accent,fill:'#7ed6cc'}],notes:notes||'',notesChanged:!!notes,
        unsupported:0,bg:'#13263e',bgChanged:true};
    });
    if(prepare)return next;
    await addDoc(next);
  }
  function writerPlan(task,sections,n){
    const text=sections.map(p=>p.content).join('\n').trim();
    if(!text)throw Error('Markera text eller skriv några meningar först.');
    if(text.length>200000)throw Error('Markera upp till 200 000 tecken för den här uppgiften.');
    if(task==='summary'){
      return documentPlan('Sammanfattning – '+title(),summary(text,n).map((content,i)=>({heading:'Utdrag '+(i+1),content})));
    }
    if(task==='slides'){
      const pages=sections.filter(p=>p.content.trim()).map(p=>({
        heading:clip(p.heading,85),content:clip(summary(p.content,2).join(' '),225),notes:p.content.trim()
      }));
      if(pages.length>60)throw Error('Välj högst 60 avsnitt åt gången.');
      return {name:pages.length+' bilder med originaltext i talaranteckningarna',pages,
        action:'Skapa presentation',apply:()=>createSlides(title()+' – presentation',pages)};
    }
    const items=[],used=new Set();
    for(const line of summary(text,Math.max(12,n*3))){
      const term=terms(line).filter(t=>/^\p{L}{5,}$/u.test(t)&&!used.has(t)).sort((a,b)=>b.length-a.length)[0];
      if(!term)continue;
      used.add(term);
      const gap=new RegExp('(?<![\\p{L}\\d])'+term+'(?![\\p{L}\\d])','giu');
      items.push({heading:'Fyll i ordet '+(items.length+1),content:line.replace(gap,'________'),answer:line.match(gap)?.[0]||term});
      if(items.length===n)break;
    }
    if(!items.length)throw Error('Välj en längre text med fler innehållsord.');
    const key={heading:'Facit',content:items.map((q,i)=>(i+1)+'. '+q.answer).join('\n')};
    return documentPlan('Lucktext – '+title(),[...items,key]);
  }
  function sheetPlan(task){
    const api=OfficeStudio.sheetApi(), sheet=api.sheet(),stats=api.selectionStats();
    const area=api.start()===api.end()?api.start():api.start()+':'+api.end();
    const rows=[['Källa',sheet.name+' · '+area]];
    if(task==='report'){
      rows.push(['Antal tal',stats.count],['Summa',stats.sum],['Medelvärde',stats.mean],
        ['Median',stats.median],['Lägsta',stats.min],['Högsta',stats.max],
        ['Tomma celler',stats.cells-stats.filled],['Felvärden',stats.errors],['Sparade formelvärden',stats.cached]);
    }else{
      const {r1,r2,c1,c2}=api.bounds(),calc=SheetCalc.engine(api.model());
      const values=[];
      for(const [key,c] of Object.entries(sheet.cells)){
        const pos=SheetCalc.coords(key);
        if(!pos||pos.row<r1||pos.row>r2||pos.col<c1||pos.col>c2)continue;
        const {value,error}=calc(sheet,key);
        if(task==='audit'&&error)rows.push([key,error+(value!=null?' · sparat värde '+value:'')+(c.formula?' · ='+c.formula:'')]);
        if(task==='outliers'&&!error&&Number.isFinite(value))values.push({key,value});
      }
      if(task==='outliers'){
        if(values.length<4)throw Error('Markera minst fyra tal med samma enhet.');
        values.sort((a,b)=>a.value-b.value);
        const quantile=q=>{
          const i=(values.length-1)*q,j=Math.floor(i),f=i-j;
          return values[j].value*(1-f)+values[Math.ceil(i)].value*f;
        };
        const a=quantile(.25),b=quantile(.75),margin=1.5*(b-a);
        rows.push(['Nedre gräns',a-margin],['Övre gräns',b+margin]);
        const hits=values.filter(p=>p.value<a-margin||p.value>b+margin);
        rows.push(['Möjliga avvikelser',hits.length]);
        for(const v of hits)rows.push([v.key,v.value]);
      }else if(rows.length===1)rows.push(['Kontroll','Inga formelfel i markeringen']);
    }
    const name={report:'Sammanställning',outliers:'Avvikelser',audit:'Formelkontroll'}[task];
    const pages=rows.slice(0,30).map(([heading,v])=>({heading,content:typeof v==='number'?v.toLocaleString('sv-SE',{maximumFractionDigits:8}):String(v??'—')}));
    const note=(task==='outliers'?'Gränserna ligger 1,5 kvartilavstånd utanför den första och tredje kvartilen. Felvärden utesluts. ':'')+
      (rows.length>30?'Visar de första 30 av '+rows.length+' rader. ':'')+'Nytt blad med fasta värden. Källbladet ändras inte.';
    return {name,pages,note,action:'Skapa rapportblad',apply:()=>{
      SheetCommands.writable();
      if(sheet.locked||api.model().structureLocked)throw Error('Bladet eller arbetsbokens struktur är skyddad.');
      const size=api.model().sheets.reduce((sum,s)=>sum+Object.keys(s.cells).length,0);
      if(size+rows.length*2>500000)throw Error('Rapporten ryms inte i arbetsboken. Välj ett mindre område.');
      let unique=name,i=2;
      while(api.model().sheets.some(s=>s.name.toLowerCase()===unique.toLowerCase()))unique=name+' '+i++;
      const cells={};
      rows.forEach(([h,v],i)=>{
        cells['A'+(i+1)]={value:h,edited:true,fmt:{bold:true,fill:'#e5f1fb'}};
        cells['B'+(i+1)]={value:v??'—',edited:true};
      });
      const sh={name:unique,path:'xl/worksheets/papyra-'+uid()+'.xml',cells,added:true,merges:[],reserved:[],
        columnSizes:{1:28,2:48},geometryChanges:[{axis:'col',values:{1:28,2:48}}]};
      api.createSheet(sh,'Skapade '+unique);
    }};
  }
  function deckPlan(task){
    const pages=[];
    for(const [i,s] of doc.layout.suite.slides.entries()){
      if(s.hidden)continue;
      const lines=s.objects.map(o=>o.kind==='table'?o.rows.map(r=>r.join(' · ')).join('\n'):o.text?.trim()).filter(Boolean);
      const heading=(i+1)+'. '+(lines.shift()||'Bild');
      if(task==='script')pages.push({heading,content:s.notes?.trim()||'Saknar talaranteckningar'});
      else pages.push({heading,content:lines.join('\n')||' '});
    }
    if(!pages.length)throw Error('Det finns inga synliga bilder att använda.');
    return documentPlan((task==='script'?'Talarmanus':'Åhörarkopia')+' – '+title(),pages);
  }
  // Inspect plain text nodes only. Never rewrite a link, a field or tracked changes.
  function reviewLanguage(){
    const rules=[
      [/\bmed anledning av att\b/giu,'eftersom'],
      [/\bi syfte att\b/giu,'för att'],
      [/\bpå grund av att\b/giu,'eftersom'],
      [/\bi händelse av att\b/giu,'om'],
      [/\bvid detta tillfälle\b/giu,'nu'],
      [/\bmed hjälp av\b/giu,'med'],
      [/\bdetta innebär att\b/giu,'det betyder att'],
      [/\bunder förutsättning att\b/giu,'om'],
      [/\bi dagsläget\b/giu,'nu'],
      [/\bta i beaktande\b/giu,'tänka på'],
      [/\bges möjlighet att\b/giu,'får'],
      [/\bpå ett sådant sätt att\b/giu,'så att'],
      [/ {2,}(?=\p{L})/gu,' '],
      [/ +([,.!?])(?=\s|$)/gu,'$1']
    ];
    const suggestions=[];
    const walker=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);
    let entry;
    while((entry=walker.nextNode())&&suggestions.length<40){
      if(entry.parentElement.closest('a,del,ins,pre,code,[contenteditable=false],[data-word-field],.doc-toc'))continue;
      const before=entry.data;
      let after=before;
      for(const [pattern,value] of rules){
        after=after.replace(pattern,(match,tail)=>{
          if(value==='$1')return tail;
          if(match.toUpperCase()===match)return value.toUpperCase();
          return /^\p{Lu}/u.test(match)?value[0].toUpperCase()+value.slice(1):value;
        });
      }
      if(before!==after)suggestions.push({entry,before,after});
    }
    const box=node('div',undefined,'pro-box'),list=node('div',undefined,'pro-result');
    section('Granska svenska formuleringar').append(box);
    box.append(node('p',suggestions.length?'Lokala språkregler för hela dokumentet. Markera de ändringar som passar. Upp till 40 textavsnitt visas åt gången.':'Inga förslag från de lokala språkreglerna.','dlg-note'));
    if(!suggestions.length)return;
    const apply=button('Använd markerade',protect(()=>{
      const ready=suggestions.filter(s=>s.choice.checked);
      if(!ed.isContentEditable||ready.some(s=>!ed.contains(s.entry)||s.entry.data!==s.before))throw Error('Texten är ändrad eller skyddad. Granska den på nytt.');
      dialog.close();
      for(const s of ready)s.entry.data=s.after;
      changed();ed.focus({preventScroll:true});notify('Uppdaterade '+ready.length+' textavsnitt. Ångra med Ctrl+Z.');
    }),'primary');
    apply.disabled=true;
    for(const s of suggestions){
      const row=node('div'),select=node('label'),choice=node('input');
      choice.type='checkbox';s.choice=choice;
      choice.onchange=()=>{apply.disabled=!suggestions.some(r=>r.choice.checked)};
      select.append(choice,node('span',' Använd ändring'));
      row.append(node('small','Original'),node('p',s.before),node('strong','Förslag'),node('p',s.after),select);
      list.append(row);
    }
    box.append(list,controls(button('Avbryt',()=>dialog.close()),apply));
  }
  const actionIcons={
    summary:'text-align-start',language:'spell-check',slides:'slide-play',quiz:'clipboard-list',
    report:'table-2',outliers:'chart-no-axes-column',audit:'search',
    script:'notebook-pen',handout:'file-text',review:'check-square'
  };
  const actions={
    word:[
      ['summary','Sammanfatta texten','Välj ut de viktigaste meningarna i originalets ordning.','sammanfattning sammanfatta korta kortversion referat summera viktigaste meningar'],
      ['language','Granska svenska formuleringar','Jämför original och förslag i hela dokumentet.','förbättra svenska granska förenkla texten klarspråk språk språkgranska'],
      ['slides','Skapa en presentation','En bild per avsnitt med hela texten som talarmanus.','presentation powerpoint bildspel bilder pptx presentera'],
      ['quiz','Gör en lucktext med facit','Välj ut innehållsord för en övning i ett nytt dokument.','quiz frågor lucktext övning facit test elevuppgift']
    ],
    xlsx:[
      ['report','Sammanställ markeringen','Visa statistik och skapa ett separat rapportblad.','rapport sammanfatta summera summa statistik medelvärde median analysera sammanställ'],
      ['outliers','Hitta avvikelser','Kontrollera ovanligt höga eller låga värden.','avvikelser avvikande udda ovanliga låga höga extremvärden'],
      ['audit','Kontrollera formler','Lista celler med fel eller sparade formelvärden.','fel kontrollera formelfel formler beräkningsfel']
    ],
    pptx:[
      ['script','Samla talaranteckningarna','Skapa ett manus för synliga bilder.','anteckningar talarmanus talaranteckningar manus föredrag'],
      ['handout','Skapa åhörarkopia','Exportera texten i synliga bilder utan talarmanus.','elevkopia åhörarkopia elevblad kopia text dokument arbetsblad åhörare handout'],
      ['review','Kontrollera presentationen','Granska bilderna och uppskatta din taltid.','taltid tempo tid kontrollera granska minuter fel']
    ]
  };
  function assist(){
    if(!doc||document.querySelector('.slide-show'))return;
    const source=doc, revision=version, mode=kind(), list=actions[mode];
    const sections=mode==='word'?inputSections():null;
    const selected=mode==='word'&&!getSelection().isCollapsed&&ed.contains(getSelection().anchorNode)&&ed.contains(getSelection().focusNode);
    const api=mode==='xlsx'?OfficeStudio.sheetApi():null;
    const scope=api ? api.sheet().name+' · '+api.start()+' – '+api.end():selected?'Markerad text':title();
    section('Zagros-assistenten');
    const box=node('div',undefined,'pro-box'), input=node('input'),grid=node('div',undefined,'pro-grid');
    const note=node('div',label[mode]+'  /  '+scope,'pro-source');
    const help=node('p','Lokalt på datorn. Välj en uppgift eller sök med egna ord. Inget skickas till en molntjänst.','dlg-note');
    const form=node('form');
    input.type='search';input.placeholder='Vad vill du göra?';input.setAttribute('aria-label',input.placeholder);
    form.append(input);box.append(note,form,grid,help);body.append(box);
    function check(){if(source!==doc||revision!==version)throw Error('Innehållet har ändrats. Öppna assistenten igen.')}
    function preview(task,n=4){
      check();
      if(task==='review'){SlideUI.reviewDeck();return}
      if(task==='language'){reviewLanguage();return}
      const plan=mode==='word'?writerPlan(task,sections,n):mode==='xlsx'?sheetPlan(task):deckPlan(task);
      const result=node('div',undefined,'pro-result');
      for(const p of plan.pages){
        const row=node('div');row.append(node('strong',p.heading),node('p',p.content));result.append(row);
      }
      const back=button('Tillbaka',()=>{box.replaceChildren(note,form,grid,help);input.focus()});
      const run=button(plan.action,protect(async()=>{check();run.disabled=true;dialog.close();await plan.apply()}),'primary','plus');
      const heading=node('h3',plan.name);
      box.replaceChildren(note,heading);
      if(['summary','quiz'].includes(task)){
        const count=node('select');
        for(const number of [2,3,4,5,8,10])count.append(new Option(number,number));
        count.value=n;count.onchange=protect(()=>preview(task,+count.value));
        box.append(field(task==='summary'?'Högst antal meningar':'Högst antal luckor',count));
      }
      box.append(result,node('p',plan.note||'Resultatet skapas i en ny flik. Kontrollera innehållet innan du delar det.','dlg-note'),controls(back,run));
      run.focus();
    }
    function search(){
      const words=terms(input.value).filter(w=>!['texten','text','skapa','dokument','gör'].includes(w));
      const ranked=list.map(([task,name,info,aliases])=>{
        const termsList=terms(aliases+' '+name);
        const score=words.filter(w=>termsList.some(v=>w===v||(w.length>4&&v.startsWith(w.slice(0,5))))).length;
        return {task,name,info,score};
      }).sort((a,b)=>b.score-a.score);
      grid.replaceChildren();
      if(input.value.trim()&&!ranked[0].score)grid.append(node('p','Ingen säker träff. Välj en uppgift nedan.','dlg-note'));
      for(const item of ranked){
        const choice=button('',protect(()=>preview(item.task)),'pro-choice',actionIcons[item.task]);
        choice.type='button';
        const copy=node('span');copy.append(node('strong',item.name),node('small',item.info));
        choice.append(copy,icon('chevron-right'));grid.append(choice);
      }
      form.onsubmit=e=>{e.preventDefault();if(ranked[0].score || !input.value.trim())grid.querySelector('button').click()};
    }
    const verifyButton=button('Kontrollera Office-fil',verify,'pro-file-check','check-square');
    input.oninput=search;search();body.append(verifyButton,button('Fler verktyg och AI',Work24.open));input.focus();
  }
  // Test export in memory. Compare document content, not ZIP sizes or timestamps.
  async function checkExport(target,root,name){
    const model=target.layout.suite;
    const notices=[...(target.fileWarnings||[])], checks=[];
    function check(ok,what){checks.push({ok,what})}
    if(!model){
      const kept=target.wordSource && await PapyraFiles.patchOriginal(target.wordSource,root,target.layout);
      const file=kept||await Word.write(root,name,target.layout);
      const read=await Word.read(file);
      const view=node('div');view.innerHTML=read.html;
      check(compact(root.textContent)===compact(view.textContent),'Dokumenttext');
      for(const [selector,label] of [['table','Tabeller'],['img','Bilder'],['a','Länkar'],['h1,h2,h3,h4,h5,h6','Rubriker']]){
        const count=root.querySelectorAll(selector).length;
        check(count===view.querySelectorAll(selector).length,label+' · '+count);
      }
      if(target.externalWord&&!kept)notices.push('Word-filen behöver byggas om. Spara som en ny fil.');
      notices.push(...read.warnings);
    }else{
      const data=await PapyraSuite.exportFile(target,model),again=makeDoc();
      await PapyraSuite.importInto(again,data,model.kind);
      const other=again.layout.suite;
      if(model.kind==='xlsx'){
        check(model.sheets.length===other.sheets.length,'Antal blad');
        for(const [i,s] of model.sheets.entries()){
          const t=other.sheets[i];
          if(!t){check(false,'Saknat blad · '+s.name);continue}
          let values=0,formulas=0,errors=0;
          for(const [k,c] of Object.entries(s.cells)){
            const next=t.cells[k];
            if(c.formula){
              if(!next?.formula||Formulas14.toExcel(c.formula)!==Formulas14.toExcel(next.formula))formulas++;
            }else if((c.value??'')!==(next?.value??''))values++;
            if(c.type==='e')errors++;
          }
          check(s.name===t.name && !values && !formulas,s.name+' · '+values+' ändrade värden, '+formulas+' ändrade formler');
          check((s.charts||[]).length===(t.charts||[]).length && (s.merges||[]).length===(t.merges||[]).length,s.name+' · antal diagram och sammanfogningar');
          if(errors)notices.push(s.name+' innehåller '+errors+' sparade felvärden.');
        }
      }else{
        check(model.slides.length===other.slides.length,'Antal bilder');
        let tables=0,notes=0,objects=0,hidden=0,unsupported=0;
        for(const [i,s] of model.slides.entries()){
          const t=other.slides[i];if(!t)continue;
          if(compact(s.notes)!==compact(t.notes))notes++;
          if(!!s.hidden!==!!t.hidden)hidden++;
          unsupported+=s.unsupported||0;
          const byId=new Map(t.objects.map(o=>[String(o.id),o]));
          for(const o of s.objects){
            const after=byId.get(String(o.id));
            if(o.kind==='table'){if(JSON.stringify(o.rows)!==JSON.stringify(after?.rows))tables++}
            else if(after?.kind!==o.kind || (o.kind==='text'&&compact(after.text)!==compact(o.text)))objects++;
          }
        }
        check(!objects,'Text och objekt · '+objects+' avvikelser');
        check(!tables,'Tabellinnehåll · '+tables+' avvikelser');
        check(!notes,'Talaranteckningar · '+notes+' avvikelser');
        check(!hidden,'Dolda bilder · '+hidden+' avvikelser');
        if(unsupported)notices.push(unsupported+' avancerade objekt kan inte granskas här.');
      }
    }
    return {checks,notices:[...new Set(notices)]};
  }
  async function verify(){
    const target=doc,v=version,format=kind()==='word'?'DOCX':kind().toUpperCase();
    const box=node('div',undefined,'pro-box');
    section('Kontrollera Office-fil · '+format).append(box);
    box.append(node('p','Sparar en testkopia i minnet och läser tillbaka den …','dlg-note'));
    try{
      const result=await checkExport({...target,layout:structuredClone(target.layout)},ed.cloneNode(true),title());
      if(!box.isConnected||!dialog.open)return;
      if(target!==doc||v!==version)throw Error('Dokumentet har ändrats. Kör kontrollen igen.');
      const passed=result.checks.every(c=>c.ok);
      box.replaceChildren(node('h3',passed?'Inga skillnader i de kontrollerade delarna':'Granska skillnaderna innan du sparar'));
      for(const c of result.checks)box.append(node('p',(c.ok?'✓  ':'⚠  ')+c.what,c.ok?'pro-pass':'pro-warn'));
      for(const n of result.notices)box.append(node('p',n,'pro-warn'));
      box.append(node('p','Kontrollen gäller '+format+' i Zagros Office. Layout och utseende i Microsoft Office kan skilja sig. Ingen fil har skrivits över.','dlg-note'));
      if(!target.odfFormat&&!mainIsText())box.append(controls(button('Spara som …',protect(()=>{dialog.close();return saveFile(true)}),'primary','copy')));
    }catch(error){if(box.isConnected)box.replaceChildren(node('p',error.message,'pro-warn'))}
  }
  $('proAssist').onclick=protect(assist);
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape')hidePreview();
    if((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='m'&&!dialog.open&&!e.isComposing){
      e.preventDefault();e.stopImmediatePropagation();assist();
    }
  },true);
  async function miniature(area,id){
    const active=doc.id===id;
    const d=active?doc:db&&await requestResult(db.transaction('docs').objectStore('docs').get(id));
    if(!d||!area.isConnected)return;
    const model=d.layout.suite;
    if(!model){
      const tpl=document.createElement('template');tpl.innerHTML=active?ed.innerHTML:d.html;
      for(const block of [...tpl.content.children].slice(0,7)){
        area.append(node(/^H[1-6]$/.test(block.tagName)?'b':'span',clip(compact(block.textContent),110)));
      }
    }else if(model.kind==='xlsx'){
      const s=model.sheets.find(s=>!s.hidden);
      if(s)for(let r=1;r<=6;r++)for(let c=1;c<=4;c++){
        const cell=s.cells[SheetCalc.address(r,c)];
        area.append(node('span',cell?.value??cell?.cached??(cell?.formula?'ƒ':'')));
      }
    }else{
      const cover=model.slides.find(s=>!s.hidden);
      if(!cover)return;
      if(/^#[\da-f]{6}$/i.test(cover.bg))area.style.backgroundColor=cover.bg;
      for(const o of cover.objects.slice(0,40)){
        const part=node('span',clip(o.text||'',60));
        for(const [attr,v] of [['top',o.y],['left',o.x],['width',o.w],['height',o.h]])part.style[attr]=v+'%';
        if(/^#[\da-f]{6}$/i.test(o.fill))part.style.backgroundColor=o.fill;
        if(/^#[\da-f]{6}$/i.test(o.color))part.style.color=o.color;
        if(o.bold)part.style.fontWeight='bold';
        if(o.size>26)part.style.fontSize='10px';
        area.append(part);
      }
    }
  }
  return {reviewLanguage,summary,terms,writerPlan,inputSections,createSlides,assist,settings,verify,checkExport,draggableHeading,miniature};
})();
