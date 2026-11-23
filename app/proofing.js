'use strict';
const SearchMark=(()=>{
  function clear(){for(const name of ['papyra-find-all','papyra-find-current'])globalThis.CSS?.highlights?.delete(name);}
  function paint(active,hits=[]){
    clear();
    if(!active)return;
    if(globalThis.CSS?.highlights&&globalThis.Highlight){
      CSS.highlights.set('papyra-find-all',new Highlight(...hits.slice(0,1500)));
      CSS.highlights.set('papyra-find-current',new Highlight(active));
    }
    const el=active.startContainer.parentElement,scroller=el?.closest('#desk,.slide-stage');
    if(scroller){
      const r=active.getBoundingClientRect(),v=scroller.getBoundingClientRect();
      const dy=r.top<v.top+8||r.bottom>v.bottom-8?r.top-v.top-Math.max(8,(v.height-Math.min(v.height,r.height))/2):0;
      const dx=r.left<v.left? r.left-v.left-8:r.right>v.right?r.right-v.right+8:0;
      if(dx||dy)scroller.scrollBy({left:dx,top:dy,behavior:'instant'});
    }else el?.scrollIntoView({block:'nearest'});
  }
  // Update the original text nodes so formatting on either side of a correction survives.
  function replace(r,value){
    const parts=Edit.chunks({r});
    if(!parts.length)return;
    let pos=0;
    parts.forEach(({n,a,b},i)=>{
      const end=i===parts.length-1?value.length:Math.min(value.length,pos+b-a);
      n.replaceData(a,b-a,value.slice(pos,end));pos=end;
    });
  }
  dialog.addEventListener('close',clear);
  document.addEventListener('draftleaving',clear);
  return {clear,paint,replace};
})();

