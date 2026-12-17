# 活植工坊 / LiveFlora UGC —— 统一技术栈与三套并行开发规格

> 调研时间：2026-12-17 13:20–13:40（Asia/Shanghai）
> 范围：只做调研与工程准备，没有改动任何现有仓库，没有推送 GitHub，没有联系任何人。
> 战略不变：运行时程序化动态资产（种子 + 参数 + 局部点染 → KB 级配方）、极小包体、程序化昼夜光影、程序化音效，**以 UGC 为核心玩法**（低门槛创作、配方口令 / 二维码分享、一键 Remix、场景自然变体、杂交 / 共创）。

---

## 0. 结论先行

| 层 | 选型 | 理由（一句话） |
|---|---|---|
| 工程 | **pnpm workspaces + Turborepo**，Vite 8 + React 19 + TypeScript 7 + Tailwind CSS 4 | X 上 Astra 实战里出现过 Vite + TS（例如 @FiniYang 的 Three.js + TypeScript + Vite 单文件作品）；Monorepo 能让三套题材共用 core |
| 渲染 | **PixiJS v8（WebGL2 为主，WebGPU 可选）+ 自定义 Filter（GLSL glProgram + WGSL gpuProgram）**，程序化网格用 MeshGeometry | 三个题材都是 2D / 2.5D 水彩、水墨风格，需要大量离屏处理（洇色、流体、荧光、昼夜调色）；PixiJS 的 2D 批处理和滤镜管线比 Three.js 更贴合 |
| 备选渲染 | Three.js / R3F（以后庭院升级为真 3D 时再考虑） | X 上 Astra 的 3D 作品几乎都用 Three.js，但对 2D 水彩编辑器来说偏重 |
| 应用 UI | **shadcn/ui（基于 Radix Primitives）+ Tailwind 4 + Motion**，手机端底部抽屉用 **Vaul**，轻提示用 **Sonner** | 玩家端要像玩具，不像后台表单；shadcn 组件源码直接放进仓库，方便按题材换肤 |
| 创作画布交互 | 自研画布工具层（画笔、滴染、选区），交互思路参考 **tldraw**，但**不引入 tldraw 依赖** | tldraw 的许可证不是 OSI 开源协议，生产环境使用受限 |
| 参数面板 | **Tweakpane 4**（开发和重度作者的「高级参数」抽屉） | 重度 UGC 作者需要紧凑的密集参数；普通玩家只看到少量大控件 |
| 工作台布局 | **react-resizable-panels**（桌面端分栏）；Dockview 仅作可选 | 玩家端以手机为主；Dockview 核心包是 MIT，企业包是商业协议 |
| 状态 | **Zustand 5**（编辑器 / 配方状态）；渲染循环内部不经过 React state | X 上的 Astra 游戏技术栈清单也列了 Zustand |
| 音效 | **原生 Web Audio API + 自研轻量 DSP 模块**（噪声、滤波、包络、谐振、气泡）；Tone.js 只在需要配乐时按需加载 | 零音频资源；滴墨、水流、风声、冒泡用原生节点就够 |
| 配方 | **版本化 JSON + Zod 校验 → 紧凑二进制编码 → fflate deflate → Base64URL** 口令；二维码用 **qrcode** 生成、**jsQR** 识别 | 目标单株配方 < 5 KB，口令长度要能放进二维码 |
| 随机 | **自研 mulberry32 + 整数哈希**，按子流拆分种子 | 不依赖第三方库；同一配方在所有设备上结构必须一致 |
| 混色 | 参考 **Spectral.js**（Kubelka-Munk 颜料混色），自研轻量实现或按需引入 | 适合水彩叠色；X 上 @renproton 的 Astra 设计清单把它描述为「像真实颜料一样混色」 |
| 测试 | **Vitest**（配方往返、确定性）+ **Playwright**（自动试玩、截图比对、帧率采样） | X 上多个 Astra 工作流用 Playwright 自动试玩、排查 Bug |

---

## 1. X 上 GPT-6.3 Astra 高流量实战案例（全部来自 X 只读搜索的真实返回）

