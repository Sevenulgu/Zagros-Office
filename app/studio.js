'use strict';
(()=>{
  const panel=$('inspector'),panelBody=$('panelContent'),ruler=$('ruler');
  let picked=null,mode='design',refreshFrame=0;
  const mobile=()=>matchMedia('(max-width:1080px)').matches;
  const originalTemplates=templates.map((t,i)=>({...t,theme:['papyra','forest','blue','classic'][i]}));
  const libraryTemplates=[...originalTemplates,
    {name:'Studieguide',theme:'airy',about:'Begrepp och instuderingsfrågor',html:'<h1>Studieguide</h1><p>Ämnesområde och datum</p><h2>Det här ska du kunna</h2><p>Beskriv vad du ska kunna förklara med egna ord.</p><h2>Viktiga begrepp</h2><table data-look="bands"><tbody><tr><th>Begrepp</th><th>Min förklaring</th></tr><tr><td>Begrepp 1</td><td><br></td></tr><tr><td>Begrepp 2</td><td><br></td></tr></tbody></table><h2>Träna själv</h2><ol><li>Förklara ett begrepp med ett eget exempel.</li><li>Jämför din förklaring med texten i boken.</li></ol>'},
    {name:'Veckobrev',theme:'clay',about:'Den här veckan och nästa',html:'<h1>Veckobrev</h1><p>Klass och vecka</p><h2>Det har vi arbetat med</h2><p>Berätta om veckans undervisning och något klassen har lärt sig.</p><h2>Nästa vecka</h2><p>Beskriv vad som händer härnäst.</p><h2>Att komma ihåg</h2><ul><li>Datum och aktivitet</li></ul><p>Hälsningar från klassens lärare</p>'},
    {name:'Jämförelsetabell',theme:'blue',about:'Likheter, skillnader och slutsats',html:'<h1>Jämför två perspektiv</h1><p>Namn och datum</p><h2>Jämförelse</h2><table data-look="bands"><tbody><tr><th>Fråga</th><th>Perspektiv A</th><th>Perspektiv B</th></tr><tr><td>Vad är viktigast?</td><td><br></td><td><br></td></tr><tr><td>Vilka skäl ges?</td><td><br></td><td><br></td></tr></tbody></table><h2>Min slutsats</h2><p>Diskutera en likhet och en skillnad. Förklara varför de spelar roll.</p>'}
  ];
  function buttonGroup(...buttons){const g=node('div',undefined,'studio-controls');g.append(...buttons);return g}
  function selectOptions(items,current){const s=node('select');for(const [value,name] of items)s.add(new Option(name,value));s.value=String(current);return s}
  function selectTheme(key){
    const style=paperDesigns[key];if(!style)return;
    for(const p of ed.querySelectorAll('[data-inherited]')){
      for(const property of ['color','font-family','font-size','background-color'])p.style.removeProperty(property);
      delete p.dataset.inherited;
    }
    doc.layout.theme=key;doc.layout.spacing=style.line;applyLayout();changed();formatState()
  }
  function renderThemes(key,onChoose,compact=false){
    const group=node('div',undefined,compact?'theme-strip':'theme-grid');group.setAttribute('aria-label','Dokumenttema');
    for(const [id,style] of Object.entries(paperDesigns)){
      const b=button('',()=>onChoose(id),'theme-card');b.dataset.theme=id;b.setAttribute('aria-label','Tema '+style.name);b.setAttribute('aria-pressed',String(id===key));
      paintDesign(b,style);const swatch=node('span',undefined,'theme-swatch');swatch.setAttribute('aria-hidden','true');
      swatch.append(node('b','Aa'),node('i'),node('i'));b.append(swatch,node('span',style.name,'theme-name'));
      if(id===key){const tick=node('span',undefined,'theme-tick');tick.append(icon('check'));b.append(tick)}group.append(b)
    }return group
  }
  function pageSample(t,key,large){
    const frame=node('div',undefined,large?'gallery-preview':'mini-frame'),sheet=node('div',undefined,'sample-sheet');
    paintDesign(frame,paperDesigns[key]);sheet.setAttribute('aria-hidden','true');
    if(t.html===blank){sheet.classList.add('blank-sample');sheet.append(node('i'))}
    else sheet.innerHTML=t.html;frame.append(sheet);return frame
  }
  function gallery(start){
    let index=start,key=libraryTemplates[index].theme;
    section('Skapa dokument');const shell=node('div',undefined,'gallery'),list=node('div',undefined,'gallery-options'),right=node('div',undefined,'gallery-right'),preview=node('div',undefined,'large-sample'),themeArea=node('div'),note=node('p','','gallery-description');
    const rightHead=node('div',undefined,'preview-head');rightHead.append(node('h3','Förhandsvisning'),node('span','A4'));
    right.append(rightHead,preview,note,node('h3','Dokumenttema'),themeArea);
    const create=button('Skapa dokument',protect(async()=>{const t=libraryTemplates[index],d=makeDoc(index===0?'Namnlöst dokument':t.name,t.html);d.layout.theme=key;d.layout.spacing=paperDesigns[key].line;dialog.close();await addDoc(d)}),'primary','plus');
    function render(){
      list.replaceChildren();
      libraryTemplates.forEach((t,i)=>{
        const card=button('',()=>{index=i;key=t.theme;render();list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})},'gallery-card');card.setAttribute('aria-pressed',String(i===index));card.setAttribute('aria-label',t.name);
        const thumbnail=pageSample(t,i===index?key:t.theme,false);card.append(thumbnail,node('strong',t.name));list.append(card)
      });
      preview.replaceChildren(pageSample(libraryTemplates[index],key,true));note.textContent=libraryTemplates[index].about;
      themeArea.replaceChildren(renderThemes(key,next=>{key=next;render();themeArea.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})},true))
    }
    const left=node('section',undefined,'gallery-left');left.append(node('h3','Välj mall'),list);
    shell.append(left,right);Zagros258.entry('word');body.append(shell,controls(button('Avbryt',()=>dialog.close()),create));render()
  }
  $('new').onclick=()=>gallery(0);$('templates').onclick=()=>gallery(1);$('showGallery').onclick=()=>gallery(1);
  function setOpen(yes){panel.hidden=!yes;$('panelSwitch').setAttribute('aria-pressed',String(yes));$('panelSwitch').setAttribute('aria-expanded',String(yes));if(yes)renderPanel();else $('objectOutline').textContent='';resize()}
  function openMode(m,target){mode=m;picked=target||null;setOpen(true)}
  function labelFor(el,i){
    if(el.tagName==='IMG')return el.alt||'Bild '+(i+1);
    const first=el.rows[0]?.cells[0]?.textContent.trim();return (first?first.slice(0,33)+' · ':'')+el.rows.length+' rader'
  }
  function objectList(){
    const items=[...ed.querySelectorAll('img,table')],list=node('div',undefined,'dlg-list');
    for(const [i,el] of items.entries())list.append(button(labelFor(el,i),()=>{dialog.close();el.scrollIntoView({block:'center'});openMode(el.tagName==='IMG'?'image':'table',el.tagName==='IMG'?el:el.rows[0]?.cells[0])},'',el.tagName==='IMG'?'image':'table-2'));
    if(!items.length)list.append(node('p','Lägg till en bild eller tabell under Infoga.','dlg-note'));section('Bilder och tabeller').append(list)
  }
  function highlight(){
    const rule=$('objectOutline');rule.textContent='';
    if(!picked||!ed.contains(picked)||panel.hidden)return;
    const path=[];let current=picked;
    while(current&&current!==ed){path.unshift(':nth-child('+([...current.parentElement.children].indexOf(current)+1)+')');current=current.parentElement}
    rule.textContent='@media screen { #editor > '+path.join(' > ')+' { outline:2px solid #876599; outline-offset:1px; } }'
  }
  function gotoHeading(h){const r=document.createRange();r.selectNodeContents(h);r.collapse(true);range=r;restore();h.scrollIntoView({block:'center'});if(mobile())setOpen(false)}
  function outlinePart(){const section=node('section',undefined,'panel-section');section.id='quickOutline';section.append(node('h3','Rubriker i dokumentet'));const heads=ed.querySelectorAll('h1,h2,h3');
    if(!heads.length)section.append(node('p','Välj Rubrik 1, 2 eller 3 under Start för att bygga en disposition.','panel-hint'));
    else for(const h of heads){const b=button(h.textContent.trim()||'Tom rubrik',()=>gotoHeading(h),'outline-row');b.style.setProperty('--level',h.tagName[1]-1);section.append(b)}return section
  }
  function renderPanel(){
    if(panel.hidden||!doc)return;
    if(picked&&!ed.contains(picked)){mode='design';picked=null}
    panelBody.replaceChildren();$('panelTitle').textContent=({design:'Dokumentdesign',image:'Bildverktyg',table:'Tabellverktyg'})[mode];
    if(mode==='design'){
      const t=designFor(doc.layout);panelBody.append(renderThemes(doc.layout.theme||'classic',selectTheme),node('p',t.head+' / '+t.body+' · '+t.size.toLocaleString('sv-SE')+' pt','panel-hint'),outlinePart());
    }else{
      panelBody.append(button('Dokumentdesign',()=>openMode('design'),'back-design','chevron-left'));
      if(mode==='image')imageTools();else tableTools()
    }if(mode==='table'||mode==='image')document.dispatchEvent(new CustomEvent('objecttools',{detail:{mode,picked,panelBody}}));highlight()
  }
  function scheduleOutline(){if(refreshFrame)return;refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;if(!panel.hidden&&mode==='design')$('quickOutline')?.replaceWith(outlinePart());else if(picked&&!ed.contains(picked))renderPanel();else highlight()})}
  new MutationObserver(scheduleOutline).observe(ed,{subtree:true,childList:true,characterData:true});
  function rulerMarks(){
    if(!doc)return;const max=doc.layout.orientation==='landscape'?29:21;ruler.replaceChildren();ruler.append(node('span','cm','ruler-unit'));
    for(let cm=2;cm<max;cm+=2){const e=node('span',String(cm),'ruler-number');e.style.left=cm+'cm';ruler.append(e)}
  }
  $('rulerToggle').onclick=()=>{ruler.hidden=!ruler.hidden;$('rulerToggle').setAttribute('aria-pressed',String(!ruler.hidden));setItem('ruler',ruler.hidden?'off':'on')};
  ruler.hidden=getItem('ruler')==='off';$('rulerToggle').setAttribute('aria-pressed',String(!ruler.hidden));
  $('panelSwitch').onclick=()=>{setOpen(panel.hidden);setItem('inspector',panel.hidden?'off':'on')};
  $('panelClose').onclick=()=>{setOpen(false);setItem('inspector','off');$('panelSwitch').focus()};
  $('designChoose').onclick=()=>openMode('design');$('objectList').onclick=objectList;
  ed.addEventListener('click',e=>{
    const sel=getSelection();
    if(e.detail>0&&!sel.isCollapsed&&ed.contains(sel.anchorNode)&&ed.contains(sel.focusNode))return;
    const img=e.target.closest('img'),cell=e.target.closest('td,th');
    if(img)openMode('image',img);else if(cell)openMode('table',cell);else if(mode!=='design'){mode='design';picked=null;renderPanel()}
  });
  ed.addEventListener('keyup',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab'].includes(e.key))return;
    const n=getSelection().anchorNode,cell=(n?.nodeType===1?n:n?.parentElement)?.closest('td,th');
    if(mode==='table'&&cell&&cell!==picked){picked=cell;renderPanel()}
  });
  document.addEventListener('paperlayout',()=>{rulerMarks();renderPanel()});
  for(const ev of ['draftmounted','historyrestored'])document.addEventListener(ev,()=>{picked=null;mode='design';renderPanel()});
  function mark(){changed();highlight()}
  function backToDesign(){picked=null;mode='design';changed();renderPanel()}
  function numeric(value,min,max,step=1){const e=node('input');e.type='number';e.min=min;e.max=max;e.step=step;e.value=value;return e}
  function validInput(e){return e.value!==''&&e.reportValidity()}
  function imageTools(){
    const img=picked;
    const natural=img.naturalWidth&&img.naturalHeight?img.naturalHeight/img.naturalWidth:(+img.getAttribute('height')||1)/(+img.getAttribute('width')||1);
    const width=+img.getAttribute('width')||img.naturalWidth||300,limit=((doc.layout.orientation==='landscape'?297:210)-2*doc.layout.margin)/10;
    const cm=numeric(+(Math.min(width*2.54/96,limit)).toFixed(1),0.3,+limit.toFixed(1),0.1);
    const alt=node('textarea');alt.rows=2;alt.value=img.alt;
    const holder=img.closest('p,div,td,th,li'),anchor=holder&&ed.contains(holder)&&holder!==ed?holder:img;
    const oldCaption=[img.nextElementSibling,anchor.nextElementSibling].find(e=>e?.matches('p[data-caption="1"]'))||null;
    const caption=node('input');caption.value=oldCaption?.textContent||'';caption.placeholder='Text under bilden';
    const dimensions=node('p',img.naturalWidth&&img.naturalHeight?img.naturalWidth+' × '+img.naturalHeight+' bildpunkter':'Bild i dokumentet','panel-hint');
    const apply=button('Tillämpa bildändringar',()=>{
      if(!validInput(cm))return;const w=Math.max(1,Math.round(cm.valueAsNumber*96/2.54));img.width=w;img.height=Math.max(1,Math.round(w*natural));img.alt=alt.value;
      const v=caption.value.trim();if(v){const c=oldCaption||node('p');c.dataset.caption='1';c.textContent=v;if(!oldCaption){if(['TD','TH','LI'].includes(anchor.tagName))img.after(c);else anchor.after(c)}}else oldCaption?.remove();
      mark();renderPanel();notify('Bilden har uppdaterats.')
    },'primary');
    const thumb=node('div',undefined,'image-thumb'),small=node('img');small.alt='';small.src=img.src;thumb.append(small);
    panelBody.append(thumb,dimensions,field('Bredd i centimeter',cm),field('Alternativtext',alt),field('Bildtext',caption),apply,
      button('Ta bort bild',()=>{img.remove();oldCaption?.remove();backToDesign()},'panel-delete','trash-2'));
  }
  function emptyCell(tag){const c=node(tag);c.append(node('br'));return c}
  function tableTools(){
    const cell=picked;if(!cell){openMode('design');return}const table=cell.closest('table'),row=cell.parentElement,col=cell.cellIndex,pos=row.rowIndex;
    const isHeader=r=>[...r.cells].every(c=>c.tagName==='TH');
    const rect=[...table.rows].every(r=>r.cells.length===table.rows[0].cells.length&&[...r.cells].every(c=>c.colSpan===1&&c.rowSpan===1));
    function commit(next){picked=next;mark();renderPanel()}
    const addRow=button('Lägg till rad',()=>{const r=table.insertRow(pos+1);for(let i=0;i<row.cells.length;i++)r.append(emptyCell('td'));commit(r.cells[col])},'','rows-3');
    const addCol=button('Lägg till kolumn',()=>{for(const r of table.rows){const c=emptyCell(isHeader(r)?'th':'td');r.insertBefore(c,r.cells[col+1]||null)}commit(row.cells[col+1])},'','columns-3');
    const delRow=button('Ta bort rad',()=>{table.deleteRow(pos);commit(table.rows[Math.min(pos,table.rows.length-1)].cells[col])});
    const delCol=button('Ta bort kolumn',()=>{for(const r of table.rows)r.deleteCell(col);commit(row.cells[Math.min(col,row.cells.length-1)])});
    addCol.disabled=delCol.disabled=!rect;delCol.disabled||=row.cells.length<=1;delRow.disabled=!rect||table.rows.length<=1;addRow.disabled=!rect;
    const header=button('Rubrikrad',()=>{const first=table.rows[0],tag=isHeader(first)?'td':'th';let next=cell;for(const c of [...first.cells]){const repl=node(tag);for(const a of c.attributes)repl.setAttribute(a.name,a.value);repl.append(...c.childNodes);c.replaceWith(repl);if(c===cell)next=repl}commit(next)},'','table-2');
    header.setAttribute('aria-pressed',String(isHeader(table.rows[0])));
    const styles=selectOptions([['grid','Rutnät'],['bands','Randiga rader'],['plain','Utan kantlinjer']],table.dataset.look||'grid');
    styles.onchange=()=>{table.dataset.look=styles.value;mark()};
    const fill=selectOptions([['','Automatisk'],['#fff1bf','Gul'],['#dceade','Grön'],['#dce7f5','Blå'],['#f4e1d5','Persika']], '');
    const rgb=cell.style.backgroundColor.match(/\d+/g);if(rgb&&rgb.length===3){const value='#'+rgb.map(c=>(+c).toString(16).padStart(2,'0')).join('');selectOption(fill,value,'Egen färg')}
    fill.onchange=()=>{cell.style.backgroundColor=fill.value;mark()};
    const logical=Surface.model(cell),width=Math.max(...logical.grid.map(r=>r.length));
    panelBody.append(node('p','Rad '+(pos+1)+' av '+table.rows.length+' · Kolumn '+(logical.places.get(cell).x+1)+' av '+width,'panel-position'),field('Tabellstil',styles),field('Färg i vald cell',fill),header,node('h3','Rader och kolumner'),buttonGroup(addRow,addCol,delRow,delCol),
      button('Ta bort tabell',protect(async()=>{if(!await confirmModal('Ta bort tabell?','Ta bort tabellen och innehållet i cellerna?','Ta bort',true))return;table.remove();backToDesign()}),'panel-delete','trash-2'))
  }
  function selectedParagraphs(){
    const selector='p,h1,h2,h3,li,blockquote,div';
    if(!range||!ed.contains(range.commonAncestorContainer))return [ed.querySelector('p,h1,h2,h3,li,blockquote')].filter(Boolean);
    const anchor=range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement;
    if(range.collapsed){const p=anchor.closest(selector);if(p&&p!==ed&&ed.contains(p))return [p];
      const near=anchor.childNodes[range.startOffset]||anchor.lastChild;
      const el=near?.nodeType===1?near:near?.parentElement;
      if(el&&el!==ed&&el.matches(selector))return [el];return []}
    const matches=[...ed.querySelectorAll(selector)].filter(p=>range.intersectsNode(p));
    return matches.filter(p=>!matches.some(x=>x!==p&&p.contains(x)))
  }
  function paragraphDialog(){
    const targets=selectedParagraphs(),saved=range?.cloneRange();
    if(!targets.length){message('Stycke och avstånd','Placera markören i ett stycke eller markera text i dokumentet.');return}
    section('Stycke och avstånd');body.append(node('p',targets.length===1?'Ändra stycket där markören står.':'Ändra '+targets.length+' markerade stycken.','dlg-note'));
    const grid=node('div',undefined,'paragraph-grid');
    const properties=[['lineHeight','Radavstånd',['1','1.15','1.25','1.3','1.5','2']],['marginLeft','Vänster indrag',['0pt','12pt','24pt','36pt','48pt']],['marginTop','Avstånd före',['0pt','3pt','6pt','8pt','12pt','18pt','24pt']],['marginBottom','Avstånd efter',['0pt','3pt','6pt','8pt','12pt','18pt','24pt']]];
    const inputs=properties.map(([prop,label,values])=>{
      const initial=targets[0].style[prop],same=targets.every(p=>p.style[prop]===initial);
      const opts=[['','Följ dokumentet'],...values.map(x=>[x,x.replace('.',',').replace('pt',' pt')])];if(!same)opts.unshift(['*','Behåll olika värden']);
      const input=selectOptions(opts,same?initial:'*');if(same&&initial)selectOption(input,initial);
      grid.append(field(label,input));return [prop,input]
    });
    body.append(grid,controls(button('Avbryt',()=>dialog.close()),button('Tillämpa',()=>{
      for(const p of targets)for(const [prop,input] of inputs)if(input.value!=='*')p.style[prop]=input.value;
      dialog.close();range=saved;restore();changed();notify('Styckeformatet har uppdaterats.')
    },'primary')))
  }
  $('paragraphEdit').onclick=paragraphDialog;
  $('textExtras').onclick=()=>{
    const saved=range?.cloneRange();section('Teckenformat');
    const list=node('div',undefined,'dlg-list');
    for(const [label,cmd] of [['Upphöjd text (x²)','superscript'],['Nedsänkt text (H₂O)','subscript'],['Rensa teckenformat','removeFormat']])
      list.append(button(label,()=>{dialog.close();range=saved;command(cmd)}));
    body.append(list)
  };
  $('insertBlock').onclick=()=>{
    const saved=range?.cloneRange();section('Infoga innehållsblock');
    const picker=node('div',undefined,'block-choices');
    for(const [name,desc,ico,html] of [
      ['Faktaruta','Samla en förklaring eller ett viktigt begrepp.','layers','<table data-look="grid"><tbody><tr><th>Faktaruta</th></tr><tr><td>Skriv en kort förklaring här.</td></tr></tbody></table><p><br></p>'],
      ['Steg för steg','Ge eleven en kort, numrerad instruktion.','list-ordered','<h3>Steg för steg</h3><ol><li>Läs frågan.</li><li>Skriv ditt svar.</li><li>Ge ett exempel.</li></ol><p><br></p>'],
      ['Skrivyta','Lämna plats för ett svar i dokumentet.','notebook-pen','<h3>Mitt svar</h3><table><tbody><tr><td><p><br></p><p><br></p><p><br></p></td></tr></tbody></table><p><br></p>']
    ]){
      const b=button('',()=>{dialog.close();range=saved;insertHTML(html)},'block-choice',ico),text=node('span');text.append(node('strong',name),node('small',desc));b.append(text);picker.append(b)
    }body.append(picker)
  };
  editorReady.then(()=>{const choice=getItem('inspector');setOpen(choice==='on');rulerMarks()})
})();
