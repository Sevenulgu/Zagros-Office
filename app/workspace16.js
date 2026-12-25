'use strict';
(() => {
  const types=[
    ['word','Textdokument','file-text','new','Rapporter, brev & anteckningar'],
    ['xlsx','Kalkylblad','table-2','new-xlsx','Budget, formler & diagram'],
    ['pptx','Presentation','panels-top-left','new-pptx','Presentationer & bildspel']
  ];
  async function launchWordTemplate(name,html){
    dialog.close();
    const d=makeDoc(name,html);
    await addDoc(d);
    notify('Skapade dokument från mallen ”'+name+'”.');
  }
  async function launchSheetTemplate(name,setup){
    dialog.close();
    const d=makeDoc(name);
    await PapyraSuite.importInto(d,await OfficePackage.blank('xlsx'),'xlsx');
    setup(d.layout.suite.sheets[0],d.layout.suite);
    await addDoc(d);
    notify('Skapade arbetsbok från mallen ”'+name+'”.');
  }
  async function launchSlideTemplate(name,setup){
    dialog.close();
    const d=makeDoc(name);
    await PapyraSuite.importInto(d,await OfficePackage.blank('pptx'),'pptx');
    setup(d.layout.suite);
    await addDoc(d);
    notify('Skapade presentation från mallen ”'+name+'”.');
  }
  const starters=[
    ['Affärsbrev','Formellt brev med adressblock & signatur','word','file-text',()=>launchWordTemplate('Affärsbrev',
      '<p><strong>Ditt företag AB</strong><br>Exempelgatan 12, 111 22 Stockholm<br>'+new Date().toLocaleDateString('sv-SE')+'</p>'
      +'<p><strong>Mottagarens namn</strong><br>Företag / Organisation<br>Postadress</p>'
      +'<h1>Ärende: Samarbetsförslag inför kommande kvartal</h1>'
      +'<p>Hej,</p>'
      +'<p>Tack för ett givande samtal tidigare i veckan. I det här brevet sammanfattar vi vårt förslag på upplägg, tidsplan och förväntat resultat.</p>'
      +'<p>Vi ser fram emot er återkoppling och föreslår en kort avstämning under nästa vecka.</p>'
      +'<p>Med vänliga hälsningar,<br><strong>Ditt namn</strong><br>Titel · E-post · Telefon</p>')],
    ['Mötesprotokoll','Agenda, beslut & interaktiv åtgärdslista','word','check-square',()=>launchWordTemplate('Mötesprotokoll',
      '<h1>Mötesprotokoll · Veckoavstämning</h1>'
      +'<table class="zebra-table"><tbody><tr><th>Datum</th><td>'+new Date().toLocaleDateString('sv-SE')+'</td><th>Plats</th><td>Konferensrum A / Digitalt</td></tr>'
      +'<tr><th>Ordförande</th><td>Anna Lind</td><th>Deltagare</th><td>Anna, Erik, Sara, Johan</td></tr></tbody></table>'
      +'<h2>1. Dagordning & genomgång</h2><p>Genomgång av pågående leveranser, kundåterkoppling och planering inför nästa månad.</p>'
      +'<div class="doc-callout" data-tone="info"><strong>Beslut</strong><p>Teamet fastställer lanseringsdatum och samlar slutligt underlag senast på fredag.</p></div>'
      +'<h2>2. Åtgärdspunkter</h2>'
      +'<ul class="doc-checklist">'
      +'<li class="checked"><input type="checkbox" checked><span>Skicka ut underlag och budgetöversikt</span></li>'
      +'<li><input type="checkbox"><span>Boka uppföljningsmöte med projektgruppen</span></li>'
      +'<li><input type="checkbox"><span>Slutför presentationsbilder till styrgruppen</span></li></ul>')],
    ['CV / Meritförteckning','Strukturerad profil, erfarenhet & kompetenser','word','file-text',()=>launchWordTemplate('CV · Meritförteckning',
      '<h1>Förnamn Efternamn</h1>'
      +'<p><strong>Projektledare &amp; Produktstrateg</strong> · Stockholm · fornamn@exempel.se · 070-123 45 67</p>'
      +'<h2>Profil</h2><p>Resultatinriktad ledare med dokumenterad erfarenhet av produktutveckling, digital transformation och tvärfunktionella team.</p>'
      +'<h2>Arbetslivserfarenhet</h2>'
      +'<h3>Senior Projektledare · Nordisk Teknik AB (2023–nu)</h3><ul><li>Ledde lanseringen av nya kundverktyg med 35 % snabbare genomströmning.</li><li>Ansvarade för budget, prioritering och samordning mellan tre produktteam.</li></ul>'
      +'<h3>Verksamhetsutvecklare · Svea Analys (2020–2023)</h3><ul><li>Tog fram beslutsunderlag, nyckeltal och automatiserade kvartalsrapporter.</li></ul>'
      +'<h2>Kompetenser &amp; utbildning</h2>'
      +'<table class="zebra-table"><tbody><tr><th>Område</th><th>Kompetenser</th></tr>'
      +'<tr><td>Ledarskap</td><td>Agil planering, kravanalys, budgetansvar</td></tr>'
      +'<tr><td>Verktyg</td><td>Zagros Office (Skriv, Kalkyl, Presentera), dataanalys</td></tr>'
      +'<tr><td>Utbildning</td><td>Civilekonomexamen, Stockholms universitet</td></tr></tbody></table>')],
    ['Hushållsbudget','Månadsbudget med formler, staplar & trend','xlsx','table-2',()=>launchSheetTemplate('Hushållsbudget',sh=>{
      const rows=[
        ['Hushållsbudget · Översikt'],
        ['Kategori','Jan','Feb','Mar','Apr','Totalt','Trend'],
        ['Lön & inkomst',38500,38500,39200,39200],
        ['Boende & hyra',11500,11500,11500,11500],
        ['Mat & hushåll',5400,5100,5650,5200],
        ['Transport',1850,1920,1780,1900],
        ['Sparande',6000,6500,7000,7500],
        ['Övrigt & fritid',3200,2950,3400,3100],
        ['Summa utgifter & sparande'],
        ['Kvar efter utgifter']
      ];
      const sek=SheetFeatures.numberCode('currency',0);
      rows.forEach((vals,idx)=>{
        const r=idx+1;
        vals.forEach((v,j)=>{
          const col=SheetCalc.colName(j+1),cell=SheetCalc.input(String(v));
          const fmt=r===1?{size:16,bold:true,color:'#1b365d'}:r===2?{bold:true,fill:'#1e5f4b',color:'#ffffff'}:j>0&&r>=3?{code:sek}:{};
          cell.fmt=fmt;sh.cells[col+r]=cell;
        });
        if(r>=3&&r<=8){
          sh.cells['F'+r]={...SheetCalc.input('=SUM(B'+r+':E'+r+')'),fmt:{bold:true,code:sek}};
        }
      });
      for(let j=2;j<=6;j++){
        const col=SheetCalc.colName(j);
        sh.cells[col+'9']={...SheetCalc.input('=SUM('+col+'4:'+col+'8)'),fmt:{bold:true,fill:'#eef3f7',border:'top bottom',code:sek}};
        sh.cells[col+'10']={...SheetCalc.input('='+col+'3-'+col+'9'),fmt:{bold:true,fill:'#dcf5e7',color:'#115e38',code:sek}};
      }
      sh.merges=['A1:G1'];sh.featureEdit={merges:true,rules:true,sparklines:true};
      sh.rules=[{ref:'F4:F8',op:'databar',color:'#2563eb',added:true}];
      sh.sparklines={G3:{ref:'B3:E3',kind:'line',color:'#16a34a'},G4:{ref:'B4:E4',kind:'bar',color:'#2563eb'},G5:{ref:'B5:E5',kind:'bar',color:'#2563eb'},G6:{ref:'B6:E6',kind:'bar',color:'#2563eb'},G7:{ref:'B7:E7',kind:'line',color:'#16a34a'},G8:{ref:'B8:E8',kind:'bar',color:'#d97706'}};
      sh.charts=[{title:'Utgifter per kategori',kind:'bar',area:{r1:2,r2:8,c1:1,c2:5},added:true}];
      const widths={1:26,2:13,3:13,4:13,5:13,6:15,7:15};
      Object.assign(sh,{columnSizes:widths,rowSizes:{1:32,2:24},geometryChanges:[{axis:'col',values:widths},{axis:'row',values:{1:32,2:24}}]});
    })],
    ['Projektplan','Statuslista med rullgardiner & framsteg','xlsx','table-2',()=>launchSheetTemplate('Projektplan',sh=>{
      const data=[
        ['Projektplan · Leveransöversikt'],
        ['Aktivitet','Ansvarig','Status','Timmar','Framsteg'],
        ['Kravanalys & mål','Anna','Klar',16,1],
        ['Design & prototyp','Erik','Klar',24,1],
        ['Utveckling kärnfunktioner','Sara','Pågår',42,0.75],
        ['Användartest & finputs','Johan','Pågår',18,0.4],
        ['Lansering & dokumentation','Anna','Planerad',12,0.1]
      ];
      data.forEach((vals,i)=>{
        const r=i+1;
        vals.forEach((v,j)=>{
          const col=SheetCalc.colName(j+1),cell=SheetCalc.input(String(v));
          const fmt=r===1?{size:16,bold:true,color:'#1b365d'}:r===2?{bold:true,fill:'#1e3a5f',color:'#ffffff'}:j===4&&r>=3?{num:10}:{};
          cell.fmt=fmt;sh.cells[col+r]=cell;
        });
      });
      sh.cells.A8={value:'Sammanfattning (klara aktiviteter)',edited:true,fmt:{bold:true,fill:'#eef3f7',border:'top bottom'}};
      sh.cells.B8={value:'',edited:true,fmt:{fill:'#eef3f7',border:'top bottom'}};
      sh.cells.C8={...SheetCalc.input('=ANTAL.OM(C3:C7;"Klar")'),fmt:{bold:true,fill:'#dcf5e7',color:'#115e38',border:'top bottom'}};
      sh.cells.D8={...SheetCalc.input('=SUM(D3:D7)'),fmt:{bold:true,fill:'#eef3f7',border:'top bottom'}};
      sh.cells.E8={...SheetCalc.input('=AVERAGE(E3:E7)'),fmt:{bold:true,fill:'#eef3f7',border:'top bottom',num:10}};
      sh.merges=['A1:E1'];
      sh.validations={C3:{type:'list',items:['Klar','Pågår','Planerad']},C4:{type:'list',items:['Klar','Pågår','Planerad']},C5:{type:'list',items:['Klar','Pågår','Planerad']},C6:{type:'list',items:['Klar','Pågår','Planerad']},C7:{type:'list',items:['Klar','Pågår','Planerad']}};
      sh.rules=[{ref:'E3:E7',op:'databar',color:'#16a34a',added:true}];
      sh.featureEdit={merges:true,rules:true,validations:true};
      const widths={1:28,2:14,3:15,4:12,5:16};
      Object.assign(sh,{columnSizes:widths,rowSizes:{1:32,2:24},geometryChanges:[{axis:'col',values:widths},{axis:'row',values:{1:32,2:24}}]});
    })],
    ['Företagspresentation','4 bilder med tabell, sidnummer & manus','pptx','panels-top-left',()=>launchSlideTemplate('Företagspresentation',deck=>{
      const baseLayout=deck.slides[0].layout;
      deck.footer='Zagros Office · Kvartalsgenomgång';deck.showSlideNumbers=true;deck.theme='papper';
      const s1=SlideUI.design({...deck.slides[0],bg:'#ffffff',bgChanged:true,objects:SlideUI.layout('title'),notes:'Välkomna! Presentera syftet med dagens genomgång.'},'skog');
      s1.objects[0].text='Kvartalsgenomgång 2026';s1.objects[1].text='Resultat, prioriteringar och väg framåt';
      const s2=SlideUI.design({path:'ppt/slides/papyra-'+uid()+'.xml',layout:baseLayout,objects:SlideUI.layout('title'),notes:'Lyft de tre viktigaste milstolparna.',bg:'#ffffff',bgChanged:true,unsupported:0},'papper');
      s2.objects[0].text='Dagens agenda';s2.objects[1].text='• Översikt & nyckeltal\n• Kundvärde och leveranser\n• Planering inför nästa kvartal';
      const s3Obj=SlideUI.layout('title');s3Obj[0].text='Nyckeltal per kvartal';s3Obj[0].y=6;s3Obj[0].h=14;
      const tbl={id:'90',kind:'table',name:'Nyckeltalstabell',rows:[['Område','Q1','Q2','Mål'],['Omsättning','1,2 Mkr','1,45 Mkr','1,5 Mkr'],['Kundnöjdhet','92 %','95 %','95 %'],['Leveranstid','3,4 d','2,6 d','2,5 d']],x:8,y:25,w:84,h:52,size:16,color:'#1d1d1f',fill:'#ffffff',geom:'rect',added:true};
      const s3=SlideUI.design({path:'ppt/slides/papyra-'+uid()+'.xml',layout:baseLayout,objects:[s3Obj[0],tbl],notes:'Betona den tydliga förbättringen i leveranstid och kundnöjdhet.',bg:'#ffffff',bgChanged:true,unsupported:0},'papper');
      const s4=SlideUI.design({path:'ppt/slides/papyra-'+uid()+'.xml',layout:baseLayout,objects:SlideUI.layout('title'),notes:'Öppna för frågor och nästa steg.',bg:'#ffffff',bgChanged:true,unsupported:0},'skog');
      s4.objects[0].text='Nästa steg & frågor';s4.objects[1].text='Tack för uppmärksamheten — låt oss diskutera prioriteringarna tillsammans.';
      deck.slides=[s1,s2,s3,s4].map(s=>({...s,notesChanged:true}));
    })]
  ];
  function openWorkspace(){
    section('Zagros Office');
    const actions=node('div',undefined,'office-launchers');
    for(const [kind,label,glyph,target,sub] of types){
      const b=button('',()=>{dialog.close();$(target).click();},'launcher '+kind,glyph);
      b.replaceChildren(Zagros253.emblem(kind),node('span',label),node('small',sub,'launcher-sub'));
      b.title='Skapa '+label.toLocaleLowerCase('sv');actions.append(b);
    }
    body.append(actions);Work24.home();
    const starterHead=node('div','Snabbmallar · Kom igång direkt','office-starters-head');
    const starterGrid=node('div',undefined,'office-starters');
    for(const [name,desc,kind,glyph,run] of starters){
      const card=button('',protect(run),'starter-card '+kind);
      const top=node('span',undefined,'starter-top');
      top.append(icon(glyph),node('span',name));
      card.append(top,node('small',desc));
      starterGrid.append(card);
    }
    body.append(starterHead,starterGrid);
    const row=node('div',undefined,'office-home-heading');
    row.append(node('h3','Mina dokument'),button('Öppna fil',()=>{dialog.close();$('open').click();},undefined,'folder-open'));
    const bar=node('div',undefined,'library-filters'),search=Edit.textbox();
    search.type='search';search.placeholder='Sök bland dina dokument';search.setAttribute('aria-label',search.placeholder);
    const filter=Edit.opts([['','Alla filtyper'],...types.map(([k,l])=>[k,l])]);filter.setAttribute('aria-label','Filtyp');
    const view=button('',null,'pro-view');
    function displayMode(){
      const cards=getItem('recentView')!=='list';
      view.replaceChildren(icon(cards?'list-tree':'layout-template'),cards?'Lista':'Kort');
      view.setAttribute('aria-label',cards?'Visa som lista':'Visa som kort');
      list.classList.toggle('pro-cards',cards);
    }
    view.onclick=()=>{setItem('recentView',getItem('recentView')==='list'?'cards':'list');displayMode();render()};
    bar.append(search,filter,view);
    const list=node('div',undefined,'office-recents');
    displayMode();
    const current=doc?{...infoFor(doc),name:$('title').value}:null;
    const recent=[...(current?[current]:[]),...library.filter(i=>i.id!==current?.id)];
    function fmtUpdated(ts){
      if(!ts)return '';
      const d=new Date(ts),now=new Date();
      if(d.toDateString()===now.toDateString())return 'Idag '+d.toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'});
      return d.toLocaleDateString('sv-SE',{day:'numeric',month:'short'});
    }
    function render(){
      const q=search.value.trim().toLocaleLowerCase('sv');
      list.querySelectorAll('.pro-mini').forEach(el=>el.stop());
      list.replaceChildren();
      for(const item of recent.filter(i=>(!filter.value||fileKind(i)===filter.value)&&[i.name,i.diskName].some(s=>s?.toLocaleLowerCase('sv').includes(q)))){
        const b=button('',protect(async()=>{dialog.close();await choose(item.id);}));
        addDocumentIcon(b,item,item.name);
        const when=fmtUpdated(item.updated);
        const sub=(item.diskName||documentTypes[fileKind(item)].label)+(when?' · '+when:'');
        const copy=node('span');copy.append(node('strong',item.name),node('small',sub));
        if(list.classList.contains('pro-cards')){
          const area=node('span',undefined,'pro-mini mini-'+fileKind(item));
          area.setAttribute('aria-hidden','true');
          b.prepend(area);
          const observer=new IntersectionObserver(entries=>{
            if(!entries.some(e=>e.isIntersecting))return;
            observer.disconnect();
            if(!area.isConnected)return;
            ZagrosPro.miniature(area,item.id).catch(()=>area.append(node('span',item.name)));
          },{root:list});
          observer.observe(area);
          area.stop=()=>observer.disconnect();
        }
        b.append(copy);if(item.id===current?.id)b.append(node('small','Öppet','office-current'));list.append(b);
      }
      if(!list.children.length)list.append(node('p','Inga dokument matchar sökningen.','dlg-note'));
    }
    search.oninput=filter.onchange=render;
    dialog.addEventListener('close',()=>list.querySelectorAll('.pro-mini').forEach(el=>el.stop()),{once:true});
    const backupRow=node('div',undefined,'office-backup-bar');
    backupRow.append(
      button('Säkerhetskopiera bibliotek (ZIP)',()=>window.ZagrosEnhancements?.exportBackupZip(),undefined,'archive'),
      button('Återställ säkerhetskopia',()=>window.ZagrosEnhancements?.importBackupZip(),undefined,'upload'),
      button('Versionshistorik',()=>window.ZagrosEnhancements?.openSnapshots(),undefined,'history'),
      button('Kortkommandon',()=>window.ZagrosEnhancements?.openShortcuts(),undefined,'keyboard')
    );
    body.append(row,bar,list,backupRow);
    Zagros254.gallery(body,actions,starterGrid,filter);
    Zagros255.gallery(body,actions,starterGrid);
    Zagros258.gallery(body,filter);
    render();actions.firstElementChild.focus();
  }
  $('suiteIdentity').onclick=openWorkspace;$('suiteHome').onclick=openWorkspace;
  function sync(){
    const kind=fileKind(doc),mode=$('activeEditorLabel');
    mode.replaceChildren(icon(documentTypes[kind].glyph),documentTypes[kind].label);
    mode.dataset.kind=kind;
  }
  document.addEventListener('draftmounted',sync);if(doc)sync();
})();