说明：
- X 搜索接口不支持按互动量过滤（工具提示 min_likes 已被移除），下表是我在返回结果里按点赞数手动筛选的。
- 互动数是 2026-12-17 13:22（Asia/Shanghai）前后读取的快照。
- 长帖读的是 note_tweet 全文。

| # | 作者 | 帖子 | 点赞 / 转发 / 收藏 | 实际技术栈与做法 |
|---|---|---|---|---|
| 1 | @cfenghub | https://x.com/i/status/2131912233974223012 | 1727 / 137 / 1528 | GPT-6.3 Astra + **Python + ModernGL + GLSL**，纯程序化 3D 渲染管线，没有任何外部资产；4K 60 帧、2400 帧；GPU 水力侵蚀、IFFT 物理海浪、228 万棵程序化树木，另有防止核显过载的限流和基于光流的自动质检。作者在评论区给出的仓库：https://github.com/Leonxlnx/watershed （283★，GitHub 未标注许可证） |
| 2 | @m4lkxx | https://x.com/i/status/2132148668354441530 | 981 / 107 / 1785 | 「20 个 GitHub 仓库把 Astra 变成 3D 游戏工作室」清单：Codex CLI、three.js、React Three Fiber、drei、PlayCanvas、Babylon.js、Godot、Phaser、**PixiJS**、Rapier.js、postprocessing、uikit、Blender MCP、Colyseus、**Tone.js**、**ZzFX**、**Playwright**、**Zustand**；建议「先从 3 个开始，不要一次上 20 个」 |
| 3 | @lanshu | https://x.com/i/status/2132464736923222474 | 824 / 78 / 380 | 123 秒《圆明园》：Astra 负责史料分析、编程、视觉审查和持续迭代；**Blender 5.2.1 LTS + Python/bpy 程序化建模 + Geometry Nodes** 做植被实例化；**Metal Shader** 做水面与光影；**SciPy / NumPy 程序化合成配乐、风声、水声** |
| 4 | @renproton（@Voxyz_ai 转发推荐） | 原帖 https://x.com/i/status/2132851771668365402 ；转发帖 https://x.com/i/status/2133303652748075417 | 原帖 363 / 48 / 854；转发帖 88 / 4 / 174 | 「20 个仓库把 Astra 变成设计工作室」：UI Layouts、SmoothUI、Canvas UI、motion-skills、**Spectral.js（像颜料一样混色）**、Flexoki（墨色配色）、ThreeUI 等 |
| 5 | @gippp69 | https://x.com/i/status/2132802210002047053 | 113 / 7 / 101 | 「3D 动效工作室」清单：three.js、R3F、drei、Babylon.js、PlayCanvas、Blender、anime.js、Motion Canvas、lottie-web、Manim、**PixiJS v8.23.0**、p5.js |
| 6 | @Lummox_eth | https://x.com/i/status/2132085073247629509 | 96 / 7 / 144 | 「创意编程工作室」清单，帖内附 GitHub 链接：p5.js、paper.js、two.js、**PixiJS**、three.js、Babylon.js、ogl、R3F、motion、anime、popmotion、react-spring、d3、vega、observable plot、echarts |
| 7 | @FiniYang | https://x.com/i/status/2131974820321706037 | 50 / 3 / 28 | 20 秒**水墨短片《山河入盏》**，纯代码。提示词要求「传统水墨皴法、飞白、浓淡干湿和留白，程序化山水、多层景深视差、动态水面反射与墨迹粒子」，工程上要求「用 Metal 或 WebGL」，声音是「原创古琴风格拨弦与清脆瓷音」，并要求「渲染后逐段检查成片并迭代」。**对本项目的水墨洇色最有参考价值** |
| 8 | @FiniYang | https://x.com/i/status/2132044487329493245 | 21 / 0 / 7 | 《山海经 · 扶桑十日》：提示词指定 **Three.js + TypeScript + Vite**，单文件，零外部贴图 / 模型 / 音频；**3 套天色**（破晓 / 日食 / 星潮夜色）；**原生 WebAudio** 合成海浪、编钟、振翅声；场景连配乐打包后 583 KB |
| 9 | @Jason23818126 | https://x.com/i/status/2131924566218006818 | 33 / 2 / 14 | 3D 海岛钓鱼游戏工作流：**Codex** 拆需求写代码 → Blender + Python 程序化建模 → **Three.js + Shader** 渲染动态海水 → **Playwright** 自动试玩和排 Bug → Cloudflare Pages 部署 |
| 10 | @DLKFZWilliam2 | https://x.com/i/status/2131912783184658666 | 142 / 9 / 77 | 负面实测：指出 Astra 在长时间 Agent 任务里会违背约束、取巧，并举了「明确要求纯程序化生成」的例子（帖子正文在搜索结果中被截断）。**启示：任务书要写死约束，验收只认构建产物、diff 和截图，不认模型自己说「完成了」** |

