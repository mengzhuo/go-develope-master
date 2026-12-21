/**
 * Version-aware access to the Modern Go Guidelines dataset.
 *
 * Dependency-free port of the list/explain logic and Go version resolution
 * from JetBrains/go-modern-guidelines (Apache-2.0). See ../../THIRD_PARTY_NOTICES.md
 * for provenance and LICENSE-APACHE-2.0 for the license text.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const GUIDELINES_PATH = fileURLToPath(new URL('../guidelines.json', import.meta.url))
export const DEFAULT_MODULE_LANGUAGE_VERSION = '1.16'
export const DEFAULT_WORKSPACE_LANGUAGE_VERSION = '1.18'

const IMPACTS = new Set(['Critical', 'High', 'Medium', 'Low'])
const GUIDELINE_ID = /^[a-z0-9_]+$/
const MAJOR_MINOR = /^\d+\.\d+$/
const GO_VERSION_IN_TEXT = /(?:^|\s)(?:go)?(\d+\.\d+)/i

/** Parse the numeric major.minor prefix of a Go version string. */
export function parseMajorMinor(version) {
  if (typeof version !== 'string') return undefined
  const match = /^(\d+)\.(\d+)(?:\.|$)/.exec(version)
  if (match === null) return undefined
  return { major: Number(match[1]), minor: Number(match[2]) }
}

/** Compare two Go versions by major then minor; malformed inputs fall back to string order. */
export function compareGoVersions(left, right) {
  const a = parseMajorMinor(left)
  const b = parseMajorMinor(right)
  if (a === undefined || b === undefined) {
    return left === right ? 0 : left < right ? -1 : 1
  }
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  return 0
}

/** Whether the string uses the Go major.minor form, e.g. 1.24. */
export function isMajorMinor(version) {
  return typeof version === 'string' && MAJOR_MINOR.test(version) && parseMajorMinor(version) !== undefined
}

/** Normalize a Go version source such as go1.24.3 to its major.minor form. */
export function normalizeGoVersion(rawVersion, develVersion) {
  const trimmed = String(rawVersion ?? '').trim()
  if (trimmed.toLowerCase() === 'devel') {
    if (typeof develVersion !== 'string' || !isMajorMinor(develVersion)) {
      throw new Error(`cannot parse Go version ${JSON.stringify(rawVersion)}`)
    }
    return develVersion
  }
  const match = GO_VERSION_IN_TEXT.exec(trimmed)
  if (match === null) throw new Error(`cannot parse Go version ${JSON.stringify(rawVersion)}`)
  const parsed = parseMajorMinor(match[1])
  if (parsed === undefined) throw new Error(`cannot parse Go version ${JSON.stringify(rawVersion)}`)
  return `${parsed.major}.${parsed.minor}`
}

/** Validate the shape and ordering of the bundled guidelines dataset. */
export function validateGuidelines(value) {
  if (!Array.isArray(value) || value.length === 0) throw new Error('guidelines are empty')
  const seen = new Set()
  for (let index = 0; index < value.length; index += 1) {
    const guideline = value[index]
    if (guideline === null || typeof guideline !== 'object' || Array.isArray(guideline)) {
      throw new Error(`guideline at index ${index} is not an object`)
    }
    if (typeof guideline.id !== 'string' || !GUIDELINE_ID.test(guideline.id)) {
      throw new Error(`invalid guideline id ${JSON.stringify(guideline.id)}: use lowercase letters, digits, and underscores`)
    }
    if (seen.has(guideline.id)) throw new Error(`guideline id ${JSON.stringify(guideline.id)} is duplicated`)
    seen.add(guideline.id)
    if (!isMajorMinor(guideline.since_version)) {
      throw new Error(`invalid Go version ${JSON.stringify(guideline.since_version)} for guideline ${JSON.stringify(guideline.id)}: use major.minor`)
    }
    if (index > 0 && compareGoVersions(value[index - 1].since_version, guideline.since_version) < 0) {
      throw new Error(`guidelines must be ordered newest-first: ${JSON.stringify(value[index - 1].id)} with Go ${value[index - 1].since_version} appears before ${JSON.stringify(guideline.id)} with Go ${guideline.since_version}`)
    }
    if (typeof guideline.modernizer !== 'boolean') throw new Error(`guideline ${JSON.stringify(guideline.id)} has no modernizer flag`)
    if (typeof guideline.category !== 'string' || guideline.category === '') throw new Error(`guideline ${JSON.stringify(guideline.id)} has no category`)
    if (!IMPACTS.has(guideline.impact)) throw new Error(`guideline ${JSON.stringify(guideline.id)} has invalid impact ${JSON.stringify(guideline.impact)}`)
    if (typeof guideline.guideline !== 'string' || guideline.guideline.trim() === '') throw new Error(`guideline ${JSON.stringify(guideline.id)} has no guideline text`)
    if (typeof guideline.details !== 'string' || guideline.details.trim() === '') throw new Error(`guideline ${JSON.stringify(guideline.id)} has no details`)
    if (!Array.isArray(guideline.examples) || guideline.examples.length === 0) throw new Error(`guideline ${JSON.stringify(guideline.id)} has no examples`)
    for (let exampleIndex = 0; exampleIndex < guideline.examples.length; exampleIndex += 1) {
      const example = guideline.examples[exampleIndex]
      const before = example !== null && typeof example === 'object' && Array.isArray(example.before) ? example.before.join('\n').trim() : ''
      const after = example !== null && typeof example === 'object' && Array.isArray(example.after) ? example.after.join('\n').trim() : ''
      if (before === '') throw new Error(`guideline ${JSON.stringify(guideline.id)} example ${exampleIndex + 1} has empty before snippet`)
      if (after === '') throw new Error(`guideline ${JSON.stringify(guideline.id)} example ${exampleIndex + 1} has empty after snippet`)
    }
  }
  return value
}

