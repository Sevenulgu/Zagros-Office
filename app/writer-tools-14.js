'use strict';
const WriterTools14=(()=>{
  const entries=[],T=TextLab14;
  function add(id,label,group,run,allow=()=>true){const key='writer14-'+id;entries.push({id:key,label,group,run,allow});(commandCatalog[group]||=[]).push([key,label]);Edit.add(key,run,allow);}
  for(const t of T.edits)add(t.id,t.label,t.group,c=>Edit.changeText(c,t.fn),c=>ed.isContentEditable&&Edit.selected(c));
  for(const t of T.reports)add('report-'+t.id,t.label,t.group,()=>T.show(t.label,t.fn(ed.innerText.split(/\r?\n/))));
  function tableCopy(label,fn){add('table-'+entries.length,label,'Tabellanalys',c=>{
    const table=c.cell.closest('table'),rows=[...table.rows];
    if(rows.length<2||rows.some(r=>r.cells.length!==rows[0].cells.length||[...r.cells].some(t=>t.colSpan!==1||t.rowSpan!==1||t.querySelector('table'))))throw Error('Välj en rektangulär tabell med rubrikrad och datarader.');
    const data=rows.map(r=>[...r.cells].map(t=>t.innerText.trim())),result=fn(data,c.cell.cellIndex);
    const copy=node('table');for(const [i,line] of result.entries()){const row=copy.insertRow();for(const v of line)row.append(node(i?'td':'th',String(v??'')));}
    table.after(copy);Edit.after(copy);changed();
  },c=>ed.isContentEditable&&!!c.cell);}
  const number=v=>{const s=v.trim().replace(/\u00a0/g,'').replace(',','.');return s!==''&&Number.isFinite(Number(s))?Number(s):null;};
  const fmt=v=>v==null?'':Number.isFinite(v)?Number(v.toFixed(4)).toLocaleString('sv',{maximumFractionDigits:4}):'';
  function derived(label,head,calc){
    tableCopy(label,(d,k)=>{const values=d.slice(1).map(r=>number(r[k]));if(values.some(x=>x===null))throw Error('Alla datarader i vald kolumn behöver innehålla tal.');
      const result=calc(values);return [[...d[0],head],...d.slice(1).map((r,i)=>[...r,fmt(result[i])])];});
  }
  const sum=v=>v.reduce((a,b)=>a+b,0),avg=v=>sum(v)/v.length,asc=(a,b)=>a-b;
  derived('Beräkna skillnad mot föregående rad','Förändring',a=>a.map((n,i)=>i?n-a[i-1]:null));
  derived('Beräkna procentuell förändring per rad','Förändring (%)',a=>a.map((n,i)=>i&&a[i-1]?(n/a[i-1]-1)*100:null));
  derived('Visa varje rads andel av summan','Andel (%)',a=>{const s=sum(a);return a.map(n=>s?n/s*100:null);});
  derived('Beräkna ackumulerad andel','Ackumulerad andel (%)',a=>{let p=0;const s=sum(a);return a.map(n=>s?(p+=n)/s*100:null);});
  derived('Beräkna löpande medelvärde','Löpande medel',a=>{let s=0;return a.map((n,i)=>(s+=n)/(i+1));});
  derived('Visa löpande toppvärde','Topp hittills',a=>{let m=-Infinity;return a.map(n=>m=Math.max(m,n));});
  derived('Visa löpande bottenvärde','Lägst hittills',a=>{let m=Infinity;return a.map(n=>m=Math.min(m,n));});
  derived('Visa avstånd från hittills högsta värde','Avstånd till toppen',a=>{let m=-Infinity;return a.map(n=>(m=Math.max(m,n))-n);});
  derived('Centrera värden kring medelvärdet','Avvikelse från medel',a=>{const m=avg(a);return a.map(n=>n-m);});
  derived('Standardisera med z-värden','Z-värde',a=>{const m=avg(a),s=Math.sqrt(avg(a.map(n=>(n-m)**2)));return a.map(n=>s?(n-m)/s:0);});
  derived('Visa avstånd till medianen','Medianavstånd',a=>{const v=[...a].sort(asc),m=(v[(v.length-1)>>1]+v[v.length>>1])/2;return a.map(n=>n-m);});
  derived('Rangordna tal med delad placering','Placering',a=>{const rank=new Map([...a].sort((x,y)=>y-x).map((x,i)=>[x,i+1]).reverse());return a.map(n=>rank.get(n));});
  derived('Beräkna tät rang utan luckor','Tät rang',a=>{const m=new Map([...new Set(a)].sort((x,y)=>y-x).map((v,i)=>[v,i+1]));return a.map(n=>m.get(n));});
  derived('Visa varje tals frekvens','Frekvens',a=>{const m=new Map();for(const x of a)m.set(x,(m.get(x)||0)+1);return a.map(x=>m.get(x));});
  derived('Beräkna glidande median av tre värden','Median (3)',a=>a.map((n,i)=>i<2?null:a.slice(i-2,i+1).sort(asc)[1]));
  derived('Utjämna en talserie exponentiellt','Utjämnat (α = 0,5)',a=>{let last=a[0];return a.map(n=>last=(n+last)/2);});
  derived('Beräkna andra differensen','Andra differensen',a=>a.map((n,i)=>i<2?null:n-2*a[i-1]+a[i-2]));
  derived('Visa nästa rads tal som jämförelse','Nästa värde',a=>a.map((n,i)=>a[i+1]??null));
  derived('Beräkna värde i procent av högsta tal','Procent av maximum',a=>{const max=Math.max(...a);return a.map(n=>max?n/max*100:null);});
  derived('Visa skillnad från startvärdet','Skillnad från start',a=>a.map(n=>n-a[0]));
  const field=(label,head,fn)=>tableCopy(label,(d,k)=>[[...d[0],head],...d.slice(1).map(r=>[...r,fn(r[k])])]);
  field('Bryt ut domän ur e-postkolumn','E-postdomän',s=>s.match(/@([^@\s]+)$/)?.[1]||'');
  field('Bryt ut användarnamn ur e-postkolumn','Användarnamn',s=>s.match(/^([^@\s]+)@/)?.[1]||'');
  field('Bryt ut filändelse ur sökväg','Filändelse',s=>s.split(/[\\/]/).pop().match(/\.([^.]+)$/)?.[1]||'');
  field('Bryt ut filnamn ur sökväg','Filnamn',s=>s.split(/[\\/]/).pop());
  field('Bryt ut webbplats ur URL-kolumn','Webbplats',s=>{try{return new URL(s).hostname;}catch{return '';}});
  field('Bryt ut kvartal ur ISO-datum','Kvartal',s=>{const m=/^\d{4}-(0[1-9]|1[0-2])-\d\d$/.exec(s);return m?'Q'+Math.ceil(+m[1]/3):'';});
  field('Bryt ut initialer ur namnkolumn','Initialer',s=>T.words(s).map(w=>w[0].toLocaleUpperCase('sv')).join('.'));
  field('Beräkna ordantal för varje tabellrad','Ord',s=>T.words(s).length);
  field('Bryt ut första talet ur blandad text','Första tal',s=>s.match(/[-+]?\d+(?:[.,]\d+)?/)?.[0]||'');
  field('Skapa söknyckel utan accenter','Söknyckel',s=>s.normalize('NFD').replace(/\p{M}+/gu,'').toLowerCase().trim());
  const filter=(label,pred)=>tableCopy(label,(d,k)=>[d[0],...d.slice(1).filter((r,i)=>pred(r[k],i,r))]);
  filter('Visa endast negativa poster',s=>number(s)<0);
  filter('Visa endast nollvärden',s=>number(s)===0);
  filter('Visa rader med både text och siffror',s=>/\p{L}/u.test(s)&&/\d/.test(s));
  filter('Visa rader som innehåller en webbadress',s=>/https?:\/\//i.test(s));
  filter('Visa rader med ofullständiga fält',(_s,_i,r)=>r.some(v=>v===''));
  tableCopy('Samla de första raderna per nyckel',(d,k)=>{const seen=new Set();return [d[0],...d.slice(1).filter(r=>!seen.has(r[k])&&seen.add(r[k]))];});
  tableCopy('Samla de sista raderna per nyckel',(d,k)=>{const seen=new Set();return [d[0],...d.slice(1).reverse().filter(r=>!seen.has(r[k])&&seen.add(r[k])).reverse()];});
  tableCopy('Visa antal ifyllda rutor per kolumn',d=>[['Kolumn','Ifyllda','Tomma'],...d[0].map((v,k)=>{const n=d.slice(1).filter(r=>r[k]!=='').length;return [v,n,d.length-1-n];})]);
  tableCopy('Visa minsta och största ordlängd per kolumn',d=>[['Kolumn','Kortaste ord','Längsta ord'],...d[0].map((v,k)=>{const ns=d.slice(1).flatMap(r=>T.words(r[k]).map(w=>w.length));return [v,ns.length?ns.reduce((a,b)=>Math.min(a,b)):0,ns.reduce((a,b)=>Math.max(a,b),0)];})]);
  tableCopy('Jämför intilliggande tabellrader',(d,k)=>[['Rad','Föregående','Nuvarande'],...d.slice(2).flatMap((r,i)=>r[k]===d[i+1][k]?[]:[[i+3,d[i+1][k],r[k]]])]);
  const structure=(id,label,fn)=>add(id,label,'Dokumentöversikt',()=>T.show(label,fn()));
  const headings=()=>[...ed.querySelectorAll('h1,h2,h3,h4,h5,h6')];
  structure('head-depth','Visa rubriknivåernas fördelning',()=>T.freq(headings().map(h=>'Nivå '+h.tagName[1])));
  structure('head-repeats','Lista identiska rubriker',()=>T.freq(headings().map(h=>h.innerText.trim())).filter(([,n])=>n>1));
  structure('head-jump','Visa överhoppade rubriknivåer',()=>headings().flatMap((h,i,a)=>i&&+h.tagName[1]>+a[i-1].tagName[1]+1?[[h.innerText,a[i-1].tagName+' → '+h.tagName]]:[]));
  structure('lists','Lista antal punkter i varje lista',()=>[...ed.querySelectorAll('ol,ul')].map((l,i)=>['Lista '+(i+1),l.children.length]));
  structure('tables','Visa alla tabellers storlek',()=>[...ed.querySelectorAll('table')].map((t,i)=>['Tabell '+(i+1),t.rows.length+' × '+Array.from(t.rows).reduce((m,r)=>Math.max(m,r.cells.length),0)]));
  structure('combined','Registrera sammanslagna tabellceller',()=>[...ed.querySelectorAll('td,th')].filter(c=>c.rowSpan>1||c.colSpan>1).map(c=>[c.innerText,c.rowSpan+' × '+c.colSpan]));
  structure('empty-links','Lista länkar utan synlig text',()=>[...ed.querySelectorAll('a[href]')].filter(n=>!n.innerText.trim()).map(n=>[n.getAttribute('href'),'']));
  structure('same-links','Visa länkar som återanvänds',()=>T.freq([...ed.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))).filter(([,n])=>n>1));
  structure('images-bytype','Gruppera inbäddade bilder efter filtyp',()=>T.freq([...ed.querySelectorAll('img')].map(i=>i.src.match(/^data:([^;]+)/)?.[1]||'Annan bildkälla')));
  structure('quotes','Lista blockcitat med ordantal',()=>[...ed.querySelectorAll('blockquote')].map(b=>[b.innerText,T.words(b.innerText).length]));
  function open(group){
    const c=Edit.current();ToolLibrary.open(group||'Manusverktyg',entries.filter(e=>!group||e.group===group),e=>{
      if(!e.allow(c))throw Error(e.group==='Tabellanalys'?'Placera markören i den tabell du vill analysera.':'Markera den text som ska bearbetas.');
      return Edit.execute(e.id,c);
    });
  }
  function mount(){for(const [tab,label,filter,glyph] of [['review','Textanalys','Textanalys','search'],['review','Manusverktyg',null,'book-open'],['insert','Tabellanalys','Tabellanalys','table-2'],['references','Dokumentöversikt','Dokumentöversikt','list-tree']]){
    const btn=button(label,()=>open(filter),undefined,glyph);btn.onmousedown=e=>e.preventDefault();$(tab).append(btn);
  }
    MaterialBar.add(document.querySelector('.toolwrap'),'writer',[
      ['Bearbeta text','type',()=>open('Textbearbetning')],['Analysera tabell','table-2',()=>open('Tabellanalys')],
      ['Stavningskontroll','spell-check',()=>Spelling.review()],['Granska språk','search',()=>open('Textanalys')],['Visa dokumentöversikt','list-tree',()=>open('Dokumentöversikt')]
    ]);
  }
  return {entries,open,mount};
})();
