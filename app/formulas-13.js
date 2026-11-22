'use strict';
// Examples are editable arguments in the formula picker. Names are the XLSX names.
const OfficeFormulas = (() => {
  const entries = [], byName = new Map();
  let group;
  const fail = (msg = '#TAL!') => { throw Error(msg); };
  const single = x => Array.isArray(x) ? x[0] : x;
  const num = x => {
    const value = Number(single(x));
    return Number.isFinite(value) ? value : fail('#VÄRDEFEL!');
  };
  const str = x => String(single(x) ?? '');
  const numbers = args => args.flat().filter(x => typeof x === 'number');
  const sorted = args => numbers(args).sort((a,b) => a-b);
  const sum = values => values.reduce((a,b) => a+b,0);
  const int = x => Math.trunc(num(x));
  const nonnegative = x => int(x) >= 0 ? int(x) : fail();
  function add(name,label,sample,arity,run) {
    const [min,max] = Array.isArray(arity) ? arity : [arity,arity];
    const entry = {name,label,sample,group,run(args) {
      if(args.length<min || args.length>max) fail('#FORMEL!');
      const value = run(...args);
      if(typeof value==='number' && !Number.isFinite(value)) fail();
      return value;
    }};
    entries.push(entry); byName.set(name,entry);
  }
  function unary(name,label,fn,sample='0.5') {
    add(name,label,sample,1,x=>fn(num(x)));
  }
  group='Matematik';
  unary('INT','Avrunda nedåt till heltal',Math.floor,'-2.4');
  unary('SIGN','Talets tecken',Math.sign,'-3');
  unary('SQRT','Kvadratrot',Math.sqrt,'81');
  unary('EXP','Exponentialfunktion',Math.exp,'1');
  unary('LN','Naturlig logaritm',Math.log,'2');
  unary('LOG10','Tiologaritm',Math.log10,'100');
  add('LOG','Logaritm med valfri bas','8;2',[1,2],(a,b=10)=>Math.log(num(a))/Math.log(num(b)));
  add('POWER','Upphöjt till','2;3',2,(a,b)=>Math.pow(num(a),num(b)));
  add('MOD','Rest vid division','7;3',2,(a,b)=>{const n=num(a),d=num(b);return d?n-d*Math.floor(n/d):fail('#DIV/0!')});
  add('QUOTIENT','Heltalskvot','7;3',2,(a,b)=>num(b)?Math.trunc(num(a)/num(b)):fail('#DIV/0!'));
  add('PI','Talet pi','',0,()=>Math.PI);
  for(const [name,label,op] of [['ROUNDUP','Avrunda bort från noll',Math.ceil],['ROUNDDOWN','Avrunda mot noll',Math.floor],['TRUNC','Ta bort decimaler',Math.floor]]) {
    add(name,label,'-2.46;1',name==='TRUNC'?[1,2]:2,(a,k=0)=>{
      const x=num(a),scale=10**int(k);return Math.sign(x)*op(Math.abs(x)*scale)/scale;
    });
  }
  for(const [name,label,odd] of [['EVEN','Nästa jämna heltal',false],['ODD','Nästa udda heltal',true]]) {
    add(name,label,'3.2',1,a=>{const x=num(a),v=Math.ceil(Math.abs(x));return (Math.sign(x)||1)*(v+(v%2!==Number(odd)?1:0));});
  }
  function fact(n,step=1){if(n<0||n>300)fail();let p=1;for(let i=n;i>1;i-=step)p*=i;return p;}
  add('FACT','Fakultet','5',1,x=>fact(int(x)));
  add('FACTDOUBLE','Dubbelfakultet','7',1,x=>fact(int(x),2));
  add('COMBIN','Antal kombinationer','8;3',2,(n,k)=>{
    n=nonnegative(n);k=nonnegative(k);if(k>n)fail();k=Math.min(n-k,k);
    let p=1;for(let i=1;i<=k;i++){p*= (n-i+1)/i;if(!Number.isFinite(p))fail();}return Math.round(p);
  });
  add('PERMUT','Antal permutationer','8;3',2,(n,k)=>{
    n=nonnegative(n);k=nonnegative(k);if(k>n||k>171)fail();let p=1;for(let i=0;i<k;i++)p*=n-i;return p;
  });
  const gcd=(x,y)=>{while(y){const r=x%y;x=y;y=r;}return x;};
  add('GCD','Största gemensamma delare','24;36',[1,255],(...a)=>a.flat().filter(x=>x!=null).map(nonnegative).reduce(gcd,0));
  add('LCM','Minsta gemensamma multipel','4;6',[1,255],(...a)=>a.flat().filter(x=>x!=null).map(nonnegative).reduce((x,y)=>x&&y?x/gcd(x,y)*y:0,1));
  add('PRODUCT','Produkt av tal','2;3;4',[1,255],(...a)=>{const vals=numbers(a);return vals.length?vals.reduce((x,y)=>x*y,1):0;});
  add('SUMSQ','Summa av kvadrater','3;4',[1,255],(...a)=>sum(numbers(a).map(x=>x*x)));
  group='Vinklar och trigonometri';
  for(const [name,label,op] of [
    ['SIN','Sinus',Math.sin],['COS','Cosinus',Math.cos],['TAN','Tangens',Math.tan],
    ['ASIN','Arcussinus',Math.asin],['ACOS','Arcuscosinus',Math.acos],['ATAN','Arcustangens',Math.atan],
    ['SINH','Hyperbolisk sinus',Math.sinh],['COSH','Hyperbolisk cosinus',Math.cosh],['TANH','Hyperbolisk tangens',Math.tanh],
    ['ASINH','Invers hyperbolisk sinus',Math.asinh],['ACOSH','Invers hyperbolisk cosinus',Math.acosh],['ATANH','Invers hyperbolisk tangens',Math.atanh],
    ['DEGREES','Radianer till grader',x=>x*180/Math.PI],['RADIANS','Grader till radianer',x=>x*Math.PI/180]
  ])unary(name,label,op,name==='ACOSH'?'2':'0.5');
  add('ATAN2','Vinkel från x- och y-koordinater','1;1',2,(x,y)=>num(x)||num(y)?Math.atan2(num(y),num(x)):fail('#DIV/0!'));
  group='Statistik';
  const mean=v=>v.length?sum(v)/v.length:fail('#DIV/0!');
  function variance(v,sample){const avg=mean(v);if(v.length<=sample)fail('#DIV/0!');return sum(v.map(x=>(x-avg)**2))/(v.length-sample);}
  function quant(v,p){if(!v.length||p<0||p>1)fail();const at=(v.length-1)*p,i=Math.floor(at);return v[i]+(at-i)*((v[i+1]??v[i])-v[i]);}
  add('MEDIAN','Median','2;5;9',[1,255],(...a)=>quant(sorted(a),.5));
  add('MODE','Typvärde','2;4;4;5',[1,255],(...a)=>{
    const counts=new Map();for(const x of numbers(a))counts.set(x,(counts.get(x)||0)+1);
    let best=null,top=1;for(const [x,n] of counts)if(n>top){best=x;top=n;}return best??fail('#SAKNAS!');
  });
  add('LARGE','K:te största värdet','A1:A5;2',2,(v,k)=>sorted([v]).reverse()[int(k)-1]??fail());
  add('SMALL','K:te minsta värdet','A1:A5;2',2,(v,k)=>sorted([v])[int(k)-1]??fail());
  add('PERCENTILE','Percentil inklusive ändpunkter','A1:A5;0.75',2,(v,k)=>quant(sorted([v]),num(k)));
  add('QUARTILE','Kvartil','A1:A5;1',2,(v,k)=>quant(sorted([v]),int(k)/4));
  add('RANK','Rang med delade placeringar','3;A1:A5;0',[2,3],(x,v,asc=0)=>{const a=numbers([v]),n=num(x);return a.includes(n)?1+a.filter(t=>num(asc)?t<n:t>n).length:fail('#SAKNAS!');});
  for(const [name,label,sample,root] of [['VAR','Stickprovsvarians',1,false],['VARP','Populationsvarians',0,false],['STDEV','Standardavvikelse för stickprov',1,true],['STDEVP','Standardavvikelse för population',0,true]]) {
    add(name,label,'2;4;6',[1,255],(...a)=>{const v=variance(numbers(a),sample);return root?Math.sqrt(v):v;});
  }
  add('AVEDEV','Genomsnittlig absolut avvikelse','2;4;6',[1,255],(...a)=>{const v=numbers(a),m=mean(v);return mean(v.map(x=>Math.abs(x-m)));});
  add('GEOMEAN','Geometriskt medelvärde','2;8',[1,255],(...a)=>{const v=numbers(a);return v.some(x=>x<=0)?fail():Math.exp(mean(v.map(Math.log)));});
  add('HARMEAN','Harmoniskt medelvärde','2;8',[1,255],(...a)=>{const v=numbers(a);return v.some(x=>x<=0)?fail():1/mean(v.map(x=>1/x));});
  add('DEVSQ','Summa av kvadrerade avvikelser','2;4;6',[1,255],(...a)=>{const v=numbers(a),m=mean(v);return sum(v.map(x=>(x-m)**2));});
  add('STANDARDIZE','Standardiserat z-värde','12;10;2',3,(x,m,s)=>num(s)>0?(num(x)-num(m))/num(s):fail());
  function paired(y,x){const a=[y].flat(),b=[x].flat();if(a.length!==b.length)fail('#SAKNAS!');const pairs=a.map((v,i)=>[v,b[i]]).filter(p=>p.every(n=>typeof n==='number'));const my=mean(pairs.map(p=>p[0])),mx=mean(pairs.map(p=>p[1]));let xy=0,xx=0,yy=0;for(const [v,w] of pairs){xy+=(v-my)*(w-mx);xx+=(w-mx)**2;yy+=(v-my)**2;}return {xy,xx,yy,mx,my,n:pairs.length};}
  const ratio=(a,b)=>b?a/b:fail('#DIV/0!');
  for(const [name,label,fn] of [['CORREL','Pearsons korrelation',p=>ratio(p.xy,Math.sqrt(p.xx*p.yy))],['SLOPE','Regressionslinjens lutning',p=>ratio(p.xy,p.xx)],['INTERCEPT','Regressionslinjens skärning',p=>p.my-ratio(p.xy,p.xx)*p.mx],['RSQ','Förklaringsgrad',p=>ratio(p.xy*p.xy,p.xx*p.yy)],['COVAR','Kovarians för population',p=>p.xy/p.n]])
    add(name,label,'B1:B5;A1:A5',2,(y,x)=>fn(paired(y,x)));
  add('FORECAST','Linjär prognos','6;B1:B5;A1:A5',3,(n,y,x)=>{const p=paired(y,x);return p.my+ratio(p.xy,p.xx)*(num(n)-p.mx);});
  group='Text';
  add('LEN','Textlängd','"Zagros Office"',1,x=>str(x).length);
  add('LEFT','Tecken från vänster','"Zagros Office";3',[1,2],(x,n=1)=>str(x).slice(0,nonnegative(n)));
  add('RIGHT','Tecken från höger','"Zagros Office";3',[1,2],(x,n=1)=>{const k=nonnegative(n);return k?str(x).slice(-k):'';});
  add('MID','Del av text','"Zagros Office";2;3',3,(x,start,k)=>int(start)>0?str(x).slice(int(start)-1,int(start)-1+nonnegative(k)):fail('#VÄRDEFEL!'));
  add('TRIM','Rensa onödiga blanksteg','"  en   rad  "',1,x=>str(x).replace(/^ +| +$/g,'').replace(/ +/g,' '));
  add('CLEAN','Ta bort styrtecken','A1',1,x=>str(x).replace(/[\x00-\x1f]/g,''));
  add('UPPER','Versaler','"Zagros Office"',1,x=>str(x).toLocaleUpperCase('sv'));
  add('LOWER','Gemener','"Zagros Office"',1,x=>str(x).toLocaleLowerCase('sv'));
  add('PROPER','Inledande versaler','"sju ord"',1,x=>str(x).toLocaleLowerCase('sv').replace(/(^|[^\p{L}])(\p{L})/gu,(_,p,c)=>p+c.toLocaleUpperCase('sv')));
  add('EXACT','Skiftlägeskänslig likhet','"Aa";"aa"',2,(x,y)=>str(x)===str(y));
  add('REPT','Upprepa text','"ab";3',2,(x,k)=>{const s=str(x),n=nonnegative(k);return s.length*n>32767?fail('#VÄRDEFEL!'):s?s.repeat(n):'';});
  add('FIND','Hitta text med exakt skiftläge','"gr";"Zagros Office"',[2,3],(needle,x,start=1)=>{const s=str(x),k=int(start);const i=s.indexOf(str(needle),k-1);return k>=1&&k<=s.length+1&&i>=0?i+1:fail('#VÄRDEFEL!');});
  add('REPLACE','Ersätt efter teckenposition','"Zagros Office";1;3;"X"',4,(x,p,n,t)=>{const s=str(x),i=int(p)-1;if(i<0)fail('#VÄRDEFEL!');return s.slice(0,i)+str(t)+s.slice(i+nonnegative(n));});
  add('SUBSTITUTE','Byt en textföljd','"en bil";"bil";"båt"',[3,4],(x,old,t,k)=>{const s=str(x),from=str(old);if(!from)return s;if(k===undefined)return s.split(from).join(str(t));if(int(k)<1)fail('#VÄRDEFEL!');const parts=s.split(from);return parts.length<=int(k)?s:parts.slice(0,int(k)).join(from)+str(t)+parts.slice(int(k)).join(from);});
  add('CONCATENATE','Sammanfoga texter','"En";" bok"',[1,255],(...a)=>a.map(str).join(''));
  add('T','Returnera enbart text','A1',1,x=>typeof single(x)==='string'?single(x):'');
  group='Logik och information';
  const truth=x=>{if(typeof x==='number'||typeof x==='boolean')return !!x;if(typeof x==='string'&&/^(true|false)$/i.test(x))return x.toLowerCase()==='true';return fail('#VÄRDEFEL!');};
  for(const [name,label,fn] of [['AND','Alla villkor uppfyllda',v=>v.every(Boolean)],['OR','Minst ett villkor uppfyllt',v=>v.some(Boolean)]])
    add(name,label,'2>1;3>2',[1,255],(...a)=>{const v=a.flatMap(x=>Array.isArray(x)?x.filter(y=>['number','boolean'].includes(typeof y)):[x]);if(!v.length)fail('#VÄRDEFEL!');return fn(v.map(truth));});
  add('NOT','Omvänt sanningsvärde','1=2',1,x=>!truth(single(x)));
  for(const [name,label,test] of [['ISNUMBER','Är ett tal',v=>typeof v==='number'],['ISTEXT','Är text',v=>typeof v==='string'],['ISNONTEXT','Är något annat än text',v=>typeof v!=='string'],['ISLOGICAL','Är ett logiskt värde',v=>typeof v==='boolean'],['ISBLANK','Är en tom cell',v=>v==null]])
    add(name,label,'A1',1,x=>test(single(x)));
  add('N','Omvandla värde till tal','TRUE',1,x=>{const v=single(x);return ['number','boolean'].includes(typeof v)?Number(v):0;});
  add('COUNTBLANK','Antal tomma celler','A1:A5',1,x=>[x].flat().filter(v=>v==null||v==='').length);
  add('CHOOSE','Välj med index','2;"röd";"blå"',[2,255],(i,...a)=>{const k=int(i);return k>=1&&k<=a.length?single(a[k-1]):fail('#VÄRDEFEL!');});
  group='Datum och tid';
  const day=86400000,origin=Date.UTC(1899,11,31);
  function serial(y,m,d){const ms=Date.UTC(y,m-1,d);return (ms-origin)/day+(ms>=Date.UTC(1900,2,1)?1:0);}
  function parts(v){const n=Math.floor(num(v));if(n<0||n>2958465)fail();if(n===60)return [1900,2,29];const d=new Date(origin+(n-(n>60?1:0))*day);return n===0?[1900,1,0]:[d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()];}
  add('DATE','Bygg datum som serienummer','2026;11;21',3,(y,m,d)=>{y=int(y);m=int(m);d=int(d);if(y<0||y>9999)fail();if(y<1900)y+=1900;if(y===1900&&m===2&&d===29)return 60;const s=serial(y,m,d);return s>=0&&s<=2958465?s:fail();});
  ['YEAR','MONTH','DAY'].forEach((name,i)=>add(name,['Årtal från datum','Månad från datum','Dag från datum'][i],'DATE(2026;11;21)',1,v=>parts(v)[i]));
  add('TIME','Bygg klockslag','14;30;0',3,(h,m,s)=>{const a=[h,m,s].map(int);if(a.some(x=>x>32767))fail();const sec=a[0]*3600+a[1]*60+a[2];return sec<0?fail():(sec%86400)/86400;});
  ['HOUR','MINUTE','SECOND'].forEach((name,i)=>add(name,['Timme från klockslag','Minut från klockslag','Sekund från klockslag'][i],'TIME(14;30;45)',1,x=>{const n=num(x);if(n<0)fail();const sec=Math.round(n%1*86400)%86400;return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60][i];}));
  group='Talbaser';
  function base(name,label,from,to,sample){
    add(name,label,sample,1,value=>{
      const s=str(value),rx={2:/^[01]{1,10}$/,8:/^[0-7]{1,10}$/,16:/^[\da-f]{1,10}$/i};
      if(from===10){const n=int(value),bits={2:10,8:30,16:40}[to];if(n< -(2**(bits-1))||n>=2**(bits-1))fail();return (n<0?n+2**bits:n).toString(to).toUpperCase();}
      if(!rx[from].test(s))fail();const v=parseInt(s,from);return s.length===10&&v>=from**10/2?v-from**10:v;
    });
  }
  base('BIN2DEC','Binärt till decimalt',2,10,'"1010"');
  base('DEC2BIN','Decimalt till binärt',10,2,'10');
  base('HEX2DEC','Hexadecimalt till decimalt',16,10,'"FF"');
  base('DEC2HEX','Decimalt till hexadecimalt',10,16,'255');
  function evaluate(entry,args,book){
    if(book.date1904){
      if(entry.name==='DATE')return entry.run(args)-1462;
      if(['YEAR','MONTH','DAY'].includes(entry.name)&&args.length===1)return entry.run([num(args[0])+1462]);
    }
    return entry.run(args);
  }
  return {entries, byName, evaluate};
})();

