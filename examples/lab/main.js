import './starter/flight.css';
import './style.css';
import markup from './starter/flight.html?raw';
import {VERSION} from 'jielliuq';

const view = new URLSearchParams(location.search).get('view');
if(!view) {
  document.querySelector('header').remove();
  await import('./spatial.js');
} else {
const route = ['guide', 'builder', 'agent'].includes(view) ? view : 'flight';
document.body.dataset.view = route;
document.querySelector(`nav a[href="?view=${route}"]`).setAttribute('aria-current', 'page');
document.querySelector('#version').textContent = 'LAB / ' + VERSION;
const app = document.querySelector('#app');
if (route === 'guide') {
  app.innerHTML = `<main class="document"><h2>飞行指南</h2>
  <p>从有限平墙开始，按 C 捕获表面。进入 GLIDING 后按 R 脱离。按 I 可以查看接触点、机体净空和输入回放。</p>
  <a href="./guide.md">阅读完整指南（Markdown）</a><h3>下载源码 Starter</h3>
  <ul class="downloads"><li><a href="./starters/minimal.zip" download>Minimal</a><span>固定步长与命令输入</span></li>
  <li><a href="./starters/three.zip" download>Three.js</a><span>静态世界与交互试飞</span></li>
  <li><a href="./starters/agent.zip" download>Agent</a><span>模型决策与回放</span></li></ul></main>`;
} else if (route === 'agent') {
  const {showAgent} = await import('./agent.js');
  await showAgent(app);
} else {
  app.innerHTML = markup;
  const flight = await import('./starter/flight.js');
  if (route === 'builder') {
    const {showBuilder} = await import('./builder.js');
    await showBuilder(flight);
  } else await flight.applyProject({course: 'wall'});
}

}
