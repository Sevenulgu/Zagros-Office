'use strict';
const OfficeFields19=(function fields19(defs){
  const entries=[];let category='';
  for(const line of defs.split('\n')){
    if(!line.includes('|')){category=line;continue;}
    const [label,cols,expression,example]=line.split('|');
    entries.push({category,label,fields:cols.split(';'),expression,sample:[example.split(';')]});
  }
  function formula(e,row,col){return e.expression.replace(/\b[A-D]\b/g,m=>SheetCalc.address(row,col+m.charCodeAt(0)-65));}
  function calculate(e,h,rows){
    const sheet={name:'Underlag',cells:{}},n=e.fields.length;
    const data=rows.map((r,i)=>r.map((v,j)=>{
      const s=String(v).trim().replace(',','.');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(+s))throw Error('Rad '+(i+2)+', '+h[j]+': ange ett tal.');
      sheet.cells[SheetCalc.address(i+1,j+1)]={value:+s};return +s;
    }));
    data.forEach((_,i)=>{sheet.cells[SheetCalc.address(i+1,n+1)]={formula:formula(e,i+1,1)};});
    const calc=SheetCalc.engine({sheets:[sheet]});
    return [[...h,e.label],...data.map((r,i)=>{const v=calc(sheet,SheetCalc.address(i+1,n+1));if(v.error||!Number.isFinite(v.value))throw Error('Rad '+(i+2)+': kontrollera inmatningen ('+(v.error||'ogiltigt resultat')+').');return [...r,v.value];})];
  }
  return {entries,formula,calculate};
})(`Pris och försäljning
Radbelopp efter rabatt|Antal;Styckpris;Rabatt (%)|A*B*(1-C/100)|5;200;10
Bruttomarginal mot försäljningspris|Pris;Inköp|100*(A-B)/A|125;80
Påslag mot inköpspris|Pris;Inköp|100*(A-B)/B|125;80
Säljpris för önskad marginal|Inköp;Marginal (%)|A/(1-B/100)|80;20
Provision över brytpunkt|Försäljning;Brytpunkt;Provision (%)|MAX(0,A-B)*C/100|35000;20000;5
Nollpunktsvolym i hela enheter|Fast kostnad;Pris;Rörlig kostnad|ROUNDUP(A/(B-C),0)|1200;80;30
Mängdpris efter brytpunkt|Antal;Brytpunkt;Grundpris;Mängdpris|MIN(A,B)*C+MAX(0,A-B)*D|28;20;50;40
Effektiv rabatt i två steg|Första rabatt (%);Andra rabatt (%)|100*(1-(1-A/100)*(1-B/100))|20;10
Genomsnittligt ordervärde|Omsättning;Antal köp|A/B|12500;50
Antal enheter efter returer|Sålda enheter;Returandel (%)|A*(1-B/100)|150;4
Budget och uppföljning
Helårsprognos från delår|Utfall;Antal månader|12*A/B|30000;4
Månader med befintlig kassa|Kassa;Månadsutgifter;Månadsintäkter|A/(B-C)|60000;15000;5000
Förbrukad andel av anslag|Utgifter;Anslag|100*A/B|16000;40000
Avvikelse från linjär budgettakt|Utgifter;Årsbudget;Avslutade månader|A-B*C/12|12000;60000;3
Viktad kostnad för två inköp|Antal A;Pris A;Antal B;Pris B|(A*B+C*D)/(A+C)|4;80;6;90
Fördelning av gemensam kostnad|Kostnad;Egen volym;Total volym|A*B/C|15000;30;150
Förväntad kostnad för risk|Kostnad;Sannolikhet (%)|A*B/100|20000;15
Finansieringsgrad|Beviljat stöd;Egen finansiering;Projektkostnad|100*(A+B)/C|30000;10000;50000
Indexuppräknad kostnad|Grundkostnad;Basindex;Nytt index|A*C/B|900;110;121
Återstående budget per tillfälle|Budget;Använt;Tillfällen kvar|(A-B)/C|8000;3000;5
Projekt och resurser
Förväntad projekttid med PERT|Optimistisk;Trolig;Pessimistisk|(A+4*B+C)/6|2;4;9
Osäkerhet i PERT-tid|Optimistisk;Pessimistisk|(B-A)/6|2;8
Tidsmarginal till slutdag|Startdag;Varaktighet;Senaste slutdag|C-A-B|3;5;12
Arbetsinsats i persondagar|Personer;Dagar;Arbetsandel (%)|A*B*C/100|4;10;75
Resursbehov i hela personer|Arbetstimmar;Timmar per person|ROUNDUP(A/B,0)|150;32
Återstående iterationer|Kvarvarande poäng;Poäng per iteration|ROUNDUP(A/B,0)|90;22
Intjänat projektvärde|Budget;Färdig andel (%)|A*B/100|120000;40
Kostnadseffektivitet i projekt|Intjänat värde;Faktisk kostnad|A/B|60000;50000
Projekttakt mot plan|Intjänat värde;Planerat värde|A/B|60000;75000
Beräknad slutkostnad för projekt|Budget;Intjänat värde;Faktisk kostnad|A*C/B|150000;60000;55000
Tid och bemanning
Arbetstid för pass över midnatt|Starttimme;Sluttimme;Rast i minuter|MOD(B-A,24)-C/60|22;6;30
Heltidstjänster från veckotimmar|Totala timmar;Heltidsmått|A/B|114;38
Vikarietimmar efter intern täckning|Frånvaro;Intern täckning|MAX(0,A-B)|16;6
Total möteskostnad|Deltagare;Minuter;Timkostnad|A*B*C/60|8;45;300
Antal bokningsbara pass med pauser|Minuter;Passlängd;Paus|INT((A+C)/(B+C))|170;45;10
Grupptur i roterande schema|Periodnummer;Antal grupper|1+MOD(A-1,B)|8;3
Ersättning för övertid|Timmar;Timlön;Tillägg (%)|A*B*(1+C/100)|3;180;50
Närvarotid efter två frånvarotyper|Schemalagt;Giltig frånvaro;Övrig frånvaro|A-B-C|40;2;1
Ledig veckokapacitet|Personer;Veckotimmar;Bokad andel (%)|A*B*(1-C/100)|5;38;65
Överlappning mellan två arbetspass|Start A;Slut A;Start B;Slut B|MAX(0,MIN(B,D)-MAX(A,C))|7;15;14;21
Lager och leveranser
Beställningspunkt med säkerhetslager|Åtgång per dag;Ledtid;Säkerhetslager|A*B+C|8;5;15
Lagerdagar vid given åtgång|Saldo;Åtgång per dag|A/B|240;12
Pallplatser för en leverans|Kollin;Kollin per pall|ROUNDUP(A/B,0)|110;24
Lageromsättning per period|Förbrukning;Ingående;Utgående|2*A/(B+C)|800;60;100
Orderns leveransgrad|Beställt;Levererat|100*MIN(A,B)/A|40;36
Oregistrerad lagerdifferens|Ingående;Inleverans;Uttag;Inventerat|A+B-C-D|90;50;36;100
Nettoorder med pågående leveranser|Behov;Lager;Reserverat;På väg|MAX(0,A-B+C-D)|100;40;15;20
Volymvikt för försändelse|Längd i cm;Bredd i cm;Höjd i cm;Volymdivisor|A*B*C/D|60;40;30;5000
Fraktpris enligt debiterbar vikt|Vikt;Volymvikt;Pris per kg|MAX(A,B)*C|4;7;12
Materialbehov inklusive spill|Färdigt antal;Spill (%)|ROUNDUP(A/(1-B/100),0)|80;10
Undervisning och deltagande
Sammanvägt resultat med två vikter|Resultat A;Vikt A;Resultat B;Vikt B|(A*B+C*D)/(B+D)|70;2;90;1
Andel besvarade uppgifter|Rätt;Fel;Totalt|100*(A+B)/C|15;3;20
Andel uppnådda kriterier|Uppnådda;Bedömda|100*A/B|6;8
Normaliserad förbättring mellan två prov|Förtest;Eftertest;Maxpoäng|(B-A)/(C-A)|10;16;20
Förväntat antal rätt vid gissning|Frågor;Alternativ per fråga|A/B|20;4
Återstående tid för återkoppling|Inlämnade;Granskade;Minuter per arbete|MAX(0,A-B)*C|24;8;4
Minsta antal stationer|Deltagare;Platser per station|ROUNDUP(A/B,0)|25;6
Antal ark för dubbelsidiga häften|Sidor per häfte;Exemplar|ROUNDUP(A/2,0)*B|7;24
Svarsfrekvens inklusive delvisa svar|Inbjudna;Fullständiga svar;Delvisa svar|100*(B+C)/A|80;52;8
Disponibel tid per uppgift|Lektionstid;Genomgång;Antal uppgifter|(A-B)/C|60;12;6
Mätning och teknik
Medelhastighet från sträcka och minuter|Kilometer;Minuter|60*A/B|12;40
Elförbrukning för flera enheter|Watt;Timmar;Enheter|A*B*C/1000|40;8;6
Driftkostnad med fast avgift|Kilowattimmar;Pris per kWh;Fast avgift|A*B+C|150;1,5;49
Verkningsgrad i procent|Nyttig energi;Tillförd energi|100*A/B|75;100
Verklig längd från kartskala i meter|Centimeter;Skalnämnare|A*B/100|4;10000
Densitet i kilogram per liter|Massa i kg;Volym i liter|A/B|4;5
Diagonal från bredd och höjd|Bredd;Höjd|SQRT(A^2+B^2)|3;4
Volym från cylinderns mått|Radie;Höjd|PI()*A^2*B|2;5
Absolut avvikelse från nominellt mått|Uppmätt;Nominellt|ABS(A-B)|10,2;10
Bildtäthet i pixlar per tum|Pixlar;Bredd i cm|A*2.54/B|1200;20
Statistik och jämförelser
Mittpunkt mellan yttervärden|Minsta värde;Största värde|(A+B)/2|6;18
Relativ standardavvikelse i procent|Standardavvikelse;Medelvärde|100*A/ABS(B)|3;15
Medelvärdets standardfel|Standardavvikelse;Observationer|A/SQRT(B)|6;36
Standardpoäng från referensgrupp|Observation;Medelvärde;Standardavvikelse|(A-B)/C|75;60;10
Avstånd mellan kvartiler|Övre kvartil;Nedre kvartil|A-B|75;25
Nedre gräns för extremvärden|Nedre kvartil;Övre kvartil|A-1.5*(B-A)|25;75
Övre gräns för extremvärden|Nedre kvartil;Övre kvartil|B+1.5*(B-A)|25;75
Skillnad mellan andelar i procentenheter|Andel A (%);Andel B (%)|A-B|65;52
Sammanlagd andel för två grupper|Träffar A;Totalt A;Träffar B;Totalt B|100*(A+C)/(B+D)|8;10;12;20
Avstånd mellan två koordinater|X1;Y1;X2;Y2|SQRT((C-A)^2+(D-B)^2)|1;1;4;5
Produktion och medier
Lästid från manuslängd|Ord;Ord per minut|A/B|900;150
Ljudfilens storlek i megabyte|Sekunder;Kilobit per sekund|A*B/8000|180;128
Videofilens storlek i gigabyte|Minuter;Megabit per sekund|A*60*B/8000|15;12
Bildhöjd med bibehållet sidförhållande|Originalbredd;Originalhöjd;Ny bredd|B*C/A|1920;1080;1280
Tidskod i sekunder från bildrutor|Bildrutor;Bildrutor per sekund|A/B|1800;30
Bildstorlek i megapixlar|Bredd i pixlar;Höjd i pixlar|A*B/1000000|4000;3000
Etiketter per ark utan rotation|Arkbredd;Arkhöjd;Etikettbredd;Etiketthöjd|INT(A/C)*INT(B/D)|210;297;70;40
Tryckkostnad med startavgift|Sidor;Exemplar;Sidpris;Startavgift|A*B*C+D|8;25;0,5;40
Programtid med övergångar i minuter|Inslag;Minuter per inslag;Övergång i sekunder|A*B+MAX(0,A-1)*C/60|4;6;15
Fritt utrymme efter export i megabyte|Ledigt;Filer;Storlek per fil|A-B*C|4000;12;180
Beslut och verksamhet
Risktal med tre faktorer|Sannolikhet;Konsekvens;Upptäckbarhet|A*B*C|3;4;2
Prioritet i förhållande till insats|Räckvidd;Påverkan;Säkerhet (%);Insats|A*B*C/(100*D)|50;3;80;5
Viktad andel jaröster|Ja;Nej;Ja-vikt;Nej-vikt|100*A*C/(A*C+B*D)|12;8;2;1
Minsta närvaro vid beslutsgräns|Röstberättigade;Närvarokrav (%)|ROUNDUP(A*B/100,0)|37;50
Röster för strikt enkel majoritet|Giltiga röster|INT(A/2)+1|24
Andel kvarvarande deltagare|Slutantal;Nytillkomna;Startantal|100*(A-B)/C|80;15;75
Anmälningar per hundra kontakter|Kontakter;Anmälningar|100*B/A|180;45
Rekommendationsindex från enkätsvar|Ambassadörer;Kritiker;Svar|100*(A-B)/C|45;12;80
Genomströmning per arbetsdag|Avslutade ärenden;Arbetsdagar|A/B|95;20
Förväntad kö vid periodslut|Startkö;Nya ärenden;Färdiga|MAX(0,A+B-C)|20;35;40`);
