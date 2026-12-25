"""Static release checks. Run from the repo root: python3 tests/check_offline.py"""
import json, os, re, subprocess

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
# Home Screen icons open start_url, so that exact address must work offline too.
for manifest in (f for f in files if f.endswith('.webmanifest')):
    start = json.load(open(manifest))['start_url']
    path = os.path.normpath(os.path.join(os.path.dirname(manifest), start)) + ('/' if start.endswith('/') else '')
    assert path in files, f'{manifest} opens {path}, which sw.js does not cache'

# The iPhone app copies files by type.
project = open('ios/FlightArcade.xcodeproj/project.pbxproj').read()
for ext in {os.path.splitext(f)[1] for f in files if '/' not in f and '.' in f and f != './'}:
    assert f"--include='*{ext}'" in project, f'the iPhone app leaves out *{ext} files'

# Phones only fetch changed files when VERSION changes.
git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True)
live = git('show', 'origin/main:sw.js')
if live.returncode == 0:
    version = lambda text: re.search(r"VERSION = '([^']+)'", text)[1]
    changed = set(git('diff', '--name-only', 'origin/main').stdout.split()) & files
    assert not changed or version(sw) != version(live.stdout), f'bump VERSION in sw.js: {sorted(changed)} changed'

print(f'{len(files)} offline files, {len(pages)} pages: OK')
