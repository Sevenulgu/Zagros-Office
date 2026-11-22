'use strict';
const SheetProductivity = (() => {
  const library=Productivity.registry(), add=library.add, C=SheetCalc;
  const keys=a=>C.enumerate(a.start(),a.end());
  const ordered=values=>[...values].sort((a,b)=>a-b);
  const quantile=(values,p)=>{const s=ordered(values),i=(s.length-1)*p,j=Math.floor(i);return s[j]+(s[Math.ceil(i)]-s[j])*(i-j);};
  const total=values=>values.reduce((s,n)=>s+n,0);
  const average=values=>total(values)/values.length;
  function write(a,patches) {
    if(!Object.keys(patches).length) return notify('Inga tillämpliga celler ändrades.');
    a.updateCells(patches);
  }
  function literal(a,k,v) {
    if(typeof v==='number'&&!Number.isFinite(v))throw Error('Resultatet ligger utanför tillåtet talområde.');
    if(typeof v==='string'&&v.length>32767)throw Error('Celltexten är för lång.');
    const original=a.sheet().cells[k]||{};
    return {value:v,style:original.style||0,fmt:original.fmt,edited:true};
  }
  function mapValues(a,type,fn) {
    SheetCommands.writable();const patches={};
    for (const k of keys(a)) {
      const c=a.sheet().cells[k];if(!c||c.formula||c.type==='e'||typeof c.value!==type)continue;
      const v=fn(c.value,k);
      if(v!==c.value)patches[k]=literal(a,k,v);
    }
    write(a,patches);
  }
  for(const entry of Productivity.transforms)
    add(entry.id,entry.label,'Textceller i markeringen',a=>mapValues(a,'string',entry.fn));
  function read(a) {
    const calc=C.engine(a.model()),s=a.sheet();
    return keys(a).map(k=>({k,c:s.cells[k]||{},...calc(s,k)}));
  }
  for(const entry of Productivity.finders)
    add(entry.id,entry.label,'Hämta ur markerade celler',a=>Productivity.scan(entry,read(a).map(r=>[r.k,r.value])));
  function numeric(id,label,fn) {add(id,label,'Räkna om talceller',a=>mapValues(a,'number',fn));}
  function parameter(id,label,field,initial,fn,validate=()=>true) {
    add(id,label,'Räkna om talceller',a=>{
      SheetCommands.writable();const f=Edit.textbox(String(initial));f.required=true;
      Edit.form(label,[[field,f]],value=>{const n=Number(value.trim().replace(',','.'));if(!value.trim()||!Number.isFinite(n)||!validate(n))throw Error('Ange ett giltigt tal för omräkningen.');
        mapValues(a,'number',v=>fn(v,n));
      },'Räkna om','Ändrar endast tal som är inskrivna i markeringen. Formler behålls.');
    });
  }
  parameter('tax-add','Lägg på moms','Momssats (%)',25,(v,n)=>v*(1+n/100),n=>n>=0);
  parameter('tax-net','Räkna tillbaka till pris före moms','Momssats (%)',25,(v,n)=>v/(1+n/100),n=>n>=0);
  parameter('discount','Dra av rabatt','Rabatt (%)',10,(v,n)=>v*(1-n/100),n=>n>=0&&n<=100);
  parameter('exchange','Omvandla belopp med valutakurs','Målvaluta per enhet källvaluta',1,(v,n)=>v*n,n=>n>0);
  parameter('pack','Runda upp till förpackningsstorlek','Antal per förpackning',12,(v,n)=>Math.ceil(v/n)*n,n=>n>0);
  parameter('budget','Räkna återstående belopp mot samma budget','Budget',1000,(v,n)=>n-v);
  parameter('goal','Gör om utfall till andel av målet','Målvärde',100,(v,n)=>v/n,n=>n!==0);
  parameter('offset','Justera alla tal med ett tillägg','Tillägg (kan vara negativt)',1,(v,n)=>v+n);
  parameter('cap','Begränsa tal uppåt till ett tak','Högsta värde',100,Math.min);
  parameter('floor','Höj tal som ligger under lägsta nivå','Lägsta värde',0,Math.max);
  parameter('minutes-pay','Omvandla arbetsminuter till lönekostnad','Timkostnad',250,(v,n)=>v*n/60,n=>n>=0);
  parameter('speed','Omvandla kilometer till restid i minuter','Hastighet (km/h)',60,(v,n)=>60*v/n,n=>n>0);
  numeric('minutes-day','Gör minuter till dygnsandel för tidsformat',v=>v/1440);
  numeric('hour-min','Gör decimaltimmar till hela minuter',v=>Math.round(v*60));
  numeric('fahrenheit','Omvandla Fahrenheit till Celsius',v=>(v-32)*5/9);
  numeric('celsius','Omvandla Celsius till Fahrenheit',v=>v*9/5+32);
  numeric('basis','Gör räntepunkter till decimaltal',v=>v/10000);
  numeric('sign','Vänd bokföringstecken på talbelopp',v=>-v);
  numeric('positive','Gör negativa belopp positiva',v=>Math.abs(v));
  numeric('swe-round','Öresavrunda till närmaste hela krona',v=>Math.sign(v)*Math.round(Math.abs(v)));
  function report(id,label,fn) {add(id,label,'Analysera markeringen',a=>Productivity.results(label,fn(read(a))));}
  const numbers=r=>r.filter(v=>typeof v.value==='number'&&!v.error);
  const freq=r=>Map.groupBy(r.filter(v=>v.value!=null&&v.value!==''&&!v.error),v=>v.value);
  const values=r=>numbers(r).map(v=>v.value);
  const fmt=n=>Number.isFinite(n)?n.toLocaleString('sv',{maximumFractionDigits:6}):'–';
  report('outliers','Lista avvikare med kvartilavstånd',r=>{const v=values(r);if(v.length<4)return [];const l=quantile(v,.25),h=quantile(v,.75),d=(h-l)*1.5;return numbers(r).filter(x=>x.value<l-d||x.value>h+d).map(x=>[x.k,x.value]);});
  report('five','Visa femtalsöversikt',r=>{const v=values(r);return v.length?[['Min','Q1','Median','Q3','Max'],[0,.25,.5,.75,1].map(p=>fmt(quantile(v,p)))]:[];});
  report('mad','Beräkna medianavvikelse',r=>{const v=values(r);if(!v.length)return [];const m=quantile(v,.5);return [['Median',fmt(m)],['Median absolut avvikelse',fmt(quantile(v.map(x=>Math.abs(x-m)),.5))]];});
  report('freq','Räkna frekvens och andel per värde',r=>{const m=freq(r),n=[...m.values()].reduce((s,v)=>s+v.length,0);return [...m].sort((a,b)=>b[1].length-a[1].length).map(([k,v])=>[k,v.length,fmt(100*v.length/n)+' %']);});
  report('singletons','Visa värden som förekommer exakt en gång',r=>[...freq(r)].filter(([,v])=>v.length===1).map(([k,v])=>[v[0].k,k]));
  report('duplicates','Visa alla adresser per dubblett',r=>[...freq(r)].filter(([,v])=>v.length>1).map(([k,v])=>[k,v.map(c=>c.k).join(', ')]));
  report('empty','Lista tomma positioner',r=>r.filter(x=>!x.c.formula&&x.value==null).map(x=>[x.k,'Tom']));
  report('numbers-text','Hitta tal som lagrats som text',r=>r.filter(x=>typeof x.value==='string'&&/^-?\d+(?:[.,]\d+)?$/.test(x.value.trim())).map(x=>[x.k,x.value]));
  report('constants','Lista fasta tal bland formler',r=>numbers(r).filter(v=>!v.c.formula).map(x=>[x.k,x.value]));
  report('external-sheet','Lista formler med bladreferenser',r=>r.filter(x=>x.c.formula?.includes('!')).map(x=>[x.k,'='+x.c.formula]));
  report('error-map','Gruppera beräkningsfel efter feltyp',r=>[...Map.groupBy(r.filter(x=>x.error),v=>v.error)].map(([e,v])=>[e,v.map(x=>x.k).join(', ')]));
  report('ten','Visa tio största poster med celladresser',r=>numbers(r).sort((a,b)=>b.value-a.value).slice(0,10).map(x=>[x.k,x.value]));
  report('share','Visa beloppens bidrag till nettosumman',r=>{const all=numbers(r),s=total(all.map(x=>x.value));return all.map(x=>[x.k,x.value,s?fmt(100*x.value/s)+' %':'Summa 0']);});
  report('signs','Jämför positiva och negativa belopp',r=>[...Map.groupBy(values(r),Math.sign)].map(([k,v])=>[k<0?'Negativa':k?'Positiva':'Nollor',v.length,fmt(total(v))]));
  report('runs','Identifiera följder av samma värde i läsordning',r=>{const runs=[];for(const x of r){const last=runs.at(-1);if(last&&x.value===last.value&&!x.error&&x.value!=null){last.keys.push(x.k);}else runs.push({value:x.value,keys:[x.k]});}return runs.filter(x=>x.keys.length>1).map(x=>[x.value,x.keys[0],x.keys.at(-1),x.keys.length]);});
  report('units','Inventera enheter efter siffervärden',r=>[...Map.groupBy(r.map(v=>/^\s*-?[\d.,]+\s*([a-zåäöµ°%]+)\s*$/i.exec(String(v.value))?.[1]).filter(Boolean),s=>s)].map(([s,v])=>[s,v.length]));
  report('lengths','Jämför textlängder per kolumn',r=>[...Map.groupBy(r.filter(x=>typeof x.value==='string'),x=>x.k.replace(/\d+/g,''))].map(([k,rows])=>{const v=rows.map(x=>x.value.length);return [k,Math.min(...v),fmt(average(v)),Math.max(...v)];}));
  report('row-sums','Summera varje markerad rad för jämförelse',r=>[...Map.groupBy(numbers(r),x=>C.coords(x.k).row)].map(([k,v])=>['Rad '+k,fmt(total(v.map(x=>x.value)))]));
  report('col-medians','Beräkna median per markerad kolumn',r=>[...Map.groupBy(numbers(r),x=>x.k.replace(/\d+/g,''))].map(([k,v])=>[k,fmt(quantile(v.map(x=>x.value),.5))]));
  report('change-point','Hitta största hoppet mellan numeriska poster',r=>{const v=numbers(r);return v.slice(1).map((x,i)=>[v[i].k,x.k,x.value-v[i].value]).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2])).slice(0,1);});
  function grid(id,label,fn) {add(id,label,'Fyll och strukturera',a=>{
    SheetCommands.writable();const b=a.bounds(),s=a.sheet(),patches={};
    const entries=keys(a).map(k=>({k,...C.coords(k),c:s.cells[k]||{}}));
    fn(entries,b,(e,v)=>{if(!e.c.formula&&e.c.type!=='e'&&e.c.value!==v)patches[e.k]=literal(a,e.k,v);},a);
    write(a,patches);
  });}
  const empty=e=>!e.c.formula&&e.c.value==null;
  const isText=e=>!e.c.formula&&typeof e.c.value==='string';
  grid('fill-down','Fyll tomma celler nedåt med senast inskrivna värde',(es,b,put)=>carry(es,put,'col',false));
  function carry(es,put,axis,reverse) {
    const seen=new Map();
    for(const e of reverse?[...es].reverse():es) {
      const k=e[axis];
      if(e.c.formula||e.c.type==='e')seen.delete(k);
      else if(!empty(e))seen.set(k,e.c.value);
      else if(seen.has(k))put(e,seen.get(k));
    }
  }
  grid('fill-up','Fyll luckor uppåt från närmaste värde',(es,b,put)=>carry(es,put,'col',true));
  grid('fill-across','Fyll luckor åt höger inom varje rad',(es,b,put)=>carry(es,put,'row',false));
  grid('fill-left','Fyll luckor åt vänster inom varje rad',(es,b,put)=>carry(es,put,'row',true));
  grid('seq','Numrera endast tomma celler i läsordning',(es,b,put)=>{let n=0;for(const e of es)if(empty(e))put(e,++n);});
  grid('row-label','Fyll tomma celler med radens ordningsnummer',(es,b,put)=>es.filter(empty).forEach(e=>put(e,e.row-b.r1+1)));
  grid('coords','Skriv celladresser i tomma celler',(es,b,put)=>es.filter(empty).forEach(e=>put(e,e.k)));
  grid('zero-empty','Ersätt inskrivna nollor med tomma celler',(es,b,put)=>es.filter(e=>e.c.value===0).forEach(e=>put(e,null)));
  grid('dash-empty','Rensa ensamma streck som betecknar saknade data',(es,b,put)=>es.filter(e=>isText(e)&&/^[-—–]$/.test(e.c.value.trim())).forEach(e=>put(e,null)));
  grid('yn','Omvandla ja/nej till 1/0',(es,b,put)=>es.filter(e=>isText(e)&&/^(ja|nej)$/i.test(e.c.value.trim())).forEach(e=>put(e,/^ja$/i.test(e.c.value.trim())?1:0)));
  grid('currency-numeric','Läs belopp med kr eller SEK som tal',(es,b,put)=>{for(const e of es.filter(isText)){const m=/^(?:SEK\s*([-+]?\d[\d \u00a0]*(?:,\d+)?)|([-+]?\d[\d \u00a0]*(?:,\d+)?)\s*kr)$/i.exec(e.c.value.trim());if(m)put(e,Number((m[1]||m[2]).replace(/\s/g,'').replace(',','.')));}});
  grid('percent-numeric','Läs procenttext som decimaltal',(es,b,put)=>{for(const e of es.filter(isText)){const m=/^(-?\d+(?:[.,]\d+)?)\s*%$/.exec(e.c.value.trim());if(m)put(e,Number(m[1].replace(',','.'))/100);}});
  grid('duration-numeric','Läs timme:minut som decimaltimmar',(es,b,put)=>{for(const e of es.filter(isText)){const m=/^(\d+):([0-5]\d)$/.exec(e.c.value);if(m)put(e,+m[1]+Number(m[2])/60);}});
  grid('accounting','Läs bokföringsparenteser som negativa tal',(es,b,put)=>{for(const e of es.filter(isText)){const m=/^\((\d+(?:[.,]\d+)?)\)$/.exec(e.c.value.trim());if(m)put(e,-Number(m[1].replace(',','.')));}});
  grid('leading-zero','Gör heltal med inledande nollor till tal',(es,b,put)=>es.filter(e=>isText(e)&&/^0\d{1,14}$/.test(e.c.value)).forEach(e=>put(e,Number(e.c.value))));
  grid('interpolate','Interpolera tomma celler mellan två tal i en kolumn',(es,b,put)=>{
    for(const col of Map.groupBy(es,e=>e.col).values()){let prev=null,pending=[];for(const e of col){if(empty(e)){pending.push(e);continue;}
      if(typeof e.c.value==='number'&&!e.c.formula){if(prev)pending.forEach((cell,i)=>put(cell,prev.c.value+(e.c.value-prev.c.value)*(i+1)/(pending.length+1)));prev=e;}else prev=null;pending=[];}}
  });
  installSheet16(library,{mapValues,read,literal});
  installSheet17(library,{mapValues,read,literal});
  installSheet19(library,{mapValues,read,literal});
  return library;
})();

