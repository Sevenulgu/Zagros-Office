'use strict';
const ZagrosEnhancements = (() => {
  const THEME_KEY = 'sr-theme';
  const PROFILE_KEY = 'sr-work-profile';
  const RELEASES_URL = 'https://github.com/Sevenulgu/Zagros-Office/releases';
  const mediaLight = matchMedia('(prefers-color-scheme: light)');

  /* ---------- Theme (Dark / Light / System) ---------- */
  function storedTheme() {
    try { const v = localStorage.getItem(THEME_KEY); return ['dark', 'light', 'system'].includes(v) ? v : 'light'; }
    catch { return 'light'; }
  }
  function effectiveTheme(pref = storedTheme()) {
    return pref === 'system' ? (mediaLight.matches ? 'light' : 'dark') : pref;
  }
  function applyTheme(pref = storedTheme()) {
    const mode = effectiveTheme(pref);
    document.body.dataset.theme = mode;
    const dockBtn = $('dockThemeToggle');
    if (dockBtn) {
      dockBtn.replaceChildren(icon(mode === 'dark' ? 'sun' : 'moon'));
      const label = mode === 'dark' ? 'Växla till ljust tema' : 'Växla till mörkt tema';
      dockBtn.title = label;
      dockBtn.setAttribute('aria-label', label);
    }
    return mode;
  }
  function setTheme(pref) {
    try { localStorage.setItem(THEME_KEY, pref); } catch {}
    delete document.body.dataset.palette;setItem('palette','');
    const mode = applyTheme(pref);
    notify(pref === 'system' ? 'Följer systemets tema (' + (mode === 'light' ? 'ljust' : 'mörkt') + ').' : (mode === 'light' ? 'Ljust tema aktiverat.' : 'Mörkt tema aktiverat.'));
    return mode;
  }
  function toggleTheme() {
    return setTheme(effectiveTheme() === 'dark' ? 'light' : 'dark');
  }
  function chooseTheme() {
    RibbonTools.choices('Välj färgtema', [
      ['Mörkt tema', () => setTheme('dark'), 'moon'],
      ['Ljust tema (standard)', () => setTheme('light'), 'sun'],
      ['Följ systemets inställning', () => setTheme('system'), 'monitor']
    ]);
  }
  mediaLight.addEventListener('change', () => { if (storedTheme() === 'system') applyTheme('system'); });

  /* ---------- Work Profile (Alla verktyg / Ren skrivvy) ---------- */
  function storedProfile() {
    try { return localStorage.getItem(PROFILE_KEY) === 'clean' ? 'clean' : 'all'; }
    catch { return 'all'; }
  }
  function applyProfile(pref = storedProfile()) {
    document.body.classList.toggle('office-profile-clean', pref === 'clean');
    return pref;
  }
  function toggleWorkProfile() {
    const next = storedProfile() === 'clean' ? 'all' : 'clean';
    try { localStorage.setItem(PROFILE_KEY, next); } catch {}
    applyProfile(next);
    notify(next === 'clean' ? 'Ren skrivvy aktiverad (avancerade skolpaneler dolda).' : 'Alla verktyg visas.');
    return next;
  }

  /* ---------- Pinned Favorite Tools in Studio Sidebar ---------- */
  const FAV_CONFIG = {
    word: { key: 'office-favorites-Produktivitetsverktyg för text', lib: () => typeof WriterProductivity !== 'undefined' ? WriterProductivity : null },
    xlsx: { key: 'office-favorites-Produktivitetsverktyg för kalkylblad', lib: () => typeof SheetProductivity !== 'undefined' ? SheetProductivity : null },
    pptx: { key: 'office-favorites-Produktivitetsverktyg för presentation', lib: () => typeof SlideProductivity !== 'undefined' ? SlideProductivity : null }
  };
  function renderFavorites(container, kind, getContext) {
    if (!container) return;
    const cfg = FAV_CONFIG[kind];
    const lib = cfg?.lib();
    if (!cfg || !lib) return;
    let ids = [];
    try { const parsed = JSON.parse(localStorage.getItem(cfg.key) || '[]'); if (Array.isArray(parsed)) ids = parsed; } catch {}
    if (!ids.length) return;
    const matched = ids.map(id => lib.entries.find(e => e.id === id)).filter(Boolean).slice(0, 8);
    if (!matched.length) return;
    const wrap = node('div', undefined, 'studio-favorites');
    OfficeStudio.group(wrap, 'Favoritverktyg');
    for (const entry of matched) {
      OfficeStudio.action(wrap, entry.label, 'star', () => {
        const ctx = getContext ? getContext() : (kind === 'word' ? Edit.current() : kind === 'pptx' ? SlideUI.toolsContext() : null);
        return entry.run(ctx);
      });
    }
    container.append(wrap);
  }

  /* ---------- Live Markdown Typing Shortcuts in #editor ---------- */
  function installMarkdownShortcuts() {
    if (typeof ed === 'undefined' || !ed) return;
    ed.addEventListener('keydown', e => {
      if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (doc?.layout?.suite) return;
      const sel = getSelection();
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
      const r = sel.getRangeAt(0);
      if (r.startContainer.nodeType !== 3 || !ed.contains(r.startContainer)) return;
      const block = r.startContainer.parentElement?.closest('p,div');
      if (!block || block === ed || block.closest('li,blockquote,h1,h2,h3,td,th')) return;
      const beforeRange = document.createRange();
      beforeRange.setStart(block, 0);
      beforeRange.setEnd(r.startContainer, r.startOffset);
      const prefix = beforeRange.toString();
      const map = { '#': 'h1', '##': 'h2', '###': 'h3', '-': 'ul', '*': 'ul', '1.': 'ol', '>': 'blockquote' };
      const target = map[prefix];
      if (!target) return;
      e.preventDefault();
      beforeRange.deleteContents();
      const next = node(target);
      const container = (target === 'ul' || target === 'ol') ? node('li') : next;
      if (container !== next) next.append(container);
      while (block.firstChild) {
        const ch = block.firstChild;
        if (ch.nodeType === 3 && !ch.data) { ch.remove(); continue; }
        container.append(ch);
      }
      if (!container.childNodes.length) container.append(node('br'));
      block.replaceWith(next);
      const caret = document.createRange();
      caret.setStart(container, 0);
      caret.collapse(true);
      sel.removeAllRanges();
      sel.addRange(caret);
      changed();
      formatState?.();
    });
  }

  /* ---------- Full IndexedDB Library Backup & Restore (ZIP) ---------- */
  async function blobToUint8(blob) {
    return new Uint8Array(await blob.arrayBuffer());
  }
  async function serializeValue(val, zip, pathPrefix, state) {
    if (val instanceof Blob) {
      const idx = ++state.blobCount;
      const blobPath = pathPrefix + '/blob-' + idx + '.bin';
      zip.file(blobPath, await blobToUint8(val));
      return { __zagrosBlob: blobPath, type: val.type || 'application/octet-stream' };
    }
    if (Array.isArray(val)) {
      const out = [];
      for (const item of val) out.push(await serializeValue(item, zip, pathPrefix, state));
      return out;
    }
    if (val && typeof val === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(val)) {
        if (k === 'binding' || typeof v === 'function') continue;
        out[k] = await serializeValue(v, zip, pathPrefix, state);
      }
      return out;
    }
    return val;
  }
  async function deserializeValue(val, zip) {
    if (val && typeof val === 'object' && typeof val.__zagrosBlob === 'string') {
      const entry = zip.file(val.__zagrosBlob);
      if (!entry) throw Error('En fil saknas i säkerhetskopian. Inga kopior har sparats.');
      const bytes = await entry.async('uint8array');
      return new Blob([bytes], { type: val.type || 'application/octet-stream' });
    }
    if (Array.isArray(val)) {
      const out = [];
      for (const item of val) out.push(await deserializeValue(item, zip));
      return out;
    }
    if (val && typeof val === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(val)) out[k] = await deserializeValue(v, zip);
      return out;
    }
    return val;
  }
  async function exportBackupZip(options={}) {
    if (!db) throw Error('Lokalt bibliotek är inte tillgängligt.');
    if (dirty) await saveDraft();
    const docs = options.ids ? await Promise.all(options.ids.map(fetchDoc)) : await requestResult(db.transaction('docs').objectStore('docs').getAll());
    if (!docs.length) throw Error('Det finns inga dokument i biblioteket att säkerhetskopiera.');
    const zip = new JSZip();
    const manifest = { format: 'zagros-office-backup', version: 1, appVersion: PapyraRelease.version, exportedAt: new Date().toISOString(), count: docs.length, items: [] };
    const state = { blobCount: 0 };
    for (const d of docs) {
      const cleanId = String(d.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const serialized = await serializeValue(d, zip, 'blobs/' + cleanId, state);
      zip.file('docs/' + cleanId + '.json', JSON.stringify(serialized));
      manifest.items.push({ id: d.id, file: 'docs/' + cleanId + '.json', name: d.name, fileKind: fileKind(d), updated: d.updated });
    }
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    if(options.blob)return blob;
    const stamp = new Date().toISOString().slice(0, 10);
    Fieldwork.download(blob, 'Zagros-Office-Sakerhetskopia-' + stamp + '.zip');
    notify('Säkerhetskopierade ' + docs.length + ' dokument som ZIP.');
    return docs.length;
  }
  async function restoreBackupBlob(fileOrBlob) {
    if (!db) throw Error('Lokalt bibliotek är inte tillgängligt.');
    const zip = await JSZip.loadAsync(await fileOrBlob.arrayBuffer(),{checkCRC32:true});
    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) throw Error('Filen är inte en giltig Zagros Office-säkerhetskopia.');
    const manifest = JSON.parse(await manifestFile.async('string'));
    if (manifest.format !== 'zagros-office-backup' || !Array.isArray(manifest.items)) {
      throw Error('Okänt säkerhetskopieformat.');
    }
    const copies = [], ids = new Map();
    for (const meta of manifest.items) {
      const entry = zip.file(meta.file);
      if (!entry || ids.has(meta.id)) throw Error('Ofullständig säkerhetskopia.');
      const full = await deserializeValue(JSON.parse(await entry.async('string')), zip);
      if (!full || full.id!==meta.id || !full.layout || typeof full.html!=='string') throw Error('Ogiltigt dokument.');
      ids.set(meta.id,uid());
      full.id=ids.get(meta.id);full.binding=null;full.autoOriginal=false;
      full.name+=' (återställd)';
      copies.push(full);
    }
    for(const d of copies)for(const link of d.layout.links24||[]){
      link.source=ids.get(link.source)||'';
    }
    await Work24.storeNew(copies);
    notify('Återställde ' + copies.length + ' nya kopior.');
    return copies.length;
  }
  function importBackupZip() {
    const input = node('input');
    input.type = 'file';
    input.accept = '.zip,application/zip';
    input.onchange = protect(async () => {
      const file = input.files[0];
      if (!file) return;
      if (!await confirmModal('Återställ säkerhetskopia?', 'Dokument från ”' + file.name + '” läggs till som nya kopior. Använd bara säkerhetskopior du litar på.', 'Återställ')) return;
      await restoreBackupBlob(file);
    });
    input.click();
  }

  /* ---------- Opt-in Update Check ---------- */
  function checkUpdates() {
    if (window.chrome?.webview) return Work24.updates();
    section('Sök efter uppdateringar');
    body.append(
      node('p', 'Installerad version: Zagros Office ' + PapyraRelease.version + ' (' + PapyraRelease.publisher + ').', 'dlg-note'),
      node('p', 'Zagros Office arbetar lokalt som standard. Du kan aktivera versionskontroller i Projekt och verktyg. Öppna utgivningssidan på GitHub för att se om en ny version finns tillgänglig.'),
      controls(
        button('Kopiera utgivningslänk', protect(async () => {
          await navigator.clipboard?.writeText(RELEASES_URL).catch(() => {});
          notify('Länk kopierad: ' + RELEASES_URL);
        }), undefined, 'copy'),
        button('Öppna GitHub Releases', () => {
          window.open(RELEASES_URL, '_blank', 'noopener');
          dialog.close();
        }, 'primary', 'refresh-cw')
      )
    );
  }

  /* ---------- Version Snapshots / Versionshistorik ---------- */
  function snapshotSummary(snap) {
    if (snap.kind === 'xlsx') {
      const n = snap.layout?.suite?.sheets?.length || 1;
      return n + (n === 1 ? ' blad' : ' blad');
    }
    if (snap.kind === 'pptx') {
      const n = snap.layout?.suite?.slides?.length || 1;
      return n + (n === 1 ? ' bild' : ' bilder');
    }
    const tmp = document.createElement('div');
    tmp.innerHTML = snap.html || '';
    const t = (tmp.textContent || '').trim();
    const w = t ? t.split(/\s+/).filter(Boolean).length : 0;
    return w.toLocaleString('sv-SE') + ' ord';
  }
  async function saveSnapshot(customLabel = '') {
    if (!doc) return null;
    const isSuite = !!doc.layout?.suite;
    const label = String(customLabel || '').trim() || ('Ögonblicksbild ' + new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }));
    const snap = {
      id: uid(),
      time: Date.now(),
      label,
      kind: fileKind(doc),
      name: short($('title').value),
      html: isSuite ? null : ed.innerHTML,
      layout: structuredClone(doc.layout)
    };
    const prev = Array.isArray(doc.snapshots) ? doc.snapshots : [];
    doc.snapshots = [snap, ...prev].slice(0, 20);
    dirty = true;
    if (!db) throw Error('Lokal lagring är inte tillgänglig. Spara filen på datorn.');
    await saveDraft();
    notify('Ögonblicksbild sparad: ' + label);
    return snap;
  }
  async function restoreSnapshot(snapId) {
    if (!doc || !Array.isArray(doc.snapshots)) return false;
    const snap = doc.snapshots.find(s => s.id === snapId);
    if (!snap) return false;
    doc.name = snap.name || doc.name;
    $('title').value = doc.name;
    doc.layout = structuredClone(snap.layout);
    if (doc.layout?.suite) {
      PapyraSuite.commit(structuredClone(doc.layout.suite));
    } else {
      ed.innerHTML = snap.html || '<p><br></p>';
      changed();
      OfficeStudio?.wordPanel?.();
    }
    dirty = true;
    await saveDraft().catch(() => {});
    notify('Återställde versionen ”' + snap.label + '”.');
    return true;
  }
  function openSnapshots() {
    if (!doc) return;
    section('Versionshistorik');
    const note = node('p', 'Spara namngivna ögonblicksbilder av dokumentet lokalt så att du alltid kan hoppa tillbaka till ett tidigare läge.', 'dlg-note');
    const labelIn = Edit.textbox('');
    labelIn.placeholder = 'Namn på ny ögonblicksbild (t.ex. ”Utkast före redigering”)';
    labelIn.setAttribute('aria-label', 'Namn på ögonblicksbild');
    const form = node('form');
    form.style.cssText = 'display:flex;gap:8px;align-items:center;margin:8px 0 12px';
    labelIn.style.flex = '1';
    const saveBtn = button('Spara ögonblicksbild', null, 'primary', 'history');
    saveBtn.type = 'submit';
    form.append(labelIn, saveBtn);
    form.onsubmit = protect(async e => {
      e.preventDefault();
      await saveSnapshot(labelIn.value);
      openSnapshots();
    });
    const list = node('div', undefined, 'snapshot-list');
    const snaps = Array.isArray(doc.snapshots) ? doc.snapshots : [];
    if (!snaps.length) {
      list.append(node('p', 'Inga sparade ögonblicksbilder för det här dokumentet ännu.', 'dlg-note'));
    } else {
      for (const s of snaps) {
        const row = node('div', undefined, 'snapshot-row');
        const info = node('div');
        info.append(node('strong', s.label), node('small', new Date(s.time).toLocaleString('sv-SE') + ' · ' + snapshotSummary(s)));
        const acts = node('div');
        acts.style.cssText = 'display:flex;gap:6px;flex:none';
        acts.append(
          button('Återställ', protect(async () => {
            dialog.close();
            await restoreSnapshot(s.id);
          }), undefined, 'refresh-cw'),
          button('', protect(async () => {
            doc.snapshots = (doc.snapshots || []).filter(x => x.id !== s.id);
            dirty = true;
            await saveDraft().catch(() => {});
            openSnapshots();
          }), undefined, 'trash-2')
        );
        acts.lastChild.title = 'Ta bort ögonblicksbild';
        acts.lastChild.setAttribute('aria-label', 'Ta bort ögonblicksbild');
        row.append(info, acts);
        list.append(row);
      }
    }
    body.append(note, form, list);
    if (doc.recovery?.length) {
      body.append(node('h3','Automatiska återställningspunkter'),
        node('p','Öppna ett tidigare utkast som en fristående kopia. Originalet ligger kvar.', 'dlg-note'));
      for (const point of doc.recovery) {
        const row = node('div', undefined, 'snapshot-row recovery-row');
        const info = node('div');
        info.append(node('strong',new Date(point.time).toLocaleString('sv-SE')),
          node('small',snapshotSummary(point)));
        row.append(info, button('Öppna kopia', protect(async () => {
          const copy = makeDoc(point.name+' – återställd',point.html);
          copy.layout = structuredClone(point.layout);
          for (const key of ['suiteSource','suiteAssets','slideMediaVersion','odfSource','odfFormat','wordSource','externalWord','fileWarnings']) {
            if (doc[key] != null) copy[key] = structuredClone(doc[key]);
          }
          dialog.close();
          await addDoc(copy);
        }), undefined,'copy'));
        body.append(row);
      }
    }
    labelIn.focus();
  }

  /* ---------- Keyboard Shortcuts Cheat Sheet (Ctrl+/) ---------- */
  function openShortcuts() {
    section('Kortkommandon i Zagros Office');
    const groups = [
      ['Globalt', [
        ['Kommandopalett', 'Ctrl+K'],
        ['Zagros-assistenten', 'Ctrl+Skift+M'],
        ['Kortkommandon', 'Ctrl+/'],
        ['Spara / Spara som', 'Ctrl+S / Ctrl+Skift+S'],
        ['Öppna fil', 'Ctrl+O'],
        ['Skriv ut / PDF', 'Ctrl+P'],
        ['Sök och ersätt', 'Ctrl+H'],
        ['Ångra / Gör om', 'Ctrl+Z / Ctrl+Y']
      ]],
      ['Skriv', [
        ['Snabbinfoga block (rubrik, checklista, /symbol)', '/ på tom rad'],
        ['Flytta stycke uppåt eller nedåt', 'Alt + ↑ / ↓'],
        ['Svävande formateringsrad', 'Markera text'],
        ['Kontextuell tabellrad (+ rad/kolumn)', 'Klicka i en tabell'],
        ['Markdown-rubriker & listor', '#  ##  -  > + Mellanslag'],
        ['Fet / Kursiv / Understruken', 'Ctrl+B / I / U']
      ]],
      ['Kalkyl', [
        ['Formel & autokomplettering', '= i cell'],
        ['Klistra in endast värden', 'Ctrl+Skift+V'],
        ['Gå till datakant / markera dit','Ctrl / Ctrl+Skift + pil'],
        ['Växla absolut cellreferens i formel','F4'],
        ['Redigera markerad cell', 'F2'],
        ['Utöka markering', 'Skift + Piltangenter'],
        ['Fet / Kursiv / Understruken', 'Ctrl+B / I / U'],
        ['Bladmeny (byt namn, duplicera)', 'Högerklick på bladflik']
      ]],
      ['Presentera', [
        ['Flytta bild i bildlistan', 'Ctrl + ↑ / ↓'],
        ['Duplicera bild i bildlistan', 'Ctrl+D'],
        ['Starta bildspel', 'F5'],
        ['Laserpekare / Ritpenna', 'L / P (i bildspel)'],
        ['Rensa ritning / Mörklägg', 'C / B (i bildspel)'],
        ['Rotera i 15°-steg', 'Skift + Dra rotationshandtag'],
        ['Fri placering utan stödlinjer', 'Alt + Dra objekt']
      ]]
    ];
    const grid = node('div', undefined, 'shortcuts-grid');
    for (const [title, rows] of groups) {
      const card = node('section', undefined, 'shortcuts-card');
      card.append(node('h3', title));
      const dl = node('dl');
      for (const [desc, keys] of rows) {
        const row = node('div', undefined, 'sc-row');
        row.append(node('span', desc), node('kbd', keys));
        dl.append(row);
      }
      card.append(dl);
      grid.append(card);
    }
    body.append(grid);
  }

  /* ---------- Unified Command Palette (Ctrl+K) ---------- */
  function collectPaletteItems() {
    const mode = document.body.dataset.office || 'word';
    const items = [];
    const add = (label, meta, glyph, run, scope = 'Kommandon') => {
      const name = label.toLocaleLowerCase('sv');
      items.push({label, meta, glyph, run, scope, name, search: name + ' ' + meta.toLocaleLowerCase('sv')});
    };

    // Core workspace & cross-suite actions
    add(Zagros2512.names.backstage, 'Arkiv · Alt+Skift+F', 'backstage2512', () => Zagros2512.backstage('info'));
    add('Zagros-assistenten','Lokala verktyg · Ctrl+Skift+M','wand',()=>ZagrosPro.assist());
    add('Kontrollera Office-fil','Förhandsgranska export · DOCX, XLSX, PPTX','check-square',()=>ZagrosPro.verify());
    add('Anpassa arbetsytan','Utseende · Storlek och färgtema','palette',()=>ZagrosPro.settings());
    add('Växla färgtema (ljust / mörkt)', 'Utseende · Tema', effectiveTheme() === 'dark' ? 'sun' : 'moon', toggleTheme);
    add('Välj färgtema (Mörkt / Ljust / System)', 'Utseende · Tema', 'monitor', chooseTheme);
    add('Versionshistorik (spara / återställ ögonblicksbild)', 'Arkiv · Historik', 'history', openSnapshots);
    add('Kortkommandon (Ctrl+/)', 'Hjälp · Genvägar', 'keyboard', openShortcuts);
    add(storedProfile() === 'clean' ? 'Visa alla verktyg (standardprofil)' : 'Aktivera ren skrivvy (fokusprofil)', 'Arbetsprofil', 'layout-template', toggleWorkProfile);
    add('Exportera som PDF …', 'Arkiv · Utskrift', 'printer', () => PapyraFiles.exportPdf());
    add('Spara fil', 'Arkiv · Ctrl+S', 'download', () => saveFile(false));
    add('Spara som …', 'Arkiv · Ctrl+Shift+S', 'copy', () => saveFile(true));
    add('Öppna fil från datorn', 'Arkiv · Ctrl+O', 'folder-open', () => PapyraFiles.pick());
    add('Nytt textdokument', 'Skriv', 'file-text', () => $('new').click());
    add('Språk / Sprog', 'Zagros Office', 'type', Zagros259.language);
    add('Mallgalleri', 'Zagros Office', 'layout-grid', () => Zagros258.open(fileKind(doc)));
    add('Nytt kalkylblad', 'Kalkyl', 'table-2', () => $('new-xlsx').click());
    add('Ny presentation', 'Presentera', 'panels-top-left', () => $('new-pptx').click());
    add('Öppna dokumentbiblioteket & mallar', 'Bibliotek · Mallar', 'folder-open', () => $('suiteIdentity').click());
    add('Säkerhetskopiera hela biblioteket (ZIP)', 'Säkerhetskopia · Backup', 'archive', exportBackupZip);
    add('Återställ säkerhetskopia (ZIP)', 'Säkerhetskopia · Import', 'upload', importBackupZip);
    add('Sök efter uppdateringar', 'Zagros Office ' + PapyraRelease.version, 'refresh-cw', checkUpdates);

    if (mode === 'word') {
      add(Zagros2512.names.reviewPane, 'Skriv · Granska', 'list-tree', () => Zagros2512.reviewPane());
      add(Zagros2512.names.goTo + ' (Ctrl+G)', 'Skriv · Navigering', 'arrow-right', () => Zagros2512.goTo());
      add(Zagros2512.names.dropCap, 'Skriv · Infoga', 'dropcap2512', () => Zagros2512.dropCap());
      add(Zagros2512.names.dateTime, 'Skriv · Infoga', 'calendar-days', () => Zagros2512.insertDateTime());
      add(Zagros2512.names.signature, 'Skriv · Infoga', 'signature2512', () => Zagros2512.insertSignatureLine());
      add('Webblayout', 'Skriv · Visa', 'webView2512', () => Zagros2512.setWordView('web'));
      add('Utskriftslayout', 'Skriv · Visa', 'file-text', () => Zagros2512.setWordView('print'));
      add('Symboler & emoji', 'Skriv · Infoga', 'smile', () => window.WriterPro?.openSymbolPicker());
      add('Vattenstämpel på sidan', 'Skriv · Design', 'droplet', () => window.WriterPro?.openWatermarkDialog());
      add('Sidfärg (pappersbakgrund)', 'Skriv · Design', 'palette', () => window.WriterPro?.openPageColorDialog());
      add('Spalter: 2 spalter (tidningslayout)', 'Skriv · Sidlayout', 'columns-3', () => window.WriterPro?.setColumns(2));
      add('Spalter: 3 spalter', 'Skriv · Sidlayout', 'columns-3', () => window.WriterPro?.setColumns(3));
      add('Spalter: 1 spalt (standard)', 'Skriv · Sidlayout', 'columns-3', () => window.WriterPro?.setColumns(1));
      add('Läs upp högt (talsyntes)', 'Skriv · Granska', 'volume-2', () => window.WriterPro?.startReadAloud());
      add('Infoga checklista', 'Skriv · Block', 'check-square', () => window.WriterPro?.insertChecklist());
      add('Infoga faktaruta (Information)', 'Skriv · Block', 'info', () => window.WriterPro?.insertCallout('info'));
      add('Infoga faktaruta (Tips)', 'Skriv · Block', 'sparkles', () => window.WriterPro?.insertCallout('tip'));
      add('Infoga faktaruta (Varning)', 'Skriv · Block', 'shield-check', () => window.WriterPro?.insertCallout('warn'));
      add('Infoga kodblock', 'Skriv · Block', 'code', () => window.WriterPro?.insertCodeBlock());
      add('Infoga innehållsförteckning (TOC)', 'Skriv · Referenser', 'list-tree', () => window.WriterPro?.insertToc());
      add('Sätt ordmål för dokumentet', 'Skriv · Mål', 'target', () => window.WriterPro?.setWordGoal());
      add('Växla skrivmaskinsläge (centrerad markör)', 'Skriv · Visa', 'align-center', () => window.WriterPro?.toggleTypewriter());
      add('Sök och ersätt i dokumentet', 'Skriv · Ctrl+H', 'search', () => findDialog('replace'));
      add('Stavningskontroll', 'Skriv · Granska', 'spell-check', () => $('spell').click());
      add('Exportera som Markdown (.md)', 'Skriv · Export', 'file-type', () => Edit.execute('mdExport'));
      add('Dokumentstatistik', 'Skriv · Ord & tecken', 'list', () => $('stats').click());
      add(Zagros2510.names.word,'Skriv','file-text',Zagros2510.reading);
      add('Tabell till Kalkyl', 'Skriv', 'table-2', () => Zagros259.toBook());
      add('Fyll i fält', 'Skriv · Infoga', 'fields257', () => Zagros258.fill());
      add('Fältmallar', 'Skriv · Infoga', 'fields257', () => Zagros257.templates());
      add('Jämför texter', 'Skriv · Granska', 'compare256', () => Zagros256.compare());
      add('Bildspel från text', 'Skriv · Infoga', 'slide-play', () => Zagros255.fromText());
      add('Ordna avsnitt', 'Skriv · Referenser', 'list-tree', () => Zagros254.sections());
      add('Försättsblad', 'Skriv · Infoga', 'file-text', () => Zagros253.cover());
      add('Läs med radfokus', 'Skriv · Visa', 'book-open', () => Zagros252.reader());
      add('Fokusläge', 'Skriv · Visa', 'scan', () => $('focus').click());
      if (typeof WriterProductivity !== 'undefined') {
        for (const e of WriterProductivity.entries) {
          add(e.label, 'Skriv · ' + e.group, 'star', () => e.run(Edit.current()), 'Verktyg');
        }
      }
    } else if (mode === 'xlsx') {
      add(Zagros2512.names.goalSeek, 'Kalkyl · Data', 'goalseek2512', () => Zagros2512.goalSeek());
      add(Zagros2512.names.multiSort, 'Kalkyl · Data', 'list-ordered', () => Zagros2512.multiSort());
      add(Zagros2512.names.subtotals, 'Kalkyl · Data', 'subtotal2512', () => Zagros2512.subtotals());
      add(Zagros2512.names.tracePrec, 'Kalkyl · Formler', 'trace2512', () => Zagros2512.tracePrecedents());
      add(Zagros2512.names.traceDep, 'Kalkyl · Formler', 'trace2512', () => Zagros2512.traceDependents());
      add(Zagros2512.names.showFormulas, 'Kalkyl · Formler', 'code', () => Zagros2512.toggleFormulas());
      add('Fokuscell', 'Kalkyl · Visa', 'target', () => Zagros252.toggleCell());
      add('Skapa pivottabell (gruppera data)', 'Kalkyl · Data', 'pivot', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).pivotTable(); });
      add(Zagros2510.names.xlsx,'Kalkyl','search',()=>Zagros2510.duplicates());
      add('Rapport till Skriv', 'Kalkyl', 'file-text', () => Zagros259.toWriter());
      add('Jämför scenarier', 'Kalkyl · Data', 'chart-no-axes-column', () => Zagros258.scenarios());
      add('Fyll serie', 'Kalkyl · Data · tal och datum', 'series257', () => Zagros257.series());
      add('Kolumnöversikt', 'Kalkyl · Data', 'chart-no-axes-column', () => Zagros256.profile());
      add('Tabellstilar', 'Kalkyl · Data', 'table-2', () => Zagros255.table());
      add('Datakort', 'Kalkyl · Data', 'table-2', () => Zagros254.records());
      add('Snabbanalys', 'Kalkyl · Data', 'activity', () => Zagros253.analysis());
      add('Ta bort dubbletter', 'Kalkyl · Data', 'copy-x', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).removeDuplicates(); });
      add('Text till kolumner (dela text)', 'Kalkyl · Data', 'split', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).textToColumns(); });
      add('Transponera markering (rader ↔ kolumner)', 'Kalkyl · Data', 'repeat', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).transpose(); });
      add('Klistra in endast värden (Ctrl+Skift+V)', 'Kalkyl · Start', 'clipboard-list', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).pasteValues(); });
      add('Cellstilar (snabbformat)', 'Kalkyl · Start', 'wand', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).cellStyles(); });
      add('Minidiagram (Sparkline) i cell', 'Kalkyl · Infoga', 'activity', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).sparkline(); });
      add('Datavalidering (rullgardinslista / intervall)', 'Kalkyl · Data', 'shield-check', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).validation(); });
      add('Namngivna områden', 'Kalkyl · Formler', 'tag', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).namedRanges(); });
      add('Villkorsstyrd formatering (datastapel / färgskala)', 'Kalkyl · Start', 'highlighter', () => { const api = OfficeStudio.sheetApi?.(); if (api) SheetCommands.create(api).rule(); });
      add('Sök och ersätt i arbetsboken', 'Kalkyl · Ctrl+H', 'search', () => SheetUI.find('replace'));
      add('Exportera blad som CSV', 'Kalkyl · Export', 'file-type', () => {
        const b = doc.layout.suite;
        PapyraFiles.exportCsv(b, b.sheets[SheetUI.activeIndex?.() || 0] || b.sheets[0]);
      });
      if (typeof SheetProductivity !== 'undefined') {
        for (const e of SheetProductivity.entries) {
          add(e.label, 'Kalkyl · ' + e.group, 'table-2', () => {
            const api = OfficeStudio.sheetApi?.();
            if (api) return e.run(api);
          }, 'Verktyg');
        }
      }
    } else if (mode === 'pptx') {
      add(Zagros2512.names.smartArt, 'Presentera · Infoga', 'smartart2512', () => Zagros2512.smartArt());
      add(Zagros2512.names.animations, 'Presentera · Bildspel', 'animate2512', () => Zagros2512.animations());
      add(Zagros2512.names.slideComments, 'Presentera · Visa', 'notebook-pen', () => Zagros2512.slideComments());
      add(Zagros2512.names.rehearse, 'Presentera · Bildspel', 'rehearse2512', () => Zagros2512.rehearseTimings());
      add('Infoga tabell på presentationsbild', 'Presentera · Infoga', 'table-2', () => SlideUI.addTableDialog());
      add('Visa / dölj stödrutnät på bilden', 'Presentera · Visa', 'grid', () => SlideUI.toggleGrid());
      add('Bildsorterare (Light Table / Rutnätsvy)', 'Presentera · Visa', 'layout-grid', () => SlideUI.toggleLightTable());
      add('Sidmall & bildnummer (sidfot)', 'Presentera · Design', 'tag', () => SlideUI.masterDialog());
      add('Kontrollera presentationen', 'Presentera · Visa', 'check-square', () => SlideUI.reviewDeck());
      add(Zagros2510.names.pptx,'Presentera','layout-grid',Zagros2510.chapters);
      add('Talarkort i Skriv', 'Presentera', 'file-text', () => Zagros259.speaker());
      add('Bilder från mall', 'Presentera · Infoga', 'layout-grid', () => Zagros258.insertSlides());
      add('Egna bildspel', 'Presentera · Bildspel', 'shows257', () => Zagros257.shows());
      add('Nedräkning', 'Presentera · Bildspel', 'timer256', () => Zagros256.timerSetup());
      add('Klickbar agenda', 'Presentera · Infoga', 'list-tree', () => Zagros255.agenda());
      add('Åhörarkopior', 'Presentera · Bildspel', 'printer', () => Zagros254.handouts());
      add('Starta med bildöversikt', 'Presentera · Bildspel', 'layout-grid', () => SlideUI.presentFrom(0,{overview:true}));
      add('Starta bildspel från aktuell bild', 'Presentera · F5', 'slide-play', () => SlideUI.present());
      add('Föredragshållarvy med talaranteckningar och timer', 'Presentera · Bildspel', 'monitor', () => SlideUI.presentFrom(SlideUI.toolsContext().index(), { presenter: true, curtain: true, jump: true }));
      add('Sök och ersätt i presentationen', 'Presentera · Ctrl+H', 'search', () => SlideUI.find('replace'));
      if (typeof SlideProductivity !== 'undefined') {
        for (const e of SlideProductivity.entries) {
          add(e.label, 'Presentera · ' + e.group, 'panels-top-left', () => e.run(SlideUI.toolsContext()), 'Verktyg');
        }
      }
    }

    // All local documents
    if (typeof library !== 'undefined' && Array.isArray(library)) {
      for (const d of library) {
        const kind = fileKind(d);
        const typeLabel = documentTypes[kind]?.label || 'Dokument';
        add(d.name, 'Dokument · ' + typeLabel, documentTypes[kind]?.glyph || 'file-text', () => choose(d.id), 'Dokument');
      }
    }
    return items;
  }

  function openCommandPalette() {
    const items = collectPaletteItems();
    section('Kommandopalett');
    const wrap = node('div', undefined, 'cmd-palette');
    const input = node('input');
    input.type = 'search';
    input.placeholder = 'Skriv ett kommando, verktyg eller dokumentnamn …';
    input.setAttribute('aria-label', 'Sök kommandon, verktyg och dokument');
    const filters = node('div', undefined, 'palette-scopes');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Sök i');
    const list = node('div', undefined, 'cmd-palette-list');
    list.id = 'workspaceResults';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Sökresultat');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'true');
    const total = node('span');
    total.setAttribute('role', 'status');
    const hint = node('p', 'Välj med ↑ ↓ och öppna med Enter.', 'dlg-note');
    wrap.append(input, filters, list, hint);
    const recent=Zagros257.palette(wrap,items,runItem);
    body.append(wrap);
    let scope = 'Alla', filtered = [], activeIdx = -1;
    for (const label of ['Alla', 'Kommandon', 'Verktyg', 'Dokument']) {
      const filter = button(label, () => {
        scope = label;
        search();
        input.focus();
      });
      filters.append(filter);
    }
    filters.append(total);

    function runItem(entry) {
      if (!entry) return;
      recent.remember(entry);
      dialog.close();
      protect(entry.run)();
    }
    function select(index, scroll) {
      const previous = list.children[activeIdx];
      if (previous) {
        previous.classList.remove('active');
        previous.setAttribute('aria-selected', 'false');
      }
      activeIdx = index;
      const option = list.children[index];
      option.classList.add('active');
      option.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.id);
      if (scroll) option.scrollIntoView({block:'nearest'});
    }
    function appendResults() {
      const first = list.children.length;
      for (const [offset, entry] of filtered.slice(first, first + 50).entries()) {
        const index = first + offset;
        const row = button('', () => runItem(entry), 'cmd-palette-item', entry.glyph);
        row.id = 'result-' + index;
        row.tabIndex = -1;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', 'false');
        row.setAttribute('aria-setsize', filtered.length);
        row.setAttribute('aria-posinset', index + 1);
        row.append(node('span', entry.label, 'cmd-title'), node('span', entry.meta, 'cmd-meta'));
        row.onpointermove = () => { if (index !== activeIdx) select(index, false); };
        list.append(row);
      }
    }
    function search() {
      for (const filter of filters.querySelectorAll('button')) {
        filter.setAttribute('aria-pressed', String(filter.textContent === scope));
      }
      const query = input.value.trim().toLocaleLowerCase('sv');
      const terms = query.split(/\s+/).filter(Boolean);
      recent.filter(scope,query);
      filtered = items.filter(item => (scope === 'Alla' || scope === item.scope) &&
        terms.every(term => item.search.includes(term)));
      if (query) {
        const rank = item => item.name === query ? 0 : item.name.startsWith(query) ? 1 :
          item.name.includes(query) ? 2 : 3;
        filtered.sort((a,b) => rank(a) - rank(b));
      }
      total.textContent = filtered.length + (filtered.length === 1 ? ' träff' : ' träffar');
      list.replaceChildren();
      list.scrollTop = 0;
      activeIdx = -1;
      input.removeAttribute('aria-activedescendant');
      if (!filtered.length) {
        list.append(node('p', 'Inga träffar. Prova ett annat sökord eller välj Alla.', 'dlg-note'));
        return;
      }
      appendResults();
      select(0, false);
    }
    list.onscroll = () => {
      if (list.scrollTop + list.clientHeight >= list.scrollHeight - 80) appendResults();
    };
    input.oninput = search;
    input.onkeydown = event => {
      if (!event.isComposing && event.key === 'Escape') {
        event.preventDefault();
        dialog.close();
        return;
      }
      if (event.isComposing || !filtered.length) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        runItem(filtered[activeIdx]);
      }
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const next = (activeIdx + direction + filtered.length) % filtered.length;
      while (next >= list.children.length) appendResults();
      select(next, true);
    };
    search();
    input.focus();
  }
  $('workspaceSearch').onclick = openCommandPalette;

  // Global Ctrl+K (Spotlight Command Palette) & Ctrl+/ (Keyboard Shortcuts)
  window.addEventListener('keydown', e => {
    if (e.isComposing || document.querySelector('.slide-show')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (dialog.open && body.querySelector('.cmd-palette')) { dialog.close(); return; }
      openCommandPalette();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === '/' || e.code === 'Slash')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (dialog.open && body.querySelector('.shortcuts-grid')) { dialog.close(); return; }
      openShortcuts();
    }
  }, true);

  /* ---------- Live Save Indicator Dot (Saved = Green / Saving = Amber) ---------- */
  function installSaveDotSync() {
    const sync = () => {
      const el = $('saveStatus');
      const txt = (el?.textContent || '').toLocaleLowerCase('sv');
      if (el) el.title = el.textContent;
      const isDirty = (typeof dirty !== 'undefined' && !!dirty) || /sparar|osparade|väntar/.test(txt);
      document.body.classList.toggle('doc-dirty', isDirty);
    };
    const el = $('saveStatus');
    if (el) new MutationObserver(sync).observe(el, { childList: true, characterData: true, subtree: true });
    document.addEventListener('documentedited', sync);
    document.addEventListener('draftmounted', sync);
    sync();
  }

  // Initialize on load
  applyTheme();
  applyProfile();
  installMarkdownShortcuts();
  installSaveDotSync();
  // Refresh word sidebar favorites once enhancements module loads
  if (typeof OfficeStudio !== 'undefined' && document.body.dataset.office === 'word') {
    OfficeStudio.wordPanel?.();
  }

  return {
    getTheme: effectiveTheme,
    setTheme,
    toggleTheme,
    chooseTheme,
    getWorkProfile: storedProfile,
    toggleWorkProfile,
    toggleProfile: toggleWorkProfile,
    openCommandPalette,
    openPalette: openCommandPalette,
    openSnapshots,
    saveSnapshot,
    restoreSnapshot,
    openShortcuts,
    exportBackupZip,
    importBackupZip,
    restoreBackupBlob,
    checkUpdates,
    renderFavorites
  };
})();
window.ZagrosEnhancements = ZagrosEnhancements;

