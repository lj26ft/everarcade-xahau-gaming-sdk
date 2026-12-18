import {Wallet,decodeAccountID} from 'xahau';
import {readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
const endpoint='https://xahau-test.net';
const network=21338;
const hex=b=>Buffer.from(b).toString('hex').toUpperCase();
const sha=s=>createHash('sha256').update(s).digest();
const hash=s=>hex(sha(s));
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
let eventCounter=0;
const event=()=>sha('testnet-event:'+evidence.treasury+':'+(++eventCounter));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const wasm=readFileSync(new URL('../hooks/game.wasm',import.meta.url));
const hookHash=createHash('sha512').update(wasm).digest('hex').slice(0,64).toUpperCase();
const namespace=hash('everarcade-xahau-gaming-testnet-v0');
let spent=0n;
const sleepSync=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
function post(path,body){
 const p=spawnSync('curl',['-fsS','--connect-timeout','8','--max-time','20','-H','Content-Type: application/json','--data-binary','@-',endpoint+path],{input:JSON.stringify(body),encoding:'utf8',maxBuffer:8*1024*1024});
 if(p.status!==0)throw Error('HTTP failed: '+p.stderr.slice(0,300));
 return JSON.parse(p.stdout);
}
function rpc(method,params={}){
 const attempts=method==='submit'?1:5;
 for(let j=0;j<attempts;j++){
  try{const r=post('/',{method,params:[params]}).result;if(!r)throw Error('RPC result missing: '+method);return r;}
  catch(e){if(j===attempts-1)throw e;console.log('retry read-only RPC',method,j+1);sleepSync(1000*(j+1));}
 }
}
function good(method,p){const r=rpc(method,p);if(r.error||r.status==='error')throw Error(method+': '+(r.error??r.error_message));return r;}
const info=()=>good('server_info').info;
const verifyNet=()=>{const i=info();assert.equal(i.network_id,network,'TESTNET ONLY');return i;};
if(process.argv[2]!=='--execute-testnet')throw Error('Explicit --execute-testnet required; fresh faucet accounts only.');
const dir=process.env.EVR_EVIDENCE_DIR??'/tmp/everarcade-xahau-testnet-'+Date.now();
assert(dir.startsWith('/tmp/'),'testnet private checkpoint must be under /tmp');
mkdirSync(dir,{recursive:true,mode:0o700});
const checkpoint=dir+'/LOCAL-TESTNET-ONLY-DO-NOT-SHARE.json';
const evidencePath=dir+'/public-evidence.json';
const resuming=existsSync(checkpoint);
const evidence=resuming?JSON.parse(readFileSync(evidencePath,'utf8')):{network,endpoint,hookHash,namespace,cases:[]};
assert.equal(evidence.hookHash,hookHash);
spent=BigInt(evidence.totalFeeDrops??'0');
const save=()=>writeFileSync(dir+'/public-evidence.json',JSON.stringify(evidence,null,2)+'\n',{mode:0o600});
const i=verifyNet(); evidence.server={network_id:i.network_id,build_version:i.build_version,first_validated_ledger:i.validated_ledger};
const val=good('hook_validate',{code:hex(wasm)});assert.equal(val.valid,true);evidence.hookValidation=val;save();
const privateCheckpoint=resuming?JSON.parse(readFileSync(checkpoint,'utf8')):null;
const treasury=resuming?Wallet.fromSeed(privateCheckpoint.treasury):Wallet.generate(),player=resuming?Wallet.fromSeed(privateCheckpoint.player):Wallet.generate();
if(!resuming)writeFileSync(checkpoint,JSON.stringify({treasury:treasury.seed,player:player.seed}),{mode:0o600,flag:'wx'});
evidence.treasury=treasury.classicAddress;evidence.player=player.classicAddress;save();
// Private resume checkpoint: local /tmp only; never print or publish. Deleted after pass.
if(!resuming || !rpc('account_info',{account:treasury.classicAddress,ledger_index:'validated'}).account_data){
 const w=treasury;
 let funded=false;
 for(let retry=0;retry<3;retry++){
   const f=post('/accounts',{destination:w.classicAddress});
   if(!f.error){funded=true;break;}
   console.log('faucet reported error:',String(f.error).slice(0,80));
   if(retry<2)await pause(22000);
 }
 if(!funded)throw Error('faucet unavailable');
 for(let j=0;j<20;j++){const r=rpc('account_info',{account:w.classicAddress,ledger_index:'validated'});if(r.account_data){console.log('Funded test account',w.classicAddress);break;}if(j===19)throw Error('faucet account not validated');await pause(3000);}
}
async function transact(label,w,fields,expected='tesSUCCESS'){
 const finished=evidence.cases.find(c=>c.label===label);
 if(finished){assert.equal(finished.result,expected);return {...finished.transaction,meta:finished.meta,validated:true,ledger_index:finished.ledger_index};}
 if(evidence.pending){throw Error('Uncertain submitted transaction '+evidence.pending.hash+'; resolve by hash before resuming');}
 const account=good('account_info',{account:w.classicAddress,ledger_index:'validated'}),ac=account.account_data;
 assert(account.validated===true&&Number.isSafeInteger(account.ledger_index),'account info not validated');
 const tx={...fields,Account:w.classicAddress,NetworkID:network,Sequence:ac.Sequence,LastLedgerSequence:account.ledger_index+30,Fee:'10'};
 const provisional=w.sign(tx);
 const quote=good('fee',{tx_blob:provisional.tx_blob});
 const base=BigInt(quote.drops?.open_ledger_fee??'10'),minimum=BigInt(quote.drops?.minimum_fee??'10');
 const cost=(base>minimum?base:minimum);
 // Hook fee quote should account for CreateCode and guard cost.
 tx.Fee=String(cost*2n+100n);
 if(BigInt(tx.Fee)>5000000n||spent+BigInt(tx.Fee)>15000000n)throw Error('test fee cap exceeded '+tx.Fee);
 const signed=w.sign(tx);
 evidence.pending={label,hash:signed.hash,fee:tx.Fee};save();
 const submitted=rpc('submit',{tx_blob:signed.tx_blob});
 console.log(label,'submit',submitted.engine_result,'fee',tx.Fee,'hash',signed.hash);
 if(!/^tes|^tec|^terQUEUED/.test(submitted.engine_result??''))throw Error(label+' submission failure: '+submitted.engine_result+' '+submitted.engine_result_message);
 spent+=BigInt(tx.Fee);
 for(let j=0;j<40;j++){
  const r=rpc('tx',{transaction:signed.hash,binary:false});
  if(r.validated===true){
   assert.equal(r.hash??r.tx_json?.hash,signed.hash);
   assert(Number.isSafeInteger(r.ledger_index)&&r.ledger_index>0,'missing ledger index');
   const result=r.meta.TransactionResult;
   evidence.cases.push({label,expected,result,hash:signed.hash,fee:tx.Fee,validated:true,ledger_index:r.ledger_index,transaction:r.tx_json??Object.fromEntries(Object.entries(r).filter(([k])=>!['meta','validated','status'].includes(k))),meta:r.meta});
   delete evidence.pending;evidence.totalFeeDrops=String(spent);save();console.log(label,'validated',result);
   assert.equal(result,expected,label);return r;
  }
  await pause(1800);
 }
 throw Error(label+' validation timeout; do not retry blindly');
}
await transact('fund disposable player',treasury,{TransactionType:'Payment',Destination:player.classicAddress,Amount:'5000000'});
const mint=await transact('mint URI token',treasury,{TransactionType:'URITokenMint',URI:hex(Buffer.from('urn:everarcade:testnet:'+treasury.classicAddress)),Digest:hash('fixture-character')});
const token=mint.meta.AffectedNodes.find(x=>x.CreatedNode?.LedgerEntryType==='URIToken')?.CreatedNode?.LedgerIndex;
assert.match(token??'',/^[A-Fa-f0-9]{64}$/);evidence.token=token;save();
await transact('install hook',treasury,{TransactionType:'SetHook',Hooks:[{Hook:{CreateCode:hex(wasm),HookOn:'0'.repeat(64),HookNamespace:namespace,HookApiVersion:0}}]});
const invoke=(label,w,parts,expected)=>transact(label,w,{TransactionType:'Invoke',...(w.classicAddress===treasury.classicAddress?{}:{Destination:treasury.classicAddress}),Blob:hex(Buffer.concat(parts))},expected);
const rng=event(),rngParts=[Buffer.from([1]),rng,u32(100)];
const draw=await invoke('native RNG',treasury,rngParts);
const he=draw.meta.HookExecutions?.map(x=>x.HookExecution).find(x=>x.HookHash===hookHash);
assert(he,'pinned Hook execution missing');assert.match(draw.meta.RandomData??'',/^[A-Fa-f0-9]{64}$/);
const bytes=Buffer.from(he.HookReturnString,'hex');assert.equal(bytes.length,5);assert.equal(bytes[0],1);assert(bytes.readUInt32BE(1)<100);evidence.draw=bytes.readUInt32BE(1);save();
await invoke('duplicate RNG denied',treasury,rngParts,'tecHOOK_REJECTED');
await invoke('foreign operator denied',player,[Buffer.from([1]),event(),u32(100)],'tecHOOK_REJECTED');
const tk=Buffer.from(token,'hex');
await invoke('asset revision 1',treasury,[Buffer.from([2]),event(),tk,u32(1),sha('metadata-1')]);
await invoke('asset revision 2',treasury,[Buffer.from([2]),event(),tk,u32(2),sha('metadata-2')]);
await invoke('asset stale revision denied',treasury,[Buffer.from([2]),event(),tk,u32(2),sha('metadata-2')],'tecHOOK_REJECTED');
await invoke('XP progression',treasury,[Buffer.from([3]),event(),tk,u32(1),u32(25)]);
await invoke('XP over cap denied',treasury,[Buffer.from([3]),event(),tk,u32(2),u32(101)],'tecHOOK_REJECTED');
const claim=event();await invoke('reward authorization',treasury,[Buffer.from([4]),claim,Buffer.from(decodeAccountID(player.classicAddress)),u32(12500)]);
const payment={TransactionType:'Payment',Destination:player.classicAddress,Amount:'12500',InvoiceID:hex(claim)};
await transact('wrong amount denied',treasury,{...payment,Amount:'12501'},'tecHOOK_REJECTED');
const paid=await transact('reward settlement',treasury,payment);
assert.equal(paid.meta.delivered_amount??paid.meta.DeliveredAmount,'12500');
await transact('double payout denied',treasury,payment,'tecHOOK_REJECTED');
evidence.status='PASS';save();unlinkSync(checkpoint);console.log('TESTNET PASS',dir+'/public-evidence.json');
