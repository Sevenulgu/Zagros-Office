'use strict';
// Extra layouts share the same drawing primitives in the editor and in Office exports.
window.ZagrosThemes259=(()=>{
  const lang=window.ZagrosDanish?1:0;
  const data=text=>text.split('|').map(s=>s.split('~')[lang]||s.split('~')[0]);
  const writers=[
    [4,'Studieguide~Studievejledning|Skola~Skole|Så styrs kommunen~Sådan styres kommunen|[Namn]   /   [Klass]~[Navn]   /   [Klasse]|Vem fattar beslut om cykelvägen till skolan? Följ frågan steg för steg.~Hvem beslutter, om der skal være en cykelsti til skolen? Følg sagen trin for trin.|Steg~Trin|Aktör~Aktør|Ta reda på~Undersøg|01|Invånare~Borgere|Hur lämnar jag ett förslag?~Hvordan stiller jeg et forslag?|02|Politiker~Politikere|Vem bestämmer om pengarna?~Hvem bestemmer over pengene?|03|Förvaltning~Forvaltning|Vem bygger cykelvägen?~Hvem bygger cykelstien?|Din förklaring~Din forklaring|Beskriv vägen från förslag till beslut med egna ord.~Beskriv vejen fra forslag til beslutning med dine egne ord.|En fråga jag vill ställa~Et spørgsmål jeg vil stille|[Fråga]~[Spørgsmål]'],
    [1,'Offert~Tilbud|Arbete~Arbejde|[Uppdrag]~[Opgave]|[Kund]   /   [Datum]~[Kunde]   /   [Dato]|Vi föreslår följande upplägg för ert evenemang. Priserna är exempel, exklusive moms.~Vi foreslår følgende plan for jeres arrangement. Priserne er eksempler uden moms.|Del|Leverans~Leverance|Pris|01|Planering~Planlægning|2 000 kr.|02|Genomförande~Afvikling|6 000 kr.|03|Dokumentation|1 000 kr.|Totalt 9 000 kr exkl. moms~I alt 9.000 kr. ekskl. moms|Offerten gäller till [Giltighetsdatum].~Tilbuddet gælder til [Slutdato].|Kontakt|[Namn]   ·   [E-post]~[Navn]   ·   [E-mail]'],
    [3,'Inbjudan~Invitation|Privat|Sommarfest~Sommerfest|[Datum]   /   [Plats]~[Dato]   /   [Sted]|Välkommen till en kväll i trädgården med middag, lekar och musik.~Kom til en aften i haven med middag, lege og musik.|Tid|Program|Plats~Sted|17.00|Välkomstdrink~Velkomstdrink|Terrassen|18.00|Middag|Trädgården~Haven|20.00|Musikquiz|Verandan|Bra att veta~Godt at vide|Vi sitter ute. Ta med en varm tröja.~Vi sidder ude. Tag en varm trøje med.|Svara senast [Svarsdatum]~Svar senest [Svarfrist]|Meddela [Namn] om du kommer och om du har någon allergi.~Giv [Navn] besked, hvis du kommer, og fortæl om eventuelle allergier.']
  ].map(([p,s])=>{
    const v=data(s);
    return [v[0],v[1],p,...v.slice(2,5),v.slice(5,8),[v.slice(8,11),v.slice(11,14),v.slice(14,17)],...v.slice(17)];
  });
  const books=[
    [0,'Studietid~Studietid|Skola~Skole|Ämne~Fag|Plan (min)|Pass 1|Pass 2|Kvar (min)~Rest (min)|Svenska~Dansk|Matematik|Engelska~Engelsk|Historia~Historie|Biologi|Geografi|Planera veckan och fyll i två arbetspass per ämne.~Planlæg ugen, og angiv to studieperioder pr. fag.',[[90,30,25],[120,45,50],[60,20,20],[80,40,30],[50,15,20],[40,20,20]],'MAX(0,B@-C@-D@)',['SUM','SUM','SUM','SUM'],''],
    [2,'Försäljningsmål~Salgsmål|Arbete~Arbejde|Månad~Måned|Mål|Butik|Webb~Web|Utfall~Resultat|Januari~Januar|Februari~Februar|Mars~Marts|April|Maj|Juni|Andelen visar total försäljning jämfört med målet.~Andelen viser det samlede salg i forhold til målet.',[[12000,7500,3900],[12500,8000,4800],[13200,9900,4700],[13500,9200,3800],[14500,8500,5500],[16000,10800,6800]],'IF(B@=0,0,(C@+D@)/B@)',['SUM','SUM','SUM','=IF(B10=0,0,(C10+D10)/B10)'],'BCD','E'],
    [1,'Renoveringsbudget|Privat|Rum|Material~Materialer|Arbete~Arbejde|Övrigt~Andet|Totalt~I alt|Kök~Køkken|Hall~Entré|Sovrum~Soveværelse|Badrum~Bad|Kontor|Vardagsrum~Stue|Jämför kostnader per rum och följ totalsumman längst ned.~Sammenlign udgifter pr. rum, og se totalen nederst.',[[8500,3200,500],[1200,900,250],[2500,1200,400],[13000,10500,1200],[3200,1100,0],[5800,3500,1000]],'SUM(B@:D@)',['SUM','SUM','SUM','SUM'],'BCDE']
  ].map(([p,s,vals,formula,totals,currency,percent])=>{
    const v=data(s);
    return [v[0],v[1],p,v.slice(2,7),vals.map((r,j)=>[v[j+7],...r]),[formula],totals,currency,'C4','E10',v[13],percent];
  });
  const decks=[
    [0,'Vår planet~Vores planet|Skola~Skole|Jorden från rymden~Jorden fra rummet|En resa runt vår blå planet~En rejse rundt om vores blå planet|En tunn hinna~En tynd hinde|Från rymden syns atmosfären som en tunn linje. Hur skulle livet se ut utan den?~Fra rummet ses atmosfæren som en tynd linje. Hvordan ville livet se ud uden den?|Tre saker att upptäcka~Tre ting at opdage|Hav~Hav|Varför ser jorden blå ut?~Hvorfor ser Jorden blå ud?|Moln~Skyer|Hur rör sig vattnet?~Hvordan bevæger vandet sig?|Ljus~Lys|Var är det natt nu?~Hvor er det nat nu?|En plats att skydda~Et sted at beskytte|Välj en plats. Vad vill du bevara där?~Vælg et sted. Hvad vil du bevare der?'],
    [3,'Arkitektur|Arbete~Arbejde|Rum för möten~Rum til møder|Från tom yta till levande miljö~Fra tom plads til levende miljø|Torget i dag~Torvet i dag|Många passerar här varje dag. Vad behövs för att fler ska vilja stanna?~Mange går forbi her hver dag. Hvad skal der til, for at flere vil blive?|Tre byggstenar~Tre byggesten|Sittplatser~Siddepladser|Bänkar i både sol och skugga.~Bænke i både sol og skygge.|Grönska~Grønne områder|Träd som ger svalka.~Træer, der giver skygge.|Ljus~Lys|Trygga vägar efter mörkrets inbrott.~Trygge stier efter mørkets frembrud.|Nästa steg~Næste trin|Bygg en modell och låt besökarna prova förslaget.~Byg en model, og lad gæsterne afprøve forslaget.'],
    [4,'Resedagbok~Rejsedagbog|Privat|Vid havet~Ved havet|Tre dagar längs kusten~Tre dage langs kysten|Första kvällen~Den første aften|Vi kom fram när solen gick ner. I hamnen låg båtarna stilla.~Vi kom frem ved solnedgang. Bådene lå stille i havnen.|Tre minnen~Tre minder|Dag 1|Promenad till fyren.~Gåtur til fyret.|Dag 2|Ett dopp i gryningen.~En dukkert ved daggry.|Dag 3|Lunch på klipporna.~Frokost på klipperne.|Till nästa gång~Til næste gang|Vilken plats vill vi återvända till?~Hvilket sted vil vi vende tilbage til?']
  ].map(([p,s])=>{
    const v=data(s);return [v[0],v[1],p,v[2],v[3],v.slice(4,6),v.slice(6,13),v.slice(13,15)];
  });
  function art(index,rect,disc,ink,brand,light,wash){
    if(index===6){
      rect(60,0,40,100,ink);
      for(const [x,y,r] of [[65,14,.32],[69,82,.48],[93,12,.5],[96,74,.28],[75,8,.35],[90,93,.4],[63,68,.4]])disc(x,y,r,wash);
      disc(80,48,16,brand);disc(81.2,46,14.7,light);disc(83,43,12.8,brand);
      disc(76,41,4,wash);disc(82,53,6,light);disc(75,58,3,light);disc(94,24,3.8,wash);
    }else if(index===7){
      for(const [x,y,w,c] of [[61,36,37,light],[67,40,31,wash],[73,45,25,ink],[79,50,19,brand],[85,54,13,light]]){
        disc(x+w/2,y,w/2,c);rect(x,y,w,100-y,c);
      }
    }else{
      disc(80,37,13,light);rect(60,43,40,57,ink);
      for(let j=0;j<7;j++){
        rect(61+j*1.35,47+j*6.8,32-j*2,1.4,j%2?brand:light);
        rect(91-j*.7,50+j*6.8,7,1,wash);
      }
      rect(69,26,8,26,wash,'triangle');rect(77.5,35,6,17,light,'triangle');
    }
  }
  return {writers,books,decks,art};
})();
