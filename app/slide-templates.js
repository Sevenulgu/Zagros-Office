'use strict';
const SlideTemplates = (() => {
  const palette = (label,bg,ink,accent,surface,heading='Aptos') => ({label,bg,ink,accent,surface,heading});
  const themes = {
    glod:palette('Kvällsglöd','#6f292e','#fff7ef','#ffb494','#a34546','Arial'),
    plommon:palette('Plommon','#34243e','#ffffff','#f1d6af','#4a3456'),
    skog:palette('Skog','#173f37','#ffffff','#b6eacf','#215547'),
    papper:palette('Ljust papper','#faf7f2','#372c3c','#635470','#eae3eb'),
    atlas:palette('Atlasblå','#eff5ff','#142947','#174d84','#d7e7fa','Georgia'),
    press:palette('Trycksvärta','#faf7ed','#1c251e','#80391d','#eee4cc','Georgia'),
    forum:palette('Koppar','#482a22','#fff7ec','#ffd0a5','#634035','Georgia'),
    arkiv:palette('Pergament','#f5eddb','#3f2e1e','#67491d','#e7d7b6','Georgia'),
    iris:palette('Iris','#edeafa','#281e49','#4d3678','#dcd6f0','Georgia'),
    verkstad:palette('Signalgrön','#172e2c','#f5fcf5','#b7ed82','#284641'),
    rutnat:palette('Kobolt','#17377a','#ffffff','#cbe8ff','#25488c'),
    biograf:palette('Biograf','#211d2c','#fff8f1','#ffd59e','#3c3448','Georgia'),
    kust:palette('Havsglas','#dff4ef','#12393a','#175b56','#c2e3dd'),
    scen:palette('Hallon','#fbecef','#4a172b','#862e53','#f3d6df'),
    natt:palette('Midnattsblå','#13263e','#f3f7ff','#a2d8ff','#233c56','Verdana'),
    sol:palette('Solros','#fff3c7','#342915','#724800','#f4de8d','Georgia'),
    lavendel:palette('Lavendel','#f4eafa','#33203b','#673775','#e4d1ef','Trebuchet MS'),
    tegel:palette('Tegel','#843c30','#ffffff','#ffe2b5','#6b3029','Georgia'),
    mint:palette('Mint','#e6f6dc','#203625','#305c37','#cce6c2','Verdana'),
    grafit:palette('Grafit','#252b30','#f4f6f7','#9de7dc','#384049','Verdana'),
    parla:palette('Pärlemor','#fcf6f3','#402d3c','#764967','#eddee5','Georgia'),
    tall:palette('Tall','#24452f','#f3f8e9','#efd990','#34553c','Georgia'),
    korall:palette('Korall','#ffe8dd','#4a292b','#873b3a','#f8cfbb','Trebuchet MS'),
    is:palette('Isblå','#e6f3fa','#19354a','#205975','#c9e1ee','Verdana')
  };
  // Each template contains a cover, classroom activity, follow-up and closing prompt.
  const catalog = {
    projektvy:{name:'Projektöversikt',theme:'glod',cover:'projection',label:'Projektöversikt',title:'FRÅN IDÉ TILL RESULTAT',intro:'En gemensam riktning för projektets nästa steg.',
      pages:[
        ['pair','Mål och syfte','Mål','Vad ska vi åstadkomma tillsammans?','Syfte','Vilket behov möter projektet?'],
        ['steps','Så går vi vidare','Bestäm den första milstolpen.','Fördela arbetet i gruppen.','Följ upp resultatet.'],
        ['focus','Nästa beslut','Vad behöver vi besluta i dag?','Skriv beslutet och vem som följer upp.']]},

    begrepp:{name:'Begreppsverkstad',theme:'atlas',cover:'split',label:'Samhällskunskap',title:'Vad är makt?',intro:'Undersök ett begrepp med exempel från vardagen.',
      pages:[
        ['pair','Två sorters makt','Formell makt','Vem får fatta beslut enligt reglerna?','Informell makt','Vem påverkar vad andra tycker eller gör?'],
        ['steps','Pröva ett exempel','Välj en situation från skolan.','Beskriv vem som kan påverka.','Förklara vilken sorts makt du ser.'],
        ['focus','Förklara med egna ord','Hur kan någon ha makt utan att vara chef?','Ge ett eget exempel.']]},
    kallor:{name:'Källkritisk granskning',theme:'press',cover:'editorial',label:'Medier',title:'Vem står bakom?',intro:'Undersök ett påstående innan du delar det.',
      pages:[
        ['steps','Följ ett påstående','Välj ett inlägg och skriv av påståendet.','Följ länken till ursprungskällan.','Leta efter en oberoende källa.'],
        ['pair','Jämför två källor','Källa A','Vem är avsändaren och vad vill den visa?','Källa B','Vilka belägg finns här? Vad skiljer sig?'],
        ['focus','Din bedömning','Hur säkert är påståendet?','Visa vilket belägg som väger tyngst.']]},
    debatt:{name:'Debatt',theme:'forum',cover:'center',label:'Argumentation',title:'Ska mobilen få vara med?',intro:'Bygg ett argument och lyssna på invändningarna.',
      pages:[
        ['pair','Två ståndpunkter','För','När kan mobilen hjälpa lärandet?','Emot','När kan den störa arbetsron?'],
        ['steps','Bygg ditt inlägg','Säg vad du tycker.','Stöd din åsikt med ett exempel.','Bemöt en invändning sakligt.'],
        ['focus','Efter debatten','Vilket argument fick dig att tänka ett varv till?','Förklara vad som gjorde argumentet övertygande.']]},
    tidslinje:{name:'Historisk tidslinje',theme:'arkiv',cover:'inset',label:'Historia',title:'Spåra en förändring',intro:'Följ en händelse genom tid, beslut och följder.',
      pages:[
        ['steps','Före, under och efter','Före: beskriv utgångsläget.','Under: välj en avgörande händelse.','Efter: visa vad som förändrades.'],
        ['pair','Varför hände det?','Långsiktig orsak','Vad byggdes upp under en längre tid?','Utlösande händelse','Vad satte förändringen i rörelse?'],
        ['focus','Välj en vändpunkt','Vilken händelse gjorde störst skillnad?','Motivera med två detaljer från tidslinjen.']]},
    etik:{name:'Etiskt dilemma',theme:'iris',cover:'band',label:'Religion och etik',title:'Ska du säga något?',intro:'En vän tar åt sig äran för någon annans arbete.',
      pages:[
        ['pair','Två möjliga val','Säg till direkt','Vem kan bli hjälpt? Vem riskerar att bli sårad?','Prata enskilt','Vad kan förändras om du väntar?'],
        ['steps','Pröva olika perspektiv','Vilken regel tycker du bör gälla?','Vilka följder kan ditt val få?','Vad skulle en omtänksam vän göra?'],
        ['focus','Ta ställning','Vad skulle du göra, och varför?','Använd ett etiskt perspektiv i din motivering.']]},
    instruktion:{name:'Yrkesinstruktion',theme:'verkstad',cover:'manual',label:'Praktiskt arbete',title:'Visa hur arbetet går till',intro:'Gör en instruktion som en ny kollega kan följa.',
      pages:[
        ['pair','Förbered arbetet','Utrustning','Vilka verktyg och material behövs?','Kontroll','Vad behöver vara klart innan du börjar?'],
        ['steps','Arbetsgång','Visa det första momentet.','Förklara nästa steg med egna ord.','Visa hur resultatet kontrolleras.'],
        ['focus','Låt en kollega prova','Vilket steg behöver du förtydliga?','Justera instruktionen efter återkopplingen.']]},
    data:{name:'Resultat och statistik',theme:'rutnat',cover:'chart',label:'Undersökning',title:'Vad visar svaren?',intro:'Redovisa en undersökning och tolka resultatet.',
      pages:[
        ['pair','Fråga och underlag','Frågeställning','Vad ville ni ta reda på?','Urval','Vilka svarade och hur många deltog?'],
        ['steps','Berätta med siffror','Välj ett resultat som besvarar frågan.','Jämför med ett annat svar.','Beskriv skillnaden med antal eller andel.'],
        ['focus','Dra en slutsats','Vad kan vi säga utifrån just de här svaren?','Nämn något som underlaget lämnar öppet.']]},
    film:{name:'Filmsamtal',theme:'biograf',cover:'cinema',label:'Film och samtal',title:'Vad vill filmen säga?',intro:'Titta efter ett ögonblick som bär filmens budskap.',
      pages:[
        ['focus','Före filmen','Vad tror du att titeln syftar på?','Skriv en mening och spara den till efteråt.'],
        ['pair','Efter filmen','En scen','Vad hände och vilka var med?','Din tolkning','Vad berättar scenen om filmens budskap?'],
        ['steps','Samtala i par','Läs era första tankar.','Jämför scenerna ni valde.','Formulera ett gemensamt budskap.']]},
    falt:{name:'Fältstudie',theme:'kust',cover:'field',label:'Observation',title:'Undersök en plats',intro:'Samla observationer och skilj dem från egna tolkningar.',
      pages:[
        ['steps','Planera besöket','Välj plats och fråga.','Bestäm vad som ska observeras.','Välj hur ni antecknar det ni ser.'],
        ['pair','Sortera anteckningarna','Observation','Vad kunde ni se, höra eller räkna?','Tolkning','Hur skulle ni förklara det ni märkte?'],
        ['focus','Återvänd till frågan','Vad lärde ni er om platsen?','Stöd svaret med en konkret observation.']]},
    pitch:{name:'Projektpitch',theme:'scen',cover:'poster',label:'Projektarbete',title:'Presentera din idé',intro:'Visa vilket problem du vill lösa och för vem.',
      pages:[
        ['pair','Problem och lösning','Behovet','Vem upplever problemet? Ge ett exempel.','Din idé','Hur gör din lösning vardagen enklare?'],
        ['steps','Testa idén','Bygg en enkel prototyp.','Låt en person prova den.','Ändra något utifrån responsen.'],
        ['focus','Nästa steg','Vilket beslut vill du få från publiken?','Avsluta med en tydlig fråga.']]},
    ai:{name:'AI och källkontroll',theme:'natt',cover:'split',label:'Artificiell intelligens',title:'Kan vi lita på svaret?',intro:'Jämför ett AI-svar med ett underlag som du själv kan läsa.',
      pages:[
        ['tre','Tre saker att kontrollera','Går uppgiften att kontrollera?','Finns källan?','Stöder källan påståendet?'],
        ['pair','Läs sida vid sida','AI-svaret','Stryk under ett påstående som du vill granska.','Källan','Leta efter meningen som stöder eller motsäger det.'],
        ['focus','Din slutsats','Vad skulle du ändra i svaret?','Visa hur källan hjälpte dig.']]},
    epa:{name:'Tänk, para, dela',theme:'sol',cover:'center',label:'EPA',title:'Vem får höras?',intro:'Fundera på hur fler röster kan få plats i klassrummet.',
      pages:[
        ['agenda','Tre sätt att tänka','1','Enskilt: skriv en idé.','2','Par: jämför era tankar.','3','Alla: lyft ett förslag tillsammans.'],
        ['pair','Jämför i paret','Vi är överens om …','Ge ett exempel från ett samtal.','Vi tänker olika om …','Vilken erfarenhet ligger bakom era svar?'],
        ['focus','Välj ett förslag','Vad kan klassen pröva redan nästa lektion?','Gör förslaget så konkret att det går att testa.']]},
    liv:{name:'Livsfrågor',theme:'lavendel',cover:'inset',label:'Religion',title:'Vad är ett gott liv?',intro:'Lyssna på en tanke och formulera din egen.',
      pages:[
        ['citat','Ett påstående att pröva','”Ett gott liv är ett liv med tid för andra.”','Diskussionspåstående'],
        ['pair','Två perspektiv','En person kan hålla med','Vilket exempel kan den personen ge?','En person kan invända','Vad mer kan vara viktigt i livet?'],
        ['focus','Formulera ditt svar','Vilken tanke vill du ta med dig?','Du får använda ett påhittat exempel.']]},
    nyhet:{name:'Nyhetsanalys',theme:'tegel',cover:'editorial',label:'Nyheter',title:'Vad hände sedan?',intro:'Följ en nyhet från händelse till möjliga konsekvenser.',
      pages:[
        ['orsak','Följ händelsen','Bakgrund','Vad ledde fram till nyheten?','→','Möjlig följd','Vilka kan påverkas?'],
        ['pair','Säkert eller osäkert?','Bekräftat','Vad kan du belägga med källan?','Öppen fråga','Vilken uppgift behöver du undersöka vidare?'],
        ['focus','Förklara för en klasskamrat','Varför spelar den här nyheten roll?','Nämn nyhetskällan och när den publicerades.']]},
    respons:{name:'Kamratrespons',theme:'mint',cover:'field',label:'Återkoppling',title:'Hjälp texten vidare',intro:'Läs en kort text och ge respons som går att använda.',
      pages:[
        ['fokus','Visa vad som fungerar','En styrka','Textställe','Peka ut en mening.','Effekt','Hur hjälper den läsaren?'],
        ['steps','Ge ett utvecklingsförslag','Välj ett ställe där du stannade upp.','Ställ en fråga till skribenten.','Föreslå en konkret ändring.'],
        ['focus','Till skribenten','Vilken ändring vill du pröva först?','Läs den nya meningen högt.']]},
    val:{name:'Klassundersökning',theme:'grafit',cover:'chart',label:'Samhällskunskap',title:'Så tycker gruppen',intro:'Tolkningsövning med ett påhittat enkätresultat.',
      pages:[
        ['tal','Ett räkneexempel','75 %','15 av 20 svarande','Så många i exemplet vill börja skoldagen senare.'],
        ['pair','Vad kan vi säga?','I gruppen','Beskriv hur svaren fördelades.','Utanför gruppen','Vad behöver vi veta om vilka som svarade?'],
        ['focus','Ställ en följdfråga','Vilken fråga skulle hjälpa oss att förstå svaren?','Förklara varför du vill ställa den.']]},
    text:{name:'Närläsning',theme:'parla',cover:'cinema',label:'Svenska',title:'Läs mellan raderna',intro:'Undersök hur några få ord kan ändra en tolkning.',
      pages:[
        ['fraga','Leta efter en ledtråd','Vad får oss att tro att personen tvekar?','Skriv en mening ur texten som stöd.'],
        ['pair','Två läsningar','Min tolkning','Beskriv hur du uppfattar personen.','En annan tolkning','Vilka ord kan få en läsare att tänka annorlunda?'],
        ['focus','Läs igen','Vilket ord fick störst betydelse?','Byt ut det och jämför meningarna.']]},
    praktik:{name:'APL-reflektion',theme:'tall',cover:'manual',label:'Arbetsplatsförlagt lärande',title:'En dag på praktiken',intro:'Följ ett arbetsmoment från förberedelse till återkoppling.',
      pages:[
        ['tid','Mitt arbetsmoment','Före','Vad förberedde jag?','Under','Vad gjorde jag?','Efter','Hur gick det?'],
        ['pair','Lärdomar från arbetet','Det fungerade','Vilket arbetssätt hjälpte dig?','Nästa försök','Vad vill du fråga handledaren om?'],
        ['focus','Ett mål till nästa gång','Vilket moment vill du öva mer på?','Beskriv hur du märker att det går bättre.']]},
    samarbete:{name:'Gruppöverenskommelse',theme:'korall',cover:'band',label:'Samarbete',title:'Hur jobbar vi ihop?',intro:'Bestäm hur gruppen ska fördela arbetet och följa upp det.',
      pages:[
        ['fyra','Fyra saker att enas om','Vårt mål','Våra roller','Vår tidsplan','Så ber vi om hjälp'],
        ['steps','När något kör fast','Beskriv vad som är svårt.','Lyssna på ett förslag från var och en.','Välj en sak att pröva.'],
        ['focus','Följ upp','Hur vet vi att alla har kunnat bidra?','Bestäm när ni ska stämma av.']]},
    aterblick:{name:'Lektionsåterblick',theme:'is',cover:'poster',label:'Repetition',title:'Vad minns du?',intro:'Plocka fram det du lärt dig och använd det i ett nytt exempel.',
      pages:[
        ['steps','Testa minnet','Skriv tre ord från lektionen.','Förklara ett ord för en kamrat.','Kontrollera förklaringen i dina anteckningar.'],
        ['pair','Koppla ihop','Tidigare kunskap','Vad kände du redan till?','Ny kunskap','Vilken koppling ser du nu?'],
        ['avslut','Vilken fråga tar du med dig?','Skriv vad du vill förstå bättre nästa gång.']]}
  };
  const names=SlideLayouts.roles;
  function apply(slide,key){
    const t=themes[key];
    const first=slide.objects.find(o=>o.kind==='text'&&o.text);
    const objects=slide.objects.map(o=>{
      if(o.kind!=='text')return o;
      const panel=o.name===names.panel,line=o.name===names.line;
      if(!o.text&&!line)return o;
      const title=o.name===names.title||o===first;
      const values={color:title||panel?t.ink:t.accent};
      if(line||panel)values.fill=line?t.accent:t.surface;
      else if(o.fill)delete values.color; // Preserve contrast in author-designed filled shapes.
      if(o.text)values.font=title?t.heading:'Aptos';
      const flags=Object.fromEntries(Object.keys(values).map(k=>[k,true]));
      return {...o,...values,change:{...o.change,...flags}};
    });
    return {...slide,bg:t.bg,bgChanged:true,theme:key,objects};
  }
  function build(template,page){
    const objects=[];
    function box(role,text,x,y,w,h,size,align='l') {
      const o=PapyraDeck.box(objects.length+2,text,x,y,w,h,size);
      Object.assign(o,{name:names[role],bold:role==='title'||role==='label',align});
      objects.push(o);
    }
    if(!page){
      const {title,intro,label,cover}=template;
      switch(cover){
        case 'manual':
          box('title',title,7,26,65,48,46);box('body',intro,7,72,86,20,26);
          box('label',label,7,8,72,10,18);
          for(let i=0;i<3;i++)box('line','',80+i*4,13,2.4,16+i*7,1);
          break;
        case 'projection': {
          function graphic(name,x,y,w,h,fill){
            const o=PapyraDeck.box(objects.length+2,'',x,y,w,h,1);
            Object.assign(o,{name,fill});objects.push(o);
          }
          graphic('Korallfält',81,0,19,100,'#c45243');
          graphic('Ljus kant',96,0,4,100,'#e17154');
          graphic('Projektionsduk',54,25,38,49,'#302c39');
          graphic('Bildyta',56,29,34,39,'#9b4845');
          graphic('Projektorstativ',72,74,2.5,7,'#302c39');
          graphic('Fot',66,80,14,1.7,'#302c39');
          graphic('Diagramlinje',59,62,27,0.8,'#f6b19a');
          for(const [i,h] of [8,13,18,25].entries())graphic('Diagramstapel '+(i+1),60+i*6.6,62-h,4.4,h,['#ed947b','#f8b194','#ffc5a0','#ffe0b9'][i]);
          box('title',title,6,27,47,37,48);box('body',intro,6,67,45,20,24);
          box('label',label,6,10,45,10,16);
          break;
        }
        case 'chart':
          box('title',title,7,29,60,34,49);box('body',intro,7,66,58,23,25);
          box('label',label,7,10,75,10,18);
          for(let i=0;i<3;i++)box('line','',72+i*6,64-i*14,3.8,13+i*14,1);
          break;
        case 'cinema':
          box('title',title,9,36,82,26,46,'ctr');box('body',intro,13,65,74,19,24,'ctr');
          box('label',label,11,18,78,11,17,'ctr');
          box('line','',6,9,88,1.1,1);box('line','',6,89,88,1.1,1);break;
        case 'field':
          box('title',title,8,26,85,35,51);box('panel',intro,8,64,75,23,25);
          box('label',label,8,10,73,10,17);
          box('line','',86,10,6,1,1);box('line','',91.3,10,.7,11,1);break;
        case 'poster':
          box('title',title,9,24,70,41,56);box('body',intro,10,72,76,21,26);
          box('label',label,9,9,79,10,17);
          box('line','',86,25,5,9,1);objects.at(-1).geom='ellipse';break;
        case 'split':
          box('title',title,7,29,48,53,51);box('panel',intro,59,29,34,49,25);
          box('label',label,7,13,85,10,18);break;
        case 'center':
          box('title',title,9,31,82,31,49,'ctr');box('body',intro,15,64,70,20,25,'ctr');
          box('label',label,14,14,72,10,17,'ctr');break;
        case 'band':
          box('title',title,7,18,87,36,51);box('panel',intro,7,62,85,25,26);
          box('label',label,7,7,85,9,16);break;
        case 'inset':
          box('title',title,13,29,77,34,49);box('body',intro,13,67,72,21,25);
          box('line','',6,13,1,73,1);box('label',label,13,12,75,11,18);break;
        default:
          box('title',title,7,27,86,31,51);box('body',intro,8,65,79,22,26);
          box('line','',8,57,80,.7,1);box('label',label,7,10,80,10,18);
      }
    }else{
      const [kind,title,...text]=page;
      if(SlideLayouts.layouts[kind])return apply({objects:SlideLayouts.objects(kind,[title,...text]),notes:'',unsupported:0},template.theme);
      box('title',title,7,8,87,19,36);
      if(kind==='pair'){
        for(let i=0;i<2;i++){const x=7+i*45;box('label',text[i*2],x,32,40,15,24);box('panel',text[i*2+1],x,50,40,36,24)}
      }else if(kind==='steps'){
        text.forEach((line,i)=>{const y=30+i*20;box('label',String(i+1),7,y,7,15,25);box('body',line,16,y,77,17,24)});
      }else{
        box('panel',text[0],8,33,84,33,32);box('body',text[1],8,72,82,19,23);
      }
    }
    return apply({objects,notes:'',unsupported:0},template.theme);
  }
  return {themes,catalog,apply,build};
})();
