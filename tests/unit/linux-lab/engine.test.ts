import { beforeEach, describe, expect, it } from 'vitest'
import { parseAnsi, stripAnsi } from '@/features/linux-lab/engine/ansi'
import { explain } from '@/features/linux-lab/engine/assist'
import { commands } from '@/features/linux-lab/engine/commands'
import { complete } from '@/features/linux-lab/engine/complete'
import { runLine, type Answer } from '@/features/linux-lab/engine/driver'
import { normalizePath } from '@/features/linux-lab/engine/fs'
import { createMachine } from '@/features/linux-lab/engine/initial'
import { LIMITS } from '@/features/linux-lab/engine/limits'
import { Machine } from '@/features/linux-lab/engine/machine'
import { sha256 } from '@/features/linux-lab/engine/sha256'

const NOW = Date.UTC(2026, 0, 31, 9)
let m: Machine
beforeEach(() => {
  m = createMachine({ now: () => NOW })
})
const run = (line: string, ...answers: Answer[]) => {
  const r = runLine(m, answers.length ? { run: line, answers } : line)
  return { out: stripAnsi(r.output), exit: r.record?.exit ?? 0, record: r.record }
}
const all = (...lines: string[]) => lines.map((l) => run(l).out).join('')
const H = '/home/student'

describe('paths', () => {
  it('normalises . and .. and never leaves the root', () => {
    expect(normalizePath('a/./b/../c', '/x')).toBe('/x/a/c')
    expect(normalizePath('../../../..', '/x')).toBe('/')
    expect(normalizePath('/a//b/', '/x')).toBe('/a/b')
  })
  it('expands ~ only where the shell does', () => {
    expect(run('echo ~ ~/x a~ "~"').out).toBe(`${H} ${H}/x a~ ~\n`)
    expect(run('echo ~root').out).toBe('/root\n')
  })
  it('cd follows relative, absolute, home, root and previous directories', () => {
    expect(all('cd Documents', 'pwd', 'cd ..', 'pwd', 'cd /', 'pwd', 'cd ~', 'pwd', 'cd /etc', 'cd')).toBe(`${H}/Documents\n${H}\n/\n${H}\n`)
    expect(run('cd -').out).toBe('/etc\n')
    expect(m.promptText).toBe('student@linux-lab:/etc$ ')
  })
})

describe('parsing', () => {
  it('handles quotes, escapes, variables and comments', () => {
    expect(run(`echo 'a  $HOME' "b  $USER" c\\ d # nothing`).out).toBe('a  $HOME b  student c d\n')
    expect(run('X="1 2"; echo $X "$X" ${X}3').out).toBe('1 2 1 2 1 23\n')
    expect(run('echo $(whoami) `pwd`').out).toBe(`student ${H}\n`)
  })
  it('chains with ; && ||', () => {
    expect(run('true && echo yes || echo no; false && echo yes || echo no').out).toBe('yes\nno\n')
  })
  it('reports syntax errors with status 2', () => {
    expect(run('ls | | wc')).toMatchObject({ exit: 2, out: "bash: syntax error near unexpected token `|'\n" })
    expect(run('echo "open').out).toContain('unexpected end of file')
  })
  it('expands wildcards, leaving hidden files and unmatched patterns alone', () => {
    expect(all('touch a.txt b.txt .c.txt', 'echo *.txt', 'echo *.zip', 'echo "*.txt"')).toBe('a.txt b.txt welcome.txt\n*.zip\n*.txt\n')
  })
  it('never evaluates JavaScript', () => {
    const w = globalThis as Record<string, unknown>
    for (const line of ['globalThis.hacked = 1', 'echo $(globalThis.hacked=1)', 'constructor.constructor("globalThis.hacked=1")()', '__proto__', 'toString', 'echo $__proto__ $constructor']) run(line)
    expect(w.hacked).toBeUndefined()
    expect(run('toString').out).toBe('bash: toString: command not found\n')
    expect(run('constructor').exit).toBe(127)
  })
})

