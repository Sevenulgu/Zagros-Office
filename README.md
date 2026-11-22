# Zagros Office

Zagros Office är ett svenskt kontorsprogram för Windows med redigerare för textdokument, kalkylblad och presentationer. Programmet öppnar och sparar DOCX, ODT, TXT, XLSX, ODS, PPTX och ODP. Seven Ülgü är utgivare.

Kommande versioner utvecklas i [Sevenulgu/Zagros-Office](https://github.com/Sevenulgu/Zagros-Office).

## Version 19.0.2

Snabbverktyg, kommandolistor och högerklicksmenyer har mörk bakgrund och tydlig markering när du använder musen eller tangentbordet.

## Version 19.0

Varje programdel har **600 sökbara produktivitetsverktyg**. Under **Nytt i 19.0** finns 300 tillägg per del, bland annat korstabeller, kopplingsfält, levande formelkolumner och bildserier från tabellrader.

[Se hela funktionslistan och exempel](docs/Nyheter-19.0.md).

## Arbetsytan från version 18.0

Skriv, Kalkyl och Presentera har en gemensam mörk arbetsyta. Öppna dokumentöversikten i Skriv, följ markeringen i Kalkyl eller skriv talaranteckningar under bilden i Presentera. Mallarna **Budget och prognos** och **Projektöversikt** ingår.

[Läs om arbetsytan och mallarna](docs/Nyheter-18.0.md).

Skärmbilder från version 18.0: [Skriv](docs/Skriv-18.png), [Kalkyl](docs/Kalkyl-18.png) och [Presentera](docs/Presentera-18.png).

## Verktygen från version 17.0

I version 17.0 hade varje programdel 300 produktivitetsverktyg. Välj **Produktivitetsverktyg** på fliken **Granska** i textdokument, **Data** i kalkylblad eller **Start** i presentationer. Under **Nytt i 17.0** hittar du de 100 nya verktygen i varje del. Du kan söka och spara favoriter. Klicka på Zagros Office-loggan för att skapa en fil eller öppna ett nyligen använt dokument.

[Se de 300 nya verktygen](docs/Nyheter-17.0.md).

## Installation

[Ladda ner Zagros Office 19.0.2 för Windows](https://github.com/Sevenulgu/Zagros-Office/releases/download/v19.0.2/Zagros-Office-19.0.2-Windows.zip).

Stäng tidigare versioner, extrahera **Zagros-Office-19.0.2-Windows.zip** och kör **Zagros-Office-19.0.2-Installera.exe**. Programmet använder Microsoft Edge WebView2 och installeras för det aktuella Windows-kontot. Installationsfilen är osignerad.

## Bygg och testa

Kör `python build/package.py` med Python, Pillow och byggverktyg för .NET Framework 4.8. Bygget skapar installationsfilen och ZIP-paketet i mappen `out`. Kör `node tests/productivity_ui.cjs` med Playwright och Chromium för att kontrollera verktygen och redigerarnas arbetsflöden.
