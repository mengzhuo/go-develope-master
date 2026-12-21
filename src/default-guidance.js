/**
 * The always-on system-prompt policy for Go tasks.
 *
 * Installing the plugin makes Go-aware development the default instead of
 * waiting for the user to name a skill.
 */
export const DEFAULT_GUIDANCE_SECTION = 'go-develope-master:default-guidance'
export const DEFAULT_GUIDANCE_ORDER = 3200

export const DEFAULT_GUIDANCE = [
  '## Go development defaults (go-develope-master)',
  '',
  "When a task creates, edits, reviews, debugs, benchmarks, or refactors Go code (.go files, go.mod, go.work, or Go packages), apply this plugin's Go guidance by default; no skill invocation is needed.",
  '1. Before editing Go code, call `modern_go_guidelines` with `action: \"list\"` and the target file `path` (or `goVersion`), read the complete list, and call `explain` only for ids you will apply. Follow every applicable guideline unless it would not compile, would change behavior, or clearly does not fit the code.',
  '2. For performance work, load the `go-performance` skill and follow its measurement-first loop: baseline, profile, one change, benchstat, rollback.',
  '3. Prefer the modern idioms supported by the project Go version; it is resolved from go.mod / go.work.',
].join('\n')
