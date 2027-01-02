#!/usr/bin/env node
/* Safe card HTML: the renderer runs against a stub document and every node it
   builds is read back. Covers the allow-list, dropped tags and attributes,
   image source rules, entity tricks, broken tags, limits and the fallback.

   Usage: node tests/safehtml-test.js
*/
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'horde-studio-mobile', 'js', 'safehtml.js'), 'utf8');

var pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + extra : '')); }
}

/* A tiny stub document: elements keep attributes and child nodes, text nodes
   keep text. textContent on an element joins the text of its children. */
function makeDoc(opts) {
  opts = opts || {};
  function Node(name) {
    this.nodeType = name === '#text' ? 3 : 1;
    this.tagName = name;
    this.attrs = {};
    this.childNodes = [];
    this.parentNode = null;
    this._text = '';
    this.ownerDocument = doc;
  }
  Node.prototype.setAttribute = function (k, v) {
    if (opts.noAttrs) throw new Error('attributes are off');
    this.attrs[String(k)] = String(v);
  };
  Node.prototype.getAttribute = function (k) { return k in this.attrs ? this.attrs[k] : null; };
  Node.prototype.appendChild = function (c) { c.parentNode = this; this.childNodes.push(c); return c; };
  Node.prototype.removeChild = function (c) {
    var i = this.childNodes.indexOf(c);
    if (i !== -1) this.childNodes.splice(i, 1);
    c.parentNode = null;
    return c;
  };
  Object.defineProperty(Node.prototype, 'firstChild', {
    get: function () { return this.childNodes[0] || null; }
  });
  Object.defineProperty(Node.prototype, 'textContent', {
    get: function () {
      if (this.nodeType === 3) return this._text;
      return this.childNodes.map(function (c) { return c.textContent; }).join('');
    },
    set: function (v) {
      if (this.nodeType === 3) { this._text = String(v); return; }
      this.childNodes.slice().forEach(this.removeChild, this);
      if (v !== '' && v !== null && v !== undefined) this.appendChild(doc.createTextNode(String(v)));
    }
  });
  var count = 0;
  var doc = {
    createElement: function (n) {
      if (opts.throwOnCreate && ++count > (opts.throwAfter || 0)) throw new Error('boom');
      return new Node(String(n).toLowerCase());
    },
    createTextNode: function (t) { var x = new Node('#text'); x._text = String(t); return x; }
  };
  return doc;
}

var sb = { window: {}, console: console };
sb.window = sb;
vm.runInNewContext(src, sb, { filename: 'safehtml.js' });
var SH = sb.SafeHtml;

function render(text, doc) {
  doc = doc || makeDoc();
  var host = doc.createElement('div');
  SH.render(host, text);
  return host;
}
/* Walk the built tree into a compact picture: tags with their attributes and
   text in single quotes. */
function dump(node) {
  if (node.nodeType === 3) return JSON.stringify(node._text);
  var attrs = Object.keys(node.attrs).sort().map(function (k) {
    return ' ' + k + '=' + JSON.stringify(node.attrs[k]);
  }).join('');
  return '<' + node.tagName + attrs + '>' + node.childNodes.map(dump).join('') + '</' + node.tagName + '>';
}
function tagsIn(node, out) {
  out = out || [];
  if (node.nodeType === 3) return out;
  out.push(node.tagName);
  node.childNodes.forEach(function (c) { tagsIn(c, out); });
  return out;
}
function allAttrs(node, out) {
  out = out || [];
  if (node.nodeType !== 3) {
    Object.keys(node.attrs).forEach(function (k) { out.push(k); });
    node.childNodes.forEach(function (c) { allAttrs(c, out); });
  }
  return out;
}
function deepest(node, d) {
  d = d || 0;
  if (node.nodeType === 3) return d;
  var m = d;
  node.childNodes.forEach(function (c) { var x = deepest(c, d + 1); if (x > m) m = x; });
  return m;
}

