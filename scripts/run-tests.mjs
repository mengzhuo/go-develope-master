// Run the node:test suite. Child stdio is inherited (never piped) and test
// isolation is disabled when supported, so the suite also runs in restricted
// sandboxes where pipe-backed child processes are not permitted.
import { spawnSync } from 'node:child_process'

const args = ['--test']
if (process.allowedNodeEnvironmentFlags.has('--test-isolation')) args.push('--test-isolation=none')
args.push(...process.argv.slice(2))
const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
