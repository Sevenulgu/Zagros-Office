'use strict';
const WriterTools13=(()=>{
  const entries=[];
  let group;
  function add(key,label,run,allowed=()=>true,reason='Funktionen kräver en textmarkering i skrivdokumentet.') {
    const id='writer13-'+key;
    const entry={id,label,group,run,allowed,reason};
    entries.push(entry);
    (commandCatalog[group] ||= []).push([id,label]);
    Edit.add(id,run,allowed);
  }
  const blocks=()=>[...ed.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,td,th')].filter(e=>!e.querySelector('p,h1,h2,h3,h4,h5,h6,li,td,th'));
  const words=s=>s.match(/[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*/gu)||[];
  function results(label,rows) {
    section(label);
    const info=node('p',rows.length?'Antal träffar: '+rows.length:'Inga träffar i dokumentet.');
    const list=node('div',undefined,'library-list');body.append(info,list);
    for(const [el,description] of rows.slice(0,300)){
      const b=button(description||'Gå till objekt',()=>{dialog.close();Edit.goto(el);});
      list.append(b);
    }
    if(rows.length>300)list.append(node('small','Visar de första 300 träffarna.'));
  }
  function check(key,label,predicate){
    add(key,label,()=>results(label,blocks().filter(e=>predicate(e.textContent)).map(e=>[e,e.textContent.trim().slice(0,140)||'Tomt stycke'])));
  }
  function elements(key,label,query,accept,describe){
    add(key,label,()=>results(label,[...ed.querySelectorAll(query)].filter(accept).map((e,i)=>[e,describe?.(e,i)||e.textContent.trim().slice(0,100)||e.alt||'Objekt '+(i+1)])));
  }
  group='Korrektur och typografi';
  check('parens','Hitta obalanserade parenteser',s=>{let d=0;for(const c of s){if(c==='(')d++;if(c===')'&&--d<0)return true;}return d!==0;});
  check('brackets','Hitta obalanserade hakparenteser',s=>{let d=0;for(const c of s){if(c==='[')d++;if(c===']'&&--d<0)return true;}return d!==0;});
  check('quote-pairs','Hitta ensamma dubbla citattecken',s=>(s.match(/["“”]/g)||[]).length%2===1);
  check('pre-punct','Hitta blanksteg före skiljetecken',s=>/\S[ \t]+[,.;:!?]/u.test(s));
  check('missing-space','Hitta hopskrivna meningsgränser',s=>/\p{Ll}[!?\.]\p{Lu}/u.test(s));
  check('leading-tab','Hitta stycken med tabbindrag',s=>/^\t/.test(s));
  check('tailspace','Hitta avslutande blanksteg',s=>/\S[ \t]+$/.test(s));
  check('invisible','Hitta osynliga nollbreddstecken',s=>/[\u200B\u2060\uFEFF]/.test(s));
  check('soft-hyphen','Hitta mjuka bindestreck',s=>s.includes('\u00ad'));
  check('replacement','Hitta trasiga tecken efter import',s=>s.includes('\uFFFD'));
  check('combining','Hitta bokstäver med separat accentkod',s=>s!==s.normalize('NFC'));
  check('direction','Hitta styrtecken för textriktning',s=>/[\u202A-\u202E\u2066-\u2069]/.test(s));
  check('ellipsis','Hitta tre punkter skrivna var för sig',s=>/(^|[^.])\.{3}(?!\.)/.test(s));
  check('units','Hitta tal utan mellanrum före måttenhet',s=>/\d(?:kg|km|cm|mm|ml|kWh|°C)\b/.test(s));
  check('percent','Hitta procenttecken direkt efter en siffra',s=>/\d%/.test(s));
  check('caps','Hitta hela stycken i versaler',s=>/\p{Lu}{3}/u.test(s)&&!/\p{Ll}/u.test(s));
  check('mixscripts','Hitta ord med både latinska och kyrilliska bokstäver',s=>words(s).some(w=>/\p{Script=Latin}/u.test(w)&&/\p{Script=Cyrillic}/u.test(w)));
  check('marker','Hitta kvarlämnade redaktionsnotiser',s=>/\b(?:TODO|FIXME|TK|KOLLA KÄLLA)\b/i.test(s));
  group='Granska dokumentets struktur';
  const all=()=>true;
  elements('empty-title','Hitta tomma rubriker','h1,h2,h3,h4,h5,h6',e=>!e.textContent.trim());
  elements('long-title','Hitta rubriker över 80 tecken','h1,h2,h3,h4,h5,h6',e=>e.textContent.trim().length>80);
  elements('no-heading-table','Hitta tabeller utan rubrikceller','table',e=>!e.querySelector('th'));
  elements('empty-table','Hitta tabeller helt utan text eller bilder','table',e=>!e.textContent.trim()&&!e.querySelector('img'));
  elements('layout-table','Hitta tabeller med en enda cell','table',e=>e.rows.length===1&&e.rows[0].cells.length===1);
  elements('empty-li','Hitta tomma listpunkter','li',e=>!e.textContent.trim()&&!e.querySelector('img'));
  elements('single-list','Hitta listor med en enda punkt','ol,ul',e=>e.children.length===1);
  elements('deep-list','Hitta listor med minst fyra nivåer','ol,ul',e=>!!e.parentElement.closest('li li li'));
  elements('generic-links','Hitta länktext som ”klicka här”','a',e=>/^(här|klicka här|länk|läs mer|click here)$/i.test(e.textContent.trim()));
  elements('fragment','Hitta brutna länkar till bokmärken','a[href^="#"]',e=>{const k=e.getAttribute('href').slice(1);return ![...ed.querySelectorAll('[id],[data-bookmark]')].some(n=>n.id===k||n.dataset.bookmark===k);});
  elements('http','Hitta länkar med okrypterad HTTP-adress','a[href]',e=>/^http:\/\//i.test(e.getAttribute('href')));
  elements('filealt','Hitta bildfilnamn som alternativtext','img',e=>/\.(png|gif|jpe?g|webp|svg)$/i.test(e.alt.trim()));
  elements('empty-format','Hitta tomma länkar och bokmärken','a,[data-bookmark]',e=>!e.textContent.trim()&&!e.querySelector('img'));
  elements('local-images','Visa register över alla bildbeskrivningar','img',all,(e,i)=>'Bild '+(i+1)+' · '+(e.alt||'Beskrivning saknas'));
  group='Bearbeta markerad text';
  const editable=()=>ed.isContentEditable;
  function transform(key,label,fn){
    add(key,label,c=>Edit.changeText(c,fn),c=>editable()&&Edit.selected(c));
  }
  transform('nfc','Sammanfoga Unicode-bokstäver och accenter',s=>s.normalize('NFC'));
  transform('nfkc','Normalisera kompatibilitetstecken och ligaturer',s=>s.normalize('NFKC'));
  transform('rm-soft','Ta bort mjuka bindestreck',s=>s.replaceAll('\u00ad',''));
  transform('rm-invisible','Rensa osynliga nollbreddsmellanslag',s=>s.replace(/[\u200B\uFEFF]/g,''));
  transform('rm-direction','Rensa dolda riktningskommandon',s=>s.replace(/[\u202A-\u202E\u2066-\u2069]/g,''));
  transform('tabspaces','Ersätt tabulatorer med fyra mellanslag',s=>s.replaceAll('\t','    '));
  transform('dots','Sätt typografiskt ellipstecken',s=>s.replace(/(?<!\.)\.{3}(?!\.)/g,'…'));
  transform('space-punct','Ta bort mellanslag före skiljetecken',s=>s.replace(/[ \t]+([,.:;!?])/g,'$1'));
  transform('units-keep','Håll ihop mätvärde och enhet',s=>s.replace(/(\d)[ \t]*(kg|km|cm|mm|ml|kWh|°C|%)(?!\p{L})/gu,'$1\u00a0$2'));
  transform('section-space','Håll ihop paragraftecken och nummer',s=>s.replace(/(§{1,2})[ \t]*(\d)/g,'$1\u00a0$2'));
  transform('num-range','Sätt tankstreck i numeriska intervall',s=>s.replace(/(\d)[ \t]*-[ \t]*(?=\d(?:\s|$|[.,;])|\d+\b)/g,'$1–'));
  transform('ordinals','Skriv ut engelska ordningstal med svensk ändelse',s=>s.replace(/\b(\d+)(?:st|nd|rd|th)\b/gi,(_,n)=>n+':'+(![11,12].includes(+n%100)&&[1,2].includes(+n%10)?'a':'e')));
  transform('clock','Byt 24-timmarstid till svensk punktnotation',s=>s.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g,'$1.$2'));
  transform('iso','Skriv ut ISO-datum på svenska',s=>s.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g,(v,y,m,d)=>{
    const date=new Date(v+'T12:00:00Z');return Number.isFinite(+date)&&date.toISOString().startsWith(v)?date.toLocaleDateString('sv-SE',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):v;
  }));
  transform('fullwidth','Omvandla fullbreddstecken till vanlig ASCII',s=>s.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)));
  transform('circled','Skriv cirkelsiffror som listnummer',s=>s.replace(/[①-⑳]/g,c=>(c.codePointAt(0)-0x245f)+'.'));
  transform('super','Skriv upphöjda Unicode-siffror som vanliga siffror',s=>s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)));
  transform('sub','Skriv nedsänkta Unicode-siffror som vanliga siffror',s=>s.replace(/[₀-₉]/g,c=>c.codePointAt(0)-0x2080));
  group='Analys av manus';
  const fmt=n=>Number(n.toFixed(2)).toLocaleString('sv');
  function report(key,label,calc){
    add(key,label,()=>{const lines=blocks().map(e=>e.textContent.trim()).filter(Boolean);
      const rows=calc(lines);section(label);const list=node('div',undefined,'library-list');
      for(const row of rows.slice(0,300))list.append(node('p',String(row)));
      if(!rows.length)list.append(node('p','Inget underlag i dokumentet.'));body.append(list);
    });
  }
  function topCounts(items,limit=25){
    const count=new Map();for(const x of items)count.set(x,(count.get(x)||0)+1);
    return [...count].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]),'sv')).slice(0,limit).map(([k,n])=>k+' · '+n);
  }
  const lower=s=>words(s.toLocaleLowerCase('sv'));
  report('length-hist','Fördelning av ordlängder',a=>topCounts(a.flatMap(s=>words(s).map(w=>w.length+' tecken'))));
  report('paragraph-length','Medianlängd för stycken',a=>{const n=a.map(s=>words(s).length).sort((x,y)=>x-y),m=n.length>>1;return n.length?[fmt(n.length%2?n[m]:(n[m-1]+n[m])/2)+' ord per stycke']:[];});
  report('vocabulary','Andel unika ordformer',a=>{const v=a.flatMap(lower);return v.length?[fmt(100*new Set(v).size/v.length)+' % unika ordformer']:[];});
  report('hapax','Ord som förekommer precis en gång',a=>{const m=new Map();for(const w of a.flatMap(lower))m.set(w,(m.get(w)||0)+1);return [...m].filter(([,v])=>v===1).map(([w])=>w).sort((x,y)=>x.localeCompare(y,'sv'));});
  for(const [key,label,n] of [['bigrams','Vanligaste ordpar',2],['trigrams','Vanligaste fraser med tre ord',3]])
    report(key,label,a=>topCounts(a.flatMap(s=>{const v=lower(s);return v.slice(n-1).map((_,i)=>v.slice(i,i+n).join(' '));})));
  report('openers','Vanligaste inledningsord i stycken',a=>topCounts(a.map(s=>lower(s)[0]).filter(Boolean)));
  report('questions','Samla manusets frågemeningar',a=>a.flatMap(s=>s.match(/[^.!?]+[?]/g)||[]).map(s=>s.trim()));
  report('acronyms','Register över förkortningar i versaler',a=>topCounts(a.flatMap(s=>s.match(/(?<!\p{L})\p{Lu}{2,8}(?!\p{L})/gu)||[])));
  report('numerals','Sammanställ alla procentuppgifter',a=>topCounts(a.flatMap(s=>s.match(/[-+]?\d+(?:[,.]\d+)?\s*%/g)||[])));
  report('year-list','Årtalsregister med antal omnämnanden',a=>topCounts(a.flatMap(s=>s.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g)||[])));
  report('emails','Lista dokumentets e-postadresser',a=>[...new Set(a.flatMap(s=>s.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi)||[]))]);
  report('domains','Fördelning av länkade webbdomäner',()=>topCounts([...ed.querySelectorAll('a[href]')].filter(a=>/^https?:/i.test(a.getAttribute('href'))).map(a=>a.hostname)));
  report('heading-words','Antal ord per rubrikavsnitt',()=>{const rows=[];let title='Inledning',n=0;for(const e of blocks()){if(/^H[1-6]$/.test(e.tagName)){if(n)rows.push(title+' · '+n+' ord');title=e.textContent;n=0;}else n+=words(e.textContent).length;}if(n)rows.push(title+' · '+n+' ord');return rows;});
  group='Bearbeta dokumenttabeller';
  const rect=c=>{const t=c.cell?.closest('table');return !!t&&t.rows.length>0&&[...t.rows].every(r=>r.cells.length===t.rows[0].cells.length&&[...r.cells].every(td=>td.rowSpan===1&&td.colSpan===1&&!td.querySelector('table')));};
  function matrix(c){return [...c.cell.closest('table').rows].map(r=>[...r.cells].map(td=>td.innerText.trim()));}
  function tableNode(data){
    const t=node('table'),head=node('thead'),b=node('tbody');t.append(head,b);
    data.forEach((row,i)=>{const r=node('tr');for(const v of row)r.append(node(i?'td':'th',String(v??'')));(i?b:head).append(r);});return t;
  }
  function table(key,label,calculate){
    add(key,label,c=>{
      const source=c.cell.closest('table'),data=matrix(c),col=c.cell.cellIndex;
      if(data.length<2)throw Error('Tabellen behöver en rubrikrad och minst en datarad.');
      const output=calculate(data,col);
      if(output.length<2)throw Error('Inga matchande datarader.');if(output.length>10000)throw Error('Resultatet är för stort.');
      const t=tableNode(output);source.after(t);Edit.after(t);changed();
    },c=>editable()&&rect(c),'Placera markören i en tabell utan sammanslagna celler. Resultatet läggs i en ny tabell.');
  }
  const numeric=x=>x.trim()!==''&&Number.isFinite(Number(x.replace(',','.')))?Number(x.replace(',','.')):null;
  const rows=(a,pred)=>[a[0],...a.slice(1).filter(pred)];
  table('emptycols','Skapa en kopia utan tomma kolumner',a=>{const cols=a[0].map((_,i)=>i).filter(i=>a.slice(1).some(r=>r[i]));if(!cols.length)return [];return a.map(row=>cols.map(i=>row[i]));});
  table('emptyrows','Skapa en kopia utan tomma datarader',a=>rows(a,r=>r.some(Boolean)));
  table('unpivot','Avpivotera kolumner till nyckel och värde',a=>[['Post','Kolumn','Värde'],...a.slice(1).flatMap(r=>r.slice(1).map((v,i)=>[r[0],a[0][i+1],v]))]);
  table('pairs','Skapa unika par av värden i en kolumn',(a,c)=>{const v=[...new Set(a.slice(1).map(r=>r[c]).filter(Boolean))];if(v.length>140)throw Error('Välj högst 140 olika värden.');return [['Första värdet','Andra värdet'],...v.flatMap((s,i)=>v.slice(i+1).map(t=>[s,t]))];});
  table('run-total','Lägg till löpande summa i tabellkopia',(a,c)=>{let t=0;return [[...a[0],'Löpande summa'],...a.slice(1).map(r=>[...r,fmt(t+=numeric(r[c])??0)])];});
  table('indexed','Indexera en talserie till bas 100',(a,c)=>{const base=numeric(a[1][c]);if(!base)throw Error('Första datacellen behöver ett tal skilt från noll.');return [[...a[0],'Index'],...a.slice(1).map(r=>[...r,numeric(r[c])===null?'':fmt(numeric(r[c])/base*100)])];});
  table('movavg','Beräkna glidande medel över tre rader',(a,c)=>[[...a[0],'Glidande medel'],...a.slice(1).map((r,i)=>{const v=a.slice(i-1,i+2).map(x=>numeric(x[c]));return [...r,i<2||v.includes(null)?'':fmt(v.reduce((x,y)=>x+y,0)/3)];})]);
  table('minmax','Skala tal i kolumn till intervallet 0–1',(a,c)=>{const vals=a.slice(1).map(r=>numeric(r[c])).filter(n=>n!==null),lo=Math.min(...vals),hi=Math.max(...vals);if(!vals.length||hi===lo)throw Error('Minst två olika tal behövs.');return [[...a[0],'Skalat värde'],...a.slice(1).map(r=>[...r,numeric(r[c])===null?'':fmt((numeric(r[c])-lo)/(hi-lo))])];});
  table('splitname','Dela fullständiga namn i två kolumner',(a,c)=>[[...a[0],'Förnamn','Återstående namn'],...a.slice(1).map(r=>{const [first,...rest]=r[c].split(/\s+/);return [...r,first,rest.join(' ')];})]);
  table('subtotals','Skapa delsummor för intilliggande grupper',(a,c)=>{if(c===0)throw Error('Välj en talkolumn efter gruppnamnet i första kolumnen.');const out=[['Grupp','Delsumma']];for(const r of a.slice(1)){const n=numeric(r[c]);if(n===null)continue;const prev=out.at(-1);if(out.length>1&&prev[0]===r[0])prev[1]+=n;else out.push([r[0],n]);}return out;});
  table('dupe-keys','Lista rader med återkommande nyckel',(a,c)=>{const m=new Map();for(const r of a.slice(1))m.set(r[c],(m.get(r[c])||0)+1);return rows(a,r=>r[c]&&m.get(r[c])>1);});
  table('missingkey','Lista rader där nyckelkolumnen är tom',(a,c)=>rows(a,r=>!r[c]));
  table('num-outliers','Lista statistiska avvikare med kvartilmetoden',(a,c)=>{const v=a.slice(1).map(r=>numeric(r[c])).filter(n=>n!==null).sort((x,y)=>x-y);if(v.length<4)throw Error('Minst fyra tal behövs.');const q=p=>{const i=(v.length-1)*p;return v[Math.floor(i)]+(i%1)*(v[Math.ceil(i)]-v[Math.floor(i)]);},lo=q(.25),hi=q(.75),w=(hi-lo)*1.5;return rows(a,r=>{const n=numeric(r[c]);return n!==null&&(n<lo-w||n>hi+w);});});
  table('reverse-cols','Spegelvänd tabellens kolumnordning',a=>a.map(r=>[...r].reverse()));
  table('cumcount','Numrera förekomster inom varje grupp',(a,c)=>{const m=new Map();return [[...a[0],'Nr i grupp'],...a.slice(1).map(r=>{const n=(m.get(r[c])||0)+1;m.set(r[c],n);return [...r,n];})];});
  group='Utdrag och publicering';
  const download=(suffix,type,text)=>Fieldwork.download(new Blob([text],{type}),cleanName(doc.name)+suffix);
  function extract(key,label,query,format){
    add(key,label,c=>{const elements=[...ed.querySelectorAll(query)],v=elements.map(format).filter(Boolean);
      if(!v.length)throw Error('Dokumentet saknar underlag för utdraget.');
      const list=node('ol');for(const s of v)list.append(node('li',s));ed.append(node('h2',label),list);Edit.after(list);changed();},editable,'Öppna dokumentet i redigeringsläge.');
  }
  extract('footnote-list','Samla fotnotstexter i en redigerbar slutlista','[data-note-kind="footnote"]',e=>e.dataset.noteText);
  extract('images-list','Infoga en lista över bildernas alternativtexter','img',e=>e.alt);
  extract('marked-list','Samla markerade textavsnitt i en lista','mark,span[style*="background-color"]',e=>e.textContent.trim());
  extract('citations-list','Samla blockcitat i ett citatregister','blockquote',e=>e.textContent.trim());
  extract('links-list','Infoga e-postlänkar som kontaktlista','a[href^="mailto:"]',e=>e.getAttribute('href').slice(7).split('?')[0]);
  extract('abbrev-list','Samla förklarade förkortningar i en lista','p,li',e=>[...e.textContent.matchAll(/([\p{L}][\p{L} -]{2,60})\s+\((\p{Lu}{2,8})\)/gu)].map(m=>m[2]+' – '+m[1].trim()).join(', '));
  add('textile','Exportera rubriker och stycken som Textile',()=>download('.textile','text/plain',blocks().map(e=>(/^H\d$/.test(e.tagName)?e.tagName.toLowerCase()+'. ':'p. ')+e.textContent).join('\n\n')));
  add('asciidoc','Exportera manus som AsciiDoc',()=>download('.adoc','text/plain',blocks().map(e=>(/^H\d$/.test(e.tagName)?'='.repeat(+e.tagName[1])+' ':e.tagName==='LI'?'* ':'')+e.textContent).join('\n\n')));
  add('restructured','Exportera manus som reStructuredText',()=>download('.rst','text/plain',blocks().map(e=>e.textContent+(/^H\d$/.test(e.tagName)?'\n'+'=-~^"#'[+e.tagName[1]-1].repeat(e.textContent.length):'')).join('\n\n')));
  add('jsonl','Exportera stycken som JSON Lines',()=>download('.jsonl','application/x-ndjson',blocks().map((e,i)=>JSON.stringify({nr:i+1,typ:e.tagName.toLowerCase(),text:e.textContent})).join('\n')));
  add('outline-html','Exportera en klickbar rubrikdisposition med text',()=>{const d=document.implementation.createHTMLDocument(doc.name),nav=d.createElement('ol');d.documentElement.lang='sv';d.body.append(nav);
    for(const e of blocks()){const h=/^H\d$/.test(e.tagName),p=d.createElement(h?e.tagName:'p');p.textContent=e.textContent;if(h){p.id='rubrik-'+(nav.children.length+1);const a=d.createElement('a'),li=d.createElement('li');a.href='#'+p.id;a.textContent=e.textContent;li.append(a);nav.append(li);}d.body.append(p);}download('-disposition.html','text/html','<!doctype html>'+d.documentElement.outerHTML);});
  add('tab-md','Exportera aktuell tabell som Markdown-tabell',c=>{const a=matrix(c),row=r=>'| '+r.map(x=>x.replaceAll('\\','\\\\').replaceAll('|','\\|').replace(/\s*\n\s*/g,' ')).join(' | ')+' |';download('-tabell.md','text/markdown',[row(a[0]),row(a[0].map(()=>'---')),...a.slice(1).map(row)].join('\n'));},rect,'Placera markören i en vanlig tabell.');
  add('tab-sql','Exportera aktuell tabell som SQL-värden',c=>{const a=matrix(c),quoted=v=>"'"+v.replaceAll("'","''")+"'";download('-tabell.sql','text/plain',a.slice(1).map(r=>'INSERT INTO zagros_office VALUES ('+r.map(quoted).join(', ')+');').join('\n'));},rect,'Placera markören i en vanlig tabell.');
  add('tab-xml','Exportera aktuell tabell som XML-poster',c=>{const a=matrix(c),d=document.implementation.createDocument(null,'tabell');for(const r of a.slice(1)){const row=d.createElement('rad');d.documentElement.append(row);r.forEach((s,i)=>{const f=d.createElement('falt');f.setAttribute('namn',a[0][i]);f.textContent=s;row.append(f);});}download('-tabell.xml','application/xml',new XMLSerializer().serializeToString(d));},rect,'Placera markören i en vanlig tabell.');
