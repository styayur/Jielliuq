# 界流 Three.js Starter

解压项目 ZIP，在包含 `package.json` 的目录中用 Node.js 22.12+ 或 24+ 运行 `npm install`，再运行 `npm run dev`。界流引擎从随包提供的 `vendor/` 目录安装。Three.js 和 Vite 的版本由 `package.json` 指定，首次安装时从 npm 下载。

在 `project.json` 中设置场景、碰撞网格、初始状态和运动参数，修改后刷新页面。坐标以米为单位，速度用米每秒，角度用弧度。

要换用自己的模型，请把不含动画、已嵌入纹理和缓冲区的静态 GLB 文件保存为 `public/worlds/import.glb`。将 `course` 设为 `"local"`，`asset` 设为 `"./worlds/import.glb"`，并在 `collisionMeshes` 中填入模型的碰撞网格名称。设为 `[]` 会使用所有静态三角网格。

`npm run build` 生成可上传的 dist 目录。使用 HTTPS 或 localhost 提供静态服务，以支持世界指纹校验。运行 `npm run preview` 可在本地验证构建产物。

界流及原始拱廊资产遵循 AGPL-3.0-only。许可全文与来源见 public/LICENSE.txt 和 public/CREDITS.md。Three.js 和 three-mesh-bvh 的 MIT 声明同在 public 下。本地导入资产沿用其原有许可。
