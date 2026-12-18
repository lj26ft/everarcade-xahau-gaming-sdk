import {trustScenario,replayScenario} from './trust-scenario.mjs';
const f=trustScenario(),r=replayScenario(f);
console.log(JSON.stringify({mode:r.mode,status:r.status,profileHash:f.pin,adapterRoot:r.adapterRoot,worldRoot:r.worldRoot,sequence:r.sequence,totalRewardDrops:r.totalRewardDrops,effects:r.effects,native:r.native},null,2));
