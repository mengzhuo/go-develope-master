import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, inject, name, DEFAULT_GUIDANCE, DEFAULT_GUIDANCE_SECTION, DEFAULT_GUIDANCE_ORDER } from '../index.js'
import { explainText, listText, loadGuidelines } from '../skills/use-modern-go/lib/guidelines-core.mjs'
import { loadBundledSkills } from '../src/skills.js'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const guidelines = loadGuidelines()
const signal = new AbortController().signal

function createMockContext(services = {}) {
  const skills = []
  const tools = []
  const sections = []
  const effects = []
  const ctx = {
    effect(execute) {
      const disposer = execute()
      effects.push(disposer)
      return disposer
    },
    inject(deps, callback) {
      assert.deepEqual(deps, ['tools'])
      callback(ctx)
    },
    get(service) {
      return services[service]
    },
    skills: {
      register(skill) {
        skills.push(skill)
        return () => { const index = skills.indexOf(skill); if (index >= 0) skills.splice(index, 1) }
      },
    },
    tools: {
      register(tool) {
        tools.push(tool)
        return () => { const index = tools.indexOf(tool); if (index >= 0) tools.splice(index, 1) }
      },
    },
    systemPrompt: {
      section(section) {
        sections.push(section)
        return () => { const index = sections.indexOf(section); if (index >= 0) sections.splice(index, 1) }
      },
    },
    logger: { warn() {}, info() {} },
  }
  return { ctx, skills, tools, sections, effects }
}

test('apply registers both bundled skills, the default Go prompt section, and the tool', () => {
  const { ctx, skills, tools, sections, effects } = createMockContext()
  apply(ctx)
  assert.equal(name, 'go-develope-master')
  assert.deepEqual(inject, ['skills', 'systemPrompt'])
  assert.equal(sections.length, 1)
  assert.equal(sections[0].name, DEFAULT_GUIDANCE_SECTION)
  assert.equal(sections[0].order, DEFAULT_GUIDANCE_ORDER)
  assert.equal(sections[0].text, DEFAULT_GUIDANCE)
  assert.match(sections[0].text, /by default; no skill invocation is needed/)
  assert.match(sections[0].text, /modern_go_guidelines/)
  assert.match(sections[0].text, /go-performance/)
  assert.deepEqual(skills.map((skill) => skill.name), ['go-performance', 'use-modern-go'])
  for (const skill of skills) {
    assert.ok(skill.description.length > 0)
    assert.ok(skill.content.length > 0)
    assert.equal(skill.content.startsWith('---'), false)
    assert.equal(skill.source, 'bundled')
    assert.equal(skill.provider, 'go-develope-master')
    assert.equal(skill.resourceBase.kind, 'directory')
    assert.ok(skill.path.endsWith('SKILL.md'))
  }
  assert.equal(skills[0].resourceBase.path, join(repoRoot, 'skills', 'go-performance'))
  assert.equal(skills[1].resourceBase.path, join(repoRoot, 'skills', 'use-modern-go'))
  assert.ok(skills[0].content.includes('Go 性能工程'))
  assert.ok(skills[1].content.includes('modern_go_guidelines'))
  assert.equal(tools.length, 1)
  const tool = tools[0]
  assert.equal(tool.name, 'modern_go_guidelines')
  assert.match(tool.description, /Go code/)
  assert.equal(tool.parameters.type, 'object')
  assert.deepEqual(tool.parameters.required, ['action'])
  assert.deepEqual(tool.parameters.properties.action.enum, ['list', 'explain'])
  assert.equal(tool.output.schema.type, 'string')
  assert.equal(typeof tool.execute, 'function')
  assert.equal(effects.length, 4)
  for (const disposer of effects) disposer()
  assert.equal(skills.length, 0)
  assert.equal(tools.length, 0)
  assert.equal(sections.length, 0)
})

