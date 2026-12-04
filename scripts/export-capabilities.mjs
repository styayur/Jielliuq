import { writeFileSync } from 'node:fs';
import { MOTION_CAPABILITIES } from '../dist/index.js';

const output = process.argv[2];
if (!output) throw Error('Usage: node scripts/export-capabilities.mjs output.json');
writeFileSync(output, JSON.stringify(MOTION_CAPABILITIES, null, 2) + '\n', { flag: 'wx' });
