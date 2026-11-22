'use strict';
const Companion = (() => {
  const {
    input,
    select,
    integer,
    ask,
    items,
    tuples,
    check,
    numeric,
    fmt,
    count,
    grid,
    p,
    h,
    insert,
    sheet,
    shuffled,
    sequence,
    date,
    iso,
    matrix,
    tables,
    paragraphs,
    results,
    download,
  } = Fieldwork;
  const groups = {};
  let group;
  function category(title) {
    group = title;
    commandCatalog[group] = groups[group] = [];
  }
  function tool(id, title, run, allowed) {
    const key = 'workroom-' + id;
    groups[group].push([key, title]);
    Edit.add(key, run, allowed);
  }
  const total = (xs) => xs.reduce((s, x) => s + x, 0);
  const avg = (xs) => total(xs) / xs.length;
  function buckets(rows, key) {
    const out = new Map();
    for (const row of rows) {
      const k = key(row);
      if (!out.has(k)) out.set(k, []);
      out.get(k).push(row);
    }
    return out;
  }
  function quantile(values, q) {
    const a = values.slice().sort((x, y) => x - y),
      pos = (a.length - 1) * q,
      i = Math.floor(pos);
    return a[i] + (a[Math.ceil(pos)] - a[i]) * (pos - i);
  }
  const tableContext = (c) => !!c.cell;
  function stat(id, title, fields, calculate) {
    tool(id, title, (c) => tables(c, title, fields, calculate), tableContext);
  }
  const groupValue = (col) => [col('Gruppera efter'), col('Tal att analysera', 1)];
  const valueField = (col) => [col('Kolumn med tal', 1)];
  function byGroup(name, reduce) {
    return (head, rows, k, v) => [
      [head[k], name],
      [...buckets(rows, (r) => r[k])].map(([key, rs]) => [key, fmt(reduce(rs.map((r) => numeric(r[v]))))]),
    ];
  }
  category('Statistik');
  stat(
    'groupmedian',
    'Median per grupp',
    groupValue,
    byGroup('Median', (xs) => quantile(xs, 0.5)),
  );
  stat('groupmean', 'Medelvärde per grupp', groupValue, byGroup('Medelvärde', avg));
  stat('quartiles', 'Kvartiler och kvartilavstånd', valueField, (head, rows, v) => {
    const a = rows.map((r) => numeric(r[v])),
      q1 = quantile(a, 0.25),
      q3 = quantile(a, 0.75);
    return [
      ['Kolumn', 'Nedre kvartil', 'Median', 'Övre kvartil', 'Kvartilavstånd'],
      [[head[v], ...[q1, quantile(a, 0.5), q3, q3 - q1].map(fmt)]],
    ];
  });
  stat(
    'intervals',
    'Frekvenstabell med klassintervall',
    (col) => [...valueField(col), integer('Antal intervall', 5, 2, 30)],
    (head, rows, v, n) => {
      const xs = rows.map((r) => numeric(r[v])),
        lo = Math.min(...xs),
        hi = Math.max(...xs);
      if (lo === hi) return [[head[v], 'Antal'], [[fmt(lo), xs.length]]];
      const step = (hi - lo) / n,
        f = Array(+n).fill(0);
      for (const x of xs) f[Math.min(n - 1, Math.floor((x - lo) / step))]++;
      return [
        [head[v], 'Antal'],
        f.map((v, i) => [
          '[' + fmt(lo + i * step) + '; ' + fmt(lo + (i + 1) * step) + (i === +n - 1 ? ']' : ')'),
          v,
        ]),
      ];
    },
  );
  stat('rankties', 'Rangordna tal med delad placering', valueField, (head, rows, v) => {
    const xs = rows.map((r) => numeric(r[v])),
      ranks = new Map();
    xs.slice()
      .sort((a, b) => b - a)
      .forEach((x, i) => {
        if (!ranks.has(x)) ranks.set(x, i + 1);
      });
    return [[...head, 'Placering'], rows.map((r, i) => [...r, ranks.get(xs[i])])];
  });
  stat('percenttotal', 'Varje rads andel av kolumnsumman', valueField, (head, rows, v) => {
    const a = rows.map((r) => numeric(r[v]));
    check(a.every((x) => x >= 0) && total(a) > 0, 'Välj icke-negativa värden med en positiv summa.');
    const sum = total(a);
    return [[...head, 'Andel av summan'], rows.map((r, i) => [...r, fmt((100 * a[i]) / sum) + ' %'])];
  });
  stat('previous', 'Förändring från föregående rad', valueField, (head, rows, v) => {
    const a = rows.map((r) => numeric(r[v]));
    return [[...head, 'Förändring'], rows.map((r, i) => [...r, i ? fmt(a[i] - a[i - 1]) : '—'])];
  });
  stat(
    'weightedmean',
    'Viktat medelvärde från två kolumner',
    (col) => [col('Värde', 1), col('Vikt', 2)],
    (head, rows, v, w) => {
      const weights = rows.map((r) => numeric(r[w]));
      check(
        weights.every((x) => x >= 0) && total(weights) > 0,
        'Vikterna behöver vara minst noll och ha en positiv summa.',
      );
      return [
        ['Kolumn', 'Summa vikter', 'Viktat medelvärde'],
        [
          [
            head[v],
            fmt(total(weights)),
            fmt(total(rows.map((r, i) => numeric(r[v]) * weights[i])) / total(weights)),
          ],
        ],
      ];
    },
  );
  stat(
    'fillrate',
    'Ifyllnadsgrad per kolumn',
    () => [],
    (head, rows) => [
      ['Kolumn', 'Ifyllda', 'Tomma', 'Ifyllnadsgrad'],
      head.map((v, i) => {
        const n = rows.filter((r) => r[i]).length;
        return [v, n, rows.length - n, fmt((100 * n) / rows.length) + ' %'];
      }),
    ],
  );
  stat('spread', 'Standardavvikelse för hela gruppen', valueField, (head, rows, v) => {
    const a = rows.map((r) => numeric(r[v])),
      mean = avg(a);
    return [
      ['Kolumn', 'Antal', 'Medelvärde', 'Standardavvikelse'],
      [[head[v], a.length, fmt(mean), fmt(Math.sqrt(avg(a.map((x) => (x - mean) ** 2))))]],
    ];
  });

  category('Omforma tabeller');
  const reshape = stat;
  function joinSource(c, title, missing) {
    const [lh, ...left] = matrix(c),
      current = c.cell.closest('table'),
      others = [...ed.querySelectorAll('table')].filter(
        (t) => t !== current && t.rows.length > 1 && t.rows[0].cells.length,
      );
    check(others.length, 'Lägg först till en andra tabell i dokumentet.');
    const colopts = (head) => head.map((s, i) => [String(i), i + 1 + '. ' + s]);
    const target = select(
      'Jämför med tabell',
      others.map((t, i) => [
        String(i),
        'Tabell ' +
          ([...ed.querySelectorAll('table')].indexOf(t) + 1) +
          ' · ' +
          t.rows[0].innerText.trim().slice(0, 50),
      ]),
    );
    const right = select('Nyckel i den andra tabellen', []);
    function update() {
      right[1].replaceChildren(
        ...colopts([...others[+target[1].value].rows[0].cells].map((c) => c.textContent)).map(
          ([id, s]) => new Option(s, id),
        ),
      );
    }
    update();
    target[1].onchange = update;
    ask(
      title,
      [target, select('Nyckel i aktuell tabell', colopts(lh)), right],
      (idx, l, r) => {
        const [rh, ...rows] = matrix({ cell: others[idx].rows[0].cells[0] }),
          map = buckets(
            rows.filter((row) => row[r]),
            (row) => row[r],
          );
        if (missing) {
          insert(
            c,
            h(title),
            grid(
              lh,
              left.filter((row) => !map.has(row[l])),
            ),
          );
          return;
        }
        const result = [];
        for (const row of left) {
          for (const match of map.get(row[l]) || [rh.map(() => '')]) {
            result.push([...row, ...match.filter((_, i) => i !== +r)]);
            check(result.length <= 2000, 'Kopplingen ger över 2 000 rader. Välj en mer specifik nyckel.');
          }
        }
        insert(c, h(title), grid([...lh, ...rh.filter((_, i) => i !== +r)], result));
      },
      'Infoga resultat',
    );
  }
  tool(
    'leftjoin',
    'Koppla ihop två tabeller med en nyckel',
    (c) => joinSource(c, 'Koppla ihop tabeller', false),
    tableContext,
  );
  tool(
    'antijoin',
    'Hitta rader som saknar match i en annan tabell',
    (c) => joinSource(c, 'Rader utan match', true),
    tableContext,
  );
  tool(
    'segments',
    'Dela en lång tabell med upprepade rubriker',
    (c) => {
      const [head, ...rows] = matrix(c);
      ask(
        'Dela upp tabellen',
        [integer('Datarader per del', 5, 1, 200)],
        (n) => {
          const out = [];
          for (let i = 0; i < rows.length; i += +n)
            out.push(h('Del ' + (out.length / 2 + 1)), grid(head, rows.slice(i, i + +n)));
          insert(c, ...out);
        },
        'Infoga deltabeller',
      );
    },
    tableContext,
  );
  reshape(
    'sample',
    'Ta ett systematiskt urval av tabellrader',
    () => [integer('Ta var n:e rad', 2, 1, 500), integer('Börja på datarad', 1, 1, 500)],
    (head, rows, n, start) => {
      check(+start <= rows.length, 'Startraden ligger utanför tabellen.');
      return [head, rows.filter((_, i) => i >= start - 1 && (i - start + 1) % n === 0)];
    },
  );
  reshape(
    'pickcols',
    'Välj och ordna om kolumner efter nummer',
    () => [input('Kolumnnummer i önskad ordning', '2, 1')],
    (head, rows, s) => {
      const ns = s.split(',').map((x) => count(x) - 1);
      check(
        ns.every((i) => i >= 0 && i < head.length) && new Set(ns).size === ns.length,
        'Välj befintliga kolumnnummer en gång var.',
      );
      const pick = (r) => ns.map((i) => r[i]);
      return [pick(head), rows.map(pick)];
    },
  );
  reshape(
    'carry',
    'Fyll tomma celler med föregående värde',
    (col) => [col('Fyll i kolumn')],
    (head, rows, k) => {
      let last = '';
      return [
        head,
        rows.map((r) => {
          const a = [...r];
          if (a[k]) last = a[k];
          else a[k] = last;
          return a;
        }),
      ];
    },
  );
  reshape(
    'customsort',
    'Sortera en kolumn efter en egen ordlista',
    (col) => [
      col('Kolumn'),
      input('Prioritetsordning, en per rad', 'Måndag\nTisdag\nOnsdag\nTorsdag\nFredag', true),
    ],
    (head, rows, k, order) => {
      const rank = new Map(items(order).map((s, i) => [s.toLocaleLowerCase('sv'), i]));
      const get = (r) => rank.get(r[k].toLocaleLowerCase('sv')) ?? Infinity;
      return [head, rows.slice().sort((a, b) => get(a) - get(b))];
    },
  );
  reshape(
    'multi',
    'Räkna svar där en cell innehåller flera val',
    (col) => [col('Svarskolumn'), input('Avgränsare', ';')],
    (head, rows, k, sep) => {
      check(sep, 'Ange en avgränsare.');
      const freq = new Map();
      for (const r of rows)
        for (const s of new Set(
          r[k]
            .split(sep)
            .map((x) => x.trim())
            .filter(Boolean),
        ))
          freq.set(s, (freq.get(s) || 0) + 1);
      return [['Svar', 'Antal rader'], [...freq].sort((a, b) => b[1] - a[1])];
    },
  );
  tool(
    'recordcards',
    'Gör redigerbara registerkort av tabellrader',
    (c) => {
      const [head, ...rows] = matrix(c);
      insert(
        c,
        ...rows.flatMap((r, i) => [node('h3', 'Post ' + (i + 1)), ...head.map((s, j) => p(s + ': ' + r[j]))]),
      );
    },
    tableContext,
  );
  reshape(
    'rowid',
    'Lägg till löpnummer med eget prefix',
    () => [
      input('Prefix', 'P-'),
      integer('Första nummer', 1, 0, 999999),
      integer('Minsta antal siffror', 3, 1, 9),
    ],
    (head, rows, pre, n, width) => [
      ['ID', ...head],
      rows.map((r, i) => [pre + String(+n + i).padStart(+width, '0'), ...r]),
    ],
  );

  category('Svensk typografi');
  function typefix(id, title, format) {
    tool(id, title, (c) => Edit.changeText(c, format), Edit.selected);
  }
  typefix('currency', 'Skriv om prisnotation med kolon till kronor', (s) =>
    s.replace(/(\d)[ \t]*:[–-](?!\d)/g, '$1\u00a0kr'),
  );
  typefix('thousands', 'Gruppera stora heltal med fasta mellanslag', (s) =>
    s.replace(/(?<![\p{L}\d.,:\/-])\d{5,}(?![\p{L}\d.,:\/-])/gu, (x) =>
      x.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'),
    ),
  );
  typefix('arcminutes', 'Sätt bågminuter och bågsekunder i koordinater', (s) =>
    s.replace(/(\d{1,3}°\s*\d{1,2})['’](\s*\d{1,2}(?:[.,]\d+)?)["”]/g, '$1′$2″'),
  );
  typefix('apostrophes', 'Använd typografisk apostrof i ord', (s) => s.replace(/(\p{L})'(?=\p{L})/gu, '$1’'));
  typefix('chemistry', 'Sänk siffrorna i vanliga kemiska formler', (s) =>
    s.replace(/(?<![\p{L}\d])(?:H2O2|H2O|CO2|O2|N2|H2|CH4|NH3|Na2CO3|CaCO3|H2SO4)(?![\p{L}\d])/gu, (x) =>
      x.replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]),
    ),
  );
  typefix('powers', 'Sätt area- och volymenheter med exponent', (s) =>
    s.replace(/(?<!\p{L})((?:k|c|m|d)?m)\^?([23])(?![\p{L}\d])/gu, (_, u, n) => u + (n === '2' ? '²' : '³')),
  );
  typefix('minus', 'Sätt matematiskt minustecken framför negativa tal', (s) =>
    s.replace(/(^|[\s(=])-([0-9])/g, '$1−$2'),
  );
  typefix('arrows', 'Byt textpilar till piltecken', (s) =>
    s.replace(/<->|->|<-/g, (x) => ({ '<->': '↔', '->': '→', '<-': '←' })[x]),
  );
  typefix('initials', 'Håll ihop initialer och efternamn', (s) =>
    s.replace(/((?<!\p{L})[A-ZÅÄÖ]\.) +(?=[A-ZÅÄÖ])/gu, '$1\u00a0'),
  );
  typefix('dimensions', 'Använd multiplikationstecken mellan mått', (s) =>
    s.replace(/(\d)[ \t]*[xX*][ \t]*(?=\d)/g, '$1 × '),
  );

  category('Arbeta med text');
  const sentences = (s) =>
    [...new Intl.Segmenter('sv', { granularity: 'sentence' }).segment(s)]
      .map((x) => x.segment.trim())
      .filter(Boolean);
  const editableText = (c) =>
    c.r?.toString() ||
    paragraphs()
      .map((el) => el.textContent)
      .join('\n');
  const blockRange = (c) => Edit.selected(c) && c.blocks.length >= 2 && Edit.sameParent(c);
  function arrange(c, order) {
    const marker = document.createComment('position');
    c.blocks[0].before(marker);
    for (const el of order) marker.before(el);
    marker.remove();
    Edit.pick(order[0], true);
    changed();
  }
  tool('annotate', 'Dela text i meningar med plats för anteckningar', (c) =>
    sheet(c, 'Kommentera meningarna', [input('Text', editableText(c), true)], (v) => [
      grid(
        ['Nr', 'Mening', 'Min anteckning'],
        sentences(v).map((s, i) => [i + 1, s, '']),
      ),
    ]),
  );
  tool(
    'pairedblocks',
    'Lägg markerade stycken parvis i en lästabell',
    (c) => {
      const t = grid(
        ['Första stycket', 'Andra stycket'],
        sequence(Math.ceil(c.blocks.length / 2)).map(() => ['', '']),
      );
      c.blocks.forEach((el, i) =>
        t.tBodies[0].rows[Math.floor(i / 2)].cells[i % 2].append(Edit.cleanClone(el)),
      );
      insert({ ...c, el: c.blocks.at(-1) }, t);
    },
    blockRange,
  );
  tool(
    'adjacent',
    'Ta bort identiska intilliggande stycken',
    (c) => {
      let prev = null;
      for (const el of c.blocks) {
        if (prev && el.isEqualNode(prev)) el.remove();
        else prev = el;
      }
      Edit.pick(c.blocks[0], true);
      changed();
    },
    blockRange,
  );
  tool('concordance', 'Visa ett sökord med omgivande text', (c) =>
    sheet(
      c,
      'Sökord i sitt sammanhang',
      [
        input('Text', editableText(c), true),
        input('Sökord', 'källa'),
        integer('Tecken på varje sida', 35, 5, 120),
      ],
      (s, q, n) => {
        q = q.trim();
        check(q, 'Skriv ett sökord.');
        const re = new RegExp(escapeRegex(q), 'giu'),
          matches = [...s.matchAll(re)];
        check(matches.length, 'Sökordet hittades inte i texten.');
        return [
          grid(
            ['Före', 'Träff', 'Efter'],
            matches.map((m) => [
              s.slice(Math.max(0, m.index - n), m.index),
              m[0],
              s.slice(m.index + m[0].length, m.index + m[0].length + +n),
            ]),
          ),
        ];
      },
    ),
  );
  function escapeRegex(s) {
    return s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
  }
  tool('aliases', 'Skapa en textkopia med valda namn ersatta', (c) =>
    ask(
      'Byt namn i en ny textkopia',
      [input('Text', editableText(c), true), input('Namn | ersättning', 'Alex | Elev A\nBo | Elev B', true)],
      (s, v) => {
        const pairs = new Map(tuples(v, 2).map(([a, b]) => [a.toLocaleLowerCase('sv'), b]));
        const re = new RegExp(
            '(?<![\\p{L}\\p{N}])(?:' +
              [...pairs.keys()]
                .sort((a, b) => b.length - a.length)
                .map(escapeRegex)
                .join('|') +
              ')(?![\\p{L}\\p{N}])',
            'giu',
          ),
          wrap = node('div');
        for (const line of s.replace(re, (x) => pairs.get(x.toLocaleLowerCase('sv'))).split('\n'))
          wrap.append(p(line));
        return addDoc(makeDoc('Textkopia med ersatta namn', wrap.innerHTML));
      },
      'Skapa textkopia',
    ),
  );
  tool(
    'lengthsort',
    'Sortera markerade stycken efter längd',
    (c) =>
      arrange(
        c,
        [...c.blocks].sort((a, b) => a.textContent.length - b.textContent.length),
      ),
    blockRange,
  );
  tool('leads', 'Samla första meningen under varje rubrik', (c) => {
    const outline = [];
    let current = null;
    for (const el of ed.children) {
      if (/^H[1-6]$/.test(el.tagName)) {
        current = el.textContent;
        continue;
      }
      if (current !== null && el.matches('p,blockquote') && el.textContent.trim()) {
        outline.push([current, sentences(el.textContent)[0]]);
        current = null;
      }
    }
    check(outline.length, 'Lägg till en rubrik följd av ett textstycke.');
    insert(c, h('Avsnittens inledningar'), grid(['Rubrik', 'Första mening'], outline));
  });
  tool('linenotes', 'Numrera källtextens rader för hänvisningar', (c) =>
    sheet(
      c,
      'Källtext med radnummer',
      [
        input('Källtext, behåll radbrytningarna', editableText(c), true),
        integer('Första radnummer', 1, 1, 99999),
      ],
      (v, n) => [
        grid(
          ['Rad', 'Text'],
          v.split(/\r?\n/).map((s, i) => [+n + i, s]),
        ),
      ],
    ),
  );
  tool('paralleltext', 'Lägg original och översättning rad för rad', (c) =>
    sheet(
      c,
      'Parallelltext',
      [
        input('Original, ett stycke per rad', editableText(c), true),
        input('Översättning, ett stycke per rad', 'The source describes an event.', true),
      ],
      (a, b) => {
        const x = items(a),
          y = items(b);
        return [
          grid(
            ['Original', 'Översättning'],
            sequence(Math.max(x.length, y.length)).map((i) => [x[i] || '', y[i] || '']),
          ),
        ];
      },
    ),
  );
  tool('dialogue', 'Dela ett samtalsmanus i talare och repliker', (c) =>
    sheet(
      c,
      'Samtalsmanus',
      [input('Talare: replik, en per rad', 'Alex: Vad visar källan?\nBo: Ett beslut från riksdagen.', true)],
      (s) => [
        grid(
          ['Tur', 'Talare', 'Replik'],
          items(s).map((line, i) => {
            const pos = line.indexOf(':');
            check(pos > 0 && line.slice(pos + 1).trim(), 'Ange talare och replik på rad ' + (i + 1) + '.');
            return [i + 1, line.slice(0, pos).trim(), line.slice(pos + 1).trim()];
          }),
        ),
      ],
    ),
  );

  category('Granska dokument');
  function inspect(id, title, scan) {
    tool(id, title, () => results(title, scan()));
  }
  const allIn = (selector) => [...ed.querySelectorAll(selector)];
  const flagged = (els, test, why) => els.filter(test).map((el) => [el, why]);
  const heads = () => allIn('h1,h2,h3,h4,h5,h6');
  inspect('endheading', 'Hitta rubriker som slutar med punkt', () =>
    flagged(heads(), (el) => /\.$/.test(el.textContent.trim()), 'Punkt i rubrik'),
  );
  inspect('lonelyhead', 'Hitta rubriker direkt före en ny rubrik på samma nivå', () =>
    flagged(heads(), (el) => el.nextElementSibling?.tagName === el.tagName, 'Två rubriker i följd'),
  );
  inspect('emptylink', 'Hitta länkar utan läsbar länktext', () =>
    flagged(
      allIn('a[href]'),
      (el) =>
        !(
          el.textContent.trim() ||
          el.querySelector('img[alt]:not([alt=""])') ||
          el.getAttribute('aria-label')?.trim()
        ),
      'Länk utan namn',
    ),
  );
  tool('enlarged', 'Hitta bilder med för låg upplösning för visningsstorleken', async () => {
    const images = allIn('img').filter((el) => el.getAttribute('src')?.startsWith('data:image/'));
    await Promise.all(images.map((el) => el.decode().catch(() => {})));
    results(
      'Bilder med låg upplösning',
      images
        .filter(
          (el) =>
            el.naturalWidth && el.getBoundingClientRect().width * devicePixelRatio > el.naturalWidth + 1,
        )
        .map((el) => [
          el,
          el.naturalWidth +
            ' bildpunkter, visas med ' +
            Math.round(el.getBoundingClientRect().width * devicePixelRatio),
        ]),
    );
  });
  inspect('duplicateheaders', 'Hitta upprepade kolumnrubriker', () =>
    allIn('table').flatMap((t) => {
      const used = new Set();
      return [...(t.rows[0]?.cells || [])]
        .filter((c) => {
          const s = c.textContent.trim().toLocaleLowerCase('sv'),
            dup = s && used.has(s);
          used.add(s);
          return dup;
        })
        .map((c) => [c, 'Samma rubrik förekommer tidigare']);
    }),
  );
  inspect('decimalmix', 'Hitta kolumner med blandade decimaltecken', () =>
    allIn('table').flatMap((t) => {
      const rows = [...t.rows].slice(1),
        out = [];
      for (let j = 0; j < (t.rows[0]?.cells.length || 0); j++) {
        const col = rows.map((r) => r.cells[j]).filter(Boolean);
        if (
          col.some((c) => /^-?\d+,\d+$/.test(c.textContent.trim())) &&
          col.some((c) => /^-?\d+\.\d+$/.test(c.textContent.trim()))
        )
          out.push([t.rows[0].cells[j], 'Både punkt och komma i kolumnen']);
      }
      return out;
    }),
  );
  inspect('longtokens', 'Hitta obrutna ord med minst 30 tecken', () =>
    flagged(paragraphs(), (el) => /[\p{L}\p{N}]{30,}/u.test(el.textContent), 'Långt obrutet ord'),
  );
  inspect('doublebreak', 'Hitta två manuella sidbrytningar i följd', () =>
    flagged(
      allIn('hr.page-break'),
      (el) => {
        let next = el.nextElementSibling;
        while (next?.matches('p') && !next.textContent.trim() && !next.querySelector('img'))
          next = next.nextElementSibling;
        return next?.matches('hr.page-break');
      },
      'Två sidbrytningar med tomt utrymme mellan',
    ),
  );
  inspect('blankrun', 'Hitta upprepade tomma stycken', () =>
    flagged(
      allIn('p'),
      (el) =>
        !el.textContent.trim() &&
        !el.querySelector('img,br.page-break') &&
        el.previousElementSibling?.matches('p') &&
        !el.previousElementSibling.textContent.trim() &&
        !el.previousElementSibling.querySelector('img'),
      'Extra tomt stycke',
    ),
  );
  inspect('repeatline', 'Hitta upprepade hela meningar', () => {
    const used = new Set(),
      hits = [];
    for (const el of paragraphs())
      for (const s of sentences(el.textContent)) {
        if (s.split(/\s+/).length < 5) continue;
        const key = s.toLocaleLowerCase('sv');
        if (used.has(key)) hits.push([el, 'Upprepad mening: ' + s.slice(0, 40)]);
        used.add(key);
      }
    return hits;
  });

  function lesson(id, title, fields, create) {
    tool(id, title, (c) => sheet(c, title, fields(c), create));
  }
  const linesField = (label, s) => input(label, s, true);
  const one = (label, s) => () => [linesField(label, s)];
  const dayDiff = (a, b) => Math.round((date(b) - date(a)) / 86400000);
  const qs = 'Vem är avsändaren?\nVilket belägg finns?\nVad behöver undersökas?';
  const terms = 'Källa\nAvsändare\nBelägg\nTendens\nUrval\nBeroende\nPerspektiv\nTolkning\nÄkthet';
  category('Källkritik och resonemang');
  lesson(
    'origin',
    'Gruppera källor efter gemensamt ursprung',
    one(
      'Källa | ursprung',
      'Artikel A | Intervju med vittne\nArtikel B | Intervju med vittne\nRapport C | Egen observation',
    ),
    (s) => [
      grid(
        ['Ursprung', 'Källor som bygger på ursprunget', 'Antal'],
        [...buckets(tuples(s, 2), (r) => r[1])].map(([origin, rs]) => [
          origin,
          rs.map((r) => r[0]).join(', '),
          rs.length,
        ]),
      ),
    ],
  );
  lesson(
    'timegap',
    'Beräkna tid mellan händelse och publicering',
    one(
      'Källa | händelsedatum | publiceringsdatum',
      'Dagbok | 2026-03-01 | 2026-03-02\nMinnesanteckning | 2026-03-01 | 2026-04-15',
    ),
    (s) => [
      grid(
        ['Källa', 'Händelse', 'Publicerad', 'Dagar efter händelsen'],
        tuples(s, 3).map(([k, a, b]) => [k, a, b, dayDiff(a, b)]),
      ),
    ],
  );
  lesson(
    'conflicts',
    'Samla olika källors utsagor om samma fråga',
    one(
      'Fråga | källa | utsaga',
      'Hur många deltog? | Källa A | 40 personer\nHur många deltog? | Källa B | Cirka 60 personer',
    ),
    (s) =>
      [...buckets(tuples(s, 3), (r) => r[0])].flatMap(([q, rs]) => [
        node('h3', q),
        grid(
          ['Källa', 'Utsaga', 'Hur kan skillnaden undersökas?'],
          rs.map((r) => [r[1], r[2], '']),
        ),
      ]),
  );
  lesson(
    'factview',
    'Skapa ett sorteringsblad för fakta och värderingar',
    one('Ett uttalande per rad', 'Kommunen har ett bibliotek.\nBiblioteket borde ha längre öppettider.'),
    (s) => [
      grid(
        ['Uttalande', 'Faktapåstående eller värdering?', 'Hur kan du avgöra det?'],
        shuffled(items(s)).map((x) => [x, '', '']),
      ),
    ],
  );
  lesson(
    'lateral',
    'Planera sidoläsning med oberoende kontrollkällor',
    one(
      'Ursprunglig uppgift | kontrollkälla',
      'En bild sägs vara från i dag | Fotografens bildarkiv\nEn siffra sprids i en nyhet | Statistikmyndighetens originaltabell',
    ),
    (s) => [
      grid(
        ['Uppgift', 'Gå vidare till', 'Vad hittade du där?', 'Stärkt, försvagad eller oklar?'],
        tuples(s, 2).map((r) => [...r, '', '']),
      ),
    ],
  );
  lesson(
    'debate',
    'Bygg en argumentkarta med stöd och invändningar',
    one(
      'Tes | riktning (för/emot) | argument',
      'Sänk rösträttsåldern | för | Unga påverkas av besluten\nSänk rösträttsåldern | emot | Mer livserfarenhet behövs',
    ),
    (s) =>
      [...buckets(tuples(s, 3), (r) => r[0])].flatMap(([q, rs]) => {
        check(
          rs.every((r) => /^(för|emot)$/i.test(r[1])),
          'Ange för eller emot för varje argument.',
        );
        const yes = rs.filter((r) => /^för$/i.test(r[1])),
          no = rs.filter((r) => /^emot$/i.test(r[1]));
        return [
          node('h3', q),
          grid(
            ['För', 'Emot'],
            sequence(Math.max(yes.length, no.length)).map((i) => [yes[i]?.[2] || '', no[i]?.[2] || '']),
          ),
        ];
      }),
  );
  lesson(
    'headlines',
    'Jämför rubriksättning av samma händelse',
    one('Medium | rubrik', 'Tidning A | Beslut om ny park fattat\nTidning B | Strid om grönområdet avgjord'),
    (s) => [
      grid(
        ['Medium', 'Rubrik', 'Vilket ord styr intrycket?', 'En neutral omskrivning'],
        tuples(s, 2).map((r) => [...r, '', '']),
      ),
    ],
  );
  lesson(
    'speech',
    'Gör ett analysprotokoll av talcitat',
    one(
      'Talare | citat',
      'Talare A | Vi behöver agera tillsammans.\nTalare B | Underlaget pekar åt ett annat håll.',
    ),
    (s) => [
      grid(
        ['Talare', 'Citat', 'Vem tilltalas?', 'Retoriskt grepp', 'Effekt'],
        tuples(s, 2).map((r) => [...r, '', '', '']),
      ),
    ],
  );
  lesson(
    'evidence',
    'Koppla belägg och obesvarade frågor till påståenden',
    one(
      'Påstående | belägg | kvarstående fråga',
      'Deltagandet ökade | Valstatistiken | I vilka grupper?\nDeltagandet ökade | En extra vallokal | Finns ett orsakssamband?',
    ),
    (s) =>
      [...buckets(tuples(s, 3), (r) => r[0])].flatMap(([q, rs]) => [
        node('h3', q),
        grid(
          ['Angivet belägg', 'Fråga att följa upp'],
          rs.map((r) => r.slice(1)),
        ),
      ]),
  );
  lesson(
    'cropping',
    'Analysera vad som förändras vid bildbeskärning',
    one(
      'Bild eller motiv | detalj som försvinner',
      'Folksamling | En tom del av torget\nPressbild | En person vid sidan av scenen',
    ),
    (s) => [
      grid(
        ['Motiv', 'Bortvald detalj', 'Tolkning före beskärning', 'Tolkning efter beskärning'],
        tuples(s, 2).map((r) => [...r, '', '']),
      ),
    ],
  );

  category('Skapa elevövningar');
  lesson(
    'bingo',
    'Skapa olika begreppsbingon med fri mittruta',
    () => [linesField('Minst åtta olika begrepp', terms), integer('Antal brickor', 3, 1, 30)],
    (s, n) => {
      const a = [...new Set(items(s, 8))];
      check(a.length >= 8, 'Ange åtta olika begrepp.');
      const used = new Set(),
        out = [];
      for (let i = 0; i < n; i++) {
        let board;
        do {
          board = shuffled(a).slice(0, 8);
        } while (used.has(JSON.stringify(board)));
        used.add(JSON.stringify(board));
        board.splice(4, 0, 'Fri ruta');
        out.push(
          node('h3', 'Bricka ' + (i + 1)),
          grid(['B', 'I', 'N'], [board.slice(0, 3), board.slice(3, 6), board.slice(6)]),
        );
      }
      return out;
    },
  );
  lesson(
    'taboo',
    'Gör ordkort med förbjudna ledtrådar',
    one('Ord | förbjudna ledtrådar', 'Riksdag | lag, ledamot, rösta\nNyhet | tidning, radio, TV'),
    (s) => tuples(s, 2).flatMap(([w, hint]) => [node('h3', w), p('Beskriv ordet utan att säga: ' + hint)]),
  );
  lesson(
    'odd',
    'Bygg en övning där ett begrepp ska bort',
    one(
      'Fyra begrepp per rad, skilda med |',
      'Kommun | Region | Riksdag | Tidning\nIntervju | Dagbok | Brev | Multiplikation',
    ),
    (s) => [
      grid(
        ['Begrepp att jämföra', 'Vilket väljer du bort?', 'Förklara din princip'],
        tuples(s, 4).map((r) => [shuffled(r).join(' · '), '', '']),
      ),
    ],
  );
  lesson(
    'stepread',
    'Bygg en lästrappa för läsflyt',
    one('En kort mening per rad', 'Riksdagen röstar om ett förslag.\nEleverna jämför två olika källor.'),
    (s) =>
      items(s).flatMap((line, i) => {
        const words = line.split(/\s+/);
        check(words.length >= 2 && words.length <= 25, 'Ange mellan 2 och 25 ord per mening.');
        return [node('h3', 'Mening ' + (i + 1)), ...words.map((_, j) => p(words.slice(0, j + 1).join(' ')))];
      }),
  );
  lesson(
    'correctfalse',
    'Bygg en övning i att rätta felaktiga påståenden',
    one(
      'Felaktigt påstående | ord att undersöka',
      'Regeringen stiftar alla lagar. | stiftar\nEn åsikt är alltid kontrollerbar. | alltid',
    ),
    (s) => [
      grid(
        ['Påstående', 'Undersök ordet', 'Skriv en korrekt version', 'Belägg'],
        tuples(s, 2).map((r) => [...r, '', '']),
      ),
    ],
  );
  lesson(
    'roles',
    'Rotera läsroller mellan fyra elever',
    () => [
      linesField('Fyra elever', 'Alex\nBo\nCharlie\nDani'),
      linesField('Texter eller avsnitt', 'Avsnitt 1\nAvsnitt 2\nAvsnitt 3\nAvsnitt 4'),
    ],
    (v, s) => {
      const a = items(v);
      check(a.length === 4 && new Set(a).size === 4, 'Ange fyra olika namn.');
      return [
        grid(
          ['Avsnitt', 'Förutspår', 'Frågar', 'Reder ut', 'Sammanfattar'],
          items(s).map((q, i) => [q, ...sequence(4).map((j) => a[(i + j) % 4])]),
        ),
      ];
    },
  );
  lesson('confidence', 'Gör ett tvåstegsblad för svar och säkerhet', one('Frågor', qs), (s) => [
    grid(
      ['Fråga', 'Mitt första svar', 'Säkerhet 0–100 %', 'Mitt svar efter diskussion'],
      items(s).map((q) => [q, '', '', '']),
    ),
  ]);
  lesson(
    'cube',
    'Fördela frågor på tärningens sex utfall',
    one(
      'Exakt sex frågor',
      'Vad betyder det?\nGe ett exempel.\nVad talar emot?\nVem påverkas?\nVad händer sedan?\nVilken källa behövs?',
    ),
    (s) => {
      const a = items(s);
      check(a.length === 6, 'Ange sex frågor.');
      return [
        p('Slå en tärning och besvara frågan vid samma antal prickar.'),
        grid(
          ['Tärningsslag', 'Fråga'],
          shuffled(a).map((q, i) => [i + 1, q]),
        ),
      ];
    },
  );
  lesson(
    'causes',
    'Gör ett orsakspussel med numrerade följder',
    one(
      'Orsak | möjlig följd',
      'Höjd skatt | Mer pengar i budgeten\nÖkad efterfrågan | Högre pris\nBrist på en vara | Högre pris',
    ),
    (s) => {
      const a = tuples(s, 2),
        causes = [...new Set(a.map((r) => r[0]))],
        effects = shuffled([...new Set(a.map((r) => r[1]))]);
      return [
        grid(
          ['Orsak', 'Nummer på möjliga följder'],
          causes.map((x) => [x, '']),
        ),
        grid(
          ['Nr', 'Möjlig följd'],
          effects.map((x, i) => [i + 1, x]),
        ),
      ];
    },
  );
  lesson(
    'dictogloss',
    'Skapa ett rekonstruktionsblad för hörövning',
    one('Nyckelord för uppläsningen', 'beslut\nutskott\nomröstning'),
    (s) => [
      p('Lyssna först. Anteckna när texten läses en andra gång.'),
      grid(
        ['Lyssna efter', 'Min stödanteckning'],
        items(s).map((x) => [x, '']),
      ),
      node('h3', 'Vår rekonstruerade text'),
      p('________________________________'),
      node('h3', 'Jämför med uppläsningen'),
      p('Vilken betydelse förändrades när ni skrev om texten?'),
    ],
  );

  category('Följ upp lärandet');
  lesson(
    'rater',
    'Jämför två bedömares markeringar',
    one('Uppgift | bedömare A | bedömare B', 'Svar 1 | Visat | Visat\nSvar 2 | På väg | Visat'),
    (s) => {
      const rows = tuples(s, 3).map((r) => [...r, r[1] === r[2] ? 'Ja' : 'Nej']);
      return [
        grid(['Uppgift', 'Bedömare A', 'Bedömare B', 'Överens'], rows),
        p(
          'Överens i ' +
            fmt((100 * rows.filter((r) => r[3] === 'Ja').length) / rows.length) +
            ' % av fallen.',
        ),
      ];
    },
  );
  lesson(
    'observe',
    'Summera observationer per förmåga',
    one(
      'Förmåga | observation',
      'Källkritik | Jämför avsändare\nKällkritik | Frågar efter belägg\nSamarbete | Lyssnar på kamrat',
    ),
    (s) => [
      grid(
        ['Förmåga', 'Antal observationer', 'Observerat'],
        [...buckets(tuples(s, 2), (r) => r[0])].map(([k, rs]) => [
          k,
          rs.length,
          rs.map((r) => r[1]).join(' · '),
        ]),
      ),
    ],
  );
  lesson(
    'pollshift',
    'Jämför fördelningen i två omröstningar',
    one('Svar | röster före | röster efter', 'Ja | 8 | 12\nNej | 12 | 6'),
    (s) => {
      const rs = tuples(s, 3).map(([v, a, b]) => [v, count(a), count(b)]),
        s1 = total(rs.map((r) => r[1])),
        s2 = total(rs.map((r) => r[2]));
      check(s1 * s2 > 0, 'Båda omgångarna behöver minst en röst.');
      return [
        grid(
          ['Svar', 'Före', 'Efter', 'Förändring i procentenheter'],
          rs.map(([v, a, b]) => [v, a, b, fmt(100 * (b / s2 - a / s1))]),
        ),
      ];
    },
  );
  lesson(
    'calibration',
    'Jämför skattad säkerhet med faktisk träffsäkerhet',
    one(
      'Moment | uppskattad säkerhet i procent | antal rätt | antal svar',
      'Begrepp | 80 | 6 | 10\nKällkritik | 50 | 7 | 10',
    ),
    (s) => [
      grid(
        ['Moment', 'Skattad säkerhet', 'Andel rätt', 'Skillnad i procentenheter'],
        tuples(s, 4).map(([k, guess, correct, attempts]) => {
          const g = numeric(guess),
            a = count(correct),
            n = count(attempts);
          check(g >= 0 && g <= 100 && n > 0 && a <= n, 'Kontrollera procent och antal svar.');
          return [k, fmt(g) + ' %', fmt((100 * a) / n) + ' %', fmt(g - (100 * a) / n)];
        }),
      ),
    ],
  );
  lesson(
    'interleave',
    'Varva uppgifter från flera ämnesspår',
    one(
      'Ämnesspår | uppgift',
      'Källor | Granska en bild\nKällor | Jämför avsändare\nDemokrati | Följ ett beslut\nDemokrati | Pröva en invändning',
    ),
    (s) => {
      const b = [...buckets(tuples(s, 2), (r) => r[0]).values()],
        out = [];
      for (let i = 0; i < Math.max(...b.map((x) => x.length)); i++)
        for (const group of b) if (group[i]) out.push([out.length + 1, ...group[i]]);
      return [grid(['Tur', 'Ämnesspår', 'Uppgift'], out)];
    },
  );
  lesson(
    'distractors',
    'Hitta vanligaste felalternativet per provfråga',
    one('Fråga | felalternativ | antal val', 'Fråga 1 | Regeringen | 4\nFråga 1 | Kommunen | 2'),
    (s) => [
      grid(
        ['Fråga', 'Vanligaste felval (inklusive delade)', 'Antal per alternativ'],
        [
          ...buckets(
            tuples(s, 3).map(([q, a, n]) => [q, a, count(n)]),
            (r) => r[0],
          ),
        ].map(([q, rs]) => {
          const m = Math.max(...rs.map((r) => r[2]));
          return [
            q,
            m
              ? rs
                  .filter((r) => r[2] === m)
                  .map((r) => r[1])
                  .join(', ')
              : 'Inga felval',
            m,
          ];
        }),
      ),
    ],
  );
  lesson(
    'capacity',
    'Fördela workshopplatser efter rangordnade önskemål',
    () => [
      linesField('Workshop | antal platser', 'Bild | 1\nText | 2'),
      linesField(
        'Namn | önskemål i turordning, skilda med komma',
        'Alex | Bild, Text\nBo | Bild, Text\nCharlie | Text',
      ),
    ],
    (v, s) => {
      const limits = new Map(tuples(v, 2).map(([k, n]) => [k, count(n)]));
      return [
        p('Deltagarna behandlas i den ordning du angav.'),
        grid(
          ['Deltagare', 'Plats', 'Önskemålets rang'],
          tuples(s, 2).map(([name, list]) => {
            const a = list.split(',').map((x) => x.trim());
            check(
              a.every((k) => limits.has(k)),
              'Okänd workshop för ' + name + '.',
            );
            const i = a.findIndex((k) => limits.get(k) > 0);
            if (i < 0) return [name, 'Väntelista', '—'];
            limits.set(a[i], limits.get(a[i]) - 1);
            return [name, a[i], i + 1];
          }),
        ),
      ];
    },
  );
  lesson(
    'rostercheck',
    'Stäm av två namnlistor för inlämningar',
    () => [linesField('Klasslista', 'Alex\nBo\nCharlie'), linesField('Inlämnat', 'Alex\nCharlie')],
    (a, b) => {
      const norm = (s) => s.normalize('NFC').toLocaleLowerCase('sv'),
        r = new Map(items(a).map((s) => [norm(s), s])),
        done = new Map(
          b
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => [norm(s), s]),
        );
      return [
        grid(
          ['Namn', 'Status'],
          [
            ...[...r].map(([k, v]) => [v, done.has(k) ? 'Inlämnat' : 'Saknas']),
            ...[...done].filter(([k]) => !r.has(k)).map(([, v]) => [v, 'Utanför klasslistan']),
          ],
        ),
      ];
    },
  );
  lesson(
    'errorbank',
    'Sammanställ ett felmönster med undervisningsexempel',
    one(
      'Felkategori | observerat exempel',
      'Begrepp | Blandar ihop kommun och region\nKälla | Anger inte avsändare\nBegrepp | Blandar ihop lag och förordning',
    ),
    (s) => [
      grid(
        ['Felkategori', 'Antal', 'Exempel', 'Planerad genomgång'],
        [...buckets(tuples(s, 2), (r) => r[0])]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([k, rs]) => [k, rs.length, rs.map((r) => r[1]).join(' · '), '']),
      ),
    ],
  );
  lesson(
    'timebudget',
    'Fördela övningsminuter efter skattat behov',
    () => [
      integer('Minuter att fördela', 30, 1, 1440),
      linesField('Moment | behovsvikt', 'Begrepp | 2\nResonemang | 3'),
    ],
    (n, s) => {
      const a = tuples(s, 2).map(([k, v]) => [k, count(v)]),
        sum = total(a.map((r) => r[1]));
      check(sum > 0, 'Minst en behovsvikt måste vara positiv.');
      const exact = a.map((r) => (n * r[1]) / sum),
        mins = exact.map(Math.floor);
      sequence(a.length)
        .sort((a, b) => exact[b] - mins[b] - (exact[a] - mins[a]))
        .slice(0, n - total(mins))
        .forEach((i) => mins[i]++);
      return [
        grid(
          ['Moment', 'Behovsvikt', 'Minuter'],
          a.map((r, i) => [...r, mins[i]]),
        ),
      ];
    },
  );

  category('Diagram');
  const palette = ['#513772', '#007567', '#b65122', '#286295', '#9b3673', '#65752a', '#814212', '#35475f'];
  const series = 'Demokrati | 8\nKällkritik | 12\nMedier | 6';
  const double = 'Demokrati | 4 | 8\nKällkritik | 6 | 9\nMedier | 8 | 5';
  function plot(c, title, kind, headers, values) {
    const labels = values.map((r) => r[0]),
      xs = values.map((r) => r.slice(1).map(numeric));
    check(xs.length <= 20, 'Ett diagram rymmer högst 20 rader.');
    const flat = xs.flat();
    check(
      flat.every((n) => Math.abs(n) <= 1e12),
      'Välj värden mellan −10¹² och 10¹².',
    );
    const horizontal = ['bar', 'diverge', 'stack', 'pair', 'range', 'heat', 'gantt'].includes(kind);
    const W = 660,
      H = horizontal ? Math.max(240, xs.length * 40 + 88) : 340,
      canvas = node('canvas');
    canvas.width = W * 3;
    canvas.height = H * 3;
    const g = canvas.getContext('2d');
    g.scale(3, 3);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    const L = horizontal ? 159 : 74,
      R = W - 38,
      T = 32,
      B = H - 64;
    function label(s, x, y, align = 'left', color = '#332740', limit = 145) {
      g.fillStyle = color;
      g.textAlign = align;
      g.font = '500 14px "Segoe UI",Arial,sans-serif';
      s = String(s);
      while (s.length > 2 && g.measureText(s).width > limit) s = s.slice(0, -2) + '…';
      g.fillText(s, x, y);
    }
    function line(x, y, a, b, col = '#d4ccdb', width = 1) {
      g.strokeStyle = col;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(a, b);
      g.stroke();
    }
    function dot(x, y, col) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, 5, 0, 2 * Math.PI);
      g.fill();
    }
    function rect(x, y, w, height, col) {
      g.fillStyle = col;
      g.fillRect(x, y, w, height);
    }
    const color = (i) => palette[i % palette.length];
    if (['bar', 'stack', 'pie'].includes(kind))
      check(
        flat.every((n) => n >= 0),
        'Diagrammet kräver värden som är minst noll.',
      );
    if (kind === 'range' || kind === 'gantt')
      check(
        xs.every(([a, b]) => a <= b),
        'Slutvärdet måste vara minst lika stort som startvärdet.',
      );
    let lo = Math.min(0, ...flat),
      hi = Math.max(0, ...flat);
    if (kind === 'stack') hi = Math.max(...xs.map(total));
    if (kind === 'diverge') {
      hi = Math.max(Math.abs(lo), hi, 1);
      lo = -hi;
    }
    if (lo === hi) hi = lo + 1;
    const X = (n) => L + ((n - lo) / (hi - lo)) * (R - L);
    if (horizontal) {
      const step = (B - T) / xs.length;
      if (kind !== 'heat') {
        for (let i = 0; i <= 4; i++) {
          const val = lo + ((hi - lo) * i) / 4,
            x = X(val);
          line(x, T - 6, x, B);
          label(fmt(val), x, B + 20, 'center');
        }
        line(X(0), T - 6, X(0), B, '#766882', 1.5);
      }
      xs.forEach(([a, b], i) => {
        const y = T + (i + 0.5) * step;
        label(labels[i], L - 13, y + 5, 'right', '#332740', 140);
        if (kind === 'heat') {
          xs[i].forEach((v, j) => {
            const cell = (R - L) / xs[i].length,
              ratio = hi === lo ? 0 : (v - lo) / (hi - lo);
            rect(L + j * cell, y - 13, cell - 2, 26, 'hsl(268 42% ' + (96 - ratio * 62) + '%)');
            label(fmt(v), L + (j + 0.5) * cell, y + 5, 'center', ratio > 0.58 ? '#fff' : '#2d173b');
          });
        } else if (kind === 'stack') {
          rect(X(0), y - 9, X(a) - X(0), 18, color(0));
          rect(X(a), y - 9, X(a + b) - X(a), 18, color(1));
        } else if (kind === 'pair') {
          for (const [j, v] of [a, b].entries())
            rect(Math.min(X(0), X(v)), y - 10 + j * 11, Math.abs(X(v) - X(0)), 9, color(j));
        } else if (kind === 'range' || kind === 'gantt') {
          line(X(a), y, X(b), y, color(0), kind === 'range' ? 3 : 12);
          if (kind === 'range') {
            dot(X(a), y, color(0));
            dot(X(b), y, color(1));
          } else if (a === b) dot(X(a), y, color(0));
        } else
          rect(
            Math.min(X(0), X(a)),
            y - 8,
            Math.abs(X(a) - X(0)),
            16,
            kind === 'diverge' && a < 0 ? color(2) : color(0),
          );
      });
      if (kind === 'heat')
        headers
          .slice(1)
          .forEach((s, j) => label(s, L + ((j + 0.5) * (R - L)) / (headers.length - 1), B + 22, 'center'));
      if (kind === 'stack' || kind === 'pair')
        headers.slice(1).forEach((s, i) => {
          rect(L + i * 200, H - 17, 12, 12, color(i));
          label(s, L + 18 + i * 200, H - 6);
        });
    } else if (kind === 'pie') {
      const sum = total(flat);
      check(sum > 0, 'Summan måste vara positiv.');
      check(xs.length <= 8, 'Högst åtta delar ryms i cirkeldiagrammet.');
      let angle = -Math.PI / 2;
      xs.forEach(([a], i) => {
        const end = angle + (a / sum) * Math.PI * 2;
        g.beginPath();
        g.moveTo(180, 165);
        g.arc(180, 165, 114, angle, end);
        g.closePath();
        g.fillStyle = color(i);
        g.fill();
        angle = end;
        rect(348, 46 + i * 30, 12, 12, color(i));
        label(labels[i] + ' · ' + fmt((a * 100) / sum) + ' %', 370, 57 + i * 30, 'left', '#332740', 250);
      });
    } else {
      const coords = kind === 'scatter' ? xs : xs.map(([v], i) => [i, v]),
        ax = coords.map((r) => r[0]),
        ay = coords.map((r) => r[1]),
        lowX = Math.min(...ax),
        highX = Math.max(...ax),
        lowY = Math.min(0, ...ay),
        highY = Math.max(0, ...ay);
      const mapX = (x) => L + (highX === lowX ? 0.5 : (x - lowX) / (highX - lowX)) * (R - L),
        mapY = (y) => B - ((y - lowY) / (highY - lowY || 1)) * (B - T);
      for (let i = 0; i <= 4; i++) {
        const y = lowY + (i * (highY - lowY || 1)) / 4;
        line(L, mapY(y), R, mapY(y));
        label(fmt(y), L - 8, mapY(y) + 5, 'right');
      }
      line(L, T, L, B);
      if (kind === 'scatter') {
        for (let i = 0; i <= (highX === lowX ? 0 : 4); i++) {
          const x = lowX + ((highX - lowX) * i) / 4;
          label(fmt(x), mapX(x), B + 24, 'center');
        }
        label(headers[1] + ' →', (L + R) / 2, H - 13, 'center');
        label(headers[2], L, T - 11);
      }
      coords.forEach(([x, y], i) => {
        if (kind === 'line' && i > 0)
          line(mapX(coords[i - 1][0]), mapY(coords[i - 1][1]), mapX(x), mapY(y), color(0), 3);
        dot(mapX(x), mapY(y), color(0));
        if (kind === 'line' && (i % Math.ceil(xs.length / 6) === 0 || i === xs.length - 1))
          label(labels[i], mapX(x), B + 25, 'center', '#332740', 78);
      });
    }
    const img = node('img');
    img.alt = title + '. Datavärden finns i tabellen direkt efter diagrammet.';
    img.src = canvas.toDataURL('image/png');
    img.width = 600;
    img.height = Math.round((600 * H) / W);
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    const holder = p();
    holder.append(img);
    insert(c, h(title), holder, grid(headers, values));
  }
  function chart(id, title, kind, head, sample) {
    tool(id, title, (c) =>
      ask(
        title,
        [input('Diagramrubrik', title), linesField(head.join(' | ') + ', en rad per kategori', sample)],
        (name, data) => {
          check(name.trim(), 'Skriv en diagramrubrik.');
          plot(c, name.trim(), kind, head, tuples(data, head.length));
        },
        'Infoga diagram och datatabell',
      ),
    );
  }
  chart('bars', 'Vågrätt stapeldiagram', 'bar', ['Kategori', 'Värde'], series);
  chart(
    'balance',
    'Balansdiagram kring noll',
    'diverge',
    ['Kategori', 'Förändring'],
    'Demokrati | 4\nKällkritik | -2\nMedier | 1',
  );
  chart('stacked', 'Staplat diagram för två delvärden', 'stack', ['Kategori', 'Del A', 'Del B'], double);
  chart(
    'line',
    'Linjediagram över en följd',
    'line',
    ['Tillfälle', 'Värde'],
    'Vecka 1 | 4\nVecka 2 | 7\nVecka 3 | 6',
  );
  chart('scatter', 'Punktdiagram med numeriska koordinater', 'scatter', ['Observation', 'X', 'Y'], double);
  chart(
    'ranges',
    'Intervall med två ändpunkter',
    'range',
    ['Kategori', 'Lägsta', 'Högsta'],
    'Grupp A | 2 | 8\nGrupp B | 4 | 9',
  );
  chart('pie', 'Cirkeldiagram med procentandelar', 'pie', ['Kategori', 'Värde'], series);
  chart('paired', 'Jämför två staplar per kategori', 'pair', ['Kategori', 'Före', 'Efter'], double);
  chart(
    'heat',
    'Värmekarta för tre mätningar',
    'heat',
    ['Kategori', 'Omgång 1', 'Omgång 2', 'Omgång 3'],
    'Grupp A | 3 | 4 | 9\nGrupp B | 6 | 5 | 8',
  );
  chart(
    'gantt',
    'Tidsdiagram med start och slut i minuter',
    'gantt',
    ['Moment', 'Startminut', 'Slutminut'],
    'Start | 0 | 5\nUndersök | 5 | 22\nAvslut | 22 | 30',
  );

  category('Filutbyte');
  function exchange(id, title, fields, run, allowed) {
    tool(id, title, (c) => ask(title, fields(c), (...vs) => run(c, ...vs), 'Genomför'), allowed);
  }
  const write = (name, type, text) => download(new Blob([text], { type }), name);
  function parseXml(s, root) {
    const xml = new DOMParser().parseFromString(s, 'application/xml');
    check(
      !xml.querySelector('parsererror') && xml.documentElement.tagName === root,
      'Kontrollera XML-formatet och rotelementet ' + root + '.',
    );
    return xml;
  }
  const xmlEsc = (s) =>
    String(s).replace(
      /[<>&"']/g,
      (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c],
    );
  const outline = () => {
    const a = heads()
      .map((el) => [Number(el.tagName[1]), el.textContent.trim()])
      .filter((r) => r[1]);
    check(a.length, 'Lägg till minst en rubrik i dokumentet.');
    return a;
  };
  function treeText(kind) {
    const a = outline(),
      xml = document.implementation.createDocument(null, kind === 'opml' ? 'opml' : 'map');
    const root = xml.documentElement;
    root.setAttribute('version', kind === 'opml' ? '2.0' : '1.0.1');
    const add = (parent, name) => parent.appendChild(xml.createElement(name));
    let parent;
    if (kind === 'opml') {
      add(add(root, 'head'), 'title').textContent = doc.name;
      parent = add(root, 'body');
    } else {
      parent = add(root, 'node');
      parent.setAttribute('TEXT', doc.name);
    }
    const stack = [[0, parent]];
    for (const [depth, title] of a) {
      while (stack.at(-1)[0] >= depth) stack.pop();
      const n = add(stack.at(-1)[1], kind === 'opml' ? 'outline' : 'node');
      n.setAttribute(kind === 'opml' ? 'text' : 'TEXT', title);
      stack.push([depth, n]);
    }
    return new XMLSerializer().serializeToString(xml);
  }
  exchange(
    'jsonin',
    'Importera JSON-poster till en tabell',
    one('Klistra in en JSON-lista', '[{"Ämne":"Medier","Antal":4},{"Ämne":"Demokrati","Antal":7}]'),
    (c, s) => {
      const a = JSON.parse(s);
      check(
        Array.isArray(a) &&
          a.length > 0 &&
          a.length <= 500 &&
          a.every((x) => x && typeof x === 'object' && !Array.isArray(x)),
        'Ange en lista med 1–500 objekt.',
      );
      const keys = [...new Set(a.flatMap(Object.keys))];
      check(keys.length && keys.length <= 50, 'Ange 1–50 kolumner.');
      insert(
        c,
        grid(
          keys,
          a.map((obj) =>
            keys.map((k) => {
              const x = Object.hasOwn(obj, k) ? obj[k] : null;
              return x === null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x);
            }),
          ),
        ),
      );
    },
  );
  exchange(
    'jsonout',
    'Exportera tabellrader som JSON-poster',
    () => [],
    (c) => {
      const [keys, ...rows] = matrix(c);
      check(
        keys.every(Boolean) && new Set(keys).size === keys.length,
        'Alla kolumner behöver olika, ifyllda rubriker.',
      );
      write(
        'tabell.json',
        'application/json',
        JSON.stringify(
          rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]]))),
          null,
          2,
        ),
      );
    },
    tableContext,
  );
  exchange(
    'anki',
    'Exportera instuderingskort till Anki',
    one('Framsida | baksida', 'Källa | Varifrån en uppgift kommer\nAvsändare | Den som ger ut materialet'),
    (c, s) => {
      const a = tuples(s, 2);
      check(
        a.every((r) => r.every((v) => !v.includes('\t'))),
        'Korten får inte innehålla tabbar.',
      );
      write(
        'instuderingskort.txt',
        'text/plain',
        '#separator:tab\n#html:false\n' +
          a.map((r) => r.map((v) => '"' + v.replaceAll('"', '""') + '"').join('\t')).join('\n'),
      );
    },
  );
  const quizSample =
    '<quiz><question type="multichoice"><name><text>Demokrati</text></name><questiontext format="plain_text"><text>Vilket organ stiftar lagar?</text></questiontext><single>true</single><answer fraction="100"><text>Riksdagen</text></answer><answer fraction="0"><text>Regeringen</text></answer></question></quiz>';
  exchange(
    'moodleout',
    'Exportera envalsfrågor som Moodle XML',
    one(
      'Fråga | rätt svar | fel svar, ytterligare felalternativ kan läggas till',
      'Vem beslutar om lagar? | Riksdagen | Regeringen | Kommunen',
    ),
    (c, s) => {
      const a = items(s).map((r, i) => {
        const [q, ...ans] = r.split('|').map((x) => x.trim());
        check(
          q && ans.length >= 2 && ans.every(Boolean) && new Set(ans).size === ans.length,
          'Kontrollera fråga ' + (i + 1) + '.',
        );
        return (
          '<question type="multichoice"><name><text>' +
          xmlEsc(q) +
          '</text></name><questiontext format="plain_text"><text>' +
          xmlEsc(q) +
          '</text></questiontext><single>true</single><shuffleanswers>true</shuffleanswers>' +
          ans
            .map(
              (x, i) =>
                '<answer fraction="' +
                (i ? 0 : 100) +
                '" format="plain_text"><text>' +
                xmlEsc(x) +
                '</text></answer>',
            )
            .join('') +
          '</question>'
        );
      });
      write(
        'envalsfragor.xml',
        'application/xml',
        '<?xml version="1.0" encoding="UTF-8"?><quiz>' + a.join('') + '</quiz>',
      );
    },
  );
  exchange(
    'moodlein',
    'Importera Moodle-envalsfrågor till ett elevblad',
    one('Klistra in Moodle XML med envalsfrågor', quizSample),
    (c, s) => {
      const x = parseXml(s, 'quiz'),
        q = [...x.querySelectorAll('quiz > question[type="multichoice"]')].filter(
          (q) =>
            !q.querySelector('single') || /^(true|1)$/i.test(q.querySelector('single').textContent.trim()),
        );
      check(q.length, 'Filen saknar envalsfrågor.');
      const plainText = (el) => {
        const v = el?.querySelector('text')?.textContent || '';
        if (el?.getAttribute('format') !== 'html') return v;
        const template = document.createElement('template');
        template.innerHTML = v;
        return template.content.textContent;
      };
      const els = q.flatMap((el, i) => {
        const question = plainText(el.querySelector('questiontext')),
          answers = [...el.querySelectorAll(':scope > answer')].map(plainText);
        check(question && answers.length >= 2, 'En fråga saknar frågetext eller alternativ.');
        return [node('h3', i + 1 + '. ' + question), ...answers.map((s) => p('☐ ' + s))];
      });
      insert(c, ...els);
    },
  );
  function stamp(s) {
    const m = /^(?:(\d{2,}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(s.trim());
    check(m, 'Ogiltig tidskod: ' + s);
    return ((Number(m[1] || 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4]);
  }
  function srt(ms) {
    return (
      [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
        .map((x) => String(x).padStart(2, '0'))
        .join(':') +
      ',' +
      String(ms % 1000).padStart(3, '0')
    );
  }
  exchange(
    'vtt',
    'Läs WebVTT som ett tidsatt textprotokoll',
    one('Klistra in WebVTT', 'WEBVTT\n\n00:00:01.000 --> 00:00:05.000\nVälkommen till lektionen.'),
    (c, s) => {
      const blocks = s
        .trim()
        .replace(/\r/g, '')
        .split(/\n[ \t]*\n/);
      check(/^WEBVTT(?:\s|$)/.test(blocks.shift()), 'Texten behöver börja med WEBVTT.');
      const rows = [];
      for (const block of blocks) {
        if (/^(NOTE(?:\s|$)|STYLE(?:\s|$)|REGION(?:\s|$))/.test(block)) continue;
        const lines = block.split('\n'),
          i = lines.findIndex((l) => l.includes('-->'));
        check(i >= 0, 'Ett avsnitt saknar tidskoder.');
        const parts = lines[i].trim().split(/\s+-->\s+/);
        check(parts.length === 2, 'Kontrollera tidsraden.');
        const [a, b] = [stamp(parts[0]), stamp(parts[1].split(/\s+/)[0])];
        check(b > a, 'Sluttiden måste ligga efter starttiden.');
        rows.push([srt(a), srt(b), lines.slice(i + 1).join(' ')]);
      }
      check(rows.length, 'Undertexten saknar segment.');
      insert(c, grid(['Start', 'Slut', 'Text'], rows));
    },
  );
  exchange(
    'srt',
    'Exportera tidsatt text till SRT-undertexter',
    one('Start | slut | replik', '00:00:01,000 | 00:00:05,000 | Välkommen till lektionen.'),
    (c, s) => {
      let previous = -1;
      const text = tuples(s, 3).map(([a, b, t], i) => {
        const start = stamp(a),
          end = stamp(b);
        check(start >= previous && end > start, 'Kontrollera tidsordningen på rad ' + (i + 1) + '.');
        previous = start;
        return i + 1 + '\r\n' + srt(start) + ' --> ' + srt(end) + '\r\n' + t;
      });
      write('undertexter.srt', 'text/plain', text.join('\r\n\r\n') + '\r\n');
    },
  );
  exchange(
    'opmlout',
    'Exportera rubrikträdet till OPML',
    () => [],
    () => write('disposition.opml', 'application/xml', treeText('opml')),
  );
  exchange(
    'opmlin',
    'Infoga rubriker från en OPML-disposition',
    one(
      'Klistra in OPML',
      '<opml version="2.0"><body><outline text="Medier"><outline text="Nyhetsvärdering"/></outline></body></opml>',
    ),
    (c, s) => {
      const xml = parseXml(s, 'opml'),
        els = [];
      function visit(parent, depth) {
        for (const el of parent?.children || []) {
          if (el.tagName !== 'outline') continue;
          check(depth <= 40 && els.length < 1000, 'Dispositionen är för stor.');
          const text = el.getAttribute('text') || el.getAttribute('title');
          check(text, 'En rubrik saknar text.');
          els.push(node('h' + Math.min(depth, 3), text));
          visit(el, depth + 1);
        }
      }
      visit(xml.querySelector('opml > body'), 1);
      check(els.length, 'Dispositionen saknar rubriker.');
      insert(c, ...els);
    },
  );
  exchange(
    'freemind',
    'Exportera rubriker som en FreeMind-tankekarta',
    () => [],
    () => write('tankekarta.mm', 'application/xml', treeText('freemind')),
  );
  return { groups };
})();
