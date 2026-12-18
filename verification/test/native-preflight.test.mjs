import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {digest} from '../../src/index.mjs';
import {factoryPolicyDigest} from '../factory-gate.mjs';
import {nativeRunCardDigest,snapshotDigest,verifyNativePreflight} from '../native-preflight.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const {publicKey}=generateKeyPairSync('ed25519');
function fixture(){
 const artifacts={host:Buffer.from('synthetic host; not executable'),packageBytes:Buffer.from('synthetic archive'),receipt:Buffer.from('synthetic receipt'),packageFiles:[{path:'manifest.json',bytes:Buffer.from('{}')}],stateFiles:[{path:'state.bin',bytes:Buffer.from('synthetic state')}]};
 const action={kind:'rng',world:'fixture-world',owner:'fixture-owner',jobId:'fixture-job',actionId:'fixture-action',payload:{sides:100}};
 const policy={mode:'NATIVE_APPROVED',nativeReplayApproval:'APPROVED',world:action.world,owner:action.owner,jobId:action.jobId,authorityPolicy:'fixture-authority',epoch:1,hostBinarySha256:sha(artifacts.host),packageHash:sha(artifacts.packageBytes),chainPolicyHash:'a'.repeat(64),nativeVerifierKey:publicKey.export({type:'spki',format:'pem'})};
 const card={version:'evr-native-replay-preflight-v1',executionApproval:'APPROVED',approvalId:'SYNTHETIC-NOT-A-REAL-APPROVAL',executionScope:'ONE_DISPOSABLE_OFFLINE_REPLAY',command:'everarcade-host replay-verify --package <snapshot> --state <snapshot>',network:21338,allowSpend:false,allowSubmission:false,factoryPolicyHash:factoryPolicyDigest(policy),world:policy.world,owner:policy.owner,jobId:policy.jobId,authorityPolicy:policy.authorityPolicy,epoch:policy.epoch,operatorId:'fixture-operator',independentVerifierId:'fixture-verifier',verifierKeySha256:sha(publicKey.export({type:'spki',format:'der'})),actionHash:digest('factory-action',action),hostBinarySha256:policy.hostBinarySha256,packageHash:policy.packageHash,receiptSha256:sha(artifacts.receipt),packageSnapshotHash:snapshotDigest(artifacts.packageFiles),stateSnapshotHash:snapshotDigest(artifacts.stateFiles)};
 return {card,policy,artifacts,action,expectedRunCardHash:nativeRunCardDigest(card),expectedFactoryPolicyHash:factoryPolicyDigest(policy)};
}
test('synthetic pinned readiness only, never claims replay or admission',()=>{const r=verifyNativePreflight(fixture());assert.equal(r.status,'PREFLIGHT_INPUTS_MATCH_PINNED_CARD');assert.equal(r.nativeReplay,'NOT_RUN');assert.equal(r.factoryAdmission,'NOT_RUN');assert.equal(r.effects,0)});
for(const [name,mutate] of [
 ['missing real card',f=>delete f.card],
 ['untrusted run card',f=>f.expectedRunCardHash='0'.repeat(64)],
 ['host substitution',f=>f.artifacts.host[0]^=1],
 ['package substitution',f=>f.artifacts.packageBytes[0]^=1],
 ['receipt substitution',f=>f.artifacts.receipt[0]^=1],
 ['state mutation',f=>f.artifacts.stateFiles[0].bytes[0]^=1],
 ['package directory mutation',f=>f.artifacts.packageFiles[0].bytes[0]^=1],
 ['wrong action',f=>f.action.actionId='other'],
 ['wrong policy',f=>f.policy.jobId='other'],
 ['unapproved execution even if repinned',f=>{f.card.executionApproval='PENDING';f.expectedRunCardHash=nativeRunCardDigest(f.card)}],
 ['same operator verifier even if repinned',f=>{f.card.independentVerifierId=f.card.operatorId;f.expectedRunCardHash=nativeRunCardDigest(f.card)}],
 ['wrong key even if repinned',f=>{f.card.verifierKeySha256='0'.repeat(64);f.expectedRunCardHash=nativeRunCardDigest(f.card)}],
 ['spend even if repinned',f=>{f.card.allowSpend=true;f.expectedRunCardHash=nativeRunCardDigest(f.card)}],
 ['arbitrary command even if repinned',f=>{f.card.command='sh';f.expectedRunCardHash=nativeRunCardDigest(f.card)}],
 ['path traversal',f=>f.artifacts.stateFiles[0].path='../state'],
 ['duplicate path',f=>f.artifacts.stateFiles.push(f.artifacts.stateFiles[0])],
 ['file directory collision',f=>f.artifacts.stateFiles.push({path:'state.bin/child',bytes:Buffer.from('x')})],
])test('reject '+name,()=>{const f=fixture();mutate(f);assert.throws(()=>verifyNativePreflight(f))});
