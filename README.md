# Go Performance Skills

**Measurement-first Go performance engineering, packaged as an agent skill.**

Bilingual README · skill body in Simplified Chinese · MIT · targets Go 1.24+, with notes through 1.27 · also a DeepSeek Harness plugin bundle

---

## What this is

This repository packages Go engineering guidance for coding agents as two complementary skills:

- **go-performance** — [skills/go-performance/SKILL.md](skills/go-performance/SKILL.md) plus twelve reference chapters under [skills/go-performance/references/](skills/go-performance/references/).
  Load `SKILL.md` and an agent gets (a) a routing table from symptom to chapter, (b) three rules that gate
  whether optimization work happens at all, and (c) a mandatory evidence trail — baseline → profile → change →
  benchstat → rollback plan.
- **use-modern-go** — [skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md): version-aware modern Go idioms absorbed from
  JetBrains' [go-modern-guidelines](https://github.com/JetBrains/go-modern-guidelines). It resolves the Go
  version from `go.mod` / `go.work` and looks up the guidelines supported by that version with `list` and
  `explain` (54 guidelines from Go 1.0 through 1.27, with before/after examples).

It is not a benchmark suite, a linter, or a library. It is operating instructions for a human or an agent
doing Go work: what to measure, how to interpret it, which lever to pull, and when to stop.

