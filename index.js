/**
 * DSH Host entry for the go-develope-master bundle.
 *
 * This file is composition only:
 *   src/skills.js          loads skills/<name>/SKILL.md -> ctx.skills
 *   src/default-guidance.js  always-on system-prompt policy -> ctx.systemPrompt
 *   src/modern-go-tool.js  modern_go_guidelines tool -> ctx.tools (optional)
 */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadGuidelines } from './skills/use-modern-go/lib/guidelines-core.mjs'
import { createModernGoGuidelinesTool } from './src/modern-go-tool.js'
import { loadBundledSkills } from './src/skills.js'
import { DEFAULT_GUIDANCE, DEFAULT_GUIDANCE_ORDER, DEFAULT_GUIDANCE_SECTION } from './src/default-guidance.js'

const PACKAGE_ROOT = dirname(fileURLToPath(import.meta.url))

export const name = 'go-develope-master'
export const inject = ['skills', 'systemPrompt']
export { DEFAULT_GUIDANCE, DEFAULT_GUIDANCE_ORDER, DEFAULT_GUIDANCE_SECTION }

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
  for (const skill of loadBundledSkills(join(PACKAGE_ROOT, 'skills'), name)) {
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
