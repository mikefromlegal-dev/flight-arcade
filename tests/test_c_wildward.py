"""Wildward checks. Run from the repo root: python3 tests/test_c_wildward.py [root folder]"""
import os, re, subprocess, sys

JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'
root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
here = os.path.dirname(os.path.abspath(__file__))
read = lambda f: open(os.path.join(root, 'wildward', f), encoding='utf-8').read()
html, css = read('index.html'), read('style.css')
sideways = css.split('@media (orientation:landscape)')[1]

# Width of the row under the world on the narrowest phones; the page has 10px side margins.
narrow = css.split('max-width:374px')[-1] if 'max-width:374px' in css else css
px = lambda rule: int(re.search(rule, narrow)[1])
pad_width = 3 * px(r'\.dpad\{[^}]*repeat\(3,(\d+)px') + 2 * 4 + px(r'\.pad\{[^}]*gap:(\d+)px') + 58 + px(r'\.ab\{[^}]*gap:(\d+)px') + px(r'\.ab \.a\{width:(\d+)px')

checks = {
    'page can be zoomed': not re.search(r'user-scalable=no|maximum-scale', html),
    'walking pad, menu and A fit a 320px screen': pad_width <= 320 - 2 * 10,
    'announcement region exists': bool(re.search(r'id="say"[^>]*role="status"', html)),
    'dialogs have names': bool(re.search(r'<dialog id="sheet" aria-label', html) and re.search(r'<dialog id="confirm" aria-labelledby', html)),
    'talk can be continued with a real button': bool(re.search(r'<button[^>]*id="dlg-more"', html)),
    'short phones have a layout that fits': 'max-height:700px' in css,
    'sideways talk box clears the walking buttons': bool(re.search(r'\.dialog\{position:fixed', sideways)),
    'long talk can be scrolled': bool(re.search(r'\.dialog\{[^}]*overflow:auto;touch-action:pan-y', css)),
    'small buttons are at least 44px': bool(re.search(r'\.back,\.pill\{min-height:44px', css) and re.search(r'#sheet-close\{[^}]*height:44px', css) and re.search(r'\.choices button\{min-height:44px', css)),
    'holding a walking button selects no text': bool(re.search(r'\.pad\{[^}]*-webkit-user-select:none', css)),
}
failed = [name for name, good in checks.items() if not good]
for name in checks:
    print('FAIL' if name in failed else 'PASS', name)
out = subprocess.run([JSC, os.path.join(here, 'test_c_wildward.js'), '--', root], capture_output=True, text=True, timeout=300)
print(out.stdout + out.stderr)
sys.exit(1 if failed or out.returncode or 'all passed' not in out.stdout else 0)
