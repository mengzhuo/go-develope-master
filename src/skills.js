/**
 * Discovery and loading of the bundled skills under skills/.
 *
 * A bundled skill is a directory containing a SKILL.md file whose YAML
 * frontmatter has a kebab-case name and a non-empty description. The directory
 * name must match the skill name so the on-disk layout stays obvious.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'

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

function readSkill(directory, provider) {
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
  if (meta.name !== basename(directory)) {
    throw new Error(`SKILL.md name ${JSON.stringify(meta.name)} must match its directory ${JSON.stringify(basename(directory))}: ${file}`)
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
    provider,
  }
}

/**
 * Load every skills/<name>/SKILL.md below skillsRoot, sorted by directory name.
 * Directories without a SKILL.md are ignored; malformed skills throw.
 * @param {string} skillsRoot absolute path of the skills directory.
 * @param {string} provider provider label recorded on each skill definition.
 * @returns {object[]} DSH SkillRegistration objects.
 */
export function loadBundledSkills(skillsRoot, provider) {
  const directories = readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(skillsRoot, entry.name))
    .filter((directory) => existsSync(join(directory, 'SKILL.md')))
    .sort()
  if (directories.length === 0) throw new Error(`no bundled skills found under ${skillsRoot}`)
  return directories.map((directory) => readSkill(directory, provider))
}
