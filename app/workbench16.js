'use strict';
const Workbench16=(()=>{
  const changes=[],studies=[],series=[];
  function edit(id,label,fn,input,expected){changes.push({id,label,fn,input,expected});}
  const months='januari februari mars april maj juni juli augusti september oktober november december'.split(' ');
  function validDate(y,m,d){
    const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?date:null;
  }
  const pad=n=>String(n).padStart(2,'0');
  edit('date-long','Skriv ut hela datum med svenskt månadsnamn',s=>s.replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g,(v,y,m,d)=>validDate(+y,+m,+d)?Number(d)+' '+months[m-1]+' '+y:v),'2027-02-03','3 februari 2027');
  edit('date-machine','Gör svenska månadsdatum sorterbara',s=>s.replace(/\b(\d{1,2}) (\p{L}+) (\d{4})\b/gu,(v,d,mo,y)=>{const m=months.indexOf(mo.toLowerCase())+1;return validDate(+y,m,+d)?y+'-'+pad(m)+'-'+pad(d):v;}),'3 februari 2027','2027-02-03');
  edit('centuries','Skriv århundraden som årtalsspann',s=>s.replace(/\b([1-9]\d)00-talet\b/g,(_,c)=>c+'00–'+c+'99'),'1900-talet','1900–1999');
  edit('ordinal','Skriv små svenska ordningstal med bokstäver',s=>s.replace(/\b([1-9]|10):[ae]\b/g,(v,n)=>'första andra tredje fjärde femte sjätte sjunde åttonde nionde tionde'.split(' ')[+n-1]),'3:e','tredje');
  edit('fold-spaces','Byt HTML-radbrytningar till vanliga radbrytningar',s=>s.replace(/<br\s*\/?>/gi,'\n'),'A<br>B','A\nB');
  edit('smart-email','Återställ kontaktadress skriven med (at) och (dot)',s=>s.replace(/([\w.+-]+)\s*\(at\)\s*([\w.-]+)\s*\(dot\)\s*([a-z]{2,})/gi,'$1@$2.$3'),'info (at) brev (dot) se','info@brev.se');
  edit('unjoin','Dela ord före versala förkortningar i fältnamn',s=>s.replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu,'$1 $2').replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2'),'PDFVersionID','PDF Version ID');
  edit('label-id','Bygg en bibliografisk sorteringsnyckel',s=>s.replace(/^([^,\n]+),\s*([^(\n]+?)\s*\((\d{4})\)[.:]?/gm,(_,last,first,y)=>last.trim()+' '+y+' '+first.trim()),'Berg, Liv (2024).','Berg 2024 Liv');
  edit('md-ordered','Gör Markdown-numrering med parentes enhetlig',s=>s.replace(/^(\s*\d+)\)[ \t]+/gm,'$1. '),'1) Hej','1. Hej');
  edit('md-em','Gör markerad betoning med understreck till ren text',s=>s.replace(/(?<![\p{L}\d_])_([^_\n]+)_(?![\p{L}\d_])/gu,'$1'),'ett _nytt_ ord','ett nytt ord');
  edit('unquote-mail','Ta bort en citatnivå i e-postsvar',s=>s.replace(/^> ?/gm,''),'> > Äldre','> Äldre');
  edit('tabs-align','Expandera tabbar till nästa fyrteckensstopp',s=>s.split('\n').map(line=>{let out='';for(const ch of line)out+=ch==='\t'?' '.repeat(4-out.length%4):ch;return out;}).join('\n'),'ab\tc','ab  c');
  edit('latex-indices','Skriv enkla kemiska index som nedsänkta siffror',s=>s.replace(/([A-Z][a-z]?)_(?:\{(\d+)\}|(\d))/g,(_,el,a,b)=>el+[...(a||b)].map(v=>'₀₁₂₃₄₅₆₇₈₉'[v]).join('')),'H_2O','H₂O');
  edit('sub-to-digits','Gör nedsänkta siffror sökbara som vanliga tal',s=>s.replace(/[₀-₉]/g,v=>String(v.charCodeAt(0)-8320)),'H₂O','H2O');
  edit('isbn','Rensa skiljetecken i märkta ISBN-nummer',s=>s.replace(/(ISBN(?:-1[03])?:? )([\dX][\dX-]{8,20}[\dX])/gi,(_,p,v)=>p+v.replace(/-/g,'')),'ISBN 978-91-12345-67-8','ISBN 9789112345678');
  edit('loose-hyphen','Ta bort mjuk avstavning ur kopierade ord',s=>s.replace(/\u00ad/g,''),'skol\u00adbok','skolbok');
  edit('norm-unicode','Sätt samman bokstäver och kombinerande accenter',s=>s.normalize('NFC'),'a\u0308','ä');
  edit('checkbox-state','Gör digitala uppgiftsstatus till kryssrutor',s=>s.replace(/^(?:KLAR|ÖPPEN|PÅGÅR):\s*/gim,v=>({'klar':'☑ ','öppen':'☐ ','pågår':'◐ '})[v.split(':')[0].toLowerCase()]),'KLAR: Kopiera','☑ Kopiera');
  edit('currency-code','Skriv svenska kronbelopp med ISO-kod före värdet',s=>s.replace(/(?<![\d,])(\d+(?:[ \u00a0]\d{3})*(?:,\d{1,2})?)\s+kr\b/g,'SEK $1'),'500 kr','SEK 500');
  edit('utc-time','Skriv ut tidszonen efter ISO-klockslag',s=>s.replace(/\b(\d\d:\d\d(?::\d\d)?)Z\b/g,'$1 UTC'),'14:00Z','14:00 UTC');

  const words=s=>s.toLocaleLowerCase('sv').match(/\p{L}[\p{L}\p{M}’-]*/gu)||[];
  const sentences=s=>[...new Intl.Segmenter('sv',{granularity:'sentence'}).segment(s)].map(p=>p.segment.trim()).filter(Boolean);
  function frequency(values){
    const counts=new Map();for(const v of values)counts.set(v,(counts.get(v)||0)+1);
    return [...counts].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]),'sv'));
  }
  const gram=(w,n)=>w.slice(0,Math.max(0,w.length-n+1)).map((_,i)=>w.slice(i,i+n).join(' '));
  function study(id,label,fn){studies.push({id,label,fn});}
  function counts(id,label,get,min=1){study(id,label,items=>frequency(items.flatMap(([k,s])=>get(s))).filter(r=>r[1]>=min));}
  counts('pairs','Räkna återkommande ordpar',s=>gram(words(s),2),2);
  counts('triples','Räkna återkommande treordsfraser',s=>gram(words(s),3),2);
  counts('sentence-ends','Kartlägg avslutningsord i meningar',s=>sentences(s).flatMap(t=>words(t).slice(-1)));
  counts('long-terms','Samla fackordskandidater med minst tolv bokstäver',s=>words(s).filter(v=>v.length>=12));
  counts('abbreviation','Inventera förkortningar skrivna med versaler',s=>s.match(/(?<!\p{L})[A-ZÅÄÖ]{2,8}(?!\p{L})/gu)||[]);
  counts('suffix','Räkna substantiv med vanliga abstrakta ändelser',s=>words(s).filter(w=>/(?:ning|heten|lighet|skap|tion)$/.test(w)));
  counts('has-digit','Inventera ord som blandar siffror och bokstäver',s=>(s.match(/[\p{L}\d-]+/gu)||[]).filter(v=>/\d/.test(v)&&/\p{L}/u.test(v)));
  counts('first-terms','Jämför inledande tvåordsfraser',s=>sentences(s).map(t=>words(t).slice(0,2).join(' ')).filter(Boolean));
  counts('polite','Samla formuleringar med kan, bör och måste',s=>s.match(/\b(?:kan|bör|måste)\s+\p{L}+/giu)||[]);
  counts('parentheticals','Samla förklaringar inom parentes',s=>[...s.matchAll(/\(([^()\n]{3,})\)/g)].map(v=>v[1]));
  function metric(id,label,get){study(id,label,items=>items.filter(([,s])=>s.trim()).map(([k,s])=>[k,...get(s)]));}
  metric('lexical','Mät andelen olika ord per textblock',s=>{const w=words(s);return [new Set(w).size,w.length,w.length?Math.round(100*new Set(w).size/w.length)+' %':'–'];});
  metric('lix','Beräkna läsbarhetsindex LIX per textblock',s=>{const w=words(s),n=sentences(s).length;return [w.length&&n?Math.round(w.length/n+100*w.filter(v=>v.length>6).length/w.length):'–'];});
  metric('longest-sentence','Visa den längsta meningen i varje textblock',s=>{const a=sentences(s).sort((a,b)=>words(b).length-words(a).length);return [words(a[0]||'').length,a[0]||''];});
  metric('spoken','Beräkna uppläsningstid vid 150 ord per minut',s=>[Math.ceil(words(s).length/2.5)+' s']);
  metric('sentence-median','Jämför medianlängd på meningar',s=>{const n=sentences(s).map(t=>words(t).length).sort((x,y)=>x-y);return [(n[Math.floor(n.length/2)]+n[Math.floor((n.length-1)/2)])/2||0,'ord'];});
  metric('first-last','Jämför första och sista meningen',s=>{const a=sentences(s);return [a[0],a.at(-1)];});
  metric('question-share','Visa andel frågor bland meningarna',s=>{const a=sentences(s);return [a.filter(v=>v.includes('?')).length+' av '+a.length];});
  metric('digits-share','Jämför täthet av numeriska uppgifter',s=>[(s.match(/\d+(?:[.,]\d+)?/g)||[]).length+' tal',words(s).length+' ord']);
  metric('passive','Granska möjliga passivformer på -des och -ades',s=>[words(s).filter(v=>v.length>4&&/des$/.test(v)).join(', ')||'–']);
  metric('char-limit','Visa kvarvarande tecken till 280 per textblock',s=>[280-[...s].length,'tecken kvar']);
  function inventory(id,label,test){study(id,label,items=>items.flatMap(([k,s])=>{const hits=sentences(s).filter(test);return hits.map(t=>[k,t]);}));}
  inventory('source-needed','Hitta meningar som tillskriver uppgifter en obestämd källa',s=>/enligt uppgift|studier visar|forskning visar|det sägs/i.test(s));
  inventory('hedges','Granska meningar med flera osäkerhetsord',s=>(s.match(/\b(?:kanske|möjligen|troligen|eventuellt|sannolikt)\b/gi)||[]).length>=2);
  inventory('double-condition','Granska meningar med flera villkorssatser',s=>(s.match(/\bom\b/gi)||[]).length>=2);
  inventory('sequence','Samla meningar som anger ordningsföljd',s=>/^(först|därefter|sedan|slutligen)\b/i.test(s));
  inventory('definition','Hämta meningar med definitioner',s=>/\b(?:betyder|innebär|definieras som|kallas för)\b/i.test(s));
  inventory('causality','Hämta meningar med orsakssamband',s=>/\b(?:eftersom|därför att|på grund av|leder till)\b/i.test(s));
  inventory('comparison','Hämta meningar med uttryckliga jämförelser',s=>/jämfört med|till skillnad från|liknar|i motsats till/i.test(s));
  inventory('conditions','Samla uttryckliga undantag',s=>/\butom\b|\bförutom\b|med undantag för|såvida inte/i.test(s));
  inventory('ref-forward','Lista framåtsyftande hänvisningar',s=>/se nedan|följande avsnitt|nästa kapitel|längre fram/i.test(s));
  inventory('ref-back','Lista bakåtsyftande hänvisningar',s=>/se ovan|föregående avsnitt|förra kapitlet|som tidigare nämnts/i.test(s));

  function numeric(id,label,fn){series.push({id,label,fn});}
  const sum=ns=>ns.reduce((s,v)=>s+v,0);
  const mean=ns=>sum(ns)/ns.length;
  const run=(ns,seed,step)=>{let state=seed;return ns.map((v,i)=>state=step(state,v,i));};
  function windowed(ns,size,fn){return ns.map((_,i)=>i+1<size?null:fn(ns.slice(i-size+1,i+1)));}
  numeric('running-sum','Beräkna löpande saldo från noll',ns=>run(ns,0,(s,n)=>s+n));
  numeric('remaining','Visa återstående summa efter varje post',ns=>run(ns,sum(ns),(s,n)=>s-n));
  numeric('forward-sum','Summera alla efterföljande värden inklusive aktuellt',ns=>run([...ns].reverse(),0,(s,n)=>s+n).reverse());
  numeric('mov-avg5','Beräkna femperioders glidande medelvärde',ns=>windowed(ns,5,mean));
  numeric('mov-range','Beräkna variationsbredd i treperiodsfönster',ns=>windowed(ns,3,w=>Math.max(...w)-Math.min(...w)));
  numeric('mov-sum','Summera de fyra senaste perioderna',ns=>windowed(ns,4,sum));
  numeric('mov-vol','Mät lokal spridning i fyra perioder',ns=>windowed(ns,4,w=>{const m=mean(w);return Math.sqrt(mean(w.map(x=>(x-m)**2)));}));
  numeric('weighted3','Beräkna viktat tremedel med tyngst vikt sist',ns=>windowed(ns,3,([a,b,c])=>(a+2*b+3*c)/6));
  numeric('momentum','Beräkna förändring över tre perioder',ns=>ns.map((v,i)=>i<3?null:v-ns[i-3]));
  numeric('base100','Indexera mot första värdet med bas 100',ns=>ns.map(v=>ns[0]?100*v/ns[0]:null));
  numeric('share-abs','Beräkna andel av absolut totalvolym',ns=>{const t=sum(ns.map(Math.abs));return ns.map(v=>t?100*Math.abs(v)/t:null);});
  numeric('minmax','Skala intervallet linjärt till 0–1',ns=>{const l=Math.min(...ns),d=Math.max(...ns)-l;return ns.map(v=>d?(v-l)/d:0);});
  numeric('signed-root','Komprimera skalan med teckenbevarande kvadratrot',ns=>ns.map(v=>Math.sign(v)*Math.sqrt(Math.abs(v))));
  numeric('log10','Ta tiologaritmen av positiva poster',ns=>ns.map(v=>v>0?Math.log10(v):null));
  numeric('squared-deviation','Visa kvadrerad avvikelse från medelvärdet',ns=>{const m=mean(ns);return ns.map(v=>(v-m)**2);});
  numeric('abs-change','Visa absolut förändring mellan grannar',ns=>ns.map((v,i)=>i?Math.abs(v-ns[i-1]):null));
  numeric('up-streak','Räkna längden på obruten uppgång',ns=>run(ns,0,(n,v,i)=>i&&v>ns[i-1]?n+1:0));
  numeric('down-streak','Räkna längden på obruten nedgång',ns=>run(ns,0,(n,v,i)=>i&&v<ns[i-1]?n+1:0));
  numeric('plateau','Räkna lika värden i följd',ns=>run(ns,0,(n,v,i)=>i&&v===ns[i-1]?n+1:1));
  numeric('signcross','Markera byte mellan positiva och negativa värden',ns=>ns.map((v,i)=>i&&v*ns[i-1]<0?1:0));
  numeric('peak','Markera lokala toppar mellan två lägre värden',ns=>ns.map((v,i)=>v>ns[i-1]&&v>ns[i+1]?1:0));
  numeric('trough','Markera lokala dalar mellan två högre värden',ns=>ns.map((v,i)=>v<ns[i-1]&&v<ns[i+1]?1:0));
  numeric('midpoints','Beräkna mittpunkt mellan grannvärden',ns=>ns.map((v,i)=>i?(v+ns[i-1])/2:null));
  numeric('cumulative-distance','Summera rörelsen oavsett riktning',ns=>run(ns,0,(s,v,i)=>i?s+Math.abs(v-ns[i-1]):0));
  numeric('trend','Beräkna linjär trend mot radnummer',ns=>{const x=(ns.length-1)/2,y=mean(ns),den=sum(ns.map((_,i)=>(i-x)**2)),slope=den?sum(ns.map((v,i)=>(v-y)*(i-x)))/den:0;return ns.map((_,i)=>y+slope*(i-x));});
  numeric('running-positive','Summera enbart positiva bidrag hittills',ns=>run(ns,0,(s,v)=>s+Math.max(0,v)));
  numeric('running-negative','Summera enbart negativa bidrag hittills',ns=>run(ns,0,(s,v)=>s+Math.min(0,v)));
  numeric('drawup','Visa uppgång från tidigare botten i procent',ns=>{let lo=Infinity;return ns.map(v=>{lo=Math.min(lo,v);return lo?(v-lo)/Math.abs(lo)*100:null;});});
  numeric('days-since-peak','Räkna perioder sedan senaste rekordvärde',ns=>{let high=-Infinity,last=0;return ns.map((v,i)=>{if(v>=high){high=v;last=i;}return i-last;});});
  numeric('quartile-group','Gruppera i kvartiler efter värdets position',ns=>{const sorted=[...ns].sort((a,b)=>a-b),map=new Map();sorted.forEach((v,i)=>{if(!map.has(v))map.set(v,Math.min(4,1+Math.floor(i*4/ns.length)));});return ns.map(v=>map.get(v));});
  function install(library,id,label,group,run){
    library.add('v16-'+id,label,group,run);library.entries.at(-1).release=16;
  }
  return {changes,studies,series,install,validDate,months,pad,words,frequency};
})();

