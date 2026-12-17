# 方案二 · 潮光工坊

## 1. 核对基线 · 2026-12-17

- 已读 AGENTS、TECH_STACK、RECIPE_SPEC、CORE_API 与 STATUS_core。git status -sb、git rev-parse --short HEAD、git describe --tags --exact-match 均退出 0，初始工作区干净，theme/coral，764dff4，core-v1。
- 仓库 node_modules/.modules.yaml 标明 pnpm 10.28.2。Get-Command pnpm 未找到可执行文件，corepack pnpm --version 退出 1，默认目录 EPERM，改用题材内缓存后 npm 注册表 EACCES。先用已装的工作区二进制验证。node 调用 tools/visual-check/common.mjs 的 launch() 退出 0，Chrome 159.0.8154.60。
- 已登记场景封装和音频总线请求。只开发分枝珊瑚与水母，海葵和海草留在后续。

## 2. 结构与传输

- node_modules/.bin/vitest.cmd run apps/theme-coral 退出 0，1 文件 5 项通过。分枝和水母各 50 个种子，每个用 6 笔走口令与链接，比较完整结构、哈希、规范配方和重复编码。另测跨品类拒绝、500 次杂交、署名及 24 实例双作者场景。独立的 tsx -e 调试命令因 uv_os_get_passwd ENOMEM 退出 1，后续用 Node 24 原生 TS 读样本。

## 3. 首轮画面与迭代

- 在 apps/theme-coral 启动 ../../node_modules/.bin/vite.cmd --host 127.0.0.1 --port 5172，Vite 8.4.4 就绪。首轮 tsc -p tsconfig.json 退出 1，修复两处未限定的 Math.sin 后重跑退出 0。
- Playwright 桌面与移动视口试拍确认横向留白来自 Sonner 的 section 继承了面板内边距。已缩小选择器范围，让昼夜行在桌面露出。调整 20 株的前后间距、个体尺寸和朝向，降低日光柱亮度、颗粒和晕染叠加。切换和点染曾出现 Pixi BindGroup 资源释放警告，改成可批处理的 MeshGeometry 后复测点染、撤销、重做未再出现。最终图片和实测见下。

## 4. 首次端到端验收

- node apps/theme-coral/accept.mjs 退出 0。Rayu-Working，Chrome 159，WebGL2，RTX 4090，20 水母 1650 帧 / 10.000 秒 = 165.0 fps。识图、LF1、另一上下文重载、Remix 与双亲校验、场景续作通过。首跑作品 1bxwo3e，拓扑 144u98k。首跑 Canvas2D 多次读取提示 1 条，报错 0。补入固定种子指纹后 Vitest 6 项通过。
- 逐张看了编辑器、点染、昼、黄昏、夜、20 株、二维码面板、下载卡、珊瑚与抽屉。珊瑚外缘晕染存在直线边界，根部靠近提示文字，继续修正再跑。

## 5. 最终验收 · 2026-12-17

**当前结果**　主题应用已在本机运行，Vite 构建、TypeScript 检查、Vitest、Playwright 和体积检查通过。指定 pnpm 命令和基于已提交差异的验收仍待调度方在沙箱外复核。没有推送、外发、另建仓库或制作 bundle。

### 运行与证据

标准环境在根目录执行 `pnpm --filter theme-coral dev`，地址为 http://127.0.0.1:5172/ 。本次在 apps/theme-coral 直接运行 `../../node_modules/.bin/vite.cmd --host 127.0.0.1 --port 5172`。保留服务并从根目录另开 PowerShell 运行 `powershell.exe -NoProfile -File apps/theme-coral/verify.ps1` 可复查。验收脚本优先使用 pnpm，命令不可用时回退到同一套本地工具。浏览器会产生新的随机作品、ID 和截图。

| 检查 | 执行结果与证据 |
|---|---|
| `pnpm --filter theme-coral build`、`pnpm --filter theme-coral typecheck` | PowerShell 均报 CommandNotFoundException，进程未启动，无退出码。where.exe pnpm 无结果，Corepack 获取 10.28.2 失败。未修改依赖或锁文件 |
| `../../node_modules/.bin/vite.cmd build` | 退出 0，生成 apps/theme-coral/dist/，按仓库规则忽略。Vite 8.4.4 提示依赖的 use client 指令和未压缩分块超过 500 kB，见 [构建日志](../apps/theme-coral/artifacts/build.txt) |
| `../../node_modules/.bin/tsc.cmd -p tsconfig.json` | 退出 0，无诊断，见 [类型日志](../apps/theme-coral/artifacts/typecheck.txt) |
| `node_modules/.bin/vitest.cmd run apps/theme-coral` | 退出 0，1 文件、6 项全过。除往返外锁定 seed 24816 的两种拓扑指纹，水母 0yuimbg，珊瑚 195otho。[Vitest](../apps/theme-coral/artifacts/tests.txt) |
| `node apps/theme-coral/size.mjs` | 退出 0。[逐文件 gzip 与样本](../apps/theme-coral/artifacts/size.json) |
| `node apps/theme-coral/accept.mjs` | 退出 0，Playwright 的 errors 和 warnings 均为空。[执行输出](../apps/theme-coral/artifacts/browser.txt) · [完整报告](../apps/theme-coral/artifacts/acceptance.json) |
| `verify.ps1` | 退出 0。[命令与退出码](../apps/theme-coral/artifacts/checks.txt) |

