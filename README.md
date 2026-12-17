# LiveFlora · 活植工坊

程序化团簇的参考实现和三个题材共用的工作区。示例中的花瓣、叶脉、纸纹、光点、笔迹和声音都在运行时生成。

![团簇编辑器](apps/theme-sandbox/artifacts/day.png)

## 本地启动

使用 Node 22.18+ 或 24、pnpm 10.28.2。当前基线在 Windows x64、Node 24.12.0 上验收。先在根目录执行以下命令。

```sh
pnpm install
pnpm dev
```

打开 [团簇示例](http://127.0.0.1:5170/)。加上 `?gpu=1` 可请求 WebGPU。默认启用点染，点击画布即可听到合成水滴。点击作品名可编辑标题和署名。先「种下」保存亲本，再「Remix」并「杂交」。分享卡可直接在「导入 → 识别图片」中读取。

| 入口 | 启动命令 | 端口 |
|---|---|---|
| 参考插件 | `pnpm dev` | 5170 |
| 奇花异草 | `pnpm --filter @liveflora/theme-flora dev` | 5171 |
| 深海珊瑚 | `pnpm --filter @liveflora/theme-coral dev` | 5172 |
| 奇幻魔药 | `pnpm --filter @liveflora/theme-potion dev` | 5173 |

三个空壳的入口目前指向同一份示例。题材开发从自己的 `src/main.tsx` 开始。按 [AGENTS.md](AGENTS.md) 约定使用 [公共接口](docs/CORE_API.md) 和 [配方协议](docs/RECIPE_SPEC.md)，并查看 [实测状态](docs/STATUS_core.md)。

## 验收

```sh
pnpm install && pnpm build && pnpm typecheck && pnpm test
pnpm size
pnpm accept
```

Windows 可执行 `./scripts/verify.ps1` 顺序完成六步。验收会临时使用 5170–5173 端口。Playwright 优先选已安装的 Chromium，缺少时使用系统 Chrome。可用环境变量 `LF_BROWSER=chrome` 指定。单独检查运行中的网页可执行 `pnpm visual http://127.0.0.1:5170/ apps/theme-sandbox/artifacts`。体积检查默认统计全部构建，也可用 `pnpm size theme-flora` 指定已构建的应用。

所有分享由本地 URL 的 hash 承载。手机直接打开电脑的回环地址无法访问作品。异机分享要使用接收方可访问的同源站点并为各题材路径配置 SPA 回退，或直接传递 LF1 口令。
