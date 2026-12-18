import {genesis,request,applyEvidence,digest,stateRoot} from '../src/index.mjs';
import {fixturePublicKey,simulate} from '../src/sandbox.mjs';
export const config={world:'demo.ranger',packageHash:digest('demo-package','ranger-v1'),authorityPublicKey:fixturePublicKey,maxRewardDrops:1000000,maxXpDelta:100,treasury:'fixture-treasury',issuer:'fixture-issuer'};
export const token=digest('fixture-token','ranger');
export const operations=[
  {kind:'rng',payload:{sides:100}},
  {kind:'asset',payload:{token,metadataHash:digest('metadata',{class:'ranger',level:1}),revision:1}},
  {kind:'progression',payload:{token,xpDelta:25,revision:1}},
  {kind:'asset',payload:{token,metadataHash:digest('metadata',{class:'ranger',level:2}),revision:2}},
  {kind:'settlement',payload:{rewardId:'quest-1',drops:12500}}
];
export function scenario(){
  let state=genesis(config); const log=[];
  for(const [i,op] of operations.entries()){
    const r=request(config,state,{...op,player:'fixture-alice',eventId:'event-'+i,worldReceipt:digest('mock-world-receipt',i)});
    const signed=simulate(r,config);
    const next=applyEvidence(config,state,r,signed);
    log.push({request:r,signed,receipt:next.receipt}); state=next.state;
  }
  return {config,log,expectedRoot:stateRoot(state),state};
}