It also ships as a **DeepSeek Harness bundle**. [package.json](package.json) declares `dsh.bundle` →
[cordis.patch.yml](cordis.patch.yml); [index.js](index.js) registers both skills on `ctx.skills` and adds a
`modern_go_guidelines` tool when the profile has `ctx.tools`. The same lookup is available everywhere as a
dependency-free Node CLI. See [As a DeepSeek Harness plugin](#as-a-deepseek-harness-plugin).

The performance skill targets **Go 1.24+** and marks features that only exist in 1.25 / 1.26 / 1.27. It is
written for library and service maintainers, code reviewers, and AI coding agents.

## Repository layout

| Path | Lines | Role | Method IDs |
|---|---:|---|---|
| [skills/go-performance/SKILL.md](skills/go-performance/SKILL.md) | 146 | Router: three rules, 10-minute workflow, symptom→lever table, version notes, command cheat sheet | — |
| [skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md) | 59 | `use-modern-go`: version-aware modern Go idioms, list/explain workflow | — |
| [skills/go-performance/references/00-workflow.md](skills/go-performance/references/00-workflow.md) | 101 | Decide *whether* to optimize; economics, goal setting, conflict arbitration | `W` |
| [skills/go-performance/references/01-profiling.md](skills/go-performance/references/01-profiling.md) | 250 | Benchmarks (`b.Loop`), pprof, trace, Flight Recorder, GODEBUG | `P` |
| [skills/go-performance/references/02-memory-gc.md](skills/go-performance/references/02-memory-gc.md) | 168 | Allocation cost, escape analysis, `sync.Pool`, GOGC/`GOMEMLIMIT`, Green Tea GC | `M` |
| [skills/go-performance/references/03-data-structures.md](skills/go-performance/references/03-data-structures.md) | 141 | Slices, strings, maps, struct layout, cache behaviour | `D` |
| [skills/go-performance/references/04-concurrency.md](skills/go-performance/references/04-concurrency.md) | 184 | Bounded concurrency, mutex/channel/atomic, false sharing, leaks | `C` |
| [skills/go-performance/references/05-io-network.md](skills/go-performance/references/05-io-network.md) | 235 | IO buffering, `net/http`, JSON v2, io_uring, zero-copy, DMA, kernel knobs | `I` |
| [skills/go-performance/references/06-compiler-build.md](skills/go-performance/references/06-compiler-build.md) | 214 | Inlining, BCE, PGO, build flags, cgo, arm64/riscv64 tuning | `K` |
| [skills/go-performance/references/07-libraries.md](skills/go-performance/references/07-libraries.md) | 190 | Library discovery, scorecard, supply chain, ADR | `L` |
| [skills/go-performance/references/08-checklist.md](skills/go-performance/references/08-checklist.md) | 118 | Review checklist, anti-patterns, performance PR template | `R` |
| [skills/go-performance/references/09-sources.md](skills/go-performance/references/09-sources.md) | 135 | Official and community sources; version policy | — |
| [skills/go-performance/references/10-go-team.md](skills/go-performance/references/10-go-team.md) | 183 | How the Go team itself optimizes (compiler, runtime, benches) | `G` |
| [skills/go-performance/references/11-method-index.md](skills/go-performance/references/11-method-index.md) | 333 | Every method, its ID and at least one reference link | all |

Roughly 2,400 lines of Markdown plus the Modern Go Guidelines data (54 entries), a dependency-free Node CLI,
and the DSH plugin entry. There is no build step and no runtime dependency.
[scripts/check_links.go](scripts/check_links.go) is an optional link/anchor checker used by CI
([.github/workflows/docs-check.yml](.github/workflows/docs-check.yml)); `npm test` runs the Node tests.

## Modern Go guidelines (use-modern-go)

[skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md) absorbs the functionality of JetBrains' `go-modern-guidelines`:

- [skills/use-modern-go/guidelines.json](skills/use-modern-go/guidelines.json) — 54 guidelines: id, minimum Go version, category,
  impact, modernizer flag, details, and before/after examples, newest first.
- Version resolution matches upstream: explicit version → `go.mod` → `go.work` → local Go toolchain.
  A `go.mod` without a `go` directive means language version 1.16 and a `go.work` without one means 1.18.
- `list` prints only the guidelines supported by the resolved Go version; `explain <id>` prints the details
  and examples. Unknown ids and conflicting version sources fail with exit code 1.
- [skills/use-modern-go/scripts/modern-go-guidelines.mjs](skills/use-modern-go/scripts/modern-go-guidelines.mjs) is a Node.js port
  of the upstream CLI with the same flags and text output. It reads the vendored JSON directly: no
  `go install`, no network, no dependencies (Node.js 18+).
- [skills/use-modern-go/FEATURES.md](skills/use-modern-go/FEATURES.md) is the upstream human-readable reference.

```sh
node skills/use-modern-go/scripts/modern-go-guidelines.mjs list path/to/file.go
node skills/use-modern-go/scripts/modern-go-guidelines.mjs list --go-version 1.24
node skills/use-modern-go/scripts/modern-go-guidelines.mjs explain sync_waitgroup_go errors_as_type
```

The data and rules are Apache-2.0, copied/ported from the upstream commit pinned in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (license text:
[skills/use-modern-go/LICENSE-APACHE-2.0](skills/use-modern-go/LICENSE-APACHE-2.0)).

## The contract it enforces

1. **Ask whether to optimize at all.** Delete / cache / batch / go async beats algorithm work, which beats
   constant-factor tuning. Most "performance problems" die at this question.
2. **No measurement, no change.** A reproducible baseline, a profile that names the hot path, and a benchstat
   verdict; p < 0.05 or the change is reverted.
3. **Standard library first.** stdlib → `golang.org/x` → third party. Every dependency is a long-term liability.

The seven-step loop in `SKILL.md` is: baseline, locate, isolate, change one thing, verify, regression-test,
record (baseline → evidence → change → re-measure → rollback). There is also a platform precondition:
arm64/riscv64/io_uring/DMA work requires the target hardware and a real workload; QEMU proves correctness only.

## Using it

### As an agent skill

Copy `skills/go-performance` so its entry point lands at `<skills-dir>/go-performance/SKILL.md`; copy
`skills/use-modern-go` the same way for the companion skill. There is nothing to build and no configuration.
Claude Code, DeepSeek Harness and similar hosts all recognise a `SKILL.md` with `name`/`description`
frontmatter plus supporting files. The DSH bundle below registers both from this `skills/` tree.

Prompts that route into it:

- "Profile this benchmark and tell me whether the allocation or the algorithm is the problem."
- "Review this hot path for allocations, lock scope and bound checks; propose one change with evidence."
- "We are moving to Go 1.27 — which of our hand-written optimizations are now obsolete?"

### As a handbook

Start at `skills/go-performance/SKILL.md`, follow the symptom table, then read exactly one chapter.
`skills/go-performance/references/11-method-index.md` maps every claim to an ID (`W01`, `P04`, `M12`, …) and a source, so a review comment can cite
"method D17" instead of re-arguing the point.

### As a DeepSeek Harness plugin

This repository is a host-only DSH bundle and follows the
[`awesome-dsh-plugin` contribution requirements](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md):
`package.json` declares the `dsh.bundle` manifest (`dsh.bundle.patch: ./cordis.patch.yml`) and
[cordis.patch.yml](cordis.patch.yml) inserts one row that loads the package.

- Package name: `go-develope-master`. The GitHub repository is [mengzhuo/go-develope-master](https://github.com/mengzhuo/go-develope-master), so the awesome-dsh-plugin `name` field is `mengzhuo/go-develope-master`.
- **On by default.** On install the plugin registers an always-on system-prompt section (`go-develope-master:default-guidance`): for any Go task the model must consult `modern_go_guidelines` before editing Go code and use `go-performance` for performance work — no skill invocation needed.
- `engines.dsh`: `^0.3.0-rc.4` (the range was written against DSH 0.3.0-rc.4; Node.js 18+ is needed for the CLI).
- Registers the `go-performance` and `use-modern-go` skills plus the `modern_go_guidelines` tool
  (`action: "list" | "explain"`, `path`, `goVersion`, `ids`). The tool uses the session working directory
  through `ctx.workingDirectory` when `path` is omitted.
- Host-only: no `dsh.client`, no browser UI, no runtime dependencies, no install scripts, no network access.
- Display metadata: [locale/en.json](locale/en.json) and [locale/zh.json](locale/zh.json) (exported through
  `./locale/*.json`); icon: [assets/icon-180.png](assets/icon-180.png) (exported as `./icon`).

#### Bundle layout

```text
index.js                  thin Host entry: composition only
src/skills.js             discovers skills/<name>/SKILL.md -> ctx.skills
src/default-guidance.js   always-on system-prompt policy
src/modern-go-tool.js     modern_go_guidelines tool definition
skills/go-performance/    SKILL.md + references/
skills/use-modern-go/     SKILL.md + guidelines.json + lib/ + scripts/
locale/  assets/  cordis.patch.yml
```

Skill directories are discovered by convention: add `skills/<name>/SKILL.md` (with a matching kebab-case
`name`) and it is registered after the next reload. The tool and the CLI share one core
(`skills/use-modern-go/lib/guidelines-core.mjs`) and one data file. `package.json` `files` ships only the
runtime pieces plus documentation; tests and developer scripts stay out of the npm tarball.

Install this directory with **Plugins → Add plugin** (or point `dsh plugin add` at a published copy of the
package). After it loads, Go work uses this guidance by default; you can still load `use-modern-go` or call `modern_go_guidelines` explicitly.

For an awesome-dsh-plugin listing, the submission is one file
`data/plugins/mengzhuo__go-develope-master.yml` in that repository:

```yaml
url: https://github.com/mengzhuo/go-develope-master
name: mengzhuo/go-develope-master
category: skill
description:
  en: 'Go development guidance for DeepSeek Harness: an always-on system-prompt policy plus Go performance and modern-idiom skills, a modern_go_guidelines tool, and a Node CLI.'
  zh: 'DeepSeek Harness 的 Go 开发指引：默认生效的系统提示策略，加上 Go 性能与现代惯用法技能、modern_go_guidelines 工具与 Node CLI。'
icon: https://raw.githubusercontent.com/mengzhuo/go-develope-master/main/assets/icon-180.png
```

The repository still needs the `dsh-plugin` GitHub topic set in its repository settings.

## Version coverage

| Go | What changes for performance work |
|---|---|
| 1.24 | `testing.B.Loop` becomes the default benchmark shape |
| 1.25 | Container-aware `GOMAXPROCS`, Flight Recorder, `testing/synctest`, experimental Green Tea GC |
| 1.26 | Green Tea GC default, ~30% cheaper cgo calls, experimental `simd/archsimd`, more stack-allocated slice backing stores |
| 1.27 | `encoding/json` backed by v2, `uuid` package, `goroutineleak` profile, size-specialized malloc, portable experimental `simd` |

Each chapter states the minimum version inline where it matters.

## Publishing to npm

[.github/workflows/publish-npm.yml](.github/workflows/publish-npm.yml) publishes the package to the public npm
registry (`registry.npmjs.org`, not the npmmirror registry) after the tests pass. It runs on a pushed version
tag (`v*`) or from **Actions → Publish to npm → Run workflow** with an existing tag name.

The tag must match `package.json` exactly (`v<version>`). The workflow runs `npm test`, skips when that
version is already on npm, and then runs `npm publish --access public --provenance`.

Authentication uses either:

1. **npm Trusted Publishing (OIDC, the default).** On npmjs.com open the package → Settings →
   Trusted publishing → GitHub Actions: owner `mengzhuo`, repository `go-develope-master`, workflow
   filename `publish-npm.yml`, no environment, and allow direct `npm publish` (new trusted publishers
   default to stage-publish only). The workflow obtains a short-lived token through `id-token: write`;
   no secret is needed.
2. **`NPM_TOKEN` (bootstrap or fallback).** A package must exist before a trusted publisher can be
   configured, so the first publish is manual or uses an npm access token stored as the GitHub
   repository secret `NPM_TOKEN` (Settings → Secrets and variables → Actions → New repository secret).

Release `0.3.0` was the one-time manual bootstrap; `0.3.1` is the first release published by CI through
OIDC. For each release: bump `package.json`, commit, then tag and push (`git tag -a vX.Y.Z -m ... &&
git push origin main vX.Y.Z`). A tag can also be re-run from **Actions → Publish to npm → Run
workflow**.

```sh
npm view go-develope-master version --registry=https://registry.npmjs.org
curl -X PUT https://registry.npmmirror.com/go-develope-master/sync   # mirror sync can lag
```

When trying a just-published version, name it explicitly: `dsh plugin --profile <name> add
go-develope-master@0.3.1` (pnpm may otherwise ignore versions less than 24 hours old).

## Contributing

- One method = one row = one ID. IDs are append-only; never renumber, never reuse.
- Every claim carries a minimum Go version and a link. "Official" means go.dev, pkg.go.dev or GOROOT.
- Every code block must compile, or be fenced as `text` and labelled pseudo-code.
- Generic chapters stay generic: no project- or customer-specific identifiers.
- Keep `SKILL.md` a router. Depth belongs in `references/`.
- Modern Go guidelines live in [skills/use-modern-go/guidelines.json](skills/use-modern-go/guidelines.json): keep ids append-only,
  entries ordered newest-first, and run `npm test` after a change.
- Keep the DSH bundle shape intact: `dsh.bundle.patch` in [package.json](package.json), the matching
  `cordis.patch.yml` row, exported locale files and icon, and runtime files listed in `files`.

## License

MIT © 2026 Meng Zhuo. See [LICENSE](LICENSE). The Modern Go Guidelines data and its ported rules are
Apache-2.0 — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and
[skills/use-modern-go/LICENSE-APACHE-2.0](skills/use-modern-go/LICENSE-APACHE-2.0).
