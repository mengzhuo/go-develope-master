# Third-party notices

## JetBrains/go-modern-guidelines

- Upstream: https://github.com/JetBrains/go-modern-guidelines
- Upstream commit: `155dc7ca10da5e1f6c841503086957b1b37f5815` (2026-09-10)
- License: Apache License 2.0 (text: [skills/use-modern-go/LICENSE-APACHE-2.0](skills/use-modern-go/LICENSE-APACHE-2.0))

Vendored or ported files:

| Path | Upstream file | Change |
|---|---|---|
| [skills/use-modern-go/guidelines.json](skills/use-modern-go/guidelines.json) | `internal/guidelines/guidelines.json` | Unchanged (54 guidelines). |
| [skills/use-modern-go/FEATURES.md](skills/use-modern-go/FEATURES.md) | `FEATURES.md` | Unchanged. |
| [skills/use-modern-go/lib/guidelines-core.mjs](skills/use-modern-go/lib/guidelines-core.mjs) | `internal/guidelines/guidelines.go`, `internal/goversion/goversion.go` | Ported to dependency-free JavaScript. |
| [skills/use-modern-go/scripts/modern-go-guidelines.mjs](skills/use-modern-go/scripts/modern-go-guidelines.mjs) | `internal/cli/cli.go` | Ported to Node.js; same `list` / `explain` arguments and text output. |
| [skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md) | `plugin/skills/use-modern-go/SKILL.md` | Adapted: DSH tool usage, bundled CLI instead of the go-install wrapper. |

Changes: the CLI no longer downloads or builds a Go module on first use. It reads the
vendored dataset directly and runs on Node.js 18+ with no dependencies. The Go version
resolution rules (go.mod, go.work, defaults 1.16 / 1.18, local toolchain, `devel`) and the
`list` / `explain` output format follow upstream. The DSH plugin wrapper, tests, and the
metadata/icon are original additions in this repository under the MIT license.

Apache-2.0 requires this notice and the license text to travel with the copied work;
neither the upstream repository nor its authors endorse this repository.
