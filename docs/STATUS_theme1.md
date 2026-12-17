# 花间集 · theme-flora 阶段 1

## 基线核验

2026-12-17，工作树 D:\AI\liveflora-ugc-wt\flora。已读 AGENTS 和四份阶段 0 文档。git status -sb 初始只输出 ## theme/flora。git rev-parse HEAD 与 git rev-parse 'core-v1^{}' 均为 764dff4da65793a1f4a51b8f7dd8e06d177dd20f（退出 0）。Node v24.12.0，Playwright 启动系统 Chrome 159.0.8154.60 并退出成功。默认 PATH 未解析到 pnpm，直接调用 corepack 因缓存目录 EPERM 失败。将本机 D:\.pnpm-store\v11\links\@\pnpm\10.28.2\*\bin 加入当前进程 PATH 后 pnpm --version 返回 10.28.2（退出 0），未安装依赖。

选择绣球、荷两种，单株复用 LF1。场景的临时适配见 [接口请求](CORE_REQUESTS_theme1.md)。

## 配方与场景数据

pnpm exec vitest run apps/theme-flora --update 退出 0，3/3 通过，写入 [40 个拓扑哈希](../apps/theme-flora/src/__snapshots__/recipe.test.ts.snap)。覆盖双品类、带笔迹的 LF1 与链接、谱系、变体重放、损坏场景。首次生成快照，后续用不带 --update 的命令复核。

## 绘制与插件

首次 pnpm --filter theme-flora typecheck 退出 1（荷花绘制调用少传配方），修正后退出 0。程序化花瓣、叶片、纸纹、局部湿边和风场插件已接入源码。此阶段尚未进行浏览器验收。

## 首轮浏览器检查

pnpm --filter theme-flora typecheck 和 pnpm --filter theme-flora build 均退出 0。pnpm --filter theme-flora dev 在 127.0.0.1:5171 就绪。Playwright 打开了绣球、荷花、夜景、20 株庭院及 390×844 模拟视口。首轮目检发现部分叶柄与茎干脱节、远树悬空、竹枝过于齐整，滑块误继承 57px 宽度。先调整，再记录最终验收截图。

## 首轮闭环及性能

node apps/theme-flora/scripts/accept.mjs 退出 0，开发服务上 19 张图（含下载卡），20 株 1651 帧 / 10.004 秒，165 fps。口令刷新和图片识别 ID 同为 0euyssc。桌面 Chrome 159、RTX 4090。png 卡片回读成功，音频主输出有信号。目检发现叠色偏深，晨暮灯笼有半透明残影，移动抽屉首屏底栏压住最后一项。继续调整。pnpm exec tsx 调用因环境 uv_os_get_passwd ENOMEM 退出 1；改用 Node 24 直接执行 scripts/size.ts，退出 0。git add --dry-run -- apps/theme-flora/src/main.tsx 报 index.lock Permission denied，遵守调度说明不另建库。

## 正式构建复测

2026-12-17，以下命令从工作树根目录执行。沿用已安装版本，无新增依赖，未修改锁文件。先关闭本题材开发服务器，使用脚本在同一端口临时预览 dist。构建报告有依赖内 use client 指令和未压缩分块超过 500 kB 的警告。

| 命令 | 退出码 | 证据 |
|---|---:|---|
| pnpm --filter theme-flora typecheck | 0 | [类型检查](../apps/theme-flora/artifacts/typecheck.txt) |
| pnpm --filter theme-flora build | 0 | [Vite 构建日志](../apps/theme-flora/artifacts/build.txt)，产物 apps/theme-flora/dist/（gitignore） |
| pnpm exec vitest run apps/theme-flora | 0 | [3/3 通过](../apps/theme-flora/artifacts/tests.txt)，40 个拓扑哈希与首轮快照一致 |
| node apps/theme-flora/scripts/accept.mjs | 0 | [Playwright 输出](../apps/theme-flora/artifacts/accept.txt)与[完整 JSON](../apps/theme-flora/artifacts/acceptance.json)，passed 为 true，errors 为空 |
| node apps/theme-flora/scripts/size.ts | 0 | [运行输出](../apps/theme-flora/artifacts/size.txt)与[逐文件体积](../apps/theme-flora/artifacts/size.json) |

### 行为和性能

