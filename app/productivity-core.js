'use strict';
const Productivity = (() => {
  const transforms = [];
  const finders = [];
  function transform(id, label, fn) { transforms.push({id, label, fn}); }
  function replace(id, label, pattern, replacement) {
    transform(id, label, text => text.replace(pattern, replacement));
  }
  function finder(id, label, pattern) { finders.push({id, label, pattern}); }
  function registry() {
    const entries = [];
    function add(id, label, group, run) {
      if (entries.some(entry => entry.id === id)) throw Error('Dubbelt verktyg: ' + id);
      entries.push({id, label, group, run});
    }
    function open(title, context) {
      ToolLibrary.open(title, entries, entry => entry.run(context));
    }
    return {entries, add, open};
  }
  function results(label, rows) {
    TextLab14.show(label, rows);
    if (rows.length) body.append(button('Kopiera alla rader', () =>
      Edit.writeClip(rows.map(row => row.join('\t')).join('\n')), undefined, 'copy'));
  }
  function scan(entry, sources) {
    const rows = [];
    for (const [location, text] of sources) {
      for (const hit of String(text ?? '').matchAll(entry.pattern)) {
        rows.push([location, hit[0]]);
      }
    }
    results(entry.label, rows);
  }
  const cap = s => s.charAt(0).toLocaleUpperCase('sv') + s.slice(1);
  const words = s => s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').match(/[\p{L}\p{M}\d]+/gu) || [];
  const joinWords = (s, sep) => words(s).map(w => w.toLocaleLowerCase('sv')).join(sep);
  transform('slug', 'Skapa webbadressvänlig rubrik', s => joinWords(s.normalize('NFKD').replace(/\p{M}/gu,''), '-'));
  transform('snake', 'Gör fältnamn med understreck', s => joinWords(s,'_'));
  transform('camel', 'Gör fältnamn med camelCase', s => words(s).map((w,i) => i ? cap(w.toLowerCase()) : w.toLowerCase()).join(''));
  transform('split-label', 'Gör löptext av tekniska fältnamn', s => cap(words(s).join(' ')));
  replace('family-first','Skriv personnamn som Efternamn, Förnamn',/^(\p{L}[\p{L}’-]*(?: \p{L}[\p{L}’-]*)*) (\p{L}[\p{L}’-]*)$/gmu,'$2, $1');
  replace('given-first','Vänd Efternamn, Förnamn till läsordning',/^([\p{L} ’-]+),\s*([\p{L} ’-]+)$/gmu,'$2 $1');
  replace('initials','Gör initialer av fullständiga namn',/\b[A-ZÅÄÖ]\p{Ll}+(?:[ \t]+[A-ZÅÄÖ]\p{Ll}+)+/gu,m => m.split(/[ \t]+/).map(w=>w[0]+'.').join(' '));
  replace('tel-international','Skriv svenska telefonnummer med +46',/(?<![\d+])0[1-9]\d{0,2}[- ](?:\d[ -]?){5,8}\d(?!\d)/g,m=>'+46'+m.replace(/\D/g,'').slice(1));
  replace('tel-national','Skriv +46-nummer med nationellt prefix',/\+46[ -]?(?:\(0\)[ -]?)?(?:\d[ -]?){6,9}\d(?!\d)/g,m=>'0'+m.replace(/^\+46[ -]?(?:\(0\))?/,'').replace(/\D/g,''));
  replace('postal','Gruppera svenska postnummer före ort',/(?<!\d)(\d{3})[ ]?(\d{2})(?=[ \t]+[A-ZÅÄÖ]\p{Ll})/gu,'$1 $2');
  replace('iso-eu','Skriv ISO-datum som dag/månad/år',/\b(\d{4})-(0[1-9]|1[0-2])-([012]\d|3[01])\b/g,'$3/$2/$1');
  replace('eu-iso','Skriv dag/månad/år som ISO-datum',/\b([12]?\d|3[01])\/(0?[1-9]|1[0-2])\/(\d{4})\b/g,(_,d,m,y)=>y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'));
  replace('clock12','Omvandla AM/PM till 24-timmarsklocka',/\b(1[0-2]|0?[1-9]):([0-5]\d)\s*([AP])M\b/gi,(_,h,m,p)=>String(+h%12+(p.toUpperCase()==='P'?12:0)).padStart(2,'0')+':'+m);
  replace('duration','Skriv tidslängd h:mm som timmar och minuter',/\b(\d{1,3}):([0-5]\d)\b/g,(_,h,m)=>Number(h)+' h '+Number(m)+' min');
  replace('mail-link','Gör mailto-länkar till ren e-posttext',/\bmailto:([^\s?<>()]+)(?:\?[^\s<>)]*)?/gi,'$1');
  replace('md-image','Ersätt Markdown-bilder med bildbeskrivningen',/!\[([^\]\n]+)\]\([^)]+\)/g,'$1');
  replace('strip-ref','Ta bort numeriska källmarkörer ur utdrag',/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g,'');
  replace('anonym-mail','Maskera e-postadresser i text',/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi,'[e-post]');
  replace('anonym-tel','Maskera svenska mobilnummer i text',/(?<!\d)(?:\+46[ -]?|0)7[02369](?:[ -]?\d){7}(?!\d)/g,'[mobilnummer]');
  replace('anon-id','Maskera personnummer med skiljetecken',/\b(?:\d{2})?\d{6}[-+]\d{4}\b/g,'[personnummer]');
  replace('html-entities','Avkoda vanliga HTML-entiteter till text',/&(?:amp|quot|apos|lt|gt|nbsp);/g,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[m]);
  transform('url-encode','Procentkoda en URL-komponent',s=>encodeURIComponent(s));
  transform('url-decode','Avkoda procenttecken i en URL-komponent',s=>{try{return decodeURIComponent(s)}catch{throw Error('Markeringen innehåller en ogiltig procentkod.')}});
  replace('strip-control','Ta bort osynliga styrtecken från inklistrad text',/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u2060\ufeff]/g,'');
  finder('unfinished','Lista ofyllda mallfält',/\{\{[^{}\n]+\}\}|\[[A-ZÅÄÖ][A-ZÅÄÖ _-]{2,}\]/g);
  finder('todos','Samla åtgärdsmarkeringar',/\b(?:TODO|ATT GÖRA|ÅTGÄRD):[^\n]+/gi);
  finder('decisions','Samla beslut med beslutsmarkering',/\b(?:Beslut|Beslutat):[^\n]+/gi);
  finder('owners','Samla angivna ansvariga',/\b(?:Ansvarig|Ägare):[ \t]*[^;\n]+/giu);
  finder('deadlines','Samla angivna tidsfrister',/\b(?:Deadline|Senast|Förfallodatum):[ \t]*[^;\n]+/gi);
  finder('pending','Lista obesvarade checklistpunkter',/(?:☐|\[ \])[ \t]*[^\n]+/g);
  finder('done','Lista avklarade checklistpunkter',/(?:☑|✓|\[x\])[ \t]*[^\n]+/gi);
  finder('mail','Inventera kontaktadresser',/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi);
  finder('mobiles','Inventera svenska mobilnummer',/(?<!\d)(?:\+46[ -]?|0)7[02369](?:[ -]?\d){7}(?!\d)/g);
  finder('ids','Hitta möjliga personnummer',/\b(?:\d{2})?\d{6}[-+]\d{4}\b/g);
  finder('tickets','Hitta ärendenummer av typen PROJ-123',/\b[A-Z][A-Z0-9]{1,9}-[1-9]\d*\b/g);
  finder('doi','Inventera DOI-referenser',/\b10\.\d{4,9}\/[-._;()/:A-Z0-9]+/gi);
  finder('orcid','Inventera forskares ORCID-id',/\b\d{4}-\d{4}-\d{4}-\d{3}[\dX]\b/g);
  finder('versions','Samla versionsnummer med tre delar',/\bv?\d+\.\d+\.\d+(?:-[\w.-]+)?\b/g);
  finder('files','Samla hänvisningar till dokumentfiler',/[\p{L}\d_.-]+\.(?:pdf|docx|xlsx|pptx|odt|ods|odp|csv)\b/giu);
  finder('currencies','Hitta belopp i utländsk valuta',/(?:[$€£]\s?\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s?(?:EUR|USD|GBP))\b/g);
  finder('quarters','Hitta angivna kvartal',/\b(?:Q[1-4]\s+\d{4}|\d{4}[- ]Q[1-4]|kvartal [1-4])\b/gi);
  finder('periods','Hitta läsår och terminer',/\b(?:[HV]T[ -]?(?:20)?\d{2}|20\d{2}\/(?:20)?\d{2})\b/gi);
  finder('ranges','Hitta numeriska intervall',/(?<![\d-])\d+(?:,\d+)?[ \t]*[–−][ \t]*\d+(?:,\d+)?/g);
  finder('hex','Samla färgkoder för formgivning',/#[\da-f]{6}\b/gi);
  return {transforms, finders, registry, results, scan};
})();

