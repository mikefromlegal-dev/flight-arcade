"""Runs every test, one at a time: python3 tests/run_all.py"""
import pathlib, subprocess, sys

root = pathlib.Path(__file__).resolve().parent.parent
jsc = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'
failed = []
for test in sorted((root / 'tests').iterdir()):
    # test_*.js files are run by the matching test_*.py.
    if test.name != 'sw_test.js' and (test.suffix != '.py' or test.name == 'run_all.py'):
        continue
    command = [sys.executable, str(test)] if test.suffix == '.py' else [jsc, str(test), '--', '.']
    result = subprocess.run(['nice', '-n', '15', *command], cwd=root, capture_output=True, text=True)
    output = result.stdout + result.stderr
    # jsc reports success even when an async test throws, so read what it printed too.
    good = result.returncode == 0 and output.strip() and 'FAIL' not in output and 'Exception' not in output
    print('PASS' if good else 'FAIL', test.name)
    if not good:
        failed.append(test.name)
        print(output[-1500:])
sys.exit(bool(failed))
