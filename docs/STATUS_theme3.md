# 方案三 · 灵芽工坊

## 2026-12-17 · 基线

- 已读 AGENTS.md、TECH_STACK、RECIPE_SPEC、CORE_API、STATUS_core。PowerShell 在独立工作树执行 `git status -sb`，退出 0，初始仅 `## theme/potion`。首次多 ref 共用 `--short` 报错，改用 `git rev-parse 'core-v1^{}' HEAD` 退出 0，两项都是 764dff4da65793a1f4a51b8f7dd8e06d177dd20f。
- Node 24.12.0。初查 `pnpm --version` 找不到命令，`corepack pnpm --version` 退出 1，用户缓存目录 EPERM。已装 node_modules 声明 pnpm 10.28.2。通过仓库 tools/visual-check/common.mjs 的 launch() 启动系统 Chrome 159.0.8154.60，退出 0。

## M1 · 生成与协议

- 在本机 D:\.pnpm-store\v11\links\@\pnpm\10.28.2 下找到已有 bin 并按进程添加至 PATH。`pnpm --version` 返回 10.28.2，`pnpm --filter theme-potion typecheck` 退出 0。辅助探查用 tsx 读取系统用户时 ENOMEM，改用 Node 24 直接读 TS 成功。
- [Vitest 实录](../apps/theme-potion/artifacts/vitest.txt) · `pnpm exec vitest run apps/theme-potion/src --reporter=verbose` 退出 0，4 项通过。20 个固定哈希与带笔迹的 LF1 往返，100 个伪随机种子及其 100 个子代检查眼睛、头身宽高比、附肢、曲线接点和配色。另 1000 个杂交种子有 50 次异变。检查图鉴批量校验、署名和错误题材。
- 采用 topology 流选择两枚 8 位基因，按基因各自派生 topology 部件。cross 整组独立交换，色板整套取自一方，关闭逐键突变，按子代 mutation 子流执行一次 5% 抽签。

## M2 · 渲染、创作和本地库

- `pnpm --filter theme-potion typecheck`、`pnpm --filter theme-potion build` 退出 0。Vite 首版有第三方 use client 和分块大小警告。未安装新依赖。使用 ui-kit 的 Workspace、CreationBar、AdvancedPane、Radix 和分享卡。
- Playwright 预览构建，已人工看过 1440 × 900 与 390 × 844 首轮截图。日景能看到半透明薄荷色灵物、桃色花托、纸纹和叶脉。夜景睁眼悬浮，侧花亮起。首轮温室标题压到第一株，窄屏画布有 CSS 拉伸风险，正午因 8 位量化显示 12:05，下一轮修正。
- `git add -n -- apps/theme-potion docs/CORE_REQUESTS_theme3.md docs/STATUS_theme3.md` 无法创建上游工作树的 index.lock（Permission denied），不另建仓库、不打包，保留工作区交接。

## M3 · 浏览器全流程首轮

- `node apps/theme-potion/size.mjs` 退出 0，六笔样本 1214 字节，口令 324 字符。Playwright 首次执行退出 1，日景环境声的 4.2 秒调度阻止夜间立即哼鸣。改为入夜时触发，再执行 `node apps/theme-potion/accept.mjs` 退出 0，两个输出支路都检测到了波形。
- 首轮完成 20 株夜景的 10 秒采样，1650 帧 / 10 秒，165 fps。真实下载的分享卡通过 jsQR，独立上下文的口令、重载及路径链接还原一致。桌面、移动视口温室已避开标题，移动版移除 CSS 拉伸。首轮还看到绒毛偏尖、落在前瓣处的琥珀星纹被遮，下一轮处理笔触和前后层。

## M4 · 最终验收与复现

在工作树根目录使用 Node 24.12.0、pnpm 10.28.2。启动命令为 `pnpm --filter theme-potion dev`，入口 http://127.0.0.1:5173/ 。验收脚本会自行占用 5173 预览 dist 并在退出时关闭服务，运行前先腾出该端口。

