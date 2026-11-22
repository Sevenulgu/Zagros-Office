'use strict';
const directTools={
  'Tabeller':[['cellMode','Markera cellområde'],['cellErase','Radera markerade celler'],['cellEmpty','Töm markerade celler'],['cellColumn','Markera hel kolumn'],['cellPaint','Färga markerade celler'],['cellCopy','Kopiera cellområde som tabelltext'],['cellPaste','Klistra in tabelltext i celler'],['transpose','Byt plats på rader och kolumner']],
  'Bilder':[['imageLayout','Bildplacering och textbrytning']],
  'Text och markering':[['textSettings','Formatera markerad text']],
  'Infoga och sidlayout':[['emoji','Infoga emoji']]
};
const extraTools={
  'Dokument och delning':[
    ['versions','Spara och återställ namngivna versioner'],['compare','Jämför två utkast'],['combine','Sammanfoga två dokument i en kopia'],['myTemplates','Skapa och använd egna dokumentmallar'],['pin','Fäst utkast överst i listan'],['backup','Exportera dokumentpaket med ämne och klass'],['unpack','Återläs dokumentpaket'],['mdExport','Exportera som Markdown'],['mdImport','Importera Markdown'],['webExport','Exportera fristående lässida'],['pupil','Skapa en kopia utan kommentarer'],['excerpt','Skapa nytt dokument av markeringen']
  ],
  'Språk och tillgänglighet':[
    ['goal','Sätt ett ordmål'],['readTime','Beräkna lästid'],['lix','Beräkna läsbarhetsindex (LIX)'],['long','Hitta långa meningar'],['echo','Hitta dubbelskrivna ord'],['gaps','Hitta ofyllda platshållare'],['altCheck','Granska bilder utan alternativtext'],['headCheck','Granska hopp i rubriknivåer'],['links','Samla dokumentets webblänkar'],['frequency','Visa vanligaste orden'],['feedbackDoc','Samla kommentarer i ett responsdokument'],['speak','Läs upp markerad text']
  ],
  'Bearbeta innehåll':[
    ['sentences','Dela stycke vid meningsgränser'],['join','Slå ihop markerade stycken'],['reverse','Vänd ordningen på markerade stycken'],['promote','Höj rubriknivå'],['demote','Sänk rubriknivå'],['hyphens','Laga avstavningar från kopierad text'],['quotes','Byt raka citattecken till svenska citattecken'],['emptyLines','Ta bort upprepade tomstycken'],['shuffle','Slumpa ordningen i en lista'],['numStyle','Använd bokstäver eller romerska listnummer'],['listChecks','Gör lista till checklista'],['checkProgress','Visa checklistans framsteg'],['nextCheck','Gå till nästa ej avklarade ruta']
  ],
  'Arbetsmiljö':[
    ['contrastDesk','Växla mörk arbetsyta'],['guide','Markera aktivt stycke på skärmen'],['pilcrows','Visa stycketecken'],['centerTyping','Håll skrivraden mitt i fönstret'],['clock','Starta en skrivtimer'],['returnEdit','Hoppa tillbaka till senaste textändring']
  ],
  'Lektionsmaterial':[
    ['gloss','Bygg en alfabetisk ordlista'],['cloze','Skapa lucktext med valfri ordbank'],['cards','Gör dubbelsidiga vikbara begreppskort'],['exitSlip','Skapa en exit ticket'],['epaSheet','Planera en EPA-övning med tidsfördelning'],['timeline','Bygg en sorterad tidslinje'],['sourceCompare','Skapa ett protokoll för källjämförelse'],['peer','Skapa kamratrespons med egna kriterier'],['references','Sammanställ en källförteckning']
  ]
};
for(const collection of [directTools,extraTools])for(const [group,items] of Object.entries(collection))commandCatalog[group]=[...(commandCatalog[group]||[]),...items];
