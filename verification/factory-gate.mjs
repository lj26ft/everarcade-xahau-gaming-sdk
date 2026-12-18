/**
 * External read-only Factory admission interface. One RNG action only; never
 * signs, submits or updates world state. The independently authorized native
 * replay attestation is mandatory; no fixture or RPC-only bypass.
 */
import {createHash,createPublicKey,verify} from 'node:crypto';
import {canonical,digest} from '../src/index.mjs';
import {buildTestnetInvoke,extractRngCandidate} from '../src/testnet-wire.mjs';
import {verifyFinalizedTransaction} from './finality.mjs';
const check=(b,m)=>{if(!b)throw Error(m)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const ishash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
export const factoryPolicyDigest=p=>digest('evr-factory-admission-policy-v1',p);
export const nativeAttestationBytes=a=>Buffer.from(canonical(['evr-factory-native-replay-attestation-v1',a]));
export function verifyFactoryRngEvidence({policy,expectedPolicyHash,packageBytes,receiptBytes,action,attestation,chainPolicy,chainProof,ledger,transactionId}){
 check(factoryPolicyDigest(policy)===expectedPolicyHash,'Factory policy not pinned');
 check(policy?.mode==='NATIVE_APPROVED'&&policy.nativeReplayApproval==='APPROVED'&&ishash(policy.hostBinarySha256)&&ishash(policy.packageHash)&&ishash(policy.chainPolicyHash),'approved host/artifact pins required');
 check(typeof policy.world==='string'&&typeof policy.owner==='string'&&typeof policy.jobId==='string'&&typeof policy.authorityPolicy==='string'&&Number.isSafeInteger(policy.epoch)&&policy.epoch>0,'approval scope required');
 check(Buffer.isBuffer(packageBytes)&&Buffer.isBuffer(receiptBytes)&&sha(packageBytes)===policy.packageHash&&receiptBytes.length>0,'package/receipt bytes');
 check(action?.kind==='rng'&&action.world===policy.world&&action.owner===policy.owner&&action.jobId===policy.jobId&&typeof action.actionId==='string'&&action.actionId.length>0,'wrong Factory action scope');
 const receiptHash=sha(receiptBytes);
 const expected={version:'evr-factory-native-replay-attestation-v1',result:'NATIVE_REPLAY_VERIFIED',world:policy.world,owner:policy.owner,jobId:policy.jobId,authorityPolicy:policy.authorityPolicy,epoch:policy.epoch,hostBinarySha256:policy.hostBinarySha256,packageHash:policy.packageHash,receiptHash,actionHash:digest('factory-action',action)};
 check(attestation&&canonical(attestation.claim)===canonical(expected),'native replay attestation scope');
 const k=createPublicKey(policy.nativeVerifierKey);
 check(k.asymmetricKeyType==='ed25519'&&typeof attestation.signature==='string'&&/^[0-9a-f]{128}$/.test(attestation.signature)&&verify(null,nativeAttestationBytes(expected),k,Buffer.from(attestation.signature,'hex')),'native independent verifier signature');
 const chain=verifyFinalizedTransaction(chainPolicy,chainProof,policy.chainPolicyHash,ledger,transactionId);
 const invoke=buildTestnetInvoke({operator:policy.operator,world:action.world,packageHash:policy.packageHash,worldReceipt:receiptHash,actionId:action.actionId,kind:'rng',payload:action.payload});
 const response={...chain.transaction,validated:true,hash:transactionId,ledger_index:chain.finality.ledgerIndex,meta:chain.metadata};
 const observed=extractRngCandidate(response,{txHash:transactionId,hookHash:policy.hookHash,operator:policy.operator,blob:invoke.transaction.Blob});
 return {status:'BOUND_RNG_EVIDENCE_VERIFIED_READ_ONLY',eventId:invoke.eventId,receiptHash,transactionId,value:observed.value,sides:observed.sides,ledgerHash:chain.finality.ledgerHash,effects:0};
}
