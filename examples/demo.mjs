import {scenario} from './scenario.mjs';
import {writeFileSync} from 'node:fs';
const output=scenario();
if(process.argv[2]) writeFileSync(process.argv[2],JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({mode:output.state.mode,root:output.expectedRoot,draws:output.state.draws,assets:output.state.assets,players:output.state.players,settlements:output.state.settlements},null,2));
