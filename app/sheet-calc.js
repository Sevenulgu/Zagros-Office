'use strict';
const SheetCalc=(()=>{
  function colName(i){let s='';while(i>0){i--;s=String.fromCharCode(65+i%26)+s;i=Math.floor(i/26)}return s}
  function coords(s){const m=/^\$?([A-Z]{1,3})\$?([1-9]\d*)$/i.exec(s);if(!m)return null;const col=[...m[1].toUpperCase()].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0),row=+m[2];return col<=16384&&row<=1048576?{row,col}:null}
  const address=(r,c)=>colName(c)+r;
  function area(a,b=a){const p=coords(a),q=coords(b);if(!p||!q)throw Error('Ogiltig celladress.');return {r1:Math.min(p.row,q.row),r2:Math.max(p.row,q.row),c1:Math.min(p.col,q.col),c2:Math.max(p.col,q.col)}}
  function enumerate(a,b){const {r1,r2,c1,c2}=area(a,b);if((r2-r1+1)*(c2-c1+1)>50000)throw Error('Markera högst 50 000 celler åt gången.');const keys=[];for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)keys.push(address(r,c));return keys}
  const local={SUMMA:'SUM',MEDEL:'AVERAGE',ANTAL:'COUNT',ANTALV:'COUNTA',OM:'IF',AVRUNDA:'ROUND',SANT:'TRUE',FALSKT:'FALSE'};
  function normalize(f){
    const unquoted=f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g,'');
    const swedish=unquoted.includes(';')||/\b(?:SUMMA|MEDEL|ANTALV?|OM|AVRUNDA)\s*\(/i.test(unquoted)||!/[A-ZÅÄÖ]+\s*\(/i.test(unquoted);
    return f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'|[A-Za-zÅÄÖ]+(?=\s*\()|;|\d+,\d+/gi,m=>{
      if(m===';')return ',';
      if(swedish&&/^\d+,\d+$/.test(m))return m.replace(',','.');
      return local[m.toUpperCase()]||m;
    })
  }
  function parse(formula){
    if(formula.length>8192)throw Error('#FORMEL!');
    const token=/\s*(?:(\d+(?:\.\d*)?(?:E[+-]?\d+)?|\.\d+)|("(?:[^"]|"")*")|('(?:[^']|'')+'|\$?[A-Z_ÅÄÖ][A-Z0-9_ÅÄÖ.\$]*)|(#REF!|<>|<=|>=|[+\-*/^%=<>()!:,]))/giy;
    const parts=[];let at=0;
    while(at<formula.trimEnd().length){token.lastIndex=at;const m=token.exec(formula);if(!m)throw Error('#EJ STÖD!');parts.push(m.slice(1).find(x=>x!==undefined));at=token.lastIndex}
    let pos=0;const peek=()=>parts[pos],take=()=>parts[pos++];function need(v){if(take()!==v)throw Error('#FORMEL!')}
    const rank={'=':1,'<>':1,'<':1,'>':1,'<=':1,'>=':1,'+':2,'-':2,'*':3,'/':3,'^':4};
    function expr(min=0){
      let t=take(),n;if(!t)throw Error('#FORMEL!');
      if(t==='+'||t==='-')n={op:'sign',t,a:expr(4)};
      else if(t.toUpperCase()==='#REF!')n={error:'#REF!'};
      else if(t==='('){n=expr();need(')')}
      else if(/^[\d.]/.test(t))n={value:Number(t)};
      else if(t.startsWith('"'))n={value:t.slice(1,-1).replace(/""/g,'"')};
      else if(peek()==='('){take();const args=[];if(peek()!==')'){do{args.push(expr());if(peek()!==',')break;take()}while(true)}need(')');n={fn:t.toUpperCase(),args}}
      else{let sheet=null;if(peek()==='!'){take();sheet=t.replace(/^'|'$/g,'').replace(/''/g,"'");t=take()}
        if(!sheet&&/^(TRUE|FALSE)$/i.test(t))n={value:t.toUpperCase()==='TRUE'};
        else{const key=String(t).replaceAll('$','').toUpperCase();if(!coords(key))throw Error('#EJ STÖD!');n={key,sheet};if(peek()===':'){take();n.end=String(take()).replaceAll('$','').toUpperCase();if(!coords(n.end))throw Error('#REF!')}}}
      while(peek()==='%'){take();n={op:'percent',a:n}}
      while((rank[peek()]||0)>min){const op=take();n={op,a:n,b:expr(op==='^'?rank[op]-1:rank[op])}}return n;
    }
    const n=expr();if(pos!==parts.length)throw Error('#FORMEL!');return n;
  }
  function engine(book){
    const cache=new Map(),active=new Set();const scalar=v=>Array.isArray(v)?v[0]:v;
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
      if(n.key){const sh=n.sheet?book.sheets.find(x=>x.name.toLowerCase()===n.sheet.toLowerCase()):s;if(!sh)throw Error('#REF!');return n.end?enumerate(n.key,n.end).map(k=>cell(sh,k)):cell(sh,n.key)}
      if(n.fn){if(n.fn==='IF'){if(n.args.length<2||n.args.length>3)throw Error('#FORMEL!');return ev(n.args[0],s)?ev(n.args[1],s):n.args[2]?ev(n.args[2],s):false}
        const localName=n.fn.replace(/^_XLFN\./,''),next=Formulas14.byName.get(localName);
        if(next)return next.run(n.args.map(arg=>ev(arg,s)));
        const extended=OfficeFormulas.byName.get(localName);
        if(extended)return OfficeFormulas.evaluate(extended,n.args.map(arg=>ev(arg,s)),book);
        const list=n.args.flatMap(x=>ev(x,s)),nums=list.filter(v=>typeof v==='number'),sum=nums.reduce((a,b)=>a+b,0);
        switch(n.fn){case 'TRUE':return true;case 'FALSE':return false;case 'SUM':return sum;case 'AVERAGE':if(!nums.length)throw Error('#DIV/0!');return sum/nums.length;case 'COUNT':return nums.length;case 'COUNTA':return list.filter(x=>x!=null&&x!=='').length;case 'MIN':return nums.length?Math.min(...nums):0;case 'MAX':return nums.length?Math.max(...nums):0;case 'ABS':return Math.abs(number(list[0]));case 'ROUND':{const v=number(list[0]),k=10**number(list[1]);return Math.sign(v)*Math.round(Math.abs(v)*k)/k}default:throw Error('#EJ STÖD!')}}
      const a=scalar(ev(n.a,s));if(n.op==='sign')return number(a)*(n.t==='-'?-1:1);if(n.op==='percent')return number(a)/100;
      const b=scalar(ev(n.b,s));switch(n.op){case '=':return a===b;case '<>':return a!==b;case '<':return a<b;case '>':return a>b;case '<=':return a<=b;case '>=':return a>=b;case '+':return number(a)+number(b);case '-':return number(a)-number(b);case '*':return number(a)*number(b);case '/':if(number(b)===0)throw Error('#DIV/0!');return number(a)/number(b);case '^':return number(a)**number(b)}
    }
    return (s,k)=>{try{return {value:cell(s,k)}}catch(e){return {error:e.message,value:e.message==='#EJ STÖD!'?s.cells[k]?.cached:undefined}}};
  }
  function input(val){if(val.length>1&&val.startsWith('='))return {formula:normalize(val.slice(1)),edited:true};if(val.startsWith("'"))return {value:val.slice(1),edited:true};
    if(/^-?(?:0|[1-9]\d*)(?:[.,]\d+)?$/.test(val)&&val.replace(/\D/g,'').length<=15)return {value:Number(val.replace(',','.')),edited:true};
    return {value:val===''?null:val,edited:true}}
  return {colName,coords,address,area,enumerate,engine,input,normalize,parse};
})();
