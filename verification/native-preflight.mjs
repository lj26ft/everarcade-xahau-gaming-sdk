/**
 * Read-only native replay handoff preflight. No filesystem writes, execution,
 * attestation signing, network submissions or effect authorization.
 * The calling operator MUST obtain both pins independently of supplied evidence.
 * Byte buffers are snapshots, not assertions about mutable filesystem paths.
 */
import {createHash,createPublicKey} from 'node:crypto';
import {digest} from '../src/index.mjs';
import {factoryPolicyDigest} from './factory-gate.mjs';
const check=(b,m)=>{if(!b)throw Error(m)};
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const sha=b=>createHash('sha256').update(b).digest('hex');
const word=x=>typeof x==='string'&&x.length>0&&x.length<=512;
export const nativeRunCardDigest=c=>digest('evr-native-replay-preflight-v1',c);
const validPath=p=>typeof p==='string'&&p.length<=512&&p.split('/').every(x=>/^[A-Za-z0-9_.-]+$/.test(x)&&x!=='.'&&x!=='..');
// Input is an already captured regular-file snapshot supplied by the operator.
// Reject ambiguous names and empty sets; no archive extraction or symlink traversal.
export function snapshotDigest(files){
 check(Array.isArray(files)&&files.length>0&&files.length<=10000,'missing snapshot');
 let total=0;const seen=new Set();
 const manifest=files.map(f=>{
  check(f&&validPath(f.path)&&!seen.has(f.path.toLowerCase())&&Buffer.isBuffer(f.bytes),'invalid or duplicate snapshot file');
  seen.add(f.path.toLowerCase());total+=f.bytes.length;check(total<=256*1024*1024,'snapshot size limit');
  return {path:f.path,size:f.bytes.length,sha256:sha(f.bytes)};
 }).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 for(const {path} of manifest)for(let p=path.lastIndexOf('/');p>=0;p=path.lastIndexOf('/',p-1))check(!seen.has(path.slice(0,p).toLowerCase()),'file/directory collision');
 return digest('evr-native-regular-file-snapshot-v1',manifest);
}
export function verifyNativePreflight({card,expectedRunCardHash,policy,expectedFactoryPolicyHash,artifacts,action}){
 check(hash(expectedRunCardHash)&&card&&nativeRunCardDigest(card)===expectedRunCardHash,'run card is not independently pinned');
 check(card.version==='evr-native-replay-preflight-v1'&&card.executionApproval==='APPROVED'&&word(card.approvalId)&&word(card.executionScope)&&card.executionScope==='ONE_DISPOSABLE_OFFLINE_REPLAY','missing scoped replay approval');
 check(card.command==='everarcade-host replay-verify --package <snapshot> --state <snapshot>','unsupported replay command');
 check(card.network===21338&&card.allowSpend===false&&card.allowSubmission===false,'unsafe scope');
 check(hash(expectedFactoryPolicyHash)&&policy&&factoryPolicyDigest(policy)===expectedFactoryPolicyHash&&card.factoryPolicyHash===expectedFactoryPolicyHash,'Factory policy pin mismatch');
 check(policy.mode==='NATIVE_APPROVED'&&policy.nativeReplayApproval==='APPROVED'&&[policy.hostBinarySha256,policy.packageHash,policy.chainPolicyHash].every(hash),'missing approved native pins');
 check([policy.world,policy.owner,policy.jobId,policy.authorityPolicy].every(word)&&Number.isSafeInteger(policy.epoch)&&policy.epoch>0,'invalid approval scope');
 check(card.world===policy.world&&card.owner===policy.owner&&card.jobId===policy.jobId&&card.authorityPolicy===policy.authorityPolicy&&card.epoch===policy.epoch,'run card scope mismatch');
 check(word(card.operatorId)&&word(card.independentVerifierId)&&card.operatorId!==card.independentVerifierId,'independent verifier role required');
 const key=createPublicKey(policy.nativeVerifierKey);
 check(key.asymmetricKeyType==='ed25519'&&sha(key.export({type:'spki',format:'der'}))===card.verifierKeySha256,'verifier key pin mismatch');
 check(action?.kind==='rng'&&action.world===policy.world&&action.owner===policy.owner&&action.jobId===policy.jobId&&word(action.actionId)&&digest('factory-action',action)===card.actionHash,'action mismatch');
 check(artifacts&&Buffer.isBuffer(artifacts.host)&&artifacts.host.length>0&&sha(artifacts.host)===card.hostBinarySha256&&card.hostBinarySha256===policy.hostBinarySha256,'host binary mismatch');
 check(Buffer.isBuffer(artifacts.packageBytes)&&artifacts.packageBytes.length>0&&sha(artifacts.packageBytes)===policy.packageHash&&card.packageHash===policy.packageHash,'package bytes mismatch');
 check(Buffer.isBuffer(artifacts.receipt)&&artifacts.receipt.length>0&&sha(artifacts.receipt)===card.receiptSha256,'receipt mismatch');
 check(hash(card.packageSnapshotHash)&&snapshotDigest(artifacts.packageFiles)===card.packageSnapshotHash,'package snapshot mismatch');
 check(hash(card.stateSnapshotHash)&&snapshotDigest(artifacts.stateFiles)===card.stateSnapshotHash,'state snapshot mismatch');
 return {status:'PREFLIGHT_INPUTS_MATCH_PINNED_CARD',runCardHash:expectedRunCardHash,jobId:card.jobId,nativeReplay:'NOT_RUN',factoryAdmission:'NOT_RUN',effects:0};
}