ok('the module loads and exports hasMarkup and render', typeof SH.hasMarkup === 'function' && typeof SH.render === 'function');
ok('the module never touches innerHTML and never evaluates text as code',
  !/\.innerHTML\b/.test(src) && !/\beval\s*\(/.test(src) && !/new\s+Function\b/.test(src));

console.log('\nhasMarkup tells markup from plain text');
ok('plain text is not markup', SH.hasMarkup('Hello there, 2 < 3 and 3 > 2') === false);
ok('an allowed tag is markup', SH.hasMarkup('<p>hi</p>') === true && SH.hasMarkup('x <b>y</b>') === true);
ok('a blocked tag alone is not markup', SH.hasMarkup('<script>alert(1)</script>') === false && SH.hasMarkup('<svg></svg>') === false);
ok('an unknown tag is not markup', SH.hasMarkup('<foo>bar</foo>') === false);
ok('an upper-case allowed tag counts', SH.hasMarkup('<DIV>x</DIV>') === true);
ok('empty and null are not markup', SH.hasMarkup('') === false && SH.hasMarkup(null) === false);

console.log('\nallowed tags build a tree');
var out = dump(render('<div><p>Hello <b>world</b></p><br><hr></div>'));
ok('blocks and inline tags nest as written', out ===
  '<div><div><p>"Hello "<b>"world"</b></p><br></br><hr></hr></div></div>', out);
var h = render('<h2>Title</h2><ul><li>One</li><li>Two</li></ul><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>');
var tl = tagsIn(h);
ok('headings, lists and tables are allowed',
  tl.indexOf('h2') !== -1 && tl.indexOf('ul') !== -1 && tl.indexOf('li') !== -1 &&
  tl.indexOf('table') !== -1 && tl.indexOf('thead') !== -1 && tl.indexOf('tbody') !== -1 && tl.indexOf('td') !== -1);
var d = render('<details><summary>More</summary>Text</details>');
ok('details and summary are allowed', dump(d).indexOf('<details><summary>"More"</summary>"Text"</details>') !== -1, dump(d));
var det = render('<details open><summary>S</summary>x</details>');
ok('open is kept on details', dump(det).indexOf('<details open="">') !== -1, dump(det));

console.log('\nblocked tags and their content are dropped');
ok('script and its source are gone', dump(render('a<script>alert(1)</script>b')) === '<div>"a""b"</div>',
  dump(render('a<script>alert(1)</script>b')));
ok('style and its rules are gone', dump(render('x<style>body{color:red}</style>y')) === '<div>"x""y"</div>');
var dropped = render('<iframe src="https://x"></iframe><svg onload="x"><circle/></svg><object data="x"></object><video><source src="x"></video><math></math><canvas></canvas><template><b>t</b></template><noscript>n</noscript>');
ok('iframe, svg, object, video, math, canvas, template and noscript are gone',
  dump(dropped) === '<div></div>' && dropped.textContent === '', dump(dropped));
ok('comments and doctype are gone', dump(render('<!DOCTYPE html><!-- <script>x</script> --><p>ok</p>')) === '<div><p>"ok"</p></div>',
  dump(render('<!DOCTYPE html><!-- <script>x</script> --><p>ok</p>')));
var link = render('<a href="https://evil.example">click</a>');
ok('a link tag is dropped and its label stays as text',
  dump(link) === '<div>"click"</div>', dump(link));
var form = render('<form action="https://evil"><input value="x"><button>Go</button></form>');
ok('form, input and button are dropped and their text stays as text',
  tagsIn(form).join(',') === 'div' && form.textContent === 'Go', dump(form));
ok('meta, link, base and embed tags are dropped',
  dump(render('<meta http-equiv="refresh" content="0"><link rel="stylesheet" href="x"><base href="x"><embed src="x">')) === '<div></div>');

console.log('\nunknown tags show as text');
ok('an unknown tag is text', dump(render('<foo>bar</foo>')) === '<div>"<foo>""bar""</foo>"</div>',
  dump(render('<foo>bar</foo>')));
var mix = render('<foo><b>x</b></foo>');
ok('an unknown wrapper is text and a known tag inside still renders',
  dump(mix) === '<div>"<foo>"<b>"x"</b>"</foo>"</div>', dump(mix));

console.log('\nattributes: only the listed ones survive');
var attrs = render('<p onclick="alert(1)" onerror="x" id="x" name="y" class="evil" data-x="1">t</p>');
ok('on*, id, name, data-* and unknown classes are dropped',
  dump(attrs) === '<div><p>"t"</p></div>', dump(attrs));
ok('event names in any case are dropped', allAttrs(render('<p ONCLICK="x" OnMouseOver="y">t</p>')).join(',') === '');
var cls = render('<p class="hsc-center evil hsc-small">t</p>');
ok('listed classes are kept and others are dropped',
  cls.childNodes[0].attrs['class'] === 'hsc-center hsc-small', JSON.stringify(cls.childNodes[0].attrs));
ok('title and alt are kept as text',
  dump(render('<p title="a &amp; b">t</p>')).indexOf('title="a & b"') !== -1 &&
  dump(render('<img src="https://x/a.png" alt="a <b>">')).indexOf('alt="a <b>"') !== -1);
ok('a long title is cut to the cap', (render('<p title="' + 'a'.repeat(500) + '">t</p>').childNodes[0].attrs.title || '').length === 200);
ok('colspan and rowspan are kept on cells within 1..8',
  dump(render('<table><tr><td colspan="2" rowspan="99">x</td></tr></table>')).indexOf('colspan="2"') !== -1 &&
  dump(render('<table><tr><td colspan="2" rowspan="99">x</td></tr></table>')).indexOf('rowspan') === -1);
ok('width and height are kept on img only, as whole numbers up to 2048',
  dump(render('<img src="https://x/a.png" width="9999" height="10">')).indexOf('height="10"') !== -1 &&
  dump(render('<img src="https://x/a.png" width="9999" height="10">')).indexOf('width') === -1 &&
  dump(render('<p width="10" height="10">t</p>')).indexOf('width') === -1 &&
  dump(render('<img src="https://x/a.png" width="abc" height="-2">')).indexOf('width') === -1);

console.log('\ninline styles: a fixed list, checked value by value');
function sty(html) {
  var h = render(html);
  return h.childNodes[0].attrs.style || '';
}
ok('layout declarations survive in canonical form',
  sty('<div style="max-width: 400px; margin: 20px auto; background: #121212; padding: 10px;">x</div>') ===
  'max-width:400px;margin:20px auto;background:#121212;padding:10px',
  sty('<div style="max-width: 400px; margin: 20px auto; background: #121212; padding: 10px;">x</div>'));
ok('flex layout and a gradient background survive',
  sty('<div style="display: flex; align-items: center; gap: 6px; background: linear-gradient(135deg, #2d1b69, #e91e63, #ff6f00);">x</div>') ===
  'display:flex;align-items:center;gap:6px;background:linear-gradient(135deg, #2d1b69, #e91e63, #ff6f00)',
  sty('<div style="display: flex; align-items: center; gap: 6px; background: linear-gradient(135deg, #2d1b69, #e91e63, #ff6f00);">x</div>'));
ok('hex, rgb, rgba, hsl and named colors are kept lower-case',
  sty('<p style="color: #FFF; background-color: rgba(0, 0, 0, 0.5);">x</p>') === 'color:#fff;background-color:rgba(0,0,0,0.5)' &&
  sty('<p style="color: hsl(120, 50%, 40%)">x</p>') === 'color:hsl(120,50%,40%)' &&
  sty('<p style="color: red">x</p>') === 'color:red',
  sty('<p style="color: #FFF; background-color: rgba(0, 0, 0, 0.5);">x</p>'));
ok('upper-case property names work like lower-case', sty('<p STYLE="COLOR: red">x</p>') === 'color:red', sty('<p STYLE="COLOR: red">x</p>'));
ok('border shorthand, radius and shadows survive',
  sty('<div style="border-bottom: 1px solid #eee; border-radius: 50%; box-shadow: 0 4px 20px rgba(0,0,0,0.5); text-shadow: 0 1px 3px rgba(0,0,0,0.5);">x</div>') ===
  'border-bottom:1px solid #eee;border-radius:50%;box-shadow:0 4px 20px rgba(0,0,0,0.5);text-shadow:0 1px 3px rgba(0,0,0,0.5)',
  sty('<div style="border-bottom: 1px solid #eee; border-radius: 50%; box-shadow: 0 4px 20px rgba(0,0,0,0.5); text-shadow: 0 1px 3px rgba(0,0,0,0.5);">x</div>'));
ok('absolute placement inside the bubble is kept',
  sty('<span style="position: absolute; bottom: 0; right: -4px;">x</span>') === 'position:absolute;bottom:0;right:-4px',
  sty('<span style="position: absolute; bottom: 0; right: -4px;">x</span>'));
ok('font-size and line-height are kept within the limits',
  sty('<p style="font-size: 26px; line-height: 1.5; letter-spacing: 1px">x</p>') === 'font-size:26px;line-height:1.5;letter-spacing:1px' &&
  sty('<p style="font-size: 1.2em">x</p>') === 'font-size:1.2em' &&
  sty('<p style="font-size: 200px">x</p>') === '' &&
  sty('<p style="font-size: 12pt">x</p>') === '',
  sty('<p style="font-size: 200px">x</p>'));
ok('unknown and script-bearing declarations are dropped whole',
  sty('<div style="position: fixed; cursor: url(https://evil/x), pointer; background: url(https://evil/x.png); animation: x 1s; width: 100px">x</div>') === 'width:100px',
  sty('<div style="position: fixed; cursor: url(https://evil/x), pointer; background: url(https://evil/x.png); animation: x 1s; width: 100px">x</div>'));
ok('position sticky and fixed are never kept',
  sty('<p style="position: sticky">x</p>') === '' && sty('<p style="position: fixed">x</p>') === '');
ok('a url() inside a gradient is dropped',
  sty('<p style="background: linear-gradient(red, url(https://evil/x))">x</p>') === '' &&
  sty('<p style="background: linear-gradient(red), url(https://evil/x)">x</p>') === '');
ok('expression(), var() and entity tricks fail the value check',
  sty('<p style="width: expression(alert(1)); color: var(--accent); background: u&#114;l(https://evil/x.png)">x</p>') === '');
ok('!important is never kept',
  sty('<p style="color: red !important; width: 10px !important">x</p>') === '');
ok('css comments are stripped before the check',
  sty('<p style="color: red; /* background: url(x); */ width: 10px">x</p>') === 'color:red;width:10px',
  sty('<p style="color: red; /* background: url(x); */ width: 10px">x</p>'));
ok('a bad declaration does not block the good ones',
  sty('<p style="background: url(https://evil/x.png); color: red; border: 1px solid">x</p>') === 'color:red;border:1px solid');
ok('bad colors and sizes are dropped',
  sty('<p style="color: rgb(300,0,0); background-color: #12; opacity: 5; width: 5000px; color2: red">x</p>') === '' &&
  sty('<p style="border-radius: 80%">x</p>') === '' &&
  sty('<p style="box-shadow: 0 4px 20px url(x)">x</p>') === '' &&
  sty('<p style="display: grid">x</p>') === '');
ok('a duplicate property keeps the first allowed value',
  sty('<p style="color: red; color: blue">x</p>') === 'color:red');
ok('an over-long value is dropped',
  sty('<p style="color: ' + 'r'.repeat(200) + '">x</p>') === '');
var manyDecls = 'top:1px;right:1px;bottom:1px;left:1px;width:10px;height:10px;min-width:10px;max-width:10px;' +
  'min-height:10px;max-height:10px;margin-top:1px;margin-right:1px;margin-bottom:1px;margin-left:1px;' +
  'padding-top:1px;padding-right:1px;padding-bottom:1px;padding-left:1px;gap:1px;opacity:0.5;color:red;' +
  'background-color:blue;border-radius:2px;font-size:12px;font-weight:bold;line-height:1.2;letter-spacing:1px;text-align:center';
var keptMany = sty('<p style="' + manyDecls + '">x</p>');
ok('declarations stop at 24 and the rest is left out',
  keptMany.split(';').length === 24 && keptMany.indexOf('font-size:12px') !== -1 && keptMany.indexOf('font-weight') === -1,
  keptMany.split(';').length + ' decls');
ok('style and an event attribute together keep only the style',
  dump(render('<p style="color:red" onclick="alert(1)">t</p>')) === '<div><p style="color:red">"t"</p></div>',
  dump(render('<p style="color:red" onclick="alert(1)">t</p>')));

console.log('\nimg src rules');
var good = render('<img src="https://cdn.example/a.png" alt="pic">');
ok('an https image is drawn with safe loading attributes',
  dump(good).indexOf('<img alt="pic" loading="lazy" referrerpolicy="no-referrer" src="https://cdn.example/a.png">') !== -1, dump(good));
ok('an http image is allowed', dump(render('<img src="http://example/a.webp">')).indexOf('src="http://example/a.webp"') !== -1);
ok('a data:image/png base64 image is allowed',
  dump(render('<img src="data:image/png;base64,iVBORw0KGgo=">')).indexOf('src="data:image/png;base64,iVBORw0KGgo="') !== -1);
var badSrcs = ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=',
  'data:image/svg+xml;base64,PHN2Zz4=', 'file:///etc/passwd', 'vbscript:x', 'https://x/a b.png',
  '//evil.example/a.png', 'mailto:x@y.z', 'data:image/gif;base64,'];
