#!/usr/bin/env python3
"""Remove CSS rules whose selectors only name classes that no longer exist anywhere in the page's HTML or scripts.
Conservative: a rule goes only if EVERY selector in its list contains at least one class that appears nowhere
(as a whole word) in src/index.html or src/*.js. Usage: prune_css.py <src dir> <file.css> [--write]"""
import re, sys, pathlib
src = pathlib.Path(sys.argv[1]); css_path = src / sys.argv[2]; write = '--write' in sys.argv
corpus = (src / 'index.html').read_text() + '\n'.join(p.read_text() for p in sorted(src.glob('*.js')))
used = {}
def is_used(cls):
    if cls not in used: used[cls] = re.search(r'(?<![\w-])' + re.escape(cls) + r'(?![\w-])', corpus) is not None
    return used[cls]
css = css_path.read_text()
out = []; removed = []; i = 0; n = len(css)
def dead_rule(selector_text):
    sels = [s.strip() for s in selector_text.split(',') if s.strip()]
    if not sels: return False
    for s in sels:
        classes = re.findall(r'\.(-?[_a-zA-Z][\w-]*)', s)
        if not classes or all(is_used(c) for c in classes): return False   # this selector may still match something
    return True
def walk(text):
    res = []; pos = 0
    while pos < len(text):
        m = re.compile(r'[^{}]*\{').match(text, pos)
        if not m: res.append(text[pos:]); break
        head = m.group(0)[:-1]; depth = 1; j = m.end()
        while j < len(text) and depth:
            if text[j] == '{': depth += 1
            elif text[j] == '}': depth -= 1
            j += 1
        body = text[m.end():j - 1]
        lead = re.match(r'(\s*(?:/\*.*?\*/\s*)*)', head, re.S).group(1); sel = head[len(lead):]
        if sel.strip().startswith('@media') or sel.strip().startswith('@supports') or sel.strip().startswith('@container'):
            inner = walk(body)
            if inner.strip(): res.append(lead + sel + '{' + inner + '}')
            else: removed.append(sel.strip() + ' { (emptied) }'); res.append(lead)
        elif sel.strip().startswith('@'):
            res.append(head + '{' + body + '}')
        elif dead_rule(sel):
            removed.append(' '.join(sel.split())[:110]); res.append(lead if '/*' in lead else '')
        else:
            res.append(head + '{' + body + '}')
        pos = j
    return ''.join(res)
new = walk(css)
new = re.sub(r'\n{3,}', '\n\n', new)
print(f'{css_path.name}: {len(removed)} rule(s) would go, {len(css)} -> {len(new)} bytes')
for r in removed[:400]: print('  -', r)
if write: css_path.write_text(new)