describe('files', () => {
  it('creates, copies, moves and removes', () => {
    all('mkdir -p a/b', 'echo one > a/b/1.txt', 'cp -r a c', 'mv c/b/1.txt c/b/2.txt', 'rm -r a')
    expect(m.fs.peek(`${H}/a`)).toBeNull()
    expect(m.fs.peek(`${H}/c/b/2.txt`)?.content).toBe('one\n')
    expect(m.fs.peek(`${H}/c/b/1.txt`)).toBeNull()
  })
  it('gives the same error messages as Linux', () => {
    expect(run('mkdir')).toMatchObject({ exit: 1, out: "mkdir: missing operand\nTry 'mkdir --help' for more information.\n" })
    expect(run('ls none')).toMatchObject({ exit: 2, out: "ls: cannot access 'none': No such file or directory\n" })
    expect(run('rm Documents').out).toBe("rm: cannot remove 'Documents': Is a directory\n")
    expect(run('cd welcome.txt').out).toBe('bash: cd: welcome.txt: Not a directory\n')
    expect(run('mkdir x/y').out).toBe("mkdir: cannot create directory ‘x/y’: No such file or directory\n")
    expect(run('ls -j')).toMatchObject({ exit: 2 })
    expect(run('ls -j').out).toContain("invalid option -- 'j'")
    expect(run('nonsense')).toMatchObject({ exit: 127, out: 'bash: nonsense: command not found\n' })
  })
  it('refuses to copy or move a folder into itself', () => {
    run('mkdir a')
    expect(run('cp -r a a/b').exit).toBe(1)
    expect(run('mv a a/b').exit).toBe(1)
    expect(m.fs.peek(`${H}/a`)).not.toBeNull()
  })
  it('protects the root directory', () => {
    expect(run('sudo rm -rf /', 'student').exit).toBe(1)
    expect(m.fs.peek('/etc/passwd')).not.toBeNull()
  })
  it('shows hidden files only on request', () => {
    expect(run('ls').out).not.toContain('.bashrc')
    expect(run('ls -a').out).toContain('.bashrc')
  })
})

describe('permissions', () => {
  it('changes modes in both notations', () => {
    run('touch f')
    const mode = (cmd: string) => (run(cmd), m.fs.peek(`${H}/f`)!.permissions)
    expect(mode('chmod 600 f')).toBe(0o600)
    expect(mode('chmod g+r,o+r f')).toBe(0o644)
    expect(mode('chmod u+x f')).toBe(0o744)
    expect(mode('chmod go= f')).toBe(0o700)
    expect(mode('chmod a-x f')).toBe(0o600)
  })
  it('enforces them for reading, writing, entering and creating', () => {
    expect(run('cat /etc/shadow').out).toBe('cat: /etc/shadow: Permission denied\n')
    expect(run('touch /etc/x').exit).toBe(1)
    expect(run('cd /root').out).toBe('bash: cd: /root: Permission denied\n')
    expect(run('echo x > /etc/hosts').out).toBe('bash: /etc/hosts: Permission denied\n')
    run('sudo touch /etc/x', 'student')
    expect(m.fs.peek('/etc/x')?.owner).toBe('root')
  })
  it('lets only the owner or root change a file', () => {
    expect(run('chmod 777 /etc/hosts').out).toContain('Operation not permitted')
    expect(run('chown root welcome.txt').out).toContain('Operation not permitted')
  })
})

describe('users and sessions', () => {
  it('sets a root password, switches and comes back', () => {
    expect(run('su', 'x').out).toBe('Password: \nsu: Authentication failure\n')
    expect(run('sudo passwd root', 'student', 'abc', 'abc').out).toContain('password updated successfully')
    expect(run('su root', 'wrong').exit).toBe(1)
    run('su root', 'abc')
    expect(run('whoami').out).toBe('root\n')
    expect(m.promptText).toBe('root@linux-lab:/home/student# ')
    run('exit')
    expect(run('whoami').out).toBe('student\n')
  })
  it('stops sudo after three wrong passwords', () => {
    const r = run('sudo ls', 'a', 'b', 'c')
    expect(r.exit).toBe(1)
    expect(r.out).toContain('3 incorrect password attempts')
  })
  it('never keeps a password in readable form', () => {
    run('sudo passwd root', 'student', 'S3cretWord', 'S3cretWord')
    expect(JSON.stringify(m.snapshot())).not.toContain('S3cretWord')
  })
  it('creates and removes accounts', () => {
    run('sudo useradd -m navid', 'student')
    expect(m.fs.peek('/home/navid')?.owner).toBe('navid')
    expect(run('id navid').out).toContain('navid')
    run('sudo userdel -r navid')
    expect(run('id navid').exit).toBe(1)
    expect(m.fs.peek('/home/navid')).toBeNull()
  })
  it('closes the terminal on the last exit and can reopen it', () => {
    run('exit')
    expect(m.closed).toBe(true)
    m.reopen()
    expect(run('pwd').out).toBe(`${H}\n`)
  })
})

