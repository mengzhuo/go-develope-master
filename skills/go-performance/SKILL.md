---
name: go-performance
description: "编写高效 Go 代码与性能调优：剖析、内存/GC、数据结构、并发、IO/OS（io_uring/零拷贝/DMA）、编译与架构（arm64/riscv64）、第三方库选型；先测量、真机验证。"
---

# Go 性能工程：优化方法与依赖选型

把 Go 官方文档与社区公认实践中的优化方法按类别整理成可执行步骤。基线是 Go 1.24+，凡是只在 1.25/1.26/1.27 成立的结论都会就地标注；当前稳定版为 Go 1.27（2026-08），使用前在目标版本复测。

配套的 **use-modern-go** 技能（[`../use-modern-go/SKILL.md`](../use-modern-go/SKILL.md)）吸收了 JetBrains `go-modern-guidelines` 的版本感知能力：按 `go.mod`/`go.work` 解析目标 Go 版本，再用 `list` / `explain` 查出该版本可用的现代惯用法（54 条，Go 1.0–1.27）。写 Go 代码之前先过一遍；本技能负责性能，现代惯用法负责写法正确与不过时。本仓库同时是 DSH 插件（`package.json` 的 `dsh.bundle`），安装后还会注册 `modern_go_guidelines` 工具与常驻系统提示：Go 任务默认先查现代惯用法，性能工作走测量流程，无需点名技能。

## 先读这里：按问题找方法

| 你现在的问题 | 打开 |
|---|---|
| 写/改 Go 之前，目标 Go 版本支持哪些现代惯用法 | `../use-modern-go/SKILL.md`（或 `modern_go_guidelines` 工具） |
| 不知道该不该优化、先做什么、何时停 | `references/00-workflow.md` |
| 怎么测、看哪个 profile、结果是否可信 | `references/01-profiling.md` |
| 分配多、GC 高、内存只涨不降 | `references/02-memory-gc.md` |
| 切片/字符串/map/结构体布局/缓存 | `references/03-data-structures.md` |
| 锁竞争、goroutine、P99 抖动 | `references/04-concurrency.md` |
| 网络、HTTP、JSON、序列化 | `references/05-io-network.md` |
| 内联、边界检查、PGO、汇编、构建标志、arm64/riscv64 架构 | `references/06-compiler-build.md` |
| 选第三方库、评估依赖、供应链风险 | `references/07-libraries.md` |
| 代码审查、反模式、性能 PR 模板 | `references/08-checklist.md` |
| 官方与社区出处 | `references/09-sources.md` |
| Go 维护者在官方仓库里的优化方法 | `references/10-go-team.md` |
| 每条优化方法的编号与参考链接（机器可读） | `references/11-method-index.md` |

## 三条铁律

1. **先问"要不要做"**：删除/缓存/异步/批量 > 算法与数据结构 > 常数因子。
2. **不测量不优化**：基线 benchmark 或生产 profile，加上 benchstat 显著性判定。
3. **标准库优先**：stdlib → `golang.org/x` → 第三方；每个依赖都是长期负债。

## 写 Go 之前：现代惯用法

[`../use-modern-go/SKILL.md`](../use-modern-go/SKILL.md) 是 `use-modern-go` 技能：

- **先查版本再查清单**：`list` 会从你给的 Go 文件（或项目目录）向上找 `go.mod` / `go.work`，解析目标 Go 版本；也可以用 `goVersion` 显式指定。
- **读完整清单**：条目按版本从新到旧排列，只读前几行会漏掉旧版本仍然适用的规则。
- **要细节再 `explain`**：只对 `list` 返回的 ID 要 before/after 示例和边界条件。
- **适用就照做**：只有会编译不过、会改变行为或明显与所改代码无关时才跳过。

DSH 里用 `modern_go_guidelines` 工具（`action: "list"` / `"explain"`）；其他宿主在本技能目录（`skills/use-modern-go/`）下运行 `node scripts/modern-go-guidelines.mjs list path/to/file.go`。清单与解释的版本解析规则和输出格式与上游 JetBrains CLI 一致，数据见 [`../use-modern-go/guidelines.json`](../use-modern-go/guidelines.json)。