- 桌面自动操作换一组、拖动点染（4 个采样点）、输入种子 5382、展开 Tweakpane（17 项）、胭脂与石绿点染、撤销重做、拨风、自动与手动昼夜、种入庭院、下载分享卡、错误口令保留原画、正确口令还原、刷新、全新浏览器上下文打开链接、上传原 PNG 识别、Remix、选择另一株荷花杂交、命名并存入作品集。
- 两笔样本 336 字符。原作、重载、独立链接和识图结果均为 1f7d4ss，拓扑 0y48sp2。Remix 为 18h3ccs，拓扑保留。子代《青岚》0ug99kg，署名显示原作、Remix、两亲本和杂交作者听雨。换组、变体和杂交的种子在运行时产生，复跑 ID 可变。
- 另测同株复制、铺满 20 株自然变体、[真实花圃下载文件](../apps/theme-flora/artifacts/garden.json)导出、移除、重新导入、采种和刷新。分享单株时取选中花株。庭院容量 32，整园通过本地 JSON 交换，可打开朋友的花圃采种。无后端或在线同屏协作。
- [实测帧率](../apps/theme-flora/artifacts/fps.json)为 **165.0 fps**。Windows x64 10.0.26300，Intel Core Ultra 7 270K Plus、NVIDIA GeForce RTX 4090、ANGLE D3D11、Chrome 159.0.8154.60、1440 × 900、WebGL2。同配方 20 个独立 variantSeed，稳定显示后用 Pixi ticker 帧计数差 1651 / 10.005 秒。达桌面目标。390 × 844 DPR 2 仅模拟触控，验证了点染、声音解锁、Vaul 抽屉、展开高级参数、种下。未验证手机真机帧率、陀螺仪传感器、WebGPU 或实体相机扫码。
- 滴水、摩擦、风和夜虫由 core-audio 合成，浏览器主输出绝对峰值 0.07989。未做分声部听评。风力采用 core 风场、弹簧和指针或触摸阵风。枝叶同组绕根摆动，花球单独滞后。程序化离屏笔触与像素吸色叠加 core PigmentLayer，沿局部纸纹、墨色和透明轮廓推进湿边，采用近似混色。滤镜直接沿用共享双后端实现。
- 构建按各文件独立 gzip level 9 求和，入口静态 JS 260750 B，全部 JS 425544 B，全部 JS + CSS + HTML 432914 B。UTF-8 无缩进、种子 3721、六色六笔，绣球 JSON 1378 B / 二进制 273 B / LF1 369 字符，荷花 1373 B / 269 B / 371 字符。编辑前校验大小，超限保留已写笔迹。

### 快捷流程与视觉检查

node apps/theme-flora/scripts/quick.mjs 首次因测试同时匹配题字和作品集里的“白露”退出 1。缩小到作品集对话框后退出 0，见 [quick.txt](../apps/theme-flora/artifacts/quick.txt) 和 [quick.json](../apps/theme-flora/artifacts/quick.json)。首次渲染结束后自动操作“换一组 → 点两次 → 种入庭院”共 412 ms，确认一株两笔。该时间只计自动操作，不代表真人学习用时。另测切换原生荷花、键盘调整笔触、署名保存、刷新后作品集保留、指定位置入畦和采种。

已在本机查看关键截图并调整画面。下表按检查点列出全部 20 张 PNG 文件，图片仅用于验收，运行时不读取。

