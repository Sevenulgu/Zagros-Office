'use strict';
const OfficeTables19=(function tables19(){
  const entries=[],sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length;
  const unique=a=>[...new Set(a)],asc=a=>[...a].sort((x,y)=>x-y),txt=v=>String(v??'').trim();
  const groups=(xs,fn)=>Map.groupBy(xs,fn);
  function num(v){const s=txt(v).replace(/[\u00a0\u202f ]/g,'').replace(',','.');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(+s))throw Error('Värdekolumnen behöver innehålla tal.');return +s;}
  function q(a,p){const s=asc(a),i=(s.length-1)*p,k=Math.floor(i);return s[k]+(s[Math.ceil(i)]-s[k])*(i-k);}
  function variance(a,sample=false){if(a.length<=Number(sample))return '';const m=avg(a);return sum(a.map(x=>(x-m)**2))/(a.length-Number(sample));}
  const mode=a=>{const m=groups(a,x=>x),n=Math.max(...[...m.values()].map(x=>x.length));return [...m].filter(([,rs])=>rs.length===n).map(([v])=>v).join(' / ');};
  function register(category,label,fields,sample,run,wide=false){entries.push({category,label,fields,sample,run,wide});}
  const pivots=[
    ['summa',sum],['antal poster',a=>a.length],['medelvärde',avg],['median',a=>q(a,.5)],['minimum',a=>Math.min(...a)],['maximum',a=>Math.max(...a)],['variationsbredd',a=>Math.max(...a)-Math.min(...a)],['antal distinkta värden',a=>new Set(a).size],['typvärde',mode],
    ['undre kvartil',a=>q(a,.25)],['övre kvartil',a=>q(a,.75)],['kvartilavstånd',a=>q(a,.75)-q(a,.25)],['stickprovsvarians',a=>variance(a,true)],['populationsvarians',a=>variance(a)],
    ['stickprovets standardavvikelse',a=>a.length>1?Math.sqrt(variance(a,true)):''],['populationens standardavvikelse',a=>Math.sqrt(variance(a))],
    ['absolut medelavvikelse',a=>{const m=avg(a);return avg(a.map(x=>Math.abs(x-m)));}],['medianabsolutavvikelse',a=>{const m=q(a,.5);return q(a.map(x=>Math.abs(x-m)),.5);}],
    ['kvadratsumma',a=>sum(a.map(x=>x*x))],['effektivvärde',a=>Math.sqrt(avg(a.map(x=>x*x)))],['antal nollvärden',a=>a.filter(x=>x===0).length],
    ['andel positiva värden (%)',a=>100*a.filter(x=>x>0).length/a.length],['summa av negativa poster',a=>sum(a.filter(x=>x<0))],['nettoförändring i radordning',a=>a.at(-1)-a[0]],['variationskoefficient (%)',a=>avg(a)?100*Math.sqrt(variance(a))/Math.abs(avg(a)):'']
  ];
  for(const [label,measure] of pivots)register('Pivåanalys','Korstabell med '+label,['Radgrupp','Kolumngrupp','Värde'],[['Nord','Vår',8],['Nord','Vår',12],['Nord','Höst',10],['Syd','Höst',9]],(h,rs)=>{
    const byRow=groups(rs,r=>txt(r[0])),cols=unique(rs.map(r=>txt(r[1])));
    if(byRow.has('')||cols.includes(''))throw Error('Ange både radgrupp och kolumngrupp på varje rad.');
    if(cols.length>24)throw Error('Välj högst 24 kolumngrupper.');
    return [[h[0],...cols],...[...byRow].map(([k,rows])=>{const g=groups(rows,r=>txt(r[1]));return [k,...cols.map(c=>g.has(c)?measure(g.get(c).map(r=>num(r[2]))):'')];})];
  });
  const cumul=(a,start,fn)=>{let n=start;return a.map((v,i)=>n=fn(n,v,i));};
  const rolling=(a,fn)=>a.map((_,i)=>i<2?'':fn(a.slice(i-2,i+1)));
  const series=[
    ['Ackumulerat saldo',a=>cumul(a,0,(x,y)=>x+y)],['Löpande medelvärde',a=>cumul(a,0,(s,x,i)=>s+(x-s)/(i+1))],
    ['Högsta värde hittills',a=>cumul(a,-Infinity,(s,x)=>Math.max(s,x))],['Lägsta värde hittills',a=>cumul(a,Infinity,(s,x)=>Math.min(s,x))],
    ['Föregående periods värde',a=>a.map((_,i)=>a[i-1]??'')],['Följande periods värde',a=>a.map((_,i)=>a[i+1]??'')],
    ['Förändring mot föregående period',a=>a.map((v,i)=>i?v-a[i-1]:'')],['Procentuell periodförändring',a=>a.map((v,i)=>i&&a[i-1]?100*(v/a[i-1]-1):'')],
    ['Basindex för en tidsserie',a=>a.map(v=>a[0]?100*v/a[0]:'')],['Avstånd till tidigare topp',a=>{let top=-Infinity;return a.map(v=>{top=Math.max(v,top);return v-top;});}],
    ['Glidande treperiodersmedel',a=>rolling(a,avg)],['Glidande treperiodersmedian',a=>rolling(a,r=>q(r,.5))],['Glidande treperiodersspann',a=>rolling(a,r=>Math.max(...r)-Math.min(...r))],
    ['Glidande treperiodersspridning',a=>rolling(a,r=>Math.sqrt(variance(r)))],['Glidande viktning mot senaste perioden',a=>rolling(a,r=>(r[0]+2*r[1]+3*r[2])/6)],
    ['Förändring av förändringstakten',a=>a.map((v,i)=>i>1?v-2*a[i-1]+a[i-2]:'')],['Antal stigande perioder i följd',a=>cumul(a,0,(s,v,i)=>i&&v>a[i-1]?s+1:0)],
    ['Antal oförändrade perioder i följd',a=>cumul(a,0,(s,v,i)=>i&&v===a[i-1]?s+1:0)],
    ['Rang med delad placering',a=>{const r=asc(a).reverse();return a.map(v=>1+r.indexOf(v));}],['Tät rang utan luckor',a=>{const r=asc(unique(a)).reverse();return a.map(v=>1+r.indexOf(v));}],
    ['Andel av seriens nettosumma',a=>{const s=sum(a);return a.map(v=>s?100*v/s:'');}],['Ackumulerad andel av serien',a=>{const s=sum(a);return cumul(a,0,(p,v)=>p+v).map(v=>s?100*v/s:'');}],
    ['Återstående summa efter varje period',a=>cumul(a,sum(a),(p,v)=>p-v)],['Min–max-normalisering av en serie',a=>{const lo=Math.min(...a),w=Math.max(...a)-lo;return a.map(v=>w?(v-lo)/w:0);}],
    ['Perioder utanför kvartilstaketen',a=>{const lo=q(a,.25),hi=q(a,.75),d=1.5*(hi-lo);return a.map(v=>v<lo-d?'Låg':v>hi+d?'Hög':'Inom intervallet');}]
  ];
  for(const [label,calc] of series)register('Tidsserier',label,['Period','Värde'],[['Mån',10],['Tis',14],['Ons',12],['Tor',15]],(h,rs)=>{const ns=calc(rs.map(r=>num(r[1])));return [[...h,label],...rs.map((r,i)=>[...r,ns[i]])];});
  const sig=r=>JSON.stringify(r.map(txt)), rowGroups=rs=>groups(rs,sig), keyGroups=rs=>groups(rs,r=>txt(r[0]));
  const queries=[
    ['Avpivotera kolumner till egenskap och värde',(h,rs)=>[[h[0],'Egenskap','Värde'],...rs.flatMap(r=>h.slice(1).map((s,i)=>[r[0],s,r[i+1]]))]],
    ['Transponera poster och fältnamn',(h,rs)=>{if(rs.length>30)throw Error('Transponering stöder upp till 30 poster.');return h.map((s,i)=>[s,...rs.map(r=>r[i])]);}],
    ['Tilldela stabila postnummer',(h,rs)=>[['Postnummer',...h],...rs.map((r,i)=>[i+1,...r])]],
    ['Behåll första förekomsten av varje hel post',(h,rs)=>[h,...[...rowGroups(rs).values()].map(a=>a[0])]],
    ['Lista samtliga förekomster av dubblettposter',(h,rs)=>{const m=rowGroups(rs);return [h,...rs.filter(r=>m.get(sig(r)).length>1)];}],
    ['Ta endast ut poster utan dubbletter',(h,rs)=>[h,...[...rowGroups(rs).values()].filter(a=>a.length===1).flat()]],
    ['Räkna förekomster per hel post',(h,rs)=>[[...h,'Antal'],...[...rowGroups(rs).values()].map(a=>[...a[0],a.length])]],
    ['Skapa utdrag med fullständiga poster',(h,rs)=>[h,...rs.filter(r=>r.every(v=>txt(v)))]],
    ['Visa vilka fält som saknas på varje ofullständig rad',(h,rs)=>[[...h,'Saknade fält'],...rs.filter(r=>r.some(v=>!txt(v))).map(r=>[...r,h.filter((_,i)=>!txt(r[i])).join(', ')])]],
    ['Fyll tomrum från föregående post i en kopia',(h,rs)=>{const last=[];return [h,...rs.map(r=>r.map((v,i)=>txt(v)?(last[i]=v):last[i]??''))];}],
    ['Fyll tomrum från efterföljande post i en kopia',(h,rs)=>{const last=[];return [h,...[...rs].reverse().map(r=>r.map((v,i)=>txt(v)?(last[i]=v):last[i]??'')).reverse()];}],
    ['Numrera poster inom varje nyckelgrupp',(h,rs)=>{const m=new Map();return [[...h,'Nummer inom grupp'],...rs.map(r=>{const s=txt(r[0]),n=(m.get(s)||0)+1;m.set(s,n);return [...r,n];})];}],
    ['Ta ut första posten per nyckel',(h,rs)=>[h,...[...keyGroups(rs).values()].map(a=>a[0])]],['Ta ut sista posten per nyckel',(h,rs)=>[h,...[...keyGroups(rs).values()].map(a=>a.at(-1))]],
    ['Hitta motstridiga fält för samma nyckel',(h,rs)=>[[h[0],'Fält'],...[...keyGroups(rs)].map(([k,a])=>[k,h.slice(1).filter((_,i)=>unique(a.map(r=>txt(r[i+1]))).length>1).join(', ')]).filter(r=>r[1])]],
    ['Skapa värdeordbok för tabellkolumner',(h,rs)=>[['Fält','Värde'],...h.flatMap((s,i)=>unique(rs.map(r=>txt(r[i])).filter(Boolean)).map(v=>[s,v]))]],
    ['Profilera ifyllda, tomma och unika kolumnvärden',(h,rs)=>[['Fält','Ifyllda','Tomma','Unika'],...h.map((s,i)=>{const a=rs.map(r=>txt(r[i])).filter(Boolean);return [s,a.length,rs.length-a.length,unique(a).length];})]],
    ['Mät kortaste och längsta värde per kolumn',(h,rs)=>[['Fält','Minsta längd','Största längd'],...h.map((s,i)=>{const ns=rs.map(r=>[...txt(r[i])].length);return [s,Math.min(...ns),Math.max(...ns)];})]],
    ['Bryt ut postnummer, fältnamn och värde',(h,rs)=>[['Post','Fält','Värde'],...rs.flatMap((r,i)=>r.map((v,j)=>[i+1,h[j],v]))]],
    ['Sortera på två nyckelkolumner i en kopia',(h,rs)=>[h,...[...rs].sort((a,b)=>txt(a[0]).localeCompare(txt(b[0]),'sv',{numeric:true})||txt(a[1]).localeCompare(txt(b[1]),'sv',{numeric:true}))]],
    ['Komprimera identiska poster i följd',(h,rs)=>{const out=[];for(const r of rs){const v=out.at(-1);if(v&&sig(v.slice(0,-1))===sig(r))v[v.length-1]++;else out.push([...r,1]);}return [[...h,'Följdlängd'],...out];}],
    ['Visa fältändringar mellan intilliggande poster',(h,rs)=>[['Post','Fält','Före','Efter'],...rs.slice(1).flatMap((r,i)=>h.flatMap((s,j)=>txt(r[j])===txt(rs[i][j])?[]:[[i+2,s,rs[i][j],r[j]]]))]],
    ['Uteslut helt tomma kolumner ur utdrag',(h,rs)=>{const cols=h.map((_,i)=>i).filter(i=>rs.some(r=>txt(r[i])));return [h,...rs].map(r=>cols.map(i=>r[i]));}],
    ['Inventera konstanta värden i tabellen',(h,rs)=>[['Fält','Konstant'],...h.flatMap((s,i)=>rs.every(r=>txt(r[i])===txt(rs[0][i]))?[[s,rs[0][i]]]:[])]],
    ['Samla unika fältvärden per huvudnyckel',(h,rs)=>[h,...[...keyGroups(rs)].map(([k,a])=>[k,...h.slice(1).map((_,i)=>unique(a.map(r=>txt(r[i+1])).filter(Boolean)).join(', '))])]]
  ];
  for(const [label,run] of queries)register('Omforma tabeller',label,['Namn','Region','Termin'],[['Ada','Nord','Vår'],['Bo','Syd','Höst'],['Ada','Nord','Vår'],['Ada','','Höst']],run,true);
  const distinct=a=>unique(a.filter(Boolean)),column=(s,a)=>[[s],...a.map(v=>[v])],freq=a=>groups(a.filter(Boolean),v=>v),len=(m,k)=>m.get(k)?.length||0;
  const pairs=[
    ['Gemensamma nycklar i två register',(a,b)=>column('Nyckel',distinct(a).filter(v=>b.includes(v)))],
    ['Avstämning av saknade nycklar i andra registret',(a,b)=>column('Endast A',distinct(a).filter(v=>!b.includes(v)))],
    ['Jämför nycklarnas längder i motsvarande rader',(a,b)=>[['Rad','Längd A','Längd B','Skillnad'],...a.map((v,i)=>[i+1,[...v].length,[...b[i]].length,[...v].length-[...b[i]].length])]],
    ['Samla nycklar från två register i en unik kolumn',(a,b)=>column('Nyckel',distinct([...a,...b]))],
    ['Avstämningslista för ensidiga nycklar',(a,b)=>[['Nyckel','Källa'],...distinct(a).filter(v=>!b.includes(v)).map(v=>[v,'A']),...distinct(b).filter(v=>!a.includes(v)).map(v=>[v,'B'])]],
    ['Jämför antal registreringar per nyckel',(a,b)=>{const x=freq(a),y=freq(b);return [['Nyckel','Antal A','Antal B','Skillnad'],...distinct([...a,...b]).map(v=>[v,len(x,v),len(y,v),len(x,v)-len(y,v)])];}],
    ['Slå upp första matchens radnummer',(a,b)=>[['Nyckel','Rad i B'],...a.map(v=>[v,v&&b.includes(v)?b.indexOf(v)+1:''])]],
    ['Lista alla matchande radnummer per nyckel',(a,b)=>[['Nyckel','Rader i B'],...distinct(a).map(v=>[v,b.flatMap((s,i)=>v===s?[i+1]:[]).join(', ')])]],
    ['Jämför nycklar på motsvarande rader',(a,b)=>[['Rad','A','B','Resultat'],...a.map((v,i)=>[i+1,v,b[i],v===b[i]?'Lika':'Olika'])]],
    ['Identifiera flyttade unika nycklar',(a,b)=>{const x=freq(a),y=freq(b);return [['Nyckel','Från','Till'],...distinct(a).filter(v=>len(x,v)===1&&len(y,v)===1&&a.indexOf(v)!==b.indexOf(v)).map(v=>[v,a.indexOf(v)+1,b.indexOf(v)+1])];}],
    ['Skapa tvåvägsregister för motsvarigheter',(a,b)=>[['Från','Till','Riktning'],...a.flatMap((v,i)=>v&&b[i]?[[v,b[i],'A till B'],[b[i],v,'B till A']]:[])]],
    ['Hitta flertydiga uppslag i nyckeltabell',(a,b)=>[['Nyckel','Möjliga svar'],...distinct(a).map(v=>[v,distinct(b.filter((_,i)=>a[i]===v))]).filter(r=>r[1].length>1).map(([v,rs])=>[v,rs.join(', ')])]],
    ['Fläta samman två register växelvis',(a,b)=>column('Värde',a.flatMap((v,i)=>[v,b[i]]).filter(Boolean))],
    ['Räkna frekvens för riktade par',(a,b)=>[['Från','Till','Antal'],...[...rowGroups(a.map((v,i)=>[v,b[i]] )).values()].map(rs=>[...rs[0],rs.length])]],
    ['Hitta ömsesidiga relationer',(a,b)=>{const seen=new Set(a.map((v,i)=>sig([v,b[i]])));return [['Part A','Part B'],...[...seen].map(JSON.parse).filter(([v,w])=>v&&v<w&&seen.has(sig([w,v])))];}],
    ['Lista självrefererande poster',(a,b)=>[['Rad','Nyckel'],...a.flatMap((v,i)=>v&&v===b[i]?[[i+1,v]]:[])]],
    ['Inventera noder som bara är mål',(a,b)=>column('Slutnod',distinct(b).filter(v=>!a.includes(v)))],
    ['Identifiera på varandra följande länkar',(a,b)=>[['Start','Via','Slut'],...a.flatMap((v,i)=>a.flatMap((w,j)=>i!==j&&v&&w&&b[j]&&w===b[i]?[[v,w,b[j]]]:[]))]],
    ['Räkna nodernas inkommande och utgående relationer',(a,b)=>{const x=freq(a),y=freq(b);return [['Nod','In','Ut'],...distinct([...a,...b]).map(v=>[v,len(y,v),len(x,v)])];}],
    ['Identifiera förgreningar i en arbetsgång',(a,b)=>[['Steg','Antal nästa steg'],...distinct(a).map(v=>[v,distinct(b.filter((_,i)=>a[i]===v)).length]).filter(r=>r[1]>1)]],
    ['Identifiera steg där flera flöden möts',(a,b)=>[['Steg','Föregående steg'],...distinct(b).map(v=>[v,distinct(a.filter((_,i)=>b[i]===v))]).filter(r=>r[1].length>1).map(([v,rs])=>[v,rs.join(', ')])]],
    ['Beräkna överlappningsgrad för två register',(a,b)=>{const both=distinct(a).filter(v=>b.includes(v)),all=distinct([...a,...b]);return [['Mått','Värde'],['Gemensamma',both.length],['Samtliga',all.length],['Överlappning (%)',all.length?100*both.length/all.length:0]];}],
    ['Samla olika skiftlägen av samma nyckel',(a,b)=>[['Nyckel','Skrivsätt'],...[...groups(distinct([...a,...b]),v=>v.toLocaleLowerCase('sv'))].filter(([,rs])=>rs.length>1).map(([v,rs])=>[v,rs.join(' / ')])]],
    ['Jämför rangordning för gemensamma nycklar',(a,b)=>{const x=distinct(a).filter(v=>b.includes(v)),y=distinct(b).filter(v=>a.includes(v));return [['Nyckel','Rang A','Rang B','Förskjutning'],...x.map((v,i)=>[v,i+1,y.indexOf(v)+1,y.indexOf(v)-i])];}],
    ['Matcha dubbletter en mot en i radordning',(a,b)=>{const used=new Set();return [['A-rad','Nyckel','B-rad'],...a.map((v,i)=>{const j=b.findIndex((s,k)=>v&&s===v&&!used.has(k));if(j>=0)used.add(j);return [i+1,v,j<0?'':j+1];})];}]
  ];
  for(const [label,fn] of pairs)register('Register och relationer',label,['Lista A','Lista B'],[['Ada','Bo'],['Bo','Cia'],['Ada','Ada'],['Cia','Dan']],(h,rs)=>fn(rs.map(r=>txt(r[0])),rs.map(r=>txt(r[1]))));
  return entries;
})();