## 10 分钟工作流

1. **基线**：`go test ./... -run '^$' -bench . -benchmem -count 10 > old.txt`
2. **定位**：CPU profile →（分配高）heap profile →（延迟/调度）trace。
3. **隔离**：把热点抽成独立函数与基准。
4. **单点改**：一次只改一类（分配、算法、锁、批次）。
5. **验证**：`benchstat old.txt new.txt`，看 ns/op、B/op、allocs/op 与 p 值。
6. **回归**：`go test -race ./...` + 集成测试。
7. **记录**：基线 → 证据 → 改动 → 复测 → 回退方案。

> **平台调优前置**：涉及 arm64/riscv64、io_uring/内核参数、DMA 等平台相关优化时，先确认用户能提供目标硬件与真实负载（CPU 型号、内核、负载脚本、指标、访问方式）。qemu 只能验证正确性，不能作为性能结论；拿不到真机时，只给方案与验证计划，并明确标注"未在目标硬件验证"。

## 症状 → 手段

| 症状 | 先查 | 首选手段 | 深入 |
|---|---|---|---|
| 分配多、GC 频繁 | heap `alloc_space`、`gctrace` | 预分配、复用、`strings.Builder`、减少装箱 | 02 |
| CPU 高、分配正常 | CPU `top -cum` | 算法、批处理、内联、减少反射/接口 | 03、06 |
| P99 抖动 | trace、GC pause、锁 | `GOMEMLIMIT`、锁分片、池化、拆大对象 | 02、04 |
| 吞吐上不去 | CPU 利用率、goroutine 数 | 有界并发、批量 IO、连接复用 | 04、05 |
| 内存只涨不降 | `inuse_space`、goroutine 数 | 断开子切片/子串、重建 map、修泄漏 | 02 |
| 启动慢 | `GODEBUG=inittrace=1` | 延迟初始化、减少 init 副作用 | 06 |
| 不确定优化是否有效 | benchstat | 增加样本、看 p 值与 B/op | 01 |

## 版本要点（Go 1.24–1.27）

| 版本 | 与性能相关的变化 | 实践含义 |
|---|---|---|
| 1.24 | `testing.B.Loop` | 新基准一律用 `b.Loop()`；旧代码可逐步迁移 |
| 1.25 | 容器感知 GOMAXPROCS、`runtime/trace` Flight Recorder | 容器内不必手动设 GOMAXPROCS；长驻服务可抓"事后 trace" |
| 1.26 | Green Tea GC 默认、cgo 开销约 -30%、更多切片栈分配 | 升级后重测 GC/分配指标；cgo 边界仍应批量化 |
| 1.27 | `encoding/json/v2` 默认实现、size-specialized malloc、`goroutineleak` profile | v2 解码更快且默认更严格（v1 行为保持兼容）；<80B 分配更快；可自动查 goroutine 泄漏 |

升级 Go 后：重跑关键基准 → 检查手写优化是否仍有收益 → 更新 PGO profile。

## 官方团队方法（速记）

来自 `golang/go` 源码与 `golang/perf`、`golang/benchmarks`，细节见 `references/10-go-team.md`：

- **内联预算 80 节点**；被内联进"大函数"（5000+ 节点）时预算只有 20；PGO 热函数可到 2000。热路径函数保持小、少闭包/`defer`/`select`。
- **看编译器产物**：`GOSSAFUNC=Foo go build` 逐 pass 看 SSA；`-d=ssa/check_bce/debug` 看边界检查；`-m=2` 看内联原因。
- **官方用 `-count=20` + benchstat**；宏基准用 `golang.org/x/benchmarks`（sweet、garbage、gc_latency 等），生产用 profile/flight recorder。
- **按 P 分片**：`runtime.HACKING.md` 把 P 描述为 per-CPU 状态，是分片共享状态、降低竞争的位置。
- **原子操作只在必要时用**：受锁保护的访问用普通读写，既快又能让 race detector 检查假设。

## 高频手段速查

