/** Fixture-only trust profile. No native consensus verification, custody or dispatch. */
import {createHash,createPublicKey,verify} from 'node:crypto';
import {canonical,digest,config,genesis,request,applyEvidence,stateRoot} from './index.mjs';
import {nativeEventId,TESTNET_NETWORK_ID} from './testnet-wire.mjs';
export const TRUST_VERSION='evr-xahau-trust-preview/1';
export const TRUST_MODE='OFFLINE_FIXTURE_ONLY';
export const TESTED_HOOK='9CD7880688FE9A4EF3A0C61F1631662E95A0518364D9E70FE15011CF20EB9050';
const check=(ok,why)=>{if(!ok)throw Error(why)};
const exact=(o,k)=>{canonical(o);check(o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x)),'schema mismatch');};
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(s);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const key=pem=>{check(typeof pem==='string'&&pem.length<=256,'key encoding');const k=createPublicKey(pem);check(k.asymmetricKeyType==='ed25519','only Ed25519 fixture keys');return k};
const sha=b=>createHash('sha256').update(b).digest('hex');
const keyId=k=>sha(k.export({type:'spki',format:'der'}));
export const packageDigest=bytes=>sha(bytes);
export const profileDigest=p=>digest(TRUST_VERSION+'/profile',p);
export const worldClaimBytes=c=>Buffer.from(canonical([TRUST_VERSION+'/world-action',c]));
export function admit(profile,pin,packageBytes){
  exact(profile,['version','mode','world','packageHash','runtimeHash','owner','policyId','epoch','initialWorldRoot','worldVerifierKey','adapterConfig','network','hook','maxActions','maxTotalRewardDrops']);
  check(profile.version===TRUST_VERSION&&profile.mode===TRUST_MODE,'native mode not implemented');
  check(hex(pin)&&profileDigest(profile)===pin,'untrusted profile');
  check(Buffer.isBuffer(packageBytes)||packageBytes instanceof Uint8Array,'package bytes required');
  check(hex(profile.packageHash)&&packageDigest(packageBytes)===profile.packageHash,'package digest');
  check(hex(profile.runtimeHash)&&hex(profile.initialWorldRoot)&&id(profile.owner)&&id(profile.world)&&id(profile.policyId)&&int(profile.epoch,1,0xffffffff),'profile scope');
  check(profile.network===TESTNET_NETWORK_ID&&profile.hook===TESTED_HOOK,'network/Hook pin');
  check(int(profile.maxActions,1,1000)&&int(profile.maxTotalRewardDrops,0,100000000),'aggregate limit');
  const c=config(profile.adapterConfig);
  check(c.packageHash===profile.packageHash&&c.world===profile.world,'adapter scope');
  check(c.maxRewardDrops<=100000&&c.maxXpDelta<=100,'cap exceeds Hook');
  check(keyId(key(profile.worldVerifierKey))!==keyId(key(c.authorityPublicKey)),'separate trust roles required');
  return {status:'ADMITTED_FIXTURE_ONLY',profileHash:pin,packageHash:profile.packageHash,owner:profile.owner,world:profile.world,native:'NOT_RUN',effects:0};
}
export function worldClaim(profile,pin,state,previousWorldRoot,action){
  exact(action,['actionId','worldReceipt','beforeWorldRoot','afterWorldRoot','kind','player','payload']);
  check(id(action.actionId)&&hex(action.worldReceipt)&&hex(action.afterWorldRoot)&&action.beforeWorldRoot===previousWorldRoot,'world action/root scope');
  const eventId=nativeEventId({world:profile.world,packageHash:profile.packageHash,worldReceipt:action.worldReceipt,actionId:action.actionId,kind:action.kind,payload:action.payload});
  const r=request(profile.adapterConfig,state,{...action,eventId});
  return {mode:TRUST_MODE,purpose:'fixture-world-action',audience:TRUST_VERSION,profileHash:pin,owner:profile.owner,runtimeHash:profile.runtimeHash,policyId:profile.policyId,epoch:profile.epoch,
    actionId:action.actionId,beforeWorldRoot:action.beforeWorldRoot,afterWorldRoot:action.afterWorldRoot,request:r};
}
// Host must supply the trusted profile pin and trusted checkpoint out-of-band.
export function verifyReplay(profile,pin,packageBytes,entries,expectedHead){
  const admission=admit(profile,pin,packageBytes);
  check(Array.isArray(entries)&&entries.length<=profile.maxActions,'action count limit');
  exact(expectedHead,['sequence','adapterRoot','worldRoot']);
  check(int(expectedHead.sequence,0,profile.maxActions)&&hex(expectedHead.adapterRoot)&&hex(expectedHead.worldRoot),'trusted head required');
  check(entries.length===expectedHead.sequence,'checkpoint sequence');
  let state=genesis(profile.adapterConfig),worldRoot=profile.initialWorldRoot,total=0;
  const seen=new Set(),seenReceipts=new Set(),receipts=[],worldKey=key(profile.worldVerifierKey);
  for(const entry of entries){
    exact(entry,['action','worldProof','chainProof']);exact(entry.worldProof,['claim','signature']);
    const claim=worldClaim(profile,pin,state,worldRoot,entry.action);
    check(!seen.has(claim.actionId),'duplicate action');
    check(!seenReceipts.has(entry.action.worldReceipt),'duplicate world receipt');
    check(canonical(claim)===canonical(entry.worldProof.claim),'world claim scope or payload mismatch');
    const sig=entry.worldProof.signature;
    check(typeof sig==='string'&&/^[a-f0-9]{128}$/.test(sig)&&verify(null,worldClaimBytes(claim),worldKey,Buffer.from(sig,'hex')),'world verifier signature');
    if(claim.request.kind==='settlement'){total+=claim.request.payload.drops;check(total<=profile.maxTotalRewardDrops,'aggregate reward budget');}
    const r=applyEvidence(profile.adapterConfig,state,claim.request,entry.chainProof);
    state=r.state;worldRoot=claim.afterWorldRoot;seen.add(claim.actionId);seenReceipts.add(entry.action.worldReceipt);receipts.push(r.receipt);
  }
  const adapterRoot=stateRoot(state);
  check(adapterRoot===expectedHead.adapterRoot&&worldRoot===expectedHead.worldRoot,'checkpoint roots');
  return {admission,mode:TRUST_MODE,status:'PASS_FIXTURE_REPLAY',adapterRoot,worldRoot,sequence:state.sequence,totalRewardDrops:total,state,receipts,effects:0,native:'NOT_RUN'};
}
