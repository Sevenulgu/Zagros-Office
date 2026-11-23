# Zagros Office

Zagros Office är ett svenskt kontorsprogram för Windows med redigerare för textdokument (**Skriv**), kalkylblad (**Kalkyl**) och presentationer (**Presentera**). Programmet öppnar och sparar **DOCX, ODT, TXT, MD, XLSX, ODS, CSV, PPTX och ODP**, samt exporterar direkt till **PDF**. Seven Ülgü är utgivare.

Kommande versioner utvecklas i [Sevenulgu/Zagros-Office](https://github.com/Sevenulgu/Zagros-Office).

## Senaste förbättringar

### Design & Arbetsyta (macOS-inspirerad Pro-design)
- **Apple Graphite Dark & Sequoia Light:** Neutral mörk och ljus palett med frostat glas-toppfält, hårfina `1px`-avdelare, Safari/Pages-inspirerade dokumentflikar, grön `Autospara`-växlare och verifierad WCAG AA-kontrast i hela gränssnittet.
- **Spotlight-kommandopalett (`Ctrl+K`) & Kortkommandon (`Ctrl+/`):** Sök och kör kommandon, alla 600 produktivitetsverktyg per modul och dina lokala dokument direkt med tangentbordet.
- **Versionshistorik (Ögonblicksbilder):** Spara namngivna ögonblicksbilder direkt per dokument i Skriv, Kalkyl och Presentera och återställ med ett klick.
- **Skrivstöd, Kalkylstöd & Presentationsstöd:** Direktsynkade mätvärden (ord/tecken/lästid + ordmål i Skriv, summa/medel/antal/min/max i Kalkyl), fästa **Favoritverktyg** i sidopanelen samt snabbväxling till **Ren skrivvy**.
- **Fäst dokument & lokal ZIP-säkerhetskopiering:** Högerklicka på dokument i sidofältet för att fästa överst, byta namn, duplicera eller ta bort, och säkerhetskopiera/återställ hela biblioteket som ZIP.

### Skriv Pro (Textdokument)
- **Svävande formateringslist & `/`-kommandon:** Markera text för direktformatering (`B/I/U/S`, inline-kod, överstrykning, H1/H2, länk, kommentar) eller skriv `/` på en tom rad för att infoga rubriker, listor, **interaktiva checklistor**, **faktarutor (Info/Tips/Varning)**, **kodblock**, tabeller och **klickbar innehållsförteckning (TOC)**.
- **Ordmål, skrivmaskinsläge & Markdown:** Sätt dokumentets skrivmål med förloppsindikator, håll markören mjukt centrerad, importera/exportera `.md`, exportera direkt till **PDF** och använd flerspråkig stavningskontroll.

### Kalkyl Pro (Kalkylblad)
- **Moderna formler & namngivna områden:** Stöd för `XLOOKUP`/`XLETAUPP`, `IFERROR`/`OMFEL`, `UNIQUE`/`UNIK`, `TEXTJOIN`/`SAMMANFOGA`, `SWITCH`/`VÄXLA`, `DATEDIF`, `PRODUKTSUMMA`, `MEDIAN`, `RANG`, `&`-sammanfogning samt namngivna områden med autokomplettering och XLSX `<definedNames>`-stöd.
- **Datastaplar, färgskalor, Minidiagram (Sparklines) & Datavalidering:** Visuella datastaplar och färgskalor i celler, skarpa SVG-minidiagram (linje/stapel), interaktiva rullgardinslistor och talintervall med OOXML-export.
- **Lås fönsterrutor, bladhantering & SVG-diagram:** Freeze panes med mushjulsskrollning, full bladflikshantering (byt namn med formeluppdatering, duplicera, flytta, CSV-export, ta bort), 7 redigerbara SVG-diagramtyper och utökad filtrering.

### Presentera Pro (Presentationer)
- **Bildsorterare (Keynote Light Table) & Sidmall:** Rutnätsvy med dra-och-släpp för bildordning, global sidfot och automatiska bildnummer på alla bilder.
- **Vektorfigurer, Ordna & Utseende:** Rundad rektangel, pil, romb, stjärna, triangel och pratbubbla. Komplett **Ordna**-rutnät (justering, framåt/bakåt, lås/lås upp) och **Utseende** (opacitet, kantlinje, skugga) samt 8 handtag, rotation och smarta stödlinjer.
- **Textformatering & förbättrad föredragshållarvy:** Rik inline-formatering i textrutor med PPTX-stöd, split-vy med total- och bildtimer, `A−`/`A+` anteckningsstorlek, laserpekare (`L`) och ritpenna (`P`).

### Windows-skal (WebView2)
- **Enkelinstans med fliköppning** — nya filer öppnade från Utforskaren eller kommandoraden (även flera filer samtidigt) skickas till det aktiva fönstret som nya flikar.
- **Direkt PDF-export** (`CoreWebView2.PrintToPdfAsync`) och flerspråkig Windows-stavningskontroll.

## Skärmbilder

| Skriv | Kalkyl | Presentera |
| --- | --- | --- |
| ![Skriv](docs/Skriv.png) | ![Kalkyl](docs/Kalkyl.png) | ![Presentera](docs/Presentera.png) |

Se även versionshistoriken: [Nyheter i 21.0](docs/Nyheter-21.0.md), [Nyheter i 20.0](docs/Nyheter-20.0.md), [Nyheter i 19.0](docs/Nyheter-19.0.md), [Nyheter i 18.0](docs/Nyheter-18.0.md) och [Nyheter i 17.0](docs/Nyheter-17.0.md).

## Installation

[Ladda ner Zagros Office 21.0.0 för Windows](https://github.com/Sevenulgu/Zagros-Office/releases/download/v21.0.0/Zagros-Office-21.0.0-Windows.zip).

Stäng tidigare versioner, extrahera **Zagros-Office-21.0.0-Windows.zip** och kör **Zagros-Office-21.0.0-Installera.exe**. Programmet använder Microsoft Edge WebView2 och installeras för det aktuella Windows-kontot.

## Bygg, version och testa

- **Höj versionsnummer vid varje ändring/förbättring:** kör `python3 build/bump_version.py patch` (buggfix), `minor` (ny funktion) eller `major` (större uppgradering). Skriptet uppdaterar `app/release.js` och nedladdningslänken i `README.md`. När ändringen mergas till `main` paketerar och publicerar GitHub Actions automatiskt motsvarande Windows-release.
- **Plattformsoberoende webbpaket (Linux/macOS/Windows):** kör `python3 build/build_html.py` (kräver Python 3 och Pillow) för att bygga `build/Papyra.html`.
- **Fullt Windows-paket:** kör `python build/package.py` på Windows med Python, Pillow och byggverktyg för .NET Framework 4.8. Bygget skapar installationsfilen och ZIP-paketet i mappen `out/`.
- **Tester:** kör Playwright-testerna med `node tests/productivity_ui.cjs`, `node tests/studio_ui.cjs`, `node tests/menu_contrast.cjs`, `node tests/office19_ui.cjs` och `node tests/test_improvements.cjs` (samt Python-testerna under `tests/`).

## Licens

Publicerad under [MIT-licensen](LICENSE).
