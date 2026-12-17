# 阶段 0 · 验收记录

2026-12-17，Rayu-Working，Windows x64，Node 24.12.0，pnpm 10.28.2。共享包、团簇示例和三个空壳通过下列本地检查。保留的接口基线为 core-v1。没有推送，也没有启动阶段 1。

## 命令与结果

[执行摘要](../apps/theme-sandbox/artifacts/checks.txt) 由 `scripts/verify.ps1` 生成。它逐项记录退出码，前一步失败即停止。Turbo 使用强制重跑。详细运行日志留在本机 `.local/logs/`。

| 命令 | 退出码 | 结果 |
|---|---:|---|
| pnpm install | 0 | 13 个工作区项目，锁文件一致 |
| pnpm build | 0 | 4/4 个应用，0 个缓存命中，4.175 秒 |
| pnpm typecheck | 0 | 11/11 个 TypeScript 项目，0 个缓存命中，5.627 秒 |
| pnpm test | 0 | 5 个文件，22 个测试，665 毫秒 |
| pnpm size | 0 | [gzip、配方和二维码边界](../apps/theme-sandbox/artifacts/size.json) |
| pnpm accept | 0 | [Playwright 完整报告](../apps/theme-sandbox/artifacts/acceptance.json)，errors 为空 |

Vite 报告依赖中有客户端指令和大于 500 kB 的未压缩分块。首屏预算按 gzip 计。二维码、图片识别和高级面板按需加载。第一列只计算静态入口及其静态依赖，动态加载的渲染器包含在全量 JS 内。文件分别以 gzip level 9 压缩后相加。

| 应用 | 入口 JS 字节 | 全部 JS 字节 | JS、CSS 与 HTML 合计字节 |
|---|---:|---:|---:|
| sandbox | 300957 | 465733 | 470669 |
| flora | 300962 | 465756 | 470605 |
| coral | 300959 | 465746 | 470591 |
| potion | 300968 | 465749 | 470598 |

## 画面与操作

Playwright 1.66.0，系统 Chrome 159.0.8154.60，NVIDIA GeForce RTX 4090。桌面视口 1440 × 900。以下读数来自单个程序化团簇的 Pixi ticker。截图另行测量像素变化，采样区间不含启动时间。

| 实际后端 | 帧数与时长 | fps | 点染处绿色通道 | 昼 / 夜画布 RGB 均值 | 音频绝对峰值 |
|---|---|---:|---|---|---:|
| WebGL2 | 298 帧，1.805 秒 | 165.1 | 242 → 131 | 219.43 / 69.78 | 0.1604 |
| WebGPU | 298 帧，1.803 秒 | 165.3 | 242 → 131 | 219.45 / 69.77 | 0.1604 |

- [昼景](../apps/theme-sandbox/artifacts/day.png)、[夜景](../apps/theme-sandbox/artifacts/night.png)、[WebGPU 昼景](../apps/theme-sandbox/artifacts/webgpu.png)、[WebGPU 夜景](../apps/theme-sandbox/artifacts/webgpu-night.png)。脚本断言实际后端，WebGL 额外检查 WebGL2 上下文。分别验证风摆画面差异、点染、昼夜滑块、恢复正午、真实手势后的 Web Audio 主输出波形。没有主观听音评价。
- 另用 32 × 32 测试纹理执行五套 GLSL 程序。扩散、洇色、纸纹、加深、调色分别改变 496、1066、734、180、768 个通道。对应 WGSL 全部通过 GPU 管线编译。调试时发现并修正 Pixi 顶点与片元浮点精度冲突。
- [分享面板](../apps/theme-sandbox/artifacts/share.png)、[实际下载的 PNG](../apps/theme-sandbox/artifacts/share-card.png)、[杂交谱系](../apps/theme-sandbox/artifacts/hybrid.png)。完成种子生成、点染、撤销重做、高级面板、种下、复制、换一组、从分享卡上传识别、坏口令提示、粘贴和链接重载。三种还原方式的 ID 均为 1bukz6v。Remix 后为 0yx63o4，杂交双亲为 0yx63o4 与 1bukz6v。子代使用现场随机种子，重复运行时 ID 会变化。
- [移动视口](../apps/theme-sandbox/artifacts/mobile.png)、[Vaul 抽屉](../apps/theme-sandbox/artifacts/mobile-drawer.png)。在 390 × 844、DPR 2 的 Chrome 模拟视口完成触屏点染、解锁声音和展开抽屉。三个占位入口均单独启动，检查各自题材 ID 和连续帧。
- Vitest 在三个题材各跑 100 个种子，核对口令和链接往返、量化后的结构、稳定编码。六笔配方为 1117–1118 字节，口令 299–300 字符，详见 [协议和实测边界](RECIPE_SPEC.md)。

