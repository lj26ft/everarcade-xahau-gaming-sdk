import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {canonical,sha,verifyBundle,createManifest,gameRecord,verifyGameHistory,readCanonical} from '../interop/portable.mjs';
import {inspectRecordedGame,verifyRecordedNativeRng} from '../src/world-evr.mjs';
const transition=(s,i)=>({score:s.score+i.delta});
function fixture(t){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'evr-game-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 const history=gameRecord('test.game',{score:0},[{id:'a',input:{delta:2},after:{score:2}},{id:'b',input:{delta:3},after:{score:5}}]);
 const records={'history.json':['history',history],'rules.json':['protocol',{rule:'add delta'}],'result.json':['result',{score:5}]};
 const a=[];for(const [p,[role,v]] of Object.entries(records)){const b=Buffer.from(canonical(v));fs.writeFileSync(path.join(d,p),b);a.push({path:p,role,bytes:b.length,sha256:sha(b)})}
 const m=createManifest('test.game','game',a),b=Buffer.from(canonical(m));fs.writeFileSync(path.join(d,'manifest.json'),b);
 return {directory:d,manifestPin:sha(b),headPin:history.head,history,m};
}
const reject=(name,mutate)=>test(name,t=>{const f=fixture(t);mutate(f);assert.throws(()=>inspectRecordedGame(f))});
test('payload replay + external pins',t=>{const f=fixture(t);assert.equal(inspectRecordedGame({...f,transition}).replay.status,'CALLER_RULE_REPLAY_MATCH');assert.equal(inspectRecordedGame(f).replay.status,'RECORDED_HISTORY_ONLY')});
reject('artifact altered',f=>fs.writeFileSync(path.join(f.directory,'result.json'),'{}'));
reject('missing artifact',f=>fs.unlinkSync(path.join(f.directory,'rules.json')));
reject('extra artifact',f=>fs.writeFileSync(path.join(f.directory,'extra'),'x'));
reject('wrong manifest pin',f=>f.manifestPin='0'.repeat(64));
reject('missing head pin',f=>delete f.headPin);
reject('wrong head pin',f=>f.headPin='0'.repeat(64));
reject('manifest whitespace/noncanonical',f=>{const p=path.join(f.directory,'manifest.json');fs.appendFileSync(p,'\n');f.manifestPin=sha(fs.readFileSync(p))});
reject('symlink refused',f=>{fs.unlinkSync(path.join(f.directory,'result.json'));fs.symlinkSync('rules.json',path.join(f.directory,'result.json'))});
reject('hard link refused',f=>fs.linkSync(path.join(f.directory,'rules.json'),path.join(f.directory,'alias')));
reject('bad module closure',f=>{f.m.modules.pop();const b=Buffer.from(canonical(f.m));fs.writeFileSync(path.join(f.directory,'manifest.json'),b);f.manifestPin=sha(b)});
reject('unsupported profile',f=>{f.m.profile='native';const b=Buffer.from(canonical(f.m));fs.writeFileSync(path.join(f.directory,'manifest.json'),b);f.manifestPin=sha(b)});
test('canonical duplicate key refused',()=>assert.throws(()=>readCanonical(Buffer.from('{"a":1,"a":1}'))));
test('non-ASCII, float, negative zero, sparse and accessor refused',()=>{for(const x of ['é',1.5,-0,[,1],{get a(){throw Error('must not invoke')}}])assert.throws(()=>canonical(x))});
test('portable paths traversal, case alias, reserved device refused',()=>{for(const p of ['../x','a/../b','CON','a\\b','a//b','manifest.json'])assert.throws(()=>createManifest('game','game',[{path:p,bytes:1,role:'protocol',sha256:'0'.repeat(64)}]))});
test('duplicate event ids refused',()=>assert.throws(()=>gameRecord('game',{},[{id:'dup',input:1,after:{}},{id:'dup',input:2,after:{}}])));
test('tampered, reordered and truncated event chain refused',t=>{let f=fixture(t);for(const alter of [h=>h.rows[0].after.score=9,h=>h.rows.reverse(),h=>h.rows.pop()]){let h=structuredClone(f.history);alter(h);assert.throws(()=>verifyGameHistory(h,f.headPin))}});
test('incorrect caller rule refused',t=>{const f=fixture(t);assert.throws(()=>inspectRecordedGame({...f,transition:()=>({score:99})}))});
test('no native upgrade from portable recording',async t=>{const f=fixture(t);await assert.rejects(()=>verifyRecordedNativeRng({...f,actionId:'a'}),/native evidence required/);await assert.rejects(()=>verifyRecordedNativeRng({...f,actionId:'missing'}),/absent/)});
test('unbound native receipt rejected before gate',async t=>{const f=fixture(t);await assert.rejects(()=>verifyRecordedNativeRng({...f,actionId:'a',native:{action:{world:'test.game',actionId:'a'},policy:{},receiptBytes:Buffer.from('r'),packageBytes:Buffer.from('p')}}),/not exactly recorded/)});
test('rehashed modified final output still refused',t=>{const f=fixture(t);const b=Buffer.from('{"score":9}');fs.writeFileSync(path.join(f.directory,'result.json'),b);const a=f.m.artifacts.find(x=>x.path==='result.json');a.bytes=b.length;a.sha256=sha(b);const mb=Buffer.from(canonical(f.m));fs.writeFileSync(path.join(f.directory,'manifest.json'),mb);assert.throws(()=>inspectRecordedGame({...f,manifestPin:sha(mb)}),/not bound/)});
