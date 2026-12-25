'use strict';
window.ZagrosThemes2510=(()=>{
  // Fixed identifiers and number formats stay the same when switching locales.
  const text=(sv,da)=>window.ZagrosDanish?da:sv;
  const school=text('Skola','Skole'),work=text('Arbete','Arbejde');
  const doc=(palette,category,sv,da)=>{
    const [name,title,meta,intro,columns,...rows]=text(sv,da).split('|');
    return [name,category,palette,title,meta,intro,columns.split(';'),rows.slice(0,3).map(r=>r.split(';')),...rows.slice(3)];
  };
  const writers=[
    doc(0,school,
      'Källkort|Kan jag lita på nyheten?|[Namn]   /   [Datum]|Välj två nyheter om samma händelse. Skriv vad du kan kontrollera och vad som fortfarande är osäkert.|Undersök;Källa A;Källa B|Avsändare;[Namn A];[Namn B]|Datum och plats;[När och var?];[När och var?]|Belägg;[Exempel A];[Exempel B]|Jämför uppgifterna|Vad säger båda källorna? Var skiljer de sig åt?|Min slutsats|Vilken källa väger tyngst för just din fråga? Motivera med ett exempel.',
      'Kildekort|Kan jeg stole på nyheden?|[Navn]   /   [Dato]|Vælg to nyheder om samme begivenhed. Skriv, hvad du kan tjekke, og hvad du stadig er i tvivl om.|Undersøg;Kilde A;Kilde B|Afsender;[Navn A];[Navn B]|Dato og sted;[Hvornår og hvor?];[Hvornår og hvor?]|Belæg;[Eksempel A];[Eksempel B]|Sammenlign oplysningerne|Hvad siger begge kilder? Hvor er de uenige?|Min konklusion|Hvilken kilde vejer tungest i forhold til dit spørgsmål? Giv et eksempel.'),
    doc(4,work,
      'Statusrapport|Veckans leveranser|[Projekt]   /   Vecka [Vecka]|Vårt mål är att testa prototypen med fem personer före fredag.|Leverans;Ansvarig;Status|Intervjuguide;[Namn];Klar|Testmiljö;[Teknik];Pågår|Utvärdering;[Analys];Väntar|Beslut som behövs|Välj mellan två testplatser senast [Datum].|Nästa avstämning|[Tid]   ·   Visa de tre viktigaste fynden och föreslå ett nästa steg.',
      'Statusrapport|Ugens leverancer|[Projekt]   /   Uge [Uge]|Vi vil teste prototypen med fem personer inden fredag.|Leverance;Ansvarlig;Status|Interviewguide;[Navn];Klar|Testmiljø;[Teknik];I gang|Evaluering;[Analyse];Afventer|Nødvendige beslutninger|Vælg mellem to teststeder senest [Dato].|Næste møde|[Tid]   ·   Vis de tre vigtigste resultater, og foreslå et næste skridt.'),
    doc(1,'Privat',
      'Receptkort|Äpple och kanel|[Namn]   /   2 portioner   /   10 min|En varm frukost med mjuka äpplen och frasiga havregryn.|Ingrediens;Mängd;Förberedelse|Äpple;1 st;Tärna|Havregryn;1 dl;Rosta lätt|Kanel;½ tsk;Blanda med äpplet|Gör så här|Rosta grynen i en torr panna. Lägg dem åt sidan. Mjuka upp äpplet med lite vatten och kanel.|Servera|Strö över grynen direkt. Mitt tillägg · [Tips]',
      'Opskriftskort|Æble og kanel|[Navn]   /   2 portioner   /   10 min.|En varm morgenmad med bløde æbler og sprøde havregryn.|Ingrediens;Mængde;Forberedelse|Æble;1 stk.;Skær i tern|Havregryn;1 dl;Rist let|Kanel;½ tsk.;Bland med æblet|Sådan gør du|Rist grynene på en tør pande. Læg dem til side. Lad æblet simre med lidt vand og kanel.|Servering|Drys grynene over med det samme. Mit tip · [Tip]')
  ];
  const book=(p,cat,sv,da,values,calc,total,money,ratio='')=>{
    const [name,note,head,list]=text(sv,da).split('|'),labels=list.split(';');
    return [name,cat,p,head.split(';'),values.map((row,i)=>[labels[i],...row]),[calc],total,money,'B4','E10',note,ratio];
  };
  const books=[
    book(1,school,'Klasskassa|Fyll i intäkter och utgifter. Sista kolumnen visar saldot efter varje aktivitet.|Aktivitet;Försäljning;Bidrag;Utgifter;Saldo|Höstmarknad;Kafé;Loppis;Vårfest;Utflykt;Resa',
      'Klassekasse|Angiv indtægter og udgifter. Sidste kolonne viser saldoen efter hver aktivitet.|Aktivitet;Salg;Tilskud;Udgifter;Saldo|Efterårsmarked;Café;Loppemarked;Forårsfest;Udflugt;Rejse',
      [[1800,500,450],[1250,0,350],[2200,0,150],[850,300,600],[0,0,900],[0,0,3400]],'SUM(B4:C@)-SUM(D4:D@)',['SUM','SUM','SUM','=E9'],'BCDE'),
    book(3,work,'Resursplan|Beläggning visar bokade timmar i förhållande till tillgänglig tid.|Team;Kapacitet;Kundtid;Internt;Beläggning|Design;Teknik;Service;Ekonomi;Analys;Ledning',
      'Ressourceplan|Belægning viser bookede timer i forhold til den tid, der er til rådighed.|Team;Kapacitet;Kundetid;Internt;Belægning|Design;Teknik;Service;Økonomi;Analyse;Ledelse',
      [[80,48,20],[120,90,25],[60,56,8],[40,10,26],[80,50,12],[40,12,23]],'IF(B@=0,0,(C@+D@)/B@)',['SUM','SUM','SUM','=IF(B10=0,0,(C10+D10)/B10)'],'','E'),
    book(2,'Privat','Resekostnader|Antal gånger pris plus fasta avgifter. Ange alla belopp i samma valuta.|Kostnad;Antal;Pris per st;Avgift;Summa|Tågbiljetter;Hotellnätter;Måltider;Museum;Lokaltrafik;Guidning',
      'Rejseudgifter|Antal gange pris plus faste gebyrer. Angiv alle beløb i samme valuta.|Udgift;Antal;Stykpris;Gebyr;I alt|Togbilletter;Overnatninger;Måltider;Museum;Lokaltrafik;Rundvisning',
      [[2,495,50],[3,850,0],[12,120,0],[2,140,0],[2,180,0],[1,300,25]],'B@*C@+D@',['','','SUM','SUM'],'CDE')
  ];
  const deck=(p,cat,sv,da)=>{
    const v=text(sv,da).split('|');
    return [v[0],cat,p,v[1],v[2],v.slice(3,5),v.slice(5,12),v.slice(12,14),v.slice(14)];
  };
  const decks=[
    deck(4,school,
      'Mediekoll|Vem satte rubriken?|En lektion om nyheter och perspektiv|Samma händelse|”Bilfri gata skapar lugn” eller ”Butiker oroas av bilförbud”. Vad väljer rubrikerna att lyfta fram?|Undersök i par|Röster|Vem får komma till tals?|Fakta|Vad går att kontrollera?|Urval|Vad saknas i texten?|Skriv en ny rubrik|Berätta vad som hänt med högst åtta ord.|Låt eleverna berätta var de senast såg en nyhet.|Läs båda exemplen högt. Förklara att de är påhittade.|Ge paren två minuter. Be om ett belägg per svar.|Jämför två förslag och diskutera ordvalet.',
      'Medietjek|Hvem valgte titlen?|En lektion om nyheder og vinkler|Samme hændelse|”Bilfri gade skaber ro” eller ”Butikker frygter bilforbud”. Hvad fremhæver overskrifterne?|Undersøg i par|Stemmer|Hvem kommer til orde?|Fakta|Hvad kan I tjekke?|Udvalg|Hvad mangler i teksten?|Skriv en ny titel|Fortæl, hvad der skete, med højst otte ord.|Lad eleverne fortælle, hvor de sidst så en nyhed.|Læs begge eksempler højt. Forklar, at de er opdigtede.|Giv parrene to minutter. Bed om et belæg pr. svar.|Sammenlign to forslag, og tal om ordvalget.'),
    deck(0,work,
      'Lansering|Från idé till kund|Plan för de första 30 dagarna|Vilket problem löser vi?|Kunden väntar länge på ett besked. Vi vill halvera väntetiden utan att öka antalet ärenden.|Tre hållpunkter|Vecka 1|Mät nuläget.|Vecka 2|Testa med tio kunder.|Vecka 4|Jämför svarstider.|Beslut i dag|Utse en ansvarig och boka uppföljningen.|Inled med ett konkret kundärende.|Visa ett exempel på var väntan uppstår.|Be varje team ta ansvar för en mätpunkt.|Sammanfatta beslut och datum.',
      'Lancering|Fra idé til kunde|Plan for de første 30 dage|Hvad løser vi?|Kunden venter længe på svar. Vi vil halvere ventetiden uden at øge antallet af sager.|Tre milepæle|Uge 1|Mål udgangspunktet.|Uge 2|Test med ti kunder.|Uge 4|Sammenlign svartider.|Beslutning i dag|Udpeg en ansvarlig, og aftal opfølgning.|Start med en konkret kundesag.|Vis, hvor ventetiden opstår.|Bed hvert team tage ansvar for en måling.|Opsummér beslutninger og datoer.'),
    deck(3,'Privat',
      'Festtal|Till en vän|Små ögonblick vi minns|När vi träffades|[Plats] en regnig kväll. Du lånade ut ditt paraply och vi missade båda bussen.|Tre saker jag minns|Skrattet|[En rolig historia]|Modet|[Ett viktigt beslut]|Värmen|[En fin gest]|Tack för allt|En skål för nästa äventyr!|Vänd dig till personen du firar.|Berätta med egna ord och välj en detalj som känns levande.|Gör en kort paus efter varje minne.|Avsluta med en personlig önskan.',
      'Festtale|Til en ven|Små øjeblikke vi husker|Da vi mødtes|[Sted] en regnfuld aften. Du lånte mig din paraply, og vi nåede ikke bussen.|Tre ting jeg husker|Latteren|[En sjov historie]|Modet|[En vigtig beslutning]|Varmen|[En fin gestus]|Tak for alt|Skål for det næste eventyr!|Vend dig mod den person, du fejrer.|Fortæl med dine egne ord, og vælg en levende detalje.|Hold en kort pause efter hvert minde.|Slut med et personligt ønske.')
  ];
  function art(i,rect,disc,ink,c,l,w){
    if(i===9){
      disc(80,48,18,l);rect(63,30,31,43,ink);rect(65,26,31,43,w);
      rect(67,30,27,6,c);rect(67,40,12,24,l);disc(74,49,3,c);
      for(let j=0;j<5;j++)rect(81,40+5*j,j===4?8:13,2,j?c:ink);
      rect(79,67,6,11,w,'triangle');
    }else if(i===10){
      for(let j=0;j<5;j++){rect(61+8*j,78-j*13,6,22+j*13,j===4?w:l);disc(64+8*j,71-j*13,1.3,w)}
      disc(69,23,7,ink);disc(69,23,4,l);disc(69,23,2,ink);
    }else{
      for(let j=0;j<3;j++){const x=[70,89,80][j],y=[40,33,55][j];
        rect(x-.16,y,0.32,100-y,w);disc(x,y,8,[l,ink,w][j]);disc(x-3,y-6,1.6,j===2?l:w)}
      for(let j=0;j<12;j++)rect(61+(j*13)%37,4+(j*19)%88,.86,2.4,j%2?w:l);
    }
  }
  return {writers,books,decks,art};
})();