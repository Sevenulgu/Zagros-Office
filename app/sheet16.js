'use strict';
function installSheet16(library,{mapValues,read,literal}) {
  const W=Workbench16,C=SheetCalc;
  const add=(id,label,group,run)=>W.install(library,id,label,group,run);
  for(const e of W.changes)add(e.id,e.label,'Språk i textceller',a=>mapValues(a,'string',e.fn));
  function column(a){
    if(a.bounds().c1!==a.bounds().c2)throw Error('Markera en enda kolumn med källvärden.');
    const cells=read(a);
    if(cells.some(c=>c.error))throw Error('Källområdet innehåller formelfel.');
    return cells.map(c=>c.value);
  }
  function adjacent(a,values){
    SheetCommands.writable();const b=a.bounds(),changes={};
    if(b.c2>=16384)throw Error('Det behövs en ledig kolumn till höger.');
    values.forEach((v,i)=>{
      const k=C.address(b.r1+i,b.c2+1),old=a.sheet().cells[k];
      if(old&&(old.formula||old.value!=null))throw Error('Kolumnen till höger innehåller uppgifter. Välj ett område med tomma resultatceller.');
      changes[k]=literal(a,k,v);
    });
    a.updateCells(changes);
  }
  for(const e of W.series)add(e.id,e.label,'Talserie till kolumnen till höger',a=>{
    const ns=column(a);if(ns.some(n=>typeof n!=='number'||!Number.isFinite(n)))throw Error('Markera bara talceller, utan kolumnrubrik.');
    adjacent(a,e.fn(ns));
  });
  const day=86400000;
  function dateFrom(v,system1904){
    if(typeof v==='number'&&Number.isFinite(v)){
      const n=Math.floor(v);
      if(n<0||(!system1904&&n===60))throw Error('Datumserien innehåller ett ogiltigt serienummer.');
      const d=new Date((system1904?Date.UTC(1904,0,1):Date.UTC(1899,11,31))+(n-(!system1904&&n>60?1:0))*day);
      if(!Number.isFinite(d.valueOf())||d.getUTCFullYear()>9999)throw Error('Datumet ligger utanför det stödda intervallet.');return d;
    }
    const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(String(v).trim()),d=m&&W.validDate(+m[1],+m[2],+m[3]);
    if(!d)throw Error('Använd datum som ÅÅÅÅ-MM-DD eller kalkylbladets datumserienummer.');return d;
  }
  const y=d=>d.getUTCFullYear(),m=d=>d.getUTCMonth(),n=d=>d.getUTCDate();
  const make=(d,mo,dd)=>new Date(Date.UTC(y(d),mo,dd));
  const shift=(d,delta)=>new Date(+d+delta*day);
  const iso=d=>d.toISOString().slice(0,10);
  const weekday=d=>(d.getUTCDay()+6)%7+1;
  function week(d){const th=shift(d,4-weekday(d)),year=y(th),start=new Date(Date.UTC(year,0,1));return {year,num:1+Math.floor((th-start)/day/7)};}
  const dates=[
    ['iso-week','Hämta ISO-veckonummer',d=>week(d).num],
    ['week-year','Hämta ISO-veckans år',d=>week(d).year],
    ['week-key','Bygg veckonyckel för sortering',d=>week(d).year+'-W'+W.pad(week(d).num)],
    ['week-monday','Räkna fram måndagen i samma vecka',d=>iso(shift(d,1-weekday(d)))],
    ['week-sunday','Räkna fram söndagen i samma vecka',d=>iso(shift(d,7-weekday(d)))],
    ['weekday-num','Numrera veckodag med måndag som ett',weekday],
    ['weekday-name','Skriv veckodagens svenska namn',d=>['måndag','tisdag','onsdag','torsdag','fredag','lördag','söndag'][weekday(d)-1]],
    ['day-type','Klassificera datum som vardag eller helg',d=>weekday(d)>5?'Helg':'Vardag'],
    ['next-weekday','Räkna fram nästa måndag–fredag',d=>iso(shift(d,weekday(d)===5?3:weekday(d)===6?2:1))],
    ['prev-weekday','Räkna fram föregående måndag–fredag',d=>iso(shift(d,weekday(d)===1?3:weekday(d)===7?2:1))],
    ['day-year','Beräkna dagnummer inom året',d=>1+(d-make(d,0,1))/day],
    ['remaining-year','Beräkna antal dagar kvar efter datumet i året',d=>(make(d,11,31)-d)/day],
    ['month-open','Räkna fram månadens första dag',d=>iso(make(d,m(d),1))],
    ['month-close','Räkna fram månadens sista dag',d=>iso(make(d,m(d)+1,0))],
    ['month-length','Beräkna månadens längd',d=>n(make(d,m(d)+1,0))],
    ['month-left','Beräkna dagar kvar efter datumet i månaden',d=>n(make(d,m(d)+1,0))-n(d)],
    ['month-key','Bygg månadsnyckel för grupperingar',d=>iso(d).slice(0,7)],
    ['month-share','Visa passerad andel av månaden i procent',d=>Math.round(10000*n(d)/n(make(d,m(d)+1,0)))/100],
    ['weekday-occurrence','Numrera veckodagens förekomst inom månaden',d=>Math.ceil(n(d)/7)],
    ['quarter-start','Räkna fram kvartalets första dag',d=>iso(make(d,3*Math.floor(m(d)/3),1))],
    ['quarter-end','Räkna fram kvartalets sista dag',d=>iso(make(d,3*(Math.floor(m(d)/3)+1),0))],
    ['quarter-day','Beräkna dagnummer inom kvartalet',d=>1+(d-make(d,3*Math.floor(m(d)/3),1))/day],
    ['half','Gruppera datum efter kalenderhalvår',d=>y(d)+' H'+(m(d)<6?1:2)],
    ['season','Gruppera kalenderdatum efter årstid',d=>['Vinter','Vår','Sommar','Höst'][Math.floor((m(d)+1)%12/3)]],
    ['schoolyear','Beräkna läsårsnyckel med start i augusti',d=>{const start=y(d)-(m(d)<7?1:0);return start+'/'+String(start+1).slice(-2);}],
    ['leap','Kontrollera om kalenderåret är skottår',d=>n(make(d,2,0))===29?'Ja':'Nej'],
    ['friday','Räkna fram fredagen i samma vecka',d=>iso(shift(d,5-weekday(d)))],
    ['last-workday','Hitta sista måndag–fredag i månaden',d=>{const end=make(d,m(d)+1,0);return iso(shift(end,-Math.max(0,weekday(end)-5)));}],
    ['first-workday','Hitta första måndag–fredag i månaden',d=>{const first=make(d,m(d),1),w=weekday(first);return iso(shift(first,w>5?8-w:0));}],
    ['unix-day','Omvandla datum till dagar sedan 1970-01-01',d=>Math.floor(+d/day)]
  ];
  for(const [id,label,convert] of dates)add('date-'+id,label,'Datum till kolumnen till höger',a=>adjacent(a,column(a).map(v=>v==null||v===''?null:convert(dateFrom(v,a.model().date1904)))));
  function matrix(a){
    const b=a.bounds(),width=b.c2-b.c1+1,rows=[],cells=read(a);
    for(let i=0;i<cells.length;i+=width)rows.push(cells.slice(i,i+width));
    return rows;
  }
  const str=x=>x.error||String(x.value??'');
  const nums=r=>r.filter(c=>!c.error&&typeof c.value==='number').map(c=>c.value);
  const sum=ns=>ns.reduce((s,v)=>s+v,0);
  const unique=arr=>[...new Set(arr)];
  function report(id,label,fn){add(id,label,'Kvalitetskontroll av område',a=>Productivity.results(label,fn(matrix(a))));}
  report('shape','Visa markeringens storlek och innehållstäthet',r=>{const all=r.flat();return [['Rader',r.length],['Kolumner',r[0].length],['Ifyllda',all.filter(c=>c.value!=null||c.error).length],['Formler',all.filter(c=>c.c.formula).length]];});
  report('types','Kartlägg datatyper per kolumn',r=>r[0].map((c,i)=>[c.k.replace(/\d+$/,''),...W.frequency(r.map(row=>{const x=row[i];return x.error?'fel':x.value==null?'tom':({string:'text',number:'tal',boolean:'logiskt'})[typeof x.value]||'annat';})).map(([k,n])=>k+' '+n)]));
  report('case-conflicts','Hitta etiketter som bara skiljer sig i skiftläge',r=>[...Map.groupBy(r.flat().filter(c=>typeof c.value==='string'),c=>c.value.toLocaleLowerCase('sv'))].flatMap(([k,v])=>{const variants=unique(v.map(str));return variants.length>1?[[k,variants.join(' / ')]]:[];}));
  report('edge-space','Lista celler med blanksteg vid kanten',r=>r.flat().filter(c=>typeof c.value==='string'&&c.value!==c.value.trim()).map(c=>[c.k,c.value]));
  report('invisible','Lista celler med osynliga avgränsare',r=>r.flat().filter(c=>/[\u200b\u00ad\u2060\t]/.test(str(c))).map(c=>[c.k,str(c)]));
  report('multiline','Lista celler med flera textrader',r=>r.flat().filter(c=>str(c).includes('\n')).map(c=>[c.k,str(c).split('\n').length]));
  report('precision','Hitta heltalstext över femton siffror',r=>r.flat().filter(c=>typeof c.value==='string'&&/^\d{16,}$/.test(c.value)).map(c=>[c.k,c.value]));
  report('leading','Hitta koder med betydelsebärande inledande nollor',r=>r.flat().filter(c=>typeof c.value==='string'&&/^0\d+$/.test(c.value)).map(c=>[c.k,c.value]));
  report('header-duplicate','Hitta dubbletter i markeringsområdets rubrikrad',r=>W.frequency(r[0].map(c=>str(c).trim().toLowerCase()).filter(Boolean)).filter(v=>v[1]>1));
  report('empty-columns','Identifiera helt tomma kolumner i markeringen',r=>r[0].flatMap((c,i)=>r.every(row=>row[i].value==null&&!row[i].error&&!row[i].c.formula)?[[c.k,r.at(-1)[i].k]]:[]));
  report('empty-rows','Identifiera helt tomma rader i markeringen',r=>r.filter(row=>row.every(c=>c.value==null&&!c.error&&!c.c.formula)).map(row=>[row[0].k,row.at(-1).k]));
  report('key-clash','Hitta konflikter i andra kolumnen för samma nyckel',r=>{if(r[0].length<2)throw Error('Markera minst två kolumner.');return [...Map.groupBy(r,row=>str(row[0]))].flatMap(([k,rows])=>{const vals=unique(rows.map(row=>str(row[1])));return vals.length>1?[[k,vals.join(' / ')]]:[];});});
  report('row-balance','Kontrollera om radens sista tal motsvarar delsumman',r=>r.flatMap(row=>{const v=nums(row);if(v.length!==row.length||v.length<2)return [];const delta=sum(v.slice(0,-1))-v.at(-1);return [[row[0].k,Math.abs(delta)<1e-9?'Stämmer':'Avvikelse',delta]];}));
  report('unique-count','Räkna distinkta värden per kolumn',r=>r[0].map((c,i)=>[c.k,unique(r.map(row=>row[i].value).filter(v=>v!=null)).length]));
  report('formula-ratio','Jämför andelen formelceller per rad',r=>r.map(row=>[row[0].k,Math.round(100*row.filter(c=>c.c.formula).length/row.length)+' %']));
  report('fraction-range','Hitta tal utanför intervallet för andelar 0–1',r=>r.flat().filter(c=>typeof c.value==='number'&&(c.value<0||c.value>1)).map(c=>[c.k,c.value]));
  report('integer-check','Lista decimalvärden i ett förväntat heltalsområde',r=>r.flat().filter(c=>typeof c.value==='number'&&!Number.isInteger(c.value)).map(c=>[c.k,c.value]));
  report('adjacent-columns','Jämför de två första kolumnerna rad för rad',r=>{if(r[0].length<2)throw Error('Markera två kolumner.');return r.filter(([a,b])=>a.error!==b.error||a.value!==b.value).map(([a,b])=>[a.k,str(a),b.k,str(b)]);});
  report('descending','Hitta brott i stigande ordning per kolumn',r=>r[0].flatMap((c,i)=>r.slice(1).flatMap((row,j)=>{const a=r[j][i],b=row[i];return typeof a.value==='number'&&typeof b.value==='number'&&b.value<a.value?[[a.k,a.value,b.k,b.value]]:[];})));
  report('blank-key','Hitta poster som har data men saknar nyckel',r=>r.filter(row=>!str(row[0]).trim()&&row.slice(1).some(c=>str(c).trim())).map(row=>[row[0].k,...row.slice(1).map(str)]));
}

