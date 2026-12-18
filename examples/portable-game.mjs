import fs from 'node:fs';import path from 'node:path';
import {canonical,sha,createManifest,gameRecord,verifyGameHistory,verifyBundle} from '../interop/portable.mjs';
const destination=process.argv[2];if(!destination)throw Error('destination required');fs.mkdirSync(destination);
const rules=(s,i)=>{if(!Number.isSafeInteger(i.delta)||i.delta<0||i.delta>5)throw Error('invalid input');return {score:s.score+i.delta}};
let state={score:0};const inputs=[1,3,4,2].map((delta,i)=>{let input={delta};state=rules(state,input);return {id:'action-'+(i+1),input,after:state}});
const history=gameRecord('recorded-match-demo',{score:0},inputs);
const data={'history.json':['history',history],'rules.json':['protocol',{rule:'add integer delta 0..5',scope:'synthetic caller-owned scoring fixture'}],'result.json':['result',state]};
const artifacts=[];
for(const [p,[role,value]] of Object.entries(data)){const b=Buffer.from(canonical(value));fs.writeFileSync(path.join(destination,p),b);artifacts.push({path:p,role,bytes:b.length,sha256:sha(b)})}
const manifest=Buffer.from(canonical(createManifest(history.world,'game',artifacts)));fs.writeFileSync(path.join(destination,'manifest.json'),manifest);
const pin=sha(manifest);console.log(JSON.stringify({pin,head:history.head,integrity:verifyBundle(destination,pin),replay:verifyGameHistory(history,history.head,rules)}));
