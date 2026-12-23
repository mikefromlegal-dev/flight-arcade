"""Static release checks. Run from the repo root: python3 tests/check_offline.py"""
import os, re

sw = open('sw.js').read()
files = set(re.findall(r"'([^']+)'", sw.split('FILES = [')[1].split('];')[0]))
pages = [f for f in files if f.endswith('.html')]

missing = [f for f in files if f != './' and not os.path.exists(f)]
assert not missing, f'sw.js lists files that do not exist: {missing}'
assert "cache: 'reload'" in sw, 'an update must bypass the browser HTTP cache'

for page in pages:
    html = open(page).read()
    for url in re.findall(r'(?:src|href)="([^"#?$]+)"', html):
        assert not url.startswith('http'), f'{page} needs the network: {url}'
        path = os.path.normpath(os.path.join(os.path.dirname(page), url))
        assert path in files, f'{page} uses {path}, which sw.js does not cache'
    assert not re.search('michael|rachel', html, re.I), f'{page} shows a private name'
    # Games that ignore keys on a focused button must also release focus after a press.
    if "input,select,textarea,button,a" in html:
        assert 'controls.js' in html, f'{page} must load controls.js'

on_disk = {f for f in os.listdir('.') if f.endswith('.html')}
assert on_disk <= files, f'not available offline: {on_disk - files}'
print(f'{len(files)} offline files, {len(pages)} pages: OK')