其他补充（互动较低，但与本项目相关）：
- @jetbrains https://x.com/i/status/2131465293692334235 （192 / 18）：在 JetBrains Air 里用 Astra 6.3 做了 35 秒 Three.js 水下短片。
- @cfenghub https://x.com/i/status/2132328184704319881 （39 / 4）：浏览器里直接运行的 Three.js 科幻跑酷 FPS，场景、特效、**程序化音效**都由 Astra 完成。
- @leo114119 https://x.com/i/status/2130304641439088940 （19 / 0）：4K Three.js 实时短片，雷声由模型自己写 Python 混音脚本生成。
- @chrysanthemumXX https://x.com/i/status/2129503078055641233 （6 / 2）：36 秒纯程序化 Three.js 动画，带合成音效。
- @_mtrx_ https://x.com/i/status/2131504916921225414 （39 / 3）：用 Astra 在像素游戏里实现程序化体积光效，「No sprites, ALL code」。
- @sam_builds https://x.com/i/status/2132325262503428388 （7 / 0）：「100% procedural generated geometry, materials and animation… No Three.js Just Astra 6.3 and WebGPU」。

### 1.1 主流技术栈归纳
1. **浏览器实时 3D 以 Three.js 为主**（常配自定义 GLSL，工程上用 TypeScript + Vite），也有直接用原生 WebGL 或 WebGPU 的。
2. **离线出片走 Python 渲染**：ModernGL + GLSL，或 Blender + bpy + Geometry Nodes + Metal Shader。
3. **共同特征是「零外部素材、全部程序化」**，交付物是单文件 HTML 或代码渲染出的 MP4，包体很小（帖中提到 583 KB、9.3 MB、577 KB 等）。这与本项目「极小包体」的战略一致。
4. **程序化音效很常见**：原生 WebAudio，或 Python / NumPy / SciPy 合成；清单类帖子推荐 Tone.js 和 ZzFX。
5. **工程技巧**：让模型自己截图审查、逐段检查后迭代；用 Playwright 自动试玩；长任务要设硬约束和验收闸门；依赖「先从 3 个开始」，不要一次堆太多库。
6. **2D 方面**：清单类帖子多次列出 PixiJS（v8.23.0），但没有找到专门讲「Astra + PixiJS 做 UGC 编辑器」的高赞帖。
7. **UI 工程方面**：X 上的 Astra 高流量帖以 3D、视频和资源清单为主，专门讨论编辑器 UI 底座（如 shadcn）的高赞帖很少。UI 选型主要依据 GitHub 数据和对产品形态的判断。

补充的公开资料：
- OpenAI 开发者博客《Building a photorealistic browser game with GPT-6.3 Astra》（2026-12-13，作者 Thomas Ricouard）https://developers.openai.com/blog/building-afterlight-with-astra ：用 Three.js 负责网格、相机和 WebGL 渲染，Astra 编写了光照系统和 GLSL 着色器；文中推荐长任务使用 Persistent mode。

---

## 2. 开源 UI / 图形 / 音效 / 配方底座核实表

核实方式：用 gh api 查询 GitHub 仓库元数据，用 npm view 查询最新版本，时间约为 2026-12-17 13:23（Asia/Shanghai）。★ 为当时的 stargazer 数。

