'use strict';
const Office19=(function office19(){
  const U=PlanningUI17;
  const display=U.display;
  function add(library,sectionId,id,label,category,run){
    library.add('v19-'+sectionId+'-'+id,label,category,run);library.entries.at(-1).release=19;
  }
  function parse(e,s,original=null){
    let table=original;
    if(!table){
      const lines=s.replace(/\r/g,'').split('\n').filter(l=>l.trim()||l.includes('\t')||l.includes('|'));
      const sep=lines[0]?.includes('\t')?'\t':'|';
      table=lines.map(l=>l.split(sep).map(v=>v.trim()));
    }
    if(table.length<2||table.length>501)throw Error('Ange en rubrikrad och 1–500 datarader.');
    const h=table[0].map(v=>String(v??'').trim()),rows=table.slice(1);
    if(h.some(v=>!v)||h.length>30||new Set(h).size!==h.length)throw Error('Använd 1–30 olika ifyllda kolumnrubriker.');
    if((!e.wide&&h.length!==e.fields.length)||(e.wide&&h.length<2))throw Error('Kolumner i ordning: '+e.fields.join(' | ')+(e.wide?' (minst två kolumner).':'.'));
    if(rows.some(r=>r.length!==h.length))throw Error('Alla rader behöver lika många fält som rubrikraden.');
    return [h,rows];
  }
  function serialize(rows){return rows.map(r=>r.map(v=>String(v??'')).join('\t')).join('\n');}
  function preview(e,source,kind,commit,originalRows=null){
    const calc=!!e.expression;
    section(e.label);
    const input=Edit.textbox(source,true),status=node('p',undefined,'planning-state'),surface=node('div',undefined,'planning-preview');
    status.setAttribute('role','status');input.spellcheck=false;
    const sample=button('Visa exempel',()=>{input.value=serialize([e.fields,...e.sample]);refresh();input.focus();});
    const template=kind==='sheet'?null:Edit.textbox('',true);
    if(template)template.placeholder='Exempel: {{1}} – {{resultat}}';
    const submit=button(kind==='sheet'?(calc?'Infoga formelkolumn':'Infoga analys'):kind==='word'?'Infoga i dokumentet':'Skapa presentationsbilder',()=>{
      try{const {out,raw,lines}=evaluate();commit(out,raw,input.value===source,lines);dialog.close();}catch(err){status.textContent=err.message;status.classList.add('invalid');}
    },'primary');
    function evaluate(){
      const [h,raw]=parse(e,input.value,input.value===source?originalRows:null);
      const out=calc?OfficeFields19.calculate(e,h,raw):e.run(h,raw);
      if(!out.length||!out[0].length||out.length*out[0].length>50000)throw Error('Välj ett mindre underlag.');
      const lines=template?.value.trim()?out.slice(1).map(r=>template.value.replace(/\{\{([^}]+)\}\}/g,(full,k)=>{
        k=k.trim();const j=k==='resultat'?r.length-1:/^\d+$/.test(k)?Number(k)-1:out[0].indexOf(k);
        if(j<0||j>=r.length)throw Error('Fältet '+full+' saknas i resultatet.');return display(r[j]);
      })):null;
      return {out,raw,lines};
    }
    function refresh(){
      surface.replaceChildren();submit.disabled=true;status.classList.remove('invalid');
      if(!input.value.trim()){status.textContent='Klistra in en tabell eller välj Visa exempel.';return;}
      try{const {out,lines}=evaluate();surface.append(lines?node('p',lines[0]||''):U.table(out.slice(0,5)));status.textContent=(out.length-1)+' resultatrader';submit.disabled=out.length<2;}
      catch(err){status.textContent=err.message;status.classList.add('invalid');}
    }
    body.append(node('p','Första raden innehåller rubriker. Använd tabb eller | mellan fälten. Kolumner i ordning: '+e.fields.join(' • ')+'.','dlg-note'),sample,field('Underlag',input));
    if(template){body.append(field('Valfri textmall per resultatrad',template),node('p','Infoga ett fält med {{1}}, {{2}} eller {{rubriknamn}}. {{resultat}} hämtar sista kolumnen. Lämna mallen tom för en tabell.','dlg-note'));template.oninput=refresh;}
    body.append(status,surface,controls(button('Avbryt',()=>dialog.close()),submit));input.oninput=refresh;refresh();input.focus();
  }
  function wordSource(c){
    const t=c.cell?.closest('table');
    return t?serialize([...t.rows].map(r=>[...r.cells].map(x=>x.innerText))):Edit.selected(c)?c.r.toString():'';
  }
  function sheetResult(a,tools,e,out,raw,linked){
    const at=U.destination(a),b=a.bounds(),n=e.fields.length,calc=!!e.expression;
    const engine=calc&&linked?SheetCalc.engine(a.model()):null;
    const sourceNumeric=linked&&calc&&raw.every((r,i)=>r.every((_,j)=>typeof engine(a.sheet(),SheetCalc.address(b.r1+i+1,b.c1+j)).value==='number'));
    if(!calc){U.putGrid(a,tools.literal,out,at);return;}
    const grid=sourceNumeric?out.map(r=>[r.at(-1)]):out;
    U.putGrid(a,(ctx,k,value)=>{
      const pos=SheetCalc.coords(k),col=sourceNumeric?b.c1:at.col;
      if(pos.row===at.row||pos.col!==(sourceNumeric?at.col:at.col+n))return tools.literal(ctx,k,value);
      return ctx.typeAt(k,'='+OfficeFields19.formula(e,pos.row,col));
    },grid,at);
  }
  function install(library,kind,tools){
    const prefix={word:'Kopplingsfält',sheet:'Formelkolumn',slide:'Bildfält'}[kind];
    function register(e,i,calc){
      add(library,calc?'field':'table',i,calc?prefix+' · '+e.label:e.label,e.category,a=>{
        if(kind==='word')tools.writable();if(kind==='sheet')SheetCommands.writable();
        const owner=doc,unit=kind==='sheet'?a.sheet():kind==='slide'?a.slide():null;
        const originalRows=kind==='sheet'?U.sheetGrid(a):null;
        const source=kind==='word'?wordSource(a):kind==='slide'?(a.item()?.text||''):serialize(originalRows);
        preview(e,source,kind,(out,raw,linked,lines)=>{
          if(doc!==owner||(kind==='sheet'&&unit!==a.sheet())||(kind==='slide'&&unit!==a.slide()))throw Error('Öppna verktyget igen i rätt fil.');
          if(kind==='word')tools.insert(a,lines?lines.map(s=>node('p',s)):[tools.table(out.map(r=>r.map(display)))]);
          else if(kind==='sheet')sheetResult(a,tools,e,out,raw,linked);
          else if(lines)a.insertSlides(lines.map((v,j)=>({title:e.label+' · '+(j+1),text:v})));
          else {
            if(out[0].length>6)throw Error('Använd en textmall eller välj högst sex resultatkolumner per bild.');
            U.slideTables(a,e.label,out);
          }
        },originalRows);
      });
    }
    OfficeFields19.entries.forEach((e,i)=>register(e,i,true));OfficeTables19.forEach((e,i)=>register(e,i,false));
    OfficeText19.edits.forEach((e,i)=>add(library,'edit',i,e.label,'Textbearbetning',a=>{
      if(kind==='word')tools.transform(a,e.run);
      else if(kind==='sheet')tools.mapValues(a,'string',e.run);
      else{const o=tools.selectedText(a);a.patch({text:e.run(o.text)},{text:true});}
    }));
    OfficeText19.finds.forEach((e,i)=>add(library,'extract',i,e.label,'Hitta i innehållet',a=>{
      const input=kind==='word'?tools.paragraphs().map((p,j)=>['Textblock '+(j+1),p.innerText]):kind==='sheet'?tools.read(a).map(r=>[r.k,String(r.value??'')]):a.deck().slides.flatMap((s,j)=>[[`Bild ${j+1} · manus`,s.notes],...s.objects.filter(o=>o.text).map(o=>['Bild '+(j+1)+' · '+o.name,o.text])]);
      Productivity.scan({label:e.label,pattern:e.regex},input);
    }));
  }
  function review(library,id,label,group,collect){
    add(library,'review',id,label,group,a=>{
      const rows=collect(a);section(label);body.append(node('p',rows.length+' träffar','dlg-note'));
      const list=node('div',undefined,'dlg-list');for(const [name,go] of rows.slice(0,500))list.append(button(name,()=>{dialog.close();go();}));body.append(list);
    });
  }
  return {install,add,review,parse,serialize};
})();
