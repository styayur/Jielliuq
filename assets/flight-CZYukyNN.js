var e=`<main class="flight-layout">
    <section class="stage" aria-label="飞行视图">
      <div class="bar">
        <label>场景 <select id="course"><option value="wall">有限平墙</option><option value="gallery">起伏拱廊</option></select></label>
        <button id="inspect" aria-controls="diagnostics" aria-expanded="false">诊断 <kbd>I</kbd></button>
      </div>
      <div id="viewport" tabindex="0" aria-label="飞行视口">
        <div class="hud"><output id="phase">加载中</output><span id="speed"></span></div>
        <p id="render-note" hidden>WebGL2 不可用，仍可操作飞行和回放。</p>
      </div>
      <div class="toolbar">
        <button id="play" class="primary">开始飞行</button>
        <button id="capture">捕获 <kbd>C</kbd></button>
        <button id="release">脱离 <kbd>R</kbd></button>
        <button id="reset">重置</button>
      </div>
      <p class="keys">W / S 压低、抬头　 A / D 左右滚转　 Q / E 左右偏航　 Shift 加速　 空格 运行 / 暂停</p>
      <p role="status" id="status"></p>
    </section>
    <aside id="diagnostics" hidden>
      <div class="bar"><h2>飞行诊断</h2><button id="step">单步</button></div>
      <dl id="telemetry"></dl>
      <label class="steer">偏航微调 <input id="yaw" type="range" min="-1" max="1" step=".05" value="0"></label>
      <p class="legend"><span>● 接触点 / 法线</span><span>● 包络 / 净空</span><span>● 航迹</span><span>● 阻挡点</span></p>
      <h3>事件定位</h3><ol id="events"></ol>
      <button id="follow" hidden>返回跟机视角</button>
      <h3>输入回放</h3>
      <div class="actions">
        <button id="record">导出回放</button><label class="file">载入回放<input id="file" type="file" accept=".json,application/json"></label>
        <button id="report">导出报告</button><button id="failure">重现捕获超时</button>
      </div>
    </aside>
  </main>
`;export{e as t};