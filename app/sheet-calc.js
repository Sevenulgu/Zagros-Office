'use strict';
const SheetCalc=(()=>{
  function colName(i){let s='';while(i>0){i--;s=String.fromCharCode(65+i%26)+s;i=Math.floor(i/26)}return s}
  function coords(s){const m=/^\$?([A-Z]{1,3})\$?([1-9]\d*)$/i.exec(s);if(!m)return null;const col=[...m[1].toUpperCase()].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0),row=+m[2];return col<=16384&&row<=1048576?{row,col}:null}
  const address=(r,c)=>colName(c)+r;
  function area(a,b=a){const p=coords(a),q=coords(b);if(!p||!q)throw Error('Ogiltig celladress.');return {r1:Math.min(p.row,q.row),r2:Math.max(p.row,q.row),c1:Math.min(p.col,q.col),c2:Math.max(p.col,q.col)}}
  function enumerate(a,b){const {r1,r2,c1,c2}=area(a,b);if((r2-r1+1)*(c2-c1+1)>50000)throw Error('Markera högst 50 000 celler åt gången.');const keys=[];for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)keys.push(address(r,c));return keys}
  const local={
    SUMMA:'SUM',MEDEL:'AVERAGE',ANTAL:'COUNT',ANTALV:'COUNTA',OM:'IF',AVRUNDA:'ROUND',SANT:'TRUE',FALSKT:'FALSE',
    OMFEL:'IFERROR',XLETAUPP:'XLOOKUP',LETARAD:'VLOOKUP',PASSA:'MATCH',UNIK:'UNIQUE',PRODUKTSUMMA:'SUMPRODUCT',
    RANG:'RANK',SAMMANFOGA:'TEXTJOIN',VÄXLA:'SWITCH',
    'SUMMA.OM':'SUMIF','ANTAL.OM':'COUNTIF','MEDEL.OM':'AVERAGEIF',
    'SUMMA.OMF':'SUMIFS','ANTAL.OMF':'COUNTIFS','MEDEL.OMF':'AVERAGEIFS',
    VÄNSTER:'LEFT',HÖGER:'RIGHT',EXTEXT:'MID',LÄNGD:'LEN',VERSALER:'UPPER',GEMENER:'LOWER',RENSA:'TRIM',
    IDAG:'TODAY',NU:'NOW',DATUM:'DATE',ÅR:'YEAR',MÅNAD:'MONTH',DAG:'DAY',OCH:'AND',ELLER:'OR',ICKE:'NOT'
  };
  function normalize(f){
    const unquoted=f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g,'');
    const swedish=unquoted.includes(';')||/\b(?:SUMMA(?:\.OMF?)?|MEDEL(?:\.OMF?)?|ANTAL(?:V|\.OMF?)?|OM|OMFEL|AVRUNDA|XLETAUPP|LETARAD|PASSA|UNIK|PRODUKTSUMMA|RANG|SAMMANFOGA|VÄXLA|VÄNSTER|HÖGER|EXTEXT|LÄNGD|VERSALER|GEMENER|RENSA|IDAG|NU|DATUM|ÅR|MÅNAD|DAG|OCH|ELLER|ICKE)\s*\(/i.test(unquoted)||!/[A-ZÅÄÖ][A-ZÅÄÖ0-9.]*\s*\(/i.test(unquoted);
    return f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'|[A-Za-zÅÄÖ][A-Za-zÅÄÖ0-9.]*(?=\s*\()|;|\d+,\d+/gi,m=>{
      if(m===';')return ',';
      if(swedish&&/^\d+,\d+$/.test(m))return m.replace(',','.');
      return local[m.toUpperCase()]||m;
    })
  }
  function parse(formula){
    if(formula.length>8192)throw Error('#FORMEL!');
    const token=/\s*(?:(\d+(?:\.\d*)?(?:E[+-]?\d+)?|\.\d+)|("(?:[^"]|"")*")|('(?:[^']|'')+'|\$?[A-Z_ÅÄÖ][A-Z0-9_ÅÄÖ.\$]*)|(#REF!|<>|<=|>=|[+\-*/^%&=<>()!:,]))/giy;
    const parts=[];let at=0;
    while(at<formula.trimEnd().length){token.lastIndex=at;const m=token.exec(formula);if(!m)throw Error('#EJ STÖD!');parts.push(m.slice(1).find(x=>x!==undefined));at=token.lastIndex}
    let pos=0;const peek=()=>parts[pos],take=()=>parts[pos++];function need(v){if(take()!==v)throw Error('#FORMEL!')}
    const rank={'=':1,'<>':1,'<':1,'>':1,'<=':1,'>=':1,'&':2,'+':3,'-':3,'*':4,'/':4,'^':5};
    function expr(min=0){
      let t=take(),n;if(!t)throw Error('#FORMEL!');
      if(t==='+'||t==='-')n={op:'sign',t,a:expr(5)};
      else if(t.toUpperCase()==='#REF!')n={error:'#REF!'};
      else if(t==='('){n=expr();need(')')}
      else if(/^[\d.]/.test(t))n={value:Number(t)};
      else if(t.startsWith('"'))n={value:t.slice(1,-1).replace(/""/g,'"')};
      else if(peek()==='('){take();const args=[];if(peek()!==')'){do{args.push(expr());if(peek()!==',')break;take()}while(true)}need(')');n={fn:t.toUpperCase(),args}}
      else{let sheet=null;if(peek()==='!'){take();sheet=t.replace(/^'|'$/g,'').replace(/''/g,"'");t=take()}
        if(!sheet&&/^(TRUE|FALSE|SANT|FALSKT)$/i.test(t))n={value:/^(TRUE|SANT)$/i.test(t)};
        else{const key=String(t).replaceAll('$','').toUpperCase();
          if(coords(key)){n={key,sheet};if(peek()===':'){take();n.end=String(take()).replaceAll('$','').toUpperCase();if(!coords(n.end))throw Error('#REF!')}}
          else if(!sheet&&/^[A-Z_ÅÄÖ][A-Z0-9_ÅÄÖ.]*$/i.test(t))n={named:t};
          else throw Error('#EJ STÖD!');
        }}
      while(peek()==='%'){take();n={op:'percent',a:n}}
      while((rank[peek()]||0)>min){const op=take();n={op,a:n,b:expr(op==='^'?rank[op]-1:rank[op])}}return n;
    }
    const n=expr();if(pos!==parts.length)throw Error('#FORMEL!');return n;
  }
  function engine(book){
    const cache=new Map(),active=new Set();const scalar=v=>Array.isArray(v)?v[0]:v;
    const toList=v=>Array.isArray(v)?v.flat(Infinity):[v];
    const eqVal=(a,b)=>typeof a==='string'&&typeof b==='string'?a.toLocaleLowerCase('sv')===b.toLocaleLowerCase('sv'):a===b;
    function toDate(v){
      v=scalar(v);
      if(typeof v==='number'&&Number.isFinite(v))return new Date(Date.UTC(book.date1904?1904:1899,book.date1904?0:11,book.date1904?1:30)+v*86400000);
      if(typeof v==='string'&&v.trim()){const d=new Date(v.trim());if(Number.isFinite(d.getTime()))return d}
      throw Error('#VÄRDEFEL!');
    }
    function resolveNamed(name,s){
      const map=book.namedRanges;if(!map)throw Error('#EJ STÖD!');
      const low=name.toLocaleLowerCase('sv');
      const entry=Object.entries(map).find(([k])=>k.toLocaleLowerCase('sv')===low);
      if(!entry)throw Error('#EJ STÖD!');
      const id='!named:'+low;if(active.has(id))throw Error('#CIRKEL!');
      active.add(id);
      try{
        const rawRef=String(entry[1]??'').trim().replace(/^=/,'');
        return ev(parse(normalize(rawRef)),s);
      }finally{active.delete(id)}
    }
    function evalMatrix(n,s){
      if(n.named){
        const map=book.namedRanges;if(!map)throw Error('#EJ STÖD!');
        const low=n.named.toLocaleLowerCase('sv'),entry=Object.entries(map).find(([k])=>k.toLocaleLowerCase('sv')===low);
        if(!entry)throw Error('#EJ STÖD!');
        const id='!named:'+low;if(active.has(id))throw Error('#CIRKEL!');
        active.add(id);
        try{return evalMatrix(parse(normalize(String(entry[1]??'').trim().replace(/^=/,''))),s)}
        finally{active.delete(id)}
      }
      if(n.key){
        const sh=n.sheet?book.sheets.find(x=>x.name.toLowerCase()===n.sheet.toLowerCase()):s;
        if(!sh)throw Error('#REF!');
        const b=area(n.key,n.end||n.key),rows=b.r2-b.r1+1,cols=b.c2-b.c1+1;
        if(rows*cols>50000)throw Error('Markera högst 50 000 celler åt gången.');
        const data=[];
        for(let r=b.r1;r<=b.r2;r++){const row=[];for(let c=b.c1;c<=b.c2;c++)row.push(cell(sh,address(r,c)));data.push(row)}
        return {rows,cols,data};
      }
      const flat=toList(ev(n,s));
      return {rows:flat.length,cols:1,data:flat.map(v=>[v])};
    }
    function cmpOrder(a,b){
      if(typeof a==='number'&&typeof b==='number')return a-b;
      if(typeof a==='string'&&typeof b==='string')return a.localeCompare(b,'sv');
      return NaN;
    }
    function number(v){v=scalar(v);if(v==null||v==='')return 0;const n=Number(v);if(!Number.isFinite(n))throw Error('#VÄRDEFEL!');return n}
    function cell(sheet,key){
      const id=sheet.path+'!'+key;if(cache.has(id))return cache.get(id);
      if(active.has(id))throw Error('#CIRKEL!');if(active.size>200)throw Error('#DJUP!');
      const c=sheet.cells[key];if(!c)return null;if(!c.formula){if(c.type==='e')throw Error(c.value);return c.value??null}
      active.add(id);try{let tree;try{tree=parse(c.formula)}catch(e){if(!c.edited)throw Error('#EJ STÖD!');throw e}const result=scalar(ev(tree,sheet));if(typeof result==='number'&&!Number.isFinite(result))throw Error('#TAL!');cache.set(id,result);return result}finally{active.delete(id)}
    }
    function ev(n,s){
      if(n.error)throw Error(n.error);
      if('value' in n)return n.value;
      if(n.named)return resolveNamed(n.named,s);
      if(n.key){const sh=n.sheet?book.sheets.find(x=>x.name.toLowerCase()===n.sheet.toLowerCase()):s;if(!sh)throw Error('#REF!');return n.end?enumerate(n.key,n.end).map(k=>cell(sh,k)):cell(sh,n.key)}
      if(n.fn){
        const localName=n.fn.replace(/^_XLFN\./,'');
        if(localName==='IF'){if(n.args.length<2||n.args.length>3)throw Error('#FORMEL!');return ev(n.args[0],s)?ev(n.args[1],s):n.args[2]?ev(n.args[2],s):false}
        if(localName==='IFERROR'){if(n.args.length!==2)throw Error('#FORMEL!');try{return ev(n.args[0],s)}catch{return ev(n.args[1],s)}}
        if(localName==='SWITCH'){
          if(n.args.length<3)throw Error('#FORMEL!');
          const target=scalar(ev(n.args[0],s));
          for(let i=1;i+1<n.args.length;i+=2)if(eqVal(target,scalar(ev(n.args[i],s))))return ev(n.args[i+1],s);
          if(n.args.length%2===0)return ev(n.args.at(-1),s);
          throw Error('#SAKNAS!');
        }
        if(localName==='XLOOKUP'){
          if(n.args.length<3||n.args.length>5)throw Error('#FORMEL!');
          const needle=scalar(ev(n.args[0],s)),lk=toList(ev(n.args[1],s)),ret=toList(ev(n.args[2],s));
          const mode=n.args[4]?number(ev(n.args[4],s)):0;
          let idx=lk.findIndex(v=>eqVal(v,needle));
          if(idx<0&&mode!==0&&typeof needle==='number'){
            let best=-1;
            lk.forEach((v,i)=>{if(typeof v!=='number')return;if(mode===-1&&v<=needle&&(best<0||v>lk[best]))best=i;if(mode===1&&v>=needle&&(best<0||v<lk[best]))best=i});
            idx=best;
          }
          if(idx>=0)return ret[idx]??'';
          if(n.args[3])return ev(n.args[3],s);
          throw Error('#SAKNAS!');
        }
        if(localName==='VLOOKUP'){
          if(n.args.length<3||n.args.length>4)throw Error('#FORMEL!');
          const needle=scalar(ev(n.args[0],s)),mat=evalMatrix(n.args[1],s),colIdx=Math.trunc(number(ev(n.args[2],s)));
          const approx=n.args[3]!==undefined?Boolean(scalar(ev(n.args[3],s))):true;
          if(colIdx<1||colIdx>mat.cols)throw Error('#REF!');
          let hit=-1;
          if(!approx){
            hit=mat.data.findIndex(row=>eqVal(row[0],needle));
          }else{
            for(let r=0;r<mat.rows;r++){
              const c=cmpOrder(mat.data[r][0],needle);
              if(Number.isNaN(c))continue;
              if(c<=0)hit=r; else break;
            }
          }
          if(hit>=0)return mat.data[hit][colIdx-1]??'';
          throw Error('#SAKNAS!');
        }
        if(localName==='MATCH'){
          if(n.args.length<2||n.args.length>3)throw Error('#FORMEL!');
          const needle=scalar(ev(n.args[0],s)),list=toList(ev(n.args[1],s)),type=n.args[2]!==undefined?Math.trunc(number(ev(n.args[2],s))):1;
          let hit=-1;
          if(type===0){hit=list.findIndex(v=>eqVal(v,needle))}
          else if(type>0){for(let i=0;i<list.length;i++){const c=cmpOrder(list[i],needle);if(Number.isNaN(c))continue;if(c<=0)hit=i;else break}}
          else{for(let i=0;i<list.length;i++){const c=cmpOrder(list[i],needle);if(Number.isNaN(c))continue;if(c>=0)hit=i;else break}}
          if(hit>=0)return hit+1;
          throw Error('#SAKNAS!');
        }
        if(localName==='INDEX'){
          if(n.args.length<2||n.args.length>3)throw Error('#FORMEL!');
          const mat=evalMatrix(n.args[0],s);
          let r=Math.trunc(number(ev(n.args[1],s))),c=n.args[2]!==undefined?Math.trunc(number(ev(n.args[2],s))):1;
          if(mat.rows===1&&mat.cols>1&&n.args.length===2){c=r;r=1}
          if(r===0&&c>=1&&c<=mat.cols)return mat.data.map(row=>row[c-1]);
          if(c===0&&r>=1&&r<=mat.rows)return mat.data[r-1];
          if(r<1||r>mat.rows||c<1||c>mat.cols)throw Error('#REF!');
          return mat.data[r-1][c-1]??'';
        }
        if(localName==='CONCAT'){
          if(n.args.length<1)throw Error('#FORMEL!');
          return n.args.flatMap(arg=>toList(ev(arg,s))).map(v=>v==null?'':String(v)).join('');
        }
        if(localName==='TODAY'||localName==='NOW'){
          if(n.args.length)throw Error('#FORMEL!');
          const d=new Date(),origin=Date.UTC(book.date1904?1904:1899,book.date1904?0:11,book.date1904?1:30);
          const days=Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-origin)/86400000);
          return localName==='TODAY'?days:days+(d.getHours()*3600+d.getMinutes()*60+d.getSeconds())/86400;
        }
        if(localName==='TEXTJOIN'){
          if(n.args.length<3)throw Error('#FORMEL!');
          const delim=String(scalar(ev(n.args[0],s))??''),ign=Boolean(scalar(ev(n.args[1],s)));
          const vals=n.args.slice(2).flatMap(arg=>toList(ev(arg,s)));
          return vals.filter(v=>!ign||(v!=null&&String(v)!=='')).map(v=>v==null?'':String(v)).join(delim);
        }
        if(localName==='UNIQUE'){
          if(n.args.length<1)throw Error('#FORMEL!');
          const vals=toList(ev(n.args[0],s)).filter(v=>v!=null&&v!==''),out=[];
          for(const v of vals)if(!out.some(x=>eqVal(x,v)))out.push(v);
          return out.length?out:[''];
        }
        if(localName==='DATEDIF'){
          if(n.args.length!==3)throw Error('#FORMEL!');
          const d1=toDate(ev(n.args[0],s)),d2=toDate(ev(n.args[1],s)),u=String(scalar(ev(n.args[2],s))||'D').toUpperCase();
          if(d2<d1)throw Error('#TAL!');
          if(u==='D')return Math.round((d2-d1)/86400000);
          const months=(d2.getUTCFullYear()-d1.getUTCFullYear())*12+(d2.getUTCMonth()-d1.getUTCMonth())-(d2.getUTCDate()<d1.getUTCDate()?1:0);
          if(u==='M')return months;
          if(u==='Y')return Math.floor(months/12);
          throw Error('#VÄRDEFEL!');
        }
        const next=Formulas14.byName.get(localName);
        if(next)return next.run(n.args.map(arg=>ev(arg,s)));
        const extended=OfficeFormulas.byName.get(localName);
        if(extended)return OfficeFormulas.evaluate(extended,n.args.map(arg=>ev(arg,s)),book);
        const list=n.args.flatMap(x=>ev(x,s)),nums=list.filter(v=>typeof v==='number'),sum=nums.reduce((a,b)=>a+b,0);
        switch(localName){case 'TRUE':return true;case 'FALSE':return false;case 'SUM':return sum;case 'AVERAGE':if(!nums.length)throw Error('#DIV/0!');return sum/nums.length;case 'COUNT':return nums.length;case 'COUNTA':return list.filter(x=>x!=null&&x!=='').length;case 'MIN':return nums.length?Math.min(...nums):0;case 'MAX':return nums.length?Math.max(...nums):0;case 'ABS':return Math.abs(number(list[0]));case 'ROUND':{const v=number(list[0]),k=10**number(list[1]);return Math.sign(v)*Math.round(Math.abs(v)*k)/k}default:throw Error('#EJ STÖD!')}}
      const a=scalar(ev(n.a,s));if(n.op==='sign')return number(a)*(n.t==='-'?-1:1);if(n.op==='percent')return number(a)/100;
      const b=scalar(ev(n.b,s));switch(n.op){case '=':return a===b;case '<>':return a!==b;case '<':return a<b;case '>':return a>b;case '<=':return a<=b;case '>=':return a>=b;case '&':return String(a??'')+String(b??'');case '+':return number(a)+number(b);case '-':return number(a)-number(b);case '*':return number(a)*number(b);case '/':if(number(b)===0)throw Error('#DIV/0!');return number(a)/number(b);case '^':return number(a)**number(b)}
    }
    return (s,k)=>{try{return {value:cell(s,k)}}catch(e){return {error:e.message,value:e.message==='#EJ STÖD!'?s.cells[k]?.cached:undefined}}};
  }
  function input(val){if(val.length>1&&val.startsWith('='))return {formula:normalize(val.slice(1)),edited:true};if(val.startsWith("'"))return {value:val.slice(1),edited:true};
    if(/^-?(?:0|[1-9]\d*)(?:[.,]\d+)?$/.test(val)&&val.replace(/\D/g,'').length<=15)return {value:Number(val.replace(',','.')),edited:true};
    return {value:val===''?null:val,edited:true}}
  return {colName,coords,address,area,enumerate,engine,input,normalize,parse};
})();
