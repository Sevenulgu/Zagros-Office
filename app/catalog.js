'use strict';
/* Each entry is also included in the Swedish command guide. */
const commandCatalog = {
  'Text och markering': [
    ['word','Markera ord'],['sentence','Markera mening'],['paragraph','Markera stycke'],
    ['count','Räkna ord i markeringen'],['case','Ändra versaler och gemener'],['spaces','Rensa dubbla mellanslag'],
    ['formatCopy','Kopiera teckenformat'],['formatApply','Använd kopierat teckenformat'],
    ['tracking','Ändra teckenavstånd'],['smallcaps','Kapitäler'],['double','Dubbel understrykning'],
    ['sizeUp','Öka textstorleken stegvis'],['sizeDown','Minska textstorleken stegvis'],['plainPaste','Klistra in endast text']
  ],
  'Stycken och listor': [
    ['duplicate','Duplicera stycke'],['moveUp','Flytta stycke uppåt'],['moveDown','Flytta stycke nedåt'],
    ['sortP','Sortera markerade stycken'],['first','Första radens indrag'],['hanging','Hängande indrag'],
    ['shade','Bakgrundsfärg för stycke'],['lineBelow','Kantlinje under stycke'],['keepNext','Håll ihop med nästa stycke'],
    ['keepLines','Håll ihop styckets rader'],['before','Sidbrytning före stycke'],['startList','Ändra listans startnummer'],
    ['textTable','Omvandla text till tabell']
  ],
  'Infoga och sidlayout': [
    ['date','Infoga datum'],['time','Infoga klockslag'],['filename','Infoga dokumentnamn'],['symbols','Infoga symbol'],
    ['nbsp','Infoga fast mellanslag'],['nbhyphen','Infoga fast bindestreck'],['check','Infoga eller växla kryssruta'],
    ['rule','Infoga vågrät linje'],['header','Redigera sidhuvud'],['footer','Redigera sidfot'],['pages','Sidnummer i sidfoten']
  ],
  'Granska och navigera': [
    ['note','Lägg till styckekommentar'],['notes','Granska och redigera kommentarer'],['bookmark','Skapa eller ändra bokmärke'],
    ['bookmarks','Gå till bokmärke'],['toc','Infoga rubrikförteckning'],['refreshToc','Uppdatera rubrikförteckning'],
    ['goto','Gå till styckenummer'],['findExact','Sök med hela ord och skiftläge'],['editLink','Ändra länkadress'],
    ['unlink','Ta bort länk men behåll text'],['copyLink','Kopiera länkadress']
  ],
  'Tabeller': [
    ['rowBefore','Infoga rad ovanför'],['columnBefore','Infoga kolumn till vänster'],['copyRow','Duplicera tabellrad'],
    ['sortTable','Sortera tabell efter kolumn'],['merge','Sammanfoga med cellen till höger'],['split','Dela sammanfogad cell'],
    ['vert','Lodrät celljustering'],['clearCell','Töm cellens innehåll'],['tableText','Omvandla tabell till text'],
    ['selectRow','Markera tabellrad'],['selectTable','Markera tabell']
  ],
  'Bilder': [
    ['swapImg','Byt ut bild'],['natural','Återställ bildens ursprungliga storlek'],['copyImg','Duplicera bild'],
    ['saveImg','Spara bilden som fil'],['rotate','Rotera bild ett kvarts varv'],['flip','Spegelvänd bild'],
    ['gray','Gör bilden svartvit']
  ]
};
