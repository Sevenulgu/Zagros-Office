'use strict';
const OfficePackage=(()=>{
  const base='http://schemas.openxmlformats.org/';
  const ns={s:base+'spreadsheetml/2006/main',p:base+'presentationml/2006/main',a:base+'drawingml/2006/main',r:base+'officeDocument/2006/relationships',rel:base+'package/2006/relationships',ct:base+'package/2006/content-types'};
  const mime={pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
  const templates={pptx:'__PAPYRA_PPTX__',xlsx:'__PAPYRA_XLSX__'};
  async function blank(kind){
    if(templates[kind].startsWith('__'))return (await fetch('templates/blank.'+kind)).blob();
    return new Blob([Uint8Array.from(atob(templates[kind]),c=>c.charCodeAt(0))],{type:mime[kind]});
  }
  async function load(blob){
    const z=await JSZip.loadAsync(await blob.arrayBuffer());const entries=Object.values(z.files);
    if(entries.length>12000||entries.reduce((n,e)=>n+(e._data?.uncompressedSize||0),0)>180*1024*1024)throw Error('Filen är för stor för redigering i Zagros Office.');
    return z;
  }
  function parse(s){const d=new DOMParser().parseFromString(s,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('Filen innehåller ogiltig XML.');return d}
  async function xml(z,path){const e=z.file(path);if(!e)throw Error('En del av dokumentet saknas: '+path);return parse(await e.async('string'))}
  function save(z,path,d){z.file(path,new XMLSerializer().serializeToString(d))}
  function children(n,name){return [...n?.children||[]].filter(c=>c.localName===name)}
  function one(n,name){return children(n,name)[0]}
  function all(n,name){return [...n?.getElementsByTagNameNS('*',name)||[]]}
  function el(parent,prefix,name,attrs={},before=null){const d=parent.ownerDocument||parent,n=d.createElementNS(ns[prefix],['s','rel','ct'].includes(prefix)?name:prefix+':'+name);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent.insertBefore(n,before);return n}
  function relPath(path){const i=path.lastIndexOf('/');return path.slice(0,i+1)+'_rels/'+path.slice(i+1)+'.rels'}
  function resolve(path,target){const seg=target.startsWith('/')?[]:path.split('/').slice(0,-1);for(const part of target.split('/')){if(part==='..')seg.pop();else if(part&&part!=='.')seg.push(part)}return seg.join('/')}
  async function rels(z,path){const f=relPath(path);return z.file(f)?xml(z,f):parse('<Relationships xmlns="'+ns.rel+'"/>')}
  function links(d){return children(d.documentElement,'Relationship')}
  function byRel(d,id){return links(d).find(n=>n.getAttribute('Id')===id&&n.getAttribute('TargetMode')!=='External')}
  function target(d,path,id){const r=byRel(d,id);return r?resolve(path,r.getAttribute('Target')):''}
  function addRel(d,type,path){let i=1;const ids=new Set(links(d).map(n=>n.getAttribute('Id')));while(ids.has('rId'+i))i++;
    const id='rId'+i;el(d.documentElement,'rel','Relationship',{Id:id,Type:ns.r+'/'+type,Target:'/'+path});return id}
  function override(types,path,type){if(!children(types.documentElement,'Override').some(n=>n.getAttribute('PartName')==='/'+path))el(types.documentElement,'ct','Override',{PartName:'/'+path,ContentType:type})}
  function unique(z,folder,stem,ext){let i=1;while(z.file(folder+'/'+stem+i+'.'+ext))i++;return folder+'/'+stem+i+'.'+ext}
  async function main(z,kind){const d=await rels(z,'');const r=links(d).find(x=>x.getAttribute('Type').endsWith('/officeDocument')&&x.getAttribute('TargetMode')!=='External');if(!r)throw Error('Office-dokumentets huvuddel saknas.');
    const path=resolve('',r.getAttribute('Target')),part=await xml(z,path);
    if(part.documentElement.namespaceURI!==ns[kind==='pptx'?'p':'s'])throw Error('Det här Office-formatet stöds inte för redigering.');return {path,part,relations:await rels(z,path)}}
  async function output(z,kind){
    const relationships=await rels(z,'');
    const link=links(relationships).find(r=>r.getAttribute('Type').endsWith('/extended-properties')&&r.getAttribute('TargetMode')!=='External');
    if(link){
      const path=resolve('',link.getAttribute('Target'));
      if(z.file(path)){
        const d=await xml(z,path),root=d.documentElement;
        for(const [tag,value] of [['Application','Zagros Office'],['AppVersion',PapyraRelease.version]]){
          let n=one(root,tag);if(!n){n=d.createElementNS(root.namespaceURI,tag);root.append(n);}n.textContent=value;
        }
        save(z,path,d);
      }
    }
    return z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:mime[kind]});
  }
  return {presentationLimit:150*1024*1024,ns,mime,blank,load,parse,xml,save,children,one,all,el,relPath,resolve,rels,links,byRel,target,addRel,override,unique,main,output};
})();
