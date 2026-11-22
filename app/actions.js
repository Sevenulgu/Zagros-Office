'use strict';
(()=>{
  const {add,opts,textbox,form,pick,after,goto,selectRun,changeText,cleanClone,sameParent,writeClip,noteData,selected}=Edit;
  const hasP=c=>!!c.p,hasBlock=c=>c.blocks.length>0,hasImg=c=>!!c.img,hasCell=c=>!!c.cell,hasLink=c=>!!c.link;
  function style(c,props){changeText(c,el=>Object.assign(el.style,props),true)}
  function pStyle(c,key,value){for(const p of c.blocks)p.style[key]=value;changed()}
  function toggleParagraph(c,key,enabled){pStyle(c,key,c.blocks.every(p=>p.style[key]===enabled)?'':enabled)}
  add('word',c=>selectRun(c,'word'),c=>!!c.r&&(hasP(c)||hasCell(c)));
  add('sentence',c=>selectRun(c,'sentence'),c=>!!c.r&&(hasP(c)||hasCell(c)));
  add('paragraph',c=>pick(c.p),hasP);
  add('count',c=>{const t=c.r.toString();message('Statistik för markeringen',countWords(t)+' ord · '+Array.from(t).length+' tecken med blanksteg · '+Array.from(t.replace(/\s/gu,'')).length+' tecken utan blanksteg.')},selected);
  add('case',c=>{const control=opts([['upper','VERSALER'],['lower','gemener'],['sentence','Stor bokstav i början av meningar']]);form('Ändra versaler och gemener',[['Skrivsätt',control]],kind=>{
    let next=true;changeText(c,t=>kind==='upper'?t.toLocaleUpperCase('sv'):kind==='lower'?t.toLocaleLowerCase('sv'):Array.from(t).map(ch=>{if(/[.!?]/u.test(ch)){next=true;return ch}if(!/\p{L}/u.test(ch))return ch;const v=next?ch.toLocaleUpperCase('sv'):ch.toLocaleLowerCase('sv');next=false;return v}).join(''))
  })},selected);
  add('spaces',c=>{let last=false;changeText(c,t=>Array.from(t,ch=>{const blank=ch===' ',out=blank&&last?'':ch;last=blank;return out}).join(''))},selected);
  let copied=null;
  function charStyle(el){const cs=getComputedStyle(el);return Object.fromEntries(['fontFamily','fontSize','fontStyle','fontWeight','fontVariantCaps','color','backgroundColor','textDecorationLine','textDecorationStyle','letterSpacing'].map(k=>[k,cs[k]]).filter(([k,v])=>v&&!(k==='backgroundColor'&&v==='rgba(0, 0, 0, 0)')))}
  add('formatCopy',c=>{copied=charStyle(c.r?.startContainer.nodeType===3?c.r.startContainer.parentElement:c.el);notify('Teckenformat kopierat. Markera nästa text och välj Använd kopierat teckenformat.')});
  add('formatApply',c=>style(c,copied),c=>!!copied&&selected(c));
  add('tracking',c=>form('Teckenavstånd',[['Avstånd',opts([['0pt','Normalt'],['0.5pt','Lite glesare'],['1.5pt','Glesare'],['-0.5pt','Tätare']])]],v=>style(c,{letterSpacing:v})),selected);
  function firstStyle(c){return getComputedStyle(Edit.chunks(c)[0].n.parentElement)}
  add('smallcaps',c=>style(c,{fontVariantCaps:firstStyle(c).fontVariantCaps==='small-caps'?'normal':'small-caps'}),selected);
  add('double',c=>{const off=firstStyle(c).textDecorationStyle==='double';style(c,{textDecorationLine:off?'none':'underline',textDecorationStyle:off?'solid':'double'})},selected);
  const sizes=[6,7,8,9,10,11,12,14,16,18,20,22,24,26,28,32,36,40,48,54,60,72,80,96,120];
  for(const [id,up] of [['sizeUp',true],['sizeDown',false]])add(id,c=>changeText(c,(el,n)=>{const now=parseFloat(getComputedStyle(n.parentElement).fontSize)*.75;el.style.fontSize=((up?sizes.find(x=>x>now+.01):[...sizes].reverse().find(x=>x<now-.01))||(up?Math.min(400,Math.ceil(now)+2):6))+'pt'},true),selected);
  add('plainPaste',async c=>{try{const t=await navigator.clipboard.readText();if(doc.id===c.id)Edit.text(c,t)}catch{const t=textbox('',true);form('Klistra in endast text',[['Klistra in med Ctrl+V',t]],v=>Edit.text(c,v),'Infoga')}});

  add('duplicate',c=>{const copy=cleanClone(c.p);c.p.after(copy);goto(copy);changed()},hasP);
  for(const [id,up] of [['moveUp',true],['moveDown',false]]){const sib=p=>up?p.previousElementSibling:p.nextElementSibling;
    add(id,c=>{const other=sib(c.p);if(up)other.before(c.p);else other.after(c.p);goto(c.p);changed()},c=>hasP(c)&&!!sib(c.p)&&sib(c.p).matches(Edit.blockSelector))}
  const collator=new Intl.Collator('sv',{numeric:true,sensitivity:'base'});
  const order=()=>opts([['asc','Stigande (A–Ö)'],['desc','Fallande (Ö–A)']]);
  add('sortP',c=>form('Sortera markerade stycken',[['Ordning',order()]],v=>{
    const anchor=document.createComment('sort');c.blocks[0].before(anchor);anchor.replaceWith(...[...c.blocks].sort((a,b)=>(v==='asc'?1:-1)*collator.compare(a.textContent,b.textContent)));changed()
  }),c=>sameParent(c)&&c.blocks.length>1);
  for(const [id,minus] of [['first',false],['hanging',true]])add(id,c=>form(minus?'Hängande indrag':'Första radens indrag',[['Storlek',opts([['18','18 pt'],['24','24 pt'],['36','36 pt'],['0','Ta bort']])]],v=>{for(const p of c.blocks){if(minus)p.style.marginLeft=v+'pt';p.style.textIndent=(minus?-Number(v):Number(v))+'pt'}changed()}),hasBlock);
  add('shade',c=>form('Bakgrundsfärg för stycke',[['Färg',opts([['#fff1bf','Ljusgul'],['#e0ebf6','Ljusblå'],['#e1efdf','Ljusgrön'],['#f4e2db','Persika'],['','Ingen']])]],v=>pStyle(c,'backgroundColor',v)),hasBlock);
  add('lineBelow',c=>{const off=c.blocks.every(p=>p.dataset.bottomLine);for(const p of c.blocks)if(off)delete p.dataset.bottomLine;else p.dataset.bottomLine='1';changed()},hasBlock);
  add('keepNext',c=>toggleParagraph(c,'breakAfter','avoid'),hasBlock);add('keepLines',c=>toggleParagraph(c,'breakInside','avoid'),hasBlock);add('before',c=>toggleParagraph(c,'breakBefore','page'),hasBlock);
  add('startList',c=>{const n=textbox(c.list.start||1);n.type='number';n.min=1;n.max=9999;n.required=true;form('Listans startnummer',[['Starta med',n]],v=>{c.list.start=Number(v);changed()})},c=>!!c.list);
  add('textTable',c=>form('Omvandla text till tabell',[['Kolumnavgränsare',opts([['tab','Tabb'],['semi','Semikolon'],['bar','Lodrätt streck']])]],v=>{
    const rows=c.blocks.flatMap(p=>{const el=p.cloneNode(true);for(const br of el.querySelectorAll('br'))br.replaceWith('\n');return el.textContent.split(/\r?\n/)}).map(line=>line.split(({tab:'\t',semi:';',bar:'|'})[v]));const width=Math.max(...rows.map(row=>row.length));if(width>60||rows.length>1000){notify('Välj högst 60 kolumner och 1 000 rader.');return}
    const t=node('table');for(const values of rows){const row=t.insertRow();for(let i=0;i<width;i++){const cell=row.insertCell();cell.textContent=values[i]?.trim()||'';if(!cell.textContent)cell.append(node('br'))}}
    c.blocks[0].before(t);c.blocks.forEach(p=>p.remove());goto(t.rows[0].cells[0]);changed()
  },'Omvandla','Varje valt stycke blir en rad. Texten flyttas till cellerna.'),c=>sameParent(c)&&c.blocks.every(p=>p.matches('p,h1,h2,h3,blockquote')&&!p.querySelector('img,table')&&!p.dataset.comments&&!p.dataset.bookmark));
  add('date',c=>{const now=new Date();const dates=[{year:'numeric',month:'long',day:'numeric'},{year:'numeric',month:'2-digit',day:'2-digit'},{weekday:'long',day:'numeric',month:'long'}].map(config=>now.toLocaleDateString('sv-SE',config));form('Infoga datum',[['Format',opts(dates)]],v=>Edit.text(c,v),'Infoga')});
  add('time',c=>Edit.text(c,new Date().toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'})));
  add('filename',c=>Edit.text(c,short($('title').value)));add('nbsp',c=>Edit.text(c,'\u00a0'));add('nbhyphen',c=>Edit.text(c,'\u2011'));
  add('symbols',c=>{section('Infoga symbol');const g=node('div',undefined,'symbol-grid');for(const ch of Array.from('§©®°±×÷≈≠≤≥∞π√ΔΣΩµ←→↑↓↔✓✗★●€£¥‰½¼¾•…–—'))g.append(button(ch,()=>{dialog.close();Edit.text(c,ch)}));body.append(g)});
  add('check',c=>{const mark=c.el.closest('[data-check]')||(c.r?.startContainer.nodeType===3?c.r.startContainer.parentElement.closest('[data-check]'):null);if(mark){mark.textContent=mark.textContent==='☑'?'☐':'☑';changed()}else{range=c.r;insertHTML('<span data-check="1">☐</span> ')}});
  ed.addEventListener('dblclick',e=>{const mark=e.target.closest('[data-check]');if(mark){e.preventDefault();mark.textContent=mark.textContent==='☑'?'☐':'☑';changed()}});
  add('rule',c=>{const h=node('hr');h.className='horizontal-rule';h.contentEditable='false';Edit.insertAfterBlock(c,h)});
  for(const [id,title] of [['header','Sidhuvud'],['footer','Sidfot']])add(id,()=>{const v=textbox(doc.layout[id]||'');v.maxLength=200;form(title,[['Text på varje sida',v]],t=>{doc.layout[id]=t.trim();applyLayout();changed()},'Spara')});
  add('pages',()=>{doc.layout.pageNumber=!doc.layout.pageNumber;applyLayout();changed();notify(doc.layout.pageNumber?'Sidnummer visas i sidfoten.':'Sidnumren har tagits bort.')});
  function pageFurniture(){if(!doc)return;const l=doc.layout;if($('headText').value!==(l.header||''))$('headText').value=l.header||'';if($('footText').value!==(l.footer||''))$('footText').value=l.footer||'';$('pageField').textContent=l.pageNumber?'Sida #':'';
    function cssString(t){return '"'+String(t||'').replace(/[\u0000-\u001f"\\<>]/g,c=>'\\'+c.charCodeAt(0).toString(16)+' ')+'"'}
    $('printRules').textContent+=' @page { @top-left { content: '+cssString(l.header)+'; font: 9pt Arial; } @bottom-left { content: '+cssString(l.footer)+'; font: 9pt Arial; } @bottom-right { content: '+(l.pageNumber?'"Sida " counter(page)':'none')+'; font: 9pt Arial; } }'
  }
  document.addEventListener('paperlayout',pageFurniture);editorReady.then(()=>{if(!doc)return;applyLayout()});
  function saveNotes(p,notes){if(notes.length)p.dataset.comments=JSON.stringify(notes);else delete p.dataset.comments;changed()}
  add('note',c=>{const t=textbox('',true);t.required=true;t.maxLength=4000;form('Ny styckekommentar',[['Kommentar',t]],v=>{if(v.trim())saveNotes(c.p,[...noteData(c.p),{text:v.trim(),author:getItem('author')||'Lärare',date:new Date().toISOString()}])},'Lägg till','Kommentaren knyts till hela stycket och följer med i DOCX.')},hasP);
  function showNotes(){
    section('Kommentarer');const list=node('div',undefined,'note-list');let count=0;
    for(const p of ed.querySelectorAll('[data-comments]'))for(const [index,comment] of noteData(p).entries()){
      const item=node('section'),title=node('strong',(comment.resolved?'Löst · ':'')+(comment.author||'Kommentar')),quote=node('small',p.textContent.slice(0,85));count++;
      const go=button('Visa stycke',()=>{dialog.close();goto(p)}),edit=button('Redigera',()=>{const t=textbox(comment.text,true);t.required=true;t.maxLength=4000;form('Redigera kommentar',[['Kommentar',t]],v=>{const notes=noteData(p);notes[index]={...notes[index],text:v.trim()};saveNotes(p,notes);showNotes()},'Spara')});
      const del=button('Ta bort',()=>{const notes=noteData(p);notes.splice(index,1);saveNotes(p,notes);showNotes()});item.append(title,quote,node('p',comment.text),controls(go,edit,del));list.append(item)
    }
    if(!count)list.append(node('p','Dokumentet har inga kommentarer.','dlg-note'));body.append(list)
  }
  add('notes',showNotes);
  add('bookmark',c=>{const t=textbox(c.p.dataset.bookmark||'');t.pattern='[A-Za-z][A-Za-z0-9_]{0,39}';t.maxLength=40;t.required=true;
    t.oninput=()=>t.setCustomValidity([...ed.querySelectorAll('[data-bookmark]')].some(p=>p!==c.p&&p.dataset.bookmark.toLowerCase()===t.value.toLowerCase())?'Namnet används redan.':'');
    form('Bokmärke',[['Namn',t]],v=>{const old=c.p.dataset.bookmark;c.p.dataset.bookmark=v;if(old)for(const a of ed.querySelectorAll('a[href^="#"]'))if(a.hash==='#'+old)a.setAttribute('href','#'+v);changed()},'Spara','Börja med en bokstav A–Z. Använd bokstäver, siffror och understreck.')},hasP);
  add('bookmarks',()=>{section('Gå till bokmärke');const list=node('div',undefined,'dlg-list');for(const p of ed.querySelectorAll('[data-bookmark]'))list.append(button(p.dataset.bookmark,()=>{dialog.close();goto(p)},'','book-open'));if(!list.children.length)list.append(node('p','Skapa först ett bokmärke i ett stycke.','dlg-note'));body.append(list)});
  function fillContents(div){
    div.replaceChildren();const title=node('p');title.append(node('strong','Innehåll'));div.append(title);
    for(const h of ed.querySelectorAll('h1,h2,h3')){if(h.closest('[data-toc]'))continue;if(!h.dataset.bookmark)h.dataset.bookmark='Rubrik_'+uid().replaceAll('-','').slice(0,16);
      const p=node('p'),a=node('a',h.textContent.trim()||'Rubrik');a.setAttribute('href','#'+h.dataset.bookmark);p.style.marginLeft=(Number(h.tagName[1])-1)*12+'pt';p.append(a);div.append(p)}
  }
  add('toc',c=>{const div=node('div');div.dataset.toc='1';fillContents(div);const target=c.p?.closest('[data-toc]')||c.p;if(target)target.before(div);else ed.prepend(div);changed()},()=>!!ed.querySelector('h1,h2,h3'));
  add('refreshToc',()=>{ed.querySelectorAll('[data-toc]').forEach(fillContents);changed()},()=>!!ed.querySelector('[data-toc]'));
  ed.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a&&e.ctrlKey){e.preventDefault();const h=[...ed.querySelectorAll('[data-bookmark]')].find(h=>a.getAttribute('href')==='#'+h.dataset.bookmark);if(h)goto(h)}});
  add('goto',()=>{const ps=[...ed.querySelectorAll('p,h1,h2,h3,blockquote,li')].filter(p=>!p.querySelector('p,h1,h2,h3,li,blockquote'));if(!ps.length)return;const n=textbox('1');n.type='number';n.min=1;n.max=ps.length;n.required=true;form('Gå till stycke',[['Styckenummer (1–'+ps.length+')',n]],v=>goto(ps[Number(v)-1]),'Gå till')});
  add('findExact',()=>findDialog('advanced'));
  add('editLink',c=>{const t=textbox(c.link.getAttribute('href'));t.required=true;const valid=()=>t.setCustomValidity(Word.href(t.value)||/^#[A-Za-z][\w]{0,39}$/.test(t.value)?'':'Ange en webbadress, mailto-länk eller ett bokmärke som börjar med #.');t.oninput=valid;form('Ändra länkadress',[['Adress',t]],v=>{c.link.setAttribute('href',v);changed()},'Spara')},hasLink);
  add('unlink',c=>{c.link.replaceWith(...c.link.childNodes);changed()},hasLink);
  add('copyLink',c=>writeClip(c.link.getAttribute('href')),hasLink);

  function cellContext(c){const cell=c.cell,row=cell.parentElement,table=cell.closest('table');return {cell,row,table,index:cell.cellIndex}}
  function regular(t){const width=t.rows[0]?.cells.length;return [...t.rows].every(r=>r.cells.length===width&&[...r.cells].every(c=>c.colSpan===1&&c.rowSpan===1))}
  const simple=c=>hasCell(c)&&regular(c.cell.closest('table'));
  function empty(tag='td'){const cell=node(tag);cell.append(node('br'));return cell}
  function markCell(cell){Edit.setObject(cell);goto(cell);cell.click();changed()}
  add('rowBefore',c=>{const {row,table,index}=cellContext(c),r=table.insertRow(row.rowIndex);for(const col of row.cells)r.append(empty('td'));markCell(r.cells[index])},simple);
  add('columnBefore',c=>{const {row,table,index}=cellContext(c);for(const r of table.rows)r.cells[index].before(empty(r.cells[index].localName));markCell(row.cells[index])},simple);
  add('copyRow',c=>{const {row,index}=cellContext(c),copy=cleanClone(row);row.after(copy);markCell(copy.cells[index])},simple);
  add('sortTable',c=>{const {table,index}=cellContext(c);const col=opts([...table.rows[0].cells].map((v,i)=>[String(i),'Kolumn '+(i+1)+(v.tagName==='TH'?' · '+v.textContent.slice(0,45):'')]));col.value=index;
    form('Sortera tabell',[['Sortera efter',col],['Ordning',order()]],(idx,ord)=>{for(const section of table.tBodies){const rows=[...section.rows].filter(r=>![...r.cells].every(c=>c.tagName==='TH'));rows.sort((a,b)=>(ord==='asc'?1:-1)*collator.compare(a.cells[idx].textContent.trim(),b.cells[idx].textContent.trim()));section.append(...rows)}changed()})
  },simple);
  add('merge',c=>{const cell=c.cell,right=cell.nextElementSibling;cell.colSpan+=right.colSpan;if(cell.textContent.trim()&&right.textContent.trim())cell.append(node('br'));cell.append(...right.childNodes);right.remove();markCell(cell)},c=>hasCell(c)&&!!c.cell.nextElementSibling&&c.cell.nextElementSibling.tagName===c.cell.tagName&&c.cell.rowSpan===1&&c.cell.nextElementSibling.rowSpan===1);
  add('split',c=>{const cell=c.cell,count=cell.colSpan;cell.colSpan=1;for(let i=1;i<count;i++)cell.after(empty(cell.localName));markCell(cell)},c=>hasCell(c)&&c.cell.colSpan>1&&c.cell.rowSpan===1);
  add('vert',c=>form('Lodrät celljustering',[['Placering',opts([['middle','Mitten'],['top','Överkant'],['bottom','Underkant']])]],v=>{c.cell.style.verticalAlign=v;changed()}),hasCell);
  add('clearCell',c=>{c.cell.replaceChildren(node('br'));markCell(c.cell)},hasCell);
  add('tableText',c=>{const {table}=cellContext(c);form('Omvandla tabell till text',[['Mellan cellerna',opts([['tab','Tabb'],['semi','Semikolon'],['space','Mellanslag']])]],v=>{const lines=[...table.rows].map(row=>node('p',[...row.cells].map(cell=>cell.innerText.trim().replaceAll('\n',' ')).join(({tab:'\t',semi:'; ',space:' '})[v])));table.replaceWith(...lines);goto(lines[0]);changed()},'Omvandla','Varje rad blir ett stycke. Cellernas innehåll sparas som vanlig text.')},c=>hasCell(c)&&!c.cell.closest('table').querySelector('img,table,[data-comments],[data-bookmark]'));
  add('selectRow',c=>pick(c.cell.parentElement),hasCell);add('selectTable',c=>pick(c.cell.closest('table')),hasCell);

  async function canvasImage(img,op){
    await img.decode();const w=img.naturalWidth,h=img.naturalHeight,scale=Math.min(1,3000/Math.max(w,h)),turn=op==='rotate';
    const canvas=node('canvas');canvas.width=Math.max(1,Math.round((turn?h:w)*scale));canvas.height=Math.max(1,Math.round((turn?w:h)*scale));
    const ctx=canvas.getContext('2d');if(turn){ctx.translate(canvas.width,0);ctx.rotate(Math.PI/2)}if(op==='flip'){ctx.translate(canvas.width,0);ctx.scale(-1,1)}if(op==='gray')ctx.filter='grayscale(100%)';ctx.drawImage(img,0,0,w*scale,h*scale);return canvas.toDataURL('image/png')
  }
  for(const op of ['rotate','flip','gray'])add(op,async c=>{const img=c.img,w=img.width,h=img.height,data=await canvasImage(img,op);if(!ed.contains(img))return;img.src=data;if(op==='rotate'){img.width=h;img.height=w}changed();await img.decode();if(ed.contains(img))img.click()},hasImg);
  add('natural',async c=>{const img=c.img;await img.decode();if(!ed.contains(img))return;img.width=img.naturalWidth;img.height=img.naturalHeight;changed();img.click()},hasImg);
  add('copyImg',c=>{const copy=c.img.cloneNode(true);c.img.after(copy);changed();copy.click()},hasImg);
  add('saveImg',c=>{
    const img=c.img,match=/^data:(image\/(png|jpeg|gif));base64,(.+)$/i.exec(img.src);if(!match)return;
    const mime=match[1],ext=match[2].replace('jpeg','jpg'),name=cleanName(img.alt||'Bild')+'.'+ext;
    const bytes=Uint8Array.from(atob(match[3]),ch=>ch.charCodeAt(0)),blob=new Blob([bytes],{type:mime});
    section('Spara bilden som fil');const download=node('a','Hämta '+name,'image-download');download.href=img.src;download.download=name;
    body.append(node('p',img.naturalWidth+' × '+img.naturalHeight+' bildpunkter · '+ext.toUpperCase(),'dlg-note'),download);
    if(window.showSaveFilePicker)body.append(controls(button('Välj plats …',protect(async()=>{
      try{const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:'Bild',accept:{[mime]:['.'+ext]}}]});const output=await h.createWritable();try{await output.write(blob);await output.close()}catch(e){await output.abort().catch(()=>{});throw e}dialog.close();notify('Bildfilen har sparats.')}
      catch(e){if(e.name==='SecurityError'||e.name==='NotSupportedError'){download.focus();return}throw e}
    }),'primary')))
  },hasImg);
  add('swapImg',c=>{const f=node('input');f.type='file';f.accept='image/png,image/jpeg,image/gif,image/webp';f.onchange=protect(async()=>{const file=f.files[0];if(!file)return;if(!/^image\/(png|jpeg|gif|webp)$/i.test(file.type)||file.size>12*1024*1024)throw Error('Välj en bild under 12 MB.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;const data=await canvasImage(img,'none');if(!ed.contains(c.img))return;const w=c.img.width;c.img.src=data;c.img.width=w;c.img.height=Math.max(1,Math.round(w*img.naturalHeight/img.naturalWidth));changed();await c.img.decode();if(ed.contains(c.img))c.img.click()}finally{URL.revokeObjectURL(url)}});f.click()},hasImg)
})();
