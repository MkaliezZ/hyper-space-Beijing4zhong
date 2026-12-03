# 北京四中高中部校园

当前入口是 README.md、HANDOFF.md 与 docs/DEPLOY-SIZHONG.md。学校 ID 为 sizhong，空间为 sizhong-beijing，场景为 sizhong-outdoors。游客端口为 4294，本机完整校园端口为 6294。

学校建筑与地点定义在 data/sizhong-design.mjs。修改场景后运行 npm run build、npm test、npm run verify。遵循同一套几何生成图像、深度与通行区域的约定。人物使用独立的四中生成器，并保留旧配方读取能力。base/ 保留完整上游核心。学校公开资料、游戏人物和实际账号数据分别维护。

上游海淀版本可在 Git 标签 v1.1.2 与同级 Hyper-Dimension-Haidian 目录查看。docs/HAIDIAN-* 记录上游历史资料。
