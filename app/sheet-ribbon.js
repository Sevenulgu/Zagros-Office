'use strict';
const SheetRibbon=(()=>{
 const tabs=['Arkiv','Start','Infoga','Rita','Sidlayout','Formler','Data','Granska','Visa','Automatisera','Hjälp'];
 function reset(){SuiteRibbon.reset('xlsx')}
 function render(host,a){
   const {action,select,color}=PapyraSuite,s=a.sheet(),f=a.format(),cmd=SheetCommands.create(a);
   const ribbon=SuiteRibbon.create(host,'xlsx',tabs,()=>render(host,a));
   const {tab:current,groups,group}=ribbon;
   host.dataset.density=cmd.settingsState.density||'normal';
   function btn(label,fn,glyph,short,edit=false,pressed){
     const b=action(label,fn,glyph);b.title=label;b.setAttribute('aria-label',label);if(short!==undefined){b.lastChild.textContent=short;b.classList.add('sheet-small')}
     const caption={'Formatera som tabell':'Tabell','Cellstilar':'Stilar','Autosumma':'Summa','Sortera och filtrera':'Sortera','Diagram':'Diagram','Analysera data':'Analys'}[label];
     if(current==='Start'&&caption)b.dataset.caption=caption;
     b.disabled=edit&&(cmd.viewOnly||s.locked);if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));return b
   }
   function sym(label,fn,sign,edit=true){const b=btn(label,fn,null,sign,edit);b.classList.add('sheet-symbol');return b}
   function sel(label,opts,v,fn,editing=true){const el=select(label,opts,String(v),fn);el.disabled=editing&&(cmd.viewOnly||s.locked);return el}
   function menu(label,glyph,list,short,edit=false){return btn(label,()=>RibbonTools.choices(label,list),glyph,short,edit)}
   function format(fields){return ()=>a.apply(fields)}
   const addSheet=()=>document.querySelector('.sheet-tabs [aria-label="Lägg till blad"],.sheet-tabs [aria-label="Tilføj ark"]')?.click()||undefined;
   const share=()=>RibbonTools.choices('Dela arbetsboken',[['Spara delningskopia …',cmd.share,'copy'],['Skriv ut eller spara som PDF',()=>window.print(),'printer']]);
   const search=()=>a.find(),print=()=>window.print(),redo=()=>undoRedo(false),undo=()=>undoRedo(true);
   const sums=[['SUM','Summa'],['AVERAGE','Medelvärde'],['COUNT','Antal tal'],['MIN','Minsta värde'],['MAX','Största värde']].map(([id,n])=>[n,()=>cmd.calculate(id)]);
   const sorts=[['Sortera stigande',()=>a.sort(1)],['Sortera fallande',()=>a.sort(-1)],['Filtrera rader',cmd.filter],['Ta bort filter',cmd.unfilter,null,!!s.filter]];
   const editMenu=[['Kopiera',()=>cmd.clip('copy')],['Klipp ut',()=>cmd.clip('cut'),null,!cmd.viewOnly&&!s.locked],['Klistra in',()=>cmd.clip('paste'),null,!cmd.viewOnly&&!s.locked],['Klistra in endast värden (Ctrl+Skift+V)',cmd.pasteValues,'clipboard-list',!cmd.viewOnly&&!s.locked]];
   const cells=[['Infoga celler',()=>cmd.shift(true)],['Ta bort celler',()=>cmd.shift(false)],...a.mouse.insertItems,...a.mouse.sizeItems,...a.mouse.fillItems,['Lägg till blad',addSheet,null,!a.model().structureLocked],['Sammanfoga eller dela celler',cmd.merge],['Cellstilar',cmd.cellStyles,'wand'],['Rensa celler',a.clear],['Teckensnitt',a.fontDialog]];
   SuiteRibbon.header('Sök i arbetsboken',search,'Inställningar',cmd.settings,'settings-2');
   ribbon.utility('Kommentarer',cmd.comment,'notebook-pen');
   ribbon.utility('Senaste ändringar',cmd.history,'list-ordered','icon-only');
   ribbon.utility(cmd.viewOnly?'Visning':'Redigering',cmd.changeMode,cmd.viewOnly?'book-open':'pen-line');
   ribbon.utility('Dela',share,'share','share-action');
   const profile=ribbon.utility('Lokal profil',cmd.profile,null,'ribbon-profile');
   profile.textContent=(getItem('author')||cmd.settingsState.author||'Z').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toLocaleUpperCase('sv');
   if(ribbon.folded){SuiteRibbon.watch(host,ribbon);return}
   if(current==='Start'){
     group('Urklipp',menu('Urklipp','chevron-down',editMenu,''),btn('Klistra in',()=>cmd.clip('paste'),'clipboard-list','',true),btn('Formatpensel',cmd.pasteBrush,'brush','',true,SheetCommands.painting));
     const font=sel('Typsnitt',[...new Set([f.font||'Aptos','Aptos','Arial','Calibri','Georgia','Verdana','Times New Roman'])],f.font||'Aptos',v=>a.apply({font:v}));
     const size=sel('Textstorlek',[...new Set([8,9,10,11,12,14,16,18,20,24,28,32,36,48,72,f.size||11])].sort((x,y)=>x-y).map(String),f.size||11,v=>a.apply({size:+v}));
     const border=menu('Kantlinjer','table-2',[['Alla kantlinjer',format({border:'left right top bottom'})],['Nedre kantlinje',format({border:'bottom'})],['Övre och nedre kantlinje',format({border:'top bottom'})],['Inga kantlinjer',format({border:''})]],'',true);
     function ink(label,value,field){const l=color(label,value||'#ffffff',v=>a.apply({[field]:v}));l.title=label;l.firstChild.textContent='';l.prepend(icon(field==='fill'?'highlighter':'baseline'));l.querySelector('input').disabled=cmd.viewOnly||s.locked;return l}
     group('Tecken',font,size,btn('Fet',format({bold:!f.bold}),'bold','',true,!!f.bold),btn('Kursiv',format({italic:!f.italic}),'italic','',true,!!f.italic),btn('Understruken',format({underline:!f.underline}),'underline','',true,!!f.underline),border,ink('Cellfärg',f.fill||'#fff1b0','fill'),ink('Textfärg',f.color||'#243338','color'),menu('Fler teckenformat','ellipsis',[['Teckensnitt',a.fontDialog]],'',true));
     group('Placering',sel('Justering',[['general','Automatisk'],['left','Vänster'],['center','Centrera'],['right','Höger']],f.align||'general',v=>a.apply({align:v})),btn('Radbryt text',format({wrap:!f.wrap}),'pilcrow','',true,!!f.wrap),btn('Sammanfoga eller dela celler',cmd.merge,'columns-3','',true));
     const info=SheetFeatures.numberInfo(f),num=f.code?info.kind:String(f.num||0);
     const formats=[['0','Allmänt'],['2','Tal · 2 decimaler'],['10','Procent'],['14','Datum'],['currency','Kronor (kr)'],['eur','Euro (€)'],['usd','Dollar ($)']];
     if(!formats.some(([k])=>k===num))formats.push([num,'Anpassat']);
     group('Talformat',sel('Talformat',formats,num,v=>['currency','eur','usd'].includes(v)?cmd.setNumber(v,2):a.apply({num:+v,code:''})),sym('Valuta',()=>cmd.setNumber('currency',2),'kr'),sym('Procentformat',()=>cmd.setNumber('percent',1),'%'),sym('Minska decimaler',()=>cmd.decimals(-1),'−,0'),sym('Öka decimaler',()=>cmd.decimals(1),'+,0'));
     group('Celler',btn('Villkorsstyrd formatering',cmd.rule,'highlighter','',true),btn('Formatera som tabell',cmd.table,'table-2','',true),btn('Cellstilar',cmd.cellStyles,'wand','',true),menu('Cellverktyg','rows-3',cells,'',true));
     group('Bearbeta',btn('Autosumma',()=>cmd.calculate('SUM'),null,'Σ',true),menu('Fler funktioner','list-tree',sums,'',true),menu('Sortera och filtrera','list-ordered',[...sorts,[Zagros2512.names.multiSort,()=>Zagros2512.multiSort(a),'list-ordered']],'',true),btn('Sök',search,'search',''));
     group('Verktyg',btn('Diagram',a.charts,'chart-no-axes-column','',true),btn('Tilläggsverktyg',cmd.tools,'layout-template',''),btn('Analysera data',cmd.summary,'sheet-analysis',''),menu('Fler verktyg','ellipsis',[['Ångra',undo,null,!cmd.viewOnly],['Gör om',redo,null,!cmd.viewOnly],['Kontrollera formler',cmd.checks],['Inställningar',cmd.settings]],''));
   }else if(current==='Arkiv'){
     group('OpenDocument',btn(Zagros2512.names.backstage,()=>Zagros2512.backstage('info'),'backstage2512'),btn('Spara kopia som ODS',OpenDocument.copy,'download'),...(doc.odfFormat?[btn('Spara kopia som XLSX',OpenDocument.officeCopy,'copy')]:[]));
     group('Arbetsbok',btn('Ny arbetsbok',()=>$('new-xlsx').click(),'plus'),btn('Öppna fil',()=>$('open').click(),'folder-open'),btn('Spara',()=>saveFile(false),'download'),btn('Spara som …',()=>saveFile(true),'copy'),btn('Versionshistorik',()=>window.ZagrosEnhancements?.openSnapshots(),'history'),btn('Exportera som PDF …',()=>PapyraFiles.exportPdf(),'printer'),btn('Exportera blad som CSV',cmd.exportCsv,'file-type'),btn('Skriv ut',print,'printer'));
     group('Filalternativ',btn('Lokala dokument',()=>$('nav').click(),'panel-left'));
   }else if(current==='Infoga'){group('Infoga i bladet',...a.mouse.insertItems.map(([label,fn,glyph])=>btn(label,fn,glyph,undefined,true)),btn('Infoga celler',()=>cmd.shift(true),'table-2',undefined,true),btn('Tabell',cmd.table,'table-2',undefined,true),btn('Pivottabell',cmd.pivotTable,'pivot',undefined,true),btn('Diagram',a.charts,'chart-no-axes-column',undefined,true),btn('Minidiagram',cmd.sparkline,'activity',undefined,true),btn('Nytt blad',addSheet,'plus',undefined,true),btn('Kommentar',cmd.comment,'notebook-pen'),btn('Teckning',cmd.ink,'pen-line',undefined,true))}
   else if(current==='Rita')group('Handskrift',btn('Rita på bladet',cmd.ink,'pen-line',undefined,true));
   else if(current==='Sidlayout')group('Utskrift',sel('Utskriftsriktning',[['portrait','Stående'],['landscape','Liggande']],s.orientation||'portrait',cmd.orient),btn('Skriv ut blad eller markering',print,'printer'));
   else if(current==='Formler'){
     group('Funktionsgrupper',...['Ekonomi','Statistik och sannolikhet','Matematik och mätteknik'].map(label=>btn(label,()=>ToolLibrary.formula(a,label),'list-tree',undefined,true)));
     group('Beräkning',btn('Formelbibliotek',()=>ToolLibrary.formula(a),'book-open',undefined,true),btn('Infoga funktion',cmd.formula,'plus',undefined,true),btn('Namngivna områden',cmd.namedRanges,'tag',undefined,true),menu('Autosumma','list-tree',sums,undefined,true),btn('Kontrollera formler',cmd.checks,'check'));
     group('Formelgranskning',btn(Zagros2512.names.tracePrec,()=>Zagros2512.tracePrecedents(a),'trace2512'),btn(Zagros2512.names.traceDep,()=>Zagros2512.traceDependents(a),'trace2512'),btn(window.ZagrosDanish?'Fjern pile':'Ta bort pilar',()=>Zagros2512.clearAuditArrows(),'x'),btn(Zagros2512.names.showFormulas,()=>Zagros2512.toggleFormulas(),'code',undefined,false,Zagros2512.showFormulas));
   }
   else if(current==='Data')group('Dataområde',btn(Zagros2512.names.goalSeek,()=>Zagros2512.goalSeek(a),'goalseek2512',undefined,true),btn(Zagros2512.names.multiSort,()=>Zagros2512.multiSort(a),'list-ordered',undefined,true),btn(Zagros2512.names.subtotals,()=>Zagros2512.subtotals(a),'subtotal2512',undefined,true),btn(Zagros2510.names.xlsx,()=>Zagros2510.duplicates(a),'search',undefined,true),btn('Rapport till Skriv',()=>Zagros259.toWriter(a),'file-text',undefined,true),btn('Jämför scenarier',()=>Zagros258.scenarios(a),'chart-no-axes-column',undefined,true),btn('Fyll serie',()=>Zagros257.series(a),'series257',undefined,true),btn('Kolumnöversikt',()=>Zagros256.profile(a),'chart-no-axes-column',undefined,true),btn('Tabellstilar',()=>Zagros255.table(a),'table-2',undefined,true),btn('Datakort',()=>Zagros254.records(a),'table-2',undefined,true),btn('Snabbanalys',()=>Zagros253.analysis(a),'activity',undefined,true),btn('Pivottabell',cmd.pivotTable,'pivot',undefined,true),btn('Ta bort dubbletter',cmd.removeDuplicates,'copy-x',undefined,true),btn('Text till kolumner',cmd.textToColumns,'split',undefined,true),btn('Transponera',cmd.transpose,'repeat',undefined,true),menu('Sortera och filtrera','list-ordered',sorts,undefined,true),btn('Datavalidering',cmd.validation,'shield-check',undefined,true),btn('Produktivitetsverktyg',()=>SheetProductivity.open('Produktivitetsverktyg för kalkylblad',a),'layout-template'),btn('Exportera blad som CSV',cmd.exportCsv,'file-type'),btn('Analysera data',cmd.summary,'sheet-analysis'),btn('Diagram',a.charts,'chart-no-axes-column',undefined,true));
   else if(current==='Granska')group('Granskning',btn('Cellkommentarer',cmd.comment,'notebook-pen'),btn('Ändringshistorik',cmd.history,'list-ordered'),btn('Kontrollera formler',cmd.checks,'check'));
   else if(current==='Visa'){
     group('Markering',...Zagros252.cellTools());
     const freezeMenu=[['Lås översta raden',()=>cmd.freeze('row'),'lock'],['Lås första kolumnen',()=>cmd.freeze('col'),'lock'],['Lås vid aktuell cell ('+a.start()+')',()=>cmd.freeze('cell'),'lock'],['Lås upp fönsterrutor',()=>cmd.freeze('off'),'unlock',!!(s.freeze&&(s.freeze.rows||s.freeze.cols))]];
     group('Bladvy',btn(window.ZagrosDanish?'Normal visning':'Normal vy',()=>Zagros2512.setSheetView('normal'),'table-2'),btn(window.ZagrosDanish?'Sidelayout':'Sidlayout',()=>Zagros2512.setSheetView('page'),'file-text'),btn(window.ZagrosDanish?'Sideskiftsvisning':'Sidbrytningsvy',()=>Zagros2512.setSheetView('breaks'),'pageBreaks2512'),btn(s.gridlines===false?'Visa rutnät':'Dölj rutnät',()=>cmd.view('gridlines',s.gridlines===false),'table-2',undefined,true),menu('Lås fönsterrutor','lock',freezeMenu,undefined,true),sel('Zoom',[50,75,90,100,110,125,150,200,s.zoom||100].filter((v,i,all)=>all.indexOf(v)===i).map(n=>[String(n),n+' %']),s.zoom||100,v=>{ZagrosView.clearZoom(s);cmd.view('zoom',+v)}),btn('Växla ljust/mörkt tema',()=>ZagrosEnhancements.toggleTheme(),'sun'),btn(cmd.viewOnly?'Aktivera redigering':'Öppna läsläge',cmd.changeMode,'book-open'));
   }
   else if(current==='Automatisera'){group('Formateringssekvens',btn(cmd.recording?'Spara inspelning':'Spela in formatering',cmd.automate,'pen-line',undefined,true),btn('Kör formatering',cmd.repeat,'redo-2',undefined,true));groups.querySelectorAll('button')[1].disabled=cmd.viewOnly||s.locked||!s.formatSteps?.length;
     group('Snabbåtgärder',btn('Fyll med nummerserie',()=>cmd.transform('sequence'),'list-ordered',undefined,true),btn('Rensa blanksteg',()=>cmd.transform('trim'),'type',undefined,true))}
   else group('Hjälp och inställningar',btn('Kommandopalett (Ctrl+K)',()=>ZagrosEnhancements.openCommandPalette(),'command'),btn('Kortkommandon',()=>window.ZagrosEnhancements?.openShortcuts(),'keyboard'),btn('Använd kalkylbladet',cmd.help,'book-open'),btn('Inställningar',cmd.settings,'settings-2'),btn('Lokal profil',cmd.profile,'sheet-user'),btn('Sök efter uppdateringar',()=>ZagrosEnhancements.checkUpdates(),'refresh-cw'));
   SuiteRibbon.watch(host,ribbon);
   if(current==='Start')MaterialBar.add(host,'sheet',[
     ['Infoga rader','rows-3',a.mouse.insertItems[0][1],!cmd.viewOnly&&!s.locked],
     ['Anpassa kolumnbredd','columns-3',a.mouse.sizeItems[3][1],!cmd.viewOnly&&!s.locked],
     ['Ekonomifunktioner','list-tree',()=>ToolLibrary.formula(a,'Ekonomi'),!cmd.viewOnly&&!s.locked],
     ['Analysera markering','sheet-analysis',cmd.summary]
   ]);
 }
 return {render,reset};
})();
