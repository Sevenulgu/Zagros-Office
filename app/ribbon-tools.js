'use strict';
const RibbonTools = (() => {
  function choices(title, rows) {
    section(title);
    const list = node('div', undefined, 'dlg-list ribbon-menu-list');
    for (const [label, run, glyph, enabled = true] of rows) {
      const item = button(label, protect(async () => { dialog.close(); await run() }), '', glyph);
      item.disabled = !enabled;
      list.append(item);
    }
    body.append(list);
  }

  function draw(c) {
    const original = c.img?.dataset.papyraInk ? c.img : null;
    section(original ? 'Redigera teckning' : 'Rita i dokumentet');
    const canvas = node('canvas'), ctx = canvas.getContext('2d'), width = 1000, height = 440;
    canvas.width = width; canvas.height = height; canvas.className = 'drawing-paper';
    canvas.setAttribute('aria-label', 'Rityta för mus, penna eller finger');
    const pen = Edit.opts([['pen','Penna'],['marker','Överstrykningspenna'],['erase','Suddgummi']]);
    const color = node('input'), size = node('input'), alt = Edit.textbox(original?.alt || 'Teckning');
    color.type = 'color'; color.value = '#65478c'; size.type = 'range'; size.min = 2; size.max = 36; size.value = 5;
    const strokes = []; let active = null, base = null;
    function render() {
      ctx.clearRect(0,0,width,height);
      if (base) ctx.drawImage(base,0,0,width,height);
      for (const s of strokes) {
        ctx.save(); ctx.globalCompositeOperation = s.mode === 'erase' ? 'destination-out' : 'source-over';
        ctx.strokeStyle = s.color; ctx.globalAlpha = s.mode === 'marker' ? .38 : 1;
        ctx.lineWidth = s.size * (s.mode === 'pen' ? 1 : 3); ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(...s.points[0]);
        if (s.points.length === 1) ctx.lineTo(s.points[0][0]+.1,s.points[0][1]);
        else for (let i=1;i<s.points.length;i++) ctx.lineTo(...s.points[i]);
        ctx.stroke(); ctx.restore();
      }
    }
    if (original) { base = original; render() }
    function point(e) { const b=canvas.getBoundingClientRect(); return [(e.clientX-b.left)*width/b.width,(e.clientY-b.top)*height/b.height] }
    canvas.onpointerdown = e => {
      if(active || e.button!==0)return; canvas.setPointerCapture(e.pointerId);
      active={id:e.pointerId,mode:pen.value,color:color.value,size:Number(size.value),points:[point(e)]};
      strokes.push(active);render();
    };
    canvas.onpointermove=e=>{if(active?.id===e.pointerId){active.points.push(point(e));render()}};
    canvas.onpointerup=canvas.onpointercancel=e=>{if(active?.id===e.pointerId)active=null};
    const options=node('div',undefined,'ink-options');
    options.append(field('Verktyg',pen),field('Färg',color),field('Bredd',size),button('Ångra drag',()=>{strokes.pop();render()}));
    body.append(options,canvas,field('Bildbeskrivning',alt),controls(button('Avbryt',()=>dialog.close()),button(original?'Spara teckning':'Infoga teckning',()=>{
      if(!base&&!strokes.some(s=>s.mode!=='erase')){notify('Rita på ytan först.');return}
      if (doc?.id!==c.id)return;
      const img=original||new Image();img.src=canvas.toDataURL('image/png');img.alt=alt.value.trim()||'Teckning';img.dataset.papyraInk='1';
      dialog.close();if(original){changed();return}
      img.width=480;img.height=Math.round(480*height/width);img.setAttribute('draggable','true');if(c.r)Edit.setRange(c.r);insertHTML(img.outerHTML);
    },'primary')));
  }

  function editorReview() {
    section('Textgranskaren');
    const checks=[
      ['Upprepat ord',/(?<![\p{L}\p{M}])([\p{L}\p{M}]+)\s+\1(?![\p{L}\p{M}])/giu],
      ['Extra blanksteg',/ {2,}/gu],['Upprepat skiljetecken',/[!?]{2,}|,{2,}/gu],
      ['Möjligen lång mening',/[^.!?\n]*[.!?](?:[”’])?|[^.!?\n]+$/gu]
    ];
    const hits=[];
    for(const group of textGroups()) for(const [label,re] of checks) for(const match of group.text.matchAll(re)){
      if(label==='Möjligen lång mening' && match[0].trim().split(/\s+/).length<28)continue;
      const start=match.index,end=start+match[0].length,a=group.nodes.find(x=>x.pos+x.n.length>start),b=group.nodes.find(x=>x.pos+x.n.length>=end);
      if(!a||!b)continue;const r=document.createRange();r.setStart(a.n,start-a.pos);r.setEnd(b.n,end-b.pos);
      hits.push([label,group.text.slice(Math.max(0,start-18),Math.min(group.text.length,end+18)).trim(),r]);
    }
    body.append(node('p',hits.length ? hits.length+' träffar. Välj en rad för att markera texten.' : 'Inga träffar för upprepade ord, extra blanksteg, upprepade skiljetecken eller långa meningar.','dlg-note'));
    const list=node('div',undefined,'dlg-list');for(const [label,sample,r] of hits.slice(0,150))list.append(button(label+' · '+sample.slice(0,85),()=>{dialog.close();Edit.setRange(r,true)}));
    body.append(list,button('Granska stavning',()=>Spelling.review()));
  }

  const packs=[
    {name:'Lärarrespons',items:[['Utveckla resonemanget','Ge ett konkret exempel som visar hur du tänker.'],['Jämför perspektiv','Beskriv två perspektiv. Vad skiljer dem åt?']]},
    {name:'Källkritik',items:[['Källfrågor','Vem står bakom källan? När publicerades den? Vilka belägg finns?'],['Källkort','Titel · Avsändare · Publiceringsdatum · Länk']]},
    {name:'Lektionsstart',items:[['Startfråga','Vad minns du från förra lektionen?'],['Avslutande fråga','Vad tar du med dig från dagens lektion?']]}
  ];
  function stored(key){try{const data=JSON.parse(getItem(key)||'[]');return Array.isArray(data)?data:[]}catch{return []}}
  function valid(p){return p&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=60&&Array.isArray(p.items)&&p.items.length>0&&p.items.length<=50&&p.items.every(row=>Array.isArray(row)&&row.length===2&&row.every((x,i)=>typeof x==='string'&&x.trim().length>0&&x.length<=(i?4000:90)))}
  function addins(c) {
    section('Zagros Office-tillägg');
    const custom=stored('extraPacks').filter(valid), enabled=new Set(stored('enabledPacks'));
    for(const pack of [...packs,...custom]){
      const row=node('div',undefined,'addon-row');const toggle=node('input');toggle.type='checkbox';toggle.checked=enabled.has(pack.name);
      const label=node('label');label.append(toggle,' '+pack.name);row.append(label);
      toggle.onchange=()=>{if(toggle.checked)enabled.add(pack.name);else enabled.delete(pack.name);setItem('enabledPacks',JSON.stringify([...enabled]));addins(c)};
      if(toggle.checked)for(const [title,text] of pack.items)row.append(button(title,protect(()=>{if(doc?.id!==c.id)return;dialog.close();if(c.insertText)c.insertText(text);else Edit.text(c,text)})));
      body.append(row);
    }
    const picker=node('input');picker.type='file';picker.accept='.json,application/json';picker.hidden=true;
    picker.onchange=protect(async()=>{const f=picker.files[0];if(!f)return;if(f.size>220000)throw Error('Tilläggsfilen är för stor.');
      const p=JSON.parse(await f.text());if(!valid(p))throw Error('Välj ett Zagros Office-tillägg med namn och textblock enligt exempelfilen.');
      if([...packs,...custom].some(x=>x.name===p.name))throw Error('Ett tillägg med samma namn finns redan.');
      const next=[...custom,{name:p.name,items:p.items}];if(next.length>20)throw Error('Högst 20 egna tillägg kan installeras.');
      setItem('extraPacks',JSON.stringify(next));enabled.add(p.name);setItem('enabledPacks',JSON.stringify([...enabled]));addins(c)});
    body.append(picker,controls(button('Hämta exempelfil',()=>Fieldwork.download(new Blob([JSON.stringify({name:'Mina frågor',items:[['Exitfråga','Vilken fråga vill du undersöka vidare?']]},null,2)],{type:'application/json'}),'Zagros Office-tillagg.json')),button('Installera tillägg från fil …',()=>picker.click())));
  }
  function share(c){
    const name=short($('title').value),filename=cleanName(name)+'.docx',root=ed.cloneNode(true),layout=structuredClone(doc.layout);
    // Prepare the file before the share button is pressed, retaining user activation for navigator.share.
    section('Dela dokument');body.append(node('p',filename,'share-filename'));const target=node('div',undefined,'dlg-list');body.append(target);
    const save=button('Spara delningskopia …',protect(async()=>{await PapyraFiles.shareCopy(await ready,filename);dialog.close();notify('Delningskopian har sparats.')}),'','download');
    const ready=Word.write(root,name,layout).then(blob=>new File([blob],filename,{type:docxType}));save.disabled=true;target.append(save);
    ready.then(file=>{save.disabled=false;if(window.chrome?.webview)target.prepend(button('Kopiera DOCX-fil',protect(async()=>{await PapyraFiles.copyDocx(file);dialog.close();notify('Dokumentfilen är kopierad. Klistra in den som bilaga.')}),'','copy'));if(navigator.canShare?.({files:[file]}))target.prepend(button('Dela med en app …',protect(async()=>{await navigator.share({files:[file],title:name});dialog.close()}),'','folder-open'))}).catch(e=>{if(target.isConnected)message('Delningskopian kunde inte skapas',e.message)});
    const selected=c.r?.toString();target.append(button(selected?'Kopiera markerad text':'Kopiera dokumenttext',()=>Edit.writeClip(selected||ed.innerText),'','copy'));
  }
  function dictate(c){
    if(c.r)Edit.setRange(c.r);else restore();
    if(window.chrome?.webview){window.chrome.webview.postMessage('dictate|'+uid()+'|');return}
    notify('Placera markören i dokumentet och tryck Windows + H för att diktera.');
  }
  return {choices,draw,editorReview,addins,share,dictate};
})();
