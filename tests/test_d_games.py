"""Extra game rules. Pass an optional site directory to check older or mutated pages."""
import ast
import json
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
TIMEOUT = 300  # seconds of real time, as in the other suites: a busy Mac can hold a one-second case for over 30

# Reuse the same DOM and clock without importing the other suite's top-level runner.
tree = ast.parse((HERE / "test_a_games.py").read_text())
BROWSER = next(ast.literal_eval(stmt.value) for stmt in tree.body
               if isinstance(stmt, ast.Assign) and getattr(stmt.targets[0], "id", "") == "BROWSER")

CASES = {
    "orchard keyboard scoring, edges, dock and best": ("cloud-orchard", """
        T.pick('name1', '  Pilot  ');
        eq(T.saved(key).names, ['Pilot', 'Player 2'], 'trimmed name');
        el('name1').focus(); T.key('ArrowRight'); eq(col, 0, 'typing does not fly');
        el('east').focus();
        for (const total of [1, 4, 5]) {
          T.key('ArrowRight');
          eq(scores[0], total, 'first, changed and repeated fruit');
        }
        eq(el('east').getAttribute('aria-disabled'), 'true', 'at east edge');
        T.click('east'); eq([col, scores[0]], [3, 5], 'edge stops movement');
        for (let i = 0; i < 3; i++) T.key('ArrowDown');
        eq(T.text('status'), 'Dock reached with 11 points.', 'no points for dock');
        eq(document.activeElement.id, 'next', 'focus at dock');
        T.click('south');
        eq(T.saved(key).flights, [1, 0], 'counted once');
        T.click('next'); eq(document.activeElement.id, 'east', 'new chart focus');
        eq(T.saved(key).levels, {1:2,2:1}, 'solo unlock only');
        eq(T.saved(key).best, [11, 0], 'saved best');
    """),
    "orchard shared chart, winner and tie": ("cloud-orchard", """
        T.pick('mode', '2'); T.pick('name2', 'Cloud');
        for (const tie of [false, true]) {
          save.levels[2] = 1; buildChart();
          const tiles = chart.slice();
          const fly = route => [...route].forEach(d => T.click(d === 'E' ? 'east' : 'south'));
          fly('SSSEEE');
          eq([phase, player, scores], ['pass', 0, [9, 0]], 'first route');
          eq(T.saved(key).levels[2], 1, 'no early unlock');
          T.click('next');
          eq([player, path.size, chart], [1, 1, tiles], 'same chart, fresh route');
          fly(tie ? 'SSSEEE' : 'EEESSS');
          ok(T.text('status').startsWith(tie ? 'Tie' : 'Cloud wins'), 'result');
          eq(T.saved(key).levels[2], 2, 'joint unlock');
        }
        eq(T.saved(key).flights, [2, 2], 'both flight counts');
        eq(T.saved(key).best, [9, 11], 'lower second score does not replace best');
    """),
    "orchard all 5000 charts": ("cloud-orchard", """
        // The other cases exercise full rendering. Skip 60,000 redraws here.
        render = () => {};
        for (let n = 1; n <= 5000; n++) {
          eq([level, size], [n, Math.min(7, 4 + Math.floor((n - 1) / 2))], 'chart size');
          ok(chart.length === size*size && chart.every(tile => fruits.includes(tile)), "complete grid");
          const steps = size - 1;
          for (let j = 0; j < steps; j++) { el('east').onclick(); el('south').onclick(); }
          eq([phase, row, col, save.levels[1]], ['finish', steps, steps, n + 1], 'dock ' + n);
          el('next').onclick();
        }
        eq(T.saved(key).flights, [5000, 0], 'finished all charts');
    """),
    "maze 250 connected levels and symmetric walls": ("maze", """
        const dirs = [[1,0,'e','w'],[-1,0,'w','e'],[0,1,'s','n'],[0,-1,'n','s']];
        for (let n = 1; n <= 250; n++) {
          save.level = n; startLevel();
          const cells = new Set([0]);
          for (const index of cells) {
            const x = index % size, y = Math.floor(index / size);
            for (const [dx,dy,wall,opposite] of dirs) {
              const other = maze[y+dy]?.[x+dx];
              const blocked = maze[y][x][wall];
              ok(other ? other[opposite] === blocked : blocked, 'broken wall on level ' + n);
              if (!blocked) cells.add((y+dy)*size+x+dx);
            }
          }
          eq(cells.size, size*size, 'connected level ' + n);
        }
    """),
    "maze walls, two simultaneous presses and saved wins": ("maze", """
        const dirs = [[1,0,'e'],[-1,0,'w'],[0,1,'s'],[0,-1,'n']];
        const wall = dirs.find(([dx,dy,k]) => dx+dy === 1 && maze[0][0][k]);
        for (const who of [0,1]) move(who,wall[0],wall[1]);
        eq(__maze.pos, [[0,0],[0,0]], 'interior wall stops both players');
        const [dx,dy] = dirs.find(([,,k]) => !maze[0][0][k]);
        for (const i of [1,2]) {
          const pad = document.querySelector('.pad[data-p="' + i + '"]');
          T.fire(pad.querySelectorAll('button').find(b => b.dataset.d === [dx,dy].join()), 'pointerdown', {pointerId:i});
        }
        eq(__maze.pos, [[dx,dy],[dx,dy]], 'both move at same instant');
        for (const winner of [1,0]) {
          const seen = new Set(), queue = [[0,0,[]]];
          while (queue.length) {
            const [x,y,path] = queue.shift();
            if (seen.has(y*size+x)) continue;
            seen.add(y*size+x);
            if (x === size-1 && y === size-1) {
              for (const [a,b] of path.slice(winner ? 1 : 0)) move(winner,a,b);
              break;
            }
            for (const [a,b,k] of dirs) if (!maze[y][x][k]) queue.push([x+a,y+b,[...path,[a,b]]]);
          }
          eq(T.saved(KEY).wins, winner ? [0,1] : [1,1], 'wins');
          eq(T.saved(KEY).level, winner ? 2 : 3, 'saved level');
          T.wait(1801);
        }
    """),
    "quiz full round, long names and streak record": ("know-us", """
        const long = ['A'.repeat(18), 'B'.repeat(18)];
        T.pick('name1', long[0]); T.pick('name2', long[1]); T.pick('rounds', '26');
        T.click('start'); eq(qs.length, 26, 'full round');
        for (let i = 0; i < 26; i++) {
          eq(T.text('kind'), long[i%2] + ' answers in secret', 'alternating players');
          T.wait(400); T.fire($('choices').kids[0], 'click');
          T.wait(400); T.fire($('choices').kids[i === 4 ? 1 : 0], 'click');
          if (i === 4) eq(streak, 0, 'wrong guess resets streak');
          T.wait(400); T.fire($('buttons').kids[0], 'click');
        }
        eq(T.text('finalscore'), '13 – 12', 'correct guesser scores');
        eq(document.activeElement.id, 'finalscore', 'result focus');
        const record = T.saved('know-us-save-v1');
        eq([record.best,record.streak,record.played], [13,21,1], 'records');
        ok(T.text('resulttext').startsWith(long[0]), 'winner');
    """),
    "romantic prompts preserve quiz records": ("know-us", """
        T.pick('mode', 'romance'); T.click('start');
        const shownPrompts = new Set();
        for (let i = 0; i < love.length; i++) {
          ok($('choices').classList.contains('hide'), 'no guessing controls');
          shownPrompts.add(T.text('question'));
          T.wait(400); T.fire($('buttons').kids[0], 'click');
        }
        eq(shownPrompts.size, love.length, 'whole prompt deck');
        eq(T.text('finalscore'), '0 – 0', 'unscored');
        const record = T.saved('know-us-save-v1');
        eq([record.played,record.best,record.streak], [3,9,7], 'quiz records preserved');
        T.click('back'); eq(document.activeElement.id, 'home', 'home focus');
    """),
}


