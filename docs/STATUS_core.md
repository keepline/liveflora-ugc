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
