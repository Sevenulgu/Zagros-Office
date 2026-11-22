'use strict';
const WriterProductivity = (() => {
  const library = Productivity.registry(), add = library.add;
  const paragraphs = () => [...ed.querySelectorAll('p,h1,h2,h3,li,blockquote,th,td')]
    .filter(el => !el.querySelector('p,h1,h2,h3,li,blockquote,th,td'));
  const lines = value => value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const words = TextLab14.words;
  function writable() { if (!ed.isContentEditable) throw Error('Växla till redigering först.'); }
  function transform(c, fn) {
    writable();
    if (!Edit.selected(c)) throw Error('Markera den text du vill bearbeta.');
    const groups = new Map();
    for (const chunk of Edit.chunks(c)) {
      const block = chunk.n.parentElement.closest('p,h1,h2,h3,li,blockquote,td,th,div') || ed;
      if (!groups.has(block)) groups.set(block,[]);
      groups.get(block).push(chunk);
    }
    // Compute changes first. Keep the markup around unaffected text.
    const edits = [];
    for (const parts of groups.values()) {
      const old = parts.map(p=>p.n.data.slice(p.a,p.b)).join(''), next = fn(old);
      if (old === next) continue;
      let start=0, end=old.length, tail=next.length;
      while (start<end && start<tail && old[start]===next[start]) start++;
      while (end>start && tail>start && old[end-1]===next[tail-1]) { end--; tail--; }
      let offset=0, inserted=false;
      for (const p of parts) {
        const stop=offset+p.b-p.a;
        if (stop>=start && offset<=end) {
          const a=p.a+Math.max(0,start-offset), b=p.a+Math.min(p.b-p.a,end-offset);
          if (b>=a) { edits.push([p.n,a,b-a,inserted?'':next.slice(start,tail)]); inserted=true; }
        }
        offset=stop;
      }
    }
    if (!edits.length) return notify('Ingen text behövde ändras.');
    for (const [n,a,length,value] of edits) n.replaceData(a,length,value);
    changed();
  }
  for (const entry of Productivity.transforms)
    add(entry.id,entry.label,'Bearbeta markering',c=>transform(c,entry.fn));
  for (const entry of Productivity.finders)
    add(entry.id,entry.label,'Hämta ur dokumentet',()=>Productivity.scan(entry, paragraphs().map((p,i)=>['Textblock '+(i+1),p.innerText])));
  function table(rows) {
    const t=document.createElement('table');
    rows.forEach((row,i)=>{const tr=t.insertRow();for (const v of row) tr.append(node(i?'td':'th',String(v??'')));});
    return t;
  }
  function insert(c, elements) {
    writable();
    if (doc.id!==c.id) throw Error('Välj verktyget i det öppna dokumentet igen.');
    let anchor=c.p||c.cell||c.el;
    while (anchor && anchor!==ed && anchor.parentElement!==ed) anchor=anchor.parentElement;
    if (anchor && anchor!==ed) anchor.after(...elements); else ed.append(...elements);
    Edit.after(elements.at(-1));changed();
  }
  const fields = s=>s.split(/\s*[|\t]\s*/).map(v=>v.trim());
  function build(id,label,hint,make) {
    add(id,label,'Bygg av egna rader',c=>{
      writable();
      const input=Edit.textbox(c.blocks.map(p=>p.innerText).join('\n'),true);
      Edit.form(label,[['Underlag',input]],value=>{
        const data=lines(value);if (!data.length) throw Error('Skriv minst en rad.');
        insert(c,make(data));
      },'Infoga efter markeringen',hint);
    });
  }
  const paired = (data,count) => data.map(line=>{
    const row=fields(line);if (row.length!==count) throw Error('Varje rad behöver '+count+' fält med | mellan fälten.');
    return row;
  });
  build('gloss','Bygg en ordlista i bokstavsordning','Skriv begrepp | förklaring på varje rad.',data=>
    [table([['Begrepp','Förklaring'],...paired(data,2).sort((a,b)=>a[0].localeCompare(b[0],'sv'))])]);
  build('quiz-key','Dela frågepar i elevblad och facit','Skriv fråga | svar på varje rad.', data=>{
    const rows=paired(data,2);return [node('h2','Frågor'),...rows.map(([q],i)=>node('p',(i+1)+'. '+q)),node('h2','Facit'),...rows.map(([,a],i)=>node('p',(i+1)+'. '+a))];
  });
  build('agenda','Tidsätt en agenda från starttid','Första raden är starttid (09:00). Skriv sedan aktivitet | antal minuter.',data=>{
    const t=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(data[0]);if(!t||data.length<2)throw Error('Ange starttid och minst en aktivitet.');
    let minute=+t[1]*60 + +t[2];const clock=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    const rows=paired(data.slice(1),2).map(([name,v])=>{if(!/^\d{1,3}$/.test(v)||+v<1)throw Error('Längden anges i hela minuter.');const start=clock(minute);minute+=+v;return [start,clock(minute),name];});
    return [table([['Start','Slut','Aktivitet'],...rows])];
  });
  build('roster','Dela deltagare i par i turordning','Skriv ett namn per rad.',data=>[table([['Par','Deltagare'],...data.filter((v,i)=>i%2===0).map((n,i)=>[i+1,data.slice(i*2,i*2+2).join(' och ')])])]);
  build('rounds','Skapa ett mötesschema där alla träffas','Skriv 2–32 namn, ett per rad.',data=>{
    if(data.length<2||data.length>32)throw Error('Ange 2–32 namn.');
    const ring=[...data];if(ring.length%2)ring.push(null);const rows=[['Omgång','Deltagare A','Deltagare B']];
    for(let i=1;i<ring.length;i++){for(let j=0;j<ring.length/2;j++){const a=ring[j],b=ring.at(-j-1);if(a&&b)rows.push([i,a,b]);}ring.splice(1,0,ring.pop());}return [table(rows)];
  });
  build('compare','Ställ två texter sida vid sida','Skriv original | ny formulering på varje rad.',data=>[table([['Original','Ny formulering'],...paired(data,2)])]);
  build('chronology','Ordna en tidslinje efter datum','Skriv ÅÅÅÅ-MM-DD | händelse på varje rad.',data=>{
    const rows=paired(data,2);if(rows.some(([d])=>!/^\d{4}-\d{2}-\d{2}$/.test(d)))throw Error('Skriv datum som ÅÅÅÅ-MM-DD.');
    return [table([['Datum','Händelse'],...rows.sort((a,b)=>a[0].localeCompare(b[0]))])];
  });
  build('terms','Gör tvåvägsövning av ordpar','Skriv ord | översättning på varje rad.',data=>{const p=paired(data,2);return [table([['Översätt','Ditt svar'],...p.map(([w])=>[w,''])]),table([['Översätt tillbaka','Ditt svar'],...p.slice().reverse().map(([,v])=>[v,''])])];});
  build('owners-map','Gruppera uppgifter per ansvarig','Skriv namn | uppgift per rad.',data=>{const m=Map.groupBy(paired(data,2),r=>r[0]);return [...m].flatMap(([name,rows])=>[node('h3',name),...rows.map(r=>node('p','☐ '+r[1]))]);});
  build('weighted','Räkna ut en viktad bedömningsmatris','Skriv kriterium | vikt | poäng. Tal använder decimalpunkt eller decimalkomma.',data=>{
    const p=paired(data,3),vals=p.map(([,w,n])=>[Number(w.replace(',','.')),Number(n.replace(',','.'))]);
    if(p.some(r=>!r[1]||!r[2])||vals.some(([w,n])=>!Number.isFinite(w+n)||w<0)||!vals.some(([w])=>w>0))throw Error('Ange giltiga vikter och poäng.');
    const sum=vals.reduce((s,[w,n])=>s+w*n,0)/vals.reduce((s,[w])=>s+w,0);return [table([['Kriterium','Vikt','Poäng'],...p]),node('p','Viktat resultat: '+sum.toLocaleString('sv'))];
  });
  build('outline-expand','Gör rubriker och brödtext av en disposition','Skriv rubrik | brödtext per rad.',data=>paired(data,2).flatMap(([h,p])=>[node('h2',h),node('p',p)]));
  build('stacks','Gör begreppskort med svar på separat rad','Skriv framsida | baksida per rad.',data=>paired(data,2).flatMap(([q,a])=>[node('h3',q),node('blockquote',a)]));
  build('alphabet','Bygg ett alfabetiskt uppslagsregister','Skriv en term per rad.',data=>{
    const terms=[...new Set(data)].sort((a,b)=>a.localeCompare(b,'sv'));return [...Map.groupBy(terms,w=>w[0].toLocaleUpperCase('sv'))].flatMap(([k,v])=>[node('h3',k),node('p',v.join(' · '))]);
  });
  build('alternating','Gör intervju av växelvisa repliker','Första två raderna är namn. Skriv sedan en replik per rad.',data=>{
    if(data.length<3)throw Error('Ange två namn och minst en replik.');return data.slice(2).map((s,i)=>{const p=node('p');p.append(node('strong',data[i%2]+': '),s);return p;});
  });
  build('source-notes','Skapa numrerade citat med källista','Skriv citat | källa. Samma källa får samma nummer.',data=>{const p=paired(data,2),keys=[...new Set(p.map(r=>r[1]))];return [...p.map(([q,s])=>node('blockquote',q+' ['+(keys.indexOf(s)+1)+']')),node('h3','Källor'),...keys.map((s,i)=>node('p',(i+1)+'. '+s))];});
  build('fishbone','Gruppera orsaker efter kategori','Skriv kategori | orsak. Varje kategori får en rad.',data=>[table([['Kategori','Möjliga orsaker'],...[...Map.groupBy(paired(data,2),r=>r[0])].map(([k,v])=>[k,v.map(r=>r[1]).join(' • ')])])]);
  build('yes-no','Sammanställ röster per alternativ','Skriv ett röstat alternativ per rad.',data=>[table([['Alternativ','Röster','Andel'],...[...Map.groupBy(data,s=>s)].sort((a,b)=>b[1].length-a[1].length).map(([v,r])=>[v,r.length,Math.round(100*r.length/data.length)+' %'])])]);
  build('marking','Fördela maxpoäng över provfrågor','Skriv fråga | maxpoäng per rad.',data=>{const p=paired(data,2);if(p.some(r=>!/^\d+$/.test(r[1])))throw Error('Maxpoäng ska vara ett heltal.');return [table([['Fråga','Maxpoäng','Elevpoäng'],...p.map(r=>[...r,'']),['Totalt',p.reduce((s,r)=>s+Number(r[1]),0),'']])];});
  build('venn','Dela två listor i unika och gemensamma ord','Ange två rader med kommaseparerade ord.',data=>{if(data.length!==2)throw Error('Ange exakt två rader.');const [a,b]=data.map(s=>new Set(s.split(',').map(w=>w.trim()).filter(Boolean)));return [table([['Grupp','Ord'],['Endast A',[...a].filter(w=>!b.has(w)).join(', ')],['Gemensamma',[...a].filter(w=>b.has(w)).join(', ')],['Endast B',[...b].filter(w=>!a.has(w)).join(', ')]])];});
  build('rotations','Skapa rotationsschema för stationer','Ange en station per rad, 2–20 stationer.',data=>{if(data.length<2||data.length>20)throw Error('Ange 2–20 stationer.');return [table([['Grupp',...data.map((_,i)=>'Pass '+(i+1))],...data.map((_,i)=>['Grupp '+(i+1),...data.map((_,j)=>data[(i+j)%data.length])])])];});
  function tableTool(id,label,fn) {
    add(id,label,'Omforma tabell',c=>{
      writable();const source=c.cell?.closest('table');
      if(!source||source.rows.length<2)throw Error('Placera markören i en tabell med rubrik och datarader.');
      const rows=[...source.rows];if(rows.some(r=>r.cells.length!==rows[0].cells.length||[...r.cells].some(td=>td.colSpan!==1||td.rowSpan!==1||td.querySelector('table'))))throw Error('Välj en tabell utan sammanslagna eller nästlade celler.');
      const [head,...data]=rows.map(r=>[...r.cells].map(td=>td.innerText.trim()));
      const output=table(fn(head,data,c.cell.cellIndex));source.after(output);Edit.after(output);changed();
    });
  }
  tableTool('unpivot','Gör om bred tabell till långa poster',(h,d,k)=>[[h[k],'Fält','Värde'],...d.flatMap(r=>h.flatMap((v,j)=>j===k?[]:[[r[k],v,r[j]]]))]);
  tableTool('record','Gör en fältlista för varje post',(h,d)=>[['Post','Fält','Innehåll'],...d.flatMap((r,i)=>h.map((v,j)=>[i+1,v,r[j]]))]);
  tableTool('missing-map','Lista saknade värden med position',(h,d)=>[['Datarad','Kolumn'],...d.flatMap((r,i)=>r.flatMap((v,j)=>v?[]:[[i+1,h[j]]]))]);
  tableTool('drop-empty','Skapa kopia med endast använda kolumner',(h,d)=>{const use=h.map((_,j)=>d.some(r=>r[j]));return [h,...d].map(r=>r.filter((_,j)=>use[j]));});
  tableTool('key-duplicates','Samla rader med samma nyckel',(h,d,k)=>{const groups=Map.groupBy(d,r=>r[k]);return [h,...d.filter(r=>groups.get(r[k]).length>1)];});
  tableTool('key-single','Behåll endast unika nyckelposter',(h,d,k)=>{const groups=Map.groupBy(d,r=>r[k]);return [h,...d.filter(r=>groups.get(r[k]).length===1)];});
  tableTool('strip-duplicates','Slå ihop helt identiska rader med antal',(h,d)=>[[...h,'Antal'],...[...Map.groupBy(d,r=>JSON.stringify(r)).values()].map(r=>[...r[0],r.length])]);
  tableTool('carry','Fyll ned föregående etikett i tomma nyckelfält',(h,d,k)=>{let last='';return [h,...d.map(r=>r.map((v,j)=>j===k?(last=v||last):v))];});
  tableTool('key-first','Flytta vald kolumn till nyckelposition',(h,d,k)=>[h,...d].map(r=>[r[k],...r.filter((_,j)=>j!==k)]));
  tableTool('separate-values','Dela flervärdesfält till separata poster',(h,d,k)=>[h,...d.flatMap(r=>r[k].split(';').map(v=>r.map((s,j)=>j===k?v.trim():s)))]);
  tableTool('series-id','Numrera förekomster inom varje grupp',(h,d,k)=>{const counts=new Map();return [[...h,'Löpnummer i grupp'],...d.map(r=>{const n=(counts.get(r[k])||0)+1;counts.set(r[k],n);return [...r,n];})];});
  tableTool('consistent','Hitta motstridiga värden för samma nyckel',(h,d,k)=>[['Nyckel','Fält','Varianter'],...[...Map.groupBy(d,r=>r[k])].flatMap(([v,rs])=>h.flatMap((col,j)=>{const values=[...new Set(rs.map(r=>r[j]))];return values.length>1?[[v,col,values.join(' / ')]]:[];}))]);
  tableTool('categorize','Profilera innehållstyp i varje kolumn',(h,d)=>[['Kolumn','Tal','Text','Tomma'],...h.map((col,j)=>{const v=d.map(r=>r[j]),n=v.filter(s=>/^-?\d+(?:[.,]\d+)?$/.test(s)).length;return [col,n,v.filter(Boolean).length-n,v.filter(s=>!s).length];})]);
  tableTool('density','Visa ifyllnadsgrad per post',(h,d,k)=>[[h[k],'Ifyllt','Andel'],...d.map(r=>[r[k],r.filter(Boolean).length,Math.round(100*r.filter(Boolean).length/r.length)+' %'])]);
  tableTool('joinfields','Samla ifyllda fält som märkta anteckningar',(h,d,k)=>[[h[k],'Anteckning'],...d.map(r=>[r[k],r.flatMap((v,j)=>j!==k&&v?[h[j]+': '+v]:[]).join(' · ')])]);
  tableTool('headings','Sortera kolumnerna efter rubrik',(h,d)=>{const order=h.map((_,j)=>j).sort((a,b)=>h[a].localeCompare(h[b],'sv'));return [h,...d].map(r=>order.map(j=>r[j]));});
  tableTool('pair-values','Lista vanliga värdepar i grannkolumner',(h,d,k)=>{if(h.length<2)throw Error('Tabellen behöver två kolumner.');const j=k===h.length-1?k-1:k+1;return [[h[k],h[j],'Antal'],...[...Map.groupBy(d,r=>JSON.stringify([r[k],r[j]])).values()].map(rs=>[rs[0][k],rs[0][j],rs.length]).sort((a,b)=>b[2]-a[2])];});
  tableTool('interleave','Fläta samman övre och nedre tabellhalvan',(h,d)=>{const half=Math.ceil(d.length/2);return [h,...d.slice(0,half).flatMap((r,i)=>d[half+i]?[r,d[half+i]]:[r])];});
  tableTool('headers','Gör rubrikordlista med exempelinnehåll',(h,d)=>[['Fält','Första ifyllda exempel'],...h.map((v,j)=>[v,d.find(r=>r[j])?.[j]||''])]);
  tableTool('row-intake','Skapa ifyllnadsblankett av tabellrubriker',(h)=>[['Fält','Uppgift'],...h.map(v=>[v,''])]);
  function audit(id,label,evaluate) {
    add(id,label,'Redaktionell kontroll',()=>Productivity.results(label,paragraphs().flatMap((p,i)=>{
      const value=evaluate(p,p.innerText.trim());return value?[[i+1,value,p.innerText.slice(0,110)]]:[];
    })));
  }
  audit('paren','Granska obalanserade parenteser',(_,s)=>(s.match(/\(/g)||[]).length!==(s.match(/\)/g)||[]).length?'Olika antal parenteser':'');
  audit('bracket','Granska obalanserade hakparenteser',(_,s)=>(s.match(/\[/g)||[]).length!==(s.match(/\]/g)||[]).length?'Olika antal hakparenteser':'');
  audit('mixed-digits','Hitta oenhetliga decimaltecken i samma stycke',(_,s)=>/\d,\d/.test(s)&&/\d\.\d/.test(s)?'Punkt och komma':'');
  audit('slashes','Hitta formuleringar med flera snedstreck',(_,s)=>s.match(/(?:[\p{L}]+\/){2,}[\p{L}]+/u)?.[0]);
  audit('draft','Hitta interna redaktörsanteckningar',(_,s)=>s.match(/\b(?:FIXME|TBD|TK)\b|skriv om detta|källa saknas/i)?.[0]);
  audit('textwall','Hitta brödtext utan meningsavslut',(_,s)=>words(s).length>=35&&!/[.!?]/.test(s)?'Minst 35 ord':'');
  audit('shouting','Hitta långa avsnitt med versaler',(_,s)=>s.match(/(?:[A-ZÅÄÖ]{2,} ){2,}[A-ZÅÄÖ]{2,}/)?.[0]);
  audit('unlinked','Hitta webbadresser utan klickbar länk',(p)=>{const t=p.cloneNode(true);t.querySelectorAll('a').forEach(a=>a.remove());return t.textContent.match(/https?:\/\/[^\s]+/)?.[0];});
  audit('generic-link','Granska otydliga länktexter',p=>[...p.querySelectorAll('a')].find(a=>/^(här|länk|klicka här|läs mer)$/i.test(a.innerText.trim()))?.innerText);
  audit('title-end','Hitta rubriker med avslutande punkt',(p,s)=>/^H[123]$/.test(p.tagName)&&s.endsWith('.')?'Rubrik med punkt':'');
  audit('empty-section','Hitta rubriker som saknar brödtext',p=>/^H[123]$/.test(p.tagName)&&(!p.nextElementSibling||p.nextElementSibling.tagName===p.tagName)?'Tomt avsnitt':'');
  audit('manual-list','Hitta manuellt numrerade stycken',(p,s)=>p.tagName==='P'&&/^\d+[.)]\s/.test(s)?'Numrerat för hand':'');
  audit('literal-tabs','Hitta tabbar i brödtext',(_,s)=>s.includes('\t')?'Tabbtecken':'');
  audit('wide-word','Hitta obrutna textsträngar över 40 tecken',(_,s)=>s.match(/\S{41,}/)?.[0]);
  audit('odd-space','Hitta osynliga nollbreddstecken',(_,s)=>/[\u200b\u2060\ufeff]/.test(s)?'Osynligt tecken':'');
  audit('empty-list','Hitta tomma listpunkter',(p,s)=>p.tagName==='LI'&&!s?'Tom listpunkt':'');
  installWriter16(library,{transform,paragraphs,writable,insert,table});
  installWriter17(library,{transform,paragraphs,writable,insert,table});
  installWriter19(library,{transform,paragraphs,writable,insert,table});
  const button = $('writerProductivity');
  button.onmousedown = event => event.preventDefault();
  button.onclick = () => library.open('Produktivitetsverktyg för text',Edit.current());
  const group = 'Produktivitetsverktyg';
  commandCatalog[group] = library.entries.map(entry => {
    const key = 'zagros-writer-' + entry.id;
    Edit.add(key, entry.run);
    return [key, entry.label];
  });
  return {...library, launch:()=>library.open('Produktivitetsverktyg för text',Edit.current())};
})();