test('bundled skills are discovered by convention under skills/<name>/SKILL.md', () => {
  const loaded = loadBundledSkills(join(repoRoot, 'skills'), 'test-provider')
  assert.deepEqual(loaded.map((skill) => skill.name), ['go-performance', 'use-modern-go'])
  for (const skill of loaded) {
    assert.equal(skill.path, join(repoRoot, 'skills', skill.name, 'SKILL.md'))
    assert.equal(skill.resourceBase.path, join(repoRoot, 'skills', skill.name))
    assert.equal(skill.provider, 'test-provider')
    assert.ok(skill.content.startsWith('# '))
  }
  assert.ok(loaded[0].content.includes('../use-modern-go/SKILL.md'))
})

test('modern_go_guidelines list and explain match the library output', async () => {
  const { ctx, tools } = createMockContext()
  apply(ctx)
  const tool = tools[0]
  const listed = await tool.execute({ action: 'list', goVersion: '1.24' }, { signal })
  assert.equal(listed, listText(guidelines, '1.24'))
  const explained = await tool.execute({ action: 'explain', ids: ['sync_waitgroup_go'] }, { signal })
  assert.equal(explained, explainText(guidelines, ['sync_waitgroup_go']))
  const rendered = tool.output.render({}, listed)
  assert.deepEqual(rendered, [{ type: 'text', text: listed }])
  await assert.rejects(() => tool.execute({ action: 'explain' }, { signal }), /at least one guideline id/)
  await assert.rejects(() => tool.execute({ action: 'list', goVersion: '1.24', path: 'x.go' }, { signal }), /only one Go version source/)
})

test('modern_go_guidelines list resolves go.mod through a path and the working directory service', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'modern-go-tool-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'go.mod'), 'module example.com/m\n\ngo 1.23\n')
  const { ctx, tools } = createMockContext({
    workingDirectory: {
      async ensure(agent, abortSignal) {
        assert.deepEqual(agent, { id: 'agent' })
        assert.equal(abortSignal, signal)
        return dir
      },
    },
  })
  apply(ctx)
  const tool = tools[0]
  const byPath = await tool.execute({ action: 'list', path: join(dir, 'go.mod') }, { signal })
  assert.equal(byPath, listText(guidelines, '1.23'))
  const byCwd = await tool.execute({ action: 'list' }, { signal, agent: { id: 'agent' } })
  assert.equal(byCwd, listText(guidelines, '1.23'))
})

test('package manifest, patch, locales, and icon meet the DSH bundle shape', () => {
  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'))
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.equal(pkg.exports['./icon'], './assets/icon-180.png')
  assert.match(pkg.engines.dsh, /^\^/)
  for (const entry of ['index.js', 'src', 'skills', 'locale', 'assets', 'cordis.patch.yml']) {
    assert.ok(pkg.files.includes(entry), `files is missing ${entry}`)
  }
  for (const required of [
    'index.js', 'src/skills.js', 'src/default-guidance.js', 'src/modern-go-tool.js',
    'skills/go-performance/SKILL.md', 'skills/go-performance/references/09-sources.md',
    'skills/use-modern-go/SKILL.md', 'skills/use-modern-go/guidelines.json',
  ]) {
    assert.ok(existsSync(join(repoRoot, required)), `missing ${required}`)
  }
  const patch = readFileSync(join(repoRoot, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /- insert:/)
  assert.match(patch, /id: go-develope-master/)
  assert.match(patch, /name: 'go-develope-master'/)
  for (const locale of ['en', 'zh']) {
    const meta = JSON.parse(readFileSync(join(repoRoot, 'locale', `${locale}.json`), 'utf8')).meta
    assert.ok(meta.title.length > 0)
    assert.ok(meta.description.length > 0)
  }
  const icon = readFileSync(join(repoRoot, 'assets', 'icon-180.png'))
  assert.deepEqual([...icon.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  assert.equal(icon.readUInt32BE(16), 180)
  assert.equal(icon.readUInt32BE(20), 180)
  assert.ok(icon.length < 256 * 1024)
})
