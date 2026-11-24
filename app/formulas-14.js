'use strict';
const Formulas14=(()=>{
  const entries=[],byName=new Map();
  function calculate(name,args){
    const value=i=>Number(Array.isArray(args[i])?args[i][0]:args[i]),a=value(0),b=value(1);
    function bound(v,lo,hi){if(!Number.isFinite(v)||v<lo||v>hi)throw Error('#TAL!');}
    if(name==='BASE'){bound(a,0,2**53-1);bound(b,2,36);if(args.length>2)bound(value(2),0,255);args=[Math.trunc(a),Math.trunc(b),Math.trunc(value(2)||0)];}
    if(name==='ROMAN'){bound(a,0,3999);if(args.length>1&&value(1)!==0)throw Error('#EJ STÖD!');return formulajs.ROMAN(Math.trunc(a));}
    if(name==='CUMIPMT'||name==='CUMPRINC')bound(value(4),value(3),Math.min(100000,b));
    if(name==='DB'||name==='DDB')bound(value(3),0,100000);
    if(name==='BINOMDIST')bound(b,0,10000);if(name==='POISSON')bound(a,0,10000);
    if(name==='COMBINA'){bound(a,0,100000);bound(b,0,100000);if(!a&&!b)return 1;if(a<1)throw Error('#TAL!');return OfficeFormulas.byName.get('COMBIN').run([Math.trunc(a)+Math.trunc(b)-1,Math.trunc(b)]);}
    if(name==='MULTINOMIAL')bound(args.flat().reduce((s,x)=>s+Math.trunc(Number(x)),0),0,170);
    if(name==='NORMSDIST')return formulajs.NORMSDIST(a,true);
    if(name==='ACOT')return Math.atan2(1,a);
    if(name==='ERF'&&args.length===2)return formulajs.ERF(b)-formulajs.ERF(a);
    if(name==='SUMIF')return aggregateIfs('SUMIFS',[args.length>=3?args[2]:args[0],args[0],args[1]]);
    if(name==='COUNTIF')return aggregateIfs('COUNTIFS',[args[0],args[1]]);
    if(name==='AVERAGEIF')return aggregateIfs('AVERAGEIFS',[args.length>=3?args[2]:args[0],args[0],args[1]]);
    if(name==='SUMIFS'||name==='COUNTIFS'||name==='AVERAGEIFS')return aggregateIfs(name,args);
    const result=formulajs[name](...args);
    return ['BASE','OCT2HEX','BIN2HEX'].includes(name)&&typeof result==='string'?result.toUpperCase():result;
  }
  function group(title,rows){
    for(const line of rows.trim().split('\n')){
      const [name,label,sample]=line.trim().split('|');
      if(OfficeFormulas.byName.has(name)||byName.has(name)||typeof formulajs[name]!=='function')throw Error('Ogiltig formel '+name);
      const entry={name,label,sample,group:title,run(args){
        if(['BESSELJ','BESSELI','BESSELK','BESSELY'].includes(name)&&(!Number.isFinite(+args[1])||+args[1]<0||+args[1]>128||Math.abs(+args[0])>1000))throw Error('#TAL!');
        if(name==='MULTINOMIAL'&&args.flat().some(x=>typeof x==='number'&&(x<0||x>170)))throw Error('#TAL!');
        const result=calculate(name,args);
        if(result instanceof Error)throw Error(result.message);
        if(result===undefined||typeof result==='number'&&!Number.isFinite(result))throw Error('#TAL!');
        return result;
      }};
      entries.push(entry);byName.set(name,entry);
    }
  }
  group('Ekonomi',`
PMT|Periodisk betalning för ett lån|0.05/12;60;100000
PV|Nuvärde för en betalningsserie|0.05;10;-100
FV|Slutvärde för ett sparande|0.04;10;-100
NPV|Nettonuvärde av kassaflöden|0.05;100;200;300
NPER|Antal betalningsperioder|0.05;-100;1000
RATE|Ränta per betalningsperiod|10;-150;1000
IPMT|Räntedel av en betalning|0.05;2;10;1000
PPMT|Amorteringsdel av en betalning|0.05;2;10;1000
ISPMT|Ränta vid rak amortering|0.05;2;10;1000
EFFECT|Effektiv årsränta|0.05;12
NOMINAL|Nominell årsränta|0.06;12
SLN|Linjär avskrivning|12000;2000;5
SYD|Avskrivning med årssummemetoden|12000;2000;5;2
DB|Degressiv avskrivning|12000;2000;5;2
DDB|Dubbel degressiv avskrivning|12000;2000;5;2
RRI|Jämförbar tillväxtränta|5;100;150
PDURATION|Tid till sparmål|0.05;100;150
DOLLARDE|Bråknotering till decimalpris|1.125;16
DOLLARFR|Decimalpris till bråknotering|1.5;16
CUMIPMT|Samlad ränta under ett intervall|0.05;10;1000;1;4;0
CUMPRINC|Samlad amortering under ett intervall|0.05;10;1000;1;4;0
FVSCHEDULE|Slutvärde med varierande räntor|100;A1:A3`);
  group('Statistik och sannolikhet',`
COUNTIF|Räkna celler som uppfyller ett villkor|A1:A5;">2"
SUMIF|Summera efter ett villkor|A1:A5;">2"
AVERAGEIF|Medelvärde efter ett villkor|A1:A5;">2"
COUNTIFS|Räkna efter flera villkor|A1:A5;">1";A1:A5;"<5"
SUMIFS|Summera efter flera villkor|A1:A5;A1:A5;">1";A1:A5;"<5"
AVERAGEIFS|Medelvärde efter flera villkor|A1:A5;A1:A5;">1";A1:A5;"<5"
SKEW|Stickprovets skevhet|1;2;3;8
KURT|Stickprovets excesskurtosis|1;2;3;8;10
TRIMMEAN|Trimmat medelvärde|A1:A5;0.4
STEYX|Standardfel för linjär prognos|B1:B5;A1:A5
PHI|Standardnormalfördelningens täthet|1
GAUSS|Normalfördelad andel mellan medelvärde och z|1.2
FISHER|Fishers z-transform|0.5
FISHERINV|Omvänd Fishertransform|0.4
GAMMA|Gammafunktionen|4.5
GAMMALN|Logaritm av gammafunktionen|3
NORMDIST|Normalfördelning för valfritt medelvärde|7;5;2;TRUE
NORMINV|Kvantil för normalfördelning|0.75;5;2
NORMSDIST|Standardnormalfördelningens fördelningsfunktion|1
NORMSINV|Kvantil för standardnormalfördelning|0.95
POISSON|Poissonsannolikhet|3;2;FALSE
BINOMDIST|Binomialsannolikhet|2;6;0.5;FALSE
EXPONDIST|Exponentialfördelning|2;0.5;TRUE
WEIBULL|Weibullfördelning|2;1.5;3;TRUE
PERMUTATIONA|Permutationer med upprepning|4;3
SUMPRODUCT|Summa av parvisa produkter|A1:A5;B1:B5
SUMX2MY2|Summa av skillnader mellan kvadrater|A1:A5;B1:B5
SUMX2PY2|Summa av parvisa kvadratsummor|A1:A5;B1:B5
SUMXMY2|Summa av kvadrerade skillnader|A1:A5;B1:B5`);
  group('Matematik och mätteknik',`
MROUND|Avrunda till närmaste multipel|17;5
SQRTPI|Kvadratrot av tal gånger pi|2
COMBINA|Kombinationer med upprepning|5;3
MULTINOMIAL|Multinomialkoefficient|2;3;1
ACOT|Invers kotangens|2
ACOTH|Invers hyperbolisk kotangens|2
COT|Kotangens|1
COTH|Hyperbolisk kotangens|1
CSC|Cosekans|1
CSCH|Hyperbolisk cosekans|1
SEC|Sekans|1
SECH|Hyperbolisk sekans|1
ERF|Felfunktionen|0.5
ERFC|Komplementära felfunktionen|0.5
DELTA|Jämför två tal med Kroneckerdelta|3;3
GESTEP|Stegfunktion vid en tröskel|4;2
BESSELI|Modifierad Besselfunktion av första slaget|2;1
BESSELJ|Besselfunktion av första slaget|2;1
BESSELK|Modifierad Besselfunktion av andra slaget|2;1
BESSELY|Besselfunktion av andra slaget|2;1
CONVERT|Omvandla mellan två måttenheter|2;"mi";"km"`);
  group('Komplexa tal',`
COMPLEX|Skapa komplext tal|3;4
IMREAL|Realdel|"3+4i"
IMAGINARY|Imaginärdel|"3+4i"
IMABS|Absolutbelopp av komplext tal|"3+4i"
IMARGUMENT|Argument för komplext tal|"3+4i"
IMCONJUGATE|Komplexkonjugat|"3+4i"
IMSUM|Addition av komplexa tal|"2+i";"1+i"
IMSUB|Subtraktion av komplexa tal|"2+i";"1+i"
IMDIV|Division av komplexa tal|"2+i";"1+i"
IMPRODUCT|Multiplikation av komplexa tal|"2+i";"1+i"
IMPOWER|Potens av komplext tal|"2+i";2
IMSQRT|Kvadratrot av komplext tal|"3+4i"
IMEXP|Komplex exponentialfunktion|"1+i"
IMLN|Komplex naturlig logaritm|"1+i"
IMSIN|Sinus av komplext tal|"1+i"
IMCOS|Cosinus av komplext tal|"1+i"`);
  group('Talrepresentation och text',`
BASE|Skriv tal i valfri bas|31;16
DECIMAL|Tolka text i valfri bas|"1F";16
DEC2OCT|Decimalt till oktalt|18
OCT2DEC|Oktalt till decimalt|"22"
OCT2HEX|Oktalt till hexadecimalt|"22"
OCT2BIN|Oktalt till binärt|"22"
BIN2OCT|Binärt till oktalt|"1010"
BIN2HEX|Binärt till hexadecimalt|"1010"
HEX2OCT|Hexadecimalt till oktalt|"FA"
HEX2BIN|Hexadecimalt till binärt|"FA"
ROMAN|Heltal till romerska siffror|2026
ARABIC|Romerska siffror till heltal|"MMXXVI"`);
  function aggregateIfs(name,args){
    const countOnly=name==='COUNTIFS',conditions=countOnly?args:args.slice(1);
    if(!conditions.length||conditions.length%2)throw Error('#VÄRDEFEL!');
    const vector=v=>Array.isArray(v)?v.flat():[v],values=vector(args[0]),tests=[];
    for(let n=0;n<conditions.length;n+=2){
      const cells=vector(conditions[n]),raw=String(conditions[n+1]??'');
      if(cells.length!==values.length)throw Error('#VÄRDEFEL!');
      const [,op='=',term]=/^(<>|<=|>=|<|>|=)?([\s\S]*)$/.exec(raw);
      const numeric=term.trim()!==''&&Number.isFinite(Number(term));
      const chars=Array.from(term),escape=c=>c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      let pattern='';
      for(let i=0;i<chars.length;i++){const c=chars[i];if(c==='~'&&i+1<chars.length)pattern+=escape(chars[++i]);else pattern+=c==='*'?'.*':c==='?'?'.':escape(c);}
      const textMatch=new RegExp('^'+pattern+'$','iu');
      tests.push(i=>{
        const cell=cells[i],rawText=String(cell??''),asNumber=Number(cell);
        if(!numeric&&(op==='='||op==='<>'))return textMatch.test(rawText)===(op==='=');
        if(numeric&&(cell==null||rawText===''||!Number.isFinite(asNumber)))return op==='<>';
        const cmp=numeric?asNumber-Number(term):rawText.localeCompare(term,'sv',{sensitivity:'accent'});
        return op==='='?cmp===0:op==='<>'?cmp!==0:op==='<'?cmp<0:op==='>'?cmp>0:op==='<='?cmp<=0:cmp>=0;
      });
    }
    let count=0,total=0;
    values.forEach((v,i)=>{if(tests.every(test=>test(i))&&(countOnly||typeof v==='number')){count++;if(!countOnly)total+=v;}});
    if(name==='AVERAGEIFS'&&!count)throw Error('#DIV/0!');
    return countOnly?count:name==='SUMIFS'?total:total/count;
  }
  const future=new Set('RRI PDURATION PHI GAUSS GAMMA PERMUTATIONA COMBINA ACOT ACOTH COT COTH CSC CSCH SEC SECH BASE DECIMAL ARABIC'.split(' '));
  function translate(s,format){return s.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'|[A-Z_][A-Z0-9_.]*(?=\s*\()/gi,m=>format(m));}
  const toExcel=s=>translate(s,m=>future.has(m.toUpperCase())?'_xlfn.'+m:m);
  const unprefix=s=>translate(s,m=>m.replace(/^_xlfn\./i,''));
  return {entries,byName,toExcel,unprefix};
})();