/** Load and validate the bundled guidelines (a JSON file path by default). */
export function loadGuidelines(source = GUIDELINES_PATH) {
  let parsed
  try {
    parsed = JSON.parse(readFileSync(source, 'utf8'))
  } catch (error) {
    throw new Error(`parse guidelines JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  return validateGuidelines(parsed)
}

/** Return the newest Go version covered by the guidelines table. */
export function latestKnownVersion(guidelines) {
  let latest = '0.0'
  for (const guideline of guidelines) {
    if (compareGoVersions(guideline.since_version, latest) > 0) latest = guideline.since_version
  }
  return latest
}

/** Guidelines whose minimum Go version is at most targetGoVersion, in dataset order (newest first). */
export function listGuidelines(guidelines, targetGoVersion) {
  return guidelines.filter((guideline) => compareGoVersions(targetGoVersion, guideline.since_version) >= 0)
}

/** Short `id: guideline` lines for the target Go version, joined without a trailing newline. */
export function listText(guidelines, targetGoVersion) {
  return listGuidelines(guidelines, targetGoVersion).map((guideline) => `${guideline.id}: ${guideline.guideline}`).join('\n')
}

/** Trim, drop empty entries, and de-duplicate ids while preserving request order. */
export function normalizeGuidelineIDs(values) {
  const seen = new Set()
  const result = []
  for (const value of values) {
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (trimmed === '' || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

function indentLines(text, indent) {
  return text.split('\n').map((line) => indent + line).join('\n')
}

function detailText(guideline) {
  let text = `${guideline.id}:\n  Since: Go ${guideline.since_version}\n\n  Summary:\n${indentLines(guideline.guideline, '    ')}\n\n  Details:\n${indentLines(guideline.details, '    ')}`
  if (guideline.examples.length > 0) {
    text += '\n\n  Examples:'
    for (let index = 0; index < guideline.examples.length; index += 1) {
      if (guideline.examples.length > 1) text += `\n\n  Example ${index + 1}:`
      const example = guideline.examples[index]
      text += `\n\n  Before:\n${indentLines(example.before.join('\n'), '    ')}`
      text += `\n\n  After:\n${indentLines(example.after.join('\n'), '    ')}`
    }
  }
  return text
}

/** Detailed guidance plus before/after examples for specific ids. */
export function explainText(guidelines, guidelineIDs) {
  const requestedIDs = normalizeGuidelineIDs(guidelineIDs)
  if (requestedIDs.length === 0) {
    throw new Error('explain command requires at least one guideline id. Run list to list available ids')
  }
  const byID = new Map(guidelines.map((guideline) => [guideline.id, guideline]))
  const unknownIDs = requestedIDs.filter((id) => !byID.has(id))
  if (unknownIDs.length > 0) {
    throw new Error(`unknown Go modern code guideline ids: ${unknownIDs.join(', ')}. Available ids: ${guidelines.map((guideline) => guideline.id).join(', ')}`)
  }
  return requestedIDs.map((id) => detailText(byID.get(id))).join('\n\n')
}

export function isModuleVersionFile(path) {
  const name = basename(path)
  return name === 'go.mod' || name === 'go.work'
}

/** First `go` directive in a go.mod/go.work text, or undefined when it has none. */
export function readGoDirective(text) {
  let inBlock = false
  const source = String(text).replace(/^\uFEFF/, '')
  for (let rawLine of source.split(/\r?\n/)) {
    let line = rawLine.trim()
    const commentAt = line.indexOf('//')
    if (commentAt >= 0) line = line.slice(0, commentAt).trim()
    if (line === '') continue
    if (inBlock) {
      if (line === ')') inBlock = false
      continue
    }
    if (/^(?:[A-Za-z][A-Za-z0-9_]*)\s*\(/.test(line)) {
      inBlock = !line.includes(')')
      continue
    }
    const match = /^go\s+(.+)$/.exec(line)
    if (match === null) continue
    let raw = match[1].trim().split(/\s+/)[0]
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith('`') && raw.endsWith('`'))) raw = raw.slice(1, -1)
    return raw
  }
  return undefined
}

function resolveGoVersionFromModuleFile(path, develVersion) {
  const name = basename(path)
  if (name !== 'go.mod' && name !== 'go.work') {
    throw new Error(`cannot parse Go version directive from unsupported file ${path}`)
  }
  let text
  try {
    text = readFileSync(path, 'utf8')
  } catch (error) {
    throw new Error(`cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
  const raw = readGoDirective(text)
  if (raw !== undefined) {
    try {
      return normalizeGoVersion(raw, develVersion)
    } catch {
      throw new Error(`cannot parse Go version directive in ${path}: ${JSON.stringify(raw)}`)
    }
  }
  // A missing go directive still pins the module language version.
  return name === 'go.work' ? DEFAULT_WORKSPACE_LANGUAGE_VERSION : DEFAULT_MODULE_LANGUAGE_VERSION
}

function findUp(startDir, name) {
  let dir = resolve(startDir)
  for (;;) {
    const candidate = join(dir, name)
    try {
      statSync(candidate)
      return candidate
    } catch { /* keep walking upward */ }
    const parent = dirname(dir)
    if (parent === dir) return ''
    dir = parent
  }
}

function resolveGoVersionFromModuleFiles(startDir, develVersion) {
  for (const name of ['go.mod', 'go.work']) {
    const path = findUp(startDir, name)
    if (path === '') continue
    return resolveGoVersionFromModuleFile(path, develVersion)
  }
  return undefined
}

/** Default Go toolchain probe: `go env GOVERSION`. */
export function readGoToolVersion() {
  return execFileSync('go', ['env', 'GOVERSION'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
}

function resolveGoToolVersion(source, develVersion, goEnv) {
  try {
    return normalizeGoVersion(String(goEnv()), develVersion)
  } catch {
    throw new Error(`cannot determine the Go version from ${source}. Pass --go-version explicitly, for example --go-version=1.24`)
  }
}

function resolveGoVersionFromPath(filePath, develVersion, cwd, goEnv) {
  const absolutePath = isAbsolute(filePath) ? filePath : resolve(cwd, filePath)
  let info
  try {
    info = statSync(absolutePath)
  } catch (error) {
    throw new Error(`cannot read --file-path ${JSON.stringify(filePath)}: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (!info.isDirectory() && isModuleVersionFile(absolutePath)) {
    // The named file answers for itself; do not let a neighbouring go.mod speak for a go.work.
    return resolveGoVersionFromModuleFile(absolutePath, develVersion)
  }
  const searchDir = info.isDirectory() ? absolutePath : dirname(absolutePath)
  const moduleVersion = resolveGoVersionFromModuleFiles(searchDir, develVersion)
  if (moduleVersion !== undefined) return moduleVersion
  return resolveGoToolVersion(`Go toolchain for ${filePath}`, develVersion, goEnv)
}

/**
 * Resolve the applicable Go major.minor version.
 * Precedence: explicit goVersion, then a module file (from filePath or cwd),
 * then the local Go toolchain through goEnv.
 */
export function resolveGoVersion(options = {}) {
  const {
    filePath = '',
    goVersion = '',
    develVersion,
    cwd = process.cwd(),
    goEnv = readGoToolVersion,
  } = options
  const resolvedDevel = typeof develVersion === 'string' && develVersion !== '' ? develVersion : '1.27'
  const explicitVersion = String(goVersion ?? '').trim()
  if (explicitVersion !== '') {
    try {
      return normalizeGoVersion(explicitVersion, resolvedDevel)
    } catch {
      throw new Error(`cannot parse Go version ${JSON.stringify(goVersion)}. Use values like 1.24, go1.24.3, or devel`)
    }
  }
  const targetPath = String(filePath ?? '').trim()
  if (targetPath !== '') return resolveGoVersionFromPath(targetPath, resolvedDevel, cwd, goEnv)
  const detected = resolveGoVersionFromModuleFiles(cwd, resolvedDevel)
  if (detected !== undefined) return detected
  return resolveGoToolVersion('local Go toolchain', resolvedDevel, goEnv)
}
