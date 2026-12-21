# Go 性能技能（Go Performance Skills）

**以测量为前置条件的 Go 性能工程方法与版本感知的现代 Go 惯用法，打包为 agent skills 和 DeepSeek Harness 插件。**

中英双语 README · 技能正文为简体中文 · MIT · 面向 Go 1.24+，覆盖到 1.27 · 同时是 DeepSeek Harness 插件包

---

## 这是什么

这个仓库把给 coding agent 的 Go 工程指引打包成两个互补的技能：

- **go-performance** — [skills/go-performance/SKILL.md](skills/go-performance/SKILL.md) 加 [skills/go-performance/references/](skills/go-performance/references/) 下的十二个专题章节。
  加载 `SKILL.md` 后，agent 得到三样东西：(a) 从"症状"到"章节"的路由表；(b) 三条决定"要不要做"的铁律；
  (c) 强制的证据链——基线 → profile → 改动 → benchstat → 回退方案。
- **use-modern-go** — [skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md)：吸收 JetBrains
  [go-modern-guidelines](https://github.com/JetBrains/go-modern-guidelines) 的版本感知现代 Go 惯用法。
  从 `go.mod` / `go.work` 解析目标 Go 版本，用 `list` / `explain` 查出该版本支持的 guideline
  （54 条，Go 1.0–1.27，带前后示例）。

它不是基准套件、不是 linter、也不是库。它是给人和 agent 用的操作规程：Go 代码做性能工作时，
该测什么、怎么看、动哪个杠杆、什么时候停。

本仓库同时是 **DeepSeek Harness 插件包**。[package.json](package.json) 声明 `dsh.bundle` →
[cordis.patch.yml](cordis.patch.yml)；[index.js](index.js) 在 `ctx.skills` 注册两个技能，并在 profile 有
`ctx.tools` 时注册 `modern_go_guidelines` 工具。同样的查询能力也以零依赖 Node CLI 提供。
见[作为 DeepSeek Harness 插件](#作为-deepseek-harness-插件)。

性能技能面向 **Go 1.24+**，并且就地标注只在 1.25 / 1.26 / 1.27 才成立的特性。目标读者是库与服务的维护者、
代码评审者，以及 AI 编码 agent。

## 仓库结构

| 路径 | 行数 | 作用 | 方法编号 |
|---|---:|---|---|
| [skills/go-performance/SKILL.md](skills/go-performance/SKILL.md) | 146 | 路由：三条铁律、10 分钟工作流、症状→手段表、版本要点、命令速查 | — |
| [skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md) | 59 | `use-modern-go`：按 Go 版本查询的现代惯用法，list/explain 流程 | — |
| [skills/go-performance/references/00-workflow.md](skills/go-performance/references/00-workflow.md) | 101 | 决定"要不要优化"；经济学、目标设定、冲突裁决 | `W` |
| [skills/go-performance/references/01-profiling.md](skills/go-performance/references/01-profiling.md) | 250 | 基准（`b.Loop`）、pprof、trace、Flight Recorder、GODEBUG | `P` |
| [skills/go-performance/references/02-memory-gc.md](skills/go-performance/references/02-memory-gc.md) | 168 | 分配成本、逃逸分析、`sync.Pool`、GOGC/`GOMEMLIMIT`、Green Tea GC | `M` |
| [skills/go-performance/references/03-data-structures.md](skills/go-performance/references/03-data-structures.md) | 141 | 切片、字符串、map、结构体布局、缓存行为 | `D` |
| [skills/go-performance/references/04-concurrency.md](skills/go-performance/references/04-concurrency.md) | 184 | 有界并发、mutex/channel/atomic、伪共享、泄漏 | `C` |
| [skills/go-performance/references/05-io-network.md](skills/go-performance/references/05-io-network.md) | 235 | IO 缓冲、`net/http`、JSON v2、io_uring、零拷贝、DMA、内核参数 | `I` |
| [skills/go-performance/references/06-compiler-build.md](skills/go-performance/references/06-compiler-build.md) | 214 | 内联、BCE、PGO、构建标志、cgo、arm64/riscv64 调优 | `K` |
| [skills/go-performance/references/07-libraries.md](skills/go-performance/references/07-libraries.md) | 190 | 选库、评分卡、供应链、ADR | `L` |
| [skills/go-performance/references/08-checklist.md](skills/go-performance/references/08-checklist.md) | 118 | 审查清单、反模式、性能 PR 模板 | `R` |
| [skills/go-performance/references/09-sources.md](skills/go-performance/references/09-sources.md) | 135 | 官方与社区来源；版本策略 | — |
| [skills/go-performance/references/10-go-team.md](skills/go-performance/references/10-go-team.md) | 183 | Go 团队自己怎么做优化（编译器、运行时、基准） | `G` |
| [skills/go-performance/references/11-method-index.md](skills/go-performance/references/11-method-index.md) | 333 | 每条方法、编号与至少一个参考链接 | 全部 |

约 2,400 行 Markdown，另有 Modern Go Guidelines 数据（54 条）、零依赖 Node CLI 和 DSH 插件入口；
没有构建步骤，没有运行时依赖。
[scripts/check_links.go](scripts/check_links.go) 是可选的链接/锚点检查器，CI 用它
（[.github/workflows/docs-check.yml](.github/workflows/docs-check.yml)）；`npm test` 跑 Node 测试。

## 现代 Go 惯用法（use-modern-go）

[skills/use-modern-go/SKILL.md](skills/use-modern-go/SKILL.md) 吸收了 JetBrains `go-modern-guidelines` 的功能：

- [skills/use-modern-go/guidelines.json](skills/use-modern-go/guidelines.json) — 54 条 guideline：id、最低 Go 版本、category、
  impact、modernizer 标记、details、前后示例，新版本在前。
- 版本解析与上游一致：显式版本 → `go.mod` → `go.work` → 本地 Go 工具链。没有 `go` 指令的
  `go.mod` 视为语言版本 1.16，`go.work` 视为 1.18。
- `list` 只打印解析出的 Go 版本支持的 guideline；`explain <id>` 打印 details 与示例。
  未知 id 或冲突的版本来源会以退出码 1 失败。
- [skills/use-modern-go/scripts/modern-go-guidelines.mjs](skills/use-modern-go/scripts/modern-go-guidelines.mjs) 是上游 CLI
  的 Node.js 移植，参数和文本输出一致，直接读内置 JSON：不用 `go install`、不联网、无依赖（Node.js 18+）。
- [skills/use-modern-go/FEATURES.md](skills/use-modern-go/FEATURES.md) 是上游的人读参考。

```sh
node skills/use-modern-go/scripts/modern-go-guidelines.mjs list path/to/file.go
node skills/use-modern-go/scripts/modern-go-guidelines.mjs list --go-version 1.24
node skills/use-modern-go/scripts/modern-go-guidelines.mjs explain sync_waitgroup_go errors_as_type
```

数据与规则是 Apache-2.0，来自 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 里钉住的上游 commit
（许可证全文：[skills/use-modern-go/LICENSE-APACHE-2.0](skills/use-modern-go/LICENSE-APACHE-2.0)）。

## 它强制的约定

1. **先问要不要做。** 删除 / 缓存 / 批量 / 异步 > 算法与数据结构 > 常数因子。多数"性能问题"止步于此。
2. **不测量不优化。** 可复现基线、能指出热点的 profile、benchstat 判定；p < 0.05，否则回退。
3. **标准库优先。** stdlib → `golang.org/x` → 第三方。每个依赖都是长期负债。

`SKILL.md` 的七步循环是：基线、定位、隔离、单点修改、验证、回归、记录（基线 → 证据 → 改动 → 复测 → 回退）。
另有一条平台前置条件：arm64/riscv64/io_uring/DMA 类工作必须有目标硬件与真实负载；QEMU 只能验正确性。

## 怎么用

### 作为 agent skill

把 `skills/go-performance` 复制成 `<skills-dir>/go-performance/SKILL.md`；配套技能把 `skills/use-modern-go`
同样复制过去即可。无需构建、无需配置。Claude Code、DeepSeek Harness 等宿主都识别"带 `name`/`description`
frontmatter 的 `SKILL.md` + 附属文件"这种结构。下面的 DSH bundle 会从 `skills/` 目录把两个都注册上。

会路由进本技能的提示词：

- "给这个 benchmark 做 profile，判断瓶颈是分配还是算法。"
- "审这段热路径的分配、锁范围与边界检查；只提一个改法，并给出证据。"
- "我们要升级到 Go 1.27，哪些手写优化已经没必要了？"

### 作为手册

从 `skills/go-performance/SKILL.md` 的症状表进，只读一个章节。
[skills/go-performance/references/11-method-index.md](skills/go-performance/references/11-method-index.md) 把每条结论映射到编号（`W01`、`P04`、`M12`……）和出处，评审意见可以直接引用"方法 D17"。

### 作为 DeepSeek Harness 插件

本仓库是 host-only 的 DSH bundle，遵循
[`awesome-dsh-plugin` 贡献要求](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)：
`package.json` 声明 `dsh.bundle` manifest（`dsh.bundle.patch: ./cordis.patch.yml`），
[cordis.patch.yml](cordis.patch.yml) 插入一行来加载本包。

- 包名：`go-develope-master`。GitHub 仓库为 [mengzhuo/go-develope-master](https://github.com/mengzhuo/go-develope-master)，所以 awesome-dsh-plugin 的 `name` 字段写 `mengzhuo/go-develope-master`。
- **安装即默认生效。** 插件会注册一条常驻系统提示段（`go-develope-master:default-guidance`）：任何 Go 任务，模型在改 Go 代码前必须先查 `modern_go_guidelines`，性能工作走 `go-performance`——无需手动调用技能。
- `engines.dsh`：`^0.3.0-rc.4`（按 DSH 0.3.0-rc.4 写的范围；CLI 需要 Node.js 18+）。
- 注册 `go-performance` 与 `use-modern-go` 两个技能，以及 `modern_go_guidelines` 工具
  （`action: "list" | "explain"`、`path`、`goVersion`、`ids`）。省略 `path` 时，
  工具通过 `ctx.workingDirectory` 使用会话工作目录。
- 纯 Host：没有 `dsh.client`、没有浏览器 UI、没有运行时依赖、没有安装脚本、不联网。
- 显示元数据：[locale/en.json](locale/en.json) 与 [locale/zh.json](locale/zh.json)（通过
  `./locale/*.json` 导出）；图标：[assets/icon-180.png](assets/icon-180.png)（导出为 `./icon`）。

#### Bundle 结构

```text
index.js                  薄的 Host 入口，只做组装
src/skills.js             自动发现 skills/<name>/SKILL.md -> ctx.skills
src/default-guidance.js   常驻系统提示策略
src/modern-go-tool.js     modern_go_guidelines 工具定义
skills/go-performance/    SKILL.md + references/
skills/use-modern-go/     SKILL.md + guidelines.json + lib/ + scripts/
locale/  assets/  cordis.patch.yml
```

技能目录按约定发现：加入 `skills/<name>/SKILL.md`（`name` 为同名 kebab-case）并重载后就会注册。
工具与 CLI 共用同一份核心（`skills/use-modern-go/lib/guidelines-core.mjs`）和同一份数据。
`package.json` 的 `files` 只打包运行时文件和文档，测试与开发脚本不进 npm tarball。

用 **Plugins → Add plugin** 安装这个目录（或让 `dsh plugin add` 指向本包的已发布副本）。
加载后 Go 任务默认走这套指引；也可以显式加载 `use-modern-go` 或直接调用 `modern_go_guidelines`。

awesome-dsh-plugin 的投稿是在那个仓库加一个文件
`data/plugins/mengzhuo__go-develope-master.yml`：

```yaml
url: https://github.com/mengzhuo/go-develope-master
name: mengzhuo/go-develope-master
category: skill
description:
  en: 'Go development guidance for DeepSeek Harness: an always-on system-prompt policy plus Go performance and modern-idiom skills, a modern_go_guidelines tool, and a Node CLI.'
  zh: 'DeepSeek Harness 的 Go 开发指引：默认生效的系统提示策略，加上 Go 性能与现代惯用法技能、modern_go_guidelines 工具与 Node CLI。'
icon: https://raw.githubusercontent.com/mengzhuo/go-develope-master/main/assets/icon-180.png
```

还需在 GitHub 仓库设置里加上 `dsh-plugin` topic。

## 版本覆盖

| Go | 对性能工作的影响 |
|---|---|
| 1.24 | `testing.B.Loop` 成为基准的默认写法 |
| 1.25 | 容器感知 `GOMAXPROCS`、Flight Recorder、`testing/synctest`、实验性 Green Tea GC |
| 1.26 | Green Tea GC 默认、cgo 调用开销约降 30%、实验性 `simd/archsimd`、更多切片底层数组栈分配 |
| 1.27 | `encoding/json` 由 v2 实现、新增 `uuid` 包、`goroutineleak` profile、size-specialized malloc、实验性可移植 `simd` |

每条结论的最低版本在对应章节就地标注。

## 发布到 npm

[.github/workflows/publish-npm.yml](.github/workflows/publish-npm.yml) 会在测试通过后把包发布到公共 npm
registry（`registry.npmjs.org`，不是 npmmirror）。触发方式：推送 `v*` 版本 tag，或在
**Actions → Publish to npm → Run workflow** 里填一个已有 tag 名。

tag 必须与 `package.json` 的版本严格一致（`v<version>`）。工作流会先跑 `npm test`，如果该版本已在 npm
上就跳过，否则执行 `npm publish --access public --provenance`。

认证二选一：

1. **npm Trusted Publishing（OIDC，默认路径）。** 在 npmjs.com 打开包 → Settings →
   Trusted publishing → GitHub Actions，填 owner `mengzhuo`、repository `go-develope-master`、
   workflow filename `publish-npm.yml`，environment 留空，并允许直接 `npm publish`（新配置默认只允许
   stage publish）。工作流通过 `id-token: write` 领取短期 token，不需要 secret。
2. **`NPM_TOKEN`（引导首次发布或兜底）。** 包必须先在 npm 上存在才能配置 trusted publisher，所以第一次
   可以手动发布，或用 npm access token 加 GitHub 仓库 secret `NPM_TOKEN`
   （Settings → Secrets and variables → Actions → New repository secret）。

`0.3.0` 是一次性的手动引导发布；`0.3.1` 是第一次由 CI 通过 OIDC 自动发布。之后每次发版：改
`package.json`、commit，然后打 tag 并推（`git tag -a vX.Y.Z -m ... && git push origin main vX.Y.Z`）。
也可以对某个 tag 用 **Actions → Publish to npm → Run workflow** 重跑。

```sh
npm view go-develope-master version --registry=https://registry.npmjs.org
curl -X PUT https://registry.npmmirror.com/go-develope-master/sync   # 镜像同步可能滞后
```

刚发布的版本要显式写版本号再装：`dsh plugin --profile <name> add go-develope-master@0.3.1`
（pnpm 可能不会选 24 小时内刚发布的版本）。

## 贡献约定

- 一条方法 = 一行 = 一个编号。编号只追加：不改号、不复用。
- 每条结论都带最小 Go 版本和链接。"官方"指 go.dev、pkg.go.dev 或 GOROOT。
- 每个代码块要么能编译，要么标为 `text` 并注明是伪代码。
- 通用章节保持通用：不放项目或客户专有标识符。
- `SKILL.md` 只做路由，细节放 `references/`。
- Modern Go guidelines 在 [skills/use-modern-go/guidelines.json](skills/use-modern-go/guidelines.json)：id 只追加、条目保持
  新版本在前；改完跑 `npm test`。
- 保持 DSH bundle 的形态：[package.json](package.json) 的 `dsh.bundle.patch`、匹配的
  `cordis.patch.yml` 行、导出的 locale 与图标，以及 `files` 里的运行时文件。

## 许可证

MIT © 2026 Meng Zhuo，见 [LICENSE](LICENSE)。Modern Go Guidelines 数据与移植的规则为
Apache-2.0，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与
[skills/use-modern-go/LICENSE-APACHE-2.0](skills/use-modern-go/LICENSE-APACHE-2.0)。
