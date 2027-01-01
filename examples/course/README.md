# Harbour courses / 港湾试飞

Use [the course extension](https://styayur.github.io/Jielliuq/course/) or build it separately from the [Lab](https://styayur.github.io/Jielliuq/). Open a local V2Wpro Atlas, pick two archived pilots and compare their steering, crossed gates and first contact. Play at real time or scrub to an event. Try the first pilot's contact station as an avoidance target, then change the second pilot's lead or signed offset and repeat. Export the commands, positions, crossings and impact witnesses. The imported file stays local and unchanged.

打开[港湾试飞](https://styayur.github.io/Jielliuq/course/)，选择 V2Wpro 导出的 Atlas JSON。选择两套操纵，播放或定位到首次接触。点「用 A 的接触位置重飞 B」复制 A，在该站位减小偏移与下沉。也可调整 B 的偏移和预瞄，再导出逐次操纵与接触记录。导入不上传、不改写原文件。

## Build / 构建

Use Node 24 and the original [Jielliuq packet](https://github.com/styayur/Jielliuq/releases/tag/v0.12.0) and the stream archive from [V2Wpro 27bc2b0](https://github.com/styayur/V2Wpro/tree/27bc2b05be037c080b7af819d9d7372ed6c5e00e/stream). Use the following commands from a Linux checkout of V2Wpro. The private checkout mask matters because npm stores file modes in the archive. From a fresh checkout at the repository root, pass both local tarballs to the installer. It verifies their hashes and unpacks into the example's private node_modules. The root dependency lock supplies Three.js and the BVH adapter.

在干净源码目录使用 Node 24。在 V2Wpro 源码目录执行下列命令。npm 会在包中记录权限，需用同一文件掩码。将两个原始 SDK 压缩包交给校验脚本，使用系统 tar 解压至示例私有目录。根工作区的 SDK、实验室和发布档案保持原样。

```sh
# V2Wpro · Linux · Node 24.24.0
folder=$(mktemp -d)
git archive 27bc2b05be037c080b7af819d9d7372ed6c5e00e stream | (umask 077 && tar -x -C "$folder")
npm pack "$folder/stream"
echo "d3e5a68d71b99ba9bd092385718567021a058a4ab6af080fa392c0e361892ebc  v2w-stream-0.15.0.tgz" | sha256sum -c
```

Run the example from the Jielliuq root. 在界流仓库根目录运行示例。

```sh
npm ci
node examples/course/install.mjs /path/to/jielliuq-0.12.0.tgz /path/to/v2w-stream-0.15.0.tgz
node --test examples/course/check.mjs
npx --no-install vite build examples/course
npx --no-install vite preview examples/course
```

Deploy only `examples/course/dist/` at the sibling path `course/`. Its relative links point back to the Lab and the guide. The standalone output includes the source and dependency notices. 使用独立目录部署，保留既有入口字节。

## Interpretation / 复核范围

The Atlas stores pilot parameters and summaries. Each run regenerates 21 full-detail static tiles and computes a new trajectory in the current atlas. It has no access to an earlier geometry revision or original player inputs. An archive with fewer than two reusable policies receives clearly marked practice policies. Water is visual. Moving ships and traffic are outside this test.

An aim update every 1/12 s sets the desired lateral velocity. Held mode keeps that velocity on each interval. The acceleration model limits the full velocity change by the Atlas acceleration, turn radius and angular-rate constraints. The 0.12.0 horizon controller integrates 10 ticks per command and the chunk adapter sweeps the full sphere each tick. Uncovered steps give UNKNOWN. The finish plane at Z = −1140 m and the next 10 m have separate verdicts. The final partial interval keeps the commanded trajectory, followed by a straight continuation at the last velocity. Markers interpolate only for display.

内置山港 66107 源于 Mnemosyne 档案。操纵每秒更新 12 次，保持模式沿用该速度，限加速度模式由界流按 120 Hz 积分，每步对整球做连续扫掠。第一条路线越过终点后约 0.63 米接触，另两条通过且分别穿过 1 道、3 道门。给第一条增加接触站位后可通过缓冲段，在较远的 −278 米加避让仍会接触。以上仅说明同一静态地形上的策略差异。档案只有摘要时使用明确标示的练习策略，不能据此恢复原始操作、历史地形、动态交通或任意船舶运动。
