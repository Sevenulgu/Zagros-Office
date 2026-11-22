'use strict';
function installWriter19(library,tools){
  Office19.install(library,'word',tools);
  const txt=e=>e.textContent.trim(), words=e=>txt(e).match(/[\p{L}\p{N}]+/gu)||[];
  const hasText=e=>!!txt(e),level=e=>+e.tagName[1],headings='h1,h2,h3,h4,h5,h6';
  function headingBefore(e){return [...ed.querySelectorAll(headings)].filter(h=>h===e||!!(h.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING)).at(-1);}
  const tests=[
    ['Rubriker utan avsnittstext',headings,e=>!e.nextElementSibling||e.nextElementSibling.matches(headings)],
    ['Rubriker där dispositionsnivå hoppas över',headings,(e,i,all)=>i>0&&level(e)>level(all[i-1])+1],
    ['Rubriker som saknar synlig text',headings,e=>!hasText(e)],['Rubriker som bara innehåller siffror',headings,e=>/^[\d.\s-]+$/.test(txt(e))],
    ['Rubriker med avslutande kolon',headings,e=>/:$/.test(txt(e))],['Rubriker som slutar med punkt',headings,e=>/\p{L}\.$/u.test(txt(e))],
    ['Rubriker med samma namn på samma nivå',headings,(e,i,all)=>all.slice(0,i).some(v=>v.tagName===e.tagName&&txt(v).toLowerCase()===txt(e).toLowerCase())],
    ['Länkar utan synlig länktext','a',e=>!hasText(e)&&!e.querySelector('img[alt]')],
    ['Länkar med generisk uppmaning','a',e=>/^(här|klicka här|läs mer|mer)$/i.test(txt(e))],
    ['Interna länkar utan mål i dokumentet','a[href^="#"]',e=>!Array.from(ed.querySelectorAll('[id],[name]')).some(n=>n.id===e.hash.slice(1)||n.getAttribute('name')===e.hash.slice(1))],
    ['Länkar som visar hela webbadressen','a',e=>/^https?:\/\//i.test(txt(e))],
    ['Bilder med filnamn som alternativtext','img',e=>/\.(png|jpe?g|gif|webp|svg)$/i.test(e.alt.trim())],
    ['Bilder utan alternativtextattribut','img',e=>!e.hasAttribute('alt')],
    ['Tabeller utan rubrikceller','table',e=>!e.querySelector('th')],
    ['Tabeller med olika antal kolumner per rad','table',e=>new Set([...e.rows].map(r=>[...r.cells].reduce((n,c)=>n+c.colSpan,0))).size>1],
    ['Tabeller som innehåller andra tabeller','table',e=>!!e.querySelector('table')],
    ['Tabeller med endast en datarad','table',e=>e.rows.length===2&&!!e.rows[0].querySelector('th')],
    ['Sammanslagna celler som behöver granskas','td,th',e=>e.colSpan>1||e.rowSpan>1],
    ['Tomma rubrikceller i tabeller','th',e=>!hasText(e)],
    ['Listor med endast en punkt','ul,ol',e=>e.children.length===1],
    ['Listpunkter med inbäddade listor','li',e=>!!e.querySelector('ul,ol')],
    ['Stycken med flera manuella radbrytningar','p',e=>e.querySelectorAll('br').length>1],
    ['Stycken med blandade teckensnitt','p',e=>new Set([...e.querySelectorAll('[style]')].map(v=>v.style.fontFamily).filter(Boolean)).size>1],
    ['Citat som saknar källhänvisning i texten','blockquote',e=>!e.cite&&!e.querySelector('cite,a')],
    ['Textstycken före första rubriken','p',e=>hasText(e)&&!headingBefore(e)]
  ];
  tests.forEach(([label,selector,predicate],i)=>Office19.review(library,'w'+i,label,'Dokumentgranskning',()=>{
    const all=[...ed.querySelectorAll(selector)];
    return all.flatMap((e,j)=>predicate(e,j,all)?[[`${j+1}. ${txt(e).slice(0,85)||e.alt||e.tagName}`,()=>Edit.goto(e)]]:[]);
  }));
  const all=s=>[...ed.querySelectorAll(s)],title=e=>headingBefore(e)?.textContent.trim()||'Inledning';
  const reports=[
    ['Bygg dispositionsmatris med rubriknivåer',()=>[['Nivå','Rubrik'],...all(headings).map(h=>[level(h),txt(h)])]],
    ['Bygg avsnittsregister med ordantal',()=>{const g=Map.groupBy(all('p,li').filter(e=>!e.querySelector('p,li')),title);return [['Avsnitt','Ord'],...[...g].map(([k,es])=>[k,es.reduce((n,e)=>n+words(e).length,0)])];}],
    ['Skapa länkkatalog grupperad efter avsnitt',()=>[['Avsnitt','Länktext','Adress'],...all('a[href]').map(e=>[title(e),txt(e),e.getAttribute('href')])]],
    ['Samla unika webbdomäner i en källtabell',()=>{const g=Map.groupBy(all('a[href^="http"]').filter(e=>e.hostname),e=>e.hostname);return [['Domän','Antal länkar'],...[...g].map(([k,es])=>[k,es.length])];}],
    ['Bygg bildregister med beskrivningar',()=>[['Bild','Avsnitt','Alternativtext'],...all('img').map((e,i)=>[i+1,title(e),e.alt])]],
    ['Sammanställ tabellernas dimensioner',()=>[['Tabell','Rader','Största kolumnantal'],...all('table').map((t,i)=>[i+1,t.rows.length,Math.max(0,...[...t.rows].map(r=>[...r.cells].reduce((n,c)=>n+c.colSpan,0)))])]],
    ['Samla tabellrubriker i en fältförteckning',()=>[['Tabell','Fält'],...all('table').flatMap((t,i)=>[...t.querySelectorAll('th')].map(c=>[i+1,txt(c)]))]],
    ['Samla dokumentets citat med avsnittsnamn',()=>[['Avsnitt','Citat'],...all('blockquote,q').map(e=>[title(e),txt(e)])]],
    ['Gör förteckning över numrerade listor',()=>[['Avsnitt','Steg','Första punkt'],...all('ol').map(e=>[title(e),e.children.length,txt(e.firstElementChild||e)])]],
    ['Skapa checklistregister över alla krysspunkter',()=>[['Avsnitt','Status','Uppgift'],...all('p,li').filter(e=>/^[☑☐✓]/.test(txt(e))).map(e=>[title(e),/^☐/.test(txt(e))?'Öppen':'Klar',txt(e).slice(1).trim()])]],
    ['Ta ut samtliga frågor i dokumentordning',()=>[['Avsnitt','Fråga'],...all('p,li,h2,h3').flatMap(e=>(txt(e).match(/[^.!?]+\?/g)||[]).map(v=>[title(e),v.trim()]))]],
    ['Samla fetmarkerade nyckelbegrepp per avsnitt',()=>[['Avsnitt','Begrepp'],...all('b,strong').filter(hasText).map(e=>[title(e),txt(e)])]],
    ['Skapa register över kursiverade titlar',()=>[['Avsnitt','Kursiverad text'],...all('i,em').filter(hasText).map(e=>[title(e),txt(e)])]],
    ['Sammanställ bildtexter i dokumentordning',()=>[['Avsnitt','Bildtext'],...all('figcaption,caption,p').filter(e=>e.tagName!=='P'||/^(?:Figur|Bild)\s+\d+/i.test(txt(e))).map(e=>[title(e),txt(e)])]],
    ['Inventera explicit angivna språk',()=>[['Element','Språk','Textutdrag'],...all('[lang]').map(e=>[e.tagName,e.lang,txt(e).slice(0,80)])]],
    ['Samla märkta definitioner i en termlista',()=>[['Begrepp','Definition'],...all('p,li').map(txt).filter(s=>/^[^:]{2,55}:\s+\S/.test(s)).map(s=>[s.slice(0,s.indexOf(':')),s.slice(s.indexOf(':')+1).trim()])]],
    ['Bygg kontaktregister från e-postlänkar',()=>[['Namn','E-post'],...all('a[href^="mailto:"]').map(e=>[txt(e),e.getAttribute('href').slice(7).split('?')[0]])]],
    ['Sammanställ dokumentets bokmärken',()=>[['Mål','Avsnitt'],...all('[id],a[name]').map(e=>[e.id||e.name,title(e)])]],
    ['Gör avsnittsvis sammanställning av bilder och tabeller',()=>{const g=Map.groupBy(all('img,table'),title);return [['Avsnitt','Bilder','Tabeller'],...[...g].map(([k,es])=>[k,es.filter(e=>e.tagName==='IMG').length,es.filter(e=>e.tagName==='TABLE').length])];}],
    ['Bygg läsplan från rubriker och första mening',()=>[[ 'Rubrik','Första mening'],...all(headings).map(h=>[txt(h),h.nextElementSibling?.matches('p')?(txt(h.nextElementSibling).match(/^.*?[.!?](?:\s|$)/)?.[0]||txt(h.nextElementSibling)):'' ])]],
    ['Hämta sista meningen i varje avsnitt',()=>{const g=Map.groupBy(all('p').filter(hasText),title);return [['Avsnitt','Avslutning'],...[...g].map(([k,es])=>[k,(txt(es.at(-1)).match(/[^.!?]+[.!?]*\s*$/)||[''])[0].trim()])];}],
    ['Skapa ordlista över förkortningar i versaler',()=>{const g=Map.groupBy(ed.innerText.match(/\b[A-ZÅÄÖ]{2,8}\b/g)||[],s=>s);return [['Förkortning','Förekomster'],...[...g].sort((a,b)=>a[0].localeCompare(b[0],'sv')).map(([k,v])=>[k,v.length])];}],
    ['Samla omarbetningsmarkeringar per avsnitt',()=>[['Avsnitt','Anteckning'],...all('del,ins,mark').map(e=>[title(e),e.tagName+' · '+txt(e)])]],
    ['Samla rader ur alla tabeller med källtabellens nummer',()=>[['Tabell','Rad','Innehåll'],...all('table').flatMap((t,i)=>[...t.rows].map((r,j)=>[i+1,j+1,[...r.cells].map(txt).join(' · ')]))]],
    ['Lista dokumentets längsta stycken i fallande ordning',()=>[['Avsnitt','Ord','Inledning'],...all('p').filter(hasText).map(e=>[title(e),words(e).length,txt(e).slice(0,80)]).sort((a,b)=>b[1]-a[1]).slice(0,20)]]
  ];
  reports.forEach(([label,build],i)=>Office19.add(library,'writer-report',i,label,'Infoga dokumentregister',c=>{
    tools.writable();const rows=build();if(rows.length<2)return notify('Dokumentet saknar sådant innehåll.');
    tools.insert(c,[node('h2',label),tools.table(rows)]);
  }));
}