| 命令 | 退出码 | 实际产物 |
|---|---:|---|
| `pnpm --filter theme-potion typecheck` | 0 | [TypeScript 记录](../apps/theme-potion/artifacts/typecheck.txt) |
| `pnpm --filter theme-potion build` | 0 | [完整日志](../apps/theme-potion/artifacts/build.txt) · apps/theme-potion/dist/index.html、assets 和 .vite/manifest.json，dist 由仓库忽略。第三方依赖 use client、未压缩大分块警告仍在 |
| `pnpm exec vitest run apps/theme-potion/src --reporter=verbose` | 0 | [题材 4/4](../apps/theme-potion/artifacts/vitest.txt) · 已增加温室时刻、重复条目和非法范围检查 |
| `pnpm exec vitest run` | 0 | [工作区 6 文件 26/26](../apps/theme-potion/artifacts/workspace-tests.txt) |
| `node apps/theme-potion/size.mjs` | 0 | [体积与样本](../apps/theme-potion/artifacts/size.json) · [命令输出](../apps/theme-potion/artifacts/size.txt) |
| `node apps/theme-potion/accept.mjs` | 0 | [完整 Playwright 报告](../apps/theme-potion/artifacts/acceptance.json) · [命令输出](../apps/theme-potion/artifacts/playwright.txt) · passed 为 true，errors 为空 |
| Node 调 Vite createServer 并由 Playwright 访问开发入口 | 0 | [1280 × 720 开发模式检查](../apps/theme-potion/artifacts/dev.json)，WebGL 画面已连续渲染，工具区完整显示 |

### 性能与体积

- Rayu-Working，Windows 10.0.26300 x64，Intel Core Ultra 7 270K Plus，NVIDIA GeForce RTX 4090，ANGLE D3D11，Chrome 159.0.8154.60，Playwright 无头模式。用共享 measure 读取 Pixi ticker 的帧计数差，测量窗口不截图。默认 WebGL2，另启 `?gpu=1` 已确认实际为 WebGPU，后者仅测加载与夜景。
- [桌面 1440 × 900](../apps/theme-potion/artifacts/fps.json) · 多物种夜景，20 个实例，20 个不同的 variantSeed，1651 帧 / 10.005 秒，平均 **165.0 fps**，高于 50 fps 目标。
- [移动模拟 390 × 844、DPR 2](../apps/theme-potion/artifacts/mobile-fps.json) · 导入温室后 20 株，1651 帧 / 10.003 秒，平均 **165.1 fps**。使用同一台电脑和显卡，未测手机真机。
- gzip level 9 按文件压缩后相加。静态入口及静态依赖 JS 287349 B，所有 JS 476283 B，JS + CSS + HTML **483199 B**，不含验收截图与 manifest。六笔、八色、中文名，seed 241923。规范 JSON **1214 B**，紧凑字节 231 B，LF1 **324 字符**，本机分享链接 356 B。

### 浏览器实测和看图复核

1. [编辑器](../apps/theme-potion/artifacts/editor.png) · [换一组后的正午](../apps/theme-potion/artifacts/day.png) · [夜景](../apps/theme-potion/artifacts/night.png) · [WebGPU 夜景](../apps/theme-potion/artifacts/gpu-night.png)。检查了薄荷色花苞和雾蓝蘑菇两个造型，圆润轮廓、双眼、腮红和头顶嫩芽清楚。阳光、树影、叶脉和纸纹分层，夜景能辨认睁眼、漂浮、花苞暖光，面部没有被光晕淹没。日夜滑块和自动播放、暂停均可操作。
2. [玻璃](../apps/theme-potion/artifacts/glass.png) · [绒毛](../apps/theme-potion/artifacts/fluff.png) · [点染后](../apps/theme-potion/artifacts/painted.png)。果冻半透明高光、玻璃透出背后花瓣且有弧形反光，绒毛缩短并增密，边缘更柔和。按前瓣实际透明度选择层，确认额头新芽跟随灵物、琥珀星纹落在左前花瓣，两者可见。撤销与重做恢复 1 / 2 笔，拓扑哈希不变。另修正了玻璃量化后 Remix 参数可能超过 1 的问题，已加浏览器回归。
3. [白天 20 株](../apps/theme-potion/artifacts/scene.png) · [多物种夜景](../apps/theme-potion/artifacts/garden-night.png) · [移动温室](../apps/theme-potion/artifacts/mobile-scene.png)。按景深分行缩放，变体有镜像、姿态、色调与相位差异。标题、时钟和导出按钮避开首尾排。点击种入时一并加入图鉴，空位循环展示自然变体。支持在「管理与导出」中移出物种。
4. [分享面板](../apps/theme-potion/artifacts/share.png) · [实际下载的二维码分享卡](../apps/theme-potion/artifacts/share-card.png) · [子代署名](../apps/theme-potion/artifacts/hybrid.png) · [世界图鉴](../apps/theme-potion/artifacts/album.png)。卡片含完整画面、名称、署名和二维码。坏码保留当前作品，上传卡片经 jsQR 识别成功，新浏览器上下文粘贴 LF1 后重载及单独打开 /potion/#r= 链接均还原原作 04javfl，拓扑 1g5q7b6。Remix 1t12pnm，杂交子代 13b9uia，父母为 1t12pnm 与 04javfl。每次随机重跑 ID 会改变。
5. [触屏模拟](../apps/theme-potion/artifacts/mobile.png) · [Vaul 参数抽屉](../apps/theme-potion/artifacts/drawer.png)。点染、展开面板、图鉴与温室口令跨上下文导入通过。真实点击解锁后，主输出与夜间颤音支路检测到绝对峰值 0.07534 和 0.00222。只验证输出波形，没有主观听音与实体相机扫码结论。

