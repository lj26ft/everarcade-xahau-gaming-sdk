/** Experimental wire adapter: pure unsigned transaction construction.
 * Does not authorize a world action, validate ledger consensus, or submit.
 */
import {digest} from './index.mjs';
const requireValue=(ok,msg)=>{if(!ok)throw Error(msg)};
const hex=(v,n)=>{requireValue(typeof v==='string'&&v.length===n*2&&/^[a-fA-F0-9]+$/.test(v),'bad hex');return Buffer.from(v,'hex')};
const u32=n=>{requireValue(Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff,'bad uint32');const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
export const TESTNET_NETWORK_ID=21338;
export function nativeEventId({world,packageHash,worldReceipt,actionId,kind,payload}){
 requireValue([world,actionId,kind].every(s=>typeof s==='string'&&s.length>0&&s.length<=128),'bad event binding');
 hex(packageHash,32);hex(worldReceipt,32);
 return digest('evr-xahau-testnet-event-draft',{world,packageHash:packageHash.toLowerCase(),worldReceipt:worldReceipt.toLowerCase(),actionId,kind,payload}).toUpperCase();
}
export function encodeNativeBlob(kind,eventId,p){
 const id=hex(eventId,32);let parts;
 switch(kind){
 case 'rng':requireValue(p.sides>=2&&p.sides<=1000000,'rng sides');parts=[Buffer.from([1]),id,u32(p.sides)];break;
 case 'asset':requireValue(p.revision>=1,'asset revision');parts=[Buffer.from([2]),id,hex(p.token,32),u32(p.revision),hex(p.metadataHash,32)];break;
 case 'progression':requireValue(p.revision>=1&&p.xpDelta>=1&&p.xpDelta<=100,'progression bound');parts=[Buffer.from([3]),id,hex(p.token,32),u32(p.revision),u32(p.xpDelta)];break;
 case 'settlement':requireValue(p.drops>=1&&p.drops<=100000,'reward cap');parts=[Buffer.from([4]),id,hex(p.destinationAccountId,20),u32(p.drops)];break;
 default:throw Error('unknown operation');
 }
 return Buffer.concat(parts).toString('hex').toUpperCase();
}
export function buildTestnetInvoke({operator,world,packageHash,worldReceipt,actionId,kind,payload}){
 requireValue(typeof operator==='string'&&/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(operator),'operator syntax');
 const eventId=nativeEventId({world,packageHash,worldReceipt,actionId,kind,payload});
 return {status:'UNSIGNED_TESTNET_ONLY',eventId,transaction:{TransactionType:'Invoke',Account:operator,NetworkID:TESTNET_NETWORK_ID,Blob:encodeNativeBlob(kind,eventId,payload)}};
}
export function extractRngCandidate(response,{txHash,hookHash,operator,blob}){
 requireValue(response.validated===true&&response.hash===txHash&&response.NetworkID===TESTNET_NETWORK_ID&&response.TransactionType==='Invoke'&&response.Account===operator&&response.Blob===blob,'wrong transaction scope');
 requireValue(response.meta?.TransactionResult==='tesSUCCESS','not successful');
 const b=hex(blob,37);requireValue(b[0]===1,'not RNG request');hex(response.meta.RandomData,32);
 const h=response.meta.HookExecutions?.map(x=>x.HookExecution).filter(x=>x.HookHash===hookHash&&x.HookAccount===operator&&x.HookResult===3);
 requireValue(h?.length===1,'ambiguous/missing Hook execution');
 const data=hex(h[0].HookReturnString,5);requireValue(data[0]===1&&data.readUInt32BE(1)<b.readUInt32BE(33),'RNG result invalid');
 return {mode:'UNVERIFIED_RPC_CANDIDATE',network:TESTNET_NETWORK_ID,txHash,hookHash,ledger:response.ledger_index,eventId:b.subarray(1,33).toString('hex').toUpperCase(),value:data.readUInt32BE(1),sides:b.readUInt32BE(33),randomData:response.meta.RandomData};
}