## 环境与交接范围

- 当前会话不能直连 npm。使用本机已有的 pnpm 和缓存。离线修改依赖时 pnpm 曾丢掉平台可选包，已按所装包的清单恢复，部分平台包在锁文件中使用固定版本的 npm tarball 地址，缺少完整的 registry integrity。用本地缓存重建索引，在独立目录和根目录重新完成安装。仓库通过 `.npmrc` 将存储放在 `.local/store`。尚未验证联网冷安装及其他操作系统。
- UI 基础件采用本地维护的 shadcn 风格 Radix 封装，见 [primitives.tsx](../packages/ui-kit/src/primitives.tsx)。示例只代表团簇，三套题材的独立玩法和 20 株中端手机实机性能留给后续验证。二维码用本地地址，验收覆盖导出图片后再识别。没有声称异机直连回环地址或实体相机扫码通过。
- 根目录预建的 `.git` 被会话挂成只读，无法创建 index.lock。相同工作树的独立本地仓库位于 `.local/core-v1.git`。在根目录执行 `git --git-dir=.local/core-v1.git show --stat core-v1` 查看提交。随附的 `core-v1.bundle` 包含 main 和带注释标签。原仓库未写入标签，不能直接用它触发阶段 1。可以使用从 bundle 恢复的标准仓库作为启动脚本的 Root。

## Phase 2 底座升级

2026-12-17，任务 A。Windows x64，Node 24.12.0，pnpm 10.28.2。当前工作树能直接读取本地 `core-v1` 标签，指向 `764dff4`。本次只更新共享包、测试、锁文件及文档，三套题材仍使用原有临时格式和音频接线。未启动开发服务器，未提交或推送。

- **core-recipe** 新增 `lineage.note?:string` 和 `NoteSchema`，上限 120 个 Unicode 码点。缺省时沿用旧布局。测试固定了升级前的二进制、LF1 和作品 ID。
- **core-share** 新增 `SceneV1`、`encodeScene`、`decodeScene`、`sceneLink`、`decodeAny`。LS1 采用 CRC-32、限长解压和完整配方字节去重，保留实例顺序、位置、尺寸、可空种子、实例及场景备注、time 和 lamp。花圃、礁盘、图鉴、温室分别验证了 32、24、200、20 项的上限。直接依赖仓库已有的 Zod 4.6.7，锁文件只补充该包的引用。
- **core-audio** 新增 `setBusLowpass`、只读 `analyser`、持续环境声和哼鸣的 start/set/stop 接口及事件音色 `hum`。事件和循环统一通过总线。默认截止频率为采样率一半。详见 [接口](CORE_API.md) 和 [协议](RECIPE_SPEC.md)。

### 命令与结果

从仓库根目录执行。Turbo 设置 `TURBO_FORCE=true`。详细日志与额外对比脚本保留在本机忽略目录 `.local/phase2/`。

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `pnpm --filter @liveflora/core-share install --offline --frozen-lockfile --ignore-scripts` | 0 | 离线链接已有依赖，锁文件校验通过 |
| `pnpm typecheck` | 0 | 11/11，缓存命中 0，5.515 秒，见 `core-typecheck.log` |
| `pnpm build` | 0 | 4/4，缓存命中 0，4.572 秒，四个应用均生成本地 dist，见 `core-build.log` |
| `pnpm test` | 0 | 10 个文件、52 项通过，1.04 秒，见 `core-test.log`。音频节点连接和参数调度使用 mock |
| `node .local/phase2/compare-lf1.mjs` | 0 | 用本地标签源码和当前实现双向解码，三套题材各 100 份无 note 配方的二进制、LF1、ID 逐项一致，见 `compare-lf1.json` |
| `node .local/phase2/audio-smoke.mjs` | 0 | 无头 Chrome 159.0.8154.60，48 kHz，实际 Web Audio 波形读数见 `audio-smoke.json` |
| `git diff --check`、`git diff --stat`、`git status --short` | 0 | 跟踪文件统计和新增文件清单见 `core-diff.txt`，apps 无源码差异 |

浏览器通过点击解锁。2 kHz 哼鸣重复启动前后峰值均约 0.065，启用 100 Hz 低通后约 0.000162。环境声、bubble 和事件 hum 均测到非零输出。停止环境声及静音后均为 0，销毁后上下文为 closed。该检查未评价主观听感。

