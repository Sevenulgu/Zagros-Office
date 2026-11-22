'use strict';
function installSheet19(library,tools){
  Office19.install(library,'sheet',tools);
  const formula=c=>c?.formula||'', text=c=>typeof c?.value==='string'?c.value:'';
  const tests=[
    ['Hitta formler med absoluta referenser',c=>/\$[A-Z]{1,3}\$\d+/i.test(formula(c))],
    ['Hitta formler med blandade referenser',c=>/(?:\$[A-Z]{1,3}\d|\b[A-Z]{1,3}\$\d)/i.test(formula(c))],
    ['Hitta formler som refererar till andra blad',c=>formula(c).includes('!')],
    ['Hitta formler med inbäddade textkonstanter',c=>formula(c).includes('"')],
    ['Hitta formler med nästlade funktionsanrop',c=>/\w+\([^)]*\w+\(/i.test(formula(c))],
    ['Hitta formler med procentoperator',c=>formula(c).includes('%')],
    ['Hitta formler med upphöjning',c=>formula(c).includes('^')],
    ['Hitta villkorsstyrda formler',c=>/\b(?:IF|SUMIF[S]?|COUNTIF[S]?|AVERAGEIFS)\s*\(/i.test(formula(c))],
    ['Granska divisioner i formler',c=>formula(c).includes('/')],
    ['Hitta formler med flera cellområden',c=>(formula(c).match(/:\$?[A-Z]{1,3}\$?\d+/gi)||[]).length>1],
    ['Hitta formler med brutna referenser',c=>formula(c).includes('#REF!')],
    ['Hitta fel vid omräkning av markerade formler',(c,r)=>!!formula(c)&&!!r.error],
    ['Hitta felvärden från den importerade filen',c=>c?.type==='e'],
    ['Granska tomma celler som har formatering',c=>c&&!c.formula&&c.value==null&&(c.fmt||c.style)],
    ['Hitta text med hårda mellanslag',c=>/[\u00a0\u202f]/.test(text(c))],
    ['Hitta celler med ledande eller avslutande radbrytning',c=>/^\n|\n$/.test(text(c))],
    ['Hitta texttal i vetenskaplig notation',c=>/^[+-]?\d+(?:[.,]\d+)?e[+-]?\d+$/i.test(text(c))],
    ['Hitta heltal som kan vara inledande nollkoder',c=>/^0\d+$/.test(text(c))],
    ['Hitta text med dubbla decimaltecken',c=>/^\d+[.,]\d+[.,]\d+$/.test(text(c))],
    ['Hitta tidsangivelser sparade som text',c=>/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(text(c))],
    ['Hitta celler med fler än en e-postadress',c=>(text(c).match(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi)||[]).length>1],
    ['Hitta celler med dold mjuk avstavning',c=>text(c).includes('\u00ad')],
    ['Hitta tomma resultat från textformler',(c,r)=>!!formula(c)&&r.value===''],
    ['Hitta tal utanför säkert heltalsområde',c=>typeof c?.value==='number'&&Number.isInteger(c.value)&&!Number.isSafeInteger(c.value)],
    ['Hitta celler där tal och måttenhet blandats',c=>/^[-+]?\d+(?:[.,]\d+)?\s*(kg|km|cm|mm|kWh|ml|liter|meter)$/i.test(text(c))]
  ];
  tests.forEach(([label,fn],i)=>Office19.review(library,'s'+i,label,'Granska celler och formler',a=>tools.read(a).filter(r=>fn(r.c,r)).map(r=>[r.k+' · '+String(r.c.formula||r.value||'').slice(0,75),()=>a.go(r.k)])));
  const extracts=[];
  function extract(label,headers,run){extracts.push([label,headers,run]);}
  function url(v){try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?u:null;}catch{return null;}}
  extract('Dela webbadress i värd och sökväg',['Värd','Sökväg'],v=>{const u=url(v);return u&&[u.hostname,u.pathname];});
  extract('Bryt ut frågeparametrar ur webbadresser',['Parameter','Värde'],v=>{const u=url(v);return u?[...u.searchParams]:null;});
  extract('Bygg register över URL-fragment',['Adress utan fragment','Fragment'],v=>{const u=url(v);if(!u?.hash)return null;const h=u.hash.slice(1);u.hash='';return [u.href,h];});
  extract('Dela e-postadress i brevlåda och domän',['Brevlåda','Domän'],v=>{const m=/^([^@\s]+)@([^@\s]+\.[^@\s]+)$/.exec(v);return m&&m.slice(1);});
  extract('Bryt ut aliastagg från e-postadress',['Grundadress','Aliastagg'],v=>{const m=/^([^+@\s]+)\+([^@\s]+)@([^@\s]+)$/.exec(v);return m&&[m[1]+'@'+m[3],m[2]];});
  extract('Dela dokumentsökväg i mapp, namn och filtyp',['Mapp','Filnamn','Filtyp'],v=>{const m=/^(.*[\\/])?([^\\/]+)\.([A-Za-z0-9]{1,10})$/.exec(v);return m&&[m[1]||'',m[2],m[3].toLowerCase()];});
  extract('Bryt ut versionsnumrets tre delar',['Huvudversion','Delversion','Rättning'],v=>{const m=/^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(v);return m&&m.slice(1).map(Number);});
  extract('Dela etikett och löpnummer i produktkod',['Prefix','Nummer som text'],v=>{const m=/^([\p{L}]+)[ -]?(\d+)$/u.exec(v);return m&&m.slice(1);});
  extract('Separera tal och enhet till egna celler',['Tal','Enhet'],v=>{const m=/^([+-]?\d+(?:[,.]\d+)?)\s*([%\p{L}°²³/]+)$/u.exec(v);return m&&[Number(m[1].replace(',','.')),m[2]];});
  extract('Dela numeriskt intervall i min, max och spann',['Nedre','Övre','Spann'],v=>{const m=/^(-?\d+(?:[.,]\d+)?)\s*(?:–|\.{2}| till )\s*(-?\d+(?:[.,]\d+)?)$/.exec(v);if(!m)return null;const a=+m[1].replace(',','.'),b=+m[2].replace(',','.');return [a,b,b-a];});
  extract('Dela datum i kalendernycklar',['År','Månad','Dag','Kvartal'],v=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(v);if(!m)return null;const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v?[+m[1],+m[2],+m[3],Math.ceil(+m[2]/3)]:null;});
  extract('Bryt ut ISO-veckans år och nummer',['Veckoår','Vecka'],v=>{const m=/^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/i.exec(v);return m&&m.slice(1).map(Number);});
  extract('Bryt ut timmar, minuter och sekunder',['Timmar','Minuter','Sekunder'],v=>{const m=/^(\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(v);return m&&[+m[1],+m[2],+(m[3]||0)];});
  extract('Dela efternamn och förnamn vid komma',['Förnamn','Efternamn'],v=>{const m=/^([^,]+),\s*([^,]+)$/.exec(v);return m&&[m[2],m[1]];});
  extract('Dela svensk postadress i postnummer och ort',['Postnummer','Ort'],v=>{const m=/^(\d{3})\s?(\d{2})\s+(.+)$/.exec(v);return m&&[m[1]+' '+m[2],m[3]];});
  extract('Dela gatuadress i gatunamn och husnummer',['Gata','Nummer','Bokstav'],v=>{const m=/^(.+?)\s+(\d+)\s*([A-Za-z]?)$/.exec(v);return m&&[m[1],+m[2],m[3].toUpperCase()];});
  extract('Dela färgkod i RGB-kanaler',['Röd','Grön','Blå'],v=>{const m=/^#?([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})$/i.exec(v);return m&&m.slice(1).map(s=>parseInt(s,16));});
  extract('Dela bokföringssträng i konto och benämning',['Konto','Benämning'],v=>{const m=/^(\d{4})\s+(.+)$/.exec(v);return m&&m.slice(1);});
  extract('Skapa rader av semikolonseparerade delvärden',['Delnummer','Delvärde'],v=>v.includes(';')?v.split(';').map((s,i)=>[i+1,s.trim()]):null);
  extract('Gör cellens textrader till numrerade poster',['Rad','Text'],v=>v.includes('\n')?v.split(/\r?\n/).map((s,i)=>[i+1,s]):null);
  extract('Dela sammansatta sökord vid versalgräns',['Delnummer','Sökord'],v=>{const a=v.replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2').split(/\s+/);return a.length>1?a.map((s,i)=>[i+1,s]):null;});
  extract('Bryt ut nyckel och värde vid likhetstecken',['Nyckel','Värde'],v=>{const i=v.indexOf('=');return i>0?[v.slice(0,i).trim(),v.slice(i+1).trim()]:null;});
  extract('Separera referenskod i blad och celladress',['Blad','Cell'],v=>{const m=/^(?:'((?:''|[^'])+)'|([^!]+))!(\$?[A-Z]{1,3}\$?\d+)$/i.exec(v);return m&&[(m[1]||m[2]).replace(/''/g,"'"),m[3]];});
  extract('Bryt ut dimensioner från måttangivelse',['Bredd','Höjd','Djup'],v=>{const m=/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?:\s*[x×]\s*(\d+(?:[.,]\d+)?))?$/i.exec(v);return m&&m.slice(1).map(x=>x?Number(x.replace(',','.')):'');});
  extract('Separera rubrik och underrubrik vid tankstreck',['Rubrik','Underrubrik'],v=>{const m=/^(.+?)\s+[–—]\s+(.+)$/.exec(v);return m&&m.slice(1);});
  extracts.forEach(([label,headers,run],i)=>Office19.add(library,'sheet-extract',i,label,'Dela till nya kolumner',a=>{
    SheetCommands.writable();const out=[['Källcell',...headers]];
    for(const r of tools.read(a)){if(r.error||typeof r.value!=='string')continue;const val=run(r.value.trim());if(val?.length)for(const row of (Array.isArray(val[0])?val:[val]))out.push([r.k,...row]);}
    if(out.length===1)return notify('Inga celltexter i markeringen matchar formatet.');
    PlanningUI17.putGrid(a,tools.literal,out,PlanningUI17.destination(a));
  }));
}
