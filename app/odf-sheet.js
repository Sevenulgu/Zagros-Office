'use strict';
const OdfSheet=(()=>{
  const {get,set,is,kids,all,make,flatten,putText,mm}=OdfPackage,C=SheetCalc;
  const directCells=r=>[...r.children].filter(n=>is(n,'table:table-cell')||is(n,'table:covered-table-cell'));
  const rows=t=>all(t,'table:table-row').filter(r=>{let p=r.parentElement;while(p&&!is(p,'table:table'))p=p.parentElement;return p===t;});
  const rep=(n,axis)=>Math.max(1,Number(get(n,'table:number-'+axis+'-repeated'))||1);
  function formula(s,write){
    if(!s)return '';if(!write)return s.replace(/^(?:[\w.-]+:)?=/,'').replace(/"(?:[^"]|"")*"|\[([^\]]+)\]|;/g,(v,ref)=>{if(v[0]==='"')return v;if(v===';')return ',';return ref.split(/:(?=(?:[^']*'[^']*')*[^']*$)/).map(a=>{const m=/^(.*)\.(\$?[A-Z]{1,3}\$?\d+)$/i.exec(a);return m?(m[1]?m[1].replace(/^\$/,'')+'!':'')+m[2]:a;}).join(':');});
    const ref=/(?<![\p{L}\d_.$])(?:(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\d_.]*))!)?(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?(?![\p{L}\d_.$!]|\s*\()/giu;
    return 'of:='+Formulas14.unprefix(s).split(/("(?:[^"]|"")*")/g).map((part,i)=>i%2?part:part.replace(ref,(_m,quoted,plain,a,b)=>'['+(quoted?"'"+quoted+"'":plain||'')+'.'+a+(b?':.'+b:'')+']').replaceAll(',',';')).join('');
  }
  const day=86400000,epoch=Date.UTC(1899,11,30);
  function cell(ctx,n){const type=get(n,'office:value-type'),text=kids(n,'text:p').map(flatten).join('\n'),f=formula(get(n,'table:formula'),false);let v=text||null;
    if(['float','currency','percentage'].includes(type))v=Number(get(n,'office:value'));else if(type==='boolean')v=get(n,'office:boolean-value')==='true';
    else if(type==='date'){const val=get(n,'office:date-value'),ms=Date.parse(val.length===10?val+'T00:00:00Z':val.replace(/(T[\d:.]+)$/,'$1Z'));v=Number.isFinite(ms)?(ms-epoch)/day:val;}
    else if(type==='time'){const val=get(n,'office:time-value'),m=/^(-)?P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(val);v=m?(m[1]?-1:1)*(+(m[2]||0)+(+(m[3]||0)*3600+ +(m[4]||0)*60+ +(m[5]||0))/86400):val;}else if(type==='string'&&!text)v=get(n,'office:string-value');
    const p=ctx.props('table-cell',get(n,'table:style-name')),fmt={};
    if(p['font-weight']==='bold')fmt.bold=true;if(p['font-style']==='italic')fmt.italic=true;if(/^#[\da-f]{6}$/i.test(p.color||''))fmt.color=p.color;
    if(/^#[\da-f]{6}$/i.test(p['background-color']||''))fmt.fill=p['background-color'];if(type==='percentage')fmt.num=10;else if(type==='date')fmt.num=14;else if(type==='time')fmt.num=21;
    return {value:v,...(f?{formula:f,cached:v}:{}),...(Object.keys(fmt).length?{fmt}:{}),edited:true};
  }
  async function read(ctx,target){
    const base=await OfficePackage.blank('xlsx'),z=await OfficePackage.load(base),book=await PapyraBook.read(z),template=book.sheets[0],tables=kids(ctx.body,'table:table');
    if(!tables.length||tables.length>256)throw Error('Arbetsboken behöver innehålla mellan 1 och 256 blad.');
    let seen=0;
    book.sheets=tables.map((table,i)=>{const sheet={...template,name:get(table,'table:name')||'Blad '+(i+1),path:i?'xl/worksheets/odf'+i+'.xml':template.path,added:!!i,cells:{},merges:[],reserved:[],hiddenRows:[],rowSizes:{},columnSizes:{}};
      sheet.comments={};sheet.locked=get(table,'table:protected')==='true';let row=1,col=1;
      for(const n of kids(table,'table:table-column')){const count=rep(n,'columns'),w=mm(ctx.props('table-column',get(n,'table:style-name'))['column-width']);if(w)for(let j=col;j<Math.min(16385,col+count);j++)sheet.columnSizes[j]=w*96/25.4/7;col+=count;}
      for(const tr of rows(table)){const nr=rep(tr,'rows');let c=1;const vals=[];const h=mm(ctx.props('table-row',get(tr,'table:style-name'))['row-height']);
        for(const n of directCells(tr)){const nc=rep(n,'columns');if(is(n,'table:table-cell')&&(get(n,'table:formula')||get(n,'office:value-type')||kids(n,'office:annotation').length||kids(n,'text:p').some(p=>flatten(p)!==''))){
          if(c+nc-1>16384||row+nr-1>1048576||(seen+=nr*nc)>65000)throw Error('Arbetsboken är för stor för redigering.');const v=cell(ctx,n),note=kids(n,'office:annotation')[0];if(note)sheet.comments[C.address(row,c)]={author:kids(note,'dc:creator')[0]?.textContent||'Zagros Office',text:kids(note,'text:p').map(flatten).join('\n')};
          for(let j=c;j<c+nc;j++)vals.push([j,v]);const spanC=+get(n,'table:number-columns-spanned')||1,spanR=+get(n,'table:number-rows-spanned')||1;
          if(spanC>1||spanR>1)sheet.merges.push(C.address(row,c)+':'+C.address(row+spanR-1,c+spanC-1));
        }c+=nc;}
        if(vals.length||h){if(h&&nr>65000)throw Error('För många upprepade rader med egen höjd.');for(let r=row;r<row+nr;r++){if(h)sheet.rowSizes[r]=h*72/25.4;for(const [col,v] of vals)sheet.cells[C.address(r,col)]={...v};}}row+=nr;
      }return sheet;
    });
    target.suiteSource=base;target.suiteAssets={};
    // Materialize a working XLSX so sharing to Office also uses valid source parts.
    const main=await OfficePackage.main(z,'xlsx');OfficePackage.all(main.part,'sheet')[0].setAttribute('name',book.sheets[0].name);OfficePackage.save(z,main.path,main.part);
    const work=await PapyraBook.write(z,book);await PapyraSuite.importInto(target,work,'xlsx');
    if(['table:named-expression','table:named-range','table:database-range','draw:frame'].some(tag=>all(ctx.body,tag).length))target.layout.suite.hasNamedRanges=true;
    target.layout.suite.sheets.forEach((s,i)=>{Object.assign(s,{odfIndex:i,locked:book.sheets[i].locked,comments:book.sheets[i].comments,rowSizes:book.sheets[i].rowSizes,columnSizes:book.sheets[i].columnSizes,merges:book.sheets[i].merges});});
  }
  // Split only the repeated run that contains the edited index.
  function at(parent,list,index,axis,q){
    const key='table:number-'+axis+'-repeated';let pos=1;
    for(const n of list){const count=rep(n,axis);if(index>=pos+count){pos+=count;continue;}
      const before=index-pos,after=count-before-1;for(const [num,side] of [[before,'before'],[after,'after']])if(num){const copy=n.cloneNode(true);set(copy,key,num===1?null:num);n[side](copy);}set(n,key,null);return n;
    }
    const append=()=>{const n=make(parent,q);if(axis==='columns'&&q==='table:table-column'){const next=[...parent.children].find(e=>e!==n&&(is(e,'table:table-row')||is(e,'table:table-rows')||is(e,'table:table-header-rows')));if(next)next.before(n);}return n;};
    if(index>pos)set(append(),key,index-pos);return append();
  }
  function write(ctx,book){
    const prev=kids(ctx.body,'table:table'),used=new Set(),calc=C.engine(book);
    const recalc=book.sheets.some(sh=>Object.values(sh.cells).some(c=>c.edited));
    function valueType(n,v,num){
      const type=typeof v==='number'?([14,15,16,17,22].includes(num)?'date':[18,19,20,21].includes(num)?'time':[9,10].includes(num)?'percentage':'float'):typeof v==='boolean'?'boolean':'string';
      set(n,'office:value-type',type);
      if(type==='date'){const d=new Date(epoch+(v+(book.date1904?1462:0))*day);set(n,'office:date-value',d.toISOString().replace(/T00:00:00.000Z$/,''));return;}
      if(type==='time'){set(n,'office:time-value',(v<0?'-':'')+'PT'+Number((Math.abs(v)*86400).toFixed(6))+'S');return;}
      if(type!=='string')set(n,type==='boolean'?'office:boolean-value':'office:value',v);
    }
    const numNames=new Map(),taken=new Set([...all(ctx.styles,'number:number-style'),...all(ctx.d,'number:number-style'),...all(ctx.d,'number:currency-style'),...all(ctx.d,'number:percentage-style'),...all(ctx.d,'number:date-style')].map(n=>get(n,'style:name')));
    function numberStyle(f){
      const info=SheetFeatures.numberInfo(f),kind=f.code?info.kind:([9,10].includes(f.num)?'percent':[14,15,16,17,22].includes(f.num)?'date':'number');
      if(!f.code&&![1,2,9,10,14,15,16,17,22].includes(f.num))return null;
      const digits=f.code?info.places:[2,10].includes(f.num)?2:0,key=kind+digits;
      if(numNames.has(key))return numNames.get(key);let n='ZagrosOfficeNumber'+numNames.size;while(taken.has(n))n+='x';taken.add(n);numNames.set(key,n);
      const currency=['currency','eur','usd'].includes(kind),auto=kids(ctx.d.documentElement,'office:automatic-styles')[0];
      const st=make(auto,'number:'+(currency?'currency':kind==='percent'?'percentage':kind==='date'?'date':'number')+'-style',{'style:name':n});
      if(kind==='date'){for(const [i,part] of ['year','month','day'].entries()){if(i)make(st,'number:text').textContent='-';make(st,'number:'+part,{'number:style':'long'});}return n;}
      make(st,'number:number',{'number:decimal-places':digits,'number:min-integer-digits':1});
      if(currency){make(st,'number:text').textContent=' ';make(st,'number:currency-symbol').textContent=({usd:'$',eur:'€'})[kind]||'kr';}
      if(kind==='percent')make(st,'number:text').textContent='%';return n;
    }
    for(const sheet of book.sheets){
      const old=prev[sheet.odfIndex],t=old||make(ctx.body,'table:table');used.add(t);set(t,'table:name',sheet.name);
      if(Object.keys(sheet.featureEdit||{}).some(k=>!['comments'].includes(k))||sheet.charts?.some(c=>!old||c.added||c.renamed)||sheet.ink?.some(c=>!old||c.added))throw Error('Spara en XLSX-kopia för att behålla ändringar i diagram, sammanfogningar eller avancerade bladverktyg.');
      if(sheet.geometryChanges?.some(op=>op.at)&&old&&all(t,'table:table-cell').some(c=>get(c,'table:number-columns-spanned')||get(c,'table:number-rows-spanned')))throw Error('Strukturändringar i blad med sammanfogade celler kräver en XLSX-kopia.');
      const rowCache=new Map(),cellsByRow=new Map();
      const rowAt=i=>{if(!rowCache.has(i))rowCache.set(i,at(t,rows(t),i,'rows','table:table-row'));return rowCache.get(i);};
      // Preserve grouping, custom attributes and untouched cells around inserted rows/columns.
      for(const op of sheet.geometryChanges||[])if(op.at&&old){
        const row=op.axis==='row';
        if(row){const first=at(t,rows(t),op.at,'rows','table:table-row'),empty=make(t,'table:table-row',{'table:number-rows-repeated':op.count});first.before(empty);}
        else{const first=at(t,kids(t,'table:table-column'),op.at,'columns','table:table-column'),empty=make(t,'table:table-column',{'table:number-columns-repeated':op.count});first.before(empty);
          for(const tr of rows(t)){const c=at(tr,directCells(tr),op.at,'columns','table:table-cell'),blank=make(tr,'table:table-cell',{'table:number-columns-repeated':op.count});c.before(blank);}}
      }
      // Apply native dimensions to changed indices only, or all on a new sheet.
      for(const axis of ['row','col']){const values=axis==='row'?sheet.rowSizes:sheet.columnSizes;
        const indices=old?new Set((sheet.geometryChanges||[]).filter(op=>op.axis===axis&&op.values).flatMap(op=>Object.keys(op.values))):new Set(Object.keys(values||{}));
        for(const key of indices){const i=+key,row=axis==='row',el=row?rowAt(i):at(t,kids(t,'table:table-column'),i,'columns','table:table-column');
          const family=row?'table-row':'table-column',size=SheetGeometry.size(sheet,axis,i)*25.4/96;
          set(el,'table:style-name',ctx.style(family,get(el,'table:style-name'),{[family]:{[row?'style:row-height':'style:column-width']:size+'mm'}}));}}
      for(const [key,c] of Object.entries(sheet.cells))if(!old||c.edited||c.fmt||recalc&&c.formula){
        const p=C.coords(key);if(!cellsByRow.has(p.row))cellsByRow.set(p.row,[]);cellsByRow.get(p.row).push([p.col,key,c]);
      }
      for(const [key,changed] of Object.entries(sheet.commentEdits||{})){
        if(!changed)continue;const p=C.coords(key),tr=rowAt(p.row),cell=at(tr,directCells(tr),p.col,'columns','table:table-cell');kids(cell,'office:annotation').forEach(n=>n.remove());
        const c=sheet.comments?.[key];if(c){const note=make(cell,'office:annotation');make(note,'dc:creator').textContent=c.author||'Zagros Office';putText(make(note,'text:p'),c.text);}
      }
      for(const [r,cells] of cellsByRow){const tr=rowAt(r);for(const [col,key,c] of cells){const n=at(tr,directCells(tr),col,'columns','table:table-cell');
        if(is(n,'table:covered-table-cell'))continue;
        if(c.fmt||!old&&c.style){const f={...book.styles[c.style||0],...c.fmt},cellProps={},text={};if(f.fill)cellProps['fo:background-color']=f.fill;if(f.color)text['fo:color']=f.color;if('bold' in f)text['fo:font-weight']=f.bold?'bold':'normal';if('italic' in f)text['fo:font-style']=f.italic?'italic':'normal';if(f.size)text['fo:font-size']=f.size+'pt';if(f.font)text['fo:font-family']=f.font;if(f.wrap!==undefined)cellProps['fo:wrap-option']=f.wrap?'wrap':'no-wrap';
          set(n,'table:style-name',ctx.style('table-cell',get(n,'table:style-name'),{'table-cell':cellProps,text,paragraph:f.align&&f.align!=='general'?{'fo:text-align':f.align}:{}},numberStyle(f)));}
        const num=c.fmt?.num??book.styles[c.style||0]?.num??0;
        if(old&&!c.edited){if(recalc&&c.formula){const res=calc(sheet,key);if(!res.error&&res.value!=null){valueType(n,res.value,num);const paragraphs=kids(n,'text:p');paragraphs.forEach(p=>p.remove());putText(make(n,'text:p'),res.value);}}continue;}
        for(const attr of ['value','value-type','string-value','date-value','time-value','boolean-value','currency'])set(n,'office:'+attr,null);
        set(n,'table:formula',c.formula?formula(c.formula,true):null);kids(n,'text:p').forEach(p=>p.remove());
        const v=c.formula?calc(sheet,key).value:c.value;if(v==null)continue;
        valueType(n,v,num);putText(make(n,'text:p'),v);
      }}
    }
    for(const n of prev)if(!used.has(n))n.remove();
  }
  return {read,write,formula};
})();