group='Publicera och jämför';
  add('epub','Exportera en tillgänglig textbok som EPUB 3',async()=>{
    const z=new JSZip(),bookId='urn:uuid:'+uid(),title=doc.name;
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
    const nav=[],content=blocks().map((e,i)=>{const tag=/^H[1-6]$/.test(e.tagName)?e.tagName.toLowerCase():'p';
      if(tag!=='p')nav.push('<li><a href="text.xhtml#p'+i+'">'+esc(e.textContent)+'</a></li>');
      return '<'+tag+' id="p'+i+'">'+esc(e.textContent)+'</'+tag+'>';}).join('\n');
    const page=inner=>'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="sv"><head><title>'+esc(title)+'</title></head><body>'+inner+'</body></html>';
    z.file('mimetype','application/epub+zip',{compression:'STORE'});
    z.file('META-INF/container.xml','<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
    z.file('text.xhtml',page(content));z.file('nav.xhtml',page('<nav epub:type="toc"><h1>Innehåll</h1><ol>'+(nav.join('')||'<li><a href="text.xhtml">Text</a></li>')+'</ol></nav>'));
    z.file('book.opf','<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">'+bookId+'</dc:identifier><dc:title>'+esc(title)+'</dc:title><dc:language>sv</dc:language><meta property="dcterms:modified">'+new Date().toISOString().replace(/\.\d+Z$/,'Z')+'</meta></metadata><manifest><item id="text" href="text.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine><itemref idref="text"/></spine></package>');
    Fieldwork.download(await z.generateAsync({type:'blob',mimeType:'application/epub+zip'}),cleanName(title)+'.epub');
  });
  add('chapters','Exportera ett textmanus per huvudrubrik i ZIP',async()=>{
    const z=new JSZip(),parts=[];let buffer=[],name='Inledning';
    function flush(){if(buffer.length){parts.push([name,buffer.join('\n\n')]);buffer=[];}}
    for(const e of blocks()){if(e.tagName==='H1'){flush();name=e.textContent.trim()||'Kapitel';}buffer.push(e.textContent);}flush();
    if(!parts.length)throw Error('Dokumentet är tomt.');
    parts.forEach(([n,s],i)=>z.file(String(i+1).padStart(3,'0')+'-'+cleanName(n).replace(/[\\/]/g,'-')+'.txt',s));
    Fieldwork.download(await z.generateAsync({type:'blob'}),cleanName(doc.name)+'-kapitel.zip');
  });
  table('crosstab','Korstabulera två kolumner i en frekvenstabell',(a,c)=>{
    const next=(c+1)%a[0].length;if(next===c)throw Error('Två kategorikolumner behövs.');
    const data=a.slice(1),levels=[...new Set(data.map(r=>r[next]))],m=new Map();
    for(const r of data){if(!m.has(r[c]))m.set(r[c],new Map());const row=m.get(r[c]);row.set(r[next],(row.get(r[next])||0)+1);}
    if(levels.length>100)throw Error('Högst 100 kolumnkategorier kan visas.');
    return [[a[0][c],...levels],...[...m].map(([k,v])=>[k,...levels.map(l=>v.get(l)||0)])];
  });
  table('col-compare','Hitta skillnader mellan två textkolumner',(a,c)=>{if(a[0].length<2)throw Error('Tabellen behöver två kolumner.');const k=(c+1)%a[0].length;return [['Datarad',a[0][c],a[0][k]],...a.slice(1).flatMap((r,i)=>r[c]===r[k]?[]:[[i+1,r[c],r[k]]])];});
  table('corrmatrix','Beräkna en korrelationsmatris för talkolumner',a=>{
    const cols=a[0].map((h,i)=>[h,a.slice(1).map(r=>numeric(r[i]))]).filter(([,v])=>v.length>1&&v.every(n=>n!==null));
    if(cols.length<2)throw Error('Minst två fullständiga talkolumner behövs.');
    return [['Kolumn',...cols.map(v=>v[0])],...cols.map(([k,v])=>[k,...cols.map(([,w])=>{try{return fmt(OfficeFormulas.byName.get('CORREL').run([v,w]));}catch{return '—';}})])];
  });
  report('roman-head','Förteckning över numrerade avsnitt',()=>[...ed.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(e=>e.textContent.trim()).filter(s=>/^(?:\d+(?:\.\d+)*|[IVXLCDM]+)[.)\s]/.test(s)));
  report('doi','Register över DOI för vetenskapliga källor',a=>[...new Set(a.flatMap(s=>s.match(/\b10\.\d{4,9}\/[-._;()/:A-Z0-9]+/gi)||[]).map(s=>s.replace(/[.,;]+$/,'').toLowerCase()))]);


  const open=()=>{const c=Edit.current();ToolLibrary.open('Skrivverktyg',entries,e=>{
    if(!e.allowed(c))throw Error(e.reason);
    return Edit.execute(e.id,c);
  });};
  $('review').append(button('Skrivverktyg',open,undefined,'book-open'));
  return {entries,open};
})();

