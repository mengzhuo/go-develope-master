# Go Performance Skills

**Measurement-first Go performance engineering, packaged as an agent skill.**

Bilingual README · skill body in Simplified Chinese · MIT · targets Go 1.24+, with notes through 1.27 · also a DeepSeek Harness plugin bundle

---

## What this is

This repository packages Go engineering guidance for coding agents as two complementary skills:

- **go-performance** — [SKILL.md](SKILL.md) plus twelve reference chapters under [references/](references).
  Load `SKILL.md` and an agent gets (a) a routing table from symptom to chapter, (b) three rules that gate
  whether optimization work happens at all, and (c) a mandatory evidence trail — baseline → profile → change →
  benchstat → rollback plan.
- **use-modern-go** — [modern-go/SKILL.md](modern-go/SKILL.md): version-aware modern Go idioms absorbed from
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
| [SKILL.md](SKILL.md) | 146 | Router: three rules, 10-minute workflow, symptom→lever table, version notes, command cheat sheet | — |
| [modern-go/SKILL.md](modern-go/SKILL.md) | 59 | `use-modern-go`: version-aware modern Go idioms, list/explain workflow | — |
| [references/00-workflow.md](references/00-workflow.md) | 101 | Decide *whether* to optimize; economics, goal setting, conflict arbitration | `W` |
| [references/01-profiling.md](references/01-profiling.md) | 250 | Benchmarks (`b.Loop`), pprof, trace, Flight Recorder, GODEBUG | `P` |
| [references/02-memory-gc.md](references/02-memory-gc.md) | 168 | Allocation cost, escape analysis, `sync.Pool`, GOGC/`GOMEMLIMIT`, Green Tea GC | `M` |
| [references/03-data-structures.md](references/03-data-structures.md) | 141 | Slices, strings, maps, struct layout, cache behaviour | `D` |
| [references/04-concurrency.md](references/04-concurrency.md) | 184 | Bounded concurrency, mutex/channel/atomic, false sharing, leaks | `C` |
| [references/05-io-network.md](references/05-io-network.md) | 235 | IO buffering, `net/http`, JSON v2, io_uring, zero-copy, DMA, kernel knobs | `I` |
| [references/06-compiler-build.md](references/06-compiler-build.md) | 214 | Inlining, BCE, PGO, build flags, cgo, arm64/riscv64 tuning | `K` |
| [references/07-libraries.md](references/07-libraries.md) | 190 | Library discovery, scorecard, supply chain, ADR | `L` |
| [references/08-checklist.md](references/08-checklist.md) | 118 | Review checklist, anti-patterns, performance PR template | `R` |
| [references/09-sources.md](references/09-sources.md) | 135 | Official and community sources; version policy | — |
| [references/10-go-team.md](references/10-go-team.md) | 183 | How the Go team itself optimizes (compiler, runtime, benches) | `G` |
| [references/11-method-index.md](references/11-method-index.md) | 333 | Every method, its ID and at least one reference link | all |

Roughly 2,400 lines of Markdown plus the Modern Go Guidelines data (54 entries), a dependency-free Node CLI,
and the DSH plugin entry. There is no build step and no runtime dependency.
[scripts/check_links.go](scripts/check_links.go) is an optional link/anchor checker used by CI
([.github/workflows/docs-check.yml](.github/workflows/docs-check.yml)); `npm test` runs the Node tests.

## Modern Go guidelines (use-modern-go)

[modern-go/SKILL.md](modern-go/SKILL.md) absorbs the functionality of JetBrains' `go-modern-guidelines`:

- [modern-go/guidelines.json](modern-go/guidelines.json) — 54 guidelines: id, minimum Go version, category,
  impact, modernizer flag, details, and before/after examples, newest first.
- Version resolution matches upstream: explicit version → `go.mod` → `go.work` → local Go toolchain.
  A `go.mod` without a `go` directive means language version 1.16 and a `go.work` without one means 1.18.
