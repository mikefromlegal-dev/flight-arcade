"""Behaviour tests for six games, run in JavaScriptCore with a stand-in page.

python3 tests/test_b_games.py [root folder] [only cases containing this text]

The root folder defaults to this repository, so an older copy of the pages can be checked too.
Cases are in test_b_<game>.js. Each takes a second or two, in its own process on a freshly loaded page.
"""
import concurrent.futures, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.dirname(HERE)
ONLY = sys.argv[2] if len(sys.argv) > 2 else ''
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'
GAMES = ['runner', 'climber', 'launcher', 'platformer', 'chess', 'wordsmith']

MAIN = '''
const [name] = arguments, c = CASES[name];
if (name === '--list') print(Object.keys(CASES).join('\\n'));
else {
  parse(read(PAGE + '.body'), document.documentElement);
  if (c.store) for (const k in c.store) ENV.store[k] = typeof c.store[k] === 'string' ? c.store[k] : JSON.stringify(c.store[k]);
  if (c.env) Object.assign(ENV, c.env);
  let bad = '';
  try { load(PAGE + '.js'); drainMicrotasks(); c.run(); } catch (e) { bad = String(e) + ' @' + (e.line || ''); }
  print(bad ? 'FAIL ' + bad : 'PASS');
}
'''


def jsc(files, *args):
    r = subprocess.run(['nice', '-n', '15', JSC, *files, '--', *args], capture_output=True, text=True, timeout=300)
    return (r.stdout + r.stderr).strip()


def main():
    failed = total = 0
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for game in GAMES:
            html = open(os.path.join(ROOT, game + '.html')).read()
            scripts = re.findall(r'<script(?: src="([^"]+)")?>(.*?)</script>', html, re.S)
            js = ''
            for src, code in scripts:
                if src:
                    js += open(os.path.join(ROOT, src)).read() + '\n'
                elif 'serviceWorker' not in code:
                    js += code + '\n'
            page = os.path.join(tmp, game)
            open(page + '.js', 'w').write(js)
            open(page + '.body', 'w').write(re.sub(r'<(script|style)\b.*?</\1>', '', html, flags=re.S))
            open(page + '.main.js', 'w').write(f'const PAGE = {page!r};\nconst HTML = read({os.path.join(ROOT, game + ".html")!r});\n' + MAIN)
            cases = os.path.join(HERE, f'test_b_{game}.js')
            if not os.path.exists(cases):
                continue
            files = [os.path.join(HERE, 'test_b_dom.js'), cases, page + '.main.js']
            jobs += [(game, n, files) for n in jsc(files, '--list').split('\n') if ONLY in f'{game}: {n}']
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            for (game, name, _), out in zip(jobs, pool.map(lambda j: jsc(j[2], j[1]), jobs)):
                total += 1
                good = out.split('\n')[-1] == 'PASS'
                failed += not good
                print(f'{"ok  " if good else "FAIL"} {game}: {name}' + ('' if good else f'\n       {out[-300:]}'))
    print(f'{total - failed} of {total} passed')
    return 1 if failed or not total else 0


if __name__ == '__main__':
    sys.exit(main())
