import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(resolve(process.argv[2]??'testnet','package.json'));
const {decode}=require('xahau-binary-codec');
assert.equal(require('xahau-binary-codec/package.json').version,'2.3.1');
const rows=JSON.parse(readFileSync(new URL('./evidence/verified-ledgers.json',import.meta.url)));
const pins=JSON.parse(readFileSync(new URL('./evidence/provider-pins.json',import.meta.url)));
const source=JSON.parse(readFileSync(new URL('./evidence/selected-sdk-cases.json',import.meta.url)));
const results=[];
for(const [i,r] of rows.entries()){
 const p=pins[i], c=source.cases[i], t=decode(r.tx_blob),m=decode(r.meta);
 assert.equal(r.transaction_id,p.transaction_id);assert.equal(c.hash,p.transaction_id);assert.equal(t.NetworkID,21338);assert.equal(t.Account,source.treasury);
 assert.equal(m.TransactionResult,c.result);
 for(const k of Object.keys(t))assert.deepEqual(t[k],c.transaction[k],k);
 const h=m.HookExecutions.map(x=>x.HookExecution).filter(h=>h.HookHash===source.hookHash&&h.HookAccount===source.treasury);
 assert.equal(h.length,1);assert.equal(h[0].HookResult,c.result==='tesSUCCESS'?3:2);
 const original=c.meta.HookExecutions.map(x=>x.HookExecution).find(h=>h.HookHash===source.hookHash);
 assert.equal(h[0].HookReturnString,original.HookReturnString);
 let outcome={};
 if(p.label==='native RNG'){
   assert.equal(t.TransactionType,'Invoke');const blob=Buffer.from(t.Blob,'hex'),out=Buffer.from(h[0].HookReturnString,'hex');assert.equal(blob[0],1);assert.equal(out[0],1);assert.equal(out.length,5);assert.equal(blob.length,37);
   assert.equal(m.RandomData,c.meta.RandomData);const sides=blob.readUInt32BE(33),draw=out.readUInt32BE(1);assert(sides>=2&&sides<=1000000&&draw<sides);outcome={draw,sides};
 }else if(p.label==='asset revision 2'||p.label==='XP progression'){
   const b=Buffer.from(t.Blob,'hex');assert.equal(b.subarray(33,65).toString('hex').toUpperCase(),source.token);
   if(p.label==='asset revision 2'){assert.equal(b[0],2);assert.equal(b.length,101);assert.equal(b.readUInt32BE(65),2);outcome={revision:2,metadataHash:b.subarray(69).toString('hex').toUpperCase()};}
   else{assert.equal(b[0],3);assert.equal(b.length,73);assert.equal(b.readUInt32BE(65),1);assert.equal(b.readUInt32BE(69),25);outcome={revision:1,xpDelta:25};}
 }else{
   assert.equal(t.TransactionType,'Payment');assert.equal(t.Destination,source.player);assert.equal(t.Amount,'12500');assert.equal((t.Flags??0)&0x00020000,0);assert(!t.SendMax&&!t.DeliverMin&&!t.Paths);
   const nodes=m.AffectedNodes.map(x=>x.ModifiedNode).filter(x=>x?.LedgerEntryType==='AccountRoot'&&x.FinalFields.Account===source.player);
   if(p.label==='reward settlement'){assert.equal(nodes.length,1);const delta=BigInt(nodes[0].FinalFields.Balance)-BigInt(nodes[0].PreviousFields.Balance);assert.equal(delta,12500n);outcome={destination:t.Destination,receivedDrops:String(delta),invoice:t.InvoiceID};}
   else{assert.equal(nodes.length,0);outcome={destination:t.Destination,rejected:true,invoice:t.InvoiceID};}
 }
 results.push({label:p.label,transaction:r.transaction_id,ledger:r.ledger_index,result:m.TransactionResult,...outcome});
}
assert.equal(results[3].invoice,results[4].invoice);
console.log(JSON.stringify({status:'BINARY_OUTCOMES_MATCH_RECORDED_SDK',codec:'xahau-binary-codec@2.3.1',results,consensusFinality:'NOT_ESTABLISHED',worldBinding:'NOT_ESTABLISHED'},null,2));
