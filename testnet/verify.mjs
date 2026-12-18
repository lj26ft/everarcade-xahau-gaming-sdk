import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {canonical,digest} from '../src/index.mjs';
const path=process.argv[2];
if(!path)throw Error('usage: node testnet/verify.mjs evidence.json [--recheck-rpc]');
const b=JSON.parse(readFileSync(path,'utf8'));
const hookHash=createHash('sha512').update(readFileSync(new URL('../hooks/game.wasm',import.meta.url))).digest('hex').slice(0,64).toUpperCase();
assert.equal(b.network,21338);assert.equal(b.hookHash,hookHash);
const expected=[
 ['fund disposable player','tesSUCCESS'],['mint URI token','tesSUCCESS'],['install hook','tesSUCCESS'],
 ['native RNG','tesSUCCESS'],['duplicate RNG denied','tecHOOK_REJECTED'],['foreign operator denied','tecHOOK_REJECTED'],
 ['asset revision 1','tesSUCCESS'],['asset revision 2','tesSUCCESS'],['asset stale revision denied','tecHOOK_REJECTED'],
 ['XP progression','tesSUCCESS'],['XP over cap denied','tecHOOK_REJECTED'],['reward authorization','tesSUCCESS'],
 ['wrong amount denied','tecHOOK_REJECTED'],['reward settlement','tesSUCCESS'],['double payout denied','tecHOOK_REJECTED']
];
const reasons={'duplicate RNG denied':'EVENT_USED','foreign operator denied':'OPERATOR_ONLY','asset revision 1':'ASSET_RECORDED','asset revision 2':'ASSET_RECORDED','asset stale revision denied':'ASSET_REVISION','XP progression':'XP_RECORDED','XP over cap denied':'XP_CAP','reward authorization':'CLAIM_AUTHORIZED','wrong amount denied':'CLAIM_MISMATCH','reward settlement':'CLAIM_PAID','double payout denied':'CLAIM_ABSENT_OR_USED'};
assert.equal(b.status,'PASS','incomplete evidence, not a pass');assert.equal(b.cases.length,expected.length);
let last=0;const seen=new Set(),events=[];
function rpc(method,params){
 const p=spawnSync('curl',['-fsS','--connect-timeout','8','--max-time','20','-H','Content-Type: application/json','--data-binary','@-','https://xahau-test.net/'],{input:JSON.stringify({method,params:[params]}),encoding:'utf8',maxBuffer:8*1024*1024});
 if(p.status!==0)throw Error('RPC transport failed');const r=JSON.parse(p.stdout).result;assert(r&&!r.error);return r;
}
const live=process.argv.includes('--recheck-rpc');if(live)assert.equal(rpc('server_info',{}).info.network_id,21338);
for(const [index,c] of b.cases.entries()){
 assert.deepEqual([c.label,c.result],expected[index]);assert.equal(c.validated,true);
 assert.match(c.hash,/^[A-F0-9]{64}$/);assert(!seen.has(c.hash));seen.add(c.hash);
 assert(Number.isSafeInteger(c.ledger_index)&&c.ledger_index>=last);last=c.ledger_index;
 assert.equal(c.transaction.hash,c.hash);assert.equal(c.transaction.NetworkID,21338);
 assert.equal(c.meta.TransactionResult,c.result);
 if(live){const r=rpc('tx',{transaction:c.hash,binary:false});assert.equal(r.validated,true);assert.equal(r.hash,c.hash);assert.equal(r.ledger_index,c.ledger_index);assert.equal(canonical(r.meta),canonical(c.meta));}
 if(index>=3){const h=c.meta.HookExecutions?.map(x=>x.HookExecution).find(x=>x.HookHash===hookHash&&x.HookAccount===b.treasury);assert(h,'pinned execution missing');assert.equal(h.HookResult,c.result==='tesSUCCESS'?3:2);if(reasons[c.label])assert.equal(Buffer.from(h.HookReturnString,'hex').toString(),reasons[c.label],c.label+' reason');if(c.label==='native RNG'){assert.match(c.meta.RandomData,/^[A-F0-9]{64}$/);const bytes=Buffer.from(h.HookReturnString,'hex');assert.equal(bytes.length,5);assert.equal(bytes[0],1);assert.equal(bytes.readUInt32BE(1),b.draw);assert(b.draw<100);}events.push({label:c.label,hash:c.hash,ledger:c.ledger_index,result:c.result,returnString:h.HookReturnString,blob:c.transaction.Blob??null,amount:c.transaction.Amount??null});}
}
const mint=b.cases[1].meta.AffectedNodes.find(x=>x.CreatedNode?.LedgerEntryType==='URIToken')?.CreatedNode;assert.equal(mint.LedgerIndex,b.token);assert.equal(mint.NewFields?.Owner??mint.NewFields?.Issuer,b.treasury);
const paid=b.cases[13];assert.equal(paid.transaction.Destination,b.player);assert.equal(paid.transaction.Amount,'12500');assert.equal(paid.meta.delivered_amount??paid.meta.DeliveredAmount,'12500');
const root=digest('xahau-testnet-transcript-draft',{network:b.network,hookHash:b.hookHash,treasury:b.treasury,token:b.token,events});
console.log(JSON.stringify({status:'PASS',mode:live?'RPC_RECHECK_NOT_INDEPENDENT_LEDGER_PROOF':'RECORDED_EVIDENCE_CONSISTENCY_ONLY',root,events:events.length},null,2));