### 实现边界

- 所有图形由代码绘制，Canvas 2D 生成运行时笔触纹理，由 PixiJS 8 分层合成、批量复用与驱动形变。未新增自定义 Filter。玻璃以透色、内缘亮线和弧形色带表现折射感。扩散通过程序化多层色晕随时间扩展实现。弹性采用重力、碰撞和 core Spring 挤压回弹。动画不写入 React 状态。
- 本地存储最多 200 个图鉴条目，温室最多 20 个源物种，按列表顺序和固定槽位生成自然变体。集合是带版本的 JSON 文本，逐条由 core-share 生成和验证 LF1，附描述，温室另存时刻。单株口令不含描述。批量导入前校验整组，导入温室替换摆放并合并本地图鉴。见 [core 请求](CORE_REQUESTS_theme3.md)。
- 无后端，无外部素材。卡片中的本机回环地址不能在其他设备直接访问，异机可传口令。未发布、未推送、未新建仓库或 bundle。

## Git 状态与调度交接

分支 `theme/potion`。执行 `git add -- apps/theme-potion docs/CORE_REQUESTS_theme3.md docs/STATUS_theme3.md` 退出 128，错误如下。

```text
fatal: Unable to create 'D:/AI/liveflora-ugc/.git/worktrees/potion/index.lock': Permission denied
```

因此未暂存、未提交。由调度方在沙箱外提交后重跑提交范围检查。以下为实际命令及输出，第一条无输出，退出 0，HEAD 仍为 core-v1，不能据此认定提交范围已验收。

```text
> git diff --stat core-v1..HEAD
> git diff --stat
 apps/theme-potion/src/main.tsx | 7 +++++--
 1 file changed, 5 insertions(+), 2 deletions(-)
```

`git diff --check` 退出 0。普通 diff 不显示新文件，另存 [完整工作区状态与逐文件统计](../apps/theme-potion/artifacts/git.txt)，包括 `git status --short --untracked-files=all` 和针对未跟踪文件的 `git diff --no-index --stat`。只允许 apps/theme-potion/ 和上面两份题材文档。

## Phase 2 接入 · 2026-12-17

[集合](../apps/theme-potion/src/species.ts) 改用 LS1 library / greenhouse，实例按原顺序保存每条描述，温室保留时刻。旧「灵芽1」集合与原有本地记录继续可读。图鉴录入时把非空描述写入 `lineage.note`，随单株口令、二维码和分享卡传递。修改描述会改变作品 ID，旧记录仅在主动编辑时写入新字段。导入集合时先整包校验，同 ID 的本地图鉴保留已有记录。

夜间每次哼鸣调用共享 AudioEngine 的事件音色 hum，和日间风声、点染共用一条总线。实测 Chrome 输出只有一个目标连接，观察到 5.3 Hz 调制和 416 Hz 载波，波形绝对峰值约 0.01622，静音后为 0。

[全量检查](STATUS_core.md#phase-2-集成与发布) 均退出 0。Playwright 验证了两项集合、空描述与含表情的描述、午夜时刻、图鉴和温室的独立链接重开，以及旧 JSON 导入与刷新。可从 `.local/phase2/pages.json` 和 `screenshots/potion-pages.png` 复查，未做主观听音。
