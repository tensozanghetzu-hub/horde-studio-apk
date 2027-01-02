#!/usr/bin/env node
/* The chat hook for safe card HTML: views.js loads against a stub environment
   with the real SafeHtml module, and the card's HTML is drawn into a slot that
   the tester reads back. Also checks the switch, the import option and where
   the module is registered.

   Usage: node tests/safehtml-view-test.js
*/
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const JS = path.join(root, 'horde-studio-mobile', 'js');
const viewsSrc = fs.readFileSync(path.join(JS, 'views.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
const storeSrc = fs.readFileSync(path.join(JS, 'store.js'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(root, 'horde-studio-mobile', 'index.html'), 'utf8');
const swSrc = fs.readFileSync(path.join(root, 'horde-studio-mobile', 'sw.js'), 'utf8');

var pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + extra : '')); }
}

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function md(s) {
  return '<md>' + esc(s).replace(/\n/g, '<br>') + '</md>';
}

/* Stub nodes for the slot hydration path. */
function makeDoc(opts) {
  opts = opts || {};
  function Node(name) {
    this.nodeType = name === '#text' ? 3 : 1;
    this.tagName = name;
    this.attrs = {};
    this.childNodes = [];
    this._text = '';
    this.ownerDocument = doc;
    this.innerHTML = '';
  }
  Node.prototype.setAttribute = function (k, v) { this.attrs[String(k)] = String(v); };
  Node.prototype.getAttribute = function (k) { return k in this.attrs ? this.attrs[k] : null; };
  Node.prototype.removeAttribute = function (k) { delete this.attrs[k]; };
  Node.prototype.appendChild = function (c) { c.parentNode = this; this.childNodes.push(c); return c; };
  Node.prototype.removeChild = function (c) {
    var i = this.childNodes.indexOf(c);
    if (i !== -1) this.childNodes.splice(i, 1);
    return c;
  };
  Object.defineProperty(Node.prototype, 'firstChild', { get: function () { return this.childNodes[0] || null; } });
  Object.defineProperty(Node.prototype, 'textContent', {
    get: function () {
      if (this.nodeType === 3) return this._text;
      return this.childNodes.map(function (c) { return c.textContent; }).join('');
    },
    set: function (v) {
      if (this.nodeType === 3) { this._text = String(v); return; }
      this.childNodes = [];
      if (v !== '' && v !== null && v !== undefined) this.appendChild(doc.createTextNode(String(v)));
    }
  });
  var doc = {
    createElement: function (n) {
      if (opts.throwNow) throw new Error('boom');
      return new Node(String(n).toLowerCase());
    },
    createTextNode: function (t) { var x = new Node('#text'); x._text = String(t); return x; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; }
  };
  return doc;
}
function tagsIn(node, out) {
  out = out || [];
  if (node.nodeType === 3) return out;
  out.push(node.tagName);
  node.childNodes.forEach(function (c) { tagsIn(c, out); });
  return out;
}

var settings = { renderCardHtml: false };
var sb = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, isFinite: isFinite,
  setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
  navigator: { userAgent: 'node' },
  location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
  document: { addEventListener: function () {}, querySelector: function () { return null; }, querySelectorAll: function () { return []; } },
  UI: { esc: esc, md: md, icon: function () { return ''; }, toast: function () {} },
  Store: { settings: settings, personas: [], characters: [] }
};
sb.window = sb; sb.global = sb;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'safehtml.js'), 'utf8'), sb, { filename: 'safehtml.js' });
vm.runInNewContext(viewsSrc, sb, { filename: 'views.js' });
var V = sb.Views;

console.log('\nthe switch: card HTML is drawn only when the player turned it on');
ok('views.js loads and exposes the hook', typeof V.cardHtmlOn === 'function' && typeof V._hydrateCardHtml === 'function');
ok('off (the default): an HTML card is not markup mode', V.cardHtmlOn('<p>Hello</p>') === false);
ok('off: a plain message is not markup mode', V.cardHtmlOn('Hello') === false);
settings.renderCardHtml = true;
ok('on: allowed markup turns the safe renderer on', V.cardHtmlOn('<p>Hello <b>you</b></p>') === true);
ok('on: plain text still goes through the normal renderer', V.cardHtmlOn('Hello, 2 < 3') === false);
ok('on: a blocked tag alone does not count as card markup',
  V.cardHtmlOn('<script>alert(1)</script>') === false && V.cardHtmlOn('<svg onload="x"></svg>') === false);
ok('on: an unknown tag does not count as card markup', V.cardHtmlOn('<foo>bar</foo>') === false);
ok('null and empty are safe', V.cardHtmlOn(null) === false && V.cardHtmlOn('') === false);

