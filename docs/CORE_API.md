# LiveFlora 共享接口 · core-v1 与 Phase 2 扩展

所有包都从包名导入，工作区内直接消费 TypeScript 源码。每个主题只实现自身插件和编辑体验。配方与场景格式见 [RECIPE_SPEC.md](RECIPE_SPEC.md)。既有单株接线可读 [示例入口](../apps/theme-sandbox/src/example.tsx)、[插件生命周期](../apps/theme-sandbox/src/plugin.ts) 和 [图形生成](../apps/theme-sandbox/src/art.ts)。

## @liveflora/core-rng

| 导出 | 合约 |
|---|---|
| `STREAMS`、`Stream` | topology、style、variant、audio、mutation 五个保留标签，允许自定义细分标签 |
| `hash32(x)`、`deriveSeed(seed,label)` | 无符号 32 位整数混合与有标签的子种子派生 |
| `hashToString(number \| string)` | 7 位小写 base36 短标识 |
| `mulberry32(seed)` | 返回无参函数，输出 [0,1) |
| `createRng(seed)`、`Rng` | float()、range(min,max) 为左闭右开。int(min,max) 含两端。pick(items) 拒绝空数组。gaussian(mean=0,sigma=1)、hashToString(value)、fork(label) |

```ts
import {createRng} from '@liveflora/core-rng'
const root = createRng(241905)
const topology = root.fork('topology')
const count = topology.int(5, 9)
const tint = root.fork('style').pick(['#E86847', '#8EAA6F'])
```

fork 总是从初始种子派生。在循环外保留流对象。拓扑只读规范配方和 topology 流，避免把帧率、时间、设备像素或 GPU 噪声作为分枝输入。需要严格跨端一致的部件选择时用整数判断，避免依赖不同平台的三角函数舍入。

## @liveflora/core-recipe

- 类型有 `RecipeV1`、`Theme`、`Group`、`Stroke`、`Lineage`、`HybridRules`、`RecipeEdits`。常量有 `THEMES`、`GROUPS`、`MAX_STROKES`、`MAX_JSON`、`MAX_BINARY`。
- `RecipeV1.lineage.note?:string` 为作品短描述。`NoteSchema` 接受 1–120 个合法 Unicode 码点，禁止控制字符。没有描述时省略字段，旧二进制、LF1 及作品 ID 保持不变。
- `RecipeSchema` 和 `StrokeSchema` 提供 Zod 的 parse、safeParse。`migrate(unknown):RecipeV1` 是版本入口。`quantize(n,max=255)` 处理单值。`canonical(recipe)` 校验、排序、量化并检查 JSON 大小，生成新对象。
- `packRecipe(recipe):Uint8Array`、`unpackRecipe(bytes):RecipeV1` 处理紧凑布局。异常输入会抛出错误。面向用户的导入使用 core-share。
- `recipeId(recipe):string` 计算作品 ID。`attribution(lineage):string` 生成可读的署名链。
- `cross(a,b,seed,rules?)`、`remix(recipe,edits,author)` 返回规范化的新配方。`variant(recipe,instanceSeed)` 返回 `{recipe,id,variantSeed}`。输入保持不变。

```ts
import {canonical, cross, remix, variant} from '@liveflora/core-recipe'
import type {RecipeV1, HybridRules} from '@liveflora/core-recipe'
const r: RecipeV1 = canonical({
  v: 1, theme: 'flora', species: 'cluster', seed: 241905,
  topology: {density: .7}, style: {size: .6}, palette: ['#CA5533', '#679176'],
  strokes: [], physics: {wind: .4}, daynight: {time: .5}, audio: {pitch: .6},
  lineage: {parents: [], name: '花簇', author: '小禾'}
})
const other = remix(r, {name: '春风', style: {...r.style, size: .9}}, '阿青')
const rules: HybridRules = {
  swap: {style: ['size']}, swapChance: .5, mutationChance: .035, mutationScale: .12, palette: 'mix'
}
const child = cross(r, other, 22, rules)
const instance = variant(child, 4)
```

## @liveflora/core-share

