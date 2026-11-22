'use strict';
const SheetMouseTools=(()=>{
  function create(a){
    const C=SheetCalc,G=SheetGeometry;
    const limits=(axis,r=a.bounds())=>axis==='row'?[r.r1,r.r2]:[r.c1,r.c2];
    function ensure(){SheetCommands.writable();if(a.sheet().locked)throw Error('Bladet är skyddat.');}
    function insert(axis){
      ensure();const [lo,hi]=limits(axis),row=axis==='row',count=Edit.textbox(String(hi-lo+1)),position=Edit.opts(row?[['before','Ovanför markeringen'],['after','Nedanför markeringen']]:[['before','Till vänster om markeringen'],['after','Till höger om markeringen']]);
      count.type='number';count.min=1;count.max=G.limit(axis);count.required=true;
      Edit.form(row?'Infoga rader':'Infoga kolumner',[['Antal',count],['Placering',position]],(text,side)=>{
        ensure();const n=Number(text),at=side==='after'?hi+1:lo,last=at+n-1;
        if(!Number.isSafeInteger(n)||n<1||last>G.limit(axis))throw Error('Antalet ryms inte i bladet.');
        const area=row?{r1:at,r2:last,c1:1,c2:16384}:{r1:1,r2:1048576,c1:at,c2:last};
        a.insert(axis,area,at,n,row?'Infogade '+n+' rader':'Infogade '+n+' kolumner');
      },'Infoga');
    }
    function resize(axis,first,last,px){
      ensure();const values={};for(let i=first;i<=last;i++)values[i]=px;
      a.commit(G.resize(a.sheet(),axis,values),axis==='row'?'Ändrade radhöjd':'Ändrade kolumnbredd');
    }
    function fit(axis,first,last){
      ensure();const values=G.fit(a.sheet(),axis,first,last,a.model(),a.style,a.display);
      a.commit(G.resize(a.sheet(),axis,values),'Anpassade '+(axis==='row'?'radhöjd':'kolumnbredd')+' till innehållet');
    }
    function exact(axis){
      const [lo,hi]=limits(axis),row=axis==='row',size=Edit.textbox(String(Math.round(G.size(a.sheet(),axis,lo))));
      size.type='number';size.min=row?12:18;size.max=row?545:1785;size.required=true;
      Edit.form(row?'Radhöjd':'Kolumnbredd',[['Storlek i bildpunkter',size]],v=>resize(axis,lo,hi,Number(v)),'Använd');
    }
    function fill(src,target,copy){ensure();if(!target)return;
      const changes=SheetFill.patches(a.sheet(),src,target,copy),sc=$('suiteScroll'),pos=[sc.scrollLeft,sc.scrollTop];a.updateCells(changes,false);
      a.selectRect(target.rect);PapyraSuite.render();$('suiteScroll').scrollTo(...pos);
    }
    function direction(axis){
      const r=a.bounds(),vertical=axis==='row',src={...r};
      if(vertical?src.r1===src.r2:src.c1===src.c2)throw Error('Markera både källceller och de celler som ska fyllas.');
      if(vertical)src.r2=src.r1;else src.c2=src.c1;fill(src,{rect:r,vertical},true);
    }
    const insertItems=[['Infoga rader',()=>insert('row'),'rows-3'],['Infoga kolumner',()=>insert('col'),'columns-3']];
    const sizeItems=['row','col'].flatMap(axis=>[[axis==='row'?'Radhöjd':'Kolumnbredd',()=>exact(axis)],['Anpassa '+(axis==='row'?'radhöjd':'kolumnbredd'),()=>fit(axis,...limits(axis))]]);
    const fillItems=[['Fyll nedåt',()=>direction('row')],['Fyll åt höger',()=>direction('col')]];
    return {resize,fit,fill,insertItems,sizeItems,fillItems,limits};
  }
  return {create};
})();