describe('history', () => {
  it('lists, repeats and clears', () => {
    all('pwd', 'ls /', 'whoami')
    expect(run('history').out).toBe('    1  pwd\n    2  ls /\n    3  whoami\n    4  history\n')
    expect(run('!1').out).toBe(`pwd\n${H}\n`)
    run('history -c')
    expect(m.session.history).toEqual([])
  })
})

describe('redirection and pipelines', () => {
  it('writes, appends, reads and separates errors', () => {
    all('echo a > f', 'echo b >> f', 'ls none 2> err', 'wc -l < f > n')
    expect(m.fs.peek(`${H}/f`)?.content).toBe('a\nb\n')
    expect(m.fs.peek(`${H}/err`)?.content).toContain('No such file')
    expect(m.fs.peek(`${H}/n`)?.content).toBe('2\n')
    expect(run('ls none f 2>/dev/null').out).toBe('f\n')
  })
  it('passes output along and records every stage', () => {
    const r = run('printf "b\\na\\nb\\n" | sort | uniq -c')
    expect(r.out).toBe('      1 a\n      2 b\n')
    expect(r.record!.pipelines).toEqual([[0, 1, 2]])
    expect(r.record!.commands[1]!.stdout).toBe('a\nb\nb\n')
  })
  it('uses the exit status of the last stage', () => {
    expect(run('false | true').exit).toBe(0)
    expect(run('true | false').exit).toBe(1)
    run('false')
    expect(run('echo $?').out).toBe('1\n')
  })
  it('does not colour files', () => {
    run('ls --color=always > f; ls > g')
    expect(m.fs.peek(`${H}/g`)?.content).not.toContain('\u001b')
  })
})

describe('interruption and limits', () => {
  it('Ctrl+C ends a waiting command with status 130', () => {
    expect(run('sleep 100', 'INTERRUPT').exit).toBe(130)
    expect(run('ping server.lab', 'INTERRUPT').out).toContain('packets transmitted')
  })
  it('stops endless scripts, output and files', () => {
    m.fs.write(`${H}/loop.sh`, 'bash loop.sh\n', m.access())
    expect(run('bash loop.sh').out).toContain('nested too deeply')
    all('echo 0123456789 > f', ...Array.from({ length: 20 }, () => 'cat f f > g; cat g > f'))
    expect(m.fs.usedBytes).toBeLessThanOrEqual(LIMITS.totalBytes)
    expect(run('x'.repeat(LIMITS.lineLength + 1)).out).toContain('too long')
  })
  it('limits the number of files', () => {
    for (let i = 0; i < 12; i++) run(`mkdir -p d${i}/{a,b,c,d,e,f,g,h}/{a,b,c,d,e,f,g,h}/{a,b,c,d,e,f,g,h}`)
    expect(m.snapshot().fs.nodes.length).toBeLessThanOrEqual(LIMITS.nodes + 1)
  })
  it('survives hostile search patterns', () => {
    m.fs.write(`${H}/a`, `${'a'.repeat(3000)}!\n`, m.access())
    const t = performance.now()
    run('grep -E "(a+)+$" a')
    run('grep -E "(a|aa)+$" a')
    run('find / -name "*a*a*a*a*a*a*a*b"')
    expect(performance.now() - t).toBeLessThan(1500)
  })
})

describe('snapshots', () => {
  it('restores files, sessions, users and history', () => {
    all('mkdir a', 'cd a', 'echo hi > f')
    run('sudo passwd root', 'student', 'abc', 'abc')
    run('su', 'abc')
    const copy = Machine.restore(JSON.parse(JSON.stringify(m.snapshot())), () => NOW)!
    expect(copy.promptText).toBe(m.promptText)
    expect(copy.fs.peek(`${H}/a/f`)?.content).toBe('hi\n')
    expect(copy.sessions[0]!.history).toContain('cd a')
    m = copy
    run('exit')
    expect(run('whoami').out).toBe('student\n')
  })
  it('rejects inconsistent trees', () => {
    const broken = (change: (s: ReturnType<Machine['snapshot']>) => void) => {
      const s = m.snapshot()
      change(s)
      return Machine.restore(s)
    }
    expect(broken((s) => s.fs.nodes.splice(3, 1))).toBeNull()
    expect(broken((s) => (s.fs.nodes[1]!.parent = s.fs.nodes[1]!.id))).toBeNull()
    expect(broken((s) => (s.fs.nodes[1]!.name = 'a/b'))).toBeNull()
    expect(broken((s) => s.fs.nodes.push(structuredClone(s.fs.nodes[1]!)))).toBeNull()
    expect(broken((s) => (s.sessions = []))).toBeNull()
    expect(broken(() => {})).not.toBeNull()
  })
})