console.log('\nhydrateCardHtml fills a slot with safe nodes');
function slotFor(text, doc) {
  var doc2 = doc || makeDoc();
  var el = doc2.createElement('div');
  el.attrs = { 'data-sh-html': '1', 'data-sh-text': text };
  return el;
}
function runHydrate(slot) {
  var rootNode = { querySelectorAll: function (sel) { return sel === '[data-sh-html]' ? [slot] : []; } };
  V._hydrateCardHtml(rootNode);
  return slot;
}
var host = runHydrate(slotFor('<p onclick="x">Hi <b>there</b><script>alert(1)</script></p>'));
ok('slot markers are cleared after the draw', host.getAttribute('data-sh-html') === null && host.getAttribute('data-sh-text') === null);
ok('allowed markup becomes real nodes', tagsIn(host).join(',') === 'div,p,b', tagsIn(host).join(','));
ok('text reads back from the nodes', host.textContent === 'Hi there', JSON.stringify(host.textContent));
ok('no event handler and no script survive',
  host.childNodes[0].getAttribute('onclick') === null && tagsIn(host).indexOf('script') === -1);
var withImg = runHydrate(slotFor('<img src="javascript:alert(1)"><img src="https://cdn.example/a.png" alt="a">'));
ok('img tag rules apply in the chat slot too',
  tagsIn(withImg).join(',') === 'div,img' && withImg.childNodes[0].getAttribute('src') === 'https://cdn.example/a.png',
  JSON.stringify(withImg.childNodes[0].attrs || {}));
var plainSlot = runHydrate(slotFor('just text'));
ok('a slot with plain text becomes one text node', plainSlot.childNodes.length === 1 &&
  plainSlot.childNodes[0].nodeType === 3 && plainSlot.textContent === 'just text');
var savedRender = sb.SafeHtml.render;
sb.SafeHtml.render = function () { throw new Error('boom'); };
var bad = slotFor('<p onclick="x">Hello</p>');
try {
  V._hydrateCardHtml({ querySelectorAll: function (sel) { return sel === '[data-sh-html]' ? [bad] : []; } });
} finally {
  sb.SafeHtml.render = savedRender;
}
ok('a renderer failure falls back to the normal markdown text, not live HTML',
  bad.innerHTML === md('<p onclick="x">Hello</p>') && bad.textContent === '', bad.innerHTML);
var missing = slotFor('<p>x</p>');
var savedSH = sb.SafeHtml;
sb.SafeHtml = { hasMarkup: savedSH.hasMarkup };
try {
  V._hydrateCardHtml({ querySelectorAll: function (sel) { return sel === '[data-sh-html]' ? [missing] : []; } });
} finally {
  sb.SafeHtml = savedSH;
}
ok('a missing renderer also falls back to the normal text', missing.innerHTML === md('<p>x</p>'), missing.innerHTML);
var safeFailHost = makeDoc();
var safeFail = slotFor('<p>raw</p>', safeFailHost);
safeFail.ownerDocument.createElement = function () { throw new Error('boom'); };
V._hydrateCardHtml({ querySelectorAll: function (sel) { return sel === '[data-sh-html]' ? [safeFail] : []; } });
ok('a renderer that cannot build nodes leaves the text, never live HTML',
  safeFail.textContent === '<p>raw</p>' && tagsIn(safeFail).join(',') === 'div', JSON.stringify(safeFail.textContent));
ok('hydrate tolerates a missing root', (function () { try { V._hydrateCardHtml(null); return true; } catch (e) { return false; } })());

console.log('\nwiring: the chat, the setting and the import option');
ok('the chat view has a slot for card HTML', /data-sh-html="1" data-sh-text="' \+ esc\(txt\)/.test(viewsSrc));
ok('the thread, the message refresh and the message append all hydrate',
  (viewsSrc.match(/hydrateCardHtml\(thread\)/g) || []).length === 1 &&
  (viewsSrc.match(/hydrateCardHtml\(wrap\)/g) || []).length === 2);
ok('the streaming update uses the safe renderer too',
  /Views\.cardHtmlOn\(visibleStream\)/.test(appSrc) && /SafeHtml\.render\(mt, visibleStream\)/.test(appSrc));
ok('the setting is off by default', /renderCardHtml: false/.test(storeSrc));
ok('the setting has a switch in Settings', /id="t-cardhtml"/.test(viewsSrc) && /sc\.toggle\('#t-cardhtml', 'renderCardHtml'\)/.test(viewsSrc));
ok('the import review offers the option when a card carries HTML',
  /id="imp-render-html"/.test(appSrc) && /SafeHtml\.hasMarkup\(c\.greeting\)/.test(appSrc) &&
  /Store\.saveSettings\(\{ renderCardHtml: true \}\)/.test(appSrc));
ok('the option starts off on the import review', /id="imp-render-html" role="switch" aria-checked="false"/.test(appSrc));
ok('the module is loaded by the page and the offline shell',
  /<script src="js\/safehtml\.js"><\/script>/.test(htmlSrc) && /'\.\/js\/safehtml\.js'/.test(swSrc));

console.log('\n' + (fail ? 'FAILED — ' : 'ok — ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
