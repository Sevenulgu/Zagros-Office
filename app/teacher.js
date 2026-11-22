'use strict';
const teaching=(()=>{
  const str=e=>e.value.trim();
  function input(placeholder='',value=''){const e=node('input');e.placeholder=placeholder;e.value=value;e.maxLength=180;return e}
  function area(placeholder='',value='',rows=4){const e=node('textarea');e.rows=rows;e.placeholder=placeholder;e.value=value;return e}
  function row(...items){const r=node('div',undefined,'fields');r.append(...items);return r}
  function form(title){const f=node('form',undefined,'teacher-form');section(title).append(f);return f}
  function limit(e,max){e.maxLength=max;return e}
  function saveAction(f,label,action){
    const error=node('div','','dlg-feedback error');error.setAttribute('role','alert');const go=node('button',label,'primary');go.type='submit';
    const cancel=button('Avbryt',()=>dialog.close());cancel.type='button';f.append(error,controls(cancel,go));
    f.onsubmit=async e=>{e.preventDefault();if(go.disabled)return;go.disabled=true;error.textContent='';try{await action()}catch(e){error.textContent=e.message||String(e)}finally{go.disabled=false}}
  }
  function secondary(label,fn,cls,ico){const b=button(label,fn,cls,ico);b.type='button';return b}
  function meta(f,placeholder){const name=input(placeholder),subject=input('Till exempel samhällskunskap',doc?.subject||''),group=input('Till exempel 8B',doc?.group||'');name.required=true;f.append(field('Rubrik',name),row(field('Ämne',subject),field('Klass eller grupp',group)));return {name,subject,group}}
  function header(m){const d=node('div');d.append(node('h1',str(m.name)));const sub=[str(m.subject),str(m.group)].filter(Boolean).join(' · ');if(sub)d.append(node('p',sub));return d}
  function draft(m,content,suffix=''){return {...makeDoc(str(m.name)+suffix,content.innerHTML),subject:str(m.subject),group:str(m.group)}}
  async function createSet(docs){
    if(!db)throw Error('Lokal lagring behöver vara tillgänglig för att skapa nya lärardokument.');
    if(switching)throw Error('Ett dokument håller på att öppnas. Försök igen.');
    switching=true;
    try{
      if(!await canLeave())return false;
      const now=Date.now();await new Promise((resolve,reject)=>{const tx=db.transaction(['docs','index'],'readwrite');docs.forEach((d,i)=>{d.rev=1;d.updated=now-i;tx.objectStore('docs').add(d);tx.objectStore('index').add(infoFor(d))});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Dokumenten kunde inte sparas.'));});
      library=await all();$('draftSearch').value='';dialog.close();mount(docs[0]);ed.focus();return true
    }finally{switching=false}
  }
  const sample='1. Vem beslutar om Sveriges lagar?\nA. Regeringen\nB. Riksdagen *\nC. Kommunerna\n\n2. Ge ett exempel på hur medier kan granska makten.\nSvar: En journalist kan undersöka hur kommunen har använt skattepengar.';
  function parseExam(src){
    const text=src.trim().replace(/\r/g,'');
    if(!text)throw Error('Skriv eller klistra in minst en fråga.');
    const groups=[];let lines=[];
    for(const raw of text.split('\n')){const s=raw.trim();if(!s||(/^\d+[.)]\s+/.test(s)&&lines.length)){if(lines.length)groups.push(lines);lines=[]}if(s)lines.push(s)}
    if(lines.length)groups.push(lines);
    return groups.map(([line,...rest],i)=>{
      const q=line.replace(/^\d+[.)]\s+/,'').trim(),err=m=>{throw Error('Fråga '+(i+1)+'. '+m)};
      if(!q||/^(svar\s*:|[A-H][.)]\s)/i.test(q))err('Skriv frågan på en egen rad först.');
      const answers=rest.filter(x=>/^svar\s*:/i.test(x));
      if(answers.length){if(rest.length!==1)err('Ha en enda rad med ”Svar:” efter en öppen fråga.');const key=answers[0].replace(/^svar\s*:/i,'').trim();if(!key)err('Fyll i ett exempelsvar efter ”Svar:”.');return {q,key,options:[]}}
      const options=rest.map(t=>({correct:/\*\s*$/.test(t),text:t.replace(/^[A-H][.)]\s*/i,'').replace(/\*\s*$/,'').trim()}));
      if(options.length<2||options.length>8||options.some(o=>!o.text))err('Lägg till 2–8 alternativ eller skriv ett exempelsvar efter ”Svar:”.');
      if(options.filter(o=>o.correct).length!==1)err('Markera ett rätt alternativ med * sist på raden.');
      return {q,options,key:options.find(o=>o.correct).text}
    })
  }
  function exam(){const f=form('Prov och facit'),m=meta(f,'Till exempel Demokrati och medier'),intro=area('Vad ska eleverna göra?','Läs varje fråga. Kryssa för ett alternativ eller skriv ditt svar.',2),src=area('Klistra in dina frågor', '',9);
    const help=node('details'),summary=node('summary','Visa exempel på frågeformat'),pre=node('pre',sample);help.append(summary,pre,secondary('Använd exemplet',()=>{if(!src.value.trim()||confirm('Ersätta frågorna i formuläret med exemplet?')){src.value=sample;preview()}}));
    const summaryBox=node('div','','subtle');summaryBox.setAttribute('aria-live','polite');
    const preview=()=>{if(!src.value.trim()){summaryBox.textContent='';return}try{const qs=parseExam(src.value);summaryBox.textContent=qs.length+' frågor · '+qs.filter(q=>q.options.length).length+' flervalsfrågor'}catch(e){summaryBox.textContent=e.message}};
    src.addEventListener('input',preview);f.append(field('Instruktion till eleverna',intro),node('p','Markera rätt alternativ med * sist på raden. För öppna frågor skriver du ”Svar:” före exempelsvaret. Lämna en tom rad mellan frågorna.','dlg-note'),help,field('Frågor och svar',src),summaryBox);
    saveAction(f,'Skapa elevprov och facit',async()=>{const qs=parseExam(src.value),student=header(m),key=header(m);
      student.append(node('p','Namn _____________________________    Datum ______________'));if(str(intro))student.append(node('p',str(intro)));
      key.prepend(node('h2','Facit · lärarens exemplar'));
      qs.forEach((q,i)=>{const n=(i+1)+'. '+q.q;student.append(node('h3',n));key.append(node('h3',n));
        if(q.options.length){q.options.forEach((o,j)=>student.append(node('p','☐  '+String.fromCharCode(65+j)+'. '+o.text)));const pos=q.options.findIndex(o=>o.correct);key.append(node('p','Rätt svar: '+String.fromCharCode(65+pos)+'. '+q.key))}
        else{for(let j=0;j<2;j++)student.append(node('p','________________________________________________'));key.append(node('p','Exempel på svar: '+q.key))}
      });if(await createSet([draft(m,student,' – elevprov'),draft(m,key,' – facit')]))notify('Elevprovet är öppet. Facit finns separat under Mina utkast.')})
  }
  const clock=min=>String(Math.floor(min/60)%24).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
  function lesson(){const f=form('Lektionsplan'),m=meta(f,'Till exempel Mediernas roll'),start=input('','09:00'),date=input(),goal=area('Efter lektionen ska eleverna kunna …','',2);start.type='time';start.required=true;date.type='date';date.value=new Date().toLocaleDateString('sv-SE');f.append(row(field('Datum',date),field('Starttid',start)),field('Lektionsmål',goal));
    const group=node('fieldset');group.append(node('legend','Lektionens moment'));const list=node('div'),total=node('div','','summary');total.setAttribute('aria-live','polite');group.append(list);f.append(group,total);
    function rows(){return [...list.children].map(r=>({label:str(r.querySelector('[data-label]')),min:Number(r.querySelector('[data-min]').value)}))}
    function timing(){const [h,min]=start.value.split(':').map(Number),beg=h*60+min,steps=rows(),sum=steps.reduce((v,s)=>v+s.min,0);return {beg,sum,steps}}
    function refresh(){const {beg,sum}=timing();total.textContent=start.value?'Totalt '+sum+' min · Slut '+clock(beg+sum):'Välj starttid.'}
    function step(text='',mins=5){const r=node('div',undefined,'step-row'),n=input('Moment',text),m=input('',String(mins));n.setAttribute('data-label','');m.setAttribute('data-min','');m.type='number';m.min=1;m.max=600;n.required=m.required=true;const del=secondary('',()=>{r.remove();refresh()},'iconbtn','x');del.setAttribute('aria-label','Ta bort moment');r.append(field('Moment',n),field('Minuter',m),del);list.append(r);refresh()}
    group.append(secondary('Lägg till moment',()=>step(),'','plus'));start.oninput=list.oninput=refresh;
    [['Startfråga',5],['Kort genomgång',10],['Eleverna arbetar',25],['Avslutning',5]].forEach(x=>step(...x));
    saveAction(f,'Skapa lektionsplan',async()=>{const {beg,sum,steps}=timing();if(!steps.length)throw Error('Lägg till minst ett moment.');if(beg+sum>=24*60)throw Error('Lektionsplanen behöver rymmas inom samma dag.');const contents=header(m);contents.append(node('p',[date.value,start.value+'–'+clock(beg+sum),sum+' minuter'].filter(Boolean).join(' · ')));if(str(goal))contents.append(node('h2','Mål'),node('p',str(goal)));contents.append(node('h2','Genomförande'));const table=node('table'),hr=table.insertRow();['Tid','Moment','Längd'].forEach(s=>hr.append(node('th',s)));let time=beg;for(const s of steps){const tr=table.insertRow();[clock(time)+'–'+clock(time+s.min),s.label,s.min+' min'].forEach(x=>tr.append(node('td',x)));time+=s.min}contents.append(table);await createSet([draft(m,contents,' – lektionsplan')])})
  }
  function rubric(){const f=form('Bedömningsmatris'),m=meta(f,'Till exempel Resonemang om källor');f.append(node('p','Skriv vad du vill bedöma och vad du letar efter i elevens svar. Kolumnen för elevexempel fyller du i vid bedömningen.','dlg-note'));
    const list=node('div');f.append(list);function add(criterion='',descr=''){const fs=node('fieldset');fs.append(node('legend','Bedömningspunkt'));const c=input('Till exempel Användning av begrepp',criterion),d=area('Vad ska eleven kunna visa?',descr,2);c.required=d.required=true;fs.append(field('Kriterium',c),field('Tecken på kunskap',d),secondary('Ta bort punkt',()=>fs.remove(),'','minus'));list.append(fs)}
    add();f.append(secondary('Lägg till punkt',()=>add(),'','plus'));saveAction(f,'Skapa matris',async()=>{if(!list.children.length)throw Error('Lägg till minst en bedömningspunkt.');const contents=header(m);contents.append(node('p','Elev ____________________________    Datum ______________'));const t=node('table'),thead=t.insertRow();['Kriterium','Tecken på kunskap','Exempel ur elevens arbete'].forEach(x=>thead.append(node('th',x)));for(const fs of list.children){const r=t.insertRow();r.append(node('td',str(fs.querySelector('input'))),node('td',str(fs.querySelector('textarea'))),node('td',' '))}contents.append(t,node('h2','Nästa steg'),node('p',' '));await createSet([draft(m,contents,' – matris')])})
  }
  const standard=[
    ['Styrka · begrepp','Du använder begreppet på rätt sätt och visar med ett eget exempel vad det betyder.'],
    ['Styrka · jämförelse','Du visar både en likhet och en skillnad och förklarar dem med egna ord.'],
    ['Nästa steg · resonemang','Välj ett av dina exempel. Förklara varför det händer och vilken konsekvens det kan få.'],
    ['Nästa steg · källor','Berätta vem som står bakom källan och hur det påverkar vad du kan använda den till.']
  ];
  function feedback(){
    section('Responsbank');const f=node('div',undefined,'teacher-form'),select=node('select'),name=input('Namn på formuleringen'),text=area('Skriv en kommentar', '',4),notice=node('div','','dlg-feedback');notice.setAttribute('role','status');body.append(f);const cached=getItem('respons-v1');let items;try{items=cached===null?standard.map(x=>x.slice()):JSON.parse(cached)}catch{items=standard.map(x=>x.slice())}
    function render(index){select.replaceChildren();items.forEach(([label],i)=>select.add(new Option(label,String(i))));select.add(new Option('Ny egen formulering','new'));select.value=index<items.length&&index>=0?String(index):'new';show()}
    function show(){const picked=items[Number(select.value)]||['',''];name.value=picked[0];text.value=picked[1];notice.textContent=''}
    function persist(next){try{localStorage.setItem('sr-respons-v1',JSON.stringify(next));items=next;return true}catch{notice.textContent='Formuleringen kunde inte sparas på datorn.';return false}}
    select.onchange=show;f.append(field('Välj en formulering',select),field('Namn i banken',name),field('Text att infoga',text));
    const row=node('div',undefined,'row-controls');row.append(secondary('Spara i banken',()=>{if(!str(name)||!str(text)){notice.textContent='Fyll i både namn och kommentar.';return}const next=items.slice(),pos=select.value==='new'?items.length:Number(select.value);next[pos]=[str(name),str(text)];if(persist(next)){render(pos);notice.textContent='Formuleringen har sparats.'}}),secondary('Ta bort',()=>{if(select.value==='new')return;if(!confirm('Ta bort formuleringen ur responsbanken?'))return;const pos=Number(select.value);if(persist(items.filter((_,i)=>i!==pos)))render(Math.min(pos,items.length-1))}));
    const insert=secondary('Infoga i dokumentet',()=>{if(!str(text)){notice.textContent='Skriv en kommentar först.';return}const s=str(text);dialog.close();command('insertText',s)},'primary');f.append(row,notice,controls(insert));render(0)
  }
  function tags(){const f=form('Ämne och klass'),subject=input('Till exempel religion',doc.subject||''),group=input('Till exempel 7A',doc.group||'');f.append(row(field('Ämne',subject),field('Klass eller grupp',group)));saveAction(f,'Spara',async()=>{if(!db)throw Error('Lokal lagring är inte tillgänglig.');doc.subject=str(subject);doc.group=str(group);changed();await saveDraft();dialog.close();notify('Ämne och klass har sparats.')})}
  for(const [id,fn] of Object.entries({exam,lesson,rubric,feedback,tags}))$(id).onclick=fn;
  return {parseExam}
})();