### 功能与视觉复查

- [编辑器](../apps/theme-coral/artifacts/01-editor.png) · [两笔点染](../apps/theme-coral/artifacts/02-pigment.png) · [分枝珊瑚](../apps/theme-coral/artifacts/11-coral.png)。伞盖肋线、褶边、口腕与细触手可区分，能看见半透明叠色与水彩颗粒。粉、黄点染在伞盖内局部扩散，边缘保持蓝绿色。撤销与重做让笔数从 2 变成 1 再回到 2。珊瑚光晕贴图已做四边渐隐，复查未见原来的矩形截边，根部与提示分离。
- [白天](../apps/theme-coral/artifacts/03-day.png) · [黄昏](../apps/theme-coral/artifacts/04-dusk.png) · [夜晚](../apps/theme-coral/artifacts/05-night.png)。同一件作品在青色水体、暖色斜光与深蓝环境下对比。日间上缘可见焦散，黄昏光柱倾斜，夜间伞缘和触手光点比环境亮，晕染逐渐衰减，周围水体留有浅色反光。没有把整片水体漂白。另见 [WebGPU 实际渲染](../apps/theme-coral/artifacts/15-webgpu.png)，默认 WebGL2 和指定 WebGPU 都跑过，初始拓扑一致。
- [20 株礁盘](../apps/theme-coral/artifacts/06-reef.png) · [第二作者续作](../apps/theme-coral/artifacts/12-collaboration.png)。可见沙地、礁石、近景分枝和远景鱼群，实例共享原画，朝向、尺度、色调和推进相位有变化。导出 613 字符的 20 实例口令，另一浏览器上下文还原后重导出逐字相同，拖动后口令变化。第二作者种入珊瑚，刷新后 21 个实例、两位署名，原配方未改变。
- [分享面板](../apps/theme-coral/artifacts/07-share.png) · [实际下载的分享卡](../apps/theme-coral/artifacts/share-card.png)。卡面有原画、作者和完整二维码。Playwright 上传 PNG 识别、粘贴口令、新上下文链接重载，作品 ID 都是 1n9t6nl，拓扑 0jzfgu6，含 2 笔、320 字符。另验证坏校验码提示。分享卡由 core-share 生成，链接指向本地地址，未验证实体相机或跨设备联网扫码。
- [Remix](../apps/theme-coral/artifacts/08-remix.png) · [杂交](../apps/theme-coral/artifacts/09-hybrid.png) · [图鉴](../apps/theme-coral/artifacts/10-library.png)。可见原作与衍生作品署名。子代双亲 0enuzzo 与 1n9t6nl。只允许同类杂交，调用 core cross，单次 5% 概率从金冕、极光、绯焰表选取新荧光色。图鉴在本地保存，未接服务器。
- [移动视口](../apps/theme-coral/artifacts/13-mobile.png) · [Vaul 抽屉](../apps/theme-coral/artifacts/14-drawer.png)。Chrome 模拟 390 × 844、DPR 2，触摸点染有效，色盘与操作条在画布下方。高级参数展开加载 Tweakpane。录得低通总线输出绝对峰值 0.09005，未做主观听音或手机真机测试。

### 帧率与大小

[帧率 JSON](../apps/theme-coral/artifacts/fps.json)。Rayu-Working，Windows x64，Intel Core Ultra 7 270K Plus，NVIDIA GeForce RTX 4090，Chrome 159.0.8154.60 无头模式，ANGLE D3D11 / WebGL2，1440 × 900 视口，画布 1107 × 826，DPR 1。在开发服务中预热后，以 Pixi ticker 的实际计数采样，20 个同作品不同变体的水母含触手，1651 帧 / 10.004 秒，**平均 165.0 fps**，超过 50 fps 的桌面目标。手机实机帧率未知。

