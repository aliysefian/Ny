/**
 * Development aid: runs the same commands in the Linux Lab simulator and in a real bash, and reports differences.
 *
 *   npx tsx scripts/linux-lab-compare.ts
 *
 * Needs Linux with GNU coreutils. Real commands run without privileges inside a fresh temporary directory
 * (the list below is fixed and never touches anything else), which is removed afterwards.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripAnsi } from '../src/features/linux-lab/engine/ansi.ts'
import { runLine } from '../src/features/linux-lab/engine/driver.ts'
import { createMachine } from '../src/features/linux-lab/engine/initial.ts'

const STUDENTS = 'Ali,Network,18\nSara,Programming,20\nReza,Network,9\nMina,Network,17\nali,Design,12\nSara,Programming,20\n'
const TEXT = 'one two\nthree\n\n\nfour five six\nLinux is fun\nlinux again\n'

/** Every entry starts from the same small home directory. */
const CASES = [
  'pwd', 'cd Documents; pwd', 'cd Documents; cd ..; pwd', 'cd /; pwd', 'cd ~; pwd', 'cd nope', 'cd text.txt', 'cd a b', 'cd Documents; cd - ', 'cd -z',
  'ls', 'ls -a', 'ls -A', 'ls -r', 'ls -R', 'ls -d Documents', 'ls nope', 'ls -Z1x', 'ls -y', 'ls --foo', 'ls Documents text.txt', 'ls -F', 'ls -1 Documents', 'ls *.txt', 'ls .[a-z]*',
  'mkdir', 'mkdir school; ls', 'mkdir Documents', 'mkdir x/y', 'mkdir -p x/y/z; ls -R x', 'mkdir a b c; ls', 'mkdir "my dir"; ls', 'mkdir -v new', 'mkdir -m 700 p; stat -c %a p', 'mkdir -y',
  'rmdir Documents', 'mkdir e; rmdir e; ls', 'rmdir text.txt', 'rmdir nope', 'mkdir -p q/w; rmdir -p q/w; ls',
  'touch', 'touch n.txt; ls', 'touch nope/x', 'touch -c n; ls',
  'cat text.txt', 'cat -n text.txt', 'cat -b text.txt', 'cat -s text.txt', 'cat -E text.txt', 'cat nope', 'cat Documents', 'cat < text.txt',
  'cp', 'cp text.txt', 'cp text.txt b.txt; cat b.txt', 'cp Documents d', 'cp -r Documents d; ls d', 'cp nope b', 'cp text.txt Documents; ls Documents', 'cp text.txt nope/', 'cp text.txt students.csv nope', 'cp text.txt text.txt', 'cp -v text.txt z', 'cp -r Documents Documents/in',
  'mv', 'mv text.txt', 'mv text.txt t2; ls', 'mv text.txt Documents; ls Documents', 'mv nope x', 'mv Documents Docs; ls', 'mv -v text.txt t2', 'mv Documents Documents/in', 'mv text.txt students.csv nope',
  'rm', 'rm text.txt; ls', 'rm Documents', 'rm -r Documents; ls', 'rm nope', 'rm -f nope; echo $?', 'rm -v text.txt', 'rm -r .', 'rm -d Documents',
  'head -n 2 text.txt', 'head -2 text.txt', 'head -n x text.txt', 'head nope', 'head -n -2 text.txt', 'head -c 5 text.txt', 'head -n 1 text.txt students.csv', 'tail -n 2 text.txt', 'tail -n +3 text.txt', 'tail -c 6 text.txt', 'tail nope', 'printf "a\\nb" | tail -n 1',
  'wc text.txt', 'wc -l text.txt', 'wc -w text.txt', 'wc -l text.txt students.csv', 'wc -l < text.txt', 'cat text.txt | wc', 'wc nope', 'printf "a" | wc -l',
  'grep Ali students.csv', 'grep -i ali students.csv', 'grep -c Network students.csv', 'grep -v Network students.csv', 'grep -n Sara students.csv', 'grep zz students.csv; echo $?', 'grep x nope; echo $?', 'grep x Documents', 'grep -r report .', 'grep -l Sara students.csv text.txt', 'grep -o "[0-9]*$" students.csv', 'grep -E "Ali|Mina" students.csv', 'grep "^S.*20$" students.csv', 'grep -w linux text.txt', 'grep -A 1 three text.txt', 'grep -B1 -n fun text.txt', 'grep "a\\+" text.txt', 'grep -x three text.txt', 'grep -F "." text.txt; echo $?', 'grep "[[:digit:]]\\{2\\}" students.csv',
  'sort students.csv', 'sort -r students.csv', 'sort -u students.csv', 'sort -t, -k3 -n students.csv', 'sort -t, -k2,2 students.csv', 'printf "10\\n9\\n100\\n" | sort', 'printf "10\\n9\\n100\\n" | sort -n', 'sort nope', 'sort students.csv | uniq', 'sort students.csv | uniq -c', 'sort students.csv | uniq -d', 'uniq nope',
  'cut -d, -f1 students.csv', 'cut -d, -f1,3 students.csv', 'cut -d, -f2- students.csv', 'cut -c1-3 text.txt', 'cut text.txt', 'echo hello | tr a-z A-Z', 'echo hello | tr -d l', 'echo aabbcc | tr -s abc', 'tr', 'echo hi | tee t; cat t',
  'find . -name "*.txt" | sort', 'find . -type d | sort', 'find nope', 'find . -maxdepth 1 -type f | sort', 'find . -empty | sort', 'find . -name', 'find . -bad x', 'find Documents -type f -exec cat {} \\;', 'find . -name "*.md" -delete; ls Documents', 'find . -not -name "*.txt" -type f | sort',
  'chmod 755 text.txt; stat -c %a text.txt', 'chmod u+x text.txt; stat -c %A text.txt', 'chmod go-r text.txt; stat -c %a text.txt', 'chmod a=r text.txt; stat -c %a text.txt', 'chmod', 'chmod 755', 'chmod 999 text.txt', 'chmod 755 nope', 'chmod +x text.txt; stat -c %a text.txt', 'chmod -x text.txt; stat -c %a text.txt', 'chmod u=rwx,g=rx,o= text.txt; stat -c %a text.txt', 'chmod 000 text.txt; cat text.txt', 'chmod 000 Documents; ls Documents; cd Documents; chmod 755 Documents', 'umask', 'umask 077; touch s; stat -c %a s', 'umask -S', 'stat nope', 'stat -c "%n %s %F" text.txt',
  'echo hello   world', 'echo "hello   world"', "echo '$HOME'", 'echo -n hi', 'echo -e "a\\tb\\nc"', 'X=5; echo $X ${X}1 "$X" \'$X\'', 'X="a  b"; echo $X; echo "$X"', 'echo $?', 'false; echo $?', 'true && echo yes', 'false && echo no', 'false || echo alt', 'nope && echo x || echo y', 'echo a; echo b', 'echo {a,b}{1,2}', 'echo {1..5} {3..1}', 'echo "$(echo in)"', 'echo `echo in`', 'echo a > f; echo b >> f; cat f', 'echo a > f; echo b > f; cat f', 'ls nope 2> err; cat err', 'ls nope 2>/dev/null; echo done', 'ls nope text.txt > all 2>&1; cat all', 'cat nope 2>&1 | wc -l', 'echo x > Documents', 'echo x > nope/f', 'echo *.zip', 'echo \\*', 'echo a#b #comment', '| ls', 'ls ;; ls', 'ls &&& ls', 'echo $((1', 'unknowncmd', './text.txt', './nope', './Documents',
  'alias ll="ls -1"; alias ll', 'unalias zz', 'export A=1; printenv A', 'export 1x=2', 'type cd', 'type nope', 'test -f text.txt && echo f', 'test 3 -gt 2; echo $?', '[ -d Documents ] && echo d', 'test a = b; echo $?', 'printf "%s-%d\\n" a 5', 'printf "%-5s|\\n" ab', 'date +%F', 'whoami x', 'uname', 'uname x', 'id nobodyx', 'groups nobodyx', 'sleep', 'sleep x', 'kill', 'kill abc', 'file text.txt Documents', 'which nope; echo $?', 'env | grep ^HOME', 'cd Documents; pwd; cd nope; pwd', 'echo "echo hi; pwd" > s.sh; bash s.sh', 'echo "echo hi" > s.sh; ./s.sh', 'echo "echo hi \\$1" > s.sh; chmod u+x s.sh; ./s.sh there', 'du -s Documents', 'du -h Documents', 'ln -s text.txt l; cat l; ls -F', 'ln -s nope l; cat l',
]

