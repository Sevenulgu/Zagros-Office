'use strict';
const SlideLayouts = (() => {
  const slot=(role,text,x,y,w,h,size,align='l')=>({role,text,x,y,w,h,size,align});
  const title=text=>slot('title',text,7,8,86,18,38);
  const label=(text,x,y,w)=>slot('label',text,x,y,w,11,20);
  const card=(text,x,y,w,h,size=24)=>slot('panel',text,x,y,w,h,size);
  const body=(text,x,y,w,h,size=24)=>slot('body',text,x,y,w,h,size);
  const line=(x,y,w,h)=>slot('line','',x,y,w,h,1);
  const layouts={
    title:{label:'Rubrik och text',slots:[title('Rubrik'),body('Skriv din text här',7,34,86,48,22)]},
    two:{label:'Två kolumner',slots:[title('Rubrik'),body('Första perspektivet',7,33,39,48,22),body('Andra perspektivet',53,33,39,48,22)]},
    blank:{label:'Tom bild',slots:[]},
    tre:{label:'Tre kort',slots:[title('Tre perspektiv'),...['Första idén','Andra idén','Tredje idén'].map((v,i)=>card(v,7+29*i,34,26,47))]},
    tid:{label:'Tidslinje',slots:[title('En förändring över tid'),line(8,48,82,.9),
      ...['Före','Vändpunkt','Efter'].flatMap((v,i)=>[label(v,8+29*i,32,25),body('Beskriv händelsen',8+29*i,53,25,29,21)])]},
    citat:{label:'Citat med källa',slots:[title('En röst i samtalet'),line(8,32,1,47),body('”Skriv citatet här.”',14,35,73,32,40),label('Talare eller källa',14,74,72)]},
    fraga:{label:'Fråga och svar',slots:[title('Vad undrar vi?'),card('Skriv frågan här',8,31,84,25,31),body('Förklara svaret med egna ord.',8,66,84,23,25)]},
    orsak:{label:'Orsak och följd',slots:[title('Vad hänger ihop?'),label('Orsak',7,31,35),card('Vad satte i gång det?',7,48,35,32),slot('label','→',43,50,13,19,36,'ctr'),label('Följd',58,31,35),card('Vad hände sedan?',58,48,35,32)]},
    agenda:{label:'Dagordning',slots:[title('Dagens plan'),...['Start','Arbete','Avslutning'].flatMap((v,i)=>[slot('label',String(i+1),8,31+19*i,7,12,22),card(v,19,30+19*i,70,14,21)])]},
    tal:{label:'Nyckeltal',slots:[title('Siffran i fokus'),slot('panel','75 %',7,33,45,44,62,'ctr'),label('Vad visar siffran?',58,35,35),body('Beskriv underlaget och vad talet betyder.',58,50,35,37,23)]},
    fyra:{label:'Fyrfältare',slots:[title('Fyra perspektiv'),card('Perspektiv 1',7,30,41,25),card('Perspektiv 2',52,30,41,25),card('Perspektiv 3',7,61,41,25),card('Perspektiv 4',52,61,41,25)]},
    fokus:{label:'Huvudidé och stöd',slots:[title('En idé att pröva'),card('Huvudidé',7,32,39,50,31),label('Belägg',53,32,39),body('Ge ett exempel.',53,45,39,16),label('Slutsats',53,63,39),body('Vad visar exemplet?',53,76,39,17)]},
    avslut:{label:'Exitfråga',slots:[slot('title','Vad tar du med dig?',10,24,80,34,46,'ctr'),line(35,61,30,1),slot('body','Svara med en mening.',15,69,70,18,24,'ctr')]}
  };
  const roles={title:'Mallrubrik',body:'Malltext',label:'Malletikett',panel:'Mallruta',line:'Mallinje'};
  function objects(key,values,dimensions){
    const factor=dimensions?Math.min(dimensions.cx/12192000,dimensions.cy/6858000):1;
    let textIndex=0;
    return layouts[key].slots.map((s,i)=>{
      const content=s.role==='line'?'':(values?.[textIndex++]??s.text);
      const o=PapyraDeck.box(i+2,content,s.x,s.y,s.w,s.h,s.size*factor);
      const fill=s.role==='line'?'#65516f':s.role==='panel'?'#eee8f2':'';
      return {...o,name:roles[s.role],align:s.align,bold:s.role==='title'||s.role==='label',fill};
    });
  }
  return {layouts,objects,roles};
})();
