/**
 * DSH Host entry for the go-develope-master bundle.
 *
 * Registers two bundled skills (go-performance and use-modern-go) on ctx.skills,
 * and an always-on system-prompt policy that makes Go guidance the default for
 * Go tasks: use modern_go_guidelines before editing Go code and load
 * go-performance for performance work. When the tools service is available it
 * also registers the modern_go_guidelines tool (the version-aware `list` /
 * `explain` lookup over the bundled Modern Go Guidelines dataset).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadGuidelines } from './modern-go/lib/guidelines-core.mjs'
import { createModernGoGuidelinesTool } from './lib/modern-go-tool.js'

const PACKAGE_ROOT = dirname(fileURLToPath(import.meta.url))

export const name = 'go-develope-master'
export const inject = ['skills', 'systemPrompt']

export const DEFAULT_GUIDANCE_SECTION = 'go-develope-master:default-guidance'
export const DEFAULT_GUIDANCE_ORDER = 3200

const SKILL_DIRECTORIES = [PACKAGE_ROOT, join(PACKAGE_ROOT, 'modern-go')]

// Always-on policy: installing the plugin makes Go-aware development the
// default for Go tasks instead of waiting for the user to name a skill.
export const DEFAULT_GUIDANCE = [
  '## Go development defaults (go-develope-master)',
  '',
  "When a task creates, edits, reviews, debugs, benchmarks, or refactors Go code (.go files, go.mod, go.work, or Go packages), apply this plugin's Go guidance by default; no skill invocation is needed.",
  '1. Before editing Go code, call `modern_go_guidelines` with `action: \"list\"` and the target file `path` (or `goVersion`), read the complete list, and call `explain` only for ids you will apply. Follow every applicable guideline unless it would not compile, would change behavior, or clearly does not fit the code.',
  '2. For performance work, load the `go-performance` skill and follow its measurement-first loop: baseline, profile, one change, benchstat, rollback.',
  '3. Prefer the modern idioms supported by the project Go version; it is resolved from go.mod / go.work.',
].join('\n')

function parseFrontmatterScalar(raw) {
  const value = raw.trim()
  if (value.startsWith('"')) {
    try { return JSON.parse(value) } catch { /* fall through to the raw value */ }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replaceAll("''", "'")
  }
  return value
}

function readSkill(directory) {
  const file = join(directory, 'SKILL.md')
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  if (!text.startsWith('---\n')) throw new Error(`SKILL.md is missing YAML frontmatter: ${file}`)
  const end = text.indexOf('\n---\n', 4)
  if (end < 0) throw new Error(`SKILL.md frontmatter is not closed: ${file}`)
  const meta = {}
  for (const line of text.slice(4, end).split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    meta[line.slice(0, colon).trim()] = parseFrontmatterScalar(line.slice(colon + 1))
  }
  if (typeof meta.name !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.name)) {
    throw new Error(`SKILL.md has an invalid or missing name: ${file}`)
  }
  if (typeof meta.description !== 'string' || meta.description.length === 0) {
    throw new Error(`SKILL.md has a missing description: ${file}`)
  }
  return {
    name: meta.name,
    description: meta.description,
    content: text.slice(end + 5).trim(),
    path: file,
    resourceBase: { kind: 'directory', path: directory },
    source: 'bundled',
    provider: name,
  }
}

async function resolveWorkingDirectory(ctx, exec) {
  try {
    const workingDirectory = typeof ctx.get === 'function' ? ctx.get('workingDirectory') : undefined
    if (workingDirectory !== undefined && exec?.agent !== undefined && typeof workingDirectory.ensure === 'function') {
      const cwd = await workingDirectory.ensure(exec.agent, exec.signal)
      if (typeof cwd === 'string' && cwd !== '') return cwd
    }
  } catch { /* fall back to the process working directory */ }
  return process.cwd()
}

export function apply(ctx) {
  const guidelines = loadGuidelines()
  for (const directory of SKILL_DIRECTORIES) {
    const skill = readSkill(directory)
    ctx.effect(() => ctx.skills.register(skill))
  }
  ctx.effect(() => ctx.systemPrompt.section({
    name: DEFAULT_GUIDANCE_SECTION,
    order: DEFAULT_GUIDANCE_ORDER,
    text: DEFAULT_GUIDANCE,
  }))
  // Tools are optional: a profile without ctx.tools still gets the skills and
  // the default Go guidance section.
  ctx.inject(['tools'], (toolsCtx) => {
    const tool = createModernGoGuidelinesTool({
      guidelines,
      resolveCwd: (exec) => resolveWorkingDirectory(toolsCtx, exec),
    })
    toolsCtx.effect(() => toolsCtx.tools.register(tool))
  })
}
