import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {canonical} from '../src/index.mjs';
import {trustScenario,replayScenario} from '../examples/trust-scenario.mjs';
import {profileDigest,verifyReplay} from '../src/trust.mjs';
import {buildTestnetInvoke,encodeNativeBlob,extractRngCandidate} from '../src/testnet-wire.mjs';
const refuse=(name,change,re)=>test(name,()=>{const f=trustScenario();change(f);assert.throws(()=>replayScenario(f),re)});
test('five fixture actions, separate authority, deterministic replay and zero dispatch',()=>{const a=replayScenario(trustScenario()),b=replayScenario(trustScenario());assert.deepEqual(a,b);assert.equal(a.sequence,5);assert.equal(a.totalRewardDrops,12500);assert.equal(a.state.players[0].xp,25);assert.equal(a.state.assets[0].revision,2);assert.equal(a.effects,0);assert.equal(a.native,'NOT_RUN');});
refuse('foreign package bytes',f=>f.packageBytes=Buffer.from('wrong'),/package digest/);
refuse('foreign profile pin',f=>f.pin='0'.repeat(64),/untrusted profile/);
refuse('changed owner',f=>f.profile.owner='attacker',/untrusted profile/);
refuse('runtime substitution despite new profile pin',f=>{f.profile.runtimeHash='a'.repeat(64);f.pin=profileDigest(f.profile)},/world claim/);
refuse('policy substitution despite new profile pin',f=>{f.profile.policyId='downgrade';f.pin=profileDigest(f.profile)},/world claim/);
refuse('authority epoch substitution',f=>{f.profile.epoch=2;f.pin=profileDigest(f.profile)},/world claim/);
refuse('wrong network even if pinned',f=>{f.profile.network=0;f.pin=profileDigest(f.profile)},/network/);
refuse('wrong Hook even if pinned',f=>{f.profile.hook='A'.repeat(64);f.pin=profileDigest(f.profile)},/Hook/);
refuse('native mode rejected even if pinned',f=>{f.profile.mode='MAINNET';f.pin=profileDigest(f.profile)},/native mode/);
refuse('same signer for both roles',f=>{f.profile.worldVerifierKey=f.profile.adapterConfig.authorityPublicKey;f.pin=profileDigest(f.profile)},/separate trust/);
refuse('alternate algorithm refused',f=>{f.profile.worldVerifierKey=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).publicKey.export({format:'pem',type:'spki'}).toString();f.pin=profileDigest(f.profile)},/Ed25519/);
refuse('altered action receipt',f=>f.entries[0].action.worldReceipt='f'.repeat(64),/world claim/);
refuse('wrong initial world root',f=>f.entries[0].action.beforeWorldRoot='a'.repeat(64),/root scope/);
refuse('changed resulting world root',f=>f.entries[0].action.afterWorldRoot='a'.repeat(64),/world claim/);
refuse('wrong claim purpose',f=>f.entries[0].worldProof.claim.purpose='settle',/world claim/);
refuse('wrong claim audience',f=>f.entries[0].worldProof.claim.audience='other',/world claim/);
refuse('wrong claim signer',f=>f.entries[0].worldProof.signature='00'.repeat(64),/signature/);
refuse('wrong chain signer',f=>f.entries[0].chainProof.signature='00'.repeat(64),/signature/);
refuse('duplicate action',f=>{f.entries[1].action.actionId=f.entries[0].action.actionId},/duplicate action/);
refuse('duplicate world receipt',f=>{f.entries[1].action.worldReceipt=f.entries[0].action.worldReceipt},/duplicate world receipt/);
refuse('altered player',f=>f.entries[1].action.player='attacker',/world claim/);
refuse('altered payout',f=>f.entries[4].action.payload.drops=12501,/world claim/);
refuse('altered payout destination',f=>f.entries[4].action.player='attacker',/world claim/);
refuse('altered ledger result',f=>f.entries[0].chainProof.evidence.validated=false,/not successful/);
refuse('raw RPC not signed evidence',f=>f.entries[0].chainProof={validated:true},/fields/);
refuse('replay reordering',f=>f.entries.reverse(),/root scope/);
refuse('truncation refused',f=>f.entries.pop(),/checkpoint sequence/);
refuse('incorrect world checkpoint',f=>f.head.worldRoot='a'.repeat(64),/checkpoint roots/);
refuse('incorrect adapter checkpoint',f=>f.head.adapterRoot='a'.repeat(64),/checkpoint roots/);
test('aggregate reward budget refuses even correctly signed individual rewards',()=>{const ops=[{kind:'settlement',payload:{rewardId:'a',drops:12500}},{kind:'settlement',payload:{rewardId:'b',drops:12500}}];assert.throws(()=>replayScenario(trustScenario({ops,overrides:{maxTotalRewardDrops:20000}})),/aggregate reward budget/);});
test('aggregate action cap',()=>{assert.throws(()=>replayScenario(trustScenario({overrides:{maxActions:4}})),/action count/);});
test('checkpoint mandatory',()=>{const f=trustScenario();assert.throws(()=>verifyReplay(f.profile,f.pin,f.packageBytes,f.entries,undefined));});
test('canonical rejects getters without invoking them',()=>{let called=false;const o={get x(){called=true;return 1}};assert.throws(()=>canonical(o),/accessor/);assert.equal(called,false);});
test('canonical rejects hidden/symbol properties and array side-properties',()=>{const v={a:1};Object.defineProperty(v,'hidden',{value:1});assert.throws(()=>canonical(v));assert.throws(()=>canonical({[Symbol()]:2}));const a=[1];a.extra=1;assert.throws(()=>canonical(a));});
test('canonical rejects sparse arrays, negative zero, cycles and deep values',()=>{const a=[];a.push(a);assert.throws(()=>canonical(a),/cyclic/);assert.throws(()=>canonical(Array(2)));assert.throws(()=>canonical(-0));let x=0;for(let i=0;i<70;i++)x=[x];assert.throws(()=>canonical(x),/depth/);});
test('wire rejects extra fields, string/fractional amounts, over-cap and bad hex',()=>{const id='aa'.repeat(32);for(const p of [{sides:'6'},{sides:2.1},{sides:1},{sides:1000001},{sides:6,extra:true}])assert.throws(()=>encodeNativeBlob('rng',id,p));assert.throws(()=>encodeNativeBlob('settlement',id,{destinationAccountId:'gg'.repeat(20),drops:1}));});
const record=JSON.parse(readFileSync(new URL('../testnet/evidence/complete-testnet-run.json',import.meta.url)));
function recorded(){const c=record.cases[3];return {response:{...structuredClone(c.transaction),validated:c.validated,meta:structuredClone(c.meta),ledger_index:c.ledger_index},scope:{txHash:c.hash,hookHash:record.hookHash,operator:record.treasury,blob:c.transaction.Blob}};}
test('genuine recorded chain RNG remains unverified',()=>{const {response,scope}=recorded();const result=extractRngCandidate(response,scope);assert.equal(result.value,93);assert.equal(result.mode,'UNVERIFIED_RPC_CANDIDATE');});
for(const [name,mutate] of [
 ['invalid ledger index',r=>r.ledger_index=-1],['wrong network',r=>r.NetworkID=0],['foreign operator',r=>r.Account='rOther'],['failed transaction',r=>r.meta.TransactionResult='tecHOOK_REJECTED'],['missing RandomData',r=>delete r.meta.RandomData],
 ['duplicate successful execution',r=>r.meta.HookExecutions.push(structuredClone(r.meta.HookExecutions[0]))],
 ['ambiguous failed execution',r=>{const h=structuredClone(r.meta.HookExecutions[0]);h.HookExecution.HookResult=2;r.meta.HookExecutions.push(h);}],
 ['wrong Hook identity',r=>r.meta.HookExecutions[0].HookExecution.HookHash='00'.repeat(32)],
 ['out of range draw',r=>r.meta.HookExecutions[0].HookExecution.HookReturnString='0100000064']
])test('RPC red team: '+name,()=>{const {response,scope}=recorded();mutate(response);assert.throws(()=>extractRngCandidate(response,scope));});
test('event commitment separates payload, receipt, world and package',()=>{const base={operator:record.treasury,world:'a',packageHash:'11'.repeat(32),worldReceipt:'22'.repeat(32),actionId:'a',kind:'rng',payload:{sides:6}};const a=buildTestnetInvoke(base);for(const p of [{world:'b'},{packageHash:'33'.repeat(32)},{worldReceipt:'44'.repeat(32)},{actionId:'b'},{payload:{sides:7}}])assert.notEqual(buildTestnetInvoke({...base,...p}).eventId,a.eventId);});
test('seeded 256 single-nibble world-signature mutations fail closed',()=>{const f=trustScenario(),sig=f.entries[0].worldProof.signature;let seed=0xace123;for(let i=0;i<256;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%128;f.entries[0].worldProof.signature=sig.slice(0,j)+((parseInt(sig[j],16)+1)%16).toString(16)+sig.slice(j+1);assert.throws(()=>replayScenario(f),/signature/);}f.entries[0].worldProof.signature=sig;assert.equal(replayScenario(f).sequence,5);});
