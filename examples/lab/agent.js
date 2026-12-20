const evidence = './evidence/model.json';

export async function showAgent(app) {
  app.innerHTML = `<main class="document"><h2>Agent 实验</h2>
    <p>模型读取平墙试飞遥测，决定捕获、保持或脱离。每个决策都与实际执行的 tick 一起记录。</p>
    <section id="run" hidden><h3 id="origin"></h3><p id="summary"></p><ol id="decisions"></ol>
    <label for="replay-tick">查看记录轨迹</label><input id="replay-tick" type="range" min="0" step="1">
    <output id="sample" for="replay-tick"></output>
    <a id="agent-download" href="./evidence/model.json" download="model.json">下载实验与输入回放</a></section>
    <h3>运行实验</h3><p>在 Compose 服务中运行一次新的模型试飞，静态站可查看已保存的实验。</p>
    <button id="experiment" class="primary">运行 Compose 实验</button><p role="status" id="agent-status"></p></main>`;
  const el = id => document.getElementById(id);
  let liveURL;
  function show(record, live) {
    if (typeof record.completed !== 'boolean' || !record.model || !Array.isArray(record.replay?.commands))
      throw Error('实验结果缺少回放或模型信息');
    const commands = record.replay.commands;
    const rows = commands.map(({command, receipt}, i) => {
      const item = document.createElement('li');
      const phase = record.decisions?.[i]?.observation?.phase;
      item.textContent = `tick ${command.expectedTick}–${receipt.tick}　${phase ? phase + ' / ' : ''}${command.input.surface}`;
      return item;
    });
    const tick = commands.at(-1)?.receipt.tick ?? 0;
    el('origin').textContent = live ? '本次 Compose 实验' :
      record.inputOrigin ? '采用 ' + record.inputOrigin.version + ' 的历史模型指令，以 ' + record.version + ' 重新仿真，未调用模型' :
      '已保存的离线实验';
    el('summary').textContent = `${record.model} · ${record.completed ? '已完成' : '未完成'} · ${commands.length} 次决策 · tick ${tick}`;
    el('decisions').replaceChildren(...rows);
    const start = record.replay.initial.spawn.position;
    const trace = [[start.x, start.y, start.z], ...commands.flatMap(entry => entry.trace)];
    const events = commands.flatMap(entry => entry.receipt.events);
    const slider = el('replay-tick');
    slider.max = trace.length - 1;
    slider.value = slider.max;
    slider.oninput = () => {
      const t = slider.valueAsNumber;
      const phase = events.findLast(event => event.tick <= t)?.phase ?? 'FLIGHT';
      const xyz = trace[t].slice(0,3).map(n => n.toFixed(2)).join(' / ');
      el('sample').textContent = `tick ${t} · ${phase} · X/Y/Z (m)　${xyz}`;
    };
    slider.oninput();
    if (liveURL) URL.revokeObjectURL(liveURL);
    liveURL = live ? URL.createObjectURL(new Blob([JSON.stringify(record)], {type: 'application/json'})) : null;
    el('agent-download').href = liveURL ?? evidence;
    el('run').hidden = false;
  }
  const button = el('experiment');
  button.disabled = true;
  try {
    const response = await fetch(evidence);
    if (!response.ok) throw Error('HTTP ' + response.status);
    show(await response.json(), false);
  } catch (error) { el('agent-status').textContent = '无法读取已保存的实验 · ' + error.message; }
  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    el('agent-status').textContent = '模型试飞中…';
    try {
      const res = await fetch('./api/experiments', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
      if (!res.ok) throw Error('HTTP ' + res.status);
      show(await res.json(), true);
      el('agent-status').textContent = '实验结果已返回。';
    } catch (error) { el('agent-status').textContent = 'Compose 请求失败 · ' + error.message; }
    finally { button.disabled = false; }
  };
}
