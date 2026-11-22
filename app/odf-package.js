'use strict';
const OdfPackage=(()=>{
  const ns={},base='urn:oasis:names:tc:opendocument:xmlns:';
  for(const n of ['office','meta','text','table','draw','style','manifest','presentation','number','of'])ns[n]=base+({draw:'drawing',number:'datastyle'}[n]||n)+':1.0';
  ns.fo=base+'xsl-fo-compatible:1.0';ns.svg=base+'svg-compatible:1.0';ns.xlink='http://www.w3.org/1999/xlink';ns.dc='http://purl.org/dc/elements/1.1/';
  const types={odt:'text',ods:'spreadsheet',odp:'presentation'};
  const mime=ext=>'application/vnd.oasis.opendocument.'+types[ext];
  const tokens=q=>q.split(':');
  function is(el,q){const [p,n]=tokens(q);return el?.namespaceURI===ns[p]&&el.localName===n;}
  const kids=(e,q)=>[...e?.children||[]].filter(n=>is(n,q));
  function all(e,q){const [p,n]=tokens(q);return [...e?.getElementsByTagNameNS(ns[p],n)||[]];}
  function get(e,q){const [p,n]=tokens(q);return e?.getAttributeNS(ns[p],n)||'';}
  function set(e,q,v){const [p,n]=tokens(q);if(v===null||v===undefined)e.removeAttributeNS(ns[p],n);else e.setAttributeNS(ns[p],q,String(v));}
  function make(parent,q,attrs={}){const [p]=tokens(q),d=parent.ownerDocument||parent,n=d.createElementNS(ns[p],q);for(const [k,v] of Object.entries(attrs))set(n,k,v);parent.append(n);return n;}
  function mm(v){const m=/^(-?(?:\d+\.?\d*|\.\d+))(cm|mm|in|pt|pc|px)$/.exec(v||'');return m?+m[1]*({cm:10,mm:1,in:25.4,pt:25.4/72,pc:25.4/6,px:25.4/96})[m[2]]:null;}
  const serialize=d=>new XMLSerializer().serializeToString(d);
  function flatten(n){if(n.nodeType===3)return n.data;if(is(n,'text:s'))return ' '.repeat(Math.min(32767,+get(n,'text:c')||1));if(is(n,'text:tab'))return '\t';if(is(n,'text:line-break'))return '\n';if(is(n,'office:annotation'))return '';return [...n.childNodes].map(flatten).join('');}
  function putText(n,s){for(const p of String(s).split(/(\t|\n| {2,}|^ | $)/g)){if(!p)continue;if(p==='\n')make(n,'text:line-break');else if(p==='\t')make(n,'text:tab');else if(/^ +$/.test(p))make(n,'text:s',{'text:c':p.length});else n.append(n.ownerDocument.createTextNode(p));}}
  function xml(root){return OfficePackage.parse('<'+root+' '+Object.entries(ns).map(([p,u])=>'xmlns:'+p+'="'+u+'"').join(' ')+' office:version="1.3"/>');}
  async function context(blob,ext){
    let z,d,manifest,styles;
    if(blob){z=await OfficePackage.load(blob);
      if(await z.file('mimetype')?.async('string')!==mime(ext))throw Error('Filens innehåll stämmer inte med OpenDocument-formatet.');
      manifest=await OfficePackage.xml(z,'META-INF/manifest.xml');if(all(manifest,'manifest:encryption-data').length)throw Error('Lösenordsskyddade OpenDocument-filer måste låsas upp innan de kan redigeras.');
      d=await OfficePackage.xml(z,'content.xml');if(z.file('styles.xml'))styles=await OfficePackage.xml(z,'styles.xml');
    }else{z=new JSZip();d=xml('office:document-content');make(d.documentElement,'office:automatic-styles');make(make(d.documentElement,'office:body'),'office:'+types[ext]);
      manifest=xml('manifest:manifest');set(manifest.documentElement,'office:version',null);set(manifest.documentElement,'manifest:version','1.3');
      for(const [path,type] of [['/',mime(ext)],['content.xml','text/xml']])make(manifest.documentElement,'manifest:file-entry',{'manifest:full-path':path,'manifest:media-type':type});
    }
    const body=all(d,'office:'+types[ext])[0];if(!body)throw Error('OpenDocument-filen saknar redigerbart innehåll.');
    let auto=kids(d.documentElement,'office:automatic-styles')[0];if(!auto){auto=make(d.documentElement,'office:automatic-styles');body.parentNode.before(auto);}
    const definitions=new Map(),cache=new Map(),index=new Map();let count=0;
    for(const source of [styles,d])for(const n of all(source,'style:style')){const family=get(n,'style:family'),name=get(n,'style:name');definitions.set(family+'/'+name,n);}
    function props(family,name,depth=0){const key=family+'/'+name;if(cache.has(key))return cache.get(key);const st=definitions.get(key);if(!st||depth>12)return {};
      const result={...props(family,get(st,'style:parent-style-name'),depth+1)};for(const row of st.children)for(const a of row.attributes)result[a.localName]=a.value;
      cache.set(key,result);return result;
    }
    function style(family,parent,groups,dataStyle){
      const key=JSON.stringify([family,parent,groups,dataStyle]);if(index.has(key))return index.get(key);
      let name;do{name='ZagrosOffice_'+(++count);}while(definitions.has(family+'/'+name));
      const st=make(auto,'style:style',{'style:name':name,'style:family':family});if(parent)set(st,'style:parent-style-name',parent);if(dataStyle)set(st,'style:data-style-name',dataStyle);
      for(const [tag,attrs] of Object.entries(groups))if(Object.keys(attrs).length)make(st,'style:'+tag+'-properties',attrs);
      index.set(key,name);return name;
    }
    const asset=async path=>{path=path.replace(/^\.\//,'');if(!z.file(path)||!/\.(png|gif|jpe?g|webp)$/i.test(path))return '';return 'data:image/'+path.split('.').pop().replace(/jpg/i,'jpeg').toLowerCase()+';base64,'+await z.file(path).async('base64');};
    const assetCache=new Map();
    function embed(data){if(assetCache.has(data))return assetCache.get(data);const m=/^data:image\/(png|jpeg|gif|webp);base64,([\s\S]+)$/i.exec(data||'');if(!m)throw Error('Den här bildtypen kan inte sparas i OpenDocument.');
      let path;do{path='Pictures/zagros-office-'+(++count)+'.'+m[1];}while(z.file(path));z.file(path,m[2],{base64:true,createFolders:false});make(manifest.documentElement,'manifest:file-entry',{'manifest:full-path':path,'manifest:media-type':'image/'+m[1]});assetCache.set(data,path);return path;
    }
    async function output(){
      // ODF requires mimetype first and uncompressed. Preserve other package members.
      const out=new JSZip();out.file('mimetype',mime(ext),{compression:'STORE'});
      const meta=z.file('meta.xml')?await OfficePackage.xml(z,'meta.xml'):xml('office:document-meta');
      const parent=kids(meta.documentElement,'office:meta')[0]||make(meta.documentElement,'office:meta');
      const generator=kids(parent,'meta:generator')[0]||make(parent,'meta:generator');
      generator.textContent='Zagros Office '+PapyraRelease.version;
      if(!all(manifest,'manifest:file-entry').some(e=>get(e,'manifest:full-path')==='meta.xml'))
        make(manifest.documentElement,'manifest:file-entry',{'manifest:full-path':'meta.xml','manifest:media-type':'text/xml'});
      out.file('meta.xml',serialize(meta));
      const changed=new Set(['mimetype','content.xml','meta.xml','META-INF/manifest.xml','META-INF/documentsignatures.xml','META-INF/macrosignatures.xml']);
      for(const [path,e] of Object.entries(z.files))if(!e.dir&&!changed.has(path))out.file(path,await e.async('uint8array'),{createFolders:false});
      for(const e of all(manifest,'manifest:file-entry'))if(/META-INF\/(?:document|macro)signatures\.xml$/.test(get(e,'manifest:full-path')))e.remove();
      out.file('content.xml',serialize(d));out.file('META-INF/manifest.xml',serialize(manifest),{createFolders:false});
      return out.generateAsync({type:'blob',compression:'DEFLATE',mimeType:mime(ext)});
    }
    return {z,d,body,styles,props,style,asset,embed,output,manifest};
  }
  return {mime,ns,is,kids,all,get,set,make,mm,flatten,putText,context};
})();
