'use strict';
const PapyraBook=(()=>{
  const {ns,xml,el,one,all,children,save,rels,links,target,addRel,override,main,output}=OfficePackage;
  const ssType='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const get=(n,k)=>n?.getAttribute(k);
  function related(m,type){const link=links(m.relations).find(n=>get(n,'Type').endsWith('/'+type));return link?target(m.relations,m.path,get(link,'Id')):''}
  const rich=n=>all(n,'t').filter(t=>!t.parentElement?.closest('rPh')).map(x=>x.textContent).join('');
  function readStyles(d){if(!d)return [];const r=d.documentElement,fonts=children(one(r,'fonts'),'font'),fills=children(one(r,'fills'),'fill');
    const codes=new Map(children(one(r,'numFmts'),'numFmt').map(n=>[+get(n,'numFmtId'),get(n,'formatCode')]));
    return children(one(r,'cellXfs'),'xf').map(x=>{const f=fonts[+get(x,'fontId')],fill=fills[+get(x,'fillId')],border=children(one(r,'borders'),'border')[+get(x,'borderId')];
      const rgb=n=>/^[\dA-F]{8}$/i.test(get(n,'rgb')||'')?'#'+get(n,'rgb').slice(-6):'';
      return {font:get(one(f,'name'),'val')||'',size:+get(one(f,'sz'),'val')||11,underline:!!one(f,'u')&&get(one(f,'u'),'val')!=='none',bold:!!one(f,'b')&&get(one(f,'b'),'val')!=='0',italic:!!one(f,'i')&&get(one(f,'i'),'val')!=='0',color:rgb(one(f,'color')),fill:rgb(one(one(fill,'patternFill'),'fgColor')),num:+get(x,'numFmtId'),code:codes.get(+get(x,'numFmtId'))||'',wrap:get(one(x,'alignment'),'wrapText')==='1',border:[...border?.children||[]].filter(n=>n.hasAttribute('style')).map(n=>n.localName).join(' '),align:get(one(x,'alignment'),'horizontal')||''}})}
  async function read(z){
    const m=await main(z,'xlsx'),stylePath=related(m,'styles'),styleDoc=stylePath?await xml(z,stylePath):null,styles=readStyles(styleDoc),stringsPath=related(m,'sharedStrings');
    const strings=stringsPath?all(await xml(z,stringsPath),'si').map(rich):[];const sheets=[];let count=0;
    for(const ref of all(m.part,'sheet')){
      const id=ref.getAttributeNS(ns.r,'id'),path=target(m.relations,m.path,id);if(!path)continue;
      const d=await xml(z,path);if(d.documentElement.localName!=='worksheet')continue;
      const sheet={name:get(ref,'name'),path,id,hidden:['hidden','veryHidden'].includes(get(ref,'state')),locked:['1','true'].includes(get(one(d.documentElement,'sheetProtection'),'sheet')),cells:{},merges:all(d,'mergeCell').map(n=>get(n,'ref')),reserved:[]};
      const shared=new Map(), followers=[];
      for(const c of all(one(d.documentElement,'sheetData'),'c')){
        if(++count>500000)throw Error('Arbetsboken har fler än 500 000 ifyllda celler.');const addr=get(c,'r');if(!SheetCalc.coords(addr))continue;
        const t=get(c,'t'),v=one(c,'v')?.textContent??'',f=one(c,'f'),style=Number(get(c,'s')||0);
        let value=t==='inlineStr'?rich(c):t==='s'?(strings[+v]??''):t==='b'?v==='1':['e','str','d'].includes(t)?v:v===''?null:Number(v);
        const obj={value,style,type:t||'n'};if(f){obj.formula=f.textContent;obj.cached=value;obj.special=!!get(f,'t')&&get(f,'t')!=='normal';if(obj.special&&get(f,'ref'))sheet.reserved.push(get(f,'ref'))}
        if (get(f,'t')==='shared' && f.hasAttribute('si')) {
          const si=get(f,'si'),pos=SheetCalc.coords(addr);obj.sharedFormula=true;
          if(obj.formula) shared.set(si,{pos,formula:obj.formula});
          else followers.push({si,pos,obj});
        }
        sheet.cells[addr]=obj;if(count>25000)sheet.large=true;
      }
      // Resolve shared Excel formulas for recalculation without replacing the
      // original shared group or making individual members writable.
      for (const {si,pos,obj} of followers) {
        const master=shared.get(si);
        if(master)obj.formula=SheetFill.translate(master.formula,pos.row-master.pos.row,pos.col-master.pos.col);
      }
      sheet.complexRanges=['dataValidation','conditionalFormatting','hyperlink'].flatMap(tag=>all(d,tag).flatMap(n=>(get(n,'sqref')||get(n,'ref')||'').split(/\s+/))).filter(ref=>/^[A-Z]+\d+(?::[A-Z]+\d+)?$/.test(ref));
      Object.assign(sheet,SheetGeometry.read(d));await SheetFeatures.read(z,d,sheet,styleDoc);sheet.charts=await PapyraCharts.read(z,d,path);sheets.push(sheet);
    }
    const namedRanges={};
    for(const dn of all(m.part,'definedName')){
      const nm=get(dn,'name'),val=dn.textContent?.trim();
      if(nm&&val&&!nm.startsWith('_xlnm.'))namedRanges[nm]=val;
    }
    if(!sheets.some(s=>!s.hidden))throw Error('Arbetsboken saknar synliga kalkylblad.');return {kind:'xlsx',hasNamedRanges:all(m.part,'definedName').length>0,namedRanges,date1904:['1','true'].includes(get(one(m.part.documentElement,'workbookPr'),'date1904')),sheets,styles,structureLocked:['1','true'].includes(get(one(m.part.documentElement,'workbookProtection'),'lockStructure'))};
  }
  function makeStyles(d){
    const r=d.documentElement,cache=new Map(),xfs=one(r,'cellXfs'),fonts=one(r,'fonts'),fills=one(r,'fills');
    function append(parent,n){parent.append(n);parent.setAttribute('count',parent.children.length);return parent.children.length-1}
    function attrPart(parent,k,attrs){const old=one(parent,k);if(old)old.remove();return el(parent,'s',k,attrs)}
    return cell=>{const fmt=cell.fmt;if(!fmt||!Object.keys(fmt).length)return cell.style||0;
      const key=JSON.stringify([cell.style||0,fmt]);if(cache.has(key))return cache.get(key);
      const x=(xfs.children[cell.style||0]||xfs.children[0]).cloneNode(true);
      if(['bold','italic','underline','color','size','font'].some(k=>k in fmt)){const f=(fonts.children[+get(x,'fontId')]||fonts.children[0]).cloneNode(true);
        for(const [k,tag] of [['bold','b'],['italic','i'],['underline','u']])if(k in fmt){one(f,tag)?.remove();if(fmt[k])el(f,'s',tag)}
        if(fmt.font)attrPart(f,'name',{val:fmt.font});if(fmt.size)attrPart(f,'sz',{val:fmt.size});
        if(fmt.color)attrPart(f,'color',{rgb:'FF'+fmt.color.slice(1).toUpperCase()});x.setAttribute('fontId',append(fonts,f));x.setAttribute('applyFont','1')}
      if(fmt.fill){const fill=d.createElementNS(ns.s,'fill'),p=el(fill,'s','patternFill',{patternType:'solid'});el(p,'s','fgColor',{rgb:'FF'+fmt.fill.slice(1).toUpperCase()});el(p,'s','bgColor',{indexed:64});x.setAttribute('fillId',append(fills,fill));x.setAttribute('applyFill','1')}
      if('num' in fmt||fmt.code){
        let id=fmt.num||0;
        if(fmt.code){const nums=one(r,'numFmts')||el(r,'s','numFmts',{},r.firstElementChild);
          let match=children(nums,'numFmt').find(n=>get(n,'formatCode')===fmt.code);
          if(!match){const next=Math.max(163,...children(nums,'numFmt').map(n=>+get(n,'numFmtId')))+1;match=el(nums,'s','numFmt',{numFmtId:next,formatCode:fmt.code});nums.setAttribute('count',nums.children.length)}
          id=get(match,'numFmtId');
        }x.setAttribute('numFmtId',id);x.setAttribute('applyNumberFormat','1')
      }
      if('border' in fmt){const borders=one(r,'borders');const border=d.createElementNS(ns.s,'border');
        for(const side of ['left','right','top','bottom','diagonal']){const edge=el(border,'s',side);if(fmt.border.split(' ').includes(side)){edge.setAttribute('style','thin');el(edge,'s','color',{rgb:'FF526C6B'})}}
        x.setAttribute('borderId',append(borders,border));x.setAttribute('applyBorder','1');
      }
      if(fmt.align||'wrap' in fmt){let align=one(x,'alignment');if(!align)align=el(x,'s','alignment',{},one(x,'protection')||one(x,'extLst')||null);if(fmt.align)align.setAttribute('horizontal',fmt.align);if('wrap' in fmt)align.setAttribute('wrapText',fmt.wrap?'1':'0');x.setAttribute('applyAlignment','1')}
      const id=append(xfs,x);cache.set(key,id);return id};
  }
  async function write(z,book){
    const m=await main(z,'xlsx'),types=await xml(z,'[Content_Types].xml'),sheets=one(m.part.documentElement,'sheets');let stylePath=related(m,'styles'),styleDoc;
    if(stylePath)styleDoc=await xml(z,stylePath);
    else{const base=await OfficePackage.load(await OfficePackage.blank('xlsx'));styleDoc=await xml(base,'xl/styles.xml');stylePath=OfficePackage.unique(z,'xl','papyraStyles','xml');addRel(m.relations,'styles',stylePath);override(types,stylePath,ssType+'styles+xml')}
    const styleIndex=makeStyles(styleDoc),calc=SheetCalc.engine(book);let mutated=false;
    const recalc=book.sheets.some(s=>Object.values(s.cells).some(c=>c.edited));
    const existingEntries=new Map(children(sheets,'sheet').map(x=>[target(m.relations,m.path,x.getAttributeNS(ns.r,'id')),x]));
    const keptPaths=new Set(book.sheets.map(s=>s.path));
    for(const [p,entry] of existingEntries){
      if(!keptPaths.has(p)){
        mutated=true;const rid=entry.getAttributeNS(ns.r,'id');
        links(m.relations).find(l=>get(l,'Id')===rid)?.remove();
        children(types.documentElement,'Override').find(n=>get(n,'PartName')==='/'+p)?.remove();
        entry.remove();z.remove(p);z.remove(OfficePackage.relPath(p));
      }
    }
    for(const sh of book.sheets){
      const entry=existingEntries.get(sh.path);
      if(entry&&get(entry,'name')!==sh.name){entry.setAttribute('name',sh.name);mutated=true}
      const changes=Object.entries(sh.cells).filter(([,c])=>c.edited||c.fmt);const defaults=recalc?Object.entries(sh.cells).filter(([,c])=>c.formula&&!c.edited&&(!c.special || c.sharedFormula)):[];if(!sh.geometryChanges?.length&&!sh.featureEdit&&!changes.length&&!sh.added&&!defaults.length&&!sh.deletedCharts?.length&&!sh.charts?.some(c=>c.added||c.renamed||c.edited))continue;
      mutated=true;let d;
      if(sh.added){const rel=addRel(m.relations,'worksheet',sh.path),id=Math.max(0,...children(sheets,'sheet').map(x=>+get(x,'sheetId')))+1;
        const created=el(sheets,'s','sheet',{name:sh.name,sheetId:id});created.setAttributeNS(ns.r,'r:id',rel);existingEntries.set(sh.path,created);override(types,sh.path,ssType+'worksheet+xml');d=OfficePackage.parse('<worksheet xmlns="'+ns.s+'"><sheetData/></worksheet>')}
      else d=await xml(z,sh.path);
      SheetGeometry.write(d,sh.geometryChanges);
      const r=d.documentElement,data=one(r,'sheetData'),rows=new Map(children(data,'row').map(n=>[+get(n,'r'),n])),cells=new Map(all(data,'c').map(n=>[get(n,'r'),n]));
      for(const [addr,cell] of changes){
        const {row,col}=SheetCalc.coords(addr);let line=rows.get(row);
        if(!line){line=el(data,'s','row',{r:row});rows.set(row,line)}
        let c=cells.get(addr);if(!c)c=el(line,'s','c',{r:addr},children(line,'c').find(n=>SheetCalc.coords(get(n,'r')).col>col)||one(line,'extLst')||null);
        c.setAttribute('s',styleIndex(cell));
        if(!cell.edited)continue;
        for(const tag of ['f','v','is'])one(c,tag)?.remove();c.removeAttribute('t');
        const part=(tag,attrs={})=>el(c,'s',tag,attrs,one(c,'extLst')||null);
        if(cell.formula){part('f').textContent=Formulas14.toExcel(cell.formula);const res=calc(sh,addr);if(!res.error&&res.value!=null){if(typeof res.value==='boolean')c.setAttribute('t','b');else if(typeof res.value==='string')c.setAttribute('t','str');part('v').textContent=typeof res.value==='boolean'?Number(res.value):res.value}}
        else if(cell.type==='e'){c.setAttribute('t','e');part('v').textContent=cell.value}
        else if(typeof cell.value==='string'){c.setAttribute('t','inlineStr');const t=el(part('is'),'s','t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=cell.value}
        else if(cell.value!=null){if(typeof cell.value==='boolean')c.setAttribute('t','b');part('v').textContent=typeof cell.value==='boolean'?Number(cell.value):cell.value}
      }
      for(const [addr] of defaults){
        const c=cells.get(addr),res=calc(sh,addr);if(!c||res.error==='#EJ STÖD!')continue;
        one(c,'v')?.remove();if(res.error){c.setAttribute('t','e');el(c,'s','v').textContent=({'#DIV/0!':'#DIV/0!','#REF!':'#REF!'})[res.error]||'#VALUE!';continue}
        if(res.value==null)continue;c.removeAttribute('t');if(typeof res.value==='string')c.setAttribute('t','str');if(typeof res.value==='boolean')c.setAttribute('t','b');el(c,'s','v').textContent=typeof res.value==='boolean'?Number(res.value):res.value;
      }
      // The used range and optional row spans must include new cells.
      one(r,'dimension')?.remove();for(const row of rows.values())row.removeAttribute('spans');
      for(const row of [...rows.values()].sort((a,b)=>+get(a,'r')-+get(b,'r')))data.append(row);
      await PapyraCharts.write(z,book,sh,d,types);await SheetFeatures.write(z,d,sh,styleDoc,types);save(z,sh.path,d);
    }
    if(book.sheetsReordered){for(const sh of book.sheets){const e=existingEntries.get(sh.path);if(e)sheets.append(e)}mutated=true}
    if(book.namedRangesEdited){
      const root=m.part.documentElement;
      one(root,'definedNames')?.remove();
      const entries=Object.entries(book.namedRanges||{});
      if(entries.length){
        const dns=el(root,'s','definedNames',{},[...root.children].find(n=>['calcPr','oleSize','customWorkbookViews','pivotCaches','extLst'].includes(n.localName))||null);
        for(const [nm,rf] of entries)el(dns,'s','definedName',{name:nm}).textContent=String(rf).trim().replace(/^=/,'');
      }
      mutated=true;
    }
    if(mutated){const root=m.part.documentElement;let c=one(root,'calcPr');if(!c)c=el(root,'s','calcPr',{},[...root.children].find(n=>['oleSize','customWorkbookViews','pivotCaches','extLst'].includes(n.localName))||null);
      c.setAttribute('fullCalcOnLoad','1');c.setAttribute('forceFullCalc','1');
      const chain=related(m,'calcChain');if(chain){z.remove(chain);links(m.relations).find(r=>get(r,'Type').endsWith('/calcChain'))?.remove();children(types.documentElement,'Override').find(n=>get(n,'PartName')==='/'+chain)?.remove()}
    }
    save(z,stylePath,styleDoc);save(z,m.path,m.part);save(z,OfficePackage.relPath(m.path),m.relations);save(z,'[Content_Types].xml',types);return output(z,'xlsx');
  }
  return {read,write};
})();
