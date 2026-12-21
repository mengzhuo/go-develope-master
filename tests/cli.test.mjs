import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listGuidelines, listText, loadGuidelines } from '../skills/use-modern-go/lib/guidelines-core.mjs'

const cli = fileURLToPath(new URL('../skills/use-modern-go/scripts/modern-go-guidelines.mjs', import.meta.url))
const guidelines = loadGuidelines()

// Capture stdout/stderr through files instead of pipes: pipe-backed child stdio
// can be denied by restricted sandboxes, while files work everywhere.
function run(args, options = {}) {
  const ioDir = mkdtempSync(join(tmpdir(), 'modern-go-cli-io-'))
  const stdoutPath = join(ioDir, 'stdout.txt')
  const stderrPath = join(ioDir, 'stderr.txt')
  const stdoutFd = openSync(stdoutPath, 'w')
  const stderrFd = openSync(stderrPath, 'w')
  let result
  try {
    result = spawnSync(process.execPath, [cli, ...args], {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: ['ignore', stdoutFd, stderrFd],
    })
  } finally {
    closeSync(stdoutFd)
    closeSync(stderrFd)
  }
  const stdout = readFileSync(stdoutPath, 'utf8')
  const stderr = readFileSync(stderrPath, 'utf8')
  rmSync(ioDir, { recursive: true, force: true })
  return { status: result.status, error: result.error, stdout, stderr }
}

test('list --go-version returns the same filtered list as the library', () => {
  const result = run(['list', '--go-version', '1.24'])
  assert.equal(result.status, 0, result.stderr)
  const lines = result.stdout.trimEnd().split('\n')
  assert.equal(lines.length, listGuidelines(guidelines, '1.24').length)
  assert.equal(lines.join('\n'), listText(guidelines, '1.24'))
  assert.ok(lines[0].startsWith('testing_t_context: '))
  assert.equal(result.stdout.includes('sync_waitgroup_go:'), false)
})

test('list accepts --go-version=value and --file-path', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'modern-go-cli-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'go.mod'), 'module example.com/m\n\ngo 1.22\n')
  const equal = run(['list', '--go-version=1.24'])
  assert.equal(equal.status, 0, equal.stderr)
  assert.equal(equal.stdout.trimEnd().split('\n').length, 45)
  const byPath = run(['list', '--file-path', join(dir, 'go.mod')])
  assert.equal(byPath.status, 0, byPath.stderr)
  assert.equal(byPath.stdout.trimEnd().split('\n').length, listGuidelines(guidelines, '1.22').length)
  const byPosition = run(['list', join(dir, 'go.mod')])
  assert.equal(byPosition.stdout, byPath.stdout)
})

test('list resolves the cwd go.mod when no version source is given', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'modern-go-cli-cwd-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'go.mod'), 'module example.com/m\n\ngo 1.21\n')
  const result = run(['list'], { cwd: dir })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trimEnd().split('\n').length, listGuidelines(guidelines, '1.21').length)
})

test('explain accepts positional, repeated flag, and comma-separated ids', () => {
  const positional = run(['explain', 'sync_waitgroup_go', 'errors_as_type'])
  assert.equal(positional.status, 0, positional.stderr)
  assert.ok(positional.stdout.includes('sync_waitgroup_go:\n  Since: Go 1.25'))
  assert.ok(positional.stdout.includes('errors_as_type:\n  Since: Go 1.26'))
  const flag = run(['explain', '--guideline-id', 'sync_waitgroup_go', '--guideline-ids=errors_as_type'])
  assert.equal(flag.stdout, positional.stdout)
  const comma = run(['explain', '--guideline-id', 'sync_waitgroup_go,errors_as_type'])
  assert.equal(comma.stdout, positional.stdout)
})

test('CLI validation failures exit 1 with a useful message', () => {
  const noIds = run(['explain'])
  assert.equal(noIds.status, 1)
  assert.match(noIds.stderr, /requires at least one guideline id/)
  const unknown = run(['explain', 'nope'])
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /unknown Go modern code guideline ids: nope/)
  const conflict = run(['list', '--go-version', '1.24', '--file-path', 'go.mod'])
  assert.equal(conflict.status, 1)
  assert.match(conflict.stderr, /list accepts only one Go version source/)
  const unknownCommand = run(['frobnicate'])
  assert.equal(unknownCommand.status, 1)
  assert.match(unknownCommand.stderr, /unknown command "frobnicate"/)
  const tooMany = run(['list', 'a.go', 'b.go'])
  assert.equal(tooMany.status, 1)
  assert.match(tooMany.stderr, /list accepts at most one positional file path/)
})

test('help and version print to stdout and exit 0', () => {
  const help = run(['--help'])
  assert.equal(help.status, 0)
  assert.match(help.stdout, /Commands:/)
  assert.match(help.stdout, /explain/)
  const listHelp = run(['list', '--help'])
  assert.equal(listHelp.status, 0)
  assert.match(listHelp.stdout, /--go-version/)
  const version = run(['--version'])
  assert.equal(version.status, 0)
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/)
})