- **内存**：`make(...,0,n)`；复用缓冲先 `clear` 再 `s = s[:0]`；`strings.Builder`；`strconv`；`sync.Pool`（重置）；避免 `any` 装箱。
- **数据**：算法优先；预分配；三索引切片；`strings.Cut`/`CutLast`；`slices`/`maps` 包；结构体字段按访问热度与指针分组。
- **并发**：有界并发（`errgroup.SetLimit`）；缩短临界区；分片锁；读多写少按"单变量 atomic → 键稳定 sync.Map → 通用 RWMutex"选择；伪共享 padding；context 取消。
- **IO**：`bufio`；`io.Copy`；`LimitReader`；复用 `Transport`；读完 body；分层超时；批量写。
- **OS/内核**：先 `strace` 看 syscall 占比；io_uring 适合批量 IO；零拷贝只在无 TLS/压缩时有意义；mmap/O_DIRECT/DMA 按场景评估，别盲上。
- **JSON**：结构体优先；流式 `Decoder`；`RawMessage`；1.27+ 注意 v2 的严格默认。
- **编译期**：`-gcflags=-m=3` 看内联/逃逸；热点用 BCE 提示；`default.pgo`；`-trimpath`；必要时再考虑汇编/SIMD。
- **架构**：用 `GOAMD64`/`GOARM64`/`GORISCV64` 对齐部署机能力，`x/sys/cpu` 做特性分派并保留纯 Go 回退；不要假设 4K 页或 64B 缓存行；qemu 验正确性、真机验性能。
- **依赖**：先问 stdlib/x 是否够；再看维护度、依赖树、许可证、漏洞；用 ADR 记录。

## 第三方库：四问 + 流程

1. 能否不引入（标准库 / `golang.org/x`）？
2. 是否活跃（提交、发版、issue 响应、维护者数量）？
3. 代价多大（传递依赖、体积、最低 Go 版本、CGO、平台）？
4. 风险如何（许可证、漏洞、v0/v1、API 稳定性）？

流程：**搜索 → 粗筛 → 评分卡 → 依赖与安全审查 → 最小试用 → ADR**。命令与模板见 `references/07-libraries.md`。

## 命令速查

| 目的 | 命令 |
|---|---|
| 基准（含分配） | `go test -run '^$' -bench . -benchmem -count 10` |
| 对比结果 | `benchstat old.txt new.txt` |
| CPU/内存 profile | `go test -bench . -cpuprofile cpu.out -memprofile mem.out` |
| 查看 profile | `go tool pprof -http=:0 cpu.out` |
| 执行追踪 | `go test -trace trace.out` → `go tool trace trace.out` |
| GC 事件 | `GODEBUG=gctrace=1 ./app` |
| 逃逸/内联 | `go build -gcflags=-m=3 ./...` |
| 生成汇编 | `go build -gcflags=-S ./pkg` |
| 竞态检测 | `go test -race ./...` |
| 漏洞扫描 | `govulncheck ./...` |
| 依赖图 | `go mod graph` / `go mod why -m <mod>` |
| 可用版本 | `go list -m -versions <mod>` |

## 方法出处

每条优化方法都有编号（`W/P/M/D/C/I/K/L/R/G` 前缀）和至少一个参考链接，集中在 `references/11-method-index.md`。库实践类方法已按主题并入 03/04/05，不单独按库名成文。引用具体方法时优先附上编号与链接，便于其他 skill 追溯与学习。

两条方法看似矛盾时（如"标准库优先"与"某库更快"、"自动 GOMAXPROCS"与"手动按核分片"），先看 `references/00-workflow.md` 第 9 节「冲突与取舍」，按裁决规则执行。与 `use-modern-go` 的取舍见 [`../use-modern-go/SKILL.md`](../use-modern-go/SKILL.md)：先保证符合目标 Go 版本的现代惯用法，再走测量驱动的性能流程。

`skills/use-modern-go/` 的 guideline 数据与规则来自 JetBrains/go-modern-guidelines（Apache-2.0），出处、上游 commit 与改动见 [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)。

## 交付约定

被要求优化时，输出：**基线数据 → 热点证据（profile 片段）→ 改动 → 复测数据（benchstat）→ 风险与回退方案**。

没有数据支撑的"优化"不要提交；没有回退方案的优化不要合并。

## License

MIT。见仓库根目录 [LICENSE](../../LICENSE)。
