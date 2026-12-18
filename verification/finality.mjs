/** Read-only validation proof checker. No wallet, network requests or submissions.
 * Verification is relative to an externally approved validator/manifest policy.
 */
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {digest} from '../src/index.mjs';
const require=createRequire(new URL('../testnet/package.json',import.meta.url));
const {decode,encode}=require('xahau-binary-codec');
const {verify}=require('xahau-keypairs');
const {decodeNodePublic}=require('xahau-address-codec');
const check=(b,m)=>{if(!b)throw Error(m)};
const hex=(s,n)=>typeof s==='string'&&s.length===n*2&&/^[0-9A-F]+$/.test(s);
const nodeKey=s=>Buffer.from(decodeNodePublic(s)).toString('hex').toUpperCase();
const sha=(tag,b)=>createHash('sha512').update(Buffer.from(tag,'hex')).update(b).digest('hex').slice(0,64).toUpperCase();
const validKey=k=>hex(k,33)&&['ED','02','03'].includes(k.slice(0,2));
const roundTrip=raw=>{check(typeof raw==='string'&&raw.length<=16384&&raw.length%2===0&&/^[0-9A-F]+$/.test(raw),'malformed object');const obj=decode(raw);check(encode(obj)===raw,'noncanonical object');return obj};
export const policyDigest=p=>digest('evr-xahau-validator-policy-v1',p);
export function verifyFinality(policy,{manifests,votes,ledgerHeader},expectedPolicyHash){
 check(typeof expectedPolicyHash==='string'&&policyDigest(policy)===expectedPolicyHash,'untrusted policy pin');
 check(policy?.network===21338&&Number.isSafeInteger(policy.ledgerIndex)&&policy.ledgerIndex>0&&hex(policy.ledgerHash,32),'invalid policy scope');
 check(Number.isSafeInteger(policy.minSigningTime)&&Number.isSafeInteger(policy.maxSigningTime)&&policy.minSigningTime<=policy.maxSigningTime,'missing time bounds');
 check(Array.isArray(policy.validators)&&policy.validators.length>=4&&policy.validators.length<=100,'validator set');
 check(Number.isSafeInteger(policy.quorum)&&policy.quorum>=Math.ceil(policy.validators.length*.8)&&policy.quorum<=policy.validators.length,'quorum policy');
 const roots=new Map();
 for(const v of policy.validators){const master=nodeKey(v.master);check(validKey(master)&&Number.isSafeInteger(v.manifestSequence)&&v.manifestSequence>=0&&v.manifestSequence<0xffffffff&&!roots.has(master),'master key or sequence');roots.set(master,v);}
 check(Array.isArray(manifests)&&manifests.length===roots.size,'missing manifests');
 const mapping=new Map(),seenSigning=new Set(),seenMaster=new Set();
 for(const raw of manifests){
  check(typeof raw==='string'&&raw.length<=22000&&Buffer.from(raw,'base64').toString('base64')===raw,'manifest encoding');
  const m=roundTrip(Buffer.from(raw,'base64').toString('hex').toUpperCase());
  const p=roots.get(m.PublicKey);check(p&&!seenMaster.has(m.PublicKey)&&m.Sequence===p.manifestSequence&&validKey(m.SigningPubKey)&&!seenSigning.has(m.SigningPubKey),'untrusted/revoked/duplicate manifest');
  const {Signature,MasterSignature,...body}=m;
  const data='4D414E00'+encode(body);
  check(typeof Signature==='string'&&typeof MasterSignature==='string'&&verify(data,Signature,m.SigningPubKey)&&verify(data,MasterSignature,m.PublicKey),'manifest signature');
  seenMaster.add(m.PublicKey);seenSigning.add(m.SigningPubKey);mapping.set(m.SigningPubKey,m.PublicKey);
 }
 check(hex(ledgerHeader,118),'header encoding');
 const bytes=Buffer.from(ledgerHeader,'hex');
 check(bytes.readUInt32BE(0)===policy.ledgerIndex&&sha('4C575200',bytes)===policy.ledgerHash,'ledger header mismatch');
 check(Array.isArray(votes)&&votes.length<=roots.size*4,'vote count');
 const signed=new Set();
 for(const raw of votes){
  const v=roundTrip(raw),master=mapping.get(v.SigningPubKey);
  check(master&&!signed.has(master),'untrusted or duplicate validator');
  check(v.LedgerHash===policy.ledgerHash&&v.LedgerSequence===policy.ledgerIndex,'vote ledger mismatch');
  check(Number.isInteger(v.Flags)&&(v.Flags&1)===1&&Number.isInteger(v.SigningTime)&&v.SigningTime>=policy.minSigningTime&&v.SigningTime<=policy.maxSigningTime,'partial or stale validation');
  const {Signature,...body}=v;
  check(typeof Signature==='string'&&verify('56414C00'+encode(body),Signature,v.SigningPubKey),'validation signature');
  signed.add(master);
 }
 check(signed.size>=policy.quorum,'insufficient quorum');
 return {status:'VALIDATOR_QUORUM_SIGNATURES_VERIFIED',networkPolicy:policy.network,ledgerIndex:policy.ledgerIndex,ledgerHash:policy.ledgerHash,transactionRoot:bytes.subarray(44,76).toString('hex').toUpperCase(),validators:signed.size,quorum:policy.quorum,trust:'RELATIVE_TO_CALLER_PINNED_VALIDATOR_MANIFEST_POLICY',worldBinding:'NOT_ESTABLISHED'};
}
const half=(tag,...parts)=>createHash('sha512').update(Buffer.from(tag,'hex')).update(Buffer.concat(parts)).digest().subarray(0,32);
function vl(b){
 const n=b.length;check(n>0&&n<=918744,'binary length');
 if(n<=192)return Buffer.concat([Buffer.from([n]),b]);
 if(n<=12480){const x=n-193;return Buffer.concat([Buffer.from([193+(x>>8),x&255]),b]);}
 const x=n-12481;return Buffer.concat([Buffer.from([241+(x>>16),(x>>8)&255,x&255]),b]);
}
function trie(items,depth=0){
 check(depth<64,'duplicate trie key');
 const children=Array.from({length:16},()=>[]);
 for(const item of items){const k=item.key[depth>>1];children[(depth%2===0?k>>4:k&15)].push(item);}
 return items.length?half('4D494E00',...children.map(g=>g.length===0?Buffer.alloc(32):g.length===1?g[0].hash:trie(g,depth+1))):Buffer.alloc(32);
}
export function verifyFinalizedTransaction(policy,proof,expectedPolicyHash,ledger,expectedTxId){
 const finality=verifyFinality(policy,proof,expectedPolicyHash);
 const r=ledger?.result;check(r?.ledger?.ledger_data===proof.ledgerHeader&&r.ledger_hash===finality.ledgerHash&&r.ledger_index===finality.ledgerIndex,'ledger scope');
 check(hex(expectedTxId,32),'target hash');const txs=r.ledger.transactions;
 check(Array.isArray(txs)&&txs.length>0&&txs.length<=10000,'transaction count');
 const items=[],seen=new Set();let target;
 for(const x of txs){
  check(x&&Object.keys(x).length===2&&typeof x.tx_blob==='string'&&typeof x.meta==='string'&&x.tx_blob.length<=1837488&&x.meta.length<=1837488&&x.tx_blob.length%2===0&&x.meta.length%2===0&&/^[0-9A-F]+$/.test(x.tx_blob)&&/^[0-9A-F]+$/.test(x.meta),'binary shape');
  const tx=Buffer.from(x.tx_blob,'hex'),meta=Buffer.from(x.meta,'hex'),key=half('54584E00',tx),id=key.toString('hex').toUpperCase();
  check(!seen.has(id),'duplicate transaction');seen.add(id);items.push({key,hash:half('534E4400',vl(tx),vl(meta),key)});
  if(id===expectedTxId)target=x;
 }
 check(trie(items).toString('hex').toUpperCase()===finality.transactionRoot,'transaction root mismatch');
 check(target,'target absent');return {status:'TRANSACTION_INCLUSION_AND_QUORUM_VERIFIED',finality,transactionId:expectedTxId,transaction:decode(target.tx_blob),metadata:decode(target.meta),worldBinding:'NOT_ESTABLISHED'};
}
