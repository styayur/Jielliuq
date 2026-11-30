import {mkdirSync,writeFileSync} from 'node:fs';
import {commandSchema} from '../dist/contracts.js';
mkdirSync('schema',{recursive:true});
writeFileSync('schema/command.json',JSON.stringify({$schema:'https://json-schema.org/draft/2020-12/schema',...commandSchema},null,2)+'\n');