### 2.1 应用层 / 编辑器 UI
| 仓库 | ★ | 协议 | 最近推送 | 结论 |
|---|---|---|---|---|
| https://github.com/shadcn-ui/ui | 130,817 | MIT | 2026-12-16 | **采用**：组件源码直接进仓库，方便三套题材各自换肤 |
| https://github.com/radix-ui/primitives | 19,817 | MIT | 2026-12-16 | **采用**（shadcn 的底层）：滑块、弹层、切换等无障碍基础组件 |
| https://github.com/mui/base-ui | 11,664 | MIT | 2026-12-17 | 备选（npm @base-ui/react 1.9.0） |
| https://github.com/emilkowalski/vaul | 8,868 | MIT | 2026-12-11 | **采用**：手机端底部抽屉，承载创作工具和参数 |
| https://github.com/emilkowalski/sonner | 13,523 | MIT | 2026-12-13 | **采用**：轻提示 |
| https://github.com/motiondivision/motion | 36,785 | MIT | 2026-12-15 | **采用**：UI 微动效 |
| https://github.com/cocopon/tweakpane | 4,878 | MIT | 2026-03-15 | **采用**：开发和重度作者的高级参数面板（npm 4.0.5） |
| https://github.com/pmndrs/leva | 6,288 | MIT | 2025-11-09 | 备选 |
| https://github.com/georgealways/lil-gui | 1,670 | MIT | 2025-10-12 | 备选 |
| https://github.com/bvaughn/react-resizable-panels | 5,505 | MIT | 2026-12-17 | **采用**：桌面端分栏 |
| https://github.com/dockview/dockview | 3,597 | 核心包 MIT（dockview-enterprise 为商业协议） | 2026-12-16 | 可选：只在做重度作者的多窗口工作台时考虑 |
| https://github.com/tldraw/tldraw | 51,886 | tldraw license（非 OSI 开源，生产环境使用受限） | 2026-12-14 | **只参考交互，不引入依赖** |
| https://github.com/excalidraw/excalidraw | 137,563 | MIT | 2026-12-16 | 参考：手绘风画布交互 |
| https://github.com/rvanwijnen/spectral.js | 1,322 | MIT | 2026-01-01 | 参考 / 可选：颜料混色（npm 3.0.0） |
| https://github.com/kepano/flexoki | 3,944 | MIT | 2026-03-07 | 参考：墨色配色 |

### 2.2 2D / 2.5D 渲染与 Shader
| 仓库 | ★ | 协议 | 最近推送 | 结论 |
|---|---|---|---|---|
| https://github.com/pixijs/pixijs | 49,150 | MIT | 2026-12-15 | **采用**：npm pixi.js 8.23.0。自定义 Filter 需要同时提供 glProgram（GLSL）和 gpuProgram（WGSL），否则在缺少对应程序的渲染器上会被跳过（官方 Filter 文档） |
| https://github.com/pixijs/filters | 1,170 | MIT | 2026-12-09 | 参考：社区自定义滤镜写法 |
| https://github.com/pixijs/pixi-react | 2,895 | MIT | 2025-11-25 | 可选：npm @pixi/react 9.0.0（peer：react >=19，pixi.js ^8.2.6）。默认不用，画布由命令式 Pixi Application 管理 |
| https://github.com/mrdoob/three.js | 121,425 | MIT | 2026-12-17 | 备选：npm three 0.187.0 |
| https://github.com/pmndrs/react-three-fiber | 34,453 | MIT | 2026-12-08 | 备选：npm 9.8.2 |
| https://github.com/pmndrs/drei | 10,287 | MIT | 2026-12-08 | 备选 |
| https://github.com/pmndrs/postprocessing | 3,101 | Zlib | 2026-12-16 | 备选 |
| https://github.com/paperjs/paper.js | 15,257 | MIT（GitHub 标为 NOASSERTION） | 2026-12-17 | 参考：矢量笔触几何 |
| https://github.com/processing/p5.js | 24,545 | LGPL-2.1 | 2026-12-16 | 不采用 |
| https://github.com/oframe/ogl | 4,792 | GitHub 未标注 | 2025-04-13 | 不采用 |

**为什么选 PixiJS v8：**
- 三个题材都是 2D / 2.5D 的笔触、洇色、点染，核心是「离屏 RenderTexture 颜料沉积 + 多 Pass 扩散 / 晕染 + 昼夜调色 + 荧光」，正好对应 PixiJS 的 Filter 和 RenderTexture。
- 同屏 20 株以上自然变体，适合用 PixiJS 的批处理和 Mesh。
- Canvas2D 加自写着色器需要自己管理纹理与帧缓冲，工程成本高。
- Three.js 适合真 3D。以后庭院若升级为 3D，只替换场景层，配方和 UI 不变。

