'use strict';
(()=>{
  const hues=[
    ['Svart','#17141f'],['Mörkgrå','#4c4955'],['Grå','#8d8995'],['Ljusgrå','#dad7df'],['Vit','#ffffff'],
    ['Mörkröd','#8f173a'],['Röd','#dc3546'],['Orange','#ed8826'],['Guld','#f1ba35'],['Gul','#ffed57'],
    ['Mörkgrön','#176047'],['Grön','#3f9b55'],['Lime','#abee70'],['Turkos','#35c5bd'],['Isblå','#a3e5ee'],
    ['Mörkblå','#244377'],['Blå','#3678cd'],['Ljusblå','#a9ceff'],['Lila','#8256bc'],['Rosa','#f5a8cf']
  ];
  const menu=node('div',undefined,'ink-popover');menu.id='inkPalette';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Välj färg');document.body.append(menu);
  let trigger=null,saved=null;
  function close(focus=false){menu.hidden=true;trigger?.setAttribute('aria-expanded','false');if(focus)trigger?.focus();trigger=null}
  for(const [id,title,cmd] of [['color','Textfärg','foreColor'],['highlight','Markeringsfärg','hiliteColor']]){
    const input=$(id),wrap=input.parentElement,b=node('button',undefined,'ink-trigger');b.type='button';b.dataset.ink=id;b.title=title;b.setAttribute('aria-label',title);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',menu.id);
    b.append(wrap.querySelector('svg'),node('span','▾','ink-caret'));wrap.replaceWith(b);input.hidden=true;document.body.append(input);
    b.style.setProperty('--ink',input.value);
    function apply(color){const r=saved;close();if(r&&ed.contains(r.commonAncestorContainer))range=r;input.value=color;b.style.setProperty('--ink',color);command(cmd,color)}
    input.onchange=()=>apply(input.value);
    b.onmousedown=e=>e.preventDefault();
    b.onclick=()=>{if(trigger===b&&!menu.hidden){close();return}close();trigger=b;saved=Edit.liveRange()?.cloneRange();b.setAttribute('aria-expanded','true');menu.replaceChildren(node('strong',title));
      const grid=node('div',undefined,'ink-grid');for(const [name,color] of hues){const sw=button('',()=>apply(color),'ink-color');sw.title=name;sw.setAttribute('aria-label',name);sw.setAttribute('aria-pressed',String(input.value===color));sw.style.setProperty('--ink',color);sw.onmousedown=e=>e.preventDefault();grid.append(sw)}
      menu.append(grid,button('Egen färg …',()=>input.click(),'ink-custom','palette'));menu.hidden=false;const box=b.getBoundingClientRect();menu.style.left=Math.min(box.left,innerWidth-menu.offsetWidth-6)+'px';menu.style.top=Math.max(5,Math.min(box.bottom+5,innerHeight-menu.offsetHeight-6))+'px';(grid.querySelector('[aria-pressed=true]')||grid.firstElementChild).focus({preventScroll:true})
    }
  }
  menu.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close(true);return}const list=[...menu.querySelectorAll('.ink-color')],i=list.indexOf(document.activeElement),step={ArrowLeft:-1,ArrowRight:1,ArrowDown:5,ArrowUp:-5}[e.key];if(i>=0&&step){e.preventDefault();list[(i+step+20)%20].focus()}};
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!e.target.closest('.ink-trigger'))close()},true);document.addEventListener('draftleaving',()=>close());window.addEventListener('resize',()=>close());
  const grow=button('A⁺',()=>{const c=Edit.current();if(Edit.selected(c)){Edit.execute('sizeUp',c);formatState()}else{const sizes=[8,9,10,11,12,14,16,18,20,22,24,26,28,32,36,40,48,54,60,72,80,96,120],v=+$('size').value||11;selectOption($('size'),sizes.find(n=>n>v)||Math.min(400,v+2));$('size').dispatchEvent(new Event('change'))}},'grow-type');grow.id='growType';grow.title='Öka textstorleken';grow.setAttribute('aria-label',grow.title);grow.onmousedown=e=>e.preventDefault();$('size').after(grow)
})();