badSrcs.forEach(function (bad) {
  var r = render('<img src="' + bad + '">');
  var good = tagsIn(r).join(',') === 'div' && allAttrs(r).length === 0;
  ok('img src rejected: ' + JSON.stringify(bad.slice(0, 34)), good, dump(r));
});
ok('srcset is never kept', allAttrs(render('<img src="https://x/a.png" srcset="https://evil/x.png 2x">')).indexOf('srcset') === -1);
var brokenQuote = render('<img src="https://x/a.png" onerror="alert(1)">');
ok('a quote that ends src turns the rest into a dropped attribute',
  dump(brokenQuote).indexOf('src="https://x/a.png"') !== -1 && allAttrs(brokenQuote).indexOf('onerror') === -1 && brokenQuote.textContent === '');

console.log('\nentity tricks stay text');
var ents = render('&lt;script&gt;alert(1)&lt;/script&gt;');
ok('an escaped script tag is only text', tagsIn(ents).join(',') === 'div' && ents.textContent === '<script>alert(1)</script>',
  dump(ents));
var num = render('&#60;img src=x onerror=1&#62;');
ok('a numeric-entity tag is only text', tagsIn(num).join(',') === 'div' && num.textContent === '<img src=x onerror=1>');
ok('double-encoded text decodes one layer only', render('&amp;lt;b&amp;gt;').textContent === '&lt;b&gt;');
var quoteAttr = render('<p title="&quot; onmouseover=&quot;x">t</p>');
ok('a decoded quote in an attribute stays inside the value',
  allAttrs(quoteAttr).join(',') === 'title' && quoteAttr.childNodes[0].attrs.title === '" onmouseover="x', JSON.stringify(quoteAttr.childNodes[0].attrs));

