// SPDX-License-Identifier: Apache-2.0
// Preview interop; read-only, never requests randomness, signs or submits.
import fs from 'node:fs';
import path from 'node:path';
import {canonical,sha,readCanonical,verifyBundle,verifyGameHistory} from '../interop/portable.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const load=(dir,p)=>readCanonical(fs.readFileSync(path.join(dir,p)));
export {verifyBundle,gameRecord,createManifest,canonical,sha} from '../interop/portable.mjs';
export function inspectRecordedGame({directory,manifestPin,headPin,transition}){
 const integrity=verifyBundle(directory,manifestPin);check(integrity.profile==='game','game profile required');
 const m=load(directory,'manifest.json');
 check(m.artifacts.some(a=>a.path==='history.json'&&a.role==='history')&&m.artifacts.some(a=>a.path==='result.json'&&a.role==='result'),'game history/results missing');
 const history=load(directory,'history.json'),result=load(directory,'result.json');
 check(history.world===integrity.world,'world identity mismatch');
 const replay=verifyGameHistory(history,headPin,transition);
 check(canonical(result)===canonical(history.rows.length?history.rows.at(-1).after:history.initial),'result not bound to final recorded state');
 return {integrity,replay};
}
// The portable package is NOT the native package. Only an independently
// pinned native policy and signed replay attestation can pass the old gate.
export async function verifyRecordedNativeRng({directory,manifestPin,headPin,actionId,native}){
 const {integrity}=inspectRecordedGame({directory,manifestPin,headPin});
 const history=load(directory,'history.json');
 const row=history.rows.find(r=>r.id===actionId);check(row,'recorded action absent');
 check(native&&native.action&&native.policy&&Buffer.isBuffer(native.receiptBytes)&&Buffer.isBuffer(native.packageBytes),'native evidence required');
 const binding={action:native.action,nativeReceiptSha256:sha(native.receiptBytes),nativePackageSha256:sha(native.packageBytes)};
 check(native.action.actionId===actionId&&native.action.world===integrity.world&&canonical(row.input)===canonical(binding),'native action not exactly recorded');
 const {verifyFactoryRngEvidence}=await import('../verification/factory-gate.mjs');
 return verifyFactoryRngEvidence(native);
}
