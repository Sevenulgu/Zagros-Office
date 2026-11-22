'use strict';
function installWriter16(library, {transform,paragraphs,writable,insert,table}) {
  const add=(id,label,group,fn)=>Workbench16.install(library,id,label,group,fn);
  for(const e of Workbench16.changes)add(e.id,e.label,'Språk och notation',c=>transform(c,e.fn));
  for(const e of Workbench16.studies)add(e.id,e.label,'Analys av löptext',()=>Productivity.results(e.label,e.fn(paragraphs().map((p,i)=>['Stycke '+(i+1),p.innerText]))));
  for(const e of Workbench16.series)add(e.id,e.label,'Talserier i tabell',c=>{
    writable();const t=c.cell?.closest('table');
    if(!t||t.rows.length<2)throw Error('Välj en kolumn i en tabell med rubrikrad och minst en datarad.');
    const k=c.cell.cellIndex,rows=[...t.rows],width=rows[0].cells.length;
    if(rows.some(r=>r.cells.length!==width||[...r.cells].some(td=>td.colSpan!==1||td.rowSpan!==1||td.querySelector('table'))))throw Error('Välj en rektangulär tabell.');
    const ns=rows.slice(1).map(r=>{const raw=r.cells[k].innerText.trim().replace(/[\u00a0 ]/g,'').replace(',','.');if(!raw||!Number.isFinite(Number(raw)))throw Error('Den valda kolumnen behöver innehålla tal på alla datarader.');return Number(raw);});
    const result=e.fn(ns);
    const copy=table(rows.map((r,i)=>[...[...r.cells].map(td=>td.innerText),i===0?e.label:result[i-1]==null?'':result[i-1].toLocaleString('sv',{maximumFractionDigits:6})]));
    t.after(copy);Edit.after(copy);changed();
  });
  function locate(id,label,selector){
    add(id,label,'Navigera i text',c=>{
      const elements=Array.from(selector());if(!elements.length)throw Error('Dokumentet saknar ett sådant avsnitt.');
      const anchor=c.r?.startContainer||c.el||ed;
      const target=elements.find(el=>!el.contains(anchor)&&(anchor.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING))||elements[0];
      Edit.pick(target);target.scrollIntoView({block:'center'});
    });
  }
  locate('next-citation','Markera nästa stycke med källhänvisning',()=>paragraphs().filter(p=>/\([^()\n]*(?:19|20)\d{2}[^()]*\)/.test(p.innerText)));
  locate('next-prompt','Markera nästa obesvarade frågestycke',()=>paragraphs().filter(p=>p.innerText.trim().endsWith('?')));
  locate('next-template','Markera nästa stycke med ofyllda fält',()=>paragraphs().filter(p=>/\{\{.+?\}\}|\[Fyll i.+?\]/i.test(p.innerText)));
  locate('next-term','Markera nästa kursiverade term',()=>ed.querySelectorAll('em,i'));
  locate('next-emphasis','Markera nästa fetstilta passage',()=>ed.querySelectorAll('strong,b'));
  locate('next-email','Markera nästa e-postlänk',()=>ed.querySelectorAll('a[href^="mailto:" i]'));
  locate('next-foot-ref','Markera nästa upphöjda hänvisning',()=>ed.querySelectorAll('sup'));
  locate('next-caption','Markera nästa bild- eller tabelltext',()=>paragraphs().filter(p=>/^(?:figur|tabell|bild)\s+\d/i.test(p.innerText)));
  function sectionAt(c){
    const all=[...ed.children];let top=c.p||c.el;while(top&&top.parentElement!==ed)top=top.parentElement;
    let start=all.indexOf(top);while(start>=0&&!/^H[1-6]$/.test(all[start].tagName))start--;
    if(start<0)throw Error('Placera markören i ett avsnitt med en rubrik.');
    const level=Number(all[start].tagName.slice(1));let stop=start+1;
    while(stop<all.length&&(!/^H[1-6]$/.test(all[stop].tagName)||Number(all[stop].tagName.slice(1))>level))stop++;
    return all.slice(start,stop);
  }
  function chapter(id,label,fn){add(id,label,'Arbeta med avsnitt',c=>fn(sectionAt(c),c));}
  const bodyLines=els=>els.slice(1).map(el=>el.innerText.trim()).filter(Boolean);
  chapter('select-section','Markera rubrik och hela dess avsnitt',els=>{const r=document.createRange();r.setStartBefore(els[0]);r.setEndAfter(els.at(-1));Edit.setRange(r,true);});
  chapter('copy-md-section','Kopiera avsnitt med Markdown-rubriker',els=>Edit.writeClip(els.map(el=>/^H[1-6]$/.test(el.tagName)?'#'.repeat(+el.tagName[1])+' '+el.innerText:el.innerText).join('\n\n')));
  chapter('copy-section-body','Kopiera avsnittets löptext utan rubriker',els=>Edit.writeClip(els.filter(el=>!/^H[1-6]$/.test(el.tagName)).map(el=>el.innerText).join('\n\n')));
  chapter('copy-links-section','Kopiera källänkarna från detta avsnitt',els=>{const links=els.flatMap(el=>[...el.querySelectorAll('a[href]')]);if(!links.length)throw Error('Avsnittet saknar länkar.');return Edit.writeClip([...new Set(links.map(a=>a.textContent+' — '+a.getAttribute('href')))].join('\n'));});
  chapter('section-leads','Skapa avsnittsreferat av styckenas första mening', (els,c)=>{const seg=new Intl.Segmenter('sv',{granularity:'sentence'});const text=bodyLines(els).map(s=>[...seg.segment(s)][0]?.segment.trim()).filter(Boolean);if(!text.length)throw Error('Avsnittet saknar brödtext.');insert({...c,p:els.at(-1)},[node('h3','Sammandrag'),node('p',text.join(' '))]);});
  chapter('section-extract','Samla avsnittets frågor på ett svarsblad',(els,c)=>{const qs=bodyLines(els).flatMap(s=>s.match(/[^!?.\n]+\?/g)||[]);if(!qs.length)throw Error('Avsnittet saknar frågor.');insert({...c,p:els.at(-1)},[table([['Fråga','Ditt svar'],...qs.map(q=>[q.trim(),''])])]);});
  chapter('section-key','Gör stödordslista av avsnittets betonade begrepp',(els,c)=>{const terms=[...new Set(els.flatMap(el=>[...el.querySelectorAll('strong,b,em,i')].map(n=>n.innerText.trim())).filter(Boolean))];if(!terms.length)throw Error('Markera begrepp med fetstil eller kursiv först.');insert({...c,p:els.at(-1)},[table([['Nyckelbegrepp','Förklaring'],...terms.map(t=>[t,''])])]);});
  chapter('section-check','Gör korrekturprotokoll för avsnittets stycken',(els,c)=>{const rows=bodyLines(els);if(!rows.length)throw Error('Avsnittet saknar brödtext.');insert({...c,p:els.at(-1)},[table([['Stycke','Inledning','Kommentar'],...rows.map((s,i)=>[i+1,s.slice(0,75),''])])]);});
  chapter('section-time','Visa lästid och struktur för valt avsnitt',els=>{const w=Workbench16.words(els.map(el=>el.innerText).join(' ')).length;Productivity.results(els[0].innerText,[['Ord',w],['Lästid vid 200 ord/min',Math.ceil(60*w/200)+' s'],['Underrubriker',els.slice(1).filter(el=>/^H/.test(el.tagName)).length],['Textblock',els.length-1]]);});
  chapter('section-number','Numrera avsnittets frågor i läsordning',els=>{writable();let i=0;for(const el of els)if(el.tagName==='P'&&el.innerText.trim().endsWith('?')&&!/^\d+[.)] /.test(el.innerText))el.prepend(document.createTextNode(++i+'. '));if(i)changed();else notify('Inga onumrerade frågor hittades.');});
  chapter('section-table','Skapa ordlista av rader med tankstreck',(els,c)=>{const rows=bodyLines(els).flatMap(s=>s.split('\n')).filter(s=>s.includes(' – ')).map(s=>{const i=s.indexOf(' – ');return [s.slice(0,i),s.slice(i+3)];});if(!rows.length)throw Error('Skriv begrepp – förklaring på en rad.');insert({...c,p:els.at(-1)},[table([['Begrepp','Förklaring'],...rows])]);});
  chapter('section-suboutline','Skapa en punktdisposition av underrubriker',(els,c)=>{const h=els.slice(1).filter(el=>/^H[1-6]$/.test(el.tagName));if(!h.length)throw Error('Avsnittet saknar underrubriker.');const ul=node('ul');for(const el of h)ul.append(node('li',el.innerText));insert({...c,p:els.at(-1)},[ul]);});
}