const Spelling=(()=>{
  // These common Swedish typing errors also work without a Windows language pack.
  const examples={
    'ståppar':'stoppar','stavfellet':'stavfelet','stavvning':'stavning','stavnig':'stavning','stvaning':'stavning','stavnning':'stavning',
    'stavkontrol':'stavkontroll','stavningskontrol':'stavningskontroll','kontrolera':'kontrollera','kontrol':'kontroll',
    'defenitivt':'definitivt','definitift':'definitivt','igentligen':'egentligen','egenteligen':'egentligen','egentilgen':'egentligen',
    'intresant':'intressant','intressangt':'intressant','intesant':'intressant','intreserade':'intresserade','intreserad':'intresserad',
    'tilsammans':'tillsammans','tillsamans':'tillsammans','tilbaka':'tillbaka','tilräckligt':'tillräckligt',
    'tillexempel':'till exempel','tillexempell':'till exempel','tillochmed':'till och med','överhuvudtaget':'över huvud taget',
    'desutom':'dessutom','desvärre':'dessvärre','tyvär':'tyvärr','tyverr':'tyvärr','föresten':'förresten','föressten':'förresten',
    'ännnu':'ännu','aldrigg':'aldrig','alldrig':'aldrig','allrig':'aldrig','altså':'alltså','ocksåå':'också',
    'lungn':'lugn','lungnt':'lugnt','nödvändiggt':'nödvändigt','nödvänligt':'nödvändigt',
    'kanshe':'kanske','kannske':'kanske','kankse':'kanske','självkart':'självklart','självkklart':'självklart',
    'förståss':'förstås','förståellse':'förståelse',
    'förän':'förrän','förrens':'förrän','männsikor':'människor','mäniskor':'människor','mäniska':'människa','människorr':'människor',
    'använa':'använda','anvädning':'användning','anvädnare':'användare','använderna':'användarna',
    'dokumentt':'dokument','dokumment':'dokument','dokumet':'dokument','dokumnet':'dokument','dokkument':'dokument',
    'presenation':'presentation','presentaion':'presentation','presentaiton':'presentation','kalkyblad':'kalkylblad',
    'skrivprogam':'skrivprogram','funktioen':'funktionen','funktin':'funktion','fuktion':'funktion','funktioenr':'funktioner',
    'lekiton':'lektion','lektoin':'lektion','leksion':'lektion','lärrae':'lärare','lärraren':'läraren','eleverr':'elever',
    'samhälskunskap':'samhällskunskap','samhällskunksap':'samhällskunskap','demokratti':'demokrati','demorkati':'demokrati',
    'källkrtik':'källkritik','källkiritik':'källkritik','riksadgen':'riksdagen','regeirngen':'regeringen',
    'imformation':'information','informaiton':'information','komunikation':'kommunikation','komunikera':'kommunicera',
    'rekomendera':'rekommendera','rekomendation':'rekommendation','abbonemang':'abonnemang','prenumerarion':'prenumeration',
    'adres':'adress','addres':'adress','addresser':'adresser','möjligghet':'möjlighet','möljighet':'möjlighet',
    'utvecklig':'utveckling','utvecklnig':'utveckling','beskrvning':'beskrivning','beslutettt':'beslutet',
    'svergie':'Sverige','sveirge':'Sverige','stockhlom':'Stockholm','slutlign':'slutligen','sannorlikt':'sannolikt'
  };
  const lower=s=>s.normalize('NFC').toLocaleLowerCase('sv');
  let personal;try{personal=new Set(JSON.parse(getItem('spell-words')||'[]'));}catch{personal=new Set();}
  let nativeAvailable=false,ticket=0;const host=window.chrome?.webview,requests=new Map(),known=new Map();
  host?.addEventListener('message',e=>{
    if(typeof e.data!=='string')return;
    const [prefix,id,data]=e.data.split('|');
    if(prefix==='proof'&&requests.has(id))requests.get(id)(data);
  });
  const langMap={sv:'sv-SE',en:'en-US',de:'de-DE',fr:'fr-FR',fi:'fi-FI',nb:'nb-NO',da:'da-DK',ar:'ar-SA'};
  function normalizeLang(tag){
    const raw=(tag||'sv-SE').trim();
    if(/^[a-z]{2,3}-[A-Za-z0-9]{2,8}$/.test(raw))return raw;
    return langMap[raw.toLowerCase()]||'sv-SE';
  }
  async function native(mode,words,lang='sv-SE'){
    if(!host)return null;
    const id=uid(),tag=normalizeLang(lang);
    return new Promise(resolve=>{
      const end=result=>{clearTimeout(timer);requests.delete(id);resolve(result);};
      const timer=setTimeout(()=>end(null),4000);requests.set(id,end);
      const parts=[mode,id,words.map(encodeURIComponent).join(',')];
      if(tag!=='sv-SE')parts.push(tag);
      try{host.postMessage(parts.join('|'));}catch{end(null);}
    });
  }
  const recase=(word,s)=>word===word.toLocaleUpperCase('sv')?s.toLocaleUpperCase('sv'):word[0]!==lower(word[0])?s[0].toLocaleUpperCase('sv')+s.slice(1):s;
  const common=(w,lang='sv-SE')=>/^sv(?:-|$)/i.test(lang)&&Object.prototype.hasOwnProperty.call(examples,lower(w))?recase(w,examples[lower(w)]):null;
  async function check(items){
    const list=items.map(x=>typeof x==='string'?{word:x,lang:'sv-SE'}:{word:x.word,lang:normalizeLang(x.lang)});
    const byLang=new Map();
    for(const item of list){
      const key=item.lang+':'+item.word;
      if(known.has(key)||common(item.word,item.lang)||personal.has(lower(item.word)))continue;
      if(!byLang.has(item.lang))byLang.set(item.lang,new Set());
      byLang.get(item.lang).add(item.word);
    }
    for(const [lang,set] of byLang){
      const fresh=[...set];
      const answer=fresh.length?await native('proofcheck',fresh,lang):null;
      if(answer&&/^[01]+$/.test(answer)&&answer.length===fresh.length){
        nativeAvailable=true;
        if(known.size>20000)known.clear();
        fresh.forEach((w,i)=>known.set(lang+':'+w,answer[i]==='1'));
      }
    }
    return list.map(({word,lang})=>!personal.has(lower(word))&&!!(common(word,lang)||known.get(lang+':'+word)));
  }
  async function suggest(w,lang='sv-SE'){
    const tag=normalizeLang(lang),fixed=common(w,tag),answer=await native('proofsuggest',[w],tag);
    return [...new Set([fixed,...(answer&&answer!=='-'?answer.split(',').map(decodeURIComponent):[])].filter(Boolean))].slice(0,6);
  }
  function *words(root=ed){
    for(const g of textGroups(root)){
      let i=0,j=0;
      for(const m of g.text.matchAll(/[\p{L}][\p{L}\p{M}]*(?:[-’'][\p{L}\p{M}]+)*/gu)){
        if(m[0].length<2||m[0].length>64)continue;
        const start=m.index,end=start+m[0].length;
        while(i<g.nodes.length&&g.nodes[i].pos+g.nodes[i].n.length<=start)i++;
        j=Math.max(i,j);while(j<g.nodes.length&&g.nodes[j].pos+g.nodes[j].n.length<end)j++;
        if(!g.nodes[i]||!g.nodes[j])continue;
        const spanNodes=g.nodes.slice(i,j+1);
        if(spanNodes.some(p=>{const el=p.n.parentElement;return el.closest('[contenteditable="false"]')||el.closest('[spellcheck]')?.getAttribute('spellcheck')==='false';}))continue;
        const lang=normalizeLang(g.nodes[i].n.parentElement?.closest('[lang]')?.lang||'sv-SE');
        const r=document.createRange();r.setStart(g.nodes[i].n,start-g.nodes[i].pos);r.setEnd(g.nodes[j].n,end-g.nodes[j].pos);
        yield {word:m[0],r,lang};
      }
    }
  }
  function live(hit){return ed.contains(hit.r.commonAncestorContainer)&&hit.r.toString()===hit.word;}
  function context(hit,value){
    if(!live(hit))return;
    SearchMark.replace(hit.r,value);changed();notify('”'+hit.word+'” ersattes med ”'+value+'”.');
  }
  function at(point){
    if(!point||!ed.spellcheck)return null;
    // Limit pointer lookups to the paragraph or table cell beneath the mouse.
    const n=point.startContainer,block=(n.nodeType===1?n:n.parentElement)?.closest('p,h1,h2,h3,h4,li,td,th,blockquote,div,article');
    if(!block||!ed.contains(block))return null;
    for(const h of words(block)){if(h.r.isPointInRange(n,point.startOffset))return h;}
    return null;
  }
  async function menuItems(point,add,valid){
    const hit=at(point);if(!hit||(await check([hit]))[0]!==true||!valid())return;
    const items=await suggest(hit.word,hit.lang);if(!valid()||!live(hit))return;
    for(const value of items.slice(0,4))add(value,()=>context(hit,value));
    if(!items.length)add('Granska ”'+hit.word+'”',()=>review(hit));
  }
  async function review(first){
    const run=++ticket;const hostBox=section('Stavningskontroll'),toggle=node('input');toggle.type='checkbox';toggle.checked=ed.spellcheck;
    const enabled=node('label',undefined,'find-flag');enabled.append(toggle,' Kontrollera stavningen medan jag skriver');
    const info=node('p','','dlg-feedback');info.setAttribute('role','status');const card=node('div',undefined,'proof-card');
    hostBox.append(enabled,info,card);
    const valid=()=>run===ticket&&card.isConnected&&dialog.open;
    toggle.onchange=()=>{ed.spellcheck=toggle.checked;setItem('spell-enabled',String(toggle.checked));review();};
    if(!toggle.checked){info.textContent='Stavningskontrollen är avstängd.';return;}
    const ignored=new Set(),it=[...words()].filter(h=>!first||h.r.compareBoundaryPoints(Range.START_TO_START,first.r)!==0)[Symbol.iterator](),pending=[];let current=null;
    async function next(){
      if(!valid())return;card.replaceChildren();SearchMark.clear();info.textContent='Söker efter stavfel …';
      while(valid()){
        while(pending.length){const h=pending.shift();if(live(h)&&!ignored.has(lower(h.word))&&!personal.has(lower(h.word))){await present(h);return;}}
        const batch=[];for(let i=0;i<64;i++){const step=it.next();if(step.done)break;batch.push(step.value);}
        if(!batch.length){info.textContent=nativeAvailable?'Genomgången är klar.':'Genomgången av vanliga svenska stavfel är klar. Med språkstöd i Windows kontrolleras även andra ord och språk.';card.append(button('Stäng',()=>dialog.close(),'primary'));return;}
        const flags=await check(batch);if(!valid())return;
        batch.forEach((h,i)=>{if(flags[i])pending.push(h);});
        await new Promise(done=>setTimeout(done,0));
      }
    }
    async function present(h){
      current=h;SearchMark.paint(h.r);info.textContent='Granska ordet ”'+h.word+'”'+(h.lang&&h.lang!=='sv-SE'?' ('+h.lang+')':'')+'.';
      const choices=await suggest(h.word,h.lang);if(!valid()||current!==h)return;
      const p=node('p');p.append(node('strong',h.word));card.replaceChildren(p);
      const list=node('div',undefined,'proof-choices');list.setAttribute('aria-label','Ersättningsförslag');
      const apply=value=>{if(!live(h)){next();return;}context(h,value);next();};
      for(const value of choices)list.append(button(value,()=>apply(value),'proof-choice'));
      if(!choices.length)list.append(node('span','Skriv en egen rättelse nedan.'));
      const custom=Edit.textbox();custom.value=choices[0]||h.word;
      const replace=button('Ersätt',()=>{if(custom.value.trim())apply(custom.value);});
      custom.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();replace.click();}};
      card.append(node('p','Välj ett förslag för att ersätta ordet.'),list,field('Egen rättelse',custom),controls(replace,button('Hoppa över',next),button('Ignorera alla',()=>{ignored.add(lower(h.word));next();}),button('Lägg till i egen ordlista',()=>{personal.add(lower(h.word));setItem('spell-words',JSON.stringify([...personal]));next();})));
      (list.querySelector('button')||custom).focus({preventScroll:true});
    }
    if(first&&live(first))await present(first);else await next();
  }
  document.addEventListener('draftmounted',()=>{ticket++;ed.spellcheck=getItem('spell-enabled')!=='false';});
  document.addEventListener('keydown',e=>{if(e.key==='F7'&&!dialog.open&&!doc?.layout.suite){e.preventDefault();review();}});
  return {review,menuItems};
})();
