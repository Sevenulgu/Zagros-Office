'use strict';
/* Typography shared by the editor, template previews, print and Word styles. */
const paperDesigns={
  nordic:{name:'Nordisk',head:'Calibri',body:'Aptos',ink:'#171819',accent:'#194f79',shade:'#dae9f7',band:'#f2f6fa',size:12,h1:24,h2:18,h3:14,gap:8,line:1.16,rule:false},
  zagros:{name:'Zagros Office',head:'Aptos Display',body:'Aptos',ink:'#20393d',accent:'#155a5e',shade:'#d7eeea',band:'#eff7f5',size:11.5,h1:30,h2:18,h3:14,gap:8,line:1.28,rule:false},
  papyra:{name:'Plommon',head:'Georgia',body:'Calibri',ink:'#302938',accent:'#553a72',shade:'#e9e0f1',band:'#f8f4fa',size:11.5,h1:30,h2:16,h3:13,gap:8,line:1.26,rule:true},
  classic:{name:'Klassisk',head:'Georgia',body:'Aptos',ink:'#252927',accent:'#252927',shade:'#ecf1eb',band:'#f3f5f2',size:11,h1:24,h2:17,h3:13.5,gap:8,line:1.15,rule:false},
  forest:{name:'Skog',head:'Georgia',body:'Calibri',ink:'#263930',accent:'#285d49',shade:'#dceade',band:'#f1f6ef',size:11.5,h1:29,h2:17,h3:13,gap:8,line:1.25,rule:true},
  blue:{name:'Bläckblå',head:'Calibri',body:'Cambria',ink:'#232f43',accent:'#294f80',shade:'#dce7f5',band:'#f0f4fa',size:12,h1:30,h2:18,h3:14,gap:8,line:1.25,rule:true},
  clay:{name:'Terrakotta',head:'Cambria',body:'Calibri',ink:'#352c29',accent:'#92452d',shade:'#f4e1d5',band:'#faf2ec',size:12,h1:30,h2:18,h3:14,gap:9,line:1.3,rule:true},
  airy:{name:'Luftig',head:'Arial',body:'Verdana',ink:'#1c2834',accent:'#293c5c',shade:'#e3eaf4',band:'#f3f5f8',size:13,h1:26,h2:19,h3:15,gap:12,line:1.5,rule:false}
};
function designFor(layout){const theme=Object.hasOwn(paperDesigns,layout?.theme)?paperDesigns[layout.theme]:paperDesigns.classic;const type=layout?.defaultType;return type?{...theme,body:type.font,size:type.size}:theme}
function paintDesign(element,design){
  for(const [key,v] of Object.entries(design)){
    if(['head','body','ink','accent','shade','band'].includes(key))element.style.setProperty('--d-'+key,v);
    if(['size','h1','h2','h3','gap'].includes(key))element.style.setProperty('--d-'+key,v+'pt');
  }
  element.style.setProperty('--d-rule',design.rule?'1.5pt':'0pt');
  element.style.setProperty('--d-rule-gap',design.rule?'5pt':'0pt');
  element.style.setProperty('--d-line',String(design.line));
}
