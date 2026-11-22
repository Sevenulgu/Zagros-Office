'use strict';
const SlideVideo = (() => {
  const X = OfficePackage;
  const mediaNS = 'http://schemas.microsoft.com/office/powerpoint/2010/main';
  const mediaRel = 'http://schemas.microsoft.com/office/2007/relationships/media';
  const formats = {mp4:'video/mp4', m4v:'video/mp4', webm:'video/webm', mov:'video/quicktime', wmv:'video/x-ms-wmv', avi:'video/x-msvideo', mpg:'video/mpeg', mpeg:'video/mpeg'};
  const urls = new Map();
  function release() {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    urls.clear();
  }
  document.addEventListener('draftleaving', release);
  function urlFor(blob) {
    if (!urls.has(blob)) urls.set(blob, URL.createObjectURL(blob));
    return urls.get(blob);
  }
  async function read(shape, relationships, slidePath, zip, types, assets, item) {
    const props = X.one(X.one(shape,'nvPicPr'),'nvPr');
    const video = X.one(props,'videoFile'), media = props?.getElementsByTagNameNS(mediaNS,'media')[0];
    if (!video && (!media || X.one(props,'audioFile'))) return false;
    const path = X.target(relationships, slidePath, media?.getAttributeNS(X.ns.r,'embed')) ||
                 X.target(relationships, slidePath, video?.getAttributeNS(X.ns.r,'link'));
    const extension = path.split('.').pop().toLowerCase();
    const format = types.overrides.get('/'+path) || types.defaults.get(extension) || '';
    if (!video && !format.startsWith('video/') && !formats[extension]) return false;
    item.kind = 'video';
    item.asset = path;
    const file = path && zip.file(path);
    if (file && !assets[path]) {
      assets[path] = new Blob([await file.async('uint8array')], {type:format.startsWith('video/') ? format : formats[extension] || ''});
    }
    return true;
  }
  function contentTypes(xml) {
    const pairs = (tag, attr) => new Map(X.children(xml.documentElement,tag).map(n => [tag==='Default'?n.getAttribute(attr).toLowerCase():n.getAttribute(attr),n.getAttribute('ContentType')]));
    return {overrides:pairs('Override','PartName'), defaults:pairs('Default','Extension')};
  }
  function poster() {
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 180;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#24202b'; ctx.fillRect(0,0,320,180);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(145,62); ctx.lineTo(145,118); ctx.lineTo(188,90); ctx.fill();
    return canvas.toDataURL('image/png');
  }
  async function attach(shape, item, zip, rs, types, assets, timingRoot, saved) {
    const blob = assets[item.asset], ext = blob?.type==='video/mp4' ? 'mp4' : 'webm';
    if (!(blob instanceof Blob)) throw Error('Videofilen saknas.');
    let path = saved.get(item.asset);
    if (!path) {
      path = X.unique(zip,'ppt/media','papyra-film',ext);
      zip.file(path, await blob.arrayBuffer()); X.override(types,path,blob.type);
      saved.set(item.asset,path);
    }
    const nv = X.one(shape,'nvPicPr'), info = X.one(nv,'nvPr');
    X.el(X.one(nv,'cNvPr'),'a','hlinkClick',{action:'ppaction://media'}).setAttributeNS(X.ns.r,'r:id','');
    X.el(info,'a','videoFile').setAttributeNS(X.ns.r,'r:link',X.addRel(rs,'video',path));
    const extra = X.el(X.el(info,'p','extLst'),'p','ext',{uri:'{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}'});
    const media = extra.ownerDocument.createElementNS(mediaNS,'p14:media');
    extra.append(media);
    const id = X.addRel(rs,'media',path); X.byRel(rs,id).setAttribute('Type',mediaRel);
    media.setAttributeNS(X.ns.r,'r:embed',id);
    const timing = X.one(timingRoot,'timing') || X.el(timingRoot,'p','timing',{},X.one(timingRoot,'extLst'));
    const list = X.one(timing,'tnLst') || X.el(timing,'p','tnLst',{},timing.firstElementChild);
    const nodes = X.all(list,'cTn'), next = Math.max(0,...nodes.map(n => Number(n.getAttribute('id'))||0))+1;
    let root = nodes.find(n => n.getAttribute('nodeType')==='tmRoot');
    if (!root) root = X.el(X.el(list,'p','par'),'p','cTn',{id:next,dur:'indefinite',restart:'never',nodeType:'tmRoot'});
    const children = X.one(root,'childTnLst') || X.el(root,'p','childTnLst',{},X.one(root,'subTnLst'));
    const player = X.el(X.el(children,'p','video'),'p','cMediaNode',{vol:80000});
    const node = X.el(player,'p','cTn',{id:next+1,fill:'hold',display:'0'});
    X.el(X.el(node,'p','stCondLst'),'p','cond',{delay:'indefinite'});
    X.el(X.el(player,'p','tgtEl'),'p','spTgt',{spid:item.id});
  }
  function render(el, item, mode) {
    const assets = doc.suiteAssets, blob = assets?.[item.asset], cover = assets?.[item.poster];
    el.classList.add('slide-video');
    if (mode==='preview' || !blob) {
      if (cover) { const img = new Image(); img.alt=''; img.src=cover; el.append(img); }
      el.append(node('span',mode==='preview'?'▶': 'Videofilen saknas i presentationen.','video-label'));
      return;
    }
    const player = node('video');
    player.controls=true; player.playsInline=true; player.preload='metadata';
    player.setAttribute('aria-label',item.name || 'Video');
    if (cover) player.poster=cover;
    player.onerror=()=>{player.hidden=true;el.append(node('span','Videoformatet kan inte spelas på den här datorn.','video-label'))};
    player.src=urlFor(blob); el.append(player);
  }
  function stop(root) { for (const video of root?.querySelectorAll('video') || []) video.pause(); }
  return {read,contentTypes,poster,attach,render,stop};
})();