| 导出 | 合约 |
|---|---|
| `encodeRecipe(r)`、`decodeRecipe(text)`、`DecodeResult` | 编码得到 LF1 字符串，失败抛错。解码接受口令、完整链接或 hash，返回带 ok 判别字段的结果 |
| `encodeScene(scene:SceneV1):string`、`decodeScene(input:string):DecodeSceneResult` | 编码得到 LS1，失败抛中文错误。解码接受口令、链接或 hash，返回 `{ok:true,scene}` 或 `{ok:false,error}` |
| `sceneLink(scene:SceneV1,origin?:string):string` | 生成带 `#s=` 的链接。省略 origin 时保留当前页面目录。大集合可能超出扫码和链接容量 |
| `decodeAny(input:string):DecodeAnyResult` | 成功时用 `type` 区分 `{ok:true,type:'recipe',recipe}` 和 `{ok:true,type:'scene',scene}`，失败返回 `{ok:false,error}` |
| `SceneV1`、`SceneKind`、`SceneInstance`、`SCENE_LIMITS`、`MAX_SCENE_CODE`、`MAX_SCENE_BYTES` | 各用途的题材、最小和最大数量，口令字符上限和解压字节上限。见 [LS1 规范](RECIPE_SPEC.md#ls1-场景与集合) |
| `crc8(bytes)`、`MAX_CODE`、`MAX_QR_BYTES` | 校验函数、口令字符上限、链接字节上限 |
| `shareLink(r,origin?)`、`readHash(hash?)`、`writeHash(r)` | 构造当前目录的分享 URL，取出 r 参数或 null，用 replaceState 更新当前 hash |
| `qrCanvas(link,size=480)` | 异步生成 HTMLCanvasElement，单位为像素 |
| `scanImage(blob)` | 异步返回 DecodeResult。输入最多 16 MiB，解码后按长边 2400 像素等比取样 |
| `pngBlob(canvas)`、`shareCard(frame,r,link?)` | 异步返回 PNG Blob。frame 使用本帧快照，分享卡按署名链长度扩展高度 |

```ts
import {decodeRecipe, encodeRecipe, shareCard, shareLink, writeHash} from '@liveflora/core-share'
const code = encodeRecipe(r)
const result = decodeRecipe(code)
if (result.ok) writeHash(result.recipe)
else console.warn(result.error)
const png = await shareCard(engine.snapshot(), r, shareLink(r))
```

在浏览器中，省略 origin 的 `shareLink` 和 `sceneLink` 用 `new URL('./', document.baseURI)` 解析应用目录，去掉查询串、文件名和旧 hash。例如在 `/liveflora-ugc/coral/index.html?preview=1` 生成的单株链接保留 `/liveflora-ugc/coral/#r=`。显式提供 origin 时，仍按原合约定位到该源下的 `/<theme>/`。在 Node 环境中请显式传入 origin。

二维码与识别库按需加载。使用同一个作品快照构图和生成链接。错误口令、无效图片与不支持的品类应保留原画面并给出可读提示。

场景的 `recipes` 是配方字典，`instances` 的数组顺序就是摆放顺序。每项使用从 0 开始的 `recipe` 索引、[0,1] 内的 x、y、size，允许 `variant?:number|null` 和 `note?:string`。种子为 uint32，0 与 null 分别保留。字典按规范字节去重并自动重映射引用。支持 flora 的 garden、coral 的 reef 和 potion 的 library、greenhouse。图鉴或温室没有位置时可用 `{x:0,y:0,size:1}`，实例 note 可为空串。场景可另带 `note`、`time`、`lamp`。应用在整包解码和自身品类校验通过后再更新状态。

```ts
import {decodeAny, sceneLink, type SceneV1} from '@liveflora/core-share'
const garden: SceneV1 = {
  v: 1, kind: 'garden', theme: 'flora', time: .75, lamp: .4, note: '月下花圃',
  recipes: [r], instances: [
    {recipe: 0, x: .3, y: .7, size: 1, variant: null},
    {recipe: 0, x: .6, y: .5, size: .8, variant: 0, note: '第二株'},
  ],
}
const restored = decodeAny(sceneLink(garden))
if (restored.ok && restored.type === 'scene') {
  const {recipes, instances} = restored.scene
  const second = recipes[instances[1].recipe]
}
```

## @liveflora/core-engine

| 导出 | 合约 |
|---|---|
| `createEngine(canvas,options?)`、`EngineOptions`、`Engine` | 异步初始化。选项为 backend、quality、resizeTo、onResize。返回 app、实际 backend、quality、fps、resize()、snapshot() 和 destroy() |
| `ThemePlugin<T>`、`PluginRegistry` | T 是主题自己的拓扑类型。register(plugin) 返回注销函数，重复 ID 拒绝。get(theme) 返回已注册插件。请在注销时销毁实例 |
| `PigmentLayer(renderer,quality?)` | 构造后将 sprite 加入场景，设好宽高再 deposit(stroke,palette)。texture 为原始沉积层，clear() 清空，destroy() 释放。长宽比改变后按配方重放笔迹 |
| `PASSES`、`Pass`、`createFilter(pass)` | diffusion、bleed、paper、edge、grade。每个 Filter 同时包含 GlProgram 和 GpuProgram，grade 用 setLighting(lighting) 更新 |
| `filterVertex`、`filterGLSL(pass)`、`filterWGSL(pass)` | Pixi 滤镜顶点源码、GLSL 片元源码、含 mainVertex 和 mainFragment 的 WGSL |
| `valueNoise(x,y,seed?)`、`fbm(x,y,seed?,octaves?)`、`curlNoise(x,y,seed?)`、`worley(x,y,seed?)` | CPU 噪声。curlNoise 返回 Vec2，其余返回数值。seed 默认为 0，fbm 默认五层 |
| `noiseGLSL`、`noiseWGSL` | 代码片段提供 lfHash、lfValue、lfFbm、lfCurl、lfWorley，参数为二维向量。GPU 哈希只做纹理细节 |
| `DayNightClock(t=.5)`、`Lighting` | time 限于 0–1，0 与 1 为午夜，0.5 正午。advance(days) 循环并返回采样。sample() 提供 t、sun、temperature（K）、ambient（RGB）、shadowLength、glow |
| `FlowField(options?)`、`Vec2` | direction 弧度、strength、gust、turbulence、seed。step(dt) 每帧一次。disturb(x,y,power?) 施加扰动，sample(x,y) 在归一化位置采样 |
| `Spring(value?,stiffness?,damping?)`、`VerletPoint(position,pinned?)` | spring.step(target,dt) 返回标量。point.step(force,dt,drag?) 更新位置，constrain(other,length) 做距离约束。dt 为秒，Verlet 建议固定步长 |
| `QUALITY`、`Quality`、`FpsMeter` | low、medium、high 对应 DPR 上限 1、1.5、2，沉积尺寸 256、512、512，扩散次数 1、1、2。tick(dt) 每半秒刷新 fps |

```ts
import {createEngine, FlowField, PluginRegistry} from '@liveflora/core-engine'
import type {ThemePlugin} from '@liveflora/core-engine'
import {createRng} from '@liveflora/core-rng'
import type {RecipeV1} from '@liveflora/core-recipe'

async function mount<T>(canvas: HTMLCanvasElement, plugin: ThemePlugin<T>, r: RecipeV1) {
  const engine = await createEngine(canvas, {backend: 'webgl', quality: 'medium'})
  const registry = new PluginRegistry()
  const unregister = registry.register(plugin)
  const topo = plugin.generateTopology(r, createRng(r.seed).fork('topology'))
  engine.app.stage.addChild(plugin.buildDisplayObject(topo, r.style))
  for (const s of r.strokes) plugin.paintBrush(s)
  plugin.applyDayNight(r.daynight.time ?? .5)
  const field = new FlowField({seed: r.seed, strength: r.physics.wind})
  engine.app.ticker.add(t => {
    const dt = Math.min(.05, t.deltaMS / 1000)
    field.step(dt)
    plugin.physicsStep(dt, field)
  })
  return () => { unregister(); plugin.destroy?.(); engine.destroy() }
}
```

插件还必须声明 id、species、audioMap 和 hybridRules。需要先拿到 renderer 的插件应像 sandbox 那样在 createEngine 后用工厂构造。默认优先 WebGL2，显式请求 webgpu 时检查实际 backend。应用自动监听父容器尺寸、窗口 DPR 和页面可见性。不要在 React state 中逐帧传递变形或帧率。

多实例优先共享纹理和几何，只改变位置、旋转、颜色或实例属性。按材质连续排列 Sprite，整组共用调色滤镜。低分辨率颜料只在编辑后烘焙。大量实例不要为每株重复创建全屏滤镜链。销毁共享纹理前确认所有使用者均已释放。

## @liveflora/core-audio

- `AudioEngine` 初始 state 为 locked。configure(recipe,map?) 设置音色和子流。unlock(event) 只接受可信激活事件，异步返回布尔值。setVolume(0..1)、setMuted(boolean)、emit(event,intensity?)、ambient(glow)、destroy() 控制播放和释放。
- `AudioParams`、`AudioEventMap`、`SoundRecipe`、`Voice`、`NoiseColor`、`Envelope` 是公开类型。`defaultAudioMap` 覆盖 drip、brush、wind、bubble、bloom、night、hum。自定义映射可为声音配方或读取参数和强度的函数。`{voice:'hum',pitch:380,vibratoRate:5.3,vibratoDepth:6,duration:1.5}` 会播放一次带颤音的哼鸣。
- `noiseSamples(kind,length,seed)` 返回白、粉或棕噪声 Float32Array。`sweep(ctx,type,from,to,duration,q?)` 建立扫频滤波器。`adsr(param,time,peak,envelope)` 返回包络终点，包络含 attack、decay、sustain、hold、release。频率用 Hz，时间用秒。
- `modal(ctx,out,pitch,gain,duration?)` 合成五个衰减谐振模态。`playVoice(ctx,out,sound,seed)` 合成 bubble、drip、wind、brush、modal、night 或 hum。`ambientParams(glow,params?)` 返回 gain、cutoff、modulation，供宿主更新环境底噪。

### AudioEngine 总线与持续声部

事件和持续声都经 master → 低通 → analyser → destination。以下方法均返回 void。配置按字段合并，可在 unlock 前后设置。解锁前的 start 只登记播放意图，stop 可取消。重复 start 更新同一声部，set 单独调用不会启动播放。stop 平滑淡出，`await audio.destroy()` 关闭上下文并释放节点。

| 接口 | 选项及默认值 |
|---|---|
| `setBusLowpass(options:BusLowpassOptions)` | `{frequency?:number,q?:number,enabled?:boolean}`。frequency 默认为采样率一半，限制在 20 Hz 至该上限。q 默认 0.707，范围 0–30。enabled 默认 true，关闭时回到最高截止频率，重新开启恢复配置 |
| `startAmbient(options?:AmbientOptions)`、`setAmbient(options:AmbientOptions)`、`stopAmbient()` | `{color?:NoiseColor,gain?:number,cutoff?:number}`。默认 brown、0.045、1200 Hz。支持 white、pink、brown，切换颜色会替换循环源 |
| `startHum(options?:HumOptions)`、`setHum(options:HumOptions)`、`stopHum()` | `{pitch?:number,gain?:number,vibratoRate?:number,vibratoDepth?:number}`。默认 380 Hz、0.045、5.3 Hz、6 Hz。颤音深度是频偏，两个持续声部的 gain 均限制在 [0,1] |
| `readonly analyser:AnalyserNode \| undefined` | 解锁后可用 `getFloatTimeDomainData` 读取总线波形，解锁前和销毁后为 undefined |

```ts
import {AudioEngine, defaultAudioMap} from '@liveflora/core-audio'
const audio = new AudioEngine()
audio.configure(r, {...defaultAudioMap, tap: p => ({voice: 'drip', pitch: 300 + 380 * (p.pitch ?? .5)})})
audio.setBusLowpass({frequency: 1150, q: .25})
canvas.addEventListener('pointerup', async event => {
  if (!await audio.unlock(event)) return
  audio.startAmbient({color: 'brown', ...audio.ambient(.4)})
  audio.emit('tap', .8)
})
```

## @liveflora/ui-kit

导入 `@liveflora/ui-kit/styles.css`。Tailwind 4 的颜色和字体映射到 `--lf-bg`、`--lf-surface`、`--lf-ink`、`--lf-accent`、`--lf-muted`、`--lf-border`、`--lf-tint`、`--lf-font`、`--lf-display`。在 html 设置 data-theme 以覆盖 Portal 中的弹层。内置 flora、coral、potion 三套基础值。

| 公开导出 | 用法 |
|---|---|
| Button、Slider、Toggle、Switch | 本地 Radix/shadcn 风格组件。Button 的 variant 可选 primary、outline、ghost。Slider 要求 label，值为数组 |
| Tabs、TabsList、TabsTrigger、TabsContent | 用 value 和 onValueChange 受控切换 |
| Dialog、DialogTrigger、DialogContent、Popover、PopoverTrigger、PopoverContent、Tooltip | DialogContent 传 title。Tooltip 传 text 并包住单个触发元素 |
| Workspace | 传 scene 和 controls。桌面使用可拖动分栏，宽度不超过 760px 时使用 Vaul 抽屉 |
| CreationBar、Action | 传 active 和 onAction。动作是 reroll、brush、plant、remix、cross、share。桌面端分享放在页头，移动端在栏内 |
| AdvancedPane、PaneValues | 传 values 与 onChange，值在 0–1 内。首次展开时加载 Tweakpane，收起时释放 |
| SharePanel、SharePanelProps | mode 为 share、import 或 null。传 recipe、onClose、onRestore、capture。capture 同步返回当前帧的 canvas。可选 onRestoreScene 接收已由 decodeAny 解码的场景，调用方仍需做题材校验 |
| SceneLinkButton | scene 回调返回当前 SceneV1。点击后编码并复制当前应用目录的场景链接 |
| Attribution、Toaster、toast | 署名展示传 lineage。每个根节点挂载一次 Sonner 的 Toaster |

```tsx
import '@liveflora/ui-kit/styles.css'
import {Workspace, CreationBar, Attribution, Toaster} from '@liveflora/ui-kit'

const view = <>
  <Workspace
    scene={<CreationBar active="brush" onAction={handleAction} />}
    controls={<Attribution lineage={r.lineage} />}
  />
  <Toaster />
</>
```
