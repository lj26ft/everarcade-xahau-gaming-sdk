import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyFinality,verifyFinalizedTransaction,policyDigest} from '../finality.mjs';
import {verifyFactoryRngEvidence,factoryPolicyDigest} from '../factory-gate.mjs';
const j=n=>JSON.parse(readFileSync(new URL('../evidence/'+n+'.json',import.meta.url)));
const pin='59df5502b72bc32dc25ec5f43260b78157cdeaa2003935bc82deaa332fb827e1';
const f=()=>({p:j('finality-policy'),e:j('finality-proof'),l:j('current-ledger'),target:j('current-ledger-inclusion').transaction_id});
const run=x=>verifyFinalizedTransaction(x.p,x.e,pin,x.l,x.target);
test('real distinct 4/4 signed validations and manifest signatures plus transaction tree',()=>{const r=run(f());assert.equal(r.finality.validators,4);assert.equal(r.status,'TRANSACTION_INCLUSION_AND_QUORUM_VERIFIED');assert.equal(r.worldBinding,'NOT_ESTABLISHED')});
const mutate=s=>(s[0]==='A'?'B':'A')+s.slice(1);
for(const [name,change] of [
 ['wrong policy',x=>x.p.quorum=3],['insufficient votes',x=>x.e.votes.pop()],['duplicate vote',x=>x.e.votes[1]=x.e.votes[0]],['altered vote',x=>x.e.votes[0]=mutate(x.e.votes[0])],['wrong manifest',x=>x.e.manifests[0]=x.e.manifests[1]],['missing manifest',x=>x.e.manifests.pop()],['corrupted manifest',x=>x.e.manifests[0]=mutate(x.e.manifests[0])],['tampered header',x=>x.e.ledgerHeader=mutate(x.e.ledgerHeader)],['wrong ledger',x=>x.l.result.ledger_index++],['tampered metadata',x=>x.l.result.ledger.transactions[0].meta=mutate(x.l.result.ledger.transactions[0].meta)],['tampered transaction',x=>x.l.result.ledger.transactions[0].tx_blob=mutate(x.l.result.ledger.transactions[0].tx_blob)],['omitted transaction',x=>x.l.result.ledger.transactions.pop()],['duplicate transaction',x=>x.l.result.ledger.transactions.push(x.l.result.ledger.transactions[0])],['absent tx',x=>x.target='0'.repeat(64)]
])test('refuse '+name,()=>{const x=f();change(x);assert.throws(()=>run(x))});
test('even re-pinned revoked or wrong manifest sequence rejected',()=>{const x=f();x.p.validators[0].manifestSequence=4;assert.throws(()=>verifyFinality(x.p,x.e,policyDigest(x.p)),/manifest/)});
test('even re-pinned stale signing interval rejected',()=>{const x=f();x.p.minSigningTime=850945429;assert.throws(()=>verifyFinality(x.p,x.e,policyDigest(x.p)),/stale/)});
test('Factory refuses missing native approval, no quorum-only bypass',()=>{const p={mode:'OFFLINE_FIXTURE_ONLY'};assert.throws(()=>verifyFactoryRngEvidence({policy:p,expectedPolicyHash:factoryPolicyDigest(p)}),/approved host/)});
test('Factory refuses untrusted policy',()=>{assert.throws(()=>verifyFactoryRngEvidence({policy:{mode:'NATIVE_APPROVED'},expectedPolicyHash:'0'.repeat(64)}),/policy/)});