console.log('\nbroken and misnested tags');
ok('a crossed pair closes the inner tag first',
  dump(render('<b><i>x</b>y</i>')) === '<div><b><i>"x"</i></b>"y"</div>', dump(render('<b><i>x</b>y</i>')));
ok('a stray close tag is dropped', dump(render('</div>hi')) === '<div>"hi"</div>', dump(render('</div>hi')));
ok('an unclosed tag closes at the end', dump(render('<div><b>x')) === '<div><div><b>"x"</b></div></div>',
  dump(render('<div><b>x')));
ok('a lone < is text', dump(render('1 < 2')) === '<div>"1 ""<"" 2"</div>', dump(render('1 < 2')));
ok('upper-case tags and attributes work like lower-case',
  dump(render('<P CLASS="hsc-center" ONCLICK="x">Hi</P>')) === '<div><p class="hsc-center">"Hi"</p></div>',
  dump(render('<P CLASS="hsc-center" ONCLICK="x">Hi</P>')));

console.log('\nlimits hold');
var deep = render(new Array(41).join('<div>') + 'x');
ok('nesting stops at 32 levels and the text still shows',
  deepest(deep) <= 33 && deep.textContent === 'x', 'depth ' + deepest(deep));
var many = render(new Array(600).join('<span>x</span>'));
var spans = tagsIn(many).filter(function (t) { return t === 'span'; }).length;
ok('elements stop at 500 and the rest is plain text',
  spans <= 500 && many.textContent.indexOf('<span>') !== -1, spans + ' spans');

