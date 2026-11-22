'use strict';
function installSheet17(library,{literal}){
  const U=PlanningUI17;
  U.register(library,(a,entry)=>{
    SheetCommands.writable();
    const at=U.destination(a),rows=U.sheetGrid(a),sheet=a.sheet();
    const lines=rows.map(r=>r.map((v,j)=>typeof v==='number'&&entry.types[j]==='t'&&v>=0&&v<1?Planning17.clock(v*1440):v));
    if(lines.length>1&&lines[0].every((v,j)=>String(v).trim().toLowerCase()===entry.fields[j]?.toLowerCase()))lines.shift();
    const source=lines.map(r=>r.join('\t')).join('\n').trim();
    return {source,action:'Infoga vid '+SheetCalc.address(at.row,at.col),commit:result=>{
      if(a.sheet()!==sheet)throw Error('Öppna verktyget igen på det aktuella bladet.');
      U.putGrid(a,literal,result,at);
    }};
  });
  function add(id,label,group,fn){
    U.add(library,id,label,group,a=>{
      const [h,...rs]=U.sheetGrid(a);
      if(!rs.length||!h.length||h.some(v=>String(v).trim()===''))throw Error('Markera en tabell med en ifylld rubrikrad och minst en datarad.');
      const out=fn(h,rs);
      if(out.length<2)throw Error('Inga resultatrader i markeringen.');
      U.putGrid(a,literal,out,U.destination(a));
    });
  }
  function numbers(rs){
    return rs.map(([key,...values])=>{
      if(!values.length||values.some(v=>typeof v!=='number'||!Number.isFinite(v)))throw Error('Använd etiketter i första kolumnen och tal i övriga kolumner.');
      return [key,values];
    });
  }
  const sum=ns=>ns.reduce((a,b)=>a+b,0);
  const median=ns=>{const sorted=ns.slice().sort((a,b)=>a-b);return (sorted[Math.floor((ns.length-1)/2)]+sorted[Math.floor(ns.length/2)])/2;};
  let group='Analysera tabeller med rubriker';
  const analysis=(id,label,fn)=>add(id,label,group,fn);
  analysis('row-rank','Rangordna mätvärden inom varje tabellrad',(h,rs)=>[h,...numbers(rs).map(([k,ns])=>[k,...ns.map(n=>1+ns.filter(v=>v>n).length)])]);
  analysis('row-delta','Jämför varje mätkolumn med radens första mätvärde',(h,rs)=>{if(h.length<3)throw Error('Markera en etikett och minst två mätkolumner.');return [[h[0],...h.slice(2).map(v=>v+' − '+h[1])],...numbers(rs).map(([k,ns])=>[k,...ns.slice(1).map(n=>n-ns[0])])];});
  analysis('row-shares','Fördela varje rads total på mätkolumnerna i procent',(h,rs)=>[[h[0],...h.slice(1).map(v=>v+' (%)')],...numbers(rs).map(([k,ns])=>{const t=sum(ns);if(ns.some(n=>n<0)||!t)throw Error('Andelar kräver icke-negativa värden med positiv radsumma.');return [k,...ns.map(n=>100*n/t)];})]);
  analysis('row-winners','Hämta samtliga kolumnnamn som delar radens högsta värde',(h,rs)=>[[h[0],'Högsta värde','Kolumner'],...numbers(rs).map(([k,ns])=>{const hi=Math.max(...ns);return [k,hi,h.slice(1).filter((_,i)=>ns[i]===hi).join(', ')];})]);
  analysis('row-mad','Beräkna median och medianabsolutavvikelse per tabellrad',(h,rs)=>[[h[0],'Median','Medianabsolutavvikelse'],...numbers(rs).map(([k,ns])=>{const m=median(ns);return [k,m,median(ns.map(v=>Math.abs(v-m)))];})]);
  analysis('col-dist','Beräkna parvisa avstånd mellan mätkolumner',(h,rs)=>{const nums=numbers(rs).map(r=>r[1]);if(h.length<3||h.length>65)throw Error('Markera mellan 2 och 64 mätkolumner.');const names=h.slice(1);return [['Avstånd',...names],...names.map((v,i)=>[v,...names.map((_,j)=>Math.sqrt(sum(nums.map(r=>(r[i]-r[j])**2))))])];});
  analysis('col-cross','Skapa korrelationsmatris för mätkolumnerna',(h,rs)=>{if(h.length<3||h.length>65||rs.length<2)throw Error('Markera minst två rader och 2–64 mätkolumner.');const data=numbers(rs).map(r=>r[1]),names=h.slice(1),cols=names.map((_,j)=>{const ns=data.map(r=>r[j]),m=sum(ns)/ns.length;return ns.map(n=>n-m);}),lens=cols.map(ns=>Math.sqrt(sum(ns.map(n=>n*n))));return [['Korrelation',...names],...cols.map((x,i)=>[names[i],...cols.map((y,j)=>lens[i]&&lens[j]?sum(x.map((n,k)=>n*y[k]))/(lens[i]*lens[j]):'Ej definierad')])];});
  analysis('row-adjacent','Hitta största steg mellan två angränsande mätkolumner',(h,rs)=>{if(h.length<3)throw Error('Markera minst två mätkolumner.');return [[h[0],'Från','Till','Förändring'],...numbers(rs).map(([k,ns])=>{const diffs=ns.slice(1).map((n,i)=>n-ns[i]),i=diffs.reduce((best,n,j)=>Math.abs(n)>Math.abs(diffs[best])?j:best,0);return [k,h[i+1],h[i+2],diffs[i]];})];});
  analysis('col-bounds','Hitta raderna för varje mätkolumns yttervärden',(h,rs)=>{const ns=numbers(rs);return [['Kolumn','Lägsta värde','Radetiketter','Högsta värde','Radetiketter vid max'],...h.slice(1).map((name,j)=>{const vals=ns.map(r=>r[1][j]),lo=Math.min(...vals),hi=Math.max(...vals);return [name,lo,ns.filter(r=>r[1][j]===lo).map(r=>r[0]).join(', '),hi,ns.filter(r=>r[1][j]===hi).map(r=>r[0]).join(', ')];})];});
  analysis('col-cos','Jämför mätkolumnernas likhet med cosinusmått',(h,rs)=>{if(h.length<3||h.length>65)throw Error('Markera 2–64 mätkolumner.');const data=numbers(rs).map(r=>r[1]),names=h.slice(1),norm=names.map((_,i)=>Math.sqrt(sum(data.map(r=>r[i]**2))));return [['Cosinuslikhet',...names],...names.map((name,i)=>[name,...names.map((_,j)=>norm[i]&&norm[j]?sum(data.map(r=>r[i]*r[j]))/(norm[i]*norm[j]):'Ej definierad')])];});
  group='Omforma register';
  analysis('pivot-count','Korstabulera etiketter från de två första kolumnerna',(h,rs)=>{if(h.length<2)throw Error('Markera två etikettkolumner.');const vals=[...new Set(rs.map(r=>r[1]))],groups=Map.groupBy(rs,r=>r[0]);if(vals.length*groups.size>48000)throw Error('För många kombinationer för en korstabell.');return [[h[0],...vals],...[...groups].map(([k,items])=>{const counts=Map.groupBy(items,r=>r[1]);return [k,...vals.map(v=>counts.get(v)?.length||0)];})];});
  analysis('sparse','Skapa koordinatlista för tabellens ifyllda datafält',(h,rs)=>[['Datarad','Kolumnnummer','Rubrik','Värde'],...rs.flatMap((r,i)=>r.flatMap((v,j)=>v===''?[]:[[i+1,j+1,h[j],v]]))]);
  analysis('last-version','Behåll senaste post per nyckel enligt numeriskt versionsnummer',(h,rs)=>{if(h.length<2||rs.some(r=>typeof r[1]!=='number'))throw Error('Ange en nyckel och ett numeriskt versionsnummer i de första två kolumnerna.');return [h,...[...Map.groupBy(rs,r=>r[0]).values()].map(g=>g.reduce((best,r)=>r[1]>=best[1]?r:best))];});
  analysis('text-collision','Hitta olika skrivsätt för samma normaliserade nyckel',(h,rs)=>{const groups=Map.groupBy(rs,r=>String(r[0]).normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('sv'));return [['Normaliserad nyckel','Varianter','Antal varianter'],...[...groups].flatMap(([k,g])=>{const vals=[...new Set(g.map(r=>String(r[0])))];return vals.length>1?[[k,vals.join(' / '),vals.length]]:[];})];});
  analysis('group-boundary','Skapa ett sammanhängande radintervall per nyckelblock',(h,rs)=>{const out=[['Nyckel','Första datarad','Sista datarad','Rader']];let start=0;rs.forEach((r,i)=>{if(i+1===rs.length||rs[i+1][0]!==r[0]){out.push([r[0],start+1,i+1,i-start+1]);start=i+1;}});return out;});
  analysis('compact-changes','Visa endast ändrade fält mellan på varandra följande poster',(h,rs)=>[['Från datarad','Till datarad','Fält','Gammalt','Nytt'],...rs.slice(1).flatMap((r,i)=>r.flatMap((v,j)=>v!==rs[i][j]?[[i+1,i+2,h[j],rs[i][j],v]]:[]))]);
  analysis('two-row-head','Kombinera grupprubriker med underrubriker',(h,rs)=>{if(rs.length<2)throw Error('Markera två rubrikrader och minst en datarad.');return [h.map((v,i)=>String(v)+' / '+rs[0][i]),...rs.slice(1)];});
  analysis('column-pattern','Kartlägg fält som ofta lämnas tomma tillsammans',(h,rs)=>[['Tomma fält','Antal rader'],...[...Map.groupBy(rs,r=>JSON.stringify(h.filter((_,i)=>r[i]==='')))].map(([k,g])=>[JSON.parse(k).join(', ')||'Fullständig rad',g.length]).sort((a,b)=>b[1]-a[1])]);
  analysis('key-reconcile','Stäm av två listor med hänsyn till antal förekomster',(h,rs)=>{if(h.length!==2)throw Error('Markera precis två listkolumner.');const maps=[0,1].map(i=>Map.groupBy(rs.map(r=>r[i]).filter(v=>v!==''),v=>v));return [['Värde',h[0],h[1],'Skillnad A − B'],...[...new Set(maps.flatMap(m=>[...m.keys()]))].map(k=>{const [a,b]=maps.map(m=>m.get(k)?.length||0);return [k,a,b,a-b];})];});
  analysis('zip-fields','Kombinera kompletterande rader med samma nyckel',(h,rs)=>[h,...[...Map.groupBy(rs,r=>r[0])].map(([k,items])=>[k,...h.slice(1).map((name,j)=>{const vals=[...new Set(items.map(r=>r[j+1]).filter(v=>v!==''))];if(vals.length>1)throw Error('Olika värden för '+k+' i '+name+'.');return vals[0]??'';})])]);
}
