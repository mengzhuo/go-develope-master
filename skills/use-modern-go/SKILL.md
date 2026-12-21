---
name: use-modern-go
description: "写、改、评审或重构 Go 代码时使用：按 go.mod/go.work 的目标 Go 版本查询现代惯用法，list 给短清单，explain 看细节与前后示例。"
---

# 现代 Go 惯用法（按 Go 版本查询）

始终写现代、地道的 Go。本技能是「比训练数据更新」的惯用法的唯一出处：先查目标 Go 版本适用的清单，再决定怎么写。

## 在 DeepSeek Harness 里

安装 go-develope-master 后，系统提示会默认要求 Go 任务先调用 `modern_go_guidelines`——不需要用户点名本技能。会话提供 `modern_go_guidelines` 工具时，优先用它（不用 shell）：

1. **改 Go 代码前**，对即将编辑的文件调用 `list`：
   `{"action":"list","path":"path/to/file.go"}`
   工具从该文件的 `go.mod` / `go.work`（向上查找）解析目标 Go 版本；目录或 `go.mod`/`go.work` 文件也可以。
2. 已知目标版本时可以不传 path，改传 `goVersion`（如 `1.24`、`go1.24.3`、`devel`）。path 与 goVersion 不能同时传；都不传则用会话工作目录，找不到模块文件时回退到本地 Go 工具链。
3. **读完整份 `list` 输出再判断**。它按版本从新到旧排列，旧版本仍然适用的条目不能漏。
4. 返回的条目对你正在改的代码具有权威性：**适用就照做**，即使旁边代码用了旧写法。只有会编译不过、会改变行为、或明显与所改代码无关时才跳过。
5. 想跳过一条看起来相关的条目之前，先对它的 ID 调用 `explain`：
   `{"action":"explain","ids":["sync_waitgroup_go","errors_as_type"]}`
   只在需要细节或例子时调用；一次只请求你真要评估或应用的 ID。

## 没有该工具时（其他宿主 / 直接运行）

用本技能目录下的 Node CLI（Node 18+，无第三方依赖，不联网）：

```sh
node scripts/modern-go-guidelines.mjs list path/to/file.go
node scripts/modern-go-guidelines.mjs list --go-version 1.24
node scripts/modern-go-guidelines.mjs explain sync_waitgroup_go errors_as_type
```

- 也可以 `list` 后把文件路径作为位置参数，或用 `--file-path <path>`。
- `explain` 接受位置参数、可重复的 `--guideline-id`、逗号分隔的值或 `--guideline-ids`。
- `node scripts/modern-go-guidelines.mjs --help` 看完整用法。
- 版本解析顺序与上游 JetBrains CLI 相同：显式 `--go-version` → 指定路径（`go.mod` 优先于 `go.work`，逐级向上）→ 当前目录的模块文件 → 本地 Go 工具链。没有 `go` 指令的 `go.mod` 视为语言版本 1.16，`go.work` 视为 1.18。
- 需要 Go 工具链的唯一情况：既没有显式版本，也找不到 `go.mod` / `go.work`。此时显式传 `--go-version` 即可。

## 判断准则

- 先看 `list` 的完整清单（不要 `head`、`grep`、`sed` 截断）；条目按版本从新到旧排序。
- 条目文本是规则本身；`explain` 的 `Details` 讲何时不该用，`Before` / `After` 是可对照的示例。
- 示例不必逐字照搬；按当前代码调整，但保持行为不变。
- 不确定某条是否适用时，先 `explain` 再决定，而不是凭记忆猜。

## 与 go-performance 技能的关系

现代惯用法是**写对、写新**的底线；[go-performance](../go-performance/SKILL.md) 管**要不要优化、怎么测**。
两者同时适用时：先保证代码符合目标 Go 版本的现代惯用法，再走「基线 → profile → 单点改动 → benchstat → 回退」的性能流程。
性能优化如果会改变行为，或者和某条 guideline 冲突，先停下来解释取舍，不要默默改成旧写法。

## 数据与出处

- [guidelines.json](guidelines.json)：54 条 guideline 的数据源（id、since_version、category、impact、modernizer、details、before/after examples）。
- [FEATURES.md](FEATURES.md)：人读的全量说明（由上游数据生成）；其中 `modernizer` 列标出 `modernize` 分析器能自动完成的条目。
- 数据与规则来自 JetBrains [`go-modern-guidelines`](https://github.com/JetBrains/go-modern-guidelines)（Apache-2.0），版本与改动说明见仓库根目录 `THIRD_PARTY_NOTICES.md`。

新增或修改 guideline 时保持数据有序（新版本在前）、ID 只追加，先改 `guidelines.json`，并让 `node --test` 通过。
