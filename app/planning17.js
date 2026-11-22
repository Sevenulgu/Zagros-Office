'use strict';
const Planning17 = (() => {
  const entries = [];
  let category;
  const positive = v => v > 0;
  const integer = v => Number.isSafeInteger(v) && v >= 0;
  const validators = {
    n: Number.isFinite, p: positive, z: v => v >= 0, i: integer,
    c: v => integer(v) && v > 0, '%': v => v >= 0 && v <= 100
  };
  function value(raw, type) {
    const text = String(raw ?? '').trim();
    if (!text) throw Error('Fyll i fältet.');
    if (type === 's') return text;
    if (type === 't') {
      const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text);
      if (!match) throw Error('Ange klockslag som 08:30.');
      return 60 * Number(match[1]) + Number(match[2]);
    }
    const num = /^[-+]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(text)
      ? Number(text.replace(/[ \u00a0\u202f]/g,'').replace(',','.')) : NaN;
    if (!Number.isFinite(num) || !validators[type](num)) {
      const hints = {n:'ett tal',p:'ett positivt tal',z:'ett tal från noll och uppåt',i:'ett heltal från noll och uppåt',c:'ett positivt heltal','%':'en procentsats mellan 0 och 100'};
      throw Error('Ange ' + hints[type] + '.');
    }
    return num;
  }
  function clock(min) {
    const m = Math.round(min), day = Math.floor(m / 1440), t = ((m % 1440) + 1440) % 1440;
    return String(Math.floor(t/60)).padStart(2,'0') + ':' + String(t%60).padStart(2,'0') +
      (day ? ' (' + (day > 0 ? '+' : '') + day + ' dygn)' : '');
  }
  const elapsed = (start,end) => (end-start+1440)%1440;
  function requireThat(ok, hint) { if (!ok) throw Error(hint); }
  function register(id,title,fields,types,sample,headers,run) {
    entries.push({id,title,fields:fields.split('|'),types:'s'+types,sample,headers:headers.split('|'),run,category});
  }
  function row(id,title,fields,types,sample,headers,calc) {
    register(id,title,fields,types,sample,fields.split('|')[0]+'|'+headers,rows=>rows.map(([key,...args],index)=>{
      try { const calculated=calc(...args);return [key,...(Array.isArray(calculated)?calculated:[calculated])]; }
      catch(e){throw Error('Rad '+(index+1)+'. '+e.message);}
    }));
  }
  category='Undervisning och bedömning';
  row('points-left','Beräkna poängen som saknas till en vald gräns','Elev|Poäng nu|Maxpoäng|Gräns i procent','ic%','Exempel A | 17 | 30 | 60','Gränspoäng|Poäng som saknas',(n,max,goal)=>{requireThat(n<=max,'Poäng får inte överstiga maxpoängen.');const cut=Math.ceil(max*goal/100);return [cut,Math.max(0,cut-n)];});
  row('mark-load','Planera rättning i hela arbetspass','Uppgift|Antal svar|Minuter per svar|Minuter per pass','ipp','Källkritik | 24 | 6 | 45','Minuter totalt|Pass som behövs',(n,time,block)=>[n*time,Math.ceil(n*time/block)]);
  row('peer','Räkna kamratrespons för en hel grupp','Grupp|Deltagare|Svar per person|Minuter per respons','cip','Grupp A | 8 | 2 | 4','Responser|Tid per person (min)',(n,replies,time)=>{requireThat(replies<n,'Antal mottagare måste vara färre än deltagarna.');return [n*replies,replies*time];});
  row('item-analysis','Jämför andel rätt med andel utelämnade svar','Fråga|Rätt|Fel|Utelämnade','iii','Fråga 1 | 12 | 5 | 3','Andel rätt (%)|Utelämnade (%)',(r,w,b)=>{const all=r+w+b;requireThat(all>0,'Minst ett svar behövs.');return [100*r/all,100*b/all];});
  row('speaking','Fördela samtalstid efter gemensam inledning','Grupp|Lektion (min)|Inledning (min)|Elever','pzc','Grupp B | 50 | 10 | 8','Talutrymme (min/elev)',(t,intro,n)=>{requireThat(intro<=t,'Inledningen överskrider lektionstiden.');return (t-intro)/n;});
  row('practice','Beräkna antal övningar fram till provet','Område|Veckor|Pass per vecka|Övningar per pass','ccc','Demokrati | 3 | 2 | 5','Övningspass|Övningar totalt',(w,p,n)=>[w*p,w*p*n]);
  row('paired-test','Jämför förändring mellan två prov med olika maxpoäng','Elev|Förpoäng|Max före|Efterpoäng|Max efter','zczc','Exempel B | 6 | 10 | 16 | 20','Före (%)|Efter (%)|Skillnad (procentenheter)',(a,b,c,d)=>{requireThat(a<=b&&c<=d,'Kontrollera maxpoängen.');return [100*a/b,100*c/d,100*(c/d-a/b)];});
  row('alternatives','Beräkna slumpchans för en hel flervalsserie','Quiz|Alternativ per fråga|Frågor','cc','Exitfrågor | 4 | 3','Alla rätt vid gissning (%)|Förväntat antal rätt',(k,n)=>{requireThat(k>=2,'Ange minst två alternativ.');return [100/k**n,n/k];});
  row('parallel','Planera muntliga redovisningar i parallella rum','Klass|Redovisningar|Rum|Min per redovisning|Byte (min)','ccpz','Klass 8 | 13 | 3 | 7 | 2','Omgångar|Total tid (min)',(n,r,t,b)=>{const rounds=Math.ceil(n/r);return [rounds,rounds*t+(rounds-1)*b];});
  row('copies','Beräkna pappersåtgång för häftade elevhäften','Häfte|Sidor per elev|Elever|Reservexemplar','cci','Studiehäfte | 9 | 24 | 2','A4-ark i vikt dubbelsidigt häfte|Tomma trycksidor per häfte',(p,n,x)=>[Math.ceil(p/4)*(n+x),(4-p%4)%4]);
  category='Tid och bemanning';
  row('shift','Räkna arbetstid mellan två klockslag med rast','Pass|Start|Slut|Rast (min)','tti','Kvällspass | 21:30 | 06:15 | 30','Arbetstid (min)|Timmar',(a,b,r)=>{const t=elapsed(a,b)-r;requireThat(t>=0,'Rasten överskrider passets längd.');return [t,t/60];});
  row('depart','Räkna bakåt till senaste avresetid','Resa|Framme senast|Restid (min)|Marginal (min)','tiz','Utflykt | 09:00 | 35 | 10','Avresa senast',(t,r,m)=>clock(t-r-m));
  row('overlap','Mät överlapp mellan två pass samma dag','Bokning|Start A|Slut A|Start B|Slut B','tttt','Bibliotek | 09:00 | 11:00 | 10:15 | 12:00','Gemensam tid (min)',(a,b,c,d)=>{requireThat(b>=a&&d>=c,'Passen ska börja och sluta samma dag.');return Math.max(0,Math.min(b,d)-Math.max(a,c));});
  row('meeting','Räkna möteskostnad för hela gruppen','Möte|Timmar|Deltagare|Timkostnad per person','pcz','Arbetslag | 1,5 | 6 | 300','Persontimmar|Kostnad (kr)',(h,n,p)=>[h*n,h*n*p]);
  row('queue','Uppskatta kötid med flera servicediskar','Kö|Personer före|Öppna diskar|Minuter per besök','icp','Incheckning | 9 | 3 | 4','Väntetid från tomma diskar (min)',(n,d,t)=>Math.floor(n/d)*t);
  row('cover','Planera bemanning för hela öppettiden','Verksamhet|Öppet (h)|Personer samtidigt|Arbetstid per pass (h)','pcp','Reception | 10 | 2 | 5','Persontimmar|Minsta antal pass',(h,n,p)=>[h*n,Math.ceil(h*n/p)]);
  row('pace','Beräkna kilometertid från sträcka och sluttid','Sträcka|Kilometer|Minuter totalt','pp','Promenad | 3 | 27','Tempo (min/km)|Hastighet (km/h)',(d,t)=>[t/d,60*d/t]);
  row('editing','Beräkna videons speltid efter klippning och hastighetsbyte','Film|Ursprunglig längd (s)|Bortklippt (s)|Hastighetsfaktor','pzp','Lektionsfilm | 480 | 60 | 1,25','Ny speltid (s)',(t,c,s)=>{requireThat(c<=t,'Bortklippt tid överskrider längden.');return (t-c)/s;});
  row('pomodoro','Planera fokustid och pauser före sista passets slut','Arbete|Antal fokuspass|Arbete per pass (min)|Paus (min)','cpz','Skrivtid | 4 | 25 | 5','Fokustid (min)|Tid med pauser (min)',(n,w,b)=>[n*w,n*w+(n-1)*b]);
  row('cadence','Räkna hur många avgångar som ryms i ett tidsfönster','Linje|Första avgång|Sista tillåtna|Intervall (min)','ttc','Buss A | 08:00 | 10:20 | 30','Avgångar|Sista avgång',(a,b,i)=>{const n=Math.floor(elapsed(a,b)/i);return [n+1,clock(a+n*i)];});
  category='Budget och inköp';
  row('unit-price','Jämför varupriser per kilogram','Vara|Pris (kr)|Nettovikt (g)','zp','Havregryn | 24 | 750','Pris (kr/kg)',(p,g)=>1000*p/g);
  row('multi-buy','Beräkna kostnad vid köp tre betala för två','Vara|Antal|Styckpris (kr)','iz','Pennor | 8 | 12','Gratis enheter|Att betala (kr)',(n,p)=>[Math.floor(n/3),(n-Math.floor(n/3))*p]);
  row('ownership','Jämför total ägandekostnad inklusive restvärde','Alternativ|Inköp (kr)|Drift per år (kr)|År|Restvärde (kr)','zzcz','Dator | 6000 | 400 | 4 | 1000','Totalt (kr)|Per år (kr)',(p,d,y,r)=>[p+d*y-r,(p+d*y-r)/y]);
  row('basket','Jämför varukorg med fraktfri gräns','Order|Varuvärde|Fraktfri gräns|Frakt (kr)','zzz','Böcker | 420 | 500 | 49','Kvar till fri frakt|Summa inkl. frakt',(v,limit,s)=>[Math.max(0,limit-v),v+(v<limit?s:0)]);
  row('subscription','Jämför årspris med månadsbetalning','Tjänst|Månadspris|Årspris','zz','Program | 75 | 780','Skillnad per år (kr)|Årsavtal per månad',(m,y)=>[12*m-y,y/12]);
  row('split-bill','Dela kostnad och fördela återstående ören','Utlägg|Belopp (kr)|Personer','zc','Lunch | 100 | 3','Grundbelopp per person (kr)|Personer som betalar ett öre extra',(v,n)=>{const ore=Math.round(v*100);return [Math.floor(ore/n)/100,ore%n];});
  row('coupon','Tillämpa rabatt med ett högsta rabattbelopp','Köp|Belopp (kr)|Rabatt (%)|Högsta rabatt (kr)','z%z','Material | 700 | 20 | 100','Rabatt (kr)|Att betala (kr)',(v,p,cap)=>{const d=Math.min(v*p/100,cap);return [d,v-d];});
  row('margin','Räkna försäljningspris från önskad bruttomarginal','Artikel|Inköpspris|Önskad marginal (%)','z%','Häfte | 60 | 25','Pris exkl. moms|Bruttovinst',(c,p)=>{requireThat(p<100,'Marginalen måste vara under 100 %.');const price=c/(1-p/100);return [price,price-c];});
  row('savings','Beräkna spartid utan ränta till ett beloppsmål','Mål|Målbelopp|Redan sparat|Sparande per månad','zzp','Klassresa | 12000 | 4500 | 900','Månader kvar|Belopp efter sista insättning',(goal,balance,m)=>{const n=Math.max(0,Math.ceil((goal-balance)/m));return [n,balance+n*m];});
  row('installment','Fördela belopp efter handpenning på lika betalningar','Inköp|Pris|Handpenning (%)|Betalningar','z%c','Projektor | 5000 | 20 | 4','Handpenning|Per betalning före avgifter',(p,d,n)=>[p*d/100,p*(1-d/100)/n]);
  category='Mått och material';
  row('paint','Beräkna färgåtgång med avdrag för öppningar','Rum|Väggyta (m²)|Öppningar (m²)|Strykningar|Täckning (m²/l)','pzcp','Sal A | 40 | 6 | 2 | 8','Färg (liter)',(a,b,n,k)=>{requireThat(b<=a,'Öppningarna överskrider väggytan.');return (a-b)*n/k;});
  row('tiles','Beräkna klinkerpaket inklusive spill','Golv|Yta (m²)|Spill (%)|Yta per paket (m²)','p%p','Entré | 12 | 10 | 1,5','Paket|Inköpt yta (m²)',(a,s,p)=>{const n=Math.ceil(a*(1+s/100)/p);return [n,n*p];});
  row('soil','Beräkna jordvolym och antal säckar','Bädd|Längd (m)|Bredd (m)|Djup (cm)|Säck (l)','pppp','Odlingslåda | 2 | 1 | 25 | 40','Volym (liter)|Säckar',(a,b,d,s)=>[a*b*d*10,Math.ceil(a*b*d*10/s)]);
  row('circle','Beräkna cirkelns area och omkrets från diameter','Föremål|Diameter (cm)','p','Bord | 120','Area (m²)|Omkrets (m)',d=>[Math.PI*(d/200)**2,Math.PI*d/100]);
  row('scale-map','Räkna verklig sträcka från kartskala','Karta|Avstånd på kartan (cm)|Skalans nämnare','pc','Skolgård | 4 | 25000','Avstånd (m)|Avstånd (km)',(d,k)=>[d*k/100,d*k/100000]);
  row('recipe','Skala recept efter antal portioner','Ingrediens|Grundmängd (g)|Grundportioner|Nya portioner','zcc','Ris | 300 | 4 | 10','Ny mängd (g)',(g,n,m)=>g*m/n);
  row('frames','Beräkna material för en ram med sågspill','Ram|Bredd (cm)|Höjd (cm)|Sågspill per snitt (mm)|Antal snitt','ppzi','Affisch | 50 | 70 | 3 | 8','Listlängd inkl. spill (m)',(w,h,s,n)=>(20*(w+h)+s*n)/1000);
  row('slope','Beräkna lutning och vinkel från stigning','Sträcka|Höjdskillnad (m)|Horisontell längd (m)','np','Ramp | 0,5 | 6','Lutning (%)|Vinkel (grader)',(h,d)=>[100*h/d,Math.atan(h/d)*180/Math.PI]);
  row('tank','Räkna vätskevolym i en stående cylinder','Behållare|Innerdiameter (cm)|Vätskedjup (cm)','pz','Tank | 50 | 80','Liter',(d,h)=>Math.PI*(d/2)**2*h/1000);
  row('photo','Beräkna utskriftsstorlek från pixlar och upplösning','Foto|Bredd (px)|Höjd (px)|Pixlar per tum','ccc','Omslag | 2400 | 3000 | 300','Tryckbredd (cm)|Tryckhöjd (cm)',(w,h,p)=>[2.54*w/p,2.54*h/p]);
  category='Resurser och logistik';
  row('vehicles','Planera fordon och tomma passagerarplatser','Resa|Deltagare|Passagerarplatser per fordon','ic','Studiebesök | 29 | 8','Fordon|Tomma platser',(n,p)=>[Math.ceil(n/p),Math.ceil(n/p)*p-n]);
  row('reorder','Räkna beställningspunkt vid daglig förbrukning','Artikel|Förbrukning per dag|Leveranstid (dagar)|Säkerhetslager','zzz','Kopieringspapper | 25 | 4 | 30','Beställningspunkt', (r,d,b)=>Math.ceil(r*d+b));
  row('stock-days','Beräkna täcktid för tillgängligt lager','Vara|I lager|Reserverade|Förbrukning per dag','zzp','Pennor | 80 | 20 | 8','Disponibelt|Hela dagars täckning',(n,r,d)=>{requireThat(r<=n,'Reservationen överskrider lagret.');return [n-r,Math.floor((n-r)/d)];});
  row('orders','Räkna inleverans mot utestående order','Artikel|Beställt|Levererat hittills|Ny leverans','iii','Häften | 100 | 35 | 50','Återstår|Överleverans',(n,p,q)=>[Math.max(0,n-p-q),Math.max(0,p+q-n)]);
  row('pack-grid','Beräkna föremål per låda i angiven riktning','Artikel|Låda L|Låda B|Låda H|Föremål L|Föremål B|Föremål H','pppppp','Kloss | 60 | 40 | 30 | 15 | 10 | 10','Antal som ryms',(l,w,h,a,b,c)=>Math.floor(l/a)*Math.floor(w/b)*Math.floor(h/c));
  row('laundry','Planera maskinomgångar för en last','Last|Totalvikt (kg)|Kapacitet (kg)|Tid per omgång (min)','zpp','Textil | 23 | 8 | 45','Omgångar|Maskintid (min)',(w,c,t)=>[Math.ceil(w/c),Math.ceil(w/c)*t]);
  row('fuel','Beräkna bränsleåtgång och resekostnad','Resa|Kilometer|Liter per 100 km|Pris per liter','zzz','Studieresa | 180 | 6 | 19','Liter|Kostnad (kr)',(d,l,p)=>[d*l/100,d*l*p/100]);
  row('power','Jämför energiförbrukning och driftkostnad','Apparat|Effekt (W)|Timmar|Pris (kr/kWh)','zzz','Projektor | 300 | 5 | 2','Energi (kWh)|Kostnad (kr)',(w,h,p)=>[w*h/1000,w*h*p/1000]);
  row('transfer','Uppskatta överföringstid från filstorlek och bandbredd','Fil|Storlek (MB)|Hastighet (Mbit/s)','zp','Video | 600 | 40','Sekunder|Minuter',(mb,rate)=>[8*mb/rate,8*mb/(60*rate)]);
  row('battery','Beräkna teoretisk drifttid från kapacitet och effekt','Utrustning|Kapacitet (Wh)|Tillgänglig andel (%)|Effekt (W)','p%p','Dator | 60 | 85 | 12','Tillgänglig energi (Wh)|Drifttid (h)',(e,s,w)=>[e*s/100,e*s/(100*w)]);
  category='Undersökningar och jämförelser';
  row('participation','Räkna svarsfrekvens efter ogiltiga inbjudningar','Enkät|Inbjudna|Ogiltiga adresser|Inkomna svar','cii','Skolenkät | 100 | 5 | 76','Nåbara|Svarsfrekvens (%)',(n,b,r)=>{requireThat(n>b&&r<=n-b,'Kontrollera nåbara mottagare och inkomna svar.');return [n-b,100*r/(n-b)];});
  row('majority','Beräkna röster som krävs för egen majoritet','Församling|Totalt röstetal|Egna röster','ci','Elevråd | 31 | 14','Majoritetsgräns|Röster som saknas',(n,v)=>{requireThat(v<=n,'Egna röster överskrider totalen.');const cut=Math.floor(n/2)+1;return [cut,Math.max(0,cut-v)];});
  row('likert','Sammanfatta en femgradig enkätfråga','Fråga|Antal ettor|Tvåor|Treor|Fyror|Femmor','iiiii','Trivsel | 1 | 2 | 4 | 5 | 8','Medelpoäng|Positiva svar (%)',(...ns)=>{const n=ns.reduce((a,b)=>a+b);requireThat(n>0,'Minst ett svar behövs.');return [ns.reduce((a,v,i)=>a+v*(i+1),0)/n,100*(ns[3]+ns[4])/n];});
  row('per-capita','Jämför förekomst per tusen invånare','Område|Antal händelser|Invånare','ic','Område A | 30 | 8000','Per 1 000 invånare',(n,p)=>1000*n/p);
  row('real-change','Justera nominell förändring för prisökning','Post|Förändring (%)|Prisökning (%)','nn','Budget | 8 | 5','Real förändring (%)',(v,inf)=>{requireThat(v>=-100&&inf>-100,'Indexet måste vara positivt och värdet minst noll.');return 100*((100+v)/(100+inf)-1);});
  row('ratio','Förenkla ett förhållande mellan två heltal','Grupp|Antal A|Antal B','cc','Blandning | 12 | 18','Förenklat förhållande',(a,b)=>{let x=a,y=b;while(y){[x,y]=[y,x%y];}return a/x+' : '+b/x;});
  row('density-pop','Jämför befolkningstäthet mellan områden','Område|Invånare|Landarea (km²)','ip','Kommun A | 42000 | 350','Invånare/km²',(n,a)=>n/a);
  row('interval','Jämför absoluta mätfel och relativa fel','Mätning|Referensvärde|Uppmätt värde','nn','Provbit | 200 | 196','Absolutfel|Relativt fel (%)',(r,m)=>{requireThat(r!==0,'Referensvärdet måste vara skilt från noll.');return [Math.abs(m-r),100*Math.abs((m-r)/r)];});
  row('growth','Beräkna genomsnittlig årlig tillväxt mellan två värden','Serie|Startvärde|Slutvärde|År','pzp','Besök | 100 | 121 | 2','Årlig tillväxt (%)',(a,b,n)=>100*((b/a)**(1/n)-1));
  row('weighted-merge','Slå samman två gruppmedel med hänsyn till gruppstorlek','Mått|Medel A|Antal A|Medel B|Antal B','ncnc','Svarstid | 4 | 5 | 8 | 15','Gemensamt medel|Totalt antal',(a,n,b,m)=>[(a*n+b*m)/(n+m),n+m]);

  function calculate(entry,source) {
    const lines=source.trim().split(/\r?\n/).filter(line=>line.trim());
    requireThat(lines.length>0&&lines.length<=500,'Ange mellan 1 och 500 rader.');
    const rows=lines.map((line,i)=>{
      const cells=line.split(line.includes('\t')?'\t':'|');
      requireThat(cells.length===entry.fields.length,'Rad '+(i+1)+' behöver '+entry.fields.length+' fält.');
      return cells.map((cell,j)=>{
        try{return value(cell,entry.types[j]);}
        catch(e){throw Error('Rad '+(i+1)+', '+entry.fields[j]+'. '+e.message);}
      });
    });
    const result=entry.run(rows);
    requireThat(result.length>0,'Underlaget ger inga resultatrader.');
    requireThat(result.every(r=>r.length===entry.headers.length&&r.every(v=>typeof v==='string'||Number.isFinite(v))),'Resultatet ligger utanför det visningsbara området.');
    return [entry.headers,...result];
  }
  return {entries,register,calculate,clock,elapsed,requireThat,setCategory:name=>{category=name;}};
})();
