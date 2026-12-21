/**
 * The DSH tool wrapper around the bundled version-aware Modern Go Guidelines.
 * It is a plain ToolDefinition (no @deepseek-ai/* import), so the bundle has
 * no runtime dependencies beyond Node's standard library.
 */
import {
  explainText,
  latestKnownVersion,
  listText,
  loadGuidelines,
  resolveGoVersion,
} from '../skills/use-modern-go/lib/guidelines-core.mjs'

export const MODERN_GO_TOOL_NAME = 'modern_go_guidelines'

const DESCRIPTION = [
  'Use this before writing, modifying, reviewing, or refactoring Go code.',
  'action=list returns the short modern Go guidelines supported by the Go version resolved for path (go.mod, go.work, the local Go toolchain, or goVersion);',
  'action=explain returns details and before/after examples for guideline ids returned by list.',
  'After list, read the whole output: it is ordered newest first and older guidelines still apply.',
  'Apply a returned guideline unless it would not compile, would change behavior, or clearly does not match the code.',
].join(' ')

const PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'explain'],
      description: 'list: short guideline lines for the resolved Go version. explain: detailed guidance and examples for ids returned by list.',
    },
    path: {
      type: 'string',
      description: 'For list: the Go file, go.mod, go.work, or directory being edited. Its go.mod or go.work decides the target Go version. Omit it to use the current working directory. Do not combine with goVersion.',
    },
    goVersion: {
      type: 'string',
      description: 'For list: an explicit Go version override such as 1.24, go1.24.3, or devel. Do not combine with path.',
    },
    ids: {
      type: 'array',
      items: { type: 'string' },
      description: 'For explain: guideline ids returned by action=list. Request only the ids you intend to evaluate or apply.',
    },
  },
  required: ['action'],
}

const OUTPUT_SCHEMA = { type: 'string' }

/**
 * Build the registry-ready modern_go_guidelines tool definition.
 * @param {object} [options]
 * @param {() => Promise<string>} [options.resolveCwd]
 *   Async lookup of the cwd to use when action=list has no path.
 */
export function createModernGoGuidelinesTool(options = {}) {
  const guidelines = options.guidelines ?? loadGuidelines()
  const develVersion = latestKnownVersion(guidelines)
  const resolveCwd = options.resolveCwd ?? (async () => process.cwd())

  return {
    name: MODERN_GO_TOOL_NAME,
    description: DESCRIPTION,
    parameters: PARAMETERS,
    timeoutMs: 15000,
    isConcurrencySafe: () => true,
    output: {
      schema: OUTPUT_SCHEMA,
      render(_args, value) {
        return [{ type: 'text', text: String(value) }]
      },
    },
    async execute(args, exec) {
      if (args.action === 'list') {
        const path = typeof args.path === 'string' ? args.path.trim() : ''
        const goVersion = typeof args.goVersion === 'string' ? args.goVersion.trim() : ''
        if (path !== '' && goVersion !== '') {
          throw new Error('list accepts only one Go version source: pass path or goVersion, not both')
        }
        const cwd = path === '' ? await resolveCwd(exec) : undefined
        const targetVersion = resolveGoVersion({
          filePath: path,
          goVersion,
          develVersion,
          ...(cwd === undefined ? {} : { cwd }),
        })
        return listText(guidelines, targetVersion)
      }
      if (args.action === 'explain') {
        const ids = Array.isArray(args.ids) ? args.ids : []
        return explainText(guidelines, ids)
      }
      throw new Error(`unknown action ${JSON.stringify(args.action)}; use "list" or "explain"`)
    }
  }
}
