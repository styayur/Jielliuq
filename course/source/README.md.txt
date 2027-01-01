# Harbour courses / 港湾试飞

Use [the course extension](https://styayur.github.io/Jielliuq/course/) or build it separately from the [Lab](https://styayur.github.io/Jielliuq/). Open a local V2Wpro Atlas, pick two archived pilots and compare their steering, crossed gates and first contact. Play in real time or scrub to an event. To try an avoidance manoeuvre, copy A's controls to B and add A's first contact position to the avoidance list. Then adjust B's lead time or signed offset and try again. Export the commands, positions, crossings and impact witnesses. The imported file stays local and unchanged.

打开[港湾试飞](https://styayur.github.io/Jielliuq/course/)，导入 V2Wpro 导出的 Atlas JSON。选择两套操纵，播放或定位到首次接触。点「用 A 的接触位置重飞 B」把 A 的操纵复制给 B，并在首次接触的位置减小偏移与下沉。也可调整 B 的偏移和预瞄，再导出逐次操纵与接触记录。导入不上传、不改写原文件。

## Build / 构建

Use Linux and Node 24.24.0. Download `jielliuq-0.12.0.tgz` from the [Jielliuq release](https://github.com/styayur/Jielliuq/releases/tag/v0.12.0). Build the second archive from [V2Wpro 27bc2b0](https://github.com/styayur/V2Wpro/tree/27bc2b05be037c080b7af819d9d7372ed6c5e00e/stream). Start in the V2Wpro repository root. Keep the extraction mask below because npm records file permissions in the archive.

在 Linux 上使用 Node 24.24.0。从上方界流发布页下载 `jielliuq-0.12.0.tgz`，再到 V2Wpro 仓库根目录打包第二个依赖。npm 会记录文件权限，请保留解压时的 `umask 077`。

```sh
folder=$(mktemp -d)
git archive 27bc2b05be037c080b7af819d9d7372ed6c5e00e stream | (umask 077 && tar -x -C "$folder")
npm pack "$folder/stream" --pack-destination "$folder"
echo "d3e5a68d71b99ba9bd092385718567021a058a4ab6af080fa392c0e361892ebc  $folder/v2w-stream-0.15.0.tgz" | sha256sum -c
```

In the **same shell**, switch to the Jielliuq repository root. Replace the first path below with the downloaded file. The installer checks both SHA-256 digests and extracts the packages into `examples/course/node_modules/`. The root lockfile supplies Three.js and the BVH adapter.

在**同一个终端**切换到界流仓库根目录，将下方第一个归档路径换成下载位置。安装脚本核对两个包的 SHA-256 摘要，再解压到 `examples/course/node_modules/`。Three.js 和 BVH 适配器由根目录的锁文件指定。

```sh
npm ci
node examples/course/install.mjs /path/to/jielliuq-0.12.0.tgz "$folder/v2w-stream-0.15.0.tgz"
node --test examples/course/check.mjs
npx --no-install vite build examples/course
npx --no-install vite preview examples/course
```

The preview serves the course alone. To enable the links to the Lab and guide, copy the contents of `examples/course/dist/` into `course/` under the built Lab site root. The course includes its source and dependency notices.

单独预览只提供试飞页面。要让「实验室」和「指南」链接可用，请先构建实验室，再把 `examples/course/dist/` 中的文件连同源代码和依赖声明一起复制到实验室站点根目录下的 `course/`。

## Interpretation / 复核范围

The Atlas stores pilot parameters and summaries. Each run regenerates 21 full-detail static tiles and computes a new trajectory in the current atlas. It has no access to an earlier geometry revision or original player inputs. An archive with fewer than two reusable policies receives clearly marked practice policies. Water is visual. Moving ships and traffic are outside this test.

An aim update every 1/12 s sets the desired lateral velocity. Held mode keeps that velocity on each interval. The acceleration model limits the full velocity change by the Atlas acceleration, turn radius and angular-rate constraints. The 0.12.0 horizon controller integrates 10 ticks per command and the chunk adapter sweeps the full sphere each tick. Uncovered steps give UNKNOWN. The finish plane at Z = −1140 m and the next 10 m have separate verdicts. The final partial interval keeps the commanded trajectory, followed by a straight continuation at the last velocity. Markers interpolate only for display.

In the bundled Mnemosyne example (Highport 66107), the first pilot makes contact about 0.63 m beyond the finish. The other two clear the buffer and pass one and three gates respectively. Adding an avoidance target at the first contact lets the first pilot clear the buffer. Adding one at Z = −278 m still leads to contact.

每次试飞根据当前 Atlas 生成 21 块完整精度的静态地形，再计算航迹。可复用的操纵方案不足两套时会补充标有「练习」的方案。这里无法还原玩家的原始输入或早期地形。水面只作显示，不模拟航船或车流。

每秒更新 12 次目标速度。保持模式在每个间隔内维持该速度，限加速度模式按 120 Hz 积分，每步对整球做连续扫掠。缺少覆盖时结果为「未知」。终点面（Z = −1140 米）和终点后的 10 米缓冲段分别判定，标记插值只用于显示。

内置山港 66107 源于 Mnemosyne 档案。第一条路线越过终点后约 0.63 米接触，另两条通过且分别穿过 1 道、3 道门。在首次接触处加设避让点后，第一条路线也能通过缓冲段。改在较远的 Z = −278 米处避让仍会接触。
