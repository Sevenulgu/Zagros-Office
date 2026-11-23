# Zagros Office

Zagros Office är ett svenskt kontorsprogram för Windows med redigerare för textdokument (**Skriv**), kalkylblad (**Kalkyl**) och presentationer (**Presentera**). Programmet öppnar och sparar **DOCX, ODT, TXT, MD, XLSX, ODS, CSV, PPTX och ODP**, samt exporterar direkt till **PDF**. Seven Ülgü är utgivare.

Kommande versioner utvecklas i [Sevenulgu/Zagros-Office](https://github.com/Sevenulgu/Zagros-Office).

## Senaste förbättringar

### Design & Arbetsyta
- **Ljust, mörkt och systemstyrt tema** — fullt temastöd i hela gränssnittet inklusive menyflikar, dokumentflikar, dialogrutor, popup-menyer och paneler med verifierad kontrast (WCAG AA).
- **Kommandopalett (`Ctrl+K`)** — sök och kör kommandon, alla 600 produktivitetsverktyg per modul och dina lokala dokument direkt från tangentbordet.
- **Skrivstöd, Kalkylstöd & Presentationsstöd** — direktsynkad ord-/tecken-/lästidsräknare i Skriv, summa/medel/antal för cellmarkering i Kalkyl, fästa **Favoritverktyg** i sidopanelen samt snabbväxling till **Ren skrivvy**.
- **Fäst dokument & högerklicksmeny** — högerklicka på dokument i sidofältet för att fästa överst, byta namn, duplicera eller ta bort.
- **Full lokal säkerhetskopiering (ZIP)** — exportera och återställ hela det lokala dokumentbiblioteket från dokumentöversikten.

### Skriv (Textdokument)
- **Markdown-stöd** — importera/exportera `.md` och skriv snabba Markdown-genvägar direkt på sidan (`# `, `## `, `### `, `- `, `1. `, `> `).
- **Direkt PDF-export** via WebView2 (`Exportera som PDF …`), visuell sidguide och sidräknare (`Sida X av Y`), samt flerspråkig stavningskontroll baserad på styckets `lang`-attribut.

### Kalkyl (Kalkylblad)
- **Lås fönsterrutor (Freeze Panes)** med full XLSX-sparning och smidig mushjulsskrollning förbi 32×12-rutnätet.
- **Formelkomplettering** (börja skriva `=` för förslag och klicka på celler för att infoga referenser), **CSV-import/export**, **Sök & ersätt (`Ctrl+H`)**, **`Ctrl+B/I/U`** samt smart formelsortering som anpassar radreferenser.
- **Full bladflikshantering** — dubbelklicka för att byta namn (med automatisk uppdatering av bladreferenser i formler), eller högerklicka för att duplicera, flytta, exportera CSV eller ta bort.
- **Skarpa vektorbaserade SVG-diagram** i 7 typer (stapel, liggande, staplad, linje, yta, cirkel, punktdiagram) med redigering, borttagning och SVG-nedladdning.
- **Utökad filtrering** med operatorer (*lika med, innehåller, börjar med, större/mindre än, ej tom*) och snabba värdeval.

### Presentera (Presentationer)
- **Textformatering på fliken Start** samt **rik inline-formatering** (fet, kursiv, understruken, textfärg, punktlistor) med full PPTX-export och återinläsning.
- **8 storlekshandtag, rotationshandtag och smarta stödlinjer (snap guides)** vid förflyttning, objektmeny (högerklick), **`Ctrl+C/V/D`**, dra-och-släpp av bildminiatyrer, **Sök & ersätt (`Ctrl+H`)** och stöd för WebP, GIF, SVG samt bildinklistring från urklipp.
- **Föredragshållarvy** med aktuell bild, förhandsvisning av nästa bild, talaranteckningar, timer samt **laserpekare (`L`)** och **ritpenna (`P`)** direkt i bildspelet.

### Windows-skal (WebView2)
- **Enkelinstans med fliköppning** — nya filer öppnade från Utforskaren eller kommandoraden (även flera filer samtidigt) skickas till det aktiva fönstret som nya flikar.
- **Direkt PDF-export** (`CoreWebView2.PrintToPdfAsync`) och flerspråkig Windows-stavningskontroll.

## Skärmbilder

| Skriv | Kalkyl | Presentera |
| --- | --- | --- |
| ![Skriv](docs/Skriv.png) | ![Kalkyl](docs/Kalkyl.png) | ![Presentera](docs/Presentera.png) |

Se även versionshistoriken: [Nyheter i 20.0](docs/Nyheter-20.0.md), [Nyheter i 19.0](docs/Nyheter-19.0.md), [Nyheter i 18.0](docs/Nyheter-18.0.md) och [Nyheter i 17.0](docs/Nyheter-17.0.md).

## Installation

[Ladda ner Zagros Office 20.0.0 för Windows](https://github.com/Sevenulgu/Zagros-Office/releases/download/v20.0.0/Zagros-Office-20.0.0-Windows.zip).

Stäng tidigare versioner, extrahera **Zagros-Office-20.0.0-Windows.zip** och kör **Zagros-Office-20.0.0-Installera.exe**. Programmet använder Microsoft Edge WebView2 och installeras för det aktuella Windows-kontot.

## Bygg, version och testa

- **Höj versionsnummer vid varje ändring/förbättring:** kör `python3 build/bump_version.py patch` (buggfix), `minor` (ny funktion) eller `major` (större uppgradering). Skriptet uppdaterar `app/release.js` och nedladdningslänken i `README.md`. När ändringen mergas till `main` paketerar och publicerar GitHub Actions automatiskt motsvarande Windows-release.
- **Plattformsoberoende webbpaket (Linux/macOS/Windows):** kör `python3 build/build_html.py` (kräver Python 3 och Pillow) för att bygga `build/Papyra.html`.
- **Fullt Windows-paket:** kör `python build/package.py` på Windows med Python, Pillow och byggverktyg för .NET Framework 4.8. Bygget skapar installationsfilen och ZIP-paketet i mappen `out/`.
- **Tester:** kör Playwright-testerna med `node tests/productivity_ui.cjs`, `node tests/studio_ui.cjs`, `node tests/menu_contrast.cjs`, `node tests/office19_ui.cjs` och `node tests/test_improvements.cjs` (samt Python-testerna under `tests/`).

## Licens

Publicerad under [MIT-licensen](LICENSE).
