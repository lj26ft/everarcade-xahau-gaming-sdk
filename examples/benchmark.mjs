import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {replay,request,genesis,applyEvidence,digest,stateRoot} from '../src/index.mjs';
import {config} from './scenario.mjs';
import {simulate} from '../src/sandbox.mjs';
let state=genesis(config);const log=[];
for(let n=0;n<100;n++){const r=request(config,state,{kind:'rng',player:'alice',eventId:'event-'+n,worldReceipt:digest('receipt',n),payload:{sides:6}}),signed=simulate(r,config),next=applyEvidence(config,state,r,signed);state=next.state;log.push({request:r,signed,receipt:next.receipt});}
const h={root:stateRoot(state),sequence:100};
function bench(fn){if(fn(config,log,h).root!==h.root)throw Error('incompatible root');const t=performance.now();for(let i=0;i<5;i++)fn(config,log,h);return +(performance.now()-t).toFixed(2)}
const before=process.argv[2]?(await import(pathToFileURL(resolve(process.argv[2])).href)).replay:null;
const times={before:[],after:[]};
for(let i=0;i<3;i++){if(before)times.before.push(bench(before));times.after.push(bench(replay));}
console.log(JSON.stringify({node:process.version,actions:100,replaysPerSample:5,...times,root:h.root},null,2));
