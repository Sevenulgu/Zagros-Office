'use strict';
const SheetShift=(()=>{
 const C=SheetCalc;
 function intersects(a,b){return a.r1<=b.r2&&a.r2>=b.r1&&a.c1<=b.c2&&a.c2>=b.c1}
 function edit(book,index,selection,axis,insert){
   const sheet=book.sheets[index],vertical=axis==='row',axisKey=vertical?'row':'col',otherKey=vertical?'col':'row';
   const first=vertical?selection.r1:selection.c1,last=vertical?selection.r2:selection.c2,
     low=vertical?selection.c1:selection.r1,high=vertical?selection.c2:selection.r2,count=last-first+1;
   const tail={...selection,...(vertical?{r2:1048576}:{c2:16384})};
   const shift=pos=>{if(pos[otherKey]<low||pos[otherKey]>high||pos[axisKey]<first)return pos;
     if(!insert&&pos[axisKey]<=last)return null;
     const next={...pos,[axisKey]:pos[axisKey]+(insert?count:-count)};
     if(next.row>1048576||next.col>16384)throw Error('Flytten går utanför bladets sista rad eller kolumn.');return next};
   const addr=p=>C.address(p.row,p.col);
   const areas=[...sheet.merges,...sheet.reserved,...(sheet.tables||[]).map(t=>t.ref),...(sheet.rules||[]).map(t=>t.ref),...Object.keys(sheet.comments||{}),...(sheet.ink||[]).map(i=>i.key)];
   if(sheet.filter)areas.push(sheet.filter.ref);
   if(sheet.locked||areas.some(ref=>intersects(tail,C.area(...ref.split(':'))))||sheet.complexRanges?.some(ref=>intersects(tail,C.area(...ref.split(':')))))
     throw Error('Flytten skulle beröra ett skyddat eller strukturerat område. Välj celler utanför området.');
   if(book.hasNamedRanges||book.sheets.some(sh=>sh.charts?.some(ch=>ch.area?sh===sheet&&intersects(tail,ch.area):ch.series?.some(ser=>[ser.cat,ser.val].some(ref=>ref?.sheet===sheet.name&&intersects(tail,C.area(ref.a,ref.b||ref.a)))))))
     throw Error('Arbetsboken innehåller ett namngivet område eller en diagramreferens som behöver bevaras vid flytten.');
   function updateRefs(formula,owner){
     // Quoted strings are data. A qualified reference can belong to another sheet.
     const rx=/"(?:[^"]|"")*"|(?<![A-Za-z0-9_.$\]])(?:(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}0-9_.]*))!)?(\$?)([A-Z]{1,3})(\$?)([1-9]\d*)(?::(\$?)([A-Z]{1,3})(\$?)([1-9]\d*))?(?![\w.(])/giu;
     return formula.replace(rx,(match,quoted,named,ac,col,ar,row,bc,col2,br,row2)=>{
       if(match[0]==='"'||(quoted?.replaceAll("''","'")||named||owner.name).toLowerCase()!==sheet.name.toLowerCase())return match;
       const p=C.coords(col+row),q=col2&&C.coords(col2+row2);if(!p||(col2&&!q))return match;
       const prefix=match.includes('!')?match.slice(0,match.lastIndexOf('!')+1):'';
       const mapped=(v,c,r)=>c+C.colName(v.col)+r+v.row;
       if(!q){const v=shift(p);return v?prefix+mapped(v,ac,ar):'#REF!'}
       const rect=C.area(addr(p),addr(q));if(!intersects(tail,rect))return match;
       if(Math.min(p[otherKey],q[otherKey])<low||Math.max(p[otherKey],q[otherKey])>high)
         throw Error('Flytten skulle dela ett område som används i en formel. Markera hela dess bredd eller höjd.');
       let v=shift(p),w=shift(q);
       if(!v&&!w)return '#REF!';
       if(!v)v={...p,[axisKey]:p[axisKey]<=q[axisKey]?first:first-1};
       if(!w)w={...q,[axisKey]:q[axisKey]<=p[axisKey]?first:first-1};
       return prefix+mapped(v,ac,ar)+':'+mapped(w,bc,br);
     });
   }
   return book.sheets.map((sh,which)=>{
     const next={...sh.cells},moved={};
     for(const [key,c] of Object.entries(sh.cells)){
       const pos=C.coords(key),dest=which===index?shift(pos):pos,changed=!dest||addr(dest)!==key;
       if(c.special&&changed)throw Error('Flytten skulle dela en gruppformel.');
       if(changed)next[key]={value:null,edited:true,style:0};
       if(!dest)continue;
       if(c.formula&&/\[[^\]]+\]|(?:\$?[A-Z]{1,3}:\$?[A-Z]{1,3}|\$?\d+:\$?\d+)(?![\w])/i.test(c.formula))throw Error('Flytten berör en arbetsbok med externa eller utökade formelreferenser.');
       const formula=c.formula&&updateRefs(c.formula,sh);
       if(changed||formula!==c.formula){if(sh.locked||c.special)throw Error('En skyddad formel skulle behöva ändras.');
         moved[addr(dest)]={...c,...(formula?{formula}:{}),edited:true}}
     }
     return {...sh,cells:{...next,...moved}};
   });
 }
 return {edit};
})();
