# theme-flora 的共享接口请求

core-v1 目前提供单株口令。建议后续统一场景容器的版本、容量校验、坐标和实例种子字段，以及可选的场景光照。临时适配位于 apps/theme-flora/src/scene.ts，场景使用本地 JSON 文件，每株仍调用 core-share 生成和校验 LF1，不创建新口令格式。
