'use strict';
const SheetFill=(()=>{
  const C=SheetCalc;
  // Leave quoted strings, sheet names, structured references and function names intact.
  function translate(formula,dr,dc){
    const reference=/"(?:[^"]|"")*"|'(?:[^']|'')*'|\[(?:[^\[\]]|\[[^\]]*\])*\]|(?<![\p{L}\p{N}_.$])(\$?)([A-Z]{1,3})(\$?)([1-9]\d*)(?![\p{L}\p{N}_.$!]|\s*\()/giu;
    return formula.replace(reference,(match,ac,letters,ar,row)=>{
      if(letters===undefined)return match;
      const p=C.coords(letters+row);if(!p)return match;
      const r=p.row+(ar?0:dr),c=p.col+(ac?0:dc);
      return r<1||r>1048576||c<1||c>16384?'#REF!':ac+C.colName(c)+ar+r;
    });
  }
  function extension(src,point){
    const dy=point.row<src.r1?point.row-src.r1:Math.max(0,point.row-src.r2);
    const dx=point.col<src.c1?point.col-src.c1:Math.max(0,point.col-src.c2);
    if(!dx&&!dy)return null;
    const vertical=!!dy&&(!dx||Math.abs(dy)>=Math.abs(dx)),n=vertical?dy:dx;
    return {vertical,rect:vertical?{...src,r1:Math.min(src.r1,point.row),r2:Math.max(src.r2,point.row)}:
      {...src,c1:Math.min(src.c1,point.col),c2:Math.max(src.c2,point.col)},forward:n>0};
  }
  function patches(sheet,src,target,forceCopy){
    const {rect:r,vertical}=target,changes={};
    const count=(r.r2-r.r1+1)*(r.c2-r.c1+1);
    if(count>50000)throw Error('Fyll högst 50 000 celler åt gången.');
    if([...sheet.merges,...sheet.reserved].some(ref=>{const m=C.area(...ref.split(':'));return m.r1<=r.r2&&m.r2>=r.r1&&m.c1<=r.c2&&m.c2>=r.c1;}))throw Error('Fyllningen skulle beröra sammanfogade celler eller en gruppformel.');
    const first=vertical?src.r1:src.c1,last=vertical?src.r2:src.c2,length=last-first+1;
    for(let lane=vertical?src.c1:src.r1;lane<=(vertical?src.c2:src.r2);lane++){
      const key=n=>vertical?C.address(n,lane):C.address(lane,n);
      const source=Array.from({length},(_,i)=>sheet.cells[key(first+i)]||{value:null});
      if(source.some(c=>c.special))throw Error('Gruppformler kan inte fyllas med handtaget.');
      const step=length>=2?source[1].value-source[0].value:0;
      const linear=!forceCopy&&length>=2&&source.every((c,i)=>!c.formula&&typeof c.value==='number'&&Math.abs(c.value-(source[0].value+i*step))<1e-10*Math.max(1,Math.abs(c.value)));
      for(let n=vertical?r.r1:r.c1;n<=(vertical?r.r2:r.c2);n++){
        if(n>=first&&n<=last)continue;
        const i=((n-first)%length+length)%length,from=source[i],cell={...from,edited:true};
        delete cell.cached;delete cell.special;
        if(from.formula){
          if(/(?:^|[^A-Za-z0-9_])\$?[A-Z]{1,3}:\$?[A-Z]{1,3}\b|\b\$?\d+:\$?\d+\b/i.test(from.formula.replace(/"(?:[^"]|"")*"/g,'')))throw Error('Fyllning av formler med hela rad- eller kolumnreferenser stöds inte.');
          const delta=n-first-i;cell.formula=translate(from.formula,vertical?delta:0,vertical?0:delta);
        }else if(linear)cell.value=source[0].value+(n-first)*step;
        changes[key(n)]=cell;
      }
    }
    return changes;
  }
  return {extension,patches,translate};
})();

