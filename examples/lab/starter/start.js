import './flight.css';
import markup from './flight.html?raw';
import project from './project.json';
document.getElementById('app').innerHTML = markup;
const {applyProject} = await import('./flight.js');
document.querySelector('#course').closest('label').hidden = true;
await applyProject(project);