开发中曾因将 Zod 字符上限误按 UTF-16 码元计算导致一项测试失败，已依据锁定版本的码点行为修正。音频 mock 测试的一处隐式 any 已补类型。额外的旧版对比脚本最初无法解析虚拟入口，改用本地文件入口后通过。构建仍提示依赖的 `use client` 指令及超过 500 kB 的压缩前分块。任务 A 未执行题材迁移、整站视觉验收、帧率、包体预算、实体扫码或手机真机测试。

## Phase 2 集成与发布

2026-12-17，任务 B。接手时工作区干净，HEAD 已为任务 A 的 `a6cc3d6`，本地 `core-v1` 指向 `764dff4`。沿用已安装的 Node 24.12.0、pnpm 10.28.2 和仓库依赖。未安装新包或修改锁文件，未提交、推送、创建远端或部署。

三套题材均通过 core-share 交换 LS1，旧格式只保留读取路径。花圃独立保存光照，礁盘新增海葵和可编辑海草，图鉴与温室支持描述和顺序。潮光和灵芽的声音使用共享 AudioEngine。单株和场景默认根据 `document.baseURI` 的目录生成链接，显式 origin 的行为见 [CORE_API](CORE_API.md)。

[构建脚本](../tools/pages/build.mjs) 使用 Vite 和相对路径生成 `dist-pages/`，入口、三个题材子目录及 `.nojekyll` 可作为项目站点的静态发布内容。[门户](../tools/pages/index.html) 在浏览器内调用题材绘图代码，没有加载验收图片。目标地址为 [LiveFlora](https://keepline.github.io/liveflora-ugc/)，本次仅验证本地构建。

### 完整重跑

Windows PowerShell，`TURBO_FORCE=true`、`LF_BROWSER=chrome`。命令记录在 `.local/phase2/integration-commands.txt` 和 `integration-extra.txt`，同目录保留各步骤的 `integration-*.log`。

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `pnpm typecheck` | 0 | 11/11 项目，零缓存命中 |
| `pnpm build` | 0 | 4/4 应用，零缓存命中，含 sandbox |
| `pnpm test` | 0 | 10 文件、56 项，包含兼容、校验、拓扑、场景、音频节点模拟 |
| `pnpm build:pages` | 0 | 根入口与三套子应用构建完成 |
| `pnpm check:pages` | 0 | [Playwright 脚本](../tools/pages-check/index.mjs) 与 [交互流程](../tools/pages-check/flows.mjs)，154 次请求，无 404、控制台错误、页面异常或警告，服务已关闭 |
| `node .local/phase2/integration-compare-lf1.mjs` | 0 | 直接读取 core-v1 标签，三题材各 100 份无 note 样本双向解码，字节、LF1 与 ID 逐项一致。结果在 `integration-compare-lf1.json` |

### 浏览器和产物

Chrome 159.0.8154.60 无头模式，1440 × 900。预览挂载于 `/liveflora-ugc/`，严格按文件响应，没有根路径别名或 SPA 回退。三套编辑器在带查询串的页面打开分享，读取剪贴板链接、口令，使用 jsQR 识别面板及下载 PNG 中的二维码，结果均为对应应用目录加 `#r=` 和完整 LF1。分别用新上下文重开并核对。四类场景的 `#s=` 链接也在新上下文还原。扫描 51 份 JS / HTML，回环地址匹配数为 0。

| 页面 | HTML、CSS、JS 合计 gzip 字节 | 单体 WebGL 帧率 | 画布取样颜色数 |
|---|---:|---:|---:|
| 门户 | 109629 | 静态程序化绘制 | 三幅均超过 3500 |
| 花间集 | 436512 | 165.2 fps | 7173 |
| 潮光工坊 | 438501 | 165.5 fps | 7867 |
| 灵芽工坊 | 486365 | 165.1 fps | 15419 |

全量文件分别 gzip level 9 后相加，包含动态分块。帧率为每个编辑器约 1.6 秒的 Pixi ticker 短采样，不能推算多实例或手机性能。实测数据在 `.local/phase2/pages.json`、`fps.json`、`size.json`。已逐张查看 `screenshots/` 中的 8 张截图，包括桌面及 390 × 844 模拟宽度的门户、三个编辑器、分享面板、海葵与双丛海草礁盘。初版海葵底座压到操作提示，调整位置后复查已分离。

Vite 仍有第三方 `use client` 指令和压缩前大分块警告。未验证 GitHub 线上站点、手机真机、实体扫码、主观听感或本轮 WebGPU 表现。Git 差异与新增文件见本机 `.local/phase2/integration-diff.txt`，未跟踪文件单列。
