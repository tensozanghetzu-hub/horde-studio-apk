/* Card generators and small per-chat variables.
 *
 * AICC cards can carry `[Create Name]` randomizers. Their definitions live in
 * `data.generators` of the AICC card file. A SillyTavern export of the same
 * card drops them and leaves only the markers, so this module works both ways:
 *
 *   - with definitions: a greeting marker is rolled once when the chat starts
 *   - without definitions: the marker is removed and the card's own fallback
 *     text applies
 *
 * It also reads `[[set: x = value]]` lines and answers `{{getvar::x}}` from
 * the chat's own record. Nothing here names a particular card or generator.
 */
(function (global) {
  'use strict';

  var MAX_FIELDS = 100;
  var MAX_OPTIONS = 1000;
  var MAX_COUNT = 10;
  var MAX_VALUE = 4000;
  var MAX_OUTPUT = 12000;

  function str(v) { return v == null ? '' : String(v); }
  function trim(v) { return str(v).trim(); }
  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : fallback;
  }
  function clip(s, n) { s = str(s); return s.length > n ? s.slice(0, n) : s; }

  /* Make one definition safe to keep and read. Unknown keys are dropped: the
     roll reads only the fields below and nothing here executes card text. */
  function normalizeOne(g) {
    if (!g || typeof g !== 'object') return null;
    var name = trim(g.name);
    if (!name) return null;
    var rawFields = Array.isArray(g.fields) ? g.fields : [];
    var fields = [];
    rawFields.slice(0, MAX_FIELDS).forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      var fn = trim(f.name);
      if (!fn) return;
      var kind = trim(f.kind).toLowerCase();
      var opts = Array.isArray(f.options) ? f.options : null;
      if (opts || kind === 'options') {
        var list = [];
        (opts || []).slice(0, MAX_OPTIONS).forEach(function (o) {
          if (o == null) return;
          var value, weight;
          if (typeof o === 'object') {
            value = clip(o.value, MAX_VALUE);
            weight = o.weight === undefined ? 1 : num(o.weight, 1);
          } else {
            value = clip(o, MAX_VALUE);
            weight = 1;
          }
          if (!trim(value) || !(weight > 0)) return;
          list.push({ value: value, weight: weight });
        });
        fields.push({ name: fn, kind: 'options', options: list });
        return;
      }
      var mn = num(f.min !== undefined ? f.min : f.from, NaN);
      var mx = num(f.max !== undefined ? f.max : f.to, NaN);
      if (isFinite(mn) && isFinite(mx)) {
        if (mn > mx) { var t = mn; mn = mx; mx = t; }
        var step = num(f.step, 1);
        if (!(step > 0)) step = 1;
        fields.push({ name: fn, kind: 'range', min: mn, max: mx, step: step,
          unit: clip(f.unit || '', 24) });
      }
    });
    if (!fields.length) return null;
    return {
      name: clip(name, 120),
      template: clip(g.template || '', 4000),
      modelTriggerable: g.modelTriggerable === true || g.model_triggerable === true,
      fields: fields
    };
  }

  /* Accept an array, a single generator, or a pack ({generators:[...]}). */
  function normalize(input) {
    var raw = input;
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && Array.isArray(raw.generators)) {
      raw = raw.generators;
    }
    if (!Array.isArray(raw)) raw = raw && typeof raw === 'object' ? [raw] : [];
    var out = [];
    raw.forEach(function (g) {
      var n = normalizeOne(g);
      if (n) out.push(n);
    });
    return out;
  }

  /* Where a card keeps its generator definitions, in the orders tools write
     them: AICC `data.generators`, then extension copies, then top level. */
  function fromCard(data, card) {
    var sources = [];
    if (data && typeof data === 'object') {
      sources.push(data.generators);
      if (data.extensions && data.extensions.generators) sources.push(data.extensions.generators);
    }
    if (card && typeof card === 'object' && card !== data) {
      sources.push(card.generators);
      if (card.extensions && card.extensions.generators) sources.push(card.extensions.generators);
    }
    for (var i = 0; i < sources.length; i++) {
      var list = normalize(sources[i]);
      if (list.length) return list;
    }
    return [];
  }

  function find(char, name) {
    var want = trim(name).toLowerCase();
    if (!want || !char || !Array.isArray(char.generators)) return null;
    for (var i = 0; i < char.generators.length; i++) {
      if (trim(char.generators[i] && char.generators[i].name).toLowerCase() === want) {
        return char.generators[i];
      }
    }
    return null;
  }

  function rngOf(opts) {
    return opts && typeof opts.rng === 'function' ? opts.rng : Math.random;
  }

  function pickOption(options, rng) {
    var total = 0, i;
    for (i = 0; i < options.length; i++) if (options[i].weight > 0) total += options[i].weight;
    if (!(total > 0)) return options.length ? options[0].value : '';
    var r = rng() * total;
    if (!(r >= 0) || r >= total) r = 0;
    var seen = 0;
    for (i = 0; i < options.length; i++) {
      if (!(options[i].weight > 0)) continue;
      seen += options[i].weight;
      if (r < seen) return options[i].value;
    }
    return options[options.length - 1].value;
  }

  function pickRange(f, rng) {
    var mn = f.min, mx = f.max, step = f.step || 1;
    var steps = Math.floor((mx - mn) / step);
    var k = Math.floor(rng() * (steps + 1));
    if (!(k >= 0)) k = 0;
    if (k > steps) k = steps;
    var n = mn + k * step;
    n = Math.round(n * 1e6) / 1e6;
    return String(n) + (f.unit || '');
  }

  /* Roll one generator. `opts.rng` lets a test pin the draw; `opts.pinned`
     carries chosen values (field name -> value). Returns the text and the
     field values that produced it. */
  function roll(gen, opts) {
    opts = opts || {};
    var rng = rngOf(opts);
    var pinned = {};
    if (opts.pinned && typeof opts.pinned === 'object') {
      Object.keys(opts.pinned).forEach(function (k) { pinned[trim(k).toLowerCase()] = str(opts.pinned[k]); });
    }
    var values = {}, order = [];
    (gen.fields || []).forEach(function (f) {
      var key = trim(f.name).toLowerCase();
      var v;
      if (Object.prototype.hasOwnProperty.call(pinned, key)) {
        v = pinned[key];
      } else if (f.kind === 'range') {
        v = pickRange(f, rng);
      } else {
        v = pickOption(f.options || [], rng);
      }
      values[f.name] = v;
      order.push(f.name);
    });
    var text;
    var tpl = str(gen.template);
    if (trim(tpl)) {
      var hadPlaceholder = {};
      text = tpl.replace(/\{([^{}]+)\}/g, function (all, raw) {
        var key = trim(raw);
        var found = Object.prototype.hasOwnProperty.call(values, key) ? key : null;
        if (!found) {
          var low = key.toLowerCase();
          for (var i = 0; i < order.length; i++) {
            if (order[i].toLowerCase() === low) { found = order[i]; break; }
          }
        }
        if (found === null) return all;
        hadPlaceholder[all] = 1;
        return values[found];
      });
      /* A template line that held only placeholders and came out empty is
         dropped, the way a skipped field's line disappears. */
      text = text.split(/\r?\n/).filter(function (line) {
        if (trim(line)) return true;
        return !/\{[^{}]+\}/.test(tpl);
      }).join('\n');
    } else if (order.length === 1) {
      text = values[order[0]];
    } else {
      text = order.map(function (k) { return k + ': ' + values[k]; }).join('\n');
    }
    text = clip(trim(text), MAX_OUTPUT);
    return { text: text, values: values };
  }

  /* The generator a tag names, by its full name at the start of the tag.
     Longest name wins when one name starts with another. */
  function tagGenerator(inner, char) {
    var s = trim(inner).toLowerCase();
    var best = null;
    ((char && char.generators) || []).forEach(function (gen) {
      var name = trim(gen && gen.name).toLowerCase();
      if (!name || s.indexOf(name) !== 0) return;
      var next = s.charAt(name.length);
      if (next && next !== ' ' && next !== ',' && next !== '\t') return;
      if (!best || name.length > best.name.length) best = gen;
    });
    return best;
  }

  /* Parse the inside of `[Create ...]`.
     Supports: a name with spaces, `xN`, `xN-M`, `as=var`, `quiet`,
     `as.entry=...` (accepted and ignored), and pinned `Field=Value` pairs. */
  function parseTag(inner, gen) {
    var out = { name: '', count: 0, countMin: 0, countMax: 0, as: '', quiet: false, pinned: {} };
    var rest = trim(inner);
    if (gen && trim(gen.name)) {
      if (rest.toLowerCase().indexOf(trim(gen.name).toLowerCase()) === 0) {
        rest = rest.slice(trim(gen.name).length);
      }
      out.name = gen.name;
    }
    rest = ' ' + rest + ' ';
    var m;
    function grab(re) {
      var hit = re.exec(rest);
      if (!hit) return null;
      rest = rest.slice(0, hit.index) + ' ' + rest.slice(hit.index + hit[0].length);
      return hit;
    }
    m = grab(/(?:^|\s)as\.entry=(?:"[^"]*"|'[^']*'|[^\s,]+)/i);
    m = grab(/(?:^|\s)as=([A-Za-z_][\w.]*)(?=\s|,|$)/i);
    if (m) out.as = m[1];
    m = grab(/(?:^|\s)quiet(?=\s|,|$)/i);
    if (m) out.quiet = true;
    m = grab(/(?:^|\s)x(\d+)(?:-(\d+))?(?=\s|,|$)/i);
    if (m) {
      var a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) : a;
      if (a > b) { var t = a; a = b; b = t; }
      a = Math.max(1, Math.min(MAX_COUNT, a));
      b = Math.max(1, Math.min(MAX_COUNT, b));
      out.countMin = a; out.countMax = b;
      out.count = a;
    }
    /* pinned fields that the generator itself declares, longest name first so
       "Hair Color" is not read as a key called "Hair" */
    if (gen && Array.isArray(gen.fields)) {
      gen.fields.slice().sort(function (x, y) {
        return trim(y.name).length - trim(x.name).length;
      }).forEach(function (f) {
        var label = trim(f.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (!label) return;
        var re = new RegExp('(?:^|[\\s,])' + label + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^,]*?))(?=\\s*(?:,|$))', 'i');
        var hit = re.exec(rest);
        if (!hit) return;
        rest = rest.slice(0, hit.index) + ' ' + rest.slice(hit.index + hit[0].length);
        var v = hit[1] !== undefined ? hit[1] : (hit[2] !== undefined ? hit[2] : hit[3]);
        out.pinned[trim(f.name)] = trim(v);
      });
    }
    /* any remaining Field=Value separated by commas */
    rest.split(',').forEach(function (part) {
      var eq = part.indexOf('=');
      if (eq <= 0) return;
      var k = trim(part.slice(0, eq)), v = trim(part.slice(eq + 1));
      if (k && v) out.pinned[k] = v;
    });
    if (!out.name) out.name = trim(rest.replace(/,/g, ' ').replace(/\s+/g, ' '));
    return out;
  }

  function setVar(out, key, value) {
    if (!key) return;
    out[key] = str(value);
  }

  /* Roll one `[Create ...]` tag against a character. Returns found=false when
     the card has no generator by that name, so the caller can remove the tag
     and let the card's fallback do its job. */
  function rollTag(inner, char, opts) {
    var gen = tagGenerator(inner, char);
    var tag = parseTag(inner, gen);
    if (!gen) return { found: false, text: '', vars: {}, name: tag.name };
    var rng = rngOf(opts);
    var n = tag.countMax > tag.countMin
      ? tag.countMin + Math.floor(rng() * (tag.countMax - tag.countMin + 1))
      : (tag.count || 1);
    if (!(n >= 1)) n = 1;
    if (n > MAX_COUNT) n = MAX_COUNT;
    var texts = [], vars = {}, rolled = [];
    for (var i = 0; i < n; i++) {
      var r = roll(gen, { rng: rng, pinned: tag.pinned });
      texts.push(r.text);
      rolled.push(r);
    }
    var joined = clip(texts.join('\n\n'), MAX_OUTPUT);
    if (tag.as) {
      if (n === 1 && !tag.countMax) {
        setVar(vars, tag.as, rolled[0].text);
        Object.keys(rolled[0].values).forEach(function (k) {
          setVar(vars, tag.as + '.' + k, rolled[0].values[k]);
        });
      } else {
        setVar(vars, tag.as + '.count', String(n));
        setVar(vars, tag.as, joined);
        rolled.forEach(function (r, ix) {
          var base = tag.as + '.' + (ix + 1);
          setVar(vars, base, r.text);
          Object.keys(r.values).forEach(function (k) {
            setVar(vars, base + '.' + k, r.values[k]);
          });
        });
      }
    }
    return { found: true, text: tag.quiet ? '' : joined, vars: vars,
      name: gen.name, count: n };
  }

  /* Run every `[[set: ...]]` in text and return the text with those tags gone.
     Supports `=`, `+=` (list append or number add) and `-=` (list remove or
     number subtract), and several assignments separated by commas. */
  function applySets(text, vars) {
    vars = vars || {};
    var changed = false;
    var out = str(text).replace(/\[\[\s*set\s*:\s*([\s\S]*?)\]\]/gi, function (all, body) {
      changed = true;
      /* split on commas that separate a new `name op` assignment */
      var parts = body.split(/,\s*(?=[A-Za-z_][\w.-]*\s*(?:=|\+=|-=))/);
      parts.forEach(function (part) {
        var m = /^\s*([A-Za-z_][\w.-]*)\s*(\+=|-=|=)\s*([\s\S]*?)\s*$/.exec(part);
        if (!m) return;
        var key = m[1], op = m[2], value = m[3];
        var cur = vars[key];
        if (op === '=') {
          vars[key] = value;
          return;
        }
        var isNum = function (s) { return trim(s) !== '' && isFinite(Number(s)); };
        if (op === '+=') {
          if (isNum(cur) && isNum(value)) {
            vars[key] = String(Number(cur) + Number(value));
          } else {
            var items = trim(cur) ? trim(cur).split(/\s*,\s*/) : [];
            var low = value.toLowerCase();
            var has = items.some(function (it) { return it.toLowerCase() === low; });
            if (trim(value) && !has) items.push(value);
            vars[key] = items.join(', ');
          }
        } else if (op === '-=') {
          if (isNum(cur) && isNum(value)) {
            vars[key] = String(Number(cur) - Number(value));
          } else {
            var list = trim(cur) ? trim(cur).split(/\s*,\s*/) : [];
            var lv = value.toLowerCase();
            vars[key] = list.filter(function (it) { return it.toLowerCase() !== lv; }).join(', ');
          }
        }
      });
      return '';
    });
    if (!changed) return { text: str(text), changed: false, vars: vars };
    out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    out = out.replace(/^\s*\n/, '').replace(/\n\s*$/, '');
    return { text: out.trim(), changed: true, vars: vars };
  }

  function tidy(t) {
    return str(t).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
  }

  /* Expand greetings or any other card text: run sets, roll tags. A missing
     generator's tag is removed, so the player never sees the raw marker. */
  function expandText(text, char, opts) {
    var vars = {};
    var src = str(text);
    var setRes = applySets(src, vars);
    src = setRes.text;
    var rolls = [];
    /* keep [code]...[/code] inert */
    var parts = src.split(/(\[code\][\s\S]*?\[\/code\])/i);
    var out = parts.map(function (part) {
      if (/^\[code\]/i.test(part)) return part;
      return part.replace(/\[\s*Create\s+([^\]]+?)\s*\]/gi, function (all, inner) {
        var res = rollTag(inner, char, opts);
        if (!res.found) return '';
        Object.keys(res.vars).forEach(function (k) { vars[k] = res.vars[k]; });
        rolls.push({ name: res.name, text: res.text, count: res.count });
        return res.text;
      });
    }).join('');
    return { text: tidy(out), vars: vars, rolls: rolls, changed: true };
  }

  function expandGreeting(text, char, opts) {
    return expandText(text, char, opts);
  }

  /* A model reply may name a generator whose definition says the model can
     call it. Roll it once, in place, and keep the values for variables. Other
     `[Create ...]` tags are left alone (display hides them). */
  function expandReply(text, char, opts) {
    var src = str(text);
    if (src.indexOf('[Create') === -1 && src.indexOf('[create') === -1) {
      return { text: src, vars: {}, changed: false };
    }
    var vars = {}, changed = false;
    var out = src.replace(/\[\s*Create\s+([^\]]+?)\s*\]/gi, function (all, inner) {
      var gen = tagGenerator(inner, char);
      if (!gen || !gen.modelTriggerable) return all;
      var res = rollTag(inner, char, opts);
      if (!res.found) return all;
      Object.keys(res.vars).forEach(function (k) { vars[k] = res.vars[k]; });
      changed = true;
      return res.text;
    });
    return { text: changed ? tidy(out) : src, vars: vars, changed: changed };
  }

  /* What the chat shows. Hidden blocks disappear, and command markers never
     appear as prose. */
  function forDisplay(text) {
    var t = str(text);
    if (!t) return t;
    t = t.replace(/\[h\]([\s\S]*?)(?:\[\/h\]|$)/gi, '');
    t = t.replace(/\[hide\]([\s\S]*?)(?:\[\/hide\]|$)/gi, '');
    t = t.replace(/\[\[\s*set\s*:[\s\S]*?\]\]/gi, '');
    t = t.replace(/\[\s*Create\s+[^\]]+?\]/gi, '');
    t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    return t.replace(/^\s+|\s+$/g, '');
  }

  /* What the model reads: hidden-block CONTENT stays, its tags go. */
  function forPrompt(text) {
    var t = str(text);
    if (!t) return t;
    t = t.replace(/\[\s*\/?\s*(?:h|hide)\s*\]/gi, '');
    t = t.replace(/\[\s*Create\s+[^\]]+?\]/gi, '');
    return t;
  }

  var GETVAR = /\{\{\s*getvar\s*::\s*([^{}]+?)\s*\}\}/gi;

  function getVar(vars, key) {
    if (!vars || typeof vars !== 'object') return '';
    var k = trim(key);
    if (!k) return '';
    if (Object.prototype.hasOwnProperty.call(vars, k)) return str(vars[k]);
    /* a variable's field can arrive under the root name when the whole text
       was stored: `name.Field` first, then a case-insensitive match */
    var low = k.toLowerCase();
    for (var name in vars) {
      if (Object.prototype.hasOwnProperty.call(vars, name) && name.toLowerCase() === low) {
        return str(vars[name]);
      }
    }
    return '';
  }

  function replaceVars(text, vars) {
    var t = str(text);
    if (!t || t.indexOf('{{') === -1) return t;
    return t.replace(GETVAR, function (all, key) { return getVar(vars, key); });
  }

  /* The chat's variables, derived from its messages. Every message keeps the
     values of the roll it froze (`genVars`); every set line is read again, so
     editing, swiping or deleting a message naturally changes the record. */
  function varsFromMessages(messages) {
    var vars = {};
    (messages || []).forEach(function (m) {
      if (!m || m.role === 'system') return;
      if (m.genVars && typeof m.genVars === 'object') {
        Object.keys(m.genVars).forEach(function (k) { vars[k] = str(m.genVars[k]); });
      }
      if (typeof m.text === 'string' && /\[\[\s*set\s*:/.test(m.text)) {
        applySets(m.text, vars);
      }
    });
    return vars;
  }

  global.Generators = {
    normalize: normalize,
    fromCard: fromCard,
    find: find,
    roll: roll,
    parseTag: parseTag,
    rollTag: rollTag,
    applySets: applySets,
    expandGreeting: expandGreeting,
    expandText: expandText,
    expandReply: expandReply,
    forDisplay: forDisplay,
    forPrompt: forPrompt,
    replaceVars: replaceVars,
    getVar: getVar,
    varsFromMessages: varsFromMessages
  };
})(typeof window !== 'undefined' ? window : this);
