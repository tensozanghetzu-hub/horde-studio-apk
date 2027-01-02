/* Safe card HTML: shows a card's own layout in the chat, built only from a
   fixed allow-list. A card or a model writes the text; this module reads it
   tag by tag and builds real page nodes (createElement / createTextNode /
   setAttribute). It never uses innerHTML, never evaluates text as code and
   never keeps an attribute that is not on the list. A tag that is not on the
   allow-list is shown as plain text, so nothing vanishes. Blocked tags
   (script, style, iframe, svg ...) and their content are dropped.

   The stored message, the prompt, the export and the model never change:
   this runs only where the chat is drawn. */
(function (global) {
  'use strict';

  /* Tags the card may use. */
  var TAGS = {
    p: 1, br: 1, div: 1, span: 1, b: 1, strong: 1, i: 1, em: 1, u: 1, s: 1,
    small: 1, sub: 1, sup: 1, hr: 1, h1: 1, h2: 1, h3: 1, h4: 1,
    ul: 1, ol: 1, li: 1, blockquote: 1, code: 1, pre: 1,
    table: 1, thead: 1, tbody: 1, tr: 1, th: 1, td: 1,
    details: 1, summary: 1, img: 1
  };
  var VOID = { br: 1, hr: 1, img: 1 };
  /* Tags that are never used. The first group drops only the tag and keeps
     the text inside (a link's label stays readable); the second group drops
     the tag and everything up to its close, so script and style source never
     reaches the screen. */
  var BLOCK_TAG = {
    a: 1, form: 1, button: 1, input: 1, link: 1, meta: 1, base: 1, embed: 1,
    source: 1, track: 1, param: 1, select: 1, option: 1, optgroup: 1, label: 1
  };
  var BLOCK_BODY = {
    script: 1, style: 1, iframe: 1, object: 1, template: 1, noscript: 1,
    svg: 1, math: 1, textarea: 1, video: 1, audio: 1, canvas: 1, title: 1,
    head: 1, frameset: 1, frame: 1, applet: 1, portal: 1, xmp: 1,
    plaintext: 1, noembed: 1, noframes: 1
  };
  /* Class names a card may use. Every one has a rule in the app's own style
     sheet; any other name is dropped. */
  var CLASSES = {
    'hsc-center': 1, 'hsc-right': 1, 'hsc-small': 1, 'hsc-muted': 1,
    'hsc-frame': 1, 'hsc-card': 1, 'hsc-indent': 1, 'hsc-nowrap': 1
  };
  var MAX_DEPTH = 32;
  var MAX_NODES = 500;
  var MAX_DIM = 2048;
  var MAX_SPAN = 8;
  var MAX_ATTR = 200;
  var MAX_TAG = 4096;

  /* One tag: name, optional attributes, optional self close. The attribute
     part is read again by buildElement, which keeps only listed names. */
  var TAG_RE = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/;
  var ATTR_RE = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  var NAME_RE = /<\s*\/?\s*([a-zA-Z][a-zA-Z0-9]*)(?=[\s\/>])/g;

  function lower(s) { return String(s == null ? '' : s).toLowerCase(); }

  /* Decode the few text entities a card uses. Decoding happens after the
     tag scan, so a decoded "<" is always text, never a new tag. */
  function decode(s) {
    return String(s == null ? '' : s).replace(/&(#[xX][0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z]{2,6});/g, function (m, g) {
      var low = g.toLowerCase();
      if (low === 'amp') return '&';
      if (low === 'lt') return '<';
      if (low === 'gt') return '>';
      if (low === 'quot') return '"';
      if (low === 'apos') return "'";
      if (low === 'nbsp') return '\u00a0';
      if (low.charAt(0) === '#') {
        var cp = low.charAt(1) === 'x' ? parseInt(low.slice(2), 16) : parseInt(low.slice(1), 10);
        if (isFinite(cp) && cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) {
          try { return String.fromCodePoint(cp); } catch (e) { return '\ufffd'; }
        }
        return '\ufffd';
      }
      return m;
    });
  }

  /* Whole number within [lo, hi], or null when the value is not one. */
  function wholeNumber(v, lo, hi) {
    var s = String(v == null ? '' : v).trim();
    if (!/^\d{1,6}$/.test(s)) return null;
    var n = parseInt(s, 10);
    if (!isFinite(n) || n < lo || n > hi) return null;
    return n;
  }

  /* An image source: http(s) or a raster data URL. No script URL, no svg,
     no file path, no other data type. */
  function safeSrc(v) {
    v = decode(String(v == null ? '' : v)).trim();
    if (!v || v.length > 4000) return '';
    if (/[\s\u0000-\u001f]/.test(v)) return '';
    if (/^https?:\/\/[^\s"'<>\\]+$/i.test(v)) return v;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+\/=]+$/i.test(v)) return v;
    return '';
  }

  /* True when the text carries at least one allow-listed tag. Blocked and
     unknown tags do not count: those stay plain text. */
  function hasMarkup(text) {
    var s = String(text == null ? '' : text);
    if (s.indexOf('<') === -1) return false;
    var m;
    NAME_RE.lastIndex = 0;
    while ((m = NAME_RE.exec(s))) {
      if (TAGS[m[1].toLowerCase()]) return true;
    }
    return false;
  }

  /* Skip a blocked tag with a body: from just after its open tag to just
     after its matching close tag (nested same-name tags count). An unclosed
     block runs to the end of the text. */
  function skipBlocked(text, from, name) {
    var re = new RegExp('<\\s*(/?)\\s*' + name + '(?=[\\s/>])[^>]*>', 'gi');
    re.lastIndex = from;
    var depth = 1, m;
    while ((m = re.exec(text))) {
      if (m[1] === '/') depth--;
      else if (!/\/\s*>$/.test(m[0])) depth++;
      if (depth <= 0) return re.lastIndex;
    }
    return text.length;
  }

  /* Inline styles: a fixed property list, checked value by value. The raw
     style text is never kept. A declaration outside the list, or a value
     that does not parse exactly, is dropped. There is no url(), no var(),
     no expression(), no position: fixed and no !important. */
  var STYLE_MAX_DECLS = 24;
  var STYLE_MAX_VALUE = 160;

  var COLOR_NAMES = {
    transparent: 1, black: 1, silver: 1, gray: 1, grey: 1, white: 1, maroon: 1,
    red: 1, purple: 1, fuchsia: 1, green: 1, lime: 1, olive: 1, yellow: 1,
    navy: 1, blue: 1, teal: 1, aqua: 1, cyan: 1, magenta: 1, orange: 1, pink: 1,
    brown: 1, gold: 1, indigo: 1, violet: 1, tomato: 1, coral: 1, salmon: 1,
    khaki: 1, beige: 1, ivory: 1, lavender: 1, turquoise: 1, crimson: 1,
    orangered: 1, deeppink: 1, hotpink: 1, royalblue: 1, steelblue: 1,
    slategray: 1, slategrey: 1, lightgray: 1, lightgrey: 1, darkgray: 1,
    darkgrey: 1, whitesmoke: 1, gainsboro: 1, aliceblue: 1, rebeccapurple: 1
  };
  var BORDER_STYLE = { solid: 1, dashed: 1, dotted: 1, double: 1, none: 1 };
  var HEX_COLOR_RE = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
  var NUM_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

  function num(v) { return NUM_RE.test(v) ? parseFloat(v) : NaN; }

  /* A color: #hex, rgb()/rgba(), hsl()/hsla() with plain numbers, or a named
     color from the short list. Anything else is ''. */
  function cssColor(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (!v) return '';
    if (COLOR_NAMES[v]) return v;
    if (HEX_COLOR_RE.test(v)) return v;
    var m = /^(rgba?|hsla?)\(([^()]*)\)$/.exec(v);
    if (!m) return '';
    var fn = m[1], parts = m[2].split(','), out = [], i, p, n;
    if (parts.length !== 3 && parts.length !== 4) return '';
    for (i = 0; i < parts.length; i++) {
      p = parts[i].trim();
      if (!p) return '';
      if (i === 3) {
        if (p.charAt(p.length - 1) === '%') {
          n = num(p.slice(0, -1));
          if (!(n >= 0 && n <= 100)) return '';
          out.push(String(n) + '%');
        } else {
          n = num(p);
          if (!(n >= 0 && n <= 1)) return '';
          out.push(String(n));
        }
      } else if (fn === 'rgb' || fn === 'rgba') {
        if (p.charAt(p.length - 1) === '%') {
          n = num(p.slice(0, -1));
          if (!(n >= 0 && n <= 100)) return '';
          out.push(String(n) + '%');
        } else {
          n = num(p);
          if (!(n >= 0 && n <= 255)) return '';
          out.push(String(Math.round(n)));
        }
      } else if (i === 0) {
        n = num(p.replace(/deg$/, ''));
        if (!(n >= -360 && n <= 360)) return '';
        out.push(String(n));
      } else {
        if (p.charAt(p.length - 1) !== '%') return '';
        n = num(p.slice(0, -1));
        if (!(n >= 0 && n <= 100)) return '';
        out.push(String(n) + '%');
      }
    }
    return fn + '(' + out.join(',') + ')';
  }

  /* Split on a separator that sits outside parentheses. Null when the
     parentheses do not balance. */
  function splitTop(s, sep) {
    s = String(s == null ? '' : s);
    var out = [], cur = '', depth = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth < 0) return null; }
      if (c === sep && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    if (depth !== 0) return null;
    out.push(cur);
    return out.map(function (x) { return x.trim(); });
  }

  /* Split on whitespace that sits outside parentheses. */
  function tokens(s) {
    s = String(s == null ? '' : s);
    var out = [], cur = '', depth = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth < 0) return null; }
      if (depth === 0 && (c === ' ' || c === '\t' || c === '\n' || c === '\r')) {
        if (cur) { out.push(cur); cur = ''; }
        continue;
      }
      cur += c;
    }
    if (depth !== 0) return null;
    if (cur) out.push(cur);
    return out;
  }

  /* One length: a number with an allowed unit, or a bare 0. */
  function cssLen(v, o) {
    o = o || {};
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (o.auto && v === 'auto') return 'auto';
    var m = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|em|rem|%)?$/.exec(v);
    if (!m) return '';
    var n = parseFloat(m[1]), u = m[2] || '';
    if (!u) return n === 0 ? '0' : '';
    if (o.units && o.units.indexOf(u) === -1) return '';
    if (u === '%') {
      var loPct = o.minPct != null ? o.minPct : 0;
      var hiPct = o.maxPct != null ? o.maxPct : 100;
      return n >= loPct && n <= hiPct ? String(n) + '%' : '';
    }
    var lo = o.min != null ? o.min : 0;
    var hi = o.max != null ? o.max : 2000;
    return n >= lo && n <= hi ? String(n) + u : '';
  }

  function keyword(list) {
    return function (v) {
      v = String(v == null ? '' : v).trim().toLowerCase();
      return list.indexOf(v) !== -1 ? v : '';
    };
  }

  function edgeBox(v) {
    var t = tokens(v);
    if (!t || t.length < 1 || t.length > 4) return '';
    var out = [];
    for (var i = 0; i < t.length; i++) {
      var L = cssLen(t[i], { units: ['px', 'em', 'rem', '%'], max: 160, maxPct: 100, auto: true });
      if (!L) return '';
      out.push(L);
    }
    return out.join(' ');
  }

  function edgePos(v) {
    return cssLen(v, { units: ['px', 'em', 'rem', '%'], min: -500, max: 2000, minPct: -100, maxPct: 100, auto: true });
  }

  function sizeBox(v) {
    return cssLen(v, { units: ['px', 'em', 'rem', '%'], max: 2000, maxPct: 100, auto: true });
  }

  function gapBox(v) {
    var t = tokens(v);
    if (!t || t.length < 1 || t.length > 2) return '';
    var out = [];
    for (var i = 0; i < t.length; i++) {
      var L = cssLen(t[i], { units: ['px', 'em', 'rem'], max: 80 });
      if (!L) return '';
      out.push(L);
    }
    return out.join(' ');
  }

  function radiusBox(v) {
    var t = tokens(v);
    if (!t || t.length < 1 || t.length > 4) return '';
    var out = [];
    for (var i = 0; i < t.length; i++) {
      var L = cssLen(t[i], { units: ['px', 'em', 'rem', '%'], max: 999, maxPct: 50 });
      if (!L) return '';
      out.push(L);
    }
    return out.join(' ');
  }

  function fontSize(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    var m = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|em|rem|%)$/.exec(v);
    if (!m) return '';
    var n = parseFloat(m[1]), u = m[2];
    if (u === 'px') return n >= 8 && n <= 48 ? String(n) + 'px' : '';
    if (u === '%') return n >= 50 && n <= 250 ? String(n) + '%' : '';
    return n >= 0.5 && n <= 3 ? String(n) + u : '';
  }

  function lineHeight(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (NUM_RE.test(v)) {
      var n = parseFloat(v);
      return n >= 1 && n <= 3 ? String(n) : '';
    }
    return cssLen(v, { units: ['px', 'em', '%'], max: 80, maxPct: 300 });
  }

  function letterSpacing(v) {
    return cssLen(v, { units: ['px', 'em'], min: -2, max: 10 });
  }

  function fontWeight(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (v === 'normal' || v === 'bold' || v === 'bolder' || v === 'lighter') return v;
    return /^[1-9]00$/.test(v) ? v : '';
  }

  function opacityVal(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    var n = num(v);
    return n >= 0 && n <= 1 ? String(n) : '';
  }

  function flexVal(v) {
    var t = tokens(v);
    if (!t || t.length < 1 || t.length > 3) return '';
    if (t.length === 1 && t[0].toLowerCase() === 'none') return 'none';
    var out = [], gotNumber = false;
    for (var i = 0; i < t.length; i++) {
      var s = t[i].toLowerCase();
      if (s === 'auto') { out.push('auto'); continue; }
      if (NUM_RE.test(s)) {
        var n = parseFloat(s);
        if (n < 0 || n > 10) return '';
        out.push(String(n)); gotNumber = true; continue;
      }
      var L = cssLen(s, { units: ['px', 'em', 'rem', '%'], max: 2000, maxPct: 100 });
      if (!L) return '';
      out.push(L);
    }
    if (!gotNumber && !(out.length === 1 && out[0] === 'auto')) return '';
    return out.join(' ');
  }

  function borderVal(v) {
    var t = tokens(v);
    if (!t || t.length < 1 || t.length > 3) return '';
    var w = '', st = '', col = '';
    for (var i = 0; i < t.length; i++) {
      var s = t[i].toLowerCase();
      if (!st && BORDER_STYLE[s]) { st = s; continue; }
      if (!w) {
        if (s === 'thin' || s === 'medium' || s === 'thick') { w = s; continue; }
        var L = cssLen(s, { units: ['px'], max: 20 });
        if (L) { w = L; continue; }
      }
      if (!col) {
        var c = cssColor(s);
        if (c) { col = c; continue; }
      }
      return '';
    }
    if (!w && !st && !col) return '';
    return [w, st, col].filter(Boolean).join(' ');
  }

  function gradientVal(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (v.indexOf('linear-gradient(') !== 0 || v.charAt(v.length - 1) !== ')') return '';
    var inner = v.slice('linear-gradient('.length, -1);
    var depth = 0, i, c, x;
    for (i = 0; i < inner.length; i++) {
      c = inner.charAt(i);
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth < 0) return ''; }
    }
    if (depth !== 0) return '';
    var parts = splitTop(inner, ',');
    if (!parts || parts.length < 2 || parts.length > 8) return '';
    var dir = '', start = 0, first = parts[0];
    if (/^to\s+(top|bottom|left|right)(\s+(top|bottom|left|right))?$/.test(first) ||
        /^[+-]?(?:\d+\.?\d*|\.\d+)(deg|turn|rad|grad)$/.test(first)) {
      dir = first.replace(/\s+/g, ' '); start = 1;
    }
    if (parts.length - start < 2) return '';
    var stops = [];
    for (i = start; i < parts.length; i++) {
      var t = tokens(parts[i]);
      if (!t || t.length < 1 || t.length > 3) return '';
      var col = cssColor(t[0]);
      if (!col) return '';
      var stop = col;
      for (x = 1; x < t.length; x++) {
        var pos = cssLen(t[x], { units: ['%', 'px'], max: 1000, maxPct: 100 });
        if (!pos) return '';
        stop += ' ' + pos;
      }
      stops.push(stop);
    }
    return 'linear-gradient(' + (dir ? dir + ', ' : '') + stops.join(', ') + ')';
  }

  function backgroundVal(v) {
    return cssColor(v) || gradientVal(v);
  }

  function shadowVal(v, allowInset) {
    var parts = splitTop(v, ',');
    if (!parts || parts.length < 1 || parts.length > 4) return '';
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var t = tokens(parts[i]);
      if (!t || t.length < 2) return '';
      var j = 0, inset = false, lens = [], col = '';
      if (allowInset && t[0].toLowerCase() === 'inset') { inset = true; j = 1; }
      for (; j < t.length; j++) {
        var s = t[j].toLowerCase();
        if (lens.length < 4) {
          var L = cssLen(s, { units: ['px'], min: -100, max: 100 });
          if (L) { lens.push(L); continue; }
        }
        if (!col) {
          var c = cssColor(s);
          if (c) { col = c; continue; }
        }
        return '';
      }
      if (lens.length < 2) return '';
      if (lens.length > 2 && parseFloat(lens[2]) < 0) return '';
      out.push((inset ? 'inset ' : '') + lens.join(' ') + (col ? ' ' + col : ''));
    }
    return out.join(', ');
  }

  var STYLE = {
    'display': keyword(['block', 'inline', 'inline-block', 'flex', 'inline-flex', 'none']),
    'position': keyword(['relative', 'absolute']),
    'top': edgePos, 'right': edgePos, 'bottom': edgePos, 'left': edgePos,
    'flex-direction': keyword(['row', 'row-reverse', 'column', 'column-reverse']),
    'flex-wrap': keyword(['nowrap', 'wrap', 'wrap-reverse']),
    'align-items': keyword(['flex-start', 'flex-end', 'center', 'stretch', 'baseline']),
    'justify-content': keyword(['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly']),
    'flex': flexVal,
    'gap': gapBox,
    'margin': edgeBox, 'margin-top': edgeBox, 'margin-right': edgeBox, 'margin-bottom': edgeBox, 'margin-left': edgeBox,
    'padding': edgeBox, 'padding-top': edgeBox, 'padding-right': edgeBox, 'padding-bottom': edgeBox, 'padding-left': edgeBox,
    'width': sizeBox, 'height': sizeBox, 'min-width': sizeBox, 'max-width': sizeBox, 'min-height': sizeBox, 'max-height': sizeBox,
    'box-sizing': keyword(['border-box']),
    'overflow': keyword(['hidden', 'visible']),
    'border-radius': radiusBox,
    'border': borderVal, 'border-top': borderVal, 'border-right': borderVal, 'border-bottom': borderVal, 'border-left': borderVal,
    'background': backgroundVal, 'background-color': cssColor,
    'color': cssColor,
    'font-size': fontSize,
    'font-weight': fontWeight,
    'font-style': keyword(['normal', 'italic']),
    'line-height': lineHeight,
    'letter-spacing': letterSpacing,
    'text-align': keyword(['left', 'center', 'right', 'justify']),
    'text-transform': keyword(['none', 'uppercase', 'lowercase', 'capitalize']),
    'white-space': keyword(['normal', 'nowrap', 'pre-wrap']),
    'text-shadow': function (v) { return shadowVal(v, false); },
    'box-shadow': function (v) { return shadowVal(v, true); },
    'vertical-align': keyword(['top', 'middle', 'bottom', 'baseline']),
    'opacity': opacityVal
  };

  /* Read a style attribute into a canonical list of allowed declarations.
     The input text is never kept as written. */
  function styleText(raw) {
    var s = String(raw == null ? '' : raw).replace(/\/\*[\s\S]*?\*\//g, '');
    var decls = splitTop(s, ';');
    if (!decls) return '';
    var out = [], seen = {}, n = 0;
    for (var i = 0; i < decls.length; i++) {
      var d = decls[i];
      if (!d) continue;
      var p = d.indexOf(':');
      if (p < 1) continue;
      var prop = d.slice(0, p).trim().toLowerCase();
      var val = d.slice(p + 1).trim();
      if (!prop || !val || seen[prop] || val.length > STYLE_MAX_VALUE) continue;
      var fn = STYLE[prop];
      if (!fn) continue;
      var v = fn(val);
      if (!v) continue;
      seen[prop] = 1;
      out.push(prop + ':' + v);
      if (++n >= STYLE_MAX_DECLS) break;
    }
    return out.join(';');
  }

  /* Build one allowed element from its attribute text. Returns null when an
     img has no safe source. Every attribute not named here is dropped. */
  function buildElement(doc, name, attrSrc) {
    var el = doc.createElement(name);
    var src = '';
    ATTR_RE.lastIndex = 0;
    var m;
    while ((m = ATTR_RE.exec(attrSrc))) {
      var an = lower(m[1]);
      var av = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ''));
      if (an === 'title' || an === 'alt') {
        if (name === 'img' && an === 'title') continue;
        el.setAttribute(an, decode(av).slice(0, MAX_ATTR));
      } else if (an === 'style') {
        var st = styleText(av);
        if (st) el.setAttribute('style', st);
      } else if (an === 'class') {
        var keep = String(av).split(/\s+/).filter(function (c) { return CLASSES[c]; });
        if (keep.length) el.setAttribute('class', keep.join(' '));
      } else if (name === 'img' && (an === 'width' || an === 'height')) {
        var d = wholeNumber(av, 1, MAX_DIM);
        if (d !== null) el.setAttribute(an, String(d));
      } else if ((name === 'td' || name === 'th') && (an === 'colspan' || an === 'rowspan')) {
        var sp = wholeNumber(av, 1, MAX_SPAN);
        if (sp !== null) el.setAttribute(an, String(sp));
      } else if (name === 'details' && an === 'open') {
        el.setAttribute('open', '');
      } else if (name === 'img' && an === 'src') {
        var s = safeSrc(av);
        if (s) src = s;
      }
      /* everything else (on*, style, id, name, srcset, ...) is dropped */
    }
    if (name === 'img') {
      if (!src) return null;
      el.setAttribute('loading', 'lazy');
      el.setAttribute('referrerpolicy', 'no-referrer');
      el.setAttribute('src', src);
    }
    return el;
  }

  /* Draw the text into a fresh container element and return it. The caller
     then moves the children into the target node. */
  function build(text, doc) {
    var s = String(text == null ? '' : text);
    var root = doc.createElement('div');
    var stack = [{ name: '#root', el: root }];
    var nodes = 0, i = 0, n = s.length;
    function cur() { return stack[stack.length - 1].el; }
    function textOut(t) { if (t) cur().appendChild(doc.createTextNode(decode(t))); }
    while (i < n) {
      var lt = s.indexOf('<', i);
      if (lt === -1) { textOut(s.slice(i)); break; }
      if (lt > i) textOut(s.slice(i, lt));
      if (s.substr(lt, 4) === '<!--') {
        var ce = s.indexOf('-->', lt + 4);
        i = ce === -1 ? n : ce + 3;
        continue;
      }
      if (s.charAt(lt + 1) === '!' || s.charAt(lt + 1) === '?') {
        var gt0 = s.indexOf('>', lt + 2);
        i = gt0 === -1 ? n : gt0 + 1;
        continue;
      }
      var win = s.slice(lt, lt + MAX_TAG);
      var m = TAG_RE.exec(win);
      if (!m) { textOut('<'); i = lt + 1; continue; }
      var raw = m[0], close = m[1] === '/', name = lower(m[2]), attrSrc = m[3] || '';
      var selfClose = m[4] === '/' || !!VOID[name];
      i = lt + raw.length;
      if (BLOCK_BODY[name]) {
        if (close) continue;
        if (selfClose) continue;
        i = skipBlocked(s, i, name);
        continue;
      }
      if (BLOCK_TAG[name]) continue;        /* tag dropped, text inside stays */
      if (!TAGS[name]) { textOut(raw); continue; }   /* unknown tag shows as text */
      if (close) {
        var found = -1;
        for (var k = stack.length - 1; k >= 1; k--) if (stack[k].name === name) { found = k; break; }
        if (found !== -1) stack.length = found;
        continue;
      }
      nodes++;
      if (nodes > MAX_NODES) { textOut(s.slice(lt)); break; }
      var el = buildElement(doc, name, attrSrc);
      if (!el) continue;                    /* img with no safe source */
      cur().appendChild(el);
      if (!selfClose && stack.length <= MAX_DEPTH) stack.push({ name: name, el: el });
    }
    return root;
  }

  /* Clear `el` and draw `text` into it as safe nodes. On any failure the
     target gets the plain text (textContent), never live HTML. Returns true
     when the safe drawing ran. */
  function render(el, text) {
    if (!el) return false;
    var raw = String(text == null ? '' : text);
    var doc = el.ownerDocument || (typeof document !== 'undefined' ? document : null);
    try {
      if (!doc) throw new Error('no document');
      var root = build(raw, doc);
      el.textContent = '';
      while (el.firstChild) el.removeChild(el.firstChild);
      while (root.firstChild) {
        var c = root.firstChild;
        root.removeChild(c);
        el.appendChild(c);
      }
      if (el.classList && typeof el.classList.add === 'function') el.classList.add('hsc-html');
      return true;
    } catch (e) {
      try {
        if (el.classList && typeof el.classList.remove === 'function') el.classList.remove('hsc-html');
        el.textContent = raw;
      } catch (e2) {
        if (doc && doc.createTextNode) el.appendChild(doc.createTextNode(raw));
      }
      return false;
    }
  }

  global.SafeHtml = { hasMarkup: hasMarkup, render: render };
})(typeof window !== 'undefined' ? window : this);
