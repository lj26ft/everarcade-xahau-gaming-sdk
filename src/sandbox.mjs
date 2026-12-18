import { createPrivateKey,createPublicKey,sign } from 'node:crypto';
import { VERSION,MODE,digest,evidenceBytes,requestId } from './index.mjs';
// Public deterministic test key. Never use for real credentials or a real network.
const DER_PREFIX='302e020100300506032b657004220420';
const key=createPrivateKey({key:Buffer.from(DER_PREFIX+'42'.repeat(32),'hex'),format:'der',type:'pkcs8'});
export const fixturePublicKey=createPublicKey(key).export({format:'pem',type:'spki'}).toString();
export function signFixture(evidence) {
  return {evidence:structuredClone(evidence),signature:sign(null,evidenceBytes(evidence),key).toString('hex')};
}
export function simulate(r,c) {
  const p=r.payload;
  let outcome;
  switch(r.kind){
    case 'rng': {
      // Rejection sampling of deterministic fixture hashes, NOT Xahau entropy.
      const limit=(1n<<256n)-((1n<<256n)%BigInt(p.sides));
      let i=0,v;
      do { v=BigInt('0x'+digest('mock-draw',[requestId(r),i++])); } while(v>=limit);
      outcome={value:Number(v%BigInt(p.sides)),entropyBps:10000};break;
    }
    case 'asset': outcome={token:p.token,owner:r.player,issuer:c.issuer,metadataHash:p.metadataHash,revision:p.revision}; break;
    case 'progression': outcome={token:p.token,owner:r.player,xpDelta:p.xpDelta,revision:p.revision};break;
    case 'settlement': outcome={rewardId:p.rewardId,destination:r.player,treasury:c.treasury,drops:p.drops};break;
    default:throw new Error('unknown fixture kind');
  }
  return signFixture({version:VERSION,mode:MODE,requestId:requestId(r),txId:digest('fixture-tx',requestId(r)),ledger:r.sequence,validated:true,result:'tesSUCCESS',outcome});
}
