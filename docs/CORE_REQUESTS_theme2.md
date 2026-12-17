# 方案二 · core 请求

1. 请给 core-share 增加版本化场景容器，支持去重的 RecipeV1 列表、实例坐标、尺寸、variant 种子、环境时间、整包限额与校验，以及场景链接和多码分享卡。现有 LF1 只描述单个作品，scanImage 也只返回一个 RecipeV1。临时方案见 apps/theme-coral/src/reef.ts，使用一个 LF1 清单和按序去重的 LF1 子作品，逐条走 core-share，以 ~ 连接。礁盘走文本口令，单体走原生二维码、识图和分享卡。
2. 请给 AudioEngine 增加可配置的总线低通和连续环境声接口。当前 master 私有且直连 destination，主题暂用公开的 playVoice、noiseSamples 和 ambientParams 接入本地低通节点。