console.log('\nrender clears the target and falls back to plain text');
var doc = makeDoc();
var host = doc.createElement('div');
host.appendChild(doc.createTextNode('old'));
SH.render(host, '<p>new</p>');
ok('old content is replaced', host.textContent === 'new' && tagsIn(host).join(',') === 'div,p', dump(host));
var plainHost = doc.createElement('div');
plainHost.appendChild(doc.createTextNode('old'));
var r0 = SH.render(plainHost, 'just text');
ok('plain text is drawn as one text node', r0 === true && plainHost.childNodes.length === 1 &&
  plainHost.childNodes[0].nodeType === 3 && plainHost.textContent === 'just text');
var bopts = {};
var badDoc = makeDoc(bopts);
var badHost = badDoc.createElement('div');
bopts.throwOnCreate = true; bopts.throwAfter = -1;
var raw = '<p onclick="x">Hello <script>alert(1)</script></p>';
var r1 = SH.render(badHost, raw);
ok('a failure falls back to the raw text as text, not live HTML',
  r1 === false && badHost.textContent === raw && tagsIn(badHost).join(',') === 'div', dump(badHost));
var bopts2 = {};
var badDoc2 = makeDoc(bopts2);
var badHost2 = badDoc2.createElement('div');
bopts2.throwOnCreate = true; bopts2.throwAfter = 2;

var r2 = SH.render(badHost2, '<div><p><b>deep</b></p></div>');
ok('a failure part-way also falls back to plain text',
  r2 === false && badHost2.textContent === '<div><p><b>deep</b></p></div>' && tagsIn(badHost2).join(',') === 'div', dump(badHost2));
ok('render tolerates a missing target', SH.render(null, '<p>x</p>') === false);

console.log('\n' + (fail ? 'FAILED — ' : 'ok — ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
