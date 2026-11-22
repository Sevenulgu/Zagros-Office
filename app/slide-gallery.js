'use strict';
const SlideGallery=(()=>{
  function themeSample(t){
    const sample=node('div',undefined,'theme-specimen');
    sample.style.background=t.bg;sample.style.color=t.ink;
    const text=node('b','Aa');text.style.fontFamily=t.heading+',sans-serif';
    const chips=node('span',undefined,'theme-colors');
    for(const color of [t.ink,t.accent,t.surface]){const chip=node('i');chip.style.background=color;chips.append(chip)}
    sample.append(text,chips);return sample;
  }
  function open({kind,initial,dimensions,preview,apply}){
    const isTheme=kind==='theme',choices=isTheme?SlideTemplates.themes:SlideLayouts.layouts;
    section(isTheme?'Välj tema':'Välj bildlayout');
    const chooser=node('div',undefined,'slide-chooser'),grid=node('div',undefined,'chooser-options');
    const detail=node('section',undefined,'chooser-detail'),heading=node('h3'),stage=node('div',undefined,'chooser-stage');
    const description=node('p',undefined,'chooser-description'),actions=node('div',undefined,'chooser-actions');
    grid.setAttribute('role','group');grid.setAttribute('aria-label',isTheme?'Teman':'Bildlayouter');
    heading.id='slideChoiceTitle';detail.setAttribute('aria-labelledby',heading.id);
    let selected=Object.hasOwn(choices,initial)?initial:Object.keys(choices)[0];
    const buttons=new Map();
    function miniature(key){
      const miniature=SlideUI.board(preview(key),'preview',dimensions);
      miniature.setAttribute('aria-hidden','true');return miniature;
    }
    function choose(key){
      selected=key;
      for(const [k,b] of buttons)b.setAttribute('aria-pressed',String(k===key));
      const choice=choices[key];
      heading.textContent=choice.label;
      stage.replaceChildren(miniature(key));
      // Keep tall imported slides inside the preview without distorting them.
      stage.style.setProperty('--aspect',(dimensions.cx/dimensions.cy).toString());
      description.textContent=isTheme?choice.heading+' · Rubriktypsnitt':'Bilden infogas efter den markerade bilden.';
    }
    for(const [key,choice] of Object.entries(choices)){
      const b=PapyraSuite.action(choice.label,()=>choose(key));b.className='chooser-card';
      b.setAttribute('aria-label',choice.label);
      const picture=isTheme?themeSample(choice):miniature(key);
      picture.setAttribute('aria-hidden','true');
      const frame=node('div',undefined,'chooser-thumb');
      if(!isTheme)frame.style.setProperty('--thumb-width',Math.min(100,100*(dimensions.cx/dimensions.cy)/(16/9))+'%');
      frame.append(picture);
      const caption=node('span',choice.label,'chooser-caption');
      const mark=node('span','✓','choice-check');mark.setAttribute('aria-hidden','true');caption.append(mark);
      b.replaceChildren(frame,caption);buttons.set(key,b);grid.append(b);
    }
    function commit(scope){
      dialog.close();apply(selected,scope);
      document.getElementById(isTheme?'slideThemePicker':'slideLayoutPicker')?.focus({preventScroll:true});
    }
    const primary=PapyraSuite.action(isTheme?'Använd på bilden':'Infoga bild',()=>commit('slide'));
    primary.className='primary';actions.append(primary);
    if(isTheme)actions.append(PapyraSuite.action('Använd på alla bilder',()=>commit('deck')));
    detail.append(heading,stage,description,actions);chooser.append(grid,detail);body.append(chooser);
    choose(selected);buttons.get(selected).focus({preventScroll:true});buttons.get(selected).scrollIntoView({block:'nearest'});
  }
  return {open};
})();
