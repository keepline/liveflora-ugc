# RecipeV1 · LF1 单株与 LS1 场景共享协议

版本 1。公开 JSON 供编辑器和插件使用，紧凑字节串供传输。接口见 [CORE_API](CORE_API.md)。运行时以 `@liveflora/core-recipe` 的 Zod schema 和 `canonical` 为准。

## 字段

| 字段 | 类型与范围 | 约定 |
|---|---|---|
| v | 字面量 1 | `migrate(unknown)` 当前识别 v1，拒绝未知版本。增加版本时先按版本解析，再迁移、校验 |
| theme | flora、coral、potion | 字节值分别为 0、1、2。sandbox 使用真实题材标识 |
| species | 非空字符串，最多 48 个 Unicode 码点 | 题材内品类 ID，示例为 cluster |
| seed | 0–4294967295 整数 | 只从主种子和标签派生子流 |
| topology、style、physics、daynight、audio | 五个必填的 Record<string, number>，允许空对象，每组最多 32 键 | 均为闭区间 [0,1]，业务范围由插件映射。例举 height、size、wind、time、pitch |
| palette | 1–8 个 #RRGGBB | 接收大小写，规范化为大写 |
| strokes | 0–64 个 Stroke | 按绘制顺序保存，受下方总体积限制 |
| lineage.parents | 0–2 个作品 ID | 原作空数组，杂交顺序为 A、B |
| lineage.author、name、remixOf | 可选非空字符串 | 作者和 ID 最多 32 个码点，名称最多 48 个 |
| lineage.credits | 可选，最多 24 条 | 在草案上增加的显式署名链。每条含 id、author、role，role 为 original、remix 或 parent。超限拒绝，避免默默删除前人署名 |
| lineage.note | 可选非空字符串，最多 120 个 Unicode 码点 | 作品短描述，使用 `NoteSchema`。拒绝孤立代理码元、U+0000–001F、U+007F–009F。未填写时省略该键 |

参数名匹配 `^[a-zA-Z][a-zA-Z0-9_-]{0,30}$`，排除 constructor、prototype。文本禁止孤立代理码元和 U+0000–001F。对象拒绝未知字段。作者信息由用户提供，不作身份认证。

每笔有六个必填数字。x、y 是相对画布左上角的归一化坐标，右、下为正。r 是相对短边的半径，pigment 是浓度，均在 [0,1] 内。color 是从 0 开始的调色板索引，必须小于当前色数。t 是 0–65535 整数时间刻度，示例用笔序号。颜色按索引随调色板联动。

## 规范化与二进制布局

先验证再量化。使用 `Math.round(value * N) / N`，x、y 的 N 为 1023，五组参数、r 和 pigment 的 N 为 255。seed、t、color 保持整数。单次量化最大误差为半格。每个参数组的键按 JS 默认字符串顺序排序。生成拓扑、计算作品 ID 和展示分享内容都应使用规范化值。

整数均为小端无符号。字符串为两字节 UTF-8 字节长度加正文。按下列顺序串接，无填充。

1. 版本 u8、题材 u8、主种子 u32、品类字符串。
2. 依次写 topology、style、physics、daynight、audio。每组以 u8 表示条数，每条为键字符串和量化值 u8。
3. 调色板色数 u8，每色连续写 R、G、B 三字节。
4. 笔数 u8，每笔恰好 7 字节。前 3 字节低 10 位 x，接着 10 位 y、3 位 color，最高位保留为 0。再写半径 u8、浓度 u8、时间 u16。
5. 最后写 lineage 的紧凑 JSON 字符串。可选的 note 排在原有字段之后，缺省时不写键、占位符或额外长度。无 note 的规范 JSON、作品 ID、二进制及 LF1 均沿用 core-v1 的结果。带 note 时描述参与作品 ID 和体积计算。解析器拒绝截断、重复参数键、越界值和尾随字节。

## LF1 口令、链接与校验

```text
LF1.<theme>.<payload>.<crc8>
https://<host>/<project-path>/<theme>/#r=<code>
```

payload 为 `base64url(deflateRaw(packRecipe(canonical(recipe))))`，使用 fflate level 9，去掉等号填充。校验覆盖前三段及其间的两个点，按 UTF-8 逐字节计算 CRC-8，初值 0，多项式 0x07，不反射，最终异或 0。输出两位小写十六进制。测试向量 `123456789` 得 `f4`。CRC 用于发现传输损坏，不能证明作品来源。

`<project-path>/` 代表可选的部署前缀。浏览器默认使用当前页面目录，开发时可直接位于站点根目录。二维码采用 byte 模式、M 容错、4 模块静区，内容为完整链接。导入先取 hash 或原始口令，再校验格式、长度和 CRC，限定解压输出，检查内外题材相同，并重新验证 schema。错误用 `{ok:false,error}` 返回。分享面板直接显示原因，当前作品保持不变。

## LS1 场景与集合

