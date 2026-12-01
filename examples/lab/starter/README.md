# 界流 Three.js Starter

在 Node.js 22.12+ 或 24+ 环境中运行 `npm install`，再运行 `npm run dev`。vendor/jielliuq-0.3.0.tgz 随 ZIP 提供。Three.js 和 Vite 按锁定版本从 npm 安装。

`project.json` 保存场景、碰撞网格、出生状态和运动参数。修改后刷新页面。空网格列表使用所有静态三角网格。坐标与速度单位为 m 和 m/s，角度使用弧度。自带拱廊与本地导入模型均从 public/worlds 读取。

`npm run build` 生成可上传的 dist 目录。使用 HTTPS 或 localhost 提供静态服务，以支持世界指纹校验。运行 `npm run preview` 可在本地验证构建产物。

界流及原始拱廊资产遵循 AGPL-3.0-only。许可全文与来源见 public/LICENSE.txt 和 public/CREDITS.md。Three.js 和 three-mesh-bvh 的 MIT 声明同在 public 下。本地导入资产沿用其原有许可。
