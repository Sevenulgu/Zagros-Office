'use strict';
const Ribbon = (() => {
  const {choices,draw,editorReview,addins,share,dictate}=RibbonTools;
  const ribbon=$('format'), actions=Edit.actions;
  function run(id,c=Edit.current()){
    const a=actions.get(id);if(!a)throw Error('Kommandot saknas: '+id);
    if(!a.allowed(c)){notify('Markera text eller placera markören i rätt stycke eller objekt först.');return}
    return Edit.execute(id,c);
  }
  function cmd(id){return c=>run(id,c)}
  function click(id){return () => $(id).click()}
  function control(label,fn,{glyph,text,cls}={}){
    const b=button(text??label,protect(()=>fn(Edit.current())),cls,glyph);
    b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onmousedown=e=>e.preventDefault();return b;
  }
  function menu(title,c,rows){
    choices(title,rows.map(([label,action,glyph])=>[label,()=>typeof action==='string'?run(action,c):action(c),glyph,typeof action!=='string'||!!actions.get(action)?.allowed(c)]));
  }
  function group(label,launch){
    const box=node('section',undefined,'rib-group'),heading=node('div',undefined,'rib-heading'),tools=node('div',undefined,'rib-items');
    box.setAttribute('aria-label',label);heading.append(node('span',label));
    if(launch)heading.append(control('Fler alternativ för '+label,launch,{text:'',glyph:'expand-dialog',cls:'rib-launch'}));box.append(heading,tools);ribbon.append(box);
    return tools;
  }
  const small=(title,text,fn)=>control(title,fn,{text,cls:'rib-small'});
  const pict=(title,glyph,fn)=>control(title,fn,{text:'',glyph,cls:'rib-small'});
  const combo=(title,text,rows)=>small(title,text,c=>menu(title,c,rows));
  const raw=commandName=>()=>command(commandName);
  const history=[];let paint=false;
  function clipboardHistory(c){
    choices('Urklipp i Zagros Office',[
      ['Klistra in från systemets urklipp',()=>RibbonBridge.paste(c),'clipboard-list'],
      ['Klistra in endast text',()=>run('plainPaste',c),'file-text'],
      ...history.map(text=>[text.slice(0,75),()=>Edit.text(c,text),'copy'])
    ]);
    if(!history.length)body.append(node('p','Text som du kopierar eller klipper ut i dokumentet visas här under arbetspasset.','dlg-note'));
  }
  for(const ev of ['copy','cut'])ed.addEventListener(ev,()=>{const t=getSelection().toString();if(t){history.unshift(t);history.splice(12)}});
  function painter(c){
    if(paint){paint=false;paintButton.setAttribute('aria-pressed','false');return}
    run('formatCopy',c);paint=true;paintButton.setAttribute('aria-pressed','true');notify('Markera texten som ska få samma teckenformat.');
  }
  function finishPaint(){if(!paint)return;const c=Edit.current();if(!Edit.selected(c))return;paint=false;paintButton.setAttribute('aria-pressed','false');run('formatApply',c)}
  ed.addEventListener('pointerup',()=>setTimeout(finishPaint,0));
  ed.addEventListener('keyup',e=>{if(e.key==='Shift')finishPaint()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){paint=false;paintButton.setAttribute('aria-pressed','false')}});
  const old=[...ribbon.children],clip=group('Urklipp',clipboardHistory);
  const paintButton=pict('Hämta format','brush',painter);
  clip.append(pict('Klistra in','clipboard-list',c=>RibbonBridge.paste(c)),small('Inklistringsalternativ','▾',clipboardHistory),
    pict('Klipp ut','scissors',c=>RibbonBridge.clipboardCommand(c,'cut')),pict('Kopiera','copy',c=>RibbonBridge.clipboardCommand(c,'copy')),paintButton);
  const font=group('Tecken',cmd('textSettings'));
  function shrink(c){if(Edit.selected(c))return run('sizeDown',c);const size=$('size'),now=Number(size.value)||11;
    selectOption(size,[120,96,80,72,60,54,48,40,36,32,28,26,24,22,20,18,16,14,12,11,10,9,8,7,6].find(x=>x<now)||6);size.dispatchEvent(new Event('change'))}
  function effects(c){if(!Edit.selected(c)){notify('Markera text för att välja en texteffekt.');return}
    choices('Texteffekter',[['Skugga','shadow'],['Kontur','outline'],['Ingen effekt','none']].map(([title,value])=>[title,()=>Edit.changeText(c,s=>{s.dataset.letterEffect=value},true),'type']))}
  function clearFormat(c){if(!c.r)return;Edit.setRange(c.r);command('removeFormat');
    if(Edit.selected(c)){const fresh=Edit.current();Edit.changeText(fresh,s=>{s.dataset.letterEffect='none'},true)}}
  font.append($('font'),$('size'),$('growType'),small('Minska textstorleken','A⁻',shrink),small('Ändra versaler och gemener','Aa',cmd('case')),
    pict('Rensa teckenformatering','eraser',clearFormat));
  const base=ribbon.querySelector('[data-buttons^="bold"]');font.append(...base.children);
  font.append(small('Understrykningsalternativ','▾',cmd('underInk')),small('Nedsänkt','x₂',raw('subscript')),small('Upphöjt','x²',raw('superscript')),pict('Texteffekter','letter-effects',effects),ribbon.querySelector('[data-ink=highlight]'),ribbon.querySelector('[data-ink=color]'));
  const para=group('Stycke',click('paragraphEdit'));
  para.append(...ribbon.querySelector('[data-buttons^="insertUnordered"]').children);
  para.append(combo('Listinställningar','▾',[['Punkttecken','bulletShape'],['Startnummer','startList'],['Fortsätt numrering','continueNumbers']]),
    small('Flernivålista','1.1',c=>menu('Flernivålista',c,[['Skapa numrerad lista',()=>command('insertOrderedList')],['Ändra listnivå','listNesting'],['Numrera rubriker hierarkiskt','numberHeads']])),
    pict('Minska indrag','indent-less',raw('outdent')),pict('Öka indrag','indent-more',raw('indent')),small('Sortera stycken','A↓',cmd('sortP')),pict('Visa eller dölj stycketecken','pilcrow',cmd('pilcrows')));
  para.append(...ribbon.querySelector('[data-buttons^="justifyLeft"]').children);
  const lines=small('Rad- och styckeavstånd','↕',c=>menu('Rad- och styckeavstånd',c,[
    ...[1,1.15,1.5,2,2.5,3].map(v=>[String(v).replace('.',',')+' rader',()=>{for(const p of c.blocks)p.style.lineHeight=v;changed()}]),
    ['Exakt radavstånd','exactLead'],['Styckeinställningar',click('paragraphEdit')]]));
  para.append(lines,pict('Styckeskuggning','palette',cmd('shade')),combo('Kantlinjer','▦',[['Ram runt stycke','paraFrame'],['Kantlinje under stycke','lineBelow'],['Ta bort kantlinjer',c=>{for(const p of c.blocks){delete p.dataset.paraFrame;delete p.dataset.bottomLine;p.style.removeProperty('border')}changed()}]]));
  const style=group('Formatmallar',()=>styleGallery(Edit.current()));
  function applyStyle(c,tag,compact=false){
    if(c.r)Edit.setRange(c.r);command('formatBlock',tag);
    for(const p of Edit.current().blocks){p.style.marginTop=compact?'0pt':'';p.style.marginBottom=compact?'0pt':'';p.style.lineHeight=compact?'1':''}changed();
  }
  const samples=[['Normal','p'],['Utan avstånd','p',true],['Rubrik 1','h1'],['Rubrik 2','h2'],['Rubrik 3','h3'],['Citat','blockquote']];
  function styleGallery(c){menu('Formatmallar',c,[...samples.map(([label,tag,tight])=>[label,()=>applyStyle(c,tag,tight)]),['Egna formatmallar',()=>RibbonBridge.palette(c,'Egna formatmallar')]])}
  for(const [label,tag,tight] of samples.slice(0,4))style.append(control(label,c=>applyStyle(c,tag,tight),{cls:'style-sample sample-'+tag}));
  style.append(small('Fler formatmallar','…',styleGallery));
  const edit=group('Redigera');
  const select=c=>menu('Markera',c,[['Markera allt',()=>Edit.pick(ed)],['Markera ord','word'],['Markera mening','sentence'],['Markera stycke','paragraph'],['Markera cellens innehåll','cellContents'],['Välj bild eller tabell',click('objectList')]]);
  edit.append(control('Sök',()=>findDialog('find'),{glyph:'search'}),control('Ersätt',()=>findDialog('replace'),{glyph:'file-type'}),control('Gå till',()=>window.Zagros2512?.goTo(),{glyph:'arrow-right'}),control('Markera',select,{glyph:'scan'}),control('Infoga tabell',click('table'),{glyph:'table-2'}));
  const writingTools=group('Skrivstöd');
  writingTools.append(control('Diktera',dictate,{glyph:'microphone'}),control('Textgranskaren',editorReview,{glyph:'spell-check'}),control('Tillägg',addins,{glyph:'panels-top-left'}));
  for(const el of old){
    if(el.matches('select#block,button#paragraphEdit')){el.hidden=true;ribbon.append(el)}
    else if(el.matches('.favorite-tools'))ribbon.append(el);
    else if(el.matches('.vsep,[data-buttons]'))el.remove();
  }

  const tabItems={
    filemenu:[[window.ZagrosDanish?'Filer-visning':'Arkiv-vy',()=>window.Zagros2512?.backstage('info'),'backstage2512'],['Nytt dokument',click('new'),'plus'],['Öppna',click('open'),'folder-open'],['Spara',click('save'),'hard-drive'],['Spara som …',()=>saveFile(true),'download'],['Versionshistorik',()=>window.ZagrosEnhancements?.openSnapshots(),'history'],['Exportera som PDF …',()=>PapyraFiles.exportPdf(),'printer'],['Exportera som Markdown (.md)','mdExport','file-type'],['Skriv ut',click('printDocument'),'printer'],['Dokumentegenskaper','docProperties','file-text']],
    insert:[[window.ZagrosDanish?'Læseplan':'Läsplan',()=>Zagros2510.reading(),'file-text'],[window.ZagrosDanish?'Initial':'Anfang',()=>window.Zagros2512?.dropCap(),'dropcap2512'],[window.ZagrosDanish?'Dato og klokkeslæt':'Datum & tid',()=>window.Zagros2512?.insertDateTime(),'calendar-days'],[window.ZagrosDanish?'Signaturlinje':'Signaturrad',()=>window.Zagros2512?.insertSignatureLine(),'signature2512'],['Tabell till Kalkyl',()=>Zagros259.toBook(),'table-2'],['Fyll i fält',()=>Zagros258.fill(),'fields257'],['Fältmallar',()=>Zagros257.templates(),'fields257'],['Bildspel från text',()=>Zagros255.fromText(),'slide-play'],['Försättsblad',()=>Zagros253.cover(),'file-text'],['Checklista',()=>window.WriterPro?.insertChecklist(),'check-square'],['Faktaruta',()=>RibbonTools.choices('Infoga faktaruta',[['Information (blå)',()=>window.WriterPro?.insertCallout('info'),'info'],['Tips (grön)',()=>window.WriterPro?.insertCallout('tip'),'sparkles'],['Varning (gul)',()=>window.WriterPro?.insertCallout('warn'),'shield-check']]),'info'],['Kodblock',()=>window.WriterPro?.insertCodeBlock(),'code'],['Innehållsförteckning',()=>window.WriterPro?.insertToc(),'list-tree'],['Symboler & emoji',()=>window.WriterPro?.openSymbolPicker(),'smile']],
    design:[['Vattenstämpel',()=>window.WriterPro?.openWatermarkDialog(),'shield-check'],['Sidfärg',()=>window.WriterPro?.openPageColorDialog(),'droplet']],
    drawing:[['Rita eller redigera teckning',draw,'pen-line'],['Infoga bild',click('picture'),'image'],['Välj bild i dokumentet',click('objectList'),'layers']],
    references:[['Ordna avsnitt',()=>Zagros254.sections(),'list-tree'],['Innehållsförteckning',()=>window.WriterPro?.insertToc(),'list-tree'],['Fotnot','footNote','file-text'],['Slutnot','endNote','file-text'],['Källhänvisning','inlineCitation','book-open'],['Källförteckning','references','book-open'],['Bildtext','seqCaption','image'],['Sakregister','keywordIndex','list']],
    mailings:[['Välj mottagare','ms-datasource','table-2'],['Infoga kopplingsfält','ms-mergefield','plus'],['Förhandsgranska','ms-previewmerge','scan'],['Skapa kopplade dokument','ms-mergedocs','file-text']],
    review:[[window.ZagrosDanish?'Gennemgangsrude':'Granskningspanel',()=>window.Zagros2512?.reviewPane(),'list-tree'],[window.ZagrosDanish?'Forrige ændring':'Föregående ändring',()=>window.Zagros2512?.stepRevision(-1),'chevron-left'],[window.ZagrosDanish?'Næste ændring':'Nästa ändring',()=>window.Zagros2512?.stepRevision(1),'chevron-right'],[window.ZagrosDanish?'Acceptér':'Acceptera','acceptEdit','check'],[window.ZagrosDanish?'Afvis':'Avvisa','rejectEdit','x'],['Jämför texter',()=>Zagros256.compare(),'compare256'],['Läs upp högt',()=>window.WriterPro?.startReadAloud(),'volume-2']],
    viewmenu:[[window.ZagrosDanish?'Udskriftslayout':'Utskriftslayout',()=>window.Zagros2512?.setWordView('print'),'file-text'],[window.ZagrosDanish?'Weblayout':'Webblayout',()=>window.Zagros2512?.setWordView('web'),'webView2512'],['Läs med radfokus',()=>Zagros252.reader(),'book-open'],['Läsvy','reader','book-open'],['Fokus',click('focus'),'scan'],['Skrivmaskinsläge',()=>window.WriterPro?.toggleTypewriter(),'align-center'],['Ordmål',()=>window.WriterPro?.setWordGoal(),'target'],['Linjal',click('rulerToggle'),'ruler'],['Disposition',click('outline'),'list-tree'],['Växla ljust/mörkt tema',()=>ZagrosEnhancements.toggleTheme(),'sun'],['Arbetsprofil (Kontor/Skola)',()=>ZagrosEnhancements.toggleProfile(),'settings-2'],['Zoom','zoomExact','search'],['Anpassa till fönstret',click('zoom'),'panel-left']],
    help:[['Kommandopalett (Ctrl+K)',()=>ZagrosEnhancements.openCommandPalette(),'command'],['Kortkommandon',()=>window.ZagrosEnhancements?.openShortcuts(),'keyboard'],['Guide till menyn',news,'book-open'],['Sök funktioner',click('cmdSearch'),'search'],['Sök efter uppdateringar',()=>ZagrosEnhancements.checkUpdates(),'refresh-cw'],['Om Zagros Office',click('more'),'file-text']]
  };
  for(const [tab,entries] of Object.entries(tabItems))for(const [label,what,glyph] of entries)$(tab).append(control(label,typeof what==='string'?cmd(what):what,{glyph}));
  {const colLbl=node('label','Spalter ');const colSel=node('select');colSel.id='columnSelect';colSel.setAttribute('aria-label','Antal spalter');
    for(const [v,t] of [['1','1 spalt'],['2','2 spalter'],['3','3 spalter']])colSel.add(new Option(t,v));
    colSel.onchange=()=>window.WriterPro?.setColumns(colSel.value);colLbl.append(colSel);$('layout')?.append(colLbl);}
  function news(){
    section('Nyheter i Zagros Office '+PapyraRelease.version);
    for(const [name,desc] of [
      ['Projekt och verktyg','Tryck Ctrl+Skift+P för att samla dokument, jämföra utkast och arbeta med kopplade diagram.'],
      ['Skriv','Skapa undervisningspaket, exportera quiz till Skoltroll och granska ändrade stycken.'],
      ['Kalkyl','Prova målsökning, prognoser och formelbyggaren.'],
      ['Presentera','Förhandsvisa designförslag, prova projektorkontrollen och mät repetitionstiden.'],
      ['Zagros-assistenten','Tryck Ctrl+Skift+M för att skapa en presentation, göra en lucktext eller granska ett markerat område. Standardverktygen körs lokalt. En språkmodell väljer du separat.'],
      ['Kontrollera Office-fil','Öppna menyn med tre punkter för att testa exporten i minnet.'],
      ['Återställningspunkter','I Versionshistorik kan du öppna en tidigare arbetsversion som en separat kopia.'],
      ['Anpassa arbetsytan','Välj större ikoner, färgtema och förhandsvisningar med palettknappen till vänster.'],
      ['Snabbmallar','Taktila knappar, mjukt frostat meddelandepiller, levande sparstatus-indikator, zoomreglage i statusraden och en ny mallväljare i startsidan med 6 färdiga mallar för Skriv, Kalkyl och Presentera.'],
      ['Skriv Pro','Svävande formaterings- och tabellverktygsrad, /-kommandon, interaktiva checklistor, faktarutor, kodblock, klickbar innehållsförteckning, symbol- & emojiväljare, vattenstämpel, sidfärg, 1–3 spalter, uppläsning (Läs upp högt), ordmål och skrivmaskinsläge.'],
      ['Kalkyl Pro','Toppformler på svenska & engelska (LETARAD/VLOOKUP, XLETAUPP/XLOOKUP, INDEX, PASSA/MATCH, SUMMA.OM, ANTAL.OM, MEDEL.OM, OMFEL, UNIK, SAMMANFOGA, IDAG, NU), Pivottabell, Ta bort dubbletter, Text till kolumner, Transponera, Klistra in endast värden (Ctrl+Skift+V), cellstilar, datastaplar, minidiagram och datavalidering.'],
      ['Presentera Pro','Redigerbara tabeller direkt på presentationsbilder, stödrutnät, Keynote-snabbstilar på objekt, Bildsorterare (Light Table), fler vektorfigurer, kantlinjer, skuggor, opacitet, justerings-/låskontroller, sidmall med bildnummer och föredragshållarvy med bildtimer.'],
      ['Versionshistorik & kortkommandon','Spara och återställ ögonblicksbilder direkt per dokument i Skriv, Kalkyl och Presentera, öppna Spotlight-kommandopaletten med Ctrl+K och kortkommandon med Ctrl+/.'],
      ['600 produktivitetsverktyg per del','Öppna Granska i Skriv, Data i Kalkyl eller Start i Presentera — inklusive korstabeller, kopplingsfält, levande formelkolumner och bildserier.'],
      ['Autospara och öppna filformat','Öppna och exportera DOCX, ODT, TXT, Markdown (.md), CSV, XLSX, ODS, PPTX, ODP samt PDF helt lokalt.']
    ]){const item=node('section',undefined,'ribbon-guide');item.append(node('strong',name),node('p',desc));body.append(item)}
  }
  function readAuthor(){
    const saved=getItem('author');if(saved)return saved;
    try{const sp=JSON.parse(localStorage.getItem('papyraSheetPrefs')||'{}');if(sp.author)return sp.author}catch{}
    return '';
  }
  function writeAuthor(name){
    setItem('author',name);
    try{const sp=JSON.parse(localStorage.getItem('papyraSheetPrefs')||'{}');localStorage.setItem('papyraSheetPrefs',JSON.stringify({...sp,author:name}))}catch{}
  }
  const meta=$('ribbonMeta');const auto=control('Autospara originalfilen',toggleAuto,{text:'Autospara',cls:'auto-toggle'});
  auto.id='autosaveOriginal';auto.setAttribute('role','switch');
  const quick=control('Anpassa snabbåtkomst',quickAccess,{text:'',glyph:'chevron-down',cls:'quick-settings'});
  $('redo').after(quick);
  function quickAccess(){
    section('Anpassa snabbåtkomst');for(const [key,name] of [['undo','Ångra'],['redo','Gör om'],['printDocument','Skriv ut'],['panelSwitch','Formpanel']]){
      const l=node('label',undefined,'quick-opt'),cb=node('input');cb.type='checkbox';cb.checked=!$(key).hidden;
      cb.onchange=()=>{$(key).hidden=!cb.checked;setItem('hide-'+key,cb.checked?'':'1')};l.append(cb,' '+name);body.append(l)}
    body.append(button('Fäst kommandon i Start',()=>run('favTools')));
  }
  for(const key of ['undo','redo','printDocument','panelSwitch'])$(key).hidden=getItem('hide-'+key)==='1';
  function comments(c){run('notes',c);body.prepend(button('Ny kommentar',()=>run('note',c),'primary','plus'))}
  const mode=control('Dokumentläge',c=>menu('Dokumentläge',c,[
    ['Redigering',()=>setReview(false)],['Granskning – spåra inskriven och borttagen text',()=>setReview(true)],['Läsning','reader']]),{text:'Redigering',glyph:'pen-line'});
  function setReview(on){if(!!doc.layout.trackText!==on)run('trackText');sync()}
  const profile=control('Min profil',()=>{const n=Edit.textbox(readAuthor());n.required=true;n.maxLength=70;
    Edit.form('Min profil',[['Namn för nya kommentarer och ändringar',n]],v=>{if(v.trim()){writeAuthor(v.trim());sync()}},'Spara')},{text:'Z',cls:'ribbon-profile'});
  const fold=control('Dölj verktygsfältet',()=>{const on=!document.body.classList.contains('folded-ribbon');setItem('ribbon-fold',on?'1':'');setFold(on)},{text:'',glyph:'chevron-up',cls:'ribbon-fold'});
  function setFold(on){document.body.classList.toggle('folded-ribbon',on);fold.setAttribute('aria-expanded',String(!on));fold.title=on?'Visa verktygsfältet':'Dölj verktygsfältet';fold.setAttribute('aria-label',fold.title);fold.replaceChildren(icon(on?'chevron-down':'chevron-up'))}
  setFold(getItem('ribbon-fold')==='1');
  $('tabs').addEventListener('dblclick',e=>{
    if(e.target.closest('button[data-tab="format"]'))fold.click();
  });
  // Track the paragraph at the caret without moving the text selection.
  document.addEventListener('selectionchange',()=>{
    const focus=getSelection()?.focusNode;
    if(!focus || !ed.contains(focus))return;
    const block=(focus.nodeType===1?focus:focus.parentElement)?.closest('p,h1,h2,h3,blockquote');
    const tag=block?.localName;
    for(const tile of style.querySelectorAll('.style-sample')){
      const tight=parseFloat(block?.style.marginBottom)===0 && block.style.lineHeight==='1';
      tile.setAttribute('aria-pressed',String(tile.classList.contains('sample-'+tag) &&
        (tag!=='p'||(tile.title==='Utan avstånd')===tight)));
    }
  });
  for(const t of document.querySelectorAll('#tabs button'))t.addEventListener('click',()=>{if(document.body.classList.contains('folded-ribbon')){setItem('ribbon-fold','');setFold(false)}});
  meta.append(auto,control('Kommentarer',comments,{glyph:'notebook-pen'}),mode,control('Dela',share,{glyph:'share',cls:'share-action'}),profile,fold);
  let timerId,flight;
  function sync(){
    auto.setAttribute('aria-checked',String(!!doc?.autoOriginal));profile.textContent=(readAuthor()||'Z').split(/\s+/).slice(0,2).map(v=>v[0]).join('').toLocaleUpperCase('sv');
    mode.replaceChildren(icon('pen-line'),doc?.layout.trackText?'Granskning':'Redigering');
  }
  function schedule(){clearTimeout(timerId);if(doc?.autoOriginal)timerId=setTimeout(flush,1100)}
  async function flush(){
    clearTimeout(timerId);
    if(flight)return flight;
    const d=doc;
    if(!d?.autoOriginal||version===fileRevision)return;
    flight=(async()=>{
      while(doc===d&&d.autoOriginal&&version!==fileRevision){
        if(writing){await new Promise(done=>setTimeout(done,80));continue}
        try{await PapyraFiles.save(false,mainIsText(),true)}
        catch(e){
          d.autoOriginal=false;
          if(doc===d){dirty=true;await saveDraft().catch(()=>{});sync();notify('Autospara pausat. '+e.message)}
        }
      }
    })();
    try{await flight}finally{flight=null}
  }
  async function toggleAuto(){
    const d=doc;if(!d)return;
    if(d.autoOriginal){d.autoOriginal=false;clearTimeout(timerId)}
    else{
      if(d.binding?.kind==='picker'&&d.binding.handle.requestPermission&&await d.binding.handle.requestPermission({mode:'readwrite'})!=='granted'){notify('Autospara behöver skrivåtkomst till originalfilen.');return}
      if(!d.binding||d.binding.kind==='relink'){
        if(!d.binding&&!window.chrome?.webview&&!window.showSaveFilePicker){notify('Öppna Zagros Office i Windows för att autospara till en originalfil.');return}
        const ok=await PapyraFiles.save(false);if(!ok||doc!==d||!d.binding)return;
      }
      d.autoOriginal=true;schedule();
    }
    dirty=true;await saveDraft();sync();
  }
  document.addEventListener('documentedited',schedule);document.addEventListener('draftmounted',()=>{paint=false;paintButton.setAttribute('aria-pressed','false');sync()});
  document.addEventListener('paperlayout',sync);sync();
  commandCatalog['Zagros Offices verktygsfält']=[];
  for(const [id,label,fn] of [['draw','Rita i dokumentet',draw],['editor','Granska texten lokalt',editorReview],['extensions','Hantera Zagros Office-tillägg',addins],['share','Dela dokument',share],['dictate','Diktera med Windows',dictate],['news','Guide till verktygsfältet',news],['clipboard','Öppna urklipp i Zagros Office',clipboardHistory],['effects','Välj texteffekt',effects]]){
    const key='ribbon-'+id;Edit.add(key,fn);commandCatalog['Zagros Offices verktygsfält'].push([key,label]);
  }
  return {news,flush};
})();
