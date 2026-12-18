import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,run} from '../recheck-history.mjs';
import {verifyHistoricalTransactions} from '../finality.mjs';
const corrupt=(s,i=100)=>s.slice(0,i)+(s[i]==='A'?'B':'A')+s.slice(i+1);
test('historical real quorum ancestry and all fifteen original transactions',()=>{
 const r=run();assert.equal(r.headerLinks,1862);assert.equal(r.transactions.length,15);
 assert.equal(r.anchor.validators,4);assert.equal(r.worldBinding,'NOT_ESTABLISHED');assert.equal(r.historicalVoteStatus,'NOT_CAPTURED');
});
for(const [label,mutate] of [
 ['anchor mismatch',f=>f.ancestry.anchorIndex++],
 ['truncated ancestry',f=>f.ancestry.headers.pop()],
 ['omitted middle header',f=>f.ancestry.headers.splice(300,1)],
 ['reordered headers',f=>[f.ancestry.headers[5],f.ancestry.headers[6]]=[f.ancestry.headers[6],f.ancestry.headers[5]]],
 ['mutated oldest header',f=>f.ancestry.headers[1861]=corrupt(f.ancestry.headers[1861])],
 ['mutated middle header',f=>f.ancestry.headers[400]=corrupt(f.ancestry.headers[400])],
 ['substituted same index header',f=>f.ancestry.headers[0]=f.ancestry.headers[1]],
 ['untrusted anchor',f=>f.proof.votes.pop()],
 ['historical wrong ledger hash',f=>f.cases[0].ledger.result.ledger_hash='A'.repeat(64)],
 ['historical altered metadata',f=>f.cases[2].ledger.result.ledger.transactions[0].meta=corrupt(f.cases[2].ledger.result.ledger.transactions[0].meta,2)],
 ['historical altered transaction',f=>f.cases[3].ledger.result.ledger.transactions[0].tx_blob=corrupt(f.cases[3].ledger.result.ledger.transactions[0].tx_blob,2)],
 ['historical omitted transaction',f=>f.cases[3].ledger.result.ledger.transactions.pop()],
 ['target absent',f=>f.cases[3].transactionId='A'.repeat(64)],
 ['duplicate case',f=>f.cases.push(f.cases[0])],
 ['case outside ancestry',f=>f.cases[0].index=15036527],
 ['fake provider validation with corrupt header',f=>{f.cases[0].ledger.result.validated=true;f.cases[0].ledger.result.ledger.ledger_data=corrupt(f.cases[0].ledger.result.ledger.ledger_data)}],
])test('reject '+label,()=>{const f=fixture();mutate(f);assert.throws(()=>run(f));});
test('untrusted policy rejected even with intact ancestry',()=>{const f=fixture();assert.throws(()=>verifyHistoricalTransactions(f.policy,f.proof,'0'.repeat(64),f.ancestry,f.cases),/policy/);});