describe('terminal text', () => {
  it('keeps colours and drops every other escape sequence', () => {
    expect(parseAnsi('\u001b[1;34mdir\u001b[0m x')).toEqual([{ text: 'dir', className: 't-bold t-c4' }, { text: ' x', className: '' }])
    expect(stripAnsi('\u001b]0;title\u0007a\u001b[2Jb\u0007')).toBe('ab')
    expect(parseAnsi('<img src=x onerror=alert(1)>')).toEqual([{ text: '<img src=x onerror=alert(1)>', className: '' }])
  })
  it('hashes like the standard', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('documentation', () => {
  it('gives --help and a manual page for every command', () => {
    for (const c of commands) {
      const help = run(c.builtin ? `help ${c.name === '.' ? 'source' : c.name}` : `${c.name} --help`)
      if (!c.builtin && c.name !== 'test') expect(help.exit, c.name).toBe(0)
      expect(help.out.length, c.name).toBeGreaterThan(20)
      expect(run(`man ${c.name}`).out, c.name).toContain('NAME')
      expect(c.fa.title && c.fa.desc && c.examples.length, c.name).toBeTruthy()
    }
  })
})

describe('completion', () => {
  const tab = (line: string) => complete(m, line, line.length)
  it('completes commands, folders and files', () => {
    expect(tab('whoa').line).toBe('whoami ')
    expect(tab('cd Docu').line).toBe('cd Documents/')
    expect(tab('cat wel').line).toBe('cat welcome.txt ')
    expect(tab('cat ~/wel').line).toBe('cat ~/welcome.txt ')
    expect(tab('cd wel').line).toBe('cd wel')
    expect(tab('cd D').options).toEqual(['Desktop/', 'Documents/', 'Downloads/'])
    run('touch "my file.txt"')
    expect(tab('cat my').line).toBe('cat my\\ file.txt ')
    expect(tab('cat "my').line).toBe('cat "my file.txt" ')
  })
  it('does not reveal folders the user can not read', () => {
    expect(tab('ls /root/').options).toEqual([])
  })
})

describe('Persian explanations', () => {
  const why = (line: string, ...a: Answer[]) => explain(run(line, ...a).record!, m)
  it.each([
    ['pwdd', 'typo', 'pwd'],
    ['LS -l', 'case', 'ls -l'],
    ['cd..', 'missing-space', 'cd ..'],
    ['ls-la', 'missing-space', 'ls -la'],
    ['dir', 'windows', 'ls'],
    ['cd documents', 'case', 'cd Documents'],
    ['cat welcom.txt', 'typo', 'cat welcome.txt'],
    ['mkdir a/b', 'parents', 'mkdir -p a/b'],
    ['mkdir', 'missing-operand', 'mkdir '],
    ['cp Documents x', 'is-directory', 'cp -r Documents x'],
    ['touch /etc/x', 'permission', 'sudo touch /etc/x'],
    ['مس -م', 'keyboard', 'ls -l'],
  ])('%s', (line, code, suggestion) => {
    expect(why(line)).toMatchObject({ code, suggestion })
  })
  it('stays silent when nothing is wrong and never runs a suggestion', () => {
    expect(why('ls')).toBeNull()
    const before = m.log.length
    why('mkdir a/b')
    expect(m.log.length).toBe(before + 1)
    expect(m.fs.peek(`${H}/a`)).toBeNull()
  })
  it('explains wrong passwords and unsupported tools honestly', () => {
    expect(why('su', 'x')?.code).toBe('auth')
    expect(why('vim x')?.code).toBe('unsupported')
    expect(why('for i in 1 2; do echo $i; done')?.code).toBe('unsupported')
  })
})