Vite manifest 静态入口及其静态依赖 JS gzip 232,463 字节，全部 JS gzip 425,153 字节，全部 JS、CSS、HTML gzip 432,448 字节。对每个文件单独以 gzip level 9 压缩后相加，验收图片不参与打包。下表使用种子 24816、中文名及署名、六色六笔，JSON 按无缩进 UTF-8 计数。

| 品类 | JSON 字节 | 紧凑字节 | LF1 字符 | 链接字节 | 同作 20 实例的礁盘口令字符 |
|---|---:|---:|---:|---:|---:|
| 水母 | 1330 | 263 | 348 | 379 | 641 |
| 分枝珊瑚 | 1331 | 264 | 349 | 380 | 642 |

### 边界和交接

- 海葵与可编辑海草延期。礁盘为 1 至 24 个实例的异步文本配方，未做实时多人。LF1 清单引用去重的 LF1 子作品，位置、大小、变体种子和昼夜时间可复现。单体分享卡走共享二维码，整个礁盘暂用文本。场景适配及音频总线需求见 [CORE_REQUESTS_theme2](CORE_REQUESTS_theme2.md)。
- 数据保存在当前浏览器的 localStorage，导入礁盘会替换当前礁盘，界面有提示。二维码依赖同源应用可达。动画相位和水流扰动是即时表现，结构、笔迹和署名在配方中保留。
- `git add -- apps/theme-coral docs/STATUS_theme2.md docs/CORE_REQUESTS_theme2.md` 退出 128，无法创建 D:/AI/liveflora-ugc/.git/worktrees/coral/index.lock，Permission denied。未提交，交给调度方在沙箱外完成。HEAD 仍为 764dff4。以下第一条实际标准输出为空，不能用于证明未提交文件的范围。

```text
$ git diff --stat core-v1..HEAD
[无输出，exit=0]
$ git diff --stat core-v1
 apps/theme-coral/index.html   |   2 +-
 apps/theme-coral/src/main.tsx | 281 +++++++++++++++++++++++++++++++++++++++++-
 2 files changed, 280 insertions(+), 3 deletions(-)
[exit=0，只含已跟踪文件]
```

[Git 记录](../apps/theme-coral/artifacts/git.txt) 同时保留 git status -sb -uall 与对新增文件逐个执行 git diff --no-index --stat 的结果，后者退出 1 表示新增差异。检查覆盖 apps/theme-coral/、docs/STATUS_theme2.md、docs/CORE_REQUESTS_theme2.md，未见其他修改。

## Phase 2 接入 · 2026-12-17

- 创作台新增海葵 `anemone`。[拓扑](../apps/theme-coral/src/genes.ts) 从 topology 子流生成内外两圈触手，程序化绘制足盘、柱体、触手、口盘及荧光斑点。Pixi 网格按水流和弹簧状态摆动，复用现有点染、昼夜、变体、Remix、同类杂交、图鉴和单株 LF1。
- 在「共创礁盘」点「添加海草」，可用画布或列表选中、拖动，调整高度、4–16 片叶、弯曲和五色，再用垃圾桶移除。海草以 `seagrass` 作为礁盘专用配方，与生物共享 24 项容量，不进入单体编辑器或杂交列表。海草的颜色与形态存入字典，坐标、尺寸、salt 和顺序存入实例。
- [礁盘](../apps/theme-coral/src/reef.ts) 导出 LS1 reef，支持场景链接与文本。读入时校验时间、品类、参数、变体种子。旧 `reef-1` 清单和 `~` 连接的 LF1 保留只读兼容。音效改用 AudioEngine 的总线低通和连续棕噪声，随昼夜调整。场景不生成多码卡片。
- [全量检查](STATUS_core.md#phase-2-集成与发布) 均退出 0。单测新增海葵 50 个种子、六笔与 LF1 链接往返，同类杂交、海草参数、字典去重、种子 0 与 0xffffffff、非法海草及旧口令。Playwright 实际点染、切换昼夜、收藏、Remix、杂交并种入海葵，添加两丛海草，编辑及拖动后删除、导入、刷新和新上下文重开。三项礁盘重导出口令一致，旧口令粘贴和旧缓存也已验证。
- 本轮 Chrome 真实 Web Audio 输出只有一个目标连接，两层低通读数为 1790 / 1360 Hz，波形绝对峰值约 0.03272，静音后为 0。证据在 `.local/phase2/pages.json` 及 `screenshots/` 下的 `coral-pages.png`、`coral-share.png`、`coral-anemone.png`、`coral-anemone-seagrass.png`。图中海葵和杂交种子来自实际操作，复跑时可能变化。