/** Known, documented differences (docs/linux-lab/LIMITATIONS.md); everything else must match. */
const EXPECTED = new Set(['ls -Z1x', 'echo $((1', 'ls ;; ls', 'ls &&& ls', 'find . -empty | sort', '| ls', 'cd -z'])

const root = mkdtempSync(join(tmpdir(), 'linux-lab-compare-'))
let different = 0
try {
  for (const [i, line] of CASES.entries()) {
    const home = join(root, String(i))
    mkdirSync(join(home, 'Documents'), { recursive: true })
    const files: Record<string, string> = { '.bashrc': '', '.hidden': 'x\n', 'text.txt': TEXT, 'students.csv': STUDENTS, 'Documents/report.md': 'my report\n' }
    for (const [name, text] of Object.entries(files)) writeFileSync(join(home, name), text, { mode: 0o644 })
    const real = spawnSync('/bin/bash', ['--norc', '--noprofile', '-O', 'expand_aliases', '-c', `umask 022\n${line}\n`], {
      cwd: home,
      env: { HOME: home, PATH: '/usr/bin:/bin', LC_ALL: 'en_US.UTF-8', PWD: home },
      encoding: 'utf8',
      input: '',
    })
    // Real stdout and stderr arrive separately, so compare them as sorted lines instead of guessing their order.
    const realText = (real.stdout + real.stderr).replaceAll(home, '/home/student').replace(/(\/bin\/)?bash: line \d+: /g, 'bash: ').replace(/^bash: -c: .*$/gm, '')

    const m = createMachine({
      setup: ({ fs }) => {
        const a = { cwd: '/home/student', cred: { name: 'student', uid: 1000, groups: ['student'] }, umask: 0o022 }
        for (const n of ['Desktop', 'Documents', 'Downloads', 'Pictures', 'welcome.txt', '.bashrc']) fs.remove(fs.stat(n, a), a)
        fs.mkdir('Documents', a)
        for (const [name, text] of Object.entries(files)) fs.write(name, text, a)
      },
    })
    // A pipe hides the terminal, so listings use the same plain layout as the real commands above.
    m.tty = false
    const simulated = stripAnsi(runLine(m, line).output)
    const norm = (s: string) => s.split('\n').map((l) => l.trimEnd()).filter(Boolean).sort().join('\n')
    if (norm(realText) === norm(simulated) || EXPECTED.has(line)) continue
    different++
    console.log(`✗ ${line}\n--- real\n${realText.trimEnd()}\n--- simulator\n${simulated.trimEnd()}\n`)
  }
} finally {
  spawnSync('chmod', ['-R', 'u+rwX', root])
  rmSync(root, { recursive: true, force: true })
}
console.log(`${CASES.length - different} of ${CASES.length} commands behave like the real shell (${EXPECTED.size} documented exceptions).`)
process.exitCode = different ? 1 : 0
