# LiveFlora 开发约定

先读 docs/TECH_STACK.md、docs/RECIPE_SPEC.md、docs/CORE_API.md 和 docs/STATUS_core.md。
阶段 0 由一人串行维护。通过验收并在本地标记 core-v1 后才能开始三个题材。

- 锁定 pnpm workspace、Turbo、Vite 8、React 19、TypeScript 7、Tailwind 4、PixiJS 8、Zustand 5、Radix/shadcn、Web Audio。依赖用仓库中的版本。禁止 tldraw、外部贴图、图片、字体、模型、录音、CDN 资源。只用程序化绘制与合成。验收截图不能作为运行时素材。
- 题材只改自己的 apps/theme-<id>/**，以及自己的 docs/STATUS_theme<N>.md、docs/CORE_REQUESTS_theme<N>.md。flora、coral、potion 分别对应 1、2、3。不可改共享包、其他应用、根配置或锁文件。缺接口先写请求，必要的临时适配放本题材并标 TODO，禁止复制共享逻辑。
- 接口以 core-v1 为准。拓扑只读 topology 子流。动画循环不走 React 状态。口令只用 core-share，导入必须校验。不要引入外部服务。
- 只认证据。保留命令及退出结果、实际产物、浏览器截图、帧率及体积 JSON、git diff --stat。失败、跳过、模拟测试、真机数据分别标明。没有证据不能打勾。
- 禁止 push，不创建远端、PR 或外发文件。