- `list` prints only the guidelines supported by the resolved Go version; `explain <id>` prints the details
  and examples. Unknown ids and conflicting version sources fail with exit code 1.
- [modern-go/scripts/modern-go-guidelines.mjs](modern-go/scripts/modern-go-guidelines.mjs) is a Node.js port
  of the upstream CLI with the same flags and text output. It reads the vendored JSON directly: no
  `go install`, no network, no dependencies (Node.js 18+).
- [modern-go/FEATURES.md](modern-go/FEATURES.md) is the upstream human-readable reference.

```sh
node modern-go/scripts/modern-go-guidelines.mjs list path/to/file.go
node modern-go/scripts/modern-go-guidelines.mjs list --go-version 1.24
node modern-go/scripts/modern-go-guidelines.mjs explain sync_waitgroup_go errors_as_type
```

The data and rules are Apache-2.0, copied/ported from the upstream commit pinned in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (license text:
[modern-go/LICENSE-APACHE-2.0](modern-go/LICENSE-APACHE-2.0)).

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

Copy the directory so the entry point lands at `<skills-dir>/go-performance/SKILL.md`. There is nothing to
build and no configuration. Claude Code, DeepSeek Harness and similar hosts all recognise a `SKILL.md` with
`name`/`description` frontmatter plus supporting files. The companion `use-modern-go` skill lives at
[modern-go/SKILL.md](modern-go/SKILL.md); the DSH bundle below registers both.

Prompts that route into it:

- "Profile this benchmark and tell me whether the allocation or the algorithm is the problem."
- "Review this hot path for allocations, lock scope and bound checks; propose one change with evidence."
- "We are moving to Go 1.27 — which of our hand-written optimizations are now obsolete?"

### As a handbook

Start at `SKILL.md`, follow the symptom table, then read exactly one chapter. `references/11-method-index.md`
maps every claim to an ID (`W01`, `P04`, `M12`, …) and a source, so a review comment can cite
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

Install this directory with **Plugins → Add plugin** (or point `dsh plugin add` at a published copy of the
package). After it loads, Go work uses this guidance by default; you can still load `use-modern-go` or call `modern_go_guidelines` explicitly.

For an awesome-dsh-plugin listing, the submission is one file
`data/plugins/mengzhuo__go-develope-master.yml` in that repository:

```yaml
url: https://github.com/mengzhuo/go-develope-master
name: mengzhuo/go-develope-master
category: skill
description:
  en: Go development guidance for DeepSeek Harness: an always-on system-prompt policy plus Go performance and modern-idiom skills, a modern_go_guidelines tool, and a Node CLI.
  zh: DeepSeek Harness 的 Go 开发指引：默认生效的系统提示策略，加上 Go 性能与现代惯用法技能、modern_go_guidelines 工具与 Node CLI。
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

## Contributing

- One method = one row = one ID. IDs are append-only; never renumber, never reuse.
- Every claim carries a minimum Go version and a link. "Official" means go.dev, pkg.go.dev or GOROOT.
- Every code block must compile, or be fenced as `text` and labelled pseudo-code.
- Generic chapters stay generic: no project- or customer-specific identifiers.
- Keep `SKILL.md` a router. Depth belongs in `references/`.
- Modern Go guidelines live in [modern-go/guidelines.json](modern-go/guidelines.json): keep ids append-only,
  entries ordered newest-first, and run `npm test` after a change.
- Keep the DSH bundle shape intact: `dsh.bundle.patch` in [package.json](package.json), the matching
  `cordis.patch.yml` row, exported locale files and icon, and runtime files listed in `files`.

## License

MIT © 2026 Meng Zhuo. See [LICENSE](LICENSE). The Modern Go Guidelines data and its ported rules are
Apache-2.0 — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and
[modern-go/LICENSE-APACHE-2.0](modern-go/LICENSE-APACHE-2.0).
