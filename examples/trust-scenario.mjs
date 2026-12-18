import {createPrivateKey,createPublicKey,sign} from 'node:crypto';
import {digest,genesis,applyEvidence,stateRoot} from '../src/index.mjs';
import {fixturePublicKey,simulate} from '../src/sandbox.mjs';
import {TRUST_VERSION,TRUST_MODE,TESTED_HOOK,packageDigest,profileDigest,worldClaimBytes,worldClaim,verifyReplay} from '../src/trust.mjs';
// Public fixture key, never use for real credentials.
const privateKey=createPrivateKey({key:Buffer.from('302e020100300506032b657004220420'+'43'.repeat(32),'hex'),format:'der',type:'pkcs8'});
export const fixtureWorldKey=createPublicKey(privateKey).export({format:'pem',type:'spki'}).toString();
export const signWorldFixture=claim=>({claim,signature:sign(null,worldClaimBytes(claim),privateKey).toString('hex')});
export function trustScenario({ops,overrides={}}={}){
 const packageBytes=Buffer.from('fixture only: ranger-v1'),packageHash=packageDigest(packageBytes);
 const profile={version:TRUST_VERSION,mode:TRUST_MODE,world:'fixture.ranger',packageHash,runtimeHash:digest('fixture-runtime','not native'),owner:'fixture-owner',policyId:'fixture-policy',epoch:1,initialWorldRoot:digest('fixture-world-root',0),worldVerifierKey:fixtureWorldKey,adapterConfig:{world:'fixture.ranger',packageHash,authorityPublicKey:fixturePublicKey,maxRewardDrops:100000,maxXpDelta:100,treasury:'fixture-treasury',issuer:'fixture-issuer'},network:21338,hook:TESTED_HOOK,maxActions:100,maxTotalRewardDrops:25000,...overrides};
 const pin=profileDigest(profile),token=digest('fixture-token','ranger');
 ops??=[{kind:'rng',payload:{sides:100}},{kind:'asset',payload:{token,metadataHash:digest('meta',1),revision:1}},{kind:'progression',payload:{token,revision:1,xpDelta:25}},{kind:'asset',payload:{token,metadataHash:digest('meta',2),revision:2}},{kind:'settlement',payload:{rewardId:'quest-1',drops:12500}}];
 let state=genesis(profile.adapterConfig),worldRoot=profile.initialWorldRoot;const entries=[];
 for(const [i,op] of ops.entries()){
   const action={...op,actionId:'action-'+i,player:'fixture-alice',worldReceipt:digest('fixture-receipt',i),beforeWorldRoot:worldRoot,afterWorldRoot:digest('fixture-world-root',i+1)};
   const claim=worldClaim(profile,pin,state,worldRoot,action),worldProof=signWorldFixture(claim),chainProof=simulate(claim.request,profile.adapterConfig);
   entries.push({action,worldProof,chainProof});state=applyEvidence(profile.adapterConfig,state,claim.request,chainProof).state;worldRoot=action.afterWorldRoot;
 }
 const head={sequence:state.sequence,adapterRoot:stateRoot(state),worldRoot};
 return {profile,pin,packageBytes,entries,head};
}
export const replayScenario=f=>verifyReplay(f.profile,f.pin,f.packageBytes,f.entries,f.head);
