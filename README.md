# LiveFlora · 活植工坊

[线上入口](https://keepline.github.io/liveflora-ugc/) · [花间集](https://keepline.github.io/liveflora-ugc/flora/) · [潮光工坊](https://keepline.github.io/liveflora-ugc/coral/) · [灵芽工坊](https://keepline.github.io/liveflora-ugc/potion/)

在三座工坊里点染、杂交和分享自己的花草、生物与灵芽。插画、笔迹和音效都在运行时生成。以上为 GitHub Pages 的目标地址，实际可用性取决于部署状态。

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

## GitHub Pages 项目站点

```sh
pnpm build:pages
pnpm check:pages
```

第一条命令从 [门户源码](tools/pages/) 和三个应用直接构建。静态站点根目录为 `dist-pages/`，包含 `index.html`、`.nojekyll`、`assets/`、`flora/`、`coral/`、`potion/`。所有资源使用相对路径。`pnpm build` 仍独立生成各应用的 `dist/`，两种构建均不上传文件。

第二条命令用 Playwright 在随机本机端口挂载 `/liveflora-ugc/`，检查入口、画布、二维码与分享卡、旧格式迁移、场景导入导出及音频。脚本退出时关闭服务器。报告保存在 `.local/phase2/pages.json`，另有 `fps.json`、`size.json` 和 `screenshots/`。可设置 `$env:LF_BROWSER='chrome'` 使用本机 Chrome。

### 创作与分享

- 花间集支持绣球和荷花。庭院可导出 `.ls1` 花圃文件、复制场景链接，仍能打开旧 JSON。
- 潮光工坊支持水母、分枝珊瑚和海葵。在「共创礁盘」添加海草，拖动摆放，调整高度、叶片数、弯曲和颜色。海草与生物共用 24 个位置。旧版以 `~` 分隔的礁盘口令仍能导入。
- 灵芽工坊可录入带描述的图鉴，导出图鉴或温室。旧「灵芽1」JSON 仍能在「领养」中导入。

单株使用 `LF1` 和 `#r=`，场景用 `LS1` 和 `#s=`。分享卡、二维码、复制链接取当前页面目录，自动保留项目子路径。接收方需要能访问该站点。本机回环地址仅适合本机测试，大集合优先传口令或文件。作品仅保存在当前浏览器的站点存储中。

开发约定见 [AGENTS.md](AGENTS.md)、[公共接口](docs/CORE_API.md)、[配方协议](docs/RECIPE_SPEC.md) 和 [实测状态](docs/STATUS_core.md)。

## 验收

```sh
pnpm install && pnpm build && pnpm typecheck && pnpm test
pnpm size
pnpm accept
```

Windows 可执行 `./scripts/verify.ps1` 顺序完成六步。验收会临时使用 5170–5173 端口。Playwright 优先选已安装的 Chromium，缺少时使用系统 Chrome。可用环境变量 `LF_BROWSER=chrome` 指定。单独检查运行中的网页可执行 `pnpm visual http://127.0.0.1:5170/ apps/theme-sandbox/artifacts`。体积检查默认统计全部构建，也可用 `pnpm size theme-flora` 指定已构建的应用。
