'use strict';
// A single source for the new-file gallery, full previews and editable Office files.
window.ZagrosLibrary258=(()=>{
  const palettes=[
    ['Hav','#112d51','#1755b8','#74c8ed','#e6f4ff'],
    ['Lund','#103a35','#087060','#99dcaa','#e3f6ec'],
    ['Plommon','#351d4e','#704399','#f5aece','#f7edff'],
    ['Tegel','#501d26','#a32f27','#ffae72','#fff0e6'],
    ['Fjord','#152449','#3e46a9','#a4a8ff','#eeeeff'],
    ['Mossa','#293517','#536722','#dedc72','#f2f6d9']
  ];
  const writers=[
    ['Lektionsplan','Skola',0,'Demokrati i vardagen','[Klass]   /   [Datum]   /   50 minuter',
      'Hur kan vi påverka ett beslut i vår kommun? Efter lektionen kan du beskriva två vägar från en idé till ett beslut.',
      ['Tid','Arbetssätt','Uppgift'],
      [['05 min','Start','Skriv en sak du vill ändra i skolan.'],['10 min','Genomgång','Vem bestämmer i kommunen?'],['20 min','Pararbete','Välj ett förslag och skriv två argument.'],['10 min','Samtal','Jämför lösningarna i helklass.'],['05 min','Avslut','Svara enskilt på frågan nedan.']],
      'Innan du går','Vem skulle du kontakta för att få igenom ditt förslag? Motivera ditt val med ett exempel.','Till nästa lektion','[Uppföljning]'],
    ['Veckobrev','Skola',1,'Veckan i [Klass]','Vecka [Vecka]   /   [Skola]',
      'Den här veckan har vi arbetat med källkritik. Eleverna har jämfört nyheter och undersökt hur rubriker påverkar vår bild av en händelse.',
      ['Dag','På gång','Ta med'],
      [['Måndag','Besök på biblioteket','Lånekort'],['Onsdag','Idrott utomhus','Kläder efter väder'],['Fredag','Bokcirkel','Bok och anteckningar']],
      'Prata om hemma','Välj en nyhet tillsammans. Vad får ni veta redan i rubriken, och vad behöver ni läsa vidare för att förstå?',
      'Hör gärna av er','[Lärare]   ·   [Kontakt]'],
    ['Beslutsunderlag','Arbete',4,'Förslag till beslut','[Projekt]   /   [Datum]   /   [Ansvarig]',
      'Vi föreslår en avgränsad pilot under fyra veckor. Syftet är att korta väntetiderna och samla underlag för ett långsiktigt beslut.',
      ['Alternativ','Insats','Konsekvens'],
      [['A · Nuläge','0 timmar','Nuvarande väntetid kvarstår.'],['B · Pilot','24 timmar','Vi kan pröva arbetssättet i en grupp.'],['C · Införande','120 timmar','Alla grupper behöver utbildning.']],
      'Rekommendation','Välj alternativ B. Mät väntetiden före och efter försöket. Avbryt om det löpande arbetet påverkas negativt.',
      'Beslut och uppföljning','[Beslut]   ·   Ny avstämning [Uppföljningsdatum]'],
    ['Reseplan','Privat',3,'En helg i [Stad]','[Datum]   /   [Resesällskap]',
      'En lugn helg med tid för både upptäckter och pauser. Utgå från stationen och välj ett stopp i taget.',
      ['När','Plan','Praktiskt'],
      [['Fre 17.00','Ankomst','Hämta nycklar vid receptionen.'],['Lör 10.00','Stadsvandring','Samling vid torget.'],['Lör 14.00','Museum','Visa bokningsbekräftelsen.'],['Sön 12.00','Hemresa','Var på stationen 20 minuter innan.']],
      'Boende och bokningar','[Boende]   ·   [Adress]   ·   [Bokningsnummer]',
      'Packlista','Biljetter, legitimation, laddare, bekväma skor och regnjacka.'],
    ['Källgranskning','Skola',2,'Kan vi lita på källan?','[Namn]   /   [Klass]   /   [Datum]',
      'Välj ett påstående från en nyhetsartikel. Läs hela texten och jämför med en oberoende källa innan du drar din slutsats.',
      ['Perspektiv','Fråga','Dina belägg'],
      [['Avsändare','Vem står bakom texten?','[Avsändare]'],['Tid','När skrevs den?','[Publiceringsdatum]'],['Syfte','Vad vill skribenten?','[Syfte]'],['Beroende','Varifrån kommer uppgiften?','[Ursprung]']],
      'Min bedömning','Jag bedömer att [Påstående] är [Bedömning] eftersom [Motivering].',
      'Källförteckning','[Källa ett]   ·   [Källa två]'],
    ['Projektbrief','Arbete',5,'[Projektnamn]','Uppdrag   /   [Beställare]   /   [Datum]',
      'Vi ska göra det enklare för nya kollegor att komma i gång. Målet är att alla ska kunna genomföra sin första uppgift självständigt.',
      ['Etapp','Leverans','Ägare'],
      [['01 · Behov','Tre korta intervjuer','[Projektledare]'],['02 · Utkast','Digital introduktionsguide','[Redaktör]'],['03 · Test','Observationer och ändringslista','[Testledare]'],['04 · Start','Publicerad guide','[Redaktör]']],
      'Så mäter vi resultatet','Följ upp tidsåtgång och antal frågor under den första veckan. Jämför med föregående grupp.',
      'Nästa avstämning','[Datum för möte]   ·   [Projektledare] ansvarar för underlaget.']
  ];
  // Each model has its own input columns, calculated columns and totals.
  const books=[
    ['Evenemangsbudget','Arbete',1,['Kostnad','Antal','Pris','Budget','Kvar'],
      [['Lokal',1,4200,5000],['Lunch',38,125,4800],['Teknik',2,950,2000],['Material',38,45,1600],['Resor',4,320,1500],['Fika',38,35,1400]],
      ['D@-B@*C@'],['','','SUM','SUM'],'CDE','B5','E10','Mindre kostnad ger mer kvar. Negativa tal visar överskridanden.'],
    ['Sparmål','Privat',0,['Mål','Målbelopp','Sparat','Per månad','Återstår'],
      [['Buffert',20000,12000,1500],['Sommarresa',12000,7200,800],['Cykel',6500,3100,500],['Dator',14000,9600,700],['Kurs',3000,1200,300],['Möbler',7500,4300,450]],
      ['MAX(0,B@-C@)'],['SUM','SUM','SUM','SUM'],'BCDE','C4','E10','Ange målet och hur mycket du har sparat. Överskott räknas inte som skuld.'],
    ['Provöversikt','Skola',2,['Uppgift','Maxpoäng','Poäng','Saknas','Andel'],
      [['Begrepp',10,8],['Fakta',12,9],['Källor',8,6],['Jämförelse',6,4],['Resonemang',10,7],['Slutsats',4,3]],
      ['MAX(0,B@-C@)','IF(B@=0,0,C@/B@)'],['SUM','SUM','SUM','=IF(B10=0,0,C10/B10)'],'','C4','E10','Ange poäng för en elev. Total andel baseras på sammanlagda poäng.','E'],
    ['Tidrapport','Arbete',4,['Uppdrag','Timmar','Timpris','Arvode','Med moms'],
      [['Förstudie',3,680],['Planering',2.5,680],['Produktion',12,750],['Test',4,650],['Möte',1.5,680],['Leverans',2,750]],
      ['B@*C@','D@*1.25'],['SUM','','SUM','SUM'],'CDE','B4','E10','Fyll i timmar och timpris. Exemplet använder 25 % moms.'],
    ['Klassresa','Skola',3,['Aktivitet','Elever','Pris per elev','Bidrag','Att betala'],
      [['Buss',24,120,600],['Entré',24,85,200],['Lunch',24,90,400],['Workshop',24,55,0],['Mellanmål',24,25,0],['Försäkring',24,10,0]],
      ['MAX(0,B@*C@-D@)'],['','','SUM','SUM'],'CDE','B4','E10','Ange deltagare, pris och bidrag per aktivitet. Kvar att betala summeras nedan.'],
    ['Lagerlista','Arbete',5,['Produkt','I lager','Miniminivå','Beställ','Efter inköp'],
      [['Block',35,50],['Pennor',110,100],['Mappar',16,40],['Tejp',8,12],['Kuvert',20,50],['Etiketter',75,60]],
      ['MAX(0,C@-B@)','B@+D@'],['SUM','SUM','SUM','SUM'],'','B4','D10','Fyll i saldo och miniminivå. Beställ visar hur mycket som saknas.']
  ];
  const decks=[
    ['Källkritik','Skola',4,'Vem kan du lita på?','Tre frågor innan du delar en nyhet',
      ['En bild, två historier','En översvämmad gata visas i ditt flöde. Någon skriver att det hände i går. Hur tar du reda på när bilden togs?'],
      ['Granska tillsammans','Avsändare','Vem tjänar på att du delar bilden?','Tid','Finns bilden i äldre artiklar?','Plats','Vilka detaljer avslöjar var vi är?'],
      ['Dela eller avstå?','Motivera ditt val med två konkreta belägg.']],
    ['Projektstart','Arbete',3,'Från idé till pilot','En gemensam plan för de första 30 dagarna',
      ['Utmaningen','I dag behöver kunderna leta på tre ställen för att få svar. Vi vill samla allt de behöver i en enda vy.'],
      ['Vår första månad','Vecka 1','Intervjua fem kunder.','Vecka 2','Skissa och bygg en prototyp.','Vecka 3–4','Testa, mät och fatta beslut.'],
      ['Vad behöver vi nu?','Utse en ansvarig och boka det första kundsamtalet.']],
    ['Naturguide','Skola',1,'Livet i skogen','En vandring genom tre livsmiljöer',
      ['Se det lilla','Lyft försiktigt på en gren som ligger på marken. Vilka levande organismer hittar du där? Lägg tillbaka grenen.'],
      ['Tre platser att utforska','Marken','Leta efter nedbrytare i löven.','Stammen','Jämför mossor och lavar.','Kronan','Lyssna efter fåglar och vind.'],
      ['Rita ett samband','Visa hur två organismer i skogen är beroende av varandra.']],
    ['Återblick','Privat',2,'Året vi minns','Platser, möten och nya traditioner',
      ['En oväntad början','Det började med ett spontant stopp längs vägen. Den lilla badplatsen blev vår nya favorit.'],
      ['Våra höjdpunkter','Våren','Första turen vid sjön.','Sommaren','Långa kvällar i skärgården.','Hösten','Vänner runt ett stort bord.'],
      ['Nästa kapitel','Vilken tradition vill vi ta med oss in i nästa år?']],
    ['Resultatrapport','Arbete',0,'Kvartalet i siffror','Utfall, lärdomar och nästa beslut',
      ['Kortare väntetid','Medianen sjönk från fem till tre dagar. Vi ändrade bemanningen på måndagar och följde upp varje vecka.'],
      ['Tre nyckeltal','3 dagar','Median för första svar.','92 procent','Andel nöjda kunder.','14 ärenden','Kvar vid kvartalets slut.'],
      ['Vårt nästa mål','Pröva den nya bemanningen på fredagar och följ upp om fyra veckor.']],
    ['Workshop','Arbete',5,'Idéer i rörelse','Ett arbetsmöte på 30 minuter',
      ['Dagens fråga','Hur kan vi få fler att komma till tals under våra gemensamma möten? Utgå från det senaste mötet.'],
      ['Så arbetar vi','5 minuter','Skriv tre idéer på egen hand.','10 minuter','Välj en idé tillsammans i par.','15 minuter','Rösta fram ett första försök.'],
      ['Testa redan i dag','Vem leder försöket och när utvärderar vi resultatet?']]
  ];
  writers.push(...ZagrosThemes259.writers,...ZagrosThemes2510.writers);
  books.push(...ZagrosThemes259.books,...ZagrosThemes2510.books);
  decks.push(...ZagrosThemes259.decks,...ZagrosThemes2510.decks);
  const catalog=[writers,books,decks].flatMap((set,j)=>set.map((data,i)=>{
    const [name,category,palette]=data,kind=['word','xlsx','pptx'][j];
    return {name,category,palette,kind,id:kind+i,i,data};
  }));
  function paper(t,p){
    const [name,,,title,meta,intro,columns,lines,h1,a,h2,b]=t.data;
    const [,ink,brand,,wash]=palettes[p];
    // These are static strings. User-entered values are written only to text nodes.
    const row=(cells,i)=>'<tr>'+cells.map(c=>'<td style="background-color:'+(i<0?brand:i%2?'#ffffff':wash)+
      ';padding:8px;border:1px solid #ffffff"><span style="color:'+(i<0?'#ffffff':ink)+'">'+(i<0?'<strong>'+c+'</strong>':c)+'</span></td>').join('')+'</tr>';
    const heading=h=>'<h2 style="margin:18px 0 5px"><span style="font-size:16pt;color:'+brand+'">'+h+'</span></h2>';
    const band=t.i>=9?
      '<table style="width:100%;border-collapse:collapse"><tbody><tr><td style="width:7%;background-color:'+brand+'">&nbsp;</td><td style="width:65%;padding:12px;background-color:'+wash+'"><strong style="color:'+ink+'">'+name.toUpperCase()+'</strong></td><td style="background-color:'+ink+';padding:12px"><strong style="color:white">'+t.category.toUpperCase()+'</strong></td></tr></tbody></table>':
      t.i<6?'<p style="border-top:5px solid '+brand+';padding-top:10px"><strong style="color:'+brand+'">'+name.toUpperCase()+'</strong></p>':
      '<table style="width:100%;border-collapse:collapse"><tbody><tr><td style="padding:13px;background-color:'+ink+';width:72%"><span style="color:#ffffff"><strong>'+name.toUpperCase()+'</strong></span></td><td style="background-color:'+brand+'">&nbsp;</td><td style="background-color:'+palettes[p][3]+'">&nbsp;</td></tr></tbody></table>';
    return band+
      '<h1 style="margin:10px 0 4px"><span style="color:'+ink+';font-size:28pt">'+title+'</span></h1>'+
      '<p><strong style="color:'+brand+'">'+meta+'</strong></p><p>'+intro+'</p>'+
      '<table style="width:100%;border-collapse:collapse"><tbody>'+row(columns,-1)+lines.map(row).join('')+'</tbody></table>'+
      heading(h1)+'<p>'+a+'</p>'+heading(h2)+'<p>'+b+'</p>';
  }
  function sheet(t,p,sh={cells:{}}){
    const [name,,,labels,lines,formulas,summary,money,key,out,note,percent]=t.data;
    const [,ink,brand,,wash]=palettes[p],C=SheetCalc;
    const totals=['Totalt',...summary.map((f,i)=>f==='SUM'?'=SUM('+C.colName(i+2)+'4:'+C.colName(i+2)+'9)':f)];
    const data=[[name],[note],labels,...lines.map((r,i)=>[...r,...formulas.map(f=>'='+f.replaceAll('@',i+4))]),totals];
    const heights={1:39,2:30,3:28,10:31},widths={1:23,2:16,3:16,4:16,5:17};
    data.forEach((row,i)=>{
      const r=i+1;if(!heights[r])heights[r]=26;
      row.forEach((v,j)=>{
        const col=C.colName(j+1),cell=C.input(String(v));
        const fmt=r===1?{size:18,bold:true,fill:ink,color:'#ffffff'}:r===2?{fill:wash,color:ink,size:10}:
          r===3?{bold:true,fill:brand,color:'#ffffff'}:
          {bold:r===10||j===4,color:r===10?'#ffffff':cell.formula?brand:ink,fill:r===10?ink:j===4?wash:r%2?'#f5f7fa':'#ffffff'};
        if(r>=4&&money.includes(col))fmt.code=SheetFeatures.numberCode('currency',2);
        if(r>=4&&col===percent)fmt.num=10;
        sh.cells[col+r]={...cell,fmt};
      });
    });
    Object.assign(sh,{merges:['A1:E1','A2:E2'],featureEdit:{merges:true},columnSizes:widths,rowSizes:heights,
      geometryChanges:[{axis:'col',values:widths},{axis:'row',values:heights}]});
    return sh;
  }
  const wide={cx:12192000,cy:6858000};
  function slide(t,p,i,dimensions=wide){
    const [name,,,title,tag,story,steps,end]=t.data,[,ink,brand,light,wash]=palettes[p];
    const scale=Math.min(dimensions.cx/wide.cx,dimensions.cy/wide.cy),objects=[];
    const put=(text,x,y,w,h,size,color,bold=false,fill='',geom='rect')=>{
      const o=PapyraDeck.box(objects.length+2,text,x,y,w,h,Math.max(6,Math.round(size*scale)));
      objects.push({...o,font:'Arial',color,bold,fill,geom,name:text?text.slice(0,40):'Dekor '+o.id});
    };
    const rect=(x,y,w,h,c,g)=>put('',x,y,w,h,8,c,false,c,g);
    const disc=(x,y,r,c)=>rect(x-r,y-r*16/9,r*2,r*32/9,c,'ellipse');
    const art=()=>{
      rect(60,0,40,100,brand);
      if(t.i>=9)return ZagrosThemes2510.art(t.i,rect,disc,ink,brand,light,wash);
      if(t.i>=6)return ZagrosThemes259.art(t.i,rect,disc,ink,brand,light,wash);
      switch(t.i){
        case 0:
          for(let k=0;k<5;k++)disc(80,50,18-k*3.4,[light,brand,ink,light,wash][k]);
          rect(60,49.8,20,.6,wash);rect(79.8,17,.4,33,wash);disc(80,50,1.9,ink);break;
        case 1:
          disc(81,31,13,light);
          for(let j=0;j<4;j++)rect(60+j*10,74-15*j,10,26+15*j,[wash,light,ink,wash][j]);
          break;
        case 2:
          disc(85,29,10,light);
          for(const [x,y,w,c] of [[60,32,28,ink],[74,41,26,light],[64,48,29,wash]])rect(x,y,w,100-y,c,'triangle');
          break;
        case 3:
          disc(80,49,16,light);rect(60,50,40,50,ink);
          for(let j=0;j<7;j++)rect(65+j*1.6,52+j*5,30-j*3.2,3.8-j*.45,light);
          break;
        case 4:
          for(let j=0;j<4;j++){
            rect(65+j*8,67-j*13,6,14+j*13,[ink,light,wash,light][j]);
            disc(68+j*8,67-j*13,3,[ink,light,wash,light][j]);
          }
          rect(63,83,34,.5,wash);break;
        case 5:
          for(let j=0;j<9;j++){
            const x=68+(j%3)*12,y=27+Math.floor(j/3)*22;
            disc(x,y,5.9,[light,wash,ink,wash,ink,light,ink,light,wash][j]);
            if(j%2===0)disc(x,y,2.4,brand);
          }
      }
    };
    const dark=i===0||i===3,fg=dark?'#ffffff':ink;
    const [heading,copy]=[[title,tag],story,steps,end][i];
    put(heading,6,i===2?17:i===1?26:30,i===2?89:i===1?72:51,i===2?17:32,i===2?36:i===1?38:44,fg,true);
    put(name.toUpperCase()+'     /     0'+(i+1),6,7,48,8,14,dark?light:brand,true);
    if(i===0||i===3){
      put(copy,6,65,49,28,21,wash);art();
    }else if(i===1){
      rect(6.5,23,11,1,brand);put(copy,6,52,70,42,25,ink);
      rect(81,0,19,100,brand);disc(86,50,8,light);disc(86,50,4,ink);
    }else{
      for(let j=0;j<3;j++){
        const x=6+j*30;
        rect(x,37,28,52,wash);rect(x,37,28,1.4,brand);
        put('0'+(j+1),x+1.6,41,23,10,17,brand,true);
        put(steps[1+j*2],x+1.6,52,25,11,21,ink,true);
        put(steps[2+j*2],x+1.6,65,25,24,17,ink);
      }
    }
    const notes=t.data[8]?.[i]||['Läs rubriken och be om en första tanke. '+tag,story[1]+' Ge gruppen tid att fundera.',
      steps.slice(1).join(' · '),end[1]+' Samla ett svar från varje grupp.'][i];
    return {bg:dark?ink:i===1?wash:'#ffffff',bgChanged:true,objects,notes,notesChanged:true,unsupported:0};
  }
  function pages(t,p,deck,base,indices,replace=false){
    return indices.map((i,k)=>({...((replace&&!k)?base:{path:'ppt/slides/papyra-'+uid()+'.xml',layout:base.layout}),...slide(t,p,i,deck)}));
  }
  async function create(t,p,name){
    const d=makeDoc(name);
    if(t.kind==='word')d.html=paper(t,p);
    else{
      await PapyraSuite.importInto(d,await OfficePackage.blank(t.kind),t.kind);
      const model=d.layout.suite;
      if(t.kind==='xlsx')sheet(t,p,model.sheets[0]);
      else model.slides=pages(t,p,model,model.slides[0],[0,1,2,3],true);
    }
    dialog.close();await addDoc(d);
  }
  return {catalog,palettes,paper,sheet,slide,wide,pages,create};
})();
