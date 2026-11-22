'use strict';
const ManuscriptCodec = (() => {
  const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math',
    W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    NS = 'http://www.w3.org/1998/Math/MathML';
  const esc = OfficeOO.esc;
  const one = (n, k) => [...(n?.children || [])].find((e) => e.localName === k),
    wa = (n, k) => n?.getAttributeNS(W, k);
  const spec = {
    sub: ['Index', ['Bas', 'x'], ['Index', 'i']],
    subsup: ['Index och exponent', ['Bas', 'x'], ['Index', 'i'], ['Exponent', '2']],
    nthroot: ['Rot', ['Uttryck', 'x'], ['Grad', '3']],
    matrix: ['Matris', ['En rad per rad, celler skilda med |', 'a | b\nc | d']],
    nary: [
      'Summa, produkt eller integral',
      ['Symbol', ['∑', '∏', '∫']],
      ['Nedre gräns', 'i = 1'],
      ['Övre gräns', 'n'],
      ['Uttryck', 'xᵢ'],
    ],
    bar: ['Överstreck', ['Uttryck', 'x']],
    accent: ['Accent', ['Uttryck', 'v'], ['Accent', ['→', '^', '~']]],
    delimit: ['Avgränsare', ['Uttryck', 'a + b'], ['Par', ['( )', '[ ]', '| |', '{ }']]],
    limit: ['Gränsvärde', ['Villkor', 'x → 0'], ['Uttryck', 'f(x)']],
    aligned: ['Ekvationssystem', ['En ekvation per rad', 'x + y = 4\nx − y = 2']],
  };
  const xml = (k, body) => '<m:' + k + '>' + body + '</m:' + k + '>',
    mr = (t) => xml('r', xml('t', esc(t))),
    part = (k, v) => xml(k, mr(v)),
    val = (k, v) => '<m:' + k + ' m:val="' + esc(v) + '"/>',
    rows = (s) => s.split(/\r?\n/).map((r) => r.split('|').map((x) => x.trim()));
  function validate(k, v) {
    Fieldwork.check(
      v.every((s) => s.trim() && s.length <= 4000),
      'Fyll i alla fält (högst 4 000 tecken).',
    );
    if (k === 'matrix') {
      const a = rows(v[0]);
      Fieldwork.check(
        a.length <= 20 && a[0].length <= 16 && a.every((r) => r.length === a[0].length && r.every(Boolean)),
        'Matrisen behöver lika många värden på varje rad och högst 20 × 16 celler.',
      );
    }
    if (k === 'aligned') Fieldwork.check(v[0].split('\n').length <= 30, 'Högst 30 ekvationer.');
  }
  function nativeMath(k, v) {
    const [a, b, c, d] = v;
    switch (k) {
      case 'sub':
        return xml('sSub', part('e', a) + part('sub', b));
      case 'subsup':
        return xml('sSubSup', part('e', a) + part('sub', b) + part('sup', c));
      case 'nthroot':
        return xml('rad', part('deg', b) + part('e', a));
      case 'matrix':
        return xml(
          'm',
          rows(a)
            .map((r) => xml('mr', r.map((v) => part('e', v)).join('')))
            .join(''),
        );
      case 'nary':
        return xml(
          'nary',
          xml('naryPr', val('chr', a) + val('limLoc', 'undOvr')) +
            part('sub', b) +
            part('sup', c) +
            part('e', d),
        );
      case 'bar':
        return xml('bar', xml('barPr', val('pos', 'top')) + part('e', a));
      case 'accent':
        return xml('acc', xml('accPr', val('chr', b)) + part('e', a));
      case 'delimit':
        return xml('d', xml('dPr', val('begChr', b[0]) + val('endChr', b.at(-1))) + part('e', a));
      case 'limit':
        return xml('limLow', part('e', 'lim') + part('lim', a)) + mr(' ' + b);
      case 'aligned':
        return xml(
          'eqArr',
          a
            .split('\n')
            .map((v) => part('e', v))
            .join(''),
        );
    }
  }
  function mathXml(el) {
    const k = el.dataset.msMath;
    return '<m:oMath xmlns:m="' + M + '">' + nativeMath(k, JSON.parse(el.dataset.msArgs)) + '</m:oMath>';
  }
  function renderMath(k, v) {
    const [a, b, c, d] = v,
      el = node('span');
    el.dataset.msMath = k;
    el.dataset.msArgs = JSON.stringify(v);
    el.title = 'Dubbelklicka för att redigera ekvationen';
    el.contentEditable = 'false';
    const m = (name, ...children) => {
        const e = document.createElementNS(NS, name);
        e.append(...children);
        return e;
      },
      t = (s) => m('mtext', s);
    let expr;
    switch (k) {
      case 'sub':
        expr = m('msub', t(a), t(b));
        break;
      case 'subsup':
        expr = m('msubsup', t(a), t(b), t(c));
        break;
      case 'nthroot':
        expr = m('mroot', t(a), t(b));
        break;
      case 'matrix':
      case 'aligned':
        expr = m(
          'mtable',
          ...(k === 'matrix' ? rows(a) : a.split('\n').map((s) => [s])).map((row) =>
            m('mtr', ...row.map((v) => m('mtd', t(v)))),
          ),
        );
        break;
      case 'nary':
        expr = m('mrow', m('munderover', m('mo', a), t(b), t(c)), t(d));
        break;
      case 'bar':
      case 'accent':
        expr = m('mover', t(a), m('mo', k === 'bar' ? '¯' : b));
        break;
      case 'delimit':
        expr = m('mrow', m('mo', b[0]), t(a), m('mo', b.at(-1)));
        break;
      case 'limit':
        expr = m('mrow', m('munder', m('mi', 'lim'), t(a)), t(b));
        break;
    }
    el.append(m('math', expr));
    return el;
  }
  function editMath(k, old, done) {
    const [title, ...fields] = spec[k],
      current = old ? JSON.parse(old.dataset.msArgs) : null;
    Fieldwork.ask(
      title,
      fields.map(([label, def], i) =>
        Array.isArray(def)
          ? Fieldwork.select(label, current ? [current[i], ...def.filter((v) => v !== current[i])] : def)
          : Fieldwork.input(label, current?.[i] ?? def, k === 'matrix' || k === 'aligned'),
      ),
      (...args) => {
        validate(k, args);
        done(renderMath(k, args));
      },
      old ? 'Spara' : 'Infoga',
    );
  }
  ed.addEventListener('dblclick', (e) => {
    const el = e.target.closest('[data-ms-math]');
    if (el)
      editMath(el.dataset.msMath, el, (n) => {
        el.replaceWith(n);
        changed();
      });
  });
  function readMath(n, parent) {
    if (n.namespaceURI !== M || n.localName !== 'oMath') return false;
    const f = n.firstElementChild;
    if (!f) return false;
    const value = (k) => one(f, k)?.textContent || '',
      attr = (group, key) => one(one(f, group), key)?.getAttributeNS(M, 'val');
    let k, args;
    switch (f.localName) {
      case 'sSub':
        k = 'sub';
        args = [value('e'), value('sub')];
        break;
      case 'sSubSup':
        k = 'subsup';
        args = [value('e'), value('sub'), value('sup')];
        break;
      case 'rad':
        if (!value('deg')) return false;
        k = 'nthroot';
        args = [value('e'), value('deg')];
        break;
      case 'm':
        k = 'matrix';
        args = [
          [...f.children]
            .filter((x) => x.localName === 'mr')
            .map((row) =>
              [...row.children]
                .filter((x) => x.localName === 'e')
                .map((x) => x.textContent)
                .join(' | '),
            )
            .join('\n'),
        ];
        break;
      case 'nary':
        k = 'nary';
        args = [attr('naryPr', 'chr') || '∫', value('sub'), value('sup'), value('e')];
        break;
      case 'bar':
        k = 'bar';
        args = [value('e')];
        break;
      case 'acc':
        k = 'accent';
        args = [value('e'), attr('accPr', 'chr') || '^'];
        break;
      case 'd':
        k = 'delimit';
        args = [value('e'), (attr('dPr', 'begChr') || '(') + ' ' + (attr('dPr', 'endChr') || ')')];
        break;
      case 'limLow':
        if (value('e') !== 'lim') return false;
        k = 'limit';
        args = [value('lim'), f.nextElementSibling?.textContent.trim() || ''];
        break;
      case 'eqArr':
        k = 'aligned';
        args = [
          [...f.children]
            .filter((x) => x.localName === 'e')
            .map((x) => x.textContent)
            .join('\n'),
        ];
        break;
      default:
        return false;
    }
    if (f.nextElementSibling && k !== 'limit') return false;
    parent.append(renderMath(k, args));
    return true;
  }
  function styleCSS(s) {
    return {
      fontFamily: s.font,
      fontSize: s.size + 'pt',
      color: s.color,
      fontWeight: s.weight.includes('Fet') ? 'bold' : 'normal',
      fontStyle: s.weight.toLowerCase().includes('kursiv') ? 'italic' : 'normal',
    };
  }
  function wordStyles(layout) {
    return (layout.namedStyles || [])
      .map(
        (s) =>
          '<w:style w:type="' +
          esc(s.kind) +
          '" w:customStyle="1" w:styleId="' +
          esc(s.id) +
          '"><w:name w:val="' +
          esc(s.name) +
          '"/>' +
          (s.kind === 'paragraph'
            ? '<w:basedOn w:val="Normal"/>' +
              (s.next ? '<w:next w:val="' + esc(s.next === 'normal' ? 'Normal' : s.next) + '"/>' : '')
            : '') +
          '<w:qFormat/><w:rPr><w:rFonts w:ascii="' +
          esc(s.font) +
          '" w:hAnsi="' +
          esc(s.font) +
          '"/><w:b w:val="' +
          (s.weight.includes('Fet') ? '1' : '0') +
          '"/><w:i w:val="' +
          (s.weight.toLowerCase().includes('kursiv') ? '1' : '0') +
          '"/><w:color w:val="' +
          esc(s.color.slice(1)) +
          '"/><w:sz w:val="' +
          Math.round(s.size * 2) +
          '"/></w:rPr></w:style>',
      )
      .join('');
  }
  function readStyles(l, styles) {
    const defs = [];
    for (const [id, n] of styles) {
      if (!/^PyStyle[\da-f]+$/i.test(id)) continue;
      const pr = one(n, 'rPr'),
        get = (k) => wa(one(pr, k), 'val'),
        kind = wa(n, 'type');
      if (!['character', 'paragraph'].includes(kind)) continue;
      const next = wa(one(n, 'next'), 'val'),
        b = get('b') === '1',
        i = get('i') === '1',
        color = get('color');
      defs.push({
        id,
        kind,
        name: wa(one(n, 'name'), 'val') || id,
        font: wa(one(pr, 'rFonts'), 'ascii') || 'Calibri',
        color: /^[a-f0-9]{6}$/i.test(color) ? '#' + color : '#302938',
        size: Math.max(5, Math.min(144, (+get('sz') || 22) / 2)),
        weight: b ? (i ? 'Fet kursiv' : 'Fet') : i ? 'Kursiv' : 'Normal',
        next: next === 'Normal' ? 'normal' : next || '',
      });
    }
    if (defs.length) l.namedStyles = defs;
  }
  return { styleCSS, wordStyles, readStyles, mathXml, readMath, editMath };
})();
