'use strict';
const OdfText=(()=>{
  const {get,set,is,kids,all,make,flatten,putText,mm}=OdfPackage;
  const safeLink=v=>/^(https?:\/\/|mailto:|#)/i.test(v)?v:'';
  function css(el,p){
    const map={'font-weight':'fontWeight','font-style':'fontStyle','font-size':'fontSize','color':'color','background-color':'backgroundColor','text-align':'textAlign'};
    for(const [key,prop] of Object.entries(map))if(p[key])el.style[prop]=p[key];
    if(p['text-underline-style']&&p['text-underline-style']!=='none')el.style.textDecoration='underline';
  }
  async function projection(ctx){
    const root=node('div'),original=new Map();let count=0;
    async function read(n){
      if(n.nodeType===3)return document.createTextNode(n.data);
      if(n.nodeType!==1)return null;
      const tag=n.localName;let el,walk=true;
      if(is(n,'text:p')||is(n,'text:h')){el=node(tag==='p'?'p':'h'+Math.max(1,Math.min(6,+get(n,'text:outline-level')||1)));css(el,ctx.props('paragraph',get(n,'text:style-name')));}
      else if(is(n,'text:span')){el=node('span');css(el,ctx.props('text',get(n,'text:style-name')));}
      else if(is(n,'text:a')){el=node('a');const url=safeLink(get(n,'xlink:href'));if(url)el.href=url;}
      else if(is(n,'text:list')){const name=get(n,'text:style-name');const list=[...all(ctx.d,'text:list-style'),...all(ctx.styles,'text:list-style')].find(s=>get(s,'style:name')===name);el=node(list&&all(list,'text:list-level-style-number').length?'ol':'ul');}
      else if(is(n,'text:list-item'))el=node('li');
      else if(is(n,'table:table'))el=node('table');
      else if(is(n,'table:table-header-rows'))el=node('thead');
      else if(is(n,'table:table-row'))el=node('tr');
      else if(is(n,'table:table-cell')){el=node('td');el.colSpan=Math.max(1,+get(n,'table:number-columns-spanned')||1);el.rowSpan=Math.max(1,+get(n,'table:number-rows-spanned')||1);}
      else if(is(n,'table:table-column')||is(n,'table:covered-table-cell'))return null;
      else if(is(n,'text:line-break')){el=node('br');walk=false;}
      else if(is(n,'text:s')||is(n,'text:tab'))return document.createTextNode(flatten(n));
      else if(is(n,'draw:frame')&&all(n,'draw:image').length){const src=await ctx.asset(get(all(n,'draw:image')[0],'xlink:href'));if(src){el=node('img');el.src=src;el.alt=all(n,'svg:desc')[0]?.textContent||get(n,'draw:name');const w=mm(get(n,'svg:width'));if(w)el.style.width=w+'mm';walk=false;}}
      if(!el){el=node('span',flatten(n).trim().slice(0,240)||'['+tag+']');el.contentEditable='false';el.className='odf-preserved';walk=false;}
      const key=String(++count);el.dataset.odfNode=key;
      if(walk)for(const c of n.childNodes){const val=await read(c);if(val)el.append(val);}
      original.set(key,{xml:n,html:el.outerHTML});return el;
    }
    for(const n of ctx.body.children){const el=await read(n);if(el)root.append(el);}
    // Normalize browser-inserted table sections before comparing saved editor HTML.
    const norm=node('div');norm.innerHTML=root.innerHTML;for(const el of norm.querySelectorAll('[data-odf-node]'))original.get(el.dataset.odfNode).html=el.outerHTML;
    return {html:norm.innerHTML,original};
  }
  function htmlColor(v){const m=/^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);return m?'#'+m.slice(1).map(n=>(+n).toString(16).padStart(2,'0')).join(''):v;}
  async function write(ctx,root){
    const orig=await projection(ctx);ctx.body.replaceChildren();let ti=0,lists=0;
    function append(n,parent){
      if(n.nodeType===3){if(n.data)putText(parent,n.data);return;}if(n.nodeType!==1)return;
      const old=orig.original.get(n.dataset.odfNode),tag=n.tagName;
      if(old&&(old.html===n.outerHTML||n.classList.contains('odf-preserved'))){parent.append(old.xml.cloneNode(true));return;}
      if(tag==='TBODY'||tag==='TFOOT'){for(const c of n.children)append(c,parent);return;}
      if(tag==='IMG'){const frame=make(parent,'draw:frame',{'text:anchor-type':'as-char','svg:width':(mm(n.style.width)||60)+'mm','svg:height':(mm(n.style.height)||(n.naturalWidth?60*n.naturalHeight/n.naturalWidth:40))+'mm'});
        make(frame,'draw:image',{'xlink:href':ctx.embed(n.src),'xlink:type':'simple','xlink:show':'embed','xlink:actuate':'onLoad'});if(n.alt)make(frame,'svg:desc').textContent=n.alt;return;}
      if(tag==='BR'){make(parent,'text:line-break');return;}
      const block=/^(P|H[1-6]|DIV|BLOCKQUOTE|PRE)$/.test(tag),name=/^H[1-6]$/.test(tag)?'text:h':block?'text:p':({UL:'text:list',OL:'text:list',LI:'text:list-item',TABLE:'table:table',THEAD:'table:table-header-rows',TR:'table:table-row',TD:'table:table-cell',TH:'table:table-cell',A:'text:a'})[tag]||'text:span';
      const e=make(parent,name);if(old&&is(old.xml,name))for(const a of old.xml.attributes)e.setAttributeNS(a.namespaceURI,a.name,a.value);
      if(name==='text:h')set(e,'text:outline-level',tag[1]);
      if(tag==='A')set(e,'xlink:href',safeLink(n.getAttribute('href')||'')||null);
      if(name==='table:table'){set(e,'table:name',get(e,'table:name')||'Tabell'+(++ti));const count=Math.max(1,...Array.from(n.rows,r=>Array.from(r.cells).reduce((a,c)=>a+c.colSpan,0)));make(e,'table:table-column',{'table:number-columns-repeated':count});}
      if(tag==='OL'||tag==='UL'){const st='ZagrosOfficeList'+(++lists);const list=make(kids(ctx.d.documentElement,'office:automatic-styles')[0],'text:list-style',{'style:name':st});
        make(list,tag==='OL'?'text:list-level-style-number':'text:list-level-style-bullet',tag==='OL'?{'text:level':1,'style:num-format':'1','style:num-suffix':'.'}:{'text:level':1,'text:bullet-char':'•'});set(e,'text:style-name',st);}
      const props={},para={};if(['STRONG','B'].includes(tag)||n.style.fontWeight)props['fo:font-weight']=n.style.fontWeight||'bold';if(['EM','I'].includes(tag)||n.style.fontStyle)props['fo:font-style']=n.style.fontStyle||'italic';
      if(tag==='U'||n.style.textDecoration.includes('underline'))props['style:text-underline-style']='solid';if(n.style.fontSize)props['fo:font-size']=n.style.fontSize;if(n.style.color)props['fo:color']=htmlColor(n.style.color);if(n.style.backgroundColor)props['fo:background-color']=htmlColor(n.style.backgroundColor);if(block&&n.style.textAlign)para['fo:text-align']=n.style.textAlign;
      if((block||name==='text:span')&&(Object.keys(props).length||Object.keys(para).length))set(e,'text:style-name',ctx.style(block?'paragraph':'text',get(e,'text:style-name'),{'text':props,'paragraph':para}));
      if(tag==='TD'||tag==='TH'){set(e,'table:number-columns-spanned',n.colSpan>1?n.colSpan:null);set(e,'table:number-rows-spanned',n.rowSpan>1?n.rowSpan:null);}
      let inline=null;for(const c of n.childNodes){const wrap=['TD','TH','LI'].includes(tag)&&!(c.nodeType===1&&/^(P|H[1-6]|UL|OL|TABLE|DIV)$/.test(c.tagName));
        if(wrap){inline||=make(e,'text:p');append(c,inline);}else{inline=null;append(c,e);}}
      if(tag==='TD'||tag==='TH')for(let j=1;j<n.colSpan;j++)make(parent,'table:covered-table-cell');
    }
    for(const n of root.childNodes){if(n.nodeType===3&&!n.data.trim())continue;
      if(n.nodeType===3||n.nodeType===1&&!/^(H[1-6]|P|DIV|UL|OL|BLOCKQUOTE|PRE|TABLE)$/.test(n.tagName)&&!n.dataset.odfNode)append(n,make(ctx.body,'text:p'));else append(n,ctx.body);}
    if(!ctx.body.childElementCount)make(ctx.body,'text:p');
  }
  return {projection,write};
})();
