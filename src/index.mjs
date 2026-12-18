import { createHash, verify } from 'node:crypto';

export const VERSION = 'everarcade-xahau-evidence-draft/0.1';
export const MODE = 'OFFLINE_SIMULATION_ONLY';
const fail = (s) => { throw new Error(s); };
const check = (b,s) => { if (!b) fail(s); };
const hash = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const id = (s) => typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(s);
const int = (n,min=0,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n>=min && n<=max;
const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;
function exact(x, fields) {
  check(obj(x), 'object required');
  check(Object.keys(x).sort().join(',') === fields.slice().sort().join(','), 'unexpected/missing fields');
}
export function canonical(x) {
  if (x === null || typeof x === 'boolean' || typeof x === 'string') return JSON.stringify(x);
  if (typeof x === 'number') { check(int(x,-Number.MAX_SAFE_INTEGER), 'unsafe number'); return JSON.stringify(x); }
  if (Array.isArray(x)) { check(Object.keys(x).length===x.length,'sparse array'); return '['+x.map(canonical).join(',')+']'; }
  check(obj(x), 'unsupported JSON value');
  return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
}
export function digest(domain, value) {
  return createHash('sha256').update(canonical([domain,value])).digest('hex');
}
export function config(c) {
  exact(c,['world','packageHash','authorityPublicKey','maxRewardDrops','maxXpDelta','treasury','issuer']);
  check(id(c.world)&&hash(c.packageHash)&&typeof c.authorityPublicKey==='string'&&id(c.treasury)&&id(c.issuer),'bad configuration');
  check(int(c.maxRewardDrops,1)&&int(c.maxXpDelta,1),'invalid caps');
  return structuredClone(c);
}
const cfgHash = c => digest('config',c);
export function genesis(c) {
  c=config(c);
  return { version:VERSION, mode:MODE, configHash:cfgHash(c), sequence:0, previous:'0'.repeat(64), usedEvents:[], usedTx:[], draws:[], assets:[], players:[], settlements:[] };
}
export const stateRoot = s => digest('state',s);
function payloadCheck(kind,p) {
  switch(kind) {
    case 'rng': exact(p,['sides']); check(int(p.sides,2,1000000),'sides range'); break;
    case 'asset': exact(p,['token','metadataHash','revision']); check(hash(p.token)&&hash(p.metadataHash)&&int(p.revision,1),'asset invalid'); break;
    case 'progression': exact(p,['token','xpDelta','revision']); check(hash(p.token)&&int(p.xpDelta,1)&&int(p.revision,1),'progression invalid'); break;
    case 'settlement': exact(p,['rewardId','drops']); check(id(p.rewardId)&&int(p.drops,1),'settlement invalid'); break;
    default: fail('unknown operation');
  }
}
export function request(c,s,{kind,player,eventId,worldReceipt,payload}) {
  c=config(c);
  check(s.configHash===cfgHash(c)&&s.mode===MODE,'wrong state scope');
  check(id(player)&&id(eventId)&&hash(worldReceipt),'invalid request fields');
  payloadCheck(kind,payload);
  return {version:VERSION, mode:MODE, world:c.world, packageHash:c.packageHash, configHash:cfgHash(c), priorRoot:stateRoot(s), sequence:s.sequence+1, kind,player,eventId,worldReceipt,payload:structuredClone(payload)};
}
export const requestId = req => digest('request',req);
export const evidenceBytes = evidence => Buffer.from(canonical(['evidence',evidence]),'utf8');
function validateRequest(c,s,r) {
  exact(r,['version','mode','world','packageHash','configHash','priorRoot','sequence','kind','player','eventId','worldReceipt','payload']);
  const expected=request(c,s,r);
  check(canonical(r)===canonical(expected),'scope/order/root mismatch');
  check(!s.usedEvents.includes(r.eventId),'duplicate event');
}
export function unsignedInvokeDraft(c,s,r,{account,destination}) {
  validateRequest(config(c),s,r);
  check(typeof account==='string'&&/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(account),'bad account syntax');
  check(typeof destination==='string'&&/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(destination),'bad destination syntax');
  return {status:'DRAFT_NOT_SUBMITTABLE',note:'Prototype encoding; deployment profile, address checksum, network ID, fees, signing and verified Hook required.',transaction:{TransactionType:'Invoke',Account:account,Destination:destination,Blob:Buffer.from(canonical(r)).toString('hex').toUpperCase()}};
}
export function applyEvidence(c,s,r,signed) {
  c=config(c); validateRequest(c,s,r);
  exact(signed,['evidence','signature']);
  const e=signed.evidence;
  exact(e,['version','mode','requestId','txId','ledger','validated','result','outcome']);
  check(e.version===VERSION&&e.mode===MODE&&e.requestId===requestId(r),'evidence binding mismatch');
  check(hash(e.txId)&&int(e.ledger,1)&&e.validated===true&&e.result==='tesSUCCESS','not successful validated fixture');
  check(!s.usedTx.includes(e.txId),'duplicate transaction');
  check(typeof signed.signature==='string'&&/^[a-f0-9]{128}$/.test(signed.signature),'invalid signature encoding');
  check(verify(null,evidenceBytes(e),c.authorityPublicKey,Buffer.from(signed.signature,'hex')),'untrusted evidence signature');
  const n=structuredClone(s), p=r.payload, o=e.outcome;
  switch(r.kind) {
    case 'rng':
      exact(o,['value','entropyBps']);
      check(int(o.entropyBps,8000,10000)&&int(o.value,0,p.sides-1),'bad randomness');
      n.draws.push({eventId:r.eventId,player:r.player,sides:p.sides,value:o.value}); break;
    case 'asset': {
      exact(o,['token','owner','issuer','metadataHash','revision']);
      check(o.token===p.token&&o.owner===r.player&&o.issuer===c.issuer&&o.metadataHash===p.metadataHash&&o.revision===p.revision,'asset evidence mismatch');
      const a=n.assets.find(a=>a.token===p.token);
      check(p.revision===(a?.revision??0)+1,'asset revision mismatch');
      check(!a||a.owner===r.player,'asset owner changed: transfer unsupported');
      if(a) Object.assign(a,o); else n.assets.push(structuredClone(o));
      break;
    }
    case 'progression': {
      exact(o,['token','owner','xpDelta','revision']);
      check(o.token===p.token&&o.owner===r.player&&o.xpDelta===p.xpDelta&&o.revision===p.revision&&p.xpDelta<=c.maxXpDelta,'progression evidence mismatch/cap');
      check(n.assets.some(a=>a.token===p.token&&a.owner===r.player),'character ownership required');
      let character=n.players.find(a=>a.token===p.token);
      check(p.revision===(character?.revision??0)+1,'progression revision mismatch');
      const xp=(character?.xp??0)+p.xpDelta; check(int(xp),'xp overflow');
      if(character) Object.assign(character,{xp,revision:p.revision}); else n.players.push({token:p.token,owner:r.player,xp,revision:p.revision});
      break;
    }
    case 'settlement':
      exact(o,['rewardId','destination','treasury','drops']);
      check(o.rewardId===p.rewardId&&o.destination===r.player&&o.treasury===c.treasury&&o.drops===p.drops&&p.drops<=c.maxRewardDrops,'settlement evidence mismatch/cap');
      check(!n.settlements.some(a=>a.rewardId===p.rewardId),'reward already consumed');
      n.settlements.push(structuredClone(o)); break;
  }
  n.sequence+=1; n.usedEvents.push(r.eventId); n.usedTx.push(e.txId);
  n.previous=digest('link',{parent:s.previous,request:r,evidence:signed});
  const receipt={version:VERSION,mode:MODE,sequence:n.sequence,requestId:requestId(r),evidenceHash:digest('signed-evidence',signed),worldReceipt:r.worldReceipt,before:stateRoot(s),after:stateRoot(n)};
  return {state:n,receipt};
}
export function replay(c,log,expectedHead) {
  check(Array.isArray(log),'log required');
  let state=genesis(c);
  for(const row of log) {
    exact(row,['request','signed','receipt']);
    const next=applyEvidence(c,state,row.request,row.signed);
    check(canonical(row.receipt)===canonical(next.receipt),'receipt mismatch');
    state=next.state;
  }
  const root=stateRoot(state);
  if(expectedHead!==undefined) {
    exact(expectedHead,['root','sequence']);
    check(hash(expectedHead.root)&&int(expectedHead.sequence)&&expectedHead.root===root&&expectedHead.sequence===state.sequence,'checkpoint mismatch');
  }
  return {state,root};
}
