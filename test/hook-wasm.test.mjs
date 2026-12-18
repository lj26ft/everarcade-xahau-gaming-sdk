import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const wasm=readFileSync(new URL('../hooks/game.wasm',import.meta.url));
// Instrument a separate in-memory test copy by exporting memory. NEVER deploy this copy.
function exposeMemory(src){
 let i=8;const out=[src.subarray(0,8)];
 const leb=n=>{const a=[];do{let x=n&127;n>>>=7;a.push(x|(n?128:0));}while(n);return Buffer.from(a);};
 function read(b,p){let n=0,s=0;while(true){const x=b[p++];n|=(x&127)<<s;if(!(x&128))return[n,p];s+=7;}}
 while(i<src.length){let id=src[i++];let [len,p]=read(src,i);i=p+len;let d=src.subarray(p,i);if(id===7){let [n,at]=read(d,0);d=Buffer.concat([leb(n+1),d.subarray(at),Buffer.from([6]),Buffer.from('memory'),Buffer.from([2,0])]);}out.push(Buffer.from([id]),leb(d.length),d);}return Buffer.concat(out);
}
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
const key=n=>Buffer.alloc(32,n);
const me=Buffer.alloc(20,7),other=Buffer.alloc(20,8);
const F={Account:0x80001,Destination:0x80003,Blob:0x7001a,Invoice:0x50011,Amount:0x60001,Flags:0x20002};
async function engine(options={}){
 const states=new Map();let memory,fields,kind,staged;
 const from=(p,n)=>Buffer.from(new Uint8Array(memory.buffer,p,n));
 const put=(p,n,b)=>{if(b.length>n)return -4n;new Uint8Array(memory.buffer,p,b.length).set(b);return BigInt(b.length);};
 const env={
 _g:()=>1,hook_account:(p,n)=>put(p,n,me),otxn_type:()=>BigInt(kind),
 otxn_field:(p,n,f)=>fields.has(f)?put(p,n,fields.get(f)):-5n,
 util_sha512h:(p,n,q,l)=>put(p,n,createHash('sha512').update(from(q,l)).digest().subarray(0,32)),
 state:(p,n,q,l)=>{const k=from(q,l).toString('hex'),v=staged.get(k)??states.get(k);return v?put(p,n,v):-5n;},
 state_set:(p,n,q,l)=>{if(options.failWrite)return -9n;staged.set(from(q,l).toString('hex'),from(p,n));return BigInt(n);},
 dice:()=>options.dice??19n,
 accept:(p,n,c)=>{for(const [k,v] of staged)states.set(k,v);throw {ok:true,msg:from(p,n),code:c};},
 rollback:(p,n,c)=>{throw {ok:false,msg:from(p,n),code:c};}
 };
 const {instance}=await WebAssembly.instantiate(exposeMemory(wasm),{env});memory=instance.exports.memory;
 function call(k,f){kind=k;fields=new Map(f);staged=new Map();try{instance.exports.hook(0);throw Error('unexpected return');}catch(e){if(typeof e.ok!=='boolean')throw e;return e;}}
 return {invoke:(body,account=me,prefix=true)=>call(99,[[F.Account,account],[F.Blob,prefix?Buffer.concat([Buffer.from([body.length]),body]):body]]),
 payment:(id,dest,drops,extras=[])=>call(0,[[F.Account,me],[F.Destination,dest],[F.Invoice,id],[F.Amount,Buffer.concat([u32(0x40000000),u32(drops)])],...extras]),states};
}
test('WASM accepts canonical VL-prefixed RNG and rejects replay',async()=>{const e=await engine(),b=Buffer.concat([Buffer.from([1]),key(1),u32(100)]);const r=e.invoke(b);assert(r.ok);assert.equal(r.msg.readUInt32BE(1),19);assert.equal(e.invoke(b).ok,false);});
test('WASM accepts unprefixed RNG and refuses outsider',async()=>{const e=await engine(),b=Buffer.concat([Buffer.from([1]),key(2),u32(100)]);assert.equal(e.invoke(b,other).ok,false);assert(e.invoke(b,me,false).ok);});
test('WASM metadata revision, XP revision and cap',async()=>{const e=await engine(),tk=key(4);const asset=(id,rev)=>Buffer.concat([Buffer.from([2]),key(id),tk,u32(rev),key(9)]);const xp=(id,rev,delta)=>Buffer.concat([Buffer.from([3]),key(id),tk,u32(rev),u32(delta)]);assert.equal(e.invoke(xp(8,1,25)).ok,false);assert(e.invoke(asset(1,1)).ok);assert(e.invoke(asset(2,2)).ok);assert.equal(e.invoke(asset(3,2)).ok,false);assert(e.invoke(xp(5,1,25)).ok);assert.equal(e.invoke(xp(6,2,101)).ok,false);});
test('WASM exact payment consumes claim once',async()=>{const e=await engine(),id=key(3),b=Buffer.concat([Buffer.from([4]),id,other,u32(12500)]);assert(e.invoke(b).ok);assert.equal(e.payment(id,other,12501).ok,false);assert.equal(e.payment(id,me,12500).ok,false);assert(e.payment(id,other,12500).ok);assert.equal(e.payment(id,other,12500).ok,false);});

test('WASM RNG unavailable fails without consuming event',async()=>{const e=await engine({dice:-1n}),b=Buffer.concat([Buffer.from([1]),key(1),u32(100)]);assert.equal(e.invoke(b).ok,false);assert.equal(e.states.size,0);});
test('WASM out-of-range RNG fails closed',async()=>{const e=await engine({dice:100n});assert.equal(e.invoke(Buffer.concat([Buffer.from([1]),key(1),u32(100)])).ok,false);assert.equal(e.states.size,0);});
test('WASM state write failure fails closed',async()=>{const e=await engine({failWrite:true});assert.equal(e.invoke(Buffer.concat([Buffer.from([1]),key(1),u32(100)])).ok,false);assert.equal(e.states.size,0);});
test('WASM malformed and unknown blobs have no effect',async()=>{const e=await engine();for(const b of [Buffer.alloc(0),Buffer.alloc(32),Buffer.concat([Buffer.from([9]),key(1),u32(100)]),Buffer.concat([Buffer.from([1]),key(1),u32(1)])])assert.equal(e.invoke(b).ok,false);assert.equal(e.states.size,0);});
test('WASM partial payment flag and SendMax refused without consuming claim',async()=>{const e=await engine(),id=key(3);assert(e.invoke(Buffer.concat([Buffer.from([4]),id,other,u32(12500)])).ok);assert.equal(e.payment(id,other,12500,[[F.Flags,u32(0x20000)]]).ok,false);assert.equal(e.payment(id,other,12500,[[0x60009,Buffer.alloc(8)]]).ok,false);assert(e.payment(id,other,12500).ok);});
test('WASM global event ID cannot switch operation',async()=>{const e=await engine(),id=key(1);assert(e.invoke(Buffer.concat([Buffer.from([1]),id,u32(100)])).ok);assert.equal(e.invoke(Buffer.concat([Buffer.from([4]),id,other,u32(1)])).ok,false);});