```text
LS1.<payload>.<crc32>
https://<host>/<project-path>/<theme>/#s=<code>
```

场景使用独立版本。公开对象 `SceneV1` 必含 `v:1`、`kind`、`theme`、`recipes:RecipeV1[]` 和 `instances:SceneInstance[]`，可选 `time`、`lamp`（均为 [0,1]）和 `note`（同作品短描述）。各层对象拒绝未知字段。时间和位置直接以 JSON 数值保存，不按单株笔迹量化。

| kind | theme | 实例数 | 字典上限 | 旧集合字段对应关系 |
|---|---|---:|---:|---|
| garden | flora | 0–32 | 32 | time、lamp 原样保留。instance 对应 variant，null 表示原貌，0 是有效种子 |
| reef | coral | 1–24 | 24 | time、x、y、size 原样保留。salt 对应 variant |
| library | potion | 1–200 | 200 | 每条 note 放在实例上，支持空字符串，按数组顺序展示 |
| greenhouse | potion | 1–20 | 20 | 保存 time、每条 note 及摆放顺序 |

实例的 `recipe` 为从 0 开始的字典索引，`x`、`y` 和 `size` 为 [0,1] 内的必填数值。位置以左上角为原点。没有位置的集合可填 x = y = 0，没有尺寸时可填 size = 1。实例数组下标就是摆放顺序。可选 `variant` 为 uint32 或 null，可选 `note` 遵守作品描述的校验规则并额外允许空串。实例备注和变体均不改变作品 ID。

1. 编码先检查两张表的数量，再按输入顺序对 `packRecipe` 完整字节相同的作品去重，保留首个字典位置并重映射实例索引。每项仍受单株 JSON 和二进制限额约束。传输对象将 recipes 替换为无填充 Base64URL 编码的紧凑配方字符串数组。
2. 对传输对象的紧凑 UTF-8 JSON 做 fflate level 9 原始 DEFLATE，再用无填充 Base64URL 得到 payload。对 ASCII 字符串 `LS1.<payload>` 计算 CRC-32/ISO-HDLC，反射多项式 0xedb88320，初值和最终异或均为 0xffffffff，输出八位小写十六进制。CRC 只检测传输损坏。
3. 口令最多 2,097,152 个 ASCII 字符，完整输入另留 4096 个字符给链接等内容。解压输出最多 1,310,720 字节，先验校验和再限长解压。拒绝未知版本、重复或非规范字典项、越界索引、无效配方及题材不匹配。整包通过才返回数据，失败返回中文错误。题材仍应校验自身品类及业务约束。

LS1 链接可能超过二维码、浏览器或传输渠道的容量，大集合宜传递口令文本或文件。原有单株扫码、分享卡和 `#r=` 路径保持原约定。

## 身份与共创

- `recipeId` 对规范 JSON 求稳定短哈希，适合本地引用。公开服务应另外提供抗碰撞 ID 与签名。
- `variant` 返回原作品、相同 ID 和独立 variantSeed。场景摆放信息和表现种子不写回单株。
- `remix` 只替换指定字段，写入来源 ID 并追加来源署名。参数组按整组替换，部分修改先展开原对象。
- `cross` 要求同题材。子代沿用 A 的品类和笔迹，默认逐色混合，索引对新色数取模。连续参数以 0.2–0.8 的随机权重插值，交换字段默认各有 50% 概率取 B。默认每键 3.5% 概率突变，幅度不超过 0.12。按组名和键名派生独立 mutation 子流。子代保留双亲 ID 和去重后的署名，命名与当前作者由调用方设置。

## LF1 体积实测

运行 `pnpm size`，结果见 [size.json](../apps/theme-sandbox/artifacts/size.json)。seed 241905、六色、六笔、中文名称与作者。域名使用本机 127.0.0.1 和端口 5170。JSON 按无缩进 UTF-8 计数。

| 题材 | JSON 字节 | 紧凑字节 | 口令字符 | 链接字节 | 二维码版本 |
|---|---:|---:|---:|---:|---:|
| flora | 1117 | 211 | 299 | 330 | 13-M |
| coral | 1117 | 211 | 299 | 330 | 13-M |
| potion | 1118 | 211 | 300 | 332 | 14-M |

规范 JSON 必须小于 5120 字节，紧凑二进制最多 4096 字节，口令最多 2200 个 ASCII 字符。按完整 URL 另行检查 2331 字节的上限。qrcode 实测 40-M 可以写入 2331 个 byte 模式字节，2332 个被拒绝。实际扫码能力还受图片尺寸、清晰度和拍摄条件影响。

另一组压力样本用 2718 作为笔迹随机种子，随机坐标、半径、浓度与色号。39 笔时 JSON 5040 字节、口令 609 字符，第 40 笔触发 JSON 上限。字段数量和小数长度会改变可用笔数。编辑器应在写入前试编码并提示用户缩减内容。
