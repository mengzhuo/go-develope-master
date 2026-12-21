import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const workflow = readFileSync(join(repoRoot, '.github', 'workflows', 'publish-npm.yml'), 'utf8')

test('npm publish workflow is tag-gated, test-gated, and uses npmjs with provenance', () => {
  assert.match(workflow, /name: Publish to npm/)
  assert.match(workflow, /push:\s*\n\s+tags:\s*\n\s+- 'v\*'/)
  assert.match(workflow, /workflow_dispatch:/)
  assert.match(workflow, /id-token: write/)
  assert.match(workflow, /registry-url: 'https:\/\/registry\.npmjs\.org'/)
  assert.match(workflow, /run: npm test/)
  assert.match(workflow, /secrets\.NPM_TOKEN/)
  assert.match(workflow, /RELEASE_TAG/)
  assert.match(workflow, /already published/)
  const testAt = workflow.indexOf('run: npm test')
  const firstPublishAt = workflow.indexOf('npm publish --access public --provenance')
  assert.ok(testAt > 0 && firstPublishAt > testAt, 'tests must run before publish')
  assert.equal(workflow.split('npm publish --access public --provenance').length - 1, 2)
})
