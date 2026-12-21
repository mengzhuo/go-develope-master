#!/usr/bin/env node
// Version-aware `list` and `explain` for the bundled Modern Go Guidelines.
// Node port of JetBrains/go-modern-guidelines; see ../../THIRD_PARTY_NOTICES.md.
import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  explainText,
  latestKnownVersion,
  listText,
  loadGuidelines,
  normalizeGuidelineIDs,
  resolveGoVersion,
} from '../lib/guidelines-core.mjs'

const LIST_VERSION_SOURCE_CONFLICT_ERROR = 'list accepts only one Go version source: --go-version, --file-path, or one positional file path. Run list -h for usage'

function packageVersion() {
  try {
    return JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).version
  } catch {
    return 'dev'
  }
}

function topUsage() {
  return [
    'modern-go-guidelines provides modern Go coding guidelines for AI agents, so they can write up-to-date Go code despite their knowledge cutoff.',
    '',
    'Commands:',
    '  list [--go-version <version> | --file-path <path> | <path>]',
    '      Return short modern Go coding guidelines supported by the resolved Go version,',
    '      ordered newest first. With no version source, go.mod / go.work in the current',
    '      directory (or its parents) is used, then the local Go toolchain.',
    '',
    '  explain [--guideline-id <id>]... <id>...',
    '      Return detailed guidance and before/after examples for specific guideline ids.',
    '',
    'Options:',
    '  -h, --help       Show this help.',
    '  --version        Print the CLI version.',
    '',
  ].join('\n')
}

function listUsage() {
  return [
    'Usage of list:',
    '  list [--go-version <version> | --file-path <path> | <path>]',
    '',
    'Flags:',
    '  -file-path string',
    '        Optional absolute or project-relative path to a Go file, go.mod, or go.work file.',
    '  -go-version string',
    '        Optional Go version override, for example 1.24, go1.24.3, or devel.',
    '',
  ].join('\n')
}

function explainUsage() {
  return [
    'Usage of explain:',
    '  explain [--guideline-id <id>]... <id>...',
    '',
    'Flags:',
    '  -guideline-id value',
    '        Guideline id from list output. May be repeated or comma-separated.',
    '  -guideline-ids value',
    '        Alias for --guideline-id.',
    '',
  ].join('\n')
}

function parseFlags(args, allowedFlags, command) {
  const values = new Map()
  const positionals = []
  let parsingFlags = true
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (parsingFlags && arg === '--') {
      parsingFlags = false
      continue
    }
    if (parsingFlags && (arg === '-h' || arg === '--help')) return { help: true, values, positionals }
    if (parsingFlags && arg.startsWith('-') && arg !== '-') {
      const equalsAt = arg.indexOf('=')
      const flagToken = equalsAt >= 0 ? arg.slice(0, equalsAt) : arg
      const flagName = flagToken.replace(/^--?/, '')
      if (!allowedFlags.has(flagName)) {
        throw new Error(`flag provided but not defined: -${flagName}`)
      }
      let flagValue
      if (equalsAt >= 0) {
        flagValue = arg.slice(equalsAt + 1)
      } else {
        index += 1
        if (index >= args.length) throw new Error(`flag needs an argument: -${flagName}`)
        flagValue = args[index]
      }
      if (!values.has(flagName)) values.set(flagName, [])
      values.get(flagName).push(flagValue)
      continue
    }
    parsingFlags = false
    positionals.push(arg)
  }
  return { help: false, values, positionals }
}

function flagValue(parsed, name) {
  const values = parsed.values.get(name)
  return values === undefined || values.length === 0 ? '' : values[values.length - 1]
}

function runList(args, io) {
  const parsed = parseFlags(args, new Set(['file-path', 'go-version']), 'list')
  if (parsed.help) { io.stdout.write(listUsage()); return 0 }
  let filePath = flagValue(parsed, 'file-path')
  const goVersion = flagValue(parsed, 'go-version')
  if (goVersion !== '' && (filePath !== '' || parsed.positionals.length > 0)) {
    throw new Error(LIST_VERSION_SOURCE_CONFLICT_ERROR)
  }
  if (parsed.positionals.length > 0) {
    if (filePath !== '') throw new Error(LIST_VERSION_SOURCE_CONFLICT_ERROR)
    if (parsed.positionals.length > 1) throw new Error('list accepts at most one positional file path. Run list -h for usage')
    filePath = parsed.positionals[0]
  }
  const guidelines = loadGuidelines()
  const targetVersion = resolveGoVersion({
    filePath,
    goVersion,
    develVersion: latestKnownVersion(guidelines),
  })
  io.stdout.write(`${listText(guidelines, targetVersion)}\n`)
  return 0
}

function runExplain(args, io) {
  const parsed = parseFlags(args, new Set(['guideline-id', 'guideline-ids']), 'explain')
  if (parsed.help) { io.stdout.write(explainUsage()); return 0 }
  const ids = []
  for (const name of ['guideline-id', 'guideline-ids']) {
    for (const value of parsed.values.get(name) ?? []) ids.push(...value.split(','))
  }
  for (const value of parsed.positionals) ids.push(...value.split(','))
  const guidelines = loadGuidelines()
  io.stdout.write(`${explainText(guidelines, normalizeGuidelineIDs(ids))}\n`)
  return 0
}

/** Run the CLI with argv (without node and script path). Returns the exit code. */
export function run(argv, io = { stdout: process.stdout, stderr: process.stderr }) {
  try {
    if (argv.length === 0) { io.stdout.write(topUsage()); return 0 }
    const [command, ...rest] = argv
    switch (command) {
      case '-h':
      case '--help':
      case 'help':
        io.stdout.write(topUsage())
        return 0
      case '--version':
      case 'version':
        io.stdout.write(`${packageVersion()}\n`)
        return 0
      case 'list':
        return runList(rest, io)
      case 'explain':
        return runExplain(rest, io)
      default:
        throw new Error(`unknown command ${JSON.stringify(command)}\n\nRun with --help for usage.`)
    }
  } catch (error) {
    io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    return 1
  }
}

if (process.argv[1] !== undefined && pathToFileURL(resolvePath(process.argv[1])).href === import.meta.url) {
  process.exitCode = run(process.argv.slice(2))
}
