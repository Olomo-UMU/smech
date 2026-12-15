/* Renders \( ... \) and \[ ... \] in text generated at run time (simulators, callouts). */
(function () {
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|PRE|CODE|SELECT|OPTION)$/;
  function walk(node, out) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { if (c.nodeValue.indexOf('\\(') >= 0 || c.nodeValue.indexOf('\\[') >= 0) out.push(c); }
      else if (c.nodeType === 1 && !SKIP.test(c.tagName) && !(c.classList && c.classList.contains('katex'))) walk(c, out);
    }
  }
  window.mathify = function (root) {
    if (!window.katex || !root) return;
    var nodes = []; walk(root, nodes);
    nodes.forEach(function (n) {
      var s = n.nodeValue, re = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g, m, last = 0, frag = document.createDocumentFragment(), any = false;
      while ((m = re.exec(s))) {
        any = true;
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        var span = document.createElement('span');
        try { katex.render(m[1] || m[2], span, { displayMode: !!m[2], throwOnError: false, output: 'html' }); }
        catch (e) { span.textContent = m[0]; }
        frag.appendChild(span);
        last = re.lastIndex;
      }
      if (!any) return;
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  };
})();
