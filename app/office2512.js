'use strict';
// Zagros Office 25.12 – Microsoft Office Backstage, Ribbon workflows, Word/Excel/PowerPoint pro tools.
window.Zagros2512 = (() => {
  const { action, div, toggle, windowBox, select } = Zagros256.ui;
  const tr = (sv, da) => (window.ZagrosDanish ? da : sv);
  const mode = () => document.body.dataset.office || 'word';
  const locale = () => (window.ZagrosDanish ? 'da-DK' : 'sv-SE');

  // Register additional crisp Office glyphs
  Object.assign(glyphs, {
    backstage2512: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['path', { d: 'M9 3v18M5.5 8h1M5.5 12h1M5.5 16h1M12.5 9h5M12.5 13h5' }]],
    smartart2512: [['rect', { x: 2.5, y: 5, width: 5, height: 14, rx: 1.2 }], ['rect', { x: 9.5, y: 5, width: 5, height: 14, rx: 1.2 }], ['rect', { x: 16.5, y: 5, width: 5, height: 14, rx: 1.2 }], ['path', { d: 'M7.5 12h2M14.5 12h2' }]],
    animate2512: [['path', { d: 'm12 3 2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2Z' }], ['path', { d: 'M5 19h5M16 19h3' }]],
    trace2512: [['circle', { cx: 5, cy: 6, r: 2 }], ['circle', { cx: 5, cy: 18, r: 2 }], ['circle', { cx: 19, cy: 12, r: 2.2 }], ['path', { d: 'M7 7l10 4.2M7 17l10-4.2' }]],
    goalseek2512: [['circle', { cx: 12, cy: 12, r: 8 }], ['circle', { cx: 12, cy: 12, r: 4 }], ['path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3' }]],
    webView2512: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M3.5 9h17M3.5 15h17M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18' }]],
    pageBreaks2512: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['path', { d: 'M3 12h4m3 0h4m3 0h4M12 3v4m0 3v4m0 3v4' }]],
    dropcap2512: [['path', { d: 'M4 17V7h4a3 3 0 0 1 0 6H4M14 8h6M14 12h6M4 20h16' }]],
    signature2512: [['path', { d: 'M3 19h18M5 15c2-4 4-6 5-3s2 3 4-2c1-2 2 1 4 3' }]],
    subtotal2512: [['path', { d: 'M4 6h16M4 11h12M4 16h16M16 11l3 3-3 3' }]],
    rehearse2512: [['circle', { cx: 12, cy: 13, r: 7 }], ['path', { d: 'M9 3h6M12 3v3M12 13l3-2.5' }]],
    'arrow-right': [['path', { d: 'M5 12h14m-6-6 6 6-6 6' }]]
  });

  const names = {
    backstage: tr('Arkiv-vy', 'Filer-visning'),
    reviewPane: tr('Granskningspanel', 'Gennemgangsrude'),
    goTo: tr('Gå till', 'Gå til'),
    dropCap: tr('Anfang', 'Initial'),
    dateTime: tr('Datum & tid', 'Dato og klokkeslæt'),
    signature: tr('Signaturrad', 'Signaturlinje'),
    goalSeek: tr('Målsökning', 'Målsøgning'),
    multiSort: tr('Anpassad sortering', 'Brugerdefineret sortering'),
    subtotals: tr('Delsummor', 'Subtotaler'),
    tracePrec: tr('Spåra överordnade', 'Spor overordnede'),
    traceDep: tr('Spåra underordnade', 'Spor underordnede'),
    showFormulas: tr('Visa formler', 'Vis formler'),
    smartArt: tr('SmartArt-grafik', 'SmartArt-grafik'),
    animations: tr('Animationer', 'Animationer'),
    slideComments: tr('Bildkommentarer', 'Slidekommentarer'),
    rehearse: tr('Repetera tider', 'Afprøv tidsindstillinger'),
    slidePainter: tr('Formatpensel', 'Formatpensel')
  };

  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* =========================================================================
     1. MICROSOFT OFFICE BACKSTAGE VIEW (ARKIV-VY)
     ========================================================================= */
  function docStatistics() {
    const kind = mode();
    if (kind === 'word') {
      const text = (ed.innerText || '').trim();
      const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
      const chars = text.length;
      const paras = ed.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote').length;
      const headings = ed.querySelectorAll('h1,h2,h3,h4,h5,h6').length;
      const tables = ed.querySelectorAll('table').length;
      const images = ed.querySelectorAll('img').length;
      const revs = ed.querySelectorAll('ins[data-revision],del[data-revision]').length;
      return [
        [tr('Ord', 'Ord'), words.toLocaleString(locale())],
        [tr('Tecken', 'Tegn'), chars.toLocaleString(locale())],
        [tr('Stycken', 'Afsnit'), String(paras)],
        [tr('Rubriker', 'Overskrifter'), String(headings)],
        [tr('Tabeller / Bilder', 'Tabeller / Billeder'), tables + ' / ' + images],
        [tr('Spårade ändringar', 'Registrerede ændringer'), String(revs)]
      ];
    }
    if (kind === 'xlsx') {
      const book = doc?.layout?.suite;
      const sheets = book?.sheets || [];
      let filled = 0, formulas = 0, charts = 0, tables = 0;
      for (const s of sheets) {
        charts += (s.charts || []).length;
        tables += (s.tables || []).length;
        for (const c of Object.values(s.cells || {})) {
          if (c?.formula) { formulas++; filled++; }
          else if (c?.value != null && c.value !== '') filled++;
        }
      }
      const named = Object.keys(book?.namedRanges || {}).length;
      return [
        [tr('Antal blad', 'Antal ark'), String(sheets.length)],
        [tr('Ifyllda celler', 'Udfyldte celler'), filled.toLocaleString(locale())],
        [tr('Formler', 'Formler'), formulas.toLocaleString(locale())],
        [tr('Diagram / Tabeller', 'Diagrammer / Tabeller'), charts + ' / ' + tables],
        [tr('Namngivna områden', 'Navngivne områder'), String(named)]
      ];
    }
    const deck = doc?.layout?.suite;
    const slides = deck?.slides || [];
    const hidden = slides.filter(s => s.hidden).length;
    const objects = slides.reduce((sum, s) => sum + (s.objects || []).length, 0);
    const notesWords = slides.reduce((sum, s) => sum + ((s.notes || '').trim() ? s.notes.trim().split(/\s+/).length : 0), 0);
    const anims = slides.reduce((sum, s) => sum + (s.objects || []).filter(o => o.anim2512?.effect && o.anim2512.effect !== 'none').length, 0);
    const comments = slides.reduce((sum, s) => sum + (s.comments2512 || []).length, 0);
    return [
      [tr('Presentationsbilder', 'Slides'), String(slides.length) + (hidden ? ' (' + hidden + ' ' + tr('dolda', 'skjulte') + ')' : '')],
      [tr('Objekt totalt', 'Objekter i alt'), String(objects)],
      [tr('Animationer', 'Animationer'), String(anims)],
      [tr('Ord i anteckningar', 'Ord i noter'), notesWords.toLocaleString(locale())],
      [tr('Bildkommentarer', 'Slidekommentarer'), String(comments)]
    ];
  }

  function backstage(initialTab = 'info') {
    const existing = $('backstage2512');
    if (existing) existing.remove();
    const kind = mode();
    const appTitle = kind === 'word' ? 'Zagros Office · Skriv' : kind === 'xlsx' ? 'Zagros Office · Kalkyl' : 'Zagros Office · Presentera';
    const dlg = node('dialog', undefined, 'backstage2512');
    dlg.id = 'backstage2512';
    dlg.dataset.office = kind;
    dlg.setAttribute('aria-label', tr('Arkiv-vy i Zagros Office', 'Filer-visning i Zagros Office'));

    const shell = div('bs-shell');
    const nav = node('nav', undefined, 'bs-nav');
    nav.setAttribute('aria-label', tr('Arkivmeny', 'Filmenu'));
    const content = div('bs-content');

    const backBtn = button('', () => dlg.close(), 'bs-back', 'chevron-left');
    backBtn.title = tr('Tillbaka till dokumentet (Esc)', 'Tilbage til dokumentet (Esc)');
    backBtn.setAttribute('aria-label', backBtn.title);
    backBtn.append(node('span', tr('Tillbaka', 'Tilbage')));
    nav.append(backBtn, node('div', appTitle, 'bs-brand'));

    let currentTab = initialTab;
    const navItems = [
      ['start', tr('Start', 'Start'), 'panels-top-left'],
      ['new', tr('Nytt', 'Ny'), 'plus'],
      ['info', tr('Info', 'Oplysninger'), 'info'],
      ['save', tr('Spara & kopiera', 'Gem og kopier'), 'save'],
      ['export', tr('Exportera', 'Eksporter'), 'download'],
      ['print', tr('Skriv ut', 'Udskriv'), 'printer']
    ];
    const navButtons = new Map();

    function closeAnd(fn) {
      return protect(() => { dlg.close(); return fn(); });
    }

    function card(title, desc, glyph, fn, primary = false) {
      const b = button('', closeAnd(fn), 'bs-card' + (primary ? ' primary' : ''), glyph);
      b.type = 'button';
      const copy = div('bs-card-copy');
      copy.append(node('strong', title), node('small', desc));
      b.replaceChildren(icon(glyph), copy);
      return b;
    }

    function renderPane() {
      for (const [id, btn] of navButtons) {
        btn.classList.toggle('active', id === currentTab);
        btn.setAttribute('aria-current', id === currentTab ? 'page' : 'false');
      }
      content.replaceChildren();
      if (currentTab === 'start') {
        content.append(node('h2', tr('Start', 'Start')));
        const quickRow = div('bs-grid');
        quickRow.append(
          card(tr('Nytt tomt dokument', 'Nyt tomt dokument'), tr('Skapa ett nytt textdokument i Skriv', 'Opret et nyt tekstdokument i Skriv'), 'file-text', () => $('new').click()),
          card(tr('Ny arbetsbok', 'Ny projektmappe'), tr('Skapa ett nytt kalkylblad i Kalkyl', 'Opret et nyt regneark i Kalkyl'), 'table-2', () => $('new-xlsx')?.click()),
          card(tr('Ny presentation', 'Ny præsentation'), tr('Skapa ett nytt bildspel i Presentera', 'Opret en ny præsentation i Presentera'), 'panels-top-left', () => $('new-pptx')?.click()),
          card(tr('Öppna fil från datorn', 'Åbn fil fra computeren'), tr('DOCX, XLSX, PPTX, ODT, ODS, ODP, CSV, MD', 'DOCX, XLSX, PPTX, ODT, ODS, ODP, CSV, MD'), 'folder-open', () => $('open').click())
        );
        content.append(quickRow, node('h3', tr('Senaste dokument på den här datorn', 'Seneste dokumenter på denne computer')));
        const recent = div('bs-recent');
        const docs = [...library].sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 10);
        for (const d of docs) {
          const fk = fileKind(d);
          const row = button('', closeAnd(() => choose(d.id)), 'bs-recent-row');
          row.type = 'button';
          const info = div('bs-recent-info');
          const when = d.updated ? new Date(d.updated).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '';
          info.append(node('strong', d.name || tr('Namnlöst dokument', 'Unavngivet dokument')), node('small', (fk === 'xlsx' ? 'Kalkyl' : fk === 'pptx' ? 'Presentera' : 'Skriv') + (when ? ' · ' + when : '')));
          row.append(Zagros253.emblem(fk), info);
          if (doc?.id === d.id) row.append(node('span', tr('Öppet nu', 'Åben nu'), 'bs-pill'));
          recent.append(row);
        }
        content.append(recent);
      } else if (currentTab === 'new') {
        content.append(node('h2', tr('Nytt från mall', 'Ny fra skabelon')));
        const grid = div('bs-grid');
        grid.append(
          card(tr('Öppna mallgalleriet (36 mallar)', 'Åbn skabelongalleriet (36 skabeloner)'), tr('Tvåspråkiga mallar med färgteman och förhandsvisning', 'Tosprogede skabeloner med farvetemaer og forhåndsvisning'), 'layout-template', () => $('suiteHome').click(), true),
          card(tr('Tomt dokument (Skriv)', 'Tomt dokument (Skriv)'), tr('Standard A4 med formatmallar och sidhuvud', 'Standard A4 med typografier og sidehoved'), 'file-text', () => $('new').click()),
          card(tr('Tom arbetsbok (Kalkyl)', 'Tom projektmappe (Kalkyl)'), tr('Kalkylblad med Excel-formler och diagram', 'Regneark med Excel-formler og diagrammer'), 'table-2', () => PapyraSuite.create('xlsx')),
          card(tr('Tom presentation (Presentera)', 'Tom præsentation (Presentera)'), tr('16:9 widescreen-bildspel med teman', '16:9 widescreen-præsentation med temaer'), 'panels-top-left', () => PapyraSuite.create('pptx'))
        );
        content.append(grid);
      } else if (currentTab === 'info') {
        content.append(node('h2', tr('Information om dokumentet', 'Oplysninger om dokumentet')));
        const split = div('bs-info-split');
        const left = div('bs-info-actions');
        const right = div('bs-info-props');

        left.append(
          card(tr('Versionshistorik', 'Versionshistorik'), tr('Visa och återställ sparade ögonblicksbilder', 'Vis og gendan gemte øjebliksbilleder'), 'history', () => ZagrosEnhancements.openSnapshots()),
          kind === 'word'
            ? card(doc?.layout?.trackText ? tr('Stäng av ändringsspårning', 'Slå registrering af ændringer fra') : tr('Aktivera ändringsspårning', 'Aktivér registrering af ændringer'), tr('Spåra inskriven och borttagen text i dokumentet', 'Registrer indsat og slettet tekst i dokumentet'), 'pen-line', () => Edit.execute('trackText'))
            : kind === 'xlsx'
              ? card(tr('Kontrollera formler & fel', 'Kontrollér formler og fejl'), tr('Skanna kalkylbladet efter formelfel', 'Scan regnearket for formelfejl'), 'check', () => SheetCommands.create(OfficeStudio.sheetApi()).checks())
              : card(tr('Kontrollera presentationen', 'Kontrollér præsentationen'), tr('Granska taltid, anteckningar och bildobjekt', 'Gennemgå taletid, noter og objekter'), 'check-square', () => SlideUI.reviewDeck()),
          card(tr('Sök och ersätt', 'Søg og erstat'), tr('Hitta text eller värden i hela dokumentet', 'Find tekst eller værdier i hele dokumentet'), 'search', () => {
            if (kind === 'word') $('search').click();
            else if (kind === 'xlsx') OfficeStudio.sheetApi()?.find();
            else SlideUI.find();
          }),
          card(tr('Anpassa arbetsytan', 'Tilpas arbejdsområdet'), tr('Tema, ikoner, profil och utseende', 'Tema, ikoner, profil og udseende'), 'palette', () => ZagrosPro.settings())
        );

        const props = doc?.layout?.properties || {};
        const form = node('form', undefined, 'bs-props-form');
        const titleIn = node('input'); titleIn.value = $('title').value || ''; titleIn.maxLength = 130;
        const authorIn = node('input'); authorIn.value = props.author || getItem('author') || ''; authorIn.maxLength = 80;
        const subjIn = node('input'); subjIn.value = props.subject || ''; subjIn.maxLength = 140;
        const keysIn = node('input'); keysIn.value = props.keywords || ''; keysIn.maxLength = 180;
        const makeField = (lbl, el) => {
          const l = node('label', undefined, 'bs-field');
          l.append(node('span', lbl), el);
          return l;
        };
        const savePropsBtn = button(tr('Spara egenskaper', 'Gem egenskaber'), null, 'primary', 'check');
        savePropsBtn.type = 'submit';
        form.append(
          node('h3', tr('Egenskaper', 'Egenskaber')),
          makeField(tr('Titel', 'Titel'), titleIn),
          makeField(tr('Författare', 'Forfatter'), authorIn),
          makeField(tr('Ämne', 'Emne'), subjIn),
          makeField(tr('Nyckelord', 'Nøgleord'), keysIn),
          savePropsBtn
        );
        form.onsubmit = protect(e => {
          e.preventDefault();
          const t = titleIn.value.trim();
          if (t && t !== $('title').value) {
            $('title').value = t;
            $('title').dispatchEvent(new Event('input', { bubbles: true }));
          }
          if (authorIn.value.trim()) setItem('author', authorIn.value.trim());
          doc.layout.properties = {
            ...(doc.layout.properties || {}),
            author: authorIn.value.trim(),
            subject: subjIn.value.trim(),
            keywords: keysIn.value.trim()
          };
          dirty = true;
          saveDraft();
          notify(tr('Dokumentegenskaper sparade.', 'Dokumentegenskaber gemt.'));
        });

        const statBox = div('bs-stats');
        statBox.append(node('h3', tr('Statistik', 'Statistik')));
        const dl = node('dl');
        for (const [k, v] of docStatistics()) {
          dl.append(node('dt', k), node('dd', v));
        }
        statBox.append(dl);
        right.append(statBox, form);
        split.append(left, right);
        content.append(split);
      } else if (currentTab === 'save') {
        content.append(node('h2', tr('Spara och säkerhetskopiera', 'Gem og sikkerhedskopiér')));
        const grid = div('bs-grid');
        grid.append(
          card(tr('Spara', 'Gem'), tr('Spara aktuellt dokument på datorn (Ctrl+S)', 'Gem aktuelt dokument på computeren (Ctrl+S)'), 'save', () => saveFile(false), true),
          card(tr('Spara som …', 'Gem som …'), tr('Spara en ny filkopia på valfri plats', 'Gem en ny kopi et valgfrit sted'), 'download', () => saveFile(true)),
          card(tr('Skapa ögonblicksbild', 'Opret øjebliksbillede'), tr('Spara en namngiven punkt i versionshistoriken', 'Gem et navngivet punkt i versionshistorikken'), 'history', () => ZagrosEnhancements.openSnapshots()),
          card(tr('Säkerhetskopiera bibliotek (ZIP)', 'Sikkerhedskopiér bibliotek (ZIP)'), tr('Exportera alla dina lokala dokument som ZIP', 'Eksporter alle dine lokale dokumenter som ZIP'), 'hard-drive', () => ZagrosEnhancements.exportLibraryZip?.() || Work24.open())
        );
        content.append(grid);
      } else if (currentTab === 'export') {
        content.append(node('h2', tr('Exportera', 'Eksporter')));
        const grid = div('bs-grid');
        grid.append(
          card(tr('Skapa PDF-dokument', 'Opret PDF-dokument'), tr('Bevarar layout, typsnitt och sidbrytningar', 'Bevarer layout, skrifttyper og sideskift'), 'file-type', () => PapyraFiles.exportPdf(), true)
        );
        if (kind === 'word') {
          grid.append(
            card(tr('Microsoft Word (.docx)', 'Microsoft Word (.docx)'), tr('Spara som standard Word-dokument', 'Gem som standard Word-dokument'), 'file-text', () => saveFile(true)),
            card(tr('OpenDocument Text (.odt)', 'OpenDocument-tekst (.odt)'), tr('Öppet standardformat för ordbehandling', 'Åbent standardformat til tekstbehandling'), 'download', () => OpenDocument.copy()),
            card(tr('Markdown (.md)', 'Markdown (.md)'), tr('Ren text med rubriker och listor', 'Ren tekst med overskrifter og lister'), 'code', () => Edit.execute('mdExport'))
          );
        } else if (kind === 'xlsx') {
          grid.append(
            card(tr('Microsoft Excel (.xlsx)', 'Microsoft Excel (.xlsx)'), tr('Spara med formler, tabeller och diagram', 'Gem med formler, tabeller og diagrammer'), 'table-2', () => saveFile(true)),
            card(tr('OpenDocument Kalkyl (.ods)', 'OpenDocument-regneark (.ods)'), tr('Öppet standardformat för kalkylblad', 'Åbent standardformat til regneark'), 'download', () => OpenDocument.copy()),
            card(tr('Kommaseparerad fil (.csv)', 'Kommasepareret fil (.csv)'), tr('Exportera aktuellt blad som CSV', 'Eksporter aktuelt ark som CSV'), 'file-type', () => SheetCommands.create(OfficeStudio.sheetApi()).exportCsv())
          );
        } else {
          grid.append(
            card(tr('Microsoft PowerPoint (.pptx)', 'Microsoft PowerPoint (.pptx)'), tr('Spara med bilder, former, tabeller och anteckningar', 'Gem med slides, figurer, tabeller og noter'), 'panels-top-left', () => saveFile(true)),
            card(tr('OpenDocument Presentation (.odp)', 'OpenDocument-præsentation (.odp)'), tr('Öppet standardformat för presentationer', 'Åbent standardformat til præsentationer'), 'download', () => OpenDocument.copy()),
            card(tr('Åhörarkopior för utskrift', 'Uddelingskopier til udskrivning'), tr('Skriv ut 2, 3, 4 eller 6 bilder per A4-sida', 'Udskriv 2, 3, 4 eller 6 slides pr. A4-side'), 'printer', () => Zagros254.handouts())
          );
        }
        content.append(grid);
      } else if (currentTab === 'print') {
        content.append(node('h2', tr('Skriv ut', 'Udskriv')));
        const grid = div('bs-grid');
        grid.append(
          card(tr('Skriv ut direkt (Ctrl+P)', 'Udskriv direkte (Ctrl+P)'), tr('Öppna utskriftsdialogen för skrivare eller PDF', 'Åbn udskriftsdialogen til printer eller PDF'), 'printer', () => kind === 'word' ? $('printDocument').click() : window.print(), true),
          card(tr('Exportera som PDF …', 'Eksporter som PDF …'), tr('Spara en utskriftsklar PDF-fil', 'Gem en udskriftsklar PDF-fil'), 'file-type', () => PapyraFiles.exportPdf())
        );
        if (kind === 'pptx') {
          grid.append(card(tr('Åhörarkopior (2–6 bilder/sida)', 'Uddelingskopier (2–6 slides/side)'), tr('Anpassa utskriftslayout med anteckningsrader', 'Tilpas udskriftslayout med notelinjer'), 'layout-grid', () => Zagros254.handouts()));
        }
        content.append(grid);
      }
    }

    for (const [id, label, glyph] of navItems) {
      const b = button(label, () => { currentTab = id; renderPane(); }, 'bs-nav-item', glyph);
      b.type = 'button';
      navButtons.set(id, b);
      nav.append(b);
    }

    shell.append(nav, content);
    dlg.append(shell);
    document.body.append(dlg);
    dlg.onclose = () => dlg.remove();
    dlg.showModal();
    renderPane();
    backBtn.focus();
  }

  /* =========================================================================
     2. MICROSOFT OFFICE STATUS BAR VIEW SWITCHERS
     ========================================================================= */
  let wordView = 'print'; // 'print' | 'web'
  let sheetView = 'normal'; // 'normal' | 'page' | 'breaks'

  function setWordView(next) {
    wordView = next === 'web' ? 'web' : 'print';
    document.body.classList.toggle('word-view-web', wordView === 'web');
    syncStatusViews();
    notify(wordView === 'web' ? tr('Webblayout aktiverad.', 'Weblayout aktiveret.') : tr('Utskriftslayout aktiverad.', 'Udskriftslayout aktiveret.'));
  }

  function setSheetView(next) {
    sheetView = ['page', 'breaks'].includes(next) ? next : 'normal';
    document.body.classList.toggle('sheet-view-page', sheetView === 'page');
    document.body.classList.toggle('sheet-view-breaks', sheetView === 'breaks');
    syncStatusViews();
    const msgs = {
      normal: tr('Normal bladvy aktiverad.', 'Normal arkvisning aktiveret.'),
      page: tr('Sidlayout aktiverad.', 'Sidelayout aktiveret.'),
      breaks: tr('Sidbrytningsvy aktiverad (A4-gränser markerade).', 'Sideskiftsvisning aktiveret (A4-grænser markeret).')
    };
    notify(msgs[sheetView]);
  }

  function viewBtn(title, glyph, fn, active = false) {
    const b = button('', protect(fn), 'office-view-btn', glyph);
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.setAttribute('aria-pressed', String(!!active));
    return b;
  }

  function syncStatusViews() {
    const kind = mode();
    if (kind === 'word') {
      const right = document.querySelector('.statusbar .status-right');
      if (right) {
        let group = right.querySelector('.office-status-views');
        if (!group) {
          group = div('office-status-views');
          group.setAttribute('role', 'group');
          group.setAttribute('aria-label', tr('Dokumentvyer', 'Dokumentvisninger'));
          right.prepend(group);
        }
        group.replaceChildren(
          viewBtn(tr('Läsläge', 'Læsetilstand'), 'book-open', () => Zagros252.reader(), false),
          viewBtn(tr('Utskriftslayout', 'Udskriftslayout'), 'file-text', () => setWordView('print'), wordView === 'print'),
          viewBtn(tr('Webblayout', 'Weblayout'), 'webView2512', () => setWordView('web'), wordView === 'web')
        );
      }
      const bar = document.querySelector('.statusbar');
      if (bar && !bar.querySelector('.office-lang-status')) {
        const langBtn = button(window.ZagrosDanish ? 'Dansk' : 'Svenska', protect(() => Zagros259.language()), 'office-lang-status');
        langBtn.type = 'button';
        langBtn.title = tr('Byt programspråk (Svenska / Dansk)', 'Skift programsprog (Svensk / Dansk)');
        const wordsEl = $('words');
        if (wordsEl) {
          wordsEl.style.cursor = 'pointer';
          wordsEl.title = tr('Visa ord- och teckenstatistik', 'Vis ord- og tegnstatistik');
          wordsEl.onclick = () => $('stats')?.click();
          wordsEl.after(node('span', '·', 'statusdot'), langBtn);
        }
      }
    } else {
      const footer = document.querySelector('#suiteWorkspace .desktop-status');
      const tools = footer?.querySelector('.suite-view-tools');
      if (!footer || !tools) return;
      let group = footer.querySelector(':scope > .office-status-views');
      if (!group) {
        group = div('office-status-views');
        group.setAttribute('role', 'group');
        tools.before(group);
      }
      if (kind === 'xlsx') {
        group.setAttribute('aria-label', tr('Bladvyer', 'Arkvisninger'));
        group.replaceChildren(
          viewBtn(tr('Normal vy', 'Normal visning'), 'table-2', () => setSheetView('normal'), sheetView === 'normal'),
          viewBtn(tr('Sidlayout', 'Sidelayout'), 'file-text', () => setSheetView('page'), sheetView === 'page'),
          viewBtn(tr('Sidbrytningsvy', 'Sideskiftsvisning'), 'pageBreaks2512', () => setSheetView('breaks'), sheetView === 'breaks')
        );
      } else if (kind === 'pptx') {
        const inSorter = !!document.querySelector('#slideLightTable');
        group.setAttribute('aria-label', tr('Presentationsvyer', 'Præsentationsvisninger'));
        group.replaceChildren(
          viewBtn(tr('Normalvy', 'Normal visning'), 'panels-top-left', () => SlideUI.toggleLightTable(false), !inSorter),
          viewBtn(tr('Bildsorterare', 'Slidesortering'), 'layout-grid', () => SlideUI.toggleLightTable(true), inSorter),
          viewBtn(tr('Läsvy / Bildöversikt', 'Læsevisning / Slideoversigt'), 'book-open', () => SlideUI.presentFrom(0, { overview: true }), false),
          viewBtn(tr('Starta bildspel', 'Start slideshow'), 'slide-play', () => SlideUI.present(), false)
        );
      }
    }
  }

  /* =========================================================================
     3. SKRIV (WORD) – PRO FEATURES
        - Reviewing Pane (Track Changes + Comments)
        - Go To (Ctrl+G)
        - Drop Cap (Anfang)
        - Date & Time + Signature Line
     ========================================================================= */
  const revSelector = 'ins[data-revision],del[data-revision]';

  function resolveRevision(el, accept) {
    if (!el || !ed.contains(el)) return;
    if ((el.tagName === 'INS') === accept) el.replaceWith(...el.childNodes);
    else el.remove();
    changed();
  }

  function stepRevision(dir) {
    const list = [...ed.querySelectorAll(revSelector)];
    if (!list.length) return notify(tr('Inga spårade ändringar i dokumentet.', 'Ingen registrerede ændringer i dokumentet.'));
    const curNode = getSelection()?.focusNode;
    const curEl = curNode ? (curNode.nodeType === 1 ? curNode : curNode.parentElement)?.closest(revSelector) : null;
    const idx = curEl ? list.indexOf(curEl) : -1;
    const next = list[(idx + dir + list.length) % list.length];
    const r = document.createRange();
    r.selectNodeContents(next);
    Edit.setRange(r, true);
    next.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function reviewPane() {
    const { top, status, main, ok } = windowBox(
      names.reviewPane,
      'review2512',
      tr('Acceptera alla ändringar', 'Acceptér alle ændringer'),
      () => {
        const list = [...ed.querySelectorAll(revSelector)];
        for (const el of list) resolveRevision(el, true);
        dialog.close();
        notify(tr('Alla spårade ändringar accepterades.', 'Alle registrerede ændringer blev accepteret.'));
      }
    );

    const trackBtn = toggle(tr('Spåra ändringar', 'Registrer ændringer'), !!doc.layout.trackText, on => {
      if (!!doc.layout.trackText !== on) Edit.execute('trackText');
      draw();
    });
    const viewSel = select(tr('Visningsläge', 'Visningstilstand'), [
      ['markup', tr('Alla markeringar', 'Alle markeringer')],
      ['final', tr('Slutversion (utan markering)', 'Slutversion (uden markering)')],
      ['original', tr('Original', 'Original')]
    ]);
    viewSel.value = ed.dataset.revView || 'markup';
    viewSel.onchange = () => {
      ed.dataset.revView = viewSel.value;
      setItem('revView', viewSel.value);
    };
    const rejectAllBtn = action(tr('Avvisa alla', 'Afvis alle'), () => {
      const list = [...ed.querySelectorAll(revSelector)];
      for (const el of list) resolveRevision(el, false);
      draw();
      notify(tr('Alla spårade ändringar avvisades.', 'Alle registrerede ændringer blev afvist.'));
    }, 'x');
    top.append(trackBtn, viewSel, rejectAllBtn);

    function draw() {
      main.replaceChildren();
      const revs = [...ed.querySelectorAll(revSelector)];
      const noteHosts = [...ed.querySelectorAll('[data-comments]')];
      let noteCount = 0;

      if (revs.length) {
        main.append(node('h3', tr('Spårade ändringar', 'Registrerede ændringer') + ' (' + revs.length + ')'));
        for (const el of revs) {
          const isIns = el.tagName === 'INS';
          const row = div('rev-item2512');
          const badge = node('span', isIns ? tr('Infogat', 'Indsat') : tr('Borttaget', 'Slettet'), 'rev-badge ' + (isIns ? 'ins' : 'del'));
          const copy = div('rev-copy');
          copy.append(node('strong', el.textContent.trim().slice(0, 110) || '—'), node('small', el.dataset.author || tr('Redaktör', 'Redaktør')));
          const acts = div('rev-acts');
          acts.append(
            action(tr('Gå till', 'Gå til'), () => { dialog.close(); Edit.goto(el); }, 'search'),
            action(tr('Acceptera', 'Acceptér'), () => { resolveRevision(el, true); draw(); }, 'check'),
            action(tr('Avvisa', 'Afvis'), () => { resolveRevision(el, false); draw(); }, 'x')
          );
          row.append(badge, copy, acts);
          main.append(row);
        }
      }

      const commentRows = [];
      for (const host of noteHosts) {
        let notes = [];
        try { notes = JSON.parse(host.dataset.comments || '[]'); } catch {}
        notes.forEach((n, idx) => commentRows.push({ host, n, idx }));
      }
      noteCount = commentRows.length;
      if (commentRows.length) {
        main.append(node('h3', tr('Kommentarer', 'Kommentarer') + ' (' + commentRows.length + ')'));
        for (const { host, n, idx } of commentRows) {
          const row = div('rev-item2512');
          const badge = node('span', n.resolved ? tr('Löst', 'Løst') : tr('Öppen', 'Åben'), 'rev-badge ' + (n.resolved ? 'done' : 'note'));
          const copy = div('rev-copy');
          copy.append(node('strong', (n.text || '').slice(0, 120)), node('small', (n.author || tr('Redaktör', 'Redaktør')) + ' · ' + host.textContent.trim().slice(0, 45)));
          const acts = div('rev-acts');
          acts.append(
            action(tr('Gå till', 'Gå til'), () => { dialog.close(); Edit.goto(host); }, 'search'),
            action(n.resolved ? tr('Öppna igen', 'Genåbn') : tr('Markera löst', 'Markér som løst'), () => {
              const arr = JSON.parse(host.dataset.comments || '[]');
              if (arr[idx]) { arr[idx].resolved = !arr[idx].resolved; host.dataset.comments = JSON.stringify(arr); changed(); draw(); }
            }, 'check')
          );
          row.append(badge, copy, acts);
          main.append(row);
        }
      }

      if (!revs.length && !commentRows.length) {
        main.append(node('p', tr('Inga spårade ändringar eller kommentarer ännu. Aktivera ”Spåra ändringar” ovan och börja skriva för att granska textändringar.', 'Ingen registrerede ændringer eller kommentarer endnu. Aktivér ”Registrer ændringer” ovenfor, og begynd at skrive for at gennemgå ændringer.'), 'hint256'));
      }
      ok.disabled = !revs.length;
      rejectAllBtn.disabled = !revs.length;
      status.textContent = revs.length + ' ' + tr('ändringar', 'ændringer') + ' · ' + noteCount + ' ' + tr('kommentarer', 'kommentarer');
    }
    draw();
  }

  function goTo() {
    if (mode() === 'xlsx') {
      const addr = $('cellAddress');
      if (addr) { addr.focus(); addr.select(); }
      return;
    }
    if (mode() === 'pptx') {
      SlideUI.presentFrom(0, { overview: true });
      return;
    }
    const { top, status, main, ok } = windowBox(names.goTo, 'goto2512', tr('Gå till vald', 'Gå til valgte'), jump);
    const kindSel = select(tr('Gå till vad', 'Gå til hvad'), [
      ['heading', tr('Rubrik', 'Overskrift')],
      ['table', tr('Tabell', 'Tabel')],
      ['image', tr('Bild', 'Billede')],
      ['bookmark', tr('Bokmärke', 'Bogmærke')],
      ['comment', tr('Kommentar', 'Kommentar')],
      ['revision', tr('Spårad ändring', 'Registreret ændring')],
      ['footnote', tr('Fotnot', 'Fodnote')]
    ]);
    const numIn = node('input');
    numIn.type = 'number';
    numIn.min = '1';
    numIn.placeholder = tr('Nummer (t.ex. 2)', 'Nummer (f.eks. 2)');
    numIn.setAttribute('aria-label', tr('Ange nummer', 'Angiv nummer'));
    top.append(kindSel, numIn);

    let targets = [], picked = null;
    function collect(kind) {
      if (kind === 'heading') return [...ed.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h => !h.closest('.doc-toc')).map((el, i) => ({ el, tag: el.tagName, title: el.textContent.trim() || tr('Rubrik', 'Overskrift') + ' ' + (i + 1) }));
      if (kind === 'table') return [...ed.querySelectorAll('table')].map((el, i) => ({ el, tag: '#' + (i + 1), title: tr('Tabell', 'Tabel') + ' ' + (i + 1) + ' (' + el.rows.length + ' ' + tr('rader', 'rækker') + ')' }));
      if (kind === 'image') return [...ed.querySelectorAll('img')].map((el, i) => ({ el, tag: '#' + (i + 1), title: el.alt || tr('Bild', 'Billede') + ' ' + (i + 1) }));
      if (kind === 'bookmark') return [...ed.querySelectorAll('[data-bookmark]')].map((el, i) => ({ el, tag: '#' + (i + 1), title: el.dataset.bookmark }));
      if (kind === 'comment') return [...ed.querySelectorAll('[data-comments]')].map((el, i) => ({ el, tag: '#' + (i + 1), title: el.textContent.trim().slice(0, 70) || tr('Kommentar', 'Kommentar') + ' ' + (i + 1) }));
      if (kind === 'revision') return [...ed.querySelectorAll(revSelector)].map((el, i) => ({ el, tag: el.tagName === 'INS' ? '+' : '−', title: el.textContent.trim().slice(0, 70) }));
      if (kind === 'footnote') return [...ed.querySelectorAll('sup[data-footnote],.footnote')].map((el, i) => ({ el, tag: '#' + (i + 1), title: el.textContent.trim().slice(0, 70) || tr('Fotnot', 'Fodnote') + ' ' + (i + 1) }));
      return [];
    }

    function draw() {
      targets = collect(kindSel.value);
      picked = targets[0] || null;
      main.replaceChildren();
      if (!targets.length) {
        main.append(node('p', tr('Inga objekt av den här typen finns i dokumentet.', 'Der findes ingen objekter af denne type i dokumentet.'), 'hint256'));
      } else {
        targets.forEach((t, i) => {
          const btn = button('', () => { picked = t; jump(); }, 'goto-row2512');
          btn.type = 'button';
          btn.append(node('span', t.tag, 'badge2510'), node('span', (i + 1) + '. ' + t.title));
          main.append(btn);
        });
      }
      ok.disabled = !targets.length;
      status.textContent = targets.length + ' ' + tr('träffar', 'resultater');
    }

    function jump() {
      const n = Number(numIn.value);
      const target = (Number.isInteger(n) && n >= 1 && n <= targets.length) ? targets[n - 1] : picked;
      if (!target) return;
      dialog.close();
      Edit.goto(target.el);
      target.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }

    kindSel.onchange = () => { numIn.value = ''; draw(); };
    numIn.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); jump(); } };
    draw();
  }

  function dropCap() {
    if (!ed.isContentEditable) return notify(tr('Växla till redigering först.', 'Skift først til redigering.'));
    const sel = getSelection();
    const n = sel?.anchorNode;
    const p = (n && ed.contains(n) ? (n.nodeType === 1 ? n : n.parentElement) : ed.querySelector('p'))?.closest('p');
    if (!p || !ed.contains(p)) return notify(tr('Placera markören i ett textstycke för att lägga till anfang.', 'Placér markøren i et tekstafsnit for at tilføje et initial.'));
    const existing = p.querySelector(':scope > span.doc-dropcap');
    if (existing) {
      existing.replaceWith(document.createTextNode(existing.textContent));
      p.classList.remove('has-dropcap');
      p.normalize();
      changed();
      notify(tr('Anfang borttagen.', 'Initial fjernet.'));
      return;
    }
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let firstText = null;
    while (walker.nextNode()) {
      if (walker.currentNode.data.trim().length) { firstText = walker.currentNode; break; }
    }
    if (!firstText) return notify(tr('Stycket saknar text för anfang.', 'Afsnittet mangler tekst til initial.'));
    const match = firstText.data.match(/^(\s*)(\S)([\s\S]*)$/);
    if (!match) return;
    const cap = node('span', match[2], 'doc-dropcap');
    const frag = document.createDocumentFragment();
    if (match[1]) frag.append(document.createTextNode(match[1]));
    frag.append(cap);
    if (match[3]) frag.append(document.createTextNode(match[3]));
    firstText.replaceWith(frag);
    p.classList.add('has-dropcap');
    changed();
    notify(tr('Anfang infogad i stycket.', 'Initial indsat i afsnittet.'));
  }

  function insertDateTime() {
    if (!ed.isContentEditable) return;
    const now = new Date(), loc = locale();
    const formats = [
      now.toISOString().slice(0, 10),
      now.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }),
      now.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      now.toLocaleDateString(loc, { year: 'numeric', month: '2-digit', day: '2-digit' }) + ' ' + now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }),
      now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
    ];
    RibbonTools.choices(names.dateTime, formats.map(text => [text, () => {
      ed.focus();
      document.execCommand('insertText', false, text);
      changed();
    }, 'calendar-days']));
  }

  function insertSignatureLine() {
    if (!ed.isContentEditable) return;
    const nameIn = Edit.textbox(getItem('author') || '');
    nameIn.placeholder = tr('t.ex. Anna Lind', 'f.eks. Anna Lind');
    const roleIn = Edit.textbox('');
    roleIn.placeholder = tr('t.ex. Projektledare', 'f.eks. Projektleder');
    const placeIn = Edit.textbox(new Date().toISOString().slice(0, 10));
    Edit.form(names.signature, [
      [tr('Namnförtydligande', 'Navn'), nameIn],
      [tr('Titel / Roll (valfritt)', 'Titel / Rolle (valgfrit)'), roleIn],
      [tr('Datum eller ort (valfritt)', 'Dato eller sted (valgfrit)'), placeIn]
    ], (n, r, pl) => {
      const box = div('doc-signature');
      box.append(
        node('p', '________________________________________', 'sig-rule'),
        node('p', n.trim() || tr('Namnteckning', 'Underskrift'), 'sig-name')
      );
      if (r.trim()) box.append(node('p', r.trim(), 'sig-role'));
      if (pl.trim()) box.append(node('p', pl.trim(), 'sig-place'));
      const after = node('p'); after.append(node('br'));
      ed.focus();
      const sel = getSelection();
      const block = (sel?.anchorNode && ed.contains(sel.anchorNode) ? (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement) : null)?.closest('#editor > *');
      if (block) { block.after(box, after); } else { ed.append(box, after); }
      changed();
      notify(tr('Signaturrad infogad.', 'Signaturlinje indsat.'));
    }, tr('Infoga', 'Indsæt'));
  }

  /* =========================================================================
     4. KALKYL (EXCEL) – PRO FEATURES
        - Formula Auditing: Trace Precedents, Trace Dependents, Show Formulas
        - Goal Seek (Målsökning)
        - Custom Multi-Level Sort (Anpassad sortering)
        - Subtotals (Delsummor)
        - Name Box Dropdown
     ========================================================================= */
  let showFormulasMode = false;
  let activeTrace = null; // { kind: 'precedents'|'dependents', origin: 'F9', links: [{from,to}] }

  function toggleFormulas() {
    showFormulasMode = !showFormulasMode;
    document.body.classList.toggle('sheet-show-formulas', showFormulasMode);
    if (mode() === 'xlsx') PapyraSuite.render();
    notify(showFormulasMode ? tr('Visar formler i cellerna.', 'Viser formler i cellerne.') : tr('Visar beräknade värden.', 'Viser beregnede værdier.'));
  }

  function extractFormulaRefs(formula) {
    if (!formula) return [];
    const clean = String(formula).replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, '');
    const out = [];
    const re = /(?<![A-Z0-9_!])(\$?[A-Z]{1,3}\$?[1-9]\d*)(?::(\$?[A-Z]{1,3}\$?[1-9]\d*))?(?!\s*\()/gi;
    for (const m of clean.matchAll(re)) {
      const a = m[1].replaceAll('$', '').toUpperCase();
      const b = m[2]?.replaceAll('$', '').toUpperCase();
      if (!SheetCalc.coords(a)) continue;
      if (b && SheetCalc.coords(b)) {
        const list = SheetCalc.enumerate(a, b);
        if (list.length <= 200) out.push({ start: a, end: b, cells: list });
        else out.push({ start: a, end: b, cells: [a] });
      } else {
        out.push({ start: a, end: a, cells: [a] });
      }
    }
    return out;
  }

  function clearAuditArrows() {
    activeTrace = null;
    document.querySelector('#suiteScroll .audit-svg2512')?.remove();
    document.querySelectorAll('#suiteGrid td.audit-ref2512, #suiteGrid td.audit-origin2512').forEach(el => {
      el.classList.remove('audit-ref2512', 'audit-origin2512');
    });
  }

  function paintAuditArrows() {
    document.querySelector('#suiteScroll .audit-svg2512')?.remove();
    document.querySelectorAll('#suiteGrid td.audit-ref2512, #suiteGrid td.audit-origin2512').forEach(el => {
      el.classList.remove('audit-ref2512', 'audit-origin2512');
    });
    if (!activeTrace || mode() !== 'xlsx') return;
    const scroll = $('suiteScroll'), grid = $('suiteGrid');
    if (!scroll || !grid) return;

    const originTd = grid.querySelector('td[data-cell="' + activeTrace.origin + '"]');
    if (originTd) originTd.classList.add('audit-origin2512');

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'audit-svg2512');
    svg.style.width = grid.scrollWidth + 'px';
    svg.style.height = grid.scrollHeight + 'px';
    const defs = document.createElementNS(ns, 'defs');
    const marker = document.createElementNS(ns, 'marker');
    marker.setAttribute('id', 'auditArrow2512');
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '8');
    marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto-start-reverse');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M 0 1 L 10 5 L 0 9 z');
    path.setAttribute('fill', '#185abd');
    marker.append(path);
    defs.append(marker);
    svg.append(defs);

    const gridRect = grid.getBoundingClientRect();
    const zoom = parseFloat(grid.style.zoom) || 1;
    const centerOf = key => {
      const td = grid.querySelector('td[data-cell="' + key + '"]');
      if (!td) return null;
      const r = td.getBoundingClientRect();
      return {
        x: (r.left - gridRect.left + r.width / 2) / zoom,
        y: (r.top - gridRect.top + r.height / 2) / zoom
      };
    };

    for (const link of activeTrace.links) {
      for (const ck of link.highlight) {
        grid.querySelector('td[data-cell="' + ck + '"]')?.classList.add('audit-ref2512');
      }
      const p1 = centerOf(link.from), p2 = centerOf(link.to);
      if (!p1 || !p2) continue;
      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', p1.x.toFixed(1));
      dot.setAttribute('cy', p1.y.toFixed(1));
      dot.setAttribute('r', '3.5');
      dot.setAttribute('fill', '#185abd');
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', p1.x.toFixed(1));
      line.setAttribute('y1', p1.y.toFixed(1));
      line.setAttribute('x2', p2.x.toFixed(1));
      line.setAttribute('y2', p2.y.toFixed(1));
      line.setAttribute('stroke', '#185abd');
      line.setAttribute('stroke-width', '1.8');
      line.setAttribute('marker-end', 'url(#auditArrow2512)');
      svg.append(dot, line);
    }
    scroll.append(svg);
  }

  function tracePrecedents(a = OfficeStudio.sheetApi()) {
    if (!a) return;
    const key = a.start(), cell = a.sheet().cells[key];
    if (!cell?.formula) {
      clearAuditArrows();
      return notify(tr('Cellen ' + key + ' innehåller ingen formel att spåra.', 'Cellen ' + key + ' indeholder ingen formel at spore.'));
    }
    const refs = extractFormulaRefs(cell.formula);
    if (!refs.length) {
      clearAuditArrows();
      return notify(tr('Formeln i ' + key + ' refererar inte till några celler på bladet.', 'Formlen i ' + key + ' henviser ikke til celler på arket.'));
    }
    activeTrace = {
      kind: 'precedents',
      origin: key,
      links: refs.map(r => ({ from: r.start, to: key, highlight: r.cells }))
    };
    paintAuditArrows();
    notify(tr('Spårar ' + refs.length + ' överordnade referenser till ' + key + '.', 'Sporer ' + refs.length + ' overordnede referencer til ' + key + '.'));
  }

  function traceDependents(a = OfficeStudio.sheetApi()) {
    if (!a) return;
    const key = a.start(), s = a.sheet();
    const links = [];
    for (const [ck, cell] of Object.entries(s.cells || {})) {
      if (!cell?.formula || ck === key) continue;
      const refs = extractFormulaRefs(cell.formula);
      if (refs.some(r => r.cells.includes(key))) {
        links.push({ from: key, to: ck, highlight: [ck] });
      }
    }
    if (!links.length) {
      clearAuditArrows();
      return notify(tr('Inga formler på bladet beror på ' + key + '.', 'Ingen formler på arket afhænger af ' + key + '.'));
    }
    activeTrace = { kind: 'dependents', origin: key, links };
    paintAuditArrows();
    notify(tr('Hittade ' + links.length + ' formler som beror på ' + key + '.', 'Fandt ' + links.length + ' formler, der afhænger af ' + key + '.'));
  }

  function goalSeek(a = OfficeStudio.sheetApi()) {
    if (!a) return;
    const s = a.sheet(), book = a.model(), C = SheetCalc;
    const startKey = a.start();
    const defaultTarget = s.cells[startKey]?.formula
      ? startKey
      : (Object.keys(s.cells || {}).find(k => s.cells[k]?.formula) || startKey);
    const defaultInput = (() => {
      const f = s.cells[defaultTarget]?.formula;
      const refs = extractFormulaRefs(f);
      for (const r of refs) {
        for (const ck of r.cells) {
          if (!s.cells[ck]?.formula && typeof s.cells[ck]?.value === 'number') return ck;
        }
      }
      return 'B4';
    })();

    const targetIn = node('input'); targetIn.value = defaultTarget; targetIn.maxLength = 12;
    const goalIn = node('input'); goalIn.type = 'number'; goalIn.step = 'any'; goalIn.value = '20000';
    const changeIn = node('input'); changeIn.value = defaultInput; changeIn.maxLength = 12;

    const { top, status, main, ok } = windowBox(names.goalSeek, 'goalseek2512', tr('Använd värde', 'Anvend værdi'), applySolution);
    const fld = (lbl, el) => { const l = node('label', undefined, 'field257'); l.append(node('span', lbl), el); el.setAttribute('aria-label', lbl); return l; };
    const solveBtn = action(tr('Beräkna lösning', 'Beregn løsning'), solve, 'goalseek2512', 'primary');
    top.append(fld(tr('Ange cell (formel)', 'Angiv celle (formel)'), targetIn), fld(tr('Till värde', 'Til værdi'), goalIn), fld(tr('Genom att ändra cell', 'Ved at ændre celle'), changeIn), solveBtn);

    let solution = null;
    ok.disabled = true;

    function evalAt(tKey, cKey, xVal) {
      const cells = { ...s.cells, [cKey]: { ...(s.cells[cKey] || {}), value: xVal, formula: undefined, edited: true } };
      const copy = { ...s, cells };
      const evalBook = { ...book, sheets: book.sheets.map(sh => (sh === s ? copy : sh)) };
      const res = C.engine(evalBook)(copy, tKey);
      return res.error ? NaN : Number(res.value);
    }

    function solve() {
      solution = null;
      ok.disabled = true;
      main.replaceChildren();
      const tKey = targetIn.value.trim().toUpperCase();
      const cKey = changeIn.value.trim().toUpperCase();
      const goal = Number(goalIn.value);
      if (!C.coords(tKey) || !C.coords(cKey)) {
        status.textContent = tr('Ange giltiga celladresser, t.ex. F9 och B4.', 'Angiv gyldige celleadresser, f.eks. F9 og B4.');
        return;
      }
      if (!s.cells[tKey]?.formula) {
        status.textContent = tr('Målcellen ' + tKey + ' måste innehålla en formel.', 'Målcellen ' + tKey + ' skal indeholde en formel.');
        return;
      }
      if (s.cells[cKey]?.formula || a.readOnly(s, cKey)) {
        status.textContent = tr('Indatacellen ' + cKey + ' får inte vara en formel eller skyddad.', 'Inputcellen ' + cKey + ' må ikke være en formel eller beskyttet.');
        return;
      }
      if (!Number.isFinite(goal)) {
        status.textContent = tr('Ange ett giltigt målvärde.', 'Angiv en gyldig målværdi.');
        return;
      }

      const startVal = typeof s.cells[cKey]?.value === 'number' ? s.cells[cKey].value : 0;
      const curOut = evalAt(tKey, cKey, startVal);
      if (!Number.isFinite(curOut)) {
        status.textContent = tr('Målcellen kunde inte beräknas.', 'Målcellen kunne ikke beregnes.');
        return;
      }

      // Secant + damped Newton solver (converges in 1 step for linear formulas, fast for nonlinear)
      let x0 = startVal;
      let f0 = curOut - goal;
      let x1 = x0 === 0 ? 1 : x0 * 1.05;
      let f1 = evalAt(tKey, cKey, x1) - goal;
      let bestX = Math.abs(f0) <= Math.abs(f1) ? x0 : x1;
      let bestErr = Math.min(Math.abs(f0), Math.abs(f1));

      for (let iter = 0; iter < 60 && bestErr > 1e-7; iter++) {
        const denom = f1 - f0;
        if (!Number.isFinite(denom) || Math.abs(denom) < 1e-14) {
          x1 = bestX + (iter % 2 ? 1 : -1) * Math.pow(2, Math.min(20, iter));
          f1 = evalAt(tKey, cKey, x1) - goal;
        } else {
          let next = x1 - f1 * (x1 - x0) / denom;
          if (!Number.isFinite(next) || Math.abs(next) > 1e14) break;
          const fn = evalAt(tKey, cKey, next) - goal;
          if (!Number.isFinite(fn)) break;
          x0 = x1; f0 = f1; x1 = next; f1 = fn;
        }
        if (Math.abs(f1) < bestErr) { bestErr = Math.abs(f1); bestX = x1; }
      }

      const achieved = evalAt(tKey, cKey, bestX);
      const roundedX = Math.round(bestX * 1e6) / 1e6;
      const card = div('goalseek-card2512');
      const fmt = v => Number.isFinite(v) ? v.toLocaleString(locale(), { maximumFractionDigits: 4 }) : '—';
      card.append(
        node('p', tr('Målcell', 'Målcelle') + ' ' + tKey + ': ' + fmt(curOut) + ' → ' + fmt(achieved)),
        node('p', tr('Nytt värde i', 'Ny værdi i') + ' ' + cKey + ': ' + fmt(startVal) + ' → ' + fmt(roundedX))
      );
      main.append(card);

      if (bestErr <= Math.max(1e-3, Math.abs(goal) * 1e-4)) {
        solution = { key: cKey, value: roundedX, target: tKey, achieved };
        ok.disabled = SheetCommands.viewing || s.locked;
        status.textContent = tr('Lösning hittades! Klicka på ”Använd värde” för att uppdatera bladet.', 'Løsning fundet! Klik på ”Anvend værdi” for at opdatere arket.');
      } else {
        status.textContent = tr('Hittade ingen exakt lösning. Kontrollera att ' + tKey + ' beror på ' + cKey + '.', 'Fandt ingen nøjagtig løsning. Kontrollér, at ' + tKey + ' afhænger af ' + cKey + '.');
      }
    }

    function applySolution() {
      if (!solution) return;
      a.updateCells({ [solution.key]: a.typeAt(solution.key, String(solution.value)) });
      dialog.close();
      notify(tr('Målsökning klar: ' + solution.key + ' ändrades till ' + solution.value.toLocaleString(locale()), 'Målsøgning færdig: ' + solution.key + ' ændret til ' + solution.value.toLocaleString(locale())));
    }

    solve();
  }

  function multiSort(a = OfficeStudio.sheetApi()) {
    if (!a) return;
    SheetCommands.writable();
    const s = a.sheet(), book = a.model(), C = SheetCalc, r = a.bounds();
    if (r.r2 <= r.r1) return notify(tr('Markera minst två rader att sortera.', 'Markér mindst to rækker at sortere.'));
    if ((r.r2 - r.r1 + 1) * (r.c2 - r.c1 + 1) > 25000) return notify(tr('Markera högst 25 000 celler för anpassad sortering.', 'Markér højst 25.000 celler til brugerdefineret sortering.'));

    const calc = C.engine(book);
    const colOpts = [];
    for (let c = r.c1; c <= r.c2; c++) {
      const hdr = String(calc(s, C.address(r.r1, c)).value ?? '').trim();
      colOpts.push([String(c), C.colName(c) + (hdr ? ' · ' + hdr.slice(0, 26) : '')]);
    }

    let hasHeader = true;
    const { top, status, main, ok } = windowBox(names.multiSort, 'sort2512', tr('Sortera', 'Sorter'), runSort);
    top.append(toggle(tr('Mina data har rubriker', 'Mine data har overskrifter'), true, v => { hasHeader = v; }));

    const levels = [
      { col: colOpts[0][0], dir: '1' },
      { col: '', dir: '1' },
      { col: '', dir: '1' }
    ];

    levels.forEach((lvl, idx) => {
      const row = div('sort-level2512');
      const colSel = select(tr('Kolumn nivå ' + (idx + 1), 'Kolonne niveau ' + (idx + 1)), idx === 0 ? colOpts : [['', tr('(Ingen)', '(Ingen)')], ...colOpts]);
      colSel.value = lvl.col;
      colSel.onchange = () => { lvl.col = colSel.value; };
      const dirSel = select(tr('Ordning nivå ' + (idx + 1), 'Rækkefølge niveau ' + (idx + 1)), [
        ['1', tr('Stigande (A–Ö / 0–9)', 'Stigende (A–Å / 0–9)')],
        ['-1', tr('Fallande (Ö–A / 9–0)', 'Faldende (Å–A / 9–0)')]
      ]);
      dirSel.value = lvl.dir;
      dirSel.onchange = () => { lvl.dir = dirSel.value; };
      row.append(node('strong', idx === 0 ? tr('Sortera efter', 'Sortér efter') : tr('Sedan efter', 'Derefter efter')), colSel, dirSel);
      main.append(row);
    });
    status.textContent = (r.r2 - r.r1 + 1) + ' ' + tr('rader markerade', 'rækker markeret');

    function runSort() {
      const firstRow = hasHeader ? r.r1 + 1 : r.r1;
      if (firstRow >= r.r2) return notify(tr('Det finns för få datarader att sortera.', 'Der er for få datarækker at sortere.'));
      const activeLevels = levels.filter(l => l.col).map(l => ({ col: Number(l.col), dir: Number(l.dir) }));
      const rowNums = [];
      for (let i = firstRow; i <= r.r2; i++) rowNums.push(i);

      const valOf = (row, col) => calc(s, C.address(row, col)).value;
      const cmp = (va, vb) => {
        const ea = va == null || va === '', eb = vb == null || vb === '';
        if (ea && eb) return 0;
        if (ea) return 1;
        if (eb) return -1;
        if (typeof va === 'number' && typeof vb === 'number') return va - vb;
        return String(va).localeCompare(String(vb), locale(), { numeric: true });
      };

      const sorted = rowNums.slice().sort((ra, rb) => {
        for (const { col, dir } of activeLevels) {
          const d = cmp(valOf(ra, col), valOf(rb, col));
          if (d !== 0) return d * dir;
        }
        return ra - rb;
      });

      const snap = new Map();
      for (const row of rowNums) {
        const line = [];
        for (let c = r.c1; c <= r.c2; c++) {
          const k = C.address(row, c), cell = s.cells[k];
          line.push(cell ? structuredClone(cell) : null);
        }
        snap.set(row, line);
      }

      const patches = {};
      sorted.forEach((srcRow, idx) => {
        const destRow = firstRow + idx;
        const line = snap.get(srcRow);
        for (let j = 0; j <= r.c2 - r.c1; j++) {
          const k = C.address(destRow, r.c1 + j);
          const srcCell = line[j];
          if (!srcCell) patches[k] = { value: null, edited: true };
          else if (srcCell.formula) {
            const rewritten = srcCell.formula.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'|\b(\$?[A-Z]{1,3})(\$?)(\d+)\b/g, (m, colRef, abs, rowStr) => {
              if (!colRef || abs === '$') return m;
              return Number(rowStr) === srcRow ? colRef + destRow : m;
            });
            patches[k] = { ...srcCell, formula: rewritten, edited: true };
          } else {
            patches[k] = { ...srcCell, edited: true };
          }
        }
      });

      a.updateCells(patches);
      dialog.close();
      notify(tr('Sorterade ' + rowNums.length + ' rader i ' + activeLevels.length + ' nivåer.', 'Sorterede ' + rowNums.length + ' rækker i ' + activeLevels.length + ' niveauer.'));
    }
  }

  function subtotals(a = OfficeStudio.sheetApi()) {
    if (!a) return;
    SheetCommands.writable();
    const s = a.sheet(), book = a.model(), C = SheetCalc, r = a.bounds();
    if (r.r2 - r.r1 < 2) return notify(tr('Markera en tabell med rubrikrad och minst två datarader.', 'Markér en tabel med overskriftsrække og mindst to datarækker.'));
    const calc = C.engine(book);
    const cols = [];
    let defaultValCol = String(r.c2);
    for (let c = r.c1; c <= r.c2; c++) {
      const h = String(calc(s, C.address(r.r1, c)).value ?? C.colName(c)).trim();
      cols.push([String(c), C.colName(c) + ' · ' + h.slice(0, 26)]);
      if (c > r.c1 && typeof calc(s, C.address(r.r1 + 1, c)).value === 'number') defaultValCol = String(c);
    }

    const groupSel = select(tr('Vid varje förändring i', 'Ved hver ændring i'), cols);
    const fnSel = select(tr('Använd funktion', 'Brug funktion'), [
      ['SUM', tr('Summa', 'Sum')],
      ['AVERAGE', tr('Medelvärde', 'Gennemsnit')],
      ['COUNT', tr('Antal', 'Tæl')]
    ]);
    const valSel = select(tr('Lägg till delsumma i', 'Tilføj subtotal til'), cols);
    valSel.value = defaultValCol;

    const { top, status, main, ok } = windowBox(names.subtotals, 'subtotal2512', tr('Infoga delsummor', 'Indsæt subtotaler'), applySubtotals);
    const fld = (lbl, el) => { const l = node('label', undefined, 'field257'); l.append(node('span', lbl), el); return l; };
    top.append(fld(tr('Gruppera efter', 'Gruppér efter'), groupSel), fld(tr('Funktion', 'Funktion'), fnSel), fld(tr('Värdekolumn', 'Værdikolonne'), valSel));
    main.append(node('p', tr('Delsummor infogas direkt efter varje grupp med levande Excel-formler samt en slutsumma längst ned. Originaldatat lämnas på samma blad.', 'Subtotaler indsættes lige efter hver gruppe med levende Excel-formler samt en hovedtotal nederst.'), 'hint256'));
    status.textContent = (r.r2 - r.r1) + ' ' + tr('datarader', 'datarækker');

    function applySubtotals() {
      const gCol = Number(groupSel.value), vCol = Number(valSel.value), fn = fnSel.value;
      const fnLabel = { SUM: tr('Summa', 'Sum'), AVERAGE: tr('Medel', 'Gns.'), COUNT: tr('Antal', 'Antal') }[fn];
      const outRows = [];
      let curGroup = null, groupStart = 0;

      // Capture existing rows (header + data)
      const dataRows = [];
      for (let i = r.r1 + 1; i <= r.r2; i++) {
        const line = [];
        for (let c = r.c1; c <= r.c2; c++) {
          const cell = s.cells[C.address(i, c)];
          line.push(cell ? structuredClone(cell) : null);
        }
        const gVal = String(calc(s, C.address(i, gCol)).value ?? '').trim() || tr('(Tom)', '(Tom)');
        dataRows.push({ gVal, line });
      }

      const subRowIndexes = [];
      dataRows.forEach((entry, idx) => {
        if (curGroup === null) {
          curGroup = entry.gVal;
          groupStart = r.r1 + 1 + outRows.length;
        } else if (entry.gVal.toLocaleLowerCase(locale()) !== curGroup.toLocaleLowerCase(locale())) {
          const endRow = r.r1 + outRows.length;
          const subRowNum = endRow + 1;
          subRowIndexes.push(subRowNum);
          outRows.push({ isSub: true, label: curGroup + ' · ' + fnLabel, from: groupStart, to: endRow });
          curGroup = entry.gVal;
          groupStart = r.r1 + 1 + outRows.length;
        }
        outRows.push({ isSub: false, line: entry.line });
        if (idx === dataRows.length - 1) {
          const endRow = r.r1 + outRows.length;
          const subRowNum = endRow + 1;
          subRowIndexes.push(subRowNum);
          outRows.push({ isSub: true, label: curGroup + ' · ' + fnLabel, from: groupStart, to: endRow });
        }
      });

      const patches = {};
      const subFmt = { bold: true, fill: '#eaf5ee', border: 'top bottom' };
      const grandFmt = { bold: true, fill: '#d6ecd9', border: 'top bottom' };
      const vColName = C.colName(vCol);

      outRows.forEach((rowObj, idx) => {
        const destRow = r.r1 + 1 + idx;
        if (!rowObj.isSub) {
          for (let j = 0; j <= r.c2 - r.c1; j++) {
            const k = C.address(destRow, r.c1 + j);
            patches[k] = rowObj.line[j] ? { ...rowObj.line[j], edited: true } : { value: null, edited: true };
          }
        } else {
          for (let c = r.c1; c <= r.c2; c++) {
            const k = C.address(destRow, c);
            if (c === gCol) patches[k] = { value: rowObj.label, edited: true, fmt: subFmt };
            else if (c === vCol) patches[k] = { formula: fn + '(' + vColName + rowObj.from + ':' + vColName + rowObj.to + ')', edited: true, fmt: subFmt };
            else patches[k] = { value: null, edited: true, fmt: subFmt };
          }
        }
      });

      const grandRow = r.r1 + 1 + outRows.length;
      const grandRefs = subRowIndexes.map(rn => vColName + rn).join(',');
      const grandFn = fn === 'AVERAGE' ? 'AVERAGE' : 'SUM';
      for (let c = r.c1; c <= r.c2; c++) {
        const k = C.address(grandRow, c);
        if (c === gCol) patches[k] = { value: tr('Slutsumma', 'Hovedtotal'), edited: true, fmt: grandFmt };
        else if (c === vCol) patches[k] = { formula: grandFn + '(' + grandRefs + ')', edited: true, fmt: grandFmt };
        else patches[k] = { value: null, edited: true, fmt: grandFmt };
      }

      a.updateCells(patches);
      dialog.close();
      notify(tr('Infogade ' + subRowIndexes.length + ' delsummor och slutsumma.', 'Indsatte ' + subRowIndexes.length + ' subtotaler og hovedtotal.'));
    }
  }

  function enhanceNameBox() {
    const addr = $('cellAddress');
    if (!addr || addr.parentElement?.querySelector('.namebox-drop2512')) return;
    const drop = button('', protect(() => {
      const a = OfficeStudio.sheetApi();
      if (!a) return;
      const book = a.model(), s = a.sheet();
      const items = [];
      for (const [nm, ref] of Object.entries(book.namedRanges || {})) {
        if (/^[A-Z]+\d+(?::[A-Z]+\d+)?$/i.test(String(ref).trim())) {
          items.push([nm + ' (' + ref + ')', () => a.go(String(ref).trim()), 'tag']);
        }
      }
      for (const t of s.tables || []) {
        items.push([t.name + ' (' + t.ref + ')', () => a.go(t.ref), 'table-2']);
      }
      items.push([tr('Hantera namngivna områden …', 'Administrer navngivne områder …'), () => SheetCommands.create(a).namedRanges(), 'plus']);
      RibbonTools.choices(tr('Namnruta – hoppa till område', 'Navnefelt – hop til område'), items);
    }), 'namebox-drop2512', 'chevron-down');
    drop.type = 'button';
    drop.title = tr('Namnruta – namngivna områden och tabeller', 'Navnefelt – navngivne områder og tabeller');
    drop.setAttribute('aria-label', drop.title);
    addr.after(drop);
  }

  /* =========================================================================
     5. PRESENTERA (POWERPOINT) – PRO FEATURES
        - SmartArt Diagram Gallery
        - Object Animations & Click-step Playback
        - Slide Comments
        - Object Format Painter & Distribute Objects
        - Rehearse Timings
     ========================================================================= */
  const smartArtPalettes = [
    [tr('Office Blå', 'Office Blå'), '#185abd', '#e8f1fb', '#14294a', '#ffffff'],
    [tr('Office Grön', 'Office Grøn'), '#107c41', '#e6f4ec', '#123d26', '#ffffff'],
    [tr('Office Korall', 'Office Koral'), '#c43e1c', '#fcece8', '#4f1b0d', '#ffffff'],
    [tr('Lila Studio', 'Lilla Studio'), '#6b3fa0', '#f1eafa', '#2f1a4d', '#ffffff'],
    [tr('Skiffer', 'Skifer'), '#334155', '#edf2f7', '#0f172a', '#ffffff']
  ];

  const smartArtKinds = [
    ['process', tr('Processpilar', 'Procespile'), tr('Steg 1 | Analys\nSteg 2 | Planering\nSteg 3 | Genomförande\nSteg 4 | Uppföljning', 'Trin 1 | Analyse\nTrin 2 | Planlægning\nTrin 3 | Gennemførelse\nTrin 4 | Opfølgning')],
    ['cards', tr('Funktionskort', 'Funktionskort'), tr('Snabbt | Effektivt arbetsflöde\nTydligt | Gemensam överblick\nSäkert | Full kontroll lokalt', 'Hurtigt | Effektivt arbejdsflow\nTydeligt | Fælles overblik\nSikkert | Fuld kontrol lokalt')],
    ['timeline', tr('Tidslinje', 'Tidslinje'), tr('Q1 | Förstudie klar\nQ2 | Pilot med team\nQ3 | Lansering\nQ4 | Utvärdering', 'Q1 | Forundersøgelse klar\nQ2 | Pilot med team\nQ3 | Lancering\nQ4 | Evaluering')],
    ['compare', tr('Jämförelse', 'Sammenligning'), tr('Nuläge | Manuella steg och lång ledtid\nMålläge | Automatiserat och tydligt flöde', 'Nuværende | Manuelle trin og lang gennemløbstid\nMål | Automatiseret og tydeligt flow')],
    ['hierarchy', tr('Trappa / Nivåer', 'Trappe / Niveauer'), tr('Vision | Långsiktig riktning\nStrategi | Prioriterade initiativ\nAktivitet | Dagligt genomförande', 'Vision | Langsigtet retning\nStrategi | Prioriterede initiativer\nAktivitet | Daglig gennemførelse')],
    ['kpi', tr('KPI-nyckeltal', 'KPI-nøgletal'), tr('+24 % | Tillväxt\n96 % | Kundnöjdhet\n1,8 d | Leveranstid', '+24 % | Vækst\n96 % | Kundetilfredshed\n1,8 d | Leveringstid')]
  ];

  function buildSmartArtObjects(kind, lines, paletteIdx, startId) {
    const [, accent, soft, ink, white] = smartArtPalettes[paletteIdx] || smartArtPalettes[0];
    const items = lines.map(l => {
      const [head, desc = ''] = l.split('|').map(s => s.trim());
      return { head: head || tr('Punkt', 'Punkt'), desc };
    }).slice(0, 6);
    if (!items.length) return [];
    let id = startId;
    const mk = (text, x, y, w, h, size, opts = {}) => ({
      ...PapyraDeck.box(id++, text, x, y, w, h, size),
      font: 'Aptos',
      ...opts
    });
    const out = [];
    const n = items.length;

    if (kind === 'process') {
      const gap = 3.5, totalW = 88, boxW = (totalW - gap * (n - 1)) / n;
      items.forEach((it, i) => {
        const x = 6 + i * (boxW + gap);
        out.push(mk((i + 1) + '. ' + it.head + (it.desc ? '\n' + it.desc : ''), x, 34, boxW, 34, n > 4 ? 14 : 16, {
          fill: i % 2 === 0 ? accent : soft,
          color: i % 2 === 0 ? white : ink,
          geom: 'roundRect',
          bold: true,
          align: 'ctr',
          shadow: true,
          middle255: true
        }));
        if (i < n - 1) {
          out.push(mk('', x + boxW + 0.5, 47, gap - 1, 8, 12, { fill: accent, geom: 'rightArrow', color: white }));
        }
      });
    } else if (kind === 'cards') {
      const gap = 3, boxW = (88 - gap * (n - 1)) / n;
      items.forEach((it, i) => {
        const x = 6 + i * (boxW + gap);
        out.push(mk(it.head, x, 26, boxW, 13, 18, { fill: accent, color: white, geom: 'roundRect', bold: true, align: 'ctr', middle255: true }));
        out.push(mk(it.desc || tr('Beskrivning', 'Beskrivelse'), x, 41, boxW, 38, 15, { fill: soft, color: ink, geom: 'roundRect', borderWidth: 1, borderColor: accent, shadow: true }));
      });
    } else if (kind === 'timeline') {
      out.push(mk('', 8, 49, 84, 2, 10, { fill: accent, geom: 'rect', color: accent }));
      const step = n > 1 ? 76 / (n - 1) : 0;
      items.forEach((it, i) => {
        const cx = n === 1 ? 50 : 12 + i * step;
        out.push(mk('', cx - 2.2, 46.2, 4.4, 7.6, 10, { fill: accent, geom: 'ellipse', color: white }));
        const above = i % 2 === 0;
        out.push(mk(it.head + (it.desc ? '\n' + it.desc : ''), Math.max(4, Math.min(76, cx - 10)), above ? 22 : 58, 20, 21, 14, {
          fill: soft, color: ink, geom: 'roundRect', align: 'ctr', borderWidth: 1, borderColor: accent
        }));
      });
    } else if (kind === 'compare') {
      const two = items.slice(0, 2);
      two.forEach((it, i) => {
        const x = i === 0 ? 7 : 52;
        out.push(mk(it.head, x, 24, 41, 12, 20, { fill: i === 0 ? '#475569' : accent, color: white, geom: 'roundRect', bold: true, align: 'ctr', middle255: true }));
        out.push(mk(it.desc || '', x, 38, 41, 44, 16, { fill: i === 0 ? '#f1f5f9' : soft, color: ink, geom: 'roundRect', borderWidth: 1, borderColor: i === 0 ? '#cbd5e1' : accent, shadow: true }));
      });
    } else if (kind === 'hierarchy') {
      const h = Math.min(18, 56 / n);
      items.forEach((it, i) => {
        const w = 36 + (i / Math.max(1, n - 1)) * 48;
        const x = (100 - w) / 2;
        const y = 24 + i * (h + 2.5);
        out.push(mk(it.head + (it.desc ? ' — ' + it.desc : ''), x, y, w, h, 16, {
          fill: i === 0 ? accent : soft,
          color: i === 0 ? white : ink,
          geom: 'roundRect',
          bold: i === 0,
          align: 'ctr',
          borderWidth: 1,
          borderColor: accent,
          middle255: true
        }));
      });
    } else {
      const gap = 3, boxW = (88 - gap * (n - 1)) / n;
      items.forEach((it, i) => {
        const x = 6 + i * (boxW + gap);
        out.push(mk(it.head, x, 30, boxW, 24, 34, { fill: soft, color: accent, geom: 'roundRect', bold: true, align: 'ctr', borderWidth: 2, borderColor: accent, shadow: true, middle255: true }));
        out.push(mk(it.desc || '', x, 56, boxW, 18, 15, { fill: '', color: ink, align: 'ctr', bold: true }));
      });
    }
    return out;
  }

  function smartArt() {
    const a = SlideUI.toolsContext();
    let kind = 'process', pal = 0;
    const { top, status, main, ok } = windowBox(names.smartArt, 'smartart2512', tr('Infoga SmartArt', 'Indsæt SmartArt'), insert);
    const kindSel = select(tr('Typ av SmartArt', 'Type af SmartArt'), smartArtKinds.map(([k, l]) => [k, l]));
    const palSel = select(tr('Färgtema', 'Farvetema'), smartArtPalettes.map(([l], i) => [String(i), l]));
    top.append(kindSel, palSel);

    const split = div('sa-split2512');
    const editorBox = div('sa-edit2512');
    const text = node('textarea');
    text.rows = 6;
    text.value = smartArtKinds[0][2];
    text.setAttribute('aria-label', tr('Punkter (en per rad, använd | för rubrik och beskrivning)', 'Punkter (et pr. linje, brug | til overskrift og beskrivelse)'));
    editorBox.append(node('small', tr('En rad per steg. Använd | mellan rubrik och text.', 'En linje pr. trin. Brug | mellem overskrift og tekst.')), text);
    const previewHost = div('sa-preview2512');
    split.append(editorBox, previewHost);
    main.append(split);

    function currentLines() {
      return text.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6);
    }

    function refresh() {
      const lines = currentLines();
      const objs = buildSmartArtObjects(kind, lines, pal, 200);
      const previewSlide = { bg: a.slide().bg || '#ffffff', objects: objs };
      const brd = SlideUI.board(previewSlide, 'preview', a.deck());
      brd.inert = true;
      previewHost.replaceChildren(brd);
      ok.disabled = !lines.length;
      status.textContent = lines.length + ' ' + tr('element · Redigerbara objekt skapas på bilden', 'elementer · Redigerbare objekter oprettes på sliden');
    }

    kindSel.onchange = () => {
      kind = kindSel.value;
      const found = smartArtKinds.find(([k]) => k === kind);
      if (found) text.value = found[2];
      refresh();
    };
    palSel.onchange = () => { pal = Number(palSel.value); refresh(); };
    text.oninput = refresh;

    function insert() {
      const objs = buildSmartArtObjects(kind, currentLines(), pal, a.nextId(a.slide()));
      if (!objs.length) return;
      dialog.close();
      a.append(objs);
      notify(tr('Infogade SmartArt-grafik med ' + objs.length + ' objekt.', 'Indsatte SmartArt-grafik med ' + objs.length + ' objekter.'));
    }
    refresh();
  }

  /* ---------- Slide Object Animations ---------- */
  const animEffects = [
    ['none', tr('Ingen animation', 'Ingen animation')],
    ['fade', tr('Tona in', 'Ton ind')],
    ['flyUp', tr('Flyg in nedifrån', 'Flyv ind nedefra')],
    ['flyLeft', tr('Flyg in från vänster', 'Flyv ind fra venstre')],
    ['zoom', tr('Zooma in', 'Zoom ind')],
    ['wipe', tr('Svep in', 'Skub ind')],
    ['bounce', tr('Studsa in', 'Hop ind')]
  ];

  function animations() {
    const a = SlideUI.toolsContext(), s = a.slide();
    const { top, status, main, ok } = windowBox(names.animations, 'anim2512', tr('Spara animationer', 'Gem animationer'), save);
    const objs = s.objects.map(o => ({
      id: o.id,
      label: (o.text?.split('\n')[0] || o.name || tr('Objekt', 'Objekt')).slice(0, 36),
      anim: { effect: 'none', trigger: 'click', duration: 'normal', order: 0, ...(o.anim2512 || {}) }
    }));

    const presetBtn = action(tr('Tona in alla i ordning', 'Ton alle ind i rækkefølge'), () => {
      objs.forEach((o, i) => { o.anim = { effect: 'fade', trigger: 'click', duration: 'normal', order: i + 1 }; });
      draw();
    }, 'animate2512');
    const clearBtn = action(tr('Rensa alla', 'Ryd alle'), () => {
      objs.forEach(o => { o.anim = { effect: 'none', trigger: 'click', duration: 'normal', order: 0 }; });
      draw();
    }, 'trash-2');
    top.append(presetBtn, clearBtn);

    function normalizeOrders() {
      let n = 1;
      for (const o of objs) {
        if (o.anim.effect !== 'none') o.anim.order = n++;
        else o.anim.order = 0;
      }
    }

    function draw() {
      normalizeOrders();
      main.replaceChildren();
      if (!objs.length) {
        main.append(node('p', tr('Lägg till text eller figurer på bilden först.', 'Tilføj først tekst eller figurer på sliden.'), 'hint256'));
      }
      objs.forEach((entry, i) => {
        const row = div('anim-row2512');
        const badge = node('span', entry.anim.effect !== 'none' ? String(entry.anim.order) : '–', 'badge2510');
        const effSel = select(tr('Effekt', 'Effekt'), animEffects);
        effSel.value = entry.anim.effect;
        effSel.onchange = () => { entry.anim.effect = effSel.value; draw(); };
        const trigSel = select(tr('Start', 'Start'), [
          ['click', tr('Vid klick', 'Ved klik')],
          ['with', tr('Med föregående', 'Med forrige')]
        ]);
        trigSel.value = entry.anim.trigger;
        trigSel.disabled = entry.anim.effect === 'none';
        trigSel.onchange = () => { entry.anim.trigger = trigSel.value; };
        const durSel = select(tr('Hastighet', 'Hastighed'), [
          ['fast', tr('Snabb (0,4 s)', 'Hurtig (0,4 s)')],
          ['normal', tr('Normal (0,7 s)', 'Normal (0,7 s)')],
          ['slow', tr('Långsam (1,2 s)', 'Langsom (1,2 s)')]
        ]);
        durSel.value = entry.anim.duration;
        durSel.disabled = entry.anim.effect === 'none';
        durSel.onchange = () => { entry.anim.duration = durSel.value; };
        const up = action('', () => { if (i > 0) { [objs[i - 1], objs[i]] = [objs[i], objs[i - 1]]; draw(); } }, 'arrow-up');
        up.disabled = i === 0; up.title = tr('Flytta upp', 'Flyt op');
        const down = action('', () => { if (i < objs.length - 1) { [objs[i + 1], objs[i]] = [objs[i], objs[i + 1]]; draw(); } }, 'arrow-down');
        down.disabled = i === objs.length - 1; down.title = tr('Flytta ned', 'Flyt ned');
        row.append(badge, node('strong', entry.label, 'anim-lbl2512'), effSel, trigSel, durSel, up, down);
        main.append(row);
      });
      const count = objs.filter(o => o.anim.effect !== 'none').length;
      status.textContent = count + ' ' + tr('animerade objekt på den här bilden', 'animerede objekter på denne slide');
    }

    function save() {
      normalizeOrders();
      const map = new Map(objs.map(o => [o.id, o.anim]));
      const nextObjects = s.objects.map(o => {
        const an = map.get(o.id);
        return an && an.effect !== 'none' ? { ...o, anim2512: { ...an } } : (() => { const copy = { ...o }; delete copy.anim2512; return copy; })();
      });
      a.change({ ...s, objects: nextObjects });
      dialog.close();
      notify(tr('Objektanimationer sparade.', 'Objektanimationer gemt.'));
    }
    draw();
  }

  function animateElement(el, anim) {
    if (!el || !anim || anim.effect === 'none') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dur = anim.duration === 'fast' ? 380 : anim.duration === 'slow' ? 1150 : 680;
    const endOp = el.style.opacity || '1';
    const frames = {
      fade: [{ opacity: 0 }, { opacity: endOp }],
      flyUp: [{ opacity: 0, transform: 'translateY(38px)' }, { opacity: endOp, transform: 'translateY(0)' }],
      flyLeft: [{ opacity: 0, transform: 'translateX(-48px)' }, { opacity: endOp, transform: 'translateX(0)' }],
      zoom: [{ opacity: 0, transform: 'scale(0.65)' }, { opacity: endOp, transform: 'scale(1)' }],
      wipe: [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: endOp, clipPath: 'inset(0 0 0 0)' }],
      bounce: [
        { opacity: 0, transform: 'translateY(-36px)' },
        { opacity: endOp, transform: 'translateY(8px)', offset: 0.65 },
        { opacity: endOp, transform: 'translateY(0)' }
      ]
    }[anim.effect] || [{ opacity: 0 }, { opacity: endOp }];
    el.animate(frames, { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
  }

  function prepareShowAnimations(activeSlide, surface) {
    const animated = (activeSlide.objects || [])
      .filter(o => o.anim2512?.effect && o.anim2512.effect !== 'none')
      .sort((a, b) => (a.anim2512.order || 0) - (b.anim2512.order || 0));
    const clickQueue = [];
    for (const o of animated) {
      const el = [...surface.children].find(ch => ch.dataset.shape === o.id);
      if (!el) continue;
      if (o.anim2512.trigger === 'with') {
        animateElement(el, o.anim2512);
      } else {
        el.classList.add('anim-pending2512');
        clickQueue.push({ el, anim: o.anim2512 });
      }
    }
    let revealed = 0;
    return {
      hasNext: () => revealed < clickQueue.length,
      revealNext: () => {
        if (revealed >= clickQueue.length) return false;
        const item = clickQueue[revealed++];
        item.el.classList.remove('anim-pending2512');
        animateElement(item.el, item.anim);
        return true;
      },
      total: clickQueue.length
    };
  }

  /* ---------- Slide Comments ---------- */
  function slideComments() {
    const a = SlideUI.toolsContext(), s = a.slide();
    const list = (s.comments2512 || []).map(c => ({ ...c }));
    const { top, status, main, ok } = windowBox(names.slideComments, 'scomments2512', tr('Spara', 'Gem'), save);
    const input = node('input');
    input.placeholder = tr('Skriv en kommentar till den här bilden …', 'Skriv en kommentar til denne slide …');
    input.setAttribute('aria-label', input.placeholder);
    const addBtn = action(tr('Lägg till', 'Tilføj'), add, 'plus', 'primary');
    top.append(input, addBtn);

    function add() {
      const text = input.value.trim();
      if (!text) return;
      list.unshift({
        id: uid(),
        author: getItem('author') || 'Zagros Office',
        text,
        time: Date.now(),
        resolved: false
      });
      input.value = '';
      draw();
    }
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };

    function draw() {
      main.replaceChildren();
      if (!list.length) {
        main.append(node('p', tr('Inga kommentarer på den här bilden ännu.', 'Ingen kommentarer på denne slide endnu.'), 'hint256'));
      }
      for (const c of list) {
        const row = div('rev-item2512');
        const badge = node('span', c.resolved ? tr('Löst', 'Løst') : tr('Öppen', 'Åben'), 'rev-badge ' + (c.resolved ? 'done' : 'note'));
        const copy = div('rev-copy');
        copy.append(node('strong', c.text), node('small', c.author + ' · ' + new Date(c.time).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })));
        const acts = div('rev-acts');
        acts.append(
          action(c.resolved ? tr('Öppna', 'Åbn') : tr('Lös', 'Løs'), () => { c.resolved = !c.resolved; draw(); }, 'check'),
          action(tr('Ta bort', 'Slet'), () => { const idx = list.indexOf(c); if (idx >= 0) list.splice(idx, 1); draw(); }, 'trash-2')
        );
        row.append(badge, copy, acts);
        main.append(row);
      }
      status.textContent = list.length + ' ' + tr('kommentarer på bilden', 'kommentarer på sliden');
    }

    function save() {
      a.change({ ...s, comments2512: list });
      dialog.close();
      notify(tr('Bildkommentarer uppdaterade.', 'Slidekommentarer opdateret.'));
    }
    draw();
  }

  /* ---------- Slide Object Format Painter & Distribute ---------- */
  let slideStyleClip = null;
  function slideFormatPainter() {
    const a = SlideUI.toolsContext(), o = a.item();
    if (!o) return notify(tr('Markera ett objekt på bilden först.', 'Markér først et objekt på sliden.'));
    if (!slideStyleClip) {
      slideStyleClip = {
        font: o.font, size: o.size, color: o.color, fill: o.fill, bold: o.bold, italic: o.italic,
        underline: o.underline, align: o.align, borderWidth: o.borderWidth, borderColor: o.borderColor,
        shadow: o.shadow, opacity: o.opacity, geom: o.geom
      };
      notify(tr('Stil kopierad från objektet. Markera ett annat objekt och klicka på Formatpensel igen för att klistra in.', 'Stil kopieret fra objektet. Markér et andet objekt, og klik på Formatpensel igen for at anvende.'));
    } else {
      const style = slideStyleClip;
      slideStyleClip = null;
      a.patch(style, { font: true, size: true, color: true, fill: true, bold: true, italic: true, underline: true, align: true, style: true });
      notify(tr('Objektstil tillämpad.', 'Objektstil anvendt.'));
    }
  }

  function distributeObjects(axis) {
    const a = SlideUI.toolsContext(), s = a.slide();
    if (s.objects.length < 3) return notify(tr('Det behövs minst tre objekt på bilden för att fördela jämnt.', 'Der kræves mindst tre objekter på sliden for at fordele jævnt.'));
    const sorted = s.objects.slice().sort((p, q) => axis === 'x' ? p.x - q.x : p.y - q.y);
    const first = sorted[0], last = sorted.at(-1);
    const span = axis === 'x' ? (last.x - first.x) : (last.y - first.y);
    const step = span / (sorted.length - 1);
    const posMap = new Map(sorted.map((o, i) => [o.id, (axis === 'x' ? first.x : first.y) + step * i]));
    const nextObjects = s.objects.map(o => ({
      ...o,
      ...(axis === 'x' ? { x: Math.round(posMap.get(o.id) * 10) / 10 } : { y: Math.round(posMap.get(o.id) * 10) / 10 }),
      change: { ...o.change, pos: true }
    }));
    a.change({ ...s, objects: nextObjects });
    notify(axis === 'x' ? tr('Objekt fördelade vågrätt.', 'Objekter fordelt vandret.') : tr('Objekt fördelade lodrätt.', 'Objekter fordelt lodret.'));
  }

  function rehearseTimings() {
    const a = SlideUI.toolsContext();
    const deck = a.deck();
    const startAt = Date.now();
    const recorded = new Map();
    let activeSlide = 0, slideStart = Date.now();

    function trackSlide(idx) {
      const now = Date.now();
      recorded.set(activeSlide, (recorded.get(activeSlide) || 0) + Math.max(1, Math.round((now - slideStart) / 1000)));
      activeSlide = idx;
      slideStart = now;
    }

    SlideUI.presentFrom(0, {
      presenter: true,
      rehearse2512: {
        onSlide: trackSlide,
        onFinish: () => {
          trackSlide(activeSlide);
          const totalSec = Math.max(1, Math.round((Date.now() - startAt) / 1000));
          const fmt = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
          const { status, main, ok } = windowBox(
            tr('Repetition klar · ' + fmt(totalSec), 'Øvelse færdig · ' + fmt(totalSec)),
            'rehearse2512',
            tr('Spara tider på bilderna', 'Gem tider på slides'),
            () => {
              const nextSlides = deck.slides.map((sl, i) => recorded.has(i) ? { ...sl, rehearsedSec: recorded.get(i) } : sl);
              PapyraSuite.commit({ ...deck, slides: nextSlides });
              dialog.close();
              notify(tr('Repeterade tider sparades på presentationen.', 'Afprøvede tider gemt i præsentationen.'));
            }
          );
          for (const [idx, sl] of deck.slides.entries()) {
            const sec = recorded.get(idx);
            if (!sec) continue;
            const row = div('item2510');
            row.append(node('span', fmt(sec), 'badge2510'), node('strong', tr('Bild ', 'Slide ') + (idx + 1) + ' · ' + (sl.objects.find(o => o.text?.trim())?.text.split('\n')[0] || tr('Tom bild', 'Tom slide'))));
            main.append(row);
          }
          status.textContent = tr('Total repetitionstid: ', 'Samlet øvelsestid: ') + fmt(totalSec);
        }
      }
    });
  }

  /* =========================================================================
     6. GLOBAL KEYBOARD SHORTCUTS & LIFECYCLE SYNC
     ========================================================================= */
  document.addEventListener('keydown', e => {
    if (dialog.open || $('backstage2512')?.open) return;
    if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      backstage('info');
    } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'g') {
      e.preventDefault();
      goTo();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.key === '~') && mode() === 'xlsx') {
      e.preventDefault();
      toggleFormulas();
    }
  });

  document.addEventListener('draftmounted', () => {
    clearAuditArrows();
    setTimeout(() => {
      syncStatusViews();
      if (mode() === 'xlsx') enhanceNameBox();
    }, 0);
  });
  document.addEventListener('draftleaving', () => {
    clearAuditArrows();
    slideStyleClip = null;
  });
  editorReady.then(() => {
    syncStatusViews();
    if (mode() === 'xlsx') enhanceNameBox();
  });

  // Expose Office 25.12 API
  return {
    names,
    backstage,
    syncStatusViews,
    setWordView,
    setSheetView,
    reviewPane,
    stepRevision,
    goTo,
    dropCap,
    insertDateTime,
    insertSignatureLine,
    toggleFormulas,
    get showFormulas() { return showFormulasMode; },
    tracePrecedents,
    traceDependents,
    clearAuditArrows,
    paintAuditArrows,
    goalSeek,
    multiSort,
    subtotals,
    enhanceNameBox,
    smartArt,
    animations,
    prepareShowAnimations,
    slideComments,
    slideFormatPainter,
    get slidePainterActive() { return !!slideStyleClip; },
    distributeObjects,
    rehearseTimings
  };
})();
