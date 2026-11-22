'use strict';
function installWriter17(library,{insert,writable,paragraphs,table:writerTable}){
  const U=PlanningUI17,add=(id,label,group,run)=>U.add(library,id,label,group,run);
  const heading=text=>node('h2',text),para=text=>node('p',text);
  function selection(c){
    const t=c.cell?.closest('table');
    if(t)return [...t.rows].map(r=>[...r.cells].map(td=>td.innerText).join('\t')).join('\n');
    return Edit.selected(c)?c.r.toString():'';
  }
  U.register(library,c=>{writable();return {source:selection(c),action:'Infoga resultattabell',commit:rows=>insert(c,[writerTable(rows.map(r=>r.map(U.display)))])};});
  function compose(id,label,hint,sample,create){
    add(id,label,'Bearbeta undervisningsmaterial',c=>{
      writable();const f=Edit.textbox(selection(c)||sample,true);
      Edit.form(label,[['Underlag',f]],v=>{
        const lines=v.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
        if(!lines.length||lines.length>500)throw Error('Ange 1–500 rader.');
        insert(c,create(lines));
      },'Infoga i dokumentet',hint);
    });
  }
  function parts(line,n){const a=line.split(/\t|\|/).map(v=>v.trim());if(a.length!==n||a.some(v=>!v))throw Error('Ange '+n+' ifyllda fält på varje rad.');return a;}
  compose('gap-key','Gör lucktext och facit från ord inom dubbla klamrar','Sätt {{ }} runt orden som ska döljas.','En {{motion}} är ett förslag.',lines=>{
    const answers=[],task=lines.map(s=>para(s.replace(/\{\{([^{}]+)\}\}/g,(_,word)=>{answers.push(word.trim());return '________ ('+answers.length+')';})));
    if(!answers.length)throw Error('Markera minst ett ord med {{ }}.');
    return [...task,heading('Facit'),...answers.map((s,i)=>para((i+1)+'. '+s))];
  });
  compose('cue-script','Skapa rollmanus med motspelarens sista replik som ledtråd','Ange roll | replik i spelordning.','Liv | Är alla här?\nKim | Ja, vi kan börja.',lines=>{
    const turns=lines.map(s=>parts(s,2));
    return [...new Set(turns.map(r=>r[0]))].flatMap(name=>[heading(name),...turns.flatMap(([who,text],i)=>who===name?[para(i?'Efter '+turns[i-1][0]+' ”'+turns[i-1][1]+'”':'Första replik'),para(text)]:[])]);
  });
  compose('merge-letters','Skapa personliga brev från en text med fältnamn','Skriv brevet på första raden, fältnamn på andra raden och sedan mottagarrader med | mellan fälten.','Hej {{namn}}, vi ses i {{sal}}.\nnamn | sal\nLiv | Sal 2',lines=>{
    if(lines.length<3)throw Error('Ange brevtext, fältnamn och mottagare.');
    const fields=lines[1].split('|').map(s=>s.trim());
    const tags=[...lines[0].matchAll(/\{\{([^}]+)\}\}/g)].map(m=>m[1]);
    if(!tags.length||tags.some(t=>!fields.includes(t))||new Set(fields).size!==fields.length)throw Error('Kontrollera fältnamnen i brevet och rubrikraden.');
    return lines.slice(2).flatMap(s=>{const r=parts(s,fields.length);return [heading(r[0]),para(lines[0].replace(/\{\{([^}]+)\}\}/g,(_,k)=>r[fields.indexOf(k)]))];});
  });
  compose('sources-year','Skapa källnycklar med bokstav för samma författare och år','Ange författare | år | titel.','Lind | 2025 | Vatten\nLind | 2025 | Jord',lines=>{
    const rs=lines.map(s=>parts(s,3)).sort((a,b)=>a.join('\t').localeCompare(b.join('\t'),'sv'));
    const groups=Map.groupBy(rs,r=>JSON.stringify(r.slice(0,2)));
    const letters=n=>n>26?letters(Math.floor((n-1)/26))+letters(1+(n-1)%26):String.fromCharCode(96+n);
    return [writerTable([['Källnyckel','Titel'],...[...groups.values()].flatMap(g=>g.map(([a,y,t],i)=>[a+' '+y+(g.length>1?letters(i+1):''),t]))])];
  });
  compose('script-sides','Dela intervjufrågor och följdfrågor i tvåspaltsmanus','Ange huvudfråga | följdfråga. Samma huvudfråga grupperas.','Vad hände? | När började det?\nVad hände? | Vilka var där?',lines=>{
    const groups=Map.groupBy(lines.map(s=>parts(s,2)),r=>r[0]);return [writerTable([['Huvudfråga','Följdfrågor'],...[...groups].map(([k,rs])=>[k,rs.map(v=>'• '+v[1]).join('\n')])])];
  });
  compose('sorting-cards','Skapa blandade sorteringskort och en kategorinyckel','Ange kategori | korttext. Korten varvas mellan kategorierna.','Fakta | Sverige är med i EU.\nÅsikt | Sommaren är bäst.',lines=>{
    const groups=[...Map.groupBy(lines.map(s=>parts(s,2)),r=>r[0]).values()],out=[];
    for(let i=0;i<Math.max(...groups.map(g=>g.length));i++)for(const g of groups)if(g[i])out.push(g[i]);
    return [heading('Sorteringskort'),writerTable([['Kort','Text'],...out.map((r,i)=>[i+1,r[1]])]),heading('Kategorinyckel'),...groups.map(g=>para(g[0][0]+' – '+g.map(r=>out.indexOf(r)+1).join(', ')))];
  });
  compose('paragraph-order','Gör ett ordningspussel med lösningsnyckel','Ange minst två meningar eller steg i rätt ordning, ett per rad.','Fröet gror.\nPlantan växer.\nBlomman slår ut.',lines=>{
    if(lines.length<2)throw Error('Skriv minst två steg.');
    const order=lines.map((v,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    if(order.every((v,i)=>v===i))order.push(order.shift());
    return [writerTable([['Kort','Steg','Min ordning'],...order.map((v,i)=>[i+1,lines[v],''])]),para('Lösning: '+lines.map((_,i)=>order.indexOf(i)+1).join(' → '))];
  });
  compose('scene-lines','Numrera repliker inom varje scen','Ange scen | talare | replik. Numreringen börjar om för varje scen.','Scen A | Kim | Hej!\nScen A | Liv | Välkommen.',lines=>[...Map.groupBy(lines.map(s=>parts(s,3)),r=>r[0])].flatMap(([k,g])=>[heading(k),...g.map((r,i)=>para((i+1)+'. '+r[1]+': '+r[2]))]));
  compose('crossrefs','Bygg en hänvisningslista av märkta avsnitt','Ange kod | rubrik | hänvisning till annan kod. Skriv – för sista avsnittet.','A | Inledning | B\nB | Beslut | –',lines=>{
    const rows=lines.map(s=>parts(s,3)),map=new Map(rows.map(([id,title],i)=>[id,(i+1)+'. '+title]));
    if(map.size!==rows.length)throw Error('Varje avsnitt behöver en egen kod.');
    return rows.map(([id,t,k])=>{if(k!=='–'&&!map.has(k))throw Error('Okänd avsnittskod '+k);return para(map.get(id)+(k==='–'?'':'  →  Se '+map.get(k)));});
  });
  compose('branch-story','Bygg ett valbart läsäventyr med numrerade vägval','Ange kod | text | ja-kod | nej-kod. Skriv SLUT för en slutpunkt.','A | Går du in? | B | SLUT\nB | Fortsätter du? | A | SLUT',lines=>{
    const rs=lines.map(s=>parts(s,4)),ids=rs.map(r=>r[0]);if(ids.includes('SLUT')||new Set(ids).size!==ids.length)throw Error('Välj unika koder. SLUT är reserverad.');
    const ref=k=>{if(k==='SLUT')return 'Avsluta';if(!ids.includes(k))throw Error('Okänd hänvisning '+k);return 'Gå till '+(ids.indexOf(k)+1);};
    return rs.flatMap(([k,s,y,n],i)=>[heading('Avsnitt '+(i+1)),para(s),para('Ja: '+ref(y)+'   Nej: '+ref(n))]);
  });
  const blocks=()=>paragraphs().map((el,i)=>({el,i:i+1,text:el.innerText.trim()}));
  function review(id,label,fn){add(id,label,'Granska dokumentstruktur',()=>Productivity.results(label,fn(blocks())));}
  review('heading-twins','Hitta rubriker med samma namn på olika platser',bs=>[...Map.groupBy(bs.filter(b=>/^H[1-6]$/.test(b.el.tagName)),b=>b.text.toLocaleLowerCase('sv'))].flatMap(([k,rs])=>rs.length>1?[[rs[0].text,rs.map(b=>b.i).join(', ')]]:[]));
  review('number-gaps','Hitta förstörda nummerföljder i manuella steglistor',bs=>{let prev=null;return bs.flatMap(b=>{const m=/^(\d+)[.)]\s/.exec(b.text);if(!m){prev=null;return [];}const n=+m[1],old=prev;prev=n;return old!=null&&n!==1&&n!==old+1?[[b.i,'Väntat '+(old+1),b.text]]:[];});});
  review('caption-refs','Kontrollera figurhänvisningar mot figurtexternas nummer',bs=>{const labels=new Set(bs.flatMap(b=>/^Figur\s+(\d+)\s*[.:–-]/i.exec(b.text)?.slice(1)||[]));return bs.flatMap(b=>[...b.text.matchAll(/\bfigur\s+(\d+)/ig)].filter(m=>!labels.has(m[1])).map(m=>[b.i,m[0],'Ingen motsvarande figurtext']));});
  review('link-conflict','Hitta likadana länktexter som leder till olika adresser',()=>[...Map.groupBy([...ed.querySelectorAll('a[href]')],a=>a.textContent.trim().toLowerCase())].flatMap(([k,as])=>{const urls=[...new Set(as.map(a=>a.getAttribute('href')))];return urls.length>1?[[k,urls.join(' · ')]]:[];}));
  review('anchor-check','Kontrollera om dokumentets interna länkmål finns',()=>[...ed.querySelectorAll('a[href^="#"]')].flatMap(a=>{const ref=a.getAttribute('href').slice(1);return [...ed.querySelectorAll('[id],a[name]')].some(el=>el.id===ref||el.getAttribute('name')===ref)?[]:[[a.textContent,ref]];}));
  review('spread-header','Lista tabeller med dubbletter i rubrikraden',()=>[...ed.querySelectorAll('table')].flatMap((t,i)=>{const names=[...(t.rows[0]?.cells||[])].map(c=>c.innerText.trim().toLowerCase());return [...new Set(names.filter((v,j)=>v&&names.indexOf(v)<j))].map(v=>[i+1,v]);}));
  review('unit-mix','Hitta stycken som blandar längdenheter',bs=>bs.flatMap(b=>{const units=[...new Set([...b.text.matchAll(/\d\s*(mm|cm|km|m)\b/gi)].map(m=>m[1].toLowerCase()))];return units.length>1?[[b.i,units.join(', '),b.text]]:[];}));
  review('glossary-spans','Bygg sakregister för ord markerade i fetstil',bs=>[...Map.groupBy(bs.flatMap(b=>[...b.el.querySelectorAll('strong,b')].map(t=>[t.innerText.trim(),b.i]).filter(r=>r[0])),r=>r[0])].sort((a,b)=>a[0].localeCompare(b[0],'sv')).map(([k,rs])=>[k,[...new Set(rs.map(r=>r[1]))].join(', ')]));
  review('unfilled-work','Hitta svarsrader som fortfarande är tomma efter en fråga',bs=>bs.flatMap((b,i)=>b.text.endsWith('?')&&/^[_….\s]{3,}$/.test(bs[i+1]?.text||'')?[[b.i,b.text]]:[]));
  review('quote-close','Hitta stycken med öppet svenskt dubbelt citat',bs=>bs.filter(b=>(b.text.match(/[“”]/g)||[]).length%2===1).map(b=>[b.i,b.text]));
}