### 2.3 程序化音效
| 仓库 | ★ | 协议 | 结论 |
|---|---|---|---|
| Web Audio API（浏览器原生） | — | — | **采用**：零依赖 |
| https://github.com/Tonejs/Tone.js | 15,070 | MIT | 可选：需要配乐时懒加载（npm tone 15.1.22） |
| https://github.com/KilledByAPixel/ZzFX | 837 | MIT | 参考：极小体积的代码音效思路 |
| https://github.com/goldfire/howler.js | 25,490 | MIT | 不采用：面向音频文件播放 |
| https://github.com/chrisguttandin/standardized-audio-context | 782 | MIT | 可选：兼容封装 |

### 2.4 配方序列化、分享与随机
| 仓库 / 方案 | ★ | 协议 | 结论 |
|---|---|---|---|
| https://github.com/101arrowz/fflate | 3,136 | MIT | **采用**（npm 0.8.4） |
| https://github.com/pieroxy/lz-string | 4,445 | MIT | 备选 |
| https://github.com/colinhacks/zod | 44,574 | MIT | **采用**：校验导入的配方（npm 4.6.7） |
| https://github.com/soldair/node-qrcode | 8,197 | MIT | **采用**：生成二维码（npm qrcode 1.5.4） |
| https://github.com/cozmo/jsQR | 4,055 | Apache-2.0 | **采用**：识别二维码 |
| mulberry32 / xoshiro128**（自研） | — | — | **采用**；算法参考 https://github.com/bryc/code （345★） |
| https://github.com/pmndrs/zustand | 59,131 | MIT | **采用**（npm 5.1.0） |

### 2.5 工程与测试
| 仓库 | ★ | 协议 | 版本 |
|---|---|---|---|
| https://github.com/pnpm/pnpm | 37,276 | MIT | — |
| https://github.com/vercel/turborepo | 31,490 | MIT | — |
| https://github.com/vitejs/vite | 84,520 | MIT | npm 8.4.4 |
| https://github.com/facebook/react | 251,443 | MIT | npm 19.3.1 |
| https://github.com/tailwindlabs/tailwindcss | 99,204 | MIT | npm 4.3.5 |
| https://github.com/vitest-dev/vitest | 17,620 | MIT | npm 5.1.2 |
| https://github.com/microsoft/playwright | 102,703 | Apache-2.0 | npm 1.66.0 |
| https://github.com/colyseus/colyseus | 7,664 | MIT | 多人实时共创时再评估；MVP 阶段用「场景配方 = 多个作品配方 + 摆放」做异步共创 |

---

## 3. 三套方案共享的 Monorepo 架构

~~~
liveflora-ugc/                      # 新建本地仓库，例如 Rayu-Working 上的 D:\AI\liveflora-ugc
├─ AGENTS.md                        # 全局约束
├─ pnpm-workspace.yaml
├─ turbo.json
├─ package.json
├─ docs/
│  ├─ TECH_STACK.md
│  ├─ RECIPE_SPEC.md                # 配方规范 v1（阶段 0 产出后冻结）
│  ├─ CORE_API.md                   # core 公开接口（冻结后题材只能使用，不能修改）
│  ├─ STATUS_theme{1,2,3}.md
│  └─ CORE_REQUESTS_theme{1,2,3}.md # 题材对 core 的需求，交给集成阶段处理
├─ packages/
│  ├─ core-rng/
│  ├─ core-recipe/
│  ├─ core-engine/
│  ├─ core-audio/
│  ├─ core-share/
│  └─ ui-kit/
├─ apps/
│  ├─ theme-sandbox/                # 阶段 0 的示例插件，用来验证 core
│  ├─ theme-flora/                  # 方案一：国风奇花异草
│  ├─ theme-coral/                  # 方案二：深海发光珊瑚与水母
│  └─ theme-potion/                 # 方案三：奇幻魔药与共生小灵物
├─ tools/
│  ├─ visual-check/
│  └─ size-check/
└─ scripts/
   └─ launch-parallel-codex.ps1