def run(page, steps, saved):
    html = (ROOT / (page + ".html")).read_text()
    body, script = html.split("<body>", 1)[1].rsplit("<script>", 1)
    script = script.split("</script>", 1)[0]
    # Put assertions inside each game's closure without changing the page on disk.
    if script.strip().endswith("})();"):
        script = script.rsplit("})();", 1)[0] + "\n;(() => {" + steps + "})();\n})();"
    else:
        script += "\n;(() => {" + steps + "})();"
    program = (BROWSER + f"T.store = {json.dumps(saved)}; T.parse({json.dumps(body)}, T.body);\n"
               + "(function(){\n" + script + "\n})(); print('ok');\n")
    with tempfile.NamedTemporaryFile("w", suffix=".js") as fixture:
        fixture.write(program)
        fixture.flush()
        try:
            result = subprocess.run([JSC, fixture.name], capture_output=True, text=True, timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            return f"timed out after {TIMEOUT} seconds"
        return (result.stdout + result.stderr).strip()


if __name__ == "__main__":
    failures = 0
    for name, (page, steps) in CASES.items():
        saved = {}
        if name.startswith("romantic"):
            saved["know-us-save-v1"] = json.dumps({"played": 2, "best": 9, "streak": 7})
        result = run(page, steps, saved)
        failures += result != "ok"
        print("ok" if result == "ok" else "FAIL", name, "" if result == "ok" else result[:250])
    sys.exit(bool(failures))
