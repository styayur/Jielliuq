import {fly} from './plan.mjs';
const {identity,replay}=await fly();
console.log(JSON.stringify({identity,replay}));
