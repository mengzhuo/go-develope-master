import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  compareGoVersions,
  explainText,
  isMajorMinor,
  latestKnownVersion,
  listGuidelines,
  listText,
  loadGuidelines,
  normalizeGoVersion,
  normalizeGuidelineIDs,
  readGoDirective,
  resolveGoVersion,
} from '../skills/use-modern-go/lib/guidelines-core.mjs'

const guidelines = loadGuidelines()

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'modern-go-guidelines-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('bundled dataset validates and covers Go 1.27', () => {
  assert.equal(guidelines.length, 54)
  assert.equal(latestKnownVersion(guidelines), '1.27')
  assert.equal(guidelines[0].id, 'generic_methods')
  assert.equal(new Set(guidelines.map((g) => g.id)).size, guidelines.length)
  assert.ok(guidelines.every((g) => compareGoVersions(guidelines[0].since_version, g.since_version) >= 0))
})

test('list filters by since_version, newest first', () => {
  assert.equal(listGuidelines(guidelines, '1.24').length, 45)
  assert.equal(listGuidelines(guidelines, '1.25').length, 46)
  assert.equal(listGuidelines(guidelines, '1.0').length, 1)
  assert.equal(listText(guidelines, '1.24').includes('sync_waitgroup_go:'), false)
  assert.equal(listText(guidelines, '1.25').includes('sync_waitgroup_go:'), true)
  assert.ok(listText(guidelines, '1.24').startsWith('testing_t_context: '))
  assert.ok(listText(guidelines, '1.24').includes('time_since: '))
  assert.equal(listText(guidelines, '0.9'), '')
})

test('normalizeGoVersion accepts go1.x patch versions and devel', () => {
  assert.equal(normalizeGoVersion('1.24', '1.27'), '1.24')
  assert.equal(normalizeGoVersion('go1.24.3', '1.27'), '1.24')
  assert.equal(normalizeGoVersion('go version go1.27.4 windows/amd64', '1.27'), '1.27')
  assert.equal(normalizeGoVersion('devel', '1.27'), '1.27')
  assert.equal(normalizeGoVersion('  go1.25rc1  ', '1.27'), '1.25')
  assert.throws(() => normalizeGoVersion('latest', '1.27'), /cannot parse Go version/)
})

test('version comparison and major.minor validation are numeric', () => {
  assert.equal(compareGoVersions('1.9', '1.10'), -1)
  assert.equal(compareGoVersions('1.24.3', '1.24'), 0)
  assert.equal(compareGoVersions('1.25', '1.24'), 1)
  assert.equal(isMajorMinor('1.24'), true)
  assert.equal(isMajorMinor('1.24.3'), false)
  assert.equal(isMajorMinor('go1.24'), false)
})

test('readGoDirective reads the go line and skips blocks and comments', () => {
  assert.equal(readGoDirective('module example.com/m\n\ngo 1.24.3\n'), '1.24.3')
  assert.equal(readGoDirective('module example.com/m\n// go 1.10\ngo 1.22 // pinned\n'), '1.22')
  assert.equal(readGoDirective('module example.com/m\nrequire (\n\tgo 1.11\n)\n'), undefined)
  assert.equal(readGoDirective('go "1.25"\n'), '1.25')
})

test('resolveGoVersion finds the nearest go.mod above a Go file', (t) => {
  const dir = tempDir(t)
  mkdirSync(join(dir, 'pkg', 'deep'), { recursive: true })
  writeFileSync(join(dir, 'go.mod'), 'module example.com/m\n\ngo 1.24.3\n')
  const file = join(dir, 'pkg', 'deep', 'file.go')
  writeFileSync(file, 'package deep\n')
  assert.equal(resolveGoVersion({ filePath: file, develVersion: '1.27' }), '1.24')
  assert.equal(resolveGoVersion({ filePath: join(dir, 'pkg'), develVersion: '1.27' }), '1.24')
})

test('explicit goVersion wins and does not touch a missing path', () => {
  assert.equal(resolveGoVersion({ goVersion: '1.21', filePath: 'does-not-exist', develVersion: '1.27' }), '1.21')
  assert.throws(() => resolveGoVersion({ goVersion: 'nope', develVersion: '1.27' }), /Use values like 1.24/)
})

test('go.work is used when no go.mod exists; explicit go.work answers for itself', (t) => {
  const dir = tempDir(t)
  writeFileSync(join(dir, 'go.work'), 'go 1.25.2\n\nuse ./m\n')
  assert.equal(resolveGoVersion({ filePath: dir, develVersion: '1.27' }), '1.25')
  writeFileSync(join(dir, 'go.mod'), 'module example.com/m\n\ngo 1.22\n')
  assert.equal(resolveGoVersion({ filePath: dir, develVersion: '1.27' }), '1.22')
  assert.equal(resolveGoVersion({ filePath: join(dir, 'go.work'), develVersion: '1.27' }), '1.25')
})

test('missing go directives use the Go language defaults', (t) => {
  const dir = tempDir(t)
  writeFileSync(join(dir, 'go.mod'), 'module example.com/m\n')
  assert.equal(resolveGoVersion({ filePath: dir, develVersion: '1.27' }), '1.16')
  const workspaceDir = tempDir(t)
  writeFileSync(join(workspaceDir, 'go.work'), 'use ./m\n')
  assert.equal(resolveGoVersion({ filePath: join(workspaceDir, 'go.work'), develVersion: '1.27' }), '1.18')
})

test('falls back to the Go toolchain only when no module file is found', (t) => {
  const dir = tempDir(t)
  let called = 0
  const version = resolveGoVersion({
    cwd: dir,
    develVersion: '1.27',
    goEnv: () => { called += 1; return 'go1.25.1\n' },
  })
  assert.equal(version, '1.25')
  assert.equal(called, 1)
  assert.throws(
    () => resolveGoVersion({ cwd: dir, develVersion: '1.27', goEnv: () => { throw new Error('no go') } }),
    /cannot determine the Go version from local Go toolchain.*--go-version/,
  )
  assert.throws(
    () => resolveGoVersion({ filePath: join(dir, 'missing.go'), develVersion: '1.27' }),
    /cannot read --file-path/, 
  )
})

test('explain renders upstream-shaped details with examples and flags unknown ids', () => {
  const text = explainText(guidelines, ['sync_waitgroup_go', 'errors_as_type', 'sync_waitgroup_go'])
  assert.ok(text.startsWith('sync_waitgroup_go:\n  Since: Go 1.25\n'))
  assert.ok(text.includes('  Summary:\n    '))
  assert.ok(text.includes('  Details:\n    '))
  assert.ok(text.includes('  Before:\n    '))
  assert.ok(text.includes('  After:\n    '))
  assert.ok(text.includes('\n\nerrors_as_type:\n  Since: Go 1.26\n'))
  assert.equal(text.includes('sync_waitgroup_go:\n  Since', 1), false)
  assert.throws(() => explainText(guidelines, []), /requires at least one guideline id/)
  assert.throws(() => explainText(guidelines, ['nope']), /unknown Go modern code guideline ids: nope\. Available ids: /)
  assert.deepEqual(normalizeGuidelineIDs([' a ', 'a', '', 'b']), ['a', 'b'])
})