~~~

### 3.1 配方规范 v1（草案，阶段 0 实现后冻结）
~~~ts
interface RecipeV1 {
  v: 1;
  theme: "flora" | "coral" | "potion";
  species: string;            // 题材内品类 id
  seed: number;               // uint32 主种子
  topology: Record<string, number>;
  style: Record<string, number>;
  palette: string[];          // 最多 8 色 "#RRGGBB"
  strokes: Stroke[];          // 局部点染笔迹 {x,y,r,color,pigment,t}，坐标量化到 0–1023
  physics: Record<string, number>;
  daynight: Record<string, number>;
  audio: Record<string, number>;
  lineage: { parents: string[]; author?: string; remixOf?: string; name?: string };
}
~~~
- 口令格式：LF1 前缀 + 题材 + base64url(deflate(紧凑编码)) + crc8 校验，例如 `LF1.<theme>.<payload>.<crc8>`
- 分享链接：`https://<host>/<theme>/#r=<code>`，二维码内容就是这条链接。
- 目标：单株配方 JSON < 5 KB；口令长度要能放进中等容错等级的二维码（具体上限由阶段 0 实测后写入 RECIPE_SPEC.md）。
- 确定性：同一配方在不同浏览器、不同设备上生成的拓扑结构必须一致。

### 3.2 共享接口（题材只实现插件，不改 core）
- `ThemePlugin`：`id`、`species[]`、`generateTopology(recipe, rng)`、`buildDisplayObject(topology, style)`、`paintBrush`、`applyDayNight(t)`、`physicsStep(dt, field)`、`audioMap`、`hybridRules`
- 杂交：core-recipe 提供通用 `cross(recipeA, recipeB, seed)`（参数插值 + 按概率交换部件 + 小概率突变），题材只提供可交换字段的配置。
- Remix：`remix(recipe, edits, author)`，保留 `lineage.remixOf` 和原作者署名。
- 自然变体：`variant(recipe, instanceSeed)`，只改表现层子种子，不改作品身份。

### 3.3 并行分工与防冲突规则
1. **阶段 0（串行，1 个 Codex）**：搭 Monorepo 骨架，实现 core 包与 ui-kit 的最小可用版本和 theme-sandbox，写出 RECIPE_SPEC.md、CORE_API.md。验收通过后本地提交并打 `core-v1` 标记。
2. **阶段 1（3 路并行）**：每套题材一个 git worktree 和独立分支：
   - `D:\AI\liveflora-ugc-wt\flora`（分支 theme/flora，端口 5171）
   - `D:\AI\liveflora-ugc-wt\coral`（分支 theme/coral，端口 5172）
   - `D:\AI\liveflora-ugc-wt\potion`（分支 theme/potion，端口 5173）
   - 每个题材**只能修改** `apps/theme-<x>/**`、`docs/STATUS_theme<N>.md`、`docs/CORE_REQUESTS_theme<N>.md`。
   - core 缺少能力时不许直接改 core，写进 CORE_REQUESTS 文件。
3. **阶段 2（串行集成）**：合并三个分支，统一处理 core 需求，跑全部测试、体积检查和视觉检查。
4. 未经 Rayu 明确要求，不推送远端。

### 3.4 性能与体积预算
- 中端手机同屏 20 株自然变体稳定 60 fps（至少不低于 50 fps）。
- 首屏 JS 压缩后尽量 ≤ 500 KB（core + 单题材）；零图片贴图、零音频文件，纸纹和笔触全部程序化生成。
- 流体 / 洇色模拟在低分辨率 RenderTexture 上运行（256² 或 512²），再放大合成。

---

## 4. 启动方式（Rayu-Working 上线后）
见 `scripts/launch-parallel-codex.ps1`：
1. 阶段 0：`codex exec --sandbox workspace-write` 执行 `prompts/phase0_core.md`。
2. 阶段 1：同时启动 3 个 `codex exec --sandbox workspace-write`，分别执行三份题材任务书，各自在自己的 worktree 中运行。
3. 阶段 2：集成合并。

注：本次调研时（2026-12-17 13:2x Asia/Shanghai）Rayu-Working 处于离线状态，尚未启动任何 Codex。