| 画面 | 目检与调整 |
|---|---|
| [编辑器](../apps/theme-flora/artifacts/editor.png) · [原生荷花](../apps/theme-flora/artifacts/lotus-original.png) · [荷花型示例](../apps/theme-flora/artifacts/lotus.png) | 米白宣纸、远山、浅金细线和题款保留空白。绣球有蓝紫叠瓣和细花蕊，荷花为粉色尖瓣和圆叶。叶柄现从主茎曲线上取点，花瓣与叶脉保留笔丝和边缘积色。第三张为本次荷花型杂交子代切到 5311 后的形态，复跑随子代变化。 |
| [湿边](../apps/theme-flora/artifacts/wet-edge.png) · [点染完成](../apps/theme-flora/artifacts/painted.png) | 胭脂从落点扩到相邻小花，湿边不规则，石绿落在侧枝。降低叠色遮盖并保留花蕊高光。190 × 190 区域内 R − G > 38 的像素从 143 到 1438 再到 6596，风力采样时设为 0。 |
| [晨](../apps/theme-flora/artifacts/dawn.png) · [昼](../apps/theme-flora/artifacts/day.png) · [暮](../apps/theme-flora/artifacts/dusk.png) · [夜](../apps/theme-flora/artifacts/night.png) | 晨景增加青白雾带，白昼纸纹明亮，暮色转暖金，晨暮已看不到半透明灯笼。夜间月轮、冷边、暖灯与略微收拢的花冠可辨。 |
| [入畦](../apps/theme-flora/artifacts/planted.png) · [20 株](../apps/theme-flora/artifacts/garden.png) · [庭院夜景](../apps/theme-flora/artifacts/garden-night.png) | 竹节错开，缩小前排花株并错列，两侧花畦可见前后遮挡和大小变化，石径通向月洞门。 |
| [分享面板](../apps/theme-flora/artifacts/share.png) · [实际下载卡](../apps/theme-flora/artifacts/share-card.png) · [刷新还原](../apps/theme-flora/artifacts/restored.png) | 卡面包含独立的画面快照、题名、署名及白边二维码。下载卡回读通过，二维码中是当前回环地址，仅作本机验证。 |
| [Remix](../apps/theme-flora/artifacts/remix.png) · [选亲本](../apps/theme-flora/artifacts/cross.png) · [杂交谱系](../apps/theme-flora/artifacts/hybrid.png) | 两个亲本的缩略图、种子和作者分别标示，子代署名链可在作品集查看。 |
| [模拟手机](../apps/theme-flora/artifacts/mobile.png) · [创作抽屉](../apps/theme-flora/artifacts/mobile-drawer.png) | 调色、换组和种入在首屏可达。调整为独立滚动区后，390 × 844 下四项滑轨、展开入口与底栏均完整。 |

### Git 交接

分支 theme/flora。git add -- apps/theme-flora docs/STATUS_theme1.md docs/CORE_REQUESTS_theme1.md 退出 128，错误如下。

```text
fatal: Unable to create 'D:/AI/liveflora-ugc/.git/worktrees/flora/index.lock': Permission denied
```

未提交、未推送，未另建仓库或 bundle。根据调度说明保留原工作树，提交和提交区间复核留给调度方。**提交区间的验收仍待提交后复核**。

```text
> git diff --stat core-v1..HEAD
```

上条命令退出 0，标准输出为空，HEAD 仍等于 core-v1。对已跟踪工作树执行的结果如下。

```text
> git diff --stat core-v1
 apps/theme-flora/index.html   | 2 +-
 apps/theme-flora/src/main.tsx | 7 +++++--
 2 files changed, 6 insertions(+), 3 deletions(-)
```

新增文件尚未进入索引。[Git 完整清单](../apps/theme-flora/artifacts/git.txt)另含 git status --short --untracked-files=all、范围检查和逐文件补充统计。源代码、测试、快照和验收产物均在 apps/theme-flora/，另有本状态文件和 CORE_REQUESTS_theme1.md。未改其他应用、共享包、根配置或锁文件。

## Phase 2 接入 · 2026-12-17

[花圃](../apps/theme-flora/src/scene.ts) 的缓存、下载文件与场景链接统一使用 LS1 garden。一株作品可有多个实例，`instance` 映射到 `variant`，原貌 null 与种子 0 分开保存。昼夜和夜灯独立于编辑器草稿，暂停循环时记录实际时刻。仍可读取旧 `flora-garden-1` JSON 文件和缓存。打开整园前先校验题材与全部作品，已有摆放时提示替换。

[整站验证](STATUS_core.md#phase-2-集成与发布) 中的类型检查、构建、测试及 Pages 检查均退出 0。Playwright 导出两株共用一个配方的花圃，删除一株后重读下载文件，再通过新上下文链接和导入面板还原。另用旧 JSON 文件和旧缓存验证种子 0、时刻 0.721、灯光 0.33，刷新仍保留。单株二维码、下载卡和复制链接均指向 `/liveflora-ugc/flora/`。本机证据在 `.local/phase2/garden.ls1`、`screenshots/flora-pages.png` 和 `pages.json`。
